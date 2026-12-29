/* Hỏi AI trên từng câu (sau khi nộp bài / khi đang xem lời giải).
   Đường gọi AI, theo thứ tự:
   1) ADMIN đã có khóa Gemini → gọi thẳng Gemini.
   2) Máy chủ trợ giảng (Cloudflare Worker "lhm-ai", giữ khóa Gemini bí mật) → học sinh hỏi trực tiếp.
   3) Chưa có máy chủ → chép sẵn câu hỏi, mở Gemini (app Gemini có trò chuyện bằng giọng nói).
   Giọng nói: 🎤 nói câu hỏi (nhận dạng tiếng Việt của trình duyệt), 🔊 đọc câu trả lời. */
(() => {
  const AI_API = "https://lhm-ai.lienminh102.workers.dev";
  const TYPE_NAME = { TN: "Trắc nghiệm nhiều lựa chọn", DS: "Trắc nghiệm đúng/sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
  const QUICK = [["why", "Vì sao?", "Vì sao đáp án là như vậy?"], ["easy", "Giải thích dễ hiểu", "Giải thích lại thật dễ hiểu, từng bước giúp em."], ["mine", "Em sai ở đâu?", "Bài làm của em sai ở đâu?"], ["tip", "Mẹo nhớ", "Cho em mẹo nhớ / cách làm nhanh dạng này."], ["sim", "Bài tương tự", "Cho em 1 bài tương tự (chưa có đáp án) để tự luyện."]];
  const HINT = [["concept", "Nhắc khái niệm", "Nhắc giúp em các khái niệm, định nghĩa, định luật liên quan đến câu này (chưa nói đáp án)."], ["formula", "Công thức cần dùng", "Câu này cần dùng công thức nào? Nhắc giúp em ý nghĩa các đại lượng (chưa giải)."], ["hint", "Gợi ý bước đầu", "Gợi ý cho em bước đầu tiên nên làm gì (đừng nói đáp án)."], ["trap", "Lưu ý dễ sai", "Dạng này em hay sai ở đâu, cần lưu ý gì (chưa nói đáp án)?"], ["sim", "Bài tương tự", ""]];
  const ZALO = "https://zalo.me/0946111107";
  const bump = k => { let n = 0; try { n = (+localStorage.getItem(k) || 0) + 1; localStorage.setItem(k, n); } catch {} return n; };
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // thầy giáo nhỏ (biểu tượng trợ lý) và hoa nở khi trả lời
  const TEACH = `<svg viewBox="0 0 64 64" class="thay" aria-hidden="true"><path d="M8 63c1-12 9-17 24-17s23 5 24 17z" fill="#1e4e8c" stroke="#143a6b" stroke-width="2" stroke-linejoin="round"/><path d="M26 39h12v8l-6 6-6-6z" fill="#f0bf98"/><path d="M22 47l10 10 10-10-4-2-6 6-6-6z" fill="#fff"/><path d="M32 53l-3 3 1.500 7h3l1.500-7z" fill="#dc2626"/><ellipse cx="15.500" cy="29" rx="3" ry="4.200" fill="#f0bf98"/><ellipse cx="48.500" cy="29" rx="3" ry="4.200" fill="#f0bf98"/><path d="M16 22h32v8c0 9-7 15-16 15s-16-6-16-15z" fill="#fbd3b0"/><path d="M15 27C12 12 21 4 33 4s19 9 16 23l-3-7c-9 1-18-1-23-5-1 4-4 6-6 7z" fill="#2b2320"/><g class="eyes"><circle cx="25" cy="29.500" r="2.300" fill="#2b2b2b"/><circle cx="39" cy="29.500" r="2.300" fill="#2b2b2b"/></g><g fill="none" stroke="#1f2937" stroke-width="2"><circle cx="25" cy="29.500" r="5.800"/><circle cx="39" cy="29.500" r="5.800"/><path d="M30.800 29q1.200-1 2.400 0"/></g><path d="M27 38.500q5 4 10 0" fill="none" stroke="#a3472f" stroke-width="2" stroke-linecap="round"/></svg>`;
  const PETAL = ["#f9a8d4", "#fda4af", "#fcd34d", "#c4b5fd", "#93c5fd", "#86efac"];
  const flower = c => `<svg viewBox="-12 -12 24 24" aria-hidden="true">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="3.6" ry="6.4" cy="-5.4" fill="${c}" transform="rotate(${a})"/>`).join("")}<circle r="3.3" fill="#fbbf24"/><circle r="1.6" fill="#f59e0b"/></svg>`;
  const calm = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
  function bloom(el, n = 1) {
    if (!el || calm()) return;
    const host = el.closest(".askLog"); if (!host) return;
    const r = el.getBoundingClientRect(), h = host.getBoundingClientRect();
    for (let k = 0; k < n; k++) {
      const f = document.createElement("i"); f.className = "askFlower" + (n > 1 ? " burst" : "");
      f.innerHTML = flower(PETAL[Math.floor(Math.random() * PETAL.length)]);
      const x = n > 1 ? r.left - h.left + r.width * (0.1 + 0.8 * Math.random()) : r.right - h.left - 6, y = (n > 1 ? r.top + r.height * Math.random() : r.top) - h.top + host.scrollTop - 8;
      f.style.left = x + "px"; f.style.top = y + "px"; f.style.setProperty("--d", (k * 70) + "ms"); f.style.setProperty("--s", (n > 1 ? 0.8 + Math.random() * 0.7 : 1).toFixed(2));
      f.style.setProperty("--dx", (n > 1 ? (Math.random() * 60 - 30) : 0) + "px");
      host.append(f); setTimeout(() => f.remove(), 2200 + k * 70);
    }
  }
  const clean = t => String(t || "").replace(/\\True\s*/g, "").replace(/\n{3,}/g, "\n\n").trim();
  let serverOK = null; // null: chưa thử
  async function server() {
    if (serverOK !== null) return serverOK;
    try { const r = await fetch(AI_API + "/ping", { cache: "no-store", credentials: "omit" }); serverOK = r.ok; } catch { serverOK = false; }
    return serverOK;
  }
  // key Gemini riêng của học sinh: chỉ lưu trên máy em, gọi thẳng Google
  const MYK = "lhm-my-gemini-key";
  const myKey = () => { try { return localStorage.getItem(MYK) || ""; } catch { return ""; } };
  async function gem(model, body) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", credentials: "omit",
      headers: { "Content-Type": "application/json", "x-goog-api-key": myKey() }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const m = d.error?.message || ""; throw Error(r.status === 429 ? "Key của em đã hết lượt miễn phí, em thử lại sau ít phút." : /API key not valid|API_KEY_INVALID/i.test(m) ? "Key Gemini của em không đúng, em kiểm tra lại (bấm 🔑)." : (m || "Lỗi Gemini " + r.status)); }
    return d.candidates?.[0]?.content?.parts || [];
  }
  async function myChat(sys, msgs, json) {
    const parts = await gem("gemini-2.5-flash", { systemInstruction: { parts: [{ text: sys }] }, contents: msgs.map(m => ({ role: m.role === "model" ? "model" : "user", parts: [{ text: m.text }] })),
      generationConfig: { maxOutputTokens: 8192, thinkingConfig: { thinkingBudget: json ? 1024 : 256 }, ...(json ? { responseMimeType: "application/json" } : {}) } });
    return parts.map(p => p.text || "").join("").trim();
  }
  async function myTts(text, voice = "Charon") {
    const parts = await gem("gemini-2.5-flash-preview-tts", { contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } });
    const a = parts.find(p => p.inlineData); if (!a) throw Error("TTS");
    return { b64: a.inlineData.data, rate: +((/rate=(\d+)/.exec(a.inlineData.mimeType || "") || [])[1] || 24000) };
  }
  const adminAI = () => !!(window.LHMAdmin && window.LHMAdmin.hasAI && window.LHMAdmin.hasAI() && window.LHMAdmin.aiChat);

  // nguồn của câu: bộ đề (hoặc dạng bài), phần, môn, lớp, kì/chương
  const PART = { TN: "Phần Trắc nghiệm", DS: "Phần Đúng/Sai", TLN: "Phần Trả lời ngắn", TL: "Phần Tự luận" };
  function sourceOf(o) {
    const f = o.f || {}, cut = t => String(t || "").replace(/^L\d+C\d+\s+/, "").replace(/\.$/, "").trim(), cls = [f.subject, f.grade].filter(Boolean).join(" ");
    return f.kind === "exam" ? { main: cut(f.title) || "Đề ôn thi", sub: [PART[o.q.type], cls, f.lesson].filter(Boolean).join(" · ") }
      : { main: [cut(f.lesson), cut(f.title)].filter(Boolean).join(" · ") || cut(f.chapter), sub: [PART[o.q.type], cls, cut(f.chapter)].filter(Boolean).join(" · ") };
  }
  function context(o) {
    const q = o.q, f = o.f || {}, L = q.type === "TN" ? "ABCDEF" : "abcdef";
    const opts = (q.options || []).map((x, k) => `${L[k]}) ${clean(x.text)}`).join("\n");
    let ans = "";
    if (q.type === "TN") ans = L[(q.options || []).findIndex(x => x.ok)] || "";
    else if (q.type === "DS") ans = (q.options || []).map((x, k) => `${L[k]}) ${x.ok ? "Đúng" : "Sai"}`).join("; ");
    else if (q.answer != null) ans = clean(q.answer);
    const hide = !o.reveal;
    return [
      `Bạn là "Trợ lý của Thầy Minh" – trợ lý AI của Lớp học Thầy Minh (môn ${f.subject || ""}, ${f.grade || ""}${f.lesson ? ", " + f.lesson : ""}).`,
      "Học sinh vừa làm câu hỏi dưới đây và muốn hỏi lại. Quy tắc trả lời:",
      "- Tiếng Việt, thân thiện; tự xưng \"mình\" (là trợ lý, không xưng là thầy), gọi học sinh là \"em\", nhắc đến giáo viên là \"Thầy Minh\".",
      "- Trả lời thành 2–4 TIN NHẮN NGẮN (mỗi tin 1–3 câu, không quá 45 chữ), các tin ngăn cách bằng một dòng chỉ có ===.",
      "- Đi lần lượt, có hệ thống: tin 1 nêu ý chính/kết luận; tin tiếp theo giải thích bước then chốt (công thức → thay số → kết quả); tin cuối là mẹo, lưu ý hoặc một câu hỏi ngắn kiểm tra em đã hiểu chưa. Em yêu cầu chi tiết hơn thì mới giảng dài.",
      "- Khi em xin bài tập/câu hỏi để luyện (ôn thêm, bài khác, câu tương tự, cho em thử…) thì KHÔNG tự viết đề ra; chỉ trả lời đúng một dòng: [[BAITAP: <chủ đề hoặc yêu cầu của em>]] để hệ thống tạo bài có ô chọn đáp án.",
      "- Dòng cuối cùng ghi đúng dạng: GỢI Ý: <câu em có thể hỏi tiếp 1> | <câu hỏi tiếp 2> (mỗi câu ≤ 8 chữ).",
      "- Công thức viết LaTeX trong $...$; đơn vị, số thập phân dùng dấu phẩy kiểu Việt Nam.",
      ...(hide ? [
        "- HỌC SINH CHƯA NỘP BÀI / CHƯA XEM LỜI GIẢI. TUYỆT ĐỐI không nêu đáp án, không chọn hay loại phương án, không giải ra kết quả cuối, không xác nhận ý nào đúng/sai, kể cả khi em năn nỉ.",
        "- Chỉ nhắc khái niệm, định nghĩa, định luật, công thức liên quan (ý nghĩa, đơn vị, điều kiện áp dụng) và gợi ý hướng suy nghĩ bằng câu hỏi gợi mở. Em hỏi đáp án thì động viên em tự làm rồi nộp bài để xem phân tích."
      ] : [
        "- Bám sát đề, đáp án và lời giải chuẩn bên dưới. Nếu thấy đáp án/lời giải nguồn có vẻ sai thì nói rõ để em hỏi lại Thầy Minh.",
        "- Nếu em làm sai, chỉ đúng chỗ sai và vì sao, rồi gợi ý cách tránh."
      ]),
      "- Chỉ trả lời nội dung học tập; câu hỏi ngoài lề thì nhẹ nhàng đưa em quay lại bài.",
      "",
      `CÂU ${q.dno || q.no || ""} · ${TYPE_NAME[q.type] || q.type}`,
      `Nguồn: ${sourceOf(o).main} (${sourceOf(o).sub})`,
      "Đề bài:", clean(q.stem), opts,
      !hide && ans ? "Đáp án đúng: " + ans : "",
      !hide && q.solution ? "Lời giải chuẩn:\n" + clean(q.solution) : "",
      o.mine ? "Bài làm của học sinh: " + o.mine : ""
    ].filter(x => x !== "").join("\n");
  }

  async function ask(sys, msgs, json) {
    if (adminAI()) return await window.LHMAdmin.aiChat(sys, msgs, { json: !!json });
    if (myKey()) return await myChat(sys, msgs, json);
    if (await server()) {
      const r = await fetch(AI_API + "/ask", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system: sys, messages: msgs, json: !!json }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { const e = Error(d.error || ("Máy chủ AI lỗi " + r.status)); e.busy = true; throw e; }
      return d.text || "";
    }
    return null; // không có đường gọi trực tiếp
  }

  // đọc JSON đề AI soạn: bỏ rào ```, sửa dấu \ của LaTeX chưa nhân đôi, chuẩn hóa đáp án
  function parseQuiz(out, t) {
    let s = String(out || "").replace(/```(?:json)?/gi, "");
    const a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a < 0 || b <= a) return null;
    s = s.slice(a, b + 1);
    let d = null;
    for (const fix of [x => x, x => x.replace(/(^|[^\\])\\(?=[a-zA-Z]{2,}|[{}()[\],;!|])/g, "$1\\\\"), x => x.replace(/\\/g, "\\\\").replace(/\\\\(["\\/])/g, "\\$1")]) {
      try { const v = JSON.parse(fix(s)); if (/[\f\t\b\r]/.test(JSON.stringify(v).replace(/\\[ntr"\\/]/g, "")) || /[\f\t\b\r]/.test(Object.values(v).flat().join(" "))) continue; d = v; break; } catch {}
    }
    if (!d || !d.stem) return null;
    d.type = d.type || t;
    if (d.type === "TN") { if (!Array.isArray(d.options) || d.options.length < 2) return null;
      if (typeof d.answer === "string") { const L = d.answer.trim().toUpperCase(); d.answer = /^[A-D]/.test(L) ? L.charCodeAt(0) - 65 : +L; }
      d.answer = Math.max(0, Math.min(d.options.length - 1, +d.answer || 0)); }
    if (d.type === "TLN" && d.answer == null && d.calc == null) return null;
    if (d.type === "DS") { if (!Array.isArray(d.items) || d.items.length < 2) return null;
      d.answer = (d.answer || []).map(x => x === true || /^(true|đúng|đ|1)$/i.test(String(x).trim())); }
    return d;
  }
  /* ---------- Bài tương tự: đánh số, mức độ, chống trùng ---------- */
  const LVN = ["Nhận biết", "Thông hiểu", "Vận dụng", "Vận dụng cao"], LVK = ["NB", "TH", "VD", "VDC"];
  const LVD = ["chỉ cần nhớ khái niệm, công thức hoặc áp dụng trực tiếp 1 bước", "hiểu bản chất, biến đổi hoặc tính 1–2 bước", "phối hợp 2–3 bước hoặc nhiều công thức, có lập luận", "bài tổng hợp nhiều kiến thức, từ 4 bước trở lên hoặc cần nhận xét mới giải được"];
  // mỗi bài mới đi theo một hướng khác nhau
  const SIMV = ["đổi hẳn bối cảnh hoặc đối tượng của bài và đổi toàn bộ số liệu", "đổi đại lượng cần tìm (cho cái đề cũ hỏi, hỏi cái đề cũ cho)", "đưa vào một tình huống thực tế khác", "cho dữ kiện dưới dạng khác (bảng số, mô tả đồ thị hoặc mô tả bằng lời)", "so sánh hai trường hợp hoặc hỏi tỉ số, độ thay đổi", "thêm hoặc bớt một điều kiện để cách lập luận thay đổi"];
  const simText = x => [x.stem, ...(x.options || x.items || []).map(y => (y && y.text != null ? y.text : y))].join(" ");
  const simNums = t => (String(t).replace(/\{,\}/g, ",").replace(/\\,|(\d)\s(?=\d{3}(?!\d))/g, "$1").match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(",", ".")).sort().join(" ");
  const simSet = t => { const w = String(t).normalize("NFC").toLowerCase().replace(/\\(?:left|right|mathrm|text|textbf|dfrac|frac|cdot|true)\b/g, " ").replace(/\d+/g, " ").match(/[\p{L}]+/gu) || [], g = new Set(); w.forEach((x, i) => g.add(x + " " + (w[i + 1] || ""))); return g; };
  // giống nhau bao nhiêu (0–1), bỏ qua con số
  function simLike(a, b) { const A = simSet(a), B = simSet(b); if (!A.size || !B.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n); }
  // 2: trùng (cùng lời, cùng số) · 1: chỉ thay số · 0: khác
  function simDup(t, olds) { let m = 0; const n = simNums(t); for (const x of olds) { const k = simLike(t, x); if (k >= 0.6 && simNums(x) === n) return 2; if (k >= 0.75) m = 1; } return m; }
  // AI hay nhẩm sai: AI chỉ đưa phép tính, trang tự bấm máy. Chỉ nhận số, + - * / ^ ( ) và vài hàm; không hợp lệ → NaN
  function calc(x) {
    const e = String(x || "").replace(/\s+/g, "").replace(/[−–]/g, "-").replace(/×/g, "*").replace(/\^/g, "**");
    if (!e || e.length > 300 || /\*\*\*|\/\//.test(e) || !/^(?:\d+(?:\.\d+)?(?:e[+-]?\d+)?|\*\*|[-+*\/(),]|sqrt|sin|cos|tan|asin|acos|atan|log10|log|exp|abs|pi)+$/i.test(e)) return NaN;
    try { const v = Function('"use strict";return(' + e.toLowerCase().replace(/asin|acos|atan|sqrt|sin|cos|tan|log10|log|exp|abs/g, "Math.$&").replace(/pi/g, "Math.PI") + ")")(); return typeof v === "number" && isFinite(v) ? v : NaN; } catch { return NaN; }
  }
  // số đầu tiên trong một phương án (hiểu 2{,}5 · 1\,200 · 3\cdot 10^{5}); phân số, căn thì bỏ qua
  function optNum(t) {
    const x = String(t).replace(/\{,\}/g, ",").replace(/(\d)\\,(?=\d)/g, "$1").replace(/(\d),(?=\d)/g, "$1.").replace(/[−–]/g, "-");
    if (/\\[dt]?frac|\\sqrt|\\pi|\d\s*\/\s*\d/.test(x)) return NaN; const m = /-?\d+(?:\.\d+)?(?:\s*(?:\\cdot|\\times|\.)\s*10\s*\^\s*\{?\s*(-?\d+)\s*\}?)?/.exec(x); return m ? parseFloat(m[0]) * 10 ** (+m[1] || 0) : NaN;
  }
  // giá trị một vế LaTeX toàn số (bỏ đơn vị); có chữ, hàm lượng giác… → NaN
  function texNum(t) {
    let x = String(t).replace(/\{,\}/g, ".").replace(/(\d),(?=\d)/g, "$1.").replace(/\\(?:mathrm|text|textrm|mathbf)\s*\{(?:[^{}]|\{[^{}]*\})*\}(?:\s*\^\s*(?:\{[^{}]*\}|\d))?/g, " ").replace(/\^\s*\{?\s*\\circ\s*\}?\s*C?/g, " ");
    x = x.replace(/\\(?:left|right|,|;|!|:|quad)/g, "").replace(/\\ /g, " ").replace(/\\(?:cdot|times)/g, "*").replace(/\\d?t?frac\s*(\d)\s*(\d)/g, "(($1)/($2))");
    for (let i = 0; i < 6; i++) x = x.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "(($1)/($2))").replace(/\\sqrt\s*\{([^{}]*)\}/g, "sqrt($1)").replace(/\^\s*\{([^{}]*)\}/g, "^($1)");
    return { v: calc(x.trim().replace(/[.,;]+$/, "").replace(/(\d|\))\s+(?=[\d(])/g, "$1*")), op: /[*\/]|\d\s*[-+]\s*\d|sqrt/.test(x.replace(/[\d.]+\s*\*\s*10\s*\^\s*\(?\s*-?\d+\s*\)?/, "1")) };
  }
  // soát từng phép "biểu thức số = kết quả" trong lời giải; trả về chỗ tính sai đầu tiên (bỏ qua khi chỉ đổi đơn vị)
  function badMath(ex) {
    const F = [1e3, 1e-3, 1e6, 1e-6, 60, 1 / 60, 3600, 1 / 3600, 3.6, 1 / 3.6];
    for (const m of String(ex).match(/\$[^$]+\$|\\\[[\s\S]+?\\\]/g) || []) {
      for (const line of m.replace(/^\$|\$$|\\\[|\\\]|&|\\(?:begin|end)\{[^}]*\}/g, "").split(/\\\\|\\Rightarrow|\\Leftrightarrow|\\implies|;/)) {
        const a = line.split(/=|\\approx|\\simeq/);
        for (let i = 1; i < a.length; i++) { const l = texNum(a[i - 1]), q = texNum(a[i]); if (!l.op || isNaN(l.v) || isNaN(q.v)) continue;
          const eq = f => Math.abs(l.v * f - q.v) <= Math.abs(l.v * f) * 0.02 + 1e-9, dp = (/[.,](\d+)\D*$/.exec(a[i].replace(/\{,\}/g, ",")) || ["", ""])[1].length;
          if (!eq(1) && !F.some(eq) && Math.abs(l.v - q.v) > 0.51 * 10 ** -dp) return `${a[i - 1].trim()} phải bằng ${+l.v.toPrecision(6)} chứ không phải ${a[i].trim()}`; }
      }
    }
    return "";
  }
  // \mathrm{lít/phút}: MathJax xếp sai dấu tiếng Việt → \text{…}
  const viUnit = t => typeof t === "string" ? t.replace(/\\mathrm\s*\{([^{}\\]*[À-ỹ][^{}\\]*)\}/g, "\\text{$1}") : t;
  // bài AI soạn có dùng được không: trả về lí do nếu hỏng, "" nếu được (và điền kết quả do trang tính)
  function simFix(d) {
    ["stem", "explain", "options", "items"].forEach(k => { if (d[k] != null) d[k] = Array.isArray(d[k]) ? d[k].map(viUnit) : viUnit(d[k]); });
    const bo = x => typeof x === "string" ? x.replace(/^\s*(?:lời giải|giải thích|ý\s*[1-4a-d])\s*[:.]\s*/i, "").replace(/^\s*(?:đúng|sai)\s*[:.]\s*/i, "") : x; // trang đã tự ghi Đúng/Sai
    d.explain = Array.isArray(d.explain) ? d.explain.map(bo) : bo(d.explain);
    const sai = badMath([].concat(d.explain || "").join(" ")); if (sai) return "lời giải tính sai: " + sai;
    const cut = (a, re) => (a.every(x => re.test(x)) ? a.map(x => String(x).replace(re, "")) : a);
    if (d.type === "TN") {
      d.options = cut(d.options.map(String), /^\s*[A-Da-d]\s*[).:]\s*/); if (d.options.length !== 4 || new Set(d.options.map(x => x.replace(/\s+/g, ""))).size !== 4) return "cần đúng 4 phương án khác nhau";
      const c = calc(d.calc); if (!isNaN(c)) { const near = v => Math.abs(v - c) <= Math.abs(c) * 0.02 + 1e-12, a = d.options.map(optNum); if (!isNaN(a[d.answer]) && !near(a[d.answer])) return `phép tính "${d.calc}" ra ${+c.toPrecision(5)}, không khớp phương án đúng`; if (a.filter((v, i) => i !== d.answer && near(v)).length && !isNaN(a[d.answer])) return "có hai phương án cùng gần kết quả đúng"; }
      return "";
    }
    if (d.type === "DS") { d.items = cut(d.items.map(String), /^\s*[A-Da-d]\s*[).:]\s*/); return d.items.length === 4 && d.answer.length === 4 ? "" : "cần đúng 4 ý và 4 đáp án"; }
    const c = calc(d.calc); if (isNaN(c)) return "thiếu trường calc là phép tính bằng số hợp lệ";
    let k = Math.max(0, Math.min(4, Math.round(+d.digits) || 0)); if (c && Math.abs(c) < 0.5 * 10 ** -k) return "đáp số quá nhỏ, hãy đổi đơn vị"; d.answer = c.toFixed(k).replace(".", ",");
    const ex = [].concat(d.explain || "").join(" "), kq = d.answer.replace(",", "{,}");
    if (/\{+\s*KQ\s*\}+/.test(ex)) d.explain = ex.replace(/\$[^$]*\$/g, m => m.replace(/\{+\s*KQ\s*\}+/g, kq)).replace(/\{+\s*KQ\s*\}+/g, "$" + kq + "$");
    else { const m = ex.replace(/\{,\}/g, ",").replace(/(\d),(?=\d)/g, "$1.").match(/(?:=|\\approx)\s*(-?\d+(?:\.\d+)?)(?![\d.]*\s*\\cdot)/g), v = m ? parseFloat(m[m.length - 1].replace(/^(=|\\approx)\s*/, "")) : NaN; if (!isNaN(v) && Math.abs(v - c) > Math.max(10 ** -k, Math.abs(c) * 0.02)) return `lời giải ghi ${v} nhưng phép tính ra ${d.answer}`; }
    return "";
  }
  const SKEY = "lhm-sim", simAll = () => { try { return JSON.parse(localStorage.getItem(SKEY) || "{}") || {}; } catch { return {}; } };
  function simSave(id, v) { // nhớ các bài đã ra của từng câu, giữ 40 câu gần nhất
    try { const a = simAll(); delete a[id]; a[id] = { ...v, t: v.t.slice(-15) }; const k = Object.keys(a); while (k.length > 40) delete a[k.shift()]; localStorage.setItem(SKEY, JSON.stringify(a)); } catch {}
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
  // MỖI LÚC CHỈ MỘT GIỌNG: mỗi lượt đọc có một số TK; bấm loa khác thì TK tăng, giọng cũ (kể cả đang tải) bị bỏ
  let TK = 0, TB = null, UT = null;
  const lab = (b, t) => { if (!b) return; if (b.dataset.lab == null) b.dataset.lab = b.textContent; b.textContent = t || b.dataset.lab; b.classList.toggle("on", !!t); };
  function stopAll() { TK++; lab(TB); TB = null; UT = null; try { window.speechSynthesis?.cancel(); } catch {} try { SRC && SRC.stop(); } catch {} SRC = null; }
  const quiet = me => document.querySelectorAll("audio,video").forEach(m => { if (m !== me && !m.paused && !m.muted && !m.srcObject) m.pause(); }); // tạm dừng ghi âm, video đang phát trên trang
  // bắt đầu một lượt đọc ở nút btn; bấm lại đúng nút đang đọc thì dừng (trả về 0)
  function talk(btn) { window.LHMDoc?.stop?.(); const same = btn && TB === btn; stopAll(); if (same) return 0; quiet(); TB = btn || null; return TK; }
  const talkEnd = my => { if (my === TK) stopAll(); };
  document.addEventListener("play", e => { const m = e.target; if (m.muted || m.srcObject) return; stopAll(); quiet(m); }, true);
  addEventListener("pagehide", stopAll);
  function playPcm(b64, rate) {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const bin = atob(b64), n = bin.length >> 1, buf = AC.createBuffer(1, n, rate), ch = buf.getChannelData(0);
    for (let j = 0; j < n; j++) { let v = bin.charCodeAt(2 * j) | (bin.charCodeAt(2 * j + 1) << 8); if (v >= 32768) v -= 65536; ch[j] = v / 32768; }
    const src = AC.createBufferSource(); src.buffer = buf; src.connect(AC.destination); const my = TK; src.onended = () => talkEnd(my); src.start(); SRC = src;
  }
  async function geminiVoice(text) {
    if (adminAI() && window.LHMAdmin.aiTts) return await window.LHMAdmin.aiTts(text, "Charon");
    if (myKey()) return await myTts(text);
    if (await server()) {
      const r = await fetch(AI_API + "/tts", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.b64) throw Error(d.error || "TTS " + r.status); return d;
    }
    throw Error("no-server");
  }
  async function speakText(t, btn) {
    const text = toSpeech(t); if (!text) return; const my = talk(btn); if (!my) return;
    lab(btn, "⏳"); if (AC && AC.state === "suspended") AC.resume();
    const male = viVoices().find(v => MALE.test(v.name));
    if (!male && (adminAI() || myKey() || await server())) {
      if (my !== TK) return;
      try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); await AC.resume();
        const r = await geminiVoice(text.slice(0, 1500)); if (my !== TK) return; playPcm(r.b64, r.rate || 24000); lab(btn, "⏹"); return; }
      catch {}
    }
    if (my !== TK) return; if (!window.speechSynthesis) { talkEnd(my); return; }
    const u = new SpeechSynthesisUtterance(text); u.lang = "vi-VN"; u.rate = 0.95;
    const v = male || viVoices()[0]; if (v) u.voice = v;
    if (!male) u.pitch = 0.7; // máy chỉ có giọng nữ: hạ giọng cho trầm hơn
    sayNow(u, my, btn, "⏹");
  }
  function sayNow(u, my, btn, on) { UT = u; u.onend = u.onerror = () => talkEnd(my); lab(btn, on); speechSynthesis.speak(u); }
  // nút loa của một khối: chỉ đọc đúng nội dung khối đó
  function spk(text) { const b = document.createElement("button"); b.type = "button"; b.className = "spk"; b.title = "Đọc phần này (bấm lại để dừng)"; b.textContent = "🔊"; b.onclick = () => speakText(typeof text === "function" ? text() : text, b); return b; }
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => {};

  /* ---------- Dịch câu / cả đề sang tiếng Anh ----------
     Công thức, hình, bảng vẽ được thay bằng ⟦n⟧ trước khi gửi AI rồi ghép lại nguyên văn, nên AI không sửa được số liệu.
     Bản dịch thiếu công thức hoặc lệch con số thì dịch lại một lần; vẫn lệch thì giữ câu tiếng Việt. Không bao giờ gửi đáp án. */
  const VN = /[À-ỹĐđ]/;
  const EN_SEC = { TN: "PART I. Multiple-choice questions", DS: "PART II. True / False questions", TLN: "PART III. Short-answer questions", TL: "Written questions" };
  function enMask(src) {
    const box = [], words = [], put = x => { x = x.replace(/\\(text|mbox|textrm)\{([^{}]*)\}/g, (m, c, t) => VN.test(t) ? `\\${c}{\u0001${words.push(t.trim()) - 1}\u0002}` : m); return `⟦${box.push(x)}⟧`; };
    const t = String(src || "").replace(/\\True\s*/g, "").replace(/(^|[^\\])%[^\n]*/g, "$1")
      .replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, put)
      .replace(/\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])*\$/g, put)
      .replace(/\\includegraphics(?:\[[^\]]*\])?\{[^}]*\}/g, put)
      .replace(/\\begin\{(?:tabular|array|longtable|tabularx)\}(?:\[[^\]]*\])?(?:\{(?:[^{}]|\{[^{}]*\})*\}){1,2}/g, put)
      .replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?|\\\\|\\hline/g, put).replace(/[ \t]+/g, " ").trim();
    return { t, box, words };
  }
  const enMath = x => x.startsWith("\\includegraphics") ? x : x.replace(/(\d)\{,\}(?=\d)/g, "$1.");
  const enNums = t => (t.replace(/⟦\d+⟧/g, " ").replace(/(\d)\{,\}(?=\d)/g, "$1,").match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/,/g, "."));
  // một câu → các mảnh cần dịch: đề, từng phương án, rồi các chữ tiếng Việt nằm trong công thức
  function enItem(q) {
    const m = [q.stem, ...(q.options || []).map(x => x.text)].map(enMask), src = m.map(x => x.t), w = [];
    for (const x of m) { x.w0 = w.length; w.push(...x.words); }
    const all = [...src, ...w]; let h = 7; for (const c of all.join("|") + m.map(x => x.box.join("")).join("")) h = (h * 31 + c.charCodeAt(0)) | 0;
    return { q, m, all, n: src.length, h: h.toString(36), len: all.join("").length };
  }
  function enBad(it, out) { // null: đạt
    for (let k = 0; k < it.all.length; k++) {
      const a = it.all[k], b = out[k] || ""; if (!/\p{L}/u.test(a.replace(/⟦\d+⟧/g, ""))) { out[k] = a; continue; }
      if (!b) return "thiếu ý";
      const tk = s => (s.match(/⟦\d+⟧/g) || []).sort().join(); if (tk(a) !== tk(b)) return "lệch công thức"; if (a.split("&").length !== b.split("&").length) return "lệch bảng";
      const nb = enNums(b); for (const x of enNums(a)) { const i = nb.indexOf(x); if (i < 0) return "lệch số " + x; nb.splice(i, 1); }
      let d = 0; for (const c of b.replace(/\\[{}]/g, "")) { if (c === "{") d++; else if (c === "}" && --d < 0) return "lệch ngoặc"; } if (d) return "lệch ngoặc";
    }
    return null;
  }
  // ghép công thức, hình trở lại
  const enOut = (it, tr) => it.m.map((x, k) => tr[k].replace(/⟦(\d+)⟧/g, (_, i) => enMath(x.box[i - 1]).replace(/\u0001(\d+)\u0002/g, (_, j) => tr[it.n + x.w0 + +j] || x.words[j])));
  const enSys = its => `You are a careful translator of Vietnamese high-school exam questions (mathematics, physics) into clear, natural English for Vietnamese students who are learning English.
RULES
- Translate only. Never solve, never hint at, mark or comment on any answer.
- Every ⟦n⟧ is a locked formula, figure or layout mark: copy each one exactly once, unchanged, at the right place. Keep LaTeX commands such as \\textbf{...} and their braces, and every & in tables.
- Keep every number and unit. Decimal commas in plain text become decimal points (2,5 → 2.5). Never change a value, never convert units, never spell digits as words.
- Use standard textbook terms (e.g. cảm ứng từ = magnetic flux density, lực từ = magnetic force, đồng biến = increasing, tiệm cận = asymptote).
- Lines after the marker V are vocabulary for that question: 2 to 4 useful terms, each "English term /IPA/ = nghĩa tiếng Việt", separated by " ; ". Do not use ⟦n⟧ there.
OUTPUT: repeat every marker line @@i.k@@ followed by its translation, in the same order; after the last part of question i add @@i.V@@ with its vocabulary. Nothing else.

` + its.map(([i, it]) => it.all.map((t, k) => /\p{L}/u.test(t.replace(/⟦\d+⟧/g, "")) ? `@@${i}.${k}@@\n${t}` : "").filter(Boolean).join("\n") + `\n@@${i}.V@@`).join("\n");
  function enParse(out) {
    const r = {}, p = String(out || "").replace(/```\w*/g, "").split(/@@\s*(\d+)\s*\.\s*(\d+|V)\s*@@/);
    for (let k = 1; k + 2 < p.length + 1; k += 3) (r[p[k]] = r[p[k]] || {})[p[k + 1]] = (p[k + 2] || "").trim();
    return r;
  }
  const EKEY = f => "lhm-en-" + ((f && (f.id || f.path)) || "x");
  const enLoad = f => { try { return JSON.parse(localStorage.getItem(EKEY(f)) || "{}"); } catch { return {}; } };
  function enSave(f, d) { // nhớ bản dịch trên máy, giữ tối đa 8 đề gần nhất
    try { const old = Object.keys(localStorage).filter(k => k.startsWith("lhm-en-") && k !== EKEY(f)); const age = k => { try { return JSON.parse(localStorage.getItem(k)).at || 0; } catch { return 0; } };
      old.sort((a, b) => age(a) - age(b)); while (old.length > 7) localStorage.removeItem(old.shift());
      const v = JSON.stringify({ ...d, at: Date.now() }); for (;;) { try { localStorage.setItem(EKEY(f), v); break; } catch (e) { if (!old.length) break; localStorage.removeItem(old.shift()); } } } catch {}
  }
  // dịch một nhóm câu; trả về Map chỉ số → { t:[…], v:"…" } hoặc { bad:"lí do" }
  async function enRun(list) {
    const res = new Map();
    const go = async (its, last) => {
      const got = enParse(await ask(enSys(its), [{ role: "user", text: "Translate all parts now." }])), again = [];
      for (const [i, it] of its) { const g = got[i] || {}, t = it.all.map((_, k) => g[k] || ""), bad = enBad(it, t);
        if (!bad) res.set(i, { h: it.h, t, v: (g.V || "").replace(/⟦\d+⟧/g, "").replace(/\s*\n\s*/g, " ; ").slice(0, 400) }); else if (last) res.set(i, { bad }); else again.push([i, it]); }
      if (again.length) await go(again, true);
    };
    await go(list, false); return res;
  }
  const enVocab = v => String(v || "").split(/\s*;\s*/).map(x => { const k = x.indexOf("="); return k > 0 ? [x.slice(0, k).replace(/[*•]|^\s*-/g, "").trim(), x.slice(k + 1).trim()] : null; }).filter(x => x && x[0] && x[1]);
  function speakEn(parts, btn) {
    if (!window.speechSynthesis) return; const my = talk(btn); if (!my) return;
    const t = parts.join(". ").replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}|\\includegraphics(\[[^\]]*\])?\{[^}]*\}|\\(begin|end)\{[^}]*\}(\{[^}]*\})?/g, " ")
      .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1 over $2").replace(/\\sqrt\{([^{}]*)\}/g, "square root of $1").replace(/\\(?:vec|overrightarrow|mathrm|text|textbf|mathbf)\{([^{}]*)\}/g, "$1")
      .replace(/\^\{?\\circ\}?/g, " degrees ").replace(/\^\{?2\}?/g, " squared ").replace(/\^\{?3\}?/g, " cubed ").replace(/\^\{?(-?\d+)\}?/g, " to the power of $1 ").replace(/\\cdot|\\times/g, " times ").replace(/=/g, " equals ")
      .replace(/\\(alpha|beta|gamma|varphi|omega|lambda|mu|Omega|Delta|pi|theta|Phi|xi)\b/g, (_, a) => " " + a.replace("var", "") + " ").replace(/\\[a-zA-Z]+/g, " ").replace(/[{}$_^\\&]/g, " ").replace(/\s+/g, " ").trim();
    const u = new SpeechSynthesisUtterance(t); u.lang = "en-US"; u.rate = 0.9; const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)), v = vs.find(x => /natural|google|aria|guy|jenny/i.test(x.name)) || vs[0]; if (v) u.voice = v;
    sayNow(u, my, btn, "⏹ Stop");
  }
  // thẻ một câu tiếng Anh, kèm nút nghe, bản tiếng Việt và từ vựng
  async function enCard(o, q, it, tr, mount) { // mount: gắn thẻ vào trang trước, MathJax chỉ vẽ được khi thẻ đã nằm trong trang
    const d = document.createElement("div"), ok = tr && tr.t, L = q.type === "TN" ? "ABCDEF" : "abcdef", src = ok ? enOut(it, tr.t) : it.m.map((_, k) => clean(k ? q.options[k - 1].text : q.stem)); d.className = "enQ";
    const fill = async (el, arr) => { const st = document.createElement("div"); el.append(st); await o.render(st, arr[0]);
      for (let k = 1; k < arr.length; k++) { const r = document.createElement("div"); r.className = "enO"; r.innerHTML = `<b>${L[k - 1]}${q.type === "TN" ? "." : ")"}</b><div></div>`; el.append(r); await o.render(r.children[1], arr[k]); } };
    d.innerHTML = `<div class="enH"><b>Question ${esc(q.dno || q.no || "")}</b>${ok && window.speechSynthesis ? '<button type="button" class="enSpk" title="Nghe đọc tiếng Anh">🔊 Listen</button>' : ""}</div>${ok ? "" : `<div class="enN">${tr ? "⚠️ Câu này AI dịch chưa khớp công thức hoặc số liệu nên giữ bản tiếng Việt." : ""}</div>`}<div class="enB"></div>`;
    mount(d); await fill(d.querySelector(".enB"), src);
    if (ok) {
      const voc = enVocab(tr.v); if (voc.length) { const v = document.createElement("div"); v.className = "enV"; v.innerHTML = "📚 " + voc.map(([a, b]) => `<span><b>${esc(a)}</b> ${esc(b)}</span>`).join(""); d.append(v); }
      const vi = document.createElement("details"); vi.className = "enVi"; vi.innerHTML = "<summary>Xem tiếng Việt</summary><div></div>"; d.append(vi);
      vi.ontoggle = () => { if (vi.open && !vi.dataset.ok) { vi.dataset.ok = 1; fill(vi.lastChild, it.m.map((_, k) => clean(k ? q.options[k - 1].text : q.stem))); } };
      d.querySelector(".enSpk")?.addEventListener("click", e => speakEn(src.map((x, k) => (k ? L[k - 1] + ". " : "") + x), e.currentTarget));
    }
    return d;
  }
  // cả đề: dịch từng nhóm câu, câu nào xong hiện ngay; dừng giữa chừng thì lần sau dịch tiếp
  async function enAll(o) {
    css(); const items = o.all.map(enItem), db = enLoad(o.f), w = document.createElement("div"); w.className = "askWrap enWrap"; let stop = false, run = false;
    w.innerHTML = `<div class="enBox"><div class="askTop"><h3>🌐 English version<small>${esc(sourceOf(o).main)}</small></h3><button class="btn sm" data-e="vi">Song ngữ</button><button class="btn sm ghost" data-e="x" aria-label="Đóng">✕</button></div>
      <div class="enBar"><i></i></div><div class="enSt"><span></span><button class="btn sm" data-e="go" hidden></button></div><div class="enL"></div></div>`;
    document.body.append(w); const $ = s => w.querySelector(s), L = $(".enL"), slot = []; let sec = "";
    for (const [i, q] of o.all.entries()) { if (q.type !== sec) { sec = q.type; const h = document.createElement("h4"); h.textContent = EN_SEC[sec] || sec; L.append(h); }
      const s = document.createElement("div"); s.className = "enS"; s.innerHTML = `<div class="enQ wait">Question ${esc(q.dno || q.no || "")}…</div>`; L.append(s); slot.push(s); }
    const have = i => db[i] && db[i].h === items[i].h && db[i].t, bad = new Set(), left = () => items.map((_, i) => i).filter(i => !have(i) && !bad.has(i));
    const show = async (i, tr) => { const c = await enCard(o, o.all[i], items[i], tr, d => slot[i].replaceChildren(d)); if (w.classList.contains("both")) { const v = c.querySelector(".enVi"); if (v) v.open = true; } };
    const st = (t, btn) => { const n = items.length - left().length; $(".enBar i").style.width = 100 * n / items.length + "%"; $(".enSt span").textContent = t || `Đã dịch ${n}/${items.length} câu`; const b = $('[data-e="go"]'); b.hidden = !btn; b.textContent = btn || ""; };
    const close = () => { stop = true; stopAll(); w.remove(); };
    const go = async () => {
      if (run) return; run = true; stop = false;
      try {
        while (!stop && left().length) {
          const pack = []; let len = 0; for (const i of left()) { if (pack.length && (len + items[i].len > 6000 || pack.length >= 8)) break; pack.push([i, items[i]]); len += items[i].len; }
          st(`Đang dịch… ${items.length - left().length}/${items.length} câu`, "Dừng");
          const r = await enRun(pack); if (!w.isConnected && !r.size) return;
          for (const [i, tr] of r) { if (tr.t) db[i] = tr; else bad.add(i); }
          enSave(o.f, db); if (!w.isConnected) return; for (const [i, tr] of r) await show(i, tr);
        }
        const n = left().length; st(n ? "" : `✅ Đã dịch ${items.length - bad.size}/${items.length} câu. Bản dịch do AI, em đối chiếu tiếng Việt khi cần.`, n ? "▶ Dịch tiếp" : "");
      } catch (e) { st(`⚠️ ${String(e.message || e).replace(/[.\s]*$/, ".")} Đã dịch ${items.length - left().length}/${items.length} câu, phần đã dịch được lưu trên máy.`, "▶ Dịch tiếp"); }
      run = false;
    };
    w.addEventListener("click", e => { if (e.target === w) return close(); const k = e.target.closest("[data-e]")?.dataset.e; if (k === "x") close();
      if (k === "go") { if (run) { stop = true; st("Đang dừng sau nhóm câu này…"); } else go(); }
      if (k === "vi") { const on = w.classList.toggle("both"); e.target.closest("button").textContent = on ? "Chỉ tiếng Anh" : "Song ngữ"; w.querySelectorAll(".enVi").forEach(x => { x.open = on; }); } });
    st(); go(); for (const i of items.keys()) if (have(i)) await show(i, db[i]);
  }

  function css() {
    if (document.getElementById("askCss")) return;
    const st = document.createElement("style"); st.id = "askCss";
    st.textContent = `
.askWrap{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.35);display:flex;justify-content:flex-end}
.askBox{width:min(460px,100%);height:100%;background:var(--card,#fff);display:flex;flex-direction:column;box-shadow:-8px 0 30px rgba(0,0,0,.2)}
.askTop{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line,#e5e7eb)}
.askTop h3{margin:0;font-size:16px;flex:1}
.askChips{display:flex;gap:6px;padding:7px 12px;border-bottom:1px solid var(--line,#e5e7eb);overflow-x:auto;scrollbar-width:none;flex:none}
.askChips::-webkit-scrollbar{display:none}
.askChips button,.askNext button{flex:none;white-space:nowrap;font-size:12.5px;padding:4px 10px;border-radius:999px;border:1px solid #c7d2fe;background:#eef2ff;color:#3730a3;cursor:pointer}
.askNext{display:flex;flex-wrap:wrap;gap:5px;align-self:flex-start;max-width:92%}
.askNext button{background:#fff}
.simNext{max-width:96%}.simSay{flex:0 0 100%;font-size:13px;color:#334155}.askNext button.rec{background:#dcfce7;border-color:#22c55e;color:#166534;font-weight:700}
.askNext button.end{border-color:#94a3b8;color:#334155}.simEnd{width:95%;max-width:95%!important}.simBig{font-size:16px;margin-bottom:6px}.simLv div{display:flex;align-items:center;gap:8px;font-size:13px;margin:3px 0}.simLv span{flex:0 0 96px}.simLv i{flex:1;height:8px;border-radius:9px;background:#fecaca;overflow:hidden}.simLv u{display:block;height:100%;background:#22c55e}.simLv{margin-bottom:8px}
.simH{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px}.simH b{color:#1e3a8a}.simH span{font-size:11.5px;font-weight:700;padding:1px 8px;border-radius:999px;background:#e0f2fe;color:#075985}.simH .lv0{background:#dcfce7;color:#166534}.simH .lv2{background:#ffedd5;color:#9a3412}.simH .lv3{background:#fee2e2;color:#991b1b}.simH small{color:#64748b}
.askTyping{align-self:flex-start;background:#f1f5f9;border-radius:14px;padding:8px 12px;display:flex;gap:4px}
.askTyping i{width:6px;height:6px;border-radius:50%;background:#94a3b8;animation:askDot 1s infinite}
.askTyping i:nth-child(2){animation-delay:.15s}.askTyping i:nth-child(3){animation-delay:.3s}
@keyframes askDot{50%{transform:translateY(-4px);opacity:.5}}
.askChips .fullB{background:#1e4e8c;border-color:#1e4e8c;color:#fff;font-weight:600}
.askMsg.ai.askDe{align-self:stretch;max-width:none;background:#fffbeb;border:1px solid #fcd34d}
.askDe .deT{font-weight:700;color:#92400e;margin-bottom:4px}.askDe .deN{font-size:12px;line-height:1.4;color:#78716c;margin-bottom:6px;padding-bottom:5px;border-bottom:1px dashed #fcd34d}
.askNote{align-self:flex-start;max-width:96%;font-size:11.5px;font-style:italic;color:#64748b;padding:0 6px}.askDe img,.askDe figure svg{max-width:100%;height:auto}
.askDe .deO{display:flex;gap:6px;margin-top:5px;padding:4px 8px;border:1px solid #e5e7eb;border-radius:9px;background:#fff}.askDe .deO>b{flex:none}.askDe .deO>div{flex:1;min-width:0;overflow-x:auto}.askDe .deO.ok{border-color:#16a34a;background:#dcfce7}.askDe .deO.ng{border-color:#dc2626;background:#fee2e2}.askDe .deO small{flex:none;align-self:center;font-weight:600}
.askMsg.ai.long{max-width:96%}
.askQuiz{max-width:95%!important}
.qzOpts{display:flex;flex-direction:column;gap:5px;margin-top:6px}
.qzOpts button,.qzRow button{border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:5px 9px;text-align:left;cursor:pointer;font:inherit;color:inherit}
.qzOpts button.right,.qzRow.right{border-color:#16a34a;background:#dcfce7}
.qzOpts button.wrong,.qzRow.wrong{border-color:#dc2626;background:#fee2e2}
.qzRow{display:flex;gap:6px;align-items:center;justify-content:space-between;margin-top:5px;border:1px solid transparent;border-radius:10px;padding:2px 4px}
.qzRow span{display:flex;gap:4px;flex:none}.qzRow button.on{background:#2563eb;color:#fff;border-color:#2563eb}
.qzRow input{flex:1;min-width:0;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px}
.qzChk{margin-top:6px;border:0!important;background:#2563eb!important;color:#fff!important;border-radius:999px!important;padding:5px 14px!important;font-weight:600}
.qzEx{margin-top:6px;padding:6px 8px;border-radius:10px}.qzEx.ok{background:#dcfce7}.qzEx.ng{background:#fee2e2}
.askMsg.promo{align-self:stretch;max-width:none;background:linear-gradient(135deg,#fff7ed,#fef3c7);border:1px solid #fdba74;color:#7c2d12;font-size:13.5px}
.askMsg.promo a{display:inline-block;margin-top:6px;padding:4px 12px;border-radius:999px;background:#0068ff;color:#fff;text-decoration:none;font-weight:600}
.askLog{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:6px;position:relative}
.askTop h3 .thay{width:36px;height:36px;vertical-align:-11px;margin-right:4px}
.askTop h3 .thay .eyes{animation:thayBlink 4s infinite;transform-origin:32px 29.5px}
@keyframes thayBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
.askTyping .thay{width:26px;height:26px;margin-right:4px;animation:thayBob .8s ease-in-out infinite}
.askTyping{align-items:center}
@keyframes thayBob{50%{transform:translateY(-3px) rotate(-6deg)}}
.askFlower{position:absolute;width:22px;height:22px;pointer-events:none;z-index:3;transform:scale(0) rotate(-90deg);opacity:0;animation:askBloom 2s var(--d,0ms) ease-out forwards}
.askFlower svg{width:100%;height:100%;display:block}
@keyframes askBloom{0%{transform:translateX(0) scale(0) rotate(-120deg);opacity:0}25%{transform:translateX(calc(var(--dx)*.4)) scale(calc(var(--s)*1.15)) rotate(10deg);opacity:1}45%{transform:translateX(calc(var(--dx)*.6)) scale(var(--s)) rotate(0)}80%{opacity:1}100%{transform:translate(var(--dx),-26px) scale(calc(var(--s)*.9)) rotate(25deg);opacity:0}}
.askFlower.burst{width:26px;height:26px}
.askMsg{max-width:85%;padding:6px 11px;border-radius:14px;line-height:1.45;font-size:14px;overflow-wrap:anywhere}
.askMsg.ai+.askMsg.ai{border-top-left-radius:4px}
.askMsg p{margin:0}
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
.askKeyB{margin-left:auto;border:1px solid #e2e8f0;background:#fff;border-radius:999px;padding:2px 10px;font-size:12px;cursor:pointer;color:#475569}
.askKey{max-width:100%!important;font-size:14px}.askKey ol{margin:6px 0 6px 18px;padding:0}.askKey a{color:#1d4ed8}
.askKeyRow{display:flex;gap:6px;margin:6px 0}.askKeyRow input{flex:1;min-width:0;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px}.askKeyMsg{margin-top:4px;font-weight:600}
.qh .askAI{background:#eef2ff;border-color:#c7d2fe;color:#3730a3}
.askChips .enC{background:#ecfdf5;border-color:#6ee7b7;color:#065f46;font-weight:600}
.enWrap{justify-content:center;z-index:9100}.enBox{width:min(860px,100%);height:100%;background:var(--card,#fff);color:var(--ink,#0f172a);display:flex;flex-direction:column}
.enBox .askTop h3 small{display:block;font-size:12px;font-weight:400;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.enBox .askTop h3{min-width:0}.enBox .askTop .btn{flex:none;white-space:nowrap}
.enBar{height:4px;background:#e5e7eb;flex:none}.enBar i{display:block;height:100%;width:0;background:#10b981;transition:width .4s}
.enSt{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:7px 14px;font-size:13px;color:#475569;min-height:42px;flex:none}
.enL{flex:1;overflow:auto;padding:4px 14px 40px}.enL h4{margin:14px 0 6px;color:#1e4e8c}
.enQ{border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:10px 12px;margin:8px 0;line-height:1.55;overflow-wrap:anywhere}.enQ.wait{color:#94a3b8;border-style:dashed}
.enQ img,.enQ svg{max-width:100%;height:auto}.enH{display:flex;align-items:center;justify-content:space-between;color:#1e4e8c;margin-bottom:4px}
.askMsg.ai .spk.on{background:#10b981;color:#fff;border-radius:999px;padding:1px 9px;font-size:14px}
.enSpk{border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:999px;padding:3px 11px;font-size:12.5px;cursor:pointer}.enSpk.on{background:#10b981;border-color:#10b981;color:#fff}
.enO{display:flex;gap:7px;margin-top:4px}.enO>b{flex:none}.enO>div{flex:1;min-width:0;overflow-x:auto;overflow-y:hidden;padding:1px 0 3px}.enO p,.enB p{margin:0 0 4px}.enN{font-size:12.5px;color:#92400e}
.enV{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:8px;font-size:12.5px}.enV span{background:#ecfdf5;color:#065f46;border-radius:8px;padding:2px 8px}
.enVi{margin-top:7px;font-size:14px;color:#475569}.enVi summary{cursor:pointer;font-size:12.5px;color:#1d4ed8}.enVi>div{border-left:3px solid #cbd5e1;padding-left:9px;margin-top:4px}
.askLog .enQ{align-self:stretch;background:#fff;color:#0f172a;margin:2px 0;font-size:14px}
@media (max-width:640px){.enWrap .enBox{height:100%}.askWrap{align-items:flex-end}.askBox{height:88vh;border-radius:16px 16px 0 0}}`;
    document.head.append(st);
  }

  async function open(o) {
    css();
    const sys = context(o), msgs = [];
    const wrap = document.createElement("div"); wrap.className = "askWrap";
    wrap.innerHTML = `<div class="askBox"><div class="askTop"><h3>${TEACH}Trợ lý Thầy Minh · Câu ${esc(o.q.dno || o.q.no || "")}</h3>
      <a class="btn sm" data-k="gem" href="https://gemini.google.com/app" target="_blank" rel="noopener" title="Chép câu hỏi kèm đề, mở Gemini (có trò chuyện bằng giọng nói trên app)">✨ Gemini</a>
      <button class="btn sm ghost" data-k="x">✕</button></div>
      <div class="askChips">${o.full && o.reveal ? '<button class="fullB" data-full="1">📖 Giải lại cả bài</button>' : ""}<button class="enC" data-en="1">🌐 Dịch câu này</button>${o.all && o.all.length > 1 ? '<button class="enC" data-en="all">🌐 Dịch cả đề</button>' : ""}${(o.reveal ? QUICK : HINT).map(([k, l]) => `<button data-q="${k}"${k === "sim" ? ' class="simB"' : ""}>${k === "sim" ? "🎯 " : ""}${esc(l)}</button>`).join("")}</div>
      <div class="askLog"></div>
      <div class="askIn"><button class="mic" data-k="mic" title="Nói câu hỏi">🎤</button><textarea rows="1" placeholder="Em hỏi gì về câu này? (Enter để gửi)"></textarea><button class="btn primary" data-k="send">Gửi</button></div>
      <div class="askFoot"><label><input type="checkbox" data-k="tts"> 🔊 Tự đọc câu trả lời</label><span class="askMode"></span><button class="askKeyB" data-k="key" title="Dùng key Gemini riêng của em (miễn phí)">🔑 Key của em</button></div></div>`;
    document.body.append(wrap);
    const $ = s => wrap.querySelector(s), log = $(".askLog"), ta = $("textarea");
    const tts = $('[data-k="tts"]'); try { tts.checked = localStorage.getItem("lhm-ask-tts") === "1"; } catch {}
    tts.onchange = () => { try { localStorage.setItem("lhm-ask-tts", tts.checked ? "1" : "0"); } catch {} if (!tts.checked) stopAll(); };
    const add = async (who, text) => {
      const d = document.createElement("div"); d.className = "askMsg " + who; log.append(d);
      if (who === "ai") { const b = spk(text);
        const body = document.createElement("div"); d.append(b, body);
        try { await o.render(body, String(text).replace(/\*\*([^*]+)\*\*/g, "\\textbf{$1}").replace(/\r?\n/g, "\n\n")); } catch { body.textContent = text; }
        bloom(d); }
      else d.textContent = text;
      log.scrollTop = log.scrollHeight; return d;
    };
    let direct = adminAI() || !!myKey() || await server();
    const mode = () => { $(".askMode").textContent = adminAI() ? "· Gemini (khóa ADMIN)" : myKey() ? "· Gemini (key của em)" : direct ? "· Trợ lý AI" : ""; if (window.LHM_VER) $(".askMode").textContent += " · bản " + window.LHM_VER; };
    mode();
    // ô nhập key Gemini riêng của em
    let keyShown = false;
    const keyPanel = why => {
      log.querySelector(".askKey")?.remove(); keyShown = true;
      const d = document.createElement("div"); d.className = "askMsg sys askKey"; const has = !!myKey();
      d.innerHTML = `<b>🔑 Dùng key Gemini của em</b>${why ? `<div>${esc(why)}</div>` : ""}
        <div>Trợ lý dùng chung có giới hạn lượt hỏi. Em có thể tạo key Gemini <b>miễn phí</b> để hỏi thoải mái hơn:</div>
        <ol><li>Mở <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>, đăng nhập Gmail.</li><li>Bấm <b>Create API key</b>, rồi bấm sao chép key.</li><li>Dán vào ô dưới rồi bấm Lưu.</li></ol>
        <div class="askKeyRow"><input type="password" placeholder="${has ? "Đã có key trên máy này" : "Dán key bắt đầu bằng AIza…"}" autocomplete="off"><button class="btn sm primary" data-a="save">Lưu</button>${has ? '<button class="btn sm" data-a="del">Xóa key</button>' : ""}</div>
        <div class="muted">Key chỉ lưu trên máy này, không gửi cho Thầy hay ai khác. Không dùng máy chung thì mới nên lưu.</div>`;
      log.append(d); log.scrollTop = log.scrollHeight;
      const inp = d.querySelector("input"), msg = t => { let m = d.querySelector(".askKeyMsg"); if (!m) { m = document.createElement("div"); m.className = "askKeyMsg"; d.append(m); } m.textContent = t; };
      d.querySelector('[data-a="save"]').onclick = async () => {
        const k = inp.value.trim(); if (!/^AIza[\w-]{30,}$/.test(k)) return msg("⚠️ Key Gemini thường bắt đầu bằng AIza… và dài khoảng 39 kí tự.");
        const old = myKey(); try { localStorage.setItem(MYK, k); } catch {}
        msg("⏳ Đang thử key…");
        try { await myChat("Trả lời đúng 1 từ.", [{ role: "user", text: "Chào" }]); direct = true; mode(); d.remove(); add("sys", "✅ Đã dùng key Gemini của em. Em hỏi tiếp nhé!"); }
        catch (e) { try { old ? localStorage.setItem(MYK, old) : localStorage.removeItem(MYK); } catch {} msg("⚠️ " + e.message); }
      };
      const del = d.querySelector('[data-a="del"]');
      if (del) del.onclick = async () => { try { localStorage.removeItem(MYK); } catch {} direct = adminAI() || await server(); mode(); d.remove(); add("sys", "Đã xóa key của em khỏi máy này."); };
    };
    $('[data-k="key"]').onclick = () => keyPanel();
    const offerKey = e => { if (!adminAI() && !keyShown && (e?.busy || /hết lượt|nhiều quá|quá tải|không đúng/i.test(e?.message || ""))) keyPanel(); };
    const promo = (n, what) => { const d = document.createElement("div"); d.className = "askMsg promo";
      d.innerHTML = `📚 Em đã hỏi trợ lý ${n} ${what || "lần"} rồi, rất chăm đó! Để được <b>Thầy Minh</b> giảng trực tiếp, bổ sung kiến thức nền và luyện đề bài bản, em nên đăng ký <b>Lớp học Thầy Minh</b>.<br><a href="${ZALO}" target="_blank" rel="noopener">💬 Nhắn Zalo 0946111107</a>`;
      log.append(d); log.scrollTop = log.scrollHeight; };
    const opens = bump("lhm-ask-open");
    if (!direct) { add("sys", "Trợ lý trực tiếp chưa sẵn sàng. Em vẫn gõ hoặc nói câu hỏi rồi bấm Gửi: câu hỏi kèm đề sẽ được chép sẵn để em hỏi Gemini nếu muốn."); keyPanel(); }
    else {
      await add("ai", "Chào em 👋 Mình là trợ lý của Thầy Minh.");
      if (!o.reveal) await add("ai", "Em chưa nộp bài nên mình chỉ nhắc khái niệm, công thức và gợi ý hướng làm thôi nhé. Nộp bài xong mình sẽ phân tích đáp án cùng em.");
      else if (!o.auto) await add("ai", "Em muốn hỏi gì về câu này? Bấm nhanh một gợi ý ở trên hoặc bấm 🎤 để nói nhé.");
    }
    // đếm số câu khác nhau đã hỏi trong cùng một bài
    let perFile = 0;
    try { const k = "lhm-ask-f-" + ((o.f && (o.f.id || o.f.path)) || ""), set = new Set(JSON.parse(localStorage.getItem(k) || "[]")); set.add(String(o.q.dno || o.q.no)); perFile = set.size; localStorage.setItem(k, JSON.stringify([...set])); } catch {}
    if (perFile >= 3 && perFile % 3 === 0) promo(perFile, "câu trong bài này");
    else if (opens >= 5 && opens % 5 === 0) promo(opens);
    const gemPrompt = qtext => sys + "\n\nCÂU HỎI CỦA HỌC SINH: " + qtext;
    const copy = async t => { try { await window.LHMCopy(t); return true; } catch { return false; } };
    $('[data-k="gem"]').onclick = () => { copy(gemPrompt(ta.value.trim() || "Giải thích giúp em câu này.")); };
    let busy = false;
    const send = async text => {
      text = (text || "").trim(); if (!text || busy) return;
      ta.value = "";
      if (!direct) { // chưa bật máy chủ trợ lý: không tự nhảy sang Gemini, chỉ chép sẵn và để em tự bấm
        const pc = copy(gemPrompt(text)); add("me", text); const ok = await pc;
        const d = document.createElement("div"); d.className = "askMsg sys";
        d.innerHTML = (ok ? "✅ Đã chép câu hỏi kèm đề." : "Chưa chép tự động được.") + " Trợ lý trực tiếp đang bảo trì, em có thể hỏi tiếp bằng Gemini:<br><a class=\"btn sm primary\" href=\"https://gemini.google.com/app\" target=\"_blank\" rel=\"noopener\" style=\"margin-top:6px\">✨ Mở Gemini rồi dán</a>";
        log.append(d); log.scrollTop = log.scrollHeight;
        return;
      }
      if (/(ôn thêm|luyện thêm|bài (khác|tương tự|nữa|mới|khó hơn|dễ hơn|cùng mức)|câu (khác|tương tự|nữa|mới)|cho em (thử|làm|bài|câu)|bài tập)/i.test(text)) { log.querySelectorAll(".askNext").forEach(x => x.remove()); return similar(text); }
      await add("me", text); log.querySelectorAll(".askNext").forEach(x => x.remove());
      busy = true; const typing = () => { const t = document.createElement("div"); t.className = "askTyping"; t.innerHTML = TEACH + "<i></i><i></i><i></i>"; log.append(t); log.scrollTop = log.scrollHeight; return t; };
      let wait = typing();
      msgs.push({ role: "user", text });
      try {
        const out = await ask(sys, msgs.slice(-12)); wait.remove();
        msgs.push({ role: "model", text: out });
        const bt = /\[\[\s*BAITAP\s*:?\s*([^\]]*)\]\]/i.exec(out);
        if (bt) { busy = false; return similar(bt[1].trim() || text, true); }
        // tách: các tin ngắn (===) và dòng GỢI Ý
        let body = out, next = [];
        const gm = /^\s*(?:\*\*)?GỢI Ý(?:\*\*)?\s*:\s*(.+)$/im.exec(body);
        if (gm) { next = gm[1].split("|").map(x => x.replace(/[*<>]/g, "").trim()).filter(Boolean).slice(0, 3); body = body.slice(0, gm.index); }
        const parts = body.split(/^\s*={3,}\s*$/m).map(x => x.trim()).filter(Boolean);
        for (const [i, pt] of parts.entries()) {
          if (i) { wait = typing(); await new Promise(r => setTimeout(r, Math.min(1600, 450 + pt.length * 12))); wait.remove(); }
          const d = await add("ai", pt); if (!i && tts.checked) speakText(parts.join(". "), d.querySelector(".spk"));
        }
        if (next.length) { const nx = document.createElement("div"); nx.className = "askNext";
          nx.innerHTML = next.map(x => `<button data-n="${esc(x)}">${esc(x)}</button>`).join(""); log.append(nx); log.scrollTop = log.scrollHeight; }
        const n = bump("lhm-ask-n"); if (n === 5 || (n > 5 && n % 10 === 0)) promo(n);
      } catch (e) { wait.remove(); msgs.pop(); add("sys", "⚠️ " + (e.message || e) + " — em có thể bấm ✨ Gemini để hỏi."); offerKey(e); }
      busy = false;
    };
    wrap.addEventListener("click", e => {
      if (e.target === wrap) { close(); return; }
      const k = e.target.closest("[data-k]")?.dataset.k, qk = e.target.closest("[data-q]")?.dataset.q;
      if (e.target.closest("[data-full]")) { solveAll(); return; }
      const en = e.target.closest("[data-en]")?.dataset.en; if (en) { toEn(en === "all"); return; }
      if (e.target.closest("[data-src]")) { e.target.closest("[data-src]").remove(); source(); return; }
      const nb = e.target.closest("[data-n]"); if (nb) { send(nb.dataset.n); return; }
      const sl = e.target.closest("[data-sl]")?.dataset.sl; if (sl === "end") { simEnd(); return; } if (sl != null) { similar("", false, +sl); return; }
      if (qk === "sim" && direct) { pickLv(); return; }
      if (qk) { const t = [...QUICK, ...HINT].find(x => x[0] === qk)[2] || QUICK.find(x => x[0] === "sim")[2]; send(qk === "mine" && !o.mine ? "Em chưa làm câu này, giải thích giúp em cách làm." : t); }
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
    // dịch câu này ngay trong khung chat, hoặc mở bản tiếng Anh của cả đề
    async function toEn(all) {
      if (busy) return;
      if (!direct) { add("sys", "Muốn dịch sang tiếng Anh thì cần trợ lý trực tiếp. Em thử lại sau, hoặc dùng key Gemini miễn phí của em."); keyPanel(); return; }
      if (all) { enAll(o); return; }
      busy = true; await add("me", "🌐 Dịch câu này sang tiếng Anh");
      const wait = document.createElement("div"); wait.className = "askTyping"; wait.innerHTML = TEACH + "<i></i><i></i><i></i>"; log.append(wait); log.scrollTop = log.scrollHeight;
      try {
        const at = o.all ? o.all.findIndex(x => x.type === o.q.type && String(x.stem).endsWith(o.q.stem)) : -1, i = Math.max(0, at), q = at < 0 ? o.q : o.all[at], it = enItem(q), db = enLoad(o.f);
        let tr = at >= 0 && db[i] && db[i].h === it.h && db[i].t ? db[i] : null; if (!tr) { tr = (await enRun([[i, it]])).get(i); if (at >= 0 && tr && tr.t) { db[i] = tr; enSave(o.f, db); } }
        const c = await enCard(o, { ...q, dno: o.q.dno || o.q.no }, it, tr || { bad: 1 }, d => { wait.remove(); log.append(d); }); log.scrollTop = c.offsetTop - 8;
      } catch (e) { wait.remove(); add("sys", "⚠️ " + (e.message || e)); offerKey(e); }
      busy = false;
    }
    // VIP, ADMIN: hiện lại nguyên đề (kèm hình, phương án) rồi giải lại toàn bài trong khung chat
    const L0 = o.q.type === "TN" ? "ABCDEF" : "abcdef", opt0 = o.q.options || [];
    async function deCard() {
      const d = document.createElement("div"); d.className = "askMsg ai askDe"; log.append(d);
      d.innerHTML = `<div class="deT">📄 Đề bài · Câu ${esc(o.q.dno || o.q.no || "")}</div><div class="deN">📚 <b>${esc(sourceOf(o).main)}</b><br>${esc(sourceOf(o).sub)}</div><div class="deS"></div>`;
      try { await o.render(d.querySelector(".deS"), String(o.q.stem || "")); } catch { d.querySelector(".deS").textContent = clean(o.q.stem); }
      const pk = o.pick || {};
      for (const [i, x] of opt0.entries()) {
        const r = document.createElement("div"), tn = o.q.type === "TN", mine = tn && pk.i === i, tf = !tn && pk.v ? pk.v[i] === "1" : null;
        r.className = "deO" + (tn ? (x.ok ? " ok" : mine ? " ng" : "") : tf === null ? "" : tf === !!x.ok ? " ok" : " ng");
        r.innerHTML = `<b>${L0[i]}${tn ? "." : ")"}</b><div></div><small>${tn ? (mine ? (x.ok ? "✓ Em chọn" : "✗ Em chọn") : "") : tf === null ? (x.ok ? "Đúng" : "Sai") : "Em: " + (tf ? "Đ" : "S")}</small>`;
        d.append(r); try { await o.render(r.children[1], clean(x.text)); } catch { r.children[1].textContent = clean(x.text); }
      }
      return d;
    }
    async function source() { if (!clean(o.q.solution)) return add("sys", "Câu này chưa có lời giải của Thầy Minh."); (await add("ai", "\\textbf{Lời giải của Thầy Minh}\n" + clean(o.q.solution))).classList.add("long"); }
    // kết quả AI chốt có trùng đáp án của đề không (null: không so được)
    function sameAns(t) {
      const m = /^\s*(?:\*\*)?KẾT QUẢ(?:\*\*)?\s*:\s*(.+)$/im.exec(t); if (!m) return null; const v = m[1].replace(/[*$]/g, "");
      if (o.q.type === "TN") { const k = opt0.findIndex(x => x.ok), g = /(?:^|[^A-Za-zÀ-ỹ])([A-F])(?![A-Za-zÀ-ỹ])/.exec(v); return k < 0 || !g ? null : g[1] === L0[k]; }
      if (o.q.type === "DS") { const g = [...v.matchAll(/([a-f])\s*\)?\s*[:\-–]?\s*(Đúng|Sai|Đ|S)(?!\p{L})/giu)]; return !opt0.length || g.length !== opt0.length ? null : g.every((z, i) => /^đ/i.test(z[2]) === !!opt0[i].ok); }
      if (o.q.type === "TLN" && o.q.answer != null) { const n = x => { const g = /-?\d+(?:[.,]\d+)?/.exec(String(x).replace(/[−–]/g, "-").replace(/\{,\}/g, ",").replace(/(\d)\s(?=\d{3})/g, "$1")); return g ? parseFloat(g[0].replace(",", ".")) : NaN; }, a = n(v), b = n(clean(o.q.answer)); return isNaN(a) || isNaN(b) ? null : Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.011); }
      return null;
    }
    async function solveAll() {
      if (busy || !(o.full && o.reveal)) return; busy = true; log.querySelectorAll(".askNext").forEach(x => x.remove());
      await add("me", "📖 Giải lại cả bài giúp em"); const card = await deCard(), top = () => { log.scrollTop = card.offsetTop - 8; }; top();
      const nxt = html => { const nx = document.createElement("div"); nx.className = "askNext"; nx.innerHTML = html; log.append(nx); }, srcB = clean(o.q.solution) ? '<button data-src="1">📘 Lời giải của Thầy Minh</button>' : "";
      if (!direct) { add("sys", "Trợ lý trực tiếp chưa sẵn sàng, em xem lời giải của Thầy Minh nhé."); await source(); top(); busy = false; return; }
      const wait = document.createElement("div"); wait.className = "askTyping"; wait.innerHTML = TEACH + "<i></i><i></i><i></i>"; log.append(wait);
      // bài giải đầy đủ: bỏ các luật "tin nhắn ngắn" của khung chat
      const full = sys.split("\n").filter(x => !/^- (Trả lời thành 2–4|Đi lần lượt|Khi em xin bài tập|Dòng cuối cùng)/.test(x)).join("\n");
      const how = { TN: "Giải ra kết quả rồi chọn phương án; nói ngắn vì sao từng phương án còn lại sai.", DS: "Xét lần lượt từng ý, mỗi ý là một phần riêng: ghi rõ Đúng hay Sai rồi chứng minh bằng công thức, số liệu.", TLN: "Tính tới đáp số, làm tròn đúng yêu cầu của đề." }[o.q.type] || "Trình bày như bài tự luận hoàn chỉnh.";
      const res = { TN: "KẾT QUẢ: <chữ cái phương án>", DS: "KẾT QUẢ: a) Đúng; b) Sai; … (đủ các ý)" }[o.q.type] || "KẾT QUẢ: <đáp số kèm đơn vị>";
      const req = `Giải lại TOÀN BỘ câu này từ đầu đến cuối cho em, đầy đủ từng bước, không chép lại đề. Chia thành các phần ngăn cách bằng một dòng chỉ có ===:
1) Phân tích đề: đề cho gì, hỏi gì, dùng kiến thức nào.
2) Từng bước giải, mỗi bước có tên in đậm: công thức → thay số kèm đơn vị → kết quả. ${how}
3) Kết luận và 1 lưu ý dễ sai.${o.mine ? " Nếu bài làm của em sai thì chỉ ra em sai ở đâu." : ""}
Công thức trong $...$, không dùng bảng, không dùng tiêu đề #. Dòng cuối cùng ghi đúng dạng: ${res}`;
      // có lời giải trong đề: bám sát; không có: tự giải thật chắc và ghi rõ là gợi ý của trợ lý
      const has = !!clean(o.q.solution), rule = has
        ? "\nBẮT BUỘC BÁM SÁT \"Lời giải chuẩn\" ở trên: đúng phương pháp, đúng thứ tự bước, đúng công thức, kí hiệu, số liệu và kết quả của lời giải đó; chỉ diễn giải kĩ hơn chỗ viết tắt, không đổi cách giải, không thêm số liệu lạ."
        : "\nĐề KHÔNG có lời giải sẵn: hãy tự giải thật chính xác, dùng kiến thức trong chương trình, chỉ dùng số liệu của đề, làm xong thử lại kết quả bằng cách khác hoặc thay ngược vào đề. Đề thiếu dữ kiện thì nói rõ, không tự bịa.";
      try {
        let out = await ask(full, [{ role: "user", text: req + rule }]); if (!out) throw Error("AI chưa trả lời được.");
        // lệch đáp án của đề: bắt giải lại một lần trước khi đưa cho học sinh
        if (sameAns(out) === false) { const again = await ask(full, [{ role: "user", text: req + rule }, { role: "model", text: out.slice(-1800) }, { role: "user", text: "Kết quả này KHÁC đáp án đúng của đề. Kiểm tra lại từng phép tính" + (has ? ", theo đúng lời giải chuẩn," : "") + " rồi viết lại TOÀN BỘ bài giải theo đúng cấu trúc và dòng KẾT QUẢ đã yêu cầu. Nếu chắc chắn đáp án của đề sai thì giữ kết quả của mình." }]).catch(() => ""); if (again) out = again; }
        wait.remove(); const ok = sameAns(out), body = out.replace(/^\s*(?:\*\*)?KẾT QUẢ(?:\*\*)?\s*:\s*(.+)$/im, (_, b) => "\n✅ **Kết quả:** " + b.replace(/\*/g, ""));
        msgs.push({ role: "user", text: "Giải lại toàn bộ câu này cho em." }, { role: "model", text: out });
        const parts = body.split(/^\s*={3,}\s*$/m).map(x => x.trim()).filter(Boolean);
        let s0 = null; for (const p of parts) { const d = await add("ai", p); d.classList.add("long"); s0 = s0 || d.querySelector(".spk"); }
        const note = document.createElement("div"); note.className = "askNote"; note.textContent = has ? "Trợ lý AI diễn giải theo lời giải có trong đề." : "Lời giải do trợ lý AI của Thầy Minh cung cấp, chỉ là gợi ý."; log.append(note);
        if (ok === false) { add("sys", has ? "⚠️ AI ra kết quả khác đáp án của đề. Em theo lời giải của Thầy Minh ở dưới và hỏi lại Thầy nhé." : "⚠️ AI ra kết quả khác đáp án của đề. Em chưa dùng lời giải này, hãy hỏi lại Thầy Minh nhé."); if (has) await source(); }
        nxt((ok === false ? "" : srcB) + '<button data-n="Giải thích kĩ hơn bước khó nhất giúp em.">Giải kĩ bước khó</button><button data-n="Có cách nào làm nhanh hơn không?">Cách nhanh hơn?</button>');
        if (tts.checked) speakText(parts.join(". "), s0); const n = bump("lhm-ask-n"); if (n === 5 || (n > 5 && n % 10 === 0)) promo(n);
      } catch (e) { wait.remove(); add("sys", "⚠️ " + (e.message || e) + (srcB ? " Em xem tạm lời giải của Thầy Minh." : "")); if (srcB) await source(); offerKey(e); }
      top(); busy = false;
    }
    // luyện câu tương tự ngay trong khung chat (chọn đáp án được)
    const simId = ((o.f && (o.f.id || o.f.path)) || "") + "#" + [...String(o.q.stem)].reduce((h, c) => (h * 31 + c.codePointAt(0)) | 0, 7).toString(36) + "#" + o.q.type; // theo nội dung đề: số câu đổi mỗi lần trộn
    const lv0 = LVK.indexOf(o.q.level), base = lv0 < 0 ? 1 : lv0, sim = { n: 0, ok: 0, done: 0, t: [], ...(simAll()[simId] || {}) };
    let lvNow = base, kq = [], made = 0; // mức của bài vừa làm; kết quả và số bài đã ra trong lượt này
    const vsBase = l => (l === base ? "cùng mức bài gốc" : l > base ? "khó hơn bài gốc" : "dễ hơn bài gốc");
    // hàng nút chọn mức cho bài kế tiếp; rec: mức nên làm
    function lvBar(say, rec, yes) {
      log.querySelectorAll(".askNext").forEach(x => x.remove());
      const d = document.createElement("div"); d.className = "askNext simNext";
      const bt = (l, name) => (l < 0 || l > 3 ? "" : `<button data-sl="${l}"${l === rec ? ' class="rec"' : ""}>${l === rec && yes ? "✅ Có, " + name.replace(/^\S+ /, "").toLowerCase() : name} · ${LVN[l]}${l === rec && !yes ? " ⭐ nên làm" : ""}</button>`);
      d.innerHTML = `<div class="simSay">${esc(say)}</div>` + bt(lvNow - 1, "⬇️ Dễ hơn") + bt(lvNow, "➡️ Cùng mức") + bt(lvNow + 1, "⬆️ Khó hơn") + (kq.length ? '<button data-sl="end" class="end">🏁 Kết thúc, xem nhận xét</button>' : "");
      log.append(d); log.scrollTop = log.scrollHeight;
    }
    function pickLv() {
      if (busy) return;
      lvBar((lv0 < 0 ? "Câu này chưa ghi mức độ." : `Câu này ở mức ${LVN[base]}.`) + (sim.n ? ` Em đã có ${sim.n} bài tương tự.` : "") + ` Em muốn làm bài tương tự số ${sim.n + 1} ở mức nào?`, lvNow);
    }
    async function similar(want, shown, lv) {
      if (busy) return; busy = true; log.querySelectorAll(".askNext").forEach(x => x.remove());
      if (lv == null) lv = Math.max(0, Math.min(3, lvNow + (/khó hơn|nâng cao|cao hơn/i.test(want || "") ? 1 : /dễ hơn|thấp hơn|cơ bản/i.test(want || "") ? -1 : 0)));
      if (!shown) await add("me", want || `🎯 Cho em bài tương tự, mức ${LVN[lv]}`);
      const t = ["TN", "DS", "TLN"].includes(o.q.type) ? o.q.type : "TN";
      // lời giải đứng trước đáp án để AI tính xong rồi mới chọn; calc để trang tự tính lại
      const fmt = t === "TN" ? '{"type":"TN","stem":"đề","explain":"lời giải ngắn","calc":"phép tính ra kết quả đúng, ví dụ 6*393/293; câu lí thuyết để rỗng","options":["nội dung phương án","nội dung phương án","nội dung phương án","nội dung phương án"],"answer":<số thứ tự phương án đúng, đếm từ 0>}'
        : t === "DS" ? '{"type":"DS","stem":"đề chung","items":["nội dung ý","nội dung ý","nội dung ý","nội dung ý"],"explain":["tính, giải thích ý 1 rồi kết luận","ý 2","ý 3","ý 4"],"answer":[<true hoặc false cho từng ý, khớp với giải thích>]}'
        : '{"type":"TLN","stem":"đề, nói rõ đơn vị và cách làm tròn","explain":"lời giải: công thức, thay số; kết quả cuối viết đúng kí hiệu {KQ}, không tự ghi số","calc":"một phép tính bằng số ra đáp số, ví dụ 1.8*630/760*273/280*1.29","digits":<số chữ số thập phân của đáp số>,"unit":"đơn vị"}\nĐáp số viết không quá 4 kí tự.';
      const easy = lv < base ? " Phải ĐƠN GIẢN HƠN HẲN câu gốc: bớt dữ kiện, số tròn, ít bước hơn, không giữ dạng bài nhiều bước của câu gốc." : lv > base ? " Phải KHÓ HƠN câu gốc: thêm bước suy luận hoặc kết hợp thêm kiến thức cùng chương." : "";
      // lời dặn riêng cho việc soạn bài: lời dặn của khung chat (không ra đề, không nói đáp án) làm AI từ chối soạn
      const f = o.f || {}, qL = o.q.type === "TN" ? "ABCDEF" : "abcdef", mk = `Bạn là giáo viên soạn câu hỏi luyện tập môn ${f.subject || ""} ${f.grade || ""} theo chương trình Việt Nam 2018. Bạn chỉ trả về JSON đúng mẫu, không trò chuyện.
CÂU GỐC (${TYPE_NAME[o.q.type] || o.q.type}${f.lesson ? "; bài: " + f.lesson : ""}):
${clean(o.q.stem)}
${(o.q.options || []).map((x, k) => `${qL[k]}) ${clean(x.text)}`).join("\n")}${o.reveal && o.q.solution ? "\nLời giải câu gốc: " + clean(o.q.solution).slice(0, 2500) : ""}`;
      const olds = [simText(o.q), ...sim.t], rest = (o.all || []).map(simText);
      const req = `NHIỆM VỤ: Soạn MỘT câu ${t === "TN" ? "trắc nghiệm 4 phương án (đúng 1)" : t === "DS" ? "đúng/sai có 4 ý" : "trả lời ngắn (đáp số là một số)"} ${want ? `theo yêu cầu của em: "${want}" (vẫn bám kiến thức của câu trên)` : "TƯƠNG TỰ câu trên (cùng dạng kiến thức)"}. Đây là bài tương tự số ${sim.n + 1}.
MỨC ĐỘ: ${LVN[lv]} – ${LVD[lv]}; tức là ${vsBase(lv)}.${easy}
BẮT BUỘC KHÁC đề gốc và khác mọi bài đã ra: không chép lại câu chữ, không chỉ thay số. Hướng làm mới cho bài này: ${SIMV[sim.n % SIMV.length]}.${sim.t.length ? "\nCÁC BÀI ĐÃ RA (không được lặp lại):\n" + sim.t.slice(-8).map((x, i) => `${i + 1}) ${x.slice(0, 350)}`).join("\n") : ""}
Đề đủ dữ kiện, không nhắc tới hình vẽ. Đáp án phải chính xác. Trường calc chỉ gồm số (dấu chấm thập phân), + - * / ^ ( ), sqrt, sin, cos (góc radian), pi. Không ghi chữ A), B), a), b) trước phương án hoặc ý. Công thức viết LaTeX trong $...$. Chỉ trả về đúng một đối tượng JSON, không thêm chữ nào khác, theo mẫu: ${fmt}`;
      let wait = document.createElement("div"); wait.className = "askTyping"; wait.innerHTML = TEACH + "<i></i><i></i><i></i>"; log.append(wait); log.scrollTop = log.scrollHeight;
      try {
        let d = null, near = null, why = "", dup = 0;
        for (let k = 0; k < 4 && !d; k++) { // hỏng, tính sai hoặc trùng bài cũ thì soạn lại, tối đa 4 lượt
          let x; try { x = parseQuiz(await ask(mk, [{ role: "user", text: req + why }], true), t); } catch (e) { if (near) break; throw e; } if (!x) continue;
          const hu = simFix(x); if (hu) { why = `\n\nLƯỢT TRƯỚC BỊ LOẠI vì: ${hu}. Soạn lại cho đúng.`; continue; }
          const tx = simText(x), m = Math.max(simDup(tx, olds), simDup(tx, rest) === 2 ? 2 : 0);
          if (!m) d = x; else { dup++; if (m === 1) near = near || x; why = `\n\nLƯỢT TRƯỚC BỊ LOẠI vì gần giống bài đã có: "${tx.slice(0, 300)}". Hãy đổi hẳn tình huống và cách hỏi.`; }
        }
        d = d || near; wait.remove(); if (!d) throw Error(dup ? "AI chưa soạn được bài khác các bài trước, em bấm lại hoặc chọn mức khác nhé." : "AI chưa soạn được bài, em bấm lại giúp mình nhé.");
        sim.n++; made++; sim.t.push(simText(d).slice(0, 700)); simSave(simId, sim); lvNow = lv; d.no = sim.n; d.lv = lv;
        await quiz(d);
      } catch (e) { wait.remove(); add("sys", "⚠️ " + (e.message || e)); offerKey(e); lvBar("Em chọn mức để thử lại nhé.", lv); }
      busy = false;
    }
    // kết thúc luyện: số liệu do trang tự đếm, AI chỉ viết lời nhận xét; AI lỗi thì dùng nhận xét soạn sẵn
    async function simEnd() {
      if (busy || !kq.length) return; busy = true; log.querySelectorAll(".askNext").forEach(x => x.remove());
      const ds = kq, skip = made - ds.length, ok = ds.filter(x => x.ok).length, by = LVN.map((name, l) => { const a = ds.filter(x => x.lv === l); return a.length ? { l, name, n: a.length, ok: a.filter(x => x.ok).length } : null; }).filter(Boolean);
      await add("me", "🏁 Kết thúc, nhận xét giúp em");
      const wait = document.createElement("div"); wait.className = "askTyping"; wait.innerHTML = TEACH + "<i></i><i></i><i></i>"; log.append(wait); log.scrollTop = log.scrollHeight;
      let text = "";
      try {
        text = await ask(`Bạn là trợ lý của Thầy Minh, nhận xét kết quả luyện tập cho một học sinh (môn ${o.f?.subject || ""} ${o.f?.grade || ""}${o.f?.lesson ? ", " + o.f.lesson : ""}). Tự xưng "mình", gọi học sinh là "em".
Viết tiếng Việt, thân thiện, thật lòng, cụ thể theo bài em đã làm, không khen chung chung, không nêu số liệu khác với kết quả được cho. Mình chỉ thấy đáp án em chọn, KHÔNG thấy bài làm: không được nói em đã tính đúng hay sai bước nào, không đoán em quên gì; bài sai thì nêu kiến thức và bước cần xem lại. Không nhắc chữ cái phương án. Đúng 3 dòng, mỗi dòng 1–2 câu ngắn, bắt đầu bằng đúng các nhãn:
👍 Làm tốt: …
📌 Cần ôn lại: … (kiến thức của bài sai và bước dễ nhầm trong dạng đó; đúng hết thì nói phần nên củng cố)
🎯 Luyện tiếp: … (nên luyện mức nào, dạng gì)
Công thức viết LaTeX trong $...$. Không ra thêm bài mới, không thêm dòng nào khác.`,
          [{ role: "user", text: `Em vừa làm ${ds.length} bài tương tự, đúng ${ok} bài.\n` + ds.map(x => `Bài ${x.n} (${LVN[x.lv]}) – ${x.ok ? "ĐÚNG" : "SAI"}: ${x.stem}\nEm ${x.mine}\nLời giải: ${x.ex}`).join("\n\n").slice(0, 9000) }]) || "";
        if (!/Cần ôn/i.test(text)) text = "";
      } catch {}
      if (!text) { // nhận xét soạn sẵn
        const good = by.filter(x => x.ok === x.n), weak = by.find(x => x.ok < x.n), top = ds.reduce((m, x) => (x.ok ? Math.max(m, x.lv) : m), -1);
        text = `👍 Làm tốt: ${good.length ? "em làm đúng hết các bài mức " + good.map(x => x.name).join(", ") + "." : ok ? `em đã làm đúng ${ok} bài.` : "em đã kiên trì làm đến cuối."}\n📌 Cần ôn lại: ${weak ? `mức ${weak.name} em còn sai ${weak.n - weak.ok} bài (bài tương tự ${ds.filter(x => !x.ok && x.lv === weak.l).map(x => x.n).join(", ")}), em đọc lại lời giải của các bài đó.` : "chưa thấy chỗ sai, em ôn lại công thức cho chắc."}\n🎯 Luyện tiếp: ${weak ? `làm thêm bài mức ${LVN[Math.max(0, weak.l - 1)]} rồi quay lại mức ${weak.name}.` : top < 3 ? `thử bài mức ${LVN[top + 1]}.` : "giữ mức Vận dụng cao và chuyển sang câu khác trong đề."}`;
      }
      wait.remove(); const card = document.createElement("div"); card.className = "askMsg ai simEnd"; log.append(card);
      card.innerHTML = `<div class="simH"><b>🏁 Nhận xét lượt luyện tập</b></div><div class="simBig">Đúng <b>${ok}/${ds.length}</b> bài${skip > 0 ? ` <small>(${skip} bài chưa làm)</small>` : ""}</div><div class="simLv">${by.map(x => `<div><span>${x.name}</span><i><u style="width:${100 * x.ok / x.n}%"></u></i><b>${x.ok}/${x.n}</b></div>`).join("")}</div>`;
      const body = document.createElement("div"), tx = text.replace(/\*\*/g, "").trim(), sb = spk(`Em đúng ${ok} trên ${ds.length} bài. ` + tx.replace(/[👍📌🎯]/gu, "")); card.prepend(sb); card.append(body);
      try { await o.render(body, tx.replace(/\s*\n+\s*/g, "\n\n")); } catch { body.textContent = tx; }
      if (ok === ds.length) bloom(card, 9); if (tts.checked) sb.onclick();
      msgs.push({ role: "user", text: `Em vừa luyện ${ds.length} bài tương tự, đúng ${ok} bài.` }, { role: "model", text: tx });
      kq = []; made = 0;
      const nx = document.createElement("div"); nx.className = "askNext"; nx.innerHTML = '<button data-q="sim">🎯 Luyện thêm bài tương tự</button>'; log.append(nx);
      log.scrollTop = card.offsetTop - 8; busy = false;
    }
    async function quiz(d) {
      const card = document.createElement("div"); card.className = "askMsg ai askQuiz"; log.append(card);
      card.innerHTML = `<div class="simH"><b>Bài tương tự ${d.no}</b><span class="lv${d.lv}">${LVN[d.lv]}</span><small>${vsBase(d.lv)}</small></div>`;
      const st = document.createElement("div"); card.append(st); await o.render(st, d.stem);
      card.prepend(spk(`Bài tương tự ${d.no}. ${d.stem}. ` + (d.options || d.items || []).map((x, i) => (d.options ? "ABCD" : "abcd")[i] + ", " + x).join(". ")));
      const L = "ABCD", done = (ok, mine) => { // làm đúng: gợi ý lên mức; sai: gợi ý xuống mức hoặc làm lại cùng mức
        kq.push({ n: d.no, lv: d.lv, ok, stem: simText(d).slice(0, 500), mine, ex: [].concat(d.explain || "").join(" ").slice(0, 400) }); sim.done++; if (ok) sim.ok++; simSave(simId, sim); if (sim.n === d.no) setTimeout(() => { if (busy || sim.n !== d.no) return; lvNow = d.lv;
          const rec = ok ? Math.min(3, d.lv + 1) : Math.max(0, d.lv - 1), cnt = ` (Đã làm ${sim.done} bài tương tự, đúng ${sim.ok}.)`;
          lvBar((ok ? (rec > d.lv ? `🎉 Em làm đúng rồi! Em có muốn làm bài mức độ cao hơn (${LVN[rec]}) không?` : "🎉 Em làm đúng ở mức cao nhất rồi! Em có muốn làm thêm một bài cùng mức không?")
            : rec < d.lv ? `Em làm chưa đúng. Em có muốn làm bài mức độ thấp hơn (${LVN[rec]}) để chắc kiến thức không?` : "Em làm chưa đúng, đây là mức cơ bản nhất. Em có muốn làm thêm một bài cùng mức không?") + cnt, rec, true); }, 400);
        const n = bump("lhm-ask-n"); if (n === 5 || (n > 5 && n % 10 === 0)) promo(n); return ok; };
      const explain = async (txt, ok) => { const e = document.createElement("div"); e.className = "qzEx " + (ok ? "ok" : "ng"); card.append(e); if (ok) setTimeout(() => bloom(card, 9), 50); const eb = document.createElement("div"), sb = spk((ok ? "Chính xác. " : "Chưa đúng. ") + txt); e.append(sb, eb); await o.render(eb, (ok ? "✅ Chính xác! " : "❌ Chưa đúng. ") + txt); log.scrollTop = log.scrollHeight; if (tts.checked) sb.onclick(); };
      if (d.type === "TN") {
        const box = document.createElement("div"); box.className = "qzOpts"; card.append(box);
        for (const [i, op] of (d.options || []).entries()) { const b = document.createElement("button"); b.type = "button"; box.append(b);
          await o.render(b, "\\textbf{" + L[i] + ".} " + op);
          b.onclick = () => { if (box.dataset.done) return; box.dataset.done = 1; const ok = i === +d.answer;
            b.classList.add(ok ? "right" : "wrong"); box.children[+d.answer]?.classList.add("right"); explain(`Đáp án ${L[+d.answer]}. ${d.explain || ""}`, done(ok, "chọn: " + op)); }; }
      } else if (d.type === "DS") {
        const rows = []; const ans = d.answer || [];
        for (const [i, it] of (d.items || []).entries()) { const r = document.createElement("div"); r.className = "qzRow"; card.append(r);
          const tx = document.createElement("div"); r.append(tx); await o.render(tx, "\\textbf{" + "abcd"[i] + ")} " + it);
          const bs = document.createElement("span"); bs.innerHTML = '<button type="button" data-v="1">Đ</button><button type="button" data-v="0">S</button>'; r.append(bs);
          bs.onclick = e => { const b = e.target.closest("button"); if (!b || card.dataset.done) return; bs.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); r.dataset.v = b.dataset.v; }; rows.push(r); }
        const ck = document.createElement("button"); ck.type = "button"; ck.className = "qzChk"; ck.textContent = "Kiểm tra"; card.append(ck);
        ck.onclick = async () => { if (card.dataset.done) return; if (rows.some(r => r.dataset.v == null)) { ck.textContent = "Chọn đủ 4 ý đã em"; return; } card.dataset.done = 1; ck.remove();
          let right = 0; rows.forEach((r, i) => { const ok = (r.dataset.v === "1") === !!ans[i]; if (ok) right++; r.classList.add(ok ? "right" : "wrong"); });
          const ex = (d.explain || []).map((x, i) => `${"abcd"[i]}) ${ans[i] ? "Đúng" : "Sai"}: ${x}`).join("\n\n");
          explain(`Em đúng ${right}/4 ý.\n\n${ex}`, done(right === 4, `đúng ${right}/4 ý` + (right < 4 ? "; sai ở: " + rows.map((r, i) => (r.classList.contains("wrong") ? d.items[i] : "")).filter(Boolean).join(" | ") : ""))); };
      } else {
        const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹", unit = String(d.unit || "").replace(/\$/g, "").replace(/\\(?:mathrm|text)\s*\{([^{}]*)\}/g, "$1").replace(/\^\{?\s*\\circ\s*\}?/g, "°").replace(/\\cdot/g, "·").replace(/\^\{?(-?)(\d+)\}?/g, (m, a, b) => (a ? "⁻" : "") + [...b].map(c => SUP[c]).join("")).replace(/\\[ ,;]?/g, "").trim();
        const r = document.createElement("div"); r.className = "qzRow"; r.innerHTML = `<input type="text" inputmode="decimal" placeholder="Đáp số${unit ? " (" + esc(unit) + ")" : ""}"><button type="button" class="qzChk">Kiểm tra</button>`; card.append(r);
        const num = x => parseFloat(String(x).replace(/\s/g, "").replace(",", "."));
        r.querySelector("button").onclick = () => { if (card.dataset.done) return; const v = num(r.querySelector("input").value), a = num(d.answer); if (isNaN(v)) return; card.dataset.done = 1;
          const ok = Math.abs(v - a) <= Math.max(1e-9, Math.abs(a) * 0.01); explain(`Đáp số: ${d.answer}${unit ? " " + unit : ""}. ${d.explain || ""}`, done(ok, "điền: " + v)); };
      }
      if (!card.dataset.done) lvBar("Làm xong bài này, hoặc đổi sang bài khác:", null);
      log.scrollTop = log.scrollHeight;
    }
    if (o.simD != null) { if (direct) similar("", false, Math.max(0, Math.min(3, base + o.simD))); } // từ phần chấm sao: xin bài khó hơn / dễ hơn
    else if (direct && o.auto) send(o.mine ? "Đọc bài làm của em và phân tích giúp em: đáp án đúng là gì, vì sao, em đúng/sai ở đâu." : "Phân tích giúp em đáp án đúng của câu này và vì sao.");
    setTimeout(() => ta.focus(), 50);
  }
  window.LHMAsk = { open, ask, stopAll, speak: speakText, busy: () => !!TB, toSpeech, direct: async () => adminAI() || !!myKey() || await server(),
    // đọc đề cho lớp: khóa Gemini của Thầy hoặc của em; học sinh không có khóa thì dùng giọng của máy, máy không có giọng Việt mới nhờ máy chủ
    ttsDoc: async (text, voice, style) => adminAI() && window.LHMAdmin.aiTts ? window.LHMAdmin.aiTts(text, voice, true, false, style) : myKey() ? myTts(text, voice) : !viVoices().length && text.length <= 1500 && await server() ? geminiVoice(text) : null, en: { enItem, enBad, enOut, enParse, enSys }, sim: { simLike, simDup, simFix, calc, optNum, badMath, viUnit, parseQuiz } };
})();
