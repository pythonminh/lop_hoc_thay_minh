/* Hỏi AI trên từng câu (sau khi nộp bài / khi đang xem lời giải).
   Đường gọi AI, theo thứ tự:
   1) ADMIN đã có khóa Gemini → gọi thẳng Gemini.
   2) Máy chủ trợ giảng (Cloudflare Worker "lhm-ai", giữ khóa Gemini bí mật) → học sinh hỏi trực tiếp.
   3) Chưa có máy chủ → chép sẵn câu hỏi, mở Gemini (app Gemini có trò chuyện bằng giọng nói).
   Giọng nói: 🎤 nói câu hỏi (nhận dạng tiếng Việt của trình duyệt), 🔊 đọc câu trả lời. */
(() => {
  const AI_API = "https://lhm-ai.lienminh102.workers.dev";
  const TYPE_NAME = { TN: "Trắc nghiệm nhiều lựa chọn", DS: "Trắc nghiệm đúng/sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
  const QUICK = [["why", "Vì sao đáp án là như vậy?"], ["easy", "Giải thích lại thật dễ hiểu, từng bước giúp em."], ["mine", "Bài làm của em sai ở đâu?"], ["tip", "Cho em mẹo nhớ / cách làm nhanh dạng này."], ["sim", "Cho em 1 bài tương tự (chưa có đáp án) để tự luyện."]];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clean = t => String(t || "").replace(/\\True\s*/g, "").replace(/\n{3,}/g, "\n\n").trim();
  let serverOK = null; // null: chưa thử
  async function server() {
    if (serverOK !== null) return serverOK;
    try { const r = await fetch(AI_API + "/ping", { cache: "no-store", credentials: "omit" }); serverOK = r.ok; } catch { serverOK = false; }
    return serverOK;
  }
  const adminAI = () => !!(window.LHMAdmin && window.LHMAdmin.hasAI && window.LHMAdmin.hasAI() && window.LHMAdmin.aiChat);

  function context(o) {
    const q = o.q, f = o.f || {}, L = q.type === "TN" ? "ABCDEF" : "abcdef";
    const opts = (q.options || []).map((x, k) => `${L[k]}) ${clean(x.text)}`).join("\n");
    let ans = "";
    if (q.type === "TN") ans = L[(q.options || []).findIndex(x => x.ok)] || "";
    else if (q.type === "DS") ans = (q.options || []).map((x, k) => `${L[k]}) ${x.ok ? "Đúng" : "Sai"}`).join("; ");
    else if (q.answer != null) ans = clean(q.answer);
    return [
      `Bạn là trợ giảng AI của "Lớp học Thầy Minh" (môn ${f.subject || ""}, ${f.grade || ""}${f.lesson ? ", " + f.lesson : ""}).`,
      "Học sinh vừa làm câu hỏi dưới đây và muốn hỏi lại. Quy tắc trả lời:",
      "- Tiếng Việt, thân thiện, xưng \"thầy\" hoặc \"mình\", gọi học sinh là \"em\"; ngắn gọn (tối đa khoảng 150 chữ trừ khi em yêu cầu chi tiết), chia bước rõ ràng.",
      "- Công thức viết LaTeX trong $...$; đơn vị, số thập phân dùng dấu phẩy kiểu Việt Nam.",
      "- Bám sát đề, đáp án và lời giải chuẩn bên dưới. Nếu thấy đáp án/lời giải nguồn có vẻ sai thì nói rõ để em hỏi lại thầy.",
      "- Nếu em làm sai, chỉ đúng chỗ sai và vì sao, rồi gợi ý cách tránh.",
      "- Chỉ trả lời nội dung học tập; câu hỏi ngoài lề thì nhẹ nhàng đưa em quay lại bài.",
      "",
      `CÂU ${q.dno || q.no || ""} · ${TYPE_NAME[q.type] || q.type}`,
      "Đề bài:", clean(q.stem), opts,
      ans ? "Đáp án đúng: " + ans : "",
      q.solution ? "Lời giải chuẩn:\n" + clean(q.solution) : "",
      o.mine ? "Bài làm của học sinh: " + o.mine : ""
    ].filter(x => x !== "").join("\n");
  }

  async function ask(sys, msgs) {
    if (adminAI()) return await window.LHMAdmin.aiChat(sys, msgs);
    if (await server()) {
      const r = await fetch(AI_API + "/ask", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system: sys, messages: msgs }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.error || ("Máy chủ AI lỗi " + r.status));
      return d.text || "";
    }
    return null; // không có đường gọi trực tiếp
  }

  const toSpeech = t => String(t).replace(/\$\$?([^$]+)\$\$?/g, (_, m) => " " + m
      .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1 phần $2").replace(/\\sqrt\{([^{}]*)\}/g, "căn $1")
      .replace(/\^\{?2\}?/g, " bình phương").replace(/\^\{?3\}?/g, " lập phương").replace(/\\cdot|\\times/g, " nhân ")
      .replace(/\\Rightarrow|\\to/g, " suy ra ").replace(/=/g, " bằng ").replace(/\\[a-zA-Z]+/g, " ").replace(/[{}_^\\]/g, " ") + " ")
    .replace(/[*#`]/g, "").replace(/\s+/g, " ").trim();
  // giọng nam: ưu tiên giọng nam có sẵn trên máy (Edge: NamMinh, Windows: An); không có thì dùng giọng nam Gemini (Charon)
  const MALE = /NamMinh|Microsoft An\b|\bNam\b|male|Minh/i;
  const viVoices = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^vi/i.test(v.lang));
  let AC = null, SRC = null;
  function stopAll() { try { window.speechSynthesis?.cancel(); } catch {} try { SRC && SRC.stop(); } catch {} SRC = null; }
  function playPcm(b64, rate) {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const bin = atob(b64), n = bin.length >> 1, buf = AC.createBuffer(1, n, rate), ch = buf.getChannelData(0);
    for (let j = 0; j < n; j++) { let v = bin.charCodeAt(2 * j) | (bin.charCodeAt(2 * j + 1) << 8); if (v >= 32768) v -= 65536; ch[j] = v / 32768; }
    const src = AC.createBufferSource(); src.buffer = buf; src.connect(AC.destination); src.start(); SRC = src;
  }
  async function geminiVoice(text) {
    if (adminAI() && window.LHMAdmin.aiTts) return await window.LHMAdmin.aiTts(text, "Charon");
    if (await server()) {
      const r = await fetch(AI_API + "/tts", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.b64) throw Error(d.error || "TTS " + r.status); return d;
    }
    throw Error("no-server");
  }
  async function speakText(t, btn) {
    stopAll(); const text = toSpeech(t); if (!text) return;
    if (AC && AC.state === "suspended") AC.resume();
    const male = viVoices().find(v => MALE.test(v.name));
    if (!male && (adminAI() || await server())) {
      try { if (btn) btn.textContent = "⏳"; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); await AC.resume();
        const r = await geminiVoice(text.slice(0, 1500)); playPcm(r.b64, r.rate || 24000); return; }
      catch {} finally { if (btn) btn.textContent = "🔊"; }
    }
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text); u.lang = "vi-VN"; u.rate = 0.95;
    const v = male || viVoices()[0]; if (v) u.voice = v;
    if (!male) u.pitch = 0.7; // máy chỉ có giọng nữ: hạ giọng cho trầm hơn
    speechSynthesis.speak(u);
  }
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => {};

  function css() {
    if (document.getElementById("askCss")) return;
    const st = document.createElement("style"); st.id = "askCss";
    st.textContent = `
.askWrap{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.35);display:flex;justify-content:flex-end}
.askBox{width:min(460px,100%);height:100%;background:var(--card,#fff);display:flex;flex-direction:column;box-shadow:-8px 0 30px rgba(0,0,0,.2)}
.askTop{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line,#e5e7eb)}
.askTop h3{margin:0;font-size:16px;flex:1}
.askChips{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px;border-bottom:1px solid var(--line,#e5e7eb)}
.askChips button{font-size:13px;padding:5px 10px;border-radius:999px;border:1px solid #c7d2fe;background:#eef2ff;color:#3730a3;cursor:pointer}
.askLog{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
.askMsg{max-width:92%;padding:8px 12px;border-radius:14px;line-height:1.5;font-size:15px;overflow-wrap:anywhere}
.askMsg.me{align-self:flex-end;background:#2563eb;color:#fff;border-bottom-right-radius:4px}
.askMsg.ai{align-self:flex-start;background:#f1f5f9;color:#0f172a;border-bottom-left-radius:4px}
.askMsg.ai .spk{float:right;margin-left:6px;border:0;background:none;cursor:pointer;font-size:16px}
.askMsg.sys{align-self:center;background:#fef9c3;color:#713f12;font-size:13px;text-align:center}
.askIn{display:flex;gap:6px;padding:10px 12px;border-top:1px solid var(--line,#e5e7eb);align-items:flex-end}
.askIn textarea{flex:1;resize:none;min-height:42px;max-height:120px;padding:9px 10px;border-radius:12px;border:1px solid #cbd5e1;font:15px/1.4 inherit}
.askIn .mic{font-size:20px;width:44px;height:44px;border-radius:50%;border:1px solid #cbd5e1;background:#fff;cursor:pointer}
.askIn .mic.on{background:#dc2626;color:#fff;border-color:#dc2626;animation:askPulse 1s infinite}
@keyframes askPulse{50%{box-shadow:0 0 0 8px rgba(220,38,38,.2)}}
.askFoot{display:flex;gap:8px;align-items:center;padding:0 12px 10px;font-size:13px;color:#64748b;flex-wrap:wrap}
.askFoot label{display:flex;gap:4px;align-items:center;cursor:pointer}
.qh .askAI{background:#eef2ff;border-color:#c7d2fe;color:#3730a3}
@media (max-width:640px){.askWrap{align-items:flex-end}.askBox{height:88vh;border-radius:16px 16px 0 0}}`;
    document.head.append(st);
  }

  async function open(o) {
    css();
    const sys = context(o), msgs = [];
    const wrap = document.createElement("div"); wrap.className = "askWrap";
    wrap.innerHTML = `<div class="askBox"><div class="askTop"><h3>🤖 Hỏi AI – Câu ${esc(o.q.dno || o.q.no || "")}</h3>
      <a class="btn sm" data-k="gem" href="https://gemini.google.com/app" target="_blank" rel="noopener" title="Chép câu hỏi kèm đề, mở Gemini (có trò chuyện bằng giọng nói trên app)">✨ Gemini</a>
      <button class="btn sm ghost" data-k="x">✕</button></div>
      <div class="askChips">${QUICK.map(([k, t]) => `<button data-q="${k}">${esc(t.replace(/\.$|\?$/, ""))}</button>`).join("")}</div>
      <div class="askLog"></div>
      <div class="askIn"><button class="mic" data-k="mic" title="Nói câu hỏi">🎤</button><textarea rows="1" placeholder="Em hỏi gì về câu này? (Enter để gửi)"></textarea><button class="btn primary" data-k="send">Gửi</button></div>
      <div class="askFoot"><label><input type="checkbox" data-k="tts"> 🔊 Tự đọc câu trả lời</label><span class="askMode"></span></div></div>`;
    document.body.append(wrap);
    const $ = s => wrap.querySelector(s), log = $(".askLog"), ta = $("textarea");
    const tts = $('[data-k="tts"]'); try { tts.checked = localStorage.getItem("lhm-ask-tts") === "1"; } catch {}
    tts.onchange = () => { try { localStorage.setItem("lhm-ask-tts", tts.checked ? "1" : "0"); } catch {} if (!tts.checked) stopAll(); };
    const add = async (who, text) => {
      const d = document.createElement("div"); d.className = "askMsg " + who; log.append(d);
      if (who === "ai") { const b = document.createElement("button"); b.className = "spk"; b.title = "Đọc"; b.textContent = "🔊"; b.onclick = () => speakText(text, b);
        const body = document.createElement("div"); d.append(b, body);
        try { await o.render(body, String(text).replace(/\*\*([^*]+)\*\*/g, "\\textbf{$1}").replace(/\r?\n/g, "\n\n")); } catch { body.textContent = text; } }
      else d.textContent = text;
      log.scrollTop = log.scrollHeight; return d;
    };
    const direct = adminAI() || await server();
    $(".askMode").textContent = adminAI() ? "· Gemini (khóa ADMIN)" : direct ? "· Trợ giảng AI" : "";
    if (!direct) add("sys", "Trợ giảng AI trực tiếp chưa bật. Em gõ hoặc nói câu hỏi rồi bấm Gửi: câu hỏi kèm đề sẽ được chép sẵn và mở Gemini, em chỉ cần dán (Ctrl+V / giữ để dán).");
    else add("ai", "Chào em! Em muốn hỏi gì về câu này? Có thể bấm nhanh một gợi ý phía trên hoặc bấm 🎤 để nói.");
    const gemPrompt = qtext => sys + "\n\nCÂU HỎI CỦA HỌC SINH: " + qtext;
    const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
    $('[data-k="gem"]').onclick = () => { copy(gemPrompt(ta.value.trim() || "Giải thích giúp em câu này.")); };
    let busy = false;
    const send = async text => {
      text = (text || "").trim(); if (!text || busy) return;
      ta.value = "";
      if (!direct) {
        const pc = copy(gemPrompt(text)); // gọi ngay trong cú bấm
        const w = window.open("https://gemini.google.com/app", "_blank"); if (w) try { w.opener = null; } catch {}
        add("me", text); const ok = await pc;
        add("sys", (ok ? "✅ Đã chép câu hỏi kèm đề. Dán vào Gemini rồi gửi nhé." : "Không chép tự động được: em bấm ✨ Gemini rồi dán đề thủ công.") + (w ? "" : " (Trình duyệt chặn mở tab: bấm nút ✨ Gemini ở trên.)"));
        return;
      }
      await add("me", text);
      busy = true; const wait = await add("sys", "⏳ Đang suy nghĩ…");
      msgs.push({ role: "user", text });
      try {
        const out = await ask(sys, msgs.slice(-12)); wait.remove();
        msgs.push({ role: "model", text: out }); await add("ai", out);
        if (tts.checked) speakText(out, wrap.querySelector(".askMsg.ai:last-child .spk"));
      } catch (e) { wait.remove(); msgs.pop(); add("sys", "⚠️ " + (e.message || e) + " — em có thể bấm ✨ Gemini để hỏi."); }
      busy = false;
    };
    wrap.addEventListener("click", e => {
      if (e.target === wrap) { close(); return; }
      const k = e.target.closest("[data-k]")?.dataset.k, qk = e.target.closest("[data-q]")?.dataset.q;
      if (qk) { const t = QUICK.find(x => x[0] === qk)[1]; send(qk === "mine" && !o.mine ? "Em chưa làm câu này, giải thích giúp em cách làm." : t); }
      if (k === "x") close();
      if (k === "send") send(ta.value);
      if (k === "mic") mic();
    });
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(ta.value); } });
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
    if (!SR) $('[data-k="mic"]').title = "Trình duyệt này chưa hỗ trợ nói — dùng nút micro trên bàn phím điện thoại";
    function mic() {
      if (!SR) { ta.focus(); add("sys", "Trình duyệt này chưa nhận giọng nói. Em dùng nút 🎤 trên bàn phím điện thoại, hoặc mở bằng Chrome/Edge."); return; }
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "vi-VN"; rec.interimResults = true; rec.continuous = false;
      const b = $('[data-k="mic"]'); b.classList.add("on"); stopAll();
      let final = "";
      rec.onresult = ev => { let t = ""; for (const r of ev.results) { t += r[0].transcript; if (r.isFinal) final = t; } ta.value = t; };
      rec.onerror = ev => { if (ev.error === "not-allowed") add("sys", "Em cần cho phép dùng micro trong trình duyệt."); };
      rec.onend = () => { b.classList.remove("on"); rec = null; const t = (final || ta.value).trim(); if (t) send(t); };
      rec.start();
    }
    function close() { try { rec && rec.abort(); } catch {} stopAll(); wrap.remove(); }
    setTimeout(() => ta.focus(), 50);
  }
  window.LHMAsk = { open };
})();
