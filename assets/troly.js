/* Trợ lý AI trò chuyện (nút 💬 góc dưới bên phải, có trên mọi trang).
   - Nghe tiếng Việt bằng nhận dạng giọng nói của trình duyệt (Chrome, Edge), đọc trả lời bằng giọng của nút Đọc đề (LHMAsk.speak).
   - Gọi AI qua đúng đường của nút 🤖 Hỏi AI (LHMAsk.ask: khóa ADMIN → key của em → máy chủ lhm-ai).
   - Danh mục (môn, lớp, chương, bài, số câu) lấy từ dữ liệu thật của web (manifest + chương trình SGK), không để AI tự đoán.
   - Tìm câu tương tự: chỉ mục data/tim-cau.json (dựng bằng tools/tim-cau.mjs), tìm ngay trên máy, không tốn lượt AI. */
(() => {
  const L = () => window.LHM;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  const ss = { get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const TYPE = { TN: "Trắc nghiệm", DS: "Đúng sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
  const SUBJ = [[/toan/, "Toán"], [/\b(vat ly|vat li|ly|li)\b(?! thuyet)/, "Vật lý"], [/\bhoa\b(?! hoc tro)/, "Hóa học"]];

  /* ---------- nạp bộ AI, giọng đọc ---------- */
  const script = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(Error("Không tải được " + src)); document.head.append(s); });
  async function needAsk() {
    let k = false; try { k = !!localStorage.getItem("lhm-admin-gemini-key"); } catch {}
    if ((L().isAdmin() || k) && !window.LHMAdmin) await L().loadAdminJs().catch(() => {});
    if (!window.LHMAsk) await script("assets/askai.js?v=21");
  }

  /* ---------- danh mục thật của web ---------- */
  let CAT = null; // { list: [{s,g,sum,chs:[{code,name,lessons:[{code,name,n,lt,f}]}]}], code: Map }
  function catalog() {
    const W = L(); if (!W?.S?.manifest) return null;
    const ver = W.S.manifest.version + "|" + W.files().length; if (CAT && CAT.ver === ver) return CAT;
    const code = new Map(), byFile = new Map(), list = []; let nb = 0, nc = 0;
    const all = W.files();
    for (const s of W.subjects()) for (const g of W.grades(s)) {
      const fs = all.filter(f => f.subject === s && f.grade === g && f.kind !== "exam");
      const exams = all.filter(f => f.kind === "exam" && f.subject === s && f.grade === g);
      if (!fs.length && !exams.length && !W.S.cur?.subjects?.[s]?.[g]) continue;
      const chs = [];
      for (const c of W.outline(s, g, fs)) {
        if (/^(Kế hoạch|Tài liệu khác)/i.test(c.name)) continue;
        const lessons = [];
        const addL = (name, files, sgk) => {
          const bt = files.filter(f => f.kind === "de" || f.kind === "dang"), n = bt.reduce((a, f) => a + W.countQ(f), 0);
          const first = files.find(f => f.kind === "lt") || bt[0] || files[0];
          const b = "b" + ++nb; lessons.push({ code: b, name, sgk, n, lt: files.some(f => f.kind === "lt"), pp: files.some(f => f.kind === "pp"), f: first?.id || "" });
          code.set(b, { kind: "b", s, g, name, f: first?.id || "" }); for (const f of files) byFile.set(f.id, b);
        };
        for (const l of c.lessons) addL(l.name, l.files, true);
        for (const [k, v] of c.extra) addL(W.lessonName(k), v);
        const cc = "c" + ++nc, f0 = lessons.find(l => l.f)?.f || "";
        chs.push({ code: cc, name: c.name, lessons }); code.set(cc, { kind: "c", s, g, name: c.name, f: f0 });
      }
      const sgk = chs.filter(c => /^Chương/i.test(c.name)), cd = chs.filter(c => /^Chuyên đề/i.test(c.name));
      const nq = chs.reduce((a, c) => a + c.lessons.reduce((x, l) => x + l.n, 0), 0);
      const sum = `${s} · ${g}: ${sgk.length} chương, ${sgk.reduce((a, c) => a + c.lessons.filter(l => l.sgk).length, 0)} bài theo SGK`
        + (cd.length ? `, ${cd.length} chuyên đề` : "") + `; ${nq} câu bài tập; ${exams.length} đề ôn thi/kiểm tra`;
      list.push({ s, g, sum, chs, exams: exams.length });
    }
    const thpt = all.filter(f => f.term === "THPT");
    return CAT = { ver, list, code, byFile, thpt: [...new Set(thpt.map(f => f.subject))].map(s => `${s}: ${thpt.filter(f => f.subject === s).length} đề ôn thi tốt nghiệp THPT`) };
  }
  // chủ đề đang nói: môn/lớp trong lời người dùng, rồi trang đang mở
  let FOCUS = ss.get("lhm-tl-focus", null);
  function detect(text) {
    const t = fold(text), s = (SUBJ.find(x => x[0].test(t)) || [])[1] || "", gm = /(?:lop|khoi)\s*(\d{1,2})\b/.exec(t) || (t.length < 90 && s ? /\b(10|11|12)\b/.exec(t) : null);
    return { s, g: gm ? "Lớp " + gm[1] : "" };
  }
  function pageInfo() {
    const W = L(), h = location.hash.split("?")[0], p = new URLSearchParams(location.hash.split("?")[1] || "");
    if (h.startsWith("#/f/")) { const f = W.S.byId.get(h.slice(4)); if (f) return { s: f.subject, g: f.grade, text: `Trang đang mở: ${f.title} (${W.monLop(f)}${f.lesson ? ", " + W.lessonName(f.lesson) : ""})` }; }
    if (h === "#/bai" && p.get("s")) return { s: p.get("s"), g: p.get("g") || "", text: `Trang đang mở: Bài Học theo chương, ${p.get("s")} ${p.get("g") || ""}` };
    if (h === "#/de") return { s: p.get("s") || "", g: p.get("g") || "", text: "Trang đang mở: danh sách đề ôn thi" };
    return { s: "", g: "", text: "Trang đang mở: " + (h === "#/" || !h ? "trang chủ" : h.slice(2)) };
  }
  function catText(focus) {
    const C = catalog(); if (!C) return "(chưa tải xong danh mục)";
    const head = ["TỔNG QUAN (sách Kết nối tri thức):", ...C.list.map(x => "- " + x.sum), ...C.thpt.map(x => "- " + x)].join("\n");
    const lessonLine = l => `  • ${l.name} [[${l.code}]]: ${l.n ? l.n + " câu bài tập" : "chưa có câu bài tập"}${l.lt ? ", có lý thuyết" : ""}${l.pp ? ", có phương pháp" : ""}`;
    const nl = c => c.lessons.filter(l => l.sgk).length, ex = c => c.lessons.length - nl(c);
    const cline = c => `${c.name} [[${c.code}]] (${nl(c) ? nl(c) + " bài" : c.lessons.length + " mục"}${nl(c) && ex(c) ? ", thêm " + ex(c) + " mục ôn tập/bài tập chung" : ""})`;
    const detail = x => [`CHI TIẾT ${x.s} · ${x.g} (dấu * = mục ôn tập/bài tập chung của chương, không phải bài trong SGK):`, ...x.chs.map(c => `- ${cline(c)}\n` + c.lessons.map(l => (l.sgk ? "" : "*") + lessonLine(l)).join("\n"))].join("\n");
    const brief = x => `${x.s} · ${x.g}: ` + x.chs.map(cline).join("; ");
    const pick = C.list.filter(x => focus && (focus.s || focus.g) && (!focus.s || x.s === focus.s) && (!focus.g || x.g === focus.g));
    let out = head, room = 9800 - head.length;
    for (const x of pick) { const d = detail(x); if (d.length + 2 > room) continue; out += "\n\n" + d; room -= d.length + 2; }
    const rest = C.list.filter(x => !pick.includes(x)).map(brief);
    for (const r of rest) { if (r.length + 1 > room) { out += "\n(… các lớp khác: hỏi cụ thể môn, lớp để xem chi tiết)"; break; } out += "\n" + r; room -= r.length + 1; }
    return out;
  }
  let SENT = new Set();
  function system(found) {
    const W = L(), pg = pageInfo(), adm = W.isAdmin();
    const out = [
      `Bạn là "Trợ lý Thầy Minh" của website Lớp Học Thầy Minh (Toán, Vật lí THPT, sách Kết nối tri thức). Bạn đang TRÒ CHUYỆN BẰNG GIỌNG NÓI với ${adm ? "Thầy Minh (giáo viên, quản trị web)" : "học sinh"}.`,
      `- Tiếng Việt tự nhiên như nói chuyện; tự xưng "mình", gọi người nói là "${adm ? "thầy" : "em"}". Trả lời NGẮN: 1–4 câu, tối đa khoảng 70 chữ, trừ khi được nhờ giải thích chi tiết. Không dùng bảng, không gạch đầu dòng dài, không dùng ** hay #.`,
      "- Công thức viết LaTeX trong $...$; số thập phân dùng dấu phẩy.",
      "- HỎI VỀ NỘI DUNG WEB (có môn nào, lớp nào, mấy chương, mấy bài, bao nhiêu câu, có đề không): CHỈ dùng số liệu trong DANH MỤC dưới đây, đếm đúng theo danh mục, không đoán. Không có trong danh mục thì nói web chưa có. Khi nhắc một chương hay bài cụ thể, đặt mã của nó ngay sau tên, ví dụ: Bài 5. Tốc độ và vận tốc [[b12]]. Web sẽ biến mã thành nút mở bài; không đọc mã ra thành lời. CHỈ dùng mã có sẵn trong danh mục hoặc kết quả tìm, không tự đặt mã; không chắc thì không ghi mã. Không đặt mã trong dòng GỢI Ý. Nếu danh mục chỉ có tóm tắt của lớp được hỏi, nói số chương, số bài và tên các chương.",
      "- GIẢI THÍCH ĐỊNH NGHĨA, KHÁI NIỆM: đúng chương trình SGK, dễ hiểu, có ví dụ ngắn; nếu khái niệm thuộc một bài trong danh mục thì kèm mã bài đó.",
      "- KẾT QUẢ TÌM: nếu có mục KẾT QUẢ WEB VỪA TÌM ở cuối, web ĐÃ hiện danh sách đó ngay dưới câu trả lời của bạn. Có câu thì nói ngắn: tìm được mấy câu, câu nào giống nhất (nói nội dung, không đọc mã), mời bấm vào để mở. Nếu 0 câu thì nói rõ là chưa thấy câu phù hợp trong ngân hàng đề và gợi ý cách hỏi khác. KHÔNG BAO GIỜ nói danh sách đang hiển thị khi không có mục đó hoặc có 0 câu.",
      "- TÌM CÂU TƯƠNG TỰ: khi được hỏi một đề bài hay khái niệm có câu giống/tương tự trên web không, hoặc xin bài luyện về một chủ đề, thêm MỘT dòng riêng đúng dạng: [[TIM: <môn và lớp nếu biết, ví dụ Vật lý Lớp 10> | <nội dung để tìm: nguyên đề bài hoặc các từ khóa chính>]]. Web tự tìm trong ngân hàng đề và hiện danh sách câu kèm nút mở; bạn chỉ nói đúng một câu \"Mình tìm trong ngân hàng đề nhé.\", không nói là đã hiện. TUYỆT ĐỐI không tự bịa ra câu hỏi là có sẵn trên web.",
      "- Đề bài người dùng đọc/dán: có thể gợi ý hướng làm ngắn gọn, khuyến khích tự làm; không giải sẵn đáp số trừ khi được nhờ.",
      "- Chỉ nói về học tập và trang web; chuyện ngoài lề thì nhẹ nhàng đưa về việc học.",
      "- Dòng cuối cùng ghi: GỢI Ý: <câu hỏi tiếp 1> | <câu hỏi tiếp 2> (mỗi câu tối đa 8 chữ).",
      "", pg.text, "", "DANH MỤC (dữ liệu thật của web):", catText(FOCUS || pg)
    ].join("\n").slice(0, found ? 13900 - found.length - 2 : 13900) + (found ? "\n\n" + found : "");
    SENT = new Set([...out.matchAll(/\[\[([bc]\d+)\]\]/g)].map(m => m[1])); return out;
  }

  /* ---------- tìm câu tương tự (trên máy) ---------- */
  const STOP = new Set("cho la cua mot cac va co khi voi trong nao sau day duoi bang bao nhieu the de thi duoc tren tai nhung neu biet hay tim tinh gia tri cau ve so do ra vao nay khong phai cung nhu con hon nhat theo tu den mot o ma vi ta em ban minh hoi web tuong tu giong nhu dang bai de giup toi thay web xem muon oi nhe voi liet ke danh sach ngan hang hay".split(" "));
  let IDX = null, idxP = null;
  function terms(t) {
    const w = fold(t).split(" ").filter(x => x && !STOP.has(x) && !(x.length === 1 && !/\d/.test(x)));
    const out = new Set(w); for (let i = 1; i < w.length; i++) out.add(w[i - 1] + "_" + w[i]);
    return [...out];
  }
  function loadIdx() {
    return idxP ||= (async () => {
      const W = L(), r = await fetch("data/tim-cau.json?t=" + (W.S.manifest.version || 0)); if (!r.ok) throw Error("Không tải được chỉ mục câu hỏi.");
      const d = await r.json(), post = new Map(), docs = d.q;
      docs.forEach((q, i) => { for (const t of terms(q[3])) { let a = post.get(t); if (!a) post.set(t, a = []); a.push(i); } });
      const N = docs.length, idf = t => Math.log(1 + N / ((post.get(t)?.length || 0) + 1)), norm = new Float32Array(N);
      for (const [t, a] of post) { const w = idf(t) ** 2; for (const i of a) norm[i] += w; }
      for (let i = 0; i < N; i++) norm[i] = Math.sqrt(norm[i]) || 1;
      const mid = Float32Array.from(norm).sort()[N >> 1] || 1; for (let i = 0; i < N; i++) norm[i] = Math.max(norm[i], mid * 0.7); // câu quá ngắn không được điểm cao chỉ vì trùng vài chữ
      return IDX = { d, post, idf, norm };
    })().catch(e => { idxP = null; throw e; });
  }
  async function search(text, want, prefer) {
    const X = await loadIdx(), W = L(), qt = terms(text).filter(t => X.post.has(t)); if (!qt.length) return [];
    const N = X.d.q.length, score = new Map(); let qn = 0;
    for (const t of qt) { const a = X.post.get(t), w = X.idf(t) ** 2; qn += w; if (a.length > N * 0.25) continue; for (const i of a) score.set(i, (score.get(i) || 0) + w); }
    qn = Math.sqrt(qn) || 1;
    const seen = W.files(), ok = new Set(seen.map(f => f.id)), res = [], texts = new Map();
    const pf = prefer && (prefer.s || prefer.g) ? i => { const f = W.S.byId.get(X.d.f[X.d.q[i][0]]); return f && (!prefer.s || f.subject === prefer.s) && (!prefer.g || f.grade === prefer.g) ? 1.15 : 1; } : () => 1;
    const rank = [...score].map(([i, v]) => [i, v / (X.norm[i] * qn) * pf(i)]).sort((a, b) => b[1] - a[1]);
    for (const [i, sc] of rank) {
      if (sc < 0.18 || res.length >= 6) break;
      const [fi, no, type, t] = X.d.q[i], id0 = X.d.f[fi], id = W.S.byId.has(id0) ? id0 : W.S.alias?.get(id0) || id0, f = W.S.byId.get(id); if (!f || !ok.has(id)) continue;
      if (want?.s && f.subject !== want.s) continue; if (want?.g && f.grade !== want.g && f.term !== "THPT") continue;
      const k = fold(t); if (texts.has(k)) { texts.get(k).more++; continue; }
      const it = { f, no, type, t, sc: Math.min(sc, 1), more: 0 }; texts.set(k, it); res.push(it);
    }
    return res;
  }

  /* ---------- giao diện ---------- */
  function css() {
    if (document.getElementById("tlCss")) return;
    const st = document.createElement("style"); st.id = "tlCss"; st.textContent = `
#tlFab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:30;display:flex;align-items:center;justify-content:center;border:0;border-radius:50%;padding:0;width:48px;height:48px;background:linear-gradient(135deg,#1f63b0,#12355b);color:#fff;font:700 15px/1 inherit;font-family:inherit;box-shadow:0 6px 18px #12355b55;cursor:pointer}
#tlFab b{font-size:22px}#tlFab:hover{filter:brightness(1.1)}
body:has(.toGrid) #tlFab{bottom:calc(72px + env(safe-area-inset-bottom))}
.fsOn #tlFab,.splitOn #tlFab,.focusOn #tlFab,.studioOn #tlFab,.tlNo #tlFab,.tlOpen #tlFab{display:none}
.tlBox{position:fixed;right:16px;bottom:16px;z-index:960;width:min(420px,calc(100vw - 32px));height:min(640px,calc(100dvh - 90px));display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:18px;box-shadow:0 18px 50px #0b1a2c44;overflow:hidden}
.tlTop{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 14px;background:var(--navy);color:#fff}
.tlTop h3{margin:0;font-size:16px;flex:1;display:flex;align-items:center;gap:6px}.tlTop button{border:0;background:#ffffff22;color:#fff;border-radius:9px;height:32px;min-width:32px;padding:0 9px;cursor:pointer;font:600 13px inherit;font-family:inherit}
.tlLog{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:var(--bg)}
.tlM{max-width:88%;padding:8px 12px;border-radius:14px;line-height:1.5;font-size:15px;overflow-wrap:anywhere}
.tlM.me{align-self:flex-end;background:var(--blue);color:#fff;border-bottom-right-radius:4px;white-space:pre-wrap}
.tlM.ai{align-self:flex-start;background:#fff;border:1px solid var(--line);border-bottom-left-radius:4px;position:relative;padding-right:34px}
.tlM.ai p{margin:0 0 6px}.tlM.ai p:last-child{margin:0}
.tlM.sys{align-self:center;background:none;color:var(--mute);font-size:13px;text-align:center}
.tlSpk{position:absolute;right:4px;top:4px;border:0;background:none;cursor:pointer;font-size:15px;padding:2px;opacity:.7}.tlSpk.on{opacity:1}
.tlGo{display:inline-flex;align-items:center;gap:4px;margin:2px 3px;padding:2px 9px;border-radius:999px;background:var(--blueBg);color:var(--blue);font-size:13px;font-weight:600;text-decoration:none;border:1px solid #c6dbf5}
.tlRes{align-self:stretch;display:flex;flex-direction:column;gap:6px}
.tlRes h4{margin:2px 0;font-size:13px;color:var(--mute)}
.tlQ{display:block;background:#fff;border:1px solid var(--line);border-left:4px solid var(--blue);border-radius:10px;padding:7px 10px;color:var(--ink);text-decoration:none;font-size:14px}
.tlQ:hover{border-color:var(--blue)}.tlQ small{display:block;color:var(--mute);font-size:12px;margin-top:3px}.tlQ em{font-style:normal;font-weight:700;color:var(--green)}
.tlChips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px;background:var(--bg)}.tlChips button{border:1px solid #c6dbf5;background:#fff;color:var(--blue);border-radius:999px;padding:5px 10px;font:600 13px inherit;font-family:inherit;cursor:pointer}
.tlIn{display:flex;gap:6px;align-items:flex-end;padding:8px;border-top:1px solid var(--line);background:#fff}
.tlIn textarea{flex:1;resize:none;border:1px solid var(--line);border-radius:12px;padding:9px 10px;font:15px/1.4 inherit;font-family:inherit;max-height:120px;min-height:40px}
.tlIn button{height:40px;min-width:40px;border-radius:12px;border:0;cursor:pointer;font:700 15px inherit;font-family:inherit}
.tlMic{background:var(--blueBg);font-size:19px!important}.tlMic.on{background:#e11d48;color:#fff;animation:tlPulse 1.2s infinite}
.tlSend{background:var(--navy);color:#fff;padding:0 12px}
.tlFoot{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:0 10px 8px;background:#fff;font-size:12.5px;color:var(--mute)}
.tlFoot label{display:flex;align-items:center;gap:4px;cursor:pointer}
.tlProg{align-self:flex-start;background:#fff;border:1px dashed #b9cbe0;border-radius:12px;padding:6px 10px;font-size:13px;color:var(--mute);line-height:1.6}
.tlProg b{color:var(--ink);font-weight:600}.tlProg .ok{color:var(--green)}.tlProg .now{color:var(--blue);font-weight:700}
.tlT{display:block;margin-top:4px;font-size:11.5px;color:var(--mute)}
@keyframes tlPulse{50%{box-shadow:0 0 0 6px #e11d4833}}
@media (max-width:600px){.tlBox{right:0;left:0;bottom:0;width:auto;height:88dvh;border-radius:18px 18px 0 0}#tlFab{width:46px;height:46px}}
@media print{#tlFab,.tlBox{display:none}}`;
    document.head.append(st);
  }
  let box = null, msgs = ss.get("lhm-tl-msgs", []), shown = ss.get("lhm-tl-shown", []), busy = false, rec = null, loop = false, heard = "";
  const save = () => { ss.set("lhm-tl-msgs", msgs.slice(-24)); ss.set("lhm-tl-shown", shown.slice(-40)); };
  const sayOn = () => ls.get("lhm-tl-say", true);
  const $ = s => box.querySelector(s);
  function fab() {
    css(); if (document.getElementById("tlFab")) return;
    const b = document.createElement("button"); b.id = "tlFab"; b.type = "button"; b.title = "Trợ lý AI: hỏi bằng giọng nói hoặc gõ"; b.innerHTML = "<b>💬</b>"; b.setAttribute("aria-label", b.title);
    // điện thoại, máy tính bảng: cuộn xuống đọc thì nút lánh đi, cuộn lên hoặc tới cuối trang thì hiện lại
    let y0 = scrollY; addEventListener("scroll", () => { const y = scrollY, cuoi = y + innerHeight > document.documentElement.scrollHeight - 30; if (cuoi || y < 40 || y < y0 - 6) b.classList.remove("tlAn"); else if (y > y0 + 6) b.classList.add("tlAn"); else return; y0 = y; }, { passive: true });
    addEventListener("hashchange", () => b.classList.remove("tlAn"));
    b.onclick = open; document.body.append(b); place();
  }
  function place() { const h = location.hash; document.body.classList.toggle("tlNo", /^#\/(thi|live)\//.test(h)); if (/^#\/(thi|live)\//.test(h) && box) close(); }
  addEventListener("hashchange", place);

  function open() {
    css(); if (box) return; document.body.classList.add("tlOpen");
    box = document.createElement("section"); box.className = "tlBox"; box.setAttribute("aria-label", "Trợ lý AI");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    box.innerHTML = `<div class="tlTop"><h3>💬 Trợ lý Thầy Minh</h3><button data-k="new" title="Bắt đầu cuộc trò chuyện mới">Mới</button><button data-k="x" title="Đóng (cuộc trò chuyện vẫn được giữ)">✕</button></div>
      <div class="tlLog" aria-live="polite"></div><div class="tlChips"></div>
      <div class="tlIn">${SR ? '<button class="tlMic" data-k="mic" title="Bấm rồi nói (tiếng Việt)">🎤</button>' : ""}<textarea rows="1" placeholder="${SR ? "Bấm 🎤 rồi nói, hoặc gõ câu hỏi…" : "Gõ câu hỏi…"}"></textarea><button class="tlSend" data-k="send">Gửi</button></div>
      <div class="tlFoot"><label><input type="checkbox" data-k="say"> 🔊 Đọc câu trả lời</label>${SR ? '<label title="Trợ lý đọc xong thì tự nghe tiếp, như gọi điện"><input type="checkbox" data-k="loop"> 🎙 Nói liên tục</label>' : '<span>Máy này chưa nghe được tiếng Việt, mở bằng Chrome hoặc Edge để nói.</span>'}<span data-k="mode"></span></div>`;
    document.body.append(box);
    const ta = $("textarea"), say = $('[data-k="say"]'), lp = $('[data-k="loop"]');
    say.checked = sayOn(); say.onchange = () => { ls.set("lhm-tl-say", say.checked); if (!say.checked) window.LHMAsk?.stopAll(); };
    if (lp) { lp.checked = loop; lp.onchange = () => { loop = lp.checked; if (loop) { say.checked = true; ls.set("lhm-tl-say", true); if (!busy) listen(); } else stopMic(); }; }
    box.addEventListener("click", e => {
      const k = e.target.closest("[data-k]")?.dataset.k;
      if (k === "x") return close();
      if (k === "send") return send(ta.value);
      if (k === "mic") return rec ? stopMic() : listen();
      if (k === "new") { window.LHMAsk?.stopAll(); msgs = []; shown = []; save(); $(".tlLog").innerHTML = ""; chips([]); hello(); return; }
      const c = e.target.closest("[data-c]"); if (c) return send(c.dataset.c);
      const a = e.target.closest("a.tlQ,a.tlGo"); if (a && matchMedia("(max-width:600px)").matches) setTimeout(close, 60);
    });
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(ta.value); } });
    ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(120, ta.scrollHeight) + "px"; });
    // vẽ lại cuộc trò chuyện đang có
    if (!shown.length) hello(); else for (const m of shown) m.who === "res" ? drawRes(m.items, m.q) : draw(m.who, m.text, false, m.tm);
    setTimeout(() => ta.focus(), 50);
    needAsk().then(mode).catch(() => {});
  }
  async function mode() { const el = box && $('[data-k="mode"]'); if (!el || !window.LHMAsk) return; const d = await window.LHMAsk.direct().catch(() => false); el.textContent = d ? "" : "· AI chưa sẵn sàng trên máy này"; }
  function close() { if (LIVE) { const f = LIVE; LIVE = null; f(); } stopMic(); loop = false; window.LHMAsk?.stopAll(); box?.remove(); box = null; document.body.classList.remove("tlOpen"); }
  function hello() {
    const adm = L().isAdmin();
    draw("ai", `Chào ${adm ? "thầy" : "em"}! Mình là trợ lý của Lớp Học Thầy Minh. ${adm ? "Thầy" : "Em"} có thể hỏi web có những gì, một khái niệm nghĩa là gì, hoặc đọc một đề bài để mình tìm câu tương tự.`, false);
    chips(["Toán lớp 10 có mấy chương?", "Vật lý 11 có những bài nào?", "Động lượng là gì?", "Tìm câu về con lắc lò xo"]);
  }
  function chips(a) { const c = box && $(".tlChips"); if (c) c.innerHTML = a.map(x => `<button type="button" data-c="${esc(x)}">${esc(x)}</button>`).join(""); }

  // chữ AI → HTML: mã [[b12]]/[[c3]] thành nút mở bài
  function link(code) {
    const C = catalog(), x = C?.code.get(code); if (!x || !x.f || (SENT.size && !SENT.has(code))) return "";
    return `<a class="tlGo" href="${esc(L().hashWith("#/bai", { s: x.s, g: x.g, b: x.f }))}">${x.kind === "c" ? "📚" : "📘"} Mở ${x.kind === "c" ? "chương" : "bài"}</a>`;
  }
  async function draw(who, text, keep = true, tm) {
    if (!box) return; const log = $(".tlLog"), d = document.createElement("div"); d.className = "tlM " + who;
    if (who === "ai") {
      const links = [], body = document.createElement("div");
      const src = String(text).replace(/\[\[(b\d+|c\d+)\]\]/g, (_, c) => { const h = link(c); if (h) links.push(h); return "⟦" + (links.length - 1) + "⟧"; }).replace(/\*\*([^*]+)\*\*/g, "\\textbf{$1}").replace(/\r?\n/g, "\n\n");
      try { body.innerHTML = L().rich(src, null, {}); } catch { body.textContent = text; }
      body.innerHTML = body.innerHTML.replace(/⟦(\d+)⟧/g, (_, i) => links[+i] || "");
      const b = document.createElement("button"); b.type = "button"; b.className = "tlSpk"; b.title = "Đọc lại (bấm lần nữa để dừng)"; b.textContent = "🔊";
      b.onclick = () => speak(text, b); d.append(b, body); if (tm) { const t = document.createElement("small"); t.className = "tlT"; t.textContent = tm; d.append(t); } log.append(d); L().typeset(d);
      d._spk = b;
    } else { d.textContent = text; log.append(d); }
    if (keep) { shown.push({ who, text, tm }); save(); }
    log.scrollTop = log.scrollHeight; return d;
  }
  function drawRes(items, q, keep) {
    if (!box) return; const W = L(), log = $(".tlLog"), d = document.createElement("div"); d.className = "tlRes";
    d.innerHTML = items.length ? `<h4>🔎 ${items.length} câu gần giống nhất trong ngân hàng đề:</h4>` + items.map(it => {
      const f = W.S.byId.get(it.f); if (!f) return "";
      const where = [W.monLop(f), f.kind === "exam" ? f.title : W.lessonName(f.lesson || f.chapter || ""), f.kind !== "exam" ? f.title : ""].filter(Boolean).join(" · ");
      return `<a class="tlQ" href="#/f/${esc(f.id)}?c=${it.no}"><em>${it.sc >= 0.55 ? "Rất giống" : it.sc >= 0.35 ? "Khá giống" : "Liên quan"}</em> · ${esc(it.t.length > 150 ? it.t.slice(0, 150) + "…" : it.t)}<small>Câu ${it.no} · ${esc(TYPE[it.type] || "")} · ${esc(where)}${it.more ? ` · và ${it.more} nơi khác có câu này` : ""}</small></a>`;
    }).join("") : `<h4>🔎 Không thấy câu nào gần giống "${esc(q.slice(0, 60))}" trong ngân hàng đề.</h4>`;
    log.append(d); if (keep) { shown.push({ who: "res", items, q }); save(); } log.scrollTop = log.scrollHeight;
  }
  const speech = t => String(t).replace(/\[\[[^\]]*\]\]/g, "").replace(/^\s*GỢI Ý:.*$/gim, "").trim();
  function speak(text, btn) { const A = window.LHMAsk; if (!A?.speak) return; A.speak(speech(text), btn); }

  /* ---------- nghe ---------- */
  function stopMic() { const r = rec; rec = null; try { r?._P?.close(); } catch {} try { r && r.abort(); } catch {} box && $('[data-k="mic"]')?.classList.remove("on"); }
  function listen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR || !box || rec) return;
    window.LHMAsk?.stopAll(); const ta = $("textarea"), mic = $('[data-k="mic"]');
    const r = rec = new SR(); r.lang = "vi-VN"; r.interimResults = true; r.continuous = false; heard = ""; const P = r._P = prog().step("Đang nghe", "Nghe");
    mic?.classList.add("on"); ta.placeholder = "Đang nghe… nói đi " + (L().isAdmin() ? "thầy" : "em");
    r.onresult = e => { let fin = "", tmp = ""; for (const x of e.results) (x.isFinal ? (fin += x[0].transcript) : (tmp += x[0].transcript)); heard = fin || heard; ta.value = (fin || tmp).trim(); };
    r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { loop = false; const lp = box && $('[data-k="loop"]'); if (lp) lp.checked = false; draw("sys", "Trình duyệt chưa cho dùng micro. Bấm biểu tượng ổ khóa cạnh địa chỉ trang, cho phép Micro rồi thử lại.", false); } };
    r.onend = () => { if (rec !== r) return; rec = null; mic?.classList.remove("on"); if (box) $("textarea").placeholder = "Bấm 🎤 rồi nói, hoặc gõ câu hỏi…"; const t = (heard || ta.value).trim(); if (t) send(t, true, P); else { P.close(); } if (!t && loop) { loop = false; const lp = box && $('[data-k="loop"]'); if (lp) lp.checked = false; } };
    try { r.start(); } catch { rec = null; mic?.classList.remove("on"); P.close(); }
  }
  // đọc xong thì nghe tiếp (chế độ nói liên tục)
  function after() {
    if (loop && box) setTimeout(() => { if (loop && box && !busy) listen(); }, 300);
  }

  /* ---------- tiến trình từng bước, đồng hồ ---------- */
  const sec = ms => (ms / 1000).toFixed(1).replace(".", ",") + " s";
  function prog() {
    const el = document.createElement("div"); el.className = "tlProg"; el.setAttribute("aria-live", "off"); $(".tlLog").append(el);
    const now = () => performance.now(), t0 = now(), steps = []; let cur = null, iv = 0;
    const paint = () => {
      if (!el.isConnected) return clearInterval(iv);
      el.innerHTML = steps.map(x => x.end ? `<div class="ok">✓ ${esc(x.name)} · ${sec(x.end - x.t)}${x.note ? " · " + esc(x.note) : ""}</div>` : `<div class="now">⏳ ${esc(x.name)}… ${sec(now() - x.t)}</div>`).join("") + `<div><b>Tổng ${sec((steps.every(x => x.end) && steps.length ? steps[steps.length - 1].end : now()) - t0)}</b></div>`;
    };
    iv = setInterval(paint, 100);
    const P = {
      step(name, short) { P.done(); cur = { name, short, t: now() }; steps.push(cur); paint(); const lg = $(".tlLog"); lg.append(el); lg.scrollTop = lg.scrollHeight; return P; },
      done(note) { if (cur && !cur.end) { cur.end = now(); if (note) cur.note = note; } paint(); return P; },
      summary() { const end = steps.length ? (steps[steps.length - 1].end || now()) : now(); return "⏱ " + steps.map(x => `${x.short} ${sec((x.end || now()) - x.t)}${x.note ? " (" + x.note + ")" : ""}`).join(" · ") + ` · Tổng ${sec(end - t0)}`; },
      close() { P.done(); clearInterval(iv); el.remove(); return P.summary(); },
      el
    };
    return P;
  }

  /* ---------- gửi ---------- */
  // muốn tìm câu trong ngân hàng đề? (web tự tìm, không chờ AI quyết)
  const wantSearch = text => { const t = fold(text); return /\b(tim|tuong tu|giong|co cau|co bai|cau hoi ve|cau ve|bai tap ve|bai ve|luyen tap ve|de ve|danh sach cau|nhung cau|cac cau|(de|cau|bai) nao (ve|co)|cho (toi|em|thay|minh) (cau|bai|de))\b/.test(t) && !/\b(tim hieu|bao nhieu|may chuong|may bai)\b/.test(t) || (text.length > 90 && /\d/.test(text)); };
  const cleanQ = text => String(text)
    .replace(/(hãy |giúp |cho )?(tìm kiếm|tìm|liệt kê|cho (tôi|em|thầy|mình) xem)( giúp| cho| hộ)?( (tôi|em|thầy|mình))?/gi, " ")
    .replace(/(các|những|mấy) (câu hỏi|câu|bài tập|bài)( về| có)?/gi, " ").replace(/(câu hỏi|bài tập|câu|bài|đề) (về|có)/gi, " ")
    .replace(/trên web|trong ngân hàng đề|ngân hàng đề|tương tự|giống( như| với)?|(có|được) không\??|không\?/gi, " ").replace(/\s+/g, " ").trim();
  const resNote = it => `${it.sc >= 0.55 ? "Rất giống" : it.sc >= 0.35 ? "Khá giống" : "Liên quan"}`;
  async function find(text, P) {
    P.step("Đang tìm trong ngân hàng đề", "Tìm");
    const q = cleanQ(text) || text, want = detect(text), prefer = FOCUS || pageInfo();
    let items = await search(q, want.s || /(lop|khoi)\s*\d/.test(fold(text)) ? want : null, prefer);
    if (!items.length && (want.s || want.g)) items = await search(q, null, prefer);
    const keep = items.map(it => ({ f: it.f.id, no: it.no, type: it.type, t: it.t, sc: +it.sc.toFixed(2), more: it.more }));
    P.done(keep.length + " câu");
    if (items[0] && !(want.s && want.g)) { FOCUS = { s: items[0].f.subject, g: items[0].f.term === "THPT" ? "" : items[0].f.grade }; ss.set("lhm-tl-focus", FOCUS); }
    return { q, keep };
  }
  function foundText(r) {
    const W = L();
    if (!r.keep.length) return `KẾT QUẢ WEB VỪA TÌM cho "${r.q.slice(0, 80)}": 0 câu (không có câu nào đủ giống).`;
    return `KẾT QUẢ WEB VỪA TÌM cho "${r.q.slice(0, 80)}": ${r.keep.length} câu, đã hiện ngay dưới câu trả lời của bạn:\n` + r.keep.map((x, i) => {
      const f = W.S.byId.get(x.f); const bc = catalog()?.byFile.get(x.f); return `${i + 1}) [${resNote(x)}] ${f ? W.monLop(f) + " · " + (f.kind === "exam" ? f.title : W.lessonName(f.lesson || f.chapter || "") + (bc ? ` [[${bc}]]` : "")) : ""} · Câu ${x.no} (${TYPE[x.type] || ""}): ${x.t.slice(0, 120)}`;
    }).join("\n");
  }
  let LIVE = null; // lượt trước còn đang đọc: kết thúc đồng hồ của nó khi hỏi câu mới
  async function send(text, voice, P) {
    text = String(text || "").trim(); if (!text || busy || !box) { P?.close(); return; }
    if (LIVE) { const f = LIVE; LIVE = null; f(); }
    const ta = $("textarea"); ta.value = ""; ta.style.height = ""; chips([]); stopMic();
    const d0 = detect(text);
    if (d0.s || d0.g) { FOCUS = d0.s && d0.g ? d0 : d0.s ? { s: d0.s, g: FOCUS?.s === d0.s ? FOCUS.g : "" } : { s: FOCUS?.s || "", g: d0.g }; ss.set("lhm-tl-focus", FOCUS); }
    if (P) P.done(); else P = prog();
    await draw("me", text); $(".tlLog").append(P.el);
    busy = true; loadIdx().catch(() => {}); // tải sẵn chỉ mục để tìm cho nhanh
    let found = null;
    if (wantSearch(text)) try { found = await find(text, P); } catch (e) { P.done("lỗi"); draw("sys", e.message || "Không tìm được trong ngân hàng đề.", false); }
    msgs.push({ role: "user", text: text + (found ? `\n[Web đã tìm trong ngân hàng đề và hiện ${found.keep.length} câu]` : "") }); save();
    P.step("Đang hỏi AI", "AI");
    let out = null, err = null;
    try { await needAsk(); out = await window.LHMAsk.ask(system(found && foundText(found)), msgs.slice(-12)); } catch (e) { err = e; }
    if (err || out == null) {
      P.done("lỗi"); busy = false; msgs.pop(); save();
      const why = err ? (err.busy ? "Máy chủ AI đang bận, thử lại sau ít phút nhé." : "Không gọi được AI: " + (err.message || err)) : "Máy này chưa có đường gọi AI. Mở một câu hỏi, bấm 🤖 Hỏi AI rồi nhập 🔑 key Gemini của em, sau đó quay lại đây.";
      draw("sys", why, false); if (found) drawRes(found.keep, found.q, true); draw("sys", P.close(), false); return;
    }
    P.done(); busy = false;
    out = String(out).trim();
    const sug = (/^\s*GỢI Ý:\s*(.+)$/im.exec(out) || [])[1] || "";
    const tim = /\[\[\s*TIM\s*:\s*([^\]]+)\]\]/i.exec(out);
    let reply = out.replace(/^\s*GỢI Ý:.*$/gim, "").replace(/\[\[\s*TIM\s*:[^\]]*\]\]/gi, "").trim();
    // AI muốn tìm (hoặc nói là đã hiện) mà web chưa tìm: tìm ngay bằng lời của người hỏi
    if (!found && (tim || /(đang hiển thị|đang hiện|hiện (ra )?bên dưới|ngay bên dưới|danh sách (các )?câu)/i.test(reply))) {
      try { const t2 = tim ? (tim[1].includes("|") ? tim[1].split("|").slice(1).join(" ") : tim[1]) : ""; found = await find(t2.trim().length > 3 ? text + " " + t2 : text, P); } catch {}
      if (found && !found.keep.length) reply = (tim ? "" : "") + `Mình chưa thấy câu nào đủ giống trong ngân hàng đề. ${L().isAdmin() ? "Thầy" : "Em"} thử nói rõ hơn nội dung hoặc tên bài nhé.`;
      else if (found && !reply) reply = `Mình tìm được ${found.keep.length} câu, ${L().isAdmin() ? "thầy" : "em"} bấm vào câu để mở nhé.`;
    }
    if (!reply) reply = "Mình chưa hiểu ý, hỏi lại giúp mình nhé.";
    msgs.push({ role: "model", text: reply + (sug ? "\nGỢI Ý: " + sug : "") }); save();
    const el = await draw("ai", reply, true, P.summary()), idx = shown.length - 1;
    if (found) drawRes(found.keep, found.q, true);
    chips(sug.replace(/\[\[[^\]]*\]\]/g, "").split("|").map(x => x.trim()).filter(Boolean).slice(0, 3));
    const ft = () => { if (LIVE === ft) LIVE = null; const t = el.querySelector(".tlT"); const v = P.close(); if (t) t.textContent = v; if (shown[idx]) { shown[idx].tm = v; save(); } };
    if ((voice || sayOn()) && $('[data-k="say"]')?.checked) {
      P.step("Đang đọc câu trả lời", "Đọc"); speak(reply, el._spk);
      const cap = Date.now() + 12000 + speech(reply).length * 150; // máy không phát được tiếng thì không chờ mãi
      LIVE = ft; const tick = () => { if (!box || LIVE !== ft) return; if (window.LHMAsk?.busy() && Date.now() < cap) return setTimeout(tick, 250); ft(); after(); };
      setTimeout(tick, 400);
    } else { ft(); after(); }
  }

  window.LHMTroLy = { open, close, search, catalog, system };
  const boot = () => { if (L()?.S?.manifest) fab(); else setTimeout(boot, 400); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
