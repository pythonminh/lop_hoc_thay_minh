# Máy chủ VIP v2 (có nhóm và trưởng nhóm)

Cloudflare Worker + D1. Chạy song song với máy chủ cũ `lop-hocthayminh-vip`, không đụng tới nó.

## Phân quyền
| Vai trò | Đăng nhập | Làm được |
|---|---|---|
| ADMIN | mật khẩu ADMIN trên web (khóa `ADMIN_SECRET` lưu mã hóa) | Tất cả: nhóm, trưởng nhóm, mọi học viên, mọi tệp |
| Trưởng nhóm | khóa `LK-…` dán vào ô mật khẩu ADMIN | Chỉ học viên của nhóm mình (tạo, cấp PIN, gia hạn, khóa, duyệt đổi máy) và tệp trong `ngan-hang/<Môn>/<Lớp>/Nhóm/<tên nhóm>/` |
| Học viên | SĐT + PIN 6 số, gắn 1 máy | Xem lời giải; tài liệu nhóm của mình |

Trưởng nhóm không có token GitHub: mọi lần lưu đi qua Worker (`/api/gh/…`), Worker giữ `GH_TOKEN` và từ chối mọi đường dẫn ngoài thư mục nhóm.

Học viên cũng có thể kiêm trưởng nhóm: ADMIN bấm « ⭐ Đặt trưởng nhóm » ở hồ sơ học viên (phải đang thuộc một nhóm). Học viên chỉ cần đăng nhập VIP (SĐT + PIN), phiên VIP gắn máy đó đóng vai khóa trưởng nhóm; bỏ quyền có hiệu lực ngay.

## Gói học và tiến trình
- Gói: Ôn thi TN THPT theo môn, môn theo khối lớp, cả khối lớp, toàn bộ. Danh sách tự sinh theo môn và lớp có trong ngân hàng. Mỗi gói có hạn riêng; hạn tài khoản bằng hạn của gói dài nhất.
- Chỉ ADMIN cấp, đổi hạn, kết thúc gói (nút « 📦 Gói học »), mỗi lần đều ghi lịch sử. Trưởng nhóm tạo được hồ sơ nhưng hồ sơ chưa có gói thì chưa mở lời giải.
- Học viên nhập từ máy chủ cũ được gói « Toàn bộ » tới hết hạn cũ.
- Gói quyết định **lời giải** nào được mở. Đề bài vẫn mở cho mọi người như trước.
- Tiến trình, đề và câu đánh dấu lưu theo học viên trên máy chủ. Máy chủ cũ không có phần này thì lưu trên máy của học viên.

## Cài đặt (một lần, ~10 phút, cần Node 18+)
```
cd tools/vip-worker
npx wrangler login
npx wrangler d1 create lhm-vip          # chép database_id vào wrangler.toml
npx wrangler secret put ADMIN_SECRET    # đặt chuỗi dài ≥ 32 ký tự, giữ lại để nhập vào trang Giáo viên
npx wrangler secret put GH_TOKEN        # token GitHub (Contents: Read and write cho repo này)
npx wrangler deploy
```
Bảng tự tạo ở lần gọi đầu tiên. Lệnh cuối in ra địa chỉ dạng `https://lop-hocthayminh-vip2.<tên>.workers.dev`.

## Chuyển sang máy chủ mới
1. Sửa dòng `window.LHM_VIP_API` trong `index.html` thành địa chỉ mới, đẩy lên GitHub.
2. Vào Trang Giáo viên › Quản lí VIP, nhập `ADMIN_SECRET` mới.
3. Mục « Nhóm và trưởng nhóm » › « Nhập học viên từ máy chủ VIP cũ »: nhập khóa ADMIN cũ. Mỗi học viên được cấp PIN mới (chép danh sách gửi lại).
4. Học viên phải gắn lại máy ở lần đăng nhập đầu.

## Lưu ý
- Trưởng nhóm xem đủ đáp án và lời giải như ADMIN nhưng không sửa được tài liệu chung (chỉ sửa trong thư mục nhóm). Mục « Rà soát » quét thiếu đáp án, thiếu lời giải, sai số phương án và gửi báo cáo cho ADMIN.
- Repo công khai: tài liệu nhóm và lời giải ngoài gói chỉ bị **ẩn** trên giao diện, ai biết đường dẫn vẫn mở được tệp. Muốn kín thật phải để repo riêng tư.
- Trưởng nhóm lưu tệp nhưng không cập nhật `manifest.json`; tệp vẫn hiện nhờ cây thư mục GitHub, ADMIN chạy `python3 tools/build.py` để cập nhật số liệu.
