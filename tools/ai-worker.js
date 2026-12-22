/* Máy chủ "Trợ giảng AI" cho Lớp học Thầy Minh – Cloudflare Worker tên: lhm-ai
   Cách bật (một lần, Thầy tự làm trên dash.cloudflare.com):
   1. Workers & Pages › Create › Worker › đặt tên đúng: lhm-ai › Deploy.
   2. Edit code › xóa hết › dán toàn bộ tệp này › Deploy.
   3. Settings › Variables and Secrets › Add › Type: Secret › Name: GEMINI_KEY › Value: khóa Gemini › Save.
   Web sẽ tự nhận https://lhm-ai.lienminh102.workers.dev; học sinh hỏi AI trực tiếp, không thấy khóa. */
const ORIGINS = ["https://pythonminh.github.io"];
const LIMIT = 40;            // số câu hỏi tối đa mỗi IP mỗi giờ (mỗi máy chủ Cloudflare)
const hits = new Map();
const json = (o, cors, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    if (url.pathname === "/ping") return json({ ok: !!env.GEMINI_KEY }, cors, env.GEMINI_KEY ? 200 : 503);
    if (!["/ask", "/tts"].includes(url.pathname) || req.method !== "POST") return json({ error: "Không có" }, cors, 404);
    if (!ORIGINS.includes(origin)) return json({ error: "Không được phép" }, cors, 403);
    if (!env.GEMINI_KEY) return json({ error: "Máy chủ chưa có khóa Gemini" }, cors, 503);
    const ip = req.headers.get("CF-Connecting-IP") || "?", now = Date.now(), h = hits.get(ip) || { n: 0, t: now };
    if (now - h.t > 3600e3) { h.n = 0; h.t = now; }
    if (++h.n > LIMIT) { hits.set(ip, h); return json({ error: "Em hỏi nhiều quá rồi, nghỉ một lát rồi hỏi tiếp nhé." }, cors, 429); }
    hits.set(ip, h);
    let b; try { b = await req.json(); } catch { return json({ error: "Dữ liệu sai" }, cors, 400); }
    if (url.pathname === "/tts") { // giọng nam Gemini (Charon) đọc câu trả lời
      const text = String(b.text || "").slice(0, 1500); if (!text) return json({ error: "Thiếu nội dung" }, cors, 400);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${env.GEMINI_KEY}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Đọc bằng tiếng Việt, giọng thầy giáo nam trầm ấm, chậm rãi, rõ ràng: " + text }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: env.VOICE || "Charon" } } } } })
      });
      const d = await r.json().catch(() => ({}));
      const a = (d.candidates?.[0]?.content?.parts || []).find(p => p.inlineData); if (!r.ok || !a) return json({ error: "Không tạo được giọng đọc" }, cors, 502);
      return json({ b64: a.inlineData.data, rate: +((/rate=(\d+)/.exec(a.inlineData.mimeType || "") || [])[1] || 24000) }, cors);
    }
    const system = String(b.system || "").slice(0, 14000);
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-12).map(m => ({ role: m.role === "model" ? "model" : "user", parts: [{ text: String(m.text || "").slice(0, 2000) }] }));
    if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "Thiếu câu hỏi" }, cors, 400);
    const model = env.MODEL || "gemini-2.5-flash";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_KEY}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: msgs, generationConfig: Object.assign({ temperature: b.json ? 0.5 : 0.4, maxOutputTokens: 8192 }, b.json ? { responseMimeType: "application/json" } : {}, /2\.5/.test(model) ? { thinkingConfig: { thinkingBudget: b.json ? 1024 : 256 } } : {}) })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: r.status === 429 ? "AI đang quá tải, em thử lại sau ít phút." : (d.error?.message || "Lỗi AI " + r.status) }, cors, 502);
    const text = (d.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
    return json({ text: text || "Thầy chưa trả lời được, em hỏi lại cách khác nhé." }, cors);
  }
};
