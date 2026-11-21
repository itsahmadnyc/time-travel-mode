/* Time Travel Mode — content script.
   Toggles era classes on <html> (styles live in eras.css) and renders
   all floating period widgets inside a closed-off Shadow DOM. */
(() => {
  if (window.__ttm) return;
  window.__ttm = true;

  const T = self.TTM;
  const html = document.documentElement;
  const host = location.hostname || 'local-file';
  const SESSION_KEY = '__ttm_era';

  const S = { active: false, era: null, effects: T.defaultEffects(), counted: false };
  let ui = null;          // { root, shadow, cleanups: [] }
  let dialTimer = null;

  /* ---------------- settings ---------------- */
  async function loadSettings() {
    const s = await chrome.storage.sync.get({ era: '1996', effects: {}, sites: {} });
    return { era: s.era, effects: { ...T.defaultEffects(), ...s.effects }, sites: s.sites || {} };
  }

  function report() {
    try {
      chrome.runtime.sendMessage({ type: 'state', active: S.active, era: S.era }).catch(() => {});
    } catch (_) { /* extension reloaded */ }
  }

  function whenBody(fn) {
    if (document.body) fn();
    else document.addEventListener('DOMContentLoaded', fn, { once: true });
  }

  /* ---------------- activate / deactivate ---------------- */
  async function activate(eraId, { warp = true } = {}) {
    const settings = await loadSettings();
    const e = T.era(eraId);
    S.effects = settings.effects;
    S.era = e.id;
    S.active = true;
    try { sessionStorage.setItem(SESSION_KEY, e.id); } catch (_) {}

    html.classList.add('ttm-on');
    html.dataset.ttmEra = e.id;
    T.EFFECTS.forEach(fx => html.classList.toggle('ttm-fx-' + fx.id, !!S.effects[fx.id]));

    if (S.effects.dialup && warp !== 'quiet') {
      html.classList.remove('ttm-dialing');
      void html.offsetWidth;
      html.classList.add('ttm-dialing');
      clearTimeout(dialTimer);
      dialTimer = setTimeout(() => html.classList.remove('ttm-dialing'), 3600);
    }

    whenBody(() => {
      buildUI(e);
      if (warp === true) showWarp(e);
    });
    report();
  }

  function deactivate({ warp = true } = {}) {
    if (!S.active) return;
    const leaving = T.era(S.era);
    S.active = false;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (_) {}
    html.classList.remove('ttm-on', 'ttm-dialing');
    [...html.classList].filter(c => c.startsWith('ttm-fx-')).forEach(c => html.classList.remove(c));
    delete html.dataset.ttmEra;
    teardownUI();
    if (warp) showReturn(leaving);
    S.era = null;
    report();
  }

  /* ---------------- UI scaffolding ---------------- */
  function teardownUI() {
    if (!ui) return;
    ui.cleanups.forEach(fn => { try { fn(); } catch (_) {} });
    ui.root.remove();
    ui = null;
  }

  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    kids.flat().forEach(k => k != null && el.append(k));
    return el;
  }

  function buildUI(e) {
    teardownUI();
    const root = document.createElement('ttm-root');
    root.setAttribute('era', e.id);
    root.style.cssText = 'all:initial !important;position:fixed !important;inset:0 !important;z-index:2147483646 !important;pointer-events:none !important;display:block !important;';
    const shadow = root.attachShadow({ mode: 'open' });
    shadow.append(h('style', { text: WIDGET_CSS }));
    const layer = h('div', { class: 'layer', style: `--bo:${S.effects.chrome ? e.bottomOffset : 0}px;--accent:${e.accent}` });
    shadow.append(layer);
    ui = { root, shadow, layer, cleanups: [] };

    const fx = S.effects;
    const title = (document.title || host).replace(/\s+/g, ' ').trim().slice(0, 80);

    if (fx.crt) layer.append(h('div', { class: 'crt' }));
    if (fx.marquee) layer.append(marquee(e, title));
    if (fx.chrome) eraChrome(e, layer, title);
    if (fx.construction) layer.append(construction(e));
    if (fx.counter) counter(e).then(el => ui && ui.layer === layer && layer.append(el));
    if (fx.guestbook) layer.append(h('button', { class: 'gbbtn i', onclick: () => openGuestbook() }, h('span', { text: '✎' }), ' Sign my Guestbook!'));
    if (fx.cursor) sparkles(e, layer);

    html.append(root);
  }

  /* ---------------- widgets ---------------- */
  function marquee(e, title) {
    const text = e.marquee.replace('{title}', e.id === '1984' ? title.toUpperCase() : title);
    const track = h('div', { class: 'track' }, h('span', { text }), h('span', { text }));
    const bar = h('div', { class: 'marquee i' }, track,
      h('button', { class: 'mq-x', title: 'Hide banner', onclick: () => bar.remove() }, '×'));
    track.style.animationDuration = Math.max(14, text.length * 0.18) + 's';
    return bar;
  }

  function construction(e) {
    const el = h('div', { class: 'uc i', title: 'Click to dismiss', onclick: () => el.remove() });
    if (e.id === '1996') el.append(h('span', { class: 'cone', text: '🚧' }), h('b', { text: e.construction }), h('span', { class: 'cone', text: '🚧' }));
    else if (e.id === '1999') el.append(h('span', { class: 'warn', text: '⚠' }), h('span', { text: e.construction }), h('span', { class: 'ok', text: 'OK' }));
    else if (e.id === '2010') el.append(h('span', { class: 'tape' }), h('span', { text: '✎ ' + e.construction }));
    else el.append(h('span', { text: e.construction }));
    return el;
  }

  async function counter(e) {
    let n = 0;
    try {
      const { counters = {} } = await chrome.storage.local.get('counters');
      n = counters[host] ?? (1000 + Math.floor(Math.random() * 90000));
      if (!S.counted) { n += 1; S.counted = true; counters[host] = n; await chrome.storage.local.set({ counters }); }
    } catch (_) { n = 13370; }
    const digits = String(n).padStart(7, '0').split('');
    return h('div', { class: 'counter i', title: 'Visits to ' + host + ' while time travelling' },
      h('span', { class: 'lbl', text: e.counterLabel }),
      h('span', { class: 'odo' }, digits.map((d, i) => h('span', { class: 'dg', style: `--d:${i}`, text: d }))));
  }

  function sparkles(e, layer) {
    const field = h('div', { class: 'sparks' });
    layer.append(field);
    let last = 0;
    const onMove = ev => {
      const now = performance.now();
      if (now - last < 26) return;
      last = now;
      const s = h('span', { class: 'spark', text: e.spark[(Math.random() * e.spark.length) | 0] });
      s.style.left = ev.clientX + 'px';
      s.style.top = ev.clientY + 'px';
      s.style.color = e.sparkColors[(Math.random() * e.sparkColors.length) | 0];
      s.style.setProperty('--dx', (Math.random() * 40 - 20).toFixed(1) + 'px');
      s.style.setProperty('--dy', (Math.random() * 30 + 14).toFixed(1) + 'px');
      field.append(s);
      setTimeout(() => s.remove(), 900);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    ui.cleanups.push(() => window.removeEventListener('mousemove', onMove));
  }

  function clockText(ampm = true) {
    const d = new Date();
    if (!ampm) return d.toTimeString().slice(0, 8);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  function tick(el, fn, ms = 1000) {
    el.textContent = fn();
    const id = setInterval(() => { el.textContent = fn(); }, ms);
    ui.cleanups.push(() => clearInterval(id));
  }

  function eraChrome(e, layer, title) {
    const top = S.effects.marquee ? 36 : 10;

    if (e.id === '1984') {
      const clock = h('span', { class: 'right' });
      layer.append(h('div', { class: 'status i' },
        h('span', { text: 'TT-DOS v1.984' }), h('span', { text: 'MEM 640K OK' }),
        h('span', { text: 'A:\\' + host.toUpperCase() + '>' }), h('span', { class: 'cur', text: '█' }), clock));
      tick(clock, () => clockText(false));
    }

    if (e.id === '1996') {
      layer.append(h('div', { class: 'badges', style: `top:${top}px` },
        h('span', { class: 'b88 b1' }, h('b', { text: '56K' }), ' READY'),
        h('span', { class: 'b88 b2' }, 'HTML ', h('b', { text: '3.2' })),
        h('span', { class: 'b88 b3' }, h('b', { text: 'NEW!' })),
        h('span', { class: 'b88 b4' }, '800×600')));
      layer.append(h('div', { class: 'webring i' },
        h('a', { onclick: () => step(-1) , text: '« Prev' }),
        h('span', { text: '☆ TimeTravel WebRing ☆' }),
        h('a', { onclick: () => step(1), text: 'Next »' })));
    }

    if (e.id === '1999') {
      const clock = h('span', { class: 'clock' });
      const menu = h('div', { class: 'startmenu i hidden' },
        h('div', { class: 'side' }, h('span', {}, 'TimeTravel', h('b', { text: '98' }))),
        h('ul', {},
          h('li', { onclick: () => step(1) }, h('span', { text: '🕰️' }), 'Next Era'),
          h('li', { onclick: () => step(-1) }, h('span', { text: '⏪' }), 'Previous Era'),
          h('li', { onclick: () => { menu.classList.add('hidden'); openGuestbook(); } }, h('span', { text: '📖' }), 'Guestbook'),
          h('li', { onclick: () => { menu.classList.add('hidden'); postcard(); } }, h('span', { text: '🖼️' }), 'Save Postcard'),
          h('li', { class: 'sep' }),
          h('li', { onclick: () => deactivate() }, h('span', { text: '⏻' }), 'Return to Present...')));
      const startBtn = h('button', { class: 'start', onclick: ev => { ev.stopPropagation(); menu.classList.toggle('hidden'); startBtn.classList.toggle('down'); } },
        h('span', { class: 'logo', text: '⌛' }), h('b', { text: 'Start' }));
      const closeMenu = () => { menu.classList.add('hidden'); startBtn.classList.remove('down'); };
      document.addEventListener('click', closeMenu);
      ui.cleanups.push(() => document.removeEventListener('click', closeMenu));
      layer.append(menu, h('div', { class: 'taskbar i' },
        startBtn,
        h('div', { class: 'task' }, h('span', { text: '🌐' }), h('span', { class: 'ttl', text: title })),
        h('div', { class: 'tray' }, h('span', { title: 'Year 2000 compliant', text: '✔ Y2K' }), clock)));
      tick(clock, () => clockText(true), 10000);
    }

    if (e.id === '2005') {
      layer.append(h('div', { class: 'ribbon', style: `top:${top - 10}px` }, h('span', { text: 'BETA' })));
      layer.append(h('div', { class: 'burst', style: `top:${top + 56}px` }, h('span', {}, 'Web', h('b', { text: '2.0' }))));
    }

    if (e.id === '1989') {
      let pts = 0;
      const score = h('b', { text: '000000' });
      const add = n => { pts += n; score.textContent = String(pts).padStart(6, '0'); };
      const onClick = () => add(50);
      let lastY = window.scrollY;
      const onScroll = () => { const d = Math.abs(window.scrollY - lastY); lastY = window.scrollY; if (d) add(Math.min(20, Math.ceil(d / 40))); };
      window.addEventListener('click', onClick, true);
      window.addEventListener('scroll', onScroll, { passive: true });
      ui.cleanups.push(() => { window.removeEventListener('click', onClick, true); window.removeEventListener('scroll', onScroll); });
      layer.append(h('div', { class: 'hud', style: `top:${S.effects.marquee ? 34 : 6}px` },
        h('span', {}, '1UP ', score),
        h('span', {}, 'HI-SCORE ', h('b', { text: '050000' })),
        h('span', { class: 'lives', text: '♥ ♥ ♥' })));
      layer.append(h('div', { class: 'coin', text: 'INSERT COIN' }));
    }

    if (e.id === '2007') {
      const tracks = ['track_07_final_FINAL.mp3', 'summer_mix_2007.mp3', 'my_song_4_u.mp3', 'untitled (acoustic).mp3'];
      const name = h('span', { class: 't', text: 'now playing: ' + tracks[(Math.random() * tracks.length) | 0] });
      const btn = h('button', { title: 'Play / pause', text: '❚❚' });
      const player = h('div', { class: 'player i' }, btn, h('div', { class: 'meta' }, name, h('div', { class: 'bar' }, h('i'))));
      btn.addEventListener('click', () => { const p = player.classList.toggle('paused'); btn.textContent = p ? '▶' : '❚❚'; });
      layer.append(player);
      layer.append(h('div', { class: 'mood', style: `top:${top}px` }, 'Mood: ', h('b', { text: 'nostalgic' }), ' ♥'));
    }

    if (e.id === '2084') {
      ['tl', 'tr', 'bl', 'br'].forEach(c => layer.append(h('div', { class: 'hc ' + c, style: c[0] === 't' ? `top:${top}px` : '' })));
      const clock = h('span');
      layer.append(h('div', { class: 'readout', style: `top:${top + 6}px` },
        h('span', { text: 'T-LINK 2084 // STABLE' }), h('br'), clock));
      tick(clock, () => { const d = new Date(); return '2084' + d.toISOString().slice(4, 19).replace('T', ' '); }, 1000);
      const coords = h('div', { class: 'coords', text: 'X 0000  Y 0000' });
      const onMove = ev => { coords.textContent = `X ${String(ev.clientX).padStart(4, '0')}  Y ${String(ev.clientY).padStart(4, '0')}`; };
      window.addEventListener('mousemove', onMove, { passive: true });
      ui.cleanups.push(() => window.removeEventListener('mousemove', onMove));
      layer.append(coords);
    }

    if (e.id === '2010') {
      const sw = h('button', { class: 'switch i on', style: `top:${top}px`, title: 'Return to the present',
        onclick: () => { sw.classList.remove('on'); setTimeout(() => deactivate(), 260); } },
        h('span', { class: 'lab', text: 'TIME TRAVEL' }),
        h('span', { class: 'trk' }, h('span', { class: 'on-t', text: 'ON' }), h('span', { class: 'off-t', text: 'OFF' }), h('span', { class: 'knob' })));
      layer.append(sw);
    }
  }

  function step(dir) {
    const n = T.nextEra(S.era, dir);
    chrome.storage.sync.set({ era: n.id }).catch(() => {});
    activate(n.id);
  }

  function postcard() {
    try { chrome.runtime.sendMessage({ type: 'postcard-self' }).catch(() => {}); } catch (_) {}
  }

  /* ---------------- guestbook ---------------- */
  async function openGuestbook() {
    if (!ui) return;
    const old = ui.shadow.querySelector('.gb');
    if (old) { old.remove(); return; }
    const key = 'gb:' + host;
    const list = h('div', { class: 'gb-list' });
    const name = h('input', { placeholder: 'Your name', maxlength: '40' });
    const msg = h('textarea', { placeholder: 'Leave a message for this site…', maxlength: '400', rows: '3' });

    async function render() {
      const entries = (await chrome.storage.local.get(key))[key] || [];
      list.replaceChildren();
      if (!entries.length) list.append(h('p', { class: 'empty', text: 'No entries yet. Be the first to sign!' }));
      entries.slice().reverse().forEach(en => list.append(h('div', { class: 'entry' },
        h('div', { class: 'meta' }, h('b', { text: en.name || 'Anonymous' }), h('time', { text: new Date(en.t).toLocaleDateString() })),
        h('p', { text: en.msg }))));
    }

    async function sign(ev) {
      ev.preventDefault();
      const m = msg.value.trim();
      if (!m) { msg.focus(); return; }
      const entries = (await chrome.storage.local.get(key))[key] || [];
      entries.push({ name: name.value.trim(), msg: m, t: Date.now() });
      await chrome.storage.local.set({ [key]: entries.slice(-100) });
      msg.value = '';
      render();
    }

    const win = h('div', { class: 'gb win i' },
      h('div', { class: 'titlebar' }, h('span', { text: '📖 Guestbook — ' + host }), h('button', { class: 'x', title: 'Close', onclick: () => win.remove() }, '×')),
      h('div', { class: 'gb-body' }, list,
        h('form', { class: 'gb-form', onsubmit: sign }, name, msg, h('button', { class: 'btn', type: 'submit', text: 'Sign Guestbook' }))));
    // Keep page shortcuts from hijacking typing.
    ['keydown', 'keyup', 'keypress'].forEach(t => win.addEventListener(t, ev => ev.stopPropagation()));
    ui.layer.append(win);
    await render();
    msg.focus();
  }

  /* ---------------- transitions ---------------- */
  function overlay(cls, text, ms) {
    const layer = h('div', { class: 'fxlayer' });
    const shadow = layer.attachShadow({ mode: 'open' });
    shadow.append(h('style', { text: WIDGET_CSS }));
    const w = h('div', { class: cls, style: `--accent:${T.era(S.era || '1996').accent}` }, h('span', { text }));
    shadow.append(w);
    layer.style.cssText = 'all:initial !important;position:fixed !important;inset:0 !important;z-index:2147483647 !important;pointer-events:none !important;display:block !important;';
    html.append(layer);
    setTimeout(() => layer.remove(), ms);
    return w;
  }

  function showWarp(e) {
    const w = overlay('warp', String(e.year), 1300);
    w.style.setProperty('--accent', e.accent);
  }

  function showReturn(e) {
    const w = overlay('warp back', String(T.PRESENT), 1000);
    w.style.setProperty('--accent', e ? e.accent : '#fff');
  }

  /* ---------------- messaging ---------------- */
  chrome.runtime.onMessage.addListener((msg, _sender, send) => {
    (async () => {
      switch (msg && msg.type) {
        case 'status':
          return { active: S.active, era: S.era, host };
        case 'apply':
          await activate(msg.era, { warp: msg.warp !== false });
          return { active: true, era: S.era, host };
        case 'off':
          deactivate();
          return { active: false, era: null, host };
        case 'toggle': {
          if (S.active) { deactivate(); return { active: false, host }; }
          const s = await loadSettings();
          await activate(s.sites[host] || s.era);
          return { active: true, era: S.era, host };
        }
        case 'next': {
          const s = await loadSettings();
          const n = T.nextEra(S.active ? S.era : s.era, msg.dir || 1);
          await chrome.storage.sync.set({ era: n.id });
          await activate(n.id);
          return { active: true, era: n.id, host };
        }
        case 'guestbook':
          if (!S.active) { const s = await loadSettings(); await activate(s.sites[host] || s.era, { warp: false }); }
          if (!S.effects.guestbook) { /* open anyway even if the button is hidden */ }
          await new Promise(r => setTimeout(r, 60));
          openGuestbook();
          return { ok: true };
        case 'hide-ui':
          if (ui) ui.root.style.setProperty('visibility', msg.hide ? 'hidden' : 'visible', 'important');
          return { ok: true };
        default:
          return null;
      }
    })().then(send, err => send({ error: String(err) }));
    return true;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.effects && S.active) activate(S.era, { warp: 'quiet' });
  });

  /* ---------------- boot ---------------- */
  (async () => {
    let sess = null;
    try { sess = sessionStorage.getItem(SESSION_KEY); } catch (_) {}
    const s = await loadSettings();
    const era = s.sites[host] || sess;
    if (era) activate(era, { warp: false });
  })();

  /* ---------------- widget styles (Shadow DOM) ---------------- */
  const WIDGET_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .layer { position: fixed; inset: 0; pointer-events: none; font: 13px/1.3 system-ui, sans-serif;
    --ui-bg: #000080; --ui-fg: #ffff00; --ui-font: "Comic Sans MS", cursive; --ui-border: 3px ridge #c0c0c0;
    --ui-radius: 0px; --ui-shadow: none; --title-bg: linear-gradient(90deg,#ff00ff,#00ffff); --title-fg: #000;
    --btn-bg: #c0c0c0; --btn-fg: #000; --btn-border: 2px outset #fff; --btn-radius: 0px; }
  .i { pointer-events: auto; }
  button { font: inherit; cursor: pointer; }

  :host([era="1984"]) .layer { --ui-bg:#020a03; --ui-fg:#39ff6a; --ui-font:"Courier New",monospace; --ui-border:1px solid #39ff6a;
    --ui-shadow:0 0 14px rgba(57,255,106,.35); --title-bg:#39ff6a; --title-fg:#020a03; --btn-bg:transparent; --btn-fg:#39ff6a; --btn-border:1px solid #39ff6a; }
  :host([era="1999"]) .layer { --ui-bg:#c0c0c0; --ui-fg:#000; --ui-font:Tahoma,"MS Sans Serif",sans-serif; --ui-border:2px solid;
    --title-bg:linear-gradient(90deg,#000080,#1084d0); --title-fg:#fff; --btn-bg:#c0c0c0; --btn-fg:#000; --btn-border:2px solid; }
  :host([era="2005"]) .layer { --ui-bg:linear-gradient(#ffffff,#f1f8e6); --ui-fg:#333; --ui-font:"Trebuchet MS","Lucida Grande",sans-serif; --ui-border:1px solid #b5d68c;
    --ui-radius:14px; --ui-shadow:0 8px 24px rgba(60,90,10,.22); --title-bg:linear-gradient(180deg,rgba(255,255,255,.45) 0 50%,transparent 50%),linear-gradient(#a8e04a,#62a80c);
    --title-fg:#fff; --btn-bg:linear-gradient(180deg,rgba(255,255,255,.5) 0 48%,transparent 52%),linear-gradient(#ffb347,#ff7a00); --btn-fg:#fff; --btn-border:1px solid #e06a00; --btn-radius:12px; }
  :host([era="2010"]) .layer { --ui-bg:linear-gradient(#fbfaf7,#e9e4da); --ui-fg:#4b4136; --ui-font:"Helvetica Neue",Helvetica,Arial,sans-serif; --ui-border:1px solid #a89c88;
    --ui-radius:10px; --ui-shadow:0 6px 18px rgba(40,25,10,.3),inset 0 1px 0 #fff; --title-bg:#6b4a2f; --title-fg:#f5e9d6;
    --btn-bg:linear-gradient(#fdfdfd,#d9d6d0); --btn-fg:#4b4136; --btn-border:1px solid #a39784; --btn-radius:8px; }
  :host([era="1989"]) .layer { --ui-bg:linear-gradient(#4a5ff0,#1a2588); --ui-fg:#fff; --ui-font:"Lucida Console","Courier New",monospace; --ui-border:3px solid #fff;
    --ui-radius:4px; --ui-shadow:0 0 0 3px #000; --title-bg:#ffe27a; --title-fg:#000; --btn-bg:linear-gradient(#4a5ff0,#1a2588); --btn-fg:#fff; --btn-border:3px solid #fff; --btn-radius:4px; }
  :host([era="2007"]) .layer { --ui-bg:#1a0022; --ui-fg:#ffd6f0; --ui-font:Verdana,Tahoma,sans-serif; --ui-border:1px solid #ff3cac;
    --ui-radius:8px; --ui-shadow:0 0 16px rgba(255,60,172,.45); --title-bg:linear-gradient(#ff7ac6,#e0218a); --title-fg:#fff;
    --btn-bg:linear-gradient(#ff7ac6,#e0218a); --btn-fg:#fff; --btn-border:1px solid #ff9bd5; --btn-radius:4px; }
  :host([era="2084"]) .layer { --ui-bg:rgba(255,255,255,.82); --ui-fg:#2a2470; --ui-font:"Bahnschrift Light","Segoe UI",sans-serif; --ui-border:1px solid rgba(120,110,210,.3);
    --ui-radius:16px; --ui-shadow:0 10px 30px rgba(120,100,255,.22); --title-bg:linear-gradient(100deg,#5b8cff,#b57bff,#ff86c8); --title-fg:#fff;
    --btn-bg:rgba(255,255,255,.9); --btn-fg:#2a2470; --btn-border:1px solid rgba(120,110,210,.35); --btn-radius:999px; }
  :host([era="1999"]) :is(.win, .uc, .counter, .gbbtn) { border-color:#fff #404040 #404040 #fff; }
  :host([era="1989"]) .dg { background:#10175a; color:#ffe27a; border:2px solid #fff; border-radius:0; }
  :host([era="1989"]) .dg:last-child { color:inherit; }
  :host([era="2007"]) .dg { background:linear-gradient(#ff7ac6 0 49%,#e0218a 51%); }
  :host([era="2084"]) .dg { background:#fff; color:#4a3de0; border:1px solid rgba(120,110,210,.3); border-radius:6px; font-family:Bahnschrift,sans-serif; }
  :host([era="2084"]) .dg:last-child { color:#ff5fb4; }
  :host([era="1989"]) .marquee, :host([era="2084"]) .marquee { letter-spacing:.12em; }
  :host([era="2084"]) .marquee { backdrop-filter: blur(10px); border-bottom:1px solid rgba(120,110,210,.25); font-weight:400; letter-spacing:.2em; }
  :host([era="1989"]) .marquee { text-shadow:2px 2px 0 #000; }
  :host([era="2007"]) .uc { font-style:italic; }

  /* ---- 1989 HUD ---- */
  .hud { position: fixed; left: 16px; right: 16px; display: flex; gap: 32px; font: 700 14px "Lucida Console", monospace; letter-spacing: .1em;
    color: #fff; text-shadow: 2px 0 #000, -2px 0 #000, 0 2px #000, 0 -2px #000; }
  .hud b { color: #ffe27a; }
  .hud .lives { margin-left: auto; color: #ff5f6d; }
  .coin { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); font: 700 16px "Lucida Console", monospace; letter-spacing: .24em;
    color: #ffe27a; text-shadow: 2px 0 #000, -2px 0 #000, 0 2px #000, 0 -2px #000; animation: blink 1s steps(1) infinite; }

  /* ---- 2007 player + mood ---- */
  .player { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; width: 300px; padding: 8px 12px;
    background: linear-gradient(#2a0033, #14001a); border: 1px solid #ff3cac; border-radius: 8px; box-shadow: 0 0 16px rgba(255,60,172,.45);
    font: 11px Verdana, sans-serif; color: #ffd6f0; }
  .player button { flex: none; width: 26px; height: 26px; border-radius: 50%; border: 0; background: #ff3cac; color: #fff; font-size: 10px; }
  .player .meta { flex: 1; min-width: 0; }
  .player .t { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .player .bar { height: 4px; margin-top: 6px; background: rgba(255,255,255,.15); border-radius: 2px; overflow: hidden; }
  .player .bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ff3cac, #c86bff); animation: prog 40s linear infinite; }
  .player.paused .bar i { animation-play-state: paused; }
  @keyframes prog { to { width: 100%; } }
  .mood { position: fixed; right: 14px; padding: 6px 11px; background: #1a0022; border: 1px solid #ff3cac; border-radius: 6px;
    font: 11px Verdana, sans-serif; color: #ffd6f0; box-shadow: 0 0 12px rgba(255,60,172,.4); }
  .mood b { color: #ff8fd8; }

  /* ---- 2084 HUD ---- */
  .hc { position: fixed; width: 30px; height: 30px; border: 1.5px solid rgba(140,120,255,.55); border-radius: 2px; }
  .hc.tl { left: 10px; border-right: 0; border-bottom: 0; }
  .hc.tr { right: 10px; border-left: 0; border-bottom: 0; }
  .hc.bl { left: 10px; bottom: 10px; border-right: 0; border-top: 0; }
  .hc.br { right: 10px; bottom: 10px; border-left: 0; border-top: 0; }
  .readout { position: fixed; right: 54px; text-align: right; font: 12px/1.5 Bahnschrift, sans-serif; letter-spacing: .16em; color: #5141d8; }
  .coords { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); font: 12px Bahnschrift, sans-serif; letter-spacing: .22em; color: #5141d8; padding: 4px 12px; border-radius: 99px; background: rgba(255,255,255,.7); }

  /* ---- marquee ---- */
  .marquee { position: fixed; top: 0; left: 0; right: 0; height: 28px; overflow: hidden; display: flex; align-items: center;
    background: var(--ui-bg); color: var(--ui-fg); font: bold 14px var(--ui-font); border-bottom: var(--ui-border); }
  .marquee .track { display: flex; white-space: nowrap; animation: mq 22s linear infinite; }
  .marquee .track span { padding-right: 80px; }
  .marquee:hover .track { animation-play-state: paused; }
  .mq-x { position: absolute; right: 0; top: 0; bottom: 0; width: 28px; border: 0; background: inherit; color: inherit; font-size: 18px; opacity: .7; }
  .mq-x:hover { opacity: 1; }
  @keyframes mq { to { transform: translateX(-50%); } }
  :host([era="1996"]) .marquee { background: #000080; border-bottom: 3px ridge #ffe600; }
  :host([era="1999"]) .marquee { background: #ffffe1; color: #000; font: 12px Tahoma, sans-serif; border-bottom: 1px solid #808080; }
  :host([era="2005"]) .marquee { background: linear-gradient(180deg,rgba(255,255,255,.4) 0 50%,transparent 50%),linear-gradient(#ff3d9a,#e0006e); color: #fff; border: 0; text-shadow: 0 -1px 0 rgba(0,0,0,.25); }
  :host([era="2010"]) .marquee { background: #5d3f27 repeating-linear-gradient(45deg,rgba(0,0,0,.06) 0 2px,transparent 2px 4px); color: #f5e9d6;
    border-bottom: 1px solid #2e1d10; box-shadow: inset 0 -6px 0 -4px #5d3f27, inset 0 -7px 0 -4px rgba(245,233,214,.55); text-shadow: 0 -1px 0 #000; font-weight: 600; }
  :host([era="1984"]) .marquee { text-shadow: 0 0 6px rgba(57,255,106,.7); }

  /* ---- construction ---- */
  .uc { position: fixed; left: 14px; bottom: calc(14px + var(--bo)); display: flex; align-items: center; gap: 8px; padding: 8px 12px;
    background: var(--ui-bg); color: var(--ui-fg); font: bold 13px var(--ui-font); border: var(--ui-border); border-radius: var(--ui-radius); box-shadow: var(--ui-shadow); cursor: pointer; }
  :host([era="1996"]) .uc { background: repeating-linear-gradient(-45deg,#ffd400 0 14px,#111 14px 28px); background-size: 200% 100%; color: #000;
    border: 3px solid #000; padding: 6px 10px; animation: stripes 1.2s linear infinite; }
  :host([era="1996"]) .uc b { background: #ffd400; padding: 2px 8px; border: 2px solid #000; letter-spacing: .04em; }
  :host([era="1996"]) .cone { font-size: 20px; animation: bob .6s ease-in-out infinite alternate; }
  @keyframes stripes { to { background-position: 39.6px 0; } }
  @keyframes bob { to { transform: translateY(-3px) rotate(-6deg); } }
  :host([era="1999"]) .uc { font-weight: normal; font-size: 12px; padding: 10px 12px; }
  :host([era="1999"]) .uc .warn { font-size: 22px; color: #c9a400; }
  :host([era="1999"]) .uc .ok { border: 2px solid; border-color: #fff #404040 #404040 #fff; padding: 2px 14px; margin-left: 6px; outline: 1px dotted #000; outline-offset: -5px; }
  :host([era="2005"]) .uc { background: linear-gradient(180deg,rgba(255,255,255,.5) 0 48%,transparent 52%),linear-gradient(#ffb347,#ff7a00); color: #fff; border: 1px solid #e06a00; border-radius: 999px; text-shadow: 0 -1px 0 rgba(0,0,0,.2); }
  :host([era="2010"]) .uc { background: #fff8b8; color: #5b4a1a; border: 0; border-radius: 2px; transform: rotate(-3deg); padding: 14px 16px 10px; font: italic 600 14px "Marker Felt","Segoe Print",cursive; box-shadow: 0 6px 12px rgba(0,0,0,.22); }
  :host([era="2010"]) .tape { position: absolute; top: -8px; left: 50%; width: 60px; height: 18px; margin-left: -30px; background: rgba(255,255,255,.55); transform: rotate(4deg); box-shadow: 0 1px 2px rgba(0,0,0,.1); }
  :host([era="1984"]) .uc { text-shadow: 0 0 6px rgba(57,255,106,.7); }

  /* ---- counter ---- */
  .counter { position: fixed; right: 14px; bottom: calc(14px + var(--bo)); display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 7px 9px;
    background: var(--ui-bg); color: var(--ui-fg); font: bold 11px var(--ui-font); border: var(--ui-border); border-radius: var(--ui-radius); box-shadow: var(--ui-shadow); }
  .odo { display: flex; gap: 2px; }
  .dg { display: grid; place-items: center; width: 17px; height: 24px; background: linear-gradient(#000 0 49%, #1a1a1a 51%); color: #fff;
    font: bold 17px "Courier New", monospace; border-radius: 2px; animation: roll .9s calc(var(--d) * 90ms) cubic-bezier(.2,.8,.3,1.2) both; }
  .dg:last-child { color: #ff3b3b; }
  @keyframes roll { from { transform: translateY(-10px); } }
  :host([era="1984"]) .dg { background: #000; color: #39ff6a; border: 1px solid #1e8a3a; text-shadow: 0 0 6px #39ff6a; }
  :host([era="2005"]) .dg { background: linear-gradient(#5a5a5a 0 49%, #333 51%); border-radius: 4px; }
  :host([era="2010"]) .dg { background: linear-gradient(#fafafa 0 49%, #e5e1da 51%); color: #3d2f22; box-shadow: 0 1px 2px rgba(0,0,0,.3); font-family: Georgia, serif; }

  /* ---- guestbook ---- */
  .gbbtn { position: fixed; right: 14px; bottom: calc(76px + var(--bo)); padding: 6px 12px; background: var(--btn-bg); color: var(--btn-fg);
    font: bold 12px var(--ui-font); border: var(--btn-border); border-radius: var(--btn-radius); box-shadow: var(--ui-shadow); }
  .gbbtn:hover { filter: brightness(1.08); }
  :host([era="1999"]) .gbbtn { border-color: #fff #404040 #404040 #fff; }
  .win { position: fixed; right: 14px; bottom: calc(116px + var(--bo)); width: 320px; max-height: min(460px, 64vh); display: flex; flex-direction: column;
    background: var(--ui-bg); color: var(--ui-fg); font: 13px var(--ui-font); border: var(--ui-border); border-radius: var(--ui-radius);
    box-shadow: var(--ui-shadow), 0 12px 40px rgba(0,0,0,.35); overflow: hidden; animation: pop .22s cubic-bezier(.2,.9,.3,1.3); }
  @keyframes pop { from { transform: scale(.9) translateY(10px); opacity: 0; } }
  .titlebar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 4px 4px 10px; background: var(--title-bg); color: var(--title-fg); font-weight: bold; }
  .titlebar span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .x { width: 22px; height: 20px; padding: 0; line-height: 1; background: var(--btn-bg); color: var(--btn-fg); border: var(--btn-border); border-radius: var(--btn-radius); }
  :host([era="1999"]) .x { border-color: #fff #404040 #404040 #fff; }
  :host([era="2010"]) .titlebar { box-shadow: inset 0 0 0 3px #6b4a2f, inset 0 0 0 4px rgba(245,233,214,.5); padding: 7px 7px 7px 12px; text-shadow: 0 -1px 0 #000; }
  .gb-body { display: flex; flex-direction: column; gap: 8px; padding: 10px; overflow: auto; }
  .gb-list { display: flex; flex-direction: column; gap: 6px; }
  .entry { padding: 7px 9px; border: 1px dashed currentColor; border-radius: calc(var(--ui-radius) * .5); }
  .entry .meta { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; opacity: .85; }
  .entry p, .empty { margin: 3px 0 0; white-space: pre-wrap; word-break: break-word; }
  .empty { opacity: .75; font-style: italic; text-align: center; padding: 8px 0; }
  .gb-form { display: flex; flex-direction: column; gap: 6px; }
  .gb-form input, .gb-form textarea { width: 100%; font: 13px var(--ui-font); padding: 6px 8px; background: #fff; color: #000; border: 2px inset #c0c0c0; resize: vertical; border-radius: calc(var(--ui-radius) * .5); }
  :host([era="1984"]) .gb-form :is(input, textarea) { background: #000; color: #39ff6a; border: 1px dashed #39ff6a; }
  .btn { align-self: flex-end; padding: 5px 14px; background: var(--btn-bg); color: var(--btn-fg); border: var(--btn-border); border-radius: var(--btn-radius); font-weight: bold; }
  :host([era="1999"]) .btn { border-color: #fff #404040 #404040 #fff; }

  /* ---- 1984 status line ---- */
  .status { position: fixed; left: 0; right: 0; bottom: 0; height: 26px; display: flex; align-items: center; gap: 22px; padding: 0 14px;
    background: #39ff6a; color: #020a03; font: bold 13px "Courier New", monospace; }
  .status .cur { margin-left: -18px; animation: blink 1s steps(1) infinite; }
  .status .right { margin-left: auto; }
  @keyframes blink { 50% { opacity: 0; } }

  /* ---- 1996 badges & webring ---- */
  .badges { position: fixed; right: 12px; display: flex; flex-direction: column; gap: 5px; }
  .b88 { width: 88px; height: 31px; display: grid; place-items: center; font: 11px Verdana, sans-serif; border: 2px outset #ddd; }
  .b88 b { font-size: 13px; }
  .b1 { background: linear-gradient(#003, #00a); color: #0ff; }
  .b2 { background: #fff; color: #c00; }
  .b3 { background: radial-gradient(circle, #ff0 0 40%, #f80 41% 60%, #f00 61%); color: #c00; animation: blink 0.8s steps(1) infinite; font-family: Impact, sans-serif; letter-spacing: .05em; }
  .b4 { background: #000; color: #0f0; font-family: "Courier New", monospace; }
  .webring { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; gap: 12px; align-items: center; padding: 5px 12px;
    background: #000080; color: #fff; font: bold 12px "Comic Sans MS", cursive; border: 3px ridge #c0c0c0; white-space: nowrap; }
  .webring a { color: #0ff; text-decoration: underline; cursor: pointer; }
  .webring a:hover { color: #ff0; }

  /* ---- 1999 taskbar ---- */
  .taskbar { position: fixed; left: 0; right: 0; bottom: 0; height: 34px; display: flex; align-items: center; gap: 6px; padding: 3px 3px 2px;
    background: #c0c0c0; border-top: 2px solid #fff; box-shadow: 0 -1px 0 #dfdfdf; font: 12px Tahoma, "MS Sans Serif", sans-serif; color: #000; }
  .start { display: flex; align-items: center; gap: 5px; height: 26px; padding: 0 8px 0 5px; background: #c0c0c0; border: 2px solid; border-color: #fff #404040 #404040 #fff; }
  .start.down { border-color: #404040 #fff #fff #404040; }
  .start .logo { font-size: 15px; }
  .task { flex: 0 1 200px; min-width: 0; display: flex; align-items: center; gap: 5px; height: 26px; padding: 0 8px; border: 2px solid;
    border-color: #404040 #fff #fff #404040; background: repeating-conic-gradient(#c0c0c0 0 25%, #e0e0e0 0 50%) 0 0 / 2px 2px; font-weight: bold; }
  .task .ttl { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .tray { margin-left: auto; display: flex; align-items: center; gap: 12px; height: 26px; padding: 0 10px; border: 1px solid; border-color: #808080 #fff #fff #808080; }
  .startmenu { position: fixed; left: 2px; bottom: 34px; display: flex; background: #c0c0c0; border: 2px solid; border-color: #fff #404040 #404040 #fff;
    box-shadow: 2px 2px 0 #000; font: 12px Tahoma, sans-serif; color: #000; }
  .startmenu.hidden { display: none; }
  .startmenu .side { width: 26px; background: linear-gradient(0deg, #000080, #1084d0); color: #c0c0c0; display: flex; align-items: flex-end; justify-content: center; padding: 6px 0; }
  .startmenu .side span { writing-mode: vertical-rl; transform: rotate(180deg); font: bold 17px Tahoma, sans-serif; letter-spacing: .02em; }
  .startmenu .side b { color: #fff; }
  .startmenu ul { list-style: none; margin: 0; padding: 2px; min-width: 180px; }
  .startmenu li { display: flex; align-items: center; gap: 10px; padding: 7px 18px 7px 8px; cursor: pointer; }
  .startmenu li span { width: 22px; font-size: 17px; text-align: center; }
  .startmenu li:hover { background: #000080; color: #fff; }
  .startmenu li.sep { padding: 0; margin: 3px 2px; height: 2px; border-top: 1px solid #808080; border-bottom: 1px solid #fff; pointer-events: none; }

  /* ---- 2005 ribbon + burst ---- */
  .ribbon { position: fixed; right: -6px; width: 150px; height: 150px; overflow: hidden; }
  .ribbon span { position: absolute; top: 34px; right: -38px; width: 200px; padding: 6px 0; transform: rotate(45deg); text-align: center;
    background: linear-gradient(180deg, rgba(255,255,255,.45) 0 50%, transparent 50%), linear-gradient(#ff3d9a, #d4006a); color: #fff;
    font: bold 15px "Trebuchet MS", sans-serif; letter-spacing: .2em; box-shadow: 0 3px 8px rgba(0,0,0,.25); text-shadow: 0 -1px 0 rgba(0,0,0,.25); }
  .burst { position: fixed; right: 22px; width: 82px; height: 82px; display: grid; place-items: center;
    background: conic-gradient(from 0deg, #ffe14a 0 10deg, #ffc400 10deg 20deg); border-radius: 50%;
    clip-path: polygon(50% 0,61% 13%,77% 6%,80% 22%,96% 24%,90% 39%,100% 50%,90% 61%,96% 76%,80% 78%,77% 94%,61% 87%,50% 100%,39% 87%,23% 94%,20% 78%,4% 76%,10% 61%,0 50%,10% 39%,4% 24%,20% 22%,23% 6%,39% 13%);
    animation: spin 12s linear infinite; filter: drop-shadow(0 3px 5px rgba(0,0,0,.25)); }
  .burst span { transform: rotate(-12deg); font: bold 14px "Trebuchet MS", sans-serif; color: #d4006a; text-align: center; line-height: 1; }
  .burst b { display: block; font-size: 22px; color: #ff7a00; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ---- 2010 switch ---- */
  .switch { position: fixed; right: 14px; display: flex; align-items: center; gap: 10px; padding: 8px 10px 8px 14px; border: 1px solid #a89c88; border-radius: 12px;
    background: linear-gradient(#fbfaf7, #e2dcd0); box-shadow: 0 4px 12px rgba(40,25,10,.25), inset 0 1px 0 #fff; font: bold 11px "Helvetica Neue", Arial, sans-serif; color: #5b4a3a; text-shadow: 0 1px 0 #fff; letter-spacing: .08em; }
  .trk { position: relative; width: 84px; height: 28px; border-radius: 6px; overflow: hidden; border: 1px solid #7c705f; box-shadow: inset 0 2px 5px rgba(0,0,0,.35); background: linear-gradient(#d9d6d0, #f5f3ef); }
  .trk .on-t, .trk .off-t { position: absolute; top: 0; bottom: 0; width: 50%; display: grid; place-items: center; font-size: 13px; text-shadow: none; }
  .trk .on-t { left: 0; color: #fff; background: linear-gradient(#2f7de1, #5aa2ff); box-shadow: inset 0 2px 4px rgba(0,0,0,.3); transform: translateX(-100%); transition: transform .25s; }
  .trk .off-t { right: 0; color: #777; }
  .knob { position: absolute; top: 0; left: 0; width: 50%; height: 100%; border-radius: 5px; background: linear-gradient(#fefefe, #d6d3cd); box-shadow: 0 1px 3px rgba(0,0,0,.45), inset 0 1px 0 #fff; transition: left .25s; }
  .switch.on .on-t { transform: none; }
  .switch.on .knob { left: 50%; }

  /* ---- CRT ---- */
  .crt { position: fixed; inset: 0; background:
      repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 1px, transparent 1px 3px),
      radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,.55) 100%);
    mix-blend-mode: multiply; animation: flick 0.12s steps(2) infinite; }
  .crt::after { content: ""; position: absolute; left: 0; right: 0; height: 120px; background: linear-gradient(transparent, rgba(255,255,255,.05), transparent); animation: roll2 7s linear infinite; }
  @keyframes flick { 50% { opacity: .92; } }
  @keyframes roll2 { from { top: -120px; } to { top: 100%; } }

  /* ---- sparkle trail ---- */
  .sparks { position: fixed; inset: 0; overflow: hidden; }
  .spark { position: fixed; transform: translate(-50%, -50%); font: 15px/1 system-ui, sans-serif; text-shadow: 0 0 6px currentColor; animation: spark .9s ease-out forwards; }
  @keyframes spark { to { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(.2) rotate(140deg); opacity: 0; } }

  /* ---- warp transitions ---- */
  .warp { position: fixed; inset: 0; display: grid; place-items: center; overflow: hidden;
    background: radial-gradient(circle at center, #fff 0, color-mix(in srgb, var(--accent) 60%, #fff) 18%, transparent 70%);
    animation: warp 1.3s cubic-bezier(.2,.7,.2,1) forwards; }
  .warp::before { content: ""; position: absolute; inset: -50%;
    background: repeating-conic-gradient(from 0deg, transparent 0 3deg, color-mix(in srgb, var(--accent) 55%, transparent) 3deg 4deg);
    -webkit-mask: radial-gradient(circle, transparent 8%, #000 40%); mask: radial-gradient(circle, transparent 8%, #000 40%); animation: streak 1.3s ease-out forwards; }
  .warp span { position: relative; font: 900 min(22vw, 260px)/1 "Segoe UI", system-ui, sans-serif; letter-spacing: -.05em; color: #fff;
    -webkit-text-stroke: 3px var(--accent); text-shadow: 0 0 40px var(--accent), 0 0 90px var(--accent); animation: yr 1.3s cubic-bezier(.2,.7,.2,1) forwards; }
  .warp.back { animation-duration: 1s; }
  .warp.back span { font-size: min(14vw, 160px); }
  @keyframes warp { 0% { opacity: 0; } 12% { opacity: 1; } 70% { opacity: .9; } 100% { opacity: 0; } }
  @keyframes streak { from { transform: scale(.3) rotate(0deg); } to { transform: scale(1.6) rotate(25deg); } }
  @keyframes yr { 0% { transform: scale(2.4); filter: blur(12px); opacity: 0; } 25% { transform: scale(1); filter: blur(0); opacity: 1; } 75% { opacity: 1; } 100% { transform: scale(.85); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { * { animation-duration: .01ms !important; animation-iteration-count: 1 !important; } }
  `;
})();
