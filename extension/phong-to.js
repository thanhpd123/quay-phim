// Tiêm vào tab khi bắt đầu quay (activeTab + scripting): tìm video lớn nhất,
// phủ kín tab (không dùng toàn màn hình thật nên không chiếm màn hình), trả lại
// khi dừng, báo nen.js khi video hết.
(() => {
  if (window.__quayPhim) return;
  window.__quayPhim = true;

  const DAU = 'data-quay-phim';
  let bat = false; // đang quay
  let phongTo = true;
  let dich = null; // phần tử đang được phủ
  let hen = null;
  let henHet = null;

  function diemSo(el) {
    const r = el.getBoundingClientRect();
    const dt = r.width * r.height;
    if (el === dich) return Math.max(dt, 1) * 3; // giữ phần tử đang phủ
    if (r.width < 160 || r.height < 90) return 0;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0) return 0;
    const dangChay = el.tagName === 'VIDEO' && !el.paused && !el.ended;
    return dt * (dangChay ? 2 : 1);
  }

  function timDich() {
    let tot = null;
    let max = 0;
    for (const v of document.querySelectorAll('video')) {
      if (v.readyState === 0 && !v.src && !v.querySelector('source') && !v.srcObject) continue;
      const d = diemSo(v);
      if (d > max) [tot, max] = [v, d];
    }
    if (tot) return tot;
    // Trình phát nhúng (iframe khác tên miền): phủ cả iframe nếu nó đủ lớn.
    const toiThieu = innerWidth * innerHeight * 0.2;
    for (const f of document.querySelectorAll('iframe')) {
      const d = diemSo(f);
      if (d > max && d >= toiThieu) [tot, max] = [f, d];
    }
    return tot;
  }

  function phu(el) {
    el.setAttribute(DAU, '');
    try {
      if (!el.hasAttribute('popover')) {
        el.setAttribute('popover', 'manual');
        el.dataset.quayPhimPopover = '1';
      }
      el.showPopover();
    } catch {
      // Không lên top layer được (vd. phần tử đang toàn màn hình): vẫn còn CSS fixed.
    }
  }

  function dangPhu(el) {
    try {
      return el.matches(':popover-open');
    } catch {
      return true; // không có popover: chỉ dựa vào CSS
    }
  }

  function boPhu(el) {
    if (!el) return;
    try {
      if (el.matches(':popover-open')) el.hidePopover();
    } catch {}
    if (el.dataset.quayPhimPopover) {
      el.removeAttribute('popover');
      delete el.dataset.quayPhimPopover;
    }
    el.removeAttribute(DAU);
  }

  function khiHet(e) {
    const v = e.target;
    clearTimeout(henHet);
    // Chờ chút: quảng cáo hết thì video chính chạy tiếp, không được dừng.
    henHet = setTimeout(() => {
      if (bat && v === dich && v.isConnected && v.ended) {
        chrome.runtime.sendMessage({ target: 'nen', type: 'video-ended' }).catch(() => {});
      }
    }, 2500);
  }

  function doiDich(moi) {
    if (moi === dich) return;
    if (dich) {
      dich.removeEventListener('ended', khiHet);
      boPhu(dich);
    }
    dich = moi;
    if (!dich) return;
    if (phongTo) phu(dich);
    if (dich.tagName === 'VIDEO') dich.addEventListener('ended', khiHet);
  }

  function nhip() {
    if (!bat) return;
    const conDung = dich && dich.isConnected && diemSo(dich) > 0;
    const moi = timDich();
    // Đổi khi phần tử cũ mất, hoặc cũ đứng yên mà có video khác đang chạy.
    if (!conDung || (moi && moi !== dich && dich.tagName === 'VIDEO' && dich.paused && !dich.ended && !moi.paused)) {
      doiDich(moi);
    } else if (phongTo && dich && (!dich.hasAttribute(DAU) || !dangPhu(dich))) {
      phu(dich); // trang tự xoá thuộc tính / gỡ rồi gắn lại phần tử (SPA vẽ lại)
    }
  }

  chrome.runtime.onMessage.addListener((m) => {
    if (m.type === 'rec-start') {
      bat = true;
      phongTo = m.phongTo !== false;
      nhip();
      clearInterval(hen);
      hen = setInterval(nhip, 500);
    } else if (m.type === 'rec-stop') {
      bat = false;
      clearInterval(hen);
      clearTimeout(henHet);
      doiDich(null);
    }
  });
})();
