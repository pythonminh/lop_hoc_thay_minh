/* video.js — xưởng video / infographic bài giảng cho một câu hỏi (ADMIN, dùng Gemini). */
(() => {
  const BRAND = "Lớp học Thầy Minh Zalo 0946111107";
  const TYPES = {
    de: ["📖", "Đọc đề", "#1e3a8a"], dulieu: ["🔎", "Phân tích dữ kiện", "#ea580c"], minhhoa: ["🎯", "Bản chất bài toán", "#0d9488"],
    congthuc: ["📘", "Công thức cần nhớ", "#2563eb"], giai: ["✍️", "Giải chi tiết", "#15803d"], y: ["✅", "Xét từng ý", "#15803d"],
    ketluan: ["🏁", "Kết luận", "#ea580c"], luuy: ["⚠️", "Sai lầm thường gặp", "#dc2626"], tongket: ["📌", "Tổng kết", "#1e3a8a"]
  };
  const VOICES = [["Charon", "Nam trầm ấm"], ["none", "Không giọng (nhanh)"], ["Orus", "Nam rõ ràng"], ["Iapetus", "Nam nhẹ nhàng"], ["Fenrir", "Nam mạnh mẽ"]];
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
.ig .sec h4{margin:0 0 10px;color:var(--c,#13325b);font-size:26px}.ig .vsLn{opacity:1}` + VO_CSS;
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
  const AUDX = {};
  async function ttsBuf(text, ac, voice, say) {
    let buf = null, err = "";
    if (text && text.trim() && voice !== "none") {
      for (let k = 0; k < 3 && !buf; k++) {
        try { const r = await window.LHMAdmin.aiTts(text, voice);
          const bin = atob(r.b64), n = bin.length >> 1, b = ac.createBuffer(1, n, r.rate), ch = b.getChannelData(0);
          for (let j = 0; j < n; j++) { let v = bin.charCodeAt(2 * j) | (bin.charCodeAt(2 * j + 1) << 8); if (v >= 32768) v -= 65536; ch[j] = v / 32768; }
          buf = b; }
        catch (e) { err = e.message; if (/quota|rate|429|exhaust/i.test(err)) { say(`Đợi lượt giọng đọc (${k + 1}/3)…`); await sleep(20000); } else break; }
      }
    }
    // không có giọng: ước lượng 110 từ/phút để vẫn đủ thời gian đọc
    return { buf, dur: buf ? buf.duration : Math.max(3, (text || "").split(/\s+/).length * 0.55), err };
  }
  async function audioFor(i, ac, voice, say) {
    const s = SB.steps[i]; const key = voice + "|" + s.say;
    if (AUD[i] && AUD[i].key === key && (!AUD[i].buf || AUD[i].buf.sampleRate)) return AUD[i];
    AUD[i] = Object.assign({ key }, await ttsBuf(s.say, ac, voice, say)); return AUD[i];
  }
  async function audioText(id, text, ac, voice, say) {
    const key = voice + "|" + text; if (AUDX[id] && AUDX[id].key === key) return AUDX[id];
    AUDX[id] = Object.assign({ key }, await ttsBuf(text, ac, voice, say)); return AUDX[id];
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
    const noVoice = voice === "none" ? 0 : auds.filter(a => !a.buf && SB.steps[auds.indexOf(a)].say).length;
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

  /* =================== GIAO DIỆN "VỞ Ô LY – VIẾT TAY ĐỘNG" (V110) =================== */
  const VO = {
    v: { W: 1080, H: 1920, fr: 22, safe: { l: 100, r: 200, t: 180, b: 350 }, fs: 46, fsMin: 36, deFs: 32, gap: 16, c1: 24 },
    h: { W: 1920, H: 1080, fr: 20, safe: { l: 120, r: 110, t: 70, b: 80 }, fs: 40, fsMin: 30, deFs: 32, gap: 14, c1: 24 }
  };
  const REG = { dulieu: "B", minhhoa: "B", congthuc: "C", giai: "C", y: "C", ketluan: "C", luuy: "D", tongket: "D" };
  const REGLAB = { A: "ĐỀ BÀI", B: "HÌNH VẼ · PHÂN TÍCH", C: "BÀI GIẢI", D: "GHI NHỚ" };
  const OUTRO = ["LỚP HỌC THẦY MINH", "TOÁN – VẬT LÍ THPT", "Hiểu bản chất – Vững phương pháp", "Zalo: 0946111107", "#LophocThayMinh"];
  const OUTRO_SAY = "Lớp học Thầy Minh. Hiểu bản chất, vững phương pháp. Liên hệ Zalo: không chín bốn sáu, một một một, một không bảy.";
  const VO_CSS = `
.vo{position:fixed;left:-30000px;top:0;overflow:hidden;font-family:"VoHand","Patrick Hand","Segoe Print","Comic Sans MS",cursive;color:#1f2937;background:linear-gradient(135deg,#9a6a35,#c9995a 45%,#8a5a2b)}
.vo .paper{position:absolute;inset:var(--fr);background-color:#fffefb;background-image:linear-gradient(#b8cbe8 1.4px,transparent 1.4px),linear-gradient(90deg,#b8cbe8 1.4px,transparent 1.4px),linear-gradient(#e3ecf8 1px,transparent 1px),linear-gradient(90deg,#e3ecf8 1px,transparent 1px);background-size:var(--c4) var(--c4),var(--c4) var(--c4),var(--c1) var(--c1),var(--c1) var(--c1);border-radius:8px;box-shadow:0 0 0 2px #6b4423,inset 0 0 30px rgba(0,0,0,.05)}
.vo .mg{position:absolute;top:0;bottom:0;left:var(--ml);width:3px;background:#e11d48;opacity:.7}
.vo .vtools{position:absolute;font-size:70px;filter:drop-shadow(2px 3px 2px rgba(0,0,0,.25));line-height:1}
.vo .safe{position:absolute;display:flex;flex-direction:column;gap:var(--gap)}
.vo .hd{flex:none;font-size:28px;color:#334155;border-bottom:2px dashed #94a3b8;padding-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vo .ft{flex:none;font-size:28px;color:#1e3a8a;text-align:center;border-top:2px dashed #94a3b8;padding-top:4px}
.vo .vcols{flex:1;min-height:0;display:flex;flex-direction:column;gap:var(--gap)}
.vo.h .vcols{display:grid;grid-template-columns:40fr 60fr}
.vo .reg{display:flex;flex-direction:column;min-height:0}
.vo .lab{align-self:flex-start;font-weight:700;font-size:30px;padding:0 14px;border-radius:8px;color:#fff;margin-bottom:6px;letter-spacing:.5px}
.vo .rA .lab{background:#1d4ed8}.vo .rB .lab{background:#ea580c}.vo .rC .lab{background:#15803d}.vo .rD .lab{background:#b45309}
.vo .bd{flex:1;min-height:0;overflow:hidden;line-height:1.36}
.vo .rA .bd{background:rgba(219,234,254,.55);border-left:6px solid #1d4ed8;padding:4px 12px;border-radius:6px;color:#0f172a}
.vo .rB .bd{border-left:6px solid #ea580c;padding:2px 12px;color:#7c2d12}
.vo .rC .bd{padding:2px 4px;color:#14532d}
.vo .rD .bd{background:rgba(254,249,215,.92);border:3px solid #facc15;border-radius:14px;padding:6px 14px;color:#422006}
.vo .bd img{max-width:100%;height:auto}.vo .bd mjx-container,.vo .ln mjx-container{color:inherit!important}
.vo .ttl{font-weight:700;margin-bottom:.15em;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}
.vo .ln{margin:.14em 0;visibility:hidden}.vo .ln.on{visibility:visible}.vo .ln.off{display:none}
.vo .ln.cf{border:3px solid #2563eb;border-radius:12px;padding:0 .35em;width:fit-content;max-width:100%;box-sizing:border-box;color:#1e3a8a}
.vo .ln.red{color:#dc2626}
.vo .ln.ans{border:4px solid #16a34a;border-radius:44px;padding:.05em .55em;width:fit-content;max-width:100%;box-sizing:border-box;color:#15803d;font-weight:700}
.vo .ok{color:#15803d;font-weight:700}.vo .ng{color:#dc2626;font-weight:700}
.vo .op{margin:.1em 0}.vo .op b{color:#1d4ed8;margin-right:.2em}
.vo .op.right{border:4px solid #16a34a;border-radius:40px;padding:0 .4em;width:fit-content;max-width:100%;box-sizing:border-box}
.vo .think{flex:none;background:#fef3c7;border:3px dashed #f59e0b;border-radius:18px;padding:10px 14px;text-align:center;color:#92400e;font-size:38px;line-height:1.25}
.vo .think small{display:block;font-size:30px;color:#a16207}
.vo .think .cd{font-size:84px;font-weight:700;color:#dc2626;line-height:1.05}
.vo .outro{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:18px;color:#1e3a8a}
.vo .outro .ln{margin:0}.vo .outro .o0{font-size:86px;font-weight:700;color:#13325b}.vo .outro .o1{font-size:52px;color:#1d4ed8}
.vo .outro .o2{font-size:46px;color:#15803d}.vo .outro .o3{font-size:76px;font-weight:700;color:#dc2626}.vo .outro .o4{font-size:44px;color:#475569}
.vo.v .outro .o0{font-size:70px}.vo.v .outro .o3{font-size:66px}
.vo.ig{position:fixed;height:auto}.vo.ig .safe{position:relative;margin:110px 90px 110px 130px;gap:22px}.vo.ig .bd{flex:none;overflow:visible}.vo.ig .ln{visibility:visible}`;

  let FONT_CSS = null;
  async function voFont() {
    if (FONT_CSS !== null) return FONT_CSS;
    const base = new URL("assets/fonts/", location.href).href;
    const faces = [["vietnamese", "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB"],
      ["latin-ext", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"],
      ["latin", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"]];
    let css = "";
    for (const [sub, range] of faces) {
      try { const b = await (await fetch(base + `patrick-hand-${sub}-400-normal.woff2`)).blob();
        const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
        css += `@font-face{font-family:"VoHand";font-style:normal;font-weight:400;font-display:block;src:url(${url}) format("woff2");unicode-range:${range}}\n`; } catch {}
    }
    const st = document.createElement("style"); st.id = "voFont"; st.textContent = css; document.head.append(st);
    try { await document.fonts.load('46px "VoHand"', "Tiếng Việt ạẫđơư"); } catch {}
    FONT_CSS = css; return css;
  }
  async function voShot(st, W, H) {
    const url = await window.htmlToImage.toPng(st, { width: W, height: H, pixelRatio: 1, fontEmbedCSS: FONT_CSS || "", style: { left: "0", top: "0", position: "static" } });
    const im = new Image(); await new Promise(r => { im.onload = r; im.onerror = r; im.src = url; }); return im;
  }
  const relRect = (st, el) => { const a = st.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: Math.max(20, b.width), h: Math.max(20, b.height) }; };
  function voHead() {
    const i = A.info || {}; const bits = [i.subject, i.grade, i.lesson, A.no ? "Câu " + A.no : ""].filter(Boolean).map(esc);
    return `<div class="hd">📒 ${bits.join(" • ")}</div>`;
  }
  const voFoot = () => `<div class="ft">#LophocThayMinh • Zalo: 0946111107</div>`;
  function voStage(fmt) {
    const d = VO[fmt], s = d.safe; const st = document.createElement("div"); st.className = "vo " + fmt;
    st.style.cssText = `width:${d.W}px;height:${d.H}px;font-size:${d.fs}px;--fr:${d.fr}px;--c1:${d.c1}px;--c4:${d.c1 * 4}px;--ml:${s.l - 28}px;--gap:${d.gap}px`;
    st.innerHTML = `<div class="paper"><div class="mg"></div></div><div class="vtools" style="right:${fmt === "v" ? 40 : 26}px;bottom:${fmt === "v" ? 70 : 18}px">✏️📏</div>
      <div class="safe" style="left:${s.l}px;top:${s.t}px;width:${d.W - s.l - s.r}px;height:${d.H - s.t - s.b}px"></div>`;
    document.body.append(st); return st;
  }
  async function voDe(bd, circled) {
    const q = A.q; await A.renderInto(bd, q.stem || "");
    if (q.type === "TN" || q.type === "DS") {
      const L = q.type === "TN" ? "ABCDEF" : "abcdef";
      for (const [i, o] of q.options.entries()) { const el = document.createElement("div"); el.className = "op" + (circled && q.type === "TN" && o.ok ? " right" : "");
        el.innerHTML = `<b>${L[i]}${q.type === "TN" ? "." : ")"}</b><span></span>`; bd.append(el); await A.renderInto(el.querySelector("span"), o.text); }
    }
  }
  async function voFit(el, fs, min) { for (let f = fs; f >= min && el.scrollHeight > el.clientHeight + 2; f -= 2) { el.style.fontSize = f + "px"; await sleep(25); } }
  const markOkNg = el => { if (/ĐÚNG/.test(el.textContent)) el.innerHTML = el.innerHTML.replace(/ĐÚNG/g, '<span class="ok">ĐÚNG</span>'); else if (/\bSAI\b/.test(el.textContent)) el.innerHTML = el.innerHTML.replace(/SAI/g, '<span class="ng">SAI</span>'); };
  const prepLine = l => l.replace(/⇒\s*ĐÚNG/g, "⇒ \\textbf{ĐÚNG}").replace(/⇒\s*SAI/g, "⇒ \\textbf{SAI}");

  // Dòng viết lần lượt trong một vùng: chia trang nếu dài, chụp ảnh trước/sau mỗi dòng (để "viết" từ trái sang phải)
  async function voWrite(st, d, bd, lns, say, label) {
    lns.forEach(x => x.classList.add("on")); await voFit(bd, d.fs, d.fsMin);
    const H = bd.clientHeight, pg = []; let p = 0, top0 = lns.length ? lns[0].offsetTop : 0;
    lns.forEach((x, i) => { if (i && x.offsetTop + x.offsetHeight - top0 > H) { p++; top0 = x.offsetTop; } pg.push(p); });
    const show = (k, page) => lns.forEach((x, j) => { x.classList.toggle("off", pg[j] !== page); x.classList.toggle("on", j < k && pg[j] === page); });
    show(0, 0); const img0 = await voShot(st, d.W, d.H); const rev = []; let prevF = img0;
    for (let k = 1; k <= lns.length; k++) {
      say(`${label}: dòng ${k}/${lns.length}…`);
      const pc = k > 1 && pg[k - 1] !== pg[k - 2]; let B = prevF;
      if (pc) { show(k - 1, pg[k - 1]); lns[k - 1].classList.remove("on"); B = await voShot(st, d.W, d.H); }
      show(k, pg[k - 1]); const rect = relRect(st, lns[k - 1]); const F = await voShot(st, d.W, d.H);
      rev.push({ B, F, rect, pc, n: lns[k - 1].textContent.length }); prevF = F;
    }
    return { img0, rev, last: prevF };
  }

  async function voFrames(fmt, say) {
    await A.loadH2I(); await voFont(); const d = VO[fmt]; const st = voStage(fmt); const safe = st.querySelector(".safe"); const segs = [];
    const q = A.q; let circled = false;
    try {
      /* 1–2. Đọc đề + tự suy nghĩ */
      say("Dựng cảnh đọc đề…");
      safe.innerHTML = voHead() + `<div class="reg rA" style="flex:1"><span class="lab">A · ĐỀ BÀI${A.no ? " – CÂU " + A.no : ""}</span><div class="bd"></div></div>
        <div class="think" style="visibility:hidden">Em hãy tự làm bài trước khi xem lời giải!<small>Có thể nhấn dừng video để suy nghĩ thêm.</small><div class="cd">3</div></div>` + voFoot();
      const deBd = safe.querySelector(".rA .bd"); await voDe(deBd, false); await voFit(deBd, d.fs, d.fsMin);
      const deImg = await voShot(st, d.W, d.H); segs.push({ kind: "de", img0: deImg, rev: [], last: deImg, step: SB.steps.findIndex(s => s.type === "de") });
      const th = safe.querySelector(".think"); th.style.visibility = "visible"; const timed = [];
      for (const c of [3, 2, 1]) { th.querySelector(".cd").textContent = c; timed.push(await voShot(st, d.W, d.H)); }
      segs.push({ kind: "think", timed, last: timed[2] });
      /* 3–5. Phân tích, giải, ghi nhớ */
      for (let i = 0; i < SB.steps.length; i++) {
        const s = SB.steps[i]; if (s.type === "de") continue; const t = TYPES[s.type] || TYPES.giai, R = REG[s.type] || "C";
        if (s.type === "ketluan") circled = true;
        safe.innerHTML = voHead() + `<div class="vcols"><div class="reg rA" style="${fmt === "v" ? "flex:none;max-height:30%" : ""}"><span class="lab">A · ĐỀ BÀI</span><div class="bd" style="font-size:${d.deFs}px"></div></div>
          <div class="reg r${R}" style="flex:1"><span class="lab">${R} · ${REGLAB[R]}</span><div class="bd"><div class="ttl"></div></div></div></div>` + voFoot();
        const a = safe.querySelector(".rA .bd"); await voDe(a, circled); await voFit(a, d.deFs, 22);
        const bd = safe.querySelector(`.r${R} .bd`); await A.renderInto(bd.querySelector(".ttl"), (t[0] + " " + (s.title || t[1])));
        const lns = [];
        for (const [j, l] of (s.lines || []).entries()) { const el = document.createElement("div");
          el.className = "ln" + (s.type === "congthuc" ? " cf" : "") + (s.type === "luuy" ? " red" : "") + (s.type === "ketluan" && j === 0 ? " ans" : "");
          bd.append(el); await A.renderInto(el, prepLine(l)); markOkNg(el); lns.push(el); }
        const w = await voWrite(st, d, bd, lns, say, `Bước ${i + 1}/${SB.steps.length}`);
        segs.push(Object.assign({ kind: "step", step: i, type: s.type }, w));
      }
      /* 6. Tổng hợp */
      say("Dựng cảnh tổng hợp…");
      const sum = SB.steps.find(s => s.type === "tongket") || SB.steps.find(s => s.type === "ketluan");
      safe.innerHTML = voHead() + `<div class="vcols"><div class="reg rA" style="${fmt === "v" ? "flex:none;max-height:44%" : ""}"><span class="lab">A · ĐỀ BÀI</span><div class="bd" style="font-size:${d.deFs + 2}px"></div></div>
        <div class="reg rD" style="flex:1"><span class="lab">TỔNG HỢP · ĐÁP ÁN</span><div class="bd"></div></div></div>` + voFoot();
      const a2 = safe.querySelector(".rA .bd"); await voDe(a2, true); await voFit(a2, d.deFs + 2, 22);
      const sb = safe.querySelector(".rD .bd");
      for (const l of (sum ? sum.lines : []) || []) { const el = document.createElement("div"); el.className = "ln on"; sb.append(el); await A.renderInto(el, prepLine(l)); markOkNg(el); }
      if (SB.answer) { const el = document.createElement("div"); el.className = "ln on ans"; sb.append(el); await A.renderInto(el, "Đáp án: " + SB.answer); }
      await voFit(sb, d.fs, 24); const sumImg = await voShot(st, d.W, d.H); segs.push({ kind: "sum", img0: sumImg, rev: [], last: sumImg });
      /* 7. Outro thương hiệu */
      say("Dựng cảnh kết…");
      safe.innerHTML = `<div class="outro">${OUTRO.map((x, i) => `<div class="ln o${i}">${esc(x)}</div>`).join("")}</div>`;
      const ow = await voWrite(st, Object.assign({}, d, { fsMin: d.fs }), safe.querySelector(".outro"), [...safe.querySelectorAll(".outro .ln")], say, "Cảnh kết");
      segs.push(Object.assign({ kind: "outro" }, ow));
    } finally { st.remove(); }
    return segs;
  }

  function voTimeline(segs, auds, outroAud) {
    let t = 0.3;
    for (const g of segs) {
      g.t0 = t; let dur;
      if (g.kind === "de") { g.a = g.step >= 0 ? auds[g.step] : null; dur = (g.a ? g.a.dur : 4) + 1.2; }
      else if (g.kind === "think") { dur = 3.2; g.timedT = [0, 1, 2]; }
      else if (g.kind === "sum") { dur = A.q.type === "DS" ? 6 : 4.5; }
      else {
        g.a = g.kind === "outro" ? outroAud : auds[g.step]; const n = g.rev.length, ad = g.a ? g.a.dur : 3;
        const slot = Math.max(ad, n * (g.kind === "outro" ? 0.9 : 1.8)); let x = 0.6;
        g.rev.forEach(r => { r.wd = Math.min(g.kind === "outro" ? 0.8 : 1.6, 0.5 + r.n * 0.025, slot / Math.max(1, n) * 0.85); r.t = x; x += slot / Math.max(1, n); });
        dur = 0.6 + slot + (g.kind === "outro" ? 3.5 : 1.5);
        if (g.type === "y") dur = Math.max(dur, 6);
        if (g.kind === "outro") dur = Math.max(dur, 8);
      }
      g.dur = dur; t += dur;
    }
    return t + 0.4;
  }
  function voDraw(g, seg, local, W, H) {
    if (seg.timed) { const k = Math.min(seg.timed.length - 1, Math.floor(local)); g.drawImage(seg.timed[Math.max(0, k)], 0, 0, W, H); return; }
    const R = seg.rev; let k = 0; while (k < R.length && local >= R[k].t) k++;
    if (!k) { g.drawImage(seg.img0, 0, 0, W, H); return; }
    const r = R[k - 1], prevF = k > 1 ? R[k - 2].F : seg.img0; let tt = local - r.t; const al = g.globalAlpha;
    if (r.pc) { if (tt < 0.35) { g.drawImage(prevF, 0, 0, W, H); g.globalAlpha = al * tt / 0.35; g.drawImage(r.B, 0, 0, W, H); g.globalAlpha = al; return; } tt -= 0.35; }
    if (tt >= r.wd) { g.drawImage(r.F, 0, 0, W, H); return; }
    const p = Math.max(0, tt / r.wd), { x, y, w, h } = r.rect, cw = w * p;
    g.drawImage(r.B, 0, 0, W, H);
    g.save(); g.beginPath(); g.rect(x - 8, y - 8, cw + 8, h + 16); g.clip(); g.drawImage(r.F, 0, 0, W, H); g.restore();
    g.font = "52px 'Segoe UI Emoji','Noto Color Emoji',sans-serif"; g.fillText("✒️", x + cw - 4, y + Math.min(h, 70) + 6);
  }
  async function playVo(view, fmt, voice, record, say) {
    const d = VO[fmt]; const ac = new (window.AudioContext || window.webkitAudioContext)();
    const auds = [];
    for (let i = 0; i < SB.steps.length; i++) { say(`Tạo giọng đọc bước ${i + 1}/${SB.steps.length}…`); auds.push(await audioFor(i, ac, voice, say)); }
    say("Tạo giọng đọc cảnh kết…"); const outroAud = await audioText("outro", OUTRO_SAY, ac, voice, say);
    const noVoice = voice === "none" ? 0 : auds.filter((a, i) => !a.buf && SB.steps[i].say).length + (outroAud.buf ? 0 : 1);
    const segs = await voFrames(fmt, say); const total = voTimeline(segs, auds, outroAud);
    const cv = view.querySelector("canvas"); cv.width = d.W; cv.height = d.H; view.classList.toggle("tall", fmt === "v"); const g = cv.getContext("2d");
    const dest = ac.createMediaStreamDestination(); const t0 = ac.currentTime + 0.3;
    for (const s of segs) if (s.a && s.a.buf) { const src = ac.createBufferSource(); src.buffer = s.a.buf; src.connect(ac.destination); src.connect(dest); src.start(t0 + s.t0 + 0.3); }
    let rec, chunks = [];
    if (record) {
      const mime = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
      const stream = new MediaStream([cv.captureStream(30).getVideoTracks()[0], ...dest.stream.getAudioTracks()]);
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128000 } : {});
      rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(1000);
    }
    say(record ? "⏺ Đang ghi video… (giữ nguyên tab này đến khi xong)" : "▶ Đang phát xem trước…" + (noVoice ? ` (${noVoice} cảnh chưa có giọng đọc)` : ""));
    await new Promise(res => {
      const tick = () => {
        if (!busy) return res();
        const now = ac.currentTime - t0; if (now >= total) return res();
        let si = segs.findIndex(s => now >= s.t0 && now < s.t0 + s.dur); if (si < 0) si = now < segs[0].t0 ? 0 : segs.length - 1;
        const s = segs[si], local = Math.max(0, now - s.t0);
        g.globalAlpha = 1;
        if (si > 0 && local < 0.4) { g.drawImage(segs[si - 1].last, 0, 0, d.W, d.H); g.globalAlpha = local / 0.4; }
        voDraw(g, s, local, d.W, d.H); g.globalAlpha = 1;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    let blob = null;
    if (rec) { await new Promise(r => { rec.onstop = r; rec.stop(); }); blob = new Blob(chunks, { type: (rec.mimeType || "video/webm").split(";")[0] }); }
    ac.close();
    return { blob, noVoice, total };
  }
  async function voInfographic(say) {
    await A.loadH2I(); await voFont(); say("Đang dựng infographic vở ô ly…");
    const st = document.createElement("div"); st.className = "vo v ig";
    st.style.cssText = `width:1080px;font-size:40px;--fr:22px;--c1:24px;--c4:96px;--ml:100px;--gap:22px`;
    st.innerHTML = `<div class="paper"><div class="mg"></div></div><div class="vtools" style="right:30px;bottom:30px">✏️📏</div><div class="safe">${voHead()}<div class="reg rA"><span class="lab">A · ĐỀ BÀI</span><div class="bd"></div></div></div>`;
    document.body.append(st);
    try {
      const safe = st.querySelector(".safe"); await voDe(safe.querySelector(".rA .bd"), true);
      for (const R of ["B", "C", "D"]) {
        const ss = SB.steps.filter(s => (REG[s.type] || "C") === R && (s.lines || []).length); if (!ss.length) continue;
        const reg = document.createElement("div"); reg.className = "reg r" + R; reg.innerHTML = `<span class="lab">${R} · ${REGLAB[R]}</span><div class="bd"></div>`; safe.append(reg);
        const bd = reg.querySelector(".bd");
        for (const s of ss) { const t = TYPES[s.type] || TYPES.giai; const h = document.createElement("div"); h.className = "ttl"; bd.append(h); await A.renderInto(h, t[0] + " " + (s.title || t[1]));
          for (const [j, l] of s.lines.entries()) { const el = document.createElement("div");
            el.className = "ln" + (s.type === "congthuc" ? " cf" : "") + (s.type === "luuy" ? " red" : "") + (s.type === "ketluan" && j === 0 ? " ans" : "");
            bd.append(el); await A.renderInto(el, prepLine(l)); markOkNg(el); } }
      }
      safe.insertAdjacentHTML("beforeend", voFoot()); await sleep(300);
      const h = st.scrollHeight; st.style.height = h + "px";
      return await window.htmlToImage.toPng(st, { width: 1080, height: h, pixelRatio: 2, fontEmbedCSS: FONT_CSS || "", style: { left: "0", position: "static" } });
    } finally { st.remove(); }
  }


  /* ---------- prompt dán sang Gemini (không gọi API, có ngay) ---------- */
  const P_VIDEO = "# PROMPT V108 – VỞ Ô LY | V110 VỞ VIẾT TAY ĐỘNG\nInfographic 2D dọc như vở giáo viên ghi bài. Giấy trắng ô ly xanh nhạt, lề đỏ trái, viền gỗ mỏng; bút, thước, tẩy ngoài mép. Nền cố định, ô ly mờ, chữ viết tay ngay ngắn thẳng hàng. ĐỀ BÀI xanh dương, HÌNH VẼ cam, BÀI GIẢI xanh lá, GHI NHỚ nền vàng kem/xanh nhạt. Hình vẽ từng nét như bút, thước, compa; đường gióng và vectơ xuất hiện đúng thời điểm. Công thức LaTeX rõ nét, dấu bằng thẳng hàng, phân số và đơn vị đúng. Không slideshow cứng nhắc, không zoom giật.\n## V110 – VỞ VIẾT TAY ĐỘNG: QUY TẮC CHUNG\nXuất MP4 dọc 9:16, 1080×1920, 30 fps, H.264/AAC, một câu một clip. Tối ưu YouTube Shorts, TikTok, Facebook Reels. Vùng an toàn tham khảo trái 100 px, phải 200 px, trên 180 px, dưới 350 px; điều chỉnh theo giao diện thực tế. Mọi nội dung quan trọng, hình và thương hiệu nằm trong vùng an toàn. Chữ 44–52 px trở lên, công thức từ 48 px; chia trang nếu dài, không ép chữ nhỏ. Thời lượng ưu tiên đủ giải, không bắt buộc dưới 60 giây; câu dễ khoảng 60–90 giây, câu khó dài hơn. Không cần ảnh chân dung, không bắt buộc hiệu ứng che ống kính.\n\n## CHỮ VIẾT TAY GIÁO VIÊN\nChữ viết tay tiếng Việt đẹp, ngay ngắn, rõ dấu. Ưu tiên Patrick Hand, Kalam hoặc font tương đương sau khi kiểm tra đủ glyph tiếng Việt; nếu thiếu dấu dùng font hỗ trợ tiếng Việt. Dựng chữ bằng lớp văn bản thực, công thức bằng LaTeX/SVG chính xác; không dùng AI tạo ảnh tự vẽ chữ. Nét viết xuất hiện từ trái sang phải theo cụm chữ hoặc dòng công thức, đồng bộ lời giảng, giữ nguyên khi viết xong. Dấu bằng thẳng hàng; phân số, căn, số mũ, vectơ, đơn vị, dấu phẩy thập phân đúng chuẩn. Đầu bút tùy chọn, không che chữ. Không hiện kết quả trước phép tính.\n\n## BỐN VÙNG RIÊNG\nA. ĐỀ BÀI: nhãn xanh dương đậm, nền xanh rất nhạt hoặc gạch chân; chữ mực tối. Môn học • lớp • chủ đề • số câu. Hiện nguyên văn đề, đủ A/B/C/D hoặc a/b/c/d, yêu cầu TLN/tự luận, bảng, hình gốc/TikZ ngay khi đọc đề. Không hiện đáp án hoặc gợi ý sớm.\nB. HÌNH VẼ: nhãn cam, vùng đủ lớn, không chồng lên chữ. Hình gốc hiện trước lúc học sinh tự làm; sau khoảng dừng vẽ lại từng nét hoặc chú thích trực tiếp, tô nổi dữ kiện cần xét. Dùng SVG/vector/TikZ chính xác: trục, đơn vị, mốc, đường gióng, điểm, phương chiều vectơ, tỉ lệ tương đối. Kẻ đường thẳng như thước, đường tròn như compa; vẽ trục rồi mốc, đường biểu diễn, đường gióng. Đồ thị li độ/độ dịch chuyển xanh dương, vận tốc đỏ, gia tốc tím. Hình học, bảng biến thiên, mô hình khoa học đúng bản chất. Không bịa điểm hoặc dữ kiện; nếu thiếu hình gốc chỉ dựng phần xác định được và ghi “Sơ đồ minh họa từ dữ kiện”; thiếu hình thiết yếu thì yêu cầu bổ sung. Bài không cần hình có thể dùng bảng/sơ đồ dữ kiện hữu ích hoặc bỏ vùng hình.\nC. BÀI GIẢI: nhãn xanh lá, chữ xanh đậm/đen; công thức trọng tâm gạch chân hoặc khung xanh dương, bẫy và lưu ý mực đỏ, đáp án khoanh xanh lá. Dữ kiện → đổi đơn vị nếu cần → công thức và điều kiện → biến đổi → thay số → kết quả có đơn vị → kết luận. Viết từng dòng theo lời giảng. Không trộn đề với giải, không che hình.\nD. GHI NHỚ: nhãn riêng, nền vàng kem/xanh lá nhạt; công thức, điều kiện, lỗi dễ sai, cách tính nhanh có căn cứ và đáp án. Không thay lời giải. Chia trang theo từng phần nếu nội dung dài, giữ số câu nhất quán.\n\n## ĐỌC CHẬM RÃI – TỐC ĐỘ ƯU TIÊN\nGiọng nam tiếng Việt trưởng thành khoảng 43 tuổi, ấm áp, điềm đạm như giáo viên giảng trực tiếp; phát âm rõ dấu, số, đơn vị và công thức. Nhịp đọc tham khảo 100–120 từ/phút đối với văn xuôi, chậm hơn khi đọc công thức, số liệu, đoạn khó; không ép cứng tốc độ. Không tăng tốc âm thanh, không nuốt chữ, không nói dồn, không đọc nhanh để vừa thời lượng. Ngắt tự nhiên 0,5–1 giây giữa câu, 1–2 giây sau dữ kiện quan trọng/công thức/phép tính mới; dành thêm thời gian cho hình vẽ và kết quả để học sinh theo kịp. Viết xong từng dòng rồi giữ đủ lâu để đọc. Không chuyển cảnh khi chưa đọc và giải thích xong. Nhạc nền nhẹ, không lấn giọng. Không tự nhận giọng tổng hợp là giọng thật. Nếu thời lượng không đủ, kéo dài video thay vì tăng tốc đọc.\n\n## DỪNG 3 GIÂY SAU KHI ĐỌC ĐỀ\nSau khi đọc xong toàn bộ đề, giữ đề + hình gốc + phương án tĩnh ít nhất 3 giây, không zoom/cuộn/chuyển cảnh, không đọc lời giải, không lộ công thức hoặc đáp án. Hiện “Em hãy tự làm bài trước khi xem lời giải!” và “Có thể nhấn dừng video để suy nghĩ thêm.” Đếm ngược nhỏ 3 → 2 → 1, mỗi số 1 giây, không che đề. MP4 vẫn phát bình thường; người xem dùng nút tạm dừng của nền tảng, không giả nút tương tác. Đề dài chia trang đọc rõ, giữ đủ dữ kiện và hình để học sinh chủ động dừng, không thu nhỏ chữ.\n\n## TRÌNH TỰ PHÂN CẢNH\n1. ĐỌC ĐỀ: vào thẳng đề, hiện nguyên văn và hình gốc, đọc rõ ràng, đủ nội dung.\n2. TỰ SUY NGHĨ: giữ tĩnh ít nhất 3 giây sau khi đọc xong, đếm ngược.\n3. VẼ HÌNH / PHÂN TÍCH: vẽ từng nét, làm nổi dữ kiện, đọc chậm từng mốc; nếu không cần hình, phân tích dữ kiện.\n4. BÀI GIẢI: viết và giải thích từng bước, ngắt nghỉ phù hợp, chốt sau kiểm chứng.\n5. GHI NHỚ / ĐÁP ÁN: khoanh hoặc ghi kết quả, nêu phương pháp và lỗi dễ sai.\n6. TỔNG HỢP: đề, hình, lời giải đầy đủ giữ tĩnh ít nhất 3 giây, Đúng/Sai ít nhất 5 giây; chia trang nếu dài để học sinh dừng/chụp màn hình.\n7. OUTRO riêng sau tổng hợp. Không tính thời gian đọc đề, đếm ngược, Outro vào thời lượng giải. Không hy sinh độ rõ hoặc tốc độ đọc vì giới hạn clip.\n\n## QUY ĐỊNH TỪNG LOẠI CÂU\nTN đủ A/B/C/D, chỉ khoanh xanh phương án đúng sau giải. Đúng/Sai: từng ý a–d nguyên văn, ít nhất 5 giây phân tích thực chất mỗi ý (không tính đọc đề), kết luận sau kiểm chứng, đúng xanh/sai đỏ, chỉ rõ sai ở đâu; bảng tổng kết ít nhất 5 giây. TLN: có đơn vị trong phép tính, giải thích làm tròn, ô ĐÁP ÁN GHI PHIẾU đúng định dạng. Tự luận đủ từng yêu cầu và lập luận.\nCasio chỉ khi cần: ClassWiz cố định, LCD lớp chữ riêng, từng phím cập nhật đúng ký tự, chỉ hiện kết quả sau dấu bằng, giữ ít nhất 3 giây; không bịa thao tác, không che công thức. Bài đơn giản tính trực tiếp trên vở.\n\n## OUTRO THƯƠNG HIỆU BẮT BUỘC\nCảnh riêng sau tổng hợp, khoảng 6–9 giây hoặc lâu hơn để đọc chậm rõ, giữ nền vở, nét viết tay hiện từng dòng, hình sách/bút nhẹ. Không nhấp nháy, không che lời giải. Hiện chính xác:\nLỚP HỌC THẦY MINH\nTOÁN – VẬT LÍ THPT\nHiểu bản chất – Vững phương pháp\nZalo: 0946111107\n#LophocThayMinh\nTên lớp và Zalo lớn nhất, giữ số điện thoại tĩnh ít nhất 3 giây trong vùng an toàn. Giọng nam đọc chậm rõ “Lớp học Thầy Minh. Liên hệ Zalo: không chín bốn sáu, một một một, một không bảy.” Nhạc kết nhẹ, chuyển tối tự nhiên. Không bịa lịch học, học phí hoặc cam kết điểm. Chân trang cảnh học tập: #LophocThayMinh • Zalo: 0946111107. Nếu dùng ảnh chân dung, chỉ dùng ảnh tham chiếu đã cung cấp, không đổi nhận diện.\n\n## KIỂM TRA\nGiữ nguyên đề, ID, thứ tự, dữ kiện, hình gốc/TikZ, bảng, phương án. Kiểm tra phép tính độc lập; nguồn mâu thuẫn phải báo rõ, không sửa âm thầm. Kiểm tra đủ dấu tiếng Việt, công thức, đồ thị, phân vùng, khoảng dừng 3 giây, không lộ đáp án, chữ không chồng/tràn, vùng an toàn, tốc độ đọc chậm và đồng bộ, tổng hợp và Outro đúng Zalo. Nếu không hỗ trợ xuất MP4, nêu giới hạn và cung cấp timeline, lời thoại, hình vector, phương án dựng khả thi; không báo đã xuất khi chưa có.";
  const P_IG = "# PROMPT V108 – VỞ Ô LY | V110 VỞ VIẾT TAY ĐỘNG\nInfographic 2D dọc như vở giáo viên ghi bài. Giấy trắng ô ly xanh nhạt, lề đỏ trái, viền gỗ mỏng; bút, thước, tẩy ngoài mép. Nền cố định, ô ly mờ, chữ viết tay ngay ngắn thẳng hàng. ĐỀ BÀI xanh dương, HÌNH VẼ cam, BÀI GIẢI xanh lá, GHI NHỚ nền vàng kem/xanh nhạt. Hình vẽ từng nét như bút, thước, compa; đường gióng và vectơ xuất hiện đúng thời điểm. Công thức LaTeX rõ nét, dấu bằng thẳng hàng, phân số và đơn vị đúng. Không slideshow cứng nhắc, không zoom giật.\n\nXuất 1 ảnh PNG dọc 1080×1920 (hoặc dài hơn nếu cần), đủ 4 vùng ĐỀ BÀI · HÌNH VẼ · BÀI GIẢI · GHI NHỚ, chân trang #LophocThayMinh • Zalo: 0946111107. Giữ nguyên đề, phương án, dữ kiện; kiểm tra lại phép tính, báo rõ nếu nguồn mâu thuẫn, không sửa âm thầm.";
  const TYPE_NAME = { TN: "Trắc nghiệm nhiều lựa chọn", DS: "Trắc nghiệm đúng/sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
  const plainTex = t => String(t || "").replace(/\\True\s*/g, "").replace(/\n{3,}/g, "\n\n").trim();
  function buildPrompt(kind) {
    const q = A.q, i = A.info || {}, L = q.type === "TN" ? "ABCDEF" : "abcdef";
    const opts = (q.options || []).map((o, k) => `${L[k]}) ${plainTex(o.text)}`).join("\n");
    let ans = "";
    if (q.type === "TN") ans = L[(q.options || []).findIndex(o => o.ok)] || "";
    else if (q.type === "DS") ans = (q.options || []).map((o, k) => `${L[k]}) ${o.ok ? "Đúng" : "Sai"}`).join("; ");
    else if (q.answer) ans = plainTex(q.answer);
    const topic = [i.subject, i.grade ? "Lớp " + String(i.grade).replace(/^Lớp\s*/, "") : "", i.lesson].filter(Boolean).join(" · ");
    const data = ["DỮ LIỆU CÂU HỎI:", `CÂU ${A.no || 1} · ${TYPE_NAME[q.type] || q.type}${q.level ? " · Mức: " + q.level : ""}`,
      i.path ? "Tệp nguồn: " + i.path : "", "Đề bài:", plainTex(q.stem), opts, ans ? "Đáp án nguồn: " + ans : "",
      q.solution ? "Lời giải nguồn:\n" + plainTex(q.solution) : "", "", "LaTeX gốc (bao gồm TikZ nếu có):", A.src || ""].filter(x => x !== "").join("\n");
    return (kind === "ig" ? P_IG : P_VIDEO) + "\n\n" + (kind === "ig" ? "CHẾ ĐỘ XUẤT: 1 câu · 1 ảnh infographic dọc." : "CHẾ ĐỘ XUẤT: 1 câu · 1 clip dọc riêng, giải theo thứ tự nguồn.") +
      "\nCHỦ ĐỀ: " + topic + "\n\n" + data;
  }
  function promptPanel() {
    let kind = "video";
    const box = document.createElement("div"); box.className = "vdWrap"; box.style.zIndex = 10001;
    box.innerHTML = `<div class="vdBox" style="max-width:900px"><div class="vdTop"><h3>📋 Prompt dán sang Gemini</h3><button class="btn sm ghost" data-p="x">✕ Đóng</button></div>
      <div class="vdCtl"><select data-p="k"><option value="video">🎬 Video vở ô ly (V110)</option><option value="ig">🖼 Infographic vở ô ly (V108)</option></select>
      <button class="btn sm primary" data-p="copy">📋 Chép</button><a class="btn sm" href="https://gemini.google.com/app" target="_blank" rel="noopener">✨ Mở Gemini ↗</a></div>
      <p class="muted sm" style="margin:6px 0">Đã chép sẵn. Mở Gemini, dán (Ctrl+V) rồi gửi. Muốn ra video thì chọn công cụ <b>Video</b> trong Gemini (nếu tài khoản có).</p>
      <textarea style="width:100%;height:60vh;font:13px/1.45 ui-monospace,Consolas,monospace" spellcheck="false"></textarea></div>`;
    document.body.append(box);
    const ta = box.querySelector("textarea"), cb = box.querySelector("[data-p=copy]");
    const copy = async () => { try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand("copy"); } cb.textContent = "✅ Đã chép"; };
    const fill = () => { ta.value = buildPrompt(kind); copy(); };
    box.querySelector("[data-p=k]").onchange = e => { kind = e.target.value; cb.textContent = "📋 Chép"; fill(); };
    box.addEventListener("click", e => { const p = e.target.closest("[data-p]")?.dataset.p; if (p === "x") box.remove(); else if (p === "copy") copy(); });
    fill();
  }

  /* ---------- giao diện ---------- */
  function open(api) {
    A = api; css(); SB = null; AUD = [];
    const wrap = document.createElement("div"); wrap.className = "vdWrap";
    wrap.innerHTML = `<div class="vdBox"><div class="vdTop"><h3>🎬 Video / Infographic bài giảng${A.no ? " – Câu " + A.no : ""}</h3><button class="btn sm ghost" data-a="x">✕ Đóng</button></div>
      <div class="vdCtl"><select data-a="theme"><option value="vo">📒 Vở ô ly – viết tay động</option><option value="bang">🖥 Bảng hiện đại</option></select>
        <select data-a="fmt"><option value="v">Dọc 9:16 (1080×1920) – Shorts/TikTok/Reels</option><option value="h">Ngang 16:9 (1920×1080)</option></select>
        <select data-a="voice">${VOICES.map(v => `<option value="${v[0]}">🎙 ${v[1]}</option>`).join("")}</select>
        <button class="btn sm primary" data-a="pr" title="Tạo ngay, không tốn lượt AI">📋 Prompt Gemini</button><button class="btn sm" data-a="gen">🧠 Tạo kịch bản</button><button class="btn sm" data-a="play" disabled>▶ Xem trước</button><button class="btn sm" data-a="rec" disabled>⏺ Xuất video</button><button class="btn sm" data-a="ig" disabled>🖼 Infographic</button><button class="btn sm ghost" data-a="stop" hidden>■ Dừng</button></div>
      <div class="vdSt"></div>
      <div class="vdGrid"><div class="vdSteps"><p class="muted sm">Bấm <b>Tạo kịch bản</b>: AI soạn các bước giảng. Video kiểu <b>vở ô ly</b>: đọc đề → dừng 3 giây tự làm (đếm ngược 3–2–1) → phân tích → bài giải viết tay từng dòng → ghi nhớ → tổng hợp → cảnh kết Lớp học Thầy Minh · Zalo 0946111107. Thầy sửa được từng bước trước khi xuất.</p></div>
        <div class="vdView"><canvas width="1080" height="1920"></canvas><div class="vdInfo"></div></div></div></div>`;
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
      if (a === "pr") { promptPanel(); return; }
      if (!window.LHMAdmin?.hasAI()) {
        const k = (prompt("Chưa có khóa Gemini API.\nTạo miễn phí tại aistudio.google.com/apikey rồi dán vào đây (một lần):") || "").trim(); if (!k) return;
        try { await window.LHMAdmin.setGeminiKey(k); } catch {} }
      try {
        if (a === "gen") { setBusy(true); say("🧠 AI đang soạn kịch bản…");
          SB = await window.LHMAdmin.aiStoryboard(A.src, A.info); AUD = [];
          steps.innerHTML = (SB.kiemtra && SB.kiemtra !== "ok" ? `<div class="vdStep" style="--c:#dc2626"><div class="h">⚠️ AI phát hiện</div>${esc(SB.kiemtra)}</div>` : "") + stepsHTML();
          say(`✅ Kịch bản ${SB.steps.length} bước${SB.answer ? " · đáp án: " + SB.answer : ""}. Sửa nếu cần rồi bấm Xem trước hoặc Xuất video.`); }
        else if (a === "play" || a === "rec") { readSteps(steps); setBusy(true); $(".vdInfo").innerHTML = "";
          const r = await (btn("theme").value === "vo" ? playVo : play)($(".vdView"), btn("fmt").value, btn("voice").value, a === "rec", say);
          if (r.blob) { say(`✅ Xong video ${Math.round(r.total)} giây.` + (r.noVoice ? ` ⚠️ ${r.noVoice} bước không tạo được giọng đọc (hết lượt Gemini?).` : ""), !!r.noVoice);
            A.showResult(r.blob, true, { name: "Cau" + (A.no || "") + "-video" }); }
          else say(busy ? "Đã phát xong." : "Đã dừng."); }
        else if (a === "ig") { readSteps(steps); setBusy(true); const url = await (btn("theme").value === "vo" ? voInfographic : infographic)(say);
          $(".vdInfo").innerHTML = `<p class="sm"><a class="btn sm primary" download="Cau${A.no || ""}-infographic.png" href="${url}">⬇ Tải ảnh PNG</a></p><img src="${url}" alt="Infographic">`; say("✅ Infographic xong."); }
      } catch (err) { say("⚠️ " + err.message, true); }
      setBusy(false);
    });
  }
  window.LHMVideo = { open };
})();
