const SERVER = 'http://127.0.0.1:17890';

async function getRec() {
  const { rec = [] } = await chrome.storage.session.get('rec');
  return rec;
}

async function setRec(rec) {
  await chrome.storage.session.set({ rec });
}

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Ghi hình và tiếng của tab',
  });
}

function badge(tabId, text, color, title) {
  chrome.action.setBadgeText({ tabId, text });
  if (color) chrome.action.setBadgeBackgroundColor({ tabId, color });
  chrome.action.setTitle({ tabId, title });
}

function showError(tabId, msg) {
  badge(tabId, '!', '#d97706', 'Lỗi: ' + msg);
  setTimeout(() => badge(tabId, '', null, 'Quay tab này (Ctrl+Shift+Y)'), 15000);
}

async function toggle(tab) {
  if (!tab || tab.id === undefined) return;
  if ((await getRec()).includes(tab.id)) {
    await ensureOffscreen();
    chrome.runtime.sendMessage({ target: 'offscreen', type: 'stop', tabId: tab.id });
    badge(tab.id, '…', '#6b7280', 'Đang dừng…');
    return;
  }
  try {
    const r = await fetch(SERVER + '/ping');
    if (!r.ok) throw new Error();
  } catch {
    showError(tab.id, 'chưa mở phần mềm "Quay phim" trên máy');
    return;
  }
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
    await ensureOffscreen();
    chrome.runtime.sendMessage({
      target: 'offscreen', type: 'start', tabId: tab.id, streamId, title: tab.title || '',
    });
  } catch (e) {
    showError(tab.id, e.message || String(e));
  }
}

chrome.action.onClicked.addListener(toggle);
chrome.commands.onCommand.addListener((cmd, tab) => {
  if (cmd === 'toggle') toggle(tab);
});

chrome.runtime.onMessage.addListener(async (m, sender) => {
  if (m.target === 'offscreen') return;
  const rec = await getRec();
  if (m.type === 'video-ended' && sender.tab && rec.includes(sender.tab.id)) {
    chrome.runtime.sendMessage({ target: 'offscreen', type: 'ended', tabId: sender.tab.id });
  } else if (m.type === 'started') {
    await setRec([...new Set([...rec, m.tabId])]);
    badge(m.tabId, 'REC', '#dc2626', 'Đang quay – bấm để dừng (Ctrl+Shift+Y)');
    if (m.fill) chrome.tabs.sendMessage(m.tabId, { type: 'rec-start' }).catch(() => {});
  } else if (m.type === 'stopped') {
    await setRec(rec.filter((id) => id !== m.tabId));
    badge(m.tabId, '', null, 'Quay tab này (Ctrl+Shift+Y)');
    chrome.tabs.sendMessage(m.tabId, { type: 'rec-stop' }).catch(() => {});
  } else if (m.type === 'error') {
    await setRec(rec.filter((id) => id !== m.tabId));
    showError(m.tabId, m.msg);
    chrome.tabs.sendMessage(m.tabId, { type: 'rec-stop' }).catch(() => {});
  }
});

// Huy hiệu REC mất khi tab tải lại trang, gắn lại cho tab đang quay.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status === 'complete' && (await getRec()).includes(tabId)) {
    badge(tabId, 'REC', '#dc2626', 'Đang quay – bấm để dừng (Ctrl+Shift+Y)');
    chrome.tabs.sendMessage(tabId, { type: 'rec-start' }).catch(() => {});
  }
});
