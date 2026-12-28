/* may.js — "Trên máy": tải bài, đề về để học không cần mạng; thư mục đề cá nhân chỉ nằm trên máy này (không gửi đi đâu).
   Bài tải về: Cache "lhm-tai", khóa là địa chỉ không kèm ?v= (sw.js lấy ra khi mất mạng). Đề cá nhân: IndexedDB "lhm-rieng". */
(() => {
  const TAI = "lhm-tai", APP = "lhm-v3", GOI = "lhm-goi", PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
  let A = null, run = null; // run: lượt tải đang chạy, còn nguyên khi sang trang khác
  const $ = (s, r = document) => r.querySelector(s);
  const uid = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, "0")).join("");
  const abs = u => new URL(u, location.href.split("#")[0]).href;
  const soVN = n => n.toLocaleString("vi", { maximumFractionDigits: 1 }), mb = b => b < 1e5 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${soVN(b / 1e6)} MB`;
  const packs = () => A.store.get(GOI, {}), setPacks = p => A.store.set(GOI, p);

  /* ================= kho đề cá nhân ================= */
  let dbp = null;
  const db = () => dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open("lhm-rieng", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("muc", { keyPath: "id" }); r.result.createObjectStore("tep", { keyPath: "id" }).createIndex("muc", "muc"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(Error("Trình duyệt không cho lưu trên máy (có thể đang ở chế độ ẩn danh).")); };
  });
  const tx = async (st, mode, fn) => { const t = (await db()).transaction(st, mode), r = fn(t); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error?.name === "QuotaExceededError" ? Error("Máy hết chỗ lưu. Xóa bớt bài đã tải rồi thử lại.") : t.error || Error("Không lưu được.")); }); };
  const all = st => tx([st], "readonly", t => t.objectStore(st).getAll()), get = (st, id) => tx([st], "readonly", t => t.objectStore(st).get(id));
  const put = (st, v) => tx([st], "readwrite", t => t.objectStore(st).put(v)), del = (st, id) => tx([st], "readwrite", t => t.objectStore(st).delete(id));
  const delMuc = id => tx(["muc", "tep"], "readwrite", t => { t.objectStore("muc").delete(id); const c = t.objectStore("tep").index("muc").openCursor(IDBKeyRange.only(id)); c.onsuccess = () => { if (c.result) { c.result.delete(); c.result.continue(); } }; });
  const xep = l => l.sort((a, b) => a.ten.localeCompare(b.ten, "vi", { numeric: true }));

  /* ================= tải bài về ================= */
  const nhom = f => `${A.mon(f)}|${A.lop(f)}|${f.kind === "exam" ? "de" : "bai"}`;
  function dsGoi() {
    const m = new Map();
    for (const f of A.files()) { if (f.kind === "kh" || f.group) continue; const k = nhom(f); m.has(k) ? m.get(k).push(f) : m.set(k, [f]); }
    return m;
  }
  const tenGoi = k => { const [s, g, t] = k.split("|"); return `${t === "de" ? "Đề thi" : "Bài học"} ${s}${g ? " " + g.toLowerCase() : ""}`; };
  // hình của một tệp: ảnh chèn và hình TikZ đã dựng sẵn
  async function hinhCua(f, text) {
    const s = LX.stripComments(text), out = new Set();
    for (const m of s.matchAll(/\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}|\\hinh\s*\{([^{}]+)\}/g)) { const u = A.resolveImg(f, (m[1] || m[2]).trim()); if (u && !/^(data|blob):/.test(u)) out.add(u); }
    for (const m of s.matchAll(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g)) { const g = A.S.figs.get(await A.sha1(m[0])); if (g) out.add("fig/" + g); }
    return out;
  }
  async function loi() { // khung trang: đủ để mở lại khi không có mạng
    const c = await caches.open(APP), js = await (await fetch($('script[src*="assets/app.js"]').src)).text();
    const us = new Set(["./", "index.html", "manifest.json", "data/chuong-trinh.json", "data/tuan.json", "app.webmanifest", "assets/icon-192.png"].map(abs));
    for (const e of document.querySelectorAll('script[src],link[rel=stylesheet]')) { const u = e.src || e.href; if (u.startsWith(location.origin)) us.add(u); }
    for (const m of js.matchAll(/(?:assets|vendor)\/[\w./-]+\.js(?:\?v=\d+)?/g)) if (!/admin\.js/.test(m[0])) us.add(abs(m[0]));
    us.add(abs("assets/word.js?v=1"));
    await Promise.all([...us].map(async u => { const r = await fetch(u).catch(() => null); if (r?.ok) await c.put(u, r); }));
    const css = await (await fetch($('link[rel=stylesheet]').href)).text(); // phông chữ khai báo trong CSS
    await Promise.all([...css.matchAll(/url\(["']?([^"')]+\.woff2?)["']?\)/g)].map(async m => { const u = new URL(m[1], $('link[rel=stylesheet]').href).href, r = await fetch(u).catch(() => null); if (r?.ok) await c.put(u, r); }));
  }
  async function lay(c, url, key, j) { // một tệp, thử lại 2 lần
    for (let i = 0; ; i++) {
      if (j.huy) throw Error("HUY");
      try {
        const r = await fetch(url, { signal: j.ac.signal }); if (r.status === 404) return null; if (!r.ok) throw Error("HTTP " + r.status);
        const b = await r.blob(); await c.put(key, new Response(b, { headers: { "Content-Type": r.headers.get("Content-Type") || "", "Content-Length": b.size } })); return b;
      } catch (e) {
        if (j.huy) throw Error("HUY"); if (e.name === "QuotaExceededError") throw Error("Máy hết chỗ lưu. Xóa bớt bài đã tải rồi thử lại.");
        if (i >= 2) throw Error("Mất mạng giữa chừng. Phần đã tải vẫn còn, bấm Tải tiếp khi có mạng."); await new Promise(r => setTimeout(r, 800 * (i + 1)));
      }
    }
  }
  async function song(l, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) await fn(l[i++]); })); }
  async function taiTep(fs, j) { // trả về các địa chỉ đã lưu
    const c = await caches.open(TAI), ver = A.S.manifest.version || 0, urls = new Set(), anh = new Set(); j.tong = fs.length; j.xong = 0; j.byte = 0; j.thieu = 0;
    await song(fs, 6, async f => {
      const u = A.urlOf(f.path), b = await lay(c, u + "?v=" + ver, abs(u), j); j.xong++;
      if (b) { urls.add(abs(u)); j.byte += b.size; for (const x of await hinhCua(f, await b.text())) anh.add(x); } else j.thieu++;
      ve();
    });
    j.tong += anh.size;
    await song([...anh], 8, async x => {
      const k = abs(x), co = await c.match(k); let n = co ? +co.headers.get("Content-Length") || 0 : 0;
      if (!co) { const b = await lay(c, x, k, j); if (b) n = b.size; else { j.thieu++; j.xong++; return ve(); } }
      urls.add(k); j.byte += n; j.xong++; ve();
    });
    return urls;
  }
  const dsKey = k => abs("goi-da-tai/" + encodeURIComponent(k));
  async function taiGoi(k) {
    if (run) return A.toast("Đang tải một gói, chờ xong đã nhé.");
    const fs = dsGoi().get(k); if (!fs) return;
    const j = run = { k, xong: 0, tong: fs.length, byte: 0, ac: new AbortController() }; ve();
    try {
      if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
      const p0 = packs(); p0[k] = { ...(p0[k] || {}), do: true }; setPacks(p0);
      await loi(); const urls = await taiTep(fs, j), c = await caches.open(TAI);
      await c.put(dsKey(k), new Response(JSON.stringify([...urls]), { headers: { "Content-Type": "application/json" } }));
      const p = packs(); p[k] = { v: A.S.manifest.version, t: Date.now(), n: fs.length, b: j.byte }; setPacks(p);
      A.toast(`Đã tải xong ${tenGoi(k)}. Mất mạng vẫn mở được.`);
    } catch (e) { A.toast(e.message === "HUY" ? "Đã dừng tải. Phần đã tải vẫn còn." : e.message); }
    run = null; veLai();
  }
  async function xoaGoi(k) {
    if (!confirm(`Xóa ${tenGoi(k)} khỏi máy? Có mạng thì vẫn học và tải lại được.`)) return;
    const c = await caches.open(TAI), doc = async x => { const r = await c.match(dsKey(x)); return r ? r.json() : []; }, p = packs(), giu = new Set();
    for (const x in p) if (x !== k) for (const u of await doc(x)) giu.add(u);
    for (const t of await all("tep")) if (t.loai === "link") for (const u of t.urls || []) giu.add(u);
    const cua = p[k]?.v ? await doc(k) : [];
    if (cua.length) await Promise.all(cua.filter(u => !giu.has(u)).map(u => c.delete(u)));
    else { // gói tải dở, chưa có danh sách: bỏ các tệp bài của gói và hình cùng thư mục
      const d = new Set((dsGoi().get(k) || []).map(f => abs(A.urlOf(f.path)).replace(/[^/]+$/, "")));
      for (const r of await c.keys()) if (!giu.has(r.url) && [...d].some(x => r.url.startsWith(x))) await c.delete(r);
    }
    await c.delete(dsKey(k)); delete p[k]; setPacks(p); veLai();
  }

  /* ================= giao diện ================= */
  const dangO = () => location.hash.split("?")[0] === "#/may";
  const veLai = () => { if (dangO()) page().catch(e => A.toast(e.message)); };
  let hen = 0; const ve = () => { if (!hen) hen = setTimeout(() => { hen = 0; const el = run && $("#mayRun"); if (el) el.innerHTML = thanh(); }, 150); };
  const thanh = () => `<progress max="${run.tong}" value="${run.xong}"></progress><span>${run.xong.toLocaleString("vi")}/${run.tong.toLocaleString("vi")} tệp · ${mb(run.byte)}</span>`;
  function htmlGoi(uoc) {
    const m = dsGoi(), p = packs(), by = new Map();
    for (const k of m.keys()) { const [s, g] = k.split("|"), h = s + (g ? " · " + g : ""); by.has(h) ? by.get(h).push(k) : by.set(h, [k]); }
    const hs = [...by].sort((a, b) => A.monOrder(a[0].split(" · ")[0], b[0].split(" · ")[0]) || a[0].localeCompare(b[0], "vi", { numeric: true }));
    return hs.map(([h, ks]) => `<div class="mayMon"><h3>${A.esc(h)}</h3>${ks.sort().map(k => {
      const de = k.endsWith("|de"), n = m.get(k).length, x = p[k], chay = run?.k === k, cu = x?.v && x.v !== A.S.manifest.version;
      const st = chay ? `<div id="mayRun" class="mayRun" role="status">${thanh()}</div>` : `<small>${n} ${de ? "đề" : "mục"}${x?.v ? ` · ${mb(x.b)} · tải ngày ${new Date(x.t).toLocaleDateString("vi")}` : uoc?.[k] ? ` · khoảng ${mb(uoc[k])}` : ""}</small>`;
      const nut = chay ? `<button class="btn sm" data-dung>Dừng</button>` : (x?.v && !cu ? `<span class="mayOk">✓ Đã tải</span>` : `<button class="btn sm ${x?.v ? "" : "primary"}" data-tai="${A.esc(k)}">${x?.v ? "Cập nhật" : x?.do ? "Tải tiếp" : "Tải về"}</button>`) + (x ? `<button class="btn sm ghost" data-xoagoi="${A.esc(k)}" aria-label="Xóa ${A.esc(tenGoi(k))} khỏi máy">Xóa</button>` : "");
      return `<div class="mayGoi"><div><b>${de ? "📝 Đề thi" : "📘 Bài học"}</b>${st}</div><div class="row">${nut}</div></div>`; }).join("")}</div>`).join("");
  }
  const ICON = { tex: "📝", docx: "📄", pdf: "📕", anh: "🖼️", txt: "📄", link: "🔗" };
  const LOAI = { tex: "Đề LaTeX, làm được trên máy", docx: "Word", pdf: "PDF", anh: "Ảnh", txt: "Văn bản", link: "Đề, bài trên web" };
  async function page() {
    const p = new URLSearchParams(location.hash.split("?")[1] || ""); A.setNav("may");
    if (p.get("x")) return xem(p.get("x"));
    if (p.get("m")) return muc(p.get("m"));
    const ms = xep(await all("muc")), ts = await all("tep"), dem = id => ts.filter(t => t.muc === id).length;
    const uoc = await fetch("data/goi.json").then(r => r.json()).catch(() => null), es = await navigator.storage?.estimate?.().catch(() => null);
    if (!dangO()) return;
    A.view().innerHTML = `<h1 class="pageT">📥 Trên máy</h1><p class="sub">Tải bài về để học khi không có mạng, và cất đề riêng của mình.</p>
      ${navigator.onLine ? "" : `<p class="mayOff" role="status">Đang không có mạng. Bài đã tải và đề cá nhân vẫn mở được.</p>`}
      <section><h2 class="h2">📁 Đề cá nhân</h2><p class="muted sm">Chỉ lưu trên máy này, không gửi lên web. Gỡ app hoặc xóa dữ liệu trình duyệt là mất, nên nhớ giữ tệp gốc.</p>
        <div class="mayMuc">${ms.map(m => `<a href="#/may?m=${m.id}"><span>📁</span><b>${A.esc(m.ten)}</b><small>${dem(m.id)} tệp</small></a>`).join("")}<button type="button" id="mayMoi"><span>＋</span><b>Tạo thư mục</b></button></div></section>
      <section><h2 class="h2">⬇️ Tải bài về máy</h2><p class="muted sm">Nên dùng Wi-Fi.${es?.usage ? ` Web đang dùng ${mb(es.usage)} trên máy.` : ""} Mở câu hỏi, hình, công thức và chấm bài được khi mất mạng. Hỏi AI, giao đề, thách đấu và xác nhận VIP thì cần mạng.</p>
        <div class="mayDs">${htmlGoi(uoc)}</div></section>
      ${/LHMApp/.test(navigator.userAgent) ? "" : `<section class="mayApp"><h2 class="h2">📲 App Android</h2><p class="muted sm">Cho điện thoại, máy tính bảng Android. Tải tệp về máy Android, mở ra và cho phép cài từ nguồn này. iPhone, iPad thì mở web bằng Safari, chọn Chia sẻ › Thêm vào MH chính.</p><a class="btn" href="app/LopHocThayMinh.apk" download="LopHocThayMinh.apk">⬇️ Tải app Android</a></section>`}`;
    $("#mayMoi").onclick = async () => { const m = await taoMuc(); if (m) location.hash = "#/may?m=" + m.id; };
    A.view().querySelectorAll("[data-tai]").forEach(b => b.onclick = () => { if (!navigator.onLine) return A.toast("Cần có mạng để tải."); taiGoi(b.dataset.tai); veLai(); });
    A.view().querySelectorAll("[data-xoagoi]").forEach(b => b.onclick = () => xoaGoi(b.dataset.xoagoi).catch(e => A.toast(e.message)));
    const d = $("[data-dung]"); if (d) d.onclick = () => { run.huy = true; run.ac.abort(); };
  }
  function hoi(tieu, giaTri = "") { // hộp nhập tên
    return new Promise(ok => {
      const d = document.createElement("dialog"); d.innerHTML = `<form method="dialog"><h3>${A.esc(tieu)}</h3><input maxlength="80" required value="${A.esc(giaTri)}" aria-label="${A.esc(tieu)}"><div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button value="ok" class="btn primary">Lưu</button></div></form>`;
      document.body.append(d); d.onclose = () => { const v = $("input", d).value.trim(); d.remove(); ok(d.returnValue === "ok" && v ? v : null); }; d.showModal(); $("input", d).select();
    });
  }
  async function taoMuc() { const ten = await hoi("Tên thư mục mới"); if (!ten) return null; const m = { id: uid(), ten, t: Date.now() }; await put("muc", m); return m; }
  async function muc(id) {
    const m = await get("muc", id); if (!m) { location.replace("#/may"); return; }
    const ts = xep((await all("tep")).filter(t => t.muc === id)); if (!dangO()) return;
    A.view().innerHTML = `<nav class="crumbs"><a href="#/may">Trên máy</a><i>›</i><span>${A.esc(m.ten)}</span></nav><h1 class="pageT">📁 ${A.esc(m.ten)}</h1>
      <div class="row mayNut"><label class="btn primary">＋ Thêm tệp<input type="file" id="mayTep" multiple accept=".tex,.txt,.docx,.pdf,image/*,application/pdf,application/x-tex,text/*,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label><button class="btn" id="mayDoi">Đổi tên</button><button class="btn" id="mayXoa">Xóa thư mục</button></div>
      <p class="muted sm">Nhận Word (.docx), PDF, ảnh, .tex. Đề .tex theo mẫu ex_test thì làm bài, chấm điểm được; chọn kèm ảnh của đề cùng một lượt.</p>
      <div class="mayTs">${ts.map(t => `<div class="mayT"><a href="${t.loai === "link" ? "#/f/" + t.fid : "#/may?x=" + t.id}"><span>${ICON[t.loai]}</span><span><b>${A.esc(t.ten)}</b><small>${LOAI[t.loai]}${t.blob ? " · " + mb(t.blob.size) : ""}</small></span></a><button class="btn sm ghost" data-sua="${t.id}" aria-label="Đổi tên ${A.esc(t.ten)}">Đổi tên</button><button class="btn sm ghost" data-xt="${t.id}" aria-label="Xóa ${A.esc(t.ten)}">Xóa</button></div>`).join("") || `<p class="muted">Thư mục chưa có tệp. Bấm Thêm tệp, hoặc mở một đề trên web rồi bấm "Cất vào thư mục".</p>`}</div>`;
    $("#mayTep").onchange = async e => { const l = [...e.target.files]; e.target.value = ""; try { await them(id, l); } catch (x) { A.toast(x.message); } veLai(); };
    $("#mayDoi").onclick = async () => { const v = await hoi("Đổi tên thư mục", m.ten); if (v) { await put("muc", { ...m, ten: v }); veLai(); } };
    $("#mayXoa").onclick = async () => { if (confirm(`Xóa thư mục "${m.ten}"${ts.length ? ` cùng ${ts.length} tệp bên trong` : ""}? Không lấy lại được.`)) { await delMuc(id); location.hash = "#/may"; } };
    A.view().querySelectorAll("[data-sua]").forEach(b => b.onclick = async () => { const t = ts.find(x => x.id === b.dataset.sua), v = await hoi("Đổi tên tệp", t.ten); if (v) { await put("tep", { ...t, ten: v }); veLai(); } });
    A.view().querySelectorAll("[data-xt]").forEach(b => b.onclick = async () => { const t = ts.find(x => x.id === b.dataset.xt); if (confirm(`Xóa "${t.ten}" khỏi máy? Không lấy lại được.`)) { await del("tep", t.id); veLai(); } });
  }
  async function them(mucId, l) {
    const duoi = f => (/\.([a-z0-9]+)$/i.exec(f.name) || [])[1]?.toLowerCase() || "", laAnh = f => /^image\//.test(f.type) || /^(png|jpe?g|webp|gif|bmp)$/.test(duoi(f)), dung = new Set(), bo = []; let n = 0;
    const luu = async (f, loai, kem) => { await put("tep", { id: uid(), muc: mucId, ten: f.name.replace(/\.[a-z0-9]+$/i, ""), loai, blob: f.slice(0, f.size, f.type), ...(kem?.length ? { kem } : {}), t: Date.now() }); n++; };
    for (const f of l) if (duoi(f) === "tex") { // ảnh được đề .tex nhắc tới thì cất kèm trong đề
      const goi = [...(await f.text()).matchAll(/\\(?:includegraphics\s*(?:\[[^\]]*\])?|hinh)\s*\{([^{}]+)\}/g)].map(m => m[1].trim().split("/").pop().toLowerCase());
      const kem = l.filter(x => laAnh(x) && goi.some(g => g === x.name.toLowerCase() || g === x.name.toLowerCase().replace(/\.\w+$/, ""))); kem.forEach(x => dung.add(x)); await luu(f, "tex", kem.map(x => ({ ten: x.name, blob: x.slice(0, x.size, x.type) })));
    }
    for (const f of l) { const d = duoi(f); if (d === "tex" || dung.has(f)) continue; if (d === "docx" || d === "pdf" || d === "txt") { await luu(f, d); if (d === "pdf") napPdf().catch(() => {}); } else if (laAnh(f)) await luu(f, "anh"); else bo.push(f.name); }
    A.toast(bo.length ? `Đã thêm ${n} tệp. Không nhận: ${bo.join(", ")}${bo.some(x => /\.doc$/i.test(x)) ? " (Word cũ: lưu lại thành .docx)" : ""}` : `Đã thêm ${n} tệp.`);
  }
  // bộ đọc PDF: lưu sẵn lúc có mạng để sau mở được khi mất mạng
  async function napPdf() { const c = await caches.open(APP); for (const n of ["pdf.min.mjs", "pdf.worker.min.mjs"]) if (!await c.match(PDFJS + n)) { const r = await fetch(PDFJS + n); if (r.ok) await c.put(PDFJS + n, r); } }
  const than = id => location.hash === "#/may?x=" + id;
  async function xem(id) {
    const t = await get("tep", id); if (!t) { location.replace("#/may"); return; }
    if (t.loai === "tex") { location.replace("#/f/r-" + id); return; }
    const m = await get("muc", t.muc); if (!than(id)) return;
    A.view().innerHTML = `<nav class="crumbs"><a href="#/may">Trên máy</a><i>›</i><a href="#/may?m=${t.muc}">${A.esc(m?.ten || "")}</a></nav><h1 class="pageT">${A.esc(t.ten)}</h1><div class="mayXem"><p class="loading">Đang mở…</p></div>`;
    const o = $(".mayXem");
    try {
      if (t.loai === "anh") { const u = URL.createObjectURL(t.blob); o.innerHTML = `<img src="${u}" alt="${A.esc(t.ten)}">`; }
      else if (t.loai === "txt") { o.innerHTML = "<pre></pre>"; o.firstChild.textContent = await t.blob.text(); }
      else if (t.loai === "docx") {
        if (!window.LHMWord) await A.script("assets/word.js?v=1");
        const w = await LHMWord.read(t.blob, "r" + id); for (const g of w.imgs) A.refUrl.set("images/" + g.name, g.url);
        const s = w.text.replace(/<\/?(?:b|gach|do|to)>/g, "").split("\n").filter(x => !/^\[(HẾT )?BẢNG\]$/.test(x.trim())).join("\n\n").replace(/(^|[^\\])%/g, "$1\\%"), ctx = { tikz: [] };
        o.innerHTML = `<div class="prose">${A.rich(s, { id: "r-" + id, path: "ca-nhan/" + id + "/de.tex", kind: "exam", local: 1 }, ctx)}</div>`; A.typeset(o);
        if (w.st.bad || w.st.miss) o.insertAdjacentHTML("afterbegin", `<p class="muted sm">Có ${w.st.bad + w.st.miss} công thức hoặc hình không đọc được từ tệp Word này. Lưu tệp thành PDF rồi thêm vào thì xem được nguyên vẹn.</p>`);
      } else if (t.loai === "pdf") {
        const L = await import(PDFJS + "pdf.min.mjs").catch(() => { throw Error("Lần đầu mở PDF cần có mạng để tải bộ đọc."); }); L.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs"; napPdf().catch(() => {});
        const pdf = await L.getDocument({ data: await t.blob.arrayBuffer() }).promise; if (!than(id)) return; o.innerHTML = "";
        const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); trang(+e.target.dataset.p, e.target); } }, { rootMargin: "800px 0px" });
        const p1 = (await pdf.getPage(1)).getViewport({ scale: 1 });
        const trang = async (n, c) => { const pg = await pdf.getPage(n), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(2400, o.clientWidth * Math.min(3, Math.max(2, devicePixelRatio || 1))) / v0.width }); c.width = v.width; c.height = v.height; c.style.aspectRatio = v.width + "/" + v.height; await pg.render({ canvasContext: c.getContext("2d"), viewport: v }).promise; };
        for (let n = 1; n <= pdf.numPages; n++) { const c = document.createElement("canvas"); c.dataset.p = n; c.setAttribute("role", "img"); c.setAttribute("aria-label", `Trang ${n}/${pdf.numPages}`); c.style.aspectRatio = p1.width + "/" + p1.height; o.append(c); io.observe(c); }
      }
    } catch (e) { if (o.isConnected) o.innerHTML = `<p class="err">${A.esc(e.message)}</p>`; }
  }
  // đề .tex cá nhân: dựng thành một "tệp" như đề trên web để làm bài, chấm điểm
  async function moDe(id) {
    const t = await get("tep", id.slice(2)); if (!t || t.loai !== "tex") return null;
    let s = await t.blob.text(); const b = /\\begin\{document\}([\s\S]*?)(?:\\end\{document\}|$)/.exec(s); if (b) s = b[1];
    const f = { id, path: `ca-nhan/${t.id}/de.tex`, subject: "Đề cá nhân", grade: "", kind: "exam", term: "", chapter: "", lesson: "", title: t.ten, counts: {}, sol: 0, local: s, muc: t.muc };
    for (const n of LX.parseDoc(s)) if (n.t === "q") f.counts[n.q.type] = (f.counts[n.q.type] || 0) + 1;
    if (t.kem) { const u = new Map(t.kem.map(k => [k.ten.toLowerCase(), URL.createObjectURL(k.blob)])); for (const m of s.matchAll(/\\(?:includegraphics\s*(?:\[[^\]]*\])?|hinh)\s*\{([^{}]+)\}/g)) { const r = m[1].trim(), n = r.split("/").pop().toLowerCase(), k = [...u.keys()].find(x => x === n || x.replace(/\.\w+$/, "") === n); if (k) A.S.imgData.set(`ca-nhan/${t.id}/` + r.replace(/^\.\//, ""), u.get(k)); } }
    A.S.byId.set(id, f); return f;
  }
  // nút "Cất vào thư mục" trong một đề, bài trên web: lưu lối tắt và tải luôn bài đó về
  async function cat(f) {
    const ms = xep(await all("muc")), d = document.createElement("dialog");
    d.innerHTML = `<form method="dialog"><h3>📁 Cất vào thư mục</h3><p class="muted sm">Bài được tải về máy, mất mạng vẫn mở được.</p><div class="mayChon">${ms.map(m => `<button class="btn" value="${m.id}">📁 ${A.esc(m.ten)}</button>`).join("")}<button class="btn" value="+">＋ Thư mục mới</button></div><div class="row end"><button class="btn" value="">Đóng</button></div></form>`;
    document.body.append(d); const v = await new Promise(ok => { d.onclose = () => { d.remove(); ok(d.returnValue); }; d.showModal(); }); if (!v) return;
    const m = v === "+" ? await taoMuc() : ms.find(x => x.id === v); if (!m) return;
    if ((await all("tep")).some(t => t.muc === m.id && t.fid === f.id)) return A.toast(`Bài này đã có trong "${m.ten}".`);
    A.toast("Đang tải bài về máy…"); await loi(); const urls = await taiTep([f], { ac: new AbortController() });
    await put("tep", { id: uid(), muc: m.id, ten: f.title, loai: "link", fid: f.id, urls: [...urls], t: Date.now() }); A.toast(`Đã cất vào "${m.ten}".`);
  }
  window.LHMMay = { init: a => { A = a; }, page, moDe, cat, _hinhCua: (f, t) => hinhCua(f, t), _them: them, _all: all };
  addEventListener("online", veLai); addEventListener("offline", veLai);
})();
