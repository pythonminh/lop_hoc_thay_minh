# Máy chủ gom sao, báo lỗi câu hỏi và theo dõi bài đang làm (lhm-sao)

Cloudflare Worker + D1, tách riêng với máy chủ VIP.

- Học sinh chấm sao, báo lỗi: ẩn danh, chỉ giữ mã máy ngẫu nhiên đã băm. Không giữ tên, số điện thoại, IP.
- Bài đang làm (`/watch`): tên học sinh, đề, từng câu đã chọn, đúng hay sai. Chỉ ADMIN xem tất cả, trưởng nhóm chỉ xem học viên VIP của nhóm mình. Tự xóa sau 24 giờ. Trang có ghi rõ cho học sinh biết. Đúng/sai do máy học sinh tự chấm nên chỉ để theo dõi, không dùng làm điểm chính thức.
- Lượt làm (`lam`, xem ở `/lam-top?days=7|30|0`): chỉ giữ đề, lượt, mã máy đã băm, thi hay luyện, đã nộp chưa, số câu đã làm. Không có tên, không có câu trả lời. Giữ 400 ngày, để ADMIN xem đề được làm nhiều nhất; trưởng nhóm chỉ thấy lượt của học viên VIP nhóm mình.
- Danh sách câu bị báo: chỉ trưởng nhóm và ADMIN xem. Trưởng nhóm tick / bỏ tick chuyển ADMIN, chỉ ADMIN ghi « Đã xử lí ».
- Quyền do máy chủ VIP xác nhận qua binding `VIP`; máy chủ này không lưu khóa. Máy chủ VIP cũ chỉ có ADMIN, trưởng nhóm cần máy chủ VIP mới (`tools/vip-worker`).

## Cài đặt
```
cd tools/rate-worker
npx wrangler login
npx wrangler d1 create lhm-sao     # chép database_id vào wrangler.toml
npx wrangler deploy
```
Bảng tự tạo ở lần gọi đầu tiên. Địa chỉ ghi ở `window.LHM_RATE_API` trong `index.html`.
