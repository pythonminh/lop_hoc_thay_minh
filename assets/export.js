/* Xuất đề ra PDF (in) hoặc Word (.doc, mở bằng Word/LibreOffice). Công thức & hình đổi thành ảnh PNG để Word hiển thị đúng. */
(() => {
  const L = "ABCD", S = "abcd", PART = { TN: "PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn", DS: "PHẦN II. Câu trắc nghiệm đúng sai", TLN: "PHẦN III. Câu trắc nghiệm trả lời ngắn", TL: "PHẦN IV. Tự luận" };
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CSS = `body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.35;color:#000;margin:0}
h1{font-size:16pt;text-align:center;margin:0 0 4pt}.meta{text-align:center;margin:0 0 10pt}.who{margin:6pt 0 12pt}
h2{font-size:13pt;margin:14pt 0 6pt;text-transform:none}.q{margin:0 0 8pt;page-break-inside:avoid}.q p{margin:0 0 3pt}
.cluster{border:1px solid #666;padding:4pt 6pt;margin:0 0 6pt}.clTag{display:none}
.opts{width:100%;border-collapse:collapse}.opts td{vertical-align:top;padding:1pt 6pt 1pt 0}
.sub{margin:1pt 0 1pt 14pt}.key{margin:2pt 0;font-weight:bold}.lg{margin:2pt 0 6pt 12pt}
table.kt{border-collapse:collapse;margin:4pt 0}.kt td,.kt th{border:1px solid #000;padding:2pt 6pt;text-align:center}
img{max-width:100%}figure{margin:4pt 0;text-align:center}
.pb{page-break-before:always}`;

  async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  function build(api, qs, opt) {
    const { f, rich, clusterBox } = api, ctx = { tikz: [] };
    const r = s => rich(s, f, ctx);
    let n = 0, html = `<h1>${esc(opt.title)}</h1><p class="meta">${esc(f.subject || "")}${f.grade ? " · " + esc(f.grade) : ""} · ${qs.length} câu${opt.minutes ? " · Thời gian " + opt.minutes + " phút" : ""}</p>
      <p class="who">Họ và tên: ……………………………………………… Lớp: ……………</p>`;
    const keys = [], sols = [], seenCl = new Set();
    for (const t of ["TN", "DS", "TLN", "TL"]) {
      const part = qs.filter(q => q.type === t); if (!part.length) continue;
      html += `<h2>${PART[t]}</h2>`;
      for (const q of part) {
        n++;
        if (q.cl && !seenCl.has(q.cl)) { seenCl.add(q.cl); const nos = qs.filter(x => x.cl === q.cl).map(x => qs.indexOf(x) + 1); html += clusterBox(q.clSrc, nos, f, ctx); }
        let body = "";
        if (q.type === "TN") {
          const o = q.options.map((x, i) => `<td><b>${L[i]}.</b> ${r(x.text)}</td>`);
          const long = q.options.some(x => (x.text || "").length > 38);
          body = long ? `<table class="opts">${o.map(c => `<tr>${c}</tr>`).join("")}</table>` : `<table class="opts"><tr>${o.join("")}</tr></table>`;
          keys.push(q.answer != null ? L[q.answer] : "?");
        } else if (q.type === "DS") {
          body = q.options.map((x, i) => `<div class="sub"><b>${S[i]})</b> ${r(x.text)}</div>`).join("");
          keys.push(q.answer ? q.answer.map((v, i) => S[i] + (v ? "Đ" : "S")).join(" ") : "?");
        } else if (q.type === "TLN") keys.push(q.answer != null ? String(q.answer) : "?");
        else keys.push("");
        html += `<div class="q"><p><b>Câu ${n}.</b> ${r(q.stem)}</p>${body}</div>`;
        if (opt.withKey && q.solution) sols.push(`<div class="q"><p><b>Câu ${n}.</b> ${keys[n - 1] ? "Đáp án: <b>" + esc(keys[n - 1]) + "</b>" : ""}</p><div class="lg">${r(q.solution)}</div></div>`);
      }
    }
    if (opt.withKey) {
      html += `<div class="pb"></div><h2>ĐÁP ÁN</h2><table class="kt"><tr>${keys.map((_, i) => `<th>${i + 1}</th>`).join("")}</tr><tr>${keys.map(k => `<td>${esc(k)}</td>`).join("")}</tr></table>`;
      if (sols.length) html += `<h2>LỜI GIẢI</h2>${sols.join("")}`;
    }
    return { html, ctx };
  }

  // SVG (MathJax / TikZ) hoặc <img> -> PNG data URL
  function inlineGlobalDefs(svg) {
    if (!svg.querySelector("use")) return;
    const g = document.getElementById("MJX-SVG-global-cache"); if (!g) return;
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    for (const c of g.childNodes) defs.append(c.cloneNode(true));
    svg.prepend(defs);
  }
  function toPng(el, scale) {
    return new Promise(res => {
      const rc = el.getBoundingClientRect(); const w = Math.max(1, Math.ceil(rc.width)), h = Math.max(1, Math.ceil(rc.height));
      const draw = (src, done) => {
        const im = new Image(); im.onload = () => {
          try { const c = document.createElement("canvas"); c.width = w * scale; c.height = h * scale; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); done(c.toDataURL("image/png")); } catch { done(null); }
        }; im.onerror = () => done(null); im.src = src;
      };
      if (el.tagName === "IMG") return draw(el.src, u => res(u ? { url: u, w, h } : null));
      const cl = el.cloneNode(true); cl.setAttribute("xmlns", "http://www.w3.org/2000/svg"); cl.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
      cl.setAttribute("width", w); cl.setAttribute("height", h); cl.style.verticalAlign = ""; inlineGlobalDefs(cl);
      const cs = getComputedStyle(el); cl.setAttribute("color", cs.color || "#000");
      draw("data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(cl)), u => res(u ? { url: u, w, h } : null));
    });
  }
  async function rasterize(root) {
    const els = [...root.querySelectorAll("mjx-container svg, figure svg, img")].filter(e => !e.closest(".tikzjax-loader"));
    for (const el of els) {
      const va = el.tagName === "svg" ? getComputedStyle(el).verticalAlign : "";
      const p = await toPng(el, 2); if (!p) continue;
      const im = document.createElement("img"); im.src = p.url; im.width = p.w; im.height = p.h; im.alt = "";
      if (va && va !== "baseline") im.style.verticalAlign = va;
      (el.closest("mjx-container") || el).replaceWith(im);
    }
  }

  async function render(api, qs, opt) {
    const { html, ctx } = build(api, qs, opt);
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-20000px;top:0;width:720px;background:#fff;font:13pt 'Times New Roman',serif";
    host.innerHTML = html; document.body.append(host);
    try {
      await api.typeset(host);
      await api.drawFigures(host, ctx);
      for (let i = 0; i < 40 && host.querySelector(".spin"); i++) await sleep(500); // chờ hình TikZ vẽ trực tiếp
      for (const im of host.querySelectorAll("img")) { im.loading = "eager"; if (!im.complete) await new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 8000); }); }
      await sleep(150);
      return { host, rasterize: () => rasterize(host), html: () => host.innerHTML };
    } catch (e) { host.remove(); throw e; }
  }

  const doc = (title, body) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><base href="${location.href}"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;

  async function pdf(api, qs, opt, w) {
    const R = await render(api, qs, opt);
    try {
      // PDF giữ công thức dạng vector: dùng thẳng SVG của MathJax, nhưng nhúng bảng ký tự vào từng SVG để cửa sổ in không phụ thuộc trang gốc
      const host = R.host;
      for (const s of host.querySelectorAll("mjx-container svg")) inlineGlobalDefs(s);
      w.document.open(); w.document.write(doc(opt.title, host.innerHTML).replace("</style>", "@page{size:A4;margin:16mm 14mm}mjx-container{display:inline-block}</style>")); w.document.close();
      await sleep(400); w.focus(); w.print();
    } finally { R.host.remove(); }
  }

  /* ---- DOCX thật: tự đóng gói zip (không nén) + document.xml dựng từ DOM đã đổi công thức thành ảnh ---- */
  const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) { // files: [[name, Uint8Array]]
    const te = new TextEncoder(), chunks = [], cen = []; let off = 0;
    const u16 = v => [v & 255, v >> 8 & 255], u32 = v => [v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24];
    for (const [name, data] of files) {
      const nb = te.encode(name), crc = crc32(data);
      const h = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0]);
      chunks.push(h, nb, data);
      cen.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), nb);
      off += h.length + nb.length + data.length;
    }
    const cs = cen.reduce((a, c) => a + c.length, 0);
    return new Blob([...chunks, ...cen, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), 0, 0])], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  const X = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  function toDocx(root, title) {
    const media = []; let did = 0;
    const run = (txt, f) => `<w:r><w:rPr>${f.b ? "<w:b/>" : ""}${f.i ? "<w:i/>" : ""}${f.sz ? `<w:sz w:val="${f.sz}"/>` : ""}${f.pos ? `<w:vertAlign w:val="${f.pos}"/>` : ""}</w:rPr><w:t xml:space="preserve">${X(txt)}</w:t></w:r>`;
    const pic = (img, f) => {
      const m = /^data:image\/png;base64,(.+)$/.exec(img.getAttribute("src") || ""); if (!m) return "";
      const bin = atob(m[1]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      let w = +img.getAttribute("width") || 20, h = +img.getAttribute("height") || 20; if (w > 600) { h = h * 600 / w; w = 600; }
      const id = ++did; media.push(["word/media/i" + id + ".png", u]);
      const va = parseFloat(img.style.verticalAlign) || 0, E = v => Math.round(v * 9525);
      return `<w:r><w:rPr>${va ? `<w:position w:val="${Math.round(va * 1.5)}"/>` : ""}</w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${E(w)}" cy="${E(h)}"/><wp:docPr id="${id}" name="p${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="i${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rI${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${E(w)}" cy="${E(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    };
    const inl = (node, f) => { // -> chuỗi run
      let o = "";
      for (const c of node.childNodes) {
        if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, " "); if (t.trim() || t === " ") o += run(t, f); continue; }
        if (c.nodeType !== 1) continue;
        const tg = c.tagName;
        if (c.dataset?.om != null) { o += OM[+c.dataset.om]; continue; }
        if (tg === "IMG") o += pic(c, f);
        else if (tg === "BR") o += "<w:r><w:br/></w:r>";
        else if (tg === "STYLE" || tg === "SCRIPT") continue;
        else if (/^(DIV|P|TABLE|UL|OL|FIGURE|H1|H2)$/.test(tg)) o += "<w:r><w:br/></w:r>" + inl(c, f);
        else o += inl(c, { ...f, b: f.b || /^(B|STRONG)$/.test(tg), i: f.i || /^(I|EM)$/.test(tg), pos: tg === "SUB" ? "subscript" : tg === "SUP" ? "superscript" : f.pos });
      }
      return o;
    };
    const para = (node, f, ppr = "") => `<w:p><w:pPr><w:spacing w:after="60"/>${ppr}</w:pPr>${inl(node, f)}</w:p>`;
    const tbl = t => {
      const rows = [...t.querySelectorAll(":scope > tbody > tr, :scope > tr")];
      const nc = Math.max(1, ...rows.map(r => r.children.length)), w = Math.floor(9500 / nc);
      const bd = t.classList.contains("kt") ? '<w:tblBorders>' + ["top", "left", "bottom", "right", "insideH", "insideV"].map(x => `<w:${x} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join("") + "</w:tblBorders>" : "";
      return `<w:tbl><w:tblPr><w:tblW w:w="9500" w:type="dxa"/>${bd}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${Array(nc).fill(`<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows.map(r => `<w:tr>${[...r.children].map(c => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${blocks(c, { b: c.tagName === "TH" }) || "<w:p/>"}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl><w:p/>`;
    };
    const blocks = (node, f) => {
      let o = "", buf = null;
      const flush = () => { if (buf && buf.hasChildNodes()) o += para(buf, f); buf = null; };
      for (const c of node.childNodes) {
        if (c.nodeType === 1 && /^(DIV|P|H1|H2|TABLE|UL|OL|LI|FIGURE)$/.test(c.tagName)) {
          flush(); const tg = c.tagName;
          if (tg === "TABLE") o += tbl(c);
          else if (tg === "H1") o += para(c, { b: 1, sz: 32 }, '<w:jc w:val="center"/>');
          else if (tg === "H2") o += para(c, { b: 1, sz: 26 }, '<w:keepNext/><w:spacing w:before="200" w:after="80"/>');
          else if (c.classList.contains("meta")) o += para(c, f, '<w:jc w:val="center"/>');
          else if (c.classList.contains("pb")) o += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
          else if (tg === "FIGURE") o += para(c, f, '<w:jc w:val="center"/>');
          else if (tg === "UL" || tg === "OL" || tg === "DIV" && c.querySelector(":scope > div, :scope > p, :scope > table, :scope > ul, :scope > ol, :scope > figure")) o += blocks(c, f);
          else if (tg === "LI") o += para(c, f, '<w:ind w:left="360"/>') .replace("<w:t", "<w:t");
          else o += para(c, f, c.classList.contains("sub") ? '<w:ind w:left="360"/>' : c.classList.contains("lg") ? '<w:ind w:left="240"/>' : "");
        } else { (buf ||= document.createElement("span")).append(c.cloneNode(true)); }
      }
      flush(); return o;
    };
    const body = blocks(root, {});
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
    const te = new TextEncoder(), T = s => te.encode(s), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const files = [
      ["[Content_Types].xml", T(`${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`)],
      ["_rels/.rels", T(`${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`)],
      ["word/_rels/document.xml.rels", T(`${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIs" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${media.map((m, i) => `<Relationship Id="rI${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/i${i + 1}.png"/>`).join("")}</Relationships>`)],
      ["word/styles.xml", T(`${H}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="26"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`)],
      ["word/document.xml", T(`${H}<w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="900" w:bottom="1134" w:left="1100" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`)],
      ...media,
    ];
    return zip(files);
  }

  let OM = [];
  async function loadOmml() {
    if (window.mml2omml) return true;
    try { await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "vendor/mathml2omml.js?v=1"; sc.onload = res; sc.onerror = rej; document.head.append(sc); }); } catch { return false; }
    return !!window.mml2omml;
  }
  // mathml2omml đôi khi để chữ trần trong <m:e>…; Word coi là file lỗi -> bọc lại thành <m:r><m:t>
  function fixOmml(om) {
    const M = "http://schemas.openxmlformats.org/officeDocument/2006/math";
    const d = new DOMParser().parseFromString(`<r xmlns:m="${M}">${om}</r>`, "application/xml");
    if (d.querySelector("parsererror")) throw new Error("OMML không hợp lệ");
    const w = d.createTreeWalker(d.documentElement, NodeFilter.SHOW_TEXT), bad = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.parentNode.localName !== "t" && n.data.trim()) bad.push(n);
    for (const n of bad) {
      const r = d.createElementNS(M, "m:r"), t = d.createElementNS(M, "m:t"); t.setAttribute("xml:space", "preserve"); t.textContent = n.data; r.append(t); n.replaceWith(r);
    }
    return [...d.documentElement.childNodes].map(x => new XMLSerializer().serializeToString(x).replace(/ xmlns:m="[^"]*"/g, "")).join("");
  }
  // Công thức MathJax -> OMML (Word sửa được). Công thức nào chuyển lỗi thì để lại, sẽ đổi thành ảnh.
  function toOmml(host) {
    OM = []; const MJ = window.MathJax; if (!MJ?.startup?.document || !window.mml2omml) return 0;
    const byRoot = new Map(); for (const it of MJ.startup.document.math) if (it.typesetRoot) byRoot.set(it.typesetRoot, it);
    let ok = 0;
    for (const c of host.querySelectorAll("mjx-container")) {
      const it = byRoot.get(c); if (!it) continue;
      try {
        const mml = MJ.startup.toMML ? MJ.startup.toMML(it.root) : MJ.tex2mml(it.math, { display: it.display });
        let om = window.mml2omml(mml, { disallowedTags: [] });
        if (!om || !/<m:oMath/.test(om)) continue;
        om = om.replace(/ xmlns:[mw]="[^"]*"/g, "");
        om = fixOmml(om);
        if (it.display) om = om.replace(/^<m:oMath>/, "<m:oMathPara><m:oMath>").replace(/<\/m:oMath>$/, "</m:oMath></m:oMathPara>");
        const sp = document.createElement("span"); sp.dataset.om = OM.push(om) - 1; c.replaceWith(sp); ok++;
      } catch (e) { console.warn("OMML lỗi", e); }
    }
    return ok;
  }

  async function word(api, qs, opt) {
    await loadOmml();
    const R = await render(api, qs, opt);
    try { toOmml(R.host); await R.rasterize(); return toDocx(R.host, opt.title); } finally { R.host.remove(); }
  }
  // ZIP gồm 2 file: đề cho học sinh + bản có đáp án, lời giải
  async function wordZip(api, qs, opt) {
    const a = await word(api, qs, { ...opt, withKey: false }), b = await word(api, qs, { ...opt, withKey: true });
    const nm = (opt.name || "de");
    return zip([[nm + "-hoc-sinh.docx", new Uint8Array(await a.arrayBuffer())], [nm + "-dap-an.docx", new Uint8Array(await b.arrayBuffer())]]);
  }

  window.LHMExport = { pdf, word, wordZip, zip };
})();
