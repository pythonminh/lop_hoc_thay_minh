/* docde.js — đọc đề thành tiếng: mặc định đọc tốc độ bình thường; chọn ⚙ Tốc độ « Chậm / Rất chậm » để đọc từng ý rồi dừng cho học sinh ghi kịp.
   Phần 1: LaTeX → lời tiếng Việt (công thức, đơn vị, kí hiệu đọc đủ). Phần 2: thanh phát ở cuối màn hình.
   Giọng: máy Thầy có khóa Gemini thì dùng giọng Gemini (tạo một lần, lưu trên máy, nghe lại không tốn lượt); không có thì dùng giọng tiếng Việt của máy. */
(() => {
  /* ================= 1. LaTeX → lời đọc ================= */
  const GREEK = { alpha: "an pha", beta: "bê ta", gamma: "gam ma", Gamma: "gam ma", delta: "đen ta", Delta: "đen ta", epsilon: "ép xi lon", varepsilon: "ép xi lon", zeta: "zê ta", eta: "ê ta", theta: "tê ta", vartheta: "tê ta", Theta: "tê ta", lambda: "lam đa", Lambda: "lam đa", mu: "muy", nu: "nuy", xi: "xi", Xi: "xi", pi: "pi", Pi: "pi", rho: "rô", sigma: "xích ma", Sigma: "xích ma", tau: "tô", phi: "phi", varphi: "phi", Phi: "phi", chi: "khi", psi: "pơ xi", Psi: "pơ xi", omega: "ô mê ga", Omega: "ô mê ga" };
  const FN = { sin: "sin", cos: "cô sin", tan: "tang", cot: "cô tang", arcsin: "ác sin", arccos: "ác cô sin", arctan: "ác tang", ln: "lô ga nê pe của", exp: "e mũ" };
  const OP = { le: "nhỏ hơn hoặc bằng", leq: "nhỏ hơn hoặc bằng", leqslant: "nhỏ hơn hoặc bằng", ge: "lớn hơn hoặc bằng", geq: "lớn hơn hoặc bằng", geqslant: "lớn hơn hoặc bằng", ne: "khác", neq: "khác", lt: "nhỏ hơn", gt: "lớn hơn", ll: "rất nhỏ so với", gg: "rất lớn so với", approx: "xấp xỉ", simeq: "xấp xỉ", equiv: "đồng nhất với", sim: "tỉ lệ với", cdot: "nhân", dotEX: "nhân", times: "nhân", div: "chia", pm: "cộng trừ", mp: "trừ cộng",
    in: "thuộc", notin: "không thuộc", subset: "là tập con của", subseteq: "là tập con của", supset: "chứa", cup: "hợp", cap: "giao", setminus: "trừ", backslash: "trừ", perp: "vuông góc với", parallel: "song song với", Rightarrow: "suy ra", implies: "suy ra", Leftrightarrow: "tương đương với", iff: "tương đương với", to: "tới", rightarrow: "tới", longrightarrow: "tới", mapsto: "tới", leftrightarrow: "và ngược lại", propto: "tỉ lệ với", wedge: "và", vee: "hoặc" };
  const REL = new Set(["lt", "gt", "ll", "gg", "approx", "simeq", "equiv", "sim", "cdot", "times", "div", "dotEX", "pm", "mp", "Rightarrow", "implies", "Leftrightarrow", "iff", "to", "rightarrow", "longrightarrow", "in", "le", "leq", "leqslant", "ge", "geq", "geqslant", "ne", "neq", "cup", "cap", "setminus", "colon", "mid"]);
  const WORD = { forall: "với mọi", exists: "tồn tại", infty: "vô cùng", emptyset: "tập rỗng", varnothing: "tập rỗng", triangle: "tam giác", angle: "góc", ell: "l", ldots: ", ba chấm,", dots: ", ba chấm,", cdots: ", ba chấm,", vdots: ", ba chấm,", ohm: "ôm", degree: "độ", tron: "đường tròn C", partial: "d", bullet: "", uparrow: "mũi tên lên", downarrow: "mũi tên xuống", prime: "phẩy", N: "tập N", R: "tập R", Z: "tập Z", Q: "tập Q", lbrace: "{", rbrace: "}" };
  const PRE = [["micro", /^(?:\\mu|μ|µ)\s*/], ["ki lô", /^k/], ["mi li", /^m/], ["nan nô", /^n/], ["pi cô", /^p/], ["mê ga", /^M/], ["gi ga", /^G/], ["xen ti", /^c/], ["đề xi", /^d/], ["héc tô", /^h/]];
  const UNIT = { m: "mét", g: "gam", s: "giây", h: "giờ", min: "phút", N: "niu tơn", J: "jun", W: "oát", V: "vôn", A: "am pe", K: "ken vin", C: "cu lông", F: "fa ra", H: "hen ri", T: "tét la", Wb: "vê be", Hz: "héc", Pa: "pát xcan", rad: "ra đi an", mol: "mol", l: "lít", L: "lít", eV: "êlectron vôn", Bq: "béc cơ ren", Ci: "cu ri", u: "u", amu: "u", atm: "át mốt phe", at: "át mốt phe kĩ thuật", bar: "ba", mmHg: "mi li mét thủy ngân", cmHg: "xen ti mét thủy ngân", Wh: "oát giờ", dB: "đê xi ben", B: "ben", ha: "héc ta", "%": "phần trăm", "Ω": "ôm", "\\Omega": "ôm", "\\ohm": "ôm", "°C": "độ C", "^\\circC": "độ C", nucleon: "nuclôn", gram: "gam", cal: "ca lo" };
  const NOPRE = new Set(["h", "min", "u", "amu", "atm", "at", "mmHg", "cmHg", "%", "ha", "nucleon", "gram", "°C", "^\\circC", "rad", "B", "K"]);
  function unit1(s) {
    const m = /^(.*?)(?:\^\{?(-?\d)\}?|([²³]))?$/.exec(s.trim()); if (!m || !m[1]) return null; const n = m[2] || (m[3] === "²" ? "2" : m[3] === "³" ? "3" : ""); let w = UNIT[m[1]];
    if (!w) { if (/^[À-ỹđĐ\w ]+$/.test(m[1]) && VWORD.has(m[1])) w = m[1]; else for (const [p, re] of PRE) { const r = m[1].replace(re, ""); if (r !== m[1] && UNIT[r] && !NOPRE.has(r)) { w = p + " " + UNIT[r]; break; } } }
    if (!w) return null; if (!n) return w; const len = /mét$/.test(w); return w + (n === "2" ? (len ? " vuông" : " bình phương") : n === "3" ? (len ? " khối" : " lập phương") : n[0] === "-" ? " mũ âm " + n.slice(1) : " mũ " + n);
  }
  const VWORD = new Set(["vòng", "phút", "giây", "giờ", "ngày", "năm", "tháng", "tuần", "lít", "tấn", "tạ", "yến", "gam", "độ", "lần", "người", "đồng", "triệu đồng", "nghìn đồng", "triệu", "nghìn", "tỉ", "tỉ đồng", "sản phẩm", "hạt", "số", "hộp", "mét", "cái", "chiếc", "lượt", "học sinh", "phần tử", "ôm", "vôn", "jun", "nơtron", "nuclôn", "nuclon", "phân tử", "nguyên tử", "bản", "kiện"]);
  // chuỗi đơn vị "J/(kg\cdot K)" → "jun trên ki lô gam ken vin"; không phải đơn vị → null
  function unit(src) {
    let s = String(src).replace(/\\(?:mathrm|text|textrm|rm)\s*\{([^{}]*)\}/g, "$1").replace(/\\[,;:! ]|~/g, " ").replace(/\{,\}/g, ",").replace(/\^\s*\{?\s*\\circ\s*\}?\s*/g, "°").replace(/\s*([\/.·^])\s*/g, "$1").trim(); const end = /[.,;]$/.test(s) ? s.slice(-1) : ""; if (end) s = s.slice(0, -1).trim();
    if (!s || s.length > 40) return null; const out = []; let paren = 0;
    const seg = s.split(/(\/)/); let first = true;
    for (const x of seg) {
      if (x === "/") { out.push("trên"); continue; }
      let y = x; if (y.startsWith("(")) { y = y.slice(1); paren++; } if (y.endsWith(")")) { y = y.slice(0, -1); paren--; }
      if (/^\d+$/.test(y) && !first) { out.push(y); continue; }
      const ps = y.split(/\\cdot|[·.*]|\s+/).map(z => z.trim()).filter(Boolean); if (!ps.length) return null;
      const whole = unit1(y.trim()); if (whole) out.push(whole); else for (const z of ps) { const w = unit1(z); if (!w) return null; out.push(w); } first = false;
    }
    return paren ? null : out.join(" ") + end;
  }
  // bậc đọc mảnh công thức: tách thành kí hiệu, đọc tuần tự, mở rộng nhóm {…}
  function lexM(s) {
    const T = []; let i = 0;
    const group = () => { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === "\\") { j++; continue; } if (s[j] === "{") d++; else if (s[j] === "}" && !--d) break; } const r = s.slice(i + 1, j); i = j + 1; return r; };
    while (i < s.length) {
      const c = s[i];
      if (c === "\\") { const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i)); if (!m) break; i += m[0].length; const n = m[1]; if (/^[,;:! ]$/.test(n)) T.push({ t: "sp" }); else if (n === "\\") T.push({ t: "br" }); else T.push({ t: "cmd", v: n }); }
      else if (c === "{") T.push({ t: "grp", v: group() });
      else if (/\s|~/.test(c)) { T.push({ t: "sp" }); i++; }
      else if (/\d/.test(c)) { const m = /^\d+(?:(?:\{,\}|[.,])\d+|(?:\\,|\\ |~)(?=\d{3}(?!\d))\d{3})*/.exec(s.slice(i)); i += m[0].length; T.push({ t: "num", v: m[0].replace(/\{,\}/g, ",").replace(/\\,|\\ |~/g, "") }); }
      else if (c === "&") i++;
      else { T.push({ t: "ch", v: c }); i++; }
    }
    return T;
  }
  const letters = s => [...s].join(" ");
  const isCplx = w => /(^| )(cộng|trừ|bằng|phần|trên|nhân|tử số)( |$)/.test(w.trim());
  function sayM(src, o = {}) {
    const T = lexM(src), out = []; let i = 0; const nosp = () => { while (T[i]?.t === "sp") i++; };
    const push = w => { if (w !== "" && w != null) out.push(String(w)); };
    const raw = () => { nosp(); const x = T[i++]; if (!x) return ""; if (x.t === "grp") return x.v; if (x.t === "num") { if (x.v.length > 1 && /^\d+$/.test(x.v)) { T.splice(i, 0, { t: "num", v: x.v.slice(1) }); return x.v[0]; } return x.v; } if (x.t === "cmd") { let r = "\\" + x.v; if (/^(mathrm|text|vec|sqrt|mathbb|overrightarrow|dfrac|frac)$/.test(x.v)) { while (T[i]?.t === "grp") r += "{" + T[i++].v + "}"; } return r + " "; } return x.v; };
    const opt = () => { nosp(); if (T[i]?.t === "ch" && T[i].v === "[") { let r = ""; i++; while (T[i] && T[i].v !== "]") { r += T[i].v || ""; i++; } i++; return r; } return ""; };
    let base = false, num = false; // base: vừa đọc xong một đối tượng; num: đối tượng đó là số (sau số mới có đơn vị)
    const prevIsOp = () => !base;
    // gom chỉ số trên, dưới đi liền sau
    const subsup = () => { const r = {}; for (;;) { let j = i; while (T[j]?.t === "sp") j++; const x = T[j]; if (x?.t === "cmd" && x.v === "limits") { i = j + 1; continue; } if (x?.t === "ch" && (x.v === "^" || x.v === "_") && r[x.v] === undefined) { i = j + 1; r[x.v] = raw(); } else break; } return r; };
    const power = p => { p = p.trim(); if (/^\\circ\s*$/.test(p)) return "độ"; if (p === "2") return "bình phương"; if (p === "3") return "lập phương"; if (/^('|\\prime\s*)+$/.test(p)) return "phẩy"; if (/^\*$/.test(p)) return "sao"; if (/^(\d*)([+-])$/.test(p)) { const m = /^(\d*)([+-])$/.exec(p); return (m[1] ? m[1] + " " : "") + (m[2] === "+" ? "cộng" : "trừ"); } const w = sayM(p); return "mũ " + (isCplx(w) ? `mở ngoặc ${w} đóng ngoặc` : w); };
    const sub = p => sayM(p.replace(/\\(?:mathrm|text|textrm|rm)\s*\{([^{}]*)\}/g, (_, t) => /\s|[À-ỹđ]/.test(t) ? `\\text{${t}}` : t));
    const close = { "(": ")", "[": "]", "{": "}", "|": "|" };
    const bracket = op => { // đọc tới dấu đóng cùng cấp; trả về [bên trong, dấu đóng]
      let d = 1, r = "", cl = ""; const st = i;
      for (; i < T.length; i++) { const x = T[i], v = x.v; if (x.t === "cmd" && (v === "left" || v === "right" || /^[bB]igg?[lr]?$/.test(v))) continue;
        const ob = x.t === "ch" && (v === "(" || v === "["), cb = x.t === "ch" && (v === ")" || v === "]"), oc = x.t === "cmd" && (v === "{" || v === "lbrace"), cc = x.t === "cmd" && (v === "}" || v === "rbrace");
        if (op === "{" ? oc : ob) d++; if ((op === "{" ? cc : cb) && !--d) { cl = cc ? "}" : v; i++; return [r, cl]; }
        r += x.t === "cmd" ? "\\" + v + " " : x.t === "grp" ? "{" + v + "}" : x.t === "sp" ? " " : x.t === "br" ? "\\\\" : v; }
      i = st; return null; };
    const tryUnit = () => { // sau một số: gom chữ liền sau xem có phải đơn vị
      let j = i, sp = false, s = ""; while (T[j]?.t === "sp") { j++; sp = true; } const st = j;
      const x = T[j]; if (!x) return false;
      if (x.t === "cmd" && /^(mathrm|text|textrm|rm)$/.test(x.v) && T[j + 1]?.t === "grp") {
        let k = j; for (;;) { if (T[k]?.t === "cmd" && /^(mathrm|text|textrm|rm)$/.test(T[k].v) && T[k + 1]?.t === "grp") { s += T[k + 1].v; k += 2; } else if (T[k]?.t === "ch" && T[k].v === "/" ) { s += "/"; k++; } else if (T[k]?.t === "cmd" && T[k].v === "cdot" && T[k + 1]?.t === "cmd" && /^(mathrm|text)$/.test(T[k + 1].v)) { s += "."; k++; } else if (T[k]?.t === "ch" && T[k].v === "^" && /^-?\d$/.test(T[k + 1]?.v || "")) { s += "^" + T[k + 1].v; k += 2; } else break; }
        const u = unit(s); if (u) { i = k; push(u); base = true; num = false; return true; } return false;
      }
      if (x.t === "ch" && x.v === "%" || x.t === "cmd" && x.v === "%") { i = j + 1; push("phần trăm"); base = true; return true; }
      let k = j; for (; k < T.length; k++) { const y = T[k]; if (y.t === "ch" && /[a-zA-Z\/.^µμ]/.test(y.v)) s += y.v; else if (y.t === "num" && T[k - 1]?.v === "^") s += y.v; else if (y.t === "grp" && T[k - 1]?.v === "^" && /^-?\d$/.test(y.v)) s += y.v; else if (y.t === "cmd" && /^(mu|Omega|ohm)$/.test(y.v)) s += "\\" + y.v; else break; }
      if (T[k]?.t === "ch" && /[À-ỹđĐ]/.test(T[k].v)) return false;
      const nx = T.slice(k).find(y => y.t !== "sp"), okEnd = !nx || (nx.t === "ch" && /[,;.)=]/.test(nx.v)) || (nx.t === "cmd" && /^(le|ge|Rightarrow|approx|in)$/.test(nx.v)); if (!okEnd || k === st) return false;
      if (!(sp || /^(km|cm|mm|kg|ms|mA|kV|kW|kN|kJ|eV|MeV|\\mu|\\Omega|Hz|Pa|kPa|m\/s|rad)/.test(s))) return false;
      const u = unit(s); if (!u) return false; i = k; push(u); base = true; num = false; return true;
    };
    while (i < T.length) {
      const x = T[i++], v = x.v;
      if (x.t === "sp") continue;
      if (x.t === "br") { push(";"); base = false; continue; }
      if (x.t === "num") { push(v); base = true; num = true; tryUnit(); continue; }
      if (x.t === "grp") {
        if (!v.trim() && T[i]?.v === "^") { continue; } const u = num && unit(v); push(u || sayM(v)); base = true; num = /^\s*[\d.,{}]+\s*$/.test(v); if (num) tryUnit(); continue; }
      if (x.t === "ch") {
        if (v === "^" || v === "_") {
          if (!base) { // hạt nhân ^{235}_{92}U
            i--; const r = subsup(); let nm = ""; nosp(); if (r["^"] !== undefined && r["_"] !== undefined) { nm = raw(); if (/^\\(mathrm|text)/.test(nm)) nm = nm.replace(/^\\\w+\{|\}\s*$/g, ""); while (T[i]?.t === "ch" && /[a-z]/.test(T[i].v)) nm += T[i++].v; }
            if (nm) push(`hạt nhân ${/^[A-Z][a-z]?$/.test(nm) ? letters(nm) : sayM(nm)}, số khối ${sayM(r["^"])}, số hiệu ${sayM(r["_"])}`); else push([r["_"] !== undefined ? sayM(r["_"]) : "", r["^"] !== undefined ? power(r["^"]) : ""].filter(Boolean).join(" ")); base = true; num = false; continue; }
          const p = raw(); if (v === "_") { push(sub(p)); num = false; }
          else { const w = power(p); push(w); if (w === "độ") { nosp(); const y = T[i]; if (y?.t === "ch" && /[CF]/.test(y.v)) { push(y.v); i++; } else if (y?.t === "cmd" && /^(mathrm|text)$/.test(y.v) && /^\s*[CFK]\s*$/.test(T[i + 1]?.v || "")) { push(T[i + 1].v.trim()); i += 2; } num = false; } else if (num) tryUnit(); }
          continue; }
        if (v === "'" || v === "’") { let n = 1; while (T[i]?.v === "'") { i++; n++; } push(n > 1 ? n + " phẩy" : "phẩy"); continue; }
        if (v === "=") { push("bằng"); base = false; num = false; continue; }
        if (v === "<" || v === ">") { push(v === "<" ? "nhỏ hơn" : "lớn hơn"); base = false; num = false; continue; }
        if (v === "+" || v === "-" || v === "−" || v === "–") { const neg = v !== "+"; push(prevIsOp() ? (neg ? "âm" : "dương") : neg ? "trừ" : "cộng"); base = false; num = false; continue; }
        if (v === "*") { push("nhân"); base = false; continue; }
        if (v === "/") { nosp(); if (base && !num && / (vuông|khối|bình phương|lập phương)$|mét$|giây$/.test(" " + out[out.length - 1])) { out.push("trên"); num = true; if (tryUnit()) continue; num = false; let z = "", k = i; while (T[k]?.t === "ch" && /[a-zA-Z]/.test(T[k].v)) z += T[k++].v; if (T[k]?.v === "^") { z += "^" + (T[k + 1]?.v || ""); k += 2; } const u = z && unit(z); if (u) { push(u); i = k; base = true; } continue; } push(num && T[i]?.t === "num" ? "phần" : "trên"); base = false; num = false; continue; }
        if (v === ":") { push(num ? "chia" : ","); base = false; num = false; continue; }
        if (v === "." && T[i]?.v === "." || v === "…") { while (T[i]?.v === ".") i++; push(", ba chấm,"); continue; }
        if (v === "." && /[A-Z]/.test(T[i - 2]?.v || "") && T[i - 2].t === "ch" && /[A-Z]/.test(T[i]?.v || "") && T[i].t === "ch") { push("chấm"); continue; }
        if (v === "." && base && T.slice(i).some(y => y.t !== "sp")) { push("nhân"); base = false; num = false; continue; }
        if (/[,;.]/.test(v)) { push(v === "." ? "." : ","); base = false; num = false; continue; }
        if (v === "(" || v === "[") {
          let pi = i - 2; while (T[pi] && (T[pi].t === "sp" || /^(left|[bB]igg?[lr]?)$/.test(T[pi].v))) pi--; const prev = T[pi], had = base, isF = had && prev && (prev.t === "ch" && /[a-zA-Z']/.test(prev.v)); const b = bracket(v);
          if (!b) { push("mở ngoặc"); base = false; continue; } const [inn, cl] = b, parts = splitTop(inn, ";");
          if (parts.length > 1) {
            const w = parts.map(p => sayM(p)); if (isF || v === "(" && cl === ")" && parts.length > 2) push(`tọa độ ${w.join(", ")},`);
            else if (v === "[" && cl === "]") push(`đoạn từ ${w.join(" đến ")}`); else if (v === "(" && cl === ")") push(`mở ngoặc ${w.join(", ")} đóng ngoặc`); else push(`nửa khoảng, ngoặc ${v === "[" ? "vuông" : "tròn"} ${w.join(", ")} ngoặc ${cl === "]" ? "vuông" : "tròn"}`);
          } else if (/^\s*([A-Za-z]{1,6}'?|\d)\s*$/.test(inn) && !had) push(sayM(inn));
          else if (/^\s*\\(text|mathrm)\s*\{/.test(inn) && unit(inn)) push(", đơn vị " + unit(inn));
          else if (isF && /^\s*(\\?[a-zA-Z]+|-?\d+)\s*$/.test(inn)) push((/^[A-Z]$/.test(prev.v) && /^[A-Z]/.test(inn.trim()) ? "của " : "của ") + sayM(inn));
          else if (isF && /[|]|\\mid/.test(inn)) push("của " + inn.split(/\||\\mid/).map(z => sayM(z)).join(" với điều kiện "));
          else push(`mở ngoặc ${sayM(inn)} đóng ngoặc`);
          base = true; num = false; continue; }
        if (v === "|") { const rest = T.slice(i), j = rest.findIndex(y => y.t === "ch" && y.v === "|"); if (j < 0) { push("sao cho"); base = false; continue; }
          const inn = rest.slice(0, j).map(y => y.t === "cmd" ? "\\" + y.v + " " : y.t === "grp" ? "{" + y.v + "}" : y.t === "sp" ? " " : y.v || "").join(""); i += j + 1; push((/^\s*\\(vec|overrightarrow)/.test(inn) ? "độ dài " : "giá trị tuyệt đối của ") + sayM(inn) + (isCplx(sayM(inn)) ? "," : "")); base = true; num = false; continue; }
        if (/[)\]]/.test(v)) { push("đóng ngoặc"); base = true; continue; }
        if (v === "°") { push("độ"); base = true; continue; } if (v === "%") { push("phần trăm"); continue; }
        if (/[À-ỹđĐ]/.test(v)) { let w = v; while (T[i]?.t === "ch" && /[a-zA-ZÀ-ỹđĐ]/.test(T[i].v)) w += T[i++].v; push(w); base = true; continue; }
        if (/[a-zA-Z]/.test(v)) { let k = i, w = v; while (T[k]?.t === "ch" && /[a-zA-ZÀ-ỹđĐ]/.test(T[k].v)) w += T[k++].v; if (w.length > 1 && /[À-ỹđĐ]/.test(w)) { push(w); i = k; base = true; num = false; continue; } }
        push(GREEK[{ "π": "pi", "α": "alpha", "β": "beta", "λ": "lambda", "Δ": "Delta", "μ": "mu", "ω": "omega", "φ": "phi", "Ω": "Omega", "ρ": "rho" }[v]] || ({ "∞": "vô cùng", "≤": "nhỏ hơn hoặc bằng", "≥": "lớn hơn hoặc bằng", "×": "nhân", "·": "nhân", "≈": "xấp xỉ", "→": "tới", "⇒": "suy ra", "∈": "thuộc", "±": "cộng trừ", "≠": "khác" }[v]) || v); base = !/[≤≥×·≈→⇒∈±≠]/.test(v); num = false; continue; }
      // lệnh
      if (/^[dt]?frac$/.test(v)) { const a = sayM(raw()), b = sayM(raw()); push(isCplx(a) || isCplx(b) ? `phân số, tử số là ${a}, mẫu số là ${b}, hết phân số,` : /^\d+$/.test(a) && /^\d+$/.test(b) ? `${a} phần ${b}` : `${a} trên ${b}`); base = true; num = true; if (!tryUnit()) { nosp(); const y = T[i]; if (y && (y.t === "ch" && /[a-zA-Z(]/.test(y.v) || y.t === "cmd" && !OP[y.v] && !/^(right|quad|qquad|text|mathrm|end|\}|colon)$/.test(y.v))) push(","); } continue; }
      if (v === "sqrt") { const n = opt(), w = sayM(raw()); push(`căn bậc ${!n || n === "2" ? "hai" : n === "3" ? "ba" : sayM(n)} của ${w}${isCplx(w) ? ", hết căn," : ""}`); base = true; num = /^\d+$/.test(w); if (num) tryUnit(); continue; }
      if (/^(vec|overrightarrow|vv|overleftarrow)$/.test(v)) { push("véc tơ " + sayM(raw())); base = true; num = false; continue; }
      if (/^(widehat|hat|ang|goc)$/.test(v)) { push("góc " + sayM(raw())); base = true; num = false; continue; }
      if (/^(overline|bar)$/.test(v)) { push(sayM(raw()) + " gạch ngang"); base = true; num = false; continue; }
      if (/^(tilde|acute|dot|ddot|underbrace|underline|boxed|mathbf|textbf|bf|mathcal|mathscr|mathit|textit|displaystyle|it|operatorname|indam|mbox|tfrac|big|Big|bigg|Bigg|limits|nolimits|not|hline|left|right|diem|mathop)$/.test(v)) {
        if (v === "left" || v === "right" || /^(big|Big|bigg|Bigg|displaystyle|bf|it|limits|nolimits|hline)$/.test(v)) { if (T[i]?.t === "ch" && T[i].v === ".") i++; continue; } if (v === "not") { push("không"); continue; } push(sayM(raw())); base = true; num = false; continue; }
      if (v === "mathbb") { push("tập " + raw()); base = true; num = false; continue; }
      if (/^(mathrm|text|textrm|rm)$/.test(v)) { if (T[i]?.t !== "grp") continue; const s = T[i++].v; const t = s.trim(), u = (num || t.length > 1 && /[\/]/.test(t) || out.length === 0 && t.length > 1 && !/^[A-Z][A-Za-z0-9_]*$/.test(t)) && unit(s);
        if (u) push(u); else if (/[À-ỹđ]/.test(t) || /\s/.test(t) && !/[_^\\]/.test(t)) push(plain(t)); else if (/^\d+\s|=.*\d/.test(t)) push(plain(t).replace(/\u00a0/g, " ")); else push(sayM(s.replace(/([A-Za-z])/g, "$1"))); base = !/(khi|và|hoặc|nếu|:|,)\s*$/.test(t); num = false; continue; }
      if (v === "heva" || v === "hoac") { const ps = splitTop(raw(), "\\\\").map(p => sayM(p)).filter(Boolean); push(v === "heva" ? `hệ gồm ${ps.length} dòng: ${ps.map((p, k) => `dòng ${k + 1}, ${p}`).join("; ")};` : ps.join("; hoặc ") + ";"); base = true; continue; }
      if (v === "begin") { const e = raw(); let j = i, r = "", d = 1; for (; j < T.length; j++) { const y = T[j]; if (y.t === "cmd" && y.v === "begin") d++; if (y.t === "cmd" && y.v === "end" && !--d) break; r += y.t === "cmd" ? "\\" + y.v + " " : y.t === "grp" ? "{" + y.v + "}" : y.t === "sp" ? " " : y.t === "br" ? "\\\\" : y.v; }
        i = j + 2; if (e === "array") r = r.replace(/^\s*\{[^{}]*\}/, ""); const ps = splitTop(r, "\\\\").map(p => sayM(p)).filter(Boolean); push(e === "cases" ? `hệ gồm ${ps.length} dòng: ${ps.map((p, k) => `dòng ${k + 1}, ${p}`).join("; ")};` : ps.join("; ")); base = true; continue; }
      if (v === "end") { raw(); continue; }
      if (v === "{" || v === "lbrace") { const b = bracket("{"); if (!b) continue; const bar = b[0].split(/\||\\mid/); push("tập hợp gồm " + (bar.length === 2 ? bar.map(z => sayM(z)).join(" sao cho ") : splitTop(b[0], ";").map(z => sayM(z)).join(", ")) + ","); base = true; num = false; continue; }
      if (v === "}" || v === "rbrace") continue; if (v === "|" ) continue; if (v === "%") { push("phần trăm"); continue; }
      if (v === "lvert") { continue; } if (v === "rvert") { continue; }
      if (v === "lim") { const r = subsup(); push("lim" + (r["_"] ? " khi " + sayM(r["_"].replace(/\^\s*\{?\s*([+-])\s*\}?\s*$/, (_, x) => x === "+" ? "\\text{ bên phải}" : "\\text{ bên trái}").replace(/\\(to|rightarrow)(?![a-zA-Z])/g, "\\text{ tiến tới }")) + " của" : "")); base = false; continue; }
      if (v === "int") { const r = subsup(); push("tích phân" + (r["_"] !== undefined ? ` từ ${sayM(r["_"])} đến ${sayM(r["^"] || "")}` : "") + " của"); base = false; continue; }
      if (v === "sum") { const r = subsup(); push("tổng" + (r["_"] !== undefined ? ` từ ${sayM(r["_"])}${r["^"] ? " đến " + sayM(r["^"]) : ""}` : "") + " của"); base = false; continue; }
      if (v === "max" || v === "min") { const r = subsup(); push("giá trị " + (v === "max" ? "lớn nhất" : "nhỏ nhất") + (r["_"] ? " trên " + sayM(r["_"]) + "," : " của")); base = false; continue; }
      if (v === "log") { const r = subsup(); push("lô ga rít" + (r["_"] ? " cơ số " + sayM(r["_"]) : "") + (r["^"] ? " " + power(r["^"]) : "") + " của"); base = false; continue; }
      if (v === "xrightarrow") { opt(); const w = sayM(raw()); push("tạo thành" + (w ? ", điều kiện " + w + "," : "")); base = false; continue; }
      if (FN[v]) { const r = subsup(); push(FN[v] + (r["^"] ? " " + power(r["^"]) : "") + (r["_"] ? " " + sayM(r["_"]) : "")); base = false; num = false; continue; }
      if (v === "circ") { push("độ"); base = true; continue; }
      if (v === "colon") { push(","); base = false; continue; } if (v === "mid") { push("sao cho"); base = false; continue; }
      if (v === "Omega" && num) { push("ôm"); num = false; continue; }
      if (v === "mu" && num) { i--; if (tryUnit()) continue; i++; const y = T[i]; if (y?.t === "cmd" && /^(mathrm|text)$/.test(y.v)) { const u = unit("\\mu" + (T[i + 1]?.v || "")); if (u) { push(u); i += 2; num = false; continue; } } push("muy"); base = true; continue; }
      if (GREEK[v]) { push(GREEK[v]); base = true; num = false; continue; }
      if (OP[v]) { push(OP[v]); base = !REL.has(v); if (!base) num = false; continue; }
      if (WORD[v] !== undefined) { push(WORD[v]); base = v !== "forall" && v !== "exists"; num = false; continue; }
      if (/^(quad|qquad|hspace|vspace|lq|rq|thinspace)$/.test(v)) { push(","); if (/space/.test(v)) raw(); continue; }
      if (/^[a-zA-Z]$/.test(v)) { push(v); base = true; } // lệnh lạ dài: bỏ qua
    }
    return out.join(" ").replace(/\s+([,;.:])/g, "$1").replace(/([,;:])(?:\s*[,;:])+/g, "$1").replace(/\s+/g, " ").trim();
  }
  function splitTop(s, sep) { const out = []; let d = 0, st = 0; for (let i = 0; i < s.length; i++) { if (s.startsWith(sep, i) && !d) { out.push(s.slice(st, i)); i += sep.length - 1; st = i + 1; continue; } const c = s[i]; if (c === "\\") { i++; continue; } if ("{([".includes(c)) d++; else if ("})]".includes(c)) d--; } out.push(s.slice(st)); return out; }

  // chữ thường ngoài công thức: đọc đơn vị viết trần sau số hoặc sau « bao nhiêu, theo… »
  const U_RE = "((?:\\\\Omega|[µμa-zA-ZΩ°%])[a-zA-ZΩ]{0,5}[²³]?(?:\\^\\{?-?\\d\\}?)?(?:[/.·]\\(?[µμa-zA-ZΩ]{1,5}[²³]?(?:\\^\\{?-?\\d\\}?)?\\)?){0,3})(?![\\p{L}\\d/^])";
  const U1 = new RegExp("([\\d\u0003])(\\s?)" + U_RE, "gu"), U2 = new RegExp("(bao nhiêu|đơn vị(?: là)?|theo|tính bằng|đo bằng)(\\s+)" + U_RE, "giu"), U3 = /(^|[\s(])((?:[µμ]?[a-zA-Z]{1,4})(?:\^?\d)?(?:\/\(?[a-zA-Z]{1,4}(?:[.·][a-zA-Z]{1,3})?\)?(?:\^?\d|[²³])?)+)(?![\p{L}\d])/gu;
  const UG = { "α": "an pha", "β": "bê ta", "γ": "gam ma", "λ": "lam đa", "Δ": "đen ta ", "μ": "muy", "ω": "ô mê ga", "φ": "phi", "π": "pi", "ρ": "rô", "θ": "tê ta", "Ω": "ôm", "ε": "ép xi lon", "η": "ê ta", "τ": "tô", "σ": "xích ma", "Φ": "phi" };
  const glue = w => w.replace(/ /g, "\u00a0"); // không ngắt hơi giữa một công thức, một đơn vị
  function plain(t) {
    t = t.replace(/\\[,;:! ]/g, " ").replace(/\\/g, " ").replace(/[\[(]\s*[^;()\[\]\u0002À-ỹđ]{1,14};\s*[^;()\[\]\u0002À-ỹđ]{1,14}[\])]/g, m => glue(sayM(m))).replace(/(?<![\p{L}\d])[A-Za-z0-9]{1,4}(?:[_^]\{?[A-Za-z0-9+-]{1,4}\}?)+(?![\p{L}\d/])/gu, m => /[_^]/.test(m) && !/^[a-z]+\^\{?-?\d\}?$/.test(m) || /^[a-z]\^/.test(m) && !/^[ms]\^/.test(m) ? glue(sayM(m)) : m);
    const f = (all, a, sp, u) => { const w = (a.length > 1 || a === "\u0003" || sp || u.length > 1 || u === "%") && unit(u.replace(/\.$/, "")); return w ? `${a}\u00a0${glue(w)}${/\.$/.test(u) ? "." : ""}` : all; };
    return t.replace(U1, f).replace(U2, f).replace(U3, (all, a, u) => { const w = unit(u.replace(/([a-z])(\d)$/, "$1^$2")); return w ? a + glue(w) : all; })
      .replace(/(^|[\s(])-(?=\d)/g, "$1âm ").replace(/(\d)\s*°\s*C/g, "$1 độ C").replace(/(\d)\s*°/g, "$1 độ").replace(/\(([A-Za-zµμΩ][A-Za-z\/^\d.²³]{1,9})\)/g, (m, u) => { const w = unit(u); return w ? `(đơn vị ${glue(w)})` : m; }).replace(/%/g, " phần trăm").replace(/=/g, " bằng ").replace(/<|≤/g, m => m === "<" ? " nhỏ hơn " : " nhỏ hơn hoặc bằng ").replace(/>|≥/g, m => m === ">" ? " lớn hơn " : " lớn hơn hoặc bằng ").replace(/[|&]/g, "; ").replace(/\s*[αβγλΔμωφπρθΩεητσΦ]/g, m => " " + UG[m.trim()]).replace(/[×·]/g, " nhân ").replace(/\s\+\s/g, " cộng ").replace(/[“”"«»*#`_^{}~]/g, " ").replace(/\s\/\s/g, " trên ").replace(/[–—]/g, ",");
  }
  const cutArg = (s, i) => { while (/\s/.test(s[i])) i++; if (s[i] !== "{") return null; let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === "\\") { j++; continue; } if (s[j] === "{") d++; else if (s[j] === "}" && !--d) break; } return [s.slice(i + 1, j), j + 1]; };
  function dropCmd(s, name, keep) { const re = new RegExp("\\\\" + name + "\\*?(?![a-zA-Z])(?:\\s*\\[[^\\]]*\\])?"); for (let m, n = 0; (m = re.exec(s)) && n < 200; n++) { let a = cutArg(s, m.index + m[0].length), e = a ? a[1] : m.index + m[0].length, r = ""; if (a) { r = a[0]; if (name === "immini") { const b = cutArg(s, a[1]); if (b) { r += " " + b[0]; e = b[1]; } } } s = s.slice(0, m.index) + (keep ? " " + r + " " : " ") + s.slice(e); } return s; }
  const FIG = "\u0001";
  function table(body) {
    const rows = body.split(/\\\\/).map(r => r.replace(/\\(?:hline|centering|arraybackslash)(?![a-zA-Z])|\\cline\{[^}]*\}/g, "").replace(/\\(?:multicolumn|multirow)\s*\{[^{}]*\}\s*\{[^{}]*\}\s*(?=\{)/g, "")).filter(r => r.trim()).map(r => splitTop(r, "&").map(c => tex(c).trim()));
    if (!rows.length) return ""; if (rows.length > 8 || rows.some(r => r.length > 10)) return " Các em xem bảng số liệu trong đề. ";
    return " Bảng số liệu gồm " + rows.length + " hàng. " + rows.map((r, i) => `Hàng ${i + 1}: ${r.map(c => c || "ô trống").join("; ")}.`).join(" ") + " ";
  }
  function tex(src) {
    let s = String(src || "").replace(/(^|[^\\])%[^\n]*/g, "$1").replace(/\\True\b/g, "").replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, FIG).replace(/\\includegraphics(?:\s*\[[^\]]*\])?\s*\{[^}]*\}/g, FIG);
    for (const c of ["nguon", "color", "vspace", "hspace", "label", "ref"]) s = dropCmd(s, c, false); s = s.replace(/\$\s*\\nguon[^$]*\$/g, " ");
    s = s.replace(/\\(?:renewcommand|setlength)\s*\{[^{}]*\}\s*\{[^{}]*\}/g, " ").replace(/\\resizebox\s*\{[^{}]*\}\s*\{[^{}]*\}\s*/g, " ").replace(/\\shortstack\s*\{([^{}]*)\}/g, (_, x) => x.replace(/\\\\/g, " "));
    { const IN = /\\begin\{tabular\}\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}((?:(?!\\begin\{tabular\})[\s\S])*?)\\end\{tabular\}/; for (let m, n = 0, at = 0; n < 60 && (m = IN.exec(s.slice(at))); n++) { const a = at + m.index, dep = (s.slice(0, a).match(/\\begin\{tabular\}/g) || []).length - (s.slice(0, a).match(/\\end\{tabular\}/g) || []).length; if (dep > 0) s = s.slice(0, a) + m[1].replace(/\\\\|\\hline|&/g, " ") + s.slice(a + m[0].length); else at = a + m[0].length; } }
    s = dropCmd(s, "resizebox", false).replace(/\{\\linewidth\}|\{!\}|\\(?:tabcolsep|textwidth|linewidth)\b(?:\}?\{[\d.]*(?:pt|cm|mm|em)\})?/g, " ");
    for (const c of ["immini", "textbf", "textit", "emph", "underline", "uline", "text", "indam", "centerline"]) s = dropCmd(s, c, true);
    s = s.replace(/([a-zA-Z])\s*\$\s*\^\s*\{?(\d)\}?\s*\$/g, "$1^$2").replace(/(\d)\s*\$\s*\^\s*\{?\s*\\circ\s*\}?\s*(?:\\?(?:mathrm|text)?\s*\{?([CF])\}?)?\s*\$\s*([CF](?![\p{L}]))?/gu, (_, a, b, c) => `${a} độ ${b || c || ""} `);
    // số trong $…$ rồi đơn vị viết ngoài: $1{,}5$ J → gộp lại để đọc đúng đơn vị
    s = s.replace(/(\d)(\s*°)?\s*\$\s*(\\?[A-Za-z%°][A-Za-z\/^\d.]{0,7})\s*\$/g, (m, a, d, u) => { const w = unit(d ? "°" + u : u); return w ? `${a}\u00a0${glue(w)} ` : m; }).replace(/\\(text|mathrm)\{([^{}]*\/s)\}\s*\^\s*\{?\s*(?:\\text\{)?2\}?\}?/g, "\\$1{$2^2}");
    const keep = []; const M = m => { let w = sayM(m); w = wc(w) <= 16 ? glue(w) : w.replace(/(,)? (?!(?:bằng|cộng|trừ|nhỏ hơn|lớn hơn|suy ra|tương đương|dòng) )/g, (x, c) => c ? x : "\u00a0"); const n = /\d$/.test(w); return `\u0002${keep.push(w) - 1}${n ? "\u0003" : "\u0004"}`; };
    s = s.replace(/\\begin\{(tabular|tabularx|longtable)\}(?:\[[^\]]*\])?(?:\s*\{\\[a-z]+\})?\s*\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}([\s\S]*?)\\end\{\1\}/g, (_, e, b) => `\u0002${keep.push(table(b)) - 1}\u0004`);
    s = s.replace(/\$\$([\s\S]+?)\$\$|\$((?:\\.|[^$\\])+)\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g, (_, a, b, c, d) => (a || c ? " : " : " ") + M(a ?? b ?? c ?? d) + (a || c ? ". " : " "));
    s = s.replace(/\\item\s*(?:\[([^\]]*)\])?/g, (_, a) => ". " + (a ? a + " " : "")).replace(/\\begin\{enumerate\}\s*\[[^\]]*\]|\\(?:begin|end)\s*\{[^}]*\}(?:\[[^\]]*\])?(?:\{[^{}]*\})?/g, " ").replace(/\\\\(?:\[[^\]]*\])?|\\par\b/g, ". ").replace(/\\%/g, "%").replace(/\\l?dots/g, " ba chấm ").replace(/\\Omega/g, "Ω").replace(/\\[a-zA-Z]+\*?|\\./g, " ").replace(/\n\s*\n/g, ". ").replace(/\s+/g, " ");
    return plain(s.replace(/^(\s*\[[^\];$]{2,24}\])+/, " ")).replace(/\u0002(\d+)[\u0003\u0004]/g, (_, k) => keep[k]);
  }
  // cả câu → danh sách ý ngắn, mỗi ý một hơi đọc
  const tidy = s => s.replace(/[\s]+([,.;:?!])/g, "$1").replace(/([.?!])(?:\s*[,.;:])+/g, "$1").replace(/([,;:])(?:\s*([,.;:]))+/g, "$2").replace(/([,;:])\s*([,;:])/g, "$2").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/[ \n\t]+/g, " ").replace(/ ?\u00a0 ?/g, "\u00a0").replace(/(đoạn|nửa khoảng|tập hợp|tập|góc|tam giác|véc tơ)([ \u00a0])\1(?=[ \u00a0,])/g, "$1").replace(/vect[ơo][ \u00a0]véc tơ/gi, "véc tơ").replace(/^[\s.,;:]+/, "").trim();
  const wc = s => s.split(/[ \u00a0]+/).length;
  function phrases(s, max = 14) {
    const out = []; for (const p of tidy(s).split(/(?<=[.?!:]) +/)) {
      if (!/[\p{L}\d]/u.test(p)) continue; if (wc(p) <= max + 3) { out.push(p); continue; }
      let cur = ""; const put = () => { if (!cur) return; if (wc(cur) < 3 && out.length && !/[.?!:]$/.test(out[out.length - 1])) out[out.length - 1] += " " + cur; else out.push(cur); cur = ""; };
      for (const c of p.split(/(?<=[,;]) +| +(?=(?:biết|và|thì|nếu|khi|để|trong đó|sao cho|với|bằng|có|là|được|cho|rồi|tại|từ|trên|cộng|trừ|gồm)[ \u00a0])/)) { const n = wc(cur) + wc(c); if (cur && n > max && !(wc(cur) < 4 && n <= max + 8)) put(); cur = cur ? cur + " " + c : c; }
      put();
    }
    return out.map(x => x.replace(/\u00a0/g, " "));
  }
  function script(q, o = {}) { // o.no số câu, o.cl phần dùng chung, o.opts có đọc phương án
    const L = [], ph = (t, pre) => { let s = tex(t); const fig = s.includes(FIG); s = s.replace(/\u0001/g, " "); const a = phrases((pre || "") + s); if (fig) a.push("Các em xem hình vẽ của câu này."); return a; };
    if (o.no) L.push(`Câu ${o.no}.`); if (o.cl) L.push(...ph(o.cl)); L.push(...ph(q.stem));
    if (o.opts !== false && q.options?.length && (q.type === "TN" || q.type === "DS")) q.options.forEach((x, i) => { const a = ph(x.text), h = q.type === "TN" ? "ABCD"[i] + ". " : `Ý ${"abcd"[i]}. `; if (a.length) a[0] = h + a[0]; else a.push(h + "xem hình vẽ."); L.push(...a); });
    return L;
  }

  /* ================= 2. thanh phát ================= */
  // ver 2: mặc định đọc tốc độ bình thường; cài đặt cũ (đọc chậm, nghỉ dài, đọc lại) bỏ tốc độ, thời gian nghỉ, số lần đọc; giữ giọng
  const PK = "lhm-doc-de", DEF = { ver: 2, v: "nu", sp: "bt", gap: "lien", rep: 1, opts: true }, cfg = () => { try { const s = JSON.parse(localStorage.getItem(PK) || "{}"); if (s.ver !== 2) { delete s.sp; delete s.gap; delete s.rep; } return { ...DEF, ...s, ver: 2 }; } catch { return { ...DEF }; } };
  const VOICE = { nu: ["Achernar", "Nữ, nhẹ nhàng"], nu2: ["Sulafat", "Nữ, ấm"], nam: ["Algieba", "Nam, trầm êm"], may: ["", "Giọng của máy"] };
  const STYLE = { cham: "soft, gentle, warm and calm, very slow and clear dictation pace, a kind Vietnamese teacher reading an exam question aloud so students can write it down, long pause after every line", bt: "warm, calm and clear voice at a natural, normal reading pace, a kind Vietnamese teacher reading an exam question aloud, short natural pause between lines" };
  const RATE = { rat: [.75, "Rất chậm (cho lớp chép)"], cham: [.88, "Chậm (cho lớp chép)"], bt: [1, "Bình thường"], nhanh: [1.15, "Nhanh"] }, GAP = { lien: [.05, .3, "Liền, như đọc thường"], ngan: [.3, .6, "Ngắn"], vua: [.9, 1, "Vừa"], dai: [1.8, 1.5, "Dài, đủ để ghi"] };
  const slow = sp => sp === "rat" || sp === "cham"; // đọc chậm: giọng AI đọc kiểu đọc chép, giọng máy chậm thêm
  let R = null, au = null; // R: lượt đọc hiện tại; au: một thẻ audio dùng lại để điện thoại không chặn phát
  const hash = s => { let h = 5381, g = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = (h * 33) ^ c; g = (g * 31) ^ c; } return (h >>> 0).toString(36) + (g >>> 0).toString(36); };
  const viVoice = () => { const L = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^vi/i.test(v.lang)); return L.find(v => /HoaiMy|Linh|natural|google/i.test(v.name)) || L[0] || null; };
  // chỗ lặng trong bản ghi → từng ý; ý quá ngắn thì nhập vào ý sau
  function cut(pcm, rate) {
    const F = Math.round(rate * .02), n = Math.floor(pcm.length / F), e = new Float32Array(n); let top = 0;
    for (let k = 0; k < n; k++) { let s = 0; for (let j = k * F; j < (k + 1) * F; j++) s += pcm[j] * pcm[j]; e[k] = Math.sqrt(s / F) / 32768; if (e[k] > top) top = e[k]; }
    const th = Math.max(.004, top * .045), sil = []; let a = -1; for (let k = 0; k <= n; k++) { if (k < n && e[k] < th) { if (a < 0) a = k; } else if (a >= 0) { sil.push([a, k]); a = -1; } }
    const mk = min => { const r = []; let st = 0; for (const [x, y] of sil) { if (x === 0) { st = Math.max(0, y - 4); continue; } if (y >= n) { if (x > st) r.push([st, Math.min(n, x + 6)]); st = n; break; } if ((y - x) * .02 >= min) { r.push([st, x + 6]); st = Math.max(x + 6, y - 4); } } if (st < n - 5) r.push([st, n]);
      const m = []; for (const p of r) { const q = m[m.length - 1]; if (q && (q[1] - q[0]) * .02 < .7) q[1] = p[1]; else m.push([...p]); } return m; };
    return { mk, F };
  }
  function pieces(pcm, rate, want) { // chọn ngưỡng lặng cho số đoạn sát số ý nhất
    const { mk, F } = cut(pcm, rate); let best = null; for (const t of [.9, .7, .55, .45, .35, .28]) { const m = mk(t), d = Math.abs(m.length - want); if (!best || d < best.d) best = { m, d }; } return best.m.map(([a, b]) => pcm.subarray(a * F, Math.min(pcm.length, b * F)));
  }
  function wav(p, rate) { const h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))); w(0, "RIFF"); h.setUint32(4, 36 + p.byteLength, true); w(8, "WAVEfmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, "data"); h.setUint32(40, p.byteLength, true); return URL.createObjectURL(new Blob([h, p], { type: "audio/wav" })); }
  const idx = v => { try { if (v) localStorage.setItem(PK + "-ds", JSON.stringify(v)); return JSON.parse(localStorage.getItem(PK + "-ds") || "[]"); } catch { return []; } };
  // xin Gemini đọc (mỗi phần tối đa ~900 chữ cái), lưu lại trên máy
  async function voiceOf(lines, vo, api, sl) {
    const K = "doc-" + (sl ? "" : "bt-") + hash(vo + "|" + lines.join("\n")), old = await api.idb.get(K).catch(() => null); if (old?.pcm) return old;
    const r = await api.tts(lines.join("\n"), vo, sl ? STYLE.cham : STYLE.bt); if (!r) return null;
    const s = atob(r.b64), u = new Uint8Array(s.length & ~1); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); const o = { pcm: new Int16Array(u.buffer), rate: r.rate || 24000 };
    try { await api.idb.set(K, o); const L = [K, ...idx().filter(x => x !== K)]; for (const x of L.splice(120)) api.idb.del(x); idx(L); } catch {} return o;
  }
  // giọng AI tạo lâu gần bằng thời gian đọc: đoạn đầu thật ngắn để phát sớm, các đoạn sau dài dần; câu dài thì ngắt ở dấu câu
  const ngat = (l, m) => { const r = []; while (l.length > m) { let k = -1; for (const x of l.slice(0, m).matchAll(/[,;:.?!] /g)) if (x.index > m * .35) k = x.index + 1; if (k < 0) k = l.lastIndexOf(" ", m); if (k < 20) break; r.push(l.slice(0, k).trim()); l = l.slice(k).trim(); } return l ? [...r, l] : r; };
  const CO = [50, 110, 200, 300], packs = (lines, cham) => { if (cham) { const o = [[]]; let n = 0; for (const l of lines) { if (n && n + l.length > 300) { o.push([]); n = 0; } o[o.length - 1].push(l); n += l.length; } return o; } // đọc chép: giữ nguyên từng ý
    const out = [[]], q = [...lines]; let n = 0; while (q.length) { const m = CO[Math.min(out.length - 1, 3)], l = q.shift(); if (n && n + l.length > m * 1.25) { if (n >= m * .6) { out.push([]); n = 0; q.unshift(l); continue; } const [d, ...e] = ngat(l, Math.max(40, m - n)); out[out.length - 1].push(d); n += d.length; if (e.length) q.unshift(e.join(" ")); if (n >= m * .6 && q.length) { out.push([]); n = 0; } continue; }
      if (!n && l.length > m * 1.25) { const [d, ...e] = ngat(l, m); out[out.length - 1].push(d); if (e.length) q.unshift(e.join(" ")); n = d.length; continue; } out[out.length - 1].push(l); n += l.length; } return out; };

  function stop() { const r = R; R = null; if (!r) return; clearTimeout(r.t); clearInterval(r.keep); try { window.speechSynthesis?.cancel(); } catch {} try { au?.pause(); } catch {} r.urls.forEach(u => URL.revokeObjectURL(u)); r.bar.remove(); r.btn?.classList.remove("on"); r.lock?.release?.().catch(() => {}); }
  const place = r => { const h = document.fullscreenElement || document.body; if (r.bar.parentNode !== h) h.append(r.bar); };
  document.addEventListener("fullscreenchange", () => { if (R) place(R); }); addEventListener("pagehide", stop);
  document.addEventListener("play", e => { if (R && e.target !== au && !e.target.muted && !e.target.srcObject) stop(); }, true);

  // o: { q, no, cl, btn, next, api } — api: { tts, idb, toast }
  async function read(o) {
    if (R && R.btn && R.btn === o.btn) return stop(); stop(); window.LHMAsk?.stopAll?.(); document.querySelectorAll("audio,video").forEach(m => { if (!m.paused && !m.muted && !m.srcObject) m.pause(); });
    const c = cfg(), r = R = { o, c, items: [], i: 0, n: 0, urls: [], btn: o.btn, paused: false, bar: document.createElement("div") };
    o.btn?.classList.add("on"); r.bar.className = "docB"; r.bar.setAttribute("role", "region"); r.bar.setAttribute("aria-label", "Đọc đề");
    const sel = (k, M, f) => `<select data-k="${k}">${Object.entries(M).map(([v, x]) => `<option value="${v}"${String(c[k]) === v ? " selected" : ""}>${f(x)}</option>`).join("")}</select>`;
    r.bar.innerHTML = `<div class="docT"><b></b><span class="docS"></span><button type="button" data-d="set" title="Tốc độ, thời gian nghỉ, giọng" aria-expanded="false">⚙</button><button type="button" data-d="x" title="Tắt" aria-label="Tắt đọc đề">✕</button></div><p class="docP" aria-live="off"></p>
      <div class="docC"><button type="button" data-d="prev" title="Ý trước">⏮</button><button type="button" data-d="again" title="Đọc lại ý này">🔁 Đọc lại</button><button type="button" class="main" data-d="play" title="Dừng / đọc tiếp">⏸ Dừng</button><button type="button" data-d="next" title="Ý sau">⏭</button>${slow(c.sp) ? '<button type="button" data-d="sl" title="Đọc tốc độ bình thường, liền mạch">⚡ Bình thường</button>' : '<button type="button" data-d="sl" title="Đọc chậm, nghỉ dài sau mỗi ý cho cả lớp chép">🐢 Đọc chậm</button>'}${o.next ? '<button type="button" data-d="nq" title="Đọc tiếp">' + (o.nextTen || "Câu sau") + ' ▶</button>' : ""}</div>
      <div class="docO" hidden><label>Tốc độ${sel("sp", RATE, x => x[1])}</label><label>Nghỉ giữa các ý${sel("gap", GAP, x => x[2])}</label><label>Mỗi ý đọc${sel("rep", { 1: "1 lần", 2: "2 lần", 3: "3 lần" }, x => x)}</label><label>Giọng${sel("v", VOICE, x => x[1])}</label><label class="ck"${o.ten ? " hidden" : ""}><input type="checkbox" data-k="opts"${c.opts ? " checked" : ""}> Đọc cả các phương án</label></div>`;
    place(r); const $ = s => r.bar.querySelector(s), live = () => R === r, say = (t, s) => { if (t != null) $(".docP").textContent = t; if (s != null) $(".docS").textContent = s; };
    $(".docT b").textContent = "🔊 " + (o.ten || "Câu " + o.no);
    try { r.lock = await navigator.wakeLock?.request("screen"); } catch {} if (!live()) return r.lock?.release?.();
    const lines = script(o.q, { no: o.no, cl: o.cl, opts: c.opts }), dau = o.ten ? o.ten.replace(/[.:\s]+$/, "") + "." : `Câu ${o.no}.`, rate = () => RATE[c.sp]?.[0] || 1;
    if (o.ten) lines.unshift(dau); const paintBtn = () => { const b = $('[data-d="play"]'); b.textContent = r.done ? "▶ Đọc lại từ đầu" : r.paused ? "▶ Đọc tiếp" : "⏸ Dừng"; };
    const total = () => r.more ? "…" : r.items.length;
    const hush = () => { clearTimeout(r.t); r.k = (r.k || 0) + 1; try { au?.pause(); } catch {} try { window.speechSynthesis?.cancel(); } catch {} };
    const after = (it, dur) => { // đọc xong một lượt của ý: nghỉ cho học sinh ghi rồi đọc lại hoặc sang ý sau
      if (!live() || r.paused) return; const [k, m] = GAP[c.gap] || GAP.dai, head = r.i === 0 && lines[0] === dau, last = r.i === r.items.length - 1 && !r.more, again = !head && r.n + 1 < +c.rep, wait = head ? .9 : last && !again ? 0 : Math.min(25, m + k * dur) * (again ? .6 : 1);
      if (wait > 1) $(".docS").textContent = `Ý ${r.i + 1}/${total()} · ✍ chờ ghi`; r.t = setTimeout(() => { if (!live() || r.paused) return; if (again) { r.n++; go(); } else { r.n = 0; r.i++; go(); } }, wait * 1000); };
    async function go() {
      hush(); const my = r.k; if (r.i >= r.items.length) { if (r.more) { say(null, "Đang tạo giọng đọc…"); r.wait = true; return; } r.done = true; r.paused = true; r.i = Math.max(0, r.items.length - 1); say(null, "Đã đọc xong"); return paintBtn(); }
      r.done = false; const it = r.items[r.i]; say(it.text ?? lines.join(" "), `Ý ${r.i + 1}/${total()}${+c.rep > 1 && r.n ? ` · lần ${r.n + 1}` : ""}`); $(".docP").classList.toggle("all", it.text == null); paintBtn();
      if (it.url) { au.onended = () => { if (my === r.k) after(it, it.dur / au.playbackRate); }; au.onerror = null; au.src = it.url; au.playbackRate = rate(); au.preservesPitch = au.webkitPreservesPitch = true; try { await au.play(); } catch (e) { if (live() && my === r.k && e.name !== "AbortError") { r.paused = true; paintBtn(); say(null, "Bấm ▶ để nghe"); } } return; }
      const u = r.utt = new SpeechSynthesisUtterance(it.text), t0 = Date.now(), v = viVoice(); u.lang = "vi-VN"; if (v) u.voice = v; u.rate = rate() * (slow(c.sp) ? .88 : 1); u.pitch = 1; u.volume = 1; u.onend = () => { if (my === r.k) after(it, (Date.now() - t0) / 1000); }; u.onerror = e => { if (my === r.k && live() && !/interrupt|cancel/.test(e.error || "")) { r.paused = true; paintBtn(); say(null, "Máy không đọc được, bấm ▶ thử lại"); } }; speechSynthesis.speak(u);
    }
    const jump = d => { r.i = Math.max(0, Math.min(r.items.length - 1, r.i + d)); r.n = 0; r.paused = false; r.wait = false; go(); };
    r.bar.onclick = e => { const b = e.target.closest("[data-d]"); if (!b) return; const a = b.dataset.d; if (a === "x") return stop(); if (a === "set") { const p = $(".docO"); p.hidden = !p.hidden; b.setAttribute("aria-expanded", !p.hidden); return; } if (a === "nq") return o.next(); if (a === "sl") { const sl = !slow(c.sp); c.sp = sl ? "cham" : "bt"; c.gap = sl ? "dai" : "lien"; save(); return restart(); }
      if (!r.items.length) return; if (a === "prev") jump(-1); if (a === "next") { if (r.i < r.items.length - 1) jump(1); } if (a === "again") jump(0);
      if (a === "play") { if (r.done) { r.i = 0; r.n = 0; r.paused = false; go(); } else if (r.paused) { r.paused = false; go(); } else { r.paused = true; hush(); say(null, `Ý ${r.i + 1}/${total()} · đang dừng`); paintBtn(); } } };
    const o0 = c.sp, save = () => { try { localStorage.setItem(PK, JSON.stringify(c)); } catch {} }, restart = () => { const b = r.btn; stop(); read({ ...o, btn: b }); };
    r.bar.onchange = e => { const k = e.target.dataset.k; if (!k) return; c[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value; if (k === "sp" && slow(c.sp) !== slow(o0)) c.gap = slow(c.sp) ? "dai" : "lien"; save(); if (k === "v" || k === "opts" || (k === "sp" && slow(c.sp) !== slow(o0))) restart(); else if (k === "sp" && au && r.items[r.i]?.url) au.playbackRate = rate(); };
    // mở khóa âm thanh ngay trong lần bấm (điện thoại chỉ cho phát sau khi bấm)
    au ||= new Audio(); if (!au.dataset.ok) { au.src = wav(new Int16Array(240), 24000); au.play().then(() => { au.dataset.ok = 1; }).catch(() => {}); }
    say(lines.slice(1).join(" "), "Đang tạo giọng đọc…"); $(".docP").classList.add("all");
    const vo = VOICE[c.v]?.[0], byDevice = why => { if (!live()) return; if (!viVoice()) { say(null, ""); say("Máy này chưa có giọng đọc tiếng Việt" + (why ? " và chưa tạo được giọng AI (" + why + ")" : "") + ". Mở trang bằng Chrome hoặc Edge, hoặc thêm khóa Gemini trong trang Giáo viên."); return; } if (why) o.api.toast("Chưa tạo được giọng AI, dùng giọng của máy: " + why); r.items = lines.map(text => ({ text })); r.more = false; go(); };
    if (window.speechSynthesis && !speechSynthesis.getVoices().length) await new Promise(z => { const t = setTimeout(z, 700); speechSynthesis.addEventListener("voiceschanged", () => { clearTimeout(t); z(); }, { once: true }); });
    if (!live()) return; if (!vo) return byDevice("");
    const P = packs(lines, slow(c.sp)); r.more = true;
    // xin trước tối đa 3 đoạn cùng lúc, hỏng thì thử lại một lần
    const X = [], xin = k => X[k] ||= (async () => { try { return await voiceOf(P[k], vo, o.api, slow(c.sp)); } catch (e) { if (!live() || /429|quota|nhiều quá|khóa|key/i.test(e.message || "")) throw e; return await voiceOf(P[k], vo, o.api, slow(c.sp)); } })(), truoc = k => { for (let j = k; j < Math.min(P.length, k + 3); j++) xin(j).catch(() => {}); };
    for (let k = 0; k < P.length; k++) {
      let w; truoc(k); try { w = await xin(k); } catch (e) { if (!live()) return; const why = String(e.message || e).slice(0, 120); if (!k) return byDevice(why); // phần sau hỏng: đọc tiếp bằng giọng máy
        r.more = false; if (viVoice()) P.slice(k).flat().forEach(text => r.items.push({ text })); o.api.toast("Phần sau dùng giọng của máy: " + why); if (r.wait && !r.paused) { r.wait = false; go(); } return; }
      if (!live()) return; if (!w) return byDevice("");
      const cs = pieces(w.pcm, w.rate, P[k].length), same = cs.length === P[k].length; cs.forEach((p, j) => { const url = wav(p, w.rate); r.urls.push(url); r.items.push({ url, dur: p.length / w.rate, text: same ? P[k][j] : null }); });
      r.more = k < P.length - 1; if (!k) { if (!r.paused) go(); } else if (r.wait && !r.paused) { r.wait = false; go(); }
    }
  }
  window.LHMDoc = { script, tex, sayM, unit, read, stop, pieces };
})();
