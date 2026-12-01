# Nhật ký thay đổi

Theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), đánh số theo [SemVer](https://semver.org/lang/vi/).

## [Chưa phát hành]
### Thêm
- Dựng lại tiện ích (bản cũ trên Windows đã mất): chỉ còn tiện ích Chrome, không cần phần mềm máy tính.
- Quay hình + tiếng của tab đang mở bằng nút trên thanh công cụ hoặc `Ctrl+Shift+Y`; vẫn nghe tiếng trong lúc quay.
- Lưu MP4 (Chrome không hỗ trợ thì WebM) vào `Tải về/Quay phim/`, tên file = tiêu đề tab + ngày giờ.
- Ghi từng đoạn ra ổ đĩa trong lúc quay để quay lâu không tràn bộ nhớ.
- Tự dừng và lưu khi đóng tab đang quay.
- Phóng to video lớn nhất trên trang phủ kín tab khi quay (cả trình phát nhúng iframe), trả lại khi dừng. Không dùng toàn màn hình thật nên vẫn dùng máy bình thường.
- Tự dừng khi video hết (chờ 2,5 giây để không dừng nhầm lúc hết quảng cáo).
- Khung hình theo đúng tỉ lệ tab, không viền đen thừa.
- Trang Tuỳ chọn: thư mục trong Tải về, hỏi nơi lưu mỗi lần, chất lượng 1080p/720p, phóng to, tự dừng, ghi thêm giọng từ micro.
- Quay nhiều tab cùng lúc.
- Biểu tượng, ảnh + mô tả cho Chrome Web Store, trang chính sách quyền riêng tư, `dong-goi.sh`. Tiện ích bản 1.0.0, tên trên Store: "Tab Recorder – Quay tab MP4".
- Chrome sập / máy tắt giữa lúc quay: lần mở Chrome sau tự lưu phần đã quay thành file `… (khôi phục).mp4`.
### Sửa
- Quay lâu không còn tăng RAM: trước đây Chrome giữ lại dữ liệu từng đoạn 1 giây (~22 MB/phút, 1 tiếng = +1,3 GB) vì trang ghi không bao giờ thu gom rác.
