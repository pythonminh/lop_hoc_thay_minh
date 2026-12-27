/* Tự chuẩn hóa, sắp xếp kế hoạch: chạy khi mở và mỗi lần lưu. Chạy lại nhiều lần không đổi thêm, không xóa nội dung.
   Kế hoạch bài dạy: tên bài → I. Mục tiêu → II. Thiết bị → III. Tiến trình → về nhà → điều chỉnh → minh chứng, lưu ý → phương án khác. */
(function (root) {
  "use strict";
  const plain = t => { let p; do { p = t; t = t.replace(/\\(?:textbf|textit|emph)\{([^{}]*)\}/g, "$1"); } while (p !== t); return t.replace(/\\newline/g, " ").replace(/\s+/g, " ").trim(); };
  const NUM = /^(?:[IVX]+|\d+)\s*[.)]\s*/;
  const KIND = [
    ["mt", "MỤC TIÊU", /^(mục tiêu( bài dạy| về năng lực, phẩm chất)?|yêu cầu cần đạt)$/],
    ["tb", "THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU", /^thiết bị dạy học và học liệu$/],
    ["tt", "TIẾN TRÌNH DẠY HỌC", /^tiến trình dạy học$/],
    ["vn", "HƯỚNG DẪN VỀ NHÀ", /^hướng dẫn về nhà$/],
    ["dc", "ĐIỀU CHỈNH – BỔ SUNG SAU KHI DẠY", /^(điều chỉnh – bổ sung.*|rút kinh nghiệm.*)$/],
    ["mc", "Minh chứng đánh giá và liên kết học liệu", /^minh chứng đánh giá/],
    ["sg", "", /^bám sgk/], ["ly", "", /^lưu ý khi dạy$/], ["pa", "", /^phương án dạy khác/]
  ];
  const MAIN = ["mt", "tb", "tt"], ORDER = KIND.map(k => k[0]);
  const PA = "Phương án dạy khác (tham khảo)";
  const kindOf = title => { const t = plain(title).replace(NUM, "").replace(/[\s.:]+$/, "").toLowerCase(); return (KIND.find(k => k[2].test(t)) || [""])[0]; };

  // đọc tiêu đề ở vị trí i, trả [cấp, tên, vị trí sau dấu }]
  function headAt(s, i) {
    const m = /^\\(section|subsection|subsubsection|paragraph)\*?\{/.exec(s.slice(i, i + 20)); if (!m) return null;
    let p = i + m[0].length, d = 1; for (; p < s.length && d; p++) { if (s[p] === "\\") p++; else if (s[p] === "{") d++; else if (s[p] === "}") d--; }
    return d ? null : [m[1], s.slice(i + m[0].length, p - 1), p];
  }
  // sửa lệnh đóng khung gõ hỏng: \end.buoc4}, \endhdnd}
  const ENV = "hdmt|hdnd|hdsp|hdtc|buoc[1-4]|sanpham|hoatdong|yeucau|kienthuc|itemize|enumerate|tabular|center";
  const tidy = s => s.replace(/\r\n?/g, "\n").replace(new RegExp("\\\\(begin|end)[.\\s]?(" + ENV + ")\\}", "g"), "\\$1{$2}").replace(/\(MỞ ĐỘNG\)/g, "(MỞ ĐẦU)");
  const demote = (s, map) => { let o = "", last = 0; for (const m of s.matchAll(/^\\(?:sub)*section\*?\{|^\\paragraph\*?\{/gm)) { const h = headAt(s, m.index); if (!h || !map[h[0]] || m.index < last) continue; o += s.slice(last, m.index) + `\\${map[h[0]]}{${plain(h[1])}}`; last = h[2]; } return o + s.slice(last); };

  function split(s) { // cắt theo \section, \subsection nằm ngoài khung hoạt động
    const cut = []; let depth = 0;
    const even = (s.match(/\\begin\{hoatdong\}/g) || []).length === (s.match(/\\end\{hoatdong\}/g) || []).length;
    for (const m of s.matchAll(/^[ \t]*\\(begin|end)\{hoatdong\}|\\end\{hoatdong\}|^\\(?:sub)?section\*?\{/gm)) {
      if (/begin\{hoatdong/.test(m[0])) depth++; else if (/end\{hoatdong/.test(m[0])) depth = Math.max(0, depth - 1);
      else if (!depth || !even) cut.push(m.index);
    }
    const out = [{ lv: "", title: "", body: s.slice(0, cut[0] ?? s.length) }];
    cut.forEach((c, i) => { const e = cut[i + 1] ?? s.length, h = headAt(s, c); if (h) out.push({ lv: h[0], title: h[1], body: s.slice(h[2], e) }); else out[out.length - 1].body += s.slice(c, e); });
    return out;
  }

  function lessonPlan(s, lesson) {
    const parts = split(s), pre = parts.shift().body;
    const cm = (pre.match(/^%.*$/gm) || []).join("\n"), preRest = pre.replace(/^%.*\n?/gm, "").trim();
    let title = null, cur = null; const sets = [], tail = [];
    const newSet = () => sets[sets.push({}) - 1]; let set = null, nested = false;
    for (const b of parts) {
      if (b.lv === "section") {
        if (!title) { title = b; cur = b; set = null; nested = false; continue; }
        b.lv = "subsection";
      }
      const k = kindOf(b.title);
      // TIẾT riêng có mục I, II, III của nó (vd tiết kiểm tra): giữ nguyên chỗ, hạ cấp tiêu đề
      if (k === "mt" && set?.tt && /\\subsubsection\*?\{[^\n]*TIẾT[^\n]*\}(?:(?!\\begin\{hoatdong\}|\\(?:sub)*section|\\paragraph)[\s\S]){0,500}$/i.test(set.tt.body)) nested = true;
      if (!k || (nested && MAIN.includes(k))) {
        if (cur) cur.body = cur.body.replace(/\s+$/, "") + `\n\n\\paragraph{${plain(b.title)}}` + b.body; else { set = set || newSet(); cur = set.x = { title: "", body: `\\paragraph{${plain(b.title)}}` + b.body }; }
        continue;
      }
      nested = false; b.k = k; cur = b;
      if (MAIN.includes(k)) { if (!set || MAIN.slice(MAIN.indexOf(k)).some(x => set[x])) set = newSet(); set[k] = b; } else tail.push(b);
    }
    // bộ I–II–III đủ nhất là bản chính; bộ còn lại không xóa mà chuyển xuống phương án khác
    const score = x => MAIN.filter(k => x[k]).length * 1e7 + MAIN.reduce((a, k) => a + (x[k]?.body.length || 0), 0);
    const main = sets.slice().sort((a, b) => score(b) - score(a))[0] || {};
    for (const k of MAIN) if (!main[k]) { const o = sets.find(x => x !== main && x[k]); if (o) { main[k] = o[k]; delete o[k]; } } // bản chính thiếu mục nào thì lấy từ bộ khác
    const alt = sets.filter(x => x !== main).map(x => ["x", ...MAIN].filter(k => x[k]).map(k => (x[k].title ? `\\subsubsection{${plain(x[k].title).replace(NUM, "")}}` : "") + demote(x[k].body, { subsubsection: "paragraph" }).trimEnd()).join("\n\n")).join("\n\n");
    if (main.x) main.tt ? main.tt.body += "\n\n" + main.x.body : 0;
    if (!title) title = { title: "Kế hoạch bài dạy" + (lesson ? " – " + lesson : ""), body: "" };
    let intro = title.body.trim(); if (preRest) intro = (intro + "\n\n" + preRest).trim();
    if (!main.mt) { // yêu cầu cần đạt đang nằm chung khung thời lượng: tách ra thành mục I
      const m = /\\begin\{kienthuc\}([\s\S]*?)(\\textbf\{Yêu cầu cần đạt:?\}:?[\s\S]*?)\\end\{kienthuc\}/.exec(intro);
      if (m) {
        const time = m[1].trim(); main.mt = { title: "", body: `\n\\begin{kienthuc}\n${m[2].trim()}\n\\end{kienthuc}` };
        intro = (intro.slice(0, m.index) + (time ? `\\begin{kienthuc}\n${time}\n\\end{kienthuc}` : "") + intro.slice(m.index + m[0].length)).trim();
      }
    }
    const out = [cm, `\\section{${plain(title.title)}}\n${intro}`]; let n = 0; const ROM = ["I", "II", "III", "IV", "V", "VI"];
    const all = [...MAIN.filter(k => main[k]).map(k => ({ ...main[k], k })), ...tail.filter(b => b.k !== "pa")].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
    const seen = new Set();
    for (const b of all) {
      const name = KIND[ORDER.indexOf(b.k)][1], num = ["mt", "tb", "tt", "vn", "dc"].includes(b.k);
      if (num && !seen.has(b.k)) { n = Math.max(n, MAIN.indexOf(b.k)); n++; } // thiếu mục nào thì các mục sau vẫn đúng số của mình
      seen.add(b.k);
      out.push(`\\subsection{${num ? ROM[n - 1] + ". " : ""}${name || plain(b.title)}}\n${b.body.trim()}`);
    }
    const pa = [...tail.filter(b => b.k === "pa").map(b => b.body.trim()), alt.trim()].filter(Boolean).join("\n\n");
    if (pa) out.push(`\\subsection{${PA}}\n${pa}`);
    return out.filter(x => x.trim()).join("\n\n");
  }

  function yearPlan(s) {
    // tiến trình của một bài được thêm vào kế hoạch năm: hạ cấp để không thành mục ngang với học kì
    s = s.replace(/^\\(?:sub)?subsection\*?\{((?:TIẾN TRÌNH DẠY HỌC|Hoạt động \d)[^\n{}]*)\}/gmi, "\\paragraph{$1}");
    s = s.replace(/^\\subsection\{(.*)\}[ \t]*$/gm, (_, t) => `\\subsection{${plain(t).replace(/^\d+\.\s+/, "").replace(/HỌC KỲ/g, "HỌC KÌ")}}`);
    const seen = new Set();
    return s.replace(/^\\subsubsection\{Tuần (\d+)([^{}\n]*)\}/gm, (all, w, r) => {
      const d = r.match(/(\d+)\D+(\d+)\D+(\d+)\D+(\d+)/), first = !seen.has(w); seen.add(w);
      return d ? `\\subsubsection{Tuần ${w} (${d[1]}.${d[2]}–${d[3]}.${d[4]})}` : first ? all : `\\subsubsection{Tuần ${w} (tiếp theo)}`;
    });
  }

  function chuan(text, path) {
    const name = String(path || "").split("/").pop(); let s = tidy(String(text));
    if (name === "khbd.tex") s = lessonPlan(s, String(path).split("/").slice(-2)[0].replace(/^L\d+C\d+\s*/, ""));
    else if (/^kh[gd][dh]\.tex$/.test(name)) s = yearPlan(s);
    else return text;
    return s.replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  root.LHMKhChuan = chuan;
  if (typeof module !== "undefined" && module.exports) module.exports = chuan;
})(typeof window !== "undefined" ? window : globalThis);
