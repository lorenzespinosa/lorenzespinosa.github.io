/* Sound: effects, background music and the host's recorded voice. Everything plays offline, from play/sound/. */
(function (root) {
  'use strict';
  const LEVEL = { effects: 0.9, music: 0.42, ducked: 0.07, voice: 1 };
  const FADE = 0.5, FADE_IN = 0.06, DIP = 0.3, DUCK = 0.12, GAP = -0.02; // the voice clips carry 0.07 s of silence, so they overlap a little
  const packs = (root.SOUND_PACKS = root.SOUND_PACKS || { effects: {}, music: {}, voice: {} });
  let ctx = null, fxOut = null, musicOut = null, duckOut = null, voiceOut = null, muted = false, musicOn = true;

  /* ---- Setup: browsers only allow sound after the first key or click ---- */
  const buffers = {}, loading = {};
  function decode(id, data) {
    if (!loading[id]) {
      const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
      loading[id] = new Promise((ok, no) => ctx.decodeAudioData(raw, ok, no)).then((b) => (buffers[id] = b)).catch((e) => { console.warn(`Sound ${id} could not be read`, e); return null; });
    }
    return loading[id];
  }
  function gain(value, to) {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }
  function wake() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      fxOut = gain(LEVEL.effects, ctx.destination);
      duckOut = gain(1, ctx.destination);
      musicOut = gain(LEVEL.music, duckOut);
      voiceOut = gain(LEVEL.voice, ctx.destination);
      Object.entries(packs.effects).forEach(([id, data]) => decode(id, data));
      if (wanted) begin(wanted);
    }
    if (ctx.state !== 'running') ctx.resume(); // Safari says 'interrupted' after sleep or a call
  }

  /* ---- Effects ---- */
  function play(id, { rate = 1, level = 1 } = {}) {
    if (!ctx || muted || !packs.effects[id]) return;
    const go = (b) => {
      if (!b || muted) return;
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = rate;
      s.connect(level === 1 ? fxOut : gain(level, fxOut));
      s.start();
    };
    if (buffers[id]) go(buffers[id]); else decode(id, packs.effects[id]).then(go);
  }

  /* An effect that goes on until it is stopped. Silent when the sound is off, and stopped by M. */
  let looping = null;
  function loop(id, from, to) {
    if (looping) looping.stop();
    if (!ctx || muted || !buffers[id]) return null;
    const s = ctx.createBufferSource(), vol = gain(0, fxOut);
    Object.assign(s, { buffer: buffers[id], loop: true, loopStart: from, loopEnd: to });
    s.connect(vol);
    s.start(0, from);
    looping = {
      level: (x) => vol.gain.setTargetAtTime(x, ctx.currentTime, 0.08),
      stop: () => { vol.gain.setTargetAtTime(0, ctx.currentTime, 0.015); s.stop(ctx.currentTime + 0.1); looping = null; },
    };
    return looping;
  }

  /* ---- Music: one loop at a time, faded in and out. Each file is fetched the first time it is needed. ---- */
  let wanted = null, current = null, pace = 1;
  function fetchPack(name) { // a script and not a download, because a page opened by double-click may not read files
    const key = 'file:' + name;
    if (!loading[key]) loading[key] = new Promise((ok) => {
      const s = document.createElement('script');
      s.src = `sound/${name}.js`;
      s.onload = ok;
      s.onerror = () => { console.warn(`Sound file ${name} is missing`); ok(); };
      document.head.append(s);
    });
    return loading[key];
  }
  function stopTune() {
    if (!current) return;
    const { src, vol } = current, t = ctx.currentTime;
    current = null;
    vol.gain.cancelScheduledValues(t);
    vol.gain.setTargetAtTime(0, t, FADE / 3);
    src.stop(t + FADE * 2);
  }
  async function begin(id) {
    if (!packs.music[id]) await fetchPack('music-' + id);
    const tune = packs.music[id];
    const b = tune && ctx && await decode('tune:' + id, tune.data);
    if (!b || wanted !== id || muted || !musicOn || (current && current.id === id)) return;
    stopTune();
    const src = ctx.createBufferSource(), vol = gain(0, musicOut);
    Object.assign(src, { buffer: b, loop: true, loopStart: tune.start, loopEnd: tune.start + tune.length });
    src.playbackRate.value = pace;
    src.connect(vol);
    vol.gain.setTargetAtTime(1, ctx.currentTime, FADE_IN / 3);
    src.start(0, tune.start);
    current = { id, src, vol };
  }
  /* Fetch a tune before it is needed, so it can start on the beat. */
  async function ready(id) {
    if (!packs.music[id]) await fetchPack('music-' + id);
    if (ctx && packs.music[id]) decode('tune:' + id, packs.music[id].data);
  }
  /* Faster and a little higher: the last seconds of a race. A new tune starts at its own speed. */
  function tempo(rate) {
    if (pace === rate) return;
    pace = rate;
    if (current) current.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.15);
  }
  function music(id) {
    if (id !== wanted) pace = 1;
    wanted = id;
    if (!ctx || (current && current.id === id && !muted && musicOn)) return;
    if (!id || muted || !musicOn) stopTune(); else begin(id);
  }
  /* A fanfare gets the room to itself for a moment, then the party comes back up. */
  function dip(secs) {
    if (!ctx || speaking || reading) return;
    duckOut.gain.setTargetAtTime(DIP, ctx.currentTime, 0.03);
    duckOut.gain.setTargetAtTime(1, ctx.currentTime + secs, FADE / 2);
  }
  const duck = (on) => { if (!ctx) return; duckOut.gain.cancelScheduledValues(ctx.currentTime); duckOut.gain.setTargetAtTime(on ? LEVEL.ducked / LEVEL.music : 1, ctx.currentTime, on ? DUCK / 2 : FADE / 2); };

  /* ---- The host's voice: recorded clips first, the computer's own voice for anything typed in ---- */
  let turn = 0, speaking = null, reading = false, playing = []; // a newer line always replaces an older one
  const packOf = (id) => (id.startsWith('bring-') ? 'voice-bring' : /^(n\d+|let-[A-Z])$/.test(id) ? 'voice-numbers' : null);
  function hush() {
    turn++;
    playing.forEach((s) => { s.onended = null; s.stop(); });
    playing = [];
    speaking = null;
    reading = false;
    if (root.speechSynthesis) root.speechSynthesis.cancel();
    duck(false);
  }
  /* Says recorded lines one after the other. If one was never recorded, the computer reads the text instead. */
  async function lines(ids, text) {
    hush();
    if (muted || !ctx) return;
    const mine = turn;
    await Promise.all([...new Set(ids.map(packOf).filter(Boolean))].map(fetchPack));
    const clips = ids.every((id) => packs.voice[id]) ? await Promise.all(ids.map((id) => decode('voice:' + id, packs.voice[id]))) : [null];
    if (mine !== turn || muted) return;
    if (!clips.every(Boolean)) return text ? speak(text) : undefined;
    let at = ctx.currentTime + 0.02;
    speaking = ids;
    playing = clips.map((buffer) => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.connect(voiceOut);
      s.start(at);
      at += buffer.duration + GAP;
      return s;
    });
    playing[playing.length - 1].onended = () => { if (mine === turn) { speaking = null; playing = []; duck(false); } };
    duck(true);
  }
  /* The best voice on this computer: natural ones first, then the clear classics. */
  const BEST = [/natural|premium|neural/i, /enhanced/i, /google us english/i, /^(ava|zoe|allison|samantha|evan|nathan)\b/i, /google/i];
  function bestVoice() {
    const all = root.speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
    for (const re of BEST) { const v = all.find((x) => re.test(x.name) && /us/i.test(x.lang)) || all.find((x) => re.test(x.name)); if (v) return v; }
    return all.find((v) => v.default) || null;
  }
  function speak(text) {
    hush();
    if (muted || !root.speechSynthesis) return;
    const mine = turn, u = new SpeechSynthesisUtterance(text), v = bestVoice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : 'en-US';
    u.rate = 0.95;
    u.pitch = 1.05;
    u.onend = u.onerror = () => { if (mine === turn) { reading = false; duck(false); } };
    reading = true;
    duck(true);
    root.speechSynthesis.speak(u);
  }
  const say = (id) => lines([id]);
  const slug = (s) => 'bring-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const bringMe = (item) => lines([slug(item)], `Bring me ${item}!`);
  function call(kind, n, name, intro) {
    if (kind === 'list') return speak(name);
    return lines([...(intro ? [intro] : []), ...(kind === '90' ? [] : [`let-${name[0]}`]), `n${n}`], name.replace(' ', ', '));
  }

  function setMuted(m) {
    if (m === muted) return;
    muted = m;
    if (m) { hush(); if (looping) looping.stop(); }
    music(wanted);
  }
  function setMusic(on) {
    if (on === musicOn) return;
    musicOn = on;
    music(wanted);
  }
  root.SOUND = { wake, play, loop, quiet: duck, music, ready, tempo, dip, setMusic, say, speak, call, bringMe, setMuted, slug, hush, fetchPack, get tune() { return current && current.id; }, get speaking() { return speaking; } };
})(window);
