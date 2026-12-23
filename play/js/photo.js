/* Pictures for the scoreboard, from the webcam or a file. They stay in this browser and are never sent anywhere. */
(function (root) {
  'use strict';
  const L = root.LOGIC, esc = L.esc;
  const DB = 'oh-its-on', STORE = 'pics';
  const LENS = 640, WORK = 1600, QUALITY = 0.85, MAX_ZOOM = 4, COUNT = 3, NUDGE = 24;
  let H = null;
  const connect = (host) => { H = host; };

  /* ---- The store: kept apart from the game, because undo copies the whole game after every move ---- */
  const urls = new Map(); // picture id -> an address the page can show
  let opening = null;
  const show = (id, bytes) => urls.set(id, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })));
  const forget = (id) => { URL.revokeObjectURL(urls.get(id)); urls.delete(id); };
  function open() {
    opening = opening || new Promise((done, fail) => {
      const ask = root.indexedDB.open(DB, 1);
      ask.onupgradeneeded = () => ask.result.createObjectStore(STORE);
      ask.onsuccess = () => done(ask.result);
      ask.onerror = () => fail(ask.error);
      ask.onblocked = () => fail(new Error('blocked'));
    });
    return opening;
  }
  async function work(mode, fn) {
    const db = await open();
    return new Promise((done, fail) => {
      const t = db.transaction(STORE, mode), out = fn(t.objectStore(STORE));
      t.oncomplete = () => done(out && out.result);
      t.onerror = t.onabort = () => fail(t.error);
    });
  }
  /* At the start: show what is saved, and throw away pictures that no player and no undo step uses any more. */
  async function load(used) {
    try {
      const [ids, bytes] = await Promise.all([work('readonly', (s) => s.getAllKeys()), work('readonly', (s) => s.getAll())]);
      const keep = used();
      ids.forEach((id, i) => { if (keep.has(id) && !urls.has(id)) show(id, bytes[i]); });
      const old = ids.filter((id) => !keep.has(id));
      if (old.length) await work('readwrite', (s) => { old.forEach((id) => s.delete(id)); });
    } catch { /* no storage here: pictures still work until the page closes */ }
  }
  let wipes = 0; // photos still being opened when everything is wiped must not come back
  async function clear() {
    wipes++;
    [...urls.keys()].forEach(forget);
    if (!root.indexedDB) return; // then nothing was ever kept
    await work('readwrite', (s) => { s.clear(); });
  }
  const src = (id) => urls.get(id);
  const has = (t) => !!t.pic && urls.has(t.pic);
  const face = (t) => (has(t) ? `<img class="face" src="${urls.get(t.pic)}" alt="" decoding="sync" draggable="false">` : `<span class="face" aria-hidden="true">${esc(([...t.name.trim()][0] || '?').toUpperCase())}</span>`);

  /* ---- The picture screen: choose, camera, then place it in the square ---- */
  let job = null; // { title, has, save, remove, step, error, pic, x, y, zoom, count }
  let stream = null, turn = 0, ticking = 0;
  const canCamera = () => !!(root.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const set = (more) => { job = { ...job, ...more }; H.redraw(); };

  function stopCamera() {
    clearInterval(ticking);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    if (job) job = { ...job, count: 0, saving: false };
  }
  function stop() { // whatever closes the screen also lets go of the camera
    if (!job) return;
    turn++;
    stopCamera();
    job = null;
  }
  function start(what, file) {
    job = { ...what, step: 'choose', error: '', pic: null, x: 0, y: 0, zoom: 1, count: 0 };
    H.modal('photo');
    if (file) take(file);
  }

  const CAMERA_TROUBLE = {
    NotAllowedError: 'The camera is blocked. Allow it next to the web address, or pick a file.', NotFoundError: 'No camera found. Pick a file instead.',
    NotReadableError: 'Another app is using the camera. Close it and try again.',
  };
  async function camera() {
    const my = ++turn;
    set({ step: 'wait', error: '' });
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' }, audio: false });
      if (my !== turn) return s.getTracks().forEach((t) => t.stop()); // closed while the browser was asking
      stream = s;
      video.srcObject = s;
      await video.play();
      if (my === turn) set({ step: 'camera' });
    } catch (e) {
      if (my !== turn) return;
      stopCamera();
      set({ step: 'choose', error: CAMERA_TROUBLE[e.name] || 'The camera did not start. Pick a file instead.' });
    }
  }
  function snap() { // three seconds to get everybody in
    if (!stream || job.count) return;
    job.count = COUNT;
    H.redraw();
    root.FX.play('tock');
    clearInterval(ticking);
    ticking = setInterval(() => {
      if (!job || job.step !== 'camera') return clearInterval(ticking);
      job.count--;
      if (job.count > 0) { root.FX.play('tock'); document.getElementById('snapcount').textContent = job.count; return; }
      clearInterval(ticking);
      root.FX.play('show');
      const pic = shrink(video, video.videoWidth, video.videoHeight);
      stopCamera();
      place(pic);
    }, 1000);
  }

  function shrink(from, w, h, most = WORK) {
    const k = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(from, 0, 0, c.width, c.height);
    return c;
  }
  const HEIC = /hei[cf]$/i;
  async function take(file) {
    if (!job || !file) return;
    const my = ++turn, heic = HEIC.test(file.type) || HEIC.test(file.name);
    stopCamera();
    if (file.type && !file.type.startsWith('image/')) return set({ step: 'choose', error: 'That is not a picture. Try a JPG or PNG.' });
    try {
      const pic = await opened(file, WORK);
      if (my === turn) place(pic);
    } catch {
      if (my === turn) set({ step: 'choose', error: heic ? 'This browser can’t open iPhone HEIC photos. Save it as a JPG first.' : 'That picture can’t be opened. Try a JPG or PNG.' });
    }
  }
  async function opened(file, most) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((done, fail) => { img.onload = done; img.onerror = fail; img.src = url; });
      if (!img.naturalWidth) throw new Error('empty');
      return shrink(img, img.naturalWidth, img.naturalHeight, most);
    } finally { URL.revokeObjectURL(url); }
  }
  const jpeg = async (canvas) => { const blob = await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', QUALITY); }); return blob && blob.arrayBuffer(); };
  async function store(bytes) {
    const id = `p${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    show(id, bytes);
    try { await work('readwrite', (s) => { s.put(bytes, id); }); } catch { H.toast('This browser can’t keep pictures. It’s here until you close the page.'); }
    return id;
  }
  /* A whole photo, not cut to a square. Gives back its id and shape, or nothing if it can't be opened. */
  async function keep(file, most) {
    const was = wipes;
    try {
      const pic = await opened(file, most), paper = document.createElement('canvas');
      paper.width = pic.width;
      paper.height = pic.height;
      const g = paper.getContext('2d');
      g.fillStyle = '#fff8f1'; // see-through pictures get a paper background
      g.fillRect(0, 0, paper.width, paper.height);
      g.drawImage(pic, 0, 0);
      const bytes = await jpeg(paper);
      return bytes && was === wipes ? { id: await store(bytes), r: Math.round((pic.width / pic.height) * 1000) / 1000 } : null;
    } catch { return null; }
  }
  /* Faces sit in the upper half of tall photos, so those start a little higher. */
  function place(pic) {
    const k = LENS / Math.min(pic.width, pic.height), tall = Math.max(0, pic.height * k - LENS);
    set({ step: 'place', error: '', pic, zoom: 1, x: 0, y: tall * 0.2, count: 0 });
  }

  /* ---- The square ---- */
  const video = document.createElement('video'), lens = document.createElement('canvas');
  video.muted = true;
  video.playsInline = true;
  lens.width = lens.height = LENS;
  lens.tabIndex = 0;
  lens.setAttribute('role', 'img');
  lens.setAttribute('aria-label', 'Your picture. Drag it, or use the arrow keys, to move it.');
  function paint(target = lens) {
    const { pic, zoom } = job, k = (LENS / Math.min(pic.width, pic.height)) * zoom, w = pic.width * k, h = pic.height * k, s = target.width / LENS;
    const hold = (v, size) => Math.min((size - LENS) / 2, Math.max((LENS - size) / 2, v)); // no empty edges
    job.x = hold(job.x, w);
    job.y = hold(job.y, h);
    const g = target.getContext('2d');
    g.fillStyle = '#fff8f1'; // see-through pictures get a paper background
    g.fillRect(0, 0, target.width, target.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(pic, ((LENS - w) / 2 + job.x) * s, ((LENS - h) / 2 + job.y) * s, w * s, h * s);
  }
  const move = (dx, dy) => { job.x += dx; job.y += dy; paint(); };
  function zoom(z) {
    const was = job.zoom;
    job.zoom = Math.min(MAX_ZOOM, Math.max(1, z));
    job.x *= job.zoom / was; // zoom around the middle of the square
    job.y *= job.zoom / was;
    paint();
    const slider = document.getElementById('photozoom');
    if (slider) slider.value = job.zoom;
  }
  let drag = null;
  lens.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; lens.setPointerCapture(e.pointerId); });
  lens.addEventListener('pointermove', (e) => {
    if (!drag || !job) return;
    const k = LENS / lens.getBoundingClientRect().width;
    move((e.clientX - drag[0]) * k, (e.clientY - drag[1]) * k);
    drag = [e.clientX, e.clientY];
  });
  for (const end of ['pointerup', 'pointercancel']) lens.addEventListener(end, () => { drag = null; });
  lens.addEventListener('wheel', (e) => { e.preventDefault(); if (job) zoom(job.zoom * (1 - e.deltaY * 0.002)); }, { passive: false });
  lens.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE] }[e.key];
    if (by && job) { e.preventDefault(); move(...by); }
  });

  async function save() {
    if (!job || job.step !== 'place' || job.saving) return;
    job.saving = true;
    const { save: done, size } = job, out = document.createElement('canvas'), my = turn;
    out.width = out.height = size;
    paint(out);
    const bytes = await jpeg(out);
    if (my !== turn || !job) return; // closed in the meantime
    if (!bytes) return set({ saving: false, step: 'choose', error: 'That picture can’t be saved. Try another one.' });
    H.close();
    done(await store(bytes));
    root.FX.play('good');
  }

  /* ---- Drawing ---- */
  function modal() {
    const { btn } = H, { step, error, title } = job, cancel = btn('close', 'Cancel'), alert = error ? `<p role="alert"><b>${error}</b></p>` : '';
    const file = '<input type="file" id="photofile" accept="image/*" tabindex="-1" aria-hidden="true">';
    if (step === 'wait') return `<h2>${title}</h2><div class="lens wait">Say yes to the camera</div><div class="row">${cancel}</div>`;
    if (step === 'camera') return `<h2>${title}</h2><div class="lens" data-slot="video">${job.count ? `<b id="snapcount">${job.count}</b>` : ''}</div><div class="row">${cancel}${btn('photosnap', 'Take the picture', { c: 'go', off: !!job.count })}</div>`;
    if (step === 'place') return `<h2>${title}</h2><div class="lens" data-slot="lens"></div>
      <label class="zoom"><span>Zoom</span><input type="range" id="photozoom" data-photo="zoom" min="1" max="${MAX_ZOOM}" step="0.01" value="${job.zoom}"></label><p class="hint">Drag the picture to move it.</p>
      <div class="row">${btn('photoagain', 'Try another')}${btn('photosave', 'Save', { c: 'go' })}</div>`;
    return `<h2>${title}</h2>${alert}<div class="ways">${canCamera() ? btn('photocam', 'Use the camera', { c: 'go' }) : ''}${btn('photopick', 'Pick a file', { c: canCamera() ? '' : 'go' })}</div>
      <p class="hint">Or drop a picture here. It stays on this computer.</p>${file}<div class="row">${job.has ? btn('photoremove', 'Remove the picture') : ''}${cancel}</div>`;
  }
  function mount() { // the live picture survives when the screen around it is drawn again
    const slot = document.querySelector('[data-slot]');
    if (!slot || !job) return;
    if (slot.dataset.slot === 'video') { slot.prepend(video); video.play().catch(() => { /* it plays once the camera sends a picture */ }); }
    else { slot.append(lens); paint(); }
  }

  /* ---- Files dropped on the page. Anywhere else, a dropped picture would replace the whole game. ---- */
  const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const light = (row) => document.querySelectorAll('.team.over').forEach((x) => { if (x !== row) x.classList.remove('over'); });
  document.addEventListener('dragover', (e) => {
    if (!files(e)) return;
    e.preventDefault();
    const row = e.target.closest && e.target.closest('.team');
    light(row);
    if (row) row.classList.add('over');
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) light(null); });
  document.addEventListener('drop', (e) => {
    if (!files(e)) return;
    e.preventDefault();
    light(null);
    const file = e.dataTransfer.files[0], row = e.target.closest && e.target.closest('.team');
    if (job) take(file);
    else if (row) H.dropped(Number(row.dataset.row), file);
    else H.many(e.dataTransfer.files);
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'photofile') take(e.target.files[0]); });
  root.addEventListener('pagehide', () => { if (job) H.close(); }); // coming back with the Back button finds no half-open camera

  const actions = {
    photocam: camera, photosnap: snap, photosave: save, photopick: () => document.getElementById('photofile').click(),
    photoagain: () => { turn++; set({ step: 'choose', pic: null, saving: false }); }, photoremove: () => { const { remove } = job; H.close(); remove(); },
  };
  root.PHOTO = { get wipes() { return wipes; }, connect, load, clear, has, src, keep, face, start, stop, modal, mount, actions, input: (el) => { if (job && job.pic) zoom(Number(el.value)); } };
})(window);
