# Lớp Học Thầy Minh

Website: https://pythonminh.github.io/lop_hoc_thay_minh/

Bài tập Toán, Vật lí lớp 10–12 theo chương, đề ôn thi giữa kì – cuối kì, làm bài có tính giờ, đáp án và lời giải (mở bằng mã thầy gửi qua Zalo).

## Cấu trúc

```
/
├─ index.html            Trang duy nhất (định tuyến bằng #/…)
├─ sw.js                 Service worker: tải nhanh, dùng được khi mất mạng
├─ app.webmanifest       Cài thành app (PWA)
├─ manifest.json         Danh mục tệp + số câu (TẠO TỰ ĐỘNG bằng tools/build.py, không sửa tay)
├─ ngan-hang/            NỘI DUNG: ngân hàng đề LaTeX (xem bên dưới)
├─ fig/                  Hình TikZ dựng sẵn (<mã>.svg / .png) — tự sinh
├─ assets/               Mã nguồn giao diện
│   ├─ app.js            Giao diện chính, luyện đề, nháp, ghi hình, sổ ghi chú
│   ├─ latex.js          Đọc LaTeX → HTML
│   ├─ export.js         Xuất đề ra PDF / Word
│   ├─ video.js, askai.js, sim.js, tools.js, live.js, admin.js   Các mô-đun nạp khi cần
│   ├─ chuanhoa.js       Nút 🧹 Chuẩn hóa trong khung sửa mã: đưa câu về đúng mẫu 4 loại (chạy trên máy)
│   ├─ hinh3d.js         Hình không gian xoay được: chiếu, tính nét khuất, xuất TikZ (ADMIN)
│   ├─ docde.js         Đọc đề thành tiếng cho lớp nghe, ghi (LaTeX → lời tiếng Việt, thanh phát)
│   └─ app.css, fonts/, icon-*.png
├─ vendor/               Thư viện bên thứ ba (MathJax, qrcode, html-to-image, mathml2omml)
├─ data/                 chuong-trinh.json (khung SGK), tuan.json (lịch tuần), admin.json
├─ tools/                build.py (dựng manifest + hình), weeks.py, ai-worker.js, live-worker/ (máy chủ chiếu trực tiếp), android/ (đóng gói app Android)
└─ .github/workflows/    Dựng app Android
```

Bố cục ngân hàng đề: `ngan-hang/<Môn>/<Lớp>/<Loại>/…`, trong đó `<Loại>` là một trong 3 thư mục:

| Loại | Bên trong |
|---|---|
| `Bài tập/` | `<Chương hoặc Chuyên đề>/<Bài>/` chứa `de.tex` (bài tập), `lt.tex` (lý thuyết), `pp.tex` (phương pháp), `dang-*.tex` (theo dạng), ảnh trong `images/` |
| `Đề thi/` | `<GK1\|HK1\|GK2\|HK2\|VAO10\|THPT>/<tên đề>/de.tex` |
| `Kế hoạch/` | `Kế hoạch giáo dục`, `Kế hoạch dạy học` (chỉ ADMIN xem) |

`data/id-map.json`: giữ mã cũ của từng tệp (mã `#/f/<mã>` ban đầu được tính từ đường dẫn trước khi có tầng `<Loại>`), để link đã gửi học sinh vẫn mở được. Tệp mới thì mã tự tính từ đường dẫn.

> **Muốn đổi tên hoặc di chuyển tệp trong `ngan-hang/`:** sau khi di chuyển, thêm `đường dẫn mới → mã cũ` vào `data/id-map.json` (mã cũ lấy từ `manifest.json` trước khi chạy `build.py`), nếu không link đã gửi học sinh, đề đã giao và bản nháp đã lưu sẽ mất.

**Mỗi lần sửa `assets/app.js` hoặc `app.css`:** tăng số `?v=` tương ứng trong `index.html` để trình duyệt tải bản mới.

## Thêm hoặc sửa đề

- **Trên web:** vào trang *Giáo viên* (cuối trang), nhập token GitHub (fine-grained, quyền *Contents: Read and write* cho repo này) rồi mở/tạo tệp, sửa, bấm *Lưu lên GitHub*. Danh mục cập nhật cùng lúc.
- **Đưa tệp trực tiếp lên GitHub:** tệp mới tự hiện trên web (trang đọc cây thư mục của repo). Chạy `python3 tools/build.py` khi có thể để cập nhật số câu và dựng sẵn hình TikZ (cần `xelatex`, `pdftocairo`); hình chưa dựng sẵn được vẽ ngay trên trình duyệt.

Định dạng câu hỏi theo gói ex_test: `\begin{ex}…\choice{…}{\True …}{…}{…}\loigiai{…}\end{ex}`, `\choiceTF`, `\begin{bt}…\shortans{…}\loigiai{…}\end{bt}`.
