/* tools.js — công cụ cho bảng nháp: hình phẳng 2D, máy tính bỏ túi, hình 3D (xoay được, dựng bằng AI). */
(() => {
  "use strict";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ================= hình phẳng 2D ================= */
  const SHAPES = [
    ["line", "／", "Đoạn thẳng"], ["arrow", "➝", "Vectơ / mũi tên"], ["rect", "▭", "Hình chữ nhật"], ["circle", "◯", "Hình tròn"],
    ["tri", "△", "Tam giác"], ["rtri", "◺", "Tam giác vuông"], ["axes", "⊹", "Trục tọa độ Oxy"], ["point", "•", "Điểm (có tên)"], ["text", "T", "Chữ / kí hiệu"]
  ];
  function arrowHead(g, x1, y1, x2, y2, w) {
    const a = Math.atan2(y2 - y1, x2 - x1), L = 8 + w * 2;
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - L * Math.cos(a - .4), y2 - L * Math.sin(a - .4)); g.lineTo(x2 - L * Math.cos(a + .4), y2 - L * Math.sin(a + .4)); g.closePath(); g.fill();
  }
  function drawShape(g, t, a, b, o) {
    g.save(); g.globalCompositeOperation = "source-over"; g.strokeStyle = g.fillStyle = o.color; g.lineWidth = o.width; g.lineCap = g.lineJoin = "round";
    g.setLineDash(o.dash ? [8, 6] : []);
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    g.beginPath();
    if (t === "line" || t === "arrow") { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); if (t === "arrow") arrowHead(g, a.x, a.y, b.x, b.y, o.width); }
    if (t === "rect") { g.rect(x, y, w, h); g.stroke(); }
    if (t === "circle") { const r = Math.hypot(b.x - a.x, b.y - a.y); g.arc(a.x, a.y, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(a.x, a.y, 2 + o.width / 2, 0, Math.PI * 2); g.fill(); }
    if (t === "tri") { g.moveTo(x + w / 2, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); g.stroke(); }
    if (t === "rtri") { g.moveTo(a.x, a.y); g.lineTo(a.x, b.y); g.lineTo(b.x, b.y); g.closePath(); g.stroke(); g.setLineDash([]); const s = Math.min(14, w / 3, h / 3), sx = b.x > a.x ? 1 : -1, sy = b.y > a.y ? -1 : 1; g.beginPath(); g.moveTo(a.x, b.y + sy * s); g.lineTo(a.x + sx * s, b.y + sy * s); g.lineTo(a.x + sx * s, b.y); g.lineWidth = 1.2; g.stroke(); }
    if (t === "axes") {
      g.setLineDash([]); g.lineWidth = Math.max(1.5, o.width * .6);
      g.moveTo(x, a.y); g.lineTo(x + w, a.y); g.moveTo(a.x, y + h); g.lineTo(a.x, y); g.stroke();
      arrowHead(g, x, a.y, x + w, a.y, 1.5); arrowHead(g, a.x, y + h, a.x, y, 1.5);
      g.font = "italic 16px serif"; g.fillText("x", x + w - 10, a.y + 18); g.fillText("y", a.x + 8, y + 12); g.fillText("O", a.x - 16, a.y + 16);
    }
    g.restore();
  }

  /* ================= máy tính bỏ túi (kiểu máy tính khoa học, hiển thị như sách) ================= */
  // phân tích biểu thức -> cây; từ cây tính giá trị và sinh TeX để hiển thị đẹp trên màn hình LCD
  function parse(src) {
    const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt").replace(/∛/g, "cbrt").replace(/,/g, ".");
    let i = 0;
    const peek = () => s[i], ws = () => { while (/\s/.test(s[i] || "")) i++; };
    const FN = ["sqrt", "cbrt", "abs", "sin", "cos", "tan", "asin", "acos", "atan", "ln", "log", "exp"], CONST = ["pi", "e", "ans", "g"];
    function expr() { let v = term(); for (;;) { ws(); const c = peek(); if (c === "+" || c === "-") { i++; v = { t: "bin", op: c, a: v, b: term() }; } else return v; } }
    function term() { let v = signed(); for (;;) { ws(); const c = peek(); if (c === "*" || c === "/") { i++; v = { t: "bin", op: c, a: v, b: signed() }; } else if (c && /[a-zA-Z(\d.]/.test(c)) v = { t: "bin", op: "imp", a: v, b: signed() }; else return v; } }
    function signed() { ws(); if (peek() === "-") { i++; return { t: "neg", a: signed() }; } if (peek() === "+") { i++; return signed(); } return power(); }
    function power() { let v = postfix(); ws(); if (peek() === "^") { i++; v = { t: "pow", a: v, b: signed() }; } return v; }
    function postfix() { let v = atom(); for (;;) { ws(); if (peek() === "!") { i++; v = { t: "fact", a: v }; } else if (peek() === "E") { i++; v = { t: "sci", a: v, b: signed() }; } else return v; } }
    function atom() {
      ws(); const c = peek();
      if (c === "(") { i++; const v = expr(); ws(); if (peek() === ")") i++; return { t: "par", a: v }; } // cho phép thiếu ")" ở cuối
      if (c && /[\d.]/.test(c)) { const m = /^\d*\.?\d*/.exec(s.slice(i))[0]; if (m === "." ) throw Error("Số không hợp lệ"); i += m.length; return { t: "num", v: parseFloat(m), s: m }; }
      if (c && /[a-zA-Z]/.test(c)) {
        const m = /^[a-zA-Z]+/.exec(s.slice(i))[0], k = m.toLowerCase(); i += m.length;
        if (FN.includes(k)) { ws(); let arg; if (peek() === "(") { i++; arg = expr(); ws(); if (peek() === ")") i++; } else arg = power(); return { t: "fn", f: k, a: arg }; }
        if (CONST.includes(k)) return { t: "c", k };
        throw Error("Không hiểu: " + m);
      }
      if (c === undefined) return { t: "hole" };
      throw Error("Cú pháp sai");
    }
    const tree = expr(); ws(); if (i < s.length) throw Error("Cú pháp sai"); return tree;
  }
  function val(n, env) {
    const T = f => x => f(env.deg ? x * Math.PI / 180 : x), A = f => x => env.deg ? f(x) * 180 / Math.PI : f(x);
    const F = { sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, sin: T(Math.sin), cos: T(Math.cos), tan: T(Math.tan), asin: A(Math.asin), acos: A(Math.acos), atan: A(Math.atan), ln: Math.log, log: Math.log10, exp: Math.exp };
    switch (n.t) {
      case "num": return n.v; case "c": return { pi: Math.PI, e: Math.E, ans: env.ans, g: 9.8 }[n.k]; case "par": return val(n.a, env); case "neg": return -val(n.a, env);
      case "hole": throw Error("Chưa nhập đủ");
      case "pow": return Math.pow(val(n.a, env), val(n.b, env)); case "sci": return val(n.a, env) * Math.pow(10, val(n.b, env));
      case "fact": { const x = Math.round(val(n.a, env)); if (x < 0 || x > 170) throw Error("Lỗi toán"); let f = 1; for (let k = 2; k <= x; k++) f *= k; return f; }
      case "fn": return F[n.f](val(n.a, env));
      case "bin": { const a = val(n.a, env), b = val(n.b, env); return n.op === "+" ? a + b : n.op === "-" ? a - b : n.op === "/" ? a / b : a * b; }
    }
  }
  function tex(n) {
    const strip = x => x.t === "par" ? x.a : x;
    switch (n.t) {
      case "num": return n.s.replace(".", "{,}"); case "c": return { pi: "\\pi", e: "e", ans: "\\mathrm{Ans}", g: "g" }[n.k];
      case "hole": return "\\square"; case "par": return "\\left(" + tex(n.a) + "\\right)"; case "neg": return "-" + tex(n.a);
      case "pow": return "{" + tex(n.a) + "}^{" + tex(strip(n.b)) + "}"; case "sci": return tex(n.a) + "\\times10^{" + tex(strip(n.b)) + "}";
      case "fact": return tex(n.a) + "!";
      case "fn": { const a = tex(strip(n.a)); if (n.f === "sqrt") return "\\sqrt{" + a + "}"; if (n.f === "cbrt") return "\\sqrt[3]{" + a + "}"; if (n.f === "abs") return "\\left|" + a + "\\right|";
        const nm = { asin: "\\sin^{-1}", acos: "\\cos^{-1}", atan: "\\tan^{-1}", exp: "\\exp", ln: "\\ln", log: "\\log" }[n.f] || "\\" + n.f; return nm + "\\left(" + a + "\\right)"; }
      case "bin": { if (n.op === "/") return "\\dfrac{" + tex(strip(n.a)) + "}{" + tex(strip(n.b)) + "}";
        const op = n.op === "*" ? "\\times " : n.op === "imp" ? (n.b.t === "num" ? "\\times " : "\\,") : n.op; return tex(n.a) + op + tex(n.b); }
    }
  }
  function evaluate(src, deg, ans) { return val(parse(src), { deg, ans }); }
  // số thập phân -> phân số (nếu tìm được mẫu nhỏ)
  function toFrac(x) {
    if (!isFinite(x) || Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x))) return null;
    let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (let it = 0; it < 30; it++) { const a = Math.floor(b), h2 = a * h1 + h0, k2 = a * k1 + k0; h0 = h1; h1 = h2; k0 = k1; k1 = k2; if (Math.abs(x - h1 / k1) < 1e-10 * Math.max(1, Math.abs(x))) break; b = 1 / (b - a); if (!isFinite(b)) break; }
    return k1 > 1 && k1 <= 100000 && Math.abs(x - h1 / k1) < 1e-10 * Math.max(1, Math.abs(x)) ? [h1, k1] : null;
  }
  const fmtNum = v => { if (!isFinite(v)) return "Math ERROR"; const a = Math.abs(v); const s = a !== 0 && (a >= 1e10 || a < 1e-6) ? v.toExponential(9).replace(/\.?0+e/, "e") : String(+v.toPrecision(10)); return s.replace(".", ","); };
  const mj = t => { try { if (window.MathJax?.tex2svg) return window.MathJax.tex2svg(t, { display: false }).outerHTML; } catch {} return esc(t); };
  function calculator(host, api) {
    const old = document.querySelector(".dCalc"); if (old) { old.remove(); return; }
    const c = document.createElement("div"); c.className = "dCalc";
    // [phím, giá trị chèn, phím SHIFT, giá trị khi SHIFT]
    const K = [
      ["SHIFT", "@shift"], ["◀", "@left"], ["▶", "@right"], ["DEL", "@del", "INS", "@del"], ["AC", "@ac"],
      ["▭/▭", "()/()|", "", ""], ["√▭", "√(", "∛▭", "∛("], ["x²", "^2", "x³", "^3"], ["x^▭", "^(", "x⁻¹", "^(-1)"], ["log", "log(", "10^x", "10^("],
      ["ln", "ln(", "eˣ", "e^("], ["(−)", "-", "|x|", "abs("], ["sin", "sin(", "sin⁻¹", "asin("], ["cos", "cos(", "cos⁻¹", "acos("], ["tan", "tan(", "tan⁻¹", "atan("],
      ["(", "("], [")", ")"], ["x!", "!"], ["S⇔D", "@sd"], ["DRG", "@drg"],
      ["7", "7"], ["8", "8"], ["9", "9"], ["×", "×"], ["÷", "÷"],
      ["4", "4"], ["5", "5"], ["6", "6"], ["+", "+"], ["−", "−"],
      ["1", "1"], ["2", "2"], ["3", "3"], ["π", "π", "e", "e"], ["Ans", "Ans"],
      ["0", "0"], [",", ","], ["×10ˣ", "E"], ["↧ Ghi", "@note"], ["=", "@eq"]
    ];
    c.innerHTML = `<div class="cTop"><span>🧮 Máy tính khoa học</span><button type="button" class="cX" title="Đóng">✕</button></div>
      <div class="cLcd"><div class="cInd"><span class="cSh">S</span><span class="cDg">D</span><span class="cFx"></span></div><div class="cExpr"></div><div class="cRes">0</div></div>
      <div class="cKeys">${K.map((k, i) => `<button type="button" data-i="${i}" class="${/^\d$|^,$|^π$|^×10ˣ$|^Ans$/.test(k[0]) ? "num" : /^(DEL|AC)$/.test(k[0]) ? "red" : k[0] === "=" ? "eq" : k[0] === "SHIFT" ? "sh" : ""}">${k[2] ? `<small>${k[2]}</small>` : ""}${k[0]}</button>`).join("")}</div>`;
    document.body.append(c);
    const ex = c.querySelector(".cExpr"), res = c.querySelector(".cRes"), shI = c.querySelector(".cSh"), dgI = c.querySelector(".cDg"), fxI = c.querySelector(".cFx");
    let src = "", cur = 0, shift = false, deg = true, ans = 0, shown = false, lastVal = null, frac = true, hist = [];
    const paint = () => {
      shI.classList.toggle("on", shift); dgI.textContent = deg ? "D" : "R"; c.classList.toggle("shift", shift);
      let t; try { t = src ? tex(parse(src)) : null; } catch { t = null; }
      // con trỏ: hiện dạng một dòng có vạch đứng, ngoài ra hiện công thức đẹp
      const lin = esc(src.slice(0, cur)) + '<i class="cCur"></i>' + esc(src.slice(cur));
      ex.innerHTML = shown && t ? mj(t) : `<div class="cLin">${lin || '<i class="cCur"></i>'}</div>${t && src ? `<div class="cPre">${mj(t)}</div>` : ""}`;
    };
    const showRes = () => {
      if (lastVal === null) return; const f = frac ? toFrac(lastVal) : null;
      res.innerHTML = f ? mj((f[0] < 0 ? "-" : "") + "\\dfrac{" + Math.abs(f[0]) + "}{" + f[1] + "}") : esc(fmtNum(lastVal)); fxI.textContent = f ? "a/b" : "";
    };
    const ins = t => { if (shown) { if (/^[+\-×÷^!E]/.test(t) || t === "−") { src = "Ans"; cur = 3; } else { src = ""; cur = 0; } shown = false; }
      src = src.slice(0, cur) + t + src.slice(cur); cur += t.length; };
    c.querySelector(".cKeys").onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const k = K[+b.dataset.i]; let v = shift && k[3] ? k[3] : k[1];
      if (v === "@shift") { shift = !shift; return paint(); }
      shift = false;
      if (v === "@ac") { src = ""; cur = 0; shown = false; res.textContent = "0"; lastVal = null; fxI.textContent = ""; }
      else if (v === "@del") { if (shown) shown = false; else if (cur > 0) { const m = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|log\(|ln\(|abs\(|√\(|∛\(|Ans)$/.exec(src.slice(0, cur)); const n = m ? m[0].length : 1; src = src.slice(0, cur - n) + src.slice(cur); cur -= n; } }
      else if (v === "@left") { shown = false; cur = Math.max(0, cur - 1); }
      else if (v === "@right") { shown = false; cur = Math.min(src.length, cur + 1); }
      else if (v === "@drg") deg = !deg;
      else if (v === "@sd") { frac = !frac; showRes(); }
      else if (v === "@note") { if (lastVal !== null) api.appendNote(src + " = " + fmtNum(lastVal)); toast2(c, "Đã chép vào ghi chú"); }
      else if (v === "@eq") {
        try { lastVal = evaluate(src || "0", deg, ans); ans = lastVal; shown = true; frac = true; showRes(); hist.unshift(src); }
        catch (err) { res.textContent = err.message === "Chưa nhập đủ" ? "Syntax ERROR" : /Không hiểu|Cú pháp/.test(err.message) ? "Syntax ERROR" : "Math ERROR"; }
      }
      else if (k[1] === "()/()|") { if (shown) { src = ""; cur = 0; shown = false; } src = src.slice(0, cur) + "()/()" + src.slice(cur); cur += 1; }
      else ins(v);
      paint();
    };
    c.querySelector(".cX").onclick = () => c.remove();
    // kéo máy tính đi chỗ khác
    const top = c.querySelector(".cTop"); let dr = null;
    top.onpointerdown = e => { if (e.target.closest("button")) return; const r = c.getBoundingClientRect(); dr = { dx: e.clientX - r.left, dy: e.clientY - r.top }; top.setPointerCapture(e.pointerId); };
    top.onpointermove = e => { if (!dr) return; c.style.left = Math.max(0, Math.min(innerWidth - 60, e.clientX - dr.dx)) + "px"; c.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - dr.dy)) + "px"; c.style.right = "auto"; c.style.bottom = "auto"; };
    top.onpointerup = () => { dr = null; };
    // gõ bằng bàn phím
    c.tabIndex = 0; c.focus();
    c.onkeydown = e => {
      const map = { Enter: "=", "=": "=", Backspace: "DEL", Escape: "AC", ArrowLeft: "◀", ArrowRight: "▶", "*": "×", "/": "÷", "-": "−", ".": ",", ",": "," };
      const key = map[e.key] || e.key; const idx = K.findIndex(k => k[0] === key);
      if (idx >= 0) { e.preventDefault(); c.querySelector(`[data-i="${idx}"]`).click(); }
      else if (/^[()^!]$/.test(e.key)) { e.preventDefault(); ins(e.key); paint(); }
    };
    paint();
  }
  function toast2(el, t) { const s = document.createElement("div"); s.className = "cToast"; s.textContent = t; el.append(s); setTimeout(() => s.remove(), 1500); }

  /* ================= hình 3D ================= */
  // mô hình: { v: {A:[x,y,z]}, e: [[a,b,flag]], f: [[...tên đỉnh]] }; z hướng lên. flag "s" = cạnh trơn (chỉ vẽ khi là đường bao).
  function ring(pre, n, r, z, cx = 0, cy = 0) { const v = {}; for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n; v[pre + k] = [cx + r * Math.cos(a), cy + r * Math.sin(a), z]; } return v; }
  const PRESETS = {
    "chop4": { name: "Hình chóp tứ giác đều S.ABCD", m: () => ({ v: { A: [-1.5, -1.5, 0], B: [1.5, -1.5, 0], C: [1.5, 1.5, 0], D: [-1.5, 1.5, 0], S: [0, 0, 3], O: [0, 0, 0] }, e: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"], ["S", "A"], ["S", "B"], ["S", "C"], ["S", "D"], ["S", "O"], ["A", "C"], ["B", "D"]], f: [["A", "B", "C", "D"], ["S", "A", "B"], ["S", "B", "C"], ["S", "C", "D"], ["S", "D", "A"]] }) },
    "chop3": { name: "Hình chóp tam giác S.ABC", m: () => ({ v: { A: [-1.6, -1, 0], B: [1.8, -1.2, 0], C: [0.2, 1.8, 0], S: [-0.2, -0.4, 3] }, e: [["A", "B"], ["B", "C"], ["C", "A"], ["S", "A"], ["S", "B"], ["S", "C"]], f: [["A", "B", "C"], ["S", "A", "B"], ["S", "B", "C"], ["S", "C", "A"]] }) },
    "lt3": { name: "Lăng trụ tam giác ABC.A'B'C'", m: () => ({ v: { A: [-1.6, -1, 0], B: [1.8, -1.2, 0], C: [0.2, 1.8, 0], "A'": [-1.6, -1, 2.6], "B'": [1.8, -1.2, 2.6], "C'": [0.2, 1.8, 2.6] }, e: [["A", "B"], ["B", "C"], ["C", "A"], ["A'", "B'"], ["B'", "C'"], ["C'", "A'"], ["A", "A'"], ["B", "B'"], ["C", "C'"]], f: [["A", "B", "C"], ["A'", "B'", "C'"], ["A", "B", "B'", "A'"], ["B", "C", "C'", "B'"], ["C", "A", "A'", "C'"]] }) },
    "hop": { name: "Hình hộp chữ nhật ABCD.A'B'C'D'", m: () => { const a = 2, b = 1.4, c = 1.6; return { v: { A: [-a, -b, -c], B: [a, -b, -c], C: [a, b, -c], D: [-a, b, -c], "A'": [-a, -b, c], "B'": [a, -b, c], "C'": [a, b, c], "D'": [-a, b, c] }, e: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"], ["A'", "B'"], ["B'", "C'"], ["C'", "D'"], ["D'", "A'"], ["A", "A'"], ["B", "B'"], ["C", "C'"], ["D", "D'"]], f: [["A", "B", "C", "D"], ["A'", "B'", "C'", "D'"], ["A", "B", "B'", "A'"], ["B", "C", "C'", "B'"], ["C", "D", "D'", "C'"], ["D", "A", "A'", "D'"]] }; } },
    "tru": { name: "Hình trụ", m: () => { const n = 48, v = { ...ring("_b", n, 1.5, -1.4), ...ring("_t", n, 1.5, 1.4), O: [0, 0, -1.4], "O'": [0, 0, 1.4] }, e = [["O", "O'"]], f = [[...Array(n).keys()].map(k => "_b" + k), [...Array(n).keys()].map(k => "_t" + k)];
      for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; e.push(["_b" + k, "_b" + k2], ["_t" + k, "_t" + k2], ["_b" + k, "_t" + k, "s"]); f.push(["_b" + k, "_b" + k2, "_t" + k2, "_t" + k]); } return { v, e, f }; } },
    "non": { name: "Hình nón", m: () => { const n = 48, v = { ...ring("_b", n, 1.6, -1.2), S: [0, 0, 2], O: [0, 0, -1.2] }, e = [["S", "O"]], f = [[...Array(n).keys()].map(k => "_b" + k)];
      for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; e.push(["_b" + k, "_b" + k2], ["S", "_b" + k, "s"]); f.push(["S", "_b" + k, "_b" + k2]); } return { v, e, f }; } },
    "cau": { name: "Mặt cầu", m: () => ({ sphere: { c: [0, 0, 0], r: 1.8, name: "O" }, v: { O: [0, 0, 0] }, e: [], f: [] }) }
  };
  const rot = (p, yaw, pitch) => { const [x, y, z] = p, c = Math.cos(yaw), s = Math.sin(yaw), x1 = c * x - s * y, y1 = s * x + c * y; const cp = Math.cos(pitch), sp = Math.sin(pitch); return [x1, cp * y1 - sp * z, sp * y1 + cp * z]; };
  // sau khi xoay: trục ngang = x, trục đứng màn hình = -z? -> dùng (x, -z2) với y2 là độ sâu (lớn = gần người xem)
  function render3D(g, W, H, M, view, o) {
    g.clearRect(0, 0, W, H);
    const names = Object.keys(M.v); const P = {};
    let pts = names.map(n => M.v[n]); if (M.sphere) { const { c, r } = M.sphere; pts = pts.concat([[c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r]]); }
    const cen = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length], [0, 0, 0]);
    const tr = p => { const q = rot([p[0] - cen[0], p[1] - cen[1], p[2] - cen[2]], view.yaw, view.pitch); return { x: q[0], y: -q[2], d: -q[1] }; };
    for (const n of names) P[n] = tr(M.v[n]);
    let span = 0.1; for (const p of pts.map(tr)) span = Math.max(span, Math.abs(p.x), Math.abs(p.y));
    const k = Math.min(W, H) * 0.42 / span * view.zoom, X = p => W / 2 + p.x * k, Y = p => H / 2 + p.y * k;
    // mặt quay về phía người xem? (pháp tuyến hướng ra ngoài tâm khối)
    const facing = M.f.map(face => {
      const q = face.map(n => P[n]).filter(Boolean); if (q.length < 3) return true;
      const a = q[0], b = q[1], c = q[2], nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      const fc = face.map(n => M.v[n]), mid = fc.reduce((s, p) => [s[0] + p[0] / fc.length, s[1] + p[1] / fc.length, s[2] + p[2] / fc.length], [0, 0, 0]);
      const out = tr([mid[0] + (mid[0] - cen[0]) * .01 + cen[0] * 0, mid[1], mid[2]]); // không dùng
      // pháp tuyến 3D sau khi xoay
      const A = tr(fc[0]), B = tr(fc[1]), C = tr(fc[2]);
      const u = [B.x - A.x, B.y - A.y, B.d - A.d], v = [C.x - A.x, C.y - A.y, C.d - A.d];
      let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const m2 = tr(mid), toOut = [m2.x, m2.y, m2.d]; // từ tâm (gốc 0) ra mặt
      if (nn[0] * toOut[0] + nn[1] * toOut[1] + nn[2] * toOut[2] < 0) nn = nn.map(x => -x);
      void nz; void out; return nn[2] > 1e-9;
    });
    const faceOf = new Map(); M.f.forEach((face, i) => face.forEach((n, j) => { const m = face[(j + 1) % face.length], key = [n, m].sort().join("|"); (faceOf.get(key) || faceOf.set(key, []).get(key)).push(i); }));
    g.lineCap = g.lineJoin = "round";
    for (const [a, b, flag] of M.e) {
      if (!P[a] || !P[b]) continue;
      const fs = faceOf.get([a, b].sort().join("|")) || [];
      let vis, draw = true;
      if (fs.length) { const fr = fs.map(i => facing[i]); vis = fr.some(Boolean); if (flag === "s") draw = fr.length === 2 && fr[0] !== fr[1]; }
      else if (flag === "z") vis = (P[a].d + P[b].d) / 2 >= 0; else vis = !M.f.length; // đoạn bên trong khối: nét đứt
      if (!draw) continue;
      g.beginPath(); g.setLineDash(vis ? [] : [6, 5]); g.strokeStyle = o.color; g.globalAlpha = vis ? 1 : .75; g.lineWidth = vis ? o.width : Math.max(1, o.width * .7);
      g.moveTo(X(P[a]), Y(P[a])); g.lineTo(X(P[b]), Y(P[b])); g.stroke();
    }
    g.globalAlpha = 1; g.setLineDash([]);
    if (M.sphere) {
      const s = M.sphere, c = tr(s.c), r = s.r * k; g.strokeStyle = o.color; g.lineWidth = o.width;
      g.beginPath(); g.arc(X(c), Y(c), r, 0, Math.PI * 2); g.stroke();
      const eq = []; for (let i = 0; i <= 72; i++) { const a = 2 * Math.PI * i / 72; eq.push(tr([s.c[0] + s.r * Math.cos(a), s.c[1] + s.r * Math.sin(a), s.c[2]])); }
      for (let i = 0; i < 72; i++) { const p = eq[i], q = eq[i + 1]; g.beginPath(); g.setLineDash(p.d + q.d >= 0 ? [] : [6, 5]); g.lineWidth = p.d + q.d >= 0 ? o.width * .8 : Math.max(1, o.width * .6); g.moveTo(X(p), Y(p)); g.lineTo(X(q), Y(q)); g.stroke(); }
      g.setLineDash([]);
    }
    if (o.labels) {
      g.fillStyle = o.color; g.font = "italic 600 17px 'Times New Roman',serif"; g.textAlign = "center"; g.textBaseline = "middle";
      for (const n of names) { if (n.startsWith("_")) continue; const p = P[n], dx = p.x, dy = p.y, L = Math.hypot(dx, dy) || 1; g.beginPath(); g.arc(X(p), Y(p), 2.2, 0, Math.PI * 2); g.fill(); g.fillText(n, X(p) + dx / L * 14, Y(p) + dy / L * 14 + (L < .05 ? -14 : 0)); }
    }
  }
  function normModel(j) { // JSON từ AI -> mô hình
    const v = {}; for (const [n, p] of Object.entries(j.vertices || j.v || {})) if (Array.isArray(p) && p.length >= 2) v[n] = [+p[0] || 0, +p[1] || 0, +(p[2] || 0)];
    const e = (j.edges || j.e || []).filter(x => Array.isArray(x) && v[x[0]] && v[x[1]]).map(x => [x[0], x[1]]);
    const f = (j.faces || j.f || []).filter(x => Array.isArray(x) && x.length >= 3 && x.every(n => v[n]));
    if (!Object.keys(v).length) throw Error("AI chưa trả về đỉnh nào.");
    const M = { v, e, f };
    if (j.sphere && Array.isArray(j.sphere.center)) M.sphere = { c: j.sphere.center.map(Number), r: +j.sphere.radius || 1 };
    return M;
  }
  const AI_3D = `Bạn là giáo viên Toán/Vật lí. Dựng mô hình hình học cho bài dưới đây để vẽ hình minh họa.
Trả về DUY NHẤT một JSON: {"vertices":{"A":[x,y,z],...},"edges":[["A","B"],...],"faces":[["A","B","C"],...],"sphere":{"center":[x,y,z],"radius":r}}
- Trục z hướng lên; đáy nằm trên mặt phẳng z=0; tọa độ đúng tỉ lệ, các số đo khoảng 1–6 đơn vị; tôn trọng giả thiết (vuông góc, trung điểm, đều, bằng nhau...).
- vertices: mọi điểm có tên trong đề (đỉnh, trung điểm, hình chiếu, giao điểm, tâm). Tên đúng như đề (A, B, S, A', M...).
- edges: mọi đoạn cần vẽ: cạnh của khối, đường cao, đoạn nối các điểm đề nhắc tới.
- faces: CHỈ các mặt bao ngoài của khối (đa giác, liệt kê đỉnh theo thứ tự quanh mặt). Hình phẳng thì faces = [] và mọi z = 0.
- sphere chỉ khi có mặt cầu/khối cầu, nếu không thì bỏ.
Không giải thích, không bọc trong \`\`\`.`;
  function open3D(api, initial) {
    const d = document.createElement("dialog"); d.className = "d3";
    const admin = api.isAdmin();
    d.innerHTML = `<form method="dialog"><div class="row d3Head"><b>🧊 Hình không gian 3D</b><select class="d3Pre">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join("")}<option value="ai" hidden>✨ Hình AI dựng</option></select>
        <label class="sm"><input type="checkbox" class="d3Lab" checked> Tên điểm</label><button type="button" class="btn sm d3Z" data-z="1.15">＋</button><button type="button" class="btn sm d3Z" data-z="0.87">－</button><button value="cancel" class="btn sm">✕</button></div>
      <canvas class="d3Cv" width="720" height="460"></canvas>
      <p class="muted sm">Kéo chuột / ngón tay trên hình để xoay. Nét liền là cạnh nhìn thấy, nét đứt là cạnh khuất.</p>
      <div class="d3AI">
        <div class="row wrap"><b class="sm">✨ AI dựng hình</b>${admin ? "" : '<span class="muted sm">· chỉ dùng được khi thầy đăng nhập ADMIN (cần khóa Gemini)</span>'}</div>
        <textarea class="d3Txt" rows="3" placeholder="Dán hoặc sửa đề bài, vd: Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2…"></textarea>
        <div class="row wrap"><button type="button" class="btn sm d3Gen" ${admin ? "" : "disabled"}>✨ Dựng hình từ đề bài</button>
          <label class="btn sm ${admin ? "" : "dis"}">📷 Dựng lại hình từ ảnh vẽ<input type="file" accept="image/*" class="d3Img" hidden ${admin ? "" : "disabled"}></label><span class="sm d3St"></span></div>
      </div>
      <div class="row end"><button value="cancel" class="btn">Đóng</button><button type="button" class="btn primary d3Ins">↧ Chèn vào bảng nháp</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const cv = d.querySelector(".d3Cv"), g = cv.getContext("2d"), pre = d.querySelector(".d3Pre"), lab = d.querySelector(".d3Lab"), st = d.querySelector(".d3St"), txt = d.querySelector(".d3Txt");
    txt.value = initial || "";
    const dpr = window.devicePixelRatio || 1; const CW = 720, CH = 460; cv.width = CW * dpr; cv.height = CH * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let M = PRESETS.chop4.m(), view = { yaw: -0.55, pitch: -1.15, zoom: 1 };
    const opts = () => ({ color: "#1b2a3a", width: 2, labels: lab.checked });
    const draw = () => render3D(g, CW, CH, M, view, opts());
    pre.onchange = () => { if (pre.value !== "ai") { M = PRESETS[pre.value].m(); view.zoom = 1; draw(); } };
    lab.onchange = draw;
    d.querySelectorAll(".d3Z").forEach(b => b.onclick = () => { view.zoom *= +b.dataset.z; draw(); });
    let drag = null;
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch }; };
    cv.onpointermove = e => { if (!drag) return; view.yaw = drag.yaw + (e.clientX - drag.x) * .01; view.pitch = Math.max(-Math.PI, Math.min(0, drag.pitch + (e.clientY - drag.y) * .01)); draw(); };
    cv.onpointerup = cv.onpointercancel = () => { drag = null; };
    cv.onwheel = e => { e.preventDefault(); view.zoom *= e.deltaY < 0 ? 1.08 : .93; draw(); };
    const useAI = async parts => {
      st.textContent = "⏳ AI đang dựng hình… (10–40 giây)"; d.querySelectorAll(".d3Gen").forEach(b => b.disabled = true);
      try {
        const out = await api.ai(parts); const j = JSON.parse((/\{[\s\S]*\}/.exec(out) || ["{}"])[0]);
        M = normModel(j); pre.querySelector('[value="ai"]').hidden = false; pre.value = "ai";
        const flat = Object.values(M.v).every(p => Math.abs(p[2]) < 1e-9); view = flat ? { yaw: 0, pitch: 0, zoom: 1 } : { yaw: -0.55, pitch: -1.15, zoom: 1 };
        draw(); st.textContent = "✅ Đã dựng. Kéo để xoay, kiểm tra lại rồi bấm Chèn.";
      } catch (e) { st.textContent = "⚠️ " + e.message; }
      finally { d.querySelectorAll(".d3Gen").forEach(b => b.disabled = !admin); }
    };
    d.querySelector(".d3Gen").onclick = () => { if (!txt.value.trim()) return st.textContent = "Nhập đề bài trước."; useAI([{ text: AI_3D + "\n\nĐỀ BÀI:\n" + txt.value.trim() }]); };
    d.querySelector(".d3Img").onchange = async e => {
      const file = e.target.files[0]; if (!file) return; e.target.value = "";
      if (file.size > 6e6) return st.textContent = "Ảnh quá lớn (tối đa 6 MB).";
      const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1]); fr.readAsDataURL(file); });
      useAI([{ text: AI_3D + "\n\nHãy đọc hình vẽ trong ảnh (và đề nếu có trong ảnh) rồi dựng lại đúng hình đó." + (txt.value.trim() ? "\nĐề kèm theo:\n" + txt.value.trim() : "") }, { inline_data: { mime_type: file.type || "image/png", data: b64 } }]);
    };
    d.querySelector(".d3Ins").onclick = () => {
      const off = document.createElement("canvas"); off.width = CW; off.height = CH; const og = off.getContext("2d");
      render3D(og, CW, CH, M, view, { ...opts(), color: api.color(), width: Math.max(1.6, api.width() * .7) });
      api.stamp(off); d.close();
    };
    draw();
  }

  /* ================= gắn vào bảng nháp ================= */
  function attach(api) {
    const { box, cv } = api;
    const bar = document.createElement("div"); bar.className = "dRail";
    bar.innerHTML = `<button type="button" data-k="pen" class="on" title="Bút vẽ tay">✏️</button>
      <span class="dGroup"><button type="button" data-k="shapes" title="Hình phẳng 2D">📐</button><div class="dMenu" hidden><b>Hình phẳng 2D</b>${SHAPES.map(([t, ic, n]) => `<button type="button" data-s="${t}"><span>${ic}</span>${n}</button>`).join("")}<label class="sm"><input type="checkbox" class="dDash"> Nét đứt</label></div></span>
      <button type="button" data-k="3d" title="Hình không gian 3D">🧊</button>
      <button type="button" data-k="calc" title="Máy tính bỏ túi">🧮</button>`;
    box.querySelector('.dPane[data-p="ve"]').prepend(bar);
    const menu = bar.querySelector(".dMenu"), dash = bar.querySelector(".dDash");
    const setOn = k => bar.querySelectorAll("[data-k]").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    let shape = null, start = null, snap = null;
    api.setTool(null);
    bar.onclick = e => {
      const b = e.target.closest("[data-k],[data-s]"); if (!b) return;
      if (b.dataset.s) {
        shape = b.dataset.s; menu.hidden = true; setOn("shapes"); bar.querySelector('[data-k="shapes"]').title = "Đang vẽ: " + b.textContent;
        bar.querySelector('[data-k="shapes"]').textContent = b.querySelector("span").textContent;
        api.setTool(tool); return;
      }
      const k = b.dataset.k;
      if (k === "pen") { shape = null; menu.hidden = true; setOn("pen"); bar.querySelector('[data-k="shapes"]').textContent = "📐"; api.setTool(null); }
      if (k === "shapes") { menu.hidden = !menu.hidden; }
      if (k === "3d") { menu.hidden = true; open3D(api, api.stemText()); }
      if (k === "calc") { menu.hidden = true; calculator(box, api); }
    };
    const tool = {
      down(p) {
        if (shape === "text" || shape === "point") {
          const t = prompt(shape === "text" ? "Nhập chữ / kí hiệu (vd: F, v₀, α = 30°):" : "Tên điểm (vd: A, M):", ""); if (t === null) return false;
          api.pushUndo(); const g = api.ctx; g.save(); g.globalCompositeOperation = "source-over"; g.fillStyle = api.color();
          if (shape === "point") { g.beginPath(); g.arc(p.x, p.y, 3 + api.width() / 3, 0, Math.PI * 2); g.fill(); g.font = "italic 600 18px 'Times New Roman',serif"; g.fillText(t, p.x + 7, p.y - 7); }
          else { g.font = `${14 + api.width() * 2}px 'Times New Roman',serif`; g.fillText(t, p.x, p.y); }
          g.restore(); api.save(); return false;
        }
        api.pushUndo(); start = p; snap = api.ctx.getImageData(0, 0, cv.width, cv.height); return true;
      },
      move(p, ev) {
        if (!start) return; let q = p;
        if (ev && ev.shiftKey && (shape === "line" || shape === "arrow")) { const a = Math.atan2(p.y - start.y, p.x - start.x), r = Math.hypot(p.x - start.x, p.y - start.y), s = Math.round(a / (Math.PI / 12)) * Math.PI / 12; q = { x: start.x + r * Math.cos(s), y: start.y + r * Math.sin(s) }; }
        api.ctx.putImageData(snap, 0, 0); drawShape(api.ctx, shape, start, q, { color: api.color(), width: api.width(), dash: dash.checked }); tool.lastQ = q;
      },
      up() { if (!start) return; start = null; snap = null; api.save(); }
    };
    document.addEventListener("click", e => { if (!menu.hidden && !bar.contains(e.target)) menu.hidden = true; });
  }

  window.LHMTools = { attach, evaluate, render3D, PRESETS };
})();
