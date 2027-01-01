/* hinh3d.js — hình không gian xoay được (ADMIN): hình lưu bằng tọa độ 3D, trang tự chiếu song song, tự tính nét khuất theo góc nhìn rồi xuất TikZ thuần.
   Dữ liệu 3D nằm trong một dòng chú thích "% 3D: {…} @góc ngang,góc cao" của khối tikzpicture nên lần sau vẫn xoay lại được.
   Cảnh: { diem: {A:[x,y,z], M:{tren:["S","A"],t:0.4}, G:{tam:["S","A","B"],w:[1,1,1]}, N:{cat:["A","B","C","D"]}, H:{chieu:"S",len:["A","B","C"]}},
           mat: [["S","A","B"],…], doan: [["M","N","xet"],…], nen: [["M","N","P"],…], vuong: [["S","H","A"],…], kt: [["ss","M","N","A","B"],…], so: [["S","A","5"],["A","B","a\\sqrt{2}"],…] (số đo ghi cạnh đoạn, viết bằng TeX),
           net: {"M|S":"lien","A|B":"dut"} } — nét Thầy chỉnh tay cho từng đoạn nối hai điểm kề nhau, giữ nguyên khi xoay; đoạn không có ở đây thì tự tính */
(global => {
  "use strict";
  const E = 1e-6, sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.sqrt(dot(a, a)), unit = a => { const l = len(a) || 1; return a.map(x => x / l); };
  const isP = a => Array.isArray(a) && a.length === 3 && a.every(x => typeof x === "number" && isFinite(x)), arr = a => Array.isArray(a) ? a : [];

  // tính tọa độ mọi điểm; ném lỗi bằng tiếng Việt để gửi lại cho AI sửa
  function points(sc) {
    const D = sc?.diem || {}, P = {}, going = new Set();
    const get = n => {
      if (P[n]) return P[n]; const d = D[n]; if (!d) throw Error(`điểm ${n} chưa khai báo`); if (going.has(n)) throw Error(`điểm ${n} khai báo vòng`); going.add(n); let p;
      if (isP(d)) p = d; else if (d.tren) { const [a, b] = d.tren.map(get); p = add(a, sub(b, a), +d.t); }
      else if (d.tam) { const q = d.tam.map(get), w = d.w || q.map(() => 1), s = w.reduce((x, y) => x + y, 0); p = [0, 1, 2].map(i => q.reduce((x, y, k) => x + y[i] * w[k], 0) / s); }
      else if (d.cat) { const [a, b, c, e] = d.cat.map(get), u = sub(b, a), v = sub(e, c), n2 = cross(u, v), k = dot(n2, n2); if (k < E * dot(u, u) * dot(v, v)) throw Error(`${n}: hai đường ${d.cat.slice(0, 2).join("")} và ${d.cat.slice(2).join("")} song song, không cắt nhau`); const w = sub(c, a); if (Math.abs(dot(w, n2)) / Math.sqrt(k) > 1e-3 * (len(u) + len(v))) throw Error(`${n}: hai đường ${d.cat.slice(0, 2).join("")} và ${d.cat.slice(2).join("")} chéo nhau, không cắt nhau`); p = add(a, u, dot(cross(w, v), n2) / k); }
      else if (d.chieu) { const s = get(d.chieu), q = arr(d.len).map(get); if (q.length === 2) { const u = sub(q[1], q[0]); p = add(q[0], u, dot(sub(s, q[0]), u) / dot(u, u)); } else if (q.length >= 3) { const m = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); p = add(s, m, -dot(sub(s, q[0]), m)); } }
      else if (d.mp) { const [a, b, c, e, g] = d.mp.map(get), m = cross(sub(e, c), sub(g, c)), u = sub(b, a), k = dot(u, m); if (Math.abs(k) < E) throw Error(`${n}: đường thẳng song song với mặt phẳng`); p = add(a, u, dot(sub(c, a), m) / k); }
      if (!isP(p)) throw Error(`điểm ${n} khai báo sai`); return P[n] = p;
    };
    Object.keys(D).forEach(get); return P;
  }
  const KIEU = ["phu", "xet", "vuong", "ketqua"], gon = sc => Object.fromEntries(["diem", "mat", "doan", "nen", "vuong", "so"].filter(k => sc[k] && (k === "diem" || sc[k].length)).map(k => [k, sc[k]]).concat(Object.keys(sc.net || {}).length ? [["net", sc.net]] : []));
  const HANG = ["canh", "phu", "vuong", "xet", "ketqua"]; // thứ tự ưu tiên khi hai đoạn trùng nhau
  const KT = { ss: "song song", vg: "vuông góc", tl: "tỉ lệ", th: "thẳng hàng", vm: "vuông góc với mặt phẳng", sm: "song song với mặt phẳng" };
  const soOk = t => { if (typeof t !== "string" || !t.trim() || t.length > 30 || /[^\w\s\\{}.,^+\-*/()=]|\\(?!(?:d?frac|sqrt|cdot|circ|pi|alpha|beta|varphi|[,;])(?![a-zA-Z]))/.test(t)) return false; let d = 0; for (const c of t) { if (c === "{") d++; else if (c === "}" && --d < 0) return false; } return !d; };
  const soChu = t => { t = t.replace(/\{,\}/g, ","); for (let i = 0; i < 3; i++) t = t.replace(/\\d?frac\s*(?:\{([^{}]*)\}|(\w))\s*(?:\{([^{}]*)\}|(\w))/g, (m, a, b, c, d) => `${a ?? b}/${c ?? d}`).replace(/\\sqrt\s*(?:\{([^{}]*)\}|(\w))/g, (m, a, b) => "√" + (a ?? b)); return t.replace(/\^\{?\\circ\}?/g, "°").replace(/\^\{?2\}?/g, "²").replace(/\^\{?3\}?/g, "³").replace(/\\cdot/g, "·").replace(/\\varphi/g, "φ").replace(/\\pi/g, "π").replace(/\\alpha/g, "α").replace(/\\beta/g, "β").replace(/\\[,;]|[{}\\]/g, ""); }; // TeX → chữ thường để hiện trong khung xoay và đo bề rộng
  const veDoan = sc => { const P = points(sc), D = arr(sc.mat).flatMap(f => f.map((n, i) => [n, f[(i + 1) % f.length]])).concat(arr(sc.doan)); return (a, b) => D.some(([u, v]) => [a, b].every(n => { const w = sub(P[v], P[u]), x = sub(P[n], P[u]), t = dot(x, w) / dot(w, w); return t > -1e-4 && t < 1.0001 && len(cross(x, w)) < 1e-4 * dot(w, w); })); }; // đoạn ab có nằm trên một nét đã vẽ không
  const check = sc => { try { return soat(sc); } catch { return ["dữ liệu sai mẫu"]; } }; // trả mảng lỗi; rỗng là đạt
  function soat(sc) {
    const la = Object.keys(sc.diem || {}).filter(n => !/^[A-Za-z]\d{0,2}'{0,2}$/.test(n)); if (la.length) return [`tên điểm không hợp lệ: ${la.join(", ").slice(0, 60)}`];
    let P; try { P = points(sc); } catch (e) { return [e.message]; } const er = [], F = arr(sc.mat), names = Object.keys(P), R = Math.max(...names.map(n => len(sub(P[n], P[names[0]])))) || 1;
    if (names.length < 4 || names.length > 30) er.push("số điểm phải từ 4 đến 30"); if (F.length < 3) er.push("thiếu danh sách mặt của khối");
    const use = l => l.every(n => P[n] || (er.push(`điểm ${n} chưa khai báo`), false));
    for (const f of F) { if (arr(f).length < 3) { er.push("mặt phải có ít nhất 3 đỉnh"); continue; } if (!use(f)) continue; const q = f.map(n => P[n]), m = normal(q); if (len(m) < E) er.push(`mặt ${f.join("")} suy biến`); else if (q.some(p => Math.abs(dot(sub(p, q[0]), unit(m))) > .01 * R)) er.push(`các đỉnh của mặt ${f.join("")} không đồng phẳng`); }
    for (const s of arr(sc.doan)) { use(s.slice(0, 2)); if (s.length > 2 && !KIEU.includes(s[2])) er.push(`kiểu đoạn "${s[2]}" không có`); } for (const k in sc.net || {}) { use(k.split("|")); if (!/^(lien|dut)$/.test(sc.net[k])) er.push("kiểu nét sai"); } for (const s of arr(sc.nen)) use(s); for (const s of arr(sc.vuong)) if (s.length !== 3) er.push("góc vuông phải có 3 điểm"); else if (use(s) && Math.abs(dot(unit(sub(P[s[0]], P[s[1]])), unit(sub(P[s[2]], P[s[1]])))) > .02) er.push(`góc ${s.join("")} không vuông`);
    for (const s of arr(sc.so)) if (!Array.isArray(s) || s.length !== 3 || !soOk(s[2])) er.push("số đo ghi sai mẫu"); else if (use(s.slice(0, 2)) && s[0] === s[1]) er.push("số đo phải ghi trên một đoạn");
    for (const k of arr(sc.kt)) { const [t, ...a] = k, n = a.filter(x => typeof x === "string"); if (!KT[t] || !use(n)) continue; const p = n.map(x => P[x]), d = (i, j) => sub(p[j], p[i]); let ok = true;
      if (t === "ss") ok = len(cross(unit(d(0, 1)), unit(d(2, 3)))) < .02; else if (t === "vg") ok = Math.abs(dot(unit(d(0, 1)), unit(d(2, 3)))) < .02; else if (t === "tl") ok = Math.abs(len(d(0, 1)) / len(d(2, 3)) - a[4]) < .02 * Math.max(1, a[4]);
      else if (t === "th") ok = p.slice(2).every(x => len(cross(unit(d(0, 1)), sub(x, p[0]))) < .02 * R); else { const m = unit(cross(d(2, 3), d(2, 4))), c = Math.abs(dot(unit(d(0, 1)), m)); ok = t === "vm" ? c > .999 : c < .02; }
      if (!ok) er.push(t === "th" ? `chưa đúng: ${n.join(", ")} phải thẳng hàng` : t === "vm" || t === "sm" ? `chưa đúng: ${n[0] + n[1]} phải ${KT[t]} (${n.slice(2).join("")})` : t === "tl" ? `chưa đúng: ${n[0] + n[1]}/${n[2] + n[3]} phải bằng ${a[4]}` : `chưa đúng: ${n[0] + n[1]} và ${n[2] + n[3]} phải ${KT[t]}`); }
    return [...new Set(er)];
  }
  function normal(q) { let m = [0, 0, 0]; for (let i = 0; i < q.length; i++) m = add(m, cross(sub(q[i], q[0]), sub(q[(i + 1) % q.length], q[0]))); return m; }

  /* ---------- chiếu + nét khuất ---------- */
  const proj = (p, az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180, r = p[0] * Math.cos(a) + p[1] * Math.sin(a); return [-p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2] * Math.cos(e) - r * Math.sin(e), r * Math.cos(e) + p[2] * Math.sin(e)]; }; // [ngang, dọc, gần mắt]
  function inside(x, y, q) { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; }
  const khoa = (a, b) => [a, b].sort().join("|");
  // cảnh tại một góc nhìn: điểm đã chiếu, các đoạn đã tách nét thấy / nét khuất
  function frame(sc, az, el, P = points(sc)) {
    const V = {}; for (const n in P) V[n] = proj(P[n], az, el); const R = Math.max(...Object.values(V).flatMap(a => Object.values(V).map(b => len(sub(a, b))))) || 1;
    const F = arr(sc.mat).map(f => { const q = f.map(n => V[n]); return { q, m: unit(normal(q)) }; }).filter(f => Math.abs(f.m[2]) > 1e-4), key = khoa, S = new Map(), net = sc.net || {}, doan = [];
    for (const f of arr(sc.mat)) f.forEach((n, i) => { const b = f[(i + 1) % f.length]; S.set(key(n, b), [n, b, "canh"]); }); for (const [a, b, k] of arr(sc.doan)) S.set(key(a, b), [a, b, k || "phu"]);
    const segs = [];
    for (const [a, b, k] of S.values()) {
      const p = V[a], q = V[b], d = sub(q, p), ts = [0, 1], W = sub(P[b], P[a]), w2 = dot(W, W), moc = Object.keys(P).map(n => [dot(sub(P[n], P[a]), W) / w2, n]).filter(([t, n]) => n === a || n === b || t > 1e-4 && t < 1 - 1e-4 && len(cross(sub(P[n], P[a]), W)) < 1e-5 * R * R).sort((u, v) => u[0] - v[0]); // moc: các điểm có tên nằm trên đoạn
      ts.push(...moc.map(u => u[0]));
      for (const f of F) { const dm = dot(d, f.m); if (Math.abs(dm) > 1e-9) ts.push(dot(sub(f.q[0], p), f.m) / dm);
        f.q.forEach((u, i) => { const w = f.q[(i + 1) % f.q.length], ex = w[0] - u[0], ey = w[1] - u[1], k2 = d[0] * ey - d[1] * ex; if (Math.abs(k2) > 1e-9) ts.push(((u[0] - p[0]) * ey - (u[1] - p[1]) * ex) / k2); }); }
      const de = [...S.values()].filter(x => HANG.indexOf(x[2]) > HANG.indexOf(k) && [x[0], x[1]].every(n => len(cross(sub(P[n], P[a]), sub(P[b], P[a]))) < 1e-5 * R * R)).map(x => [x[0], x[1]].map(n => dot(sub(P[n], P[a]), sub(P[b], P[a])) / dot(d, d)).sort((u, v) => u - v)); ts.push(...de.flat()); // đoạn trùng nét quan trọng hơn: nhường chỗ đó
      const T = ts.filter(t => t >= 0 && t <= 1).sort((x, y) => x - y); let cur = null;
      for (let i = 0; i + 1 < T.length; i++) { if (T[i + 1] - T[i] < 1e-5) continue; const tm = (T[i] + T[i + 1]) / 2; if (de.some(([u, v]) => tm > u && tm < v)) { cur = null; continue; } const c = add(p, d, (T[i] + T[i + 1]) / 2);
        const im = moc.findIndex(u => u[0] > tm), nk = im > 0 ? key(moc[im - 1][1], moc[im][1]) : "", tay = net[nk]; if (nk && doan[doan.length - 1]?.nk !== nk) doan.push({ nk, p: add(p, d, moc[im - 1][0]), q: add(p, d, moc[im][0]) });
        const hid = tay ? tay === "dut" : F.some(f => (f.q[0][2] - (f.m[0] * (c[0] - f.q[0][0]) + f.m[1] * (c[1] - f.q[0][1])) / f.m[2]) - c[2] > 1e-4 * R && inside(c[0], c[1], f.q));
        if (cur && cur.hid === hid) cur.t1 = T[i + 1]; else segs.push(cur = { a, b, k, hid, t0: cur ? cur.t1 : T[i] < 1e-5 ? 0 : T[i], t1: T[i + 1] }); }
      if (cur && cur.t1 > 1 - 1e-5) cur.t1 = 1;
    }
    for (const s of segs) { const p = V[s.a], d = sub(V[s.b], p); s.p = add(p, d, s.t0); s.q = add(p, d, s.t1); }
    const m = .05 * R, vu = arr(sc.vuong).map(([a, o, b]) => { const O = P[o], u = add(O, unit(sub(P[a], O)), m), v = add(O, unit(sub(P[b], O)), m), w = add(u, sub(v, O)); return [u, w, v].map(x => proj(x, az, el)); });
    return { V, segs, R, vu, doan, nen: arr(sc.nen).map(f => f.map(n => V[n])) };
  }
  const dSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0; return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  const DIR = [["right", 1, 0], ["above right", .75, .75], ["above", 0, 1], ["above left", -.75, .75], ["left", -1, 0], ["below left", -.75, -.75], ["below", 0, -1], ["below right", .75, -.75]];
  function labels(fr, r) { // đặt nhãn vào phía trống nhất quanh điểm; r: khoảng cách nhãn theo đơn vị hình
    const N = Object.keys(fr.V), cx = N.reduce((s, n) => s + fr.V[n][0], 0) / N.length, cy = N.reduce((s, n) => s + fr.V[n][1], 0) / N.length, out = {};
    for (const n of N) { const [x, y] = fr.V[n], ox = x - cx, oy = y - cy, ol = Math.hypot(ox, oy) || 1; let best = -9;
      for (const d of DIR) { const X = x + d[1] * r, Y = y + d[2] * r; let m = r * .9; for (const s of fr.segs) m = Math.min(m, dSeg(X, Y, s.p, s.q)); for (const k of N) if (k !== n) m = Math.min(m, .7 * Math.hypot(X - fr.V[k][0], Y - fr.V[k][1])); const v = m / r + .15 * (d[1] * ox + d[2] * oy) / ol; if (v > best + 1e-9) { best = v; out[n] = d; } } }
    return out;
  }
  // chỗ ghi số đo: cạnh đoạn, gần giữa, xa nét, điểm và nhãn đỉnh nhất; r như ở labels
  function soDo(sc, fr, L, r) {
    const N = Object.keys(fr.V), nh = N.map(n => [fr.V[n][0] + L[n][1] * r, fr.V[n][1] + L[n][2] * r]), xong = [];
    for (const [a, b, t] of arr(sc.so)) { const p = fr.V[a], q = fr.V[b], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), w = soChu(t).length * .27 * r; if (l < r) continue; const nx = -dy / l, ny = dx / l; let top = -9, o = null; // l quá ngắn: nhìn dọc theo đoạn, bỏ số
      for (const s of [.5, .42, .58, .34, .66, .26, .74]) for (const k of [1, -1]) for (const g of [1, 1.35]) { const h = g * (.42 * r + w * Math.abs(nx) + .3 * r * Math.abs(ny)), X = p[0] + s * dx + k * nx * h, Y = p[1] + s * dy + k * ny * h; let m = .9 * r;
        for (const u of [-w, -w / 2, 0, w / 2, w]) for (const v of [-.3 * r, .3 * r]) { for (const e of fr.segs) m = Math.min(m, 1.6 * dSeg(X + u, Y + v, e.p, e.q)); }
        for (const u of [-w, 0, w]) { for (const [x, y] of nh) m = Math.min(m, .8 * Math.hypot(X + u - x, Y - y) - .15 * r); for (const z of xong) m = Math.min(m, .8 * Math.hypot(X + u - z.x, Y - z.y) - .5 * z.w); for (const g3 of fr.vu) for (const e of g3) m = Math.min(m, Math.hypot(X + u - e[0], Y - e[1])); }
        const v = m / r - .5 * Math.abs(s - .5) - .15 * (g - 1); if (v > top + 1e-9) { top = v; o = { x: X, y: Y, w, t, a, b }; } }
      if (o) { o.ho = top; xong.push(o); } }
    return xong;
  }
  // góc nhìn đẹp: các điểm và cạnh tách rời nhau, ít nét khuất, nhìn hơi từ trên xuống
  function best(sc) {
    const P = points(sc), N = Object.keys(P); let top = -1e9, g = [20, 18];
    for (const el of [14, 18, 23]) for (let az = 0; az < 360; az += 6) { const f = frame(sc, az, el, P); let m = 1; 
      for (let i = 0; i < N.length; i++) { const [x, y] = f.V[N[i]]; for (let j = 0; j < i; j++) m = Math.min(m, Math.hypot(x - f.V[N[j]][0], y - f.V[N[j]][1]) / f.R / .18);
        for (const s of f.segs) { const a = f.V[s.a], b = f.V[s.b], on = len(cross(sub(P[s.b], P[s.a]), sub(P[N[i]], P[s.a]))) < 1e-4 * f.R * f.R; if (!on) m = Math.min(m, dSeg(x, y, a, b) / f.R / .07); } }
      const hid = f.segs.reduce((s, k) => s + (k.hid ? (k.k === "canh" ? .12 : .06) * (k.t1 - k.t0) : 0), 0), v = 2 * Math.min(1, m) - hid; if (v > top + 1e-9) { top = v; g = [az, el]; } }
    return g;
  }

  /* ---------- xuất TikZ ---------- */
  const COL = { canh: ["", "#111"], phu: ["", "#111"], xet: ["blue!80!black", "#0000cc"], vuong: ["violet", "#800080"], ketqua: ["red!85!black,very thick", "#d90000"] }, r2 = x => String(+x.toFixed(3)).replace(/^-0$/, "0"), tenTex = n => n.replace(/_?(\d+)/, "_{$1}");
  const ten = n => n.replace(/'/g, "p").replace(/[^A-Za-z0-9]/g, "");
  function tikz(sc, az, el) {
    const fr = frame(sc, az, el), X = Object.values(fr.V), x0 = Math.min(...X.map(p => p[0])), x1 = Math.max(...X.map(p => p[0])), y0 = Math.min(...X.map(p => p[1])), y1 = Math.max(...X.map(p => p[1])), k = Math.min(6.5 / (x1 - x0 || 1), 6 / (y1 - y0 || 1)), c = p => `(${r2((p[0] - x0) * k)},${r2((p[1] - y0) * k)})`, L = labels(fr, .33 / k), o = [];
    o.push("\\begin{tikzpicture}[font=\\small,line cap=round,line join=round,thick]", `% 3D: ${JSON.stringify(gon(sc))} @${Math.round(az)},${Math.round(el)}`);
    for (const n in fr.V) o.push(`\\coordinate (${ten(n)}) at ${c(fr.V[n])};`);
    for (const f of arr(sc.nen)) o.push(`\\fill[cyan!10] ${f.map(n => `(${ten(n)})`).join("--")}--cycle;`);
    const G = new Map(); for (const s of [...fr.segs].sort((a, b) => b.hid - a.hid || (a.k !== "canh") - (b.k !== "canh"))) { const st = [s.hid ? "dashed" : "", COL[s.k]?.[0] || (s.hid ? "gray" : "")].filter(Boolean).join(","); G.set(st, [...(G.get(st) || []), `${s.t0 ? c(s.p) : `(${ten(s.a)})`}--${s.t1 < 1 ? c(s.q) : `(${ten(s.b)})`}`]); }
    for (const [st, l] of G) o.push(`\\draw${st ? `[${st}]` : ""} ${l.join(" ")};`);
    for (const v of fr.vu) o.push(`\\draw[thin] ${v.map(c).join("--")};`);
    o.push(`\\foreach \\P in {${Object.keys(fr.V).map(ten).join(",")}} \\fill (\\P) circle (1.5pt);`);
    for (const n in fr.V) o.push(`\\node[${L[n][0]}] at (${ten(n)}) {$${tenTex(n)}$};`);
    for (const z of soDo(sc, fr, L, .33 / k)) o.push(`\\node at ${c([z.x, z.y])} {$${z.t}$};`);
    o.push("\\end{tikzpicture}"); return o.join("\n");
  }
  // đọc lại dữ liệu 3D từ mã TikZ
  const RE = /%[ \t]*3D:[ \t]*(\{[^\n]*\})[ \t]*@(-?[\d.]+),(-?[\d.]+)/;
  const read = code => { const m = RE.exec(code); if (!m) return null; try { const sc = JSON.parse(m[1]); return check({ ...sc, kt: [] }).length ? null : { sc, az: +m[2], el: +m[3] }; } catch { return null; } };

  /* ---------- khung xoay bằng SVG ---------- */
  function mount(box, sc0, ang, onChange) {
    const sc = { ...sc0, net: { ...sc0.net }, so: arr(sc0.so).map(x => [...x]) };
    const P = points(sc), all = Object.values(P), C = [0, 1, 2].map(i => (Math.min(...all.map(p => p[i])) + Math.max(...all.map(p => p[i]))) / 2), Rm = Math.max(...all.map(p => len(sub(p, C)))) || 1, W = 460, H = 360, K = (H / 2 - 24) / Rm; let [az, el] = ang || best(sc), t0;
    box.innerHTML = `<div class="h3d"><svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="Hình không gian, kéo để xoay"></svg><div class="row wrap"><span class="muted sm">Kéo hình để xoay, mã TikZ tự viết lại theo góc mới</span><button type="button" class="btn sm" data-x="-10,0" aria-label="Xoay trái">◀</button><button type="button" class="btn sm" data-x="10,0" aria-label="Xoay phải">▶</button><button type="button" class="btn sm" data-x="0,5" aria-label="Nhìn từ trên">▲</button><button type="button" class="btn sm" data-x="0,-5" aria-label="Nhìn từ dưới">▼</button><button type="button" class="btn sm" data-x="dep">✨ Góc đẹp</button></div><div class="row wrap h3dNet"></div></div>`;
    const nb = box.querySelector(".h3dNet"), tenD = k => (k.endsWith("|S") ? "S|" + k.slice(0, -2) : k).replace("|", ""); let chon = "", fr0; const soCua = k => sc.so.find(x => khoa(x[0], x[1]) === k);
    const bang = () => { const N = sc.net, ks = Object.keys(N), v = N[chon] || ""; nb.innerHTML = (chon ? `<b class="sm">Đoạn ${esc(tenD(chon))}:</b>${[["", "Tự động"], ["lien", "Nét liền"], ["dut", "Nét đứt"]].map(([k, t]) => `<button type="button" class="btn sm${v === k ? " primary" : ""}" data-n="${k}" aria-pressed="${v === k}">${t}</button>`).join("")}` + `<label class="sm">Số đo: <input class="h3dSo" type="text" maxlength="30" size="7" placeholder="trống" value="${esc(soCua(chon)?.[2] || "")}" aria-label="Số đo ghi trên đoạn ${esc(tenD(chon))}"></label>` : '<span class="muted sm">Nét liền, nét đứt tự đổi theo góc nhìn. Bấm vào một đoạn để tự chọn nét, ghi hoặc sửa số đo.</span>') + (ks.length ? `<span class="muted sm">Đã chỉnh tay, giữ nguyên khi xoay: ${esc(ks.map(k => `${tenD(k)} ${N[k] === "dut" ? "đứt" : "liền"}`).join(", "))}</span><button type="button" class="btn sm" data-n="het">↺ Trả tất cả về tự động</button>` : "") + (sc.so.length ? `<span class="muted sm">Số đo: ${esc(sc.so.map(x => `${x[0]}${x[1]} = ${soChu(x[2])}`).join(", "))}</span><button type="button" class="btn sm" data-n="boso">✕ Bỏ hết số đo</button>` : ""); };
    const svg = box.querySelector("svg"), esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    const draw = () => { const fr = fr0 = frame(sc, az, el, P), o = proj(C, az, el), c = p => `${(W / 2 + (p[0] - o[0]) * K).toFixed(1)},${(H / 2 - (p[1] - o[1]) * K).toFixed(1)}`, L = labels(fr, 15 / K); let h = ""; const cd = fr.doan.find(x => x.nk === chon);
      if (cd) { const [a, b] = [c(cd.p).split(","), c(cd.q).split(",")]; h += `<line class="chon" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#ffd54a" stroke-width="10" stroke-linecap="round"/>`; }
      for (const f of fr.nen) h += `<polygon points="${f.map(c).join(" ")}" fill="#e5fbff"/>`;
      for (const s of [...fr.segs].sort((a, b) => b.hid - a.hid)) { const [a, b] = [c(s.p).split(","), c(s.q).split(",")], k = COL[s.k] || COL.phu; h += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${s.hid && !k[0] ? "#808080" : k[1]}" stroke-width="${s.k === "ketqua" ? 2.4 : 1.6}"${s.hid ? ' stroke-dasharray="5 4"' : ""}/>`; }
      for (const v of fr.vu) h += `<polyline points="${v.map(c).join(" ")}" fill="none" stroke="#111"/>`;
      for (const n in fr.V) { const [x, y] = c(fr.V[n]).split(",").map(Number), d = L[n], m = /^([^\d_]+)_?(\d*)$/.exec(n) || [0, n, ""]; h += `<circle cx="${x}" cy="${y}" r="2.6"/><text x="${x + d[1] * 15}" y="${y - d[2] * 15 + 5}" text-anchor="middle">${esc(m[1].replace(/'/g, "′"))}${m[2] ? `<tspan dy="4" font-size="11">${m[2]}</tspan>` : ""}</text>`; }
      for (const z of soDo(sc, fr, L, 15 / K)) { const [x, y] = c([z.x, z.y]).split(",").map(Number); h += `<text class="so" x="${x}" y="${y + 5}" text-anchor="middle" font-size="15">${esc(soChu(z.t))}</text>`; }
      svg.innerHTML = h; };
    const done = () => { clearTimeout(t0); t0 = setTimeout(() => onChange(tikz(sc, az, el)), 120); }, turn = (a, b) => { az = (az + a + 360) % 360; el = Math.max(-80, Math.min(85, el + b)); draw(); };
    const bam = e => { // bấm không kéo: chọn đoạn gần nhất trong 14 điểm ảnh
      const b = svg.getBoundingClientRect(), k = b.width / W * K, o = proj(C, az, el), x = (e.clientX - b.left - b.width / 2) / k + o[0], y = -(e.clientY - b.top - b.height / 2) / k + o[1]; let m = 14 / k; chon = ""; for (const s of fr0.doan) { const t = dSeg(x, y, s.p, s.q); if (t < m) { m = t; chon = s.nk; } } draw(); bang(); };
    let drag = null, di = 0; svg.onpointerdown = e => { drag = [e.clientX, e.clientY]; di = 0; svg.setPointerCapture(e.pointerId); e.preventDefault(); svg.focus(); }; svg.onpointermove = e => { if (!drag) return; di += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); if (di < 5) { drag = [e.clientX, e.clientY]; return; } turn(-(e.clientX - drag[0]) * .5, (e.clientY - drag[1]) * .4); drag = [e.clientX, e.clientY]; }; svg.onpointerup = e => { if (!drag) return; drag = null; if (di < 5) bam(e); else done(); }; svg.onpointercancel = () => { if (drag) { drag = null; done(); } };
    svg.onkeydown = e => { const k = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key]; if (k) { e.preventDefault(); turn(...k); done(); } };
    box.onclick = e => { const n = e.target.closest("button[data-n]")?.dataset.n; if (n != null) { e.preventDefault(); if (n === "boso") sc.so = []; else if (n === "het") sc.net = {}; else if (n) sc.net[chon] = n; else delete sc.net[chon]; draw(); bang(); return done(); } const x = e.target.closest("button[data-x]")?.dataset.x; if (!x) return; e.preventDefault(); if (x === "dep") { [az, el] = best(sc); draw(); } else turn(...x.split(",").map(Number)); done(); };
    nb.onkeydown = e => { if (e.key === "Enter" && e.target.matches(".h3dSo")) { e.preventDefault(); e.stopPropagation(); e.target.blur(); } };
    nb.onchange = e => { if (!e.target.matches(".h3dSo") || !chon) return; const t = e.target.value.trim().replace(/^\$|\$$/g, ""), i = sc.so.findIndex(x => khoa(x[0], x[1]) === chon); if (t && !soOk(t)) { e.target.setCustomValidity("Ghi số hoặc công thức ngắn, ví dụ 5, 2a, a\\sqrt{2}"); e.target.reportValidity(); return; } if (i >= 0) sc.so.splice(i, 1); if (t) sc.so.push([...chon.split("|"), t]); draw(); bang(); done(); };
    bang(); draw(); return tikz(sc, az, el);
  }
  const IS = /hình\s+chóp|tứ\s+diện|lăng\s+trụ|hình\s+hộp|lập\s+phương|chóp\s+cụt|khối\s+chóp|S\s*\.\s*ABC/i, CONG = /hình\s+(nón|trụ|cầu)|mặt\s+(nón|trụ|cầu)|khối\s+(nón|trụ|cầu)/i; // mặt cong chưa dựng được
  // đề ngắn không ghi tên khối: "SA ⊥ (ABC)", "giao tuyến của (ABM) và (ACD)", "ABC.A'B'C'", "không đồng phẳng"
  const DI = "[A-Z](?:_?\\{?\\d\\}?|'{1,2}|\\^?\\{?\\\\prime\\}?)?", MP = `\\(\\s*(?![IVX]+\\s*\\))(?:${DI}){3,}\\s*(?:\\\\right)?\\)`;
  const IS2 = new RegExp(`(?:\\\\perp|\\\\parallel|\\\\subset|\\\\cap|\\\\in|//|⊥|[Mm]ặt phẳng|[Mm]p|(?:với|đến|tới|của|bởi|và|giữa)(?![\\p{L}]))[\\s$]*(?:\\\\left)?${MP}|(?:${DI}){3,}\\s*\\.\\s*(?:${DI}){3,}|(?:không|chẳng) đồng phẳng`, "u");
  // mã TikZ phẳng vẽ khối: hai nét liền cắt nhau ở chỗ không có điểm thì một nét phải là nét khuất. Trả cặp đoạn đầu tiên gặp, ví dụ ["AC","SB"]
  function giao(code) {
    const C = {}, L = [], so = t => { const m = /^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/.exec(t); return m && [+m[1], +m[2]]; }; code = code.replace(/%[^\n]*/g, "");
    for (const m of code.matchAll(/\\coordinate\s*(?:\[[^\]]*\])?\s*\(([^()]+)\)\s*at\s*\(([^()]+)\)/g)) { const p = so(m[2]); if (p) C[m[1].trim()] = p; }
    for (const m of code.matchAll(/\\draw\s*(?:\[([^\]]*)\])?([^;]*);/g)) { if (/dash|dotted|->|<-|thin/.test(m[1] || "")) continue; let truoc = null, dau = null;
      for (const t of m[2].replace(/node\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/g, "").matchAll(/(--)?\s*(?:\(([^()]+)\)|cycle)/g)) { const n = t[2] == null ? dau : t[2].trim(), p = n && C[n]; if (t[1] && truoc && p) L.push([truoc, n]); if (!t[1]) dau = n; truoc = p ? n : null; } }
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const [a, b] = L[i], [c, d] = L[j]; if ([c, d].includes(a) || [c, d].includes(b)) continue;
      const p = C[a], q = C[c], u = [C[b][0] - p[0], C[b][1] - p[1]], v = [C[d][0] - q[0], C[d][1] - q[1]], k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 1e-6) continue; const w = [q[0] - p[0], q[1] - p[1]], t = (w[0] * v[1] - w[1] * v[0]) / k, s = (w[0] * u[1] - w[1] * u[0]) / k;
      if (t > .02 && t < .98 && s > .02 && s < .98 && !Object.values(C).some(o => Math.hypot(o[0] - p[0] - t * u[0], o[1] - p[1] - t * u[1]) < .05)) return [c + d, a + b]; }
    return null;
  }
  global.LHM3D = { points, check, frame, best, tikz, read, mount, giao, soOk, veDoan, soDo, labels, is: (s, lt) => (IS.test(s) || IS2.test(s)) && (lt || !CONG.test(s)) }; // lt: bài lý thuyết thường nhắc cả khối tròn xoay, để AI tự phân loại
})(window);
