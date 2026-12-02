# Tab Recorder – Quay tab MP4

Tiện ích Chrome: bấm 1 nút (hoặc `Ctrl+Shift+Y`) là quay hình + tiếng của đúng tab đang mở và lưu thành file MP4 trên máy.
Vẫn dùng máy bình thường trong lúc quay (chuyển cửa sổ, mở tab khác). Không gửi dữ liệu đi đâu.

## Cài
**[Tab Recorder trên Chrome Web Store](https://chromewebstore.google.com/detail/plmjncfakldaiopnpdhaogkldommjfpg)** → **Thêm vào Chrome**.

Cài từ mã nguồn (bản đang phát triển): mở `chrome://extensions`, bật **Chế độ dành cho nhà phát triển** → **Tải tiện ích đã giải nén** → chọn thư mục `extension/`.

## Dùng
1. Mở tab cần quay, bấm biểu tượng tiện ích (hoặc `Ctrl+Shift+Y`). Huy hiệu `REC` đỏ = đang quay. Bấm lần nữa để dừng.
2. File nằm trong `Tải về/Quay phim/`.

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
- Định dạng: MP4 H.264. Tiếng AAC trên Windows/macOS; trên Linux Chrome không có bộ mã AAC nên tiếng là Opus (mở được bằng VLC, mpv, trình duyệt, Windows 10/11).
- Video có bảo vệ bản quyền (DRM) quay ra màn hình đen — Chrome chặn, không sửa được.
- Không quay được trang `chrome://` và Chrome Web Store.
- Đang quay mà chuyển sang trang **khác tên miền** trong cùng tab: vẫn quay tiếp nhưng không tự phóng to / tự dừng nữa (Chrome chỉ cho tiện ích chạm vào trang lúc bạn bấm nút).

## Đã thử (1/12/2026, Chromium 158 trên Linux)
| Trường hợp | Kết quả |
|---|---|
| Quay 60 phút liền | File đủ 3604 giây (1,4 GB, 1080p). Sau khi sửa lỗi RAM: thử 10 phút, RAM Chrome đứng yên (307 → 308 MB) |
| Cửa sổ Chrome bị ẩn sang workspace khác trong lúc quay | Vẫn quay đủ hình + tiếng |
| YouTube, trình phát nhúng iframe khác tên miền, trang không có video, tải lại trang | Phủ kín tab đúng; không video thì chỉ quay, không lỗi |
| Video hết / đóng tab / tắt Chrome giữa chừng | Tự dừng và lưu / tự lưu / lần mở sau tự lưu `(khôi phục)` |
| 2 tab quay cùng lúc, micro trộn tiếng tab | 2 file riêng, đúng tiếng |
| Bản zip nộp Store cài vào hồ sơ Chrome mới | Chạy đúng |
| Chrome trên Windows/macOS | **Chưa thử** |

## Phát triển
- Đóng gói nộp Store: `./dong-goi.sh` → `dist/quay-phim-<bản>.zip`. Mọi câu trả lời khi nộp: `cua-hang/mo-ta.md`.
- Chụp lại ảnh cửa hàng: `node cua-hang/chup.js` → `cua-hang/anh/`.
- Trang chủ + chính sách quyền riêng tư (GitHub Pages, thư mục `docs/`): https://thanhpd123.github.io/quay-phim/

## Cấu trúc
- `extension/nen.js`: service worker — bật/tắt, huy hiệu, lưu file.
- `extension/ghi.html`, `ghi.js`: trang offscreen — ghi bằng `MediaRecorder`, phát lại tiếng ra loa, ghi từng đoạn vào bộ nhớ riêng của tiện ích (OPFS) rồi lưu ra `Tải về`.
- `extension/phong-to.js`, `phong-to.css`: tiêm vào tab khi bắt đầu quay — tìm video lớn nhất, đưa lên top layer (Popover API) phủ kín tab, báo khi video hết.
- `extension/tuy-chon.html`, `tuy-chon.js`: trang Tuỳ chọn (`chrome.storage.sync`).
- `cua-hang/`: ảnh + mô tả nộp Chrome Web Store. `docs/`: GitHub Pages.
- `khoi-phuc/`: phần lấy lại được từ bản cũ.

Giấy phép MIT.
