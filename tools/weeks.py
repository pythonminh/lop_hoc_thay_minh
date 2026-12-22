"""Tạo data/tuan.json: lịch tuần học (từ KHGD Toán 11) + mỗi lớp tuần đó học bài nào (từ mục
"Tra nhanh theo tuần" của các trang Kế hoạch giáo dục / Kế hoạch dạy học). Chạy sau build.py."""
import datetime, glob, json, os, re

def main():
    M = json.load(open("manifest.json", encoding="utf-8"))
    by_id = {f["id"]: f for f in M["files"]}
    by_dir = {}
    for f in M["files"]:
        if f.get("kind") in ("lt", "pp", "de", "dang"): by_dir.setdefault(os.path.dirname(f["path"]), []).append(f)
    plans = [f for f in M["files"] if f.get("kind") == "kh" and re.search(r"/(khgd|khdh)\.tex$", f["path"])]
    # lịch: lấy từ trang có ghi ngày ở mọi tuần (KHGD Toán 11)
    cal = {}
    for f in sorted(plans, key=lambda f: "Lớp 11" not in f["path"]):
        s = open(f["path"], encoding="utf-8").read()
        for w, a in re.findall(r"\\subsubsection\{Tuần (\d+) \((\d+\.\d+)[–-]", s):
            d, m = map(int, a.split(".")); y = 2026 if m >= 8 else 2027
            cal.setdefault(int(w), datetime.date(y, m, d).isoformat())
        if len(cal) >= 35: break
    classes = []
    for f in plans:
        s = open(f["path"], encoding="utf-8").read()
        sec = re.search(r"\\subsection\{Tra nhanh theo tuần\}(.*?)\\end\{itemize\}", s, re.S)
        if not sec: continue
        weeks = {}
        for w, rest in re.findall(r"\\item \\textbf\{Tuần (\d+)\}[^:]*:\s*(.*)", sec.group(1)):
            items = []
            for part in re.split(r"\s+·\s+", rest.strip()):
                m = re.match(r"\\href\{#/f/([0-9a-f]+)\}\{(.*)\}$", part.strip())
                kh, label = (m.group(1), m.group(2)) if m else (None, part.strip())
                label = re.sub(r"\\[a-z]+\{|[{}$\\]", "", label).strip()
                it = {"t": label}
                fs = []
                if kh and kh in by_id:
                    it["kh"] = kh; fs = by_dir.get(os.path.dirname(by_id[kh]["path"]), [])
                n = re.match(r"(CĐ )?Bài (\d+)\.", label)
                if not fs and n and not n.group(1):
                    fs = [x for x in M["files"] if x["subject"] == f["subject"] and x["grade"] == f["grade"] and x.get("kind") in ("lt", "pp", "de", "dang")
                          and x["chapter"].startswith("Chương") and re.search(r"Bài %s(?:[.–\s]|$)" % n.group(2), x["lesson"] or "")]
                fs = sorted(fs, key=lambda x: ({"lt": 0, "pp": 1, "de": 2, "dang": 3}[x["kind"]], x["path"]))
                if fs: it["f"] = [[x["id"], x["kind"], sum((x.get("counts") or {}).values()), x["title"][:40]] for x in fs]
                items.append(it)
            weeks[w] = items
        classes.append({"subject": f["subject"], "grade": f["grade"], "plan": f["id"], "weeks": weeks})
    classes.sort(key=lambda c: (c["subject"] != "Toán", c["grade"]))
    out = {"cal": {str(k): v for k, v in sorted(cal.items())}, "classes": classes}
    os.makedirs("data", exist_ok=True)
    json.dump(out, open("data/tuan.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"data/tuan.json: {len(cal)} tuần, {len(classes)} lớp")

if __name__ == "__main__":
    main()
