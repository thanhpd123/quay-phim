# Quay phim tab

Tiện ích Chrome: bấm 1 nút (hoặc `Ctrl+Shift+Y`) là quay hình + tiếng của đúng tab đang mở và lưu thành file MP4 trên máy.
Vẫn dùng máy bình thường trong lúc quay (chuyển cửa sổ, mở tab khác). Không gửi dữ liệu đi đâu.

## Cài thử (chưa có trên Chrome Web Store)
1. Mở `chrome://extensions`, bật **Chế độ dành cho nhà phát triển**.
2. **Tải tiện ích đã giải nén** → chọn thư mục `extension/`.
3. Mở tab cần quay, bấm biểu tượng tiện ích (hoặc `Ctrl+Shift+Y`). Huy hiệu `REC` đỏ = đang quay. Bấm lần nữa để dừng.
4. File nằm trong `Tải về/Quay phim/`.

Khi quay, video lớn nhất trên trang được phóng to phủ kín tab (chỉ trong tab, không chiếm màn hình) và tự dừng khi video hết.
Tuỳ chọn: nhấp phải biểu tượng tiện ích → **Tuỳ chọn**.

## Tuỳ chọn
| Tuỳ chọn | Mặc định |
|---|---|
| Thư mục trong Tải về | `Quay phim` |
| Hỏi nơi lưu mỗi lần (bấm Huỷ thì vẫn lưu vào thư mục trên, không mất bản quay) | tắt |
| Chất lượng: 1080p (~2,7 GB/giờ) / 720p (~1,6 GB/giờ) | 1080p |
| Phóng to video phủ kín tab | bật |
| Tự dừng khi video hết | bật |
| Ghi thêm giọng từ micro (lần đầu bật sẽ hỏi quyền micro) | tắt |

## Huy hiệu
| Huy hiệu | Nghĩa |
|---|---|
| `REC` đỏ | Đang quay |
| `…` xám | Đang dừng, đang lưu file |
| `!` cam | Lỗi (rê chuột lên biểu tượng để xem), tự tắt sau 15 giây |

## Khi Chrome sập giữa lúc quay
Phần đã quay được ghi dần ra ổ đĩa. Lần mở Chrome sau, tiện ích tự lưu nó thành `… (khôi phục).mp4` trong `Tải về/Quay phim/`.

## Giới hạn
- Chromium bản không có mã H.264 ghi ra MP4 chứa VP9/Opus (vẫn mở được bằng VLC, mpv, trình duyệt). Google Chrome thường ghi H.264/AAC.
- Video có bảo vệ bản quyền (DRM) quay ra màn hình đen — Chrome chặn, không sửa được.
- Không quay được trang `chrome://` và Chrome Web Store.
- Đang quay mà chuyển sang trang **khác tên miền** trong cùng tab: vẫn quay tiếp nhưng không tự phóng to / tự dừng nữa (Chrome chỉ cho tiện ích chạm vào trang lúc bạn bấm nút).

## Cấu trúc
- `extension/nen.js`: service worker — bật/tắt, huy hiệu, lưu file.
- `extension/ghi.html`, `ghi.js`: trang offscreen — ghi bằng `MediaRecorder`, phát lại tiếng ra loa, ghi từng đoạn vào bộ nhớ riêng của tiện ích (OPFS) rồi lưu ra `Tải về`.
- `extension/phong-to.js`, `phong-to.css`: tiêm vào tab khi bắt đầu quay — tìm video lớn nhất, đưa lên top layer (Popover API) phủ kín tab, báo khi video hết.
- `extension/tuy-chon.html`, `tuy-chon.js`: trang Tuỳ chọn (`chrome.storage.sync`).
- `khoi-phuc/`: phần lấy lại được từ bản cũ.
