/* Time Travel Mode — service worker: shortcuts, context menu, badge, postcards. */
importScripts('shared/eras.js');
const T = self.TTM;

/* ---------------- helpers ---------------- */
async function sendToTab(tabId, msg) {
  try {
    return await chrome.tabs.sendMessage(tabId, msg);
  } catch (_) {
    await chrome.scripting.insertCSS({ target: { tabId }, files: ['content/eras.css'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['shared/eras.js', 'content/content.js'] });
    return await chrome.tabs.sendMessage(tabId, msg);
  }
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

function setBadge(tabId, active, eraId) {
  if (tabId == null) return;
  const e = T.era(eraId);
  chrome.action.setBadgeText({ tabId, text: active ? "'" + e.id.slice(2) : '' }).catch(() => {});
  if (active) {
    chrome.action.setBadgeBackgroundColor({ tabId, color: e.accent }).catch(() => {});
    chrome.action.setBadgeTextColor?.({ tabId, color: '#111111' })?.catch?.(() => {});
    chrome.action.setTitle({ tabId, title: `Time Travel Mode: playing ${e.year}, ${e.name}` }).catch(() => {});
  } else {
    chrome.action.setTitle({ tabId, title: 'Time Travel Mode' }).catch(() => {});
  }
}

/* ---------------- install / menus ---------------- */
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const cur = await chrome.storage.sync.get({ era: null, effects: null });
  if (!cur.era) await chrome.storage.sync.set({ era: '1996' });
  if (!cur.effects) await chrome.storage.sync.set({ effects: T.defaultEffects() });

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'ttm', title: 'Time Travel Mode', contexts: ['page', 'frame', 'selection', 'link', 'image'] });
    T.ERAS.forEach(e => chrome.contextMenus.create({
      id: 'era:' + e.id, parentId: 'ttm', title: `Travel to ${e.year}: ${e.name}`,
      contexts: ['page', 'frame', 'selection', 'link', 'image']
    }));
    chrome.contextMenus.create({ id: 'sep1', parentId: 'ttm', type: 'separator', contexts: ['page', 'frame', 'selection', 'link', 'image'] });
    chrome.contextMenus.create({ id: 'guestbook', parentId: 'ttm', title: 'Open guestbook', contexts: ['page', 'frame', 'selection', 'link', 'image'] });
    chrome.contextMenus.create({ id: 'postcard', parentId: 'ttm', title: 'Save as retro postcard', contexts: ['page', 'frame', 'selection', 'link', 'image'] });
    chrome.contextMenus.create({ id: 'off', parentId: 'ttm', title: 'Return to the present', contexts: ['page', 'frame', 'selection', 'link', 'image'] });
  });

  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome/welcome.html') });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || tab.id == null) return;
  try {
    if (info.menuItemId.startsWith('era:')) {
      const era = info.menuItemId.slice(4);
      await chrome.storage.sync.set({ era });
      await sendToTab(tab.id, { type: 'apply', era });
    } else if (info.menuItemId === 'off') {
      await sendToTab(tab.id, { type: 'off' });
    } else if (info.menuItemId === 'guestbook') {
      await sendToTab(tab.id, { type: 'guestbook' });
    } else if (info.menuItemId === 'postcard') {
      await makePostcard(tab.id, tab.windowId);
    }
  } catch (err) { console.warn('[TTM]', err); }
});

/* ---------------- keyboard shortcuts ---------------- */
chrome.commands.onCommand.addListener(async command => {
  const tab = await activeTab();
  if (!tab || tab.id == null) return;
  try {
    if (command === 'toggle-time-travel') await sendToTab(tab.id, { type: 'toggle' });
    if (command === 'next-era') await sendToTab(tab.id, { type: 'next', dir: 1 });
  } catch (err) { console.warn('[TTM]', err); }
});

/* ---------------- messages ---------------- */
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg.type === 'state' && sender.tab) {
    setBadge(sender.tab.id, msg.active, msg.era);
    return;
  }
  if (msg.type === 'postcard') {
    makePostcard(msg.tabId, msg.windowId).then(() => send({ ok: true }), err => send({ ok: false, error: String(err) }));
    return true;
  }
  if (msg.type === 'postcard-self' && sender.tab) {
    makePostcard(sender.tab.id, sender.tab.windowId).then(() => send({ ok: true }), err => send({ ok: false, error: String(err) }));
    return true;
  }
});

/* ---------------- postcards ---------------- */
function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

async function makePostcard(tabId, windowId) {
  let status = null;
  try { status = await chrome.tabs.sendMessage(tabId, { type: 'status' }); } catch (_) {}
  const stored = await chrome.storage.sync.get({ era: '1996' });
  const e = T.era(status && status.active ? status.era : stored.era);
  const tab = await chrome.tabs.get(tabId);
  let host = 'the web';
  try { host = new URL(tab.url).hostname || host; } catch (_) {}

  // hide floating widgets for a clean shot
  try { await chrome.tabs.sendMessage(tabId, { type: 'hide-ui', hide: true }); } catch (_) {}
  await new Promise(r => setTimeout(r, 120));
  let shotUrl;
  try {
    shotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  } finally {
    try { await chrome.tabs.sendMessage(tabId, { type: 'hide-ui', hide: false }); } catch (_) {}
  }
  const shot = await createImageBitmap(await (await fetch(shotUrl)).blob());

  const W = 1800, H = 1200;
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext('2d');
  const P = e.postcard;

  // paper
  g.fillStyle = '#f5eedd';
  g.fillRect(0, 0, W, H);
  // airmail border
  const stripe = 26;
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.rect(stripe, stripe, W - stripe * 2, H - stripe * 2);
  g.clip('evenodd');
  for (let i = -H; i < W + H; i += 80) {
    g.fillStyle = (i / 80) % 2 ? '#d6343f' : '#1f4fa8';
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i + 40, 0); g.lineTo(i + 40 - H, H); g.lineTo(i - H, H);
    g.fill();
  }
  g.restore();
  // paper grain
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `rgba(120,90,40,${Math.random() * 0.05})`;
    g.fillRect(stripe + Math.random() * (W - stripe * 2), stripe + Math.random() * (H - stripe * 2), 2, 2);
  }

  // photo
  const boxW = 1120, boxH = 900;
  const scale = Math.min(boxW / shot.width, boxH / shot.height);
  const pw = shot.width * scale, ph = shot.height * scale;
  const px = 90 + (boxW - pw) / 2, py = 150 + (boxH - ph) / 2;
  g.save();
  g.translate(px + pw / 2, py + ph / 2);
  g.rotate(-0.022);
  g.shadowColor = 'rgba(40,25,10,.35)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 12;
  g.fillStyle = '#ffffff';
  g.fillRect(-pw / 2 - 22, -ph / 2 - 22, pw + 44, ph + 88);
  g.shadowColor = 'transparent';
  g.drawImage(shot, -pw / 2, -ph / 2, pw, ph);
  g.fillStyle = '#5b4a3a';
  g.font = 'italic 30px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(`${host} - as seen in ${e.year}`, 0, ph / 2 + 50);
  g.restore();

  // divider
  g.strokeStyle = 'rgba(91,74,58,.35)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(1290, 160); g.lineTo(1290, 1060); g.stroke();

  // greeting
  g.textAlign = 'left';
  g.fillStyle = '#5b4a3a';
  g.font = 'italic 46px Georgia, serif';
  g.fillText('Greetings from', 1330, 420);
  g.font = `900 170px ${P.font}`;
  g.lineWidth = 10;
  g.strokeStyle = '#2a1c10';
  g.strokeText(String(e.year), 1322, 590);
  g.fillStyle = e.accent;
  g.fillText(String(e.year), 1322, 590);
  g.fillStyle = '#5b4a3a';
  g.font = '600 34px "Trebuchet MS", sans-serif';
  g.fillText(e.name, 1334, 650);

  // address lines
  g.strokeStyle = 'rgba(91,74,58,.4)';
  g.lineWidth = 2;
  [800, 870, 940, 1010].forEach(y => { g.beginPath(); g.moveTo(1334, y); g.lineTo(1700, y); g.stroke(); });
  g.fillStyle = '#3a5bb0';
  g.font = 'italic 34px "Segoe Print", "Bradley Hand", cursive';
  g.fillText('Wish you were here!', 1340, 790);
  g.font = '26px "Courier New", monospace';
  g.fillStyle = '#5b4a3a';
  g.fillText('To: The Present', 1340, 862);
  g.fillText(`From: ${host.slice(0, 22)}`, 1340, 932);

  // stamp
  const sx = 1520, sy = 90, sw = 190, sh = 230;
  g.save();
  g.fillStyle = '#ffffff';
  g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  g.fillRect(sx, sy, sw, sh);
  g.shadowColor = 'transparent';
  g.fillStyle = '#f5eedd';
  for (let x = sx; x <= sx + sw; x += 19) { g.beginPath(); g.arc(x, sy, 7, 0, Math.PI * 2); g.arc(x, sy + sh, 7, 0, Math.PI * 2); g.fill(); }
  for (let y = sy; y <= sy + sh; y += 19) { g.beginPath(); g.arc(sx, y, 7, 0, Math.PI * 2); g.arc(sx + sw, y, 7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = P.bg;
  roundRect(g, sx + 16, sy + 16, sw - 32, sh - 32, 4);
  g.fill();
  // mini synthwave sun on the stamp
  const cx = sx + sw / 2, cy = sy + 105;
  const grad = g.createLinearGradient(0, cy - 50, 0, cy + 50);
  grad.addColorStop(0, '#fff07a'); grad.addColorStop(.5, '#ff9a3d'); grad.addColorStop(1, '#ff2e88');
  g.fillStyle = grad;
  g.beginPath(); g.arc(cx, cy, 50, 0, Math.PI * 2); g.fill();
  g.fillStyle = P.bg;
  [8, 22, 34].forEach((o, i) => g.fillRect(sx + 16, cy + o, sw - 32, 4 + i * 2));
  g.fillStyle = P.ink;
  g.font = `bold 30px ${P.font}`;
  g.textAlign = 'center';
  g.fillText(String(e.year), cx, sy + sh - 34);
  g.restore();

  // postmark
  g.save();
  g.translate(1440, 250);
  g.rotate(-0.25);
  g.strokeStyle = 'rgba(40,40,60,.55)';
  g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, 92, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 70, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(40,40,60,.6)';
  g.textAlign = 'center';
  g.font = 'bold 22px "Courier New", monospace';
  g.fillText('TIME POST', 0, -12);
  g.font = 'bold 30px "Courier New", monospace';
  g.fillText(String(e.year), 0, 24);
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(100, -40 + i * 20);
    for (let x = 100; x < 330; x += 20) g.quadraticCurveTo(x + 5, -48 + i * 20, x + 10, -40 + i * 20), g.quadraticCurveTo(x + 15, -32 + i * 20, x + 20, -40 + i * 20);
    g.stroke();
  }
  g.restore();

  const blob = await c.convertToBlob({ type: 'image/png' });
  const url = await blobToDataURL(blob);
  const safeHost = host.replace(/[^a-z0-9.-]/gi, '_');
  await chrome.downloads.download({ url, filename: `Time Travel Postcards/${safeHost}-${e.year}-${Date.now()}.png` });
}
