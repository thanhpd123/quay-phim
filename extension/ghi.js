// Trang offscreen: ghi hình + tiếng của tab, ghi từng đoạn vào OPFS (ổ đĩa riêng
// của tiện ích) để quay lâu không tràn RAM, xong thì nhờ nen.js lưu ra Tải về.

const KIEU = [
  ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
  ['video/mp4;codecs=avc1,mp4a.40.2', 'mp4'],
  ['video/mp4', 'mp4'],
  ['video/webm;codecs=vp9,opus', 'webm'],
  ['video/webm', 'webm'],
];

const dangGhi = new Map(); // tabId -> phiên ghi
const tenDangDung = new Set(); // tên file OPFS đang ghi, không được khôi phục
let loa; // AudioContext phát lại tiếng tab (tabCapture làm tab im tiếng)
let dangBatDau = 0;
const ranh = () => !dangGhi.size && !tenDangDung.size && !dangBatDau;

function chonKieu() {
  return KIEU.find(([k]) => MediaRecorder.isTypeSupported(k)) || ['', 'webm'];
}

function tenFile(tieuDe) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const ngay = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
  const ten = (tieuDe || 'Quay phim')
    .replace(/[\u0000-\u001f\u007f\\/:*?"<>|~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 100)
    .trim();
  return `${ten || 'Quay phim'} ${ngay}`;
}

// Gắn kiểu rõ ràng: file .crswap không có kiểu, Chrome sẽ lưu thành .txt.
const urlVideo = (file, duoi) =>
  URL.createObjectURL(new Blob([file], { type: duoi === 'mp4' ? 'video/mp4' : 'video/webm' }));

function gui(m) {
  return chrome.runtime.sendMessage({ target: 'nen', ...m }).catch(() => {});
}

async function batDau(m) {
  if (dangGhi.has(m.tabId)) return { ok: true };
  dangBatDau++;
  try {
    return await batDau2(m);
  } finally {
    dangBatDau--;
  }
}

async function batDau2({ tabId, streamId, title, thuMuc }) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
    video: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
        maxWidth: 1920,
        maxHeight: 1080,
        maxFrameRate: 30,
      },
    },
  });

  loa ||= new AudioContext();
  const nguon = loa.createMediaStreamSource(stream);
  nguon.connect(loa.destination);

  const [mime, duoi] = chonKieu();
  const goc = tenFile(title);
  const tenOpfs = `${Date.now()}_${tabId}_${goc}.${duoi}`;
  tenDangDung.add(tenOpfs);
  const thu = await navigator.storage.getDirectory();
  const fh = await thu.getFileHandle(tenOpfs, { create: true });
  const ghi = await fh.createWritable();

  const rec = new MediaRecorder(stream, {
    mimeType: mime || undefined,
    videoBitsPerSecond: 5_000_000,
    audioBitsPerSecond: 128_000,
  });
  const phien = { rec, stream, nguon, fh, ghi, tenOpfs, hang: Promise.resolve(), loi: null };
  dangGhi.set(tabId, phien);

  rec.ondataavailable = (e) => {
    if (!e.data.size) return;
    phien.hang = phien.hang.then(() => ghi.write(e.data)).catch((err) => {
      phien.loi ||= err;
    });
  };
  rec.onerror = (e) => {
    phien.loi ||= e.error || new Error('MediaRecorder lỗi');
    dung(tabId);
  };
  rec.onstop = () => ketThuc(tabId, phien, `${thuMuc}/${goc}.${duoi}`);
  // Đóng tab hoặc Chrome ngắt quay thì track kết thúc → tự dừng.
  stream.getVideoTracks()[0]?.addEventListener('ended', () => dung(tabId));

  rec.start(1000);
  return { ok: true };
}

function dung(tabId) {
  const p = dangGhi.get(tabId);
  if (!p) return false;
  if (p.rec.state !== 'inactive') p.rec.stop();
  return true;
}

async function ketThuc(tabId, p, filename) {
  dangGhi.delete(tabId);
  p.stream.getTracks().forEach((t) => t.stop());
  p.nguon.disconnect();
  try {
    await p.hang;
    await p.ghi.close();
    if (p.loi) throw p.loi;
    const file = await p.fh.getFile();
    if (!file.size) throw new Error('không ghi được hình nào');
    const url = urlVideo(file, filename.split('.').pop());
    gui({ type: 'save', tabId, url, filename, tenOpfs: p.tenOpfs });
  } catch (e) {
    gui({ type: 'error', tabId, msg: 'lưu file: ' + (e.message || e) });
    tenDangDung.delete(p.tenOpfs);
  }
}

async function xoaTam(tenOpfs, url) {
  if (url) URL.revokeObjectURL(url);
  tenDangDung.delete(tenOpfs);
  const thu = await navigator.storage.getDirectory();
  await thu.removeEntry(tenOpfs).catch(() => {});
  await thu.removeEntry(tenOpfs + '.crswap').catch(() => {});
}

// Lần quay trước bị ngắt giữa chừng (Chrome tắt, máy sập): file tạm còn trong
// OPFS → lưu ra Tải về với chữ "(khôi phục)".
async function khoiPhuc() {
  const thu = await navigator.storage.getDirectory();
  // Khi đang ghi, dữ liệu nằm trong "<tên>.crswap" (file gốc chỉ có khi close()),
  // nên gom theo tên gốc và lấy bản lớn hơn.
  const nhom = new Map();
  for await (const [ten, h] of thu.entries()) {
    if (h.kind !== 'file') continue;
    const goc = ten.replace(/\.crswap$/, '');
    if (tenDangDung.has(goc)) continue;
    const file = await h.getFile();
    if (!nhom.has(goc) || file.size > nhom.get(goc).size) nhom.set(goc, file);
  }
  for (const [ten, file] of nhom) {
    if (!file.size) {
      await xoaTam(ten);
      continue;
    }
    const m = ten.match(/^\d+_\d+_(.+)\.(mp4|webm)$/);
    const goc = m ? m[1] : ten.replace(/\.[^.]+$/, '');
    const duoi = m ? m[2] : 'webm';
    tenDangDung.add(ten);
    const { thuMuc = 'Quay phim' } = (await gui({ type: 'thu-muc' })) || {};
    gui({
      type: 'save',
      url: urlVideo(file, duoi),
      filename: `${thuMuc}/${goc} (khôi phục).${duoi}`,
      tenOpfs: ten,
    });
  }
}

chrome.runtime.onMessage.addListener((m, _s, traLoi) => {
  if (m.target !== 'offscreen') return;
  if (m.type === 'start') {
    batDau(m).then(traLoi, (e) => traLoi({ ok: false, msg: e.message || String(e) }));
    return true;
  }
  if (m.type === 'stop') traLoi({ ok: dung(m.tabId) });
  else if (m.type === 'saved') {
    xoaTam(m.tenOpfs, m.url).then(() => traLoi({ ranh: ranh() }));
    return true;
  }
  else if (m.type === 'dang-ghi') traLoi({ tabs: [...dangGhi.keys()] });
});

khoiPhuc().catch(() => {});
