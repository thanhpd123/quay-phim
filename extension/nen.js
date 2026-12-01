// Service worker: bật/tắt quay, huy hiệu, lưu file ra Tải về.
// Dựa trên bản cũ (khoi-phuc/background.js), bỏ phần mềm máy tính :17890.

const TIEU_DE = 'Quay tab này (Ctrl+Shift+Y)';
const THU_MUC = 'Quay phim';

async function getRec() {
  const { rec = [] } = await chrome.storage.session.get('rec');
  return rec;
}

async function setRec(rec) {
  await chrome.storage.session.set({ rec });
}

let dangTao = null;
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  dangTao ||= chrome.offscreen
    .createDocument({
      url: 'ghi.html',
      reasons: ['USER_MEDIA'],
      justification: 'Ghi hình và tiếng của tab',
    })
    .finally(() => (dangTao = null));
  await dangTao;
}

function guiGhi(m) {
  return chrome.runtime.sendMessage({ target: 'offscreen', ...m });
}

function badge(tabId, text, color, title) {
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  if (color) chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
  chrome.action.setTitle({ tabId, title }).catch(() => {});
}

const badgeRec = (tabId) => badge(tabId, 'REC', '#dc2626', 'Đang quay – bấm để dừng (Ctrl+Shift+Y)');

function showError(tabId, msg) {
  if (tabId === undefined) return;
  badge(tabId, '!', '#d97706', 'Lỗi: ' + msg);
  setTimeout(() => badge(tabId, '', null, TIEU_DE), 15000);
}

async function boKhoiDanhSach(tabId) {
  await setRec((await getRec()).filter((id) => id !== tabId));
}

async function toggle(tab) {
  if (!tab || tab.id === undefined) return;
  const rec = await getRec();
  if (rec.includes(tab.id)) {
    badge(tab.id, '…', '#6b7280', 'Đang dừng, đang lưu file…');
    let ok = false;
    if (await chrome.offscreen.hasDocument()) {
      ok = (await guiGhi({ type: 'stop', tabId: tab.id }).catch(() => null))?.ok;
    }
    if (!ok) {
      // Trang ghi đã mất (Chrome tắt nó) → chỉ dọn trạng thái.
      await boKhoiDanhSach(tab.id);
      badge(tab.id, '', null, TIEU_DE);
    }
    return;
  }
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
    await ensureOffscreen();
    const { thuMuc = THU_MUC } = await chrome.storage.sync.get('thuMuc');
    const r = await guiGhi({ type: 'start', tabId: tab.id, streamId, title: tab.title || '', thuMuc });
    if (!r?.ok) throw new Error(r?.msg || 'không bắt đầu quay được');
    await setRec([...new Set([...(await getRec()), tab.id])]);
    badgeRec(tab.id);
  } catch (e) {
    showError(tab.id, e.message || String(e));
  }
}

chrome.action.onClicked.addListener(toggle);
chrome.commands.onCommand.addListener((cmd, tab) => {
  if (cmd === 'toggle') toggle(tab);
});

async function luu(m) {
  if (m.tabId !== undefined) {
    await boKhoiDanhSach(m.tabId);
    badge(m.tabId, '', null, TIEU_DE);
  }
  try {
    const id = await chrome.downloads.download({
      url: m.url,
      filename: m.filename,
      conflictAction: 'uniquify',
      saveAs: false,
    });
    const { taiVe = {} } = await chrome.storage.session.get('taiVe');
    taiVe[id] = { url: m.url, tenOpfs: m.tenOpfs, tabId: m.tabId };
    await chrome.storage.session.set({ taiVe });
  } catch (e) {
    // Giữ file tạm trong OPFS, lần sau mở trang ghi sẽ tự khôi phục.
    showError(m.tabId, 'không lưu được file: ' + (e.message || e));
  }
}

chrome.runtime.onMessage.addListener((m, _s, traLoi) => {
  if (m.target !== 'nen') return;
  if (m.type === 'save') luu(m);
  else if (m.type === 'error') {
    boKhoiDanhSach(m.tabId);
    showError(m.tabId, m.msg);
  } else if (m.type === 'thu-muc') {
    chrome.storage.sync.get('thuMuc').then(({ thuMuc = THU_MUC }) => traLoi({ thuMuc }));
    return true;
  }
});

chrome.downloads.onChanged.addListener(async (d) => {
  const xong = d.state?.current === 'complete';
  const loi = d.state?.current === 'interrupted';
  if (!xong && !loi) return;
  const { taiVe = {} } = await chrome.storage.session.get('taiVe');
  const t = taiVe[d.id];
  if (!t) return;
  delete taiVe[d.id];
  await chrome.storage.session.set({ taiVe });
  if (xong) {
    const r = await guiGhi({ type: 'saved', tenOpfs: t.tenOpfs, url: t.url }).catch(() => null);
    await dongNeuRanh(r);
  } else {
    const [item] = await chrome.downloads.search({ id: d.id });
    showError(t.tabId, 'lưu file bị ngắt (' + (item?.error || 'không rõ') + '), file tạm vẫn giữ');
  }
});

// Không quay, không còn file đang lưu → đóng trang ghi cho nhẹ máy.
async function dongNeuRanh(r) {
  if (!r?.ranh || (await getRec()).length) return;
  const { taiVe = {} } = await chrome.storage.session.get('taiVe');
  if (Object.keys(taiVe).length) return;
  await chrome.offscreen.closeDocument().catch(() => {});
}

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (!(await getRec()).includes(tabId)) return;
  if (await chrome.offscreen.hasDocument()) guiGhi({ type: 'stop', tabId }).catch(() => {});
});

// Huy hiệu mất khi tab tải lại trang → gắn lại cho tab đang quay.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status === 'complete' && (await getRec()).includes(tabId)) badgeRec(tabId);
});

// Lần quay trước bị ngắt (Chrome sập, máy tắt): trang ghi đã mất nhưng file
// tạm còn trong OPFS → mở trang ghi, ghi.js tự lưu ra Tải về. Chạy mỗi lần
// service worker khởi động (onStartup không chạy khi tiện ích vừa cài/cập nhật).
async function khoiPhucNeuCan() {
  if (await chrome.offscreen.hasDocument()) return;
  const thu = await navigator.storage.getDirectory();
  for await (const [, h] of thu.entries()) {
    if (h.kind === 'file') return ensureOffscreen();
  }
}
khoiPhucNeuCan().catch(() => {});
// Có listener thì Chrome mới đánh thức service worker lúc mở máy / cài xong.
chrome.runtime.onStartup.addListener(() => khoiPhucNeuCan().catch(() => {}));
chrome.runtime.onInstalled.addListener(() => khoiPhucNeuCan().catch(() => {}));
