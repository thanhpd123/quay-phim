// Service worker: bật/tắt quay, huy hiệu, phóng to video, lưu file ra Tải về.
// Dựa trên bản cũ (khoi-phuc/background.js), bỏ phần mềm máy tính :17890.

const TIEU_DE = 'Quay tab này (Ctrl+Shift+Y)';
const MAC_DINH = {
  thuMuc: 'Quay phim', // thư mục con trong Tải về
  hoiNoiLuu: false, // hiện hộp chọn nơi lưu mỗi lần
  chatLuong: '1080', // '1080' | '720'
  micro: false, // ghi thêm giọng từ micro
  dinhDang: 'mp4', // 'mp4' | 'webm'
  phongTo: true, // video phủ kín tab khi quay
  tuDung: true, // tự dừng khi video hết
};

async function caiDat() {
  const cd = { ...MAC_DINH, ...(await chrome.storage.sync.get(Object.keys(MAC_DINH))) };
  cd.thuMuc = sachThuMuc(cd.thuMuc);
  return cd;
}

// chrome.downloads chỉ nhận đường dẫn tương đối, không "..", không ký tự cấm.
function sachThuMuc(s) {
  const phan = String(s || '')
    .split(/[\\/]+/)
    .map((p) => p.replace(/[\u0000-\u001f\u007f:*?"<>|~]+/g, ' ').trim().replace(/^\.+|[.\s]+$/g, ''))
    .filter((p) => p && p !== '.' && p !== '..');
  return phan.join('/') || MAC_DINH.thuMuc;
}

// Kích thước ghi theo đúng tỉ lệ tab (không viền đen), vừa khung 1080p/720p.
function kichThuoc(tab, chatLuong) {
  const [W, H] = chatLuong === '720' ? [1280, 720] : [1920, 1080];
  const w = tab.width || W;
  const h = tab.height || H;
  const k = Math.min(W / w, H / h);
  const chan = (x) => Math.max(2, Math.round((x * k) / 2) * 2);
  return { rong: chan(w), cao: chan(h), bitrate: chatLuong === '720' ? 3_500_000 : 6_000_000 };
}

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

// Tiêm script phóng to + tự dừng. Lỗi (trang chrome://, mất quyền activeTab sau
// khi chuyển trang) thì bỏ qua: vẫn quay bình thường.
async function phongTo(tabId) {
  const cd = await caiDat();
  try {
    if (cd.phongTo) await chrome.scripting.insertCSS({ target: { tabId }, files: ['phong-to.css'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['phong-to.js'] });
    await chrome.tabs.sendMessage(tabId, { type: 'rec-start', phongTo: cd.phongTo });
  } catch {}
}

function traLai(tabId) {
  if (tabId === undefined) return;
  chrome.tabs.sendMessage(tabId, { type: 'rec-stop' }).catch(() => {});
  chrome.scripting.removeCSS({ target: { tabId }, files: ['phong-to.css'] }).catch(() => {});
}

async function dungQuay(tabId) {
  badge(tabId, '…', '#6b7280', 'Đang dừng, đang lưu file…');
  traLai(tabId);
  let ok = false;
  if (await chrome.offscreen.hasDocument()) {
    ok = (await guiGhi({ type: 'stop', tabId }).catch(() => null))?.ok;
  }
  if (!ok) {
    // Trang ghi đã mất (Chrome tắt nó) → chỉ dọn trạng thái.
    await boKhoiDanhSach(tabId);
    badge(tabId, '', null, TIEU_DE);
  }
}

async function toggle(tab) {
  if (!tab || tab.id === undefined) return;
  if ((await getRec()).includes(tab.id)) return dungQuay(tab.id);
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
    await ensureOffscreen();
    const cd = await caiDat();
    const r = await guiGhi({
      type: 'start',
      tabId: tab.id,
      streamId,
      title: tab.title || '',
      thuMuc: cd.thuMuc,
      micro: cd.micro,
      dinhDang: cd.dinhDang,
      ...kichThuoc(tab, cd.chatLuong),
    });
    if (!r?.ok) throw new Error(r?.msg || 'không bắt đầu quay được');
    await setRec([...new Set([...(await getRec()), tab.id])]);
    badgeRec(tab.id);
    if (r.canhBao) chrome.action.setTitle({ tabId: tab.id, title: 'Đang quay – ' + r.canhBao }).catch(() => {});
    await phongTo(tab.id);
  } catch (e) {
    showError(tab.id, e.message || String(e));
  }
}

chrome.action.onClicked.addListener(toggle);
chrome.commands.onCommand.addListener((cmd, tab) => {
  if (cmd === 'toggle') toggle(tab);
});

async function taiXuong(t, saveAs) {
  const id = await chrome.downloads.download({
    url: t.url,
    filename: t.filename,
    conflictAction: 'uniquify',
    saveAs,
  });
  const { taiVe = {} } = await chrome.storage.session.get('taiVe');
  taiVe[id] = { ...t, saveAs };
  await chrome.storage.session.set({ taiVe });
}

async function luu(m) {
  if (m.tabId !== undefined) {
    await boKhoiDanhSach(m.tabId);
    badge(m.tabId, '', null, TIEU_DE);
    traLai(m.tabId);
  }
  const t = { url: m.url, filename: m.filename, tenOpfs: m.tenOpfs, tabId: m.tabId };
  try {
    await taiXuong(t, (await caiDat()).hoiNoiLuu);
  } catch (e) {
    // Giữ file tạm trong OPFS, lần sau mở trang ghi sẽ tự khôi phục.
    showError(m.tabId, 'không lưu được file: ' + (e.message || e));
  }
}

chrome.runtime.onMessage.addListener((m, s, traLoi) => {
  if (m.target !== 'nen') return;
  if (m.type === 'save') luu(m);
  else if (m.type === 'error') {
    boKhoiDanhSach(m.tabId);
    traLai(m.tabId);
    showError(m.tabId, m.msg);
  } else if (m.type === 'video-ended' && s.tab) {
    const tabId = s.tab.id;
    Promise.all([getRec(), caiDat()]).then(([rec, cd]) => {
      if (cd.tuDung && rec.includes(tabId)) dungQuay(tabId);
    });
  } else if (m.type === 'thu-muc') {
    caiDat().then(({ thuMuc }) => traLoi({ thuMuc }));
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
    return;
  }
  const [item] = await chrome.downloads.search({ id: d.id });
  if (item?.error === 'USER_CANCELED' && t.saveAs) {
    // Bấm Huỷ ở hộp chọn nơi lưu: không bỏ bản quay, lưu vào thư mục mặc định.
    await taiXuong(t, false).catch(() => {});
    showError(t.tabId, 'đã huỷ chọn nơi lưu, file vẫn được lưu vào Tải về/' + t.filename);
    return;
  }
  showError(t.tabId, 'lưu file bị ngắt (' + (item?.error || 'không rõ') + '), file tạm vẫn giữ');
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

// Tab tải lại trang: huy hiệu và script phóng to mất → gắn lại.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status === 'complete' && (await getRec()).includes(tabId)) {
    badgeRec(tabId);
    phongTo(tabId);
  }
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
