# Lớp Học Thầy Minh

Website: https://pythonminh.github.io/lop_hoc_thay_minh/

Bài tập Toán, Vật lí lớp 10–12 theo chương, đề ôn thi giữa kì – cuối kì, làm bài có tính giờ, đáp án và lời giải (mở bằng mã thầy gửi qua Zalo).

## Cấu trúc

| Thư mục / tệp | Nội dung |
|---|---|
| `ngan-hang/<Môn>/<Lớp>/<Chương>/<Bài>/` | `de.tex` (bài tập), `lt.tex` (lý thuyết), `pp.tex` (phương pháp), `dang-*.tex` (theo dạng), ảnh trong `images/` |
| `ngan-hang/<Môn>/<Lớp>/<GK1\|HK1\|GK2\|HK2>/[tên]/de.tex` | Đề ôn thi theo kì |
| `manifest.json` | Danh mục tệp, số câu (tạo bằng `tools/build.py`) |
| `fig/` | Hình TikZ dựng sẵn (`<mã>.svg`/`.png`) |
| `assets/` | Mã nguồn trang: `latex.js` (đọc LaTeX), `app.js` (giao diện), `admin.js` (giáo viên) |
| `vendor/mathjax/` | MathJax 3 (Apache 2.0) |

## Thêm hoặc sửa đề

- **Trên web:** vào trang *Giáo viên* (cuối trang), nhập token GitHub (fine-grained, quyền *Contents: Read and write* cho repo này) rồi mở/tạo tệp, sửa, bấm *Lưu lên GitHub*. Danh mục cập nhật cùng lúc.
- **Đưa tệp trực tiếp lên GitHub:** tệp mới tự hiện trên web (trang đọc cây thư mục của repo). Chạy `python3 tools/build.py` khi có thể để cập nhật số câu và dựng sẵn hình TikZ (cần `xelatex`, `pdftocairo`); hình chưa dựng sẵn được vẽ ngay trên trình duyệt.

Định dạng câu hỏi theo gói ex_test: `\begin{ex}…\choice{…}{\True …}{…}{…}\loigiai{…}\end{ex}`, `\choiceTF`, `\begin{bt}…\shortans{…}\loigiai{…}\end{bt}`.
