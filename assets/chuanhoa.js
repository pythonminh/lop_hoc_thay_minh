/* chuanhoa.js — nút 🧹 Chuẩn hóa trong khung sửa mã (ADMIN): đưa từng câu về đúng mẫu 4 loại
   (trắc nghiệm \choice, đúng/sai \choiceTF, trả lời ngắn \shortans, tự luận). Chạy ngay trên máy, không gọi AI.
   Không đổi chữ, số liệu, đáp án: mỗi câu được soát lại sau khi sửa, lệch thì giữ nguyên bản cũ và báo. Chạy lại nhiều lần không đổi thêm. */
(global => {
  "use strict";
  const LX = global.LX, SEP = "\n%%=== HẾT CÂU, GIỮ NGUYÊN DÒNG NÀY ===\n", SEP_RE = /^[ \t]*%%=+[ \t]*HẾT CÂU[^\n]*$/gm;
  const NAME = { TN: "trắc nghiệm", DS: "đúng/sai", TLN: "trả lời ngắn", TL: "tự luận" };
  const TIKZ = "\\\\begin\\{(?:tikzpicture|circuitikz|verbatim)\\}[\\s\\S]*?\\\\end\\{(?:tikzpicture|circuitikz|verbatim)\\}", CMT = "(?<!\\\\)%[^\\n]*", GFX = "\\\\includegraphics\\s*(?:\\[[^\\]]*\\])?\\s*\\{[^{}]*\\}";
  const MATH = "(?<!\\\\)\\$\\$[\\s\\S]*?\\$\\$|(?<!\\\\)\\$(?:\\\\.|[^$\\\\])*\\$|(?<!\\\\)\\\\\\[[\\s\\S]*?\\\\\\]|\\\\begin\\{(equation|align|gather|eqnarray)\\*?\\}[\\s\\S]*?\\\\end\\{\\1\\*?\\}";
  const HIDE = new RegExp(`${TIKZ}|${CMT}|${GFX}`, "g"), HIDE_M = new RegExp(`${TIKZ}|${CMT}|${GFX}|${MATH}`, "g"), blank = m => m.replace(/[^\n]/g, " ");
  const mask = s => s.replace(HIDE, blank), maskM = s => s.replace(HIDE_M, blank); // che chú thích, hình (và công thức) bằng khoảng trắng, giữ nguyên vị trí

  // vị trí sau nhóm {…} hoặc […] bắt đầu tại i (bỏ qua khoảng trắng); null nếu không có
  function grp(t, i, o = "{", c = "}") {
    while (i < t.length && /\s/.test(t[i])) i++; if (t[i] !== o) return null;
    for (let k = i, d = 0; k < t.length; k++) { if (t[k] === "\\") k++; else if (t[k] === o) d++; else if (t[k] === c && !--d) return [i, k + 1]; }
    return null;
  }
  const at = (t, re) => { const m = re.exec(t); return m ? { i: m.index, e: m.index + m[0].length } : null; };
  const CH = /\\choice(?![A-Za-z])/, TF = /\\choiceTF(?![A-Za-z])/, SA = /\\shortans(?![A-Za-z])/, LG = /\\loigiai(?![A-Za-z])/;
  const args = (s, re, n) => { const t = mask(s), c = at(t, re); if (!c) return null; const o = grp(t, c.e, "[", "]"), a = []; let p = o ? o[1] : c.e; for (let k = 0; k < n; k++) { const g = grp(t, p); if (!g) break; a.push(g); p = g[1]; } return { ...c, t, a, head: p0(s, c, o), from: o ? o[1] : c.e, end: p }; };
  const p0 = (s, c, o) => s.slice(c.i, c.e) + (o ? s.slice(...o) : "");
  const hasCmt = x => /(?<!\\)%/.test(x);

  /* ---------- công thức, đơn vị ---------- */
  const UNIT = "(?:[cmkdn]?m|km|kg|mg|[mk]?l|[kM]?Hz|[kM]?Pa|atm|m?Wb|rad|k?J|kW|m[TAV]|kV|[kM]?eV)";
  function comma(x) { // 0,5 -> 0{,}5; bỏ qua tọa độ, khoảng, tập hợp, dãy số, chỉ số
    if (/\\(ldots|dots|cdots|in|notin|cup|cap)\b|;/.test(x)) return x;
    let d = 0, out = "", sub = 0;
    for (let k = 0; k < x.length; k++) {
      const c = x[k];
      if (c === "\\") { if (x[k + 1] === "{") d++; else if (x[k + 1] === "}") d--; out += x.substr(k, 2); k++; continue; }
      if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--;
      if (c === "_" && x[k + 1] === "{") { const g = grp(x, k + 1); if (g) { out += x.slice(k, g[1]); k = g[1] - 1; continue; } }
      if (c === "," && d <= 0 && /(?:^|[^\d,;}]|\\cdot)\d+$/.test(x.slice(0, k)) && !/,\s*\d+$/.test(x.slice(0, k)) && !/(?:^|[^A-Za-z\\])[kmni]\s*=\s*\d+$/.test(x.slice(0, k)) && /^\d+(?!\d|\s*,\s*[\da-z]|\{,\})/.test(x.slice(k + 1))) { out += "{,}"; continue; }
      out += c;
    }
    return out;
  }
  function math(s, no) {
    return s.replace(HIDE_M, m => {
      if (!/^(\$|\\\[|\\begin\{(equation|align|gather|eqnarray))/.test(m)) return m;
      if (/\\begin\{(tikzpicture|tabular)/.test(m) || hasCmt(m)) return m;
      let x = m; if (/^\$\$[\s\S]*\$\$$/.test(x) && x.length > 4) x = "\\[" + x.slice(2, -2) + "\\]";
      const y = comma(x); if (y !== x) no.comma = 1;
      return y.replace(/\^(?:\{\s*\\circ\s*\}|\\circ)\s*C(?![A-Za-z}])/g, "^\\circ\\mathrm{C}").replace(/°\s*C(?![A-Za-z])/g, "^\\circ\\mathrm{C}")
        .replace(new RegExp(`(\\d)\\s*(?=\\\\mathrm\\{\\s*${UNIT}(?:\\^\\{?[23]\\}?)?(?:/[a-z]+(?:\\^\\{?[23]\\}?)?)?\\s*\\})`, "g"), "$1\\ ");
    });
  }
  const degText = s => { const t = maskM(s); let out = "", p = 0; for (const m of t.matchAll(/((?:(?<![^\s(])-)?\d+(?:,\d+)?)\s*°\s*C(?![A-Za-z])/g)) { out += s.slice(p, m.index) + `$${m[1].replace(",", "{,}")}^\\circ\\mathrm{C}$`; p = m.index + m[0].length; } return out + s.slice(p); };

  /* ---------- chữ gõ thường -> lệnh của mẫu ---------- */
  const inOrder = (ms, labs) => { const o = []; let j = ms.length; for (let k = 3; k >= 0; k--) { do j--; while (j >= 0 && ms[j].lab !== labs[k]); if (j < 0) return null; o.unshift(ms[j]); } return o; }; // lấy từ d ngược về a: phương án có thể chỉ là một chữ cái (C. A.)
  const cut = (s, ms) => ms.map((m, i) => s.slice(m.e, i < 3 ? ms[i + 1].i : s.length).trim());
  const verdict = x => { const m = /^[\s.:,()\\]*(?:textbf\{|textit\{|emph\{)?\s*(đúng|sai|đ|s)(?![\p{L}])/iu.exec(x); return m ? /^đ/i.test(m[1]) : null; };
  const ORD = { "nhất": "a", "hai": "b", "ba": "c", "tư": "d", "bốn": "d" };
  const abcd = t => [...t.matchAll(/^[ \t]*(?:[-•*][ \t]*)?(?:\\textbf\{[ \t]*)?(?:(?:[Ýý][ \t]*)?([a-d])[ \t]*[).]|[Ýý][ \t]+thứ[ \t]+(nhất|hai|ba|tư|bốn))(?:[ \t]*\})?[ \t]*/gm)].map(m => ({ i: m.index, e: m.index + m[0].length, lab: m[1] || ORD[m[2]] }));
  const chosen = sol => { const m = [...maskM(sol).matchAll(/(?:[Cc]họn|[Đđ]áp án(?: đúng)?(?: là)?)\s*:?\s*(?:đáp án|phương án)?\s*(?:\\textbf\{\s*)?([A-D])(?![\p{L}\d'])/gu)].pop(); return m ? "ABCD".indexOf(m[1]) : -1; };
  function fromPlain(b, no) { // b: phần trong câu, chưa có \choice, \choiceTF, \shortans
    if (!LG.test(mask(b))) { // dòng "Lời giải" gõ thường
      const m = /^[ \t]*(?:\\textbf\{[ \t]*)?(?:Lời giải(?: chi tiết)?|Hướng dẫn giải|Bài giải)[ \t]*[.:]?[ \t]*\}?[ \t]*[.:]?[ \t]*/m.exec(maskM(b));
      if (m && m.index > 0) { const x = b.slice(m.index + m[0].length).trim(); if (x && !hasCmt(x.split("\n").pop())) { b = b.slice(0, m.index).trimEnd() + "\n\\loigiai{\n" + x + "\n}\n"; no.conv = 1; } }
    }
    const lg = args(b, LG, 1), cutAt = lg ? lg.i : b.length; let stem = b.slice(0, cutAt); const rest = b.slice(cutAt), sol = lg && lg.a[0] ? b.slice(lg.a[0][0] + 1, lg.a[0][1] - 1) : "", t = maskM(stem);
    if (/\\begin\{(enumerate|itemize|tabular|itemchoice)|\\immini/.test(t) || hasCmt(stem.trimEnd().split("\n").pop())) return b;
    const A = inOrder([...t.matchAll(/(^|\s)([*#]?)(?:\\textbf\{\s*)?([A-D])\s*[.)](?:\s*\})?(?=\s|$)/g)].map(m => ({ i: m.index, e: m.index + m[0].length, lab: m[3], star: m[2] })), "ABCD");
    if (A && /(^|\n)\s*$/.test(t.slice(0, A[0].i) + (t[A[0].i] === "\n" ? "\n" : ""))) {
      const o = cut(stem, A), st = A.map(x => x.star).filter(Boolean).length; if (o.some(x => !x || hasCmt(x))) return b;
      const k = st === 1 ? A.findIndex(x => x.star) : st ? -1 : chosen(sol); no.conv = 1; no.made = "TN";
      return stem.slice(0, A[0].i).trimEnd() + "\n\\choice\n" + o.map((x, i) => `{${i === k ? "\\True " : ""}${x}}`).join("\n") + "\n" + rest;
    }
    const B = inOrder(abcd(t), "abcd");
    if (B) {
      const sm = abcd(maskM(sol)), S = inOrder(sm, "abcd"), v = S && sm.length === 4 ? cut(sol, S).map(verdict) : [], all = v.length === 4 && v.every(x => x !== null);
      const o = cut(stem, B); if (!/(viết|tìm|nêu|lập|sửa)(?![\p{L}])/iu.test(stem.slice(0, B[0].i)) && (/đúng hay sai|đúng\s*[,/]\s*sai|đúng hoặc sai|(mệnh đề|phát biểu|nhận định|khẳng định) sau\s*[:.]?\s*$/i.test(stem.slice(0, B[0].i))) && o.every(x => x && !hasCmt(x))) {
        no.conv = 1; no.made = "DS"; return stem.slice(0, B[0].i).trimEnd() + "\n\\choiceTF\n" + o.map((x, i) => `{${all && v[i] ? "\\True " : ""}${x}}`).join("\n") + "\n" + rest;
      }
    }
    const n = /\n[ \t]*(?:\\textbf\{[ \t]*)?(?:Đáp án|Đáp số|Trả lời|ĐS)[ \t]*:?[ \t]*\}?[ \t]*:?[ \t]*\$?(-?\d+(?:(?:,|\.|\{,\})\d+)?)\$?[ \t]*\.?\s*$/.exec(stem);
    if (n && !hasCmt(n[0])) { no.conv = 1; no.made = "TLN"; return stem.slice(0, n.index).trimEnd() + `\n\\shortans{${n[1]}}\n` + rest; }
    return b;
  }
  function tfSol(x, no) { // lời giải câu đúng/sai: a) b) c) d) -> itemchoice
    if (/\\begin\{(itemchoice|enumEX)\}/.test(x)) return x; const t = mask(x);
    const en = [...t.matchAll(/\\begin\{(enumerate|itemize)\}[ \t]*(\[[^\]]*\])?/g)];
    if (en.length === 1) {
      const a = en[0].index, h = a + en[0][0].length, z = t.indexOf(`\\end{${en[0][1]}}`, h); if (z < 0 || (t.slice(h, z).match(/\\item(?![A-Za-z])/g) || []).length !== 4) return x;
      return x.slice(0, a) + "\\begin{itemchoice}" + x.slice(h, z) + "\\end{itemchoice}" + x.slice(z + en[0][1].length + 6);
    }
    if (en.length) return x; const all = abcd(maskM(x)), S = inOrder(all, "abcd"); if (!S || all.length !== 4) return x;
    const o = cut(x, S); if (o.some(y => !y || hasCmt(y.split("\n").pop()))) return x; no.conv = 1; const head = x.slice(0, S[0].i).trim();
    return (head ? head + "\n" : "") + "\\begin{itemchoice}\n" + o.map(y => "\\item " + y).join("\n") + "\n\\end{itemchoice}";
  }

  /* ---------- trình bày ---------- */
  const own = (s, re) => { const c = at(mask(s), re); if (!c) return s; const a = s.slice(0, c.i); return /\n[ \t]*$/.test(a) ? a.replace(/\s*$/, x => hasCmt(a.trimEnd().split("\n").pop()) || x.includes("\n") ? "\n" : x) + s.slice(c.i) : a.replace(/[ \t]+$/, "") + "\n" + s.slice(c.i); };
  function layCh(s, re) {
    const c = args(s, re, 4); if (!c || c.a.length < 2) return s; if (s.slice(c.from, c.end) !== c.t.slice(c.from, c.end) && hasCmt(s.slice(c.from, c.end))) return s;
    return s.slice(0, c.i) + c.head + c.a.map(g => "\n{" + s.slice(g[0] + 1, g[1] - 1).trim().replace(/^\\True(?![A-Za-z])\s*/, "\\True ").replace(/^\\True $/, "\\True") + "}").join("") + s.slice(c.end).replace(/^[ \t]*(?=\S)/, "\n");
  }
  function indent(s) { // thụt dòng theo cấp ngoặc và môi trường; dòng trong hình giữ nguyên
    const L = s.split("\n"), M = s.replace(new RegExp(TIKZ, "g"), m => m.replace(/[^\n]/g, "\u0001")).replace(HIDE, blank).split("\n"); let d = 0;
    return L.map((l, k) => {
      const m = M[k], tz = m[0] === "\u0001" || /^\s*\u0001/.test(m) && !/\\begin\{/.test(l); if (!l.trim()) return "";
      const open = (m.match(/\\begin\{/g) || []).length + (m.replace(/\\./g, "").match(/\{/g) || []).length - (m.match(/\\begin\{/g) || []).length * 0, close = (m.match(/\\end\{/g) || []).length + (m.replace(/\\./g, "").match(/\}/g) || []).length;
      const lead = /^\s*(\}+|\\end\{)/.exec(m), dd = d - (lead ? lead[1][0] === "}" ? lead[1].length : 1 : 0); d += open - close; if (tz) return l;
      const t = l.trim(); return dd <= 1 && /^(%|\\dangbt\b)/.test(t) || dd <= 0 ? t : "\t".repeat(Math.min(dd, 8)) + t;
    }).join("\n");
  }

  /* ---------- soát: không được thêm chữ, số; không đổi đáp án, hình ---------- */
  const bag = s => { const o = {}; for (const c of s.replace(/\\(?:begin|end)\{[A-Za-z]+\*?\}/g, "").replace(/\\True/g, "").replace(/\\[A-Za-z]+/g, "").replace(/[^\p{L}\p{N}]/gu, "")) o[c] = (o[c] || 0) + 1; return o; };
  const figs = s => (s.match(/\\includegraphics|\\begin\{tikzpicture\}/g) || []).length;
  const bal = s => { const t = mask(s), st = []; for (const m of t.matchAll(/\\(begin|end)\s*\{([^{}]+)\}/g)) if (m[1] === "begin") st.push(m[2]); else if (st.pop() !== m[2]) return false; let d = 0; for (const c of t.replace(/\\[\\{}$]/g, "")) if (c === "{") d++; else if (c === "}" && --d < 0) return false; return !st.length && !d; };
  const q1 = s => LX.parseDoc(s).filter(n => n.t === "q").map(n => n.q);
  const ans = q => JSON.stringify(q.answer).replace(/\{,\}/g, ",");
  function same(a, b, no) {
    const x = q1(a), y = q1(b); if (y.length !== 1 || x.length !== 1) return false; const p = x[0], q = y[0];
    if (figs(a) !== figs(b) || !bal(b) || p.dang !== q.dang || p.level !== q.level || p.qid !== q.qid) return false;
    if (!no.made && (p.type !== q.type || ans(p) !== ans(q) || p.options.length !== q.options.length || !p.solution !== !q.solution && !no.conv)) return false;
    const A = bag(a), B = bag(b); let lost = 0; for (const k in B) if (B[k] > (A[k] || 0)) return false; for (const k in A) lost += A[k] - (B[k] || 0);
    return no.conv ? lost <= 60 : !lost;
  }

  function one(src, no) { // src: đúng một \begin{ex|bt}…\end{…}
    const m = /^\\begin\{(ex|bt)\}([\s\S]*)\\end\{\1\}$/.exec(src); if (!m || !bal(src)) return src; let b = m[2].replace(/\\choiceTFt(?![A-Za-z])/g, "\\choiceTF");
    b = math(b, no); if (!/°/.test(b) || (b = degText(b))) b = b.replace(/[ \t]+$/gm, "");
    const t0 = mask(b); if (!CH.test(t0) && !TF.test(t0) && !SA.test(t0)) b = fromPlain(b, no);
    const lg = args(b, LG, 1), kind = TF.test(mask(b)) ? TF : CH.test(mask(b)) ? CH : SA.test(mask(b)) ? SA : null;
    if (lg && lg.a[0] && kind) { // lời giải đứng trước phương án: đưa xuống cuối
      const c = at(mask(b), kind); if (c.i > lg.end) { const s = b.slice(lg.i, lg.end); b = (b.slice(0, lg.i).trimEnd() + "\n" + b.slice(lg.end).trim() + "\n" + s + "\n"); }
    }
    for (const r of [TF, CH]) if (r.test(mask(b))) { b = layCh(own(b, r), r); }
    if (SA.test(mask(b))) { b = own(b, SA); const c = args(b, SA, 1); if (c && c.a[0]) { const v = b.slice(c.a[0][0] + 1, c.a[0][1] - 1); if (/^\s*\$[^$]*\$\s*$/.test(v)) b = b.slice(0, c.a[0][0] + 1) + v.trim().slice(1, -1).trim() + b.slice(c.a[0][1] - 1); } }
    if (LG.test(mask(b))) { b = own(b, LG); const c = args(b, LG, 1); if (c && c.a[0]) { let x = b.slice(c.a[0][0] + 1, c.a[0][1] - 1); if (kind === TF) x = tfSol(x, no); b = b.slice(0, c.i) + "\\loigiai{\n" + x.replace(/^\s*\n|^[ \t]+/, "").trimEnd() + "\n}" + b.slice(c.end).replace(/^[ \t]*(?=\S)/, "\n"); } }
    const env = kind === CH || kind === TF ? "ex" : "bt";
    b = b.replace(/\n{3,}/g, "\n\n").trimEnd(); if (!/^[ \t]*%/.test(b)) b = "\n" + b.trimStart(); else b = b.trimStart();
    return indent(`\\begin{${env}}${b}\n\\end{${env}}`);
  }

  // kết luận ghi trong lời giải: "C" (trắc nghiệm), "ĐSĐS" (đúng/sai), "0,25" (trả lời ngắn); "" nếu lời giải không ghi rõ
  const DSO = /(?:Đáp số|Đáp án|ĐS|KQ)(?:\s+là)?\s*[:=]?\s*(?:\\textbf\{|\$|\\mathbf\{|\s)*([-−]?\d+(?:(?:,|\.|\{,\})\d+)?)(?![\d/^]|\s*\\cdot|\\times)/g;
  function conclude(q) {
    if (q.type === "TN") return "ABCD"[chosen(q.solution)] || "";
    if (q.type === "TLN") { const m = [...q.solution.matchAll(DSO)].pop(); return m ? m[1].replace("{,}", ",").replace("−", "-") : ""; }
    if (q.type !== "DS") return ""; const it = /\\begin\{itemchoice\}([\s\S]*)\\end\{itemchoice\}/.exec(q.solution), p = it ? it[1].split(/\\item(?:ch)?(?![A-Za-z])/).slice(1).map(verdict) : [];
    return p.length === 4 && p.every(x => x !== null) ? p.map(x => x ? "Đ" : "S").join("") : "";
  }
  // lời giải AI viết liền một đoạn -> mỗi ý một dòng, công thức dài đứng riêng bằng \\[ \\]; bỏ câu "Kiểm tra lại…". Chỉ dùng cho câu AI vừa soạn
  function steps(src) {
    const c = args(src, LG, 1); if (!c || !c.a[0]) return src; const x = src.slice(c.a[0][0] + 1, c.a[0][1] - 1).trim();
    if (/\\begin\{|\\\[|\n\s*\n/.test(x) || hasCmt(x) || x.length < 120) return src;
    const t = maskM(x), out = []; let p = 0; const cuts = [...t.matchAll(/[.;](?=\s+\S|\s{2,})|\n/g)].map(m => m.index + 1).concat(x.length);
    for (const e of cuts) { const s = x.slice(p, e).trim(); p = e; if (!s || /^\.?$/.test(s) || /^(Kiểm tra lại|Thử lại|Xét lại|Tính lại)(?!\p{L})/u.test(s)) continue;
      const m = /^([\s\S]*?)\$(?=[^$]*(?:=|\\Rightarrow|\\implies))([^$]{30,})\$\s*([.;,]?)$/.exec(s); // công thức dài ở cuối câu
      out.push(m && (m[1].match(/(?<!\\)\$/g) || []).length % 2 === 0 ? `${m[1].trim()}\n\\[\n${m[2].trim()}${m[3]}\n\\]`.trim() : s); }
    return src.slice(0, c.a[0][0] + 1) + "\n" + out.join("\n\n") + "\n" + src.slice(c.a[0][1] - 1);
  }
  // ghi lại đáp án của một câu đã đúng mẫu: key dạng "0,25" hoặc "ĐSĐS"
  function setKey(src, key) {
    const t = TF.test(mask(src)), c = args(src, t ? TF : SA, t ? 4 : 1); if (!c || !c.a[0]) return src;
    let s = src; c.a.map((g, i) => [g, i]).reverse().forEach(([g, i]) => { const x = src.slice(g[0] + 1, g[1] - 1); s = s.slice(0, g[0] + 1) + (t ? (key[i] === "Đ" ? "\\True " : "") + x.replace(/\\True(?![A-Za-z])\s*/g, "").trim() : key) + s.slice(g[1] - 1); }); return s;
  }
  function check(src) { // những gì máy không tự sửa được
    const q = q1(src)[0], w = []; if (!q) return ["không đọc được câu"]; if (!bal(src)) w.push("lệch ngoặc { } hoặc \\begin, \\end");
    const sol = q.solution.replace(/\\begin\{[a-z]+\}|\\end\{[a-z]+\}|[\s{}]/gi, ""), txt = x => LX.stripComments(x).trim();
    if (!txt(q.stem)) w.push("thiếu đề bài");
    if (q.type === "TN" || q.type === "DS") { if (q.options.length !== 4) w.push(`có ${q.options.length} phương án, cần 4`); if (q.options.some(o => !txt(o.text))) w.push("có phương án trống"); }
    if (q.type === "TN") {
      const k = q.options.filter(o => o.ok).length; if (k !== 1) w.push(k ? `có ${k} đáp án đúng` : "chưa đánh dấu đáp án đúng (\\True)");
      const c = chosen(q.solution); if (k === 1 && c >= 0 && c !== q.answer) w.push(`\\True ở ${"ABCD"[q.answer]} nhưng lời giải chọn ${"ABCD"[c]}`);
      const o = q.options.map(x => x.text.replace(/\s|\.$/g, "")); if (new Set(o).size < o.length && o.every(Boolean)) w.push("có hai phương án giống nhau");
    }
    if (q.type === "DS") {
      if (!q.options.some(o => o.ok)) w.push("không ý nào có \\True, xem lại đáp án");
      const it = /\\begin\{itemchoice\}([\s\S]*)\\end\{itemchoice\}/.exec(q.solution), p = it ? it[1].split(/\\item(?:ch)?(?![A-Za-z])/).slice(1) : [];
      if (it && p.length !== 4) w.push(`lời giải có ${p.length} ý, cần 4`); else p.forEach((x, i) => { const v = verdict(x); if (v !== null && q.options[i] && v !== q.options[i].ok) w.push(`ý ${"abcd"[i]} đánh dấu ${q.options[i].ok ? "đúng" : "sai"} nhưng lời giải ghi ${v ? "đúng" : "sai"}`); });
    }
    if (q.type === "TLN") { const a = String(q.answer).replace(/\{,\}/g, ",").replace(/\s/g, ""); if (!a) w.push("thiếu đáp số"); else if (!/^-?\d+([.,]\d+)?$/.test(a)) w.push(`đáp số «${a.slice(0, 20)}» không phải một số`); else if (a.length > 4) w.push(`đáp số ${a} dài hơn 4 kí tự`); }
    if (!sol) w.push("thiếu lời giải"); return w;
  }

  // tách văn bản thành từng câu; chú thích nằm giữa hai câu đi theo câu sau
  function pieces(text) {
    const out = []; let lead = "";
    for (let ch of text.split(SEP_RE)) {
      if (!LX.parseDoc(ch).some(n => n.t === "q")) { // không có \begin{ex}: câu gõ thường, tách theo "Câu 1."
        if (!LX.stripComments(ch).trim()) { lead += ch.trim() ? ch.trim() + "\n" : ""; continue; }
        if (/\\(begin|end)\{(ex|bt)\}/.test(LX.stripComments(ch))) { out.push({ lead, src: ch.trim() }); lead = ""; continue; }
        const ps = ch.split(/^[ \t]*(?:\\textbf\{[ \t]*)?Câu[ \t]+\d+[ \t]*[.:)][ \t]*\}?[ \t]*/m).filter(x => x.trim());
        for (const p of ps) { out.push({ lead, src: `\\begin{ex}\n${p.trim()}\n\\end{ex}` }); lead = ""; } continue;
      }
      let p = 0; for (const n of LX.parseDoc(ch)) if (n.t === "q") { const g = ch.slice(p, n.q.span[0]).trim(); out.push({ lead: lead + (g ? g + "\n" : ""), src: ch.slice(...n.q.span) }); lead = ""; p = n.q.span[1]; }
      const z = ch.slice(p).trim(); if (z) lead = z + "\n";
    }
    if (lead && out.length) out[out.length - 1].tail = "\n" + lead.trim(); return out;
  }

  /* text: mã trong khung; n: số câu đang có trong tệp (đoạn cần giữ). Câu dư được nối vào đoạn cuối để lưu thành câu mới.
     Trả { text, total, changed, made, kinds, warns: [[số thứ tự câu, lời báo]] } */
  function run(text, n = 1, dang = "") {
    text = LX.clean(text); const ps = pieces(text), warns = [], kinds = { TN: 0, DS: 0, TLN: 0, TL: 0 }; let changed = 0, made = 0;
    const out = ps.map((p, i) => {
      const no = {}; let s = p.src; try { s = one(p.src, no); } catch (e) { s = p.src; }
      if (s !== p.src && !same(p.src, s, no)) { s = p.src; no.made = ""; warns.push([i, "máy không chắc nên giữ nguyên câu này"]); }
      if (dang && !/\\dangbt(?![A-Za-z])/.test(mask(s))) s = s.replace(/^(\\begin\{(?:ex|bt)\}[^\n]*)/, (m, a) => a + `\n\\dangbt{${dang}}`);
      if (LX.stripComments(p.lead + (p.tail || "")).trim()) warns.push([i, "có chữ nằm ngoài \\begin{ex}…\\end{ex}"]);
      if (s !== p.src) changed++; if (no.made) { made++; warns.push([i, `đổi từ chữ thường sang câu ${NAME[no.made]}, Thầy xem lại`]); }
      for (const w of check(s)) warns.push([i, w]); const q = q1(s)[0]; if (q) kinds[q.type]++;
      return p.lead + s + (p.tail || "");
    });
    const k = Math.max(1, n); return { text: out.length > k ? [...out.slice(0, k - 1), out.slice(k - 1).join("\n\n")].join(SEP) : out.join(SEP), total: out.length, changed, made, kinds, warns };
  }
  global.LHMChuanHoa = { run, NAME, conclude, setKey, steps };
})(window);
