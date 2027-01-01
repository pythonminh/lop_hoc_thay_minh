#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""sync_pp.py — đối chiếu "Phương pháp" (pp.tex) với các dạng đang có trong bài tập của từng bài.

Nguồn chuẩn về dạng: thẻ \\dangbt{tên dạng} trong các câu hỏi (de-*.tex, luyen-them.tex, ...)
và tiêu đề `% Bài: <Bài> · <Dạng>` của các tệp dang-*.tex.

  python3 tools/sync_pp.py              # báo cáo: dạng thiếu trong pp.tex, dạng thừa (không còn câu nào)
  python3 tools/sync_pp.py --fix        # thêm khung "Dạng k. <tên>" còn trống cho dạng thiếu (đánh dấu TODO)
  python3 tools/sync_pp.py --prompt     # in prompt (kèm vài câu mẫu) để nhờ AI viết phương pháp cho dạng thiếu
  python3 tools/sync_pp.py "Bài 7"      # chỉ các bài có tên chứa chuỗi này
Không tự xóa gì: dạng thừa chỉ được báo để thầy quyết định.
"""
import os, re, sys, unicodedata
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ngan-hang")

def fold(t):
    t = unicodedata.normalize("NFD", str(t).lower().replace("đ", "d"))
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", t).strip()

def same(a, b):
    """hai tên dạng coi là một nếu giống nhau hoặc chung phần lớn từ (tránh báo lệch vì khác vài chữ)."""
    if a == b: return True
    A, B = set(a.split()), set(b.split())
    return bool(A and B) and len(A & B) / len(A | B) >= 0.6

def clean(n):
    n = re.sub(r"^\s*Dạng\s*\d+\s*[.:)\-–]\s*", "", n.strip(), flags=re.I)
    return re.sub(r"\s+", " ", n).strip(" .")

def lesson_dirs():
    for d, _, fs in os.walk(ROOT):
        if "pp.tex" in fs or any(f.startswith("dang-") for f in fs) or any(f.endswith(".tex") and f not in ("lt.tex", "pp.tex", "khbd.tex") for f in fs):
            if os.sep + "Bài tập" + os.sep in d + os.sep:
                yield d, fs

def scan(d, fs):
    """-> {fold: [tên, số câu, [câu mẫu]]} các dạng thật sự có câu hỏi."""
    out = {}
    def add(name, n=1, sample=None):
        name = clean(name)
        if not name: return
        e = out.setdefault(fold(name), [name, 0, []])
        e[1] += n
        if sample and len(e[2]) < 3: e[2].append(sample)
    for f in sorted(fs):
        if not f.endswith(".tex") or f in ("lt.tex", "pp.tex", "khbd.tex"): continue
        t = open(os.path.join(d, f), encoding="utf-8").read()
        if f.startswith("dang-"):
            m = re.search(r"^%\s*Bài:\s*(.+)$", t, re.M)
            if m and "·" in m.group(1):
                add(m.group(1).split("·")[-1], len(re.findall(r"\\begin\{ex\}", t)))
            continue
        for m in re.finditer(r"\\begin\{ex\}(.*?)\\end\{ex\}", t, re.S):
            b = m.group(1); dm = re.search(r"\\dangbt\{([^}]*)\}", b)
            if dm:
                q = re.sub(r"\\dangbt\{[^}]*\}|% ID:.*|\\loigiai\{.*", "", b, flags=re.S).strip()
                add(dm.group(1), 1, re.sub(r"\s+", " ", q)[:300])
    return out

def pp_dangs(d):
    p = os.path.join(d, "pp.tex")
    if not os.path.exists(p): return None, []
    t = open(p, encoding="utf-8").read()
    return t, [clean(x) for x in re.findall(r"\\subsubsection\{([^}]*)\}", t)]

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    fix, prompt = "--fix" in sys.argv, "--prompt" in sys.argv
    nb = nmiss = nextra = 0
    for d, fs in sorted(lesson_dirs()):
        rel = os.path.relpath(d, ROOT)
        if args and not any(a.lower() in rel.lower() for a in args): continue
        real = scan(d, fs)
        if not real: continue
        txt, have = pp_dangs(d)
        real = {k: v for k, v in real.items() if not k.startswith("chua gan")}
        hf = [fold(x) for x in have]
        miss = [v for k, v in real.items() if not any(same(k, h) for h in hf)]
        extra = [x for x in have if not any(same(fold(x), k) for k in real)]
        if not miss and not extra: continue
        nb += 1; nmiss += len(miss); nextra += len(extra)
        print(f"\n● {rel}")
        for n, c, _ in miss: print(f"   + THIẾU trong pp.tex: {n}  ({c} câu)")
        for x in extra: print(f"   - THỪA (không còn câu nào): {x}")
        if txt is None and miss: print("   ! chưa có pp.tex")
        if prompt and miss:
            print("   --- PROMPT ---")
            for n, c, sm in miss:
                print(f"   Viết phương pháp giải (3–5 bước ngắn, LaTeX, trong \\begin{{phuongphap}}…\\end{{phuongphap}}) cho dạng « {n} » của {os.path.basename(d)}. Câu mẫu: " + " | ".join(sm))
        if fix and miss:
            p = os.path.join(d, "pp.tex")
            k = len(have)
            add = ""
            for n, c, _ in miss:
                k += 1
                add += f"\n\\subsubsection{{Dạng {k}. {n}}}\n\\begin{{phuongphap}}\n% TODO: viết phương pháp giải cho dạng này (tự sinh bởi tools/sync_pp.py)\n\\end{{phuongphap}}\n"
            base = txt if txt is not None else f"% Môn: {rel.split(os.sep)[0]}\n% Loại: Dạng mẫu · phương pháp giải\n\\input{{../../../../_lenh/lythuyet.tex}}\n\n\\subsection{{Các dạng bài tập và phương pháp giải}}\n"
            open(p, "w", encoding="utf-8").write(base.rstrip("\n") + "\n" + add)
            print(f"   ✓ đã thêm {len(miss)} khung trống vào pp.tex")
    print(f"\nTổng: {nb} bài lệch; {nmiss} dạng thiếu; {nextra} dạng thừa.")
    return 1 if (nmiss or nextra) else 0

if __name__ == "__main__":
    sys.exit(main())
