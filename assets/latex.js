/* latex.js — đọc tệp LaTeX của ngân hàng đề và chuyển thành HTML (công thức để MathJax vẽ). */
(function (global) {
  "use strict";

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- tiện ích đọc ---------- */
  function stripComments(s) {
    let out = "", i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "\\") { out += s.substr(i, 2); i += 2; continue; }
      if (c === "%") { const j = s.indexOf("\n", i); if (j < 0) break; i = j; /* giữ xuống dòng */ 
        // nối dòng: "%\n" trong LaTeX nuốt cả xuống dòng
        i++; while (s[i] === " " || s[i] === "\t") i++; continue; }
      out += c; i++;
    }
    return out;
  }
  function skipWs(s, i) { while (i < s.length && /\s/.test(s[i])) i++; return i; }
  // đọc nhóm {...} bắt đầu tại s[i] (bỏ khoảng trắng trước). Trả [nội dung, vị trí sau '}'] hoặc null.
  function group(s, i, open = "{", close = "}") {
    const j = skipWs(s, i);
    if (s[j] !== open) return null;
    let d = 0;
    for (let k = j; k < s.length; k++) {
      const c = s[k];
      if (c === "\\") { k++; continue; }
      if (c === open) d++;
      else if (c === close && --d === 0) return [s.slice(j + 1, k), k + 1];
    }
    return [s.slice(j + 1), s.length];
  }
  const opt = (s, i) => { const j = skipWs(s, i); return s[j] === "[" ? group(s, j, "[", "]") : null; };
  // tìm \end{env} khớp với \begin{env} (có lồng)
  function findEnd(s, i, env) {
    const b = "\\begin{" + env + "}", e = "\\end{" + env + "}";
    let d = 1, k = i;
    while (k < s.length) {
      const nb = s.indexOf(b, k), ne = s.indexOf(e, k);
      if (ne < 0) return [s.length, s.length];
      if (nb >= 0 && nb < ne) { d++; k = nb + b.length; continue; }
      if (--d === 0) return [ne, ne + e.length];
      k = ne + e.length;
    }
    return [s.length, s.length];
  }
  // tìm lệnh \name ở cấp ngoài cùng (không nằm trong {...})
  function findTop(s, names, from = 0) {
    let d = 0;
    for (let k = from; k < s.length; k++) {
      const c = s[k];
      if (c === "{") d++;
      else if (c === "}") d--;
      else if (c === "\\") {
        if (d === 0) {
          const m = /^\\([a-zA-Z]+)/.exec(s.slice(k, k + 30));
          if (m && names.includes(m[1])) return { i: k, name: m[1], end: k + m[0].length };
        }
        k++;
      }
    }
    return null;
  }

  /* ---------- câu hỏi ---------- */
  const LEVEL_RE = /\b(NB|TH|VDC|VD)\b/;
  function parseQuestion(raw, env) {
    const meta = {};
    const tag = /^\s*%\s*\[([^\]]*)\]/.exec(raw);
    const lv = /%\s*Mức:\s*(NB|TH|VDC|VD)/.exec(raw); if (lv) meta.level = lv[1]; // Thầy gán tay/AI: ưu tiên
    if (!meta.level && tag) { const l = LEVEL_RE.exec(tag[1]); if (l) meta.level = l[1];
      else { const x = /^\s*\d[A-Z]\d{1,2}([NHVC])\d/.exec(tag[1]); if (x) meta.level = { N: "NB", H: "TH", V: "VD", C: "VDC" }[x[1]]; } }
    const idm = /%\s*ID:\s*(\S+)/.exec(raw); if (idm) meta.qid = idm[1];
    let s = stripComments(raw).replace(/\\choiceTFt\b/g, "\\choiceTF"); // \choiceTFt: đúng/sai dạng bảng của ex_test
    const db = findTop(s, ["dangbt"]);
    if (db) { const g = group(s, db.end); if (g) { meta.dang = g[0].trim(); s = s.slice(0, db.i) + s.slice(g[1]); } }
    s = unwrapImmini(s);
    const q = { env, ...meta, type: "TL", stem: "", options: [], answer: null, solution: "" };
    const first = findTop(s, ["choiceTF", "choice", "shortans", "loigiai"]);
    q.stem = (first ? s.slice(0, first.i) : s).trim();
    let k = first ? first.i : s.length;
    const read = (name, n) => {
      const f = findTop(s, [name], k); if (!f) return null;
      let p = f.end; const o = opt(s, p); if (o) p = o[1];
      const args = [];
      for (let a = 0; a < n; a++) { const g = group(s, p); if (!g) break; args.push(g[0]); p = g[1]; }
      return { args, end: p, opt: o && o[0] };
    };
    const tf = read("choiceTF", 4), ch = tf ? null : read("choice", 4);
    const c = tf || ch;
    if (c && c.args.length >= 2) {
      q.type = tf ? "DS" : "TN";
      q.options = c.args.map(a => ({ text: a.replace(/\\True\b\s*/g, "").trim(), ok: /\\True\b/.test(a) }));
      if (q.type === "TN") { const i = q.options.findIndex(o => o.ok); q.answer = i >= 0 ? i : null; }
      else q.answer = q.options.map(o => o.ok);
    }
    const sa = read("shortans", 1);
    if (sa && sa.args.length && q.type === "TL") { q.type = "TLN"; q.answer = sa.args[0].replace(/\$/g, "").trim(); }
    const lg = read("loigiai", 1);
    if (lg && lg.args.length) q.solution = lg.args[0].trim();
    return q;
  }

  // \immini[..]{đề + \choice{..}..}{hình} -> \immini[..]{đề}{hình} \choice{..}.. (để đọc được phương án)
  function unwrapImmini(s) {
    const im = findTop(s, ["immini"]); if (!im) return s;
    let p = im.end; const o = opt(s, p); if (o) p = o[1];
    const a = group(s, p); if (!a) return s; const b = group(s, a[1]); if (!b) return s;
    const inner = findTop(a[0], ["choiceTF", "choice", "shortans"]); if (!inner) return s;
    const head = s.slice(0, p), stem = a[0].slice(0, inner.i), ans = a[0].slice(inner.i);
    return head + "{" + stem + "}{" + b[0] + "}\n" + ans + s.slice(b[1]);
  }

  /* ---------- tài liệu ---------- */
  const HEADS = ["section", "subsection", "subsubsection", "paragraph"];
  function parseDoc(text) {
    const nodes = [];
    let i = 0, buf = "";
    const flush = () => { if (buf.trim()) nodes.push({ t: "text", src: buf }); buf = ""; };
    const re = /\\(section|subsection|subsubsection|paragraph)\*?\s*(?=[\[{])|\\begin\{(ex|bt)\}/g;
    let m;
    while ((m = re.exec(text))) {
      // bỏ qua nếu nằm sau dấu % trên cùng dòng
      const ls = text.lastIndexOf("\n", m.index) + 1, line = text.slice(ls, m.index);
      if (/(^|[^\\])%/.test(line)) continue;
      buf += text.slice(i, m.index);
      if (m[2]) {
        const [e, after] = findEnd(text, m.index + m[0].length, m[2]);
        flush();
        const qq = parseQuestion(text.slice(m.index + m[0].length, e), m[2]); qq.span = [m.index, after];
        nodes.push({ t: "q", q: qq });
        i = after; re.lastIndex = after;
      } else {
        let p = m.index + m[0].length; const o = opt(text, p); if (o) p = o[1];
        const g = group(text, p);
        flush();
        if (g) { nodes.push({ t: "h", level: HEADS.indexOf(m[1]) + 1, src: g[0] }); i = g[1]; re.lastIndex = g[1]; }
        else i = p;
      }
    }
    buf += text.slice(i); flush();
    let n = 0; for (const x of nodes) if (x.t === "q") x.q.no = ++n;
    return nodes;
  }

  /* ---------- chữ LaTeX -> HTML ---------- */
  const BOXES = { kienthuc: "Kiến thức", dinhnghia: "Định nghĩa", dinhli: "Định lí", tinhchat: "Tính chất", congthuc: "Công thức", nhanxet: "Nhận xét", cacbuoc: "Các bước thực hiện", phuongphap: "Phương pháp", vidumau: "Ví dụ mẫu", emcobiet: "Em có biết",
    emdahoc: "Em đã học", emcothe: "Em có thể", hoatdong: "Hoạt động", lt: "Luyện tập", dang: "Dạng", vd: "Ví dụ", chuy: "Chú ý", sanpham: "Sản phẩm dự kiến", mtkt: "Kiến thức", mtnl: "Năng lực", mtpc: "Phẩm chất", mtnlc: "Năng lực chung", mtnlr: "Năng lực đặc thù", mtnls: "Năng lực số", hdmt: "a) Mục tiêu", hdnd: "b) Nội dung", hdsp: "c) Sản phẩm", hdtc: "d) Tổ chức thực hiện", buoc1: "Bước 1 · Chuyển giao nhiệm vụ", buoc2: "Bước 2 · Thực hiện nhiệm vụ", buoc3: "Bước 3 · Báo cáo, thảo luận", buoc4: "Bước 4 · Kết luận, nhận định" };
  const MATH_ENVS = { "equation": 0, "equation*": 0, "align": 1, "align*": 1, "aligned": 1, "eqnarray": 2, "eqnarray*": 2,
    "gather": 0, "gather*": 0, "gathered": 0, "multline*": 0, "cases": 3, "array": 3, "matrix": 3, "pmatrix": 3 };
  const IGNORE = new Set(("centering noindent medskip smallskip bigskip newpage clearpage pagebreak hfill vfill hrule " +
    "small footnotesize scriptsize tiny large Large LARGE huge normalsize bfseries itshape normalfont ttfamily " +
    "selectfont protect relax displaystyle raggedright raggedleft tableofcontents maketitle anloigiai hienthiloigiai " +
    "hline toprule midrule bottomrule allowbreak linebreak nobreak indent onehalfspacing").split(" "));
  // lệnh bỏ hẳn: số nhóm {..} cần nuốt (kèm các [..])
  const DROP = { label: 1, ref: 1, eqref: 1, cite: 1, vspace: 1, hspace: 1, setcounter: 2, addtocounter: 2, input: 1, include: 1,
    Opensolutionfile: 1, Closesolutionfile: 1, color: 1, definecolor: 3, setlength: 2, pagestyle: 1, thispagestyle: 1,
    usetikzlibrary: 1, newcommand: 2, renewcommand: 2, providecommand: 2, phantom: 1, hphantom: 1, vphantom: 1, def: 0,
    documentclass: 1, dotlinefull: 1, tcbset: 1, fontsize: 2, rule: 2, linespread: 1, renewenvironment: 3, tikzstyle: 1, usepackage: 1, geometry: 1, graphicspath: 1, tikzset: 1, pgfplotsset: 1, newenvironment: 3 };
  const WRAP = { textbf: "b", indam: "b", textit: "i", emph: "i", textsl: "i", underline: "u", uline: "u", texttt: "code", textsc: "span", textrm: "span", textsf: "span", mbox: "span", text: "span", textup: "span", textnormal: "span", fbox: "span", boxed: "span" };
  const SYMBOLS = { "ldots": "…", "dots": "…", "textellipsis": "…", "LaTeX": "LaTeX", "TeX": "TeX", "S": "§", "copyright": "©",
    "textdegree": "°", "degree": "°", "quad": "\u2003", "qquad": "\u2003\u2003", "textendash": "–", "textemdash": "—",
    "textbullet": "•", "times": "×", "checkmark": "✓", "ding": "" };

  function render(src, ctx = {}) {
    ctx.tikz = ctx.tikz || [];
    return paragraphs(inline(stripComments(src), ctx));
  }
  function paragraphs(html) {
    const parts = html.split(/\n[ \t]*\n+|<!--par-->/).map(x => x.trim()).filter(Boolean);
    if (parts.length <= 1) return parts[0] || "";
    return parts.map(p => /^<(div|ol|ul|table|figure|h\d|p|details)\b/.test(p) ? p : "<p>" + p + "</p>").join("");
  }
  function mathSpan(tex, display) {
    const t = tex.replace(/\\(label|nonumber|notag)\b(\{[^{}]*\})?/g, "").trim(); if (!t) return "";
    return display ? `<div class="mx">\\[${esc(t)}\\]</div>` : `<span class="mx">\\(${esc(t)}\\)</span>`;
  }

  function inline(s, ctx) {
    let out = "", i = 0;
    while (i < s.length) {
      const c = s[i];
      // ---- công thức
      if (c === "$") {
        const dbl = s[i + 1] === "$", d = dbl ? "$$" : "$";
        let j = i + d.length;
        while (j < s.length) { if (s[j] === "\\") { j += 2; continue; } if (s.startsWith(d, j)) break; j++; }
        out += mathSpan(s.slice(i + d.length, j), dbl); i = j + d.length; continue;
      }
      if (c === "\\" && s[i + 1] === "\\" && (s[i + 2] === "(" || s[i + 2] === "[")) { // \\( … \\) và \\[ … \\] (NotebookLM, ChatGPT viết thừa gạch chéo) đọc như công thức
        const cl = s[i + 2] === "(" ? "\\\\)" : "\\\\]", j = s.indexOf(cl, i + 3), body = j < 0 ? "" : s.slice(i + 3, j);
        if (j > 0 && j - i < 1500 && !/\\\\[(\[]/.test(body) && (s[i + 2] === "(" ? (body.match(/\n/g) || []).length <= 2 : !/^\s*-?[\d.]+\s*(pt|em|ex|mm|cm|in|bp)\s*$/.test(body) && !(/&/.test(body) && !/\\begin\{/.test(body)))) { out += mathSpan(body, s[i + 2] === "["); i = j + 3; continue; }
      }
      if (c === "\\" && (s[i + 1] === "[" || s[i + 1] === "(")) {
        const close = s[i + 1] === "[" ? "\\]" : "\\)", j = s.indexOf(close, i + 2);
        const e = j < 0 ? s.length : j;
        out += mathSpan(s.slice(i + 2, e), s[i + 1] === "["); i = e + 2; continue;
      }
      if (c === "~") { out += "&nbsp;"; i++; continue; }
      if (c === "{" ) { const g = group(s, i); out += inline(g[0], ctx); i = g[1]; continue; }
      if (c === "}") { i++; continue; }
      if (c === "&") { out += " "; i++; continue; }
      if (c === "`" && s[i + 1] === "`") { out += "“"; i += 2; continue; }
      if (c === "'" && s[i + 1] === "'") { out += out.lastIndexOf("“") <= out.lastIndexOf("”") && /(^|[\s(>])$/.test(out) ? "“" : "”"; i += 2; continue; }
      if (c === "-" && s.startsWith("---", i)) { out += "—"; i += 3; continue; }
      if (c === "-" && s[i + 1] === "-") { out += "–"; i += 2; continue; }
      if (c !== "\\") { out += esc(c); i++; continue; }
      // ---- lệnh
      const nx = s[i + 1];
      if (nx === "\\") { i += 2; const o = opt(s, i); if (o) i = o[1]; out += "<br>"; continue; }
      if (nx && /[%&#_${}]/.test(nx)) { out += esc(nx); i += 2; continue; }
      if (nx === "," || nx === ";" || nx === ":" || nx === " " || nx === "!") { out += nx === "!" ? "" : " "; i += 2; continue; }
      { const k = /^\\([lr])q\\\1q[ \t]*(\{\})?/.exec(s.slice(i, i + 24)); // ngoặc kép \lq\lq … \rq\rq
        if (k) { i += k[0].length; const mo = k[1] === "l" || out.lastIndexOf("“") <= out.lastIndexOf("”"); // có tệp ghi \rq\rq cả đầu lẫn cuối
          if (mo) out += "“"; else out = out.trimEnd() + "”" + (/^[\p{L}\d$]/u.test(s.slice(i, i + 2)) || (!k[2] && / $/.test(k[0])) ? " " : ""); continue; } }
      const m = /^\\([a-zA-Z]+)\*?/.exec(s.slice(i, i + 40));
      if (!m) { i++; continue; }
      const name = m[1]; let p = i + m[0].length;
      if (name === "begin") {
        const g = group(s, p); if (!g) { i = p; continue; }
        const env = g[0].trim(); p = g[1];
        if (BOXES[env] !== undefined && !(env in MATH_ENVS)) {
          if (env === "dang") { // tiêu đề dạng: {..} ngay sau, hoặc dòng đầu tiên
            let t = ""; const j = skipWs(s, p);
            if (s[j] === "{") { const g = group(s, j); if (g) { t = g[0]; p = g[1]; } }
            else { const m2 = /^[ \t]*([^\n\\$%{}]{2,90}?)[ \t]*(?:\n|$)/.exec(s.slice(p).replace(/^\s*\n/, "")); if (m2 && !/[:;]$/.test(m2[1])) { t = m2[1]; p = s.indexOf(m2[1], p) + m2[1].length; } }
            t = t.trim().replace(/^Dạng\s*\d*\s*[:.\-–]?\s*/i, "");
            out += !t && /^\s*Phương pháp/i.test(s.slice(p, p + 80)) ? "" : t ? `<div class="dangT"><span class="dn">Dạng</span><span class="dt">${inline(t, ctx)}</span></div>` : `<div class="box-h b-pp">💡 Phương pháp giải</div>`;
            i = p; continue;
          }
          if (env === "hoatdong" || env === "lt") ctx.hd = true;
          let title = BOXES[env]; const a = env === "hoatdong" ? group(s, p) : /^(dinhnghia|dinhli|tinhchat|congthuc|nhanxet|cacbuoc)$/.test(env) ? opt(s, p) : null; if (a) p = a[1]; // \begin{dinhnghia}[tên gọi]
          const ic = { dinhnghia: "📘 ", dinhli: "📐 ", tinhchat: "🔷 ", congthuc: "🧮 ", nhanxet: "💬 ", cacbuoc: "📝 ", phuongphap: "💡 ", kienthuc: "📘 ", vidumau: "✍️ ", vd: "✍️ ", chuy: "⚠️ ", emcobiet: "🌟 ", lt: "✏️ ", sanpham: "🎯 ", mtkt: "📚 ", mtnl: "🧠 ", mtpc: "💚 ", mtnlc: "🤝 ", mtnlr: "🔬 ", mtnls: "💻 ", hdmt: "🎯 ", hdnd: "📋 ", hdsp: "📦 ", hdtc: "⚙️ ", buoc1: "1️⃣ ", buoc2: "2️⃣ ", buoc3: "3️⃣ ", buoc4: "4️⃣ " }[env] || "";
          out += `<div class="box-h b-${env === "phuongphap" ? "pp" : env}">${ic}${a && a[0].trim().startsWith(title) ? "" : esc(title) + (a && a[0].trim() ? ": " : "")}${a && a[0].trim() ? inline(a[0], ctx) : ""}</div>`; i = p; continue;
        }
        const [e, after] = findEnd(s, p, env);
        out += environment(env, s.slice(p, e), ctx); i = after; continue;
      }
      if (name === "end") { const g = group(s, p); if (g && /^(hoatdong|lt)$/.test(g[0].trim())) ctx.hd = false; i = g ? g[1] : p; continue; }
      if (name === "item" || name === "itemch") { const o = opt(s, p); out += `<!--item${o ? ":" + esc(o[0]) : ""}-->`; i = o ? o[1] : p; continue; }
      if (name === "par" || name === "newline") { out += name === "par" ? "<!--par-->" : "<br>"; i = p; continue; }
      if (IGNORE.has(name)) { i = p; continue; }
      if (name === "def") { const d = /^\\[a-zA-Z@]+(#\d)*/.exec(s.slice(p).trimStart()); if (d) { p = skipWs(s, p) + d[0].length; const g = group(s, p); if (g) p = g[1]; } i = p; continue; }
      if (name in DROP) { let n = DROP[name]; for (;;) { const j = skipWs(s, p); const g = s[j] === "[" ? group(s, j, "[", "]") : s[j] === "{" && n > 0 ? group(s, j) : null; if (!g) break; p = g[1]; if (s[j] === "{") n--; } i = p; continue; }
      if (name in SYMBOLS) { out += SYMBOLS[name]; i = p; if (s[i] === "{" && s[i + 1] === "}") i += 2; continue; }
      if (WRAP[name]) { const g = group(s, p); if (!g) { i = p; continue; } const t = WRAP[name]; out += `<${t}${t === "span" ? ' class="' + name + '"' : ""}>${inline(g[0], ctx)}</${t}>`; i = g[1]; continue; }
      if (name === "textcolor") { const a = group(s, p), b = a && group(s, a[1]); out += !b ? "" : ctx.khung && a[0].trim() === "red" ? `<span class="kvD">${inline(b[0], ctx)}</span>` : inline(b[0], ctx); i = b ? b[1] : p; continue; }
      if (name === "dangbt") { const g = group(s, p); if (g) out += `<div class="dang">${inline(g[0], ctx)}</div>`; i = g ? g[1] : p; continue; }
      if (name === "nguon") { const g = group(s, p); i = g ? g[1] : p; continue; }
      if (name === "loigiai") { // lời giải trong tài liệu (hoạt động, luyện tập, ví dụ mẫu…): bấm để mở
        const g = group(s, p); if (g && g[0].trim()) out += `\n\n<details class="lgT"><summary>${ctx.hd ? "💡 Gợi ý trả lời" : '<span class="ltGh">Lời giải</span>'}</summary><div>${paragraphs(inline(g[0], ctx)).replace(/\n[ \t]*\n+/g, "\n")}</div></details>\n\n`; i = g ? g[1] : p; continue; }
      if (name === "chuy" || name === "luuy" || name === "ghichu" || name === "vidu") {
        const g = group(s, p); const lab = { chuy: "", luuy: "Lưu ý. ", ghichu: "Ghi chú. ", vidu: "Ví dụ. " }[name];
        out += `<div class="note">${lab ? "<b>" + lab + "</b>" : ""}${g ? inline(g[0], ctx) : ""}</div>`; i = g ? g[1] : p; continue;
      }
      if (name === "footnote") { const g = group(s, p); out += g ? ` <small>(${inline(g[0], ctx)})</small>` : ""; i = g ? g[1] : p; continue; }
      if (name === "url") { const g = group(s, p); if (g) out += `<a href="${esc(g[0])}" target="_blank" rel="noopener">${esc(g[0])}</a>`; i = g ? g[1] : p; continue; }
      if (name === "href") { const a = group(s, p), b = a && group(s, a[1]); if (b) out += a[0].startsWith("#") ? `<a class="kLink" href="${esc(a[0])}">${inline(b[0], ctx)}</a>` : `<a href="${esc(a[0])}" target="_blank" rel="noopener">${inline(b[0], ctx)}</a>`; i = b ? b[1] : p; continue; }
      if (name === "includegraphics") {
        const o0 = opt(s, p); if (o0) p = o0[1]; const g = group(s, p); const o = o0 && [gfxOpt(o0[0]), o0[1]];
        if (g) { const url = ctx.resolveImg ? ctx.resolveImg(g[0].trim()) : g[0].trim();
          const w = o && /width\s*=\s*([\d.]+)\s*\\(linewidth|textwidth)/.exec(o[0]);
          const wc = !w && o && /width\s*=\s*([\d.]+)\s*(cm|mm)/.exec(o[0]);
          const he = o && /height\s*=\s*([\d.]+)\s*em/.exec(o[0]);
          if (he) { out += url ? `<img class="ieq" loading="lazy" src="${esc(url)}" alt="" style="height:${(+he[1]).toFixed(2)}em">` : `<span class="missing">[thiếu hình]</span>`; i = g ? g[1] : p; continue; }
          const st = w ? ` style="width:${Math.min(100, Math.round(+w[1] * 100))}%"` : wc ? ` style="width:${(+wc[1] * (wc[2] === "mm" ? 0.125 : 1.25)).toFixed(2)}cm;max-width:100%"` : "";
          out += url ? `<img class="fig" loading="lazy" src="${esc(url)}" alt=""${st}>` : `<span class="missing">[thiếu hình]</span>`; }
        i = g ? g[1] : p; continue;
      }
      if (name === "immini" || name === "haicotchay" || name === "kienthuccot") {
        const o = opt(s, p); if (o) p = o[1]; const a = group(s, p), b = a && group(s, a[1]);
        if (b) { // đề ngắn có hình: hình xuống dưới, căn giữa; còn lại chữ và hình thành hai cột
          const ngan = /tikzpicture|includegraphics/.test(b[0]) && !/\\(item|begin|\\|par|choice)/.test(a[0]) && !/\n\s*\n/.test(a[0].trim()) && a[0].replace(/\\[a-zA-Z]+|[{}$\s]+/g, " ").trim().length < 120;
          out += `<div class="cols${ngan ? " ngan" : ""}"><div class="col-t">${paragraphs(inline(a[0], ctx))}</div><div class="col-f">${paragraphs(inline(b[0], ctx))}</div></div>`; }
        i = b ? b[1] : p; continue;
      }
      if (name === "resizebox" || name === "scalebox" || name === "adjustbox") {
        const n = name === "resizebox" ? 2 : 1; for (let k = 0; k < n; k++) { const g = group(s, p); if (g) p = g[1]; }
        const o = opt(s, p); if (o) p = o[1]; const g = group(s, p); if (g) { out += inline(g[0], ctx); p = g[1]; } i = p; continue;
      }
      if (name === "captionof" || name === "caption") { const a = group(s, p); let pp = a ? a[1] : p; let txt = a ? a[0] : ""; if (name === "captionof") { const b = group(s, pp); if (b) { txt = b[0]; pp = b[1]; } } out += `<div class="caption">${inline(txt, ctx)}</div>`; i = pp; continue; }
      if (HEADS.includes(name)) { const o = opt(s, p); if (o) p = o[1]; const g = group(s, p); if (g) out += `<h4>${inline(g[0], ctx)}</h4>`; i = g ? g[1] : p; continue; }
      if (name === "True") { i = p; continue; }
      // lệnh lạ: giữ nội dung đối số
      const o = opt(s, p); if (o) p = o[1];
      const g = group(s, p);
      if (g) { out += inline(g[0], ctx); i = g[1]; } else i = p;
    }
    return out;
  }

  function lists(html, ordered, abc) {
    const items = html.split(/<!--item(?::([^>]*))?-->/);
    let head = items.shift(); let li = "";
    for (let k = 0; k < items.length; k += 2) {
      const lab = items[k], body = paragraphs(items[k + 1] || "");
      li += `<li${lab ? ` data-l="${lab}" class="lab"` : ""}>${body}</li>`;
    }
    const tag = ordered ? "ol" : "ul";
    return (head.trim() ? head : "") + `<${tag}${abc ? ' class="abc"' : ""}>${li}</${tag}>`;
  }

  function environment(env, body, ctx) {
    const base = env.replace(/\*$/, "");
    if (env in MATH_ENVS) {
      let t = body;
      const k = MATH_ENVS[env];
      if (k === 2) t = t.replace(/&\s*=\s*&/g, "&=").replace(/&([^&\\]*)&/g, "&$1");
      if (k === 3) return mathSpan(`\\begin{${env}}${body}\\end{${env}}`, true);
      if (k === 1 || k === 2) t = `\\begin{aligned}${t}\\end{aligned}`;
      if (k === 0 && /\\\\/.test(t)) t = `\\begin{gathered}${t}\\end{gathered}`;
      return mathSpan(t, true);
    }
    switch (base) {
      case "itemize": return lists(inline(body.replace(/^\s*\[[^\]]*\]/, ""), ctx), false);
      case "enumerate": { const o = /^\s*\[([^\]]*)\]/.exec(body); const abc = o && /a|label\s*=\s*\\?\(?\\?alph|\\alph/.test(o[1]);
        return lists(inline(body.replace(/^\s*\[[^\]]*\]/, ""), ctx), true, abc); }
      case "itemchoice": case "enumEX": return lists(inline(body.replace(/^\s*(\{\d+\}|\[[^\]]*\])/, ""), ctx), true, true);
      case "center": case "flushleft": case "flushright": case "figure": case "wrapfigure": case "quote": case "quotation":
        return `<div class="${base === "center" || base === "figure" ? "center" : "blk"}">${paragraphs(inline(body.replace(/^\s*(\[[^\]]*\])?(\{[^}]*\}){0,2}/, base === "wrapfigure" ? "" : "$1"), ctx))}</div>`;
      case "minipage": { let b = body; const o = /^\s*\[[^\]]*\]/.exec(b); if (o) b = b.slice(o[0].length); const g = group(b, 0);
        let w = 100; if (g) { const m = /([\d.]+)\s*\\(linewidth|textwidth)/.exec(g[0]); if (m) w = Math.round(+m[1] * 100); b = b.slice(g[1]); }
        if (!(w > 0)) w = 100; return `<div class="mini" style="width:${Math.min(100, w)}%">${paragraphs(inline(b, ctx))}</div>`; }
      case "multicols": { const g = group(body, 0); return `<div class="multi">${paragraphs(inline(g ? body.slice(g[1]) : body, ctx))}</div>`; }
      case "tabular": case "tabularx": case "longtable": case "array": {
        let b = body; if (base === "tabularx") { const g = group(b, 0); if (g) b = b.slice(g[1]); }
        const spec = group(b, 0); if (spec) b = b.slice(spec[1]); const wide = !!spec && /p\s*\{/.test(spec[0]) && /hoạt động của/i.test(b); // bảng việc của GV – HS: ô chữ dài, căn trái
        // tách dòng tại \\ ở mức ngoài cùng (bỏ qua \\ nằm trong {...} như \shortstack{a\\b}, \makecell{...})
        const splitRows = t => { const out = []; let d = 0, cur = ""; for (let k = 0; k < t.length; k++) { const ch = t[k];
          if (ch === "\\" && t[k + 1] === "\\" && d === 0) { out.push(cur); cur = ""; k++; const o = /^\s*\[[^\]]*\]/.exec(t.slice(k + 1)); if (o) k += o[0].length; continue; }
          if (ch === "\\") { cur += t.substr(k, 2); k++; continue; } if (ch === "{") d++; if (ch === "}") d--; cur += ch; } out.push(cur); return out; };
        const rows = splitRows(b).map(r => r.replace(/\\(hline|cline\{[^}]*\}|toprule|midrule|bottomrule)/g, "").trim()).filter(r => r);
        const cells = r => { const out = []; let d = 0, cur = ""; for (let k = 0; k < r.length; k++) { const ch = r[k]; if (ch === "\\") { cur += r.substr(k, 2); k++; continue; } if (ch === "{") d++; if (ch === "}") d--; if (ch === "$") { const j = r.indexOf("$", k + 1); if (j > 0) { cur += r.slice(k, j + 1); k = j; continue; } } if (ch === "&" && d === 0) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
        return `<div class="tblwrap"><table${wide ? ' class="tw"' : ""}>${rows.map(r => "<tr>" + cells(r).map(c => {
          const mc = /^\s*\\multicolumn\s*\{(\d+)\}\s*\{[^}]*\}\s*\{([\s\S]*)\}\s*$/.exec(c);
          const cell = x => inline(x.replace(/\\(?:shortstack|makecell)\s*(?:\[[^\]]*\])?\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (m, t) => t.split(/\\\\/).map(z => z.trim()).join("\u0001")), ctx).replace(/\u0001/g, "<br>");
          return mc ? `<td colspan="${mc[1]}">${cell(mc[2])}</td>` : `<td>${wide ? paragraphs(cell(c)) : cell(c)}</td>`; }).join("") + "</tr>").join("")}</table></div>`;
      }
      case "tikzpicture": case "circuitikz": {
        const src = `\\begin{${env}}${body}\\end{${env}}`;
        ctx.tikz.push(src);
        return `<figure class="tikz" data-k="${ctx.tikz.length - 1}"><span class="spin">Đang vẽ hình…</span></figure>`;
      }
      case "dl": case "khungvang": { // dl: khung vàng SGK (định nghĩa, định luật, kết luận chép nguyên văn); khung kiến thức viền vàng như trong SGK: \\begin{khungvang}[SGK tr. 46]; chữ đỏ: \\textcolor{red}{…}
        const o = opt(body, 0), old = ctx.khung; ctx.khung = true; const h = paragraphs(inline(o ? body.slice(o[1]) : body, ctx)); ctx.khung = old;
        return `<div class="khungvang">${o ? `<span class="kvT">${esc(o[0])}</span>` : ""}${h}</div>`; }
      case "scope": case "axis": return "";
      case "cachinh": { // lưới hình: \\hinh{tệp ảnh}{chú thích}
        let h = "", k = 0; const re = /\\hinh(?![a-zA-Z])/g; let m;
        while ((re.lastIndex = k, m = re.exec(body))) { const a = group(body, m.index + m[0].length), b = a && group(body, a[1]); if (!b) break; k = b[1];
          const url = ctx.resolveImg ? ctx.resolveImg(a[0].trim()) : a[0].trim();
          h += `<figure class="hinh">${url ? `<img class="fig" loading="lazy" src="${esc(url)}" alt="">` : '<span class="missing">[thiếu hình]</span>'}${b[0].trim() ? `<figcaption>${inline(b[0], ctx)}</figcaption>` : ""}</figure>`; }
        return `<div class="hinhs">${h}</div>`;
      }
      case "verbatim": case "lstlisting": return `<pre>${esc(body)}</pre>`;
      default: return paragraphs(inline(body, ctx));
    }
  }

  // dán từ trang web, Word: thực thể HTML (&#x9; &amp; &lt; …) đổi lại thành kí tự, bỏ kí tự lạ, xuống dòng kiểu Windows
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  // NotebookLM, ChatGPT hay trả công thức \\( … \\), \( … \), \\[ … \\]: đổi về $…$ và \[ … \] như mẫu của web.
  // Không đụng \\ xuống dòng: \\[2pt] (khoảng cách) giữ nguyên, cặp mở-đóng phải nằm gọn trong ít dòng.
  // tuỳ chọn \includegraphics bị AI "chuẩn hóa" kiểu số liệu: width=4{,}1\mathrm{cm} -> width=4.1cm
  function gfxOpt(o) { return String(o).replace(/(\d)\s*\{,\}\s*(\d)/g, "$1.$2").replace(/(\d)\s*,\s*(\d)(?=\s*(?:\\mathrm\{|\\text\{)?\s*(?:cm|mm|pt|em|\\linewidth|\\textwidth))/g, "$1.$2").replace(/\\(?:mathrm|text|textrm)\s*\{\s*([a-z]+)\s*\}/g, "$1").replace(/(\d)\\[ ,;]\s*/g, "$1"); }
  function fixGfx(t) { return !/\\includegraphics/.test(t) ? t : t.replace(/\\includegraphics\s*\[([^\]]*)\]/g, (m, o) => "\\includegraphics[" + gfxOpt(o) + "]"); }
  // giữ tuỳ chọn (cỡ hình) của bản cũ cho từng tệp ảnh
  function keepGfxOpts(oldT, t) {
    const mp = {}; for (const m of String(oldT || "").matchAll(/\\includegraphics\s*(\[[^\]]*\])?\s*\{([^{}]+)\}/g)) { const k = m[2].trim().replace(/^.*\//, ""); if (!(k in mp)) mp[k] = m[1] || ""; }
    return String(t).replace(/\\includegraphics\s*(\[[^\]]*\])?\s*\{([^{}]+)\}/g, (m, o, f) => { const k = f.trim().replace(/^.*\//, ""); return k in mp ? "\\includegraphics" + mp[k] + "{" + f + "}" : m; });
  }
  function fixMath(t) {
    if (!/\\[(\[]/.test(t)) return t;
    return t.replace(/\\\\\(([^\n]*?(?:\n[^\n]*?){0,2}?)\\\\\)/g, (m, x) => /\\\\[(]/.test(x) ? m : "$" + x.trim() + "$")
      .replace(/(^|[^\\])\\\(([^\n]*?(?:\n[^\n]*?){0,2}?)\\\)/g, (m, p, x) => p + "$" + x.trim() + "$")
      .replace(/\\\\\[(?!\s*-?[\d.]+\s*(?:pt|em|ex|mm|cm|in|bp)\s*\])([\s\S]{1,1500}?)\\\\\]/g, (m, x) => /\\\\\[/.test(x) || /&/.test(x) && !/\\begin\{/.test(x) ? m : "\\[" + x + "\\]");
  }
  function clean(t) {
    return fixGfx(fixMath(String(t || ""))).replace(/\r\n?/g, "\n").replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " ")
      .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (m, k) => { k = k.toLowerCase(); const c = k[0] === "#" ? parseInt(k[1] === "x" ? k.slice(2) : k.slice(1), k[1] === "x" ? 16 : 10) : -1; return c === 9 || c === 10 || c >= 32 && c < 0x110000 ? String.fromCodePoint(c) : ENT[k] ?? m; });
  }
  // tài liệu lý thuyết (không có câu \begin{ex}, \begin{bt}): hoạt động, ghi nhớ, luyện tập, em đã học…
  const isTheory = t => !/\\begin\{(ex|bt)\}/.test(t) && /\\begin\{(hoatdong|dl|lt|kienthuc|dinhnghia|dinhli|congthuc|tinhchat|chuy|vidumau|phuongphap|emdahoc|emcothe|emcobiet|khungvang)\}|\\(haicotchay|immini|paragraph|(sub)*section)\b/.test(t);
  /* ---------- trang lý thuyết: đưa bản soạn mới (NotebookLM…) vào trang đã có ----------
     mode "thay": thay cả bài (giữ dòng chú thích đầu tệp và \subsection đầu);
     mode "gop": mục mới thay mục cùng tên, mục cũ không có trong bản mới giữ lại đúng chỗ, hình cũ (TikZ, ảnh) đặt vào chỗ (Xem Hình … SGK) hoặc cuối mục khi mục mới chưa có hình. */
  // đoạn dán là chính prompt 📒 (chưa qua NotebookLM)
  const isPrompt = t => /TRANG HIỆN CÓ TRÊN WEB|Dựa CHỈ vào (nguồn )?SGK|^\s*Quy tắc:\s*$/m.test(t);
  function tidyTex(t) {
    t = clean(t); const fs = [...t.matchAll(/(`{3,})[ \t]*(?:latex|tex)?[ \t]*\n([\s\S]*?)\n[ \t]*\1/gi)].map(m => m[2]); // NotebookLM hay bọc mã trong ``` kèm lời giải thích: lấy khối mã dài nhất
    if (fs.length && t.replace(/(`{3,})[\s\S]*?\1/g, "").trim()) t = fs.sort((x, y) => y.length - x.length)[0];
    t = t.replace(/^\s*`{3,}[a-z]*[ \t]*\n?/i, "").replace(/\n?`{3,}\s*$/, "");
    const b = /\\begin\{document\}([\s\S]*?)(?:\\end\{document\}|$)/.exec(t); if (b) t = b[1];
    return t.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  const FIG_RE = /\\begin\{(tikzpicture|circuitikz)\}|\\includegraphics/;
  function ltSplit(t) { // [đầu bài, [{title, head, body}]] theo \subsubsection
    const re = /^[ \t]*\\subsubsection\*?\s*\{/gm, at = []; let m; while ((m = re.exec(t))) at.push(m.index);
    const secs = at.map((a, k) => { const g = group(t, t.indexOf("{", a)), e = k + 1 < at.length ? at[k + 1] : t.length; return { title: g ? g[0] : "", head: t.slice(a, g ? g[1] : a), body: t.slice(g ? g[1] : a, e) }; });
    return [at.length ? t.slice(0, at[0]) : t, secs];
  }
  const ltKey = x => String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\\[a-z]+/g, " ").replace(/^\s*([ivx]+|\d+)[.)]\s*/, "").replace(/[^a-z0-9]+/g, " ").trim();
  function ltSame(a, b) { a = ltKey(a); b = ltKey(b); if (!a || !b) return false; if (a === b || a.includes(b) || b.includes(a)) return true; const A = new Set(a.split(" ")), B = new Set(b.split(" ")); let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n) >= .5; }
  function ltFigs(t) { // các hình trong một đoạn: TikZ, ảnh (lấy riêng cột hình của \haicotchay)
    const out = []; let i = 0; const re = /\\(haicotchay|immini|kienthuccot)(?![a-zA-Z])|\\begin\{(center|cachinh|figure|tabular|tikzpicture|circuitikz)\}|\\includegraphics/g; let m;
    while ((re.lastIndex = i, m = re.exec(t))) {
      if (m[1]) { const a = group(t, m.index + m[0].length), b = a && group(t, a[1]); if (!b) { i = m.index + m[0].length; continue; } for (const x of [a[0], b[0]]) if (FIG_RE.test(x)) out.push(/\\centering|\\begin\{center\}/.test(x) ? x.trim() : "\\begin{center}\n" + x.trim() + "\n\\end{center}"); i = b[1]; continue; }
      if (m[2]) { const [, e] = findEnd(t, m.index + m[0].length, m[2]), blk = t.slice(m.index, e); if (FIG_RE.test(blk)) out.push(m[2] === "tikzpicture" || m[2] === "circuitikz" ? "\\begin{center}\n" + blk + "\n\\end{center}" : blk); i = e; continue; }
      let e = m.index + m[0].length; const o = opt(t, e); if (o) e = o[1]; const g = group(t, e); if (g) e = g[1]; out.push("\\begin{center}\n" + t.slice(m.index, e) + "\n\\end{center}"); i = e;
    }
    return out;
  }
  const EM_RE = /\\begin\{(emdahoc|emcothe|emcobiet)\}[\s\S]*?\\end\{\1\}\s*/g, XEM_RE = /\(?\s*Xem\s+H[iì]nh\b[^)\n]*\)?\.?/gi;
  const addEnd = (body, x) => { const em = body.search(/\\begin\{(emdahoc|emcothe|emcobiet)\}/); return em < 0 ? body.replace(/\s*$/, "\n" + x + "\n") : body.slice(0, em).replace(/\s*$/, "\n" + x + "\n") + body.slice(em); }; // thêm vào cuối mục, trước Em đã học…
  // khóa nhận một hình: mã TikZ (bỏ khoảng trắng) hoặc tên tệp ảnh; dùng để biết hình cũ đã có trong bản mới chưa
  function figKeys(t) { const k = []; for (const m of t.matchAll(/\\begin\{(tikzpicture|circuitikz)\}([\s\S]*?)\\end\{\1\}/g)) k.push(m[2].replace(/\s+/g, "")); for (const m of t.matchAll(/\\(?:includegraphics(?:\[[^\]]*\])?|hinh)\s*\{([^{}]+)\}/g)) k.push(m[1].trim().replace(/^.*\//, "")); return k; }
  const figIn = (out, blk) => { const o = out.replace(/\s+/g, ""), ks = figKeys(blk); return ks.length > 0 && ks.every(x => o.includes(x)); };
  const figCount = t => figKeys(t).length;
  // hình nào của bản cũ chưa có trong bản mới thì thêm vào cuối bài (trước Em đã học…): không hình nào bị mất
  // hình thiếu: đặt vào cuối mục cùng tên của bản mới; không khớp mục nào thì gom vào cuối bài (rest = số hình chưa xếp được chỗ)
  const put = (body, f) => { let q = 0; body = body.replace(XEM_RE, x => q < f.length ? "\n" + f[q++] + "\n" : x); return q < f.length ? addEnd(body, f.slice(q).join("\n")) : body; }; // hình đặt vào chỗ (Xem Hình …), còn lại cuối mục
  function ltKeepFigs(oldT, ...a) { const r = ltKeepFigs0(oldT, ...a); r.text = keepGfxOpts(oldT, r.text); return r; }
  function ltKeepFigs0(oldT, text) {
    oldT = clean(oldT); const [oPre, oS] = ltSplit(oldT), [nPre, nS] = ltSplit(text), body = nS.map(n => n.body), left = []; let n = 0;
    for (const [title, src] of [["", oPre], ...oS.map(o => [o.title, o.body])]) { const miss = ltFigs(src).filter(f => !figIn(text, f)); if (!miss.length) continue; n += miss.length;
      const k = title ? nS.findIndex(x => ltSame(title, x.title)) : -1; if (k >= 0) body[k] = put(body[k], miss); else left.push(...miss); }
    if (!n) return { text, n: 0, rest: 0 };
    let out = nPre + nS.map((x, k) => x.head + body[k]).join(""); if (left.length) out = addEnd(out, "\\paragraph{Hình minh họa (chưa xếp được chỗ)}\n" + left.join("\n"));
    return { text: tidyTex(out), n, rest: left.reduce((a, f) => a + figKeys(f).length, 0) };
  }
  function ltMerge(oldT, ...a) { const r = ltMerge0(oldT, ...a); r.text = keepGfxOpts(oldT, r.text); return r; }
  function ltMerge0(oldT, newT, mode = "gop") {
    oldT = clean(oldT); newT = tidyTex(newT);
    const [oPre, oS] = ltSplit(oldT), [nPre0, nS] = ltSplit(newT), info = { sec: nS.length, kept: [], figs: 0, same: 0, oldFigs: figCount(oldT), rest: 0 };
    const lead = (oPre.match(/^(?:[ \t]*%.*\n|\s*\n)*/) || [""])[0], sub = /\\subsection\*?\s*\{/.test(newT) ? "" : ((/^[ \t]*\\subsection\*?\s*\{[^\n]*\n?/m.exec(oPre) || [""])[0]);
    if (mode !== "gop") return { text: tidyTex(lead + sub + newT), info };
    const hasEm = EM_RE.test(newT); EM_RE.lastIndex = 0; const strip = x => hasEm ? x.replace(EM_RE, "") : x;
    const paras = nS.map(n => [...n.body.matchAll(/\\paragraph\*?\s*\{([^{}]*)\}/g)].map(x => x[1]));
    const used = new Set(), match = oS.map(o => { let k = nS.findIndex((n, j) => !used.has(j) && ltSame(o.title, n.title)); if (k >= 0) used.add(k); else k = paras.findIndex(ps => ps.some(t => ltSame(o.title, t))); return k; }); // mục cũ trùng một \paragraph của bản mới cũng coi là đã có
    const nBody = nS.map(n => n.body), after = nS.map(() => []), before = [];
    oS.forEach((o, i) => { const k = match[i];
      if (k < 0) { let p = i - 1; while (p >= 0 && match[p] < 0) p--; (p < 0 ? before : after[match[p]]).push(o.head + strip(o.body)); info.kept.push(o.title.trim()); return; }
      info.same++; const f = ltFigs(o.body).filter(x => !figIn(nBody[k], x)); if (!f.length) return; info.figs += f.length; nBody[k] = put(nBody[k], f); });
    let pre = nPre0.trim() ? nPre0 : strip(oPre.slice(lead.length).replace(/^[ \t]*\\subsection\*?\s*\{[^\n]*\n?/m, ""));
    if (nPre0.trim()) { const f = ltFigs(oPre).filter(x => !figIn(nPre0, x)); if (f.length) { info.figs += f.length; pre = nS.length ? pre.replace(/\s*$/, "\n" + f.join("\n") + "\n") : put(pre, f); } }
    let text = tidyTex(lead + sub + pre + (before.length ? "\n" + before.join("\n") : "") + nS.map((n, k) => n.head + (after[k].length ? addEnd(nBody[k], after[k].join("\n")) : nBody[k])).join(""));
    const r = ltKeepFigs(oldT, text); info.rest = r.rest; text = r.text; info.outFigs = figCount(text);
    return { text, info };
  }
  /* ---------- viết lại một mục (đoạn giữa hai tiêu đề) từ bản NotebookLM ----------
     thay: lấy bản mới; gop: thêm các \paragraph cũ mà bản mới không có. Cả hai giữ mọi hình cũ của mục (đặt vào chỗ Xem Hình…, còn lại cuối mục). */
  function ltSecMerge(oldT, ...a) { const r = ltSecMerge0(oldT, ...a); r.text = keepGfxOpts(oldT, r.text); return r; }
  function ltSecMerge0(oldT, newT, mode = "gop", title = "") {
    oldT = clean(oldT); let t = tidyTex(newT).replace(/^\s*\\(?:sub)*section\*?\s*\{[^\n]*\}[ \t]*\n/, ""); // bỏ tiêu đề mục nếu NotebookLM viết lại
    if (title) t = t.replace(new RegExp("^\\s*\\\\paragraph\\*?\\s*\\{[^\\n]*\\}[ \\t]*\\n"), m => ltSame(m.replace(/^\s*\\paragraph\*?\s*\{|\}\s*$/g, ""), title) ? "" : m);
    const info = { oldFigs: figCount(oldT), kept: [], figs: 0 };
    if (mode === "gop") { const parts = oldT.split(/(?=^[ \t]*\\paragraph\*?\s*\{)/m).slice(1), nt = [...t.matchAll(/\\paragraph\*?\s*\{([^{}]*)\}/g)].map(m => m[1]);
      for (const b of parts) { const tt = (/\\paragraph\*?\s*\{([^{}]*)\}/.exec(b) || [])[1] || ""; if (!nt.some(x => ltSame(x, tt))) { t = addEnd(t, b.trim()); info.kept.push(tt.trim()); } } }
    const miss = ltFigs(oldT).filter(f => !figIn(t, f)); info.figs = miss.length; if (miss.length) t = put(t, miss);
    t = tidyTex(t); info.outFigs = figCount(t); return { text: t, info };
  }
  global.LX = { parseDoc, parseQuestion, render, stripComments, esc, clean, isTheory, isPrompt, tidyTex, ltMerge, ltKeepFigs, figCount, ltSecMerge };
})(window);
