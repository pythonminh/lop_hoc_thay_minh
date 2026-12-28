"""goi.py — ghi data/goi.json: dung lượng ước lượng của từng gói "Trên máy" (môn|lớp|bai hoặc de), đọc từ git nên chạy được cả khi máy không tải hình.
Chạy lại khi thêm nhiều bài: python -X utf8 tools/goi.py"""
import collections, json, subprocess
cay = subprocess.run(["git", "ls-tree", "-r", "-l", "-z", "HEAD"], capture_output=True, check=True).stdout.decode("utf8")
co = {}
for d in cay.split("\0"):
    if d:
        a, p = d.split("\t", 1); s = a.split()[3]
        co[p] = int(s) if s.isdigit() else 0
goi = collections.defaultdict(int); tu = {}
for f in json.load(open("manifest.json", encoding="utf8"))["files"]:
    if f["kind"] == "kh" or f.get("group"): continue
    mon, lop = (("THPTQG " + ("Vật Lý" if f["subject"] == "Vật lý" else f["subject"]), "") if f.get("term") == "THPT" else (f["subject"], f["grade"]))
    k = f"{mon}|{lop}|{'de' if f['kind'] == 'exam' else 'bai'}"
    goi[k] += co.get(f["path"], 0); tu.setdefault(f["path"].rsplit("/", 1)[0], k)
for p, n in co.items():  # hình nằm cùng thư mục hoặc thư mục con images/ của bài
    if p.startswith("ngan-hang/") and not p.endswith(".tex"):
        d = p.rsplit("/", 1)[0]
        while d and d not in tu: d = d.rpartition("/")[0]
        if d: goi[tu[d]] += n
json.dump(dict(sorted(goi.items())), open("data/goi.json", "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=0)
print({k: round(v / 1e6, 1) for k, v in goi.items()})
