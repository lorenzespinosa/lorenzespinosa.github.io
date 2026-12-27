/* The buttons on the search pages. Without this script the lists are still there to read. */
(function () {
  'use strict';
  const items = (box) => [...document.getElementById(box.dataset.list).children];
  document.querySelectorAll('.use').forEach((box) => {
    const out = box.querySelector('.picked');
    let left = []; // every item comes up once before any comes back
    box.hidden = false;
    box.querySelector('[data-do="pick"]').addEventListener('click', () => {
      if (!left.length) left = items(box);
      const i = Math.floor(Math.random() * left.length), li = left[i];
      left = left.filter((_, k) => k !== i);
      out.textContent = li.dataset.say || li.textContent;
    });
    box.querySelector('[data-do="copy"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget, usual = btn.dataset.usual || btn.textContent;
      btn.dataset.usual = usual;
      try {
        await navigator.clipboard.writeText(items(box).map((li) => li.dataset.copy || li.textContent).join('\n'));
        btn.textContent = 'Copied';
      } catch { btn.textContent = 'Could not copy. Select the list by hand.'; }
      setTimeout(() => { btn.textContent = usual; }, 2500);
    });
  });
  document.querySelectorAll('[data-do="print"]').forEach((b) => { b.hidden = false; b.addEventListener('click', () => print()); });
})();
