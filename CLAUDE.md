# Quay phim — ghi chú cho agent

- Trả lời, viết tài liệu và chữ hiển thị trong tiện ích bằng **tiếng Việt**.
- Mỗi thay đổi người dùng thấy được: ghi vào `CHANGELOG.md` mục `[Chưa phát hành]`.
- Tiện ích nằm trong `extension/` (Manifest V3, không thư viện ngoài, không build).
- Không thêm quyền vào `manifest.json` khi chưa cần — mỗi quyền làm Chrome Web Store duyệt khó hơn. Không dùng `<all_urls>`/host permissions; tiêm script bằng `activeTab` + `scripting`.
- Không gửi dữ liệu ra ngoài máy (chính sách quyền riêng tư cam kết điều này).
- Kế hoạch chung: `~/.gemini/may-tinh/ke-hoach/2026-12-01-quay-phim.md`.
- `khoi-phuc/`: phần lấy lại được từ bản cũ (chỉ để tham khảo, không sửa).
