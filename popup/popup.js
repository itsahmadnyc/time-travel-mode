/* Time Travel Mode — popup controller. */
const T = self.TTM;
const $ = sel => document.querySelector(sel);

const MIN_YEAR = 1980;
const MAX_YEAR = T.PRESENT;

let tab = null;
let host = '';
let status = { active: false, era: null };
let settings = { era: '1996', effects: T.defaultEffects(), sites: {} };
let selected = '1996';
let blocked = false;
let shownYear = null;

const pct = y => Math.min(100, ((y - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100);

/* ---------------- messaging ---------------- */
async function send(msg) {
  try {
    return await chrome.tabs.sendMessage(tab.id, msg);
  } catch (_) {
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content/eras.css'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['shared/eras.js', 'content/content.js'] });
    return await chrome.tabs.sendMessage(tab.id, msg);
  }
}

async function loadSettings() {
  const s = await chrome.storage.sync.get({ era: '1996', effects: {}, sites: {} });
  settings = { era: s.era, effects: { ...T.defaultEffects(), ...s.effects }, sites: s.sites || {} };
}

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2000);
}

/* ---------------- timeline ---------------- */
function buildTimeline() {
  const ticks = $('#ticks');
  const eraYears = new Set(T.ERAS.map(e => e.year));
  for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
    const t = document.createElement('span');
    t.className = 'tick' + (eraYears.has(y) ? ' era' : y % 5 === 0 ? ' major' : '');
    t.style.left = pct(y) + '%';
    ticks.append(t);
  }

  const stops = $('#stops');
  T.ERAS.forEach(e => {
    const b = document.createElement('button');
    b.className = 'stop';
    b.setAttribute('role', 'radio');
    b.dataset.id = e.id;
    b.title = `${e.year}: ${e.name}`;
    b.innerHTML = '<span class="y"></span><small></small>';
    b.querySelector('.y').textContent = e.year;
    b.querySelector('small').textContent = e.short;
    b.addEventListener('click', () => choose(e.id));
    stops.append(b);
  });
  $('#rulerEnd').textContent = MAX_YEAR;
}

function animateYear(to) {
  const el = $('#year');
  const from = shownYear == null ? to : shownYear;
  shownYear = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
  const start = performance.now();
  const dur = 320;
  cancelAnimationFrame(animateYear.raf);
  const frame = now => {
    const k = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(from + (to - from) * eased);
    if (k < 1) animateYear.raf = requestAnimationFrame(frame);
  };
  animateYear.raf = requestAnimationFrame(frame);
}

/* ---------------- rendering ---------------- */
function renderFx() {
  const box = $('#fx');
  box.replaceChildren();
  T.EFFECTS.forEach(fx => {
    const l = document.createElement('label');
    l.className = 'fx-row';
    l.innerHTML = '<span class="txt"><b></b><small></small></span><input type="checkbox" class="switch">';
    l.querySelector('b').textContent = fx.label;
    l.querySelector('small').textContent = fx.hint;
    const input = l.querySelector('input');
    input.checked = !!settings.effects[fx.id];
    input.addEventListener('change', async () => {
      settings.effects[fx.id] = input.checked;
      await chrome.storage.sync.set({ effects: settings.effects });
      renderFxMeta();
    });
    box.append(l);
  });
  renderFxMeta();
}

function renderFxMeta() {
  const on = T.EFFECTS.filter(f => settings.effects[f.id]).length;
  $('#fxCount').textContent = `${on} of ${T.EFFECTS.length} on`;
  $('#allfx').textContent = on === T.EFFECTS.length ? 'Reset' : 'Turn all on';
}

function render() {
  const e = T.era(selected);
  const live = status.active;
  document.documentElement.style.setProperty('--ink', e.ink);

  animateYear(e.year);
  $('#eraName').textContent = e.name;
  $('#eraTag').textContent = e.tagline;
  $('#playhead').style.left = pct(e.year) + '%';
  const future = e.year > MAX_YEAR;
  $('#playhead').classList.toggle('future', future);
  $('#rulerEnd').textContent = future ? `${MAX_YEAR} → ${e.year}` : MAX_YEAR;
  document.querySelectorAll('.stop[data-id]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.id === selected)));

  $('#state').classList.toggle('on', live);
  $('#stateText').textContent = live ? `On, showing ${status.era}` : 'Off';

  const go = $('#go');
  const viewingSelected = live && status.era === selected;
  go.classList.toggle('back-today', viewingSelected);
  go.textContent = viewingSelected ? 'Back to today' : `Travel to ${e.year}`;

  $('#rememberYear').textContent = e.year;
  $('#remember').checked = !!(host && settings.sites[host]);
  $('#blocked').hidden = !blocked;
  ['#go', '#remember', '#postcard', '#guestbook'].forEach(s => { $(s).disabled = blocked; });
}

/* ---------------- actions ---------------- */
async function choose(id) {
  if (id === selected) return;
  selected = id;
  await chrome.storage.sync.set({ era: id });
  if (host && settings.sites[host]) {
    settings.sites[host] = id;
    await chrome.storage.sync.set({ sites: settings.sites });
  }
  // already travelling: jump straight to the new year
  if (status.active && !blocked) {
    if (settings.effects.sound) SFX.zap();
    status = await send({ type: 'apply', era: id });
  }
  render();
}

async function go() {
  if (blocked) return;
  if (status.active && status.era === selected) {
    if (settings.effects.sound) SFX.powerDown();
    status = await send({ type: 'off' });
  } else {
    if (settings.effects.sound) SFX.modem();
    status = await send({ type: 'apply', era: selected });
  }
  render();
}

async function setRemember(on) {
  if (!host) return;
  if (on) settings.sites[host] = selected;
  else delete settings.sites[host];
  await chrome.storage.sync.set({ sites: settings.sites });
  if (on && !status.active) {
    status = await send({ type: 'apply', era: selected });
  }
  toast(on ? `${host} will always open in ${selected}` : `${host} will open normally`);
  render();
}

async function makePostcard() {
  const label = $('#postcardLabel');
  $('#postcard').disabled = true;
  label.textContent = 'Saving…';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'postcard', tabId: tab.id, windowId: tab.windowId });
    toast(res && res.ok ? 'Postcard saved to Downloads' : 'This page can’t be captured. Try a regular website.');
  } catch (_) {
    toast('This page can’t be captured. Try a regular website.');
  }
  label.textContent = 'Save postcard';
  $('#postcard').disabled = false;
}

function showFx(open) {
  $('#view-main').hidden = open;
  $('#view-fx').hidden = !open;
  (open ? $('#closeFx') : $('#openFx')).focus({ focusVisible: false });
}

function step(dir) { choose(T.nextEra(selected, dir).id); }

/* ---------------- init ---------------- */
async function init() {
  buildTimeline();

  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await loadSettings();
  try { host = new URL(tab.url).hostname; } catch (_) { host = ''; }

  try {
    status = await send({ type: 'status' });
    if (status && status.host) host = status.host;
  } catch (_) {
    blocked = true;
    status = { active: false };
  }

  $('#site').textContent = host || 'this page';
  $('#siteName').textContent = host || 'this site';
  selected = status.active ? status.era : (settings.sites[host] || settings.era);
  renderFx();
  render();

  $('#go').addEventListener('click', go);
  $('#remember').addEventListener('change', e => setRemember(e.target.checked));
  $('#openFx').addEventListener('click', () => showFx(true));
  $('#closeFx').addEventListener('click', () => showFx(false));
  $('#postcard').addEventListener('click', makePostcard);
  $('#guestbook').addEventListener('click', async () => { await send({ type: 'guestbook' }); window.close(); });
  $('#guide').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('welcome/welcome.html') }));
  $('#allfx').addEventListener('click', async () => {
    const allOn = T.EFFECTS.every(f => settings.effects[f.id]);
    settings.effects = allOn ? T.defaultEffects() : Object.fromEntries(T.EFFECTS.map(f => [f.id, true]));
    await chrome.storage.sync.set({ effects: settings.effects });
    renderFx();
  });

  document.addEventListener('keydown', e => {
    if (!$('#view-main').hidden) {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    }
    if (e.key === 'Escape' && !$('#view-fx').hidden) showFx(false);
  });
}

init();
