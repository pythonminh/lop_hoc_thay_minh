/* word.js — đọc tệp Word .docx ngay trong trình duyệt: chữ, bảng, số thứ tự tự động, công thức Word (OMML) và MathType → LaTeX, hình đính kèm.
   Dùng cho Trợ lý soạn đề của ADMIN (assets/soanai.js). Không gửi tệp đi đâu; không cần thư viện ngoài. */
(() => {
  "use strict";
  /* ---------- zip ---------- */
  async function unzip(buf) {
    const b = new Uint8Array(buf), d = new DataView(buf); let e = b.length - 22;
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error("Tệp Word bị hỏng hoặc không phải .docx.");
    const n = d.getUint16(e + 10, true), F = new Map(), td = new TextDecoder(); let p = d.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) {
      const m = d.getUint16(p + 10, true), sz = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), at = d.getUint32(p + 42, true);
      F.set(td.decode(b.subarray(p + 46, p + 46 + nl)), { m, sz, at }); p += 46 + nl + xl + cl;
    }
    return { names: [...F.keys()], has: x => F.has(x), async read(x) {
      const f = F.get(x); if (!f) return null; const s = f.at + 30 + d.getUint16(f.at + 26, true) + d.getUint16(f.at + 28, true), raw = b.subarray(s, s + f.sz); if (!f.m) return raw;
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    } };
  }
  /* ---------- OLE (tệp ghép): lấy luồng "Equation Native" ---------- */
  function oleStream(u, want) {
    const d = new DataView(u.buffer, u.byteOffset, u.byteLength); if (d.getUint32(0, true) !== 0xe011cfd0) return null;
    const ss = 1 << d.getUint16(30, true), ms = 1 << d.getUint16(32, true), cut = d.getUint32(56, true), off = s => (s + 1) * ss, END = 0xfffffffa, fat = [];
    const dif = []; for (let i = 0; i < 109; i++) dif.push(d.getUint32(76 + i * 4, true));
    for (let s = d.getUint32(68, true), k = 0; s < END && k < 999; k++) { for (let i = 0; i < ss / 4 - 1; i++) dif.push(d.getUint32(off(s) + i * 4, true)); s = d.getUint32(off(s) + ss - 4, true); }
    for (const s of dif) if (s < END) for (let i = 0; i < ss / 4; i++) fat.push(off(s) + i * 4 + 4 <= u.length ? d.getUint32(off(s) + i * 4, true) : 0xffffffff);
    const chain = (s, tab) => { const o = []; while (s < END && o.length < 1e5) { o.push(s); s = tab[s] ?? 0xffffffff; } return o; };
    const join = (L, f, z) => { const o = new Uint8Array(L.length * z); L.forEach((s, i) => o.set(u.subarray(f(s), f(s) + z), i * z)); return o; };
    const dir = join(chain(d.getUint32(48, true), fat), off, ss), dd = new DataView(dir.buffer), E = [];
    for (let i = 0; i + 128 <= dir.length; i += 128) { const l = dd.getUint16(i + 64, true); let nm = ""; for (let j = 0; j < l - 2; j += 2) nm += String.fromCharCode(dd.getUint16(i + j, true)); E.push({ nm, t: dir[i + 66], s: dd.getUint32(i + 116, true), n: dd.getUint32(i + 120, true) }); }
    const f = E.find(x => x.nm === want); if (!f) return null;
    if (f.n >= cut) return join(chain(f.s, fat), off, ss).subarray(0, f.n);
    const root = join(chain(E[0].s, fat), off, ss), mb = join(chain(d.getUint32(60, true), fat), off, ss), md = new DataView(mb.buffer), mf = []; for (let i = 0; i < mb.length; i += 4) mf.push(md.getUint32(i, true));
    const L = chain(f.s, mf), o = new Uint8Array(L.length * ms); L.forEach((s, i) => o.set(root.subarray(s * ms, s * ms + ms), i * ms)); return o.subarray(0, f.n);
  }
  /* ---------- MathType (MTEF 3 và 5) → LaTeX ---------- */
  const SYM = {918:"\\mathbb{Z}",63232:"",900:"'",8240:"\\text{‰}",8804:"\\le ",8805:"\\ge ",8800:"\\ne ",8712:"\\in ",8713:"\\notin ",8715:"\\ni ",8834:"\\subset ",8835:"\\supset ",8836:"\\not\\subset ",8838:"\\subseteq ",8839:"\\supseteq ",8840:"\\nsubseteq ",8746:"\\cup ",8745:"\\cap ",8709:"\\varnothing ",8704:"\\forall ",8707:"\\exists ",8708:"\\nexists ",8658:"\\Rightarrow ",8656:"\\Leftarrow ",8660:"\\Leftrightarrow ",8594:"\\to ",8592:"\\leftarrow ",8596:"\\leftrightarrow ",8734:"\\infty ",177:"\\pm ",8723:"\\mp ",215:"\\times ",247:"\\div ",8901:"\\cdot ",183:"\\cdot ",8729:"\\cdot ",8722:"-",8211:"-",8230:"\\ldots ",8943:"\\cdots ",8942:"\\vdots ",8945:"\\ddots ",176:"^\\circ ",8728:"\\circ ",8736:"\\angle ",8869:"\\perp ",8741:"\\parallel ",8776:"\\approx ",8773:"\\cong ",8801:"\\equiv ",8764:"\\sim ",8733:"\\propto ",8710:"\\Delta ",8706:"\\partial ",8711:"\\nabla ",8242:"'",8243:"''",8739:"\\mid ",8726:"\\setminus ",8743:"\\wedge ",8744:"\\vee ",172:"\\neg ",9651:"\\triangle ",9633:"\\square ",8756:"\\therefore ",8477:"\\mathbb{R}",8469:"\\mathbb{N}",8484:"\\mathbb{Z}",8474:"\\mathbb{Q}",8450:"\\mathbb{C}",8467:"\\ell ",9001:"\\langle ",9002:"\\rangle ",10216:"\\langle ",10217:"\\rangle ",8593:"\\uparrow ",8595:"\\downarrow ",8599:"\\nearrow ",8600:"\\searrow ",8614:"\\mapsto ",8721:"\\sum ",8719:"\\prod ",8747:"\\int ",160:"~",123:"\\{",125:"\\}",37:"\\%",38:"\\&",35:"\\#",36:"\\$",95:"\\_",92:"\\setminus ",8220:"``",8221:"''",8217:"'",8216:"`",981:"\\varphi ",977:"\\vartheta ",10877:"\\leqslant ",10878:"\\geqslant ",8214:"\\|",8771:"\\simeq ",8769:"\\nsim ",8891:"\\veebar ",8727:"*",8725:"/",8260:"/",46:".",9679:"\\bullet ",8226:"\\bullet ",8960:"\\varnothing ",216:"\\varnothing ",945:"\\alpha ",946:"\\beta ",947:"\\gamma ",948:"\\delta ",949:"\\varepsilon ",950:"\\zeta ",951:"\\eta ",952:"\\theta ",953:"\\iota ",954:"\\kappa ",955:"\\lambda ",956:"\\mu ",957:"\\nu ",958:"\\xi ",959:"o",960:"\\pi ",961:"\\rho ",962:"\\varsigma ",963:"\\sigma ",964:"\\tau ",965:"\\upsilon ",966:"\\varphi ",967:"\\chi ",968:"\\psi ",969:"\\omega ",915:"\\Gamma ",916:"\\Delta ",920:"\\Theta ",923:"\\Lambda ",926:"\\Xi ",928:"\\Pi ",931:"\\Sigma ",934:"\\Phi ",936:"\\Psi ",937:"\\Omega "};
  const SPACE = {61184:"",61185:"",61186:"\\,",61187:"\\:",61188:"\\;",61189:"\\quad ",61190:"\\qquad ",61192:"",61193:"",61194:"",8194:"\\;",8195:"\\quad ",8201:"\\,",8202:"\\,",8196:"\\;",8197:"\\:",60161:"",60162:"\\,",60164:"\\;",60165:"\\quad "};
  const FUN = new Set(["arccos","arcsin","arctan","cos","cot","deg","dim","exp","gcd","inf","lim","ln","log","max","min","sin","sup","tan"]), EMB = {2:"\\dot",3:"\\ddot",4:"\\dddot",8:"\\tilde",9:"\\hat",11:"\\overrightarrow",12:"\\overleftarrow",13:"\\overleftrightarrow",14:"\\overrightarrow",15:"\\overleftarrow",17:"\\overline",19:"\\overset{\\frown}",22:"\\not",29:"\\underline"};
  const SG = {"a":"alpha","b":"beta","g":"gamma","d":"delta","e":"varepsilon","z":"zeta","h":"eta","q":"theta","i":"iota","k":"kappa","l":"lambda","m":"mu","n":"nu","x":"xi","o":"o","p":"pi","r":"rho","s":"sigma","V":"varsigma","t":"tau","u":"upsilon","f":"phi","c":"chi","y":"psi","w":"omega","j":"varphi","D":"Delta","W":"Omega","F":"Phi","S":"Sigma","Q":"Theta","L":"Lambda","G":"Gamma","P":"Pi","Y":"Psi","X":"Xi"};
  const SB = {222:8658,219:8660,177:177,180:215,215:8901,163:8804,179:8805,185:8800,174:8594,176:176,165:8734,187:8776,45:8722,208:8736,94:8869,206:8712,186:8801,68:916,126:8764,172:8592};
  const alpha = c => /^\p{L}+$/u.test(c), box = o => o.t === "line" || o.t === "pile";
  class P {
    constructor(b) { this.b = b; this.i = 0; }
    u8() { if (this.i >= this.b.length) throw Error("EOF"); return this.b[this.i++]; }
    u16() { const a = this.u8(); return a | this.u8() << 8; }
    uint() { const a = this.u8(); return a === 255 ? this.u16() : a; }
    cstr() { while (this.u8()); }
    nudge(o) { if (o & 8) { const a = this.u8(), b = this.u8(); if (a === 128 && b === 128) { this.u16(); this.u16(); } } }
    ruler() { const n = this.u8(); for (let k = 0; k < n; k++) { this.u8(); this.u16(); } }
    dims() { const n = this.u8(); let hi = true, c = 0, cur = 0; const nib = () => { if (hi) { cur = this.u8(); hi = false; return cur >> 4; } hi = true; return cur & 15; }; while (c < n) { nib(); while (nib() !== 15); c++; } }
    size() { const l = this.u8(); if (l === 101) this.u16(); else if (l === 100) { this.u8(); this.u16(); } else this.u8(); }
    part(r, c) { this.i += ((2 * (r + 1) + 7) >> 3) + ((2 * (c + 1) + 7) >> 3); }
    v5(top) {
      const out = [];
      for (;;) {
        if (this.i >= this.b.length) { if (top) return out; throw Error("EOF"); }
        const t = this.u8(); let o; if (!t) return out;
        if (t === 1) { o = this.u8(); this.nudge(o); if (o & 4) this.u16(); if (o & 2) { if (this.b[this.i] === 7) this.i++; this.ruler(); } out.push({ t: "line", k: o & 1 ? [] : this.v5() }); }
        else if (t === 2) { o = this.u8(); this.nudge(o); const f = this.u8() - 128; let m = null, c8 = null; if (!(o & 32)) m = this.u16(); if (o & 4) c8 = this.u8(); if (o & 16) c8 = this.u16(); out.push({ t: "ch", f, c: m ?? c8, e: o & 1 ? this.v5().filter(x => x.t === "emb").map(x => x.v) : [] }); }
        else if (t === 3) { o = this.u8(); this.nudge(o); const s = this.u8(); let v = this.u8(); if (v & 128) v = v & 127 | this.u8() << 8; this.u8(); out.push({ t: "tm", s, v, k: this.v5() }); }
        else if (t === 4) { o = this.u8(); this.nudge(o); this.u8(); this.u8(); if (o & 2) { if (this.b[this.i] === 7) this.i++; this.ruler(); } out.push({ t: "pile", k: this.v5() }); }
        else if (t === 5) { o = this.u8(); this.nudge(o); this.u8(); this.u8(); this.u8(); const r = this.u8(), c = this.u8(); this.part(r, c); out.push({ t: "mat", r, c, k: this.v5() }); }
        else if (t === 6) { o = this.u8(); this.nudge(o); out.push({ t: "emb", v: this.u8() }); }
        else if (t === 7) this.ruler(); else if (t === 8) { this.uint(); this.u8(); } else if (t === 9) this.size();
        else if (t >= 10 && t <= 14); else if (t === 15) this.uint();
        else if (t === 16) { o = this.u8(); this.i += o & 1 ? 8 : 6; if (o & 4) this.cstr(); }
        else if (t === 17) { this.uint(); this.cstr(); }
        else if (t === 18) { this.u8(); this.dims(); this.dims(); const n = this.u8(); for (let k = 0; k < n; k++) if (this.u8()) this.u8(); }
        else if (t === 19) this.cstr(); else if (t >= 100) { const n = this.uint(); this.i += n; } else throw Error("rec " + t);
      }
    }
    v3(top) {
      const out = [];
      for (;;) {
        if (this.i >= this.b.length) { if (top) return out; throw Error("EOF"); }
        const b = this.u8(), t = b & 15, o = b >> 4; if (!t) return out; if (t <= 6) this.nudge(o);
        const rul = () => { if (o & 2) { if ((this.b[this.i] & 15) === 7) this.i++; this.ruler(); } };
        if (t === 1) { if (o & 4) this.u8(); rul(); out.push({ t: "line", k: o & 1 ? [] : this.v3() }); }
        else if (t === 2) {
          const f = this.u8() - 128; let c = this.u16(); const e = o & 2 ? this.v3().filter(x => x.t === "emb").map(x => x.v) : [], hi = c >> 8, q = c & 255, s = String.fromCharCode(q);
          if (f === 4 || f === 5 || f === 6 && c < 256 || hi === 0xF0) { if ((f >= 4 && f <= 6) && SG[s]) { const g = SG[s]; c = g === "phi" ? 0x3D5 : +(Object.keys(SYM).find(k => SYM[k].trim() === "\\" + g) || q); } else c = SB[q] ?? q; }
          if ((f >= 4 && f <= 6) || c >= 128) c = ({ 0xC0: 0x3C0, 0xB1: f === 4 ? 0x3B1 : 0xB1, 0xB5: 0x3B5, 0xBC: 0x3BC, 0x94: 0x394, 0xB2: 0x3B2, 0xC9: 0x3C9, 0xBB: 0x3BB, 0xC6: 0x3C6, 0xD5: 0x3C6 })[c] ?? c;
          out.push({ t: "ch", f, c, e });
        }
        else if (t === 3) { const s = this.u8(), v = this.u8(); this.u8(); const k = this.v3(), T = (s, v) => ({ t: "tm", s, v, k }); out.push(s <= 7 ? T(s, ({ 0: 3, 1: 1, 2: 2 })[v] ?? 3) : s === 13 ? T(10, v) : s === 14 ? T(11, 0) : s === 15 ? T([28, 27, 29][v] ?? 29, 0) : s === 16 ? T(12, 0) : s === 17 ? T(13, 0) : s === 39 ? T(31, 2) : T(100 + s, v)); }
        else if (t === 4) { this.u8(); this.u8(); rul(); out.push({ t: "pile", k: this.v3() }); }
        else if (t === 5) { this.u8(); this.u8(); this.u8(); const r = this.u8(), c = this.u8(); this.part(r, c); out.push({ t: "mat", r, c, k: this.v3() }); }
        else if (t === 6) out.push({ t: "emb", v: this.u8() }); else if (t === 7) this.ruler(); else if (t === 8) { this.u8(); this.u8(); this.cstr(); } else if (t === 9) this.size(); else if (t >= 10 && t <= 14); else throw Error("rec3 " + t);
      }
    }
  }
  const tr = s => s.replace(/^\s+/, "").replace(/(?:\\ |\s)+$/, ""); // không cắt đôi lệnh "\ "
  const esc1 = w => w.replace(/%/g, "\\%").replace(/&/g, "\\&");
  function chars(N) {
    const out = [], okc = (n, f) => n.t === "ch" && n.f === f && !n.e.length && n.c && (alpha(String.fromCharCode(n.c)) || f === 1 && n.c >= 32 && n.c < 0xE000);
    for (let i = 0; i < N.length;) {
      const n = N[i];
      if ((n.f === 1 || n.f === 2) && okc(n, n.f)) {
        let j = i, w = ""; while (j < N.length && okc(N[j], n.f)) w += String.fromCharCode(N[j++].c);
        out.push(n.f === 2 && FUN.has(w) ? "\\" + w + " " : n.f === 2 ? `\\mathrm{${w}}` : !w.trim() ? "\\ " : /^[\x00-\x7f]+$/.test(w) && !/[a-z]/i.test(w) ? w.replace(/[%{}]/g, "\\$&").replace(/ /g, "\\ ") : `\\text{${esc1(w)}}`); i = j; continue;
      }
      out.push(node(n, out.length)); i++;
    }
    return out.join("");
  }
  function chr1({ f, c, e }) {
    if (c == null) return ""; const h = String.fromCharCode(c);
    let r = f === 24 || c >= 0xEF00 && c <= 0xEFFF || c in SPACE ? SPACE[c] ?? "" : c in SYM ? SYM[c] : c < 128 ? h : c >= 0xC0 && c < 0x250 || c >= 0x1EA0 && c < 0x1F00 ? `\\text{${h}}` : c >= 0xE000 && c < 0xF900 ? "" : h;
    if (f === 7 && /^[a-z]+$/i.test(r)) r = `\\mathbf{${r}}`;
    for (const k of e) r = k === 5 ? r + "'" : k === 6 ? r + "''" : k === 18 ? r + "'''" : k === 10 ? "\\not" + r : EMB[k] ? `${EMB[k]}{${tr(r)}}` : r;
    return r;
  }
  const slot = x => x.t === "line" ? chars(x.k) : node(x, 0), rows = x => x.k.filter(box).map(slot);
  function flat(n) { const L = n.k.filter(box); if (L.length === 1) { const q = L[0].t === "pile" ? L[0] : L[0].k.length === 1 ? L[0].k[0] : null; if (q && (q.t === "pile" || q.t === "mat" && q.c === 1)) return flat(q); } return L.map(slot); }
  function node(n, prev) {
    if (n.t === "ch") return chr1(n); if (n.t === "line") return chars(n.k); if (n.t === "emb") return "";
    if (n.t === "pile") { const r = rows(n); return r.length === 1 ? r[0] : `\\begin{array}{l}${r.join("\\\\ ")}\\end{array}`; }
    if (n.t === "mat") { const c = n.k.filter(box).map(slot), R = []; for (let i = 0; i < c.length; i += n.c) R.push(c.slice(i, i + n.c).join(" & ")); return `\\begin{array}{${"c".repeat(n.c)}}${R.join("\\\\ ")}\\end{array}`; }
    const { s: sel, v, k } = n, sl = k.filter(box), T = sl.map(slot), cs = sel === 21 || sel === 22 ? k.filter(o => o.t === "ch").map(o => chr1(o).trim()) : []; while (T.length < 4) T.push("");
    if (sel <= 9) {
      let [L, R] = [["\\langle ", "\\rangle "], ["(", ")"], ["\\{", "\\}"], ["[", "]"], ["|", "|"], ["\\|", "\\|"], ["\\lfloor ", "\\rfloor "], ["\\lceil ", "\\rceil "], ["[", "]"], ["(", ")"]][sel], a = v & 1, b = v & 2;
      if (sel === 9) { L = "()[]"[v & 3]; R = "()[]"[v >> 4 & 3]; a = b = 1; }
      if (a && !b && (sel === 2 || sel === 3) && sl.length) {
        const it = (sl[0].t === "pile" ? [sl[0]] : sl[0].k).filter(q => !(q.t === "ch" && ["", "~", "\\,"].includes(chr1(q).trim())));
        if (it.length && (it[0].t === "pile" || it[0].t === "mat" && it[0].c === 1)) { const r = flat(it[0]); return (sel === 2 ? `\\begin{cases}${r.join("\\\\ ")}\\end{cases}` : `\\left[\\begin{aligned}&${r.join("\\\\ &")}\\end{aligned}\\right.`) + chars(it.slice(1)); }
      }
      if (sel === 4 && b && !a && !/\\frac|cases/.test(T[0])) return T[0] + "\\mid ";
      if (a && b && !/\\frac|\\sqrt|\\begin|\^|_|\\over|\\sum/.test(T[0])) return L + T[0] + R;
      return "\\left" + (a ? L : ".") + T[0] + "\\right" + (b ? R : ".");
    }
    if (sel === 10) return v & 1 && T[1] ? `\\sqrt[${T[1]}]{${T[0]}}` : `\\sqrt{${T[0]}}`;
    if (sel === 11) return v & 2 ? `${T[0]}/${T[1]}` : `\\frac{${T[0]}}{${T[1]}}`;
    if (sel === 12) return `\\underline{${T[0]}}`; if (sel === 13) return `\\overline{${T[0]}}`; if (sel === 14) return `\\xrightarrow[${T[1]}]{${T[0]}}`;
    if (sel >= 15 && sel <= 22) return (({ 15: "\\int", 16: "\\sum", 17: "\\prod", 18: "\\coprod", 19: "\\bigcup", 20: "\\bigcap" })[sel] || cs[0] || "") + (sel > 15 ? "\\limits" : "") + (T[1] ? `_{${T[1]}}` : "") + (T[2] ? `^{${T[2]}}` : "") + " " + T[0];
    if (sel === 23) { let r = T[0]; if (T[1]) r = /^\\(lim|max|min)$/.test(tr(r)) ? `${tr(r)}\\limits_{${T[1]}} ` : `\\underset{${T[1]}}{${r}}`; return T[2] ? `\\overset{${T[2]}}{${r}}` : r; }
    if (sel === 24 || sel === 25) return `${v & 1 ? "\\overbrace" : "\\underbrace"}{${T[0]}}` + (T[1] ? `${v & 1 ? "^" : "_"}{${T[1]}}` : "");
    if (sel >= 27 && sel <= 29) { let r = "", sup = tr(sel !== 28 || T[1] ? T[1] : T[0]); if (T[0] && sel !== 28) r += `_{${tr(T[0])}}`; if (sup[0] === "^") sup = sup.slice(1); if (sup && sel !== 27) r += `^{${tr(sup)}}`; return (v & 1 || !prev ? "{}" : "") + r; }
    if (sel === 31) return `${["", "\\overleftarrow", "\\overrightarrow", "\\overleftrightarrow"][v & 3] || "\\overrightarrow"}{${tr(T[0])}}`;
    if (sel === 32) return `\\widetilde{${T[0]}}`; if (sel === 33) return `\\widehat{${T[0]}}`; if (sel === 34) return `\\overset{\\frown}{${T[0]}}`;
    if (sel === 36) return /^\\/.test(tr(T[0])) ? `\\not${tr(T[0])} ` : `\\cancel{${T[0]}}`; if (sel === 37) return `\\boxed{${T[0]}}`;
    return T.join("");
  }
  function mtef(u) { // u: luồng "Equation Native"
    const b = u.subarray(u[0] | u[1] << 8), p = new P(b); p.i = 5; let o;
    if (b[0] === 5) { p.cstr(); p.u8(); o = p.v5(true); } else if (b[0] === 3 || b[0] === 2) o = p.v3(true); else throw Error("MTEF " + b[0]);
    return tr(chars(o.filter(x => /^(line|pile|ch|tm|mat)$/.test(x.t))));
  }
  /* ---------- công thức Word (OMML) → LaTeX ---------- */
  const kid = (e, n) => e ? [...e.children].find(x => x.localName === n) : null, val = (e, a = "val") => { if (!e) return null; for (const x of e.attributes) if (x.localName === a) return x.value; return null; };
  const uni = s => [...s].map(h => { const c = h.codePointAt(0); if (c >= 0x1D434 && c <= 0x1D467) { const i = c - 0x1D434; return String.fromCharCode(i < 26 ? 65 + i : 71 + i); } if (c === 0x210E) return "h"; if (c >= 0x1D6FC && c <= 0x1D714) return SYM[c - 0x1D6FC + 0x3B1] || h; return c < 128 ? ({ "%": "\\%", "&": "\\&", "#": "\\#", "$": "\\$", "{": "\\{", "}": "\\}", "_": "\\_" })[h] || h : c >= 0xC0 && c < 0x250 || c >= 0x1EA0 && c < 0x1F00 ? `\\text{${h}}` : SYM[c] ?? SPACE[c] ?? h; }).join("").replace(/\}\\text\{/g, "");
  const inn = e => e ? [...e.children].map(omml).join("") : "";
  function omml(e) {
    const n = e.localName, k = x => inn(kid(e, x)), pr = x => kid(kid(e, n + "Pr"), x), off = x => { const q = pr(x), v = val(q); return q && v !== "0" && v !== "off" && v !== "false"; };
    if (n === "r") { const t = [...e.children].filter(x => x.localName === "t").map(x => x.textContent).join(""), p = kid(e, "rPr"), nor = p && kid(p, "nor"), pl = p && val(kid(p, "sty")) === "p"; if (FUN.has(t.trim())) return `\\${t.trim()} `; if (/[\u00c0-\u024f\u1ea0-\u1eff]/.test(t) || nor && /\p{L}{2}/u.test(t)) return `\\text{${esc1(t)}}`; return pl && /^\s*[a-z]{2,}\s*$/i.test(t) ? `\\mathrm{${t.trim()}}` : uni(t); }
    if (n === "sSub") return `${k("e")}_{${k("sub")}}`; if (n === "sSup") return `${k("e")}^{${k("sup")}}`; if (n === "sSubSup") return `${k("e")}_{${k("sub")}}^{${k("sup")}}`; if (n === "sPre") return `{}_{${k("sub")}}^{${k("sup")}}${k("e")}`;
    if (n === "f") return val(pr("type")) === "lin" ? `${k("num")}/${k("den")}` : `\\frac{${k("num")}}{${k("den")}}`;
    if (n === "rad") { const d = k("deg"); return d && !off("degHide") ? `\\sqrt[${d}]{${k("e")}}` : `\\sqrt{${k("e")}}`; }
    if (n === "d") {
      const g = (x, z) => { const q = pr(x); return q ? val(q) ?? "" : z; }, B = c => ({ "": ".", "{": "\\{", "}": "\\}", "‖": "\\|", "〈": "\\langle ", "〉": "\\rangle ", "⟨": "\\langle ", "⟩": "\\rangle " })[c] ?? c, a = g("begChr", "("), b = g("endChr", ")"), t = [...e.children].filter(x => x.localName === "e").map(inn).join(g("sepChr", "|"));
      if (!b && (a === "{" || a === "[")) { const m = /^\\begin\{(?:aligned|array)\}(?:\{[lcr]*\})?([\s\S]*)\\end\{(?:aligned|array)\}$/.exec(t.trim()); if (m) return a === "{" ? `\\begin{cases}${m[1].replace(/&/g, "")}\\end{cases}` : `\\left[\\begin{aligned}${m[1]}\\end{aligned}\\right.`; }
      return `\\left${B(a)}${t}\\right${B(b)}`;
    }
    if (n === "nary") { const c = val(pr("chr")) || "∫", o = ({ "∫": "\\int", "∑": "\\sum\\limits", "∏": "\\prod\\limits", "⋃": "\\bigcup\\limits", "⋂": "\\bigcap\\limits" })[c] || uni(c), a = k("sub"), b = k("sup"); return `${o}${a ? `_{${a}}` : ""}${b ? `^{${b}}` : ""} ${k("e")}`; }
    if (n === "func") return `${k("fName")}${k("e")}`; if (n === "limLow") return `${k("e").trim()}${/^\\(lim|max|min)/.test(k("e").trim()) ? "\\limits" : ""}_{${k("lim")}} `; if (n === "limUpp") return `\\overset{${k("lim")}}{${k("e")}}`;
    if (n === "acc") { const c = val(pr("chr")) ?? "̂"; return `${({ "⃗": "\\overrightarrow", "→": "\\overrightarrow", "̅": "\\overline", "̄": "\\overline", "¯": "\\overline", "̃": "\\widetilde", "̇": "\\dot", "̈": "\\ddot" })[c] || "\\widehat"}{${k("e")}}`; }
    if (n === "bar") return `${val(pr("pos")) === "bot" ? "\\underline" : "\\overline"}{${k("e")}}`; if (n === "groupChr") { const c = val(pr("chr")); return c === "→" ? `\\overrightarrow{${k("e")}}` : `\\underbrace{${k("e")}}`; }
    if (n === "borderBox") return `\\boxed{${k("e")}}`;
    if (n === "eqArr") return `\\begin{aligned}${[...e.children].filter(x => x.localName === "e").map(x => "&" + inn(x).replace(/\\&/g, "")).join("\\\\ ")}\\end{aligned}`;
    if (n === "m") { const R = [...e.children].filter(x => x.localName === "mr").map(r => [...r.children].map(inn)); return `\\begin{array}{${"c".repeat(Math.max(1, ...R.map(r => r.length)))}}${R.map(r => r.join(" & ")).join("\\\\ ")}\\end{array}`; }
    return /Pr$/.test(n) ? "" : inn(e);
  }
  /* ---------- tài liệu Word → văn bản có đánh dấu ---------- */
  const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" };
  async function read(file, tag = "w") {
    const z = await unzip(await file.arrayBuffer()), xml = async n => z.has(n) ? new DOMParser().parseFromString(new TextDecoder().decode(await z.read(n)), "application/xml") : null;
    const doc = await xml("word/document.xml"); if (!doc) throw Error("Không đọc được nội dung tệp Word này.");
    const rel = {}, R = await xml("word/_rels/document.xml.rels"); if (R) for (const r of R.documentElement.children) rel[r.getAttribute("Id")] = r.getAttribute("Target").replace(/^\/?word\//, "");
    const num = {}, N = await xml("word/numbering.xml"); if (N) { const ab = {}; for (const a of N.documentElement.children) { if (a.localName === "abstractNum") { const m = ab[val(a, "abstractNumId")] = {}; for (const l of a.children) if (l.localName === "lvl") m[val(l, "ilvl")] = [val(kid(l, "numFmt")) || "", val(kid(l, "lvlText")) || "", +(val(kid(l, "start")) || 1)]; } else if (a.localName === "num") num[val(a, "numId")] = ab[val(kid(a, "abstractNumId"))] || {}; } }
    const imgs = [], byT = {}, cnt = {}, st = { eq: 0, bad: 0, img: 0, miss: 0 }, cache = {};
    const eq = async t => { st.eq++; try { const s = oleStream(await z.read("word/" + t), "Equation Native"), x = s ? mtef(s) : ""; if (x) return `$${x}$`; if (s) return ""; } catch (e) { console.warn("MathType", t, e); } st.bad++; return "[CÔNG THỨC KHÔNG ĐỌC ĐƯỢC]"; };
    const img = async t => {
      if (!t) return ""; const x = (/\.(\w+)$/.exec(t) || [])[1]?.toLowerCase(); if (!MIME[x]) { st.miss++; return "[HÌNH KHÔNG ĐỌC ĐƯỢC]"; }
      if (!byT[t]) { const u = await z.read("word/" + t); if (!u) { st.miss++; return "[HÌNH KHÔNG ĐỌC ĐƯỢC]"; } const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(new Blob([u], { type: MIME[x] })); }); byT[t] = `${tag}-${imgs.length + 1}.${x === "jpeg" ? "jpg" : x === "bmp" ? "png" : x}`; imgs.push({ name: byT[t], url }); st.img++; }
      return `\n\\includegraphics[width=0.5\\linewidth]{images/${byT[t]}}\n`;
    };
    async function run(c, o, f) {
      for (const k of c.children) {
        const t = k.localName;
        if (t === "t") o.push([f, k.textContent]); else if (t === "tab") o.push([f, "\t"]); else if (t === "br" || t === "cr") o.push([f, "\n"]); else if (t === "noBreakHyphen") o.push([f, "-"]);
        else if (t === "sym") { const q = parseInt(val(k, "char"), 16) & 255, h = String.fromCharCode(q), S = SG[h] ? "\\" + SG[h] : SYM[SB[q]]; o.push([f, /symbol/i.test(val(k, "font") || "") && S ? `$${S.trim()}$` : ""]); }
        else if (t === "object") { const x = [...k.getElementsByTagName("*")], q = x.find(y => y.localName === "OLEObject"); if (q && /Equation|MathType/i.test(q.getAttribute("ProgID") || "") && rel[val(q, "id")]) o.push([f, await eq(rel[val(q, "id")])]); else for (const y of x) if (y.localName === "imagedata") o.push(["", await img(rel[val(y, "id")])]); }
        else if (t === "AlternateContent") { const c1 = kid(k, "Choice"); if (c1) await run(c1, o, f); }
        else if (t === "drawing" || t === "pict") {
          const x = [...k.getElementsByTagName("*")]; let n = 0; for (const y of x) { if (y.localName === "blip") { o.push(["", await img(rel[val(y, "embed")])]); n++; } if (y.localName === "imagedata") { o.push(["", await img(rel[val(y, "id")])]); n++; } }
          const tx = x.filter(y => y.localName === "txbxContent" && !x.some(w => w.localName === "Fallback" && w.contains(y))); if (tx.length) { const L = []; for (const b of tx) for (const p of b.children) if (p.localName === "p") L.push(await par(p)); o.push(["", ` [Ô CHỮ: ${L.join(" / ").trim()}] `]); } else if (!n) { st.miss++; o.push(["", "[HÌNH VẼ BẰNG WORD, KHÔNG ĐỌC ĐƯỢC]"]); }
        }
      }
    }
    async function inl(e, o) {
      for (const c of e.children) {
        const t = c.localName;
        if (t === "r" && !/math/.test(c.namespaceURI)) {
          const p = kid(c, "rPr"), on = k => { const x = p && kid(p, k), v = val(x); return x && !/^(0|false|none)$/.test(v || ""); }, col = p && val(kid(p, "color")), va = p && val(kid(p, "vertAlign"));
          await run(c, o, (on("b") ? "b" : "") + (on("u") ? "u" : "") + (col && /^(FF0000|C00000|EE0000)$/i.test(col) ? "r" : "") + (on("highlight") ? "h" : "") + (va === "superscript" ? "^" : va === "subscript" ? "_" : ""));
        } else if (t === "oMath") { st.eq++; const x = tr(omml(c)); o.push(["", x ? `$${x}$` : ""]); }
        else if (t !== "pPr" && t !== "del") await inl(c, o);
      }
    }
    async function par(e) {
      const o = [], g = []; await inl(e, o); for (const [f, t] of o) g.length && g[g.length - 1][0] === f ? g[g.length - 1][1] += t : g.push([f, t]);
      let s = g.map(([f, t]) => { if (!t.trim()) return t; if (/[\^_]/.test(f)) t = `$${f.includes("^") ? "^" : "_"}{${t.trim()}}$`; if (f.includes("b")) t = `<b>${t}</b>`; if (f.includes("u")) t = `<gach>${t}</gach>`; if (f.includes("r")) t = `<do>${t}</do>`; if (f.includes("h")) t = `<to>${t}</to>`; return t; }).join("");
      const np = kid(kid(e, "pPr"), "numPr"), id = np && val(kid(np, "numId")), lv = np && val(kid(np, "ilvl")) || "0", fm = id && id !== "0" && num[id]?.[lv];
      if (fm) { const v = cnt[id + "|" + lv] = (cnt[id + "|" + lv] ?? fm[2] - 1) + 1; for (const q in cnt) if (q.startsWith(id + "|") && +q.split("|")[1] > +lv) delete cnt[q]; s = (fm[0] === "bullet" ? "- " : fm[1].replace(/%\d/g, fm[0] === "upperLetter" ? String.fromCharCode(64 + (v - 1) % 26 + 1) : fm[0] === "lowerLetter" ? String.fromCharCode(96 + (v - 1) % 26 + 1) : v) + " ") + s; }
      return s;
    }
    const L = [];
    async function body(e) {
      for (const c of e.children) {
        if (c.localName === "p") L.push(await par(c)); else if (/^(sdt|sdtContent|ins)$/.test(c.localName)) await body(c);
        else if (c.localName === "tbl") { L.push("[BẢNG]"); for (const r of c.children) if (r.localName === "tr") { const T = []; for (const d of r.children) if (d.localName === "tc") { const n0 = L.length; await body(d); T.push(L.splice(n0).join(" / ").trim()); } L.push(T.join(" | ")); } L.push("[HẾT BẢNG]"); }
      }
    }
    await body(kid(doc.documentElement, "body")); return { text: L.join("\n").replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), imgs, st };
  }
  window.LHMWord = { read, _mtef: mtef, _ole: oleStream, _unzip: unzip };
})();
