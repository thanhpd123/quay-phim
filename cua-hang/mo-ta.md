# Nộp tiện ích lên Chrome Web Store

File nộp: `./dong-goi.sh` → `dist/quay-phim-<bản>.zip` (bản = `version` trong `extension/manifest.json`).
Ảnh: `cua-hang/anh/` (chụp lại: `node cua-hang/chup.js`). Tên + mô tả ngắn lấy từ `manifest.json`: tên **Tab Recorder – Quay tab MP4** (tên ngắn `Tab Recorder`), mô tả ≤ 132 ký tự (hiện 103).
Tài khoản nhà phát triển: đã có (publisher `thanhpd123`, dùng chung với Mắt Agent) → **New item** → tải file zip lên.

> Tránh bị từ chối: mô tả và ảnh **không** nhắc tên trang video nào, không nói "tải video". Chỉ nói "ghi lại tab: bài giảng, buổi họp, video của chính bạn".

## Store listing

**Danh mục:** Tools (Công cụ) · **Ngôn ngữ:** Tiếng Việt

**Mô tả chi tiết** (chép nguyên khối):

```
Bấm 1 nút là quay hình và tiếng của đúng tab bạn đang xem, lưu thành file MP4 ngay trên máy. Hợp để ghi lại bài giảng trực tuyến, buổi họp, buổi hội thảo, bản demo hay video của chính bạn để xem lại sau.

Cách dùng:
• Mở tab cần quay, bấm biểu tượng tiện ích hoặc nhấn Ctrl+Shift+Y. Biểu tượng hiện chữ REC đỏ là đang quay.
• Bấm lần nữa để dừng. File lưu vào Tải về/Quay phim, tên theo tiêu đề tab và giờ quay.

Tự động:
• Video lớn nhất trên trang tự phóng to phủ kín tab, trả lại như cũ khi dừng. Chỉ phóng to trong tab, không chiếm màn hình: bạn vẫn chuyển cửa sổ, mở tab khác, làm việc bình thường.
• Video hết thì tự dừng và lưu. Đóng tab đang quay cũng tự lưu.
• Vẫn nghe tiếng bình thường trong lúc quay.
• Quay lâu không tốn RAM: video được ghi dần ra ổ đĩa. Chrome tắt đột ngột thì lần mở sau tự lưu phần đã quay.
• Quay nhiều tab cùng lúc.

Tuỳ chọn:
• Thư mục lưu trong Tải về, hoặc hỏi nơi lưu mỗi lần.
• Chất lượng 1080p hoặc 720p.
• Ghi thêm giọng từ micro để thuyết minh (mặc định tắt).

Quyền riêng tư:
• Video chỉ lưu trên máy bạn. Không tải lên đâu, không cần tài khoản, không quảng cáo, không theo dõi, không kết nối mạng.
• Chỉ ghi tab bạn bấm quay, chỉ trong lúc biểu tượng hiện REC.

Lưu ý: video có bảo vệ bản quyền (DRM) sẽ quay ra màn hình đen vì Chrome chặn. Chỉ quay nội dung bạn có quyền ghi lại.

Miễn phí, mã nguồn mở: https://github.com/thanhpd123/quay-phim
```

**Biểu tượng cửa hàng (128×128):** `bieu-tuong-128.png` (hình 96×96 + lề trong suốt 16px)
**Ảnh chụp màn hình (1280×800):** `anh-1-1280x800.png`, `anh-2-1280x800.png`, `anh-3-1280x800.png`, `anh-4-1280x800.png` (theo thứ tự này)
**Ô quảng cáo nhỏ (440×280):** `o-quang-cao-440x280.png`
**Trang chủ:** https://thanhpd123.github.io/quay-phim/ · **Trang hỗ trợ:** https://github.com/thanhpd123/quay-phim/issues

## Privacy practices

- **Single purpose:** `Ghi lại hình và tiếng của tab trình duyệt người dùng chọn thành file video lưu trên máy của họ.`
- **tabCapture:** `Ghi hình và tiếng của tab người dùng bấm quay (bằng nút trên thanh công cụ hoặc phím tắt). Đây là chức năng chính của tiện ích.`
- **activeTab:** `Chỉ khi người dùng bấm quay: lấy tiêu đề tab để đặt tên file video, và cho phép chèn đoạn mã phóng to video vào đúng tab đó.`
- **scripting:** `Khi người dùng bấm quay, chèn vào tab đang quay một đoạn mã nhỏ (đóng gói sẵn trong tiện ích) để phóng to video lớn nhất phủ kín tab và báo khi video hết để tự dừng. Gỡ ra khi dừng quay.`
- **offscreen:** `Trang chạy ngầm dùng MediaRecorder để ghi luồng hình/tiếng của tab và phát lại tiếng cho người dùng nghe trong lúc quay (Manifest V3 không cho service worker ghi media).`
- **downloads:** `Lưu file video đã quay vào thư mục Tải về của người dùng (hoặc nơi họ chọn).`
- **storage:** `Lưu tuỳ chọn của người dùng (thư mục lưu, chất lượng, bật/tắt micro…) và danh sách tab đang quay.`
- **Host permission:** không có.
- **Remote code:** No, I am not using remote code.
- **Data usage:** không tick loại dữ liệu nào (tiện ích không thu thập: không gửi gì ra khỏi máy). Tick đủ 3 ô cam kết.
- **Privacy policy URL:** https://thanhpd123.github.io/quay-phim/quyen-rieng-tu.html

## Distribution
Public · All regions.

## Ghi chú
- Ảnh dùng trang khoá học giả (`hoc.example.com`), video minh hoạ tự vẽ bằng CSS (`cua-hang/khung.html`); ảnh 4 là trang Tuỳ chọn thật.
- Bản mới: tăng `version` trong `extension/manifest.json`, `./dong-goi.sh`, **Package → Upload new package** rồi gửi xét duyệt.
