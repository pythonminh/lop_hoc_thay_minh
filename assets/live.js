/* Chiếu trực tiếp: ADMIN chiếu từng câu kèm mã QR, học sinh quét là vào đúng đề, đúng câu đang chiếu.
   Có máy chủ (tools/live-worker): tự chuyển câu theo thầy, bật/tắt quyền xem tức thì, bảng điểm.
   Không có máy chủ: mã QR mang sẵn đề, câu và quyền tại lúc quét. */
(() => {
  let A = null; const $ = (s, r = document) => r.querySelector(s), esc = s => A.esc(s);
  const API = () => (window.LHM_LIVE_API || "").replace(/\/$/, ""), SKIP = "~";
  const home = () => location.origin + location.pathname + "#/live/";
  const FLAGS = [["k", "✔ Báo đúng/sai"], ["a", "🔑 Xem đáp án"], ["s", "📖 Xem lời giải"], ["l", "🔒 Khóa trả lời"]];
  const fmt = x => String(Math.round(x * 100) / 100).replace(".", ",");

  /* ---------- chấm ---------- */
  function mark(q, v, f) { // → { ok: đúng/sai/null, p: điểm, m: điểm tối đa }
    const m = q.type === "TN" ? .25 : q.type === "DS" ? 1 : q.type === "TLN" ? (f.subject === "Toán" ? .5 : .25) : 0;
    if (q.type === "TL" || q.answer == null || (q.type === "DS" && q.answer.length !== 4)) return { ok: null, p: 0, m: 0 };
    if (v == null || v === SKIP) return { ok: v == null ? null : false, p: 0, m };
    if (q.type === "TN") { const ok = +v === q.answer; return { ok, p: ok ? m : 0, m }; }
    if (q.type === "DS") { const k = [...v].filter((x, i) => (x === "1") === q.answer[i]).length; return { ok: k === 4, p: A.dsScore(k), m, k }; }
    const ok = !!A.tlnOk(v, q.answer); return { ok, p: ok ? m : 0, m };
  }
  const show = (q, v) => v == null ? "–" : v === SKIP ? "bỏ qua" : q.type === "TN" ? "ABCD"[+v] : q.type === "DS" ? [...v].map(x => x === "1" ? "Đ" : "S").join("") : v;
  const total = (qs, a, f) => { let p = 0, m = 0, ok = 0, n = 0, auto = 0; for (const q of qs) { const r = mark(q, a[q.no], f); p += r.p; m += r.m; if (r.m) auto++; if (a[q.no] !== undefined && r.m) n++; if (r.ok) ok++; } return { p, m, ok, n, auto, s: m ? Math.round(p / m * 100) / 10 : 0 }; };
  const partNo = (qs, i) => qs.slice(0, i + 1).filter(x => x.type === qs[i].type).length;

  /* ---------- kết nối, tự nối lại ---------- */
  function link(path, on, state) {
    let ws, dead = false, wait = 800, ping, timer, heard = 0;
    const again = () => { clearInterval(ping); clearTimeout(timer); if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch {} } wait = 800; go(); };
    // máy vừa mở khóa màn hình hoặc có mạng lại: thử đường nối, im lặng 3 giây thì nối lại ngay
    const wake = () => { if (dead || document.hidden) return; if (!ws || ws.readyState !== 1) return again(); const t = Date.now(), w = ws; try { ws.send("ping"); } catch {} setTimeout(() => { if (!dead && w === ws && heard < t) { state("off"); again(); } }, 3000); };
    const lost = () => { if (!dead) state("off"); };
    document.addEventListener("visibilitychange", wake); addEventListener("online", wake); addEventListener("offline", lost);
    const bye = () => { dead = true; clearInterval(ping); clearTimeout(timer); document.removeEventListener("visibilitychange", wake); removeEventListener("online", wake); removeEventListener("offline", lost); };
    const go = () => {
      ws = new WebSocket(API().replace(/^http/, "ws") + path()); state("wait");
      ws.onopen = () => { wait = 800; state("on"); clearInterval(ping); ping = setInterval(() => { try { ws.send("ping"); } catch {} }, 25000); };
      ws.onmessage = e => { heard = Date.now(); if (e.data !== "pong") on(JSON.parse(e.data)); };
      ws.onclose = e => { clearInterval(ping); if (dead) return; if (e.code >= 4400) { bye(); return state("end", e.code); } state("off"); timer = setTimeout(go, wait + Math.random() * 600); wait = Math.min(wait * 1.7, 10000); };
    };
    go(); return { send: d => { if (ws.readyState !== 1) return false; ws.send(JSON.stringify(d)); return true; }, stop: () => { bye(); ws.close(1000); } };
  }

  /* ---------- vẽ một câu ---------- */
  function drawQ(box, qs, i, f) {
    const q = qs[i], ctx = { tikz: [] }, cl = q.cl ? A.clusterBox(q.clSrc, qs.map((x, j) => x.cl === q.cl ? partNo(qs, j) : 0).filter(Boolean), f, ctx) : "";
    box.innerHTML = cl + A.questionHTML({ ...q, dno: partNo(qs, i) }, f, ctx, "live", String(q.no));
    const c = $(".q", box); c.querySelector(".recQ")?.remove(); A.typeset(box); A.drawFigures(box, ctx); return c;
  }
  function putAnswer(c, q, v) {
    if (v == null || v === SKIP) return;
    if (q.type === "TN") c.querySelectorAll(".opt")[+v]?.classList.add("picked");
    if (q.type === "DS") c.querySelectorAll(".tfrow").forEach((r, i) => { if (v[i] !== "0" && v[i] !== "1") return; r.dataset.v = v[i]; r.querySelector(`[data-v="${v[i]}"]`)?.classList.add("on"); });
    if (q.type === "TLN") { const n = $(".tlnReal", c); n.value = v; A.tlnPaint(n); }
  }
  function solve(c, q, f, st) { // hiện hoặc thu lại đáp án / lời giải theo quyền hiện tại
    const box = $(".solution", c), k = st ? (st.s ? 2 : st.a ? 1 : 0) : 0; if (box.dataset.k === String(k)) return; box.dataset.k = k;
    c.querySelectorAll(".right,.isT,.isF").forEach(x => x.classList.remove("right", "isT", "isF"));
    if (!k) { box.hidden = true; box.innerHTML = ""; return; }
    A.reveal(c, k === 1 ? { ...q, solution: "" } : q, f);
  }

  /* ---------- bảng điểm Excel (.xlsx thật, không phụ thuộc dấu ; hay , của máy) ---------- */
  function scoreSheet(qs, R, f, o) {
    const X = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u001f]/g, " ");
    const col = n => { let t = ""; for (n++; n; n = (n - 1) / 26 | 0) t = String.fromCharCode(65 + (n - 1) % 26) + t; return t; };
    const Q = qs.filter(q => q.type !== "TL"), F = 6, L = F + Q.length, SH = { TN: "TN", DS: "ĐS", TLN: "TLN" };
    const rows = [], put = (h, cells) => rows.push(`<row r="${rows.length + 1}" ht="${h}" customHeight="1">${cells.map(([v, s], i) => { const r = `r="${col(i)}${rows.length + 1}" s="${s}"`; return v === "" || v == null ? `<c ${r}/>` : typeof v === "number" ? `<c ${r}><v>${v}</v></c>` : `<c ${r} t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`; }).join("")}</row>`);
    // kiểu ô: 1 tiêu đề, 2 ghi chú, 3 đầu cột, 4 số giữa, 5 tên, 6 điểm, 7 đúng, 8 sai, 9 đúng một phần, 10 chưa làm/bỏ qua, 11 đáp án, 12 %, 13 nhãn đáp án/%, 14 đã trả lời, câu không chấm
    put(26, [[o.t, 1]]);
    put(18, [[`Phòng ${o.code} · ${new Date().toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })} · ${R.length} em · Xanh: đúng, vàng: đúng một phần, đỏ: sai, –: bỏ qua, ô trống: chưa làm`, 2]]);
    put(22, [["Hạng", 3], ["Họ và tên", 3], ["Điểm", 3], ["Đúng", 3], ["Đã làm", 3], ["Tổng câu", 3], ...Q.map(q => [`${SH[q.type]} ${partNo(qs, qs.indexOf(q))}`, 3])]);
    const key = q => mark(q, SKIP, f).m ? q.type === "TN" ? "ABCD"[q.answer] : q.type === "DS" ? q.answer.map(x => x ? "Đ" : "S").join("") : String(q.answer).replace(/\{,\}/g, ",").replace(/[${}]/g, "") : "";
    put(20, [["", 13], ["Đáp án", 13], ...Array(4).fill(["", 13]), ...Q.map(q => [key(q), 11])]);
    R.forEach(r => put(20, [[R.findIndex(z => Math.abs(z.p - r.p) < 1e-9) + 1, 4], [r.who, 5], [r.s, 6], [r.ok, 4], [r.n, 4], [r.auto, 4],
      ...Q.map(q => { const v = r.a[q.no], m = mark(q, v, f); return v === undefined ? ["", 10] : v === SKIP ? ["–", 10] : [show(q, v), m.ok == null ? 14 : m.ok ? 7 : m.p > 0 ? 9 : 8]; })]));
    const avg = R.length ? Math.round(R.reduce((a, r) => a + r.s, 0) / R.length * 10) / 10 : "";
    put(20, [["", 13], ["Cả lớp: điểm TB, % đúng", 13], [avg, 15], ...Array(3).fill(["", 13]), ...Q.map(q => { const v = R.map(r => r.a[q.no]).filter(x => x !== undefined); return [v.length && mark(q, SKIP, f).m ? v.filter(x => mark(q, x, f).ok).length / v.length : "", 12]; })]);
    const wide = q => q.type === "TLN" ? 8.5 : q.type === "DS" ? 8 : 6.5, W = [7, Math.min(36, Math.max(26, ...R.map(r => r.who.length + 3))), 8, 8, 9, 10, ...Q.map(wide)], end = col(L - 1), N = rows.length;
    const font = (sz, c, b) => `<font>${b ? "<b/>" : ""}<sz val="${sz}"/><color rgb="FF${c}"/><name val="Calibri"/></font>`, fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`;
    const xf = (fo, fi, bo, al, nf = 0) => `<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="${bo}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${al}" vertical="center"/></xf>`;
    const styles = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts><fonts count="9">${font(11, "1F2937")}${font(15, "14365C", 1)}${font(10, "64748B")}${font(11, "FFFFFF", 1)}${font(12, "14365C", 1)}${font(11, "166534", 1)}${font(11, "B42318", 1)}${font(11, "92600A", 1)}${font(11, "14365C", 1)}</fonts><fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill("14365C")}${fill("DCFCE7")}${fill("FEE4E2")}${fill("FEF3C7")}${fill("F1F5F9")}${fill("E0ECFA")}${fill("FFF8DB")}</fills><borders count="2"><border/><border>${["left", "right", "top", "bottom"].map(b => `<${b} style="thin"><color rgb="FFCBD5E1"/></${b}>`).join("")}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="16"><xf xfId="0"/>${xf(1, 0, 0, "left")}${xf(2, 0, 0, "left")}${xf(3, 2, 1, "center")}${xf(0, 0, 1, "center")}${xf(8, 0, 1, "left")}${xf(4, 8, 1, "center", 164)}${xf(5, 3, 1, "center")}${xf(6, 4, 1, "center")}${xf(7, 5, 1, "center")}${xf(2, 6, 1, "center")}${xf(8, 7, 1, "center")}${xf(8, 7, 1, "center", 9)}${xf(8, 7, 1, "left")}${xf(0, 0, 1, "center")}${xf(8, 7, 1, "center", 164)}</cellXfs></styleSheet>`;
    const sheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="3" ySplit="4" topLeftCell="D5" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="D5" sqref="D5"/></sheetView></sheetViews><cols>${W.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows.join("")}</sheetData><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><ignoredErrors><ignoredError sqref="A1:${end}${N}" numberStoredAsText="1"/></ignoredErrors></worksheet>`;
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', te = new TextEncoder(), T = "http://schemas.openxmlformats.org/", D = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    const files = { "[Content_Types].xml": `<Types xmlns="${T}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${D}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${D}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${D}styles+xml"/></Types>`,
      "_rels/.rels": `<Relationships xmlns="${T}package/2006/relationships"><Relationship Id="rId1" Type="${T}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      "xl/workbook.xml": `<workbook xmlns="${T}spreadsheetml/2006/main" xmlns:r="${T}officeDocument/2006/relationships"><sheets><sheet name="Bảng điểm" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'Bảng điểm'!$3:$3</definedName></definedNames></workbook>`,
      "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${T}package/2006/relationships"><Relationship Id="rId1" Type="${T}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${T}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      "xl/worksheets/sheet1.xml": sheet, "xl/styles.xml": styles };
    return new Blob([LHMExport.zip(Object.entries(files).map(([n, x]) => [n, te.encode(H + x)]))], { type: D + "sheet" });
  }

  /* ================= ADMIN: chọn câu rồi chiếu ================= */
  const SAVE = "lhm-live-host", LVN = [["NB", "Nhận biết"], ["TH", "Thông hiểu"], ["VD", "Vận dụng"], ["VDC", "Vận dụng cao"], ["", "Chưa phân mức"]];
  async function start(api, f) {
    A = api; await A.loadQr(); const doc = await A.loadDoc(f), T = ["TN", "DS", "TLN", "TL"].filter(t => doc.qs.some(q => q.type === t)), old = A.store.get(SAVE);
    const d = document.createElement("dialog"); d.className = "examDlg";
    d.innerHTML = `<form method="dialog"><h3>📡 Chiếu trực tiếp cho cả lớp</h3><p class="muted">Học sinh quét mã QR là vào đúng câu đang chiếu, làm bài trên điện thoại.</p>
      <div class="lvT">${T.map(t => `<label class="chk"><input type="checkbox" name="t" value="${t}" checked> ${A.TYPE_NAME[t]} (${doc.qs.filter(q => q.type === t).length})</label>`).join("")}</div>
      <p class="lvH">Mức độ${doc.qs.some(q => q.level) ? "" : ' <small class="muted">(bài này chưa phân mức độ)</small>'}</p><div class="lvT">${LVN.map(([l, t]) => [l, t, doc.qs.filter(q => (q.level || "") === l).length]).filter(x => x[2]).map(([l, t, n]) => `<label class="chk"><input type="checkbox" name="lv" value="${l}" checked> <span>${t} (<span data-lvn="${l}">${n}</span>)</span></label>`).join("")}</div>
      <label>Lấy ngẫu nhiên mấy câu (để trống: lấy hết)<input name="sl" type="number" min="1" max="300" inputmode="numeric" placeholder="VD: 10" autocomplete="off"></label>
      <label>Chỉ lấy các câu số (để trống: lấy hết)<input name="n" placeholder="VD: 1-5, 8" inputmode="text" autocomplete="off"></label>
      <p class="lvCnt" role="status"></p>
      <p class="lvH">Học sinh được phép <small class="muted">(đổi được trong lúc chiếu)</small></p><div class="lvT">${FLAGS.slice(0, 3).map(([k, t]) => `<label class="chk"><input type="checkbox" name="${k}" ${k === "k" ? "checked" : ""}> ${t}</label>`).join("")}</div>
      <div class="lvT"><label class="chk"><input type="radio" name="g" value="" checked> 🎯 Bám câu đang chiếu</label><label class="chk"><input type="radio" name="g" value="1"> 🗺 Tự làm trong cả đề</label></div>
      ${API() && A.liveCan() ? `<label class="chk"><input type="checkbox" name="ann" checked> <span>🔔 Báo trên app, học sinh bấm là vào phòng (khỏi quét mã)${A.liveAuth() ? "" : ' <small class="muted">· máy này sẽ hỏi mật khẩu ADMIN một lần</small>'}</span></label>` : ""}
      ${old && old.f === f.id && old.code && Date.now() - old.at < 8 * 3600e3 ? `<button type="button" class="btn" id="lvBack">↩ Vào lại phòng ${esc(old.code)} đang mở</button>` : ""}
      <div class="row end"><button value="cancel" class="btn">Hủy</button><button type="button" class="btn primary" id="lvGo">Bắt đầu chiếu</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    if ($("#lvBack", d)) $("#lvBack", d).onclick = () => { d.close(); host(f, old.q.map(n => doc.qs[n - 1]).filter(Boolean), old, {}); };
    const pick = () => { // các câu hợp với lựa chọn hiện tại; số câu và thứ tự như trên trang bài tập
      const fd = new FormData($("form", d)), ts = fd.getAll("t"), lv = fd.getAll("lv"), want = new Set();
      for (const m of String(fd.get("n")).matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g)) for (let i = +m[1]; i <= Math.min(+(m[2] || m[1]), doc.qs.length); i++) want.add(i);
      const fit = T.filter(t => ts.includes(t)).flatMap(t => A.byShown(f, doc.qs).filter(q => q.type === t)).filter(q => !want.size || want.has(+A.noOf(f, q)));
      return { fd, fit, qs: fit.filter(q => lv.includes(q.level || "")), k: Math.max(0, Math.floor(+fd.get("sl") || 0)) };
    };
    const count = () => { const { fit, qs, k } = pick(); d.querySelectorAll("[data-lvn]").forEach(e => { e.textContent = fit.filter(q => (q.level || "") === e.dataset.lvn).length; });
      $(".lvCnt", d).innerHTML = qs.length ? `Sẽ chiếu <b>${k ? Math.min(k, qs.length) : qs.length}</b> câu${k && k < qs.length ? `, lấy ngẫu nhiên trong ${qs.length} câu phù hợp` : ""}.` : "⚠️ Không có câu nào phù hợp: hãy chọn thêm mức độ hoặc loại câu."; };
    $("form", d).addEventListener("input", count); count();
    $("form", d).addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); e.target.blur(); } }); // gõ Enter trong ô số không làm đóng hộp
    $("#lvGo", d).onclick = async () => {
      const { fd, qs: all, k } = pick(); let qs = all;
      if (k && k < all.length) { const r = [...all]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } const on = new Set(r.slice(0, k)); qs = all.filter(q => on.has(q)); }
      if (!qs.length) return A.toast("Chưa có câu nào để chiếu."); if (qs.length > 300) return A.toast("Mỗi lần chiếu tối đa 300 câu.");
      const st = { f: f.id, q: qs.map(q => q.no), t: A.defTitle(f), c: 0, k: fd.get("k") ? 1 : 0, a: fd.get("a") ? 1 : 0, s: fd.get("s") ? 1 : 0, l: 0, g: fd.get("g") ? 1 : 0 }, b = $("#lvGo", d); b.disabled = true; b.textContent = "Đang mở phòng…";
      let room = null; if (API()) try { const r = await fetch(API() + "/new", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(st), signal: AbortSignal.timeout(7000) }); if (r.ok) room = await r.json(); } catch (e) { console.warn(e); }
      if (room) { room = { ...room, f: f.id, q: st.q, at: Date.now(), ann: fd.get("ann") ? 1 : 0 }; A.store.set(SAVE, room); }
      d.close(); host(f, qs, room, st);
    };
  }
  function host(f, qs, room, st0) {
    let st = { c: 0, k: 1, a: 0, s: 0, l: 0, e: 0, t: A.defTitle(f), ...st0 }, card, drawn = -1, seeAns = false, seeStat = false, seeWho = false, on = 0, zoom = +A.store.get("lhm-live-zoom", 1.25) || 1.25, net; const P = new Map();
    const o = document.createElement("div"); o.className = "lv";
    o.innerHTML = `<header><b class="lvTi">${esc(st.t)}</b><span class="lvNo"></span><span class="lvOn" ${room ? "" : "hidden"}></span><button type="button" class="btn sm" data-a="z-" title="Chữ nhỏ lại">A−</button><button type="button" class="btn sm" data-a="z+" title="Chữ to lên">A＋</button><button type="button" class="btn sm" data-a="side" title="Ẩn/hiện cột mã QR">▣ QR</button><button type="button" class="btn sm" data-a="x" title="Đóng màn chiếu">✕</button></header>
      <div class="lvM"><div class="lvQ"></div><aside class="lvS"><button type="button" class="lvQr" data-a="big" title="Phóng to mã QR"></button><p class="lvSt">Quét mã để làm bài</p>${room ? `<p class="lvCode">${esc(room.code)}</p>` : '<p class="lvWarn">Chế độ đơn giản: mã QR đổi theo từng câu, điện thoại không tự chuyển câu.</p>'}<div class="lvStat"></div></aside></div>
      <footer><button type="button" class="btn" data-a="prev">◀</button><select aria-label="Chọn câu">${qs.map((q, i) => `<option value="${i}">${A.SEC_NAME[q.type].split(".")[0]} · Câu ${partNo(qs, i)}</option>`).join("")}</select><button type="button" class="btn primary" data-a="next" aria-label="Câu sau"><u>Câu sau</u> ▶</button>
        <span class="lvG"><button type="button" class="chip" data-a="ans" title="Hiện đáp án, lời giải trên màn chiếu">👁 <u>Đáp án</u></button>${room ? '<button type="button" class="chip" data-a="stat" title="Số em chọn từng phương án">📊 <u>Thống kê</u></button><button type="button" class="chip" data-a="who" title="Tên từng em, câu đang xem, số câu đã làm">👥 <u>Theo dõi</u></button>' : ""}<button type="button" class="chip" data-a="read" title="Đọc to đề câu đang chiếu (tốc độ bình thường; bấm 🐢 Đọc chậm khi cần lớp chép)">🔊 <u>Đọc đề</u></button></span>
        <button type="button" class="btn lvSet2" data-a="set" aria-expanded="false" title="Học sinh được xem gì, bám câu hay tự làm, tổng kết">⚙ <u>Học sinh</u> <small class="lvNow"></small></button>
        <div class="lvPop" hidden>${room ? '<p>Học sinh làm câu nào</p><span class="lvG" role="group" aria-label="Học sinh làm câu nào"><button type="button" class="chip" data-g="0" title="Đưa cả lớp về câu đang chiếu và chuyển câu theo thầy">🎯 Bám câu chiếu</button><button type="button" class="chip" data-g="1" title="Mỗi em tự chọn câu trong đề, không bị kéo theo">🗺 Tự làm trong đề</button></span>' : ""}
          <p>Học sinh được phép</p><span class="lvG">${FLAGS.filter(([k]) => room || k !== "l").map(([k, t]) => `<button type="button" class="chip" data-f="${k}">${t}</button>`).join("")}</span>
          ${room ? `${A.liveCan() ? '<button type="button" class="chip" data-a="ann" title="Hiện thanh « Đang chiếu » trên app của học sinh">🔔 Báo trên app</button>' : ""}<button type="button" class="btn" data-a="sum">🏁 Tổng kết</button>` : ""}</div></footer>`;
    document.body.append(o); document.body.classList.add("lvLive"); try { o.requestFullscreen?.().catch(() => {}); } catch {}
    const url = () => room ? home() + room.code : home() + `x-${f.id}-${st.c}-${(st.k ? 1 : 0) + (st.a ? 2 : 0) + (st.s ? 4 : 0)}-${qs.map(q => q.no.toString(36)).join(".")}`;
    const set = p => { Object.assign(st, p); if (room) net.send({ t: "set", p }) || A.toast("Đang mất mạng: sẽ gửi khi nối lại."); paint(); };
    let qrOf = "";
    const paint = () => {
      const q = qs[st.c]; if (drawn !== st.c) { drawn = st.c; seeAns = false; window.LHMDoc?.stop(); card = drawQ($(".lvQ", o), qs, st.c, f); $(".lvQ", o).scrollTop = 0; }
      $(".lvQ", o).style.zoom = zoom; $("select", o).value = st.c; $(".lvNo", o).textContent = `${st.c + 1}/${qs.length}`;
      $('[data-a="prev"]', o).disabled = !st.c; $('[data-a="next"]', o).disabled = st.c === qs.length - 1;
      for (const b of o.querySelectorAll("[data-f]")) { b.classList.toggle("on", !!st[b.dataset.f]); b.setAttribute("aria-pressed", !!st[b.dataset.f]); }
      $('[data-a="ans"]', o).classList.toggle("on", seeAns); $('[data-a="stat"]', o)?.classList.toggle("on", seeStat); $('[data-a="who"]', o)?.classList.toggle("on", seeWho); for (const b of o.querySelectorAll("[data-g]")) { const y = +b.dataset.g === (st.g ? 1 : 0); b.classList.toggle("on", y); b.setAttribute("aria-pressed", y); } solve(card, q, f, seeAns ? { s: 1 } : null);
      o.classList.toggle("mini", seeStat || seeWho); $(".lvNow", o).textContent = (room ? st.g ? "🗺" : "🎯" : "") + [["k", "✔"], ["a", "🔑"], ["s", "📖"], ["l", "🔒"]].filter(([k]) => st[k]).map(x => x[1]).join(""); // mã QR thu nhỏ khi xem thống kê, theo dõi
      const u = url(); if (u !== qrOf) { qrOf = u; $(".lvQr", o).innerHTML = A.qrSvg(u); }
      if (room) stats();
    };
    const stats = () => {
      const q = qs[st.c], vs = [...P.values()].map(p => p.a[q.no]).filter(v => v !== undefined), real = vs.filter(v => v !== SKIP); $(".lvOn", o).textContent = `👥 ${on}`;
      let h = `<p><b>${vs.length}</b>/${P.size} em đã trả lời</p>`;
      if (seeStat && real.length) {
        const bar = (n, c, t) => `<div class="lvB ${c}"><b>${t}</b><span><i style="width:${n / real.length * 100}%"></i></span><em>${n}</em></div>`;
        if (q.type === "TN") h += [0, 1, 2, 3].map(i => bar(real.filter(v => +v === i).length, seeAns && i === q.answer ? "ok" : "", "ABCD"[i])).join("");
        else { const ok = real.filter(v => mark(q, v, f).ok).length; h += bar(ok, "ok", "Đúng") + bar(real.length - ok, "bad", "Chưa"); }
      }
      const here = [...P.values()].filter(p => p.at === st.c).length; if (st.g) h += `<p class="muted sm">${here}/${on} em đang xem câu này</p>`;
      if (seeWho) h += `<div class="lvWho">${[...P.values()].sort((a, b) => A.coll.compare(a.n, b.n)).map(p => { const n = qs.filter(z => p.a[z.no] !== undefined).length; return `<div class="${p.at === undefined ? "out" : ""}"><b>${esc(p.n)}</b><span>${p.at === undefined ? "đã rời" : p.at < 0 ? "…" : p.at === st.c ? "🎯 câu chiếu" : "câu " + (p.at + 1)}</span><em>${n}/${qs.length}</em></div>`; }).join("") || '<p class="muted sm">Chưa có em nào.</p>'}</div>`;
      $(".lvStat", o).innerHTML = h;
    };
    const announce = async (on, say) => { // báo lên app của học sinh; thôi chiếu, kết thúc hoặc đóng màn chiếu thì máy chủ tự gỡ
      const b = $('[data-a="ann"]', o), send = w => fetch(API() + "/live/announce", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: room.code, key: room.key, on, g: [f.subject, f.grade].filter(Boolean).join(" · "), ...w }), signal: AbortSignal.timeout(9000) });
      if (!room) return;
      try {
        let w = A.liveAuth(); if (!w) { await A.liveUnlock(); w = A.liveAuth(); if (!w) throw Error("chưa nhập mật khẩu ADMIN. Bấm ⚙ Học sinh › 🔔 để thử lại."); }
        let q = await send(w), d = await q.json().catch(() => ({}));
        if (q.status === 403 && /^Khóa ADMIN/.test(d.error || "")) { // khóa trên máy này đã cũ: lấy lại khóa đang lưu trên web
          await A.liveUnlock(); const n = A.liveAuth(); if (n?.auth === w.auth) throw Error("khóa VIP đang lưu không còn đúng. Vào Giáo viên › VIP để nhập lại."); if (n) { q = await send(n); d = await q.json().catch(() => ({})); }
        }
        if (!q.ok) throw Error(d.error || "máy chủ chưa nhận"); room.ann = on ? 1 : 0; A.store.set(SAVE, room); if (say) A.toast(on ? "🔔 Đã báo trên app. Học sinh bấm « Vào phòng » là vào." : "Đã gỡ thông báo trên app.");
      } catch (e) { A.toast("Chưa báo được trên app: " + e.message); }
      b?.classList.toggle("on", !!room.ann); b?.setAttribute("aria-pressed", !!room.ann);
    };
    let told = false;
    const summary = () => {
      const auto = qs.filter(q => mark(q, SKIP, f).m), R = [...P.values()].map(p => ({ ...total(qs, p.a, f), who: p.n, a: p.a })).sort((a, b) => b.p - a.p || b.n - a.n || A.coll.compare(a.who, b.who));
      const w = document.createElement("dialog"); w.className = "examDlg lvSum";
      w.innerHTML = `<form method="dialog"><h3>🏁 Tổng kết · ${R.length} em</h3>${R.length ? `<div class="lvTb"><table class="sumT"><tr><th>#</th><th>Tên</th><th>Điểm</th><th>Đúng</th><th>Đã làm</th></tr>${R.map((r, i) => `<tr><td>${["🥇", "🥈", "🥉"][i] || i + 1}</td><td>${esc(r.who)}</td><td><b>${fmt(r.s)}</b></td><td>${r.ok}/${r.auto}</td><td>${r.n}/${r.auto}</td></tr>`).join("")}</table></div>
        <h4>Tỉ lệ đúng từng câu</h4><div class="lvPc">${auto.map(q => { const v = R.map(r => r.a[q.no]).filter(x => x !== undefined), k = v.filter(x => mark(q, x, f).ok).length, pc = v.length ? Math.round(k / v.length * 100) : null; return `<span class="${pc == null ? "" : pc >= 70 ? "ok" : pc >= 40 ? "mid" : "bad"}"><b>${{ TN: "TN", DS: "ĐS", TLN: "TLN" }[q.type]} ${partNo(qs, qs.indexOf(q))}</b>${pc == null ? "–" : pc + "%"}</span>`; }).join("")}</div>` : '<p class="muted">Chưa có em nào vào phòng.</p>'}
        <p class="muted sm">Điểm quy về thang 10 trên toàn bộ câu chấm tự động; câu chưa làm tính 0. Bấm « Kết thúc » thì học sinh hết trả lời được và thấy bảng tổng kết của mình. Phòng tự xóa sau 8 giờ.</p>
        <div class="row end wrap"><button value="cancel" class="btn">Chiếu tiếp</button>${R.length ? '<button type="button" class="btn" id="lvCsv">⬇ Tải bảng điểm Excel</button>' : ""}<button type="button" class="btn primary" id="lvEnd">${st.e ? "Mở lại phòng" : "Kết thúc cho cả lớp"}</button></div></form>`;
      o.append(w); w.showModal(); w.addEventListener("close", () => w.remove());
      if ($("#lvCsv", w)) $("#lvCsv", w).onclick = async e => {
        const b = e.currentTarget; b.disabled = true;
        try { await A.loadExport(); const a = document.createElement("a"); a.href = URL.createObjectURL(scoreSheet(qs, R, f, { t: st.t, code: room.code })); a.download = `bang-diem-${room.code}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
        catch (x) { A.toast("Chưa tải được bảng điểm: " + x.message); } b.disabled = false;
      };
      $("#lvEnd", w).onclick = () => { set({ e: st.e ? 0 : 1 }); w.close(); A.toast(st.e ? "Đã kết thúc. Học sinh đang xem tổng kết." : "Đã mở lại phòng."); };
    };
    const close = () => { if (room && !confirm("Đóng màn chiếu? Phòng vẫn mở, vào lại bằng nút « Chiếu trực tiếp ».")) return; net?.stop(); window.LHMDoc?.stop(); document.removeEventListener("keydown", key); document.body.classList.remove("lvLive"); try { document.fullscreenElement && document.exitFullscreen(); } catch {} o.remove(); };
    const step = n => { const c = st.c + n; if (c >= 0 && c < qs.length) set({ c }); };
    const key = e => { if (e.target.closest?.("input,textarea,select,dialog,.draft") || document.querySelector("dialog[open]")) return; if (["ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); step(1); } if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); } };
    document.addEventListener("keydown", key); $("select", o).onchange = e => { set({ c: +e.target.value }); e.target.blur(); };
    const pop = on => { $(".lvPop", o).hidden = !on; $(".lvSet2", o).setAttribute("aria-expanded", on); };
    o.onclick = e => {
      if (!e.target.closest(".lvPop,.lvSet2,dialog")) pop(false);
      const b = e.target.closest("[data-a],[data-f],[data-g]"); if (!b) return; const a = b.dataset.a;
      if (b.dataset.g) { set({ g: +b.dataset.g }); return A.toast(st.g ? "Học sinh được tự chọn câu trong đề." : "Đã đưa cả lớp về câu đang chiếu."); }
      if (b.dataset.f) return set({ [b.dataset.f]: st[b.dataset.f] ? 0 : 1 });
      if (a === "next") step(1); if (a === "prev") step(-1); if (a === "x") close(); if (a === "ann") announce(!room.ann, true); if (a === "sum") { pop(false); summary(); } if (a === "set") pop($(".lvPop", o).hidden);
      if (a === "read") { const i = st.c, q = qs[i]; A.readQ({ q, btn: b, no: partNo(qs, i), cl: q.cl && qs[i - 1]?.cl !== q.cl ? q.clSrc : "", next: i < qs.length - 1 ? () => { step(1); $('[data-a="read"]', o).click(); } : null }); }
      if (a === "ans") { seeAns = !seeAns; paint(); } if (a === "stat") { seeStat = !seeStat; paint(); } if (a === "who") { seeWho = !seeWho; if (seeWho) o.classList.remove("noS"); paint(); }
      if (a === "side") o.classList.toggle("noS"); if (a === "big") o.classList.toggle("bigQr");
      if (a === "z+" || a === "z-") { zoom = Math.max(.8, Math.min(2.6, zoom + (a === "z+" ? .15 : -.15))); A.store.set("lhm-live-zoom", zoom); paint(); }
    };
    if (room) net = link(() => `/ws/${room.code}?k=${room.key}`, d => {
      if (d.t === "hi") { on = d.on; P.clear(); for (const p of d.all) P.set(p.s, { n: p.n, a: p.a }); st = { ...d.st }; }
      if (d.at) for (const [s, p] of P) p.at = d.at[s];
      if (d.t === "st") st = { ...st, ...d.st }; if (d.t === "on") on = d.on;
      if (d.t === "in") { on = d.on; const p = P.get(d.s); p ? Object.assign(p, { n: d.n, at: p.at ?? -1 }) : P.set(d.s, { n: d.n, a: {}, at: -1 }); }
      if (d.t === "p") { const p = P.get(d.s); if (p) p.at = d.i; }
      if (d.t === "a") { const p = P.get(d.s); if (p) p.a[d.q] = d.v; }
      paint();
    }, (s, c) => { $(".lvOn", o).classList.toggle("off", s !== "on"); if (s === "on" && !told) { told = true; if (room.ann) announce(true, true); } if (s === "end") A.toast(c === 4404 ? "Phòng này đã hết hạn. Hãy mở phòng mới." : "Không vào được phòng này."); });
    paint();
  }

  /* ================= học sinh ================= */
  async function student(api, token) {
    A = api; const V = A.view(), x = /^x-([0-9a-f]{6,12})-(\d+)-(\d)-([0-9a-z.]+)$/.exec(token);
    const fail = t => { V.innerHTML = `<p class="muted">${t} <a href="#/">Về trang chủ</a></p>`; };
    const code = token.toUpperCase(); if (!x && !/^[A-Z0-9]{5}$/.test(code)) return fail("Mã phòng không đúng.");
    if (!x && !API()) return fail("Chưa có máy chủ chiếu trực tiếp.");
    const K = "lhm-live-" + (x ? A.fnv(x[1] + x[4]) : code), me = A.store.get(K) || { s: [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32), n: "", a: {}, at: Date.now() }, save = () => A.store.set(K, me);
    if (!x && !me.n && A.myName()) { me.n = A.myName().slice(0, 40); save(); } // đã đăng nhập: vào thẳng bằng tên tài khoản
    if (!x && !me.n) {
      let nm = A.myName(); try { nm ||= localStorage.getItem("lhm-duel-name") || ""; } catch {}
      V.innerHTML = `<section class="examIntro"><p class="eyebrow">Phòng ${esc(code)}</p><h1>📡 Vào lớp đang chiếu</h1><form class="lvIn"><label>Tên của em<input maxlength="40" required autocomplete="name" value="${esc(nm)}" placeholder="VD: Nguyễn Lan 12A1"></label><button class="btn primary big">Vào làm bài</button></form><p class="muted sm">Thầy thấy tên và câu trả lời của em trong buổi này. Dữ liệu trong phòng tự xóa sau 8 giờ.</p></section>`;
      await new Promise(ok => { $(".lvIn", V).onsubmit = e => { e.preventDefault(); const n = $(".lvIn input", V).value.trim(); if (!n) return; me.n = n; save(); ok(); }; });
    }
    V.innerHTML = '<p class="loading">Đang vào phòng…</p>'; let f, qs, st, at = 0, follow = true, drawn = -1, card, net, busy = false, ended = false, told = -1;
    const sending = new Set(); // câu đã chốt nhưng máy chủ chưa xác nhận
    const load = async () => { f = A.byId(st.f); if (!f) throw Error("Đề này không còn trên hệ thống."); const doc = await A.loadDoc(f); qs = st.q.map(n => doc.qs[n - 1]).filter(Boolean); if (qs.length !== st.q.length) throw Error("Đề vừa được cập nhật. Hãy tải lại trang."); };
    const lay = () => { V.innerHTML = `<div class="lvStu"><div class="lvTop"><b>${esc(st.t || A.defTitle(f))}</b><span class="lvNet" title="Kết nối"></span></div><div class="lvCells"></div><button type="button" class="btn primary lvBackB" hidden>↩ Về câu đang chiếu</button><div class="lvBox"></div><div class="lvAct"></div><div class="lvEndB"></div></div>`; $(".lvBackB", V).onclick = () => { follow = true; at = st.c; draw(); }; drawn = -1; };
    const free = () => !!x || !!st.g, last = () => free() || st.e ? qs.length - 1 : st.x, open = i => free() || st.e || i === st.c; // bám câu chiếu: chỉ mở câu đang chiếu
    const keep = () => { const q = qs[at]; if (me.a[q.no] !== undefined) return; const v = q.type === "DS" ? [...card.querySelectorAll(".tfrow")].map(r => r.dataset.v ?? "-").join("") : read(); (me.d ||= {})[q.no] = v; save(); }; // câu chọn dở chưa chốt
    const lockIn = v => { const q = qs[at]; if (me.a[q.no] !== undefined) return; me.a[q.no] = v; if (me.d) delete me.d[q.no]; if (!x) { sending.add(q.no); net.send({ t: "a", q: q.no, v }); } save(); draw(); };
    const read = () => { const q = qs[at]; if (q.type === "TN") return $(".opt.picked", card)?.dataset.i; if (q.type === "DS") { const a = [...card.querySelectorAll(".tfrow")].map(r => r.dataset.v); return a.every(z => z != null) ? a.join("") : undefined; } if (q.type === "TLN") return $(".tlnReal", card).value.trim().slice(0, 20) || undefined; };
    const draw = () => {
      if (!qs || !$(".lvStu", V)) return; if (!free() && !st.e) follow = true; if (follow) at = Math.min(st.c, qs.length - 1); at = Math.min(at, last());
      if (!x && told !== at && net.send({ t: "p", i: at })) { told = me.i = at; save(); }
      const q = qs[at], v = me.a[q.no], done = v !== undefined, can = !done && !st.l && !st.e && q.type !== "TL";
      if (drawn !== at) { drawn = at; card = drawQ($(".lvBox", V), qs, at, f); putAnswer(card, q, v ?? me.d?.[q.no]);
        card.querySelectorAll(".opt").forEach(b => b.onclick = () => { if (card.dataset.lock) return; card.querySelectorAll(".opt").forEach(z => z.classList.toggle("picked", z === b)); keep(); act(); });
        card.querySelectorAll(".tfrow").forEach(r => r.querySelectorAll("button").forEach(b => b.onclick = () => { if (card.dataset.lock) return; r.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === b)); r.dataset.v = b.dataset.v; keep(); act(); }));
        const n = $(".tlnReal", card); if (n) n.oninput = () => { keep(); act(); }; }
      if (can) delete card.dataset.lock; else card.dataset.lock = 1; card.querySelectorAll(".opt,.tfb button,.short input").forEach(z => z.disabled = !can);
      const r = mark(q, v, f), judge = done && v !== SKIP && r.ok !== null && (st.k || st.a || st.s);
      card.classList.toggle("lvOk", !!judge && r.ok); card.classList.toggle("lvBad", !!judge && !r.ok);
      solve(card, q, f, done || q.type === "TL" ? st : null);
      $(".lvCells", V).innerHTML = qs.map((z, i) => { const w = me.a[z.no], m = mark(z, w, f), j = w !== undefined && w !== SKIP && m.ok !== null && (st.k || st.a || st.s); return `<button type="button" data-i="${i}" ${open(i) ? "" : "disabled"} class="${w === undefined ? "" : j ? m.ok ? "ok" : "bad" : "done"} ${i === at ? "cur" : ""} ${!x && i === st.c ? "now" : ""}" title="${A.TYPE_NAME[z.type]} câu ${partNo(qs, i)}">${i + 1}</button>`; }).join("");
      $(".lvCells .cur", V)?.scrollIntoView({ block: "nearest", inline: "center" });
      $(".lvBackB", V).hidden = !!x || !!st.e || at === st.c; act();
      $(".lvEndB", V).innerHTML = st.e ? sumHTML() : x ? '<button type="button" class="btn" data-e="1">📊 Tổng kết bài của em</button>' : "";
    };
    const act = () => {
      const q = qs[at], v = me.a[q.no], el = $(".lvAct", V), r = mark(q, v, f); let h = "";
      if (v !== undefined) {
        if (v === SKIP) h = '<p class="lvMsg">Em đã bỏ qua câu này để xem đáp án.</p>';
        else if (r.ok === null) h = `<p class="lvMsg">Đã chốt: <b>${esc(show(q, v))}</b>. Câu này chưa có đáp án để chấm.</p>`;
        else if (st.k || st.a || st.s) h = `<p class="lvMsg ${r.ok ? "ok" : "bad"}">${r.ok ? "✅ Chính xác!" : "❌ Chưa đúng."} Em chọn <b>${esc(show(q, v))}</b>${q.type === "DS" ? ` · đúng ${r.k}/4 ý` : ""}</p>`;
        else h = `<p class="lvMsg">🔒 Đã chốt: <b>${esc(show(q, v))}</b>. Chờ thầy công bố.</p>`;
        if (sending.has(q.no)) h += '<p class="muted sm">Đang gửi cho thầy…</p>';
      } else if (q.type === "TL") h = '<p class="muted">Câu tự luận: em làm ra giấy hoặc bảng nháp 🖊.</p>';
      else if (st.e) h = '<p class="lvMsg">Buổi chiếu đã kết thúc.</p>'; else if (st.l) h = '<p class="lvMsg">🔒 Thầy đang khóa trả lời.</p>';
      else h = `<button type="button" class="btn primary big" data-c="1" ${read() === undefined ? "disabled" : ""}>✔ Chốt đáp án</button>${st.a || st.s ? '<button type="button" class="btn" data-c="0">Bỏ qua, xem đáp án</button>' : ""}<p class="muted sm">Chốt rồi không chọn lại được.</p>`;
      if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    };
    const sumHTML = () => { const t = total(qs, me.a, f), row = (n, L) => L.length ? `<p><b>${n}:</b> ${L.map(q => `${A.SEC_NAME[q.type].split(".")[0]} câu ${partNo(qs, qs.indexOf(q))}`).join(" · ")}</p>` : "", G = qs.filter(q => mark(q, SKIP, f).m);
      return `<section class="scoreBox"><p class="eyebrow">Tổng kết</p><div class="score">${fmt(t.s)}<small>/10</small></div><p>Đúng <b>${t.ok}/${t.auto}</b> câu · đã làm ${t.n}/${t.auto}</p><div class="lvWr">${row("❌ Cần xem lại", G.filter(q => me.a[q.no] !== undefined && !mark(q, me.a[q.no], f).ok))}${row("⬜ Chưa làm", G.filter(q => me.a[q.no] === undefined))}</div><a class="btn primary" href="#/f/${f.id}">Luyện lại đề này</a></section>`; };
    V.onclick = e => { if (!V.querySelector(".lvStu")) return; const i = e.target.closest(".lvCells button"), c = e.target.closest("[data-c]");
      if (i) { at = +i.dataset.i; follow = false; draw(); } if (c) { const v = c.dataset.c === "1" ? read() : SKIP; if (v === undefined) return; if (v === SKIP && !confirm("Bỏ qua câu này để xem đáp án? Em sẽ không trả lời câu này được nữa.")) return; lockIn(v); }
      if (e.target.closest("[data-e]")) $(".lvEndB", V).innerHTML = sumHTML(); };
    if (x) { st = { f: x[1], c: +x[2], k: +x[3] & 1, a: +x[3] & 2, s: +x[3] & 4, l: 0, e: 0, q: x[4].split(".").map(n => parseInt(n, 36)), t: "" }; try { await load(); } catch (e) { return fail(esc(e.message)); } at = st.c; follow = false; lay(); $(".lvNet", V).remove(); draw(); return; }
    const here = location.hash, leave = () => { if (location.hash !== here) { net.stop(); removeEventListener("hashchange", leave); } }; addEventListener("hashchange", leave);
    net = link(() => `/ws/${code}?s=${me.s}&n=${encodeURIComponent(me.n)}`, async d => {
      if (d.t === "ok") { sending.delete(d.q); if (d.v == null) { delete me.a[d.q]; A.toast("Câu này đang khóa nên chưa nhận câu trả lời."); } else me.a[d.q] = d.v; save(); drawn = -1; return draw(); }
      if (d.st) { const c = st?.c, g = st?.g; st = d.st; if (g !== undefined && g !== st.g && !st.e) { follow = !st.g; A.toast(st.g ? "🗺 Thầy cho tự làm: em chọn câu bất kì trong đề." : "🎯 Thầy đưa cả lớp về câu đang chiếu."); } else if (c !== undefined && c !== st.c && st.g && st.c !== at) A.toast(`Thầy đang chiếu câu ${st.c + 1}.`); if (c === undefined && st.g) { follow = false; at = me.i ?? st.c; } }
      if (d.t === "hi") { told = -1; st.e ? A.jobDel(K) : A.jobAdd({ k: K, h: "#/live/" + code, t: `${code} · ${st.t || "đang chiếu"}`, live: 1 }); } else if (st.e) A.jobDel(K);
      if (d.t === "hi") { for (const [q, v] of Object.entries(me.a)) if (d.mine[q] === undefined) { sending.add(+q); net.send({ t: "a", q: +q, v }); } Object.assign(me.a, d.mine); save(); }
      if (!qs) { if (busy) return; busy = true; try { await load(); lay(); } catch (e) { net.stop(); return fail(esc(e.message)); } busy = false; }
      if (st.e && !ended) { ended = true; setTimeout(() => $(".lvEndB", V)?.scrollIntoView({ behavior: "smooth" }), 300); } if (!st.e) ended = false;
      draw(); net_("on");
    }, (s, c) => { if (s === "end") A.jobDel(K); if (s === "end") return c === 4404 && !qs ? fail("Phòng này đã đóng hoặc hết hạn.") : c === 4404 ? A.toast("Phòng đã đóng.") : fail(c === 4429 ? "Phòng đã đủ người." : "Không vào được phòng này."); net_(s); });
    function net_(s) { const n = $(".lvNet", V); if (n) { n.className = "lvNet " + s; n.textContent = s !== "on" ? "○ Đang nối lại…" : st?.g ? "● Tự làm trong đề" : "● Đang theo thầy"; } }
  }
  window.LHMLive = { start, student, scoreSheet: (a, ...x) => { A = a; return scoreSheet(...x); } };
})();
