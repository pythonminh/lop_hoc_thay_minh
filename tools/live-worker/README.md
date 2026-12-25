# Phòng chiếu trực tiếp

Đồng bộ câu đang chiếu, quyền xem đáp án/lời giải và câu trả lời của học sinh giữa máy ADMIN và điện thoại cả lớp. Chạy riêng, không đụng máy chủ VIP, không cần mật khẩu hay cơ sở dữ liệu. Tên và bài làm của học sinh tự xóa sau 8 giờ.

## Cài một lần
**Cách 1 (bấm trên trình duyệt, dùng điện thoại cũng được):**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/pythonminh/lop_hoc_thay_minh/tree/main/tools/live-worker)

Đăng nhập đúng tài khoản Cloudflare đang chạy máy chủ VIP, giữ nguyên tên `lhm-live`, bấm Deploy.

**Cách 2 (máy tính, Node 20+):** `cd tools/live-worker && npx wrangler deploy`

Địa chỉ phải là `https://lhm-live.lienminh102.workers.dev`; mở ra thấy chữ “dang chay” là xong. Nếu khác, sửa `window.LHM_LIVE_API` trong `index.html`.

Chưa cài thì web vẫn chiếu được ở chế độ đơn giản: mã QR mở đúng đề, đúng câu với quyền xem lúc quét, nhưng điện thoại không tự chuyển câu và ADMIN không thấy bảng điểm.
