# Phần khôi phục từ bản cũ (Windows)

Bản gốc ở `D:\claude\quay-phim\` đã mất khi định dạng lại ổ D (25/11/2026), không có trên GitHub.
Ngày 1/12/2026 lấy lại được từ bộ nhớ đệm Chrome cũ:
`~/Data/Sao lưu Windows/Chrome cũ/User Data/Profile 2/Service Worker/ScriptCache/e967c86f34c33224_0`

- `background.js`: code nền (service worker) của tiện ích, nguyên văn (sửa lần cuối 23/11/2026).

## Những gì biết được về bản cũ
- Tiện ích nằm ở `quay-phim/extension/`, ID khi cài tay `clbdfemldeilgglpdeodjkjhnhidkajb`, phiên bản 1.0.
- Quyền: `storage`, `tabCapture`, `offscreen`; host `http://127.0.0.1:17890/*`; content script chạy trên `<all_urls>`.
- Phím tắt `Ctrl+Shift+Y` (lệnh `toggle`), bấm nút trên thanh công cụ cũng bật/tắt.
- Luồng: bấm → kiểm phần mềm "Quay phim" trên máy (`GET :17890/ping`) → `tabCapture.getMediaStreamId` → trang offscreen ghi hình + tiếng → gửi file cho phần mềm lưu vào thư mục đã chọn.
- Huy hiệu `REC` đỏ khi đang quay, `…` khi đang dừng, `!` cam khi lỗi (tự tắt sau 15 giây).
- Content script nhận `rec-start` / `rec-stop` (phóng to video phủ tab rồi trả lại), báo `video-ended` để tự dừng khi video hết.
- Không lấy lại được: `offscreen.html/js`, content script, `manifest.json`, phần mềm máy tính.
