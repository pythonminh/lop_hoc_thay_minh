/* video.js — xưởng video / infographic bài giảng cho một câu hỏi (ADMIN, dùng Gemini). */
(() => {
  const BRAND = "Lớp học Thầy Minh Zalo 0946111107";
  const TYPES = {
    de: ["📖", "Đọc đề", "#1e3a8a"], dulieu: ["🔎", "Phân tích dữ kiện", "#ea580c"], minhhoa: ["🎯", "Bản chất bài toán", "#0d9488"],
    congthuc: ["📘", "Công thức cần nhớ", "#2563eb"], giai: ["✍️", "Giải chi tiết", "#15803d"], y: ["✅", "Xét từng ý", "#15803d"],
    ketluan: ["🏁", "Kết luận", "#ea580c"], luuy: ["⚠️", "Sai lầm thường gặp", "#dc2626"], tongket: ["📌", "Tổng kết", "#1e3a8a"]
  };
  const VOICES = [["Charon", "Nam trầm ấm"], ["Orus", "Nam rõ ràng"], ["Iapetus", "Nam nhẹ nhàng"], ["Fenrir", "Nam mạnh mẽ"]];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let A, SB = null, AUD = [], busy = false;

  function css() {
    if (document.getElementById("vdCss")) return;
    const st = document.createElement("style"); st.id = "vdCss"; st.textContent = `
.vdWrap{position:fixed;inset:0;z-index:300;background:rgba(15,23,42,.6);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px}
.vdBox{background:#fff;border-radius:14px;width:min(1200px,100%);padding:14px 16px 18px;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.vdTop{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.vdTop h3{margin:0;flex:1;font-size:18px;color:#13325b}
.vdCtl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.vdCtl select{padding:6px 8px;border-radius:8px;border:1px solid #cbd5e1}
.vdSt{font-size:13.5px;color:#475569;min-height:20px}.vdSt.err{color:#b91c1c}
.vdGrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:14px}@media(max-width:900px){.vdGrid{grid-template-columns:1fr}}
.vdSteps{max-height:70vh;overflow:auto;display:flex;flex-direction:column;gap:8px}
.vdStep{border:1px solid #e2e8f0;border-left:5px solid var(--c);border-radius:10px;padding:8px}
.vdStep .h{display:flex;gap:6px;align-items:center;font-weight:700;color:var(--c);font-size:13.5px}
.vdStep input,.vdStep textarea{width:100%;box-sizing:border-box;border:1px solid #e2e8f0;border-radius:6px;padding:5px 7px;font:13px/1.45 inherit;margin-top:4px}
.vdStep textarea.say{background:#f8fafc;font-style:italic}
.vdView{position:sticky;top:0}.vdView canvas{width:100%;height:auto;background:#000;border-radius:10px;display:block}
.vdView.tall canvas{max-height:72vh;width:auto;margin:auto}
.vdInfo img{max-width:100%;border:1px solid #e2e8f0;border-radius:8px}
/* sân khấu (ẩn ngoài màn hình, dùng để chụp khung hình) */
.vs{position:fixed;left:-30000px;top:0;background:#f5f9ff;font-family:Inter,"Segoe UI",Arial,sans-serif;color:#0f172a;overflow:hidden;display:flex;flex-direction:column}
.vsBrand{background:#13325b;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;letter-spacing:.3px;flex:none}
.vsMain{flex:1;display:grid;gap:var(--g);padding:var(--g);min-height:0}
.vs.h .vsMain{grid-template-columns:40fr 60fr}.vs.v .vsMain{grid-template-rows:38fr 62fr}
.vsQ,.vsS{background:#fff;border:3px solid #13325b;border-radius:22px;padding:var(--p);overflow:hidden;min-height:0;display:flex;flex-direction:column}
.vsQh{font-weight:800;color:#13325b;margin-bottom:.4em;font-size:.9em;letter-spacing:.5px}
.vsQb{flex:1;min-height:0;overflow:hidden;line-height:1.45}
.vsQb img{max-width:100%;height:auto}.vsQb .op{margin:.25em 0}.vsQb .op b{color:#13325b}
.vsQb .ops{display:grid;grid-template-columns:1fr 1fr;gap:.2em 1em}.vs.v .vsQb .ops{grid-template-columns:1fr 1fr}
.vsS{border-color:var(--c)}
.vsTag{align-self:flex-start;background:var(--c);color:#fff;font-weight:800;border-radius:999px;padding:.2em .8em;font-size:.8em}
.vsTitle{font-weight:800;color:var(--c);font-size:1.15em;margin:.35em 0 .3em}
.vsLines{flex:1;min-height:0;overflow:hidden}
.vsLn{margin:.32em 0;padding:.28em .55em;border-radius:12px;line-height:1.4;opacity:0}.vsLn.on{opacity:1}
.t-congthuc .vsLn{background:#eff6ff;border:2px solid #2563eb}
.t-dulieu .vsLn{border-left:6px solid #ea580c;background:#fff7ed}
.t-giai .vsLn,.t-y .vsLn{border-left:6px solid #16a34a;background:#f0fdf4}
.t-luuy .vsLn{border-left:6px solid #dc2626;background:#fef2f2}
.t-minhhoa .vsLn{border-left:6px solid #0d9488;background:#f0fdfa}
.t-ketluan .vsLn:first-of-type{font-size:1.35em;font-weight:800;color:#c2410c;background:#fff7ed;border:3px solid #ea580c;text-align:center}
.t-tongket .vsLn{border-left:6px solid #13325b;background:#f1f5f9}
.vsLn .ok{color:#15803d;font-weight:800}.vsLn .ng{color:#dc2626;font-weight:800}
.vsDe{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#13325b;text-align:center;gap:.4em}.vsDe .i{font-size:3.2em}
.vsDots{display:flex;gap:.35em;justify-content:center;margin-top:.3em}.vsDots i{width:.5em;height:.5em;border-radius:50%;background:#cbd5e1}.vsDots i.on{background:var(--c)}
/* infographic */
.ig{position:fixed;left:-30000px;top:0;width:1080px;background:#f5f9ff;font-family:Inter,"Segoe UI",Arial,sans-serif;color:#0f172a;font-size:24px;padding-bottom:30px}
.ig .vsBrand{height:90px;font-size:38px}.ig .sec{background:#fff;margin:22px 26px 0;border-radius:20px;border:3px solid var(--c,#13325b);padding:18px 22px}
.ig .sec h4{margin:0 0 10px;color:var(--c,#13325b);font-size:26px}.ig .vsLn{opacity:1}`;
    document.head.append(st);
  }

  /* ---------- kịch bản ---------- */
  function stepsHTML() {
    return SB.steps.map((s, i) => { const t = TYPES[s.type] || TYPES.giai;
      return `<div class="vdStep" style="--c:${t[2]}" data-i="${i}"><div class="h">${t[0]} Bước ${i + 1} · ${t[1]}</div>
        <input class="ti" value="${esc(s.title || "")}" placeholder="Tiêu đề">
        ${s.type === "de" ? "" : `<textarea class="ln" rows="${Math.min(7, (s.lines || []).length + 1)}" placeholder="Mỗi dòng hiện lần lượt">${esc((s.lines || []).join("\n"))}</textarea>`}
        <textarea class="say" rows="3" placeholder="Lời thầy giảng">${esc(s.say || "")}</textarea></div>`; }).join("");
  }
  function readSteps(box) {
    box.querySelectorAll(".vdStep").forEach(el => { const s = SB.steps[+el.dataset.i]; const ti = el.querySelector(".ti"), ln = el.querySelector(".ln"), sy = el.querySelector(".say");
      const nl = ln ? ln.value.split("\n").map(x => x.trim()).filter(Boolean) : [];
      if (s.say !== sy.value || JSON.stringify(s.lines || []) !== JSON.stringify(nl)) AUD[+el.dataset.i] = null;
      s.title = ti.value; s.lines = nl; s.say = sy.value; });
  }

  /* ---------- giọng đọc ---------- */
  async function audioFor(i, ac, voice, say) {
    const s = SB.steps[i]; const key = voice + "|" + s.say;
    if (AUD[i] && AUD[i].key === key) return AUD[i];
    let buf = null, err = "";
    if (s.say && s.say.trim()) {
      for (let k = 0; k < 3 && !buf; k++) {
        try { const r = await window.LHMAdmin.aiTts(s.say, voice);
          const bin = atob(r.b64), n = bin.length >> 1, b = ac.createBuffer(1, n, r.rate), ch = b.getChannelData(0);
          for (let j = 0; j < n; j++) { let v = bin.charCodeAt(2 * j) | (bin.charCodeAt(2 * j + 1) << 8); if (v >= 32768) v -= 65536; ch[j] = v / 32768; }
          buf = b; }
        catch (e) { err = e.message; if (/quota|rate|429|exhaust/i.test(err)) { say(`Đợi lượt giọng đọc (${k + 1}/3)…`); await sleep(20000); } else break; }
      }
    }
    const words = (s.say || "").split(/\s+/).length;
    AUD[i] = { key, buf, dur: buf ? buf.duration : Math.max(3, words * 0.38), err };
    return AUD[i];
  }

  /* ---------- sân khấu & khung hình ---------- */
  function dims(fmt) { return fmt === "v" ? { W: 1080, H: 1920, fs: 34, bh: 110, bf: 44, g: 22, p: 26 } : { W: 1920, H: 1080, fs: 36, bh: 92, bf: 42, g: 22, p: 26 }; }
  async function buildStage(fmt) {
    const d = dims(fmt); const st = document.createElement("div"); st.className = "vs " + fmt;
    st.style.cssText = `width:${d.W}px;height:${d.H}px;font-size:${d.fs}px;--g:${d.g}px;--p:${d.p}px`;
    st.innerHTML = `<div class="vsBrand" style="height:${d.bh}px;font-size:${d.bf}px">${BRAND}</div><div class="vsMain"><div class="vsQ"><div class="vsQh">ĐỀ BÀI${A.no ? " · CÂU " + A.no : ""}</div><div class="vsQb"></div></div><div class="vsS"></div></div>`;
    document.body.append(st);
    const qb = st.querySelector(".vsQb"); const q = A.q;
    let src = q.stem || "";
    await A.renderInto(qb, src);
    if (q.type === "TN" || q.type === "DS") {
      const L = q.type === "TN" ? ["A", "B", "C", "D", "E", "F"] : ["a", "b", "c", "d", "e", "f"];
      const box = document.createElement("div"); box.className = q.type === "TN" && q.options.every(o => o.text.length < 40) ? "ops" : "";
      for (const [i, o] of q.options.entries()) { const el = document.createElement("div"); el.className = "op"; el.innerHTML = `<b>${L[i]}${q.type === "TN" ? "." : ")"}</b> <span></span>`; box.append(el); await A.renderInto(el.querySelector("span"), o.text); }
      qb.append(box);
    }
    await fitBox(qb, d.fs);
    return st;
  }
  async function fitBox(el, fs) {
    for (let f = fs; f >= 14 && el.scrollHeight > el.clientHeight + 2; f -= 2) { el.style.fontSize = f + "px"; await sleep(30); }
  }
  async function fillStep(st, i, fs) {
    const s = SB.steps[i], t = TYPES[s.type] || TYPES.giai, box = st.querySelector(".vsS");
    box.style.setProperty("--c", t[2]); box.className = "vsS t-" + s.type;
    const dots = `<div class="vsDots">${SB.steps.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div>`;
    if (s.type === "de") { box.innerHTML = `<span class="vsTag">BƯỚC ${i + 1}/${SB.steps.length} · ${t[1].toUpperCase()}</span><div class="vsDe"><div class="i">📖</div><div style="font-size:1.3em;font-weight:800">${esc(s.title || "Các em đọc kĩ đề bài")}</div><div style="color:#64748b">Quan sát dữ kiện ở khung bên ${st.classList.contains("v") ? "trên" : "trái"}</div></div>${dots}`; return 0; }
    box.innerHTML = `<span class="vsTag">BƯỚC ${i + 1}/${SB.steps.length} · ${t[1].toUpperCase()}</span><div class="vsTitle"></div><div class="vsLines"></div>${dots}`;
    await A.renderInto(box.querySelector(".vsTitle"), s.title || "");
    const ls = box.querySelector(".vsLines");
    for (const l of s.lines || []) { const el = document.createElement("div"); el.className = "vsLn"; ls.append(el);
      await A.renderInto(el, l.replace(/⇒\s*ĐÚNG/g, "⇒ \\textbf{ĐÚNG}").replace(/⇒\s*SAI/g, "⇒ \\textbf{SAI}")); }
    for (const el of ls.querySelectorAll(".vsLn")) { const h = el.innerHTML; if (/ĐÚNG/.test(el.textContent)) el.innerHTML = h.replace(/ĐÚNG/g, '<span class="ok">ĐÚNG</span>'); else if (/SAI\b/.test(el.textContent)) el.innerHTML = h.replace(/SAI/g, '<span class="ng">SAI</span>'); }
    ls.querySelectorAll(".vsLn").forEach(x => x.classList.add("on")); await fitBox(ls, fs); ls.querySelectorAll(".vsLn").forEach(x => x.classList.remove("on"));
    return (s.lines || []).length;
  }
  async function shot(st, W, H) {
    const url = await window.htmlToImage.toPng(st, { width: W, height: H, pixelRatio: 1, backgroundColor: "#f5f9ff", style: { left: "0", top: "0", position: "static" } });
    const im = new Image(); await new Promise(r => { im.onload = r; im.onerror = r; im.src = url; }); return im;
  }
  // dựng toàn bộ khung hình: mỗi bước có (số dòng + 1) trạng thái
  async function buildFrames(fmt, say) {
    await A.loadH2I(); const d = dims(fmt); const st = await buildStage(fmt); const frames = [];
    try {
      for (let i = 0; i < SB.steps.length; i++) {
        say(`Dựng khung hình bước ${i + 1}/${SB.steps.length}…`);
        const n = await fillStep(st, i, d.fs); const lns = [...st.querySelectorAll(".vsLn")]; const imgs = [];
        for (let k = 0; k <= n; k++) { lns.forEach((x, j) => x.classList.toggle("on", j < k)); imgs.push(await shot(st, d.W, d.H)); }
        frames.push(imgs);
      }
    } finally { st.remove(); }
    return frames;
  }

  /* ---------- phát / ghi ---------- */
  async function play(view, fmt, voice, record, say) {
    const d = dims(fmt); const ac = new (window.AudioContext || window.webkitAudioContext)();
    say("Đang tạo giọng đọc…"); const auds = [];
    for (let i = 0; i < SB.steps.length; i++) { say(`Tạo giọng đọc bước ${i + 1}/${SB.steps.length}…`); auds.push(await audioFor(i, ac, voice, say)); }
    const noVoice = auds.filter(a => !a.buf && SB.steps[auds.indexOf(a)].say).length;
    const frames = await buildFrames(fmt, say);
    // dòng thời gian
    const T = []; let t = 0.4;
    SB.steps.forEach((s, i) => { const dur = auds[i].dur + (s.type === "de" ? 3 : 0.9) + (s.type === "tongket" ? 3 : 0); T.push({ i, t0: t, dur, a: auds[i] }); t += dur; });
    const total = t + 0.6;
    const cv = view.querySelector("canvas"); cv.width = d.W; cv.height = d.H; view.classList.toggle("tall", fmt === "v"); const g = cv.getContext("2d");
    const dest = ac.createMediaStreamDestination(); const t0 = ac.currentTime + 0.3;
    for (const x of T) if (x.a.buf) { const src = ac.createBufferSource(); src.buffer = x.a.buf; src.connect(ac.destination); src.connect(dest); src.start(t0 + x.t0 + 0.15); }
    let rec, chunks = [];
    if (record) {
      const mime = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
      const stream = new MediaStream([cv.captureStream(30).getVideoTracks()[0], ...dest.stream.getAudioTracks()]);
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 5e6, audioBitsPerSecond: 128000 } : {});
      rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(1000);
    }
    say(record ? "⏺ Đang ghi video… (giữ nguyên tab này đến khi xong)" : "▶ Đang phát xem trước…" + (noVoice ? ` (${noVoice} bước chưa có giọng đọc)` : ""));
    let prev = null, prevT = 0, cur = null;
    await new Promise(res => {
      const tick = () => {
        if (!busy) return res();
        const now = ac.currentTime - t0; if (now >= total) return res();
        const x = T.find(y => now >= y.t0 && now < y.t0 + y.dur) || T[T.length - 1];
        const imgs = frames[x.i], n = imgs.length - 1, local = Math.max(0, now - x.t0);
        const k = n ? Math.min(n, 1 + Math.floor((local / Math.max(1, x.a.dur * 0.9)) * n)) : 0;
        const img = imgs[local < 0.25 && n ? 0 : k];
        if (img !== cur) { prev = cur; cur = img; prevT = now; }
        const a = prev ? Math.min(1, (now - prevT) / 0.3) : 1;
        if (prev && a < 1) { g.globalAlpha = 1; g.drawImage(prev, 0, 0, d.W, d.H); g.globalAlpha = a; }
        g.drawImage(cur, 0, 0, d.W, d.H); g.globalAlpha = 1;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    let blob = null;
    if (rec) { await new Promise(r => { rec.onstop = r; rec.stop(); }); blob = new Blob(chunks, { type: (rec.mimeType || "video/webm").split(";")[0] }); }
    ac.close();
    return { blob, noVoice, total };
  }

  /* ---------- infographic ---------- */
  async function infographic(say) {
    await A.loadH2I(); say("Đang dựng infographic…");
    const ig = document.createElement("div"); ig.className = "ig";
    ig.innerHTML = `<div class="vsBrand">${BRAND}</div><div class="sec" style="--c:#13325b"><h4>📖 Đề bài${A.no ? " · Câu " + A.no : ""}</h4><div class="vsQb q"></div></div>`;
    document.body.append(ig);
    try {
      const q = A.q, qb = ig.querySelector(".q"); await A.renderInto(qb, q.stem || "");
      if (q.type === "TN" || q.type === "DS") { const L = q.type === "TN" ? "ABCDEF" : "abcdef";
        for (const [i, o] of q.options.entries()) { const el = document.createElement("div"); el.className = "op"; el.innerHTML = `<b>${L[i]}${q.type === "TN" ? "." : ")"}</b> <span></span>`; qb.append(el); await A.renderInto(el.querySelector("span"), o.text); } }
      for (const s of SB.steps) { if (s.type === "de" || !(s.lines || []).length) continue; const t = TYPES[s.type] || TYPES.giai;
        const sec = document.createElement("div"); sec.className = "sec t-" + s.type; sec.style.setProperty("--c", t[2]);
        sec.innerHTML = `<h4>${t[0]} ${esc(t[1])}${s.title ? " – " : ""}<span class="tt"></span></h4>`; ig.append(sec);
        await A.renderInto(sec.querySelector(".tt"), s.title || "");
        for (const l of s.lines) { const el = document.createElement("div"); el.className = "vsLn"; sec.append(el); await A.renderInto(el, l); } }
      await sleep(300);
      const url = await window.htmlToImage.toPng(ig, { width: 1080, height: ig.scrollHeight, pixelRatio: 2, backgroundColor: "#f5f9ff", style: { left: "0", position: "static" } });
      return url;
    } finally { ig.remove(); }
  }

  /* ---------- giao diện ---------- */
  function open(api) {
    A = api; css(); SB = null; AUD = [];
    const wrap = document.createElement("div"); wrap.className = "vdWrap";
    wrap.innerHTML = `<div class="vdBox"><div class="vdTop"><h3>🎬 Video / Infographic bài giảng${A.no ? " – Câu " + A.no : ""}</h3><button class="btn sm ghost" data-a="x">✕ Đóng</button></div>
      <div class="vdCtl"><select data-a="fmt"><option value="h">Ngang 16:9 (1920×1080)</option><option value="v">Dọc 9:16 (1080×1920)</option></select>
        <select data-a="voice">${VOICES.map(v => `<option value="${v[0]}">🎙 ${v[1]}</option>`).join("")}</select>
        <button class="btn sm primary" data-a="gen">🧠 Tạo kịch bản</button><button class="btn sm" data-a="play" disabled>▶ Xem trước</button><button class="btn sm" data-a="rec" disabled>⏺ Xuất video</button><button class="btn sm" data-a="ig" disabled>🖼 Infographic</button><button class="btn sm ghost" data-a="stop" hidden>■ Dừng</button></div>
      <div class="vdSt"></div>
      <div class="vdGrid"><div class="vdSteps"><p class="muted sm">Bấm <b>Tạo kịch bản</b>: AI phân tích đề, lời giải và soạn các bước giảng (đọc đề → dữ kiện → bản chất → công thức → giải → kết luận → lưu ý → tổng kết). Thầy sửa được từng bước trước khi xuất.</p></div>
        <div class="vdView"><canvas width="1920" height="1080"></canvas><div class="vdInfo"></div></div></div></div>`;
    document.body.append(wrap);
    const $ = s => wrap.querySelector(s), st = $(".vdSt");
    const say = (t, err) => { st.textContent = t; st.classList.toggle("err", !!err); };
    const btn = a => wrap.querySelector(`[data-a="${a}"]`);
    const setBusy = b => { busy = b; ["gen", "play", "rec", "ig"].forEach(a => btn(a).disabled = b || (a !== "gen" && !SB)); btn("stop").hidden = !b; };
    const steps = $(".vdSteps");
    wrap.addEventListener("click", async e => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
      if (a === "x") { busy = false; wrap.remove(); return; }
      if (a === "stop") { busy = false; return; }
      if (busy) return;
      if (!window.LHMAdmin?.hasAI()) {
        const k = (prompt("Chưa có khóa Gemini API.\nTạo miễn phí tại aistudio.google.com/apikey rồi dán vào đây (một lần):") || "").trim(); if (!k) return;
        try { await window.LHMAdmin.setGeminiKey(k); } catch {} }
      try {
        if (a === "gen") { setBusy(true); say("🧠 AI đang soạn kịch bản…");
          SB = await window.LHMAdmin.aiStoryboard(A.src, A.info); AUD = [];
          steps.innerHTML = (SB.kiemtra && SB.kiemtra !== "ok" ? `<div class="vdStep" style="--c:#dc2626"><div class="h">⚠️ AI phát hiện</div>${esc(SB.kiemtra)}</div>` : "") + stepsHTML();
          say(`✅ Kịch bản ${SB.steps.length} bước${SB.answer ? " · đáp án: " + SB.answer : ""}. Sửa nếu cần rồi bấm Xem trước hoặc Xuất video.`); }
        else if (a === "play" || a === "rec") { readSteps(steps); setBusy(true); $(".vdInfo").innerHTML = "";
          const r = await play($(".vdView"), btn("fmt").value, btn("voice").value, a === "rec", say);
          if (r.blob) { say(`✅ Xong video ${Math.round(r.total)} giây.` + (r.noVoice ? ` ⚠️ ${r.noVoice} bước không tạo được giọng đọc (hết lượt Gemini?).` : ""), !!r.noVoice);
            A.showResult(r.blob, true, { name: "Cau" + (A.no || "") + "-video" }); }
          else say(busy ? "Đã phát xong." : "Đã dừng."); }
        else if (a === "ig") { readSteps(steps); setBusy(true); const url = await infographic(say);
          $(".vdInfo").innerHTML = `<p class="sm"><a class="btn sm primary" download="Cau${A.no || ""}-infographic.png" href="${url}">⬇ Tải ảnh PNG</a></p><img src="${url}" alt="Infographic">`; say("✅ Infographic xong."); }
      } catch (err) { say("⚠️ " + err.message, true); }
      setBusy(false);
    });
  }
  window.LHMVideo = { open };
})();
