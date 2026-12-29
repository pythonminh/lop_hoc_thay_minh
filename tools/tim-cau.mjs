// Dựng chỉ mục tìm câu tương tự cho Trợ lý AI trò chuyện (assets/troly.js).
// Chạy: node tools/tim-cau.mjs   →  data/tim-cau.json
// Mỗi câu: [số thứ tự tệp, số câu gốc (q.no, dùng cho #/f/<mã>?c=<số>), loại, đoạn chữ đầu đề bài đã bỏ LaTeX].
// Chạy lại mỗi khi thêm, sửa nhiều đề (GitHub Actions của tài khoản đang bị khóa nên chưa tự chạy được).
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "assets/latex.js"), "utf8"), ctx);
const LX = ctx.window.LX;
const man = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const KINDS = new Set(["de", "dang", "exam"]);
// đề bài → chữ thường để tìm: giữ chữ, số, tên hàm; bỏ lệnh trình bày, hình, bảng vẽ
function plain(s) {
  s = LX.stripComments(String(s || ""));
  s = s.replace(/\\begin\{(tikzpicture|center|figure)\}[\s\S]*?\\end\{\1\}/g, " ")
    .replace(/\\(includegraphics|input|label|ref|vspace|hspace|immini|imminiL|hinh)\*?(\[[^\]]*\])?(\{[^{}]*\})?/g, " ")
    .replace(/\\(dfrac|tfrac|frac)\s*/g, " ").replace(/\\(text|textbf|textit|mathrm|mathbf|emph|indam|boxed|mbox|overrightarrow|vec|left|right|displaystyle)\b/g, " ")
    .replace(/\\(sin|cos|tan|cot|log|ln|lim|sqrt|pi|alpha|beta|gamma|omega|Omega|lambda|Delta|delta|varphi|phi|theta|mu|rho|sum|int)\b/g, " $1 ")
    .replace(/\\(begin|end)\{[^}]*\}/g, " ").replace(/\\[a-zA-Z]+\*?/g, " ").replace(/\\./g, " ")
    .replace(/[{}$^_&~\\[\]%#|]/g, " ").replace(/\s+/g, " ").trim();
  return s;
}
// tệp .tex mới đưa lên mà manifest chưa có: web đặt mã = fnv(đường dẫn) (assets/app.js describe), ở đây làm y như vậy
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, "0"); };
const known = new Set(man.files.map(f => f.path)), extra = [];
(function walk(d) { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = d + "/" + e.name;
  if (e.isDirectory()) walk(p); else if (p.endsWith(".tex") && !known.has(p) && !/(^|\/)(lt|pp|khbd|kh)\.tex$/.test(p) && !/Kế hoạch/.test(p) && p.split("/").length >= 4) extra.push({ id: fnv(p), path: p, kind: "de" }); } })("ngan-hang");
const files = [], qs = [];
for (const f of [...man.files, ...extra]) {
  if (!KINDS.has(f.kind) || !f.path) continue;
  let text; try { text = fs.readFileSync(path.join(root, f.path), "utf8"); } catch { continue; }
  let nodes; try { nodes = LX.parseDoc(text); } catch { continue; }
  const list = nodes.filter(n => n.t === "q"); if (!list.length) continue;
  const fi = files.push(f.id) - 1;
  for (const { q } of list) {
    let t = plain(q.stem);
    if (t.length < 45 && q.options?.length) t = (t + " " + q.options.map(o => plain(o.text)).join(" ; ")).trim();
    if (!t) continue;
    qs.push([fi, q.no, q.type, t.slice(0, 200)]);
  }
}
const out = { v: man.version, n: qs.length, f: files, q: qs };
fs.writeFileSync(path.join(root, "data/tim-cau.json"), JSON.stringify(out));
console.log(`tim-cau.json: ${files.length} tệp (${extra.length} tệp chưa có trong manifest), ${qs.length} câu, ${(JSON.stringify(out).length / 1024 / 1024).toFixed(2)} MB`);
