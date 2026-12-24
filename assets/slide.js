/* Soạn đề & Slide (ADMIN, VIP): chọn câu từ nhiều bài/đề hoặc nạp file TeX (ex_test) của thầy cô,
   rồi trình chiếu ngay trên web, tải PowerPoint, Beamer (.tex + hình), bản in A4, Word. */
(() => {
  const W = 1280, H = 720, L = "ABCDEF", S = "abcdef", TYPES = ["TN", "DS", "TLN", "TL"];
  const TN = { TN: "Trắc nghiệm", DS: "Đúng/Sai", TLN: "Trả lời ngắn", TL: "Tự luận" }, LV = ["NB", "TH", "VD", "VDC", ""], LN = { NB: "Nhận biết", TH: "Thông hiểu", VD: "Vận dụng", VDC: "Vận dụng cao", "": "Chưa phân mức" };
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let A = null; // api từ app.js
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const ME = "lhm-slide-me";
  const me = () => ({ name: "", school: "", contact: "", theme: "trang", ...load(ME, {}) });

  function css() {
    if (document.getElementById("slCss")) return; const st = document.createElement("style"); st.id = "slCss";
    st.textContent = `
.slS{--bg:#fff;--ink:#14263b;--bar:#12355b;--barInk:#fff;--ac:#1f63b0;--soft:#eef4fb;--line:#cfdcea;--ok:#0f8a50;--okBg:#dff6e9;--ng:#b42318;position:relative;width:${W}px;height:${H}px;background:var(--bg);color:var(--ink);font-family:"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;overflow:hidden;flex:none;text-align:left}
.slS.xanh{--bg:#0f4a50;--ink:#f3fbfb;--bar:#0a363b;--barInk:#9be0e0;--ac:#8fd8d8;--soft:#175c63;--line:#2f7980;--ok:#b9ffd2;--okBg:#1a7a4c;--ng:#ffc2ba}
.slS.bang{--bg:#1f3d2f;--ink:#fbfaf0;--bar:#162c22;--barInk:#ffe08a;--ac:#ffe08a;--soft:#2a4f3e;--line:#4b7762;--ok:#d6ffe4;--okBg:#2f8a58;--ng:#ffc2ba}
.slBar{height:62px;background:var(--bar);color:var(--barInk);display:flex;align-items:center;gap:16px;padding:0 34px;font-size:23px;font-weight:700}.slBar small{font-size:17px;font-weight:500;opacity:.85}.slBar .r{margin-left:auto}
.slFt{position:absolute;left:0;right:0;bottom:0;height:36px;display:flex;align-items:center;justify-content:space-between;padding:0 34px;font-size:15px;opacity:.8;border-top:1px solid var(--line)}
.slB{position:absolute;left:34px;right:34px;top:78px;bottom:46px;overflow:hidden;line-height:1.42}.slB p{margin:0 0 .4em}
.slB figure{margin:.35em 0;text-align:center;overflow:visible!important;max-height:none!important}.slS.xanh .slB figure,.slS.bang .slB figure,.slS.xanh .slB img,.slS.bang .slB img{background:#fff;border-radius:8px;padding:6px}.slS.xanh .slB figure img,.slS.bang .slB figure img{padding:0}
.slB figure img,.slB figure svg{max-width:100%;max-height:300px;height:auto;object-fit:contain}
.slB mjx-container svg{max-width:1205px;height:auto}.slB mjx-container{overflow:visible!important;max-width:none!important}.slB .abc>li{padding-left:1.5em}.slB ul:not(.abc),.slB ol:not(.abc){padding-left:1.4em}.slB table{color:inherit}.slQ{font-weight:700;color:var(--ac);margin-right:.35em}
.slCl{background:var(--soft);border-left:5px solid var(--ac);padding:.3em .6em;margin:0 0 .5em;border-radius:6px;font-size:.92em}.slCl .clTag{display:none}
.slO{display:grid;gap:.35em .8em;margin-top:.5em}.slO.c4{grid-template-columns:repeat(4,1fr)}.slO.c2{grid-template-columns:1fr 1fr}
.slO>div{display:flex;gap:.45em;padding:.25em .55em;border:2px solid var(--line);border-radius:10px;min-width:0;align-items:baseline}.slO>div>b{color:var(--ac);flex:none}.slO>div>span{min-width:0;flex:1}
.slS.k1 .slO>.ok{border-color:var(--ok);background:var(--okBg)}.slS.k1 .slO.ds>div{border-color:var(--ng)}.slS.k1 .slO.ds>.ok{border-color:var(--ok)}
.slK{visibility:hidden;font-weight:700;color:var(--ok);margin-top:.45em}.slS.k1 .slK{visibility:visible}.slO i{visibility:hidden;flex:none;font-style:normal;font-weight:700;color:var(--ng)}.slO .ok i{color:var(--ok)}.slS.k1 .slO i{visibility:visible}
.slCv{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:60px 90px;gap:18px}.slCv h1{font-size:56px;line-height:1.2;margin:0;color:var(--ac)}.slCv p{margin:0;font-size:27px}.slCv .n{font-size:32px;font-weight:700;margin-top:26px}
.slKT{border-collapse:collapse;margin:0 auto}.slKT td,.slKT th{border:1px solid var(--line);padding:.25em .5em;text-align:center}.slKT th{color:var(--ac)}
.slPlay{position:fixed;inset:0;z-index:9500;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.slPlay .fit{transform-origin:center;flex:none}
.slNav{position:absolute;right:12px;bottom:10px;display:flex;gap:6px;opacity:.25;transition:opacity .2s;z-index:3}.slNav:hover,.slNav:focus-within,.slPlay.tap .slNav{opacity:1}.slNav button{min-width:44px;height:40px;border:0;border-radius:10px;background:#fff;color:#111;font-size:17px;cursor:pointer}.slNav span{align-self:center;color:#fff;background:#0009;border-radius:8px;padding:6px 10px;font-size:14px}
.slHost{position:fixed;left:-20000px;top:0}
.soan .box{background:var(--card,#fff);border:1px solid var(--line,#dde5ee);border-radius:14px;padding:14px 16px;margin:0 0 14px}.soan .box h2{margin:0 0 8px;font-size:18px}
.soan label{font-size:14px}.soan select,.soan input[type=text],.slDlg input[type=text],.slDlg select{padding:8px 10px;border:1px solid var(--line,#dde5ee);border-radius:10px;background:#fff;min-width:0}
.soTab{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}.soCh{border:1px solid var(--line,#dde5ee);border-radius:10px;margin:6px 0;padding:6px 10px}.soCh summary{cursor:pointer;display:flex;gap:8px;align-items:center;font-weight:600}.soCh .li{display:flex;gap:8px;align-items:flex-start;padding:5px 0 5px 22px;font-size:14.5px}.soCh .li small{color:var(--mute,#5f7186)}.soCh input{width:18px;height:18px;flex:none;margin-top:2px}
.soList{max-height:420px;overflow:auto;border:1px solid var(--line,#dde5ee);border-radius:10px}.soList>div{display:flex;gap:8px;padding:7px 10px;border-bottom:1px solid var(--line,#dde5ee);align-items:flex-start;font-size:14.5px}.soList .t{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.soList small{color:var(--mute,#5f7186)}
.soMx{overflow-x:auto}.soMx table{border-collapse:collapse;font-size:14px}.soMx td,.soMx th{border:1px solid var(--line,#dde5ee);padding:5px 7px;text-align:center}.soMx input{width:54px;padding:5px;border:1px solid #cbd5e1;border-radius:8px;text-align:center}
.soDrop{border:2px dashed #9db8d5;border-radius:12px;padding:18px;text-align:center}.soDrop.on{background:#eaf3ff}
.slDlg{border:0;border-radius:16px;padding:18px;width:min(620px,94vw)}.slDlg h3{margin:0 0 10px}.slG label.chk{display:inline-flex;flex-direction:row;align-items:center;gap:8px;margin-top:6px}.slG label.chk input{width:18px;height:18px}.slG{display:grid;grid-template-columns:1fr 1fr;gap:10px}.slG label,.slDlg label.w{display:flex;flex-direction:column;gap:3px;font-size:14px}.slOut{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0}.slOut .btn{justify-content:center;min-height:46px}
@media (max-width:560px){.slG{grid-template-columns:1fr}}`;
    document.head.append(st);
  }

  /* ---------- dựng slide ---------- */
  const keyOf = q => q.type === "TN" ? (q.answer != null ? L[q.answer] : "") : q.type === "DS" ? (q.answer ? q.answer.map((v, i) => S[i] + (v ? "Đ" : "S")).join(" ") : "") : q.type === "TLN" ? String(q.answer ?? "").replace(/[{}$]/g, "") : "";
  const order = qs => TYPES.flatMap(t => qs.filter(q => q.type === t));
  const clText = src => String(src || "").replace(/^\s*(?:Sử dụng|Dùng)[^\n:]*:\s*/i, "").trim();
  // danh sách trang: bìa, từng câu (đề → đáp án), lời giải (tự chia trang), bảng đáp án
  function plan(qs, opt) {
    const P = [{ k: "cover" }]; qs = order(qs);
    qs.forEach((q, i) => { P.push({ k: "q", q, n: i + 1, steps: opt.key && keyOf(q) ? 2 : 1 }); if (opt.sol && q.solution) P.push({ k: "s", q, n: i + 1, part: 0 }); });
    if (opt.key && qs.some(keyOf)) { let n = 0; const G = []; for (const t of TYPES) { const a = qs.filter(q => q.type === t), c = { TN: 84, DS: 24, TLN: 48, TL: 999 }[t]; if (t !== "TL") for (let i = 0; i < a.length; i += c) G.push({ t, qs: a.slice(i, i + c), n: n + i }); n += a.length; }
      if (qs.length <= 34) P.push({ k: "keys", G }); else for (const g of G) P.push({ k: "keys", G: [g] }); }
    return P;
  }
  const frame = (opt, left, right) => { const m = opt.me, d = document.createElement("div"); d.className = "slS " + (m.theme || "trang");
    d.innerHTML = `<div class="slBar"><span>${left}</span><small class="r">${right || ""}</small></div><div class="slB"></div><div class="slFt"><span>${esc([m.name, m.school].filter(Boolean).join(" · "))}</span><span>${esc(m.contact)}</span></div>`; return d; };
  // MathJax dùng chung nét chữ qua <use>: thay bằng nét thật để chụp ảnh và in không mất chữ
  function solidMath(root) {
    for (const u of root.querySelectorAll("mjx-container use")) { const id = u.getAttribute("href") || u.getAttribute("xlink:href"), s = id && document.getElementById(id.slice(1)); if (!s) continue; const c = s.cloneNode(true); c.removeAttribute("id"); const t = u.getAttribute("transform"); if (t) { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("transform", t); g.append(c); u.replaceWith(g); } else u.replaceWith(c); }
  }
  async function settle(root, ctx) {
    await A.typeset(root); await A.drawFigures(root, ctx);
    for (let i = 0; i < 40 && root.querySelector(".spin,.tikzjax-loading"); i++) await sleep(400);
    for (const im of root.querySelectorAll("img")) { im.loading = "eager"; if (!im.complete) await new Promise(r => { im.addEventListener("load", r, { once: true }); im.addEventListener("error", r, { once: true }); setTimeout(r, 8000); }); }
    await sleep(30);
  }
  const over = b => b.scrollHeight > b.clientHeight + 2 || b.scrollWidth > b.clientWidth + 3 || [...b.querySelectorAll(".slO>div")].some(x => { const m = x.children[1], w = m && Math.max(...[...m.querySelectorAll("mjx-container")].map(e => e.getBoundingClientRect().right), -1e9); return x.scrollWidth > x.clientWidth + 2 || w > x.getBoundingClientRect().right - 14; });
  function fit(b, max, min) { let f = max; b.style.fontSize = f + "px"; while (over(b) && f > min) { f -= 1; b.style.fontSize = f + "px"; } return !over(b); }
  // lưới an toàn: chữ đã nhỏ nhất mà vẫn tràn thì thu nhỏ cả khối cho vừa khung
  function squeeze(b) { if (!over(b)) return; const w = document.createElement("div"); w.append(...b.childNodes); b.append(w); let k = 1; w.style.transformOrigin = "0 0"; for (let i = 0; i < 18 && over(b); i++) { k *= .94; w.style.transform = `scale(${k})`; w.style.width = 100 / k + "%"; } }
  let stage = null; const host = () => { if (!stage || !stage.isConnected) { stage = document.createElement("div"); stage.className = "slHost"; document.body.append(stage); } return stage; };
  // trả về mảng phần tử slide (lời giải dài thành nhiều trang)
  async function draw(p, opt) {
    const h = host(), ctx = { tikz: [] }, r = s => A.rich(s, opt.f, ctx), lv = p.q && p.q.level ? LN[p.q.level] : "", ti = esc(opt.title);
    if (p.k === "cover") { const d = frame(opt, "", ""); d.querySelector(".slBar").remove(); d.querySelector(".slB").remove(); d.querySelector(".slFt").remove();
      d.insertAdjacentHTML("beforeend", `<div class="slCv"><h1>${ti}</h1><p>${esc([opt.f.subject, opt.f.grade].filter(Boolean).join(" · "))}${opt.f.subject ? " · " : ""}${opt.qs.length} câu</p>${opt.me.name ? `<p class="n">${esc(opt.me.name)}</p>` : ""}${opt.me.school ? `<p>${esc(opt.me.school)}</p>` : ""}${opt.me.contact ? `<p>${esc(opt.me.contact)}</p>` : ""}</div>`); return [d]; }
    if (p.k === "keys") { const d = frame(opt, "Bảng đáp án", ti), b = d.querySelector(".slB"); h.append(d);
      b.innerHTML = p.G.map(({ t, qs, n }) => { const c = t === "TN" ? 14 : t === "DS" ? 4 : 8, rows = []; for (let i = 0; i < qs.length; i += c) { const g = qs.slice(i, i + c); rows.push(`<tr>${g.map((_, j) => `<th>${n + i + j + 1}</th>`).join("")}</tr><tr>${g.map(q => `<td>${esc(keyOf(q) || "–")}</td>`).join("")}</tr>`); } return `<p><b>${TN[t]}</b></p><table class="slKT">${rows.join("")}</table>`; }).join(""); fit(b, 26, 12); d.remove(); return [d]; }
    if (p.k === "q") { const q = p.q, d = frame(opt, `Câu ${p.n}`, `${TN[q.type]}${lv ? " · " + lv : ""}`), b = d.querySelector(".slB"); h.append(d);
      const o = q.options || [], len = Math.max(0, ...o.map(x => x.text.replace(/\\[a-zA-Z]+|[{}$\\]/g, "").length)), c = q.type === "DS" ? "ds" : len <= 13 ? "c4" : len <= 42 ? "c2" : "";
      b.innerHTML = `${q.clSrc ? `<div class="slCl">${r(clText(q.clSrc))}</div>` : ""}<div>${r(q.stem)}</div>${o.length ? `<div class="slO ${c}">${o.map((x, i) => `<div class="${x.ok ? "ok" : ""}"><b>${q.type === "TN" ? L[i] + "." : S[i] + ")"}</b><span>${r(x.text)}</span>${q.type === "DS" ? `<i>${x.ok ? "Đúng" : "Sai"}</i>` : ""}</div>`).join("")}</div>` : ""}${q.type === "TLN" ? `<div class="slK">Đáp số: ${esc(keyOf(q))}</div>` : ""}`;
      await settle(d, ctx); const g = b.querySelector(".slO");
      // thử xếp phương án 4 cột, 2 cột, 1 cột: lấy cách cho chữ to nhất
      if (g && (c === "c4" || c === "c2")) { let best = null; for (const k of c === "c4" ? ["c4", "c2", ""] : ["c2", ""]) { g.className = "slO " + k; const ok = fit(b, 42, 17), z = ok ? parseFloat(b.style.fontSize) : 0; if (!best || z > best.z + 3) best = { k, z }; } g.className = "slO " + best.k; }
      if (!fit(b, 42, 17)) { for (const m of [220, 160, 120]) { b.querySelectorAll("figure img,figure svg").forEach(x => { x.style.maxHeight = m + "px"; x.style.width = "auto"; }); if (fit(b, 28, 13)) break; } } squeeze(b); solidMath(d); d.remove(); return [d]; }
    // lời giải: xếp các khối vào trang ở cỡ chữ dễ đọc
    const q = p.q, mk = () => { const d = frame(opt, `Lời giải câu ${p.n}`, keyOf(q) && q.type !== "DS" ? "Đáp án: " + esc(keyOf(q)) : ""); h.append(d); return d; };
    let d = mk(), b = d.querySelector(".slB"); b.innerHTML = `<div>${r(q.solution)}</div>`; await settle(d, ctx); if (fit(b, 36, 23)) { solidMath(d); d.remove(); return [d]; }
    const F = 25, flat = []; b.style.fontSize = F + "px"; const TALL = b.clientHeight * .8;
    // tách khối cao thành các khối nhỏ; ý a), b)… quá dài thì giữ nhãn ở dòng đầu rồi chia tiếp
    const dig = e => { let n = 0; for (const c of [...e.childNodes]) { if (c.nodeType !== 1) { if (c.textContent.trim()) flat.push(c); continue; }
        if (/^(OL|UL)$/.test(e.tagName)) { n++; if (c.scrollHeight > TALL) { if (e.tagName === "OL") { const t = document.createElement("b"); t.textContent = e.classList.contains("abc") ? S[n - 1] + ") " : n + ". "; flat.push(t); } dig(c); } else { const w = document.createElement(e.tagName); w.className = e.className; if (e.tagName === "OL") { w.start = n; w.style.counterReset = "a " + (n - 1); } w.append(c); flat.push(w); } continue; }
        const col = /flex|grid/.test(getComputedStyle(c).display); if (/^(DIV|OL|UL|SECTION|P)$/.test(c.tagName) && c.scrollHeight > (c.tagName === "P" || col ? TALL : 200)) dig(c); else flat.push(c); } };
    dig(b); const out = []; b.replaceChildren(); b.style.fontSize = F + "px";
    for (const x of flat) { b.append(x); if (over(b) && b.childNodes.length > 1) { x.remove(); out.push(d); d = mk(); b = d.querySelector(".slB"); b.style.fontSize = F + "px"; b.append(x); } if (over(b) && b.childNodes.length === 1) { if (!fit(b, F, 13)) squeeze(b); } }
    out.push(d); out.forEach((x, i) => { if (out.length > 1) x.querySelector(".slBar span").textContent = `Lời giải câu ${p.n} (${i + 1}/${out.length})`; solidMath(x); x.remove(); }); return out;
  }

  /* ---------- trình chiếu ---------- */
  async function play(qs, opt) {
    css(); opt.qs = qs; const P = plan(qs, opt), cache = new Map(); let i = 0, sub = 0, step = 0, dead = false;
    const el = document.createElement("div"); el.className = "slPlay"; el.tabIndex = 0;
    el.innerHTML = `<div class="fit"></div><div class="slNav"><span></span><button data-a="p" aria-label="Trang trước">◀</button><button data-a="n" aria-label="Trang sau">▶</button><button data-a="g" title="Tới câu…">#</button><button data-a="f" title="Toàn màn hình">⛶</button><button data-a="x" title="Thoát (Esc)">✕</button></div>`;
    const box = [...document.querySelectorAll("dialog[open]")].pop() || document.body; box.append(el); /* hộp thoại modal làm phần ngoài nó không bấm được */ const fitEl = el.querySelector(".fit"), lab = el.querySelector(".slNav span");
    const scale = () => { fitEl.style.transform = `scale(${Math.min(innerWidth / W, innerHeight / H)})`; };
    let chain = Promise.resolve(); const get = k => { if (!P[k]) return null; if (!cache.has(k)) { const pr = chain.then(() => dead ? [] : draw(P[k], opt)); chain = pr.catch(() => {}); cache.set(k, pr); } return cache.get(k); };
    let tick = 0; const show = async () => { const my = ++tick, k = i; lab.textContent = "Đang dựng…"; let L0; try { L0 = await get(k); } catch (e) { lab.textContent = "Lỗi: " + e.message; return; } if (dead || my !== tick) return; if (sub === -1) sub = L0.length - 1; const s = L0[sub]; s.classList.toggle("k1", step > 0); fitEl.replaceChildren(s); lab.textContent = `${k + 1}/${P.length}${L0.length > 1 ? ` · ${sub + 1}/${L0.length}` : ""}`; get(k + 1); get(k + 2); };
    const next = async () => { const L0 = await get(i); if (P[i].steps === 2 && step === 0) step = 1; else if (sub >= 0 && sub < L0.length - 1) sub++; else if (i < P.length - 1) { i++; sub = 0; step = 0; } else return; show(); };
    const prev = () => { if (step > 0) step = 0; else if (sub > 0) sub--; else if (i > 0) { i--; sub = -1; step = P[i].steps === 2 ? 1 : 0; } else return; show(); };
    const jump = () => { const v = prompt("Tới câu số:"), k = P.findIndex(p => p.k === "q" && p.n === +v); if (k >= 0) { i = k; sub = 0; step = 0; show(); } };
    const close = () => { dead = true; removeEventListener("keydown", key, true); removeEventListener("resize", scale); document.removeEventListener("fullscreenchange", fsc); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); el.remove(); };
    let was = false; const fsc = () => { if (document.fullscreenElement === el) was = true; else if (was) { was = false; close(); } }; // Esc khi toàn màn hình: thoát luôn
    const key = e => { const k = e.key; if (["ArrowRight", "ArrowDown", " ", "PageDown", "Enter"].includes(k)) next(); else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) prev(); else if (k === "Escape") close(); else if (k === "Home") { i = 0; sub = 0; step = 0; show(); } else if (k === "f" || k === "F") full(); else if (/^\d$/.test(k)) jump(); else return; e.preventDefault(); e.stopPropagation(); };
    const full = () => { document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.().catch(() => {}); };
    el.addEventListener("click", e => { const a = e.target.closest("[data-a]")?.dataset.a; if (a) { ({ p: prev, n: next, g: jump, f: full, x: close })[a](); return; } el.classList.add("tap"); setTimeout(() => el.classList.remove("tap"), 1800); e.clientX < innerWidth * .25 ? prev() : next(); });
    addEventListener("keydown", key, true); addEventListener("resize", scale); document.addEventListener("fullscreenchange", fsc); scale(); el.focus(); full(); show();
  }

  /* ---------- PowerPoint: mỗi trang là một ảnh 1920×1080 ---------- */
  async function pptx(qs, opt, say) {
    css(); await A.loadH2I(); await A.loadExport(); opt.qs = qs; const P = plan(qs, opt), pics = [];
    for (const [k, p] of P.entries()) { say(`Đang dựng slide ${k + 1}/${P.length}…`);
      for (const s of await draw(p, opt)) for (let st = 0; st < (p.steps || 1); st++) { s.classList.toggle("k1", st > 0); host().append(s); const c = await htmlToImage.toCanvas(s, { pixelRatio: 1.5, width: W, height: H, skipFonts: true, backgroundColor: getComputedStyle(s).backgroundColor }); const b = await new Promise(r => c.toBlob(r, "image/jpeg", .9)); pics.push(new Uint8Array(await b.arrayBuffer())); s.remove(); } }
    const T = s => new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s), NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"', RT = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", CT = "application/vnd.openxmlformats-officedocument.presentationml.", rel = x => T(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${x}</Relationships>`), CX = 12192000, CY = 6858000;
    const grp = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>', fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', ln = `<a:ln w="6350">${fill}</a:ln>`, ef = "<a:effectStyle><a:effectLst/></a:effectStyle>", col = (n, v) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`;
    const F = [["[Content_Types].xml", T(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="${CT}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${pics.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${CT}slide+xml"/>`).join("")}</Types>`)],
      ["_rels/.rels", rel(`<Relationship Id="rId1" Type="${RT}officeDocument" Target="ppt/presentation.xml"/>`)],
      ["ppt/presentation.xml", T(`<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${pics.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${CX}" cy="${CY}"/><p:notesSz cx="${CY}" cy="9144000"/></p:presentation>`)],
      ["ppt/_rels/presentation.xml.rels", rel(`<Relationship Id="rId1" Type="${RT}slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="${RT}theme" Target="theme/theme1.xml"/>${pics.map((_, i) => `<Relationship Id="rId${i + 3}" Type="${RT}slide" Target="slides/slide${i + 1}.xml"/>`).join("")}`)],
      ["ppt/slideMasters/slideMaster1.xml", T(`<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${grp}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`)],
      ["ppt/slideMasters/_rels/slideMaster1.xml.rels", rel(`<Relationship Id="rId1" Type="${RT}slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${RT}theme" Target="../theme/theme1.xml"/>`)],
      ["ppt/slideLayouts/slideLayout1.xml", T(`<p:sldLayout ${NS} type="blank"><p:cSld name="Blank"><p:spTree>${grp}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`)],
      ["ppt/slideLayouts/_rels/slideLayout1.xml.rels", rel(`<Relationship Id="rId1" Type="${RT}slideMaster" Target="../slideMasters/slideMaster1.xml"/>`)],
      ["ppt/theme/theme1.xml", T(`<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="LHM"><a:themeElements><a:clrScheme name="LHM">${col("dk1", "000000")}${col("lt1", "FFFFFF")}${col("dk2", "12355B")}${col("lt2", "EEF4FB")}${["1F63B0", "0F8A50", "B7791F", "B42318", "0F4A50", "5F7186"].map((v, i) => col("accent" + (i + 1), v)).join("")}${col("hlink", "1F63B0")}${col("folHlink", "5F7186")}</a:clrScheme><a:fontScheme name="LHM">${["majorFont", "minorFont"].map(x => `<a:${x}><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:${x}>`).join("")}</a:fontScheme><a:fmtScheme name="LHM"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${ln.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${ef.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`)]];
    pics.forEach((u, i) => { F.push([`ppt/slides/slide${i + 1}.xml`, T(`<p:sld ${NS}><p:cSld><p:spTree>${grp}<p:pic><p:nvPicPr><p:cNvPr id="2" name="Slide ${i + 1}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${CX}" cy="${CY}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`)], [`ppt/slides/_rels/slide${i + 1}.xml.rels`, rel(`<Relationship Id="rId1" Type="${RT}slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${RT}image" Target="../media/s${i + 1}.jpg"/>`)], [`ppt/media/s${i + 1}.jpg`, u]); });
    return new Blob([LHMExport.zip(F)], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
  }

  /* ---------- Beamer (.tex) kèm hình ---------- */
  const PRE = String.raw`% Biên dịch bằng XeLaTeX (hoặc LuaLaTeX). Tạo từ Lớp Học Thầy Minh.
\documentclass[aspectratio=169,12pt]{beamer}
\usepackage{fontspec}
\usefonttheme{professionalfonts}
\usepackage{amsmath,amssymb,mathrsfs,siunitx,multicol,multirow,colortbl,graphicx,wrapfig}
\usepackage[shortlabels]{enumitem}\setlist[enumerate,1]{label=\arabic*.}\setlist[itemize,1]{label=\textbullet}
\usepackage{tikz,pgfplots,tkz-euclide,tkz-tab}\pgfplotsset{compat=1.17}
\usetikzlibrary{arrows,arrows.meta,calc,positioning,angles,quotes,patterns,intersections,decorations.pathmorphing,decorations.markings,decorations.pathreplacing,shapes.geometric,shapes.misc,shapes.symbols,shapes.arrows,backgrounds,through,fit,matrix,shadows,3d}
\definecolor{nen}{HTML}{@BG}\definecolor{chu}{HTML}{@INK}\definecolor{thanh}{HTML}{@BAR}\definecolor{nhan}{HTML}{@AC}\definecolor{dung}{HTML}{@OK}
\setbeamercolor{background canvas}{bg=nen}\setbeamercolor{normal text}{fg=chu}\setbeamercolor{structure}{fg=nhan}\setbeamercolor{frametitle}{bg=thanh,fg=white}\setbeamercolor{alerted text}{fg=dung}
\setbeamertemplate{navigation symbols}{}\setbeamertemplate{frametitle continuation}{(\insertcontinuationcount)}
\setbeamertemplate{footline}{\hbox to\paperwidth{\hskip1em\tiny @FOOT\hfill\insertframenumber/\inserttotalframenumber\hskip1em}\vskip3pt}
\everymath{\displaystyle}
% lệnh của gói ex_test dùng trong đề
\providecommand{\heva}[1]{\left\{\begin{aligned}#1\end{aligned}\right.}
\providecommand{\hoac}[1]{\left[\begin{aligned}#1\end{aligned}\right.}
\providecommand{\vv}[1]{\overrightarrow{#1}}\providecommand{\goc}[1]{\widehat{#1}}\DeclareDocumentCommand{\ang}{O{} m}{\widehat{#2}}
\providecommand{\tron}{\mathcal{C}}\providecommand{\indam}[1]{\ifmmode\mathbf{#1}\else\textbf{#1}\fi}\providecommand{\diem}[1]{\mathrm{#1}}\providecommand{\dotEX}{\cdot}
\let\mathrmgoc\mathrm\renewcommand{\mathrm}[1]{\ensuremath{\mathrmgoc{#1}}}\providecommand{\loigiai}[1]{}\providecommand{\nguon}[1]{}\providecommand{\lq}{\left.}\providecommand{\ohm}{\Omega}\providecommand{\degree}{^\circ}
\providecommand{\lt}{<}\providecommand{\gt}{>}\providecommand{\R}{\mathbb{R}}\providecommand{\N}{\mathbb{N}}\providecommand{\Z}{\mathbb{Z}}\providecommand{\Q}{\mathbb{Q}}
\DeclareDocumentCommand{\immini}{s O{} +m +m}{\begin{columns}[T,onlytextwidth]\begin{column}{.62\textwidth}#3\end{column}\begin{column}{.36\textwidth}\centering #4\end{column}\end{columns}}
\newcounter{ychoice}\newenvironment{itemchoice}{\setcounter{ychoice}{0}\par}{\par}\newcommand{\itemch}{\par\stepcounter{ychoice}\textbf{\alph{ychoice})} }
\newenvironment{enumEX}[2][]{\begin{enumerate}[label=\alph*)]}{\end{enumerate}}\newenvironment{listEX}[1][1]{\begin{enumerate}[label=\alph*)]}{\end{enumerate}}
\title{@TITLE}\subtitle{@SUB}\author{@NAME}\institute{@SCHOOL}\date{}
\begin{document}
\begin{frame}[plain]\titlepage\end{frame}
`;
  const TH = { trang: ["FFFFFF", "14263B", "12355B", "1F63B0", "0F8A50"], xanh: ["0F4A50", "F3FBFB", "0A363B", "8FD8D8", "B9FFD2"], bang: ["1F3D2F", "FBFAF0", "162C22", "FFE08A", "D6FFE4"] };
  const texT = s => String(s || "").replace(/[\\{}]/g, "").replace(/([&%#_$])/g, "\\$1");
  async function beamer(qs, opt, say) {
    await A.loadExport(); const m = opt.me, c = TH[m.theme] || TH.trang, files = [], done = new Map(); qs = order(qs);
    // dark: hình TikZ nét đen cần nền trắng
    const dark = m.theme !== "trang", box = s => dark ? s.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, z => "\\colorbox{white}{\\color{black}" + z + "}") : s;
    const pics = async s => { let out = "", last = 0; const re = /\\includegraphics\s*(\[[^\]]*\])?\s*\{([^}]+)\}/g; let z; s = String(s || "");
      while ((z = re.exec(s))) { let nm = done.get(z[2]); if (nm === undefined) { nm = null; const u = A.resolveImg(opt.f, z[2]); if (u) try { const b = await (await fetch(u)).blob(), ext = /jpe?g/.test(b.type) ? "jpg" : /pdf/.test(b.type) ? "pdf" : /svg/.test(b.type) ? null : "png"; if (ext) { nm = `hinh/h${done.size + 1}.${ext}`; files.push([nm, new Uint8Array(await b.arrayBuffer())]); } } catch {} done.set(z[2], nm); }
        out += s.slice(last, z.index) + (nm ? `\\includegraphics[width=.5\\linewidth,height=.42\\textheight,keepaspectratio]{${nm}}` : "\\textit{[Thiếu hình]}"); last = z.index + z[0].length; } return box(out + s.slice(last)); };
    // chỉ số trên/dưới nằm ngoài công thức, dấu $ lạc trong công thức hiển thị
    const MATH = /(\$\$[\s\S]*?\$\$|\$[^$]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\\begin\{(tikzpicture|align\*?|eqnarray\*?|equation\*?|gather\*?|aligned|array|cases)\}[\s\S]*?\\end\{\2\}|\\includegraphics\s*(?:\[[^\]]*\])?\s*\{[^}]*\})/g;
    const tidy = s => s.replace(/\\\[[\s\S]*?\\\]|\\begin\{((?:align|eqnarray|equation|gather)\*?)\}[\s\S]*?\\end\{\1\}/g, m => { const T = []; return m.replace(/\\(?:text|mbox|textbf)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, z => "\u0001" + (T.push(z) - 1) + "\u0002").replace(/\$/g, "").replace(/\u0001(\d+)\u0002/g, (_, i) => T[i]); })
      .split(MATH).filter((_, i) => i % 3 !== 2).map((z, i) => i % 2 ? (/^\\begin\{(aligned|array|cases)/.test(z) ? "\\[" + z.replace(/\$/g, "") + "\\]" : z) : (z || "").replace(/([\^_])\s*$/, "").replace(/(\\?)([\^_])(\{[^{}]*\}|[\w])/g, (m, b, o, a) => b ? m : `$${o}${a[0] === "{" ? a : "{" + a + "}"}$`)).join("");
    // $…$ đóng giữa ngoặc {…}: dời dấu $ ra sau ngoặc để không vỡ cả slide
    const brace = s => { let o = "", m = false, d = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "\\") { o += c + (s[++i] ?? ""); continue; } if (c === "$" && s[i + 1] === "$") { o += "$$"; i++; continue; } if (c === "$") { if (!m) { m = true; d = 0; o += c; } else if (d > 0 && s.indexOf("}", i) >= 0 && s.indexOf("}", i) - i < 40) o += " "; else { o += "}".repeat(Math.max(0, d)) + c; m = false; } continue; } if (m && c === "{") d++; if (m && c === "}" && --d < 0) { o += "$"; m = false; } o += c; } return o; };
    // mã nguồn còn lệch ngoặc, lệch $, lệch môi trường: không đưa vào TeX nguyên dạng (một câu hỏng làm hỏng cả bài)
    const sane = s => { const t = s.replace(/\\\\/g, "").replace(/\\[{}$%]/g, "").replace(/(^|[^\\])%.*/g, "$1"); let d = 0; for (const c of t) { if (c === "{") d++; else if (c === "}" && --d < 0) return false; } if (d || (t.match(/\$/g) || []).length % 2) return false;
      for (const m of t.replace(/\$\$/g, "").matchAll(/\$([^$]*)\$/g)) { let k = 0; for (const c of m[1]) { if (c === "{") k++; else if (c === "}" && --k < 0) return false; } if (k || /\n\s*\n/.test(m[1])) return false; }
      const st = []; for (const m of t.matchAll(/\\(begin|end)\s*\{([^}]*)\}/g)) { if (m[1] === "begin") st.push(m[2]); else if (st.pop() !== m[2]) return false; } if (st.length) return false; for (const m of t.match(/\\begin\{(eqnarray|align)\*?\}[\s\S]*?\\end\{\1\*?\}/g) || []) if (m.split("\\\\").some(l => (l.match(/&/g) || []).length > 2 && /eqn/.test(m))) return false;
      return (t.match(/\\left(?![a-z])/g) || []).length === (t.match(/\\right(?![a-z])/g) || []).length && !/\\(choice|shortans|loigiai|begin\{ex\})/.test(t); };
    const bad = new Set(); let nowN = 0;
    const clean = s => { const t = tidy(brace(s.replace(/\\(Delta|Rightarrow|Leftrightarrow|lambda|omega|mu|pi|sin|cos|tan|cot)([A-Za-gi-z])(?![A-Za-z])/g, "\\$1 $2").replace(/(\d)\s*\^\s*\$\s*(\d+)/g, "$1$^{$2}$ $").replace(/\\begin\{eqnarray(\*?)\}[\s\S]*?\\end\{eqnarray\1\}/g, e => e.split("\\\\").map(l => { let k = 0; return l.replace(/&[^&]*&/g, z => k++ ? "\\\\" + z : z); }).join("\\\\")))).replace(/\\\\([()\]])/g, "\\$1").replace(/\\\\\[(?!\s*-?[\d.])/g, "\\[").replace(/(\\end\{center\})\s*\\\\/g, "$1").replace(/\\([lr]q)(?=\p{L})/gu, "\\$1{}").replace(/\$\s*\\nguon\s*\{[^}]*\}\s*\$/g, "").replace(/\\begin\{itemchoice\}[\s\S]*?\\end\{itemchoice\}/g, b => /\\begin\{(itemize|enumerate)\}/.test(b) ? b : b.replace(/\\item(?![a-zA-Z])/g, "\\itemch ")).replace(/\n\s*\n(\s*\n)*/g, "\n\n").trim();
      if (sane(t)) return t; bad.add(nowN); return plain(s.split(/\\(?:loigiai|choice)/)[0]).replace(/[\\{}]/g, "").replace(/([&%#_$])/g, "\\$1").replace(/\^/g, "\\textasciicircum{}").replace(/~/g, " "); };
    let t = PRE; const V = { BG: c[0], INK: c[1], BAR: c[2], AC: c[3], OK: c[4], TITLE: texT(opt.title), SUB: texT([opt.f.subject, opt.f.grade].filter(Boolean).join(" – ")), NAME: texT(m.name), SCHOOL: texT([m.school, m.contact].filter(Boolean).join(" · ")), FOOT: texT([m.name, m.school].filter(Boolean).join(" · ")) }; t = t.replace(/@(TITLE|SUB|NAME|SCHOOL|FOOT|BG|INK|BAR|AC|OK)/g, (_, k) => V[k]);
    let n = 0; for (const q of qs) { n++; nowN = n; say?.(`Đang ghi câu ${n}/${qs.length}…`); const o = q.options || [], len = Math.max(0, ...o.map(x => x.text.replace(/\\[a-zA-Z]+|[{}$\\]/g, "").length)), w = q.type === "TN" && len <= 11 ? .24 : q.type === "TN" && len <= 34 ? .48 : 1, k = opt.key ? "<2>" : "<0>";
      t += `%% Câu ${n}\n\\begin{frame}[shrink]{Câu ${n} \\hfill \\small ${TN[q.type]}${q.level ? " – " + LN[q.level] : ""}}\n`; if (q.clSrc) t += "{\\small " + clean(await pics(clText(q.clSrc))) + "\\par}\\medskip\n"; t += clean(await pics(q.stem)) + "\n\n\\medskip\n";
      for (const [i, x] of o.entries()) { const lab = q.type === "TN" ? L[i] + "." : S[i] + ")", body = clean(await pics(x.text)), tl = q.type === "DS" && opt.key ? ` \\onslide<2>{\\textbf{${x.ok ? "\\alert{Đúng}" : "Sai"}}}` : ""; t += w < 1 ? `\\begin{minipage}[t]{${w}\\textwidth}\\raggedright\\leavevmode\\strut ${x.ok ? `\\alert${k}{` : "{"}\\textbf{${lab}} ${body}}\\end{minipage}${(i + 1) % Math.round(.97 / w) ? "\\hfill" : "\\par\\smallskip"}\n` : `{${x.ok ? `\\alert${k}{\\textbf{${lab}}}` : `\\textbf{${lab}}`} ${body}${tl}\\par}\\smallskip\n`; }
      if (q.type === "TLN" && opt.key) t += `\\onslide<2>{\\alert{\\textbf{Đáp số: $${String(q.answer ?? "").replace(/\$/g, "").replace(/(\d),(\d)/g, "$1{,}$2")}$}}}\n`; t += "\\end{frame}\n";
      if (opt.sol && q.solution) t += `\\begin{frame}[allowframebreaks]{Lời giải câu ${n}}\n\\small ${clean(await pics(q.solution))}\n\\end{frame}\n`; t += "\n"; }
    t += "\\end{document}\n"; files.unshift([opt.name + ".tex", new TextEncoder().encode(t)]); const z = new Blob([LHMExport.zip(files)], { type: "application/zip" }); z.bad = [...bad]; return z;
  }

  /* ---------- hộp xuất: dùng chung cho trang Soạn đề và nút trong từng đề ---------- */
  function outBox(root, getQs, base) {
    const m = me();
    root.innerHTML = `<div class="slG"><label>Tên bài<input type="text" data-m="title" value="${esc(base.title || "")}" maxlength="120"></label><label>Màu slide<select data-m="theme"><option value="trang">Nền trắng, chữ đen</option><option value="xanh">Nền xanh đậm, chữ sáng</option><option value="bang">Bảng xanh lá</option></select></label>
      <label>Tên thầy cô<input type="text" data-m="name" value="${esc(m.name)}" placeholder="Nhập một lần, dùng cho mọi đề" maxlength="60"></label><label>Trường / lớp<input type="text" data-m="school" value="${esc(m.school)}" maxlength="80"></label>
      <label>Liên hệ (Zalo…)<input type="text" data-m="contact" value="${esc(m.contact)}" maxlength="60"></label><div><label class="chk"><input type="checkbox" data-m="key" checked> Có đáp án</label><br><label class="chk"><input type="checkbox" data-m="sol" checked> Có lời giải</label></div></div>
      <div class="slOut"><button type="button" class="btn primary" data-o="play">🖥 Trình chiếu</button><button type="button" class="btn" data-o="pptx">📊 PowerPoint</button><button type="button" class="btn" data-o="tex">📐 Beamer (.tex)</button><button type="button" class="btn" data-o="pdf">🖨 Bản in A4</button><button type="button" class="btn" data-o="word">📝 Word</button></div><p class="muted sm" data-m="st" role="status"></p>`;
    const $ = k => root.querySelector(`[data-m="${k}"]`), st = $("st"), say = t => { st.textContent = t; }; $("theme").value = m.theme;
    const keep = () => save(ME, { name: $("name").value.trim(), school: $("school").value.trim(), contact: $("contact").value.trim(), theme: $("theme").value }); root.addEventListener("change", keep);
    const hint = { play: "Bấm chuột, phím → hoặc Space để sang bước; ← để lùi; gõ số để tới câu; Esc để thoát." }; say(hint.play);
    const get = (b, n) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6000); };
    root.querySelectorAll("[data-o]").forEach(b => b.onclick = async () => {
      const qs = getQs(); if (!qs.length) { say("⚠️ Chưa có câu nào."); return; } keep(); const title = $("title").value.trim() || "Đề luyện tập", o = { title, f: base.f(), me: me(), key: $("key").checked, sol: $("sol").checked, name: A.slugify(title) || "de" }, k = b.dataset.o;
      if (k === "play") { play(qs, o); return; }
      const w = k === "pdf" ? window.open("about:blank", "_blank") : null; if (k === "pdf" && !w) { say("⚠️ Trình duyệt chặn cửa sổ mới, hãy cho phép rồi bấm lại."); return; }
      const all = root.querySelectorAll("[data-o]"); all.forEach(x => { x.disabled = true; });
      try { if (k === "pptx") { get(await pptx(qs, o, say), o.name + ".pptx"); say("✅ Đã tải PowerPoint. Mỗi slide là ảnh nên trình chiếu đúng như trên web, không sửa chữ được."); }
        else if (k === "tex") { const z = await beamer(qs, o, say); get(z, o.name + "-beamer.zip"); say("✅ Đã tải ZIP gồm file .tex và hình. Giải nén rồi biên dịch bằng XeLaTeX." + (z.bad.length ? ` ⚠️ Mã nguồn lỗi ở câu ${z.bad.join(", ")}: phần đó ghi dạng chữ thường, thầy cô sửa lại trong file .tex.` : "")); }
        else { await A.loadExport(); const api = { f: o.f, rich: A.rich, clusterBox: A.clusterBox, typeset: A.typeset, drawFigures: A.drawFigures }, eo = { title, withKey: o.key || o.sol, minutes: 0, name: o.name }; say("Đang tạo…"); if (k === "pdf") { await LHMExport.pdf(api, order(qs), eo, w); say("✅ Đã mở bản in, chọn « Lưu thành PDF » hoặc in ra giấy."); } else { get(await LHMExport.word(api, order(qs), eo), o.name + ".docx"); say("✅ Đã tải file Word."); } } }
      catch (e) { console.warn(e); if (w) w.close(); say("⚠️ " + (e.message || e)); } all.forEach(x => { x.disabled = false; });
    });
    return { title: v => { $("title").value = v; } };
  }
  // gộp câu từ nhiều tệp: số câu, đề chùm, hình ảnh không lẫn nhau
  let refN = 0; function own(q, f, i) {
    const fx = s => String(s || "").replace(/(\\includegraphics\s*(?:\[[^\]]*\])?\s*)\{([^}]+)\}/g, (m, a, r) => { if (r.startsWith("lhm@")) return m; const u = f.imgs ? f.imgs.get(r.split("/").pop().toLowerCase().replace(/\.\w+$/, "")) : A.resolveImg(f, r); if (!u) return m; const k = "lhm@" + (++refN); A.refUrl.set(k, u); return a + "{" + k + "}"; });
    return { ...q, uid: f.id + "#" + q.no, from: f, no: i, cl: q.cl ? f.id + "-" + q.cl : undefined, stem: fx(q.stem), clSrc: q.clSrc && fx(q.clSrc), solution: fx(q.solution), options: (q.options || []).map(o => ({ ...o, text: fx(o.text) })) };
  }
  function openFor(api, f, qs, title) { A = api; css(); const d = document.createElement("dialog"); d.className = "slDlg"; d.innerHTML = `<h3>🖥 Slide · ${qs.length} câu</h3><div class="o"></div><div class="row end"><button class="btn" data-x>Đóng</button></div>`; document.body.append(d); outBox(d.querySelector(".o"), () => qs, { title, f: () => f }); d.querySelector("[data-x]").onclick = () => d.close(); d.addEventListener("close", () => d.remove()); d.showModal(); }

  /* ---------- trang Soạn đề ---------- */
  const norm = q => (q.stem + "|" + (q.options || []).map(o => o.text).sort().join("|")).replace(/\\includegraphics.*?\{[^}]*\}/g, "").replace(/\s+/g, "").toLowerCase();
  const plain = s => String(s || "").replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, " [hình] ").replace(/\\includegraphics\s*(\[[^\]]*\])?\s*\{[^}]*\}/g, " [hình] ").replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2").replace(/\\(begin|end)\{[^}]*\}(\[[^\]]*\])?/g, " ").replace(/\\[a-zA-Z]+\*?/g, " ").replace(/[{}$\\~]/g, "").replace(/\s+/g, " ").trim();
  async function page(api, view) {
    A = api; css(); const all = A.files().filter(f => f.kind !== "kh" && f.kind !== "lt" && A.countQ(f)), st0 = load("lhm-soan", { sub: "Vật lý", gr: "Lớp 12" }), my = [];
    let tab = "bank", pool = [], pick = [];
    view.innerHTML = `<div class="soan"><h1 class="pageT">🧰 Soạn đề & Slide</h1><p class="muted">Chọn câu từ nhiều bài, hoặc nạp file TeX của thầy cô, rồi trình chiếu, in hay tải về. Dành cho ADMIN và VIP.</p>
      <div class="box"><h2>1. Lấy câu từ đâu?</h2><div class="soTab"><button class="btn primary" data-t="bank">📚 Ngân hàng của web</button><button class="btn" data-t="my">📄 File TeX của tôi</button></div>
        <div data-p="bank"><div class="row"><select data-k="sub" aria-label="Môn"></select><select data-k="gr" aria-label="Lớp"></select><select data-k="kind" aria-label="Loại"><option value="bt">Bài tập theo chương</option><option value="exam">Đề ôn thi</option></select></div><div data-k="tree"></div></div>
        <div data-p="my" hidden><div class="soDrop">Kéo thả file <b>.tex</b> (gói ex_test) và ảnh kèm theo vào đây<br><label class="btn sm primary" style="margin-top:8px;cursor:pointer">Chọn file<input type="file" multiple accept=".tex,.txt,image/*" hidden></label></div><div data-k="mine"></div><p class="muted sm">File chỉ đọc trên máy này, không gửi lên web. File gốc giữ nguyên.</p></div></div>
      <div class="box"><h2>2. Chọn số câu <small class="muted" data-k="sum"></small></h2><div class="soMx" data-k="mx"><p class="muted">Chọn bài ở mục 1 trước.</p></div><div class="row" style="margin-top:8px"><button class="btn" data-a="thpt">Cấu trúc 18 · 4 · 6</button><button class="btn" data-a="all">Lấy tất cả</button><button class="btn primary" data-a="rand">🎲 Bốc ngẫu nhiên</button></div></div>
      <div class="box"><h2>3. Các câu đã chọn <small class="muted" data-k="cnt">0 câu</small></h2><div class="soList" data-k="list"><p class="muted" style="padding:10px;margin:0">Chưa có câu nào.</p></div></div>
      <div class="box"><h2>4. Xuất</h2><div data-k="out"></div></div></div>`;
    const $ = k => view.querySelector(`[data-k="${k}"]`), coll = new Intl.Collator("vi", { numeric: true });
    const uniq = a => [...new Set(a)].sort(coll.compare), opts = (el, a, v) => { el.innerHTML = a.map(x => `<option>${esc(x)}</option>`).join(""); if (a.includes(v)) el.value = v; };
    const cur = () => ({ subject: tab === "my" ? "" : $("sub").value, grade: tab === "my" ? "" : $("gr").value, path: "x/x", id: "soan", title: "", kind: "exam" });
    const out = outBox($("out"), () => pick, { title: "Đề luyện tập", f: cur });
    const chosen = () => tab === "my" ? my.filter(x => x.on) : [...view.querySelectorAll("[data-f]:checked")].map(x => all.find(f => f.id === x.dataset.f)).filter(Boolean);
    const cell = (t, l) => pool.filter(q => q.type === t && (q.level || "") === l);
    function matrix() {
      const ty = TYPES.filter(t => pool.some(q => q.type === t)), lv = LV.filter(l => pool.some(q => (q.level || "") === l)), pr = [...view.querySelectorAll(".pk")].reduce((o, x) => (o[x.dataset.t + x.dataset.l] = x.value, o), {});
      $("mx").innerHTML = pool.length ? `<table><tr><th></th>${lv.map(l => `<th>${LN[l]}</th>`).join("")}</tr>${ty.map(t => `<tr><th>${TN[t]}</th>${lv.map(l => { const a = cell(t, l).length; return a ? `<td><input class="pk" type="number" min="0" max="${a}" data-t="${t}" data-l="${l}" value="${Math.min(a, +(pr[t + l] || 0))}" aria-label="${TN[t]} ${LN[l]}"><br><small class="muted">có ${a}</small></td>` : "<td>–</td>"; }).join("")}</tr>`).join("")}</table>` : '<p class="muted">Chọn bài ở mục 1 trước.</p>';
      $("sum").textContent = pool.length ? `· có ${pool.length} câu` : "";
    }
    let seq = 0; async function refresh() {
      const s = ++seq, fs = chosen(), got = []; $("sum").textContent = fs.length ? "· đang đọc…" : "";
      for (let i = 0; i < fs.length; i += 6) { got.push(...await Promise.all(fs.slice(i, i + 6).map(async f => { try { return { f, qs: f.qs || (await A.loadDoc(f)).qs }; } catch { return { f, qs: [] }; } }))); if (s !== seq || !view.isConnected) return; }
      const seen = new Set(); pool = []; for (const { f, qs } of got) for (const q of qs) { const k = norm(q); if (k.length > 3 && seen.has(k)) continue; seen.add(k); pool.push(own(q, f, pool.length + 1)); }
      matrix(); const has = new Set(pool.map(q => q.uid)); pick = pick.filter(q => has.has(q.uid)); list();
    }
    function list() {
      pick = order(pick); $("cnt").textContent = pick.length + " câu"; const miss = pick.filter(q => q.type !== "TL" && !keyOf(q)).length;
      $("list").innerHTML = pick.length ? (miss ? `<div><span>⚠️</span><span class="t">${miss} câu chưa có đáp án trong file nguồn.</span></div>` : "") + pick.map((q, i) => `<div><b>${i + 1}.</b><span class="t">${esc(plain(q.stem).slice(0, 170))}<br><small>${TN[q.type]}${q.level ? " · " + LN[q.level] : ""} · ${esc(q.from.kind === "exam" || q.from.qs ? q.from.title : A.lessonName(q.from.lesson || q.from.chapter || ""))}</small></span><button class="btn sm ghost" data-sw="${i}" title="Đổi câu khác cùng loại, cùng mức">🔄</button><button class="btn sm ghost" data-rm="${i}" title="Bỏ câu này">✕</button></div>`).join("") : '<p class="muted" style="padding:10px;margin:0">Chưa có câu nào.</p>';
    }
    const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function tree() {
      const ex = $("kind").value === "exam", fs = all.filter(f => f.subject === $("sub").value && f.grade === $("gr").value && (f.kind === "exam") === ex), G = new Map(); for (const f of fs) { const k = ex ? f.lesson || "Đề" : f.chapter || "Khác"; if (!G.has(k)) G.set(k, []); G.get(k).push(f); }
      $("tree").innerHTML = [...G.keys()].sort(coll.compare).map(k => `<details class="soCh"><summary><input type="checkbox" data-all aria-label="Chọn cả chương"> ${esc(k)} <small class="muted">${G.get(k).reduce((a, f) => a + A.countQ(f), 0)} câu</small></summary>${G.get(k).sort((a, b) => coll.compare(a.path, b.path)).map(f => `<label class="li"><input type="checkbox" data-f="${f.id}"><span>${esc(ex ? f.title : A.lessonName(f.lesson || "") + " · " + f.title)} <small>${A.countQ(f)} câu</small></span></label>`).join("")}</details>`).join("") || '<p class="muted">Chưa có bài.</p>';
      save("lhm-soan", { sub: $("sub").value, gr: $("gr").value, kind: $("kind").value }); refresh();
    }
    const grades = v => opts($("gr"), uniq(all.filter(f => f.subject === $("sub").value).map(f => f.grade)), v);
    opts($("sub"), uniq(all.map(f => f.subject)), st0.sub); grades(st0.gr); if (st0.kind) $("kind").value = st0.kind; tree();
    function mine() { $("mine").innerHTML = my.map((x, i) => `<div class="soCh"><label class="row"><input type="checkbox" data-my="${i}" ${x.on ? "checked" : ""}><b>${esc(x.title)}</b><small class="muted">${x.qs.length} câu: ${TYPES.map(t => [t, x.qs.filter(q => q.type === t).length]).filter(a => a[1]).map(a => a[1] + " " + TN[a[0]]).join(", ") || "không đọc được câu nào"}${x.miss.length ? ` · ⚠️ thiếu ảnh: ${esc(x.miss.slice(0, 4).join(", "))}${x.miss.length > 4 ? "…" : ""}` : ""}</small></label></div>`).join(""); }
    const imgs = new Map(); const missing = x => { x.miss = [...new Set([...x.text.matchAll(/\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/g)].map(m => m[1].split("/").pop()))].filter(n => !imgs.has(n.toLowerCase().replace(/\.\w+$/, ""))); };
    async function take(fl) {
      for (const f of fl) { if (/^image\//.test(f.type)) imgs.set(f.name.toLowerCase().replace(/\.\w+$/, ""), URL.createObjectURL(f)); }
      for (const f of fl) { if (!/\.(tex|txt)$/i.test(f.name)) continue; let text = await f.text(); if (text.includes("\ufffd")) text = new TextDecoder("windows-1258").decode(await f.arrayBuffer()); const title = f.name.replace(/\.\w+$/, ""), qs = A.parseTex(text); my.push({ id: "my" + my.length + "-" + Date.now().toString(36), title, text, qs, on: true, miss: [], imgs, kind: "exam", path: "x/x", subject: "", grade: "" }); out.title(title); }
      my.forEach(missing); mine(); refresh();
    }
    const dz = view.querySelector(".soDrop"); dz.ondragover = e => { e.preventDefault(); dz.classList.add("on"); }; dz.ondragleave = () => dz.classList.remove("on"); dz.ondrop = e => { e.preventDefault(); dz.classList.remove("on"); take([...e.dataTransfer.files]); }; dz.querySelector("input").onchange = e => { take([...e.target.files]); e.target.value = ""; };
    const root = view.querySelector(".soan");
    root.addEventListener("change", e => { const t = e.target; if (t === $("sub")) { grades(); tree(); } else if (t === $("gr") || t === $("kind")) tree(); else if (t.dataset.all !== undefined) { t.closest("details").querySelectorAll("[data-f]").forEach(x => { x.checked = t.checked; }); refresh(); } else if (t.dataset.f) refresh(); else if (t.dataset.my) { my[+t.dataset.my].on = t.checked; refresh(); } });
    root.addEventListener("click", e => { const b = e.target.closest("button"); if (e.target.dataset.all !== undefined) e.stopPropagation(); if (!b) return;
      if (b.dataset.t) { tab = b.dataset.t; root.querySelectorAll("[data-t].btn").forEach(x => x.classList.toggle("primary", x === b)); root.querySelectorAll("[data-p]").forEach(x => { x.hidden = x.dataset.p !== tab; }); refresh(); }
      else if (b.dataset.a === "all") { pick = [...pool]; list(); }
      else if (b.dataset.a === "rand") { const w = [...root.querySelectorAll(".pk")]; if (w.length && !w.some(x => +x.value > 0)) { A.toast("Nhập số câu cần lấy ở từng ô trước."); return; } pick = w.flatMap(x => shuf(cell(x.dataset.t, x.dataset.l)).slice(0, Math.max(0, +x.value || 0))); list(); }
      else if (b.dataset.a === "thpt") { const Q = { TN: 18, DS: 4, TLN: 6, TL: 0 }; for (const t of TYPES) { const w = [...root.querySelectorAll(`.pk[data-t="${t}"]`)]; const tot = w.reduce((a, x) => a + +x.max, 0); let left = Math.min(Q[t], tot); w.forEach(x => { x.value = Math.min(+x.max, Math.floor(Q[t] * x.max / Math.max(1, tot))); left -= x.value; }); for (let g = 0; left > 0 && g < 99; g++) for (const x of w) if (left > 0 && +x.value < +x.max) { x.value = +x.value + 1; left--; } } root.querySelector('[data-a="rand"]').click(); }
      else if (b.dataset.rm) { pick.splice(+b.dataset.rm, 1); list(); }
      else if (b.dataset.sw) { const q = pick[+b.dataset.sw], used = new Set(pick.map(x => x.uid)), c = shuf(cell(q.type, q.level || "").filter(x => !used.has(x.uid)))[0]; if (!c) { A.toast("Không còn câu nào khác cùng loại, cùng mức."); return; } pick[+b.dataset.sw] = c; list(); } });
  }
  window.LHMSlide = { page, openFor, play, pptx, beamer, draw, plan, _set: a => { A = a; css(); } };
})();
