// API chrome.* giả để chụp trang Tuỳ chọn ngoài tiện ích (chỉ dùng cho cua-hang/chup.js).
window.chrome = {
  storage: { sync: { get: async () => ({ micro: true }), set: async () => {} } },
  tabs: { create() {} },
};
