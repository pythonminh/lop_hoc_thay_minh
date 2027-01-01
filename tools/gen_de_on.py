#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_de_on.py — đề ôn của từng bài luôn ĐÚNG số câu cho từng loại, và tự sinh thêm đề ôn khi bài tập còn nhiều câu.

  python3 tools/gen_de_on.py                 # kiểm tra: đề ôn nào sai số câu; bài nào còn đủ câu để sinh thêm đề
  python3 tools/gen_de_on.py --gen           # sinh thêm đề ôn (de-on-N.tex) cho mọi bài còn đủ câu
  python3 tools/gen_de_on.py --gen "Bài 10"  # chỉ các bài có chữ này trong tên
  python3 tools/gen_de_on.py --gen --max 5   # mỗi bài tối đa 5 đề ôn (mặc định 4)

Quy tắc:
  * Số câu chuẩn theo môn–lớp (bảng TARGET bên dưới, lấy theo các đề ôn hiện có của thầy).
  * Câu lấy từ kho bài tập của CHÍNH bài đó (dang-*.tex, de.tex, luyen-them.tex, ...), chỉ chọn câu có lời giải,
    không trùng câu đã nằm trong đề ôn nào của bài; rải đều các dạng (\\dangbt), mức độ lấy xen kẽ.
  * Chỉ sinh đề khi đủ TRỌN số câu của MỌI loại; thiếu loại nào thì báo, không sinh đề lệch chuẩn.
  * Không sửa, không xóa đề ôn có sẵn; chỉ tạo tệp mới de-on-<số tiếp theo>.tex.
"""
import os, re, sys, random, zlib

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ngan-hang")
SKIP = ("lt.tex", "pp.tex", "khbd.tex")
NAMES = {"TN": "Phần I. Trắc nghiệm nhiều phương án lựa chọn", "DS": "Phần II. Trắc nghiệm đúng sai",
         "TLN": "Phần III. Trắc nghiệm trả lời ngắn", "TL": "Phần IV. Tự luận"}
# (môn, lớp) -> số câu mỗi loại. Đề ôn hiện có của thầy: Toán 10–11: 12/4/6 + 2 tự luận; Vật lí, Toán 12: 18/4/6.
TARGET = {
    ("Toán", "10"): dict(TN=12, DS=4, TLN=6, TL=2),
    ("Toán", "11"): dict(TN=12, DS=4, TLN=6, TL=2),
    ("Toán", "12"): dict(TN=18, DS=4, TLN=6, TL=0),
    ("Vật lý", "10"): dict(TN=18, DS=4, TLN=6, TL=2),
    ("Vật lý", "11"): dict(TN=18, DS=4, TLN=6, TL=0),
    ("Vật lý", "12"): dict(TN=18, DS=4, TLN=6, TL=0),
}

def qtype(b):
    if "\\choiceTF" in b: return "DS"
    if re.search(r"\\choice\b", b): return "TN"
    if "\\shortans" in b: return "TLN"
    return "TL"

def norm(b):
    b = re.sub(r"\\dangbt\{[^}]*\}|^\s*%.*$", "", b, flags=re.M)
    b = re.sub(r"\\loigiai\{.*", "", b, flags=re.S)
    return re.sub(r"[\s$\\{}]+", "", b)

def blocks(text):
    return [m.group(0) for m in re.finditer(r"\\begin\{(ex|bt)\}.*?\\end\{\1\}", text, re.S)]

def info(text):
    return [(b, qtype(b), norm(b)) for b in blocks(text)]

def meta(d):
    parts = os.path.relpath(d, ROOT).split(os.sep)  # Môn/Lớp N/Bài tập/Chương/Bài
    mon = parts[0]; lop = re.sub(r"\D", "", parts[1]) if len(parts) > 1 else ""
    return mon, lop

def lessons():
    for d, _, fs in os.walk(ROOT):
        if os.sep + "Bài tập" + os.sep not in d + os.sep: continue
        if any(f.endswith(".tex") and f not in SKIP for f in fs): yield d, fs

def de_on_files(fs):
    return sorted((f for f in fs if re.fullmatch(r"de-on-\d+\.tex", f)), key=lambda f: int(re.findall(r"\d+", f)[0]))

def read(d, f): return open(os.path.join(d, f), encoding="utf-8").read()

def counts(items):
    c = {"TN": 0, "DS": 0, "TLN": 0, "TL": 0}
    for _, t, _ in items: c[t] += 1
    return c

def dang(b):
    m = re.search(r"\\dangbt\{([^}]*)\}", b); return m.group(1).strip() if m else ""

def level(b):
    m = re.search(r"^%\s*Mức:\s*(\w+)", b, re.M); return m.group(1) if m else ""

def pick(pool, need, rng):
    """chọn `need` câu, rải đều theo dạng (vòng tròn), trong mỗi dạng xen kẽ mức độ."""
    groups = {}
    for it in pool: groups.setdefault(dang(it[0]), []).append(it)
    for g in groups.values():
        rng.shuffle(g); g.sort(key=lambda it: level(it[0]))  # ổn định: sau khi xáo, nhóm theo mức
    order = list(groups); rng.shuffle(order)
    out = []
    while len(out) < need and any(groups.values()):
        for k in order:
            if groups[k] and len(out) < need: out.append(groups[k].pop(rng.randrange(len(groups[k]))))
    return out

def build(rel, mon, lop, n, chosen):
    tot = sum(len(v) for v in chosen.values())
    chap, bai = (rel.split(os.sep) + ["", "", "", "", ""])[3:5]
    head = f"% Môn: {mon}\n% Lớp: {lop}\n% Chương: {chap}\n% Bài: {bai}\n% Số câu: {tot}\n% Nguồn: tự sinh từ kho bài tập (tools/gen_de_on.py)\n"
    body = ""; k = 0
    for t in ("TN", "DS", "TLN", "TL"):
        if not chosen.get(t): continue
        body += f"\n\\subsection{{{NAMES[t]}}}\n"
        for b, _, _ in chosen[t]:
            k += 1; body += f"\n% ===== Câu {k} =====\n{b.strip()}\n"
    return head + body

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    gen = "--gen" in sys.argv
    mx = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 4
    if "--max" in sys.argv: args = [a for a in args if a != str(mx)]
    bad = short = made = 0
    for d, fs in sorted(lessons()):
        rel = os.path.relpath(d, ROOT)
        if args and not any(a.lower() in rel.lower() for a in args): continue
        mon, lop = meta(d); tg = TARGET.get((mon, lop))
        if not tg: continue
        ons = de_on_files(fs)
        used = set(); lines = []
        for f in ons:
            it = info(read(d, f)); used |= {x[2] for x in it}
            c = counts(it); off = {t: (c[t], tg[t]) for t in tg if t != "TL" and c[t] != tg[t]}  # tự luận: tùy đề, không bắt buộc
            if off:
                bad += 1
                lines.append(f"   ✗ {f}: " + ", ".join(f"{t} {a}/{b}" for t, (a, b) in off.items()) + "  (có/chuẩn)")
        pool = {"TN": [], "DS": [], "TLN": [], "TL": []}
        for f in sorted(fs):
            if not f.endswith(".tex") or f in SKIP or f in ons: continue
            for b, t, n in info(read(d, f)):
                if n in used or "\\loigiai" not in b: continue
                used.add(n); pool[t].append((b, t, n))
        can = min((len(pool[t]) // tg[t] for t in tg if tg[t] and t != "TL"), default=0)
        miss = [t for t in tg if tg[t] and t != "TL" and len(pool[t]) < tg[t]]
        room = max(0, mx - len(ons))
        nnew = min(can, room)
        if lines or (can and room) or (miss and len(ons) < mx):
            print(f"\n● {rel}  [đề ôn hiện có: {len(ons)}; kho còn: " + ", ".join(f"{t} {len(pool[t])}" for t in tg if tg[t] or pool[t]) + "]")
            for l in lines: print(l)
            if nnew: print(f"   + sinh thêm được {nnew} đề ôn (mỗi đề " + "/".join(str(tg[t]) for t in tg if tg[t] and t != "TL") + (f" + tối đa {tg['TL']} tự luận" if tg["TL"] else "") + " câu)")
            elif miss and len(ons) < mx: short += 1; print("   ! chưa đủ câu để sinh đề mới, thiếu loại: " + ", ".join(f"{t} (cần {tg[t]}, còn {len(pool[t])})" for t in miss))
        if gen and nnew:
            nxt = max([int(re.findall(r"\d+", f)[0]) for f in ons] + [0])
            for i in range(nnew):
                nxt += 1
                rng = random.Random(zlib.crc32((rel + str(nxt)).encode()))
                chosen = {t: pick(pool[t], min(tg[t], len(pool[t])) if t == "TL" else tg[t], rng) for t in tg if tg[t]}
                ids = {id(x) for v in chosen.values() for x in v}
                for t in chosen: pool[t] = [x for x in pool[t] if id(x) not in ids]
                open(os.path.join(d, f"de-on-{nxt}.tex"), "w", encoding="utf-8").write(build(rel, mon, lop, nxt, chosen))
                made += 1; print(f"   ✓ đã tạo de-on-{nxt}.tex")
    print(f"\nTổng: {bad} đề ôn sai số câu; {short} bài chưa đủ câu để sinh đề mới; đã tạo {made} đề.")
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(main())
