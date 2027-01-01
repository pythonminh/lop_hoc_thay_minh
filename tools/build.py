#!/usr/bin/env python3
"""Tạo manifest.json và hình TikZ (fig/<hash>.svg) cho Lớp Học Thầy Minh.

Chạy từ gốc repo:  python3 tools/build.py            (manifest + hình còn thiếu)
                   python3 tools/build.py --no-tikz  (chỉ manifest)
Cần xelatex + pdftocairo để dựng hình. Hình nào dựng lỗi thì trang web tự vẽ bằng TikZJax.
"""
import hashlib, json, os, re, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = "ngan-hang"
FIG = "fig"
MAX_SVG = 300_000
IMG_RE = re.compile(r"\.(png|jpe?g|svg|webp|gif)$", re.I)
TERM_RE = re.compile(r"^(?:(GK|HK)\s*([12])|(THPT)(?:\s*QG)?|(VAO)\s*10)$", re.I)
TERMS = {"GK1": "Giữa học kì I", "HK1": "Cuối học kì I", "GK2": "Giữa học kì II", "HK2": "Cuối học kì II", "THPT": "Ôn thi THPT QG", "VAO10": "Ôn thi vào lớp 10"}
TIKZ_RE = re.compile(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", re.S)

PREAMBLE = r"""\documentclass[border=2pt]{standalone}
\usepackage{fontspec}\setmainfont{DejaVu Serif}
\usepackage{amsmath,amssymb,siunitx}
\usepackage{tikz,pgfplots}\pgfplotsset{compat=1.18}
\usepackage{tkz-euclide,tkz-tab}
\usetikzlibrary{arrows,arrows.meta,calc,positioning,angles,quotes,patterns,intersections,
 decorations.pathmorphing,decorations.markings,decorations.pathreplacing,shapes.geometric,
 shapes.misc,shapes.symbols,shapes.arrows,backgrounds,through,fit,matrix,shadows,3d}
\providecommand{\heva}[1]{\left\{\begin{aligned}#1\end{aligned}\right.}
\providecommand{\hoac}[1]{\left[\begin{aligned}#1\end{aligned}\right.}
\begin{document}
"""


def fnv(s: str) -> str:  # giống assets/app.js
    h = 2166136261
    for ch in s:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return f"{h:08x}"


def tikz_hash(src: str) -> str:  # giống assets/latex.js
    return hashlib.sha1(src.replace("\r\n", "\n").strip().encode("utf-8")).hexdigest()[:16]


def strip_comments(s):  # giống LX.stripComments: bỏ cả xuống dòng và thụt lề sau %
    return re.sub(r"(?<!\\)%[^\n]*(\n[ \t]*)?", "", s)


def qtype(block):
    if "\\choiceTF" in block: return "DS"
    if re.search(r"\\choice\b", block): return "TN"
    if "\\shortans" in block: return "TLN"
    return "TL"


def first_arg(s, cmd):
    m = re.search(r"\\" + cmd + r"\s*\{", s)
    if not m: return ""
    i, depth, out = m.end(), 1, []
    while i < len(s) and depth:
        c = s[i]
        depth += c == "{"
        depth -= c == "}"
        if depth: out.append(c)
        i += 1
    return re.sub(r"\s+", " ", "".join(out)).strip()


TYPES = ("Bài tập", "Đề thi", "Kế hoạch", "Nhóm")  # tầng loại: ngan-hang/<Môn>/<Lớp>/<Loại>/…
try:
    IDMAP = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "id-map.json"), encoding="utf-8"))
except Exception:
    IDMAP = {}  # mã tệp cũ (tính từ đường dẫn trước khi chia tầng Loại) được giữ nguyên để link cũ vẫn mở


def describe(path, text):
    parts = path.split("/")
    group = parts[4] if len(parts) > 5 and parts[3] == "Nhóm" else ""  # tài liệu riêng của nhóm
    if len(parts) > 4 and parts[3] in TYPES: del parts[3]  # bỏ tầng Loại, phần còn lại xử lý như trước
    subject, grade = parts[1], parts[2]
    name = parts[-1][:-4]
    t = TERM_RE.match(parts[3].strip()) if len(parts) > 4 else None
    entry = {"id": IDMAP.get(path) or fnv(path), "path": path, "subject": subject, "grade": grade}
    if group: entry["group"] = group
    if t:
        term = "THPT" if t.group(3) else "VAO10" if t.group(4) else (t.group(1) + t.group(2)).upper()
        rest = parts[4:-1] + ([] if re.fullmatch(r"de\d*", name, re.I) and len(parts) > 5 else [name])
        label = " · ".join(rest)
        label = re.sub(r"^de\s*(\d+)$", r"Đề \1", label, flags=re.I)
        label = re.sub(r"^de$", "Đề", label, flags=re.I)
        heading = first_arg(text, "section")
        entry.update(kind="exam", term=term, chapter="Đề ôn thi", lesson=TERMS[term],
                     title=(heading or label or "Đề").replace("---", "—").replace("--", "–"))
    else:
        entry["chapter"] = parts[3] if len(parts) > 4 else "Khác"
        entry["lesson"] = parts[4] if len(parts) > 5 else ""
        if name == "lt": kind, title = "lt", "Lý thuyết"
        elif name == "pp": kind, title = "pp", "Phương pháp"
        elif name == "khbd": kind, title = "kh", "Kế hoạch bài dạy"
        elif name == "khgd": kind, title = "kh", "Kế hoạch giáo dục"
        elif name == "khdh": kind, title = "kh", "Kế hoạch dạy học"
        elif re.fullmatch(r"de\d*", name, re.I): kind, title = "de", "Bài tập" + (" " + name[2:] if name[2:] else "")
        elif re.fullmatch(r"de-on-\d+", name): kind, title = "de", "Đề ôn " + name[6:]
        elif re.fullmatch(r"luyen-them(-\d+)?", name): kind, title = "de", "Luyện thêm" + (" " + name[11:] if name[11:] else "")
        elif name.startswith("dang-"):
            kind = "dang"
            m = re.search(r"^%\s*Bài:.*·\s*(.+)$", text, re.M)
            title = (m.group(1).strip() if m else "") or first_arg(text, "dangbt") or name[5:].replace("-", " ")
            title = "Dạng: " + title
        else:
            kind = "lt" if name.startswith("ly-thuyet") else "de"
            title = first_arg(text, "section") or name.replace("-", " ")
        entry.update(kind=kind, title=title)
    body = strip_comments(text)
    counts = {"TN": 0, "DS": 0, "TLN": 0, "TL": 0}; sol = 0
    for m in re.finditer(r"\\begin\{(ex|bt)\}(.*?)\\end\{\1\}", body, re.S):
        counts[qtype(m.group(2))] += 1
        if "\\loigiai" in m.group(2): sol += 1
    entry["counts"] = {k: v for k, v in counts.items() if v}
    if sol: entry["sol"] = sol
    entry["size"] = len(text.encode("utf-8"))
    return entry


def compile_tikz(item):
    h, src = item
    out = os.path.join(ROOT, FIG, h + ".svg")
    with tempfile.TemporaryDirectory() as d:
        open(os.path.join(d, "t.tex"), "w", encoding="utf-8").write(PREAMBLE + src + "\n\\end{document}\n")
        try:
            subprocess.run(["xelatex", "-interaction=nonstopmode", "-halt-on-error", "t.tex"], cwd=d,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90, check=True)
            subprocess.run(["pdftocairo", "-svg", "t.pdf", out], cwd=d, check=True, timeout=60,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if os.path.getsize(out) > MAX_SVG:  # hình quá nặng -> ảnh PNG
                os.remove(out)
                subprocess.run(["pdftoppm", "-png", "-r", "170", "-singlefile", "t.pdf",
                                os.path.join(ROOT, FIG, h)], cwd=d, check=True, timeout=60)
            return h, True
        except Exception:
            return h, False


def main():
    os.chdir(ROOT)
    files, images, tikz = [], [], {}
    for dp, dns, fns in os.walk(BANK):
        dns[:] = sorted(d for d in dns if not d.startswith(("_", ".")) and d not in ("tikz", "html-practice"))
        for fn in sorted(fns):
            p = os.path.join(dp, fn).replace(os.sep, "/")
            if IMG_RE.search(fn): images.append(p)
            elif fn.endswith(".tex") and p.count("/") >= 3:
                text = open(p, encoding="utf-8", errors="replace").read()
                if len(strip_comments(text).strip()) < 20: continue  # tệp rỗng
                files.append(describe(p, text))
                for m in TIKZ_RE.finditer(strip_comments(text)):
                    tikz.setdefault(tikz_hash(m.group(0)), m.group(0))
    os.makedirs(FIG, exist_ok=True)
    failed_path = os.path.join(FIG, "failed.json")
    failed = set(json.load(open(failed_path))) if os.path.exists(failed_path) else set()
    if "--no-tikz" not in sys.argv:
        todo = [(h, s) for h, s in tikz.items() if not any(os.path.exists(os.path.join(FIG, h + e)) for e in (".svg", ".png")) and h not in failed]
        print(f"TikZ: {len(tikz)} hình, cần dựng {len(todo)}")
        with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as ex:
            for i, (h, ok) in enumerate(ex.map(compile_tikz, todo), 1):
                if not ok: failed.add(h)
                if i % 25 == 0: print(f"  {i}/{len(todo)}")
        json.dump(sorted(failed & set(tikz)), open(failed_path, "w"))
    for f in os.listdir(FIG):  # xóa hình không còn dùng
        if f.endswith((".svg", ".png")) and f[:-4] not in tikz: os.remove(os.path.join(FIG, f))
    figs = sorted(f for f in os.listdir(FIG) if f.endswith((".svg", ".png")) and f[:-4] in tikz)
    manifest = {"version": int(time.time()), "files": files, "images": images, "figs": figs}
    with open("manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(",", ":"))
    print(f"manifest.json: {len(files)} tệp, {len(images)} ảnh, {len(figs)} hình TikZ, {len(failed)} hình lỗi")


if __name__ == "__main__":
    main()
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import weeks; weeks.main()
    except Exception as e: print("tuần học:", e)
    try:  # nhắc khi bài tập có dạng mà phương pháp (pp.tex) chưa có, hoặc ngược lại
        import io, contextlib, sync_pp
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf): sync_pp.main()
        last = [l for l in buf.getvalue().splitlines() if l.startswith("Tổng:")]
        if last: print("Phương pháp so với bài tập —", last[0], "Chi tiết: python3 tools/sync_pp.py")
    except Exception as e: print("đối chiếu phương pháp:", e)
    try:  # nhắc khi đề ôn sai số câu chuẩn
        import io, contextlib, gen_de_on
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf): gen_de_on.main()
        last = [l for l in buf.getvalue().splitlines() if l.startswith("Tổng:")]
        if last: print("Đề ôn —", last[0], "Chi tiết: python3 tools/gen_de_on.py")
    except Exception as e: print("đối chiếu đề ôn:", e)
