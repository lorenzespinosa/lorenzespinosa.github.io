/* Movement shared by every screen: bulbs that react, points that fly to the score, and small nudges. All of it stops with reduced motion. */
(function (root) {
  'use strict';
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');

  /* The sign answers: a wave up both sides for right, a blackout flicker for wrong, a sparkle for a win.
     Only size and see-through change, because the graphics chip does those alone. Animating the glow itself repaints every bulb and drops frames. */
  const DIM = 0.16, flash = (size) => [{ opacity: 0, scale: 1 }, { opacity: 1, scale: size }, { opacity: 0, scale: 1 }]; // the lit bulb that lies ready on top, see style.css
  const MOODS = {
    good: (y) => ({ frames: flash(1.7), on: '::after', time: { delay: (1 - y) * 380, duration: 340, iterations: 2, easing: 'ease-out' } }),
    bad: () => ({ frames: [{ opacity: DIM }, { opacity: DIM, offset: 0.35 }, { opacity: 1 }, { opacity: DIM, offset: 0.7 }, { opacity: 1 }], time: { duration: 620 } }),
    win: () => ({ frames: flash(1.8), on: '::after', time: { delay: Math.random() * 900, duration: 300, iterations: 6, easing: 'ease-in-out' } }),
  };
  function mood(name) {
    if (calm.matches) return;
    const box = document.getElementById('bulbs'), tall = box.clientHeight || 1, bulbs = [...box.children], tops = bulbs.map((b) => b.offsetTop);
    bulbs.forEach((b, i) => {
      const { frames, on, time } = MOODS[name](tops[i] / tall);
      b.animate(frames, { ...time, pseudoElement: on });
    });
    if (WORD[name]) requestAnimationFrame(() => document.querySelectorAll('#stage :is(.word, .pts)').forEach((w) => w.animate(...WORD[name]))); // after the screen is redrawn
  }
  /* The word on the sign answers too: a jump for right, a head shake for wrong. */
  const WORD = {
    good: [[{ translate: '0 0', scale: '1 1' }, { translate: '0 4%', scale: '1.06 .88', offset: 0.18 }, { translate: '0 -14%', scale: '.97 1.06', offset: 0.48 }, { translate: '0 0', scale: '1.05 .93', offset: 0.78 }, { translate: '0 0', scale: '1 1' }], { duration: 460, easing: 'ease-out' }],
    bad: [[0, -3.4, 3.2, -2.4, 1.6, 0].map((x) => ({ translate: `${x}vw 0`, rotate: `${x * 0.5}deg` })), { duration: 340, easing: 'ease-in-out' }],
  };

  /* A tile whose score went up gets a jump and a flying "+10". */
  let before = null;
  function scores(teams) {
    const now = teams.map((t) => t.score), was = before;
    before = now;
    if (calm.matches || !was || was.length !== now.length) return;
    document.querySelectorAll('#bar .score').forEach((tile, i) => {
      const up = now[i] - was[i];
      if (up <= 0) return;
      const total = tile.querySelector('b'), from = tile.getBoundingClientRect(), fly = document.createElement('div');
      fly.className = 'fly';
      fly.textContent = `+${up}`;
      fly.style.left = `${from.left + from.width / 2}px`;
      fly.style.top = `${from.top + from.height / 2}px`;
      document.body.append(fly);
      if (total) total.textContent = was[i]; // the number changes when the points arrive
      const dx = root.innerWidth / 2 - (from.left + from.width / 2), dy = root.innerHeight * 0.45 - (from.top + from.height / 2);
      fly.animate([
        { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(.8)`, opacity: 0 },
        { transform: `translate(-50%, -50%) translate(${dx * 0.8}px, ${dy * 0.45}px) scale(.7)`, opacity: 1, offset: 0.4 },
        { transform: 'translate(-50%, -50%) scale(.55)', opacity: 1 },
      ], { duration: 560, easing: 'cubic-bezier(.4, 0, .8, .6)' }).onfinish = () => {
        fly.remove();
        if (total) total.textContent = now[i];
        root.FX.play('points');
        if (tile.isConnected) tile.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09, 1.2)' }, { transform: 'scale(.98)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
      };
    });
  }
  /* A quick knock, such as the wheel's pointer being hit by a peg. */
  const knock = (el, deg) => { if (el && !calm.matches) el.animate([{ rotate: '0deg' }, { rotate: `${deg}deg` }, { rotate: `${-deg * 0.35}deg` }, { rotate: '0deg' }], { duration: 150 }); };

  root.MOTION = { mood, scores, knock };
})(window);
