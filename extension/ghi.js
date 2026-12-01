// Trang offscreen: ghi hình + tiếng của tab, ghi từng đoạn vào OPFS (ổ đĩa riêng
// của tiện ích) để quay lâu không tràn RAM, xong thì nhờ nen.js lưu ra Tải về.

// Ưu tiên H.264 (mở được ở mọi nơi). Chrome Windows/macOS có AAC; Chrome Linux
// chỉ có Opus; Chromium không mã H.264 thì để Chrome tự chọn (VP9).
const KIEU = [
  ['video/mp4;codecs=avc1,mp4a.40.2', 'mp4'],
  ['video/mp4;codecs=avc1,opus', 'mp4'],
  ['video/mp4', 'mp4'],
  ['video/webm;codecs=vp9,opus', 'webm'],
  ['video/webm', 'webm'],
];

const dangGhi = new Map(); // tabId -> phiên ghi
const tenDangDung = new Set(); // tên file OPFS đang ghi, không được khôi phục
let loa; // AudioContext phát lại tiếng tab (tabCapture làm tab im tiếng)
let dangBatDau = 0;
const ranh = () => !dangGhi.size && !tenDangDung.size && !dangBatDau;

// Mỗi đoạn 1 giây MediaRecorder trả về 1 Blob; dữ liệu Blob nằm trong tiến trình
// browser của Chrome cho tới khi V8 thu gom đối tượng Blob ở trang này. Trang ghi
// gần như không cấp phát gì nên V8 không bao giờ chạy GC → RAM tăng ~22 MB/phút
// (đo 1/12: 1 tiếng = +1,3 GB). Tạo chút rác ngắn hạn mỗi 10 giây để V8 dọn
// (scavenge) các Blob đã ghi xong ra đĩa → RAM đứng yên.
let henDonRac = null;
function donRac() {
  let rac = [];
  for (let i = 0; i < 200_000; i++) rac.push({ i });
  rac = null;
}
function capNhatDonRac() {
  if (dangGhi.size && !henDonRac) henDonRac = setInterval(donRac, 10_000);
  if (!dangGhi.size && henDonRac) {
    clearInterval(henDonRac);
    henDonRac = null;
  }
}

function chonKieu(dinhDang) {
  const ds = dinhDang === 'webm' ? KIEU.filter(([, d]) => d === 'webm') : KIEU;
  return ds.find(([k]) => MediaRecorder.isTypeSupported(k)) || ['', 'webm'];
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

async function batDau2({ tabId, streamId, title, thuMuc, rong = 1920, cao = 1080, bitrate = 6_000_000, micro, dinhDang }) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
    video: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
        minWidth: rong,
        maxWidth: rong,
        minHeight: cao,
        maxHeight: cao,
        maxFrameRate: 30,
      },
    },
  });

  try {
    return await ghiStreamRa(stream, { tabId, title, thuMuc, bitrate, micro, dinhDang });
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
}

async function ghiStreamRa(stream, { tabId, title, thuMuc, bitrate, micro, dinhDang }) {
  loa ||= new AudioContext();
  const nguon = loa.createMediaStreamSource(stream);
  nguon.connect(loa.destination); // vẫn nghe tiếng tab trong lúc quay

  // Micro: trộn với tiếng tab vào 1 track, không phát micro ra loa (tránh vọng).
  let amThanh = stream.getAudioTracks();
  let mic = null;
  let canhBao = '';
  if (micro) {
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const tron = loa.createMediaStreamDestination();
      nguon.connect(tron);
      loa.createMediaStreamSource(mic).connect(tron);
      amThanh = tron.stream.getAudioTracks();
    } catch {
      canhBao = 'không dùng được micro (cấp quyền ở trang Tuỳ chọn), chỉ ghi tiếng tab';
    }
  }
  const ghiStream = new MediaStream([...stream.getVideoTracks(), ...amThanh]);

  const [mime, duoi] = chonKieu(dinhDang);
  const goc = tenFile(title);
  const tenOpfs = `${Date.now()}_${tabId}_${goc}.${duoi}`;
  tenDangDung.add(tenOpfs);
  const thu = await navigator.storage.getDirectory();
  const fh = await thu.getFileHandle(tenOpfs, { create: true });
  const ghi = await fh.createWritable();

  const rec = new MediaRecorder(ghiStream, {
    mimeType: mime || undefined,
    videoBitsPerSecond: bitrate,
    audioBitsPerSecond: 128_000,
  });
  const phien = { rec, stream, mic, nguon, fh, ghi, tenOpfs, hang: Promise.resolve(), loi: null };
  dangGhi.set(tabId, phien);
  capNhatDonRac();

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
  return { ok: true, canhBao };
}

function dung(tabId) {
  const p = dangGhi.get(tabId);
  if (!p) return false;
  if (p.rec.state !== 'inactive') p.rec.stop();
  return true;
}

async function ketThuc(tabId, p, filename) {
  dangGhi.delete(tabId);
  capNhatDonRac();
  p.stream.getTracks().forEach((t) => t.stop());
  p.mic?.getTracks().forEach((t) => t.stop());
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
