// Trang Tuỳ chọn: lưu ngay khi đổi (chrome.storage.sync), mặc định khớp nen.js.
const MAC_DINH = {
  thuMuc: 'Quay phim',
  hoiNoiLuu: false,
  chatLuong: '1080',
  micro: false,
  phongTo: true,
  tuDung: true,
};

const $ = (id) => document.getElementById(id);
let henBao;
function bao(chu) {
  $('bao').textContent = chu;
  $('bao').classList.add('hien');
  clearTimeout(henBao);
  henBao = setTimeout(() => $('bao').classList.remove('hien'), 1600);
}

const luu = async (obj) => {
  await chrome.storage.sync.set(obj);
  bao('Đã lưu');
};

// Trang offscreen không hiện được hộp xin quyền → xin quyền micro ở đây.
async function xinMicro() {
  const s = await navigator.mediaDevices.getUserMedia({ audio: true });
  s.getTracks().forEach((t) => t.stop());
}

function loiMic(chu) {
  $('loi-mic').textContent = chu;
  $('loi-mic').style.display = chu ? 'block' : 'none';
}

(async () => {
  const cd = { ...MAC_DINH, ...(await chrome.storage.sync.get(Object.keys(MAC_DINH))) };
  $('thuMuc').value = cd.thuMuc;
  $('chatLuong').value = cd.chatLuong;
  for (const k of ['hoiNoiLuu', 'micro', 'phongTo', 'tuDung']) $(k).checked = cd[k];

  $('thuMuc').addEventListener('change', () => {
    const v = $('thuMuc').value.trim() || MAC_DINH.thuMuc;
    $('thuMuc').value = v;
    luu({ thuMuc: v });
  });
  $('chatLuong').addEventListener('change', () => luu({ chatLuong: $('chatLuong').value }));
  for (const k of ['hoiNoiLuu', 'phongTo', 'tuDung']) {
    $(k).addEventListener('change', () => luu({ [k]: $(k).checked }));
  }
  $('micro').addEventListener('change', async () => {
    loiMic('');
    if ($('micro').checked) {
      try {
        await xinMicro();
      } catch {
        $('micro').checked = false;
        loiMic('Chưa được dùng micro. Bấm biểu tượng ổ khoá trên thanh địa chỉ → cho phép Micro, rồi bật lại.');
        return;
      }
    }
    luu({ micro: $('micro').checked });
  });
  $('phimTat').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });
})();
