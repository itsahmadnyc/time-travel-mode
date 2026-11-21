/* One page-load moment: the playhead slides from today back to 1996, stopping at each era on the way. */
(() => {
  const T = self.TTM;
  const MIN = 1980, MAX = T.PRESENT;
  const pct = y => ((y - MIN) / (MAX - MIN)) * 100;
  const $ = id => document.getElementById(id);

  const ticks = $('ticks');
  const eraYears = new Set(T.ERAS.map(e => e.year));
  for (let y = MIN; y <= MAX; y++) {
    const t = document.createElement('span');
    t.className = 'tick' + (eraYears.has(y) ? ' era' : y % 5 === 0 ? ' major' : '');
    t.style.left = pct(y) + '%';
    ticks.append(t);
  }
  $('endYear').textContent = MAX;

  const head = $('playhead');
  const yearEl = $('demoYear');
  const nameEl = $('demoName');
  const root = document.documentElement;

  function show(y) {
    head.style.left = pct(y) + '%';
    yearEl.textContent = y;
    const e = T.ERAS.find(x => x.year === y);
    if (e) {
      nameEl.textContent = e.name;
      root.style.setProperty('--ink', e.ink);
    }
  }

  const target = 1996;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(target); return; }

  show(MAX);
  let y = MAX;
  const tick = () => {
    y -= 1;
    show(y);
    if (y > target) setTimeout(tick, eraYears.has(y) ? 420 : 38);
  };
  setTimeout(tick, 700);
})();
