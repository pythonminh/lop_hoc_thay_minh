# Phòng chiếu trực tiếp

Đồng bộ câu đang chiếu, quyền xem đáp án/lời giải và câu trả lời của học sinh giữa máy ADMIN và điện thoại cả lớp. Chạy riêng, không đụng máy chủ VIP, không cần mật khẩu hay cơ sở dữ liệu. Tên và bài làm của học sinh tự xóa sau 8 giờ.

## Cài một lần
**Cách 1 (bấm trên trình duyệt, dùng điện thoại cũng được):**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/pythonminh/lop_hoc_thay_minh/tree/main/tools/live-worker)

Đăng nhập đúng tài khoản Cloudflare đang chạy máy chủ VIP, giữ nguyên tên `lhm-live`, bấm Deploy.

**Cách 2 (máy tính, Node 20+):** `cd tools/live-worker && npx wrangler deploy`

Địa chỉ phải là `https://lhm-live.lienminh102.workers.dev`; mở ra thấy chữ “dang chay” là xong. Nếu khác, sửa `window.LHM_LIVE_API` trong `index.html`.

Chưa cài thì web vẫn chiếu được ở chế độ đơn giản: mã QR mở đúng đề, đúng câu với quyền xem lúc quét, nhưng điện thoại không tự chuyển câu và ADMIN không thấy bảng điểm.


## Báo trên app (v311)
- `POST /live/announce` {code, key, auth, device, on, g}: ADMIN hoặc trưởng nhóm (hỏi máy chủ VIP qua binding `VIP`, không lưu khóa) báo phòng lên app. `GET /live/now`: các phòng đang chiếu.
- Phòng tự gỡ khỏi danh sách khi đóng màn chiếu, kết thúc hoặc quá 8 giờ. Cần binding dịch vụ `VIP` trong `wrangler.toml`. Triển khai máy chủ trước, đẩy web sau.

## Đấu trường đồng đội (bản mới)
- Tạo phòng 1 vs 1 đến 5 vs 5, thời lượng 1–10 phút, QR và link, hai đội đủ người và sẵn sàng.
- Cả hai đội dùng chung một ngân hàng câu được xáo thứ tự, mỗi câu tối đa một lần trong toàn trận mới. Các phòng cũ đang mở giữ quy tắc cũ để không mất tiến độ; đúng +1, đủ 3 câu sai (cộng dồn, không cần liên tiếp) khóa riêng 180 giây rồi đặt lại bộ đếm lỗi. Không dừng đồng hồ trận.
- Học viên đăng nhập VIP được xác thực bằng máy chủ VIP hiện có khi vào đội. ID tài khoản (không lưu token, PIN, mã máy) dùng cho lịch sử bền vững trong Durable Object riêng, chống ghi trùng. Trận hết giờ vẫn lưu khi học viên đã đóng trình duyệt.
- Mỗi lần trả lời đúng, đội của học sinh nhận thông báo chuỗi đúng (1–5 và Legendary từ 6), mỗi thông báo hiện 3 giây trong vùng riêng không che câu hỏi; có nút bật/tắt âm thanh cổ vũ.
- Chấm TN, Đ/S (đúng đủ 4 ý), trả lời ngắn; chưa hỗ trợ tự luận. Điểm là số câu đúng; bằng điểm thì hòa. Vinh danh và cấp bậc tính riêng cho từng trận.
- Bản này dùng cho luyện tập/thi đấu giao lưu, không phải kỳ thi bảo mật cao: đáp án lấy từ ngân hàng đề công khai qua trình tạo phòng, chủ phòng có thể can thiệp bằng công cụ lập trình. Không triển khai nếu cần bảo mật đáp án.
- Kiểm tra logic: `node --test battle.test.mjs` (Node 20+).
- **Thứ tự triển khai:** chạy `npx wrangler deploy` từ thư mục này bằng tài khoản Cloudflare hiện tại, giữ đúng tên `lhm-live` và binding `ROOM`; sau khi máy chủ có các route /battle mới mới merge/publish frontend. Không cần tạo DO migration mới hay thay đổi VIP Worker.

### Đua về đích (phòng mới)
- Chủ phòng chọn mốc câu đúng/đội, giới hạn theo ngân hàng (tối đa 50 và không vượt quá một nửa số câu hợp lệ). Đội đạt mốc trước thắng ngay; hết giờ hoặc hết câu thì so số câu đúng, bằng điểm thì hòa.
- Mỗi câu được giao có hạn 60 giây tính trên máy chủ. Hết hạn tính sai một lần, ngắt chuỗi, cộng lỗi; đủ 3 lỗi khóa 180 giây. Tải lại trang không đặt lại hạn. Durable Object lên lịch xử lý hạn kể cả không có trình duyệt đang mở.
- Hiện tiến độ về đích, chênh lệch điểm, chuỗi ghi điểm và chuỗi đúng của đối phương; cảnh báo 15/5 giây. Không thay đổi phòng cũ.

### Sút luân lưu & quản lý ADMIN
- 5 vs 5, 5 lượt mỗi đội xen kẽ, chọn ngẫu nhiên đội sút trước. Mỗi lượt năm thành viên của đội đang sút giải năm câu riêng đồng thời (tối thiểu 50 câu hợp lệ, không lặp trong trận), 60 giây. Khi đủ 5 bài nộp hoặc hết giờ, máy chủ tính bàn từ đúng một cầu thủ bí mật; mỗi cầu thủ được chọn đúng một lần trong 5 lượt. Không báo đúng/sai cá nhân, không tiết lộ thứ tự chọn cho cả chủ phòng trước khi kết thúc. Sau 10 lượt bằng bàn thì hòa.
- Nội dung 50 câu được đóng băng khi tạo trận (tối đa 80 KB văn bản câu; hình ảnh ngoài vẫn phụ thuộc tệp nguồn). Sau trận, người chơi xem câu, đáp án đúng, đáp án đã nộp và kết quả từng lượt của đội mình; chủ phòng xem cả hai đội. Người ngoài chỉ thấy bảng điểm; không có đáp án chi tiết.
- ADMIN đặt tên trận, tạo từ ngân hàng, mở lại trận từ mục Quản lý trận đấu. Xác minh quyền qua VIP Worker /api/admin/whoami, không lưu khóa. Các trận ADMIN hoàn tất giữ báo cáo và chỉ mục bền vững trong DO, không tự xóa sau 8 giờ như phòng giao lưu. Phòng chưa hoàn tất vẫn có hạn 8 giờ. Lịch sử VIP tính thắng/thua theo bàn thắng cho chế độ luân lưu.

### Cấu hình linh hoạt (v263)
- Phòng mới: 2–20 học sinh mỗi đội, 30/60/90/120 giây mỗi câu. Chọn một hoặc nhiều loại TN / Đ-S / TLN và mức NB / TH / VD / VDC / chưa phân mức; chỉ lấy câu đúng bộ lọc trong bộ đề gốc, không tự thêm câu. Giao diện hiển thị số câu hợp lệ sau khi lọc và chặn tạo phòng nếu thiếu.
- Đua về đích: không giới hạn thời lượng cố định; kết thúc khi đội đạt mốc số câu đúng hoặc hết ngân hàng (tối đa 1000 câu). Tối thiểu max(2×số người/đội, 2×mốc đích) câu. Đồng hồ hiển thị thời gian đã đấu; phạt 180 giây và các thông báo chuỗi giữ nguyên.
- Luân lưu N vs N: 2N lượt tổng cộng, N câu riêng mỗi lượt; phải đủ 2N² câu khác nhau. Khi tất cả nộp hoặc hết giờ thì chuyển lượt sau 3 giây. Mỗi cầu thủ tính bàn bí mật đúng một lần. Thời gian tối đa tính từ số lượt, thời gian/câu và chuyển lượt. Báo cáo đóng băng câu hỏi (tổng nội dung tối đa 1,5 MB); ngân hàng lớn được lưu riêng theo nhiều khóa trong Durable Object để không vượt giới hạn giá trị.
- Phòng cũ dùng luật và dữ liệu cũ, không cần di chuyển dữ liệu. Phòng giao lưu mới giữ kết quả 8 giờ sau khi kết thúc; trận ADMIN đã hoàn thành lưu như trước.
- Kiểm thử: `node --test battle.test.mjs penalty.test.mjs config.test.mjs`.
