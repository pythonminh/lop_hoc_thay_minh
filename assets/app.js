/* app.js — Lớp Học Thầy Minh: duyệt bài tập, đề ôn thi, làm bài, thi có giờ. */
(() => {
  "use strict";
  const REPO = "pythonminh/lop_hoc_thay_minh", BRANCH = "main";
  const UNLOCK_KEY = "lhm-zalo-unlock-v1";
  const UNLOCK_HASH = "9201789ec050e1a0a1368677ce34bbae75e2beb6dc83bce6184505a3a7cca6e6";
  const TERMS = ["GK1", "HK1", "GK2", "HK2", "VAO10", "THPT"];
  const TERM_NAME = { GK1: "Giữa học kì I", HK1: "Cuối học kì I", GK2: "Giữa học kì II", HK2: "Cuối học kì II", THPT: "Ôn thi THPT QG", VAO10: "Ôn thi vào lớp 10" };
  const TYPE_NAME = { TN: "Trắc nghiệm", DS: "Đúng/Sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
  const LEVEL_NAME = { NB: "Nhận biết", TH: "Thông hiểu", VD: "Vận dụng", VDC: "Vận dụng cao" }, LEVEL_DOTS = { NB: 1, TH: 2, VD: 3, VDC: 4 };
  const KIND_ORDER = { kh: -1, lt: 0, pp: 1, de: 2, dang: 3 };
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const coll = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };
  const view = () => $("#view");
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg;
    // cửa sổ (dialog) mở đè lên mọi thứ: đưa thông báo lên lớp trên cùng để không bị che
    if (t.showPopover) try { t.popover = "manual"; if (t.matches(":popover-open")) t.hidePopover(); t.showPopover(); void t.offsetWidth; } catch {}
    t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600);
  }
  // sao chép: trình duyệt chặn clipboard thì chép kiểu cũ; vẫn không được thì báo lỗi (throw) để nơi gọi tự xử lí
  async function copyText(txt) {
    try { await navigator.clipboard.writeText(txt); return; } catch {}
    const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body, back = document.activeElement, x = document.createElement("textarea");
    x.value = txt; x.readOnly = true; x.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px"; host.append(x);
    let ok = false; try { x.focus({ preventScroll: true }); x.setSelectionRange(0, txt.length); ok = document.execCommand("copy"); } catch {}
    x.remove(); try { back?.focus({ preventScroll: true }); } catch {}
    if (!ok) throw Error("Trình duyệt chặn sao chép.");
  }
  window.LHMCopy = copyText;

  /* ================= dữ liệu ================= */
  const S = { manifest: null, byId: new Map(), imgData: new Map(), images: new Set(), imgByName: new Map(), figs: new Map(), docs: new Map() };
  const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, "0"); };
  const urlOf = p => p.split("/").map(encodeURIComponent).join("/");

  function describe(path) { // giống tools/build.py (bản rút gọn cho tệp chưa có trong manifest)
    const parts = path.split("/"), name = parts[parts.length - 1].replace(/\.tex$/, "");
    const e0 = path; const grp = parts.length > 5 && parts[3] === "Nhóm" ? parts[4] : "";
    if (parts.length > 4 && ["Bài tập", "Đề thi", "Kế hoạch", "Nhóm"].includes(parts[3])) parts.splice(3, 1); // bỏ tầng Loại
    const e = { id: fnv(e0), path, subject: parts[1], grade: parts[2], counts: {}, live: true, ...(grp ? { group: grp } : {}) };
    const t = parts.length > 4 && /^(?:(GK|HK)\s*([12])|(THPT)(?:\s*QG)?|(VAO)\s*10)$/i.exec(parts[3].trim());
    if (t) {
      const term = t[3] ? "THPT" : t[4] ? "VAO10" : (t[1] + t[2]).toUpperCase(); const rest = parts.slice(4, -1);
      if (!/^de\d*$/i.test(name) || !rest.length) rest.push(name.replace(/^de\s*(\d+)$/i, "Đề $1").replace(/^de$/i, "Đề"));
      return Object.assign(e, { kind: "exam", term, chapter: "Đề ôn thi", lesson: TERM_NAME[term], title: rest.join(" · ") || "Đề" });
    }
    e.chapter = parts.length > 4 ? parts[3] : "Khác"; e.lesson = parts.length > 5 ? parts[4] : "";
    if (name === "lt") Object.assign(e, { kind: "lt", title: "Lý thuyết" });
    else if (name === "pp") Object.assign(e, { kind: "pp", title: "Phương pháp" });
    else if (/^dang-/.test(name)) Object.assign(e, { kind: "dang", title: "Dạng: " + name.slice(5).replace(/-/g, " ") });
    else Object.assign(e, { kind: "de", title: /^de\d*$/i.test(name) ? "Bài tập" : /^de-on-\d+$/.test(name) ? "Đề ôn " + name.slice(6) : /^luyen-them(-\d+)?$/.test(name) ? "Luyện thêm" + (name.length > 10 ? " " + name.slice(11) : "") : name.replace(/-/g, " ") });
    return e;
  }

  async function liveTree(ver) { // tệp vừa đưa lên GitHub nhưng manifest chưa cập nhật
    const KEY = "lhm-tree-v2", c0 = store.get(KEY);
    const c = c0 && c0.v === ver ? c0 : null; // manifest đã đổi: bản lưu cũ có thể thiếu đề mới, không dùng
    if (c && Date.now() - c.t < 3 * 60e3) return c.paths;
    try {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`, { signal: ctl.signal, headers: c0?.etag ? { "If-None-Match": c0.etag } : {} });
      clearTimeout(tm);
      if (r.status === 304 && c0) { c0.t = Date.now(); c0.v = ver; store.set(KEY, c0); return c0.paths; }
      if (!r.ok) return c?.paths || null;
      const d = await r.json(); if (d.truncated) return c?.paths || null;
      const paths = d.tree.filter(x => x.type === "blob" && /^ngan-hang\//.test(x.path) && /\.(tex|png|jpe?g|svg|webp|gif)$/i.test(x.path)
        && !/\/(_[^/]*|tikz|html-practice)\//.test(x.path)).map(x => x.path);
      store.set(KEY, { t: Date.now(), v: ver, etag: r.headers.get("ETag"), paths }); return paths;
    } catch { return c?.paths || null; }
  }

  async function loadData() {
    const mt = Math.floor(Date.now() / 60e3);
    // tải song song; cây thư mục GitHub (liveTree) chạy nền, không chặn việc hiện trang
    const [r, cur] = await Promise.all([fetch("manifest.json?t=" + mt, { cache: "no-cache" }), fetch("data/chuong-trinh.json?t=" + mt).then(x => x.json()).catch(() => null)]);
    const m = await r.json(); S.cur = cur; S.manifest = m;
    const add = f => { S.byId.set(f.id, f); }; S.alias = new Map(); // mã tạm (tính theo đường dẫn) → mã chính thức
    for (const f of m.files) { add(f); if (!f.live) S.alias.set(fnv(f.path), f.id); for (const c of f.cu || []) S.alias.set(c, f.id); } // f.cu: mã các bộ cũ đã gom vào đề này
    for (const p of m.images) { S.images.add(p); S.imgByName.set(p.split("/").pop().toLowerCase(), p); }
    for (const f of m.figs || []) S.figs.set(f.slice(0, -4), f);
    S.treeP = liveTree(m.version).then(paths => {
      if (!paths) return;
      const have = new Set(m.files.map(f => f.path)), imgs = new Set(m.images);
      for (const p of paths) {
        if (/\.tex$/.test(p)) { if (!have.has(p) && p.split("/").length >= 4) { const f = describe(p); m.files.push(f); add(f); } }
        else if (!imgs.has(p)) { m.images.push(p); S.images.add(p); S.imgByName.set(p.split("/").pop().toLowerCase(), p); }
      }
      const live = new Set(paths.filter(p => p.endsWith(".tex")));
      if (live.size > 20) { m.files = m.files.filter(f => live.has(f.path)); for (const [id, f] of [...S.byId]) if (f.path && !f.local && !live.has(f.path)) S.byId.delete(id); }
    }).catch(() => {});
  }

  // tệp vừa đưa lên GitHub nhưng web chưa cập nhật xong (1–2 phút): lấy thẳng từ kho; hình cũng vậy, mỗi hình thử một lần
  const rawUrl = p => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${urlOf(p)}`;
  document.addEventListener("error", e => {
    const i = e.target; if (i?.tagName !== "IMG" || i.dataset.raw) return; const k = i.src.indexOf("/ngan-hang/"); if (k < 0 || i.src.startsWith("https://raw.")) return;
    i.dataset.raw = "1"; i.src = `https://raw.githubusercontent.com/${REPO}/${BRANCH}${i.src.slice(k).split("?")[0]}`;
  }, true);

  // chạm/rê vào một đề là tải trước nội dung: bấm vào là mở ngay
  const warm = e => { const a = e.target.closest?.('a[href^="#/f/"]'); if (!a) return; const f = S.byId.get(a.getAttribute("href").slice(4)); if (f && f.kind !== "kh" && !S.docs.has(f.id)) loadDoc(f).catch(() => {}); };
  document.addEventListener("pointerover", warm, { passive: true }); document.addEventListener("touchstart", warm, { passive: true });

  // ---- dạng bài: \dangbt{...} đứng riêng hoặc gắn trong câu, hoặc môi trường dang ----
  const DB = /\\dangbt\s*\{([^{}]*)\}/g;
  const DENV = /\\begin\{dang\}[ \t]*\n?[ \t]*(?:\{([^{}]*)\}|([^\n\\$%{}]{2,90}?)[ \t]*\n)/g;
  const dangTitle = t => t.trim().replace(/[:;]$/, "").replace(/^Dạng\s*\d*\s*[:.\-–]?\s*/i, "");
  function dangsIn(src) { // các tên dạng mở ra trong một đoạn văn bản, theo thứ tự
    const ms = [...src.matchAll(DB)].map(m => [m.index, m[1]]);
    for (const m of src.matchAll(DENV)) { const pre = src.slice(src.lastIndexOf("\n", m.index) + 1, m.index); if (!pre.includes("%") && !(m[2] && /[:;]\s*$/.test(m[2]))) ms.push([m.index, dangTitle(m[1] || m[2] || "")]); }
    return ms.sort((a, b) => a[0] - b[0]).map(m => m[1]);
  }
  function tagDang(nodes) { // q.dg: dạng mà câu thuộc về
    let cur = ""; for (const n of nodes) { if (n.t === "text") for (const t of dangsIn(n.src)) cur = t.trim() || cur; if (n.t === "q") { cur = (n.q.dang || "").trim() || cur; n.q.dg = cur; } }
  }
  // Bài tập: trong mỗi dạng xếp Trắc nghiệm → Đúng sai → Trả lời ngắn → Tự luận; dạng nằm rải rác nhiều chỗ thì gom về một chỗ.
  // Chỉ đổi thứ tự hiện và số câu hiện (q.dno). q.no là mã câu theo tệp gốc, giữ nguyên để link đã giao, bài làm dở, câu đánh dấu không lệch.
  const isBt = f => f.kind === "de" || f.kind === "dang";
  const isOn = f => f.kind === "de" && /^Đề ôn \d+$/.test(f.title || ""); // đề ôn của bài: giữ thứ tự 4 phần như đề thi, không ghi dạng
  const noOf = (f, q) => isBt(f) && q.dno || q.no, byShown = (f, qs) => isBt(f) ? qs.slice().sort((a, b) => a.dno - b.dno) : qs; // số câu hiện trên trang
  const T_ORD = { TN: 0, DS: 1, TLN: 2, TL: 3 }, T_HEAD = /trắc nghiệm|đúng\s*(?:[-–\/]+|hoặc)?\s*sai|trả lời ngắn|tự luận/i;
  function arrangeDang(nodes) {
    const out = []; let seg = [], cur = "";
    const flush = () => {
      if (!seg.some(n => n.t === "q")) { out.push(...seg); seg = []; return; }
      const G = new Map(), heads = new Map(), get = k => { if (!G.has(k)) G.set(k, { front: [], units: [] }); return G.get(k); };
      let wait = [], hs = [], cl = 0;
      seg.forEach(n => {
        if (n.t === "h") { hs.push(n); return; }
        if (n.t === "text") {
          const ds = dangsIn(n.src).map(x => x.trim()).filter(Boolean); if (ds.length) cur = ds[ds.length - 1];
          if (ds.length || !(G.get(cur)?.units.length)) { get(cur).front.push(...wait, n); wait = []; } else wait.push(n);
          return;
        }
        cur = (n.q.dang || "").trim() || cur; const g = get(cur), last = g.units[g.units.length - 1];
        for (const h of hs) if (!heads.has(n.q.type)) heads.set(n.q.type, h); hs = [];
        if (n.q.cl && n.q.cl === cl && last) last.a.push(...wait, n); else g.units.push({ o: T_ORD[n.q.type] ?? 9, a: [...wait, n] }); // đề chùm đi liền một khối
        wait = []; cl = n.q.cl || 0;
      });
      const flat = []; for (const g of G.values()) flat.push(...g.front, ...g.units.sort((a, b) => a.o - b.o).flatMap(u => u.a));
      flat.push(...wait);
      const qs = a => a.filter(n => n.t === "q"), was = qs(seg), now = qs(flat);
      if (was.every((n, i) => n === now[i])) out.push(...seg); // đã đúng thứ tự: giữ nguyên
      else if (G.size > 1) out.push(...flat); // nhiều dạng: tiêu đề phần (Trắc nghiệm, Đúng sai…) không còn đúng chỗ nên bỏ
      else for (const n of flat) { const h = n.t === "q" && heads.get(n.q.type); if (h) { out.push(h); heads.delete(n.q.type); } out.push(n); }
      seg = [];
    };
    for (const n of nodes) { if (n.t === "h" && !T_HEAD.test(n.src)) { flush(); out.push(n); } else seg.push(n); }
    flush(); let d = 0; for (const n of out) if (n.t === "q") n.q.dno = ++d;
    return out;
  }
  // đề ôn: không ghi dạng (dạng và phương pháp chỉ có ở bài tập theo bài, theo dạng)
  function hideDang(nodes) { for (const n of nodes) { if (n.t === "q") n.q.dang = ""; else if (n.t === "text") n.src = n.src.replace(DB, "").replace(DENV, "").replace(/\\(?:begin|end)\{dang\}/g, ""); } }
  async function loadDoc(f) {
    if (S.docs.has(f.id)) return S.docs.get(f.id);
    let text = f.local ?? null; // đề cá nhân: nội dung nằm sẵn trên máy; bản ADMIN vừa lưu: dùng ngay trong ~10 phút chờ GitHub Pages cập nhật
    if (text == null) try { const o = JSON.parse(localStorage.getItem("lhm-ov-" + f.id) || "null"); if (o && Date.now() - o.t < 6e5) text = o.text; else if (o) localStorage.removeItem("lhm-ov-" + f.id); } catch {}
    if (text == null) {
      let r = await fetch(urlOf(f.path) + "?v=" + (S.manifest.version || 0) + (f.live || isAdmin() ? "&l=" + Date.now() : ""), isAdmin() ? { cache: "no-store" } : {});
      if (!r.ok) r = await fetch(rawUrl(f.path) + "?t=" + Date.now()).catch(() => r);
      if (!r.ok) throw Error("Đề này vừa đưa lên, web đang cập nhật. Chờ 1–2 phút rồi tải lại trang.");
      text = await r.text();
      if (f.live && f.kind === "exam") { const h = /\\section\*?\s*\{([^{}]+)\}/.exec(LX.stripComments(text)); if (h) f.title = h[1].trim().replace(/\\&/g, "&"); }
    }
    const displayText = f.kind === "lt" && window.LHMTheoryImages ? await window.LHMTheoryImages.enrich(f, text) : text;
    const nodes = markClusters(LX.parseDoc(displayText));
    numberDoc(nodes, f.kind === "exam"); if (f.kind === "exam") hideDang(nodes); tagDang(nodes); if (isBt(f) && !isOn(f)) arrangeDang(nodes);
    const doc = { text, nodes, qs: nodes.filter(n => n.t === "q").map(n => n.q), exam: f.kind === "exam" };
    S.docs.set(f.id, doc); return doc;
  }

  /* ---------- tệp đã xóa câu trùng: số câu bị dồn lại ---------- */
  // Link đề và câu đánh dấu luôn ghi theo số câu TRƯỚC khi xóa (số bền) nên link, dấu cũ vẫn đúng câu.
  // n: số câu trước khi xóa; o[i]: số bền của câu i+1 bây giờ; d: câu đã xóa → bản giống hệt còn giữ trong tệp
  const RENUM = { "03b4871b": { n: 47, o: [1,2,4,5,7,9,11,13,15,17,19,39], d: {3:39,6:1,8:2,10:39,12:4,14:5,16:1,18:2,20:39,21:4,22:7,23:5,24:1,25:9,26:2,27:39,28:4,29:5,30:1,31:2,32:7,33:39,34:4,35:9,36:5,37:1,38:2,40:4,41:5,42:7,43:9,44:7,45:9,46:7,47:9} }, "8ce1bb00": { n: 109, o: [5,9,11,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,36,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,60,61,62,63,64,65,66,67,68,69,70,71,72,75,76,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,95,96,98,103,104,107,109], d: {58:52,59:53,73:50,77:56,105:90} } };
  const rnOf = f => { const r = f && RENUM[f.id]; return r && countQ(f) !== r.n ? r : null; }; // danh mục còn là bản cũ thì chưa đổi số
  const noBen = (f, no) => { const r = rnOf(f); return r ? r.o[no - 1] ?? r.n + +no - r.o.length : +no; }; // số trong tệp → số bền
  const noNay = (f, no) => { const r = rnOf(f); if (!r) return +no; if (no > r.n) return r.o.length + +no - r.n; return r.o.indexOf(r.d[no] || +no) + 1; }; // số bền → số trong tệp, 0 nếu câu không còn
  const nosNay = (f, a) => [...new Set(a.map(no => noNay(f, no)).filter(Boolean))];
  // bài làm theo số cũ → số mới; câu đã xóa nhường cho bản còn giữ. bỏ: câu không chuyển được (phương án đã xáo theo bộ câu cũ)
  const ansNay = (f, a, drop = () => false) => { const out = {}, own = new Set(); for (const [k, v] of Object.entries(a || {})) { const no = noNay(f, k); if (!no || drop(no)) continue; const me = noBen(f, no) === +k; if (me || !own.has(no) && !(no in out)) out[no] = v; if (me) own.add(no); } return out; };
  // một lần trên mỗi máy: chuyển bài luyện tập và nháp của tệp sang số câu mới
  async function renumLocal(f, doc) {
    const F = "lhm-rn-" + f.id; if (!rnOf(f) || store.get(F)) return; store.set(F, 1);
    const P = "lhm-practice-" + f.id, MIX = "lhm-mix-" + f.id, a = store.get(P);
    if (a) { const mixed = poGet(f).o && store.get(MIX); store.set(P, ansNay(f, a, no => mixed && doc.qs[no - 1]?.type === "TN")); }
    store.del(MIX);
    const pre = "lhm-draft-" + fnv("#/f/" + f.id) + "-", nh = {};
    for (const k of Object.keys(localStorage).filter(k => k.startsWith(pre) && /^\d+$/.test(k.slice(pre.length)))) { nh[k.slice(pre.length)] = { t: localStorage.getItem(k), img: await idb.get(k) }; localStorage.removeItem(k); await idb.del(k); }
    for (const [no, v] of Object.entries(ansNay(f, nh))) { try { localStorage.setItem(pre + no, v.t); if (v.img) await idb.set(pre + no, v.img); } catch {} }
  }

  /* ---------- đề chùm & đánh số theo phần ---------- */
  // "Sử dụng (các) thông tin sau cho Câu 1, câu 2 và Câu 3:" / "Dùng thông tin sau để trả lời câu 4 và 5:" / "... từ câu 1 đến câu 3"
  const CL_RE = /(?:Sử dụng|Dùng)\s+(?:các\s+)?(?:thông tin|dữ kiện|dữ liệu)(?:\s+(?:sau|dưới đây))?(?:\s+để\s+trả\s+lời)?\s+(?:cho\s+)?(?:các\s+)?[Cc]âu\s*([0-9][0-9,;\s–\-]*(?:\s*(?:và|đến|tới)\s*(?:[Cc]âu\s*)?[0-9]+|\s*,?\s*[Cc]âu\s*[0-9]+)*)\s*:?/;
  function clusterCount(ref) {
    const nums = (ref.match(/\d+/g) || []).map(Number);
    if (nums.length === 2 && /đến|tới|–|-/.test(ref)) return Math.max(1, nums[1] - nums[0] + 1);
    return nums.length;
  }
  function markClusters(nodes) {
    const out = []; let id = 0;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const m = n.t === "text" && CL_RE.exec(n.src);
      const cnt = m ? clusterCount(m[1]) : 0;
      if (!m || cnt < 2 || cnt > 10) { out.push(n); continue; }
      // tách phần chữ đứng trước câu dẫn (nếu có) ra thành đoạn thường
      let a = n.src.lastIndexOf("\n", m.index); a = a < 0 ? 0 : a;
      const pre = n.src.slice(0, a), ctxSrc = n.src.slice(a);
      if (pre.trim()) out.push({ t: "text", src: pre });
      const cl = ++id; out.push({ t: "text", src: ctxSrc, cl });
      let k = 0;
      for (let j = i + 1; j < nodes.length && k < cnt; j++) {
        const x = nodes[j]; if (x.t === "h") break; if (x.t !== "q") continue;
        Object.assign(x.q, { cl, clk: k++, clSrc: ctxSrc });
      }
      for (const x of nodes.slice(i + 1)) if (x.t === "q" && x.q.cl === cl) x.q.cln = k;
    }
    return out;
  }
  // Đề: mỗi phần (tiêu đề con hoặc khi đổi loại câu) đánh số lại từ Câu 1. Bài tập: đánh số liên tục.
  function numberDoc(nodes, exam) {
    let d = 0, prev = null;
    for (const n of nodes) {
      if (exam && n.t === "h" && n.level >= 2) { d = 0; prev = null; }
      if (n.t !== "q") continue;
      if (exam && prev && n.q.type !== prev) d = 0;
      n.q.dno = ++d; prev = n.q.type;
    }
    return nodes;
  }
  // "Câu 1, câu 2 và Câu 3" -> theo số câu đang hiển thị
  function clusterLabel(nos) {
    nos = [...nos].sort((a, b) => a - b); if (!nos.length) return "";
    const run = nos.every((x, i) => !i || x === nos[i - 1] + 1);
    if (nos.length === 1) return `Câu ${nos[0]}`;
    if (nos.length === 2) return `Câu ${nos[0]} và Câu ${nos[1]}`;
    return run ? `Câu ${nos[0]} đến Câu ${nos[nos.length - 1]}` : nos.slice(0, -1).map(x => "Câu " + x).join(", ") + " và Câu " + nos[nos.length - 1];
  }
  const clusterSrc = (src, nos) => src.replace(CL_RE, `Sử dụng các thông tin sau cho ${clusterLabel(nos)}:`);
  function clusterBox(src, nos, f, ctx) {
    return `<div class="prose cluster"><span class="clTag">📎 Đề chùm · ${clusterLabel(nos)}</span>${rich(clusterSrc(src, nos), f, ctx)}</div>`;
  }

  const refUrl = new Map(); // ảnh của câu gộp từ nhiều tệp (trang Soạn đề)
  function resolveImg(f, ref) {
    if (refUrl.has(ref)) return refUrl.get(ref);
    const dir = f.path.split("/").slice(0, -1);
    const norm = p => { const out = []; for (const s of p.split("/")) { if (s === "..") out.pop(); else if (s && s !== ".") out.push(s); } return out.join("/"); };
    const base = norm(dir.join("/") + "/" + ref.replace(/^\.\//, ""));
    if (S.imgData.has(base)) return S.imgData.get(base);
    for (const c of [base, base + ".png", base + ".jpg", base + ".jpeg"]) if (S.images.has(c)) return urlOf(c);
    const theoryAsset = window.LHMTheoryImages?.resolve(f, ref); if (theoryAsset) return urlOf(theoryAsset);
    const name = ref.split("/").pop().toLowerCase();
    for (const c of [name, name + ".png", name + ".jpg"]) if (S.imgByName.has(c)) return urlOf(S.imgByName.get(c));
    return null;
  }

  /* ================= vẽ công thức & hình ================= */
  let mjQueue = Promise.resolve();
  // GitHub đôi lúc trả lỗi tạm thời (503) hoặc rớt mạng khi tải MathJax: tự tải lại, tải được thì vẽ bù những chỗ đã bỏ lỡ
  const mjOk = () => !!(window.MathJax && MathJax.typesetPromise), mjLo = new Set();
  { const s0 = document.querySelector('script[src*="mathjax/"]'), cho = [1, 2, 4, 8, 15, 30]; let lan = 0, hen = 0, dang = false;
    const tai = () => { clearTimeout(hen); hen = 0; if (dang || mjOk()) return; dang = true; const s = document.createElement("script"); s.src = s0.src; s.onload = () => { dang = false; xong(); }; s.onerror = () => { dang = false; s.remove(); hong(); }; document.head.append(s); };
    const hong = () => { if (!hen && lan < cho.length) hen = setTimeout(tai, cho[lan++] * 1000); };
    const xong = async () => { for (let i = 0; i < 50 && !mjOk(); i++) await new Promise(r => setTimeout(r, 100)); if (mjOk()) { const l = [...mjLo].filter(e => e.isConnected); mjLo.clear(); l.forEach(lazyTypeset); } };
    if (s0) { s0.addEventListener("load", xong); s0.addEventListener("error", hong); if (window.mjHong) hong(); addEventListener("online", () => { if (lan) { lan = 0; tai(); } }); } }
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); typeset(e.target); }
  }, { rootMargin: "600px 0px" }) : null;
  function typeset(el) {
    mjQueue = mjQueue.then(async () => {
      for (let i = 0; i < 100 && !mjOk(); i++) await new Promise(r => setTimeout(r, 100));
      if (!mjOk()) { mjLo.add(el); return; }
      if (window.MathJax?.typesetPromise && el.isConnected) { try { await MathJax.typesetPromise([el]); } catch (e) { console.warn(e); } optVua(el); }
    });
    return mjQueue;
  }
  // lưới 2×2: công thức rộng hơn ô thì câu đó về một cột
  function optVua(el) {
    for (const o of el.querySelectorAll(".opts:is(.s2,.s2w)")) if ([...o.children].some(b => { const r = b.getBoundingClientRect().right - 4; return r > 0 && [...b.querySelectorAll("mjx-container,img")].some(x => x.getBoundingClientRect().right > r); })) o.classList.remove("s2", "s2w");
  }
  function lazyTypeset(el) { if (io) io.observe(el); else typeset(el); }

  async function sha1(s) {
    const b = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s.replace(/\r\n/g, "\n").trim()));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
  }
  let tikzjax = null;
  function loadTikzJax() {
    if (tikzjax) return tikzjax;
    const CDN = "https://cdn.jsdelivr.net/npm/@rod2ik/tikzjax@1.6.0/dist/";
    window.TikzJaxOptions = { assetBaseUrl: CDN, workerMode: "blob", renderTimeout: 30000,
      tex: { tikzLibraries: ["arrows.meta", "calc", "positioning", "angles", "quotes", "patterns", "intersections", "decorations.pathmorphing", "decorations.markings", "shapes.geometric", "backgrounds"] } };
    tikzjax = new Promise((res, rej) => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CDN + "fonts.min.css"; document.head.append(l);
      const s = document.createElement("script"); s.src = CDN + "tikzjax.min.js"; s.async = true; s.onload = res; s.onerror = rej; document.head.append(s);
    });
    return tikzjax;
  }
  async function drawFigures(root, ctx) {
    for (const fig of root.querySelectorAll("figure.tikz[data-k]")) {
      const src = ctx.tikz[+fig.dataset.k]; fig.removeAttribute("data-k");
      const h = await sha1(src), file = S.figs.get(h);
      if (file) {
        const img = new Image(); img.alt = "Hình vẽ"; img.loading = "lazy"; img.src = "fig/" + file;
        img.onload = () => { const w = file.endsWith(".png") ? img.naturalWidth / 170 * 96 : img.naturalWidth * 1.4; img.style.width = Math.round(w) + "px"; };
        fig.replaceChildren(img); continue;
      }
      fig.innerHTML = '<span class="spin">Đang vẽ hình…</span>';
      loadTikzJax().then(() => {
        // TikZJax chỉ có phông OT1: chữ tiếng Việt có dấu làm TeX lỗi -> bỏ dấu khi vẽ trên trình duyệt
        // (bản dựng sẵn bằng XeLaTeX vẫn giữ nguyên dấu)
        const plainVi = src.replace(/[^\x00-\x7f]/g, ch => ({ "đ": "d", "Đ": "D", "–": "-", "—": "-", "’": "'", "“": '"', "”": '"', "…": "..." }[ch] ?? (ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x00-\x7f]/g, ""))));
        const sc = document.createElement("script"); sc.type = "text/tikz"; sc.textContent = plainVi;
        // nạp thêm gói TeX cho TikZJax: amsmath (\\dfrac, \\text…), amssymb; pgfplots/circuitikz khi hình cần
        const pk = { amsmath: "", amssymb: "" };
        if (/\\begin\{axis\}|\\addplot/.test(src)) pk.pgfplots = "";
        if (/circuitikz|to\s*\[\s*(R|C|L|battery|lamp)/.test(src)) pk.circuitikz = "";
        sc.dataset.texPackages = JSON.stringify(pk);
        fig.replaceChildren(sc);
        // báo rõ khi mã TikZ lỗi thay cho biểu tượng ảnh hỏng
        let n = 0; const tm = setInterval(() => {
          if (fig.querySelector(".tikzjax-broken-wrapper")) { clearInterval(tm); fig.innerHTML = '<span class="missing">[Hình TikZ có lỗi, chưa vẽ được — ADMIN kiểm tra lại mã]</span>'; }
          else if (++n > 90 || fig.querySelector("svg:not(.tikzjax-loader svg)") && !fig.querySelector(".tikzjax-loading")) clearInterval(tm);
        }, 1000);
      }).catch(() => { fig.innerHTML = '<span class="missing">[Không vẽ được hình]</span>'; });
    }
  }
  function rich(src, f, ctx) { return LX.render(String(src || "").replace(/\$\s*\\nguon\s*\{[^}]*\}\s*\$/g, ""), Object.assign(ctx, { resolveImg: r => resolveImg(f, r) })); }

  /* ================= VIP (lời giải) — dùng máy chủ VIP sẵn có ================= */
  const VIP_API = window.LHM_VIP_API || "https://lop-hocthayminh-vip.lienminh102.workers.dev", VIP_SESSION = "lhm-vip-pin-session-v1", VIP_DEVICE = "lhm-vip-device-v1";
  const vipState = { name: "", expires: 0, token: "", group: "", packs: null, trial: false };
  const leaderGroup = () => { try { return JSON.parse(localStorage.getItem("lhm-leader") || "null")?.group?.folder || ""; } catch { return ""; } };
  const seeGroup = f => !f.group || adminSession() || f.group === (vipState.group || leaderGroup()); // nhóm riêng: chỉ ADMIN, trưởng nhóm và học viên nhóm đó
  const ADMIN_SES = "lhm-admin-session";
  const ADMIN_PREVIEW = "lhm-admin-preview";
  const rawAdmin = () => { try { return !!(sessionStorage.getItem(ADMIN_SES) || localStorage.getItem(ADMIN_SES)); } catch { return false; } };
  const pvMode = () => { try { return rawAdmin() ? sessionStorage.getItem(ADMIN_PREVIEW) || "" : ""; } catch { return ""; } }; // "" = ADMIN, "1" = xem như VIP, "2" = xem như khách chưa đăng nhập
  const adminSession = () => rawAdmin() && pvMode() !== "2";
  // ADMIN có thể "xem như học sinh VIP" để làm bài thử: lời giải như VIP, phải chọn đáp án và Kiểm tra như học sinh, không có nút Sửa.
  const previewVip = () => pvMode() === "1";
  const previewGuest = () => pvMode() === "2";
  const isAdmin = () => adminSession() && !previewVip();
  const vip = () => adminSession() || !!leaderGroup() || (!!vipState.name && vipState.expires > Date.now()); // trưởng nhóm xem đủ đáp án như ADMIN, không sửa được
  function setPreview(on) { // on: false = ADMIN, true hoặc "1" = học sinh VIP, "2" = khách chưa đăng nhập
    try { on ? sessionStorage.setItem(ADMIN_PREVIEW, on === "2" ? "2" : "1") : sessionStorage.removeItem(ADMIN_PREVIEW); } catch {}
    syncUnlock(); route(); toast(on === "2" ? "Đang xem như khách chưa đăng nhập. Bấm « ADMIN » để trở về." : on ? "Đang xem như học sinh VIP. Bấm « ADMIN » để trở về." : "Đã quay lại chế độ ADMIN.");
  }
  function adminMenu() {
    const d = document.createElement("dialog"), pv = previewVip() || previewGuest();
    d.innerHTML = `<form method="dialog"><h3>${previewGuest() ? "🙈 Đang xem như khách chưa đăng nhập" : previewVip() ? "👀 Đang xem như học sinh VIP" : "👑 Đang là ADMIN"}</h3>
      <p class="muted">${previewGuest() ? "Thầy thấy trang đúng như người chưa đăng nhập: khóa đáp án, không lời giải, không nút sửa." : previewVip() ? "Thầy đang làm bài như một học viên VIP: phải chọn đáp án và bấm Kiểm tra mới xem được lời giải." : "Chọn góc nhìn để kiểm tra trang như học sinh, rồi quay lại ADMIN bất cứ lúc nào."}</p>
      <div class="col">${pv ? '<button class="btn primary" value="admin">👑 Quay lại chế độ ADMIN</button>' : ""}${!previewVip() ? '<button class="btn' + (pv ? "" : " primary") + '" value="preview">👀 Xem như học sinh VIP</button>' : ""}${!previewGuest() ? '<button class="btn" value="guest">🙈 Xem như khách chưa đăng nhập</button>' : ""}
        <a class="btn" href="#/admin">🤖 Trợ lý AI · ⚙ Trang Giáo viên</a>
        <a class="btn" href="#/doi/admin">⚽ Quản lý trận đấu</a>
        <button class="btn" value="logout">Đăng xuất ADMIN</button><button class="btn ghost" value="cancel">Đóng</button></div></form>`;
    document.body.append(d); d.showModal();
    d.querySelectorAll("a").forEach(a => a.onclick = () => d.close());
    d.addEventListener("close", () => {
      const v = d.returnValue; d.remove();
      if (v === "preview") setPreview(true);
      if (v === "guest") setPreview("2");
      if (v === "admin") setPreview(false);
      if (v === "logout" && confirm("Đăng xuất ADMIN trên máy này?")) { try { sessionStorage.removeItem(ADMIN_SES); localStorage.removeItem(ADMIN_SES); sessionStorage.removeItem(ADMIN_PREVIEW); } catch {} syncUnlock(); route(); }
    });
  }
  /* ---------- Phiên bản trang: số lấy từ app.js?v=… trong index.html nên luôn khớp bản đang chạy ----------
     Mỗi lần cập nhật: tăng ?v= của app.js và thêm một mục vào đầu NEWS. */
  const VER = (/[?&]v=(\d+)/.exec(document.querySelector('script[src*="assets/app.js"]')?.src || "") || [])[1] || "";
  // câu bài tập: thanh "💡 Lời giải" mở, đóng khung lời giải ngay dưới, cùng kiểu khung Gợi ý trả lời ở Lý thuyết
  const solSync = card => { const b = card.querySelector(".sol"), x = card.querySelector(".solution"); if (b && x) b.setAttribute("aria-expanded", !x.hidden); };
  { let dong = []; addEventListener("beforeprint", () => { dong = [...document.querySelectorAll("details.lgT:not([open]):not(.khoa)")]; dong.forEach(d => { d.open = true; }); }); addEventListener("afterprint", () => { dong.forEach(d => { d.open = false; }); dong = []; }); } // in ra giấy thì có đủ lời giải
  // khách chưa đăng nhập: lời giải ở Lý thuyết, Phương pháp, ví dụ mẫu thay bằng lời mời đăng nhập; đăng nhập (không cần gói môn) thì xem được
  function lgKhoa(doc, f) {
    if (vip() || f.local) return;
    for (const d of doc.querySelectorAll("details.lgT")) {
      const sm = d.querySelector("summary"), b = document.createElement("div"); d.classList.add("khoa"); d.open = false;
      b.innerHTML = '<p class="lock"><span>🔒 Đăng nhập để xem <b>lời giải</b>.</span><button type="button" class="btn sm vipb" data-a="vip">⭐ Đăng nhập</button></p>'; d.replaceChildren(sm, b); bindLocks(b);
    }
  }
  /* Loa đọc và ghi âm tạm ở từng khung Lý thuyết, Phương pháp. Gọi trước khi dựng công thức: chữ trong trang còn mã \( … \) nên bộ đọc đề đọc đúng công thức.
     Bản ghi chỉ nằm trong bộ nhớ của trang, không lưu, không gửi đi; rời trang là mất. */
  const GA = { rec: null, on: null, au: null, urls: new Set() }; // rec: lượt đang ghi; on: nút đang phát lại
  function gaDung() { if (GA.au) { GA.au.pause(); GA.au = null; } if (GA.on) { GA.on.textContent = "▶ Nghe lại"; GA.on.classList.remove("on"); GA.on = null; } }
  function gaXoa() { if (GA.rec) { GA.rec.bo = true; GA.rec.dung(); } gaDung(); GA.urls.forEach(u => URL.revokeObjectURL(u)); GA.urls.clear(); }
  addEventListener("hashchange", () => { gaXoa(); if (document.querySelector(".docB") && !document.querySelector(".loaB.on")) window.LHMDoc?.stop(); }); addEventListener("pagehide", gaXoa);
  async function gaGhi(btn, play) {
    if (GA.rec) { const cu = GA.rec; cu.dung(); if (cu.btn === btn) return; }
    if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return toast("Trình duyệt này chưa ghi âm được. Hãy dùng Chrome, Edge hoặc Safari bản mới.");
    window.LHMDoc?.stop(); gaDung(); document.querySelectorAll("audio,video").forEach(m => { if (!m.paused && !m.muted) m.pause(); });
    const r = GA.rec = { btn, bo: false, dung() { this.huy = true; } }; btn.disabled = true; let mic;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { btn.disabled = false; if (GA.rec === r) GA.rec = null; return toast(e.name === "NotAllowedError" ? "Chưa cho phép dùng micro. Bấm vào ổ khóa cạnh địa chỉ web để bật micro." : e.name === "NotFoundError" ? "Máy này không thấy micro." : "Không mở được micro: " + e.message); }
    btn.disabled = false; const tat = () => mic.getTracks().forEach(t => t.stop()); if (r.huy || !btn.isConnected) { tat(); if (GA.rec === r) GA.rec = null; return; }
    const mime = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(m => MediaRecorder.isTypeSupported(m)), ch = []; let rec;
    try { rec = new MediaRecorder(mic, mime ? { mimeType: mime } : {}); } catch (e) { tat(); GA.rec = null; return toast("Không tạo được bộ ghi: " + e.message); }
    const t0 = Date.now(), ve = () => { const s = Math.floor((Date.now() - t0) / 1000); btn.textContent = `⏹ Dừng ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; if (s >= 600) r.dung(); }; // tối đa 10 phút
    btn.classList.add("on"); ve(); const tick = setInterval(ve, 500);
    r.dung = () => { if (rec.state !== "inactive") rec.stop(); }; rec.ondataavailable = e => { if (e.data.size) ch.push(e.data); };
    rec.onstop = () => {
      clearInterval(tick); tat(); btn.classList.remove("on"); btn.textContent = "🎤 Ghi lại"; if (GA.rec === r) GA.rec = null; if (r.bo) return; if (!ch.length) { btn.textContent = "🎤 Ghi âm"; return toast("Chưa ghi được tiếng nào."); }
      if (play._u) { URL.revokeObjectURL(play._u); GA.urls.delete(play._u); } play._u = URL.createObjectURL(new Blob(ch, { type: rec.mimeType || mime || "audio/webm" })); GA.urls.add(play._u); play.hidden = false; if (!GA.rec) gaPhat(play);
    };
    rec.start();
  }
  function gaPhat(b) {
    if (GA.on === b) return gaDung(); gaDung(); window.LHMDoc?.stop(); const a = GA.au = new Audio(b._u); GA.on = b; b.classList.add("on"); b.textContent = "⏸ Dừng nghe";
    a.onended = () => { if (GA.au === a) gaDung(); }; a.play().catch(() => { if (GA.au === a) gaDung(); });
  }
  function loaLT(doc) {
    const HD = "h2,h3,h4,h5,.dangT", KHOI = /^(P|DIV|LI|UL|OL|TR|TABLE|H\d|FIGURE|BLOCKQUOTE|BR|DL|DT|DD|SECTION)$/, sach = s => s.replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, "").replace(/\s+/g, " ").trim();
    // chữ của một phần: danh sách [chữ, <details> chứa nó]; lời giải chỉ đọc khi đang mở
    const gom = (ns, bo) => { // bo: nhãn đã đọc ở tên phần
      const ds = [["", null]]; const them = (t, d) => { const c = ds[ds.length - 1]; if (c[1] === d) c[0] += t; else ds.push([t, d]); };
      const di = (n, d) => { if (n.nodeType === 3) return them(n.data.replace(/(^|[^\\])%/g, "$1\\%"), d); if (n === bo) return; if (n.nodeType !== 1 || n.matches("button,script,style,.ltAll,.khoa,.box-h")) return;
        if (n.matches("svg,img,canvas,figure,.fig,.tikz,[data-tikz]")) return them("\n\nCác em xem hình vẽ.\n\n", d);
        if (n.tagName === "DETAILS") { them("\n\n" + (n.querySelector("summary")?.textContent || "") + ".\n\n", n); [...n.children].filter(x => x.tagName !== "SUMMARY").forEach(x => di(x, n)); return them("\n\n", d); }
        const k = KHOI.test(n.tagName); if (k) them("\n\n", d); n.childNodes.forEach(x => di(x, d)); if (/^T[DH]$/.test(n.tagName)) them("; ", d); if (k) them("\n\n", d); };
      ns.forEach(n => di(n, null)); return ds; };
    let muc = ""; const U = [], mk = (ten, ds, dat) => { if (sach(ds.map(x => x[0]).join("")).length < 12) return; const g = document.createElement("span"); g.className = "loaG";
      g.innerHTML = '<button type="button" class="btn sm loaB" title="Đọc thành tiếng phần này">🔊 Đọc</button><button type="button" class="btn sm ghiB" title="Ghi âm tạm giọng của em rồi nghe lại ngay. Chỉ nằm trên máy này, rời trang là mất">🎤 Ghi âm</button><button type="button" class="btn sm ngheB" title="Nghe lại bản vừa ghi" hidden>▶ Nghe lại</button>';
      const [loa, ghi, nghe] = g.children, u = { loa }; U.push(u); g.onclick = e => e.stopPropagation();
      loa.onclick = () => { if (isAdmin() && !loa.classList.contains("on")) ds.forEach(x => { if (x[1] && !x[1].matches(".khoa")) x[1].open = true; }); // ADMIN: mở và đọc luôn lời giải
        if (GA.rec) GA.rec.dung(); gaDung(); setTimeout(gaDung, 300); const k = U.indexOf(u), sau = U.slice(k + 1).find(x => x.loa.offsetParent);
        readQ({ q: { stem: ds.filter(x => !x[1] || x[1].open).map(x => x[0]).join("\n\n") }, btn: loa, ten: ten || "Phần này", nextTen: "Phần sau", next: sau && (() => { sau.loa.scrollIntoView({ behavior: "smooth", block: "center" }); sau.loa.click(); }) }); };
      ghi.onclick = () => gaGhi(ghi, nghe); nghe.onclick = () => gaPhat(nghe); dat(g); };
    for (const p of doc.children) {
      if (!p.matches(".prose:not(.cluster)")) { const h = p.matches("h1,h2,h3,h4,h5,.dh,.dangH") ? p : p.querySelector("h1,h2,h3,h4"); if (h) muc = sach(h.textContent); continue; }
      let hd = null, le = []; const viec = []; const xong = () => { const h = hd, ns = le; hd = null; le = []; if (ns.length) viec.push([sach(h?.textContent || "") || muc, gom(ns), g => { g.classList.add("le"); if (h) h.after(g); else ns[0].before(g); }]); };
      for (const n of p.childNodes) {
        const vd = n.nodeType !== 1 ? [] : n.matches(".ltV") ? [n] : n.matches(".ltB:is(.b-vidumau,.b-vd)") ? [...n.children].filter(x => x.matches(".ltV")) : [];
        if (vd.length) { xong(); for (const v of vd) { const h = v.querySelector(".ltVh") || [...v.querySelectorAll("b,i,em,strong")].slice(0, 1).find(x => /^\s*(Ví dụ|Bài mẫu)/i.test(x.textContent)); viec.push([sach(h?.textContent || "") || "Ví dụ", gom([...v.childNodes], h), g => { g.classList.add("vd"); v.prepend(g); }]); } } // mỗi ví dụ, bài mẫu một nút riêng
        else if (n.nodeType === 1 && n.matches(".ltB")) { xong(); const h = n.querySelector(":scope>.box-h"); viec.push([sach(h?.textContent || ""), gom([...n.childNodes]), g => h ? h.append(g) : n.prepend(g)]); }
        else if (n.nodeType === 1 && n.matches(HD)) { xong(); hd = n; muc = sach(n.textContent); } else if (n.nodeType === 1 || n.data?.trim()) le.push(n);
      }
      xong(); viec.forEach(v => mk(...v));
    }
  }
  // trang có nhiều lời giải: nút mở hoặc thu gọn tất cả một lượt
  function ltTatCa(doc) {
    const D = () => [...doc.querySelectorAll("details.lgT:not(.khoa)")]; if (D().length < 2) return;
    const r = document.createElement("div"); r.className = "ltAll"; r.innerHTML = '<button type="button" class="btn sm">👁 Hiện tất cả lời giải</button>'; const b = r.firstChild; let on = false;
    b.onclick = () => { on = !on; D().forEach(d => { d.open = on; }); b.textContent = on ? "🙈 Ẩn tất cả lời giải" : "👁 Hiện tất cả lời giải"; }; doc.prepend(r);
  }
  // trang phương pháp: dạng nào có ví dụ chưa ghi số thì đánh số lại Ví dụ 1, 2, 3… theo từng dạng; Thầy đã tự đánh đủ số thì giữ nguyên
  function soVD(doc) {
    const RE = /^\s*Ví dụ(\s*\d+)?(?=\s*(?:[.:(]|$))/i, gs = [[]];
    for (const e of doc.querySelectorAll("h2,h3,h4,.dangT,.ltVh")) {
      if (e.classList.contains("ltVh")) { if (e.closest(".b-vidumau,.b-vd")) gs[gs.length - 1].push(e); }
      else if (e.classList.contains("dangT") || /^\s*Dạng\b/i.test(e.textContent)) gs.push([]);
    }
    for (const g of gs) {
      const ms = g.map(h => RE.exec(h.textContent)); if (g.length < 2 || ms.some(m => !m) || ms.every(m => m[1])) continue;
      g.forEach((h, i) => { h.textContent = `Ví dụ ${i + 1}` + h.textContent.slice(ms[i][0].length); });
    }
  }
  /* Trang lý thuyết, phương pháp: gom mỗi khung (kiến thức, chú ý...), mỗi ví dụ và lời giải thành một khối riêng để dễ đọc */
  function boxLT(prose) {
    const VD = /^\s*(Ví dụ|Bài mẫu)(\s*\d+)?\s*[.:]?/i, LG = /^\s*(Hướng dẫn( giải)?|Gợi ý( trả lời)?|Lời giải|Bài giải|Giải)\s*[.:]?\s*$/i;
    const mk = (cls, at) => { const d = document.createElement("div"); d.className = cls; at.append(d); return d; };
    for (const br of prose.querySelectorAll(":scope>p>br")) { // "Giải." xuống dòng ngay trong đoạn đề: tách thành đoạn riêng
      let x = br.nextSibling; while (x && x.nodeType === 3 && !x.data.trim()) x = x.nextSibling;
      if (!x || !/^[IB]$/.test(x.tagName || "") || !LG.test(x.textContent)) continue;
      const p = br.parentElement, q = document.createElement("p"); while (br.nextSibling) q.append(br.nextSibling); br.remove(); p.after(q);
    }
    const kids = [...prose.childNodes], out = document.createDocumentFragment(); let box = null, vd = null, lg = null;
    for (const n of kids) {
      const el = n.nodeType === 1 ? n : null, first = el && (p1 => p1.tagName === "P" ? [...p1.childNodes].find(x => x.nodeType === 1 || x.textContent.trim()) : p1)(el.classList.contains("cols") && el.querySelector(".col-t>p,.col-t>b") || el);
      const tag = first && first.nodeType === 1 ? first.tagName : "", txt = tag === "B" || tag === "I" ? first.textContent : "";
      if (el && el.classList.contains("box-h")) { box = mk("ltB " + [...el.classList].filter(c => c.startsWith("b-")).join(" "), out); vd = lg = null; box.append(el); continue; }
      if (el && /^H\d$/.test(el.tagName)) vd = lg = null;
      else if (tag === "B" && VD.test(txt)) { lg = null; vd = mk("ltV", box || out); first.classList.add("ltVh"); }
      else if ((tag === "I" || tag === "B") && LG.test(txt)) { lg = mk("ltG", vd || box || out); first.classList.add("ltGh"); }
      (lg || vd || box || out).append(n);
    }
    for (const b of out.querySelectorAll(".ltB:is(.b-vidumau,.b-vd)")) { // ví dụ không ghi nhãn "Ví dụ": vẫn đóng khung, gắn nhãn như các ví dụ khác
      if (b.querySelector(".ltV")) continue; const v = document.createElement("div"), c = [...b.childNodes].filter(x => !x.classList?.contains("box-h")); v.className = "ltV"; v.append(...c); if (!v.textContent.trim() && !v.querySelector("img,figure")) continue; b.append(v);
      if (/^\s*(Ví dụ|Bài mẫu)/i.test(v.textContent)) continue; const n = document.createElement("b"), p = v.querySelector(":scope>p,:scope>.cols>.col-t>p"); n.className = "ltVh"; n.textContent = "Ví dụ."; const k = v.firstElementChild, at = p && !p.previousElementSibling ? p : k?.matches(".cols") && !v.firstChild.data?.trim() ? k.querySelector(".col-t") : v; at.prepend(n, " ");
    }
    prose.append(out);
    for (const b of prose.querySelectorAll(".b-vidumau,.b-vd")) { const hs = [...b.querySelectorAll(".ltVh")].filter(h => /^\s*Ví dụ\s*[.:]?\s*$/i.test(h.textContent)); if (hs.length > 1) hs.forEach((h, i) => { h.textContent = `Ví dụ ${i + 1}.`; }); } // nhiều ví dụ chưa đánh số
    for (const g of prose.querySelectorAll(".ltG")) { // lời giải thu gọn, bấm dòng tiêu đề để mở
      const h = [...g.querySelectorAll(".ltGh")].find(x => !x.closest("summary")); if (!h) continue; const p = h.parentElement, d = document.createElement("details"), sm = document.createElement("summary"), body = document.createElement("div");
      h.textContent = h.textContent.trim().replace(/\s*[.:]$/, "").replace(/^(bài )?giải$/i, "Lời giải"); sm.append(h); if (p !== g && !p.textContent.trim() && !p.childElementCount) p.remove(); body.append(...g.childNodes); d.className = "lgT"; d.append(sm, body); g.append(d);
    }
  }
  // biểu tượng vẽ bằng SVG: nhiều máy thiếu phông nên ⛶, ☰ hiện thành ô vuông
  const IC = (d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, `<svg class="i" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${v}</svg>`])))({ full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', exit: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>' });
  // nút đầu trang: biểu tượng nét mảnh cùng màu chữ thay cho emoji ở đầu nhãn
  const NAVIC = {"📅": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"4\" y=\"5\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M4 10h16M8 3v4M16 3v4\"/></svg>", "🔑": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"8\" cy=\"15\" r=\"4\"/><path d=\"M11 12l9-9M16 7l3 3\"/></svg>", "✓": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12.500l4.500 4.500L19 7.500\"/></svg>", "⭐": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z\"/></svg>", "👑": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 18h16l1-10-5 4-4-7-4 7-5-4z\"/></svg>", "👀": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z\"/><circle cx=\"12\" cy=\"12\" r=\"2.800\"/></svg>", "🙈": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4.500 21c.5-4 3.500-6 7.500-6s7 2 7.500 6\"/></svg>", "🎁": "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10.500 3 8 3.500 8 7 12 7s6.500-3 4-3.500S12 7 12 7z\"/></svg>"}, NAVUSER = "<svg class=\"i\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4.500 21c.5-4 3.500-6 7.500-6s7 2 7.500 6\"/></svg>";
  function navNhan(b, t, ic) { const e = Object.keys(NAVIC).find(k => t.startsWith(k)); b.innerHTML = e ? (ic || NAVIC[e]) + " " + esc(t.slice(e.length).trim()) : esc(t); }
  const NEWS = [
    ["320", "02/01/2027", ["Mỗi ví dụ, bài mẫu có nút 🔊 Đọc và 🎤 Ghi âm riêng", "Giọng đọc AI bắt đầu phát sớm hơn: lời đọc chia thành đoạn ngắn, vừa phát vừa tạo đoạn sau", "ADMIN bấm Đọc ở ví dụ thì lời giải tự mở và được đọc luôn"]],
    ["319", "02/01/2027", ["Lý thuyết và Phương pháp: mỗi khung có nút 🔊 Đọc thành tiếng, đọc cả công thức", "Mỗi khung có thêm nút 🎤 Ghi âm tạm: bấm để ghi, bấm lại để dừng và nghe lại ngay. Bản ghi chỉ nằm trên máy, rời trang là mất"]],
    ["318", "02/01/2027", ["Sổ ghi chú: nút Hoàn tác và Thước đo độ rõ hơn; nút xóa nét vẽ khác hẳn nút Xóa trang", "Trên điện thoại, máy tính bảng dọc, các nút Trang mới, Đổi tên, Quay phim, Tải ảnh, Xóa trang gom vào nút ⋯ để bảng vẽ rộng hơn"]],
    ["317", "02/01/2027", ["Biểu tượng nét mảnh thay cho emoji ở Đấu trường, bài thi có giờ, Sổ ghi chú, bảng vẽ, trang Lý thuyết và các nút còn lại"]],
    ["316", "02/01/2027", ["Nút 💬 Trợ lý không còn đè lên số câu ở trang danh sách bài, danh sách đề; trên điện thoại nút tự ẩn khi cuộn xuống, hiện lại khi cuộn lên", "Tiêu đề trang và các nút trong bài dùng biểu tượng nét mảnh đồng bộ với đầu trang"]],
    ["315", "02/01/2027", ["Nút « Đề ôn thi » hiện số đề mới từ lần xem trước; mở trang Đề ôn thi sẽ thấy danh sách đề mới ở đầu trang", "Nút đang chọn ở đầu trang màu tươi hơn, nút to hơn trên màn hình rộng"]],
    ["314", "02/01/2027", ["Trang bài tập trên máy tính: nút 💬 Trợ lý nằm ngay dưới bảng câu hỏi, không còn bị nút « Câu chưa làm » che", "Cụm nút đầu trang gom vào một thanh, biểu tượng nét mảnh đồng bộ; nút đang chọn nổi màu xanh, Đề ôn thi màu cam"]],
    ["313", "02/01/2027", ["Trang bài tập gọn lại: tên bài và nút làm bài một hàng, lọc câu một hàng; học liệu, công cụ, tuỳ chọn nằm trong « Bộ lọc & Tuỳ chọn ». Phương án ngắn xếp lưới 2×2", "Thanh đầu trang có menu Tiện ích (mã đáp án, QR, cài app, toàn màn hình); trang chủ có thẻ Vào nhanh; trang tạo trận Đấu trường chia hai cột", "Nút nổi không còn che số điện thoại và chân trang; biểu tượng không còn hiện thành ô vuông"]],
    ["312", "02/01/2027", ["Chiếu trực tiếp: ô « Báo trên app » luôn hiện; máy chưa có khóa thì chỉ cần gõ mật khẩu ADMIN một lần ngay lúc chiếu"]],
    ["311", "02/01/2027", ["Khi Thầy chiếu trực tiếp, app của học sinh hiện thanh « Đang chiếu »: bấm « Vào phòng » là vào ngay, khỏi quét mã QR. Học viên đã đăng nhập không phải gõ tên"]],
    ["310", "02/01/2027", ["Chiếu trực tiếp cho cả lớp: chọn được mức độ (nhận biết, thông hiểu, vận dụng, vận dụng cao) và số câu lấy ngẫu nhiên"]],
    ["309", "02/01/2027", ["Toán 10, 11, 12 có mục Tài liệu thêm, nằm ngay sau các chương, gom các bài luyện thêm của từng bài"]],
    ["308", "02/01/2027", ["Toán 12: thêm 144 câu trắc nghiệm có lời giải ở nút Bài tập: Bài 8 (không gian tọa độ, 65 câu), Bài 12 (tích phân hàm ẩn, 9 câu), Bài 14 (mặt phẳng, 25 câu), Bài 15 (đường thẳng, 14 câu), Bài 16 (góc và khoảng cách, 11 câu), Bài 17 (mặt cầu, 20 câu)"]],
    ["307", "02/01/2027", ["Toán 12, Đề ôn thi, Ôn thi THPT QG: thêm 27 đề thi tốt nghiệp THPT từ năm 2017 đến năm 2023 (mã đề 102, 103, 104), mỗi đề 50 câu có hướng dẫn giải", "Vật lí 11: Bài 4 (dao động điều hòa) thêm 53 câu, Bài 25 (năng lượng điện và công suất điện) thêm 39 câu trắc nghiệm có lời giải, mở ở nút Bài tập"]],
    ["306", "02/01/2027", ["Toán 12, Đề ôn thi, Ôn thi THPT QG: thêm 9 đề thi tốt nghiệp THPT chính thức từ năm 2017 đến năm 2023 (mã đề 101), mỗi đề 50 câu có hướng dẫn giải", "Toán 9, Ôn thi vào lớp 10: thêm 5 đề tham khảo TP. Thủ Đức, mỗi đề 8 bài có lời giải và hình vẽ"]],
    ["305", "02/01/2027", ["Vật lí 12: Bài 7, Bài 20, Bài 25 (bài tập cuối các chương I, III, IV) có thêm mục Luyện tập mở rộng, tổng 60 câu có lời giải", "Toán 11, Chương VI: Bài 18 đến Bài 21 về luỹ thừa, lôgarit, hàm số mũ và phương trình mũ có thêm mục Luyện tập mở rộng, tổng 80 câu có lời giải"]],
    ["304", "02/01/2027", ["Toán 10, Chương IV Vectơ: Bài 7 đến Bài 11 và Bài tập cuối chương có thêm mục Luyện tập mở rộng, tổng 120 câu có lời giải", "Vật lí 10: Bài 8, 16, 20, 21, 23, 24, 26, 27, 33, 34 có thêm mục Luyện tập mở rộng, tổng 200 câu có lời giải", "Vật lí 11, Chương III: đổi thứ tự các ý trong câu Đúng/Sai của mục Luyện tập mở rộng"]],
    ["303", "02/01/2027", ["Vật lí 11, Chương III: Bài 16 đến Bài 21 có thêm mục Luyện tập mở rộng, tổng 160 câu có lời giải, mở ở nút Bài tập. Bài mở rộng chung trước đây đã chia về từng bài"]],
    ["302", "02/01/2027", ["Vật lí 11, Chương III: thêm Bài mở rộng về điện tích, điện trường và tụ điện, 40 câu vận dụng có lời giải và trang phương pháp"]],
    ["301", "02/01/2027", ["Vật lí 12, Tài liệu thêm: chuyên đề 9 về chiều lực từ, momen lực từ và từ trường của các dòng điện, 40 câu có lời giải và trang phương pháp"]],
    ["300", "02/01/2027", ["Tài liệu thêm có 4 chuyên đề mới. Vật lí 11: lực điện và điện trường; điện thế và tụ điện; định luật Ohm cho toàn mạch. Vật lí 12: từ trường, lực từ và thanh dẫn chuyển động. Mỗi chuyên đề 40 câu có lời giải và trang phương pháp"]],
    ["299", "02/01/2027", ["Vật lí 11 có mục Tài liệu thêm: 5 chuyên đề (con lắc lò xo, con lắc đơn, dao động tắt dần và cộng hưởng, giao thoa sóng, sóng dừng và sóng âm), mỗi chuyên đề 40 câu có lời giải và trang phương pháp"]],
    ["298", "02/01/2027", ["Vật lí 12, Tài liệu thêm: thêm 6 chuyên đề (máy biến áp và truyền tải điện, máy phát điện, dòng điện xoay chiều, mạch RLC, quang điện, mẫu Bohr), mỗi chuyên đề 40 câu có lời giải và trang phương pháp"]],
    ["297", "02/01/2027", ["Học sinh mới tự tạo tài khoản trải nghiệm miễn phí 3 ngày, xem đủ đáp án và lời giải: bấm ⭐ Đăng nhập › 🎁 Trải nghiệm 3 ngày. Mỗi số điện thoại, mỗi máy một lần"]],
    ["296", "02/01/2027", ["Vật lí 12 có mục Tài liệu thêm: chuyên đề Hạt nhân trong y học, khảo cổ và năng lượng, 5 dạng phương pháp và 40 câu có lời giải"]],
    ["295", "01/01/2027", ["Trang Phương pháp: ví dụ tự đánh số 1, 2, 3… theo từng dạng; bỏ nhãn Ví dụ mẫu bị lặp"]],
    ["294", "01/01/2027", ["Toán 10 học kì II: thêm 13 đề kiểm tra cuối bài (Bài 15 đến Bài 27), 287 câu có lời giải, nằm trong từng bài ở mục Đề ôn"]],
    ["293", "01/01/2027", ["Toán 10 và Toán 11: thêm mỗi lớp 4 đề ôn học kì II (12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn), có lời giải từng câu"]],
    ["292", "01/01/2027", ["Toán 12 Chương V: thêm chuyên đề Tâm tỉ cự và cực trị trong không gian Oxyz, gồm lý thuyết, phương pháp 13 dạng, 156 câu có lời giải và 4 đề ôn"]],
    ["291", "01/01/2027", ["Toán 9: thêm 30 đề ôn thi vào lớp 10 có lời giải"]],
    ["290", "01/01/2027", ["Vật lí 12 Bài 11: bỏ 65 câu trùng ở Luyện thêm và dạng Các thông số trạng thái; bài đang làm, câu đánh dấu và link đề cũ vẫn mở đúng câu"]],
    ["289", "01/01/2027", ["ADMIN: hình xoay ghi được số đo lên cạnh (ví dụ SA = 5, AB = 12), số đi theo cạnh khi xoay và có trong mã TikZ; AI chỉ ghi số đề cho. Bấm vào một đoạn để tự ghi, sửa hoặc xóa số đo"]],
    ["287", "01/01/2027", ["ADMIN: đề ngắn không ghi tên khối (ví dụ SA ⊥ (ABC), giao tuyến của hai mặt phẳng) cũng được AI dựng thành hình xoay được; khai báo sai thì AI tự sửa tới 3 lượt. Hình nào còn là hình phẳng thì ghi rõ lý do và có nút 🔄 Dựng hình xoay được"]],
    ["286", "01/01/2027", ["Đề có hình: chữ và hình chia hai cột cân đối, chữ bắt đầu từ trên; đề ngắn, hình rộng hoặc xem trên điện thoại thì hình xuống dưới, căn giữa. Ví dụ không ghi nhãn cũng có khung và nhãn Ví dụ", "ADMIN: khung sửa mã và 🖼 Hình báo khi hình trong đề tô màu đoạn chỉ có trong lời giải, tránh lộ đáp án"]],
    ["285", "01/01/2027", ["Lời giải ở Lý thuyết, Phương pháp, ví dụ mẫu và Gợi ý trả lời chỉ hiện khi đã đăng nhập; khách chưa đăng nhập thấy lời mời đăng nhập"]],
    ["284", "01/01/2027", ["Ví dụ mẫu viết lời giải bằng lệnh loigiai cũng thu gọn trong khung 💡 Lời giải như các ví dụ khác; ADMIN có nút AI viết lại lời giải ở các ví dụ này"]],
    ["283", "01/01/2027", ["Lời giải ở Lý thuyết, Phương pháp, Bài tập thu gọn cùng kiểu khung Gợi ý trả lời: bấm dòng 💡 Lời giải để mở, bấm lần nữa để đóng"]],
    ["282", "01/01/2027", ["Lời giải ở Lý thuyết, Phương pháp, ví dụ mẫu thu gọn sẵn, bấm Hiện lời giải để mở, Ẩn lời giải để thu lại; có nút mở hoặc ẩn tất cả. Câu bài tập cũng có nút Ẩn, Hiện lời giải"]],
    ["281", "01/01/2027", ["ADMIN: Lý thuyết, Phương pháp, Ví dụ có nút 🖼 Hình: AI vẽ hình TikZ mới tại chỗ đặt con trỏ, vẽ lại ảnh hoặc hình TikZ có sẵn, xoay hình không gian; xem trước, đưa vào khung mã rồi mới lưu", "ADMIN: khung xoay hình cho bấm vào từng đoạn để chọn nét liền, nét đứt hoặc tự động; nét chọn tay được giữ khi xoay tiếp và lưu trong mã TikZ"]],
    ["280", "01/01/2027", ["ADMIN: hình chóp, tứ diện, lăng trụ, hộp do AI vẽ giờ xoay được: kéo để đổi góc nhìn, nét khuất tự tính lại, mã TikZ viết lại theo góc đã chọn; câu đã lưu loại hình này có nút 🔄 Xoay hình; ✏️ Vẽ TikZ (AI) dùng chung quy tắc vẽ với 🖼 Vẽ lại TikZ"]],
    ["279", "01/01/2027", ["ADMIN: câu có ảnh có nút 🖼 Vẽ lại TikZ: AI đọc ảnh và đề rồi vẽ lại bằng TikZ, Thầy so hai hình cạnh nhau, sửa mã nếu cần rồi mới lưu; phần còn lại của câu giữ nguyên"]],
    ["278", "01/01/2027", ["ADMIN › ✨ Soạn loại còn thiếu: AI giải xong mới ghi đáp án, giải lại từng câu, câu lệch thì tự sửa hoặc soạn bù; hiện đủ đáp án, kết quả lời giải và kết quả giải lại; lời giải trình bày từng bước; vẽ được hình TikZ kèm câu, vẽ lại hoặc bỏ hình; loại câu không nêu câu hỏi hoặc có nhiều đáp án đúng; nút 📋 chép mã cả loạt câu đang soạn"]],
    ["277", "01/01/2027", ["ADMIN: khung </> Mã cả dạng có nút ✨ Soạn loại còn thiếu: AI soạn câu mới cho loại dạng đó chưa có, AI giải lại để đối chiếu, Thầy duyệt đáp án từng câu rồi mới đưa vào khung mã"]],
    ["276", "01/01/2027", ["ADMIN: khung </> Mã cả dạng và </> Mã từng câu có nút 🧹 Chuẩn hóa: đưa các câu về đúng mẫu trắc nghiệm, đúng/sai, trả lời ngắn, tự luận, không đổi nội dung và đáp án; dựng lại dòng phân cách, báo câu thiếu đáp án, lời giải hoặc đáp án lệch lời giải; dán thêm câu thì nối vào cuối dạng. Xem trước rồi mới lưu"]],
    ["264", "31/12/2026", ["Điện thoại: thanh điều hướng gọn một hàng, giữ nút Bài Học và Đề ôn thi; các chức năng còn lại trong menu ☰, không che nội dung khi đóng."]],
    ["263", "31/12/2026", ["Đấu trường: ADMIN chọn 2–20 thành viên mỗi đội, 30–120 giây/câu, mốc về đích tự động; bộ lọc trắc nghiệm/đúng sai/trả lời ngắn và mức độ từ ngân hàng, báo đủ câu trước khi tạo phòng."]],
    ["262", "31/12/2026", ["Đấu trường: thêm sút luân lưu 5 vs 5, 5 lượt mỗi đội, mọi cầu thủ làm bài, giữ kín người tính bàn đến kết thúc; ADMIN đặt tên, mở lại báo cáo trận."]],
    ["259", "30/12/2026", ["Hình trên trang lý thuyết hiện lại đúng cỡ: AI hay đổi cỡ hình kiểu 4,1 cm thành dạng số liệu làm web bỏ qua cỡ, nay web đọc được cả hai. Khi dán, Gộp hay Thay mục, cỡ hình tự sửa lại và lấy theo bản cũ của trang."]],
    ["258", "30/12/2026", ["Công thức viết trong cặp ngoặc tròn có hai dấu gạch chéo (kiểu chép từ NotebookLM, ChatGPT, ví dụ F = BIL sin α) nay hiện đúng thành công thức. Khi dán vào trình soạn hoặc bấm Gộp, các công thức này tự đổi về dạng $ … $; công thức hiển thị đổi về dạng ngoặc vuông chuẩn. Dấu xuống dòng trong bảng không bị đụng."]],
    ["257", "30/12/2026", ["ADMIN: trang lý thuyết viết lại được từng mục. Bấm ✏️ Sửa · </> Mã ở mục, mở 📒 Viết lại mục bằng NotebookLM: có prompt riêng cho mục đó, dán câu trả lời rồi Gộp hoặc Thay mục, hình của mục được giữ nguyên, xem trước rồi mới lưu"]],
    ["256", "30/12/2026", ["ADMIN: prompt 📒 NotebookLM rút gọn còn khoảng 1 000 kí tự, dán vừa ô chat; không gửi kèm mã trang nữa (nút 💾 Tải mã trang để thêm làm nguồn khi cần). Hình của trang cũ do nút Gộp giữ lại, đặt vào đúng chỗ ghi (Xem Hình … SGK)"]],
    ["255", "30/12/2026", ["ADMIN: khung Gộp lý thuyết nhận ra khi dán nhầm prompt 📒 (chưa qua NotebookLM) và báo, không đưa vào trang; câu trả lời NotebookLM có lời giải thích kèm khối mã thì chỉ lấy phần mã"]],
    ["254", "30/12/2026", ["ADMIN › Trợ lý soạn đề: nút 📚 Lý thuyết mở khung chọn bài, dán bản NotebookLM rồi Gộp (giữ hình, mục cũ), Gộp bằng AI hoặc Thay hẳn vào trang lý thuyết của bài đó; kết quả mở ở khung sửa để xem trước, bấm 💾 mới lưu"]],
    ["253", "30/12/2026", ["ADMIN: cập nhật lý thuyết từ NotebookLM không còn mất hình. Nút 📒 Prompt NotebookLM gửi kèm mã trang đang có và dặn giữ nguyên mọi ảnh, bảng ảnh, hình TikZ; cách Gộp kiểm tra lại, hình nào thiếu thì đặt vào cuối mục cùng tên, không khớp thì để ở cuối bài và báo số hình; Thay hẳn hỏi lại khi trang đang có hình"]],
    ["252", "30/12/2026", ["ADMIN: khung sửa trang lý thuyết có nút 📥 Dán bản NotebookLM: thay cả bài, hoặc gộp với bản đang có (giữ hình TikZ, ảnh và các mục bản mới không có), hoặc nhờ AI gộp; xem trước rồi mới lưu"]],
    ["251", "30/12/2026", ["Trang lý thuyết: định nghĩa, định luật, kết luận chép từ SGK hiện trong khung vàng như sách; khung Luyện tập, Hoạt động hiện rõ; gợi ý trả lời của hoạt động, luyện tập nằm trong nút 💡 Gợi ý trả lời bấm để mở; công thức đánh số không còn lỗi \\label", "ADMIN: dán hoặc gửi tài liệu lý thuyết vào Trợ lý soạn đề, nút Chuẩn hóa bằng Gemini: AI giữ nguyên các mục, khung hoạt động, luyện tập, em đã học… thay vì biến thành câu hỏi; có nút Dùng nguyên đoạn để đưa thẳng vào bài không qua AI", "ADMIN: trang lý thuyết và khung sửa tệp lt.tex có nút 📒 Prompt NotebookLM, tạo sẵn lệnh soạn lại lý thuyết bài đang mở từ SGK, chép sẵn để dán"]],
    ["250", "30/12/2026", ["Trang luyện đề có khung ⚙ Tuỳ chọn luyện tập (bấm để mở): trộn thứ tự câu hỏi, trộn phương án phần 1, ẩn các câu đã làm đúng, nút Làm lại câu chưa đúng (câu đã đúng vẫn giữ) và Làm lại từ đầu"]],
    ["247", "29/12/2026", ["💬 Trợ lý: nút mở bài trong câu trả lời luôn đúng bài (trước đây có lúc mở nhầm môn), gợi ý câu hỏi tiếp không còn hiện mã lạ"]],
    ["246", "29/12/2026", ["💬 Trợ lý: hỏi tìm câu (\"cho tôi các câu về…\", \"có đề nào về…\") thì web tự tìm trong ngân hàng đề và hiện danh sách bấm được ngay dưới câu trả lời; không tìm thấy thì nói rõ", "💬 Trợ lý hiện từng bước đang làm (nghe, tìm trong ngân hàng đề, hỏi AI, đọc) kèm đồng hồ chạy, xong ghi số giây mỗi bước"]],
    ["245", "29/12/2026", ["Nút 💬 Trợ lý ở góc dưới bên phải mọi trang: hỏi bằng giọng nói tiếng Việt hoặc gõ. Trợ lý biết web có môn nào, lớp nào, mấy chương, mấy bài, giải thích khái niệm và tìm câu tương tự trong ngân hàng đề, bấm vào là mở đúng câu"]],
    ["244", "29/12/2026", ["Ghi hình: nhãn Câu, loại câu, mức độ không còn bị gãy dòng, tràn chữ hay mất số câu"]],
    ["243", "29/12/2026", ["Nút trên đầu mỗi câu (🔊 Đọc đề, 🤖 Hỏi AI, 🖊 Nháp, ⏺ Ghi, 🔖 Đánh dấu) chỉ còn biểu tượng, gọn một hàng; đưa chuột vào nút để xem tên"]],
    ["242", "29/12/2026", ["Thanh công cụ Nháp gọn lại một hàng: nút chỉ còn biểu tượng (◀ ▶ qua câu, ⛶, ✕), không xuống dòng tốn chỗ; màn hình hẹp thì lăn chuột trên thanh để xem các nút còn lại"]],
    ["240", "29/12/2026", ["Khung 🖊 Nháp có nút ◀ Câu trước / Câu sau ▶ (hoặc Alt+← / Alt+→): qua câu khác mà bảng nháp vẫn mở, mỗi câu giữ trang nháp riêng"]],
    ["238", "29/12/2026", ["Nút 🔊 Đọc đề đọc ở tốc độ bình thường, liền mạch; khi cần cả lớp chép thì bấm 🐢 Đọc chậm trên thanh đọc (máy nhớ lựa chọn)"]],
    ["237", "29/12/2026", ["ADMIN có mục 📊 Đề được làm nhiều nhất: số lượt làm, số học sinh, lần gần nhất của từng đề, lọc theo 24 giờ, 7 ngày, 30 ngày, tất cả và theo môn, khối"]],
    ["236", "28/12/2026", ["Trang đề và bài tập: tiêu đề Phần I, II, III, IV (Trắc nghiệm, Đúng sai, Trả lời ngắn, Tự luận) thành dải màu to, mỗi phần một màu, dễ thấy hơn"]],
    ["235", "28/12/2026", ["Vật lí 12 Chương III, IV: bỏ mục Theo dạng vì chỉ là bản chép lại câu của Đề ôn và Luyện thêm; luyện theo dạng ở trang Phương pháp, nút Luyện dạng này mở đúng các câu của dạng đó trong Đề ôn"]],
    ["234", "28/12/2026", ["Trang Phương pháp: nút Luyện dạng này không còn liệt kê cùng một câu hai lần (ở Đề ôn và ở Theo dạng); bài nào có mục Theo dạng thì nút trỏ thẳng tới Theo dạng, số câu luyện đếm đúng"]],
    ["233", "28/12/2026", ["ADMIN › Quản lí VIP: mỗi học sinh hiện môn đăng ký, khối và số lần đổi máy (kể cả 0 lần); nút 📚 Môn/Khối để ghi, lọc theo môn và khối"]],
    ["232", "28/12/2026", ["Vật lí 12 Chương III (Từ trường) và Chương IV (Vật lí hạt nhân): mỗi bài có mục Theo dạng như các chương khác, câu xếp theo dạng bài", "Chương IV: gán dạng cho gần 400 câu trước đây chưa ghi dạng, nút Luyện dạng này ở trang Phương pháp đếm đủ câu hơn"]],
    ["231", "28/12/2026", ["ADMIN: trên trang bài, các nút Làm bài, Giao đề, Chiếu, Thách đấu, Tổng kết, 🛠 Công cụ thành chip nhỏ nằm chung một hàng với hàng lọc; thanh tab học liệu gọn hơn, câu 1 hiện cao hơn"]],
    ["230", "28/12/2026", ["ADMIN: trên trang bài, các nút quản lý (Mức độ, Đánh giá, AI viết lại, Thêm từ Word, Lọc câu trùng, Cất vào thư mục, Ghi hình, mở/chép/sửa tệp) gom vào một menu 🛠 Công cụ, phần câu hỏi hiện cao hơn"]],
    ["229", "28/12/2026", ["Vật lí 12 Bài 1 (Cấu trúc của chất, sự chuyển thể) có 2 Đề ôn, Bài 6 (Nhiệt hóa hơi riêng) có 1 Đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn", "Soạn thêm 9 câu trả lời ngắn cho Bài 1 và 9 câu trắc nghiệm cho Bài 6, đủ lời giải; câu còn lại ở mục Luyện thêm"]],
    ["228", "28/12/2026", ["Vật lí 12: mỗi bài gom thành Đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn (có thêm 2 tự luận ở các bài có câu tự luận); câu còn lại ở mục Luyện thêm", "Vật lí 12 Bài 15 đến Bài 19: phần dạng và bài mẫu trong tệp bài tập chuyển sang trang Phương pháp; kế hoạch bài dạy trỏ tới đúng câu trong đề mới"]],
    ["227", "28/12/2026", ["Toán 11 Chương V (giới hạn, hàm số liên tục) và Chương VI (hàm số mũ, lôgarit): mỗi bài một Đề ôn đủ 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu dư vào Luyện thêm", "Chương V sửa một số đề và đáp án sai; trang Phương pháp thêm dạng cho Bài 15 và Bài 16; Chương VI thêm 2 câu tự luận mỗi bài"]],
    ["226", "28/12/2026", ["Toán 11 Chương IV (quan hệ song song trong không gian): mỗi bài một Đề ôn đủ 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu dư vào Luyện thêm", "Sửa lời giải và hình các câu hình học không gian; dạng và phương pháp xem ở trang Phương pháp"]],
    ["225", "28/12/2026", ["Toán 11 Chương II và III: mỗi bài có Đề ôn 1 đủ 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở phần Luyện thêm.", "Sửa 3 đáp án sai ở cấp số cộng, dãy số, cấp số nhân và viết lại hơn 80 lời giải; trang Phương pháp thêm dạng tìm công thức tổng quát, tính tổng, tính chất cấp số."]],
    ["224", "28/12/2026", ["Toán 11 Chương I (Hàm số lượng giác và phương trình lượng giác): các bài đã gom thành Đề ôn, mỗi đề 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở Luyện thêm.", "Đã sửa các đáp án sai và lời giải hỏng của Chương I. Luyện theo từng dạng ở trang Phương pháp."]],
    ["223", "28/12/2026", ["Toán 10 ba chuyên đề học tập: gom thành đề ôn đủ bốn phần (12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận)", "Thêm 22 câu tự luận, bổ sung lời giải còn thiếu; Toán 10 đã gom xong hết các bài"]],
    ["222", "28/12/2026", ["Toán 10 Chương VIII, IX và Ôn tập cuối năm: gom thành đề ôn đủ bốn phần (12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận)", "Đã sửa các đáp án sai và lỗi chữ ở Bài 23–27; câu dư ở phần Luyện thêm"]],
    ["221", "28/12/2026", ["Kế hoạch bài dạy Toán 10, Toán 11: 277 khung vàng trong SGK (định nghĩa, định lí, công thức cần ghi nhớ) đã có trong phần GHI BẢNG của từng hoạt động, kèm số trang SGK"]],
    ["220", "28/12/2026", ["Toán 10 Chương VII: gom thành đề ôn đủ bốn phần (12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận); câu dư ở phần Luyện thêm", "Đã sửa các đáp án sai và lỗi chữ ở Bài 19–22; luyện theo dạng xem ở trang Phương pháp"]],
    ["219", "28/12/2026", ["Toán 10 Chương VI: gom thành Đề ôn", "Bài 15–18 và cuối chương VI (hàm số, hàm số bậc hai, dấu tam thức, phương trình quy về bậc hai) gom thành Đề ôn 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; sửa các câu sai đáp án, sai lời giải; thêm câu tự luận."]],
    ["218", "28/12/2026", ["Toán 10 Chương V: các bài 12, 13, 14, bài cuối chương và bài Bổ trợ đã gom thành Đề ôn đủ 4 phần, sửa hết câu sai đáp án, sai số liệu", "Trang Phương pháp chương V chia lại theo dạng: Bài 12 có 3 dạng, Bài 13 có 5 dạng, Bài 14 có 4 dạng"]],
    ["217", "28/12/2026", ["Toán 10 Chương IV (Vectơ): Bài 7 đến Bài 11 và bài cuối chương đã gom thành các Đề ôn, mỗi đề 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận", "Sửa nhiều đáp án, lời giải sai trong chương Vectơ; luyện riêng từng dạng ở trang Phương pháp"]],
    ["216", "28/12/2026", ["Toán 10, Chương III: Bài 5 có 1 Đề ôn, Bài 6 có 2 Đề ôn, bài cuối chương 1 Đề ôn; mỗi đề 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận. Câu còn lại nằm ở Luyện thêm.", "Đã sửa các đề và lời giải sai ở hệ thức lượng (tính nhầm cạnh, bán kính, diện tích, dữ kiện mâu thuẫn) và soạn thêm câu còn thiếu."]],
    ["215", "28/12/2026", ["Toán 10, Chương I và II: Bài 2 có 4 Đề ôn, Bài 3 có 2 Đề ôn, Bài 4 và hai bài cuối chương mỗi bài 1 Đề ôn; mỗi đề 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận. Câu còn lại nằm ở Luyện thêm.", "Đã sửa nhiều lời giải tính sai hoặc thiếu ở hai chương này; 42 câu bất phương trình để nhầm ở Bài 2 đã về đúng Bài 3."]],
    ["214", "28/12/2026", ["Toán 10 Bài 1 Mệnh đề: gom 14 bộ rời thành 3 đề ôn, mỗi đề 12 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Toán 10 Bài 1: bỏ câu trùng, sửa đáp án và lời giải sai; luyện riêng từng dạng ở trang Phương pháp"]],
    ["213", "28/12/2026", ["Vật lí 10 Bài 21: gom thành 3 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 21: bỏ câu trùng, sửa câu sai, vẽ lại hình còn thiếu, thêm câu về ngẫu lực; viết lại Phương pháp theo 6 dạng"]],
    ["212", "28/12/2026", ["Vật lí 10 Bài 19: gom thành 3 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 19: bỏ câu trùng, sửa câu chưa chặt chẽ, thêm câu mới có lời giải"]],
    ["211", "28/12/2026", ["Vật lí 10 Bài 18: gom thành 4 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 18: bỏ các câu chỉ đổi số, sửa câu sai, thêm câu mới có lời giải; viết lại Phương pháp theo 6 dạng"]],
    ["210", "28/12/2026", ["Vật lí 10 Bài 17: gom thành 4 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 17: bỏ các câu chỉ đổi số, sửa câu sai, thêm câu mới có lời giải; viết lại Phương pháp theo 6 dạng"]],
    ["209", "28/12/2026", ["Vật lí 10 Bài 16: gom thành 3 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 16: bỏ các câu chỉ đổi số, sửa câu sai, thêm câu mới có lời giải; viết lại Phương pháp theo 6 dạng"]],
    ["208", "28/12/2026", ["Vật lí 10 Bài 14: gom thành 3 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 14: sửa các câu sai và diễn đạt chưa rõ; viết lại Phương pháp theo 5 dạng"]],
    ["207", "28/12/2026", ["Vật lí 10 Bài 15: gom thành 5 đề ôn, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận; câu còn lại ở mục Luyện thêm", "Vật lí 10 Bài 15: rà và sửa các câu sai đáp số, lời giải hỏng; viết lại Phương pháp theo 6 dạng"]],
    ["206", "28/12/2026", ["Đề ôn không ghi dạng, học sinh tự nhận ra dạng như khi thi", "Trang Phương pháp có bảng các dạng của bài; cuối mỗi dạng có nút luyện đúng các câu của dạng đó"]],
    ["205", "28/12/2026", ["Vật lí 10 Bài 20: gom các bộ bài tập thành Đề ôn 1 và Đề ôn 2, mỗi đề 18 trắc nghiệm, 4 đúng sai, 6 trả lời ngắn, 2 tự luận, có đủ các dạng của bài"]],
    ["204", "28/12/2026", ["Vật lí 10 Bài 19 (Lực cản và lực nâng): xếp lại toàn bộ câu theo 6 dạng, bỏ câu chỉ đổi số, thêm câu mới có lời giải, viết lại phần Phương pháp"]],
    ["203", "28/12/2026", ["ADMIN, hộp Lọc câu gần giống: thêm nút chọn nhanh Câu trùng hẳn, Mỗi nhóm giữ 1 câu; sửa lỗi AI báo trùng nhưng không tự tick"]],
    ["202", "28/12/2026", ["Vật lí 12 Bài 4 (Nhiệt dung riêng), dạng Tính toán nhiệt lượng: thay các câu lặp ý bằng 18 câu mới có lời giải"]],
    ["201", "28/12/2026", ["Vật lí 12: chuyển dạng Tính toán nhiệt lượng vật thu vào hoặc tỏa ra từ Bài 22 về Bài 4 (Nhiệt dung riêng)"]],
    ["200", "28/12/2026", ["Vật lí 12 Bài 21 đến Bài 25 (Vật lí hạt nhân): thay các câu lặp ý bằng 140 câu mới có lời giải, mỗi bài 28 câu"]],
    ["199", "28/12/2026", ["Sửa 10 câu sai đáp án, số liệu hoặc kiến thức ở Vật lí 12 và Toán 11", "Vật lí 12 Bài 20 (Bài tập về từ trường): thay bằng 28 câu mới có lời giải"]],
    ["198", "28/12/2026", ["Thêm 8 đề ôn tập giữa học kì II có lời giải: Toán 10, Toán 11, Toán 12, Vật lí 12, mỗi môn 2 đề"]],
    ["197", "28/12/2026", ["Mạng chập chờn làm công thức chưa hiện thì trang tự tải lại, không cần mở lại trang"]],
    ["196", "28/12/2026", ["Mục Bài Học mở ra là có bài ngay: mặc định Toán lớp 10, nhớ môn và lớp em chọn lần trước, đổi môn vẫn giữ lớp", "Sửa số câu có lời giải ở trang chủ cho đúng"]],
    ["195", "28/12/2026", ["Có app Android cho điện thoại, máy tính bảng: bấm 📲 Cài app trên máy Android, hoặc vào mục 📥 Trên máy để tải tệp cài"]],
    ["194", "28/12/2026", ["Mục 📥 Trên máy: tải cả môn, cả lớp về máy, mất mạng vẫn mở bài, xem hình và chấm bài được", "Đề cá nhân: tự tạo thư mục, cất đề Word, PDF, ảnh, .tex của mình; chỉ lưu trên máy, không gửi lên web", "Mỗi bài, mỗi đề có nút 📁 Cất vào thư mục"]],
    ["193", "28/12/2026", ["ADMIN chiếu trực tiếp: thanh nút dưới gom còn một hàng, quyền của học sinh nằm trong nút ⚙ Học sinh; mã QR tự thu nhỏ khi xem thống kê, theo dõi để thấy đủ cả lớp"]],
    ["192", "28/12/2026", ["Bài tập: trong mỗi dạng, câu xếp theo thứ tự Trắc nghiệm, Đúng sai, Trả lời ngắn, Tự luận; câu cùng dạng gom về một chỗ. Link đã giao và bài làm dở vẫn giữ đúng câu"]],
    ["191", "28/12/2026", ["ADMIN: kế hoạch bài dạy có bảng hai cột việc của GV – việc của HS theo từng bước, xem rõ cả trên điện thoại", "Kế hoạch Toán 10, Toán 11 học kì 2 soạn lại theo mẫu mới: đủ thời lượng từng tiết, đồ thị vẽ lại, công thức trình bày rõ"]],
    ["190", "27/12/2026", ["ADMIN: kế hoạch bài dạy tự chuẩn hóa khi mở và khi lưu: đủ và đúng thứ tự I. Mục tiêu, II. Thiết bị, III. Tiến trình; phần soạn trùng chuyển xuống mục Phương án dạy khác", "44 kế hoạch có thêm bài tập ôn ở nhà theo từng tiết, bấm vào là mở đúng câu"]],
    ["189", "27/12/2026", ["Mỗi câu có nút 🔊 Đọc đề: giọng nhẹ, chậm, ngắt từng ý cho cả lớp nghe và ghi; đọc đủ công thức, đơn vị; chỉnh được tốc độ, thời gian nghỉ, số lần đọc. Màn chiếu trực tiếp cũng có"]],
    ["188", "27/12/2026", ["ADMIN có nút Đang làm bài ngay trên đầu trang"]],
    ["187", "27/12/2026", ["ADMIN xem được ngay lúc này học sinh nào đang làm đề nào, câu nào đúng, câu nào sai; làm bài có tính giờ thì em ghi họ tên và lớp trước khi bắt đầu"]],
    ["186", "26/12/2026", ["Rớt mạng, văng ra vẫn làm tiếp: có dòng Làm tiếp ở trang chủ, mở lại được khi mất mạng, phòng chiếu tự nối lại và giữ câu chọn dở"]],
    ["185", "26/12/2026", ["Bảng điểm phòng chiếu tải về là tệp Excel có cột, màu đúng sai, đáp án và tỉ lệ đúng từng câu"]],
    ["184", "26/12/2026", ["Đề vừa đưa lên mở được ngay, không còn báo không tải được tệp trong lúc web cập nhật"]],
    ["183", "26/12/2026", ["Vật lí 12: thêm 8 đề kiểm tra học kì 1 năm học 2026–2027 của các trường, sở, đủ đáp án và lời giải. ADMIN: nút Thêm đề ở trang Đề thi nhận tệp Word, .tex, PDF, ảnh rồi AI chuẩn hóa thành đề"]],
    ["182", "26/12/2026", ["AI viết lại lời giải: máy chủ đông thì tự gọi lại, đổi model; Thầy yêu cầu có hình thì AI vẽ thêm hình TikZ"]],
    ["181", "26/12/2026", ["Mỗi bài chỉ còn một hàng nút: Lý thuyết, Phương pháp, Bài tập, Theo dạng, Đề ôn; bấm vào nhóm để mở danh sách"]],
    ["180", "26/12/2026", ["Bỏ khung quanh lời giải; ADMIN có nút AI viết lại lời giải ở từng ví dụ và từng câu, xem trước rồi mới lưu"]],
    ["179", "26/12/2026", ["Ví dụ mẫu nổi bật: mỗi ví dụ một khối, nhãn Ví dụ và Lời giải tô màu, cả trong trang dạng bài"]],
    ["178", "26/12/2026", ["Hai nút Quay lại, lên Chương gọn hơn: nằm trong thanh đầu trang (máy tính) hoặc nút nhỏ góc dưới (điện thoại), không che bài"]],
    ["177", "26/12/2026", ["Hai nút Quay lại và lên Chương luôn bám theo màn hình khi cuộn"]],
    ["176", "26/12/2026", ["Toán: định nghĩa, định lí, tính chất, công thức nằm trong khung màu riêng; vẽ lại đồ thị, hình vectơ rõ nét và xếp cạnh nhau"]],
    ["175", "26/12/2026", ["Nút Bài tập đổi thành Bài Học; ADMIN có nút lấy mã LaTeX, mở đúng dòng trên GitHub và sửa ngay ở từng phần lý thuyết, phương pháp, ví dụ, câu hỏi"]],
    ["174", "26/12/2026", ["Viết lời giải cho 371 câu Toán 10, Toán 12, Vật lí 10, 11, 12 trước đây chưa có; sửa đáp án và hình một số câu"]],
    ["173", "26/12/2026", ["Trang lý thuyết, phương pháp trình bày lại: chữ to, mỗi ví dụ một khối, lời giải tách riêng; soạn lại lý thuyết Vật lý 10 Bài 23 đến 27. Bỏ 1086 câu trùng, viết lại 433 lời giải chung chung"]],
    ["172", "26/12/2026", ["Vật lý 11 Bài 8 đến 11: viết lại 144 câu trả lời ngắn bị lặp, có lời giải đầy đủ; sửa 3 đáp án sai"]],
    ["171", "26/12/2026", ["Thêm phương pháp bổ sung: Toán 10 Bài 3, Toán 11 Bài 1, Vật lý 10 Bài 3, Vật lý 11 Bài 3, Vật lý 12 Bài 1, 2, 14"]],
    ["170", "26/12/2026", ["Phương pháp giải: soạn đủ cách làm, ví dụ mẫu cho hơn 270 dạng Vật lý 10, 11, 12 trước đây chỉ là khung trống"]],
    ["169", "26/12/2026", ["Vật lý 10: Bài 27, 33 đủ câu; thêm phương pháp Bài 4, 5, 8, 24, 25, 26. Vật lý 12: Bài 14 có câu trả lời ngắn"]],
    ["168", "26/12/2026", ["Vật lý 11: Bài 4, 18, 22, 23, 24, 25 có đủ phương pháp theo dạng và câu đúng sai, trả lời ngắn"]],
    ["167", "26/12/2026", ["Toán 12: bổ sung câu cho Bài 3, 4, 5, 7, 9, 10 và thêm mục Bài tập cuối chương I đến VI, mỗi mục có đề ôn 18 câu trắc nghiệm, 4 câu đúng sai, 6 câu trả lời ngắn"]],
    ["166", "26/12/2026", ["Rà toàn bộ kho câu: sửa hơn 100 câu Vật lý và Toán có đáp án sai, mất đề, thiếu mệnh đề; đáp số trả lời ngắn bị đổi thành ngày tháng đã trả về đúng số; các câu tự luận không còn hiện nhầm là câu Đúng/Sai"]],
    ["165", "26/12/2026", ["Toán 10, Toán 11: các mục Bài tập cuối chương, cuối chuyên đề, Ôn tập cuối năm đều có đề ôn 18 câu trắc nghiệm, 4 câu đúng sai, 6 câu trả lời ngắn (tuyển chọn từ các bài trong chương).", "Sửa 15 câu Toán 10, 11, 12 có đề hoặc lời giải viết hỏng"]],
    ["164", "26/12/2026", ["Toán 10: bù câu hỏi cho Bài 4, 5, 25, 26, 27 và bài bổ trợ chương V; thêm Phương pháp cho Bài 17 đến Bài 27."]],
    ["163", "26/12/2026", ["Toán 10: chuyên đề 3 (Elip, Hypebol, Parabol, Sự thống nhất giữa ba đường conic) có lý thuyết, phương pháp, đủ 3 loại bài tập."]],
    ["162", "26/12/2026", ["Toán 10: chuyên đề 1 (Hệ phương trình bậc nhất ba ẩn) và chuyên đề 2 (Quy nạp, Nhị thức Newton) có lý thuyết, phương pháp, đủ 3 loại bài tập."]],
    ["161", "26/12/2026", ["Toán 11: chuyên đề Phép biến hình có lý thuyết, phương pháp, đủ 3 loại bài tập cho cả 7 bài (thêm mới Bài 3 Phép đối xứng trục); bù trắc nghiệm cho Bài 1, Bài 2 lượng giác."]],
    ["160", "26/12/2026", ["Toán 11 Bài 22 đến 26 (quan hệ vuông góc, khoảng cách): thêm 50 câu, mỗi bài có 4 câu đúng sai và 6 câu trả lời ngắn; soạn phương pháp cho cả 5 bài."]],
    ["159", "26/12/2026", ["Toán 11 Bài 10, 11, 12, 13 (quan hệ song song): thêm 40 câu, mỗi bài có 4 câu đúng sai và 6 câu trả lời ngắn; soạn phương pháp cho cả 4 bài."]],
    ["158", "26/12/2026", ["Toán 11 Bài 15, 16, 17, 31, 32, 33 (giới hạn, liên tục, đạo hàm): thêm 60 câu, mỗi bài có 4 câu đúng sai và 6 câu trả lời ngắn; soạn phương pháp cho cả 6 bài."]],
    ["157", "26/12/2026", ["Toán 11 Bài 3, 5, 6, 7, 29, 30: thêm 88 câu, mỗi bài có 4 câu đúng sai và 6 câu trả lời ngắn; soạn phương pháp cho Bài 5, 6, 7, 29, 30.", "Kế hoạch bài dạy Toán 11 có liên kết sang lý thuyết, phương pháp và bài tập của bài."]],
    ["156", "26/12/2026", ["Soạn lý thuyết Toán 11 Bài 22 đến 26 (quan hệ vuông góc), Bài 29, 30 (xác suất) và Bài 31 đến 33 (đạo hàm).", "Toán 11 Bài 2: sửa đáp án câu cos2α = 5/9."]],
    ["155", "26/12/2026", ["Sửa 57 câu đúng sai không hiện các ý a, b, c, d để chọn (Toán 11 Chương I; Vật lý 11 Bài 1, 5; Vật lý 12 Bài 12, 13).", "Gắn lại đúng tên dạng cho bài tập Toán 11 Bài 1, Bài 2."]],
    ["154", "26/12/2026", ["Soạn lý thuyết Toán 11 Bài 10 đến 13 (quan hệ song song) và Bài 15 đến 17 (giới hạn, liên tục).", "Toán 11 Chương I: chuyển hai bộ bài tập đặt lệch về đúng Bài 1, Bài 2 và soạn phương pháp cho Bài 2, Bài 3."]],
    ["153", "26/12/2026", ["Soạn lý thuyết Toán 11 Bài 2 đến 7 (lượng giác, dãy số, cấp số) và Toán 10 Bài 20 (vị trí tương đối, góc, khoảng cách)."]],
    ["152", "26/12/2026", ["Soạn lý thuyết cho 13 bài Vật lý 12 còn thiếu (Nhiệt hoá hơi, Khí lí tưởng, Từ trường, Hạt nhân), có ví dụ và liên kết sang bài tập."]],
    ["151", "26/12/2026", ["Soạn lý thuyết cho 23 bài Vật lý 11 và phần ôn tập chương Dao động, có ví dụ và liên kết sang bài tập.", "Sửa nút liên kết tên dạng dài bị cắt trên điện thoại."]],
    ["150", "26/12/2026", ["Soạn lý thuyết cho 22 bài Vật lý 10 còn thiếu (Chương II, III, V, VI, VII), có ví dụ và liên kết sang bài tập từng dạng."]],
    ["149", "26/12/2026", ["Soạn đủ lý thuyết, phương pháp và 28 câu cho 6 bài Vật lý còn trống: lớp 10 Bài 6, 11, 34; lớp 11 Bài 7, 26; lớp 12 Bài 7."]],
    ["148", "26/12/2026", ["Toán 12: thêm lý thuyết, phương pháp và 28 câu cho mỗi bài từ Bài 13 đến Bài 19 (ứng dụng tích phân, mặt phẳng, đường thẳng, góc, mặt cầu, xác suất có điều kiện, Bayes).", "Hàng sao chấm câu hỏi hiện sẵn dưới mỗi câu; làm xong câu thì chấm được."]],
    ["147", "25/12/2026", ["Máy tính bảng: bấm ⛶ Toàn màn hình khi làm trắc nghiệm, phần câu hỏi chiếm hết màn hình; làm bài có tính giờ thì tự bật.", "Toán 11: thêm lý thuyết, phương pháp và 28 câu cho Bài 14 (Phép chiếu song song), Bài 27 (Thể tích), Bài 28 (Biến cố).", "Sửa dấu ngoặc kép bị mất ở một số câu Toán 10 (Mệnh đề, Tập hợp)."]],
    ["146", "25/12/2026", ["Toán 11 Chương VI (lũy thừa, lôgarit, hàm số mũ, phương trình): thêm lý thuyết, phương pháp và 28 câu cho mỗi bài từ Bài 18 đến Bài 21."]],
    ["145", "25/12/2026", ["Có nút ← Quay lại và ↑ lên mục trên (bài → chương → lớp).", "Đầu mỗi bài có sẵn đường sang lý thuyết, phương pháp, bài tập của bài đó.", "Thêm lý thuyết, phương pháp và 28 câu cho mỗi bài: Toán 10 Bài 15, 16; Toán 11 Bài 8, 9."]],
    ["144", "25/12/2026", ["Làm xong một câu, em chấm 1–5 sao và cho biết câu dễ, vừa hay khó.", "Thấy khó hoặc dễ quá thì bấm một nút để AI ra bài dễ hơn, khó hơn.", "Câu được nhiều bạn chấm cao có nhãn 🔥 Câu hay.", "Gặp câu sai hoặc lỗi, em bấm 🚩 để báo trưởng nhóm và Thầy."]],
    ["143", "25/12/2026", ["Bài tập theo dạng có thêm phần phương pháp và ví dụ mẫu (Thầy bổ sung dần).", "Đề ôn không còn ghi tên dạng.", "Số phiên bản nằm cạnh tên lớp, đầu trang chỉ còn một hàng."]],
    ["142", "25/12/2026", ["Nút loa: bấm ở đâu đọc đúng phần đó, bấm lại để dừng; mỗi lúc chỉ một giọng đọc.", "Thêm loa cho bài tương tự, lời giải và nhận xét.", "Bài tương tự: trang tự tính lại đáp số và soát phép tính trong lời giải của AI."]],
    ["141", "25/12/2026", ["Bài tương tự của trợ lý AI: đánh số bài, chọn mức độ dễ hơn hoặc khó hơn, không ra bài trùng, kết thúc có nhận xét.", "Ghi phiên bản ở đầu trang."]],
    ["139", "25/12/2026", ["Thêm 20 đề thi thử Vật lí 2025 (đề 21–40).", "Trợ lý AI dịch câu hoặc cả đề sang tiếng Anh.", "Vẽ lại hình Bài 15 Lực từ (Vật lí 12)."]],
    ["138", "25/12/2026", ["Thêm bài luyện tập Vật lí 12 theo từng bài.", "Sửa nút sao chép link giao đề."]]
  ];
  function showVer() {
    const d = document.createElement("dialog"); d.className = "verDlg";
    d.innerHTML = `<form method="dialog"><h3>🆕 Có gì mới?</h3><p class="muted sm">Máy này đang dùng phiên bản <b>${esc(VER)}</b>. Nếu thấp hơn bản Thầy báo, em tải lại trang.</p>${NEWS.map(([v, t, a]) => `<h4>Phiên bản ${v} <small class="muted">· ${t}</small></h4><ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}<p><button class="btn primary">Đóng</button></p></form>`;
    document.body.append(d); d.addEventListener("close", () => d.remove()); d.onclick = e => { if (e.target === d) d.close(); }; d.showModal();
  }
  { const b = document.getElementById("verBar"); if (b && VER) { const n = NEWS.find(x => x[0] === VER); b.innerHTML = `Bản ${VER}<u> · mới?</u>`; b.title = `Phiên bản ${VER}${n ? ", cập nhật " + n[1] : ""}. Bấm để xem có gì mới.`; b.hidden = false; b.onclick = showVer; } window.LHM_VER = VER; }
  let loginMode = "hs";
  function setLoginMode(m) {
    loginMode = m; $("#tabHs").classList.toggle("on", m === "hs"); $("#tabAd").classList.toggle("on", m === "ad"); $("#tabLd").classList.toggle("on", m === "ld"); const pw = $("#admPw"); pw.placeholder = m === "ld" ? "Khóa trưởng nhóm (LK-…)" : "Mật khẩu ADMIN"; pw.setAttribute("aria-label", pw.placeholder);
    $("#hsBox").style.display = m === "hs" ? "contents" : "none"; $("#admBox").hidden = m !== "ad" && m !== "ld"; $("#vipReg").hidden = m !== "hs";
    $("#vipMove").hidden = true; $("#vipMsg").textContent = ""; (m === "ad" || m === "ld" ? $("#admPw") : $("#vipPhone")).focus();
  }
  async function loadAdminJs() {
    if (!window.LHMAdmin) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/admin.js?v=81"; s.onload = res; s.onerror = rej; document.head.append(s); });
  }
  function vipDevice() {
    let d = localStorage.getItem(VIP_DEVICE);
    if (!/^[a-f0-9]{64}$/.test(d || "")) { d = [...crypto.getRandomValues(new Uint8Array(32))].map(v => v.toString(16).padStart(2, "0")).join(""); localStorage.setItem(VIP_DEVICE, d); }
    return d;
  }
  async function vipApi(path, data, token) {
    const r = await fetch(VIP_API + path, { method: data ? "POST" : "GET", cache: "no-store", credentials: "omit",
      headers: { ...(token ? { Authorization: "Bearer " + token } : {}), "X-VIP-Device": vipDevice(), ...(data ? { "Content-Type": "application/json" } : {}) },
      ...(data ? { body: JSON.stringify(data) } : {}) });
    let v; try { v = await r.json(); } catch { throw Error("Máy chủ VIP chưa sẵn sàng."); }
    if (!r.ok) { const e = Error(v.error || "Không kết nối được máy chủ VIP."); e.status = r.status; throw e; }
    return v;
  }
  async function vipCheck(token) {
    const r = await vipApi("/api/vip/status", null, token);
    if (r.vip !== true || r.deviceBound !== true || !(Number(r.expires) > Date.now())) throw Error("Phiên VIP không hợp lệ hoặc đã hết hạn.");
    Object.assign(vipState, { name: r.name || "VIP", expires: Number(r.expires), token, group: r.group || "", packs: Array.isArray(r.packs) ? r.packs : null, trial: r.trial === true }); trialTimer();
    await loadProg(r);
    try { // học viên đồng thời là trưởng nhóm: dùng chính phiên VIP làm khóa trưởng nhóm
      if (r.leader && r.group_info) localStorage.setItem("lhm-leader", JSON.stringify({ key: token, group: r.group_info, via: "vip" }));
      else if (JSON.parse(localStorage.getItem("lhm-leader") || "null")?.via === "vip") localStorage.removeItem("lhm-leader");
    } catch {}
    return r;
  }
  async function vipRestore() {
    let saved = null; try { saved = JSON.parse(localStorage.getItem(VIP_SESSION) || "null"); } catch {}
    const token = saved?.token || sessionStorage.getItem("lhm-online-vip-token");
    if (!token || !/^[a-f0-9]{48}$/.test(token)) return;
    try { await vipCheck(token); } catch (e) { if (e.status === 401 || e.status === 403) { if (saved?.trial && saved.expires <= Date.now()) trialEnded(); try { if (JSON.parse(localStorage.getItem("lhm-leader") || "null")?.via === "vip") localStorage.removeItem("lhm-leader"); localStorage.removeItem(VIP_SESSION); sessionStorage.removeItem("lhm-online-vip-token"); } catch {} } }
    syncUnlock();
    if (vip()) route(); // vẽ lại trang để mở lời giải (trước đó trang đã vẽ khi chưa kịp kiểm tra phiên)
  }
  function openVip() {
    if (rawAdmin()) return adminMenu();
    if (vip()) {
      if (leaderGroup() && !adminSession() && !vipState.name) { location.hash = "#/admin"; return; }
      if (leaderGroup() && vipState.name && confirm(`${vipState.name} là trưởng nhóm. Bấm OK để mở trang trưởng nhóm, Hủy để xem tiến trình của mình.`)) { location.hash = "#/admin"; return; }
      location.hash = "#/toi"; return;
    }
    openLogin();
  }
  async function vipLogout() {
      if (confirm(`Đăng xuất ${vipState.name} trên máy này?`)) {
        await pushProg(); clearTimeout(PG.t); vipApi("/api/vip/logout", {}, vipState.token).catch(() => {});
        Object.assign(vipState, { name: "", expires: 0, token: "", group: "", packs: null, trial: false }); trialTimer(); Object.assign(PG, { key: "", all: {}, dirty: new Set(), sync: false }); try { if (JSON.parse(localStorage.getItem("lhm-leader") || "null")?.via === "vip") localStorage.removeItem("lhm-leader"); } catch {}
        try { localStorage.removeItem(VIP_SESSION); sessionStorage.removeItem("lhm-online-vip-token"); } catch {}
        syncUnlock(); route();
      }
  }
  /* ---------- trải nghiệm 3 ngày: máy chủ VIP giữ hạn, mỗi SĐT và mỗi máy một lần ---------- */
  let trialT = 0, trialOn = false;
  const trialLeft = () => { const h = Math.max(0, Math.ceil((vipState.expires - Date.now()) / 36e5)); return h > 24 ? Math.ceil(h / 24) + " ngày" : h + " giờ"; };
  function trialEnded() {
    const d = document.createElement("dialog");
    d.innerHTML = `<form method="dialog"><h3>⏰ Đã hết 3 ngày trải nghiệm</h3><p>Em nhắn Zalo thầy <b>0946 111 107</b> để đăng ký VIP. Tài khoản và PIN của em được giữ nguyên.</p><div class="row end"><button class="btn">Đóng</button><a class="btn vipb" href="https://zalo.me/0946111107" target="_blank" rel="noopener">💬 Nhắn Zalo thầy</a></div></form>`;
    document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal();
  }
  function trialTimer() { // hết hạn khi trang đang mở thì khóa ngay
    clearTimeout(trialT); if (!vipState.trial) return;
    trialT = setTimeout(() => {
      if (!vipState.trial || vipState.expires > Date.now()) return trialTimer();
      Object.assign(vipState, { name: "", expires: 0, token: "", group: "", packs: null, trial: false }); clearTimeout(PG.t); Object.assign(PG, { key: "", all: {}, dirty: new Set(), sync: false });
      try { localStorage.removeItem(VIP_SESSION); sessionStorage.removeItem("lhm-online-vip-token"); } catch {}
      syncUnlock(); route(); trialEnded();
    }, Math.max(500, vipState.expires - Date.now() + 500));
  }
  const trialShow = () => document.querySelectorAll(".trialBtn").forEach(b => { b.hidden = !trialOn || vip(); });
  async function trialProbe() { try { trialOn = (await vipApi("/")).trialVersion >= 1; } catch { trialOn = false; } trialShow(); } // máy chủ chưa có chức năng thì không hiện nút
  function openTrial() {
    const d = document.createElement("dialog"); d.id = "trialDlg"; const ph = $("#vipPhone").value.trim(); if ($("#vipDlg").open) $("#vipDlg").close();
    d.innerHTML = `<form method="dialog"><h3>🎁 Trải nghiệm miễn phí 3 ngày</h3><p class="muted">Xem đủ đáp án và lời giải trong 3 ngày, tính từ lúc tạo. Mỗi số điện thoại, mỗi máy một lần.</p>
      <input name="n" maxlength="100" autocomplete="name" placeholder="Họ và tên" aria-label="Họ và tên">
      <input name="p" type="tel" inputmode="tel" autocomplete="tel" placeholder="Số điện thoại (Zalo)" aria-label="Số điện thoại" value="${esc(ph)}">
      <select name="g" aria-label="Lớp"><option value="">Em học lớp…</option>${[6, 7, 8, 9, 10, 11, 12].map(x => `<option value="${x}">Lớp ${x}</option>`).join("")}</select>
      <input name="c" type="text" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Tự đặt PIN 6 số (nhớ để đăng nhập lại)" aria-label="PIN 6 số tự đặt">
      <p class="err" role="alert"></p><div class="row end"><button type="button" class="btn" data-x>Đóng</button><button value="ok" class="btn primary">Bắt đầu 3 ngày</button></div></form>`;
    document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal();
    const F = d.querySelector("form"), er = d.querySelector(".err"), ok = d.querySelector('[value="ok"]');
    d.querySelector("[data-x]").onclick = () => d.close();
    F.addEventListener("submit", async e => {
      e.preventDefault(); if (ok.disabled) return;
      const name = F.n.value.trim(), phone = F.p.value.trim(), pin = F.c.value.trim();
      if (!name) { er.textContent = "Nhập họ tên của em."; F.n.focus(); return; }
      if (!/^\+?\d[\d .]{8,13}$/.test(phone)) { er.textContent = "Số điện thoại chưa đúng."; F.p.focus(); return; }
      if (!/^\d{6}$/.test(pin)) { er.textContent = "PIN gồm đúng 6 chữ số."; F.c.focus(); return; }
      ok.disabled = true; er.textContent = "Đang tạo tài khoản…";
      try {
        const r = await vipApi("/api/vip/trial", { name, phone, pin, grade: F.g.value });
        try { localStorage.setItem("lhm-vip-phone", phone); sessionStorage.setItem("lhm-online-vip-token", r.token); localStorage.setItem(VIP_SESSION, JSON.stringify({ token: r.token, expires: r.expires, trial: true })); } catch {}
        await vipCheck(r.token); d.close(); syncUnlock(); route(); toast("Đã mở trải nghiệm tới " + new Date(r.expires).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) + ".");
      } catch (x) { er.textContent = x.message; } finally { ok.disabled = false; }
    });
  }
  document.addEventListener("click", e => { if (e.target.closest?.(".trialBtn")) { e.preventDefault(); openTrial(); } });
  function openLogin() {
    const d = $("#vipDlg"); $("#vipMsg").textContent = ""; $("#vipMove").hidden = true; $("#vipMoveOut").textContent = ""; $("#vipPin").value = ""; $("#admPw").value = ""; try { if (!$("#vipPhone").value) $("#vipPhone").value = localStorage.getItem("lhm-vip-phone") || ""; } catch {} d.showModal(); setLoginMode(loginMode); if (loginMode === "hs" && $("#vipPhone").value) $("#vipPin").focus();
  }

  /* ================= mở khóa ================= */
  const unlocked = () => store.get(UNLOCK_KEY) === UNLOCK_HASH || localStorage.getItem(UNLOCK_KEY) === UNLOCK_HASH;
  async function checkCode(t) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(t || "").replace(/\s+/g, "").toLowerCase()));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("") === UNLOCK_HASH;
  }
  const seeKey = f => !!f?.local || unlocked() || (f ? vipFor(f) : vip()) || !!S.forceKey;
  matchMedia("(max-width:760px),(max-height:520px)").addEventListener?.("change", () => { try { syncUnlock(); } catch {} });
  function syncUnlock() {
    const b = $("#unlockBtn"); navNhan(b, unlocked() ? "✓ Đáp án" : "🔑 Mã đáp án"); b.classList.toggle("on", unlocked());
    const v = $("#vipBtn"); const sm = matchMedia("(max-height:520px) and (min-width:901px)").matches; // màn hình nhỏ: nút nằm trong menu chức năng nên đủ chỗ ghi cả chữ
    navNhan(v, isAdmin() ? (sm ? "👑" : "👑 ADMIN") : previewVip() ? (sm ? "👀 VIP" : "👀 VIP (thầy)") : previewGuest() ? (sm ? "🙈 Khách" : "🙈 Khách (thầy)") : vip() ? (vipState.trial && !adminSession() ? "🎁 " : "⭐ ") + (sm ? (vipState.name || "").split(" ").pop() : vipState.name) : (sm ? "⭐" : "⭐ Đăng nhập"), vip() || previewVip() ? "" : NAVUSER); v.classList.toggle("on", vip()); v.title = "Góc nhìn: " + (isAdmin() ? "ADMIN" : previewVip() ? "học sinh VIP" : previewGuest() ? "khách chưa đăng nhập" : "học sinh");
    let bar = $("#pvBar");
    const pvOn = previewVip() || previewGuest(), pvTxt = previewGuest() ? "🙈 Khách" : "👀 VIP";
    if (pvOn && !bar) { bar = document.createElement("div"); bar.id = "pvBar"; bar.innerHTML = '<span></span><button type="button" class="btn sm">👑</button>'; bar.querySelector("button").onclick = () => setPreview(false); bar.querySelector("button").title = "Quay lại ADMIN"; document.body.append(bar); }
    if (pvOn && bar) bar.firstChild.textContent = pvTxt;
    if (!pvOn && bar) bar.remove();
    document.body.classList.toggle("unlocked", seeKey()); document.body.classList.toggle("admC", isAdmin()); const so = $("#soanNav"); if (so) so.hidden = !vip(); const me = $("#meNav"); if (me) me.hidden = !student(); const wn = $("#watchNav"); if (wn) wn.hidden = !(isAdmin() || leaderGroup()); trialShow();
  }
  function openUnlock() {
    if (unlocked()) { if (confirm("Máy này đã mở đáp án. Bấm OK để khóa lại.")) { store.del(UNLOCK_KEY); syncUnlock(); route(); } return; }
    const d = $("#unlockDlg"); $("#unlockCode").value = ""; $("#unlockMsg").textContent = ""; d.showModal(); $("#unlockCode").focus();
  }
  /* ================= nháp: bảng vẽ + ghi chú cho từng câu (lưu trên máy) ================= */
  // Ảnh nét vẽ lưu trong IndexedDB (rất rộng); localStorage chỉ giữ ghi chú chữ + nền giấy (localStorage ~5MB nên ảnh dán vào là đầy)
  const idb = (() => { let dbp = null; const open = () => dbp ||= new Promise((res, rej) => { try { const r = indexedDB.open("lhm-draft", 1); r.onupgradeneeded = () => r.result.createObjectStore("img"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
    const run = (mode, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction("img", mode), st = t.objectStore("img"), rq = f(st); t.oncomplete = () => res(rq?.result); t.onerror = t.onabort = () => rej(t.error); }));
    return { get: k => run("readonly", st => st.get(k)).catch(() => null), set: (k, v) => run("readwrite", st => st.put(v, k)), del: k => run("readwrite", st => st.delete(k)).catch(() => {}) }; })();
  // Một lần: chuyển các nháp cũ (ảnh nằm trong localStorage, làm đầy bộ nhớ) sang IndexedDB
  (async () => { try {
    for (const k of Object.keys(localStorage).filter(k => k.startsWith("lhm-draft-"))) {
      let d; try { d = JSON.parse(localStorage.getItem(k)); } catch { continue; }
      if (!d || typeof d.img !== "string" || d.img.length < 50000) continue;
      await idb.set(k, d.img); const { img, ...rest } = d; rest.idb = 1; localStorage.setItem(k, JSON.stringify(rest));
    } } catch {} })();
  const draftKey = card => "lhm-draft-" + fnv(location.hash.split("?")[0].split("/").slice(0, 3).join("/")) + "-" + (card.dataset.key || card.dataset.no);
  // toàn màn hình thật (ẩn thanh địa chỉ trình duyệt) nếu máy hỗ trợ
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function goFull() { const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (f && !fsEl()) { try { const p = f.call(el, { navigationUI: "hide" }); if (p && p.catch) p.catch(() => {}); } catch {} } }
  function exitFull() { const f = document.exitFullscreen || document.webkitExitFullscreen; if (f && fsEl()) { try { const p = f.call(document); if (p && p.catch) p.catch(() => {}); } catch {} } }
  /* ---------- tuần học: báo tuần hiện tại + gợi ý bài của tuần ---------- */
  let TUAN = null;
  const DAY = 864e5, dmy = d => `${d.getDate()}/${d.getMonth() + 1}`;
  async function loadTuan() { if (!TUAN) { const r = await fetch("data/tuan.json?v=" + (S.manifest?.version || Date.now())); if (!r.ok) throw Error("Chưa có lịch tuần."); TUAN = await r.json(); } return TUAN; }
  function weekOf(cal, day = new Date()) {
    const t = new Date(day); t.setHours(0, 0, 0, 0);
    const ws = Object.entries(cal).map(([w, d]) => [+w, new Date(d + "T00:00:00")]).sort((a, b) => a[0] - b[0]);
    for (const [w, st] of ws) if (t >= st && t < new Date(st.getTime() + 7 * DAY)) return { w, st };
    if (t < ws[0][1]) return { before: true, w: ws[0][0], st: ws[0][1] };
    const nx = ws.find(x => x[1] > t); return nx ? { gap: true, w: nx[0], st: nx[1] } : { after: true, w: ws[ws.length - 1][0], st: ws[ws.length - 1][1] };
  }
  const SHORT = c => (c.subject === "Vật lý" ? "Lí " : c.subject === "Hóa học" ? "Hóa " : "Toán ") + c.grade.replace("Lớp ", "");
  async function initWeekBtn() {
    const b = document.getElementById("weekBtn"); if (!b) return;
    try { const T = await loadTuan(); const k = weekOf(T.cal);
      navNhan(b, k.gap ? "📅 Nghỉ" : k.before || k.after ? "📅 Lịch tuần" : `📅 Tuần ${k.w}`);
      b.title = k.gap ? `Đang nghỉ – tuần ${k.w} bắt đầu ${dmy(k.st)}` : k.before ? "Chưa vào năm học" : k.after ? "Đã hết năm học" : `Tuần ${k.w} (${dmy(k.st)} – ${dmy(new Date(k.st.getTime() + 6 * DAY))}): bấm xem tuần này học bài nào`;
      b.hidden = false; b.onclick = () => weekPop(k.w);
    } catch { b.hidden = true; }
  }
  async function weekPop(w) {
    const T = await loadTuan(); const now = weekOf(T.cal);
    let pick = store.get("lhm-week-class", "");
    document.querySelector(".weekPop")?.remove();
    const pop = document.createElement("div"); pop.className = "weekPop"; document.body.append(pop);
    const KIND = { lt: "📘 Lý thuyết", pp: "💡 Phương pháp", de: "📝 Bài tập" };
    const draw = () => {
      const st = new Date(T.cal[w] + "T00:00:00"), en = new Date(st.getTime() + 5 * DAY);
      const cls = T.classes.filter(c => !pick || SHORT(c) === pick);
      pop.innerHTML = `<div class="wpBox" role="dialog" aria-label="Tuần học">
        <div class="wpHead"><button class="btn sm" data-w="${w - 1}" ${w <= 1 ? "disabled" : ""}>◀</button>
          <div><b>Tuần ${w}</b>${w === now.w && !now.gap && !now.before && !now.after ? ' <span class="wpNow">tuần này</span>' : ""}<small>${dmy(st)} – ${dmy(en)}/${en.getFullYear()}</small></div>
          <button class="btn sm" data-w="${w + 1}" ${w >= 35 ? "disabled" : ""}>▶</button><button class="btn sm ghost wpX" aria-label="Đóng">✕</button></div>
        <div class="wpChips"><button class="chip${pick ? "" : " on"}" data-c="">Tất cả</button>${T.classes.map(c => `<button class="chip${pick === SHORT(c) ? " on" : ""}" data-c="${SHORT(c)}">${SHORT(c)}</button>`).join("")}</div>
        <div class="wpBody">${cls.map(c => {
          const its = c.weeks[w] || [];
          return `<section><h4>${esc(c.subject)} · ${esc(c.grade)}${isAdmin() ? ` <a class="wpPlan" href="#/f/${c.plan}">📅 Kế hoạch</a>` : ""}</h4>${its.length ? `<ul>${its.map(it => {
            const fs = it.f || []; const main = fs.filter(x => x[1] !== "dang"), dg = fs.filter(x => x[1] === "dang");
            const dup = k => main.filter(y => y[1] === k).length > 1;
            const chips = main.map(x => `<a class="wpF" href="#/f/${x[0]}">${dup(x[1]) && x[3] ? KIND[x[1]].slice(0, 2) + " " + esc(x[3]) : KIND[x[1]]}${x[2] ? ` <small>${x[2]} câu</small>` : ""}</a>`).join("")
              + (dg.length ? `<a class="wpF" href="#/f/${dg[0][0]}">📝 ${dg.length} dạng <small>${dg.reduce((a, x) => a + x[2], 0)} câu</small></a>` : "")
              + (isAdmin() && it.kh ? `<a class="wpF kh" href="#/f/${it.kh}">🗂 KHBD</a>` : "");
            return `<li><span class="wpT">${esc(it.t)}</span>${chips ? `<span class="wpFs">${chips}</span>` : ""}</li>`;
          }).join("")}</ul>` : '<p class="muted sm">Không có tiết.</p>'}</section>`;
        }).join("")}</div></div>`;
    };
    draw();
    pop.onclick = e => {
      if (e.target === pop || e.target.closest(".wpX") || e.target.closest("a")) { pop.remove(); return; }
      const wb = e.target.closest("[data-w]"); if (wb && !wb.disabled) { w = +wb.dataset.w; draw(); return; }
      const cb = e.target.closest("[data-c]"); if (cb) { pick = cb.dataset.c; store.set("lhm-week-class", pick); draw(); }
    };
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { pop.remove(); document.removeEventListener("keydown", k); } });
  }
  setTimeout(initWeekBtn, 300);

  // nút toàn màn hình trên thanh menu (ẩn ở máy không hỗ trợ, vd iPhone)
  { const b = document.getElementById("fsBtn"), de = document.documentElement;
    if (b && (de.requestFullscreen || de.webkitRequestFullscreen)) {
      b.hidden = false;
      const sync = () => { const on = !!fsEl(); b.innerHTML = on ? IC.exit : IC.full; b.title = on ? "Thoát toàn màn hình (Esc)" : "Toàn màn hình (F11)"; b.classList.toggle("on", on); };
      b.onclick = () => { fsEl() ? exitFull() : goFull(); };
      ["fullscreenchange", "webkitfullscreenchange"].forEach(ev => document.addEventListener(ev, sync)); sync();
    } }
  // đang toàn màn hình ở trang làm câu hỏi: giấu thanh đầu trang, chỉ còn câu hỏi và một nút thoát nhỏ
  function syncFs() {
    const on = !!fsEl() && /^#\/(f|thi)\//.test(location.hash); document.body.classList.toggle("fsOn", on);
    let x = document.getElementById("fsX"); if (on && !x) { x = document.createElement("button"); x.type = "button"; x.id = "fsX"; x.className = "fsX"; x.textContent = "Thoát"; x.title = "Thoát toàn màn hình"; x.onclick = exitFull; document.body.append(x); }
    dispatchEvent(new Event("lhm-fs"));
  }
  const canFs = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const isTablet = () => (matchMedia("(pointer: coarse)").matches || (/Android/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && Math.min(innerWidth, innerHeight) >= 560;
  ["fullscreenchange", "webkitfullscreenchange"].forEach(ev => document.addEventListener(ev, syncFs));
  // thoát toàn màn hình bằng nút Back / vuốt: trả nháp về cỡ thường
  ["fullscreenchange", "webkitfullscreenchange"].forEach(ev => document.addEventListener(ev, () => {
    if (fsEl()) return;
    for (const b of document.querySelectorAll(".draft.big")) { b.classList.remove("big"); const w = b.querySelector('[data-a="big"]'); if (w) { w.innerHTML = IC.full; w.title = "Toàn màn hình"; } }
    document.querySelectorAll('.q.split .draft [data-a="big"]').forEach(w => { w.innerHTML = IC.full; w.title = "Toàn màn hình"; });
    document.body.classList.remove("draftBig");
  }));
  function focusDraft(card, box) {
    if (card.classList.contains("focus")) return;
    const top = document.createElement("div"); top.className = "qTop";
    [...card.children].filter(c => c !== box && !c.matches(".solution,.sol")).forEach(c => top.append(c));
    card.prepend(top); card.classList.add("focus"); document.body.classList.add("focusOn");
  }
  function unfocusDraft(card) {
    if (card.classList.contains("studio")) return;
    const top = card.querySelector(":scope > .qTop"); if (!top) return;
    top.replaceWith(...top.childNodes); card.classList.remove("focus"); document.body.classList.remove("focusOn");
    card.scrollIntoView({ block: "start" });
  }
  // nền giấy (dùng khi ghép video; trên màn hình dùng CSS .dPane.bg-*). Toạ độ theo khung vẽ, s/ox/oy = zoom và dịch chuyển
  function drawPaper(g, kind, pw, ph, s, ox, oy, cw, ch) {
    if (!kind) return; g.save(); g.beginPath(); g.rect(0, 0, pw, ph); g.clip();
    const md = (a, m) => ((a % m) + m) % m;
    const line = (x1, y1, x2, y2, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    const grid = (st, c, lw, ax, ay) => { st *= s; for (let x = md(ax, st); x <= pw; x += st) line(x, 0, x, ph, c, lw); for (let y = md(ay, st); y <= ph; y += st) line(0, y, pw, y, c, lw); };
    const rows = (st, c, lw) => { st *= s; for (let y = md(oy, st); y <= ph; y += st) line(0, y, pw, y, c, lw); };
    if (kind === "li") grid(19, "#cfe0f1", 1, ox, oy); else if (kind === "ot") grid(38, "#b9cfe6", 1.2, ox, oy);
    else if (kind === "thua") rows(44, "#cfe0f1", 1.5); else if (kind === "day") rows(26, "#cfe0f1", 1.5);
    else if (kind === "cham") { const st = 24 * s; g.fillStyle = "#9fb6cf"; for (let x = md(ox, st); x <= pw; x += st) for (let y = md(oy, st); y <= ph; y += st) { g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); } }
    else if (kind === "oxy") { const cx = ox + cw * s / 2, cy = oy + ch * s / 2; grid(28, "#dbe6f2", 1, cx, cy); line(0, cy, pw, cy, "#1b2a3a", 2); line(cx, 0, cx, ph, "#1b2a3a", 2); }
    g.restore();
  }
  // Thanh kéo giữa đề và khung nháp/ghi chú: điện thoại dọc kéo lên xuống, màn hình ngang kéo sang hai bên; nhớ vị trí trên máy, bấm đúp về mặc định
  function draftGrip(card, box) {
    const g = document.createElement("div"); g.className = "dGrip"; g.tabIndex = 0; g.setAttribute("role", "separator"); g.setAttribute("aria-label", "Kéo để đổi cỡ khung nháp, ghi chú"); g.title = "Kéo để đổi cỡ khung, bấm đúp về mặc định"; g.innerHTML = "<i></i>"; box.prepend(g);
    const PK = "lhm-draft-size", P = store.get(PK, {}), row = () => card.classList.contains("focus"), lim = v => Math.round(Math.max(row() ? 9 : 18, Math.min(row() ? 88 : 80, v)) * 10) / 10;
    const put = () => { for (const [k, n] of [["y", "--dqy"], ["x", "--dqx"]]) P[k] ? card.style.setProperty(n, P[k]) : card.style.removeProperty(n); card.classList.toggle("dSized", !!P.y); };
    const now = () => { const r = card.getBoundingClientRect(), b = box.getBoundingClientRect(); return row() ? (b.top - r.top) / r.height * 100 : (b.left - r.left) / r.width * 100; };
    const to = v => { P[row() ? "y" : "x"] = lim(v); put(); };
    let off = null, raf = 0;
    g.onpointerdown = e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); const b = box.getBoundingClientRect(); off = row() ? e.clientY - b.top : e.clientX - b.left; g.classList.add("on"); };
    g.onpointermove = e => { if (off === null || raf) return; const y = e.clientY, x = e.clientX; raf = requestAnimationFrame(() => { raf = 0; if (off === null) return; const r = card.getBoundingClientRect(); to(row() ? (y - off - r.top) / r.height * 100 : (x - off - r.left) / r.width * 100); }); };
    g.onpointerup = g.onpointercancel = () => { if (off === null) return; off = null; g.classList.remove("on"); store.set(PK, P); };
    g.ondblclick = () => { delete P[row() ? "y" : "x"]; put(); store.set(PK, P); };
    g.onkeydown = e => { const k = { ArrowUp: -4, ArrowLeft: -4, ArrowDown: 4, ArrowRight: 4 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); to(now() + k); store.set(PK, P); } };
    put();
  }
  function toggleDraft(card) {
    const open = card.querySelector(".draft");
    if (open) { const wasSplit = card.classList.contains("split"); open.remove(); card.querySelector(".draftBtn")?.classList.remove("on"); card.classList.remove("split"); document.body.classList.remove("splitOn"); unfocusDraft(card);
      if (wasSplit && card._moved) { delete card._moved; const b = view().querySelector(".examBar") || view().querySelector(".fbar"); window.scrollTo({ top: card.getBoundingClientRect().top + scrollY - (b ? b.offsetHeight + 16 : 70) }); } // đã qua câu bằng ◀ ▶: đóng nháp thì trang dừng đúng câu đang xem
      return; }
    card.querySelector(".draftBtn")?.classList.add("on");
    const K = draftKey(card); let data = {}; try { data = JSON.parse(localStorage.getItem(K) || "{}"); } catch {}
    let imgBox = null; idb.get(K).then(v => { if (typeof v === "string" && v) { data.img = v; if (imgBox) imgBox(v); } });
    const box = document.createElement("div"); box.className = "draft";
    box.innerHTML = `<div class="dTabs"><button type="button" class="on" data-t="ve">🖊<span class="dl"> Bảng vẽ</span></button><button type="button" data-t="note">📝<span class="dl"> Ghi chú</span></button>
        <span class="dTools"><i data-c="#1b2a3a" class="on" style="--c:#1b2a3a"></i><i data-c="#1f63b0" style="--c:#1f63b0"></i><i data-c="#c0392b" style="--c:#c0392b"></i><i data-c="#1f9a63" style="--c:#1f9a63"></i><i data-c="hl" class="hlPen" style="--c:#ffe45c" title="Bút tô sáng (dạ quang)"></i>
        <select data-a="w" title="Nét"><option value="2">Mảnh</option><option value="3.5" selected>Vừa</option><option value="7">Đậm</option></select>
        <button type="button" data-a="erase" title="Tẩy">🧽</button><button type="button" data-a="img" title="Chèn hình vào bảng vẽ (hoặc dán Ctrl+V, kéo thả)">🖼<span class="dl"> Hình</span></button><button type="button" data-a="zout" title="Thu nhỏ">➖</button><button type="button" data-a="zreset" title="Về 100%" class="zPct">100%</button><button type="button" data-a="zin" title="Phóng to">➕</button><button type="button" data-a="pan" title="Di chuyển bản vẽ (kéo bằng 1 ngón/chuột)">✋</button><select data-a="bg" title="Nền giấy"><option value="">▦ Trắng</option><option value="li">Ô li</option><option value="ot">Ô tập (ô lớn)</option><option value="thua">Hàng kẻ thưa</option><option value="day">Hàng kẻ dày</option><option value="cham">Hàng chấm</option><option value="oxy">Trục Oxy + ô</option></select><button type="button" data-a="undo" title="Hoàn tác">↶</button><button type="button" data-a="clear" title="Xóa hết nét vẽ">🆑</button></span><span class="dWin"><button type="button" data-a="qprev" class="qMv" title="Câu trước, vẫn giữ bảng nháp (Alt+←)">◀<span class="dl"> Câu trước</span></button><button type="button" data-a="qnext" class="qMv" title="Câu sau, vẫn giữ bảng nháp (Alt+→)"><span class="dl">Câu sau </span>▶</button><button type="button" data-a="big" title="Phóng to / thu nhỏ">${IC.full}</button><button type="button" data-a="close" title="Đóng">✕</button></span></div>
      <div class="dPane" data-p="ve"><canvas></canvas></div>
      <div class="dPane" data-p="note" hidden><textarea placeholder="Ghi chú, tóm tắt, công thức… cho câu này (tự lưu trên máy)"></textarea></div>
      <p class="muted sm dHint">Nháp tự lưu trên máy này, không ảnh hưởng bài làm.</p>`;
    const ref = card.querySelector(":scope>.sol") || card.querySelector(".solution") || null; card.insertBefore(box, ref);
    draftGrip(card, box);
    // điện thoại xoay ngang: câu hỏi bên trái, nháp bên phải (toàn màn hình)
    const LAND = matchMedia("(orientation: landscape) and (max-height: 560px)");
    const split = () => { if (!box.isConnected) return LAND.removeEventListener("change", split); if (card.classList.contains("studio") || card.classList.contains("noteCard")) { card.classList.remove("split"); document.body.classList.remove("splitOn"); return; } const on = LAND.matches || !matchMedia("(orientation: portrait) and (max-width: 820px)").matches; card.classList.toggle("split", on); document.body.classList.toggle("splitOn", on); requestAnimationFrame(() => fit()); };
    LAND.addEventListener("change", split); requestAnimationFrame(split);
    card._layout = () => { split(); focus(); };
    // điện thoại dọc: chỉ còn câu này — đề ở trên (cuộn được), vùng nháp rộng phía dưới
    const PORT = matchMedia("(orientation: portrait) and (max-width: 820px)");
    const focus = () => { if (!box.isConnected) return PORT.removeEventListener("change", focus); split(); if (card.classList.contains("noteCard")) { requestAnimationFrame(() => fit()); return; } PORT.matches ? focusDraft(card, box) : unfocusDraft(card); requestAnimationFrame(() => fit()); };
    PORT.addEventListener("change", focus); requestAnimationFrame(focus);
    const cv = box.querySelector("canvas"), ctx2 = cv.getContext("2d"), ta = box.querySelector("textarea");
    // Hoàn tác bằng bản sao canvas (sao chép trên GPU) thay cho getImageData/putImageData (đọc 9MB về CPU mỗi nét -> khựng, nhất là khi đang ghi hình)
    const snapCv = () => { const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; c.getContext("2d").drawImage(cv, 0, 0); return c; };
    const putCv = c => { ctx2.save(); ctx2.setTransform(1, 0, 0, 1, 0, 0); ctx2.globalCompositeOperation = "source-over"; ctx2.globalAlpha = 1; ctx2.clearRect(0, 0, cv.width, cv.height); ctx2.drawImage(c, 0, 0); ctx2.restore(); if (c._full) full = c._full; };
    const vw = document.createElement("div"); vw.className = "dView"; cv.replaceWith(vw); vw.append(cv);
    let ZV = { s: 1, x: 0, y: 0 }; box._zv = () => ZV;
    ta.value = data.note || "";
    let full = null, inited = false, color = "#1b2a3a", width = 3.5, erase = false, drawing = false, last = null, undo = [], saveT = null;
    const save = () => { clearTimeout(saveT); saveT = setTimeout(async () => {
      const img = inited ? sync().toDataURL("image/png") : (data.img || ""); data.img = img; data.note = ta.value; data.w = cv.width;
      const small = { note: data.note, bg: data.bg, w: data.w, grid: data.grid, idb: 1 };
      try {
        if (!img && !data.note && !data.bg) { localStorage.removeItem(K); idb.del(K); return; }
        try { await idb.set(K, img); } catch { // không dùng được IndexedDB: quay về localStorage như cũ
          localStorage.setItem(K, JSON.stringify(data)); return; }
        try { localStorage.setItem(K, JSON.stringify(small)); } catch { try { localStorage.removeItem(K); localStorage.setItem(K, JSON.stringify(small)); } catch {} } // ảnh đã nằm an toàn trong IndexedDB: localStorage đầy cũng không báo lỗi
      } catch { toast("Bộ nhớ máy đầy, không lưu được nháp."); } }, 400); };
    // full: bản đầy đủ của trang khi khung vẽ đang nhỏ hơn (thu cửa sổ, xoay máy), để phần nằm ngoài khung không bị mất
    const sync = () => { if (!full) return cv; const f = full.getContext("2d"); f.clearRect(0, 0, cv.width, cv.height); f.drawImage(cv, 0, 0); return full; };
    const grow = (W, H) => { if (full && full.width >= W && full.height >= H) return; const o = sync(), n = document.createElement("canvas"); n.width = Math.max(W, o.width); n.height = Math.max(H, o.height); n.getContext("2d").drawImage(o, 0, 0); full = n; };
    const loadImg = v => { const im = new Image(); im.onload = () => {
      if (im.width > cv.width || im.height > cv.height) { grow(im.width, im.height); const f = sync().getContext("2d"); f.globalCompositeOperation = "destination-over"; f.drawImage(im, 0, 0); f.globalCompositeOperation = "source-over"; }
      ctx2.save(); ctx2.setTransform(1, 0, 0, 1, 0, 0); ctx2.globalCompositeOperation = "destination-over"; ctx2.drawImage(im, 0, 0); ctx2.restore(); }; im.src = v; };
    // khớp kích thước điểm ảnh của canvas với kích thước hiển thị (nếu lệch thì nét vẽ không theo con trỏ)
    const fit = () => {
      const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (inited && cv.width === W && cv.height === H) return;
      let keep = null;
      if (inited && cv.width && cv.height) { if (full || W < cv.width || H < cv.height) { grow(Math.max(W, cv.width), Math.max(H, cv.height)); keep = sync(); } else keep = snapCv(); }
      cv.width = W; cv.height = H; ctx2.setTransform(dpr, 0, 0, dpr, 0, 0); ctx2.lineCap = ctx2.lineJoin = "round";
      if (keep) { ctx2.save(); ctx2.setTransform(1, 0, 0, 1, 0, 0); ctx2.globalCompositeOperation = "source-over"; ctx2.drawImage(keep, 0, 0); ctx2.restore(); }
      else if (!inited && data.img) loadImg(data.img);
      inited = true; imgBox = loadImg;
    };
    requestAnimationFrame(fit); box._fit = fit;
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(cv);
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.clientWidth / r.width, y: (e.clientY - r.top) * cv.clientHeight / r.height, p: e.pressure > 0 && e.pointerType === "pen" ? e.pressure : .5 }; };
    let mid = null, tool = null, penSeen = false, drawId = null; // chống chạm tay: đã dùng bút thì ngón tay/lòng bàn tay không vẽ
    // bút tô sáng: màu vàng nhạt, chế độ "darken" nên tô chồng không bị đậm dần và không che chữ đã viết
    const hl = () => !erase && color === "hl", comp = () => erase ? "destination-out" : hl() ? "darken" : "source-over", ink = () => hl() ? "#ffe866" : color;
    cv.onpointerdown = e => {
      e.preventDefault();
      if (drawing && drawId !== null && e.pointerId !== drawId) return; // đang vẽ một nét thì bỏ qua chạm khác
      fit(); cv.setPointerCapture(e.pointerId); drawId = e.pointerId;
      if (tool) { drawing = tool.down(pos(e)) ? "tool" : false; return; }
      drawing = true; last = pos(e); mid = last;
      if (undo.length > 20) undo.shift(); undo.push(snapCv());
      // chấm một điểm ngay chỗ bấm
      ctx2.globalCompositeOperation = comp(); ctx2.fillStyle = ink();
      ctx2.beginPath(); ctx2.arc(last.x, last.y, (erase ? width * 5 : hl() ? width * 5 : width) / 2, 0, Math.PI * 2); ctx2.fill();
    };
    cv.onpointermove = e => {
      if (drawId !== null && e.pointerId !== drawId) return;
      if (drawing === "tool") return tool.move(pos(e), e);
      if (!drawing) return; const pts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      ctx2.globalCompositeOperation = comp(); ctx2.strokeStyle = ink();
      for (const ev of pts) {
        const p = pos(ev), m = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
        ctx2.lineWidth = erase || hl() ? width * 5 : width * (.6 + p.p * .8);
        ctx2.beginPath(); ctx2.moveTo(mid.x, mid.y); ctx2.quadraticCurveTo(last.x, last.y, m.x, m.y); ctx2.stroke();
        last = p; mid = m;
      }
    };
    ["touchstart", "touchmove"].forEach(t => cv.addEventListener(t, e => { if (e.touches.length === 1) e.preventDefault(); }, { passive: false }));
    cv.onpointerup = cv.onpointercancel = e => { if (drawId !== null && e.pointerId !== drawId) return; drawId = null; if (drawing === "tool") { drawing = false; return tool.up(); } if (drawing) { drawing = false; ctx2.beginPath(); ctx2.moveTo(mid.x, mid.y); ctx2.lineTo(last.x, last.y); ctx2.stroke(); save(); } };
    /* ===== phóng to / thu nhỏ / di chuyển bản vẽ ===== */
    const pane = vw.parentElement, pts = new Map(); let panMode = false, pan = null, gest = null;
    const clampV = () => { const W = pane.clientWidth, H = pane.clientHeight, s = ZV.s; ZV.x = s >= 1 ? Math.min(0, Math.max(W * (1 - s), ZV.x)) : Math.min(W * (1 - s), Math.max(0, ZV.x)); ZV.y = s >= 1 ? Math.min(0, Math.max(H * (1 - s), ZV.y)) : Math.min(H * (1 - s), Math.max(0, ZV.y)); };
    const applyV = () => { clampV(); vw.style.transform = `translate(${ZV.x}px,${ZV.y}px) scale(${ZV.s})`; const st = pane.style; st.setProperty("--zs", ZV.s); st.setProperty("--zx", ZV.x + "px"); st.setProperty("--zy", ZV.y + "px"); st.setProperty("--ox", (ZV.x + cv.clientWidth * ZV.s / 2) + "px"); st.setProperty("--oy", (ZV.y + cv.clientHeight * ZV.s / 2) + "px"); const z = box.querySelector(".zPct"); if (z) z.textContent = Math.round(ZV.s * 100) + "%"; };
    const zoomAt = (cx, cy, ns) => { ns = Math.max(.5, Math.min(6, ns)); ZV.x = cx - (cx - ZV.x) * ns / ZV.s; ZV.y = cy - (cy - ZV.y) * ns / ZV.s; ZV.s = ns; applyV(); };
    const zoomCenter = f => zoomAt(pane.clientWidth / 2, pane.clientHeight / 2, ZV.s * f);
    const rel = e => { const r = pane.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    vw.style.transformOrigin = "0 0";
    cv.addEventListener("wheel", e => { e.preventDefault(); const q = rel(e); zoomAt(q.x, q.y, ZV.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "pen") penSeen = true;
      const palm = penSeen && e.pointerType === "touch";
      if (penSeen && e.pointerType === "pen") { // bút: chỉ vẽ, không tính vào cử chỉ 2 ngón
        if (panMode || e.button === 1 || e.button === 2) { pan = { sx: e.clientX, sy: e.clientY, x: ZV.x, y: ZV.y }; cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); e.preventDefault(); }
        return;
      }
      if (palm && drawing) { e.stopImmediatePropagation(); e.preventDefault(); return; } // tay chạm khi bút đang viết
      pts.set(e.pointerId, rel(e));
      if (palm && pts.size === 1 && !panMode) { e.stopImmediatePropagation(); e.preventDefault(); return; } // 1 ngón/lòng tay: không vẽ
      if (pts.size === 2) {
        if (drawing === true && undo.length) putCv(undo.pop());
        if (drawing === "tool") try { tool.up(); } catch {}
        drawing = false; pan = null; const [a, b] = [...pts.values()];
        gest = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, s: ZV.s, x: ZV.x, y: ZV.y };
        e.stopImmediatePropagation(); e.preventDefault(); return;
      }
      if (panMode || e.button === 1 || e.button === 2) { pan = { sx: e.clientX, sy: e.clientY, x: ZV.x, y: ZV.y }; cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    cv.addEventListener("pointermove", e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, rel(e));
      if (gest && pts.size >= 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        const ns = Math.max(.5, Math.min(6, gest.s * d / gest.d));
        ZV.s = ns; ZV.x = cx - (gest.cx - gest.x) * ns / gest.s; ZV.y = cy - (gest.cy - gest.y) * ns / gest.s; applyV();
        e.stopImmediatePropagation(); return;
      }
      if (pan) { ZV.x = pan.x + e.clientX - pan.sx; ZV.y = pan.y + e.clientY - pan.sy; applyV(); e.stopImmediatePropagation(); }
    }, true);
    const endP = e => { pts.delete(e.pointerId); if (pts.size < 2) gest = null; if (pan) { pan = null; e.stopImmediatePropagation(); } };
    cv.addEventListener("pointerup", endP, true); cv.addEventListener("pointercancel", endP, true);
    box._zoom = { zin: () => zoomCenter(1.25), zout: () => zoomCenter(.8), reset: () => { ZV.s = 1; ZV.x = ZV.y = 0; applyV(); }, pan: () => { panMode = !panMode; cv.style.cursor = panMode ? "grab" : ""; return panMode; } };
    if (window.ResizeObserver) new ResizeObserver(() => applyV()).observe(pane);
    /* ===== chèn hình vào bảng vẽ: chọn file / dán Ctrl+V / kéo thả; kéo để dời, kéo góc để đổi cỡ, ✓ để đặt ===== */
    let ov = null;
    const endImg = () => { if (ov) { ov.el.remove(); ov = null; } };
    const addImg = file => {
      if (!file || !/^image\//.test(file.type)) { toast("Chỉ chèn được file hình (PNG, JPG…)."); return; }
      endImg(); fit();
      const url = URL.createObjectURL(file), im = new Image();
      im.onerror = () => { URL.revokeObjectURL(url); toast("Không đọc được hình này."); };
      im.onload = () => {
        URL.revokeObjectURL(url);
        // ảnh gốc đưa vào canvas nguồn (giảm còn tối đa 2000px) để xoay 90° / cắt trực tiếp trên điểm ảnh
        const kk = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight));
        let src = document.createElement("canvas"); src.width = Math.round(im.naturalWidth * kk); src.height = Math.round(im.naturalHeight * kk); src.getContext("2d").drawImage(im, 0, 0, src.width, src.height);
        const W = cv.clientWidth, H = cv.clientHeight, k = Math.min(1, W * .6 / src.width, H * .7 / src.height), w = src.width * k, h = src.height * k;
        const vx = (pane.clientWidth / 2 - ZV.x) / ZV.s, vy = (pane.clientHeight / 2 - ZV.y) / ZV.s;
        const st = { x: Math.max(0, Math.min(W - w, vx - w / 2)), y: Math.max(0, Math.min(H - h, vy - h / 2)), w, h, a: 0 };
        const el = document.createElement("div"); el.className = "dImg";
        el.innerHTML = `<div class="dImgRot"><i class="dImgA" title="Kéo để xoay"></i><i class="dImgH" title="Kéo để phóng to/thu nhỏ"></i><div class="dCrop" hidden></div></div>
          <div class="dImgBar"><button type="button" data-o="rl" class="btn sm" title="Xoay trái 90°">↺</button><button type="button" data-o="rr" class="btn sm" title="Xoay phải 90°">↻</button><button type="button" data-o="zo" class="btn sm" title="Thu nhỏ hình">➖</button><button type="button" data-o="zi" class="btn sm" title="Phóng to hình">➕</button><button type="button" data-o="crop" class="btn sm" title="Cắt hình">✂ Cắt</button><button type="button" data-o="ok" class="btn sm primary">✓ Đặt hình</button><button type="button" data-o="no" class="btn sm">✕ Bỏ</button></div>`;
        const rot = el.querySelector(".dImgRot"), crop = el.querySelector(".dCrop"); src.className = "dImgC"; rot.prepend(src);
        let cropOn = false, cr = null;
        const put = () => { el.style.cssText = `left:${st.x}px;top:${st.y}px;width:${st.w}px;height:${st.h}px`; rot.style.transform = `rotate(${st.a}rad)`; };
        const setCanvas = c => { src.replaceWith(c); c.className = "dImgC"; src = c; };
        put(); vw.append(el); ov = { el };
        const P = e => { const r = pane.getBoundingClientRect(); return { x: (e.clientX - r.left - ZV.x) / ZV.s, y: (e.clientY - r.top - ZV.y) / ZV.s }; };
        const scaleBy = f => { const cx = st.x + st.w / 2, cy = st.y + st.h / 2; st.w = Math.max(30, st.w * f); st.h = Math.max(30, st.h * f); st.x = cx - st.w / 2; st.y = cy - st.h / 2; put(); };
        const rot90 = dir => {
          const c = document.createElement("canvas"); c.width = src.height; c.height = src.width; const g = c.getContext("2d");
          g.translate(c.width / 2, c.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(src, -src.width / 2, -src.height / 2);
          const cx = st.x + st.w / 2, cy = st.y + st.h / 2; [st.w, st.h] = [st.h, st.w]; st.x = cx - st.w / 2; st.y = cy - st.h / 2; setCanvas(c); put();
        };
        const setCrop = on => {
          cropOn = on; cr = null; crop.hidden = !on; crop.style.cssText = ""; el.classList.toggle("cropping", on);
          const b = el.querySelector('[data-o="crop"]'); b.textContent = on ? "✂ Áp dụng cắt" : "✂ Cắt";
          if (on) { st.a = 0; put(); toast("Kéo trên hình để chọn vùng giữ lại, rồi bấm Áp dụng cắt."); }
        };
        let g = null;
        el.addEventListener("pointerdown", e => {
          if (e.target.closest(".dImgBar")) return; e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId);
          const p = P(e), cx = st.x + st.w / 2, cy = st.y + st.h / 2;
          if (cropOn) { const lx = Math.max(0, Math.min(st.w, p.x - st.x)), ly = Math.max(0, Math.min(st.h, p.y - st.y)); g = { m: "c", x0: lx, y0: ly }; cr = { x: lx, y: ly, w: 0, h: 0 }; return; }
          const t = e.target;
          g = t.classList.contains("dImgH") ? { m: "r", d0: Math.hypot(p.x - cx, p.y - cy) || 1, w: st.w, h: st.h } : t.classList.contains("dImgA") ? { m: "a" } : { m: "m", px: p.x, py: p.y, x: st.x, y: st.y };
        });
        el.addEventListener("pointermove", e => {
          if (!g) return; const p = P(e), cx = st.x + st.w / 2, cy = st.y + st.h / 2;
          if (g.m === "m") { st.x = g.x + p.x - g.px; st.y = g.y + p.y - g.py; }
          else if (g.m === "r") { const f = Math.hypot(p.x - cx, p.y - cy) / g.d0; st.w = Math.max(30, g.w * f); st.h = Math.max(30, g.h * f); st.x = cx - st.w / 2; st.y = cy - st.h / 2; }
          else if (g.m === "a") { let a = Math.atan2(p.y - cy, p.x - cx) + Math.PI / 2; const q = Math.PI / 2, n = Math.round(a / q); if (Math.abs(a - n * q) < .05) a = n * q; st.a = a; }
          else if (g.m === "c") { const lx = Math.max(0, Math.min(st.w, p.x - st.x)), ly = Math.max(0, Math.min(st.h, p.y - st.y)); cr = { x: Math.min(g.x0, lx), y: Math.min(g.y0, ly), w: Math.abs(lx - g.x0), h: Math.abs(ly - g.y0) }; crop.style.cssText = `left:${cr.x}px;top:${cr.y}px;width:${cr.w}px;height:${cr.h}px`; return; }
          put();
        });
        el.addEventListener("pointerup", () => { g = null; }); el.addEventListener("pointercancel", () => { g = null; });
        el.addEventListener("wheel", e => { e.preventDefault(); e.stopPropagation(); scaleBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
        el.addEventListener("click", e => {
          const b = e.target.closest("[data-o]"); if (!b) return; const o = b.dataset.o;
          if (o === "rl") return rot90(-1); if (o === "rr") return rot90(1); if (o === "zi") return scaleBy(1.15); if (o === "zo") return scaleBy(1 / 1.15);
          if (o === "crop") {
            if (!cropOn) return setCrop(true);
            if (!cr || cr.w < 8 || cr.h < 8) { toast("Hãy kéo chọn vùng cần giữ lại."); return; }
            const fx = src.width / st.w, fy = src.height / st.h, c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(cr.w * fx)); c.height = Math.max(1, Math.round(cr.h * fy));
            c.getContext("2d").drawImage(src, cr.x * fx, cr.y * fy, cr.w * fx, cr.h * fy, 0, 0, c.width, c.height);
            st.x += cr.x; st.y += cr.y; st.w = cr.w; st.h = cr.h; setCanvas(c); setCrop(false); put(); return;
          }
          if (o === "ok") {
            if (undo.length > 20) undo.shift(); undo.push(snapCv());
            ctx2.save(); ctx2.globalCompositeOperation = "source-over"; ctx2.translate(st.x + st.w / 2, st.y + st.h / 2); ctx2.rotate(st.a); ctx2.drawImage(src, -st.w / 2, -st.h / 2, st.w, st.h); ctx2.restore(); save();
          }
          endImg();
        });
      };
      im.src = url;
    };
    box._addImg = addImg;
    /* ===== thước thẳng (có hít nét vẽ theo cạnh thước) và thước đo độ ===== */
    const CM = 37.8, RH = 46, RB = 12; let RUL = null, PRO = null;
    const Pz = e => { const r = pane.getBoundingClientRect(); return { x: (e.clientX - r.left - ZV.x) / ZV.s, y: (e.clientY - r.top - ZV.y) / ZV.s }; };
    const NS = "http://www.w3.org/2000/svg";
    const snapA = a => { const q = Math.PI / 12, n = Math.round(a / q); return Math.abs(a - n * q) < .045 ? n * q : a; };
    const rulerSvg = L => {
      const n = Math.round(L / CM * 10); let t = `<rect x="0.5" y="0.5" width="${L - 1}" height="${RH - 1}" rx="4" fill="#ffe9a8" fill-opacity=".9" stroke="#c9a227"/>`;
      for (let i = 0; i <= n; i++) { const x = i * CM / 10, big = i % 10 === 0, half = i % 5 === 0; t += `<line x1="${x}" y1="0" x2="${x}" y2="${big ? 20 : half ? 14 : 9}" stroke="#5a4a14" stroke-width="${big ? 1.4 : 1}"/>`; if (big && i > 0 && i < n) t += `<text x="${x}" y="33" font-size="11" text-anchor="middle" fill="#5a4a14" font-family="system-ui,sans-serif">${i / 10}</text>`; }
      return `<svg class="rBody" width="${L}" height="${RH}" viewBox="0 0 ${L} ${RH}" style="top:${RB}px">${t}<text x="${L - 8}" y="40" font-size="10" text-anchor="end" fill="#5a4a14" font-family="system-ui,sans-serif">cm</text></svg>`;
    };
    const toggleRuler = () => {
      if (RUL) { RUL.el.remove(); RUL.lab?.remove(); RUL = null; return false; }
      const st = { L: 20 * CM, a: 0, x: 0, y: 0 }; const el = document.createElement("div"); el.className = "dTool dRuler";
      const W = () => st.L, Hh = () => RH + RB * 2;
      const draw = () => { el.style.cssText = `left:${st.x}px;top:${st.y}px;width:${W()}px;height:${Hh()}px;transform:rotate(${st.a}rad)`; };
      const build = () => { el.innerHTML = rulerSvg(st.L) + '<div class="zTop"></div><div class="zMid" title="Kéo để dời thước"></div><div class="zBot"></div><i class="rPin" title="Ghim đầu thước vào tâm thước đo độ">📌</i><i class="rRot" title="Kéo để xoay"></i><i class="rLen" title="Kéo để đổi độ dài"></i>'; el.classList.toggle("pinned", !!st.pin); if (st.pin) place(); else draw(); };
      const cen = () => ({ x: st.x + W() / 2, y: st.y + Hh() / 2 });
      const unpin = () => { st.pin = false; el.classList.remove("pinned"); if (RUL && RUL.lab) RUL.lab.hidden = true; const b = el.querySelector(".rPin"); if (b) b.title = "Ghim đầu thước vào tâm thước đo độ"; };
      const place = () => { // đầu thước (mép vẽ) luôn đặt đúng tâm thước đo độ
        if (!PRO) return unpin(); const c = PRO.c0(), co = Math.cos(st.a), si = Math.sin(st.a), dx = W() / 2, dy = Hh() / 2 - RB;
        st.x = c.x + co * dx - si * dy - W() / 2; st.y = c.y + si * dx + co * dy - Hh() / 2; draw();
        let th = Math.round(-(st.a - PRO.ang()) * 180 / Math.PI) % 360; if (th < 0) th += 360; if (RUL && RUL.lab) { RUL.lab.hidden = false; RUL.lab.textContent = "Góc thước: " + th + "°"; }
      };
      const aimPin = p => { const c = PRO.c0(), a0 = Math.atan2(p.y - c.y, p.x - c.x), d = Math.round(-(a0 - PRO.ang()) * 180 / Math.PI); st.a = PRO.ang() - d * Math.PI / 180; place(); };
      const loc = p => { const c = cen(), dx = p.x - c.x, dy = p.y - c.y, co = Math.cos(st.a), si = Math.sin(st.a); return { x: co * dx + si * dy + W() / 2, y: -si * dx + co * dy + Hh() / 2 }; };
      const wor = (lx, ly) => { const c = cen(), dx = lx - W() / 2, dy = ly - Hh() / 2, co = Math.cos(st.a), si = Math.sin(st.a); return { x: c.x + co * dx - si * dy, y: c.y + si * dx + co * dy }; };
      const vx = (pane.clientWidth / 2 - ZV.x) / ZV.s, vy = (pane.clientHeight / 2 - ZV.y) / ZV.s;
      st.x = Math.max(0, vx - W() / 2); st.y = Math.max(0, vy - Hh() / 2); build(); vw.append(el); RUL = { el };
      const lab = document.createElement("div"); lab.className = "dAng"; lab.hidden = true; pane.append(lab); RUL.lab = lab;
      let g = null;
      el.addEventListener("pointerdown", e => {
        const t = e.target; if (!t.closest(".zTop,.zMid,.zBot,.rRot,.rLen,.rPin")) return; e.preventDefault(); e.stopPropagation();
        if (t.classList.contains("rPin")) {
          if (st.pin) { unpin(); return; }
          if (!PRO) { toast("Hãy bật thước đo độ (◠) trước, rồi ghim thước vào tâm của nó."); return; }
          PRO.lock(true); st.pin = true; el.classList.add("pinned"); t.title = "Bỏ ghim (thước di chuyển tự do)"; st.a = PRO.ang(); place(); toast("Đã khóa thước đo độ. Kéo thước để quay quanh tâm, số đo hiện ở góc trên; vẽ sát cạnh thước để kẻ góc."); return;
        }
        el.setPointerCapture(e.pointerId); const p = Pz(e);
        if (t.classList.contains("zMid") && st.pin) g = { m: "pr" };
        else if (t.classList.contains("zMid")) g = { m: "m", px: p.x, py: p.y, x: st.x, y: st.y };
        else if (t.classList.contains("rRot")) g = { m: "r" }; else if (t.classList.contains("rLen")) g = { m: "l", p0: wor(0, Hh() / 2) };
        else { // hít nét vẽ theo cạnh thước
          fit(); const top = t.classList.contains("zTop"), ly = top ? RB - width / 2 - .5 : RB + RH + width / 2 + .5, lx = Math.max(0, Math.min(W(), loc(p).x));
          if (undo.length > 20) undo.shift(); undo.push(snapCv()); g = { m: "d", ly, x0: lx };
        }
      });
      el.addEventListener("pointermove", e => {
        if (!g) return; const p = Pz(e);
        if (g.m === "pr" || (g.m === "r" && st.pin && PRO)) aimPin(p);
        else if (g.m === "m") { st.x = g.x + p.x - g.px; st.y = g.y + p.y - g.py; draw(); }
        else if (g.m === "r") { const c = cen(); st.a = snapA(Math.atan2(p.y - c.y, p.x - c.x) + Math.PI); draw(); }
        else if (g.m === "l") { const l = loc(p).x; const nl = Math.max(5, Math.min(40, Math.round(l / CM))) * CM; if (nl !== st.L) { st.L = nl; const c = { x: g.p0.x + Math.cos(st.a) * nl / 2, y: g.p0.y + Math.sin(st.a) * nl / 2 }; st.x = c.x - nl / 2; st.y = c.y - Hh() / 2; build(); } }
        else if (g.m === "d") {
          const lx = Math.max(0, Math.min(W(), loc(p).x)), a = wor(g.x0, g.ly), b = wor(lx, g.ly);
          putCv(undo[undo.length - 1]); ctx2.save(); ctx2.globalCompositeOperation = erase ? "destination-out" : "source-over"; ctx2.strokeStyle = color; ctx2.lineWidth = erase ? width * 5 : width; ctx2.lineCap = "round";
          ctx2.beginPath(); ctx2.moveTo(a.x, a.y); ctx2.lineTo(b.x, b.y); ctx2.stroke(); ctx2.restore();
        }
      });
      const up = () => { if (g && g.m === "d") save(); g = null; }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      return true;
    };
    const protSvg = R => {
      const cx = R + 12, cy = R + 30; let t = `<path d="M${cx - R},${cy} A${R},${R} 0 0 1 ${cx + R},${cy} Z" fill="#9ccaff" fill-opacity=".28" stroke="#3a7bd5" stroke-width="1.5"/><path d="M${cx - R * .42},${cy} A${R * .42},${R * .42} 0 0 1 ${cx + R * .42},${cy}" fill="none" stroke="#3a7bd5" stroke-opacity=".5"/>`;
      const pt = (r, d) => [cx + r * Math.cos(d * Math.PI / 180), cy - r * Math.sin(d * Math.PI / 180)];
      for (let d = 0; d <= 180; d++) { const L = d % 10 === 0 ? 14 : d % 5 === 0 ? 10 : 6, [x1, y1] = pt(R, d), [x2, y2] = pt(R - L, d); t += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#1d4f91" stroke-width="${d % 10 === 0 ? 1.3 : .8}"/>`; }
      for (let d = 0; d <= 180; d += 10) { const [x, y] = pt(R - 25, d), [x2, y2] = pt(R * .42 + 12, d); t += `<text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" font-size="10" text-anchor="middle" fill="#1d4f91" font-family="system-ui,sans-serif">${d}</text><text x="${x2.toFixed(1)}" y="${(y2 + 3.5).toFixed(1)}" font-size="9" text-anchor="middle" fill="#7a8aa0" font-family="system-ui,sans-serif">${180 - d}</text>`; }
      for (let d = 0; d <= 180; d += 30) { const [x, y] = pt(R, d), [x2, y2] = pt(R * .42, d); t += `<line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#3a7bd5" stroke-opacity=".25"/>`; }
      t += `<line x1="${cx - R - 8}" y1="${cy}" x2="${cx + R + 8}" y2="${cy}" stroke="#1d4f91"/><circle cx="${cx}" cy="${cy}" r="3" fill="#c0392b"/>`;
      return `<svg class="pBody" width="${2 * R + 24}" height="${R + 54}" viewBox="0 0 ${2 * R + 24} ${R + 54}">${t}</svg>`;
    };
    const toggleProt = () => {
      if (PRO) { PRO.el.remove(); PRO = null; return false; }
      const st = { R: 170, a: 0, x: 0, y: 0 }; const el = document.createElement("div"); el.className = "dTool dProt";
      const cx = () => st.R + 12, cy = () => st.R + 30, c0 = () => ({ x: st.x + cx(), y: st.y + cy() });
      const pl = p => { const c = c0(), dx = p.x - c.x, dy = p.y - c.y, co = Math.cos(st.a), si = Math.sin(st.a); return { x: co * dx + si * dy, y: -si * dx + co * dy }; };
      const draw = () => { el.style.cssText = `left:${st.x}px;top:${st.y}px;width:${2 * st.R + 24}px;height:${st.R + 54}px;transform-origin:${cx()}px ${cy()}px;transform:rotate(${st.a}rad)`; };
      const build = () => { el.innerHTML = protSvg(st.R) + `<i class="pBase" title="Vẽ thẳng dọc đáy thước" style="left:${cx() - st.R - 8}px;top:${cy() - 9}px;width:${2 * st.R + 16}px"></i><i class="pCen" title="Bấm giữ ở tâm rồi kéo để vẽ tia và ghi số đo góc" style="left:${cx() - 14}px;top:${cy() - 14}px"></i><i class="pLock" title="Khóa cố định thước đo độ" style="left:${cx() - st.R}px;top:${cy() + 8}px">${st.lock ? "🔒" : "🔓"}</i><i class="pMove" title="Kéo để dời thước đo độ" style="left:${cx() - 15}px;top:${cy() - 36}px">✥</i><i class="pRot" title="Kéo để xoay" style="left:${cx() + st.R + 6}px;top:${cy() - 14}px"></i><i class="pSize" title="Kéo để đổi cỡ" style="left:${cx() - 10}px;top:6px"></i>`; draw(); };
      const vx = (pane.clientWidth / 2 - ZV.x) / ZV.s, vy = (pane.clientHeight / 2 - ZV.y) / ZV.s;
      st.x = Math.max(0, vx - cx()); st.y = Math.max(0, vy - cy() + 40); build(); vw.append(el);
      const lock = on => { st.lock = on; el.classList.toggle("locked", on); const l = el.querySelector(".pLock"); if (l) { l.textContent = on ? "🔒" : "🔓"; l.title = on ? "Mở khóa để dời/xoay thước đo độ" : "Khóa cố định thước đo độ"; } };
      PRO = { el, c0, lock, ang: () => st.a, locked: () => !!st.lock };
      el.addEventListener("click", e => { if (e.target.classList.contains("pLock")) lock(!st.lock); });
      let g = null;
      el.addEventListener("pointerdown", e => {
        const t = e.target; if (!t.classList.contains("pMove") && !t.classList.contains("pRot") && !t.classList.contains("pSize") && !t.classList.contains("pCen") && !t.classList.contains("pBase")) return; e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); const p = Pz(e);
        if (t.classList.contains("pCen") || t.classList.contains("pBase")) {
          fit(); if (undo.length > 20) undo.shift(); undo.push(snapCv());
          g = t.classList.contains("pCen") ? { m: "ray" } : { m: "base", x0: Math.max(-st.R - 8, Math.min(st.R + 8, pl(p).x)) }; return;
        }
        g = t.classList.contains("pMove") ? { m: "m", px: p.x, py: p.y, x: st.x, y: st.y } : t.classList.contains("pRot") ? { m: "r" } : { m: "s", c: c0(), R: st.R, d0: Math.hypot(p.x - c0().x, p.y - c0().y) || 1 };
      });
      el.addEventListener("pointermove", e => {
        if (!g) return; const p = Pz(e);
        if (g.m === "ray" || g.m === "base") {
          const c = c0(), co = Math.cos(st.a), si = Math.sin(st.a), W2 = (lx, ly) => ({ x: c.x + co * lx - si * ly, y: c.y + si * lx + co * ly });
          putCv(undo[undo.length - 1]); ctx2.save(); ctx2.globalCompositeOperation = erase ? "destination-out" : "source-over"; ctx2.strokeStyle = ctx2.fillStyle = color; ctx2.lineWidth = erase ? width * 5 : width; ctx2.lineCap = "round";
          if (g.m === "base") { const lx = Math.max(-st.R - 8, Math.min(st.R + 8, pl(p).x)), a1 = W2(g.x0, 0), b1 = W2(lx, 0); ctx2.beginPath(); ctx2.moveTo(a1.x, a1.y); ctx2.lineTo(b1.x, b1.y); ctx2.stroke(); }
          else {
            const q = pl(p); let th = q.y > 0 ? (q.x >= 0 ? 0 : 180) : Math.round(Math.atan2(-q.y, q.x) * 180 / Math.PI); th = Math.max(0, Math.min(180, th));
            const len = Math.max(24, Math.hypot(q.x, q.y)), r = th * Math.PI / 180, e1 = W2(len * Math.cos(r), -len * Math.sin(r));
            ctx2.beginPath(); ctx2.moveTo(c.x, c.y); ctx2.lineTo(e1.x, e1.y); ctx2.stroke();
            if (th > 0 && th < 180) { ctx2.lineWidth = Math.max(1.5, width * .6); ctx2.beginPath(); ctx2.arc(c.x, c.y, 34, st.a - r, st.a, false); ctx2.stroke();
              ctx2.font = "700 15px system-ui,sans-serif"; ctx2.textAlign = "center"; ctx2.textBaseline = "middle"; const lp = W2(56 * Math.cos(r / 2), -56 * Math.sin(r / 2)); ctx2.fillText(th + "°", lp.x, lp.y); }
          }
          ctx2.restore(); return;
        }
        if (g.m === "m") { st.x = g.x + p.x - g.px; st.y = g.y + p.y - g.py; draw(); }
        else if (g.m === "r") { const c = c0(); st.a = snapA(Math.atan2(p.y - c.y, p.x - c.x)); draw(); }
        else { const nr = Math.max(80, Math.min(420, Math.round(g.R * Math.hypot(p.x - g.c.x, p.y - g.c.y) / g.d0))); if (nr !== st.R) { st.R = nr; st.x = g.c.x - cx(); st.y = g.c.y - cy(); build(); } }
      });
      const up = () => { if (g && (g.m === "ray" || g.m === "base")) save(); g = null; }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      return true;
    };
    box.addEventListener("click", e => {
      const b = e.target.closest('.dRail [data-k="ruler"],.dRail [data-k="prot"]'); if (!b) return;
      const on = b.dataset.k === "ruler" ? toggleRuler() : toggleProt(); b.classList.toggle("on", on);
    });
    const onPaste = e => {
      if (!box.isConnected) return document.removeEventListener("paste", onPaste);
      if (e.target.closest?.("textarea,input")) return;
      const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); addImg(f); }
    };
    document.addEventListener("paste", onPaste);
    pane.addEventListener("dragover", e => { if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); });
    pane.addEventListener("drop", e => { const f = e.dataTransfer?.files?.[0]; if (f && /^image\//.test(f.type)) { e.preventDefault(); addImg(f); } });
    ta.oninput = save;
    box.querySelector(".dTabs").onclick = e => {
      const t = e.target.closest("[data-t]"), c = e.target.closest("[data-c]"), a = e.target.closest("[data-a]");
      if (t) { box.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", x === t)); box.querySelectorAll(".dPane").forEach(p => p.hidden = p.dataset.p !== t.dataset.t); box.querySelector(".dTools").style.visibility = t.dataset.t === "ve" ? "" : "hidden"; if (t.dataset.t === "note") ta.focus(); else requestAnimationFrame(fit); }
      if (c) { color = c.dataset.c; erase = false; box.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("on", x === c)); box.querySelector('[data-a="erase"]').classList.remove("on"); }
      if (!a) return;
      if (a.dataset.a === "erase") { erase = !erase; a.classList.toggle("on", erase); }
      
      if (a.dataset.a === "img") { const fi = document.createElement("input"); fi.type = "file"; fi.accept = "image/*"; fi.onchange = () => box._addImg(fi.files[0]); fi.click(); }
      if (a.dataset.a === "zin") box._zoom.zin();
      if (a.dataset.a === "zout") box._zoom.zout();
      if (a.dataset.a === "zreset") box._zoom.reset();
      if (a.dataset.a === "pan") a.classList.toggle("on", box._zoom.pan());
      if (a.dataset.a === "undo" && undo.length) { putCv(undo.pop()); save(); }
      if (a.dataset.a === "clear" && confirm("Xóa hết nét vẽ trên bảng này? Bấm Hoàn tác để lấy lại.")) { const c0 = snapCv(); c0._full = sync() === cv ? null : full; undo.push(c0); full = null; ctx2.clearRect(0, 0, cv.width, cv.height); save(); }
      if (a.dataset.a === "big") {
        // điện thoại xoay ngang: giữ câu hỏi bên trái, chỉ ẩn thanh trình duyệt; máy tính, iPad, màn dọc: bảng nháp phủ kín màn hình
        const keepQ = card.classList.contains("split") && matchMedia("(orientation: landscape) and (max-height: 560px)").matches;
        const on = !(box.classList.contains("big") || (keepQ && fsEl()));
        if (!keepQ) { box.classList.toggle("big", on); document.body.classList.toggle("draftBig", on); }
        on ? goFull() : exitFull(); a.textContent = on ? "🗗" : "⛶"; a.title = on ? "Thu nhỏ" : "Toàn màn hình";
        requestAnimationFrame(fit); setTimeout(fit, 400);
      }
      if (a.dataset.a === "close") { if (box.classList.contains("big")) document.body.classList.remove("draftBig"); exitFull(); save(); toggleDraft(card); }
      if (a.dataset.a === "qprev" || a.dataset.a === "qnext") { save(); moveDraft(card, a.dataset.a === "qnext" ? 1 : -1, { tab: box.querySelector("[data-t].on")?.dataset.t, color, width, erase, big: box.classList.contains("big") }); }
    };
    markEnds(card, box);
    { const tl = box.querySelector(".dTools"); tl.addEventListener("wheel", e => { if (tl.scrollWidth > tl.clientWidth + 2 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tl.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); } // thanh công cụ hẹp: lăn chuột để xem các nút bị khuất
    const BGS = ["li", "ot", "thua", "day", "cham", "oxy"];
    const setBg = v => { BGS.forEach(b => vw.parentElement.classList.toggle("bg-" + b, b === v)); vw.parentElement.dataset.bg = v || ""; data.bg = v || ""; box.querySelector('[data-a="bg"]').value = v || ""; };
    setBg(data.bg || (data.grid ? "li" : ""));
    box.querySelector('[data-a="bg"]').onchange = e => { setBg(e.target.value); save(); };
    box.querySelector('[data-a="w"]').onchange = e => { width = +e.target.value; };
    // công cụ thêm: hình phẳng 2D, hình 3D, máy tính
    const pushUndo = () => { if (undo.length > 20) undo.shift(); undo.push(snapCv()); };
    const api = { box, cv, ctx: ctx2, color: () => color === "hl" ? "#d9a400" : color, width: () => width, save, pushUndo, isAdmin, setTool: t => { tool = t; erase = false; box.querySelector('[data-a="erase"]')?.classList.remove("on"); },
      appendNote: t => { ta.value = (ta.value ? ta.value.replace(/\s*$/, "\n") : "") + t; save(); },
      stemText: () => (card.querySelector(".stem")?.innerText || "").trim(),
      ai: async parts => { await loadAdminJs(); return window.LHMAdmin.aiRaw(parts); },
      stamp: img => { fit(); pushUndo(); const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(1, (w - 20) / img.width, (h - 20) / img.height); ctx2.save(); ctx2.globalCompositeOperation = "source-over"; ctx2.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k); ctx2.restore(); save(); } };
    loadTools().then(() => window.LHMTools.attach(api)).catch(() => {});
  }
  // chuyển sang câu trước/sau mà bảng nháp vẫn mở: mỗi câu giữ trang nháp riêng, mang theo thẻ đang mở, màu, nét, chế độ phóng to
  const draftCards = card => [...(card.closest(".doc") || document).querySelectorAll(".q")].filter(c => c === card || (!c.hidden && c.querySelector(".draftBtn") && !c.classList.contains("noteCard") && c.getClientRects().length));
  const draftSib = (card, d) => { const a = draftCards(card), i = a.indexOf(card); return i < 0 ? null : a[i + d] || null; };
  function markEnds(card, box) { for (const [k, d] of [["qprev", -1], ["qnext", 1]]) box.querySelector(`[data-a="${k}"]`)?.classList.toggle("end", !draftSib(card, d)); }
  function moveDraft(card, d, st) {
    if (card.classList.contains("studio") || card.classList.contains("noteCard")) return;
    const to = draftSib(card, d); if (!to) { toast(d > 0 ? "Đây là câu cuối." : "Đây là câu đầu."); return; }
    toggleDraft(card); // đóng câu cũ (nháp đã lưu), không thoát toàn màn hình
    to.scrollIntoView({ block: "start" });
    if (!to.querySelector(".draft")) toggleDraft(to); to._moved = 1;
    const nb = to.querySelector(".draft"); if (!nb) return;
    if (st.color) nb.querySelector(`.dTools [data-c="${st.color}"]`)?.click();
    const w = nb.querySelector('[data-a="w"]'); if (w && st.width) { w.value = String(st.width); w.dispatchEvent(new Event("change")); }
    if (st.erase) nb.querySelector('[data-a="erase"]')?.click();
    if (st.tab === "note") nb.querySelector('[data-t="note"]')?.click();
    if (st.big) { nb.classList.add("big"); document.body.classList.add("draftBig"); const b = nb.querySelector('[data-a="big"]'); if (b) { b.textContent = "🗗"; b.title = "Thu nhỏ"; } requestAnimationFrame(() => nb._fit?.()); }
    else document.body.classList.remove("draftBig");
    markDrafts(card.closest(".doc") || document);
    const no = to.querySelector(".qno")?.textContent; if (no) toast(no + (to.dataset.type && to.dataset.type !== card.dataset.type && TYPE_NAME[to.dataset.type] ? " · " + TYPE_NAME[to.dataset.type] : ""));
  }
  // Alt+← / Alt+→: qua câu khác khi đang mở nháp
  document.addEventListener("keydown", e => {
    if (!e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const box = document.querySelector(".q.split > .draft, .q.focus > .draft") || (document.querySelectorAll(".draft").length === 1 ? document.querySelector(".draft") : null); if (!box) return;
    const b = box.querySelector(`[data-a="${e.key === "ArrowRight" ? "qnext" : "qprev"}"]`); if (!b) return; e.preventDefault(); b.click();
  });
  const loadTools = () => window.LHMTools ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/tools.js?v=5"; s.onload = res; s.onerror = rej; document.head.append(s); });
  // đánh dấu những câu đã có nháp
  function markDrafts(root = document) {
    for (const c of root.querySelectorAll(".q")) { let has = false; try { has = !!localStorage.getItem(draftKey(c)); } catch {} c.querySelector(".draftBtn")?.classList.toggle("has", has); }
  }
  document.addEventListener("click", e => { const b = e.target.closest(".draftBtn"); if (b) { e.preventDefault(); toggleDraft(b.closest(".q")); } });

  function initUnlock() {
    $("#unlockBtn").onclick = openUnlock; $("#vipBtn").onclick = openVip;
    $("#vipMoveBtn").onclick = async () => {
      const name = $("#vipMoveName").value.trim(), phone = $("#vipPhone").value.trim(), out = $("#vipMoveOut"), b = $("#vipMoveBtn");
      if (!name || !phone) { out.textContent = "Nhập số điện thoại (ô trên) và họ tên."; return; }
      b.disabled = true; out.textContent = "Đang tạo yêu cầu…";
      try {
        const r = await vipApi("/api/vip/reset-request", { name, phone });
        const text = `Thầy ơi, em xin đổi máy VIP.\nHọ tên: ${name}\nSĐT: ${phone}\nMã máy mới: ${r.deviceRef}\nLink: ${r.link}`;
        out.innerHTML = `Đã tạo yêu cầu (mã máy <b>${esc(r.deviceRef)}</b>, link dùng trong 24 giờ).<br><button type="button" class="btn sm" id="vipMoveCopy">📋 Sao chép tin nhắn</button> <a class="btn sm vipb" href="https://zalo.me/0946111107" target="_blank" rel="noopener">💬 Mở Zalo thầy</a>`;
        $("#vipMoveCopy").onclick = async () => { try { await copyText(text); toast("Đã sao chép. Dán vào Zalo gửi thầy."); } catch { prompt("Sao chép tin nhắn này gửi thầy:", text); } };
      } catch (e) { out.textContent = e.message; } finally { b.disabled = false; }
    };
    $("#tabHs").onclick = () => setLoginMode("hs"); $("#tabAd").onclick = () => setLoginMode("ad"); $("#tabLd").onclick = () => setLoginMode("ld");
    $("#admPw").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#vipOk").click(); } });
    $("#vipPhone").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#vipPin").focus(); } });
    $("#vipDlg").addEventListener("submit", async e => {
      if (e.submitter?.value !== "ok") return; e.preventDefault();
      if (loginMode === "ad" || loginMode === "ld") {
        const msg = $("#vipMsg"), btn = $("#vipOk"); btn.disabled = true; msg.textContent = "Đang kiểm tra…";
        try {
          await loadAdminJs();
          if (loginMode === "ld" && !/^LK-/i.test($("#admPw").value.trim())) { msg.textContent = "Khóa trưởng nhóm bắt đầu bằng LK-."; return; }
          const r = await window.LHMAdmin.login($("#admPw").value, $("#vipRemember").checked);
          if (r === "nopw") { $("#vipDlg").close(); location.hash = "#/admin"; return; }
          if (!r) { msg.textContent = "Sai mật khẩu ADMIN."; $("#admPw").select(); return; }
          $("#vipDlg").close(); syncUnlock(); toast(loginMode === "ld" ? "Đã đăng nhập trưởng nhóm." : "Đã đăng nhập ADMIN.");
          if (location.hash.split("?")[0] === "#/admin") route(); else location.hash = "#/admin";
        } catch (err) { msg.textContent = err.message; } finally { btn.disabled = false; }
        return;
      }
      const phone = $("#vipPhone").value.trim(), pin = $("#vipPin").value.trim(), msg = $("#vipMsg"), btn = $("#vipOk");
      if (!/^\+?\d[\d .]{8,13}$/.test(phone)) { msg.textContent = "Ô đầu tiên là số điện thoại (chỉ gồm chữ số), không phải tên."; return; }
      if (!phone || !/^\d{6}$/.test(pin)) { msg.textContent = "Nhập số điện thoại và PIN 6 số."; return; }
      btn.disabled = true; msg.textContent = "Đang xác thực…";
      try {
        const r = await vipApi("/api/vip/pin-login", { phone, pin, remember: $("#vipRemember").checked });
        if (r.deviceBound !== true || !/^[a-f0-9]{48}$/.test(r.token || "")) throw Error("Phiên VIP không hợp lệ.");
        await vipCheck(r.token);
        try { sessionStorage.setItem("lhm-online-vip-token", r.token); localStorage.setItem("lhm-vip-phone", phone); if ($("#vipRemember").checked) localStorage.setItem(VIP_SESSION, JSON.stringify({ token: r.token, expires: vipState.expires, trial: vipState.trial })); } catch {}
        $("#vipDlg").close(); syncUnlock(); toast("Đã đăng nhập. Bấm vào tên em để xem gói và tiến trình."); route();
      } catch (err) { msg.textContent = err.status === 404 ? "Máy chủ chưa hỗ trợ PIN. Liên hệ thầy." : err.message; $("#vipMove").hidden = err.status !== 403; }
      finally { btn.disabled = false; }
    });
    $("#unlockDlg").addEventListener("submit", async e => {
      if (e.submitter?.value !== "ok") return; e.preventDefault();
      if (await checkCode($("#unlockCode").value)) { localStorage.setItem(UNLOCK_KEY, UNLOCK_HASH); $("#unlockDlg").close(); syncUnlock(); toast("Đã mở đáp án và lời giải trên máy này."); route(); }
      else $("#unlockMsg").textContent = "Mã chưa đúng. Liên hệ thầy qua Zalo 0946 111 107.";
    });
    syncUnlock();
  }

  /* ================= nhóm dữ liệu ================= */
  const subjOrder = s => s === "Toán THCS" ? 0 : s === "Toán" ? 1 : s === "Vật lý" ? 2 : s === "Hóa học" ? 3 : 4;
  const files = () => (isAdmin() ? S.manifest.files : S.manifest.files.filter(f => f.kind !== "kh")).filter(seeGroup); // kế hoạch bài dạy: chỉ ADMIN
  const subjects = () => [...new Set([...files().map(f => f.subject), ...Object.keys(S.cur?.subjects || {})])].sort((a, b) => subjOrder(a) - subjOrder(b) || coll.compare(a, b));
  const grades = s => [...new Set([...files().filter(f => f.subject === s).map(f => f.grade), ...Object.keys(S.cur?.subjects?.[s] || {})])].sort(coll.compare);
  const countQ = f => Object.values(f.counts || {}).reduce((a, b) => a + b, 0);
  const lessonName = l => l.replace(/^L\d+C\d+\s+/, "");

  /* ================= gói học: mỗi học viên chỉ mở lời giải thuộc gói đã đăng ký =================
     Phạm vi gói: "all" · "thpt|<Môn>" · "lop|<Lớp>" · "mon|<Môn>|<Lớp>" (máy chủ VIP giữ danh sách, xem tools/vip-worker) */
  const qgName = sub => "THPTQG " + (sub === "Vật lý" ? "Vật Lý" : sub);
  // đề ôn thi tốt nghiệp là mục riêng theo môn, không tính vào Lớp 12
  const mon = f => f.term === "THPT" ? qgName(f.subject) : f.subject, lop = f => f.term === "THPT" ? "" : f.grade, monLop = f => [mon(f), lop(f)].filter(Boolean).join(" · ");
  const monOrder = (a, b) => a.startsWith("THPTQG ") - b.startsWith("THPTQG ") || subjOrder(a.replace("THPTQG ", "").replace("Vật Lý", "Vật lý")) - subjOrder(b.replace("THPTQG ", "").replace("Vật Lý", "Vật lý")) || coll.compare(a, b);
  const packHas = (scope, f) => { const [k, a, b] = scope.split("|"); return k === "all" || (k === "thpt" ? f.term === "THPT" && f.subject === a : f.term !== "THPT" && (k === "lop" ? f.grade === a : k === "mon" && f.subject === a && f.grade === b)); };
  const packName = scope => { const [k, a, b] = scope.split("|"); return k === "all" ? "Toàn bộ" : k === "thpt" ? qgName(a) : k === "lop" ? a + " – tất cả các môn" : `${a} – ${b}`; };
  const livePacks = () => (vipState.packs || []).filter(p => p.expires > Date.now());
  // vipState.packs = null: máy chủ chưa có gói học hoặc hồ sơ cũ chưa gán gói → xem toàn bộ như trước
  const vipFor = f => !!f?.local || vip() && (adminSession() || !!leaderGroup() || !vipState.packs || (!!f.group && f.group === vipState.group) || livePacks().some(p => packHas(p.scope, f)));
  // các gói có thể bán, tự sinh theo môn và lớp đang có trong ngân hàng
  function packCatalog() {
    const fs = S.manifest.files.filter(f => f.kind !== "kh" && !f.group), uniq = a => [...new Set(a)].sort((x, y) => { const [, a1, b1] = x.split("|"), [, a2, b2] = y.split("|"); return subjOrder(a1) - subjOrder(a2) || coll.compare(a1, a2) || coll.compare(b1 || "", b2 || ""); });
    return [["Ôn thi tốt nghiệp THPT", uniq(fs.filter(f => f.term === "THPT").map(f => "thpt|" + f.subject))], ["Môn theo khối lớp", uniq(fs.filter(f => f.term !== "THPT").map(f => `mon|${f.subject}|${f.grade}`))],
      ["Theo khối lớp (tất cả các môn)", uniq(fs.filter(f => f.term !== "THPT").map(f => "lop|" + f.grade))], ["Toàn bộ", ["all"]]];
  }

  /* ================= tiến trình của học viên (lưu trên máy, đồng bộ lên máy chủ VIP khi có) =================
     d: câu đã kiểm tra · t: tổng câu chấm được · c: câu đúng · s: điểm thi cao nhất · x: lúc hoàn thành · star: đánh dấu đề · m: câu đánh dấu · u: lúc sửa */
  const student = () => !adminSession() && !!vipState.name;
  const PG = { key: "", all: {}, dirty: new Set(), t: 0, sync: false };
  const autoN = f => ["TN", "DS", "TLN"].reduce((a, k) => a + (f.counts?.[k] || 0), 0);
  const pgSave = () => { store.set(PG.key, PG.all); store.set(PG.key + ":cho", [...PG.dirty]); };
  function setProg(f, patch) {
    if (!student()) return;
    const o = { ...(PG.all[f.id] || {}), ...patch, u: Date.now() }; for (const k of Object.keys(o)) if (o[k] == null || o[k] === false) delete o[k];
    PG.all[f.id] = o; PG.dirty.add(f.id); pgSave(); clearTimeout(PG.t); PG.t = setTimeout(pushProg, 2500);
  }
  async function pushProg() {
    if (!PG.sync || !PG.dirty.size || !vipState.token) return;
    const ids = [...PG.dirty].slice(0, 100), at = Object.fromEntries(ids.map(id => [id, PG.all[id]?.u]));
    try { await vipApi("/api/vip/progress", { items: Object.fromEntries(ids.filter(id => PG.all[id]).map(id => [id, PG.all[id]])) }, vipState.token); ids.forEach(id => { if (PG.all[id]?.u === at[id]) PG.dirty.delete(id); }); pgSave(); if (PG.dirty.size) PG.t = setTimeout(pushProg, 1500); } catch {} // mất mạng: giữ lại, lần sau gửi tiếp
  }
  async function loadProg(r) {
    PG.key = "lhm-prog:" + (r.id || fnv(vipState.name + (localStorage.getItem("lhm-vip-phone") || ""))); PG.all = store.get(PG.key, null); PG.dirty = new Set(store.get(PG.key + ":cho", [])); PG.sync = r.packs !== undefined;
    if (!PG.all) { // lần đầu trên máy này: lấy lại phần đã làm và câu đã đánh dấu trước đây (chỉ khi máy chưa có học viên nào khác)
      PG.all = {};
      if (!store.get("lhm-prog-owner")) for (const f of S.manifest.files) {
        const n = Object.keys(store.get("lhm-practice-" + f.id, {})).length, m = f.kind === "exam" ? [] : store.get("lhm-mark-" + f.id, []).map(Number).filter(Boolean), t = autoN(f);
        if (n || m.length) { PG.all[f.id] = { d: Math.min(n, t), t, ...(t && n >= t ? { x: Date.now() } : {}), ...(m.length ? { m } : {}), u: Date.now() }; PG.dirty.add(f.id); }
      }
      store.set("lhm-prog-owner", PG.key); pgSave();
    }
    if (PG.sync) try {
      const srv = (await vipApi("/api/vip/progress", null, vipState.token)).items || {};
      for (const [id, x] of Object.entries(srv)) if (!PG.all[id] || !((PG.all[id].u || 0) > x.u)) { PG.all[id] = x; PG.dirty.delete(id); }
      pgSave(); pushProg();
    } catch {}
  }
  addEventListener("online", () => pushProg());
  const progOf = f => { const p = PG.all[f.id] || {}, t = autoN(f); return { ...p, ...(p.m ? { m: nosNay(f, p.m) } : {}), t, d: Math.min(p.d || 0, t || p.d || 0), st: p.x ? "xong" : p.d ? "dang" : "chua" }; };
  const soVN = x => String(Math.round(x * 100) / 100).replace(".", ",");
  function progBadge(f, short) {
    if (!student()) return "";
    const p = progOf(f);
    if (p.st === "xong") return `<span class="pgB xong">✓${short ? "" : " Hoàn thành"}${p.s != null ? " · " + soVN(p.s) + "đ" : ""}</span>`;
    if (p.st === "dang") return `<span class="pgB dang">${short ? "" : "Đang làm "}${p.d}/${p.t}</span>`;
    return short ? "" : '<span class="pgB">Chưa làm</span>';
  }
  const lockBadge = f => student() && !vipFor(f) ? '<span class="pgB khoa" title="Lời giải đề này thuộc gói khác">🔒 Ngoài gói</span>' : "";
  const starBtn = f => { if (!student()) return ""; const on = !!progOf(f).star; return `<button type="button" class="starB${on ? " on" : ""}" data-star="${f.id}" aria-pressed="${on}" title="${on ? "Bỏ đánh dấu đề" : "Đánh dấu đề"}" aria-label="${on ? "Bỏ đánh dấu" : "Đánh dấu"} ${esc(f.title)}">${on ? "★" : "☆"}</button>`; };
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-star]"); if (!b) return; const f = S.byId.get(b.dataset.star); if (!f) return;
    const on = !progOf(f).star; setProg(f, { star: on ? 1 : null }); b.outerHTML = starBtn(f); toast(on ? "Đã đánh dấu đề. Xem lại ở trang « Tiến trình »." : "Đã bỏ đánh dấu đề.");
  });

  // Trang của học viên: gói đang có, tiến trình theo gói, đề và câu đã đánh dấu
  function pageMe() {
    setNav("me");
    if (!student()) { view().innerHTML = `<h1 class="pageT">📈 Tiến trình học tập</h1><p class="muted">Đăng nhập bằng số điện thoại và PIN để xem tiến trình của em.</p><button class="btn primary" id="meIn">⭐ Đăng nhập</button>`; $("#meIn").onclick = openVip; return; }
    const day = ms => new Date(ms).toLocaleDateString("vi-VN"), all = files().filter(f => f.kind !== "kh" && countQ(f)), tab = params().get("t") || "dang";
    const live = livePacks(), old = (vipState.packs || []).filter(p => p.expires <= Date.now());
    const card = (name, fs, exp) => { const n = fs.length, x = fs.filter(f => progOf(f).st === "xong").length, sc = fs.map(f => progOf(f).s).filter(s => s != null), left = Math.ceil((exp - Date.now()) / 864e5);
      return `<div class="meP"><b>${esc(name)}</b><div class="pbar"><span style="width:${n ? Math.round(x / n * 100) : 0}%"></span></div><p>Hoàn thành <b>${x}/${n}</b> đề, bài${sc.length ? ` · điểm thi trung bình <b>${soVN(sc.reduce((a, b) => a + b, 0) / sc.length)}</b>` : ""}</p><p class="muted sm${left <= 7 ? " err" : ""}">Hạn ${day(exp)}${left <= 7 ? ` · còn ${left} ngày` : ""}</p></div>`; };
    const by = fn => all.filter(fn).sort((a, b) => (progOf(b).u || 0) - (progOf(a).u || 0));
    const L = { dang: ["Đang làm", by(f => progOf(f).st === "dang")], xong: ["Hoàn thành", by(f => progOf(f).st === "xong")], sao: ["★ Đề đánh dấu", by(f => progOf(f).star)], cau: ["🔖 Câu đánh dấu", by(f => progOf(f).m?.length)] };
    const cur = L[tab] ? tab : "dang", cnt = k => k === "cau" ? L.cau[1].reduce((a, f) => a + progOf(f).m.length, 0) : L[k][1].length;
    const where = f => [monLop(f), f.term === "THPT" ? "" : f.kind === "exam" ? TERM_NAME[f.term] : lessonName(f.lesson || f.chapter)].filter(Boolean).join(" · ");
    const EMPTY = { dang: "Chưa có đề đang làm dở.", xong: "Chưa hoàn thành đề nào. Kiểm tra hết các câu hoặc nộp bài tính giờ thì đề được ghi là hoàn thành.", sao: "Chưa đánh dấu đề nào. Bấm ☆ bên cạnh đề để lưu lại.", cau: "Chưa đánh dấu câu nào. Trong đề, bấm « Đánh dấu ôn lại » dưới câu cần xem lại." };
    view().innerHTML = `<div class="meH"><h1 class="pageT">📈 Tiến trình của ${esc(vipState.name)}</h1><button type="button" class="btn sm" id="meOut">Đăng xuất</button></div>
      ${vipState.trial ? `<p class="vipReg"><span>🎁 Tài khoản trải nghiệm, còn <b>${trialLeft()}</b>. Muốn học tiếp, nhắn Zalo thầy <b>0946 111 107</b>.</span></p>` : ""}
      <h2 class="h2">Gói của em</h2><div class="meG">${!vipState.packs ? card("Toàn bộ nội dung", all, vipState.expires) : live.map(p => card(packName(p.scope), all.filter(f => packHas(p.scope, f)), p.expires)).join("") || '<p class="muted">Tài khoản chưa có gói nào. Nhắn thầy qua Zalo 0946 111 107 để đăng ký.</p>'}</div>
      ${old.length ? `<p class="muted sm">Gói đã hết hạn: ${old.map(p => `${esc(packName(p.scope))} (${day(p.expires)})`).join(", ")}.</p>` : ""}
      <nav class="seg meT" aria-label="Danh sách">${Object.keys(L).map(k => `<a class="${k === cur ? "on" : ""}" href="#/toi?t=${k}">${L[k][0]} <small>${cnt(k)}</small></a>`).join("")}</nav>
      ${L[cur][1].length ? cur === "cau" ? L.cau[1].map(f => `<div class="meC"><a href="#/f/${f.id}?m=1"><b>${esc(f.title)}</b><small>${esc(where(f))}</small></a><div>${progOf(f).m.slice().sort((a, b) => a - b).map(n => `<a class="wsNo" href="#/f/${f.id}?c=${n}">Câu ${n}</a>`).join("")}</div></div>`).join("")
        : `<div class="deList">${L[cur][1].slice(0, 200).map(f => f.kind === "exam" ? examRow(f, where(f)) : `<div class="deItem"><a class="deRow" href="#/f/${f.id}"><span class="deN"><b>${esc(f.title)}</b><em>${esc(where(f))}</em></span><span class="deC">${progBadge(f)}</span></a>${starBtn(f)}</div>`).join("")}</div>` : `<p class="muted">${EMPTY[cur]}</p>`}
      ${PG.sync ? "" : '<p class="muted sm">Tiến trình đang lưu trên máy này.</p>'}`;
    $("#meOut").onclick = vipLogout;
    if(window.LHMBattle && vipState.token){const b=document.createElement("section");b.className="bd-shell";view().querySelector(".meH").after(b);window.LHMBattle.history(b,{token:vipState.token,device:vipDevice()});}
  }

  // link tới một câu (#/f/<mã>?c=<số câu gốc>) trong kế hoạch, lý thuyết, trang tiến trình: ghi lại đúng số câu đang hiện trên trang bài tập
  async function relabelLinks() {
    for (const a of document.querySelectorAll('#view a[href^="#/f/"][href*="?c="]:not([data-lb])')) {
      a.dataset.lb = "1"; const m = /^#\/f\/([^?]+)\?c=(\d+)/.exec(a.getAttribute("href")), f = m && S.byId.get(S.alias?.get(m[1]) || m[1]); if (!f || !isBt(f)) continue;
      try { const d = (await loadDoc(f)).qs[m[2] - 1]?.dno; if (d && d !== +m[2] && !a.children.length) a.textContent = a.textContent.replace(new RegExp("([Cc]âu\\s*)" + m[2] + "(?!\\d)"), (x, c) => c + d); } catch {}
    }
  }
  { let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(relabelLinks, 150); }).observe(document.getElementById("view") || document.body, { childList: true, subtree: true }); }

  /* ================= trang ================= */
  document.addEventListener("click", e => { for (const d of document.querySelectorAll(".fOpt[open]")) if (!d.contains(e.target) || e.target.closest(".fPop .tools .btn")) d.open = false; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") for (const d of document.querySelectorAll(".fOpt[open]")) { d.open = false; d.firstElementChild.focus(); } });
  function setNav(k) { for (const a of document.querySelectorAll("[data-nav]")) a.classList.toggle("on", a.dataset.nav === k); deMoiNut(); }

  /* ---------- đề mới: đề chưa có trong danh sách máy này đã biết; lần đầu vào web coi như đã biết hết ---------- */
  let deVuaThay = []; // đề mới đang liệt kê ở đầu trang Đề ôn thi, giữ đến khi tải lại trang
  const laDeThat = f => f.kind === "exam" && !f.live && !f.local;
  function deMoi() {
    const biet = store.get("lhm-de-biet"); if (!Array.isArray(biet)) { deDaXem(); return []; }
    const co = new Set(biet); return files().filter(f => laDeThat(f) && !co.has(f.id));
  }
  const deDaXem = ds => store.set("lhm-de-biet", [...new Set([...(store.get("lhm-de-biet") || []), ...(ds || S.manifest.files.filter(laDeThat)).map(f => f.id)])]);
  function deMoiNut() {
    const a = document.querySelector('.nav a[data-nav="de"]'); if (!a || !S.manifest) return;
    const n = deMoi().length, t = "Đề ôn thi" + (n ? `, ${n} đề mới` : ""); a.querySelector(".deMoiN")?.remove(); a.title = t; a.setAttribute("aria-label", t);
    if (n) a.insertAdjacentHTML("beforeend", `<span class="deMoiN" aria-hidden="true">${n > 99 ? "99+" : n}</span>`);
  }
  function crumbs(items) { return `<nav class="crumbs">${items.map(([t, h]) => h ? `<a href="${h}">${esc(t)}</a>` : `<span>${esc(t)}</span>`).join("<i>›</i>")}</nav>`; }
  const params = () => new URLSearchParams(location.hash.split("?")[1] || "");
  const hashWith = (base, obj) => base + "?" + new URLSearchParams(obj).toString();

  // Thống kê kho đề (tính từ manifest, không tính kế hoạch dạy học)
  function statsHtml() {
    const fs = S.manifest.files.filter(f => f.kind !== "kh" && !f.group), n = f => countQ(f), sum = (l, k) => l.reduce((a, f) => a + (k ? f[k] || 0 : n(f)), 0);
    const total = sum(fs), sol = sum(fs, "sol"), ex = fs.filter(f => f.kind === "exam");
    const KIND = { exam: "Đề ôn thi – kiểm tra", de: "Bộ bài tập theo bài", dang: "Bài tập theo dạng", pp: "Phương pháp giải", lt: "Lý thuyết và ví dụ" };
    const COL = ["#7c3aed", "#2563eb", "#0f9d8a", "#d97706", "#db2777", "#4f46e5", "#0891b2", "#16a34a"];
    const rows = (list, max) => list.map(([name, nf, nq], i) => `<div class="stRow"><i style="background:${COL[i % COL.length]}"></i><span class="stN">${esc(name)}<em style="width:${Math.max(3, Math.round(100 * nf / max))}%;background:${COL[i % COL.length]}"></em></span><b style="color:${COL[i % COL.length]}">${nf.toLocaleString("vi")} tệp</b><small>${nq.toLocaleString("vi")} câu</small></div>`).join("");
    const grp = (keyf) => { const m = new Map(); for (const f of fs) { const k = keyf(f); if (!k) continue; const e = m.get(k) || [k, 0, 0]; e[1]++; e[2] += n(f); m.set(k, e); } return [...m.values()].sort((a, b) => b[2] - a[2]); };
    const byKind = grp(f => KIND[f.kind]), bySG = grp(monLop).sort((a, b) => { const [sa, ga = ""] = a[0].split(" · "), [sb, gb = ""] = b[0].split(" · "); return monOrder(sa, sb) || coll.compare(ga, gb); });
    const T = ["TN", "DS", "TLN", "TL"], TN = { TN: "Trắc nghiệm", DS: "Đúng – Sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
    const types = T.map(t => `<span class="stChip"><b>${fs.reduce((a, f) => a + (f.counts?.[t] || 0), 0).toLocaleString("vi")}</b> ${TN[t]}</span>`).join("");
    const lg = f => lop(f) || "Ôn thi THPTQG", grades = [...new Set(fs.map(lg))].sort(coll.compare).map(g => `${esc(g)}: <b>${fs.filter(f => lg(f) === g).length}</b> tệp`).join(" · ");
    return `<section class="stats2"><h2 class="h2">📊 Thống kê kho đề</h2>
      <div class="stBig"><span>TỔNG NGÂN HÀNG CÂU HỎI</span><b>${total.toLocaleString("vi")}</b><small>câu hỏi · ${sol.toLocaleString("vi")} câu có lời giải</small></div>
      <div class="stTri"><div><b>${ex.length.toLocaleString("vi")}</b><span>đề ôn thi, kiểm tra</span></div><div><b>${sum(ex).toLocaleString("vi")}</b><span>câu nằm trong các đề</span></div><div><b>${fs.filter(f => f.kind !== "exam" && n(f) > 0).length.toLocaleString("vi")}</b><span>bộ bài luyện theo bài, dạng</span></div></div>
      <div class="stChips">${types}</div>
      <h3 class="stH">Theo loại tài liệu</h3><div class="stKind">${byKind.map(([k, a, b], i) => `<span style="--c:${COL[i % COL.length]}"><b>${esc(k)}</b><small>${a.toLocaleString("vi")} tệp${b ? ` · ${b.toLocaleString("vi")} câu` : ""}</small></span>`).join("")}</div>
      <h3 class="stH">Theo môn và lớp</h3><div class="stCols">${rows(bySG, Math.max(1, ...bySG.map(x => x[1])))}</div>
      <p class="muted sm stFoot">${grades}</p></section>`;
  }

  /* ---------- bài đang làm dở (đề tính giờ, phòng chiếu): văng ra, mất mạng, lỡ bấm lùi vẫn quay lại làm tiếp ---------- */
  const OPENJ = "lhm-dang-lam";
  const jobs = () => store.get(OPENJ, []).filter(j => { const r = store.get(j.k); return r && !r.done && Date.now() - j.at < (j.live ? 8 : 24) * 3600e3; });
  function jobAdd(j) { store.set(OPENJ, [{ ...j, at: Date.now() }, ...jobs().filter(x => x.k !== j.k)].slice(0, 5)); }
  function jobDel(k) { store.set(OPENJ, jobs().filter(x => x.k !== k)); }
  function jobBar() {
    const j = jobs()[0]; if (!j) return; const e = document.createElement("div"), r = store.get(j.k), m = j.live ? 0 : Math.ceil((r.end - Date.now()) / 60e3); e.className = "jobBar";
    e.innerHTML = `<span>${j.live ? "📡" : "✍️"} <b>${j.live ? "Phòng" : "Đang làm dở:"}</b> ${esc(j.t)}</span>${j.live ? "" : `<small>${m > 0 ? `còn ${m} phút` : "hết giờ"}</small>`}<a class="btn primary sm" href="${esc(j.h)}">${j.live ? "Vào lại" : m > 0 ? "Làm tiếp" : "Xem điểm"}</a><button type="button" class="btn sm" aria-label="Ẩn dòng này" title="Ẩn dòng này">✕</button>`;
    e.querySelector("button").onclick = () => { jobDel(j.k); e.remove(); jobBar(); }; view().prepend(e);
  }

  function pageHome() {
    setNav("");
    const nQ = files().reduce((a, f) => a + countQ(f), 0), nExam = files().filter(f => f.kind === "exam").length;
    const last = store.get("lhm-recent", []).map(id => S.byId.get(id)).filter(f => f && (f.kind !== "kh" || isAdmin()) && seeGroup(f)).slice(0, 4);
    const thiDau = last.find(f => !f.local && (f.counts?.TN || 0) + (f.counts?.DS || 0) + (f.counts?.TLN || 0) >= 20);
    view().innerHTML = `
      <section class="hero">
        <div><p class="eyebrow">Toán &amp; Vật lí · Lớp 10–12</p>
        <h1>Học chắc kiến thức.<br>Tự tin làm bài.</h1>
        <p class="lead">Luyện bài tập theo từng chương, làm đề ôn thi giữa kì – cuối kì, xem đáp án và lời giải chi tiết.</p>
        <p class="stats"><b>${nQ.toLocaleString("vi")}</b> câu hỏi · <b>${nExam}</b> đề ôn thi</p></div>
        <nav class="hQuick" aria-label="Vào nhanh"><h2>Vào nhanh</h2>
          ${last.length ? last.slice(0, 3).map(f => `<a href="#/f/${f.id}"><i>${f.kind === "exam" ? "📝" : "📘"}</i><span><b>${esc(f.kind === "exam" ? f.title : lessonName(f.lesson || f.chapter))}</b><small>${esc([f.kind === "exam" ? "" : f.title, monLop(f)].filter(Boolean).join(" · "))}</small></span></a>`).join("") : `<a href="#/bai"><i>📘</i><span><b>Chọn bài để luyện</b><small>Theo môn, lớp, chương</small></span></a><a href="#/de"><i>📝</i><span><b>Làm đề ôn thi</b><small>Giữa kì, cuối kì, tốt nghiệp</small></span></a>`}
          <a href="${thiDau ? `#/doi/new/${thiDau.id}-10-e` : "#/bai"}"><i>⚔️</i><span><b>Tạo phòng thi đấu</b><small>${thiDau ? "Từ bài vừa mở: " + esc(thiDau.kind === "exam" ? thiDau.title : lessonName(thiDau.lesson || thiDau.chapter)) : "Mở một bài rồi bấm Đấu đội"}</small></span></a>
        </nav>
      </section>
      ${statsHtml()}
      <section class="big3">
        <a class="bigcard blue" href="#/bai"><span class="ic">📘</span><b>Bài Học theo chương</b><span>Chọn môn, lớp, chương rồi luyện từng bài, từng dạng.</span></a>
        <a class="bigcard amber" href="#/de"><span class="ic">📝</span><b>Đề ôn thi – kiểm tra</b><span>Đề giữa kì, cuối kì I và II. Làm có tính giờ.</span></a>
        ${[...new Set(files().filter(f => f.term === "THPT").map(mon))].sort(monOrder).map(x => `<a class="bigcard red" href="${esc(hashWith("#/de", { s: x }))}"><span class="ic">🎯</span><b>${esc(x)}</b><span>${files().filter(f => f.term === "THPT" && mon(f) === x).length} đề ôn thi tốt nghiệp theo cấu trúc mới, làm có tính giờ.</span></a>`).join("")}
        <div class="bigcard green"><span class="ic">🔑</span><span class="gT"><b>Đáp án &amp; lời giải</b><span><b>Đáp án:</b> nhập mã thầy gửi qua Zalo. <b>Lời giải:</b> dành cho học viên VIP.</span></span>
          <span class="row"><button class="btn sm" type="button" id="homeKey">${unlocked() ? "✓ Đã mở đáp án" : "🔑 Nhập mã"}</button><button class="btn sm vipb" type="button" id="homeVip">${isAdmin() ? "👑 ADMIN" : previewVip() ? "👀 VIP (thầy)" : vip() ? "⭐ " + esc(vipState.name) : "⭐ Đăng nhập HS / ADMIN"}</button><button class="btn sm primary trialBtn" type="button"${trialOn && !vip() ? "" : " hidden"}>🎁 Trải nghiệm 3 ngày</button></span></div>
      </section>`;
    $("#homeKey").onclick = openUnlock; $("#homeVip").onclick = openVip;
  }

  function subjGradePicker(base, s, g, ss = subjects()) {
    return `<div class="picker">
      <div class="seg">${ss.map(x => `<a class="${x === s ? "on" : ""}" href="${hashWith(base, { s: x })}">${esc(x)}</a>`).join("")}</div>
      <div class="seg sm">${grades(s).map(x => `<a class="${x === g ? "on" : ""}" href="${hashWith(base, { s, g: x })}">${esc(x)}</a>`).join("")}</div></div>`;
  }
  function pickSG(base, filter) {
    const p = params(), saved = store.get("lhm-sg-" + base, {});
    const ss = subjects().filter(x => files().some(f => f.subject === x && filter(f))); // môn chỉ có đề thi, chưa có bài học thì không hiện
    let s = p.get("s") || saved.s; if (!ss.includes(s)) s = ss.includes("Toán") ? "Toán" : ss[0];
    let g = p.get("g") || (s === saved.s ? saved.g : null); const gs = grades(s).filter(x => S.cur?.subjects?.[s]?.[x] || files().some(f => f.subject === s && f.grade === x && filter(f)));
    if (!gs.includes(g)) g = gs.includes(saved.g) ? saved.g : gs[0] || grades(s)[0]; // đổi môn thì giữ lớp đang học
    store.set("lhm-sg-" + base, { s, g }); return [s, g, ss];
  }

  const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
  const fold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  // Xếp tệp vào khung chương trình (SGK Kết nối tri thức): theo số bài, theo tên bài, rồi theo số chương.
  function outline(subject, grade, list) {
    const plan = S.cur?.subjects?.[subject]?.[grade] || [];
    const chs = plan.map(c => ({ name: c.chapter, lessons: c.lessons.map(l => ({ name: l, files: [] })), extra: new Map() }));
    const other = { name: "Tài liệu khác", lessons: [], extra: new Map() };
    const byNum = new Map(); chs.forEach(c => c.lessons.forEach(l => { const n = /^Bài (\d+)\./.exec(l.name); if (n) byNum.set(+n[1], l); }));
    const dyn = new Map(); // chương riêng: chuyên đề, trải nghiệm, kế hoạch giáo dục
    for (const f of list) {
      if (/^(Chuyên đề|Tài liệu thêm|Hoạt động trải nghiệm|Kế hoạch)/i.test(f.chapter || "")) {
        if (!dyn.has(f.chapter)) dyn.set(f.chapter, { name: f.chapter, lessons: [], extra: new Map() });
        const c = dyn.get(f.chapter); let l = c.lessons.find(x => x.name === f.lesson);
        if (!l) c.lessons.push(l = { name: f.lesson || "Chung", files: [] }); l.files.push(f); continue;
      }
      const n = /Bài\s*(\d+)/i.exec(f.lesson || "");
      let target = n && byNum.get(+n[1]);
      if (!target && f.lesson) { const k = fold(f.lesson.replace(/^L\d+C\d+\s*/, "")); if (k.length > 3) target = chs.flatMap(c => c.lessons).find(l => fold(l.name).includes(k)); }
      if (target) { target.files.push(f); continue; }
      const cm = /Chương\s*([IVX]+|\d+)/i.exec(f.chapter || ""); const ci = cm ? (ROMAN[cm[1].toUpperCase()] || +cm[1]) : 0;
      const c = chs[ci - 1] || other, key = f.lesson ? f.lesson.replace(/^L\d+C\d+\s*/, "") : "Chung";
      if (!c.extra.has(key)) c.extra.set(key, []); c.extra.get(key).push(f);
    }
    if (other.extra.size) chs.push(other);
    // Toán: bài luyện thêm vẫn nằm ở từng bài, đồng thời gom lại ở chương "Tài liệu thêm" cuối danh sách cho dễ tìm
    if (subject === "Toán") { const ls = chs.flatMap(c => [...c.lessons, ...[...c.extra].map(([name, files]) => ({ name, files }))]).map(l => ({ name: l.name, files: l.files.filter(f => /\/luyen-tap-(tai-lieu-thay-minh|mo-rong)[^/]*$/.test(f.path)) })).filter(l => l.files.length); if (ls.length && !dyn.has("Tài liệu thêm")) chs.push({ name: "Tài liệu thêm", lessons: ls, extra: new Map() }); }
    const ds = [...dyn.values()].sort((a, b) => coll.compare(a.name, b.name)); ds.forEach(c => c.lessons.sort((a, b) => coll.compare(a.name, b.name)));
    return [...ds.filter(c => /^Kế hoạch/i.test(c.name)), ...chs, ...ds.filter(c => !/^Kế hoạch/i.test(c.name))];
  }
  const fileChips = fs => fs.sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || coll.compare(a.path, b.path) || coll.compare(a.title, b.title))
    .map(f => `<a class="fileChip k-${f.kind}" href="#/f/${f.id}"><span>${esc(f.title)}</span>${countQ(f) ? `<small>${countQ(f)} câu</small>` : ""}${countQ(f) ? progBadge(f, true) : ""}</a>`).join("");

  // học liệu của một bài gom thành nhóm trên MỘT hàng; nhóm nhiều mục bấm mới mở danh sách, nhóm một mục thì vào thẳng
  const GRP = [["lt", "<em>📘 </em>Lý thuyết"], ["pp", "<em>💡 </em>Phương pháp"], ["bt", "<em>✏️ </em>Bài tập"], ["dang", "<em>🧩 </em>Theo dạng"], ["on", "<em>📝 </em>Đề ôn"], ["kh", "Kế hoạch"], ["khac", "Khác"]];
  const grpOf = f => f.kind === "de" ? (/^\s*(ôn tập|đề)(?=\s|$)/i.test(f.title) ? "on" : "bt") : GRP.some(g => g[0] === f.kind) ? f.kind : "khac";
  let grpN = 0;
  function groupChips(fs, cur, q0 = "") { // q0: chữ đang tìm, nhóm có mục khớp thì mở sẵn
    if (cur == null || !S.byId.get(cur) || S.byId.get(cur).kind !== "dang") fs = fs.filter(f => f.kind !== "dang"); // bỏ nút Theo dạng (Phương pháp đã có nút Luyện dạng này)
    const m = new Map(); for (const f of fs) { const g = grpOf(f); (m.get(g) || m.set(g, []).get(g)).push(f); }
    const mark = h => cur ? h.replace(`href="#/f/${cur}"`, `href="#/f/${cur}" aria-current="page"`) : h;
    if (m.size < 2) return `<div class="gIt">${mark(fileChips(fs))}</div>`;
    const id = "g" + ++grpN + "-", gs = GRP.filter(g => m.has(g[0])), op = q0 ? gs.map(g => g[0]).find(k => m.get(k).length > 1 && m.get(k).some(f => fold(f.title).includes(q0))) : "";
    return `<div class="gTab">${gs.map(([k, name]) => {
      const a = m.get(k), n = a.reduce((s, f) => s + (countQ(f) || 0), 0), on = a.some(f => f.id === cur), q = n ? `<small>${n} câu</small>` : "";
      return a.length === 1 ? `<a class="fileChip k-${a[0].kind}" data-g="${k}" href="#/f/${a[0].id}"${on ? ' aria-current="page"' : ""} title="${esc(a[0].title)}"><span>${name}</span>${q}${n ? progBadge(a[0], true) : ""}</a>`
        : `<button type="button" class="fileChip k-${a[0].kind}${on ? " has" : ""}" data-g="${k}" data-gt="${id + k}" title="${a.length} mục, bấm để mở danh sách" aria-expanded="${op === k}" aria-controls="${id + k}"><span>${name}</span><small>${n ? n + " câu" : a.length + " mục"}</small><i>▾</i></button>`;
    }).join("")}</div>${gs.filter(g => m.get(g[0]).length > 1).map(([k]) => `<div class="gIt" id="${id + k}"${op === k ? "" : " hidden"}>${mark(fileChips(m.get(k))).replace(/<span>Dạng:\s*/g, "<span>")}</div>`).join("")}`;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-gt]"); if (!b) return;
    const open = b.getAttribute("aria-expanded") !== "true"; // mở nhóm này thì đóng nhóm kia
    for (const x of b.parentNode.querySelectorAll("[data-gt]")) { const on = open && x === b; x.setAttribute("aria-expanded", on); document.getElementById(x.dataset.gt).hidden = !on; }
  });

  /* ---------- quay lại trang vừa xem, lên mục cao hơn, học liệu cùng bài ---------- */
  const HIST = [];
  const lessonOf = f => { for (const c of outline(f.subject, f.grade, files().filter(x => x.kind !== "exam" && x.subject === f.subject && x.grade === f.grade))) { const l = c.lessons.find(x => x.files.some(y => y.id === f.id)); if (l) return { c, l }; if ([...c.extra.values()].flat().some(y => y.id === f.id)) return { c, l: null }; } return null; };
  function goFit() { // đủ chỗ thì đặt hai nút trong thanh đầu trang, không thì thu gọn ở góc dưới
    const fl = $("#goFloat"), b = $(".top .brand"), n = $(".top .nav"); if (!fl || !b || !n) return;
    const x = (b.querySelector("b") || b).getBoundingClientRect().right + 18, ok = getComputedStyle($(".top")).position === "sticky" && n.getBoundingClientRect().left - x > 270;
    document.body.classList.toggle("goHead", ok); fl.style.left = ok ? x + "px" : "";
  }
  function goBar() {
    let bar = $("#goBar"); if (!bar) { bar = document.createElement("nav"); bar.id = "goBar"; bar.className = "goBar"; bar.setAttribute("aria-label", "Quay lại, lên mục trên"); view().before(bar); goBar.io?.observe(bar); }
    if (bar.nextElementSibling !== view()) view().before(bar); // trang bài tập đặt thanh này chung hàng với tên bài
    const h = location.hash.split("?")[0] || "#/", p = params(), cur = location.hash;
    if (HIST.length > 1 && HIST[HIST.length - 2] === cur) { const from = HIST.pop(); S.backFrom = /^#\/f\/([^?]+)/.exec(from)?.[1] || ""; } // vừa quay lại
    else { S.backFrom = ""; if (HIST[HIST.length - 1] !== cur) HIST.push(cur); }
    document.body.classList.toggle("goNo", h === "#/" || h === "#" || h.startsWith("#/thi/") || h.startsWith("#/live/")); bar.hidden = h === "#/" || h === "#" || h.startsWith("#/thi/") || h.startsWith("#/live/"); if (bar.hidden) return;
    let up = ["Trang chủ", "#/"]; const f = h.startsWith("#/f/") && S.byId.get(h.slice(4));
    if (h === "#/may" && (p.get("m") || p.get("x"))) up = ["Trên máy", "#/may"];
    if (f?.local) up = ["Thư mục", "#/may?m=" + f.muc];
    else if (f && f.kind === "exam") up = ["Danh sách đề", hashWith("#/de", { s: mon(f), ...(lop(f) && { g: f.grade }), ...(f.term && f.term !== "THPT" && { k: f.term }) })];
    else if (f) up = [(lessonOf(f)?.c.name || f.chapter || "Bài Học").replace(/^(Chương\s+[IVX\d]+)\..*$/i, "$1"), hashWith("#/bai", { s: f.subject, g: f.grade, b: f.id })];
    else if (h === "#/bai" && p.get("b")) up = [p.get("g") || "Tất cả chương", hashWith("#/bai", { s: p.get("s"), g: p.get("g") })];
    bar.innerHTML = `<button type="button" class="btn sm" ${HIST.length > 1 ? "" : "disabled"}>← Quay lại</button><a class="btn sm" href="${up[1]}">↑ ${esc(up[0])}</a>`;
    bar.querySelector("button").onclick = () => history.back();
    if (!goBar.io && "IntersectionObserver" in window) { goBar.io = new IntersectionObserver(es => { document.body.classList.toggle("goOff", !es[es.length - 1].isIntersecting); goFit(); }); goBar.io.observe(bar); addEventListener("resize", goFit); }
    let fl = $("#goFloat"); if (!fl) { fl = document.createElement("nav"); fl.id = "goFloat"; fl.setAttribute("aria-label", "Quay lại, lên mục trên"); document.body.append(fl); }
    fl.innerHTML = `${HIST.length > 1 ? '<button type="button" title="Quay lại trang vừa xem" aria-label="Quay lại">←<span> Quay lại</span></button>' : ""}<a href="${up[1]}" title="Lên ${esc(up[0])}">↑ ${esc(up[0])}</a>`;
    fl.querySelector("button")?.addEventListener("click", () => history.back()); goFit();
  }
  function sibBar(f) {
    const at = f.kind !== "exam" && lessonOf(f); if (!at || !at.l || at.l.files.length < 2) return "";
    return `<nav class="sibBar" aria-label="Học liệu của bài này">${groupChips(at.l.files, f.id)}</nav>`;
  }

  function pageBai() {
    setNav("bai");
    const [s, g, ss] = pickSG("#/bai", f => f.kind !== "exam");
    const q = fold(params().get("q") || ""), goId = params().get("b") || S.backFrom; S.backFrom = ""; // mở sẵn chương của bài vừa xem
    const chs = outline(s, g, files().filter(f => f.kind !== "exam" && f.subject === s && f.grade === g));
    const hit = t => !q || fold(t).includes(q);
    let html = "";
    for (const c of chs) {
      const rows = c.lessons.filter(l => hit(c.name + " " + l.name + " " + l.files.map(f => f.title).join(" ")));
      const extras = [...c.extra].filter(([k, fs]) => hit(c.name + " " + k + " " + fs.map(f => f.title).join(" ")));
      if (!rows.length && !extras.length) continue;
      const have = c.lessons.filter(l => l.files.length).length;
      const nq = [...c.lessons.flatMap(l => l.files), ...[...c.extra.values()].flat()].reduce((a, f) => a + countQ(f), 0);
      const at = l => goId && l.files.some(f => f.id === goId), here = rows.some(at) || (goId && extras.some(([, fs]) => at({ files: fs })));
      html += `<details class="chap ${have || c.extra.size ? "" : "empty"}${here ? " here" : ""}" ${q || here ? "open" : ""}><summary><b>${esc(c.name)}</b><small>${c.lessons.length ? `${have}/${c.lessons.length} bài có học liệu` : ""}${nq ? ` · ${nq} câu` : ""}</small></summary><div class="lessons">
        ${rows.map(l => `<div class="lesson ${l.files.length ? "" : "none"}${at(l) ? " here" : ""}"><h3>${esc(l.name)}</h3>${l.files.length ? `<div class="files grp">${groupChips(l.files, "", q)}</div>` : '<p class="soon">Đang cập nhật</p>'}</div>`).join("")}
        ${extras.map(([k, fs]) => `<div class="lesson extra"><h3>📎 ${esc(k)}</h3><div class="files">${fileChips(fs)}</div></div>`).join("")}</div></details>`;
    }
    view().innerHTML = `<h1 class="pageT">📘 Bài Học theo chương</h1>${subjGradePicker("#/bai", s, g, ss)}
      <input class="search" type="search" id="baiSearch" placeholder="Tìm bài, chương, dạng…" value="${esc(params().get("q") || "")}">
      <p class="muted sm">Theo SGK ${esc(S.cur?.book || "")} · bài chưa có học liệu sẽ được bổ sung dần.</p>
      <div class="chaps">${html || '<p class="muted">Không tìm thấy bài phù hợp.</p>'}</div>`;
    const hereEl = !q && (view().querySelector(".lesson.here") || view().querySelector(".chap.here")); if (hereEl) requestAnimationFrame(() => hereEl.scrollIntoView({ block: "center" }));
    const inp = $("#baiSearch"); let t;
    inp.oninput = () => { clearTimeout(t); t = setTimeout(() => { history.replaceState(null, "", hashWith("#/bai", { s, g, q: inp.value })); pageBai(); const i = $("#baiSearch"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  }

  /* Trang đề: chọn Môn → Lớp → Kì; trong mỗi kì chia theo loại đề. Gõ ô tìm thì tìm trong mọi môn, lớp. */
  const TERM_FULL = { GK1: "Giữa học kì I", HK1: "Cuối học kì I", GK2: "Giữa học kì II", HK2: "Cuối học kì II", THPT: "Ôn thi tốt nghiệp THPT", VAO10: "Ôn thi vào lớp 10" };
  // trường, sở ra đề: lấy từ ngoặc hoặc sau dấu gạch trong tên đề, vd "(THPT Tân Bình)", "(Sở Hà Tĩnh)"
  const srcOf = f => f.term === "THPT" ? "" : (f.title.match(/[(–-]\s*((?:THPT|THCS|Trường|Cao đẳng|Sở|Phòng)\s[^()–]+)/) || [])[1]?.trim() || "";
  const SRC_TYPE = "Bộ đề của các trường, sở GD&ĐT";
  // Tách tên đề thành: loại đề, số đề, ghi chú (trường, chương…)
  function examInfo(f) {
    const t = f.title.trim();
    let type;
    if (f.term === "THPT") type = t.replace(/\s*[–-]\s*Đề số.*$/i, "").replace(/\s+môn\s+(Toán|Vật l[íý]|Hóa học)/i, "").replace(/\s+(Toán|Vật l[íý]|Hóa học)\s+\d+/i, "").trim();
    else if (/đề cương|nội dung ôn/i.test(t)) type = "Đề cương ôn tập";
    else if (/^đề kiểm tra|^đề thi/i.test(t)) type = "Đề kiểm tra các trường";
    else type = "Đề ôn tập";
    const m = t.match(/(?:Đề số|Mã đề|\(Đề|–\s*Đề)\s*(\d+)/i), no = m ? m[1] : "";
    const rest = f.term === "THPT" ? t.replace(/^.*?Đề số\s*\d+/i, "") : t;
    const notes = [...rest.matchAll(/\(([^()]*)\)/g)].map(x => x[1].trim()).filter(x => x && !/^Đề\s*\d+$/i.test(x));
    const school = !notes.length && (t.match(/[–-]\s*((?:THPT|THCS|Trường)\s.+)$/) || [])[1];
    if (school) notes.push(school);
    const topic = !no && (t.match(/[–-]\s*([^–()]+?)\s*\(/) || [])[1];
    if (topic && !/^(Toán|Vật l[íý]|Hóa học)( THCS)?\s+\d+$/i.test(topic)) notes.push(topic);
    const isCode = m && /^mã đề/i.test(m[0]);
    let name = no ? `${isCode ? "Mã đề" : "Đề số"} ${no}` : notes.length ? notes.shift() : t;
    if (/^đề$/i.test(name)) name = "Đề ôn tập (" + f.path.split("/").pop().replace(/\.tex$/, "") + ")";
    const src = srcOf(f);
    if (src) {
      const more = notes.filter(x => x !== src && x !== name); if (no) more.unshift(name); else if (type === "Đề cương ôn tập") more.unshift("Đề cương");
      return { type: SRC_TYPE, no: +no || 0, name: src, note: more.join(" · ") };
    }
    return { type, no: +no || 0, name, note: notes.join(" · ") };
  }
  function examRow(f, where) {
    const i = examInfo(f), c = f.counts || {}, L = { TN: "TN", DS: "Đ/S", TLN: "TLN", TL: "TL" };
    const parts = Object.keys(L).filter(k => c[k]).map(k => `${c[k]} ${L[k]}`).join(" · ");
    return `<div class="deItem"><a class="deRow" href="#/f/${f.id}" title="${esc(f.title)}"><span class="deN"><b>${esc(i.name)}</b>${i.note ? `<em>${esc(i.note)}</em>` : ""}${where ? `<em>${esc(where)}</em>` : ""}${student() ? `<span class="pgR">${progBadge(f)}${lockBadge(f)}</span>` : ""}</span>${countQ(f) ? `<span class="deC"><b>${countQ(f)} câu</b><small>${parts}</small></span>` : ""}</a>${starBtn(f)}</div>`;
  }
  function pageDe() {
    const moi = deMoi(); if (moi.length) { deVuaThay = [...moi, ...deVuaThay]; deDaXem(moi); }
    setNav("de");
    const ex = files().filter(f => f.kind === "exam"), KEY = "lhm-de-sel";
    if (!ex.length) { view().innerHTML = `<h1 class="pageT">📝 Đề ôn thi – kiểm tra</h1><p class="muted">Chưa có đề.</p>`; return; }
    const p = params(), old = store.get(KEY, {}), num = (s, g, k) => ex.filter(f => (!s || mon(f) === s) && (!g || lop(f) === g) && (!k || f.term === k)).length;
    const ss = [...new Set(ex.map(mon))].sort(monOrder);
    let s = p.get("s") || old.s; if ((p.has("s") ? p.get("k") : old.k) === "THPT" && ss.includes(qgName(s))) s = qgName(s); // link cũ: Toán, Lớp 12, THPT
    if (!ss.includes(s)) s = ss.includes("Toán") ? "Toán" : ss[0];
    const gs = [...new Set(ex.filter(f => mon(f) === s).map(lop))].sort(coll.compare), qg = s.startsWith("THPTQG ");
    let g = p.get("g") || old.g; if (!gs.includes(g)) g = gs[gs.length - 1];
    let k = p.has("s") || p.has("k") ? p.get("k") || "" : old.k || ""; if (qg || (k && !num(s, g, k))) k = "";
    store.set(KEY, { s, g: g || old.g, k });
    const all = ex.filter(f => mon(f) === s && lop(f) === g && (!k || f.term === k)), srcs = qg ? [] : [...new Set(all.map(srcOf).filter(Boolean))].sort(coll.compare);
    const src = srcs.length && (p.get("src") === "*" || srcs.includes(p.get("src"))) ? p.get("src") : "", inSrc = f => !src || (src === "*" ? !!srcOf(f) : srcOf(f) === src), S1 = src && { src };
    const ST = { chua: "Chưa làm", dang: "Đang làm", xong: "Hoàn thành", sao: "★ Đánh dấu" }, st = student() && ST[p.get("st")] ? p.get("st") : "", isSt = (f, x) => x === "sao" ? !!progOf(f).star : progOf(f).st === x;
    const q0 = p.get("q") || "", btn = (o, on, label, n) => `<a class="${on ? "on" : ""}${n ? "" : " off"}" ${n ? `href="${hashWith("#/de", o)}"` : 'aria-disabled="true"'}${on ? ' aria-current="true"' : ""}>${label}<small>${n}</small></a>`;
    const cur0 = all.filter(inSrc), cur = ex.filter(f => mon(f) === s && lop(f) === g && inSrc(f) && (!st || isSt(f, st)));
    const section = t => {
      const list = cur.filter(f => f.term === t); if (!list.length) return "";
      const by = new Map(); for (const f of list) { const y = examInfo(f).type; if (!by.has(y)) by.set(y, []); by.get(y).push(f); }
      return `<section class="deSec t-${t}"><h2><span>${t === "THPT" ? "TN" : t === "VAO10" ? "10" : t}</span>${TERM_FULL[t]}<small>${list.length} đề</small></h2>${[...by.keys()].sort(coll.compare).map(y =>
        `<div class="deType"><h3>${esc(y)} <small>${by.get(y).length} đề</small></h3><div class="deList">${by.get(y).sort((a, b) => coll.compare(srcOf(a), srcOf(b)) || (examInfo(a).no ? 0 : 1) - (examInfo(b).no ? 0 : 1) || coll.compare(examInfo(a).note, examInfo(b).note) * (t === "THPT" ? 0 : 1) || examInfo(a).no - examInfo(b).no || coll.compare(a.title, b.title)).map(f => examRow(f)).join("")}</div></div>`).join("")}</section>`;
    };
    const none = qg ? [] : TERMS.filter(t => t !== "THPT" && t !== "VAO10" && !num(s, g, t)).map(t => TERM_FULL[t].toLowerCase());
    view().innerHTML = `<h1 class="pageT">📝 Đề ôn thi – kiểm tra${isAdmin() ? ` <a class="btn sm primary" style="vertical-align:middle" href="${hashWith("#/admin", { them: 1, s: qg ? (ex.find(f => mon(f) === s) || {}).subject : s, g: qg ? "Lớp 12" : g, k: qg ? "THPT" : k })}" title="Gửi tệp Word, .tex, PDF hoặc ảnh, AI chuẩn hóa thành đề">＋ Thêm đề từ Word, ảnh</a>` : ""}</h1>
      <p class="muted">Chọn môn, lớp, kì rồi mở đề. Trong đề, bấm <b>Làm bài có tính giờ</b> hoặc luyện từng câu.</p>
      <input class="search" type="search" id="deSearch" placeholder="Tìm trong tất cả ${ex.length} đề (tên, trường, lớp, số đề…)" aria-label="Tìm đề" value="${esc(q0)}">
      <div id="deMain">${deVuaThay.length ? `<details class="deMoiL" open><summary>Đề mới <small>${deVuaThay.length} đề</small></summary><div class="deList">${deVuaThay.slice(0, 12).map(f => examRow(f, f.term === "THPT" ? mon(f) : `${monLop(f)} · ${TERM_FULL[f.term] || f.term}`)).join("")}</div>${deVuaThay.length > 12 ? `<p class="muted sm">Còn ${deVuaThay.length - 12} đề mới nữa trong các mục bên dưới.</p>` : ""}</details>` : ""}<div class="dePick">
        <div><b>Môn</b><nav class="seg" aria-label="Môn">${ss.map(x => btn({ s: x, ...(x.startsWith("THPTQG ") ? {} : { g: g || old.g || "", k }) }, x === s, esc(x), num(x))).join("")}</nav></div>
        ${qg ? "" : `<div><b>Lớp</b><nav class="seg" aria-label="Lớp">${gs.map(x => btn({ s, g: x, k }, x === g, esc(x), num(s, x))).join("")}</nav></div>
        <div><b>Kì</b><nav class="seg" aria-label="Kì">${btn({ s, g }, !k, "Tất cả", num(s, g))}${TERMS.filter(t => t !== "THPT" && (t !== "VAO10" || num(s, g, t))).map(t => btn({ s, g, k: t }, k === t, TERM_FULL[t], num(s, g, t))).join("")}</nav></div>`}
        ${qg ? "" : `<div><b>Trường, sở</b>${srcs.length ? `<nav class="seg" aria-label="Trường, sở">${btn({ s, g, k }, !src, "Tất cả", all.length)}${btn({ s, g, k, src: "*" }, src === "*", "Đề của trường, sở", all.filter(srcOf).length)}${srcs.map(x => btn({ s, g, k, src: x }, src === x, esc(x), all.filter(f => srcOf(f) === x).length)).join("")}</nav>` : '<span class="muted sm">Chưa có đề của trường, sở trong mục này.</span>'}</div>`}
        ${student() ? `<div><b>Của em</b><nav class="seg" aria-label="Tiến trình">${btn({ s, g, k, ...S1 }, !st, "Tất cả", cur0.length)}${Object.keys(ST).map(x => btn({ s, g, k, ...S1, st: x }, st === x, ST[x], cur0.filter(f => isSt(f, x)).length)).join("")}</nav></div>` : ""}
      </div>
      ${(k ? [k] : TERMS).map(section).join("") || '<p class="muted">Không có đề nào trong mục này.</p>'}
      ${!k && !st && !src && none.length ? `<p class="muted sm">Chưa có đề: ${none.join(", ")}.</p>` : ""}</div>
      <div id="deFound" hidden></div>`;
    for (const n of view().querySelectorAll(".dePick nav")) { const on = n.querySelector(".on"); if (on) n.scrollLeft = on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2; } // điện thoại: cuộn ngang tới mục đang chọn
    const inp = $("#deSearch"), find = () => {
      const q = fold(inp.value), box = $("#deFound"), main = $("#deMain"); main.hidden = !!q; box.hidden = !q; if (!q) return;
      const ws = q.split(" "), hit = ex.filter(f => { const t = " " + fold([f.title, monLop(f), f.term, TERM_FULL[f.term]].join(" ")); return ws.every(w => t.includes(/^\d+$/.test(w) ? " " + w : w)); })
        .sort((a, b) => monOrder(mon(a), mon(b)) || coll.compare(lop(a), lop(b)) || TERMS.indexOf(a.term) - TERMS.indexOf(b.term) || coll.compare(a.title, b.title));
      box.innerHTML = `<p class="muted" role="status">${hit.length ? `Tìm thấy ${hit.length} đề` : "Không tìm thấy đề phù hợp. Thử tên trường hoặc số đề khác."}</p><div class="deList">${hit.map(f => examRow(f, f.term === "THPT" ? mon(f) : `${monLop(f)} · ${TERM_FULL[f.term] || f.term}`)).join("")}</div>`;
    };
    inp.oninput = () => { history.replaceState(null, "", hashWith("#/de", { s, g, ...(k && { k }), ...S1, ...(st && { st }), ...(inp.value && { q: inp.value }) })); find(); };
    if (q0) find();
  }

  /* ---------- xem tệp ---------- */
  function remember(id) { if (laDeThat(S.byId.get(id) || {}) && Array.isArray(store.get("lhm-de-biet"))) { deDaXem([S.byId.get(id)]); deMoiNut(); } const r = store.get("lhm-recent", []).filter(x => x !== id); r.unshift(id); store.set("lhm-recent", r.slice(0, 8)); }

  /* ---------- xáo trộn đề: thứ tự câu trong từng phần + phương án trắc nghiệm ---------- */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const newSeed = () => (crypto.getRandomValues(new Uint32Array(1))[0] | 1);
  // ⚙ Tuỳ chọn luyện tập, lưu trên máy: đề (e) và bài tập (b) nhớ riêng; ẩn câu đúng dùng chung
  const poGet = f => { const a = store.get("lhm-popt", {}), k = f.kind === "exam" ? "e" : "b", d = f.kind === "exam"; return { q: a[k + "q"] ?? d, o: a[k + "o"] ?? d, h: !!a.h }; };
  const poSet = (f, key, v) => { const a = store.get("lhm-popt", {}); a[key === "h" ? "h" : (f.kind === "exam" ? "e" : "b") + key] = v; store.set("lhm-popt", a); };
  function shuf(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const SEC_NAME = { TN: "Phần I. Trắc nghiệm nhiều lựa chọn", DS: "Phần II. Trắc nghiệm đúng sai", TLN: "Phần III. Trả lời ngắn", TL: "Phần IV. Tự luận" };
  // tiêu đề phần (Phần I/II/III/IV, Trắc nghiệm, Đúng sai, Trả lời ngắn, Tự luận): trả về loại để tô màu, không phải tiêu đề phần thì ""
  const PART_NO = { i: "TN", 1: "TN", ii: "DS", 2: "DS", iii: "TLN", 3: "TLN", iv: "TL", 4: "TL" };
  function partOf(src) {
    const t = String(src || "").replace(/\\[a-zA-Z]+\*?|[{}$]/g, " ").replace(/\s+/g, " ").trim();
    const m = /^ph(?:ầ|Ầ)n\s+(iv|i{1,3}|[1-4])\b\s*[.:–-]?\s*/i.exec(t);
    const rest = (m ? t.slice(m[0].length) : t.replace(/^(?:luyện tập|phiếu)[^:]{0,40}:\s*/i, "")).slice(0, 70);
    const kw = /^(?:câu\s+)?(?:trả lời\s+)?(?:trắc nghiệm|đúng\s*sai|trả lời ngắn|tự luận)/i.test(rest);
    if (!m && !kw) return "";
    const k = /đúng\s*(?:\/|hoặc)?\s*sai/i.test(rest) ? "DS" : /trả lời ngắn/i.test(rest) ? "TLN" : /tự luận/i.test(rest) ? "TL" : m ? PART_NO[m[1].toLowerCase()] : /trắc nghiệm/i.test(rest) ? "TN" : "";
    return k || "TN";
  }
  // vẽ danh sách câu, chèn khung thông tin chung trước câu đầu của mỗi đề chùm; số câu đếm lại từ 1
  function withClusters(list, f, ctx, render) {
    let html = ""; const seen = new Set();
    list.forEach((q, i) => {
      if (q.cl && !seen.has(q.cl)) { seen.add(q.cl); html += clusterBox(q.clSrc, list.map((x, j) => x.cl === q.cl ? j + 1 : 0).filter(Boolean), f, ctx); }
      html += render(q, i + 1);
    });
    return html;
  }
  function mixQ(q, r) {
    if (q.type !== "TN" || !q.options || q.options.length !== 4) return { ...q };
    const ord = shuf([0, 1, 2, 3], r);
    return { ...q, options: ord.map(i => q.options[i]), answer: q.answer == null ? q.answer : ord.indexOf(q.answer), oord: ord }; // oord[i]: phương án gốc đang ở vị trí i
  }
  function mixList(qs, seed) {
    if (!seed) return qs; const r = rng(seed), units = [], byCl = new Map();
    for (const q of qs) { if (q.cl) { if (!byCl.has(q.cl)) { const u = []; byCl.set(q.cl, u); units.push(u); } byCl.get(q.cl).push(q); } else units.push([q]); }
    return shuf(units, r).flat().map(q => mixQ(q, r));
  }
  // o.q: xáo thứ tự câu (trong từng phần), o.o: xáo phương án A–D; exam: đánh số lại theo phần như đề thi
  function mixDoc(doc, seed, o = { q: true, o: true }, exam = true) {
    if (!seed || (!o.q && !o.o)) return doc;
    const r = rng(seed), nodes = [], mq = q => o.o ? mixQ(q, r) : { ...q }; let run = [];
    const flush = () => { if (run.length) { for (const n of o.q ? shuf(run, r) : run) nodes.push({ ...n, q: mq(n.q) }); run = []; } };
    for (const n of doc.nodes) {
      if (n.t === "q" && n.q.cl) { flush(); nodes.push({ ...n, q: mq(n.q) }); continue; } // câu đề chùm: giữ nguyên chỗ và thứ tự
      if (n.t === "q" && (!run.length || run[0].q.type === n.q.type)) run.push(n); else { flush(); if (n.t === "q") run.push(n); else nodes.push(n); }
    }
    flush();
    let no = 0; for (const n of nodes) if (n.t === "q") { n.q.ono = n.q.no; n.q.no = ++no; } // ono: số câu gốc, dùng cho đánh dấu
    numberDoc(nodes, exam);
    return { ...doc, nodes, qs: nodes.filter(n => n.t === "q").map(n => n.q) };
  }

  /* ---------- kế hoạch bài dạy: chia phần, mỗi phần có nút sửa + AI (ADMIN) ---------- */
  // mỗi tiêu đề, mỗi hộp hoạt động, mỗi nhãn "Hoạt động"/"TIẾT" là một phần riêng để AI xử lí nhanh
  const KH_HEAD = /^(?:\\(?:section|subsection|subsubsection|paragraph)\*?\{|\\begin\{hoatdong\})/gm;
  function khSections(text) {
    const pos = [...text.matchAll(KH_HEAD)].map(m => m.index); const out = [];
    if (!pos.length || pos[0] > 0) out.push(text.slice(0, pos[0] ?? text.length));
    pos.forEach((p, i) => out.push(text.slice(p, pos[i + 1] ?? text.length)));
    return out;
  }
  function khSecHTML(src, f, ctx) {
    const m = /^\\(section|subsection|subsubsection|paragraph)\*?\{/.exec(src);
    let h = "", body = src;
    if (m) {
      let i = m[0].length, d = 1; while (i < src.length && d) { if (src[i] === "{") d++; else if (src[i] === "}") d--; i++; }
      const lv = { section: 2, subsection: 3, subsubsection: 4, paragraph: 4 }[m[1]];
      h = `<h${lv} class="dh">${rich(src.slice(m[0].length, i - 1), f, ctx)}</h${lv}>`; body = src.slice(i);
    }
    const b = rich(body.replace(/^%.*$/gm, "").replace(/^\\textbf\{Học liệu trên web:\}.*$/gm, ""), f, ctx); // đường tới học liệu đã có ở đầu trang, luôn theo danh sách mới nhất
    return h + (b.replace(/<[^>]+>|\s|&nbsp;/g, "") || /<img/.test(b) ? `<div class="prose">${b}</div>` : "");
  }
  function renderKh(f, doc) {
    if (window.LHMKhChuan) doc.text = window.LHMKhChuan(doc.text, f.path); // tự sắp đúng thứ tự mục, thống nhất tiêu đề (assets/khchuan.js)
    const ctx = { tikz: [] }; const secs = khSections(doc.text);
    const bar = `<div class="khBar"><button class="btn sm" data-k="edit">✏️ Sửa</button><button class="btn sm" data-k="rewrite">✨ Viết lại</button><button class="btn sm" data-k="add">➕ Bổ sung</button><button class="btn sm" data-k="fix">🩹 Sửa lỗi</button><button class="btn sm" data-k="custom">💬 Yêu cầu khác</button></div>`;
    const html = secs.map((s, i) => !s.replace(/^%.*$/gm, "").trim() ? "" : `<section class="khSec" data-i="${i}">${bar}<div class="khBody">${khSecHTML(s, f, ctx)}</div></section>`).join("");
    view().insertAdjacentHTML("beforeend", `<div class="doc khDoc">${html}<div class="khEnd"><button class="btn" data-k="new">➕ Thêm phần mới bằng AI</button><span class="muted sm"> (ví dụ: “Hoạt động vận dụng”, “Phiếu học tập số 1”, “Câu hỏi trắc nghiệm củng cố”)</span></div></div>`);
    const root = view().querySelector(".khDoc");
    for (const el of root.querySelectorAll(".prose,.dh")) lazyTypeset(el);
    drawFigures(root, ctx);
    const info = () => ({ subject: f.subject, grade: f.grade, lesson: lessonName(f.lesson || f.chapter), head: doc.text.slice(0, 1800) });
    root.addEventListener("click", async e => {
      const b = e.target.closest("[data-k]"); if (!b || b.closest(".khEd")) return;
      const sec = b.closest(".khSec"); const k = b.dataset.k;
      if (k === "new") return khEditor(f, doc, null, "new", info);
      khEditor(f, doc, sec, k, info);
    });
  }
  async function khEditor(f, doc, sec, mode, info) {
    await loadAdminJs();
    const host = sec || view().querySelector(".khEnd");
    if (host.querySelector(".khEd")) return;
    const secs = khSections(doc.text), idx = sec ? +sec.dataset.i : secs.length - 1;
    const old = sec ? secs[idx] : "";
    const ed = document.createElement("div"); ed.className = "khEd qeditor";
    ed.innerHTML = `<div class="row wrap aiBar"><b class="sm">AI:</b><button type="button" class="btn sm" data-m="rewrite">✨ Viết lại</button><button type="button" class="btn sm" data-m="add">➕ Bổ sung</button><button type="button" class="btn sm" data-m="fix">🩹 Sửa lỗi</button><button type="button" class="btn sm ghost" data-m="undo" hidden>↶ Hoàn tác</button><span class="sm aiSt"></span></div>
      <div class="row"><input class="khAsk" type="text" placeholder="${mode === "new" ? "Thầy muốn thêm phần gì? Ví dụ: Hoạt động 4 – Vận dụng: thiết kế thí nghiệm đo tần số sóng âm bằng điện thoại" : "Yêu cầu riêng cho AI (tuỳ chọn), ví dụ: thêm phiếu học tập, rút gọn còn 1 tiết, thêm câu hỏi gợi mở…"}"><button type="button" class="btn sm primary" data-m="${mode === "new" ? "new" : "custom"}">Gửi</button></div>
      <textarea spellcheck="false"></textarea>
      <div class="qprev"><p class="muted sm">Xem trước:</p><div class="qprevBody"></div></div>
      <div class="row"><button type="button" class="btn sm primary" data-m="save">💾 Lưu lên web</button><button type="button" class="btn sm" data-m="cancel">Hủy</button><span class="muted sm st"></span></div>`;
    host.appendChild(ed);
    const ta = ed.querySelector("textarea"), st = ed.querySelector(".st"), aiSt = ed.querySelector(".aiSt"), ask = ed.querySelector(".khAsk");
    ta.value = old; ta.rows = Math.min(22, Math.max(6, old.split("\n").length + 2));
    let undo = [];
    const prev = () => { const c = { tikz: [] }; const pb = ed.querySelector(".qprevBody"); pb.innerHTML = khSecHTML(ta.value, f, c); lazyTypeset(pb); drawFigures(pb, c); };
    let tm; ta.oninput = () => { clearTimeout(tm); tm = setTimeout(prev, 400); }; prev();
    const run = async m => {
      if (!window.LHMAdmin.hasAI()) {
        const key = (await askKeyText());
        if (!key) return;
        try { await window.LHMAdmin.setGeminiKey(key); } catch {}
      }
      if ((m === "custom" || m === "new") && !ask.value.trim()) { ask.focus(); aiSt.textContent = "Nhập yêu cầu trước."; return; }
      const btns = ed.querySelectorAll("[data-m]"); btns.forEach(x => x.disabled = true); aiSt.textContent = "⏳ AI đang soạn…";
      try {
        const out = await window.LHMAdmin.aiKh(ta.value, m, ask.value.trim(), info());
        undo.push(ta.value); ta.value = out; ta.rows = Math.min(22, Math.max(6, out.split("\n").length + 2)); prev();
        ed.querySelector('[data-m="undo"]').hidden = false; aiSt.textContent = "✅ Xong. Xem trước rồi bấm Lưu.";
      } catch (e) { aiSt.textContent = "⚠️ " + e.message; }
      btns.forEach(x => x.disabled = false);
    };
    ed.addEventListener("click", async e => {
      const b = e.target.closest("[data-m]"); if (!b) return; const m = b.dataset.m;
      if (m === "cancel") return ed.remove();
      if (m === "undo") { if (undo.length) { ta.value = undo.pop(); prev(); } if (!undo.length) b.hidden = true; return; }
      if (m === "save") {
        let nv = ta.value.replace(/\s+$/, "") + "\n"; if (/^\\section/.test(old) && nv.trim() && !/^\s*\\section/m.test(nv)) nv = old.trimEnd() + "\n\n" + nv; // AI viết lại làm mất tên bài, học liệu: giữ phần đó
        if (nv.trim() === old.trim()) return ed.remove();
        st.textContent = "Đang lưu…";
        try {
          let oldSrc = old, newSrc = nv;
          if (!sec) { oldSrc = secs[idx]; newSrc = secs[idx].replace(/\s+$/, "") + "\n\n" + nv; }
          const out = await window.LHMAdmin.saveQuestion(f.path, oldSrc, newSrc, [], undefined, t => window.LHMKhChuan ? window.LHMKhChuan(t, f.path) : t);
          doc.text = out || doc.text.replace(oldSrc, newSrc);
          S.docs.set(f.id, doc); toast("Đã lưu. Web cập nhật sau khoảng 1 phút.");
          const box = view().querySelector(".khDoc"); if (box) box.remove(); renderKh(f, doc);
        } catch (err) { st.textContent = "⚠️ " + err.message; }
        return;
      }
      run(m);
    });
    if (["rewrite", "add", "fix"].includes(mode)) run(mode);
    else if (mode === "custom" || mode === "new") ask.focus();
    ed.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  /* ---------- ADMIN: nút "➕ Tạo thêm đề ôn" trên trang bài (chỉ hiện khi kho bài tập đủ câu) ---------- */
  const loadDeOn = () => window.LHMDeOn ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/deon.js?v=1"; s.onload = res; s.onerror = () => rej(Error("Không tải được bộ tạo đề ôn.")); document.head.append(s); });
  async function deOnBar(f) {
    await loadDeOn();
    const d = f.path.slice(0, f.path.lastIndexOf("/")), sib = S.manifest.files.filter(x => !x.local && x.path.startsWith(d + "/") && x.path.indexOf("/", d.length + 1) < 0);
    const texts = new Map();
    await Promise.all(sib.filter(x => x.kind !== "kh" && !/\/(lt|pp|khbd)\.tex$/.test(x.path)).map(async x => { try { texts.set(x.path, (await loadDoc(x)).text); } catch {} }));
    if (!isAdmin() || location.hash.split("?")[0] !== "#/f/" + f.id) return;
    const pl = LHMDeOn.plan(f.path, f.subject, f.grade, sib, texts); if (!pl) return;
    const host = view().querySelector(".sibBar") || view().querySelector("h1.pageT"); if (!host || view().querySelector(".deOnBar")) return;
    const bar = document.createElement("div"); bar.className = "deOnBar";
    const cnt = Object.entries(pl.tg).filter(([, n]) => n).map(([t, n]) => n + " " + t).join(" + ");
    if (pl.can > 0) {
      bar.innerHTML = `<button type="button" class="btn sm primary">➕ Tạo thêm đề ôn</button><span class="muted sm">kho còn đủ câu cho ${pl.can} đề · mỗi đề ${cnt} · đã có ${pl.nOn} đề ôn</span>`;
      const b = bar.querySelector("button");
      b.onclick = async () => {
        b.disabled = true; b.textContent = "Đang tạo…";
        try {
          const o = LHMDeOn.make(pl, f.subject, f.grade); await loadAdminJs();
          const e = await window.LHMAdmin.createFile(o.path, o.text, "Thêm đề ôn " + o.path.split("/").pop() + " (tự sinh)");
          if (!S.byId.has(e.id)) { Object.assign(e, { counts: o.counts }); S.manifest.files.push(e); S.byId.set(e.id, e); }
          toast("Đã tạo " + o.path.split("/").pop().replace(".tex", "") + ". Đang mở…"); location.hash = "#/f/" + e.id;
        } catch (err) { b.disabled = false; b.textContent = "➕ Tạo thêm đề ôn"; toast("Không tạo được: " + err.message); }
      };
    } else if (!pl.full) {
      bar.innerHTML = `<span class="muted sm">➕ Tạo thêm đề ôn: chưa đủ câu (thiếu ${esc(pl.miss.join(", ") || "câu có lời giải")}). Thêm câu vào bài tập rồi quay lại.</span>`;
    } else return;
    host.after(bar);
  }
  /* ---------- ADMIN: 🤖 Trợ lý soạn đề ngay trên trang bài (thêm câu vào tệp đang xem hoặc tạo tệp mới trong bài) ---------- */
  function lessonAIPanel(f) {
    const host = view().querySelector(".sibBar") || view().querySelector("h1.pageT"); if (!host || view().querySelector(".lessonAI")) return;
    const d = document.createElement("details"); d.className = "lessonAI";
    d.innerHTML = '<summary class="btn sm">🤖 Trợ lý soạn đề · thêm câu vào bài này <small>▾</small></summary><div class="lsAI"><p class="muted sm">Đang mở…</p></div>';
    host.after(d); let done = false;
    d.addEventListener("toggle", async () => {
      if (!d.open || done) return; done = true; const box = d.querySelector(".lsAI");
      try { await loadAdminJs(); await window.LHMAdmin.lessonAI(box, f, { S, view, outline, esc, rich, typeset, drawFigures, loadDoc, describe, toast, REPO, BRANCH, fnv, urlOf, crumbs, refUrl }); }
      catch (e) { done = false; box.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    });
  }
  async function pageFile(id) {
    let f = S.byId.get(id);
    if (!f && id.startsWith("r-")) f = await (await loadMay()).moDe(id).catch(() => null); // đề cá nhân trên máy
    if (f?.local) goBar();
    if (!f && !id.startsWith("r-") && !S.alias?.has(id)) { view().innerHTML = '<p class="loading">Đang tìm tệp…</p>'; await S.treeP; if (location.hash.split("?")[0] !== "#/f/" + id) return; f = S.byId.get(id); }
    if (!f && S.alias?.has(id)) { location.replace("#/f/" + S.alias.get(id)); return; }
    if (f && f.kind === "kh" && !isAdmin()) { view().innerHTML = `<p class="muted">Kế hoạch bài dạy chỉ dành cho giáo viên. <a href="#/">Về trang chủ</a></p>`; return; }
    if (f && f.group && !seeGroup(f)) { view().innerHTML = `<p class="muted">Tài liệu riêng của nhóm <b>${esc(f.group)}</b>. Đăng nhập VIP của nhóm để xem. <a href="#/">Về trang chủ</a></p>`; return; }
    if (!f) { view().innerHTML = `<p class="muted">Không tìm thấy tệp. <a href="#/">Về trang chủ</a></p>`; return; }
    setNav(f.local ? "may" : f.kind === "exam" ? "de" : "bai"); if (!f.local) remember(id); document.body.classList.toggle("dRieng", !!f.local);
    const back = f.local ? [["Trên máy", "#/may"]] : f.kind === "exam" ? [["Đề ôn thi", hashWith("#/de", { s: mon(f), ...(lop(f) && { g: f.grade }) })]] : [["Bài Học", hashWith("#/bai", { s: f.subject, g: f.grade })]];
    const bar0 = $("#goBar"), goiGon = !isAdmin() && (f.kind === "de" || f.kind === "dang" || f.kind === "exam"); if (bar0 && view().contains(bar0)) view().before(bar0);
    view().innerHTML = crumbs([...back, [monLop(f), null], ...(f.term === "THPT" || f.local ? [] : [f.kind === "exam" ? [TERM_NAME[f.term], null] : [f.chapter, hashWith("#/bai", { s: f.subject, g: f.grade, b: f.id })]])]) +
      `<div class="fHead"><div class="fT"><h1 class="pageT">${esc(f.kind === "exam" ? f.title : lessonName(f.lesson || f.chapter))}${countQ(f) && !f.local ? starBtn(f) : ""}</h1><p class="sub">${esc([f.kind !== "exam" && f.title, monLop(f)].filter(Boolean).join(" · "))}</p></div><div class="fAct"></div></div>${sibBar(f)}<p class="loading">Đang tải câu hỏi…</p>`;
    view().classList.toggle("fGon", goiGon); if (bar0 && !bar0.hidden) view().querySelector(".fHead").prepend(bar0);
    // trang có thể bị vẽ lại trong lúc tải (phiên VIP vừa xác nhận, học sinh bấm sang bài khác): lượt cũ dừng, không đụng trang mới
    const ld = view().querySelector(".loading"), gt = view().querySelector(".sibBar .gTab"), gc = gt?.querySelector(".has,[aria-current]"); if (gc) gt.scrollLeft = gc.offsetLeft - gt.offsetLeft - 40; // điện thoại: kéo tới nhóm đang xem
    let doc; try { doc = await loadDoc(f); } catch (e) { view().classList.remove("fGon"); ld.textContent = e.message; return; }
    if (!ld.isConnected) return;
    if (location.hash.split("?")[0] !== "#/f/" + id) return;
    if (f.live && f.kind === "exam") view().querySelector("h1.pageT").firstChild.data = f.title; // tên thật đọc từ nội dung đề
    if (f.kind === "kh") { $(".loading").remove(); renderKh(f, doc); return; }
    if (rnOf(f)) { await renumLocal(f, doc); if (!ld.isConnected) return; }
    if (isAdmin() && !f.local && f.kind !== "exam" && f.kind !== "kh") deOnBar(f).catch(e => console.warn(e)), lessonAIPanel(f);
    // ⚙ Tuỳ chọn luyện tập (học sinh): trộn câu, trộn phương án, ẩn câu đã đúng. Đề mặc định trộn cả hai như trước, bài tập mặc định giữ nguyên thứ tự
    const PKEY = "lhm-practice-" + f.id, po = poGet(f), canPo = !isAdmin() && doc.qs.some(q => q.type !== "TL");
    const mo = isAdmin() ? { q: f.kind === "exam", o: f.kind === "exam" } : po;
    if (mo.q || mo.o) { // mỗi lần mở (khi chưa làm dở) xáo lại; đang làm dở thì giữ cách xáo cũ
      const MIX = "lhm-mix-" + f.id, KM = "lhm-keepmix-" + f.id, busy = Object.keys(store.get(PKEY, {})).length || sessionStorage.getItem(KM); sessionStorage.removeItem(KM); // KM: vừa bấm Làm lại câu chưa đúng, giữ nguyên chỗ các câu
      let seed = busy ? store.get(MIX) : 0; if (!seed) { seed = newSeed(); store.set(MIX, seed); }
      doc = f.kind === "exam" ? mixDoc(doc, seed, mo) : mixDoc(doc, seed, { q: false, o: mo.o }, false); // bài tập: thứ tự câu xáo trong từng dạng, xem dưới
      mo.seed = seed;
    }
    { const RM = "lhm-remap-" + f.id, pend = store.get(RM); // vừa đổi cách trộn: đưa bài đã làm (theo câu, phương án gốc) về đúng chỗ mới
      if (pend) { store.del(RM); const a = {}; for (const q of doc.qs) { const v = pend[q.ono || q.no]; if (v !== undefined) a[q.no] = q.type === "TN" && q.oord ? q.oord.indexOf(+v) : v; } store.set(PKEY, a); } }
    const ctx = { tikz: [] };
    const types = [...new Set(doc.qs.map(q => q.type))].sort((a, b) => Object.keys(TYPE_NAME).indexOf(a) - Object.keys(TYPE_NAME).indexOf(b));
    const fbar = doc.qs.length ? `<div class="fbar"><div class="filters"><button class="chip goC" type="button" data-back title="Quay lại trang vừa xem" aria-label="Quay lại"${HIST.length > 1 ? "" : " disabled"}>← Quay lại</button><a class="chip goC" href="${esc($("#goBar a")?.getAttribute("href") || "#/")}">${esc($("#goBar a")?.textContent || "↑")}</a><button class="chip tocBtn" type="button">${IC.menu} Mục lục</button>${canFs() ? '<button class="chip fsChip" type="button" title="Phần câu hỏi chiếm hết màn hình">' + IC.full + ' Toàn màn hình</button>' : ""}<button class="chip on" data-t="">Tất cả <small>${doc.qs.length}</small></button>${types.map(t => `<button class="chip" data-t="${t}">${TYPE_NAME[t]} <small>${doc.qs.filter(q => q.type === t).length}</small></button>`).join("")}<button class="chip markChip" data-t="mark">🔖 Ôn lại <small id="markN">0</small></button></div>${goiGon ? `<details class="fOpt"><summary class="chip">${IC.gear} <span>Bộ lọc &amp; Tuỳ chọn</span> ▾</summary><div class="fPop"></div></details>` : ""}<div class="pbar"><span id="pbarFill"></span></div></div>` : "";
    // ADMIN: công cụ quản lý gom vào menu 🛠 Công cụ (và các nút tệp GitHub, xem secTools) để phần câu hỏi hiện cao hơn; học sinh, trưởng nhóm giữ nguyên
    const keepB = f.local ? "" : `<button class="btn" id="keepBtn" type="button" title="Tải bài này về máy và cất vào thư mục của mình">📁 Cất vào thư mục</button>`, recB = '<button class="btn" data-rec type="button" title="Quay màn hình và/hoặc ghi âm, lưu trên máy">⏺ Ghi hình</button>';
    const liveB = '<button class="btn" id="liveBtn" title="Chiếu từng câu kèm mã QR, học sinh quét để làm đúng câu đang chiếu">📡 Chiếu trực tiếp</button>', rwB = '<button class="btn" id="rwBtn" title="Cho AI viết lại câu trong đề này (xem trước, không xóa câu)">✨ AI viết lại</button>';
    const duelB = '<button class="btn duelBtn" id="duel" title="Chọn số câu, mức độ rồi gửi link thách bạn bè">⚔️ Thách đấu</button>', moreB = '<button class="btn moreB" type="button" aria-expanded="false">⋯ Thêm</button>', sumB = '<button class="btn" id="summaryBtn">📊 Tổng kết</button>';
    const admMenu = `<details class="admMenu"><summary class="btn" title="Mức độ, đánh giá, AI viết lại, thêm câu, lọc trùng, sửa tệp… (chỉ ADMIN)">🛠 Công cụ <small>▾</small></summary><div class="admPop"><button class="btn" id="lvBtn" type="button" title="Gán mức độ cho các câu (AI gợi ý, sửa tay được) – ADMIN">🏷 Mức độ</button><button class="btn" id="rtBtn" type="button" title="Học sinh chấm sao từng câu; AI đề xuất đổi mức độ – ADMIN">⭐ Đánh giá</button>${rwB}<a class="btn addW" href="#/admin?p=${encodeURIComponent(f.path)}" title="Gửi Word, .tex, PDF, ảnh hoặc ra lệnh cho Gemini/Claude, rồi đưa thêm câu vào đề này (ADMIN)">🤖 Thêm từ Word, ảnh</a><button class="btn" id="ddBtn" type="button" title="AI/máy tìm câu gần giống nhau trong đề và xóa bớt (ADMIN)">🧹 Lọc câu trùng</button>${keepB}${recB}</div></details>`;
    const btns = (isLeaderUser() ? liveB + rwB : "") + (goiGon ? "" : duelB) + keepB + recB + (goiGon ? "" : moreB) + sumB, lamB = '<button class="btn primary" id="startExam">⏱ Làm bài có tính giờ</button>';
    // ADMIN: nút làm bài đặt chung một hàng với hàng lọc (chip nhỏ), không còn hàng .tools riêng
    const admAct = isAdmin() && doc.qs.length ? `<button class="chip act pri" id="startExam" type="button" title="Làm bài có tính giờ">⏱ Làm bài</button><button class="chip act" id="assign" type="button" title="Giao đề cho học sinh">🔗 Giao đề</button><button class="chip act" id="liveBtn" type="button" title="Chiếu từng câu kèm mã QR, học sinh quét để làm đúng câu đang chiếu">📡 Chiếu</button><button class="chip act duelBtn" id="duel" type="button" title="Chọn số câu, mức độ rồi gửi link thách bạn bè">⚔️ Thách đấu</button><button class="chip act" id="summaryBtn" type="button" title="Tổng kết luyện tập">📊 Tổng kết</button>${admMenu.replace('<summary class="btn"', '<summary class="chip act"')}<button class="chip act" id="resetPractice" type="button" hidden>↺ Làm lại</button>${seeKey(f) ? "" : '<button class="chip act" id="keyHint" type="button">🔑 Mở đáp án</button>'}${vipFor(f) ? "" : '<button class="chip act" id="vipHint" type="button">⭐ VIP</button>'}<span class="muted sm actPg" id="progress"></span><span id="pgState"></span><span class="actSep" aria-hidden="true"></span>` : "";
    const tools = isAdmin() ? "" : doc.qs.length ? `<div class="tools">
        <div class="row">${goiGon ? "" : lamB}<button class="btn" id="assign">🔗 Giao đề cho học sinh</button>${btns}<button class="btn" id="resetPractice" hidden>↺ Làm lại bài</button><span class="muted sm" id="progress"></span><span id="pgState"></span>${seeKey(f) ? "" : '<button class="btn ghost" id="keyHint">🔑 Mở đáp án</button>'}${vipFor(f) ? "" : `<button class="btn ghost" id="vipHint">${student() ? "🔒 Lời giải ngoài gói" : "⭐ VIP: lời giải"}</button>`}</div></div>` : "";
    // ---- chia theo dạng: \dangbt{...} đứng riêng hoặc gắn trong câu ----
    const groups = []; let cur = null;
    const openDang = name => { name = name.trim(); if (!name || (cur && cur.name === name)) return; cur = groups.find(g => g.name === name) || (groups.push({ name, n: 0, no: groups.length + 1 }), groups[groups.length - 1]); };
    const tks = new Map(doc.nodes.filter(n => n.t === "text").map((n, i) => [n, i])); // data-k: thứ tự đoạn chữ trong tệp gốc (secTools dùng)
    const plan = (isBt(f) && !isOn(f) ? arrangeDang(doc.nodes) : doc.nodes).map(n => {
      if (n.t === "text") {
        const ms = dangsIn(n.src); ms.forEach(openDang);
        return { n, src: n.src.replace(DB, "").replace(DENV, (x, a, b) => a === undefined && /[:;]\s*$/.test(b) ? x : "\\begin{dang}{}" + (a === undefined ? "\n" : "")), g: ms.length ? cur : null };
      }
      if (n.t === "q") { if (n.q.dang) openDang(n.q.dang); if (cur) cur.n++; return { n, g: cur }; }
      return { n };
    });
    if (isBt(f)) { const at = new Map(); plan.forEach((x, i) => { if (x.n.t === "q" && x.g && !at.has(x.g)) at.set(x.g, i); }); groups.sort((x, y) => (at.get(x) ?? 1e9) - (at.get(y) ?? 1e9)); } // số dạng theo thứ tự hiện trên trang
    { let k = 0, z = 0; for (const g of groups) g.no = g.n ? ++k : "x" + ++z; } // dạng chưa có câu không chiếm số thứ tự
    if (mo.q && f.kind !== "exam") { // bài tập: xáo các câu liền nhau cùng dạng, cùng loại (không đụng đề chùm); số câu (q.no) giữ nguyên nên bài đã làm không lệch
      const r = rng(mo.seed ^ 0x5bd1e995); let i = 0;
      while (i < plan.length) {
        const a = plan[i], ok = x => x && x.n.t === "q" && !x.n.q.cl && x.n.q.type === a.n.q.type && x.g === a.g;
        if (a.n.t !== "q" || a.n.q.cl) { i++; continue; }
        let j = i + 1; while (ok(plan[j])) j++;
        if (j - i > 1) plan.splice(i, j - i, ...shuf(plan.slice(i, j), r));
        i = j;
      }
      let d = 0; for (const x of plan) if (x.n.t === "q") x.n.q.dno = ++d;
    }
    const multi = groups.length >= 2;
    let body = "", shown = null, tk = 0; const seenH = new Set();
    for (const [k, it] of plan.entries()) {
      const n = it.n; if (n.t === "text") tk = tks.get(n);
      if (multi && !isOn(f) && it.g && it.g !== shown) { const first = !seenH.has(it.g.no); seenH.add(it.g.no); shown = it.g; body += `<h2 class="dangH" ${first ? `id="dang-${it.g.no}"` : ""} data-d="${it.g.no}"><span class="dn">Dạng ${it.g.no}</span><span class="dt">${esc(it.g.name)}</span><small>${it.g.n} câu</small></h2>`; }
      if (n.t === "h" && k === 0 && f.kind === "exam") continue; // tiêu đề trùng tên đề
      if (n.t === "h") { const pt = partOf(n.src); body += `<h${Math.min(n.level + 1, 4)} class="dh${pt ? ` partH p-${pt}` : ""}">${rich(n.src, f, ctx)}</h${Math.min(n.level + 1, 4)}>`; }
      else if (n.t === "text" && n.cl) { const nos = doc.qs.filter(x => x.cl === n.cl).map(x => x.dno || x.no); body += clusterBox(n.src, nos, f, ctx).replace('<div class="prose cluster"', `<div data-k="${tk}" class="prose cluster"${multi && shown ? ` data-d="${shown.no}"` : ""}`); }
      else if (n.t === "text") { const h = rich(multi ? it.src : n.src, f, ctx); if (h.replace(/<[^>]+>|\s|&nbsp;/g, "")) body += `<div data-k="${tk}" class="prose"${multi && shown ? ` data-d="${shown.no}"` : ""}>${h}</div>`; }
      else body += questionHTML(multi || isOn(f) ? { ...n.q, dang: "" } : n.q, f, ctx, "practice").replace('<article class="q"', `<article data-d="${multi && it.g ? it.g.no : ""}" class="q"`);
    }
    const listD = groups.filter(g => g.n); // dạng chưa có câu nào thì không đưa vào danh sách chọn
    const dangNav = multi && listD.length && !isOn(f) ? `<nav class="dangNav" hidden><div class="dnBox"><header><b>📂 Chọn dạng bài</b><button type="button" class="dnX" aria-label="Đóng">✕</button></header><div class="dnL"><button type="button" class="dchip all" data-d=""><span>${IC.menu}</span><em>Tất cả các dạng</em><small>${doc.qs.length} câu</small></button>${listD.map(g => `<button type="button" class="dchip" data-d="${g.no}"><span>${g.no}</span><em>${esc(g.name)}</em><small>${g.n} câu</small></button>`).join("")}</div></div></nav>` : "";
    const poH = canPo ? `<details class="pOpt"${goiGon || sessionStorage.getItem("lhm-popt-open") ? " open" : ""}><summary>⚙ Tuỳ chọn luyện tập</summary><div class="poBody"><label><input type="checkbox" data-po="q"${po.q ? " checked" : ""}> Trộn thứ tự câu hỏi</label>${doc.qs.some(q => q.type === "TN") ? `<label><input type="checkbox" data-po="o"${po.o ? " checked" : ""}> Trộn thứ tự phương án (phần 1)</label>` : ""}<label><input type="checkbox" data-po="h"${po.h ? " checked" : ""}> Ẩn các câu đã làm đúng</label><span class="poBtns"><button type="button" class="btn sm primary" id="poRedo" disabled>Làm lại câu chưa đúng</button><button type="button" class="btn sm poRst" id="poReset">Làm lại từ đầu</button></span></div></details>` : "";
    $(".loading").remove();
    view().insertAdjacentHTML("beforeend", tools + (doc.qs.length && !f.local && !adminSession() && !leaderGroup() ? watchNote("Thầy xem được em đang làm bài này, câu nào đúng, câu nào sai.") : "") + (admAct ? fbar.replace('<button class="chip tocBtn"', admAct + '<button class="chip tocBtn"') : fbar) + poH + dangNav + `<div class="doc">${body || '<p class="muted">Tệp chưa có nội dung.</p>'}</div>`);
    if (goiGon) { // hàng 1: tên bài + nút làm bài; hàng 2: lọc câu; mọi thứ khác nằm trong Bộ lọc & Tuỳ chọn
      const pop = view().querySelector(".fPop"), fo = pop?.parentNode, v = view(); if (!pop) v.classList.remove("fGon");
      else {
        v.querySelector(".fAct").innerHTML = lamB + duelB;
        for (const [t, s] of [["Học liệu của bài", ".sibBar"], ["Luyện tập", ".pOpt"], ["Công cụ", ".tools"], ["", ".watchNote"]]) { const e = v.querySelector(s); if (!e) continue; if (t) pop.insertAdjacentHTML("beforeend", `<h4>${t}</h4>`); pop.append(e); }
        pop.insertAdjacentHTML("afterbegin", '<h4>Loại câu</h4><div class="row fLoai"></div>'); // bản sao của hàng lọc, dùng khi màn hình hẹp không hiện đủ
        fo.addEventListener("toggle", () => { if (!fo.open) return; const w = pop.querySelector(".fLoai"); w.textContent = ""; for (const c of v.querySelectorAll(".filters .chip[data-t]")) { const b = document.createElement("button"); b.type = "button"; b.className = "chip" + (c.classList.contains("on") ? " on" : ""); b.innerHTML = c.innerHTML.replace(/ id="[^"]*"/g, ""); b.onclick = () => { fo.open = false; c.click(); }; w.append(b); } });
        if (sessionStorage.getItem("lhm-fopt")) { sessionStorage.removeItem("lhm-fopt"); fo.open = true; }
      }
    }
    view().querySelector(".fbar [data-back]")?.addEventListener("click", () => history.back());
    if (f.kind === "lt" || f.kind === "pp") { view().querySelector(".doc").classList.add("ltDoc"); view().querySelectorAll(".doc>.prose:not(.cluster)").forEach(boxLT); if (f.kind === "pp") soVD(view().querySelector(".doc")); lgKhoa(view().querySelector(".doc"), f); ltTatCa(view().querySelector(".doc")); loaLT(view().querySelector(".doc")); }
    else view().querySelectorAll(".doc>.prose:not(.cluster)").forEach(p => { if (p.querySelector(".box-h")) boxLT(p); }); // phương pháp, ví dụ mẫu đặt ngay trong trang dạng bài
    if (f.kind !== "lt" && f.kind !== "pp") lgKhoa(view().querySelector(".doc"), f);
    for (const el of view().querySelectorAll(".prose,.q,.dh")) lazyTypeset(el);
    drawFigures(view(), ctx);
    bindPractice(view(), doc, f); if (doc.qs.length) { rateBadges(view(), f); errJump(view(), f); }
    if (isAdmin()) secTools(view(), f, doc);
    if (isAdmin() && (f.kind === "de" || f.kind === "dang")) for (const t of ppTargets(f, doc)) {
      const b = document.createElement("button"); b.type = "button"; b.className = "btn sm ppBtn" + (t.pp && t.vd ? "" : " miss");
      b.textContent = t.pp && t.vd ? "✏️ Sửa phương pháp" : `✨ AI soạn ${[!t.pp && "phương pháp", !t.vd && "ví dụ"].filter(Boolean).join(" + ")}`;
      b.title = "Chỉ ADMIN thấy nút này"; b.onclick = () => ppDialog(f, doc, t);
      const h = multi && [...view().querySelectorAll(".doc .dangH[id]")].find(x => x.querySelector(".dt").textContent === t.name);
      if (h) h.append(b); else if (!multi) { const w = document.createElement("div"); w.className = "ppBar"; w.append(b); view().querySelector(".doc").before(w); }
    }
    let fType = "", fDang = "", fLv = null, hideOk = canPo && po.h; S.dangOn = "";
    const dgW = dgKey(params().get("dg")); // mở từ trang Phương pháp: chỉ hiện câu của dạng đó
    const applyFilter = () => {
      for (const q of view().querySelectorAll(".doc .q")) q.hidden = (fType === "mark" ? !q.classList.contains("marked") : fType && q.dataset.type !== fType) || (fDang && q.dataset.d !== fDang) || (fLv !== null && q.dataset.lv !== fLv) || (hideOk && !!q.querySelector(".res.ok"));
      const lb = view().querySelector(".lvFilt"); if (lb) { lb.hidden = fLv === null; lb.querySelector("b").textContent = fLv ? LEVEL_NAME[fLv] : "Chưa phân mức"; }
      const vis = d => [...view().querySelectorAll(`.doc .q[data-d="${d}"]`)].some(q => !q.hidden);
      for (const p of view().querySelectorAll(".doc .prose,.doc .dh"))
        p.hidden = fDang ? p.dataset.d !== fDang : (fType ? !(p.classList.contains("prose") && p.dataset.d && vis(p.dataset.d)) : false);
      for (const h of view().querySelectorAll(".doc .dangH")) h.hidden = ![...view().querySelectorAll(`.doc .q[data-d="${h.dataset.d}"]`)].some(q => !q.hidden);
      if (fDang) [...view().querySelectorAll(".doc .dangH")].filter(h => !h.hidden).slice(1).forEach(h => { h.hidden = true; }); // đang xem một dạng: chỉ cần một tiêu đề
      let em = view().querySelector(".noQ"); if (!em) { em = document.createElement("p"); em.className = "muted noQ"; view().querySelector(".doc")?.before(em); }
      em.hidden = [...view().querySelectorAll(".doc .q")].some(q => !q.hidden); em.textContent = hideOk && !fType && !fDang && fLv === null ? "Em đã làm đúng hết các câu. Bỏ chọn « Ẩn các câu đã làm đúng » để xem lại." : "Không có câu nào khớp bộ lọc. Chọn « Tất cả » để xem lại các câu.";
      for (const d of view().querySelectorAll(".dangNav .dchip")) d.classList.toggle("on", d.dataset.d === fDang);
      S.dangOn = listD.find(g => String(g.no) === fDang)?.name || "";
      const db = view().querySelector(".dangB"), at = listD.findIndex(g => String(g.no) === fDang); if (db) { db.classList.toggle("on", at >= 0); db.querySelector("span").textContent = at < 0 ? `Dạng bài (${listD.length})` : `Dạng ${fDang}: ${listD[at].name}`; }
      const on = view().querySelector(".dgOn"); if (on) on.hidden = !fDang;
      const nx = view().querySelector(".dangNext"); if (nx) { nx.hidden = at < 0; const g = listD[at + 1]; nx.querySelector(".btn.primary").hidden = !g; if (g) { nx.querySelector(".btn.primary").dataset.d = g.no; nx.querySelector(".btn.primary").textContent = `Dạng tiếp theo: ${g.name} ▶`; } }
    };
    view().querySelector(".filters")?.insertAdjacentHTML("beforeend", '<button class="chip on lvFilt" type="button" hidden title="Bỏ lọc mức độ">Mức: <b></b> ✕</button>');
    view().querySelector(".lvFilt")?.addEventListener("click", e => { e.stopPropagation(); fLv = null; applyFilter(); });
    bindToc(f, doc, v => { fLv = v; applyFilter(); view().querySelector(".doc")?.scrollIntoView({ behavior: "smooth", block: "start" }); });
    for (const c of view().querySelectorAll(".filters .chip:not(.tocBtn):not(.dangB):not(.lvFilt):not(.fsChip):not(.goC)")) c.onclick = () => {
      for (const x of view().querySelectorAll(".filters .chip:not(.tocBtn):not(.dangB):not(.lvFilt):not(.fsChip):not(.goC)")) x.classList.toggle("on", x === c);
      fType = c.dataset.t; applyFilter();
    };
    { const fc = view().querySelector(".fsChip"); if (fc) fc.onclick = goFull; }
    const dNav = view().querySelector(".dangNav");
    if (dNav) {
      view().querySelector(".filters .tocBtn").insertAdjacentHTML("afterend", '<button type="button" class="chip dangB" title="Chọn dạng bài">📂 <span></span> ▾</button>');
      view().querySelector(".doc").insertAdjacentHTML("afterend", '<div class="dangNext row center" hidden><button type="button" class="btn" data-d="">' + IC.menu + ' Tất cả các dạng</button><button type="button" class="btn primary"></button></div>');
      const db = view().querySelector(".dangB"), shut = () => { dNav.hidden = true; db.focus({ preventScroll: true }); };
      const pick = no => {
        fDang = no; applyFilter(); const bar = view().querySelector(".fbar"), first = (no && view().querySelector(`.doc .dangH[data-d="${no}"],.doc .q[data-d="${no}"]`)) || view().querySelector(".doc");
        const go = () => window.scrollTo({ top: first.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(bar).top) || 0) - bar.offsetHeight - 8 }); if (first) { go(); setTimeout(go, 500); } // chỉnh lại sau khi công thức vẽ xong
      };
      db.onclick = () => { dNav.hidden = false; (dNav.querySelector(".dchip.on") || dNav.querySelector(".dchip")).focus(); };
      dNav.onclick = e => { const d = e.target.closest(".dchip"); if (d) { shut(); pick(d.dataset.d); } else if (e.target === dNav || e.target.closest(".dnX")) shut(); };
      dNav.onkeydown = e => { if (e.key === "Escape") shut(); };
      for (const b of view().querySelectorAll(".dangNext .btn")) b.onclick = () => pick(b.dataset.d);
      { const g = dgW && listD.find(x => dgKey(x.name) === dgW); if (g) pick(String(g.no)); }
      applyFilter();
    }
    if (isOn(f)) { // đề ôn không ghi dạng; chỉ khi mở từ trang Phương pháp mới báo đang luyện dạng nào
      const g = dgW && listD.find(x => dgKey(x.name) === dgW), pp = files().find(x => x.kind === "pp" && x.lesson === f.lesson && x.grade === f.grade && x.subject === f.subject);
      if (g) {
        view().querySelector(".doc").insertAdjacentHTML("beforebegin", `<div class="dgOn"><span>✏️ Đang luyện dạng: <b>${esc(g.name)}</b> · ${g.n} câu</span>${pp ? `<a class="btn sm" href="#/f/${pp.id}?dg=${encodeURIComponent(g.name)}">💡 Về Phương pháp</a>` : ""}<button type="button" class="btn sm">Xem cả đề</button></div>`);
        view().querySelector(".dgOn button").onclick = () => { fDang = ""; history.replaceState(history.state, "", "#/f/" + f.id); applyFilter(); window.scrollTo(0, 0); };
        fDang = String(g.no); applyFilter();
      }
    }
    const pOpt = view().querySelector(".pOpt");
    if (pOpt) {
      if (!goiGon) pOpt.addEventListener("toggle", () => pOpt.open ? sessionStorage.setItem("lhm-popt-open", "1") : sessionStorage.removeItem("lhm-popt-open"));
      for (const c of pOpt.querySelectorAll("input[data-po]")) c.onchange = () => {
        const k = c.dataset.po; poSet(f, k, c.checked);
        if (k === "h") { hideOk = c.checked; applyFilter(); return; }
        const cur = store.get(PKEY, {}), orig = {}; // giữ bài đã làm: ghi lại theo số câu gốc, phương án gốc rồi vẽ lại đề
        for (const q of doc.qs) { const v = cur[q.no]; if (v !== undefined) orig[q.ono || q.no] = q.type === "TN" && q.oord ? q.oord[+v] : v; }
        if (Object.keys(orig).length) store.set("lhm-remap-" + f.id, orig);
        store.del("lhm-mix-" + f.id); if (goiGon) sessionStorage.setItem("lhm-fopt", "1"); route();
      };
    }
    if (hideOk) applyFilter();
    if (f.kind === "pp") ppDangs(view(), f, doc);
    const mb = view().querySelector(".moreB"); if (mb) mb.onclick = () => { const on = mb.closest(".tools").classList.toggle("more"); mb.setAttribute("aria-expanded", on); mb.textContent = on ? "▴ Thu gọn" : "⋯ Thêm"; };
    if (doc.qs.length) bindQNav({
      state: c => {
        const t = c.dataset.type, r = c.querySelector(".res"), v = ansOf(c); if (t === "TL") return { s: "", v: "" };
        if (!c.classList.contains("checked")) return { s: v ? "half" : "", v };
        return { s: /chưa có đáp/.test(r?.textContent || "") ? "na" : r?.classList.contains("ok") ? "ok" : "bad", v };
      },
      reveal: () => { fType = ""; fDang = ""; fLv = null; if (hideOk) { hideOk = false; poSet(f, "h", false); const hc = view().querySelector('.pOpt input[data-po="h"]'); if (hc) hc.checked = false; } for (const x of view().querySelectorAll(".filters .chip[data-t]")) x.classList.toggle("on", !x.dataset.t); applyFilter(); }
    });
    if ($("#startExam")) { $("#startExam").onclick = () => examDialog(f, doc, false); $("#assign").onclick = async () => { await loadQr(); examDialog(f, doc, true); }; $("#duel").onclick = async () => { await loadQr(); examDialog(f, doc, "duel"); }; const liv = $("#liveBtn"); if (liv) liv.onclick = async () => { try { await loadLive(); await window.LHMLive.start(liveApi(), f); } catch (e) { toast("Không mở được: " + (e?.message || e)); } }; const lvb = $("#lvBtn"); if (lvb) lvb.onclick = () => levelDialog(f, doc); const rtb = $("#rtBtn"); if (rtb) rtb.onclick = () => rateDialog(f, doc); const rwb = $("#rwBtn"); if (rwb) rwb.onclick = () => rewriteDialog(f, doc); const ddb = $("#ddBtn"); if (ddb) ddb.onclick = () => dedupeDialog(f, doc); }
    if ($("#duel") && !f.local && doc.qs.some(q=>["TN","DS","TLN"].includes(q.type)&&q.answer!=null)) {
      const link=document.createElement("a");link.className=isAdmin()?"chip act duelBtn":"btn duelBtn";link.href="#/doi/new/"+f.id+"-10-e";link.textContent="⚔️ Đấu đội";if(goiGon&&$("#assign"))$("#assign").after(link);else $("#duel").after(link);
    }
    if ($("#keyHint")) $("#keyHint").onclick = openUnlock;
    // mở từ trang tiến trình: tới đúng câu đã đánh dấu, hoặc chỉ hiện các câu đã đánh dấu
    const cNo = +params().get("c") || 0, go = cNo && (view().querySelector(`.doc .q[data-ono="${cNo}"]`) || (f.kind !== "exam" && view().querySelector(`.doc .q[data-no="${cNo}"]`))); if (go) { go.classList.add("goto"); setTimeout(() => go.scrollIntoView({ block: "center" }), 350); }
    if (params().get("m")) view().querySelector('.filters .chip[data-t="mark"]')?.click();
    if ($("#vipHint")) $("#vipHint").onclick = openVip;
  }

  /* ---------- câu hỏi ---------- */
  const LETTERS = "ABCD", SUBS = "abcd";
  // phương án ngắn xếp lưới 2×2: s2 = mọi màn hình, s2w = chỉ khi khung câu đủ rộng
  function optGon(os) {
    if (os.length !== 4 || os.some(o => /\\begin|\\includegraphics|\\\\|\n\s*\n|\\heva|\\hoac|\\tikz|!\[/.test(o.text || ""))) return "";
    const n = Math.max(...os.map(o => String(o.text || "").replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (x, a, b) => a.length > b.length ? a : b).replace(/\\(text|mathrm|mathbb|mathbf|overrightarrow|widehat|vec|sqrt|left|right|displaystyle)\b/g, "").replace(/\\[a-zA-Z]+/g, "x").replace(/[{}$^_\\]/g, "").trim().length));
    return n <= 11 ? " s2" : n <= 36 ? " s2w" : "";
  }
  function questionHTML(q, f, ctx, mode, key = "") {
    const head = `<div class="qh"><span class="qno">Câu ${q.dno || q.no}</span>${q.cl ? '<span class="qcl" title="Dùng thông tin chung ở trên">📎 Đề chùm</span>' : ""}<span class="qtype t-${q.type}">${TYPE_NAME[q.type]}</span>${q.level ? `<span class="qlv lv-${q.level}"><i>${"●".repeat(LEVEL_DOTS[q.level] || 1)}${"○".repeat(4 - (LEVEL_DOTS[q.level] || 1))}</i>${LEVEL_NAME[q.level] || q.level}</span>` : ""}${q.dang && mode === "practice" ? `<span class="dangName">${esc(q.dang)}</span>` : ""}<button type="button" class="btn sm draftBtn" title="Bảng vẽ nháp và ghi chú cho câu này">🖊<span class="lg2"> Nháp</span></button><button type="button" class="btn sm recQ" title="Chỉ quay/ghi âm riêng câu này (đề + bảng nháp)">⏺<span class="lg2"> Ghi</span><span class="lg"> câu này</span></button>${mode === "practice" && isAdmin() && q.span ? '<button type="button" class="btn sm qvid" title="Tạo video bài giảng / infographic bằng AI (ADMIN)">🎬<span class="lg"> Video AI</span></button><button type="button" class="btn sm qedit" title="Sửa câu này (ADMIN)">✏️<span class="lg"> Sửa</span></button>' : ""}</div>`;
    let ans = "";
    if (q.type === "TN") ans = `<div class="opts${optGon(q.options)}">${q.options.map((o, i) => `<button type="button" class="opt" data-i="${i}"><b>${LETTERS[i]}.</b><span>${rich(o.text, f, ctx)}</span></button>`).join("")}</div>`;
    else if (q.type === "DS") ans = `<div class="tf">${q.options.map((o, i) => `<div class="tfrow" data-i="${i}"><div class="tft"><b>${SUBS[i]})</b> ${rich(o.text, f, ctx)}</div><div class="tfb"><button type="button" data-v="1">Đúng</button><button type="button" data-v="0">Sai</button></div></div>`).join("")}</div>`;
    else if (q.type === "TLN") ans = `<div class="short"><input class="tlnReal" inputmode="decimal" autocomplete="off" tabindex="-1"><div class="tln4" role="group" aria-label="Điền đáp số, mỗi ô một kí tự (dấu âm và dấu phẩy cũng chiếm một ô)">${Array.from({ length: Math.min(8, Math.max(4, String(q.answer ?? "").replace(/[{}$\\\s]/g, "").length)) }, (_, i) => `<input class="tb" maxlength="1" inputmode="decimal" autocomplete="off" aria-label="Ô ${i + 1}">`).join("")}</div></div>`;
    const actions = mode === "practice" ? `<div class="qa">${q.type !== "TL" ? '<button type="button" class="btn sm primary check" disabled>Kiểm tra</button>' : ""}<button type="button" class="btn sm mark" title="Đánh dấu để ôn lại">🔖 Đánh dấu ôn lại</button><span class="res"></span></div>` : "";
    return `<article class="q${q.cl ? " inCluster" : ""}" data-type="${q.type}" data-lv="${q.level || ""}" data-rk="${rateKey(q)}" data-no="${q.no}" data-key="${esc(key)}">${head}<div class="stem">${rich(q.stem, f, ctx)}</div>${ans}${actions}${mode === "practice" && (q.solution || q.type !== "TL") ? `<button type="button" class="sol" aria-expanded="false"${q.type !== "TL" ? ' disabled title="Chọn đáp án và bấm Kiểm tra trước"' : ""}>💡 Lời giải</button>` : ""}<div class="solution" hidden></div></article>`;
  }
  const num = s => { const t = String(s).replace(/\s/g, "").replace(/,/g, ".").replace(/[^\d.\-+eE]/g, ""); const v = parseFloat(t); return isFinite(v) ? v : null; };
  // Ô đáp số kiểu phiếu trả lời: mỗi kí tự một ô (số, dấu âm, dấu phẩy); input.tlnReal giữ giá trị ghép để phần còn lại dùng như cũ.
  function tlnPaint(real) {
    const boxes = real.parentElement?.querySelectorAll(".tln4 .tb"); if (!boxes) return;
    const ch = [...String(real.value)]; boxes.forEach((b, i) => { b.value = ch[i] || ""; });
  }
  (() => {
    const boxesOf = b => [...b.parentElement.querySelectorAll(".tb")];
    const sync = b => { const real = b.closest(".short").querySelector(".tlnReal"); real.value = boxesOf(b).map(x => x.value).join(""); real.dispatchEvent(new Event("input", { bubbles: true })); };
    document.addEventListener("input", e => {
      const b = e.target; if (!b.classList?.contains("tb")) return;
      let c = b.value.slice(-1).replace(".", ","); if (c === "–" || c === "−") c = "-";
      if (!/^[0-9,\-]$/.test(c)) c = ""; b.value = c; sync(b);
      if (c) boxesOf(b)[boxesOf(b).indexOf(b) + 1]?.focus();
    });
    document.addEventListener("keydown", e => {
      const b = e.target; if (!b.classList?.contains("tb")) return;
      const all = boxesOf(b), i = all.indexOf(b);
      if (e.key === "Backspace" && !b.value && i > 0) { e.preventDefault(); all[i - 1].value = ""; all[i - 1].focus(); sync(b); }
      else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); all[i - 1].focus(); }
      else if (e.key === "ArrowRight" && i < all.length - 1) { e.preventDefault(); all[i + 1].focus(); }
      else if (e.key === "Enter") { e.preventDefault(); const c = b.closest(".q")?.querySelector(".check"); if (c && !c.disabled) c.click(); }
    });
    document.addEventListener("paste", e => {
      const b = e.target; if (!b.classList?.contains("tb")) return;
      e.preventDefault(); const t = (e.clipboardData?.getData("text") || "").replace(/\./g, ",").replace(/[^0-9,\-]/g, "");
      const all = boxesOf(b); all.forEach((x, i) => { x.value = t[i] || ""; }); sync(b); all[Math.min(t.length, all.length - 1)].focus();
    });
  })();
  function tlnOk(input, answer) {
    if (answer == null) return null;
    const a = num(answer), b = num(input);
    if (a != null && b != null) return Math.abs(a - b) <= Math.max(1e-9, Math.abs(a) * 1e-6);
    return String(input).trim().toLowerCase() === String(answer).trim().toLowerCase();
  }
  function dsScore(k) { return [0, 0.1, 0.25, 0.5, 1][k]; }

  function showSolution(card, q, f) {
    const box = card.querySelector(".solution"), sb = card.querySelector(".sol"), co = !!sb; if (sb) { sb.disabled = false; sb.removeAttribute("title"); } box.hidden = false; solSync(card);
    const lockKey = `<span>🔑 Nhập mã để xem <b>đáp án</b>.</span><button type="button" class="btn sm primary" data-a="key">Nhập mã</button>`;
    const lockVip = student() ? `<span>🔒 <b>Lời giải</b> này nằm ngoài gói của em. Nhắn thầy qua Zalo 0946 111 107 để đăng ký thêm.</span><button type="button" class="btn sm vipb" data-a="vip">Xem gói của em</button>` : `<span>⭐ <b>Lời giải</b> dành cho học viên VIP.</span><button type="button" class="btn sm vipb" data-a="vip">Đăng nhập VIP</button>${trialOn ? '<button type="button" class="btn sm primary trialBtn">🎁 Trải nghiệm 3 ngày</button>' : ""}`;
    if (!seeKey(f)) { box.innerHTML = `<p class="lock">${lockKey}</p><p class="lock">${lockVip}</p>`; bindLocks(box); return; }
    const ctx = { tikz: [] }; let key = "";
    if (q.type === "TN" && q.answer != null) key = `Đáp án: <b>${LETTERS[q.answer]}</b>`;
    if (q.type === "DS" && q.answer) key = "Đáp án: " + q.answer.map((v, i) => `<b>${SUBS[i]})</b> ${v ? "Đúng" : "Sai"}`).join(" · ");
    if (q.type === "TLN" && q.answer != null) key = `Đáp số: <b>${esc(String(q.answer).replace(/\{([.,])\}/g, "$1"))}</b>`;
    let sol = "";
    if (q.solution) sol = S.forceSol || vipFor(f) ? `<div class="lg"><b>${co ? "" : "Lời giải"}</b>${rich(q.solution, f, ctx)}</div>` : `<p class="lock">${lockVip}</p>`;
    else if (!key) sol = '<p class="muted">Câu này chưa có lời giải.</p>';
    box.innerHTML = (key ? `<p class="key">${key}</p>` : "") + sol;
    bindLocks(box);
    if (q.type === "TN" && q.answer != null) card.querySelectorAll(".opt").forEach((b, i) => b.classList.toggle("right", i === q.answer));
    if (q.type === "DS" && q.answer) card.querySelectorAll(".tfrow").forEach((r, i) => r.classList.add(q.answer[i] ? "isT" : "isF"));
    typeset(box); drawFigures(box, ctx); if (card._aiSol && isAdmin()) card._aiSol(box);
  }
  function bindLocks(box) { for (const b of box.querySelectorAll("[data-a]")) b.onclick = b.dataset.a === "vip" ? openVip : openUnlock; }

  // câu trả lời rút gọn của một câu đang làm (cho bảng câu hỏi)
  const ansOf = c => {
    const t = c.dataset.type;
    if (t === "TN") { const p = c.querySelector(".opt.picked"); return p ? LETTERS[p.dataset.i] : ""; }
    if (t === "DS") { const a = [...c.querySelectorAll(".tfrow")].map(r => r.dataset.v); return a.some(x => x != null) ? a.map(x => x == null ? "–" : x === "1" ? "Đ" : "S").join("") : ""; }
    if (t === "TLN") return c.querySelector(".tlnReal")?.value.trim() || "";
    return c.querySelector(".tlAns")?.value.trim() ? "✎" : "";
  };
  // Mục lục: ngăn kéo bên trái, liệt kê các dạng / phần của tệp.
  function bindToc(f, doc, setLv) {
    const btn = view().querySelector(".tocBtn"); if (!btn) return;
    btn.onclick = () => {
      const items = [...view().querySelectorAll(".doc .dangH[id]")].map(h => ({ el: h, t: h.querySelector(".dt")?.textContent || h.textContent, n: h.querySelector(".dn")?.textContent || "" }));
      const qs = doc?.qs || [], nOf = t => qs.filter(q => q.type === t).length;
      const secs = items.length ? "" : [...view().querySelectorAll(".filters .chip[data-t]")].filter(c => c.dataset.t && c.dataset.t !== "mark").map(c => `<a href="#" data-t="${c.dataset.t}">${esc(c.firstChild.textContent.trim())}<small class="tocN">${nOf(c.dataset.t)} câu</small></a>`).join("");
      const lv = {}; for (const q of qs) lv[q.level || ""] = (lv[q.level || ""] || 0) + 1;
      const LVC = { NB: "#16a34a", TH: "#2563eb", VD: "#ea580c", VDC: "#dc2626", "": "#94a3b8" };
      const lvs = qs.length && Object.keys(lv).some(k => k) ? `<p class="tocH">Mức độ · ${qs.length} câu</p>
        <div class="tocBar">${["NB", "TH", "VD", "VDC", ""].filter(k => lv[k]).map(k => `<i style="flex:${lv[k]};background:${LVC[k]}" title="${k ? LEVEL_NAME[k] : "Chưa phân mức"}: ${lv[k]}"></i>`).join("")}</div>
        ${["NB", "TH", "VD", "VDC", ""].filter(k => lv[k]).map(k => `<a href="#" data-lv="${k || "-"}"><em style="background:${LVC[k]}"></em>${k ? LEVEL_NAME[k] : "Chưa phân mức"}<small class="tocN">${lv[k]} câu</small></a>`).join("")}` : "";
      const o = document.createElement("div"); o.className = "toc";
      o.innerHTML = `<aside><header><b>Mục lục</b><button type="button" aria-label="Đóng">✕</button></header><div class="tocBody"><p class="tocT">${esc(view().querySelector("h1")?.textContent || "")}</p>
        ${items.length || secs ? `<p class="tocH">Phần · Dạng</p>` : ""}${items.map((it, i) => `<a href="#" data-i="${i}"><span>${esc(it.n)}</span>${esc(it.t)}</a>`).join("")}${secs}${lvs}
        <a href="#" data-a="mark">🔖 Câu đã đánh dấu ôn lại</a><a href="#" data-a="top">⬆ Về đầu trang</a></div></aside>`;
      document.body.append(o); requestAnimationFrame(() => o.classList.add("open"));
      const close = () => { o.classList.remove("open"); setTimeout(() => o.remove(), 200); };
      o.onclick = e => {
        if (e.target === o || e.target.closest("header button")) return close();
        const a = e.target.closest("a"); if (!a) return; e.preventDefault(); close();
        if (a.dataset.i) items[+a.dataset.i].el.scrollIntoView({ behavior: "smooth", block: "start" });
        else if (a.dataset.t) view().querySelector(`.filters .chip[data-t="${a.dataset.t}"]`)?.click();
        else if (a.dataset.lv && setLv) setLv(a.dataset.lv === "-" ? "" : a.dataset.lv);
        else if (a.dataset.a === "mark") view().querySelector(".markChip")?.click();
        else window.scrollTo({ top: 0, behavior: "smooth" });
      };
    };
  }

  // câu thiếu đề: phần đề (bỏ lệnh, hình) còn quá ít chữ
  const isNoStem = q => (q.stem || "").replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?|[{}$%\s]|Câu\s*\d+[.:]?/g, "").length < 12;
  // ADMIN: video / infographic bài giảng cho một câu (assets/video.js)
  async function openVideo(card, q, doc, f, ev) {
    const gem = ev && ev.shiftKey ? window.open("about:blank", "_blank") : null; // mở tab ngay trong cú bấm để không bị chặn popup
    try {
      await loadAdminJs();
      if (!window.LHMVideo) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "assets/video.js?v=24"; sc.onload = res; sc.onerror = () => rej(Error("Không tải được xưởng video.")); document.head.append(sc); });
      if (!window.LHMSim) await new Promise(res => { const sc = document.createElement("script"); sc.src = "assets/sim.js?v=6"; sc.onload = sc.onerror = res; document.head.append(sc); });
      const renderInto = async (el, src) => {
        const c = { tikz: [] }; el.innerHTML = rich(src, f, c); await drawFigures(el, c); await typeset(el);
        await Promise.all([...el.querySelectorAll("img")].map(m => m.complete ? 0 : new Promise(r => { m.onload = m.onerror = r; setTimeout(r, 4000); })));
      };
      window.LHMVideo.open({ q, no: q.dno || q.no, src: doc.text.slice(q.span[0], q.span[1]), info: { subject: f.subject, grade: f.grade, lesson: f.lesson || f.chapter, level: q.level, path: f.path }, renderInto, loadH2I, showResult: showRecResult, gem, toast });
    } catch (e) { if (gem) gem.close(); toast(e.message); }
  }
  // mọi câu của tệp để trợ lý dịch cả đề; câu đầu của đề chùm mang theo phần thông tin chung
  const askAll = f => { const doc = S.docs.get(f.id), seen = new Set(); if (!doc) return null;
    return doc.qs.map(q => { if (!q.cl || seen.has(q.cl)) return q; seen.add(q.cl); const c = doc.nodes.find(n => n.t === "text" && n.cl === q.cl); return c ? { ...q, stem: c.src.trim() + "\n\n" + q.stem } : q; }); };
  /* ---------- học sinh chấm sao từng câu (ẩn danh); ADMIN xem tổng hợp, AI đề xuất đổi mức độ ----------
     Lưu trên máy trước, gửi lên máy chủ gom sao (tools/rate-worker) khi có mạng. Khóa câu theo nội dung đề nên xáo câu không lẫn. */
  const RATE_API = (window.LHM_RATE_API || "").replace(/\/$/, ""), RT = { t: 0, agg: new Map() };
  const rateKey = q => fnv(q.type + "|" + [q.stem || "", ...(q.options || []).map(o => o.text || "").sort()].map(x => LX.stripComments(x).replace(/\s+/g, "")).join("|")); // phương án xếp lại vì trang xáo A–D
  const rateDev = () => { let d = store.get("lhm-sao-id"); if (!/^[0-9a-f]{32}$/.test(d || "")) { d = [...crypto.getRandomValues(new Uint8Array(16))].map(v => v.toString(16).padStart(2, "0")).join(""); store.set("lhm-sao-id", d); } return d; };
  function rateSave(f, q, v) {
    const K = "lhm-sao-" + f.id, all = store.get(K, {}), k = rateKey(q); if (v.s) all[k] = v; else delete all[k]; store.set(K, all);
    const w = store.get("lhm-sao-cho", []).filter(x => !(x.f === f.id && x.q === k)); w.push({ f: f.id, q: k, s: v.s || 0, h: v.h ?? null, ok: v.ok ?? null }); store.set("lhm-sao-cho", w.slice(-300)); clearTimeout(RT.t); RT.t = setTimeout(ratePush, 1500);
  }
  async function ratePush() {
    const w = store.get("lhm-sao-cho", []).slice(0, 40); if (!RATE_API || !w.length) return;
    try {
      const r = await fetch(RATE_API + "/rate", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: rateDev(), items: w }) });
      if (!r.ok && r.status !== 400) return; const sent = new Set(w.map(x => JSON.stringify(x))), rest = store.get("lhm-sao-cho", []).filter(x => !sent.has(JSON.stringify(x))); store.set("lhm-sao-cho", rest);
      if (rest.length) RT.t = setTimeout(ratePush, 1500);
    } catch {} // mất mạng hoặc máy chủ chưa mở: giữ lại, lần sau gửi tiếp
  }
  addEventListener("online", () => { ratePush(); errPush(); }); setTimeout(() => { ratePush(); errPush(); }, 8000);
  /* ---------- báo bài đang làm cho Thầy (tools/rate-worker, /watch): đề nào, tên, đã chọn gì, đúng hay sai. Chỉ ADMIN và trưởng nhóm xem, tự xóa sau 24 giờ ---------- */
  const WT = { cur: null, t: 0, last: 0, fin: false }, WNAME = "lhm-duel-name";
  const watchName = () => { if (student()) return vipState.name; try { return localStorage.getItem(WNAME) || ""; } catch { return ""; } };
  const watchNote = t => `<p class="muted sm watchNote">👁 ${t}</p>`;
  // [loại, số câu trong phần theo đề gốc, số câu gốc, đã chọn (chữ theo đề gốc vì mỗi máy một thứ tự xáo), điểm 0–1 hoặc null]
  function watchCells(f, qs, val) {
    const src = S.docs.get(f.id)?.qs || [], out = [];
    for (const q of qs) {
      if (q.type === "TL") continue; const no = q.ono || q.no, o = src[no - 1] || q, v = val(q); let t = "", r = null;
      if (q.type === "TN" && v != null) { const i = o.options.indexOf(q.options[v]); t = LETTERS[i < 0 ? v : i]; if (q.answer != null) r = +v === q.answer ? 1 : 0; }
      if (q.type === "DS" && Array.isArray(v) && v.some(x => x != null)) { t = v.map(x => x == null ? "–" : x === "1" ? "Đ" : "S").join(""); if (q.answer?.length === 4 && v.length === 4 && v.every(x => x != null)) r = v.filter((x, i) => (x === "1") === q.answer[i]).length / 4; }
      if (q.type === "TLN" && v != null && String(v).trim()) { t = String(v).trim().slice(0, 20); const k = tlnOk(t, q.answer); if (k != null) r = k ? 1 : 0; }
      out.push([q.type, src.filter((x, i) => i < no && x.type === q.type).length || 1, no, t, r]);
    }
    const O = ["TN", "DS", "TLN"]; return out.sort((a, b) => O.indexOf(a[0]) - O.indexOf(b[0]) || a[2] - b[2]);
  }
  function watchOn(cur, now) { if (adminSession() || leaderGroup()) return; WT.cur = cur; if (now) watchPush(); } // giáo viên làm thử thì không báo
  function watchTouch() { if (!WT.cur) return; WT.cur.on = true; clearTimeout(WT.t); WT.t = setTimeout(watchPush, Math.max(1200, WT.last + 10e3 - Date.now())); }
  async function watchPush(bye) {
    const c = WT.cur; if (!c || !RATE_API) return; clearTimeout(WT.t); WT.t = 0; WT.last = Date.now();
    try {
      const b = c.data(), body = JSON.stringify({ d: rateDev(), n: watchName(), ...b }); if (b.done) c.on = false; // làm xong thì thôi báo có mặt
      await fetch(RATE_API + "/watch", { method: "POST", credentials: "omit", keepalive: bye === true, headers: { "Content-Type": "application/json", ...(student() ? { Authorization: "Bearer " + vipState.token, "X-VIP-Device": vipDevice() } : {}) }, body });
    } catch {} // mất mạng: lượt sau gửi lại toàn bộ bài, không cần giữ
  }
  function watchOff() { if (WT.t) watchPush(true); WT.cur = null; clearTimeout(WT.t); WT.t = 0; }
  setInterval(() => { if (WT.cur?.on && !document.hidden && Date.now() - WT.last > 40e3) watchPush(); }, 5000); // còn mở bài thì báo « đang có mặt »
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (WT.t) watchPush(true); } else if (WT.cur?.on) watchTouch(); });
  // học sinh báo đề sai / đề lỗi: trưởng nhóm xem và tick chuyển, ADMIN sửa (danh sách ở trang quản trị, assets/admin.js)
  const ERK = [["de", "Đề sai"], ["loi", "Đề lỗi chữ, công thức, hình"], ["da", "Đáp án, lời giải sai"]];
  async function errPush() { // trả về true khi đã gửi hết
    const w = store.get("lhm-loi-cho", []).slice(0, 40); if (!w.length) return true; if (!RATE_API) return false;
    try {
      const r = await fetch(RATE_API + "/err", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: rateDev(), items: w }) });
      if (!r.ok && r.status !== 400) return false; const sent = new Set(w.map(x => JSON.stringify(x))), rest = store.get("lhm-loi-cho", []).filter(x => !sent.has(JSON.stringify(x))); store.set("lhm-loi-cho", rest); return r.ok && !rest.length;
    } catch { return false; }
  }
  function errBtn(card, q, f, no) {
    if (f.local) return;
    const at = card.querySelector(".qa") || card.querySelector(".rtL"); if (!at || at.querySelector(".errB")) return;
    const K = "lhm-loi-" + f.id, k = rateKey(q), b = document.createElement("button"); b.type = "button"; b.className = "btn sm errB";
    const cur = () => store.get(K, {})[k], paint = () => { const on = !!cur(); b.classList.toggle("on", on); b.textContent = on ? "🚩 Đã báo lỗi" : "🚩 Báo đề sai / lỗi"; b.title = on ? "Bấm để sửa hoặc rút lại" : "Báo câu này sai hoặc lỗi để trưởng nhóm và Thầy xem lại"; };
    b.onclick = () => {
      const v = cur(), d = document.createElement("dialog"); d.className = "examDlg errDlg";
      d.innerHTML = `<form method="dialog"><h3>🚩 Báo lỗi câu ${esc(q.dno || q.no)}</h3><div class="errK">${ERK.map(([c, t]) => `<label><input type="radio" name="erk" value="${c}"${v?.k === c ? " checked" : ""}> ${t}</label>`).join("")}</div>
        <label>Sai chỗ nào? (không bắt buộc, đừng ghi tên hay số điện thoại)<textarea class="errN" rows="2" maxlength="200">${esc(v?.note || "")}</textarea></label>
        <div class="row end">${v ? '<button type="button" class="btn errDel">Rút lại</button>' : ""}<button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary errGo">Gửi</button></div></form>`;
      document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
      const go = d.querySelector(".errGo"), pick = () => d.querySelector("[name=erk]:checked")?.value || ""; go.disabled = !pick(); d.querySelector(".errK").onchange = () => { go.disabled = false; };
      const put = async x => { const all = store.get(K, {}); if (x) all[k] = x; else delete all[k]; store.set(K, all);
        const w = store.get("lhm-loi-cho", []).filter(y => !(y.f === f.id && y.q === k)); w.push({ f: f.id, q: k, no: +no || null, k: x?.k || "", note: x?.note || "" }); store.set("lhm-loi-cho", w.slice(-200));
        d.close(); paint(); const ok = await errPush(); toast(x ? (ok ? "Đã báo lỗi. Cảm ơn em!" : "Đã ghi trên máy em, khi nối được máy chủ sẽ tự gửi.") : "Đã rút lại báo lỗi."); };
      go.onclick = () => put({ k: pick(), note: d.querySelector(".errN").value.trim() }); const del = d.querySelector(".errDel"); if (del) del.onclick = () => put(null);
    };
    paint(); at.append(b);
  }
  // từ danh sách câu bị báo: mở đề và cuộn tới đúng câu
  function errJump(root, f) {
    let j = null; try { j = JSON.parse(sessionStorage.getItem("lhm-den-cau") || "null"); } catch {} if (!j || j.f !== f.id) return; sessionStorage.removeItem("lhm-den-cau");
    const c = root.querySelector(`.q[data-rk="${CSS.escape(j.q)}"]`); if (!c) { toast("Câu này đã được sửa hoặc không còn trong đề."); return; }
    const go = () => c.scrollIntoView({ block: "center" }); go(); setTimeout(go, 900); c.classList.add("flash");
  }
  const rateGet = async path => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(RATE_API + path, { credentials: "omit", signal: c.signal }); if (!r.ok) throw Error("Máy chủ gom sao chưa trả lời (" + r.status + ")."); return await r.json(); } finally { clearTimeout(t); } };
  // số liệu một câu: n lượt, điểm trung bình, dễ/vừa/khó, tỉ lệ đúng
  const rateInfo = a => { if (!a) return null; const [n, sum, easy, fit, hard, ok, bad] = a; return { n, avg: sum / n, easy, fit, hard, pct: ok + bad ? Math.round(ok / (ok + bad) * 100) : null, hot: n >= 5 && sum / n >= 4.5 }; };
  async function rateBadges(root, f) { // câu được nhiều bạn chấm cao: nhãn nổi bật; ADMIN thấy thêm số liệu
    if (!RATE_API) return; let it; try { it = (await rateGet("/file?f=" + f.id)).items || {}; } catch { return; } RT.agg.set(f.id, it); if (!root.isConnected) return;
    const doc = S.docs.get(f.id);
    for (const c of root.querySelectorAll(".doc .q")) { const x = rateInfo(it[c.dataset.rk]), h = c.querySelector(".qlv") || c.querySelector(".qtype"); if (!x || !h || c.querySelector(".rtB")) continue;
      if (x.hot) h.insertAdjacentHTML("afterend", `<span class="rtB hot" title="${x.n} bạn chấm, trung bình ${soVN(x.avg)} sao">🔥 Câu hay</span>`);
      if (isAdmin()) h.insertAdjacentHTML("afterend", `<span class="rtB" title="${x.n} lượt chấm">⭐ ${soVN(Math.round(x.avg * 10) / 10)} (${x.n})${x.hard ? ` · khó ${x.hard}` : ""}${x.easy ? ` · dễ ${x.easy}` : ""}${x.pct != null ? ` · đúng ${x.pct}%` : ""}</span>`); }
  }
  const RTX = ["", "Chưa hay", "Tạm được", "Được", "Hay", "Rất hay"];
  function rateBox(card, q, f, okOf, wait) { // wait: hàng sao hiện sẵn nhưng mờ, làm xong câu mới chấm được
    if (f.local) return;
    const cu = card.querySelector(".rate"); if (cu) { if (!wait && cu.classList.contains("wait")) { cu.classList.remove("wait"); cu.querySelector(".rtT").textContent = ""; cu.paint(); } return; } const v = { ...(store.get("lhm-sao-" + f.id, {})[rateKey(q)] || {}) };
    const box = document.createElement("div"); box.className = "rate"; const chua = () => box.classList.contains("wait"); if (wait) box.classList.add("wait");
    box.innerHTML = `<div class="rtL"><span class="rtQ">Em thấy câu này thế nào?</span><span class="rtS" role="group" aria-label="Chấm sao">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-s="${n}" aria-label="${n} sao: ${RTX[n]}" title="${n} sao: ${RTX[n]}">★</button>`).join("")}</span><span class="rtT" role="status"></span></div>
      <div class="rtH" hidden>${[[-1, "😌 Dễ quá"], [0, "👌 Vừa sức"], [1, "🥵 Khó quá"]].map(([h, t]) => `<button type="button" class="chip" data-h="${h}">${t}</button>`).join("")}<button type="button" class="btn sm rtN" hidden></button></div>`;
    const paint = () => {
      box.querySelectorAll("[data-s]").forEach(b => { b.classList.toggle("on", +b.dataset.s <= (v.s || 0)); b.setAttribute("aria-pressed", +b.dataset.s === v.s); });
      box.querySelector(".rtT").textContent = v.s ? RTX[v.s] : ""; box.querySelector(".rtH").hidden = !v.s || chua(); box.querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-disabled", chua()));
      box.querySelectorAll("[data-h]").forEach(b => { const on = v.h === +b.dataset.h; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      const nx = box.querySelector(".rtN"), ask = card.querySelector(".askAI"); nx.hidden = !v.h || !ask?.ask || q.type === "TL"; nx.textContent = q.level === (v.h > 0 ? "NB" : "VDC") ? "🎯 Luyện thêm bài tương tự" : v.h > 0 ? "🎯 Luyện bài dễ hơn" : "🎯 Thử bài khó hơn";
    };
    const put = () => { const ok = okOf(); rateSave(f, q, { ...v, ...(ok == null ? {} : { ok: ok ? 1 : 0 }) }); paint(); };
    box.onclick = e => {
      const s = e.target.closest("[data-s]"), h = e.target.closest("[data-h]");
      if (chua()) { if (s) box.querySelector(".rtT").textContent = q.type === "TL" ? "Xem lời giải rồi chấm sao nhé" : "Làm xong câu này rồi chấm sao nhé"; return; }
      if (s) { if (v.s === +s.dataset.s) { delete v.s; delete v.h; } else v.s = +s.dataset.s; put(); } // bấm lại đúng sao cũ: bỏ chấm
      else if (h) { if (v.h === +h.dataset.h) delete v.h; else v.h = +h.dataset.h; put(); }
      else if (e.target.closest(".rtN")) card.querySelector(".askAI").ask(v.h > 0 ? -1 : 1);
    };
    box.paint = paint; paint(); (card.querySelector(".qa") || card.querySelector(".solution")).after(box);
  }
  // Hỏi AI trên từng câu (sau khi nộp bài, hoặc ADMIN khi xem đề)
  // đọc đề thành tiếng (assets/docde.js); máy có khóa Gemini thì nạp thêm bộ AI để có giọng nhẹ, tự nhiên
  async function readQ(o) {
    const load = (ok, src) => ok() ? null : new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(Error("Không tải được bộ đọc đề.")); document.head.append(s); });
    try { let k = false; try { k = !!localStorage.getItem("lhm-admin-gemini-key"); } catch {}
      if (isAdmin() || k) await loadAdminJs().catch(() => {}); await loadAskJs(); await load(() => window.LHMDoc, "assets/docde.js?v=4");
      await window.LHMDoc.read({ ...o, api: { idb, toast, tts: window.LHMAsk.ttsDoc } });
    } catch (e) { toast(e.message); }
  }
  function addAskBtn(card, q, f) {
    const h = card.querySelector(".qh"); if (!h || h.querySelector(".askAI")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "btn sm askAI"; b.title = "Hỏi trợ giảng AI về câu này (gõ hoặc nói)";
    b.innerHTML = '🤖<span class="lg2"> Hỏi AI</span>';
    b.ask = async simD => {
      try {
        let hasKey = false; try { hasKey = !!localStorage.getItem("lhm-admin-gemini-key"); } catch {}
        if (isAdmin() || hasKey) await loadAdminJs().catch(() => {}); // máy của Thầy có khóa Gemini: dùng luôn, kể cả khi đang xem như học sinh
        if (!window.LHMAsk) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "assets/askai.js?v=21"; sc.onload = res; sc.onerror = () => rej(Error("Không tải được trợ giảng AI.")); document.head.append(sc); });
        const rev = card.closest(".revWrap");
        const full = vipFor(f), done = card.classList.contains("checked"); // VIP, ADMIN: được giải lại cả bài sau khi đã chọn đáp án
        let mine = (rev?.querySelector(".mine")?.textContent || "").replace(/^\S+\s*/, "").trim(), pick = null;
        if (!rev && done) { const pi = card.querySelector(".opt.picked")?.dataset.i, tf = [...card.querySelectorAll(".tfrow")].map(r => r.dataset.v), sv = card.querySelector(".short input")?.value;
          if (pi != null) { pick = { i: +pi }; mine = "chọn " + "ABCDEF"[+pi]; } else if (tf.length && tf.every(v => v != null)) { pick = { v: tf }; mine = tf.map((v, i) => "abcdef"[i] + ") " + (v === "1" ? "Đúng" : "Sai")).join("; "); } else if (sv) mine = "điền " + sv; }
        const sol = card.querySelector(".solution");
        // đã nộp bài / đã kiểm tra mà xem được lời giải → phân tích đáp án; chưa → chỉ nhắc khái niệm, không lộ đáp án
        const reveal = isAdmin() || (full && !rev && done) || (!!rev && !!sol && !sol.hidden && !sol.querySelector(".lock")) || (card.classList.contains("checked") && !!sol && !sol.hidden && !sol.querySelector(".lock"));
        const render = async (el, src) => { const c = { tikz: [] }; el.innerHTML = rich(src, f, c); await drawFigures(el, c); await typeset(el); };
        window.LHMAsk.open({ q, f, simD, all: askAll(f), mine, pick, full, reveal, submitted: !!rev, auto: reveal && (!!rev || card.classList.contains("checked")), render });
      } catch (e) { toast(e.message); }
    };
    b.onclick = () => b.ask();
    const anchor = h.querySelector(".draftBtn"); anchor ? anchor.before(b) : h.append(b);
    const rd = document.createElement("button"); rd.type = "button"; rd.className = "btn sm readQ"; rd.title = "Đọc to đề câu này (tốc độ bình thường; bấm 🐢 Đọc chậm khi cần cả lớp chép)"; rd.innerHTML = '🔊<span class="lg2"> Đọc đề</span>'; b.before(rd);
    rd.onclick = () => readQ({ q, btn: rd, no: card.querySelector(".qno")?.textContent.replace(/\D+/g, "") || q.dno || q.no, cl: q.cl && [card.previousElementSibling, card.closest(".revWrap")?.previousElementSibling].some(x => x?.classList.contains("cluster")) ? q.clSrc : "",
      next: () => { const L = [...document.querySelectorAll(".readQ")].filter(x => x.offsetParent), n = L[L.indexOf(rd) + 1]; if (!n) return toast("Đã hết câu."); n.closest(".q").scrollIntoView({ behavior: "smooth", block: "start" }); n.click(); } });
  }
  // ADMIN: hiện ngay đáp án + lời giải mọi câu, có nút sửa trực tiếp.
  function adminCard(card, q, doc, f) {
    const chk = card.querySelector(".check"); if (chk) chk.remove();
    const sb = card.querySelector(".sol"); if (sb) { sb.disabled = false; sb.removeAttribute("title"); sb.onclick = () => { const x = card.querySelector(".solution"); x.hidden = !x.hidden; solSync(card); }; }
    showSolution(card, q, f);
    const ed = card.querySelector(".qedit"); if (ed) ed.onclick = () => editCard(card, q, doc, f);
    const vb = card.querySelector(".qvid"); if (vb) vb.onclick = ev => openVideo(card, q, doc, f, ev);
    addAskBtn(card, q, f); addRewriteBtn(card, q, doc, f);
    if (isNoStem(q) && ed && !card.querySelector(".noStemBtn")) {
      const nb = document.createElement("button"); nb.type = "button"; nb.className = "btn sm primary noStemBtn"; nb.textContent = "📄 Thiếu đề – tạo đề bằng AI";
      nb.onclick = async () => { await editCard(card, q, doc, f); card.querySelector('.qeditor [data-ai="taode"]')?.click(); };
      ed.after(nb);
    }
  }
  // sửa lỗi TikZ hay gặp: \mathrm/\mathbf… nằm ngoài $…$ trong nhãn node (TeX báo lỗi, hình không vẽ được)
  const fixTikz = v => v.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, t => t.split("$").map((seg, i) => i % 2 ? seg : seg.replace(/\\(?:mathrm|mathbf|mathit)\s*\{([^{}]*)\}/g, "$1")).join("$"));
  async function editCard(card, q, doc, f) {
    if (card.querySelector(".qeditor")) return;
    await loadAdminJs();
    const src = doc.text.slice(q.span[0], q.span[1]);
    const noStem = isNoStem(q);
    const box = document.createElement("div"); box.className = "qeditor";
    box.innerHTML = `<div class="row wrap aiBar"><b class="sm">AI:</b><button type="button" class="btn sm${noStem ? " primary" : ""}" data-ai="taode">📄 Tạo đề từ lời giải</button><button type="button" class="btn sm" data-ai="dapan">✅ Tạo đáp án</button><button type="button" class="btn sm" data-ai="loigiai">📝 Tạo lời giải</button><button type="button" class="btn sm" data-ai="tuongtu">🔁 Câu tương tự</button><button type="button" class="btn sm" data-ai="doiso">🔢 Đổi số &amp; giải lại</button><button type="button" class="btn sm" data-a="img">🖼 Hình</button><button type="button" class="btn sm ghost" data-a="undo" hidden>↶ Hoàn tác</button><span class="sm aiSt"></span></div>
      <div class="imgPanel" hidden>
        <div class="row wrap"><button type="button" class="btn sm" data-g="tikz">✏️ Vẽ TikZ (AI)</button><button type="button" class="btn sm" data-g="diagram">📐 Vẽ sơ đồ (AI)</button><button type="button" class="btn sm" data-g="picture">🎨 Ảnh minh hoạ (AI)</button><button type="button" class="btn sm" data-g="wiki">🔎 Tìm ảnh (Wikimedia)</button><label class="btn sm">📁 Tải ảnh lên<input type="file" accept="image/*" hidden></label><span class="muted sm">hoặc bấm Ctrl+V để dán ảnh</span></div>
        <input class="imgDesc" type="text" placeholder="Mô tả hình muốn có (để trống: AI tự đọc đề)">
        <div class="wikiBox" hidden><div class="row"><input class="wikiQ" type="search" placeholder="Từ khoá (tiếng Anh cho nhiều kết quả hơn), ví dụ: loudspeaker diagram"><button type="button" class="btn sm primary" data-g="wikigo">Tìm</button></div><div class="wikiRes"></div></div>
        <label class="sm tikzRe" hidden><input type="checkbox" checked> Vẽ lại hình đang có trong đề bằng TikZ (thay ảnh cũ)</label>
        <div class="imgOut"></div>
        <div class="row wrap imgAct" hidden><label class="sm">Rộng <input class="imgW" type="number" min="2" max="16" step="0.5" value="7"> cm</label><button type="button" class="btn sm primary" data-g="insert">➕ Chèn vào đề</button><button type="button" class="btn sm" data-g="again">🔄 Tạo lại</button></div>
        <span class="sm imgSt"></span>
      </div>
      <textarea spellcheck="false"></textarea>
      <div class="qprev"><p class="muted sm">Xem trước:</p><div class="qprevBody"></div></div>
      <div class="row"><button type="button" class="btn sm primary" data-a="save">💾 Lưu lên web</button><button type="button" class="btn sm" data-a="cancel">Hủy</button><span class="muted sm" data-a="st"></span></div>`;
    const ta = box.querySelector("textarea"); ta.value = src; ta.rows = Math.min(18, src.split("\n").length + 2);
    card.append(box); ta.focus();
    const st = box.querySelector('[data-a="st"]'), prev = box.querySelector(".qprevBody"), undoB = box.querySelector('[data-a="undo"]');
    const history = [];
    const preview = () => {
      const qs = LX.parseDoc(fixTikz(ta.value)).filter(n => n.t === "q").map(n => n.q);
      if (qs.length !== 1) { prev.innerHTML = `<p class="err sm">Cần đúng một câu \\begin{ex}…\\end{ex} hoặc \\begin{bt}…\\end{bt} (đang có ${qs.length}).</p>`; return; }
      const pq = { ...qs[0], no: q.no }, ctx = { tikz: [] };
      prev.innerHTML = questionHTML(pq, f, ctx, "review");
      const c = prev.querySelector(".q"); c.querySelectorAll("button:not(.draftBtn):not(.recQ):not(.askAI)").forEach(b => b.disabled = true);
      showSolution(c, pq, f); typeset(prev); drawFigures(prev, ctx);
    };
    let pt = null; ta.oninput = () => { clearTimeout(pt); pt = setTimeout(preview, 600); };
    preview();
    undoB.onclick = () => { if (!history.length) return; ta.value = history.pop(); undoB.hidden = !history.length; preview(); };
    const aiSt = box.querySelector(".aiSt");
    for (const b of box.querySelectorAll("[data-ai]")) b.onclick = async () => {
      if (!window.LHMAdmin.hasAI()) {
        const k = (await askKeyText());
        if (!k) return;
        try { const ok = await window.LHMAdmin.setGeminiKey(k); toast(ok ? "Đã lưu khóa Gemini cho mọi máy." : "Đã lưu khóa Gemini trên máy này."); }
        catch (e) { toast("Đã lưu khóa trên máy này (chưa lưu lên web: " + e.message + ")"); }
      }
      const btns = box.querySelectorAll("[data-ai]"); btns.forEach(x => x.disabled = true);
      const say = t => { st.textContent = t; aiSt.textContent = t; };
      say("⏳ AI đang xử lí… (10–30 giây)");
      try {
        const out = await window.LHMAdmin.aiQuestion(b.dataset.ai, ta.value);
        history.push(ta.value); undoB.hidden = false; ta.value = out; preview();
        say("✅ AI đã sửa xong. Kiểm tra phần xem trước rồi bấm Lưu.");
      } catch (e) { say("⚠️ " + e.message); }
      finally { btns.forEach(x => x.disabled = false); }
    };
    // ---- hình cho câu hỏi: vẽ sơ đồ / ảnh minh hoạ bằng AI, hoặc dán/tải ảnh ----
    const pending = new Map(); // đường dẫn trong repo -> base64
    const ip = box.querySelector(".imgPanel"), iout = ip.querySelector(".imgOut"), iact = ip.querySelector(".imgAct"), ist = ip.querySelector(".imgSt");
    let cand = null, lastG = null;
    const IMG_IN = /(?:\\begin\{center\}\s*)?\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}(?:\s*\\end\{center\})?/;
    const tre = ip.querySelector(".tikzRe");
    box.querySelector('[data-a="img"]').onclick = () => { ip.hidden = !ip.hidden; tre.hidden = !IMG_IN.test(ta.value); };
    const toPng = (url, maxW, jpeg) => new Promise((res, rej) => {
      const im = new Image(); im.onload = () => {
        const k = Math.min(1, maxW / (im.naturalWidth || maxW)), w = Math.round((im.naturalWidth || maxW) * k), h = Math.round((im.naturalHeight || maxW * .6) * k);
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        const type = jpeg ? "image/jpeg" : "image/png", d = c.toDataURL(type, 0.86);
        res({ url: d, b64: d.split(",")[1], ext: jpeg ? "jpg" : "png", w, h });
      }; im.onerror = () => rej(Error("Không đọc được ảnh.")); im.src = url;
    });
    const showCand = c => { ip.querySelector(".imgW").parentElement.hidden = false; cand = c; iout.innerHTML = `<img src="${c.url}" alt="">`; iact.hidden = false; ip.querySelector('[data-g="again"]').hidden = !lastG; };
    const gen = async kind => {
      if (!window.LHMAdmin.hasAI()) { ist.textContent = "⚠️ Chưa có khóa Gemini: bấm một nút AI ở trên để nhập khóa."; return; }
      lastG = kind; const bs = ip.querySelectorAll("button"); bs.forEach(b => b.disabled = true);
      ist.textContent = kind === "diagram" ? "⏳ AI đang vẽ sơ đồ… (10–40 giây)" : "⏳ AI đang tạo ảnh… (10–60 giây)";
      try {
        const desc = ip.querySelector(".imgDesc").value.trim();
        if (kind === "diagram") {
          const svg = await window.LHMAdmin.aiDiagram(ta.value, desc);
          const el = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
          const vb = (el.getAttribute("viewBox") || "0 0 600 400").split(/[\s,]+/).map(Number), k = 1400 / (vb[2] || 600);
          el.setAttribute("width", Math.round(vb[2] * k)); el.setAttribute("height", Math.round(vb[3] * k));
          const sized = new XMLSerializer().serializeToString(el);
          showCand(await toPng("data:image/svg+xml;charset=utf-8," + encodeURIComponent(sized), 1400, false));
        } else {
          const r = await window.LHMAdmin.aiPicture(ta.value, desc);
          showCand(await toPng(`data:${r.mime};base64,${r.b64}`, 1200, true));
        }
        ist.textContent = "Xem hình. Vừa ý thì bấm “Chèn vào đề”, chưa thì ghi thêm mô tả rồi “Tạo lại”.";
      } catch (e) { ist.textContent = "⚠️ " + e.message; }
      finally { bs.forEach(b => b.disabled = false); }
    };
    // tìm ảnh giấy phép tự do trên Wikimedia Commons (tự ghi nguồn khi chèn)
    const wb = ip.querySelector(".wikiBox"), wq = ip.querySelector(".wikiQ"), wr = ip.querySelector(".wikiRes");
    const strip = h => { const d = document.createElement("div"); d.innerHTML = h || ""; return d.textContent.replace(/\s+/g, " ").trim(); };
    ip.querySelector('[data-g="wiki"]').onclick = () => { wb.hidden = !wb.hidden; if (!wb.hidden) { if (!wq.value) wq.value = ip.querySelector(".imgDesc").value; wq.focus(); } };
    const wsearch = async () => {
      const q = wq.value.trim(); if (!q) return;
      wr.innerHTML = '<p class="muted sm">⏳ Đang tìm…</p>';
      try {
        // tiếng Việt -> AI dịch thành vài bộ từ khoá tiếng Anh ngắn, thử lần lượt tới khi có ảnh
        let qs = [q], note = "";
        if (/[^\x00-\x7f]/.test(q) && window.LHMAdmin.hasAI()) {
          wr.innerHTML = '<p class="muted sm">⏳ Đang dịch sang tiếng Anh…</p>';
          try {
            const t = await window.LHMAdmin.aiRaw([{ text: `Dịch nội dung sau thành từ khoá tìm ảnh trên Wikimedia Commons. Trả về JSON {"q":[...]} gồm 3 chuỗi tiếng Anh, mỗi chuỗi 1–3 từ, từ cụ thể đến chung (ví dụ ["wireless charging coil","inductive charging","induction"]). Nội dung: ${q}` }]);
            const a = (JSON.parse(t).q || []).map(x => String(x).trim()).filter(Boolean);
            if (a.length) { qs = a.slice(0, 4); note = "Đã dịch: " + qs.join(" · "); }
          } catch {}
        } else if (/[^\x00-\x7f]/.test(q)) note = "Mẹo: nhập khoá Gemini (bấm một nút AI) để tự dịch từ khoá sang tiếng Anh.";
        let d = null, used = qs[0];
        for (const k of qs) {
          used = k; wr.innerHTML = `<p class="muted sm">⏳ Đang tìm “${esc(k)}”…</p>`;
          const u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch="
            + encodeURIComponent(k + " filetype:bitmap|drawing") + "&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=1000";
          d = await (await fetch(u)).json();
          if (Object.keys(d.query?.pages || {}).length) break;
        }
        if (note) ist.textContent = note + (qs.length > 1 ? ` (đang hiện kết quả cho “${used}”)` : "");
        const items = Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index).map(pg => {
          const ii = pg.imageinfo?.[0] || {}, md = ii.extmetadata || {};
          return { title: pg.title.replace(/^File:/, ""), thumb: ii.thumburl, page: ii.descriptionurl, svg: /svg/.test(ii.mime || ""),
            author: strip(md.Artist?.value).slice(0, 80) || "không rõ tác giả", lic: strip(md.LicenseShortName?.value) || "xem trang ảnh" };
        }).filter(x => x.thumb && !/non-free|fair use/i.test(x.lic));
        if (!items.length) { wr.innerHTML = '<p class="muted sm">Không thấy ảnh. Thử từ khoá tiếng Anh khác.</p>'; return; }
        wr.innerHTML = items.map((x, i) => `<button type="button" class="wikiItem" data-i="${i}" title="${esc(x.title)}"><img src="${esc(x.thumb)}" loading="lazy" alt=""><small>${x.svg ? "SVG · " : ""}${esc(x.lic)}</small></button>`).join("");
        wr.querySelectorAll(".wikiItem").forEach(b => b.onclick = async () => {
          const x = items[+b.dataset.i]; ist.textContent = "⏳ Đang lấy ảnh…";
          try {
            const blob = await (await fetch(x.thumb)).blob();
            const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
            lastG = null; const c = await toPng(url, 1200, !x.svg && blob.size > 300e3);
            c.credit = `Ảnh: ${x.author}, ${x.lic}, Wikimedia Commons`; c.page = x.page;
            showCand(c); ist.innerHTML = `Nguồn: <a href="${esc(x.page)}" target="_blank" rel="noopener">${esc(x.title)}</a> — ${esc(x.author)} · ${esc(x.lic)}. Khi chèn sẽ tự ghi nguồn dưới ảnh.`;
          } catch (e) { ist.textContent = "⚠️ Không lấy được ảnh: " + e.message; }
        });
      } catch (e) { wr.innerHTML = `<p class="err sm">⚠️ Không tìm được: ${esc(e.message)}</p>`; }
    };
    ip.querySelector('[data-g="wikigo"]').onclick = wsearch;
    wq.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); wsearch(); } };
    // TikZ: AI viết mã, xem trước bằng TikZJax ngay trên trình duyệt
    const genTikz = async ep => {
      if (!window.LHMAdmin.hasAI()) { ist.textContent = "⚠️ Chưa có khóa Gemini: bấm một nút AI ở trên để nhập khóa."; return; }
      lastG = "tikz"; const bs = ip.querySelectorAll("button"); bs.forEach(b => b.disabled = true);
      tre.hidden = !IMG_IN.test(ta.value);
      const redo = !tre.hidden && tre.querySelector("input").checked, mm = redo && IMG_IN.exec(ta.value);
      ist.textContent = redo ? "⏳ AI đang vẽ lại hình bằng TikZ… (10–40 giây)" : "⏳ AI đang viết mã TikZ… (10–40 giây)";
      try {
        let img = null;
        if (mm) {
          const url = resolveImg(f, mm[1].trim());
          if (url) { const bl = await (await fetch(url)).blob(); const du = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(bl); });
            img = { mime: bl.type || "image/png", b64: du.split(",")[1] }; }
        }
        const o3 = { ep: ep === true }, code = await window.LHMAdmin.aiTikz(ta.value, ip.querySelector(".imgDesc").value.trim(), img, o3);
        cand = { tikz: code, replace: mm ? mm[0] : null };
        iout.innerHTML = `<div class="xoay"></div><div class="tikzPrev"></div><details><summary class="sm">Xem/sửa mã TikZ</summary><textarea class="tikzCode" spellcheck="false" rows="10"></textarea></details>`;
        const tc = iout.querySelector(".tikzCode"); tc.value = code;
        const draw = () => { const ctx = { tikz: [] }; const el = iout.querySelector(".tikzPrev"); el.innerHTML = LX.render(`\\begin{center}${tc.value}\\end{center}`, ctx); drawFigures(el, ctx); if (cand) cand.tikz = tc.value; };
        let tt = null; tc.oninput = () => { clearTimeout(tt); tt = setTimeout(draw, 900); };
        nut3D(iout.querySelector(".xoay"), code, () => genTikz(true)); if (CO3D.test(code)) xoay(iout.querySelector(".xoay"), code, t => { tc.value = t; if (cand?.tikz) draw(); });
        draw(); iact.hidden = false; ip.querySelector(".imgW").parentElement.hidden = true; ip.querySelector('[data-g="again"]').hidden = false;
        ist.textContent = (o3.notes?.length ? "⚠️ AI lưu ý: " + o3.notes.join(" · ") + ". " : "") + "Xem hình (lần đầu vẽ TikZ có thể mất vài giây). Vừa ý thì “Chèn vào đề”" + (mm ? " — ảnh cũ sẽ được thay bằng TikZ." : ".");
      } catch (e) { ist.textContent = "⚠️ " + e.message; }
      finally { bs.forEach(b => b.disabled = false); }
    };
    ip.querySelector('[data-g="tikz"]').onclick = genTikz;
    ip.querySelector('[data-g="diagram"]').onclick = () => gen("diagram");
    ip.querySelector('[data-g="picture"]').onclick = () => gen("picture");
    ip.querySelector('[data-g="again"]').onclick = () => lastG === "tikz" ? genTikz() : lastG && gen(lastG);
    const fromFile = async file => {
      if (!file || !/^image\//.test(file.type)) return;
      ip.hidden = false; lastG = null; ist.textContent = "⏳ Đang đọc ảnh…";
      const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
      const png = await toPng(url, 1400, false);
      showCand(png.b64.length > 600e3 ? await toPng(url, 1400, true) : png);
      ist.textContent = "Bấm “Chèn vào đề” để dùng ảnh này.";
    };
    ip.querySelector('input[type=file]').onchange = e => fromFile(e.target.files[0]);
    box.addEventListener("paste", e => { const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith("image/")); if (it) { e.preventDefault(); fromFile(it.getAsFile()); } });
    ip.querySelector('[data-g="insert"]').onclick = () => {
      if (!cand) return;
      if (cand.tikz) {
        history.push(ta.value); undoB.hidden = false;
        const blk = `\\begin{center}\n\t${cand.tikz.trim().replace(/\n/g, "\n\t")}\n\t\\end{center}`;
        const v = ta.value;
        if (cand.replace && v.includes(cand.replace)) ta.value = v.replace(cand.replace, blk);
        else { const m = /^[ \t]*\\(choiceTF|choice|shortans|loigiai)\b/m.exec(v); const at = m ? m.index : v.lastIndexOf("\\end{"); ta.value = v.slice(0, at) + "\t" + blk + "\n" + v.slice(at); }
        preview(); cand = null; iout.innerHTML = ""; iact.hidden = true;
        ist.textContent = "✅ Đã chèn hình TikZ. Kiểm tra phần xem trước rồi bấm Lưu lên web."; return;
      }
      const dir = f.path.split("/").slice(0, -1).join("/"), name = "hinh-" + Date.now().toString(36) + "." + cand.ext;
      const full = dir + "/images/" + name;
      pending.set(full, cand.b64); S.imgData.set(full, cand.url); S.images.add(full);
      const w = Math.max(2, Math.min(16, +ip.querySelector(".imgW").value || 7));
      const tex = t => t.replace(/[\\{}$%&#_^~]/g, ch => ({ "\\": "", "~": " ", "^": "" }[ch] ?? "\\" + ch));
      const line = `\\begin{center}\\includegraphics[width=${w}cm]{images/${name}}${cand.credit ? `\\\\ \\textit{${tex(cand.credit)}}` : ""}\\end{center}`;
      history.push(ta.value); undoB.hidden = false;
      const v = ta.value, m = /^[ \t]*\\(choiceTF|choice|shortans|loigiai)\b/m.exec(v);
      const at = m ? m.index : (ta.selectionStart || v.lastIndexOf("\\end{"));
      ta.value = v.slice(0, at) + "\t" + line + "\n" + v.slice(at);
      preview(); cand = null; iout.innerHTML = ""; iact.hidden = true;
      ist.textContent = "✅ Đã chèn hình. Có thể sửa vị trí/độ rộng trong khung LaTeX, rồi bấm Lưu lên web.";
    };
    box.querySelector('[data-a="cancel"]').onclick = () => box.remove();
    box.querySelector('[data-a="save"]').onclick = async () => {
      // sửa lỗi TikZ hay gặp: \mathrm/\text… nằm ngoài $…$ trong nhãn node (TeX báo lỗi, hình không vẽ được)
      ta.value = fixTikz(ta.value);
      const nsrc = ta.value; if (nsrc === src) { box.remove(); return; }
      st.textContent = "Đang lưu…";
      try {
        const used = [...pending.keys()].filter(p => nsrc.includes("images/" + p.split("/").pop()));
        for (const [i, p] of used.entries()) { st.textContent = `Đang tải hình ${i + 1}/${used.length}…`; await window.LHMAdmin.uploadImage(p, pending.get(p)); pending.delete(p); }
        st.textContent = "Đang lưu câu…";
        const text = await window.LHMAdmin.saveQuestion(f.path, src, nsrc, used, q.span[0]);
        const nodes = markClusters(LX.parseDoc(text)); if (isBt(f)) { numberDoc(nodes, false); tagDang(nodes); if (!isOn(f)) arrangeDang(nodes); }
        Object.assign(doc, { text, nodes, qs: nodes.filter(n => n.t === "q").map(n => n.q) });
        toast("Đã lưu câu " + noOf(f, q) + " (web cập nhật sau khoảng 1 phút).");
        const scroll = window.scrollY; await route(); window.scrollTo(0, scroll);
      } catch (e) { st.textContent = e.message; }
    };
  }

  // Luyện tập: chọn xong mới được kiểm tra; đã kiểm tra thì khóa câu (lưu trên máy) cho tới khi "Làm lại bài".
  function bindPractice(root, doc, f) {
    const KEY = "lhm-practice-" + f.id, saved = store.get(KEY, {});
    const record = (no, v) => { const d = store.get(KEY, {}); d[no] = v; store.set(KEY, d); watchTouch(); };
    const t0 = Date.now(); if (!f.local && doc.qs.some(q => q.type !== "TL")) watchOn({ data: () => { const a = store.get(KEY, {}), qs = doc.qs.filter(q => q.type !== "TL"), all = qs.every(q => a[q.no] !== undefined);
      return { k: fnv("luyen" + f.id + watchName()), f: f.id, m: "luyen", t: defTitle(f).slice(0, 160), el: Date.now() - t0, a: watchCells(f, qs, q => a[q.no]), done: all ? 1 : 0 }; } });
    let done = 0;
    for (const card of root.querySelectorAll(".q")) {
      const q = doc.qs[+card.dataset.no - 1]; if (!q) continue;
      if (isAdmin()) { adminCard(card, q, doc, f); continue; }
      addAskBtn(card, q, f); if (isLeaderUser()) addRewriteBtn(card, q, doc, f); errBtn(card, q, f, q.ono || q.no);
      const res = card.querySelector(".res"), chk = card.querySelector(".check");
      const say = (ok, txt) => { res.className = "res " + (ok ? "ok" : "bad"); res.textContent = txt; };
      const lock = () => { card.classList.add("checked"); card.querySelectorAll(".opt,.tfb button,.short input").forEach(x => x.disabled = true); if (chk) { chk.disabled = true; chk.textContent = "Đã kiểm tra"; } const sb = card.querySelector(".sol"); if (sb) { sb.disabled = false; sb.removeAttribute("title"); } rate(); };
      const okNow = () => res?.classList.contains("ok") ? true : res?.classList.contains("bad") && !/chưa có đáp/.test(res.textContent) ? false : null, rate = () => rateBox(card, q, f, okNow); // làm xong câu mới chấm sao được
      const ready = v => { if (chk && !card.classList.contains("checked")) chk.disabled = !v; };
      let check = null;
      if (q.type === "TN") {
        card.querySelectorAll(".opt").forEach(b => b.onclick = () => { card.querySelectorAll(".opt").forEach(x => x.classList.toggle("picked", x === b)); ready(true); });
        check = (v = card.querySelector(".opt.picked")?.dataset.i) => {
          if (v == null) return;
          const b = card.querySelectorAll(".opt")[+v]; card.querySelectorAll(".opt").forEach(x => x.classList.toggle("picked", x === b));
          if (q.answer == null) say(false, "Câu này chưa có đáp án.");
          else { const ok = +v === q.answer; b.classList.add(ok ? "right" : "wrong"); say(ok, ok ? "Chính xác!" : "Chưa đúng."); if (seeKey(f) && !ok) showSolution(card, q, f); }
          lock(); return +v;
        };
      }
      if (q.type === "DS") {
        const rows = [...card.querySelectorAll(".tfrow")];
        rows.forEach(r => r.querySelectorAll("button").forEach(b => b.onclick = () => { r.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); r.dataset.v = b.dataset.v; ready(rows.every(x => x.dataset.v != null)); }));
        check = (v = rows.map(r => r.dataset.v)) => {
          if (v.some(x => x == null)) return;
          rows.forEach((r, i) => { r.dataset.v = v[i]; r.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.v === v[i])); });
          if (!q.answer || q.answer.length !== 4) say(false, "Câu này chưa có đáp án.");
          else { const k = rows.filter((r, i) => (v[i] === "1") === q.answer[i]).length;
            if (seeKey(f)) rows.forEach((r, i) => r.classList.add((v[i] === "1") === q.answer[i] ? "good" : "badr"));
            say(k === 4, `Đúng ${k}/4 ý · ${String(dsScore(k)).replace(".", ",")} điểm`); }
          lock(); return v;
        };
      }
      if (q.type === "TLN") {
        const inp = card.querySelector("input");
        inp.oninput = () => ready(inp.value.trim() !== "");
        check = (v = inp.value.trim()) => {
          if (!v) return; inp.value = v; tlnPaint(inp);
          const ok = tlnOk(v, q.answer);
          if (ok == null) say(false, "Câu này chưa có đáp số."); else { inp.classList.add(ok ? "good" : "badi"); say(ok, ok ? "Chính xác!" : "Chưa đúng."); }
          lock(); return v;
        };
        inp.onkeydown = e => { if (e.key === "Enter" && !chk.disabled) chk.click(); };
      }
      if (check && chk) chk.onclick = () => { const v = check(); if (v !== undefined) { record(q.no, v); updateProgress(); } };
      if (check && saved[q.no] !== undefined) { check(saved[q.no]); done++; }
      const sol = card.querySelector(".sol"); if (sol) sol.onclick = () => { const box = card.querySelector(".solution"); if (!box.hidden) { box.hidden = true; solSync(card); return; } showSolution(card, q, f); if (q.type === "TL") rate(); };
      if (card.querySelector(".qa,.solution")) rateBox(card, q, f, okNow, true);
    }
    // nhãn trạng thái + nút tự đánh dấu hoàn thành (đề tự luận không chấm máy được)
    function paintState() {
      const el = $("#pgState"); if (!el || !student()) return; const x = progOf(f).st === "xong";
      el.innerHTML = `${progBadge(f)}<button type="button" class="btn sm" id="pgDone">${x ? "Bỏ hoàn thành" : "✓ Đánh dấu hoàn thành"}</button>`;
      $("#pgDone").onclick = () => { setProg(f, { x: x ? null : Date.now() }); paintState(); };
    }
    function updateProgress() {
      const n = doc.qs.filter(q => q.type !== "TL").length, d = Object.keys(store.get(KEY, {})).length, el = $("#progress");
      if (el) el.innerHTML = n ? `Đã kiểm tra <b>${d}/${n}</b> câu` : "";
      const pf = $("#pbarFill"); if (pf) pf.style.width = (n ? Math.round(d / n * 100) : 0) + "%";
      const r = $("#resetPractice"); if (r) r.hidden = !d;
      const rd = $("#poRedo"); if (rd) { const w = wrongNow().length; rd.disabled = !w; rd.textContent = "Làm lại câu chưa đúng" + (w ? ` (${w})` : ""); }
      if (student() && n) { // chỉ ghi khi làm thêm câu: mở đề trên máy khác (chưa có bài làm) không xóa tiến trình cũ
        const a = store.get(KEY, {}), c = doc.qs.filter(q => q.type !== "TL" && verdict(q, a[q.no]) === true).length, p = PG.all[f.id] || {};
        if (d > (p.d || 0) || (d && (p.d > n || d === p.d && p.c !== c))) setProg(f, { d, c, t: n, ...(d >= n && !p.x ? { x: Date.now() } : {}) });
        paintState();
      }
    }
    // đánh dấu ôn lại (lưu trên máy)
    const MK = "lhm-mark-" + f.id, ono = no => doc.qs[+no - 1]?.ono || +no, marks = new Set((student() ? progOf(f).m || [] : nosNay(f, store.get(MK, []))).map(Number)), ben = () => [...marks].map(no => noBen(f, no)); // theo số câu gốc vì đề được xáo mỗi lần mở
    const syncMarks = () => { const n = $("#markN"); if (n) n.textContent = marks.size; };
    for (const card of root.querySelectorAll(".q")) {
      const b = card.querySelector(".mark"); if (!b) continue; const no = ono(card.dataset.no); card.dataset.ono = no;
      const paint = () => { const on = marks.has(no); card.classList.toggle("marked", on); b.classList.toggle("on", on); b.textContent = on ? "🔖 Đã đánh dấu ôn lại" : "🔖 Đánh dấu ôn lại"; };
      b.onclick = () => { marks.has(no) ? marks.delete(no) : marks.add(no); student() ? setProg(f, { m: marks.size ? ben() : null }) : store.set(MK, ben()); paint(); syncMarks(); };
      paint();
    }
    syncMarks();
    // Tổng kết: thống kê theo phần, mức độ, dạng; làm lại câu sai; xem câu cần ôn
    const verdict = (q, v) => {
      if (v == null) return null;
      if (q.type === "TN") return q.answer == null ? "na" : +v === q.answer;
      if (q.type === "DS") return !q.answer || q.answer.length !== 4 ? "na" : v.filter((x, i) => (x === "1") === q.answer[i]).length === 4;
      if (q.type === "TLN") { const ok = tlnOk(v, q.answer); return ok == null ? "na" : !!ok; }
      return null;
    };
    function wrongNow() { const a = store.get(KEY, {}); return doc.qs.filter(q => q.type !== "TL" && verdict(q, a[q.no]) === false); }
    const summary = $("#summaryBtn");
    if (summary) summary.onclick = () => {
      const ans = store.get(KEY, {}), qs = doc.qs.filter(q => q.type !== "TL");
      const rows = qs.map(q => ({ q, r: verdict(q, ans[q.no]) }));
      const cnt = a => ({ n: a.length, done: a.filter(x => x.r !== null).length, ok: a.filter(x => x.r === true).length, bad: a.filter(x => x.r === false).length });
      const T = cnt(rows), rem = T.n - T.done, wrong = rows.filter(x => x.r === false), marked = marks.size;
      const tbl = (head, groups) => `<table class="sumT"><tr><th>${head}</th><th>Đã làm</th><th>Đúng</th><th>Cần ôn</th></tr>${groups.map(([name, a]) => { const c = cnt(a); return `<tr><td>${name}</td><td>${c.done}/${c.n}</td><td>${c.ok}</td><td>${c.bad}</td></tr>`; }).join("")}</table>`;
      const types = [...new Set(qs.map(q => q.type))], lvs = ["NB", "TH", "VD", "VDC"].filter(l => qs.some(q => q.level === l));
      const dangs = [...new Set(qs.map(q => q.dg || "").filter(Boolean))];
      const d = document.createElement("dialog"); d.className = "examDlg sumDlg";
      d.innerHTML = `<form method="dialog"><h3>📊 Tổng kết luyện tập</h3>
        <p class="sumLine">${T.done === 0 ? "Em chưa kiểm tra câu nào." : `Em đã làm <b>${T.done}/${T.n}</b> câu, đúng <b>${T.ok}</b>, cần ôn <b>${T.bad}</b>${rem ? `, còn <b>${rem}</b> câu chưa làm` : ""}.`}</p>
        <div class="sumCards"><div><b>${T.done}/${T.n}</b><span>Đã làm</span></div><div class="g"><b>${T.ok}</b><span>Đúng</span></div><div class="r"><b>${T.bad}</b><span>Cần làm lại</span></div><div><b>${rem}</b><span>Chưa làm</span></div></div>
        <h4>Theo loại câu</h4>${tbl("Loại câu", types.map(t => [TYPE_NAME[t], rows.filter(x => x.q.type === t)]))}
        ${lvs.length ? `<h4>Theo mức độ</h4>${tbl("Mức độ", lvs.map(l => [LEVEL_NAME[l], rows.filter(x => x.q.level === l)]))}` : ""}
        ${dangs.length >= 2 ? `<h4>Theo dạng</h4>${tbl("Dạng", dangs.map(g => [esc(g), rows.filter(x => x.q.dg === g)]))}` : ""}
        <p class="muted sm">Đ/S chỉ tính đúng khi đúng đủ 4 ý. Tiến độ lưu trên trình duyệt này; mở lại bài sẽ làm tiếp được.</p>
        <div class="row end wrap"><button value="cancel" class="btn">Đóng</button><button type="button" class="btn" id="sumMark" ${marked ? "" : "disabled"}>🔖 Xem câu cần ôn (${marked})</button><button type="button" class="btn" id="sumRedo" ${wrong.length ? "" : "disabled"}>↻ Làm lại câu sai (${wrong.length})</button><button type="button" class="btn" id="sumClear" ${T.done ? "" : "disabled"}>🗑 Xóa tiến độ</button></div></form>`;
      document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
      d.querySelector("#sumMark").onclick = () => { d.close(); view().querySelector('.filters .chip[data-t="mark"]')?.click(); window.scrollTo({ top: 0, behavior: "smooth" }); };
      d.querySelector("#sumRedo").onclick = () => { const cur = store.get(KEY, {}); wrong.forEach(x => delete cur[x.q.no]); store.set(KEY, cur); d.close(); toast("Đã mở lại " + wrong.length + " câu sai để làm lại."); route(); };
      d.querySelector("#sumClear").onclick = () => { if (confirm("Xóa toàn bộ tiến độ luyện tập của đề này?")) { store.del(KEY); store.del("lhm-mix-" + f.id); setProg(f, { d: null, c: null }); d.close(); route(); } };
    };
    const reset = $("#resetPractice"), restart = () => { if (confirm("Làm lại bài: xóa các câu đã kiểm tra để làm lại từ đầu (đề sẽ được xáo lại)?")) { store.del(KEY); store.del("lhm-mix-" + f.id); setProg(f, { d: null, c: null }); route(); } };
    if (reset) reset.onclick = restart;
    const poR = $("#poReset"); if (poR) poR.onclick = () => Object.keys(store.get(KEY, {})).length ? restart() : (store.del("lhm-mix-" + f.id), route());
    const poW = $("#poRedo"); if (poW) poW.onclick = () => { // mở lại các câu làm sai; câu đã đúng vẫn khóa
      const cur = store.get(KEY, {}), w = wrongNow(); if (!w.length) return; w.forEach(q => delete cur[q.no]); store.set(KEY, cur); sessionStorage.setItem("lhm-keepmix-" + f.id, "1"); toast("Đã mở lại " + w.length + " câu chưa đúng để làm lại."); route();
    };
    updateProgress(); paintState();
  }

  /* ================= thi có giờ ================= */
  const b64 = { enc: s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
    dec: s => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))) };
  const defTitle = f => f.kind === "exam" ? f.title : lessonName(f.lesson || f.chapter) + " – " + f.title;
  // Link ngắn: <mã đề>-<phút>-<e|p>[-<câu base36, cách nhau dấu chấm>][~<tên đề base64>]; vẫn đọc được link cũ (base64 JSON)
  const slugify = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "");
  async function shareText(title, text) {
    if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await copyText(text); toast("Đã chép kết quả. Mở Zalo rồi dán (Ctrl+V) để gửi."); } catch { prompt("Chép đoạn này để gửi:", text); }
  }
  function parseToken(tok) {
    tok = tok.split("/")[0]; // phần sau dấu / chỉ là tên đề cho dễ đọc
    const m = /^([0-9a-f]{6,12})-(\d{1,3})-([epEP])(?:-([0-9a-z.]+))?(?:@([0-9a-z]+))?(?:~([^!]+))?(?:!(.+))?$/.exec(tok);
    if (!m) return JSON.parse(b64.dec(tok));
    let d = null; if (m[7]) try { d = JSON.parse(b64.dec(m[7])); } catch {}
    return { f: m[1], m: Math.max(1, Math.min(180, +m[2])), r: m[3].toLowerCase(), by: /[EP]/.test(m[3]), q: m[4] ? m[4].split(".").map(x => parseInt(x, 36)) : 0, s: m[5] ? parseInt(m[5], 36) * 60e3 : 0, t: m[6] ? b64.dec(m[6]) : "", d };
  }
  const mmssOf = sec => `${Math.floor(sec / 60)} phút ${String(sec % 60).padStart(2, "0")} giây`;
  const hhmm = ms => { const x = new Date(ms); return `${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`; };
  function qrSvg(text) {
    if (!window.qrcode) return '<p class="muted sm">Không tải được mã QR.</p>';
    const q = qrcode(0, "M"); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }
  const loadQr = () => window.qrcode ? Promise.resolve() : new Promise(res => { const s = document.createElement("script"); s.src = "vendor/qrcode.min.js"; s.onload = res; s.onerror = res; document.head.append(s); });
  /* ---------- nút 📱 QR: máy khác quét là vào đúng trang đang xem ---------- */
  document.addEventListener("click", async e => {
    if (!e.target.closest?.("#qrBtn")) return;
    await loadQr();
    const home = location.origin + location.pathname.replace(/index\.html$/, "");
    const ov = document.createElement("div"); ov.className = "qrOv";
    const draw = here => { ov.querySelector(".qrBox").innerHTML = qrSvg(here ? location.href : home); ov.querySelector(".qrUrl").textContent = here ? location.href : home; ov.querySelectorAll("[data-q]").forEach(b => b.classList.toggle("on", (b.dataset.q === "here") === here)); };
    ov.innerHTML = `<div class="qrCard"><h3>📱 Quét để vào Lớp Học Thầy Minh</h3><div class="qrBox"></div><p class="qrUrl muted sm"></p><div class="qrTabs"><button type="button" class="btn sm" data-q="home">Trang chủ</button><button type="button" class="btn sm" data-q="here">Trang đang xem</button></div><button type="button" class="btn primary sm" id="qrClose">Đóng</button></div>`;
    document.body.append(ov); draw(false);
    ov.addEventListener("click", ev => { const b = ev.target.closest("[data-q]"); if (b) draw(b.dataset.q === "here"); if (ev.target === ov || ev.target.id === "qrClose") ov.remove(); });
  });
  /* ---------- thẻ mời làm bài / thách đấu: ảnh có mã QR để gửi Zalo, Messenger ---------- */
  // o = { duel, title, facts: [..], who, score, when, url } → canvas 1080×1440
  function qrCard(o) {
    const W = 1080, H = 1440, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), F = '"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
    const A = o.duel ? ["#7c1d4a", "#d9480f"] : ["#12355b", "#1f7fd6"];
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const text = (s, y, size, weight, color, max = W - 140) => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = color; while (g.measureText(s).width > max && size > 20) g.font = `${weight} ${--size}px ${F}`; g.fillText(s, W / 2, y); };
    const wrap = (s, size, max, lines) => { // cỡ chữ lớn nhất mà tên đề vừa số dòng cho phép
      for (; ; size -= 3) {
        g.font = `800 ${size}px ${F}`; const out = []; let cur = "";
        for (const w of s.split(/\s+/)) { const t = cur ? cur + " " + w : w; if (cur && g.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; }
        out.push(cur); if (out.length <= lines && out.every(l => g.measureText(l).width <= max) || size <= 26) return { size, out: out.slice(0, lines) };
      }
    };
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, A[0]); bg.addColorStop(1, A[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = "#ffffff12"; for (const [x, y, r] of [[60, 210, 230], [1040, 90, 260], [1010, 1330, 300], [40, 1240, 190]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    text("LỚP HỌC THẦY MINH", 92, 36, 800, "#ffffffd9");
    text(o.duel ? "⚔️ THÁCH ĐẤU" : "📝 MỜI EM LÀM BÀI", 180, 70, 900, "#ffd85e");
    const t = wrap(o.title, 52, W - 130, 3), lh = t.size * 1.24; let y = 252 + (3 - t.out.length) * lh / 2;
    g.fillStyle = "#fff"; g.font = `800 ${t.size}px ${F}`; for (const l of t.out) { g.fillText(l, W / 2, y); y += lh; }
    text(o.facts.join("   ·   "), 440, 38, 700, "#ffffff");
    const sub = o.duel ? `${o.who || "Bạn em"} thách bạn${o.score ? ": đạt " + o.score + " điểm" : "!"}` : o.when || "";
    if (sub) text(sub, 498, 36, 700, "#ffd85e");
    // khung trắng + mã QR (mức sửa lỗi Q nên che được logo nhỏ ở giữa)
    const B = 740, bx = (W - B) / 2, by = 535;
    g.save(); g.shadowColor = "#0006"; g.shadowBlur = 44; g.shadowOffsetY = 14; g.fillStyle = "#fff"; rr(bx, by, B, B, 44); g.fill(); g.restore();
    const q = qrcode(0, "Q"); q.addData(o.url); q.make();
    const n = q.getModuleCount(), s = Math.floor((B - 60) / (n + 4)), off = Math.round((B - s * n) / 2);
    g.fillStyle = "#0b1f38"; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(bx + off + k * s, by + off + r * s, s, s);
    const L = Math.round(s * n * .15), lx = (W - L) / 2, ly = by + (B - L) / 2;
    g.fillStyle = "#fff"; rr(lx - 9, ly - 9, L + 18, L + 18, 22); g.fill(); g.fillStyle = A[0]; rr(lx, ly, L, L, 16); g.fill();
    g.fillStyle = "#fff"; g.font = `900 ${Math.round(L * .7)}px ${F}`; g.textBaseline = "middle"; g.fillText(o.duel ? "VS" : "M", W / 2, ly + L * .54, L * .82); g.textBaseline = "alphabetic";
    text("📱 Mở camera hoặc Zalo, quét mã để vào làm bài", 1344, 36, 700, "#fff");
    text("Zalo 0946 111 107", 1398, 30, 600, "#ffffffcc");
    return c;
  }
  // Khung gửi link dùng chung cho giao đề, thách đấu và gửi kết quả. box: phần tử chứa; o.card như qrCard; o.extra: nút thêm (HTML)
  function sharePanel(box, o) {
    let blob = null, src = ""; const name = slugify(o.card.title) + "-qr.png";
    try { src = qrCard(o.card).toDataURL("image/png"); const b = atob(src.split(",")[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); blob = new Blob([u], { type: "image/png" }); } catch (e) { console.warn(e); }
    const file = blob && new File([blob], name, { type: "image/png" }), canFile = !!(file && navigator.share && navigator.canShare?.({ files: [file] })), canImg = !!(blob && window.ClipboardItem && navigator.clipboard?.write);
    box.innerHTML = `<h3>${o.h}</h3><p class="muted">${o.intro}</p>
      ${src ? `<button type="button" class="qrCardB" data-s="zoom" title="Bấm để phóng to cho bạn bên cạnh quét"><img src="${src}" alt="Thẻ mời có mã QR"><span>🔍 Bấm để phóng to</span></button>` : '<p class="muted sm">Không tạo được ảnh mã QR. Vẫn gửi được link bên dưới.</p>'}
      <textarea readonly rows="4">${esc(o.msg)}</textarea>
      <div class="shareG">${src ? `<button type="button" class="btn primary" data-s="send">📤 ${canFile ? "Gửi ảnh QR + link" : "Gửi link"}</button>${canImg ? '<button type="button" class="btn" data-s="img">🖼 Chép ảnh QR</button>' : ""}<button type="button" class="btn" data-s="dl">⬇ Tải ảnh QR</button>` : `<button type="button" class="btn primary" data-s="send">📤 Gửi link</button>`}<button type="button" class="btn" data-s="msg">📋 Chép lời nhắn + link</button><button type="button" class="btn" data-s="url">🔗 Chỉ chép link</button></div>
      <div class="row end wrap"><button value="cancel" class="btn">Đóng</button>${o.extra || ""}</div>`;
    const copy = async (t, ok) => { try { await copyText(t); toast(ok); } catch { box.querySelector("textarea").select(); toast("Trình duyệt chặn sao chép. Chữ đã bôi đen, hãy bấm Ctrl+C (điện thoại: giữ tay rồi chọn Sao chép)."); } };
    const act = {
      zoom: () => { const z = document.createElement("dialog"); z.className = "qrZoom"; z.innerHTML = `<img src="${src}" alt="Mã QR"><button type="button" class="btn">✕ Đóng</button>`; document.body.append(z); z.onclick = () => z.close(); z.addEventListener("close", () => z.remove()); z.showModal(); },
      send: async () => {
        if (!canFile) return shareText(o.card.title, o.msg);
        try { navigator.clipboard?.writeText(o.msg).catch(() => {}); } catch {} // có ứng dụng chỉ nhận ảnh, bỏ lời nhắn: chép sẵn để dán thêm
        try { await navigator.share({ files: [file], title: o.card.title, text: o.msg }); toast("Nếu tin nhắn chỉ có ảnh, hãy dán thêm: lời nhắn + link đã chép sẵn."); } catch (e) { if (e.name !== "AbortError") shareText(o.card.title, o.msg); }
      },
      img: async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("Đã chép ảnh QR. Mở Zalo rồi dán (Ctrl+V)."); } catch { act.dl(); } },
      dl: () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("Đã tải ảnh QR."); },
      msg: () => copy(o.msg, "Đã chép lời nhắn và link."), url: () => copy(o.card.url, "Đã chép link.")
    };
    for (const b of box.querySelectorAll("[data-s]")) b.onclick = () => act[b.dataset.s]();
  }

  /* ---------- bảng câu hỏi khi làm bài: nằm cạnh phải (máy tính) hoặc cạnh dưới (điện thoại), trang tự chừa chỗ ---------- */
  // state(card) → { s: "" | "half" | "done" | "ok" | "bad" | "na", v: câu trả lời rút gọn }; reveal(): bỏ lọc để câu cần tới hiện ra
  function bindQNav({ state, reveal }) {
    const cards = [...view().querySelectorAll(".doc .q")]; if (!cards.length) return;
    const wide = matchMedia("(min-width:1000px)"), SK = () => "lhm-qnav-" + (wide.matches ? "d" : "m"), SZ = ["sm", "md", "lg"];
    const el = document.createElement("aside"); el.className = "qnav"; el.setAttribute("aria-label", "Bảng câu hỏi");
    const types = ["TN", "DS", "TLN", "TL"].filter(t => cards.some(c => c.dataset.type === t));
    const dks = [...new Set(cards.map(c => c.dataset.d).filter(Boolean))], byDang = dks.length >= 2 && cards.every(c => c.dataset.d);
    const runs = cards.filter((c, i) => !i || c.dataset.type !== cards[i - 1].dataset.type).length, flat = !byDang && runs > types.length; // xếp theo dạng: mỗi dạng một khối, trong dạng thứ tự Trắc nghiệm → Đúng/Sai → Trả lời ngắn; câu xen kẽ loại mà không có dạng: một lưới theo thứ tự trang. Loại câu thể hiện bằng vạch màu
    const dName = k => view().querySelector(`.doc .dangH[data-d="${k}"] .dt`)?.textContent.trim() || "";
    const GR = byDang ? dks.map(k => ({ k, c: "n-ALL", h: `<span>Dạng ${k}</span> ${dName(k).replace(/</g, "&lt;")}`, ok: c => c.dataset.d === k })) : flat ? [{ k: "ALL", c: "n-ALL", h: `<span>Theo thứ tự trang</span>`, ok: () => true }] : types.map(t => ({ k: t, c: "n-" + t, h: `<span>${SEC_NAME[t].split(".")[0]}</span> ${TYPE_NAME[t]}`, ok: c => c.dataset.type === t }));
    const label = c => c.querySelector(".qno")?.textContent.replace(/\D+/g, "") || c.dataset.no;
    el.innerHTML = `<header><button type="button" class="qnT" data-z="t"><b>${IC.menu}<span> Câu hỏi</span></b><span class="qnSum"></span></button><button type="button" data-z="-" title="Thu nhỏ bảng" aria-label="Thu nhỏ bảng">−</button><button type="button" data-z="+" title="Mở to bảng" aria-label="Mở to bảng">＋</button></header>
      <div class="qnF" role="group" aria-label="Lọc câu">${[["", "Tất cả"], ["todo", "Chưa làm"], ["done", "Đã làm"], ["mark", "🔖"]].map(([k, t]) => `<button type="button" data-k="${k}"${k === "mark" ? ' title="Câu đã đánh dấu" aria-label="Câu đã đánh dấu"' : ""}>${t} <small></small></button>`).join("")}</div>
      <div class="qnB">${byDang ? `<p class="qnLeg"><i class="qnKey">${types.map(x => `<u class="t-${x}">${TYPE_NAME[x]}</u>`).join("")}</i></p>` : ""}${GR.map(g => `<section class="qnS ${g.c}"><h4>${g.h}${flat ? `<i class="qnKey">${types.filter(x => cards.some(c => c.dataset.type === x && g.ok(c))).map(x => `<u class="t-${x}">${TYPE_NAME[x]}</u>`).join("")}</i>` : ""}<small></small></h4>${(byDang ? types : [""]).map(ty => { const bs = cards.map((c, i) => g.ok(c) && (!ty || c.dataset.type === ty) ? `<button type="button" data-t="${c.dataset.type}" data-i="${i}"><b>${label(c)}</b><i></i></button>` : "").join(""); return bs ? (ty ? `<p class="qnSub t-${ty}">${TYPE_NAME[ty]}</p>` : "") + `<div class="qnG">${bs}</div>` : ""; }).join("")}</section>`).join("")}<p class="qnE" hidden>Không có câu nào.</p></div>
      <footer><button type="button" class="btn sm" data-go="mark"></button><button type="button" class="btn sm primary" data-go="next">Câu chưa làm ▶</button></footer>`;
    view().append(el);
    const cells = [...el.querySelectorAll(".qnG button")].sort((a, b) => a.dataset.i - b.dataset.i); let filt = "", cur = 0, size = "md";
    const setSize = (z, keep) => { size = SZ.includes(z) ? z : "md"; el.classList.remove(...SZ); el.classList.add(size); el.querySelector('[data-z="-"]').disabled = size === "sm"; el.querySelector('[data-z="+"]').disabled = size === "lg"; if (keep) store.set(SK(), size); };
    const setText = (n, t) => { if (n && n.textContent !== t) n.textContent = t; };
    const tab = f => { cards.forEach((c, i) => { if (f === undefined) return; cells[i].hidden = c.hidden || (f === "todo" ? cells[i].dataset.d === "1" : f === "done" ? cells[i].dataset.d !== "1" : f === "mark" ? !c.classList.contains("marked") : false); }); };
    const paint = () => {
      if (cards[cur].hidden) { const j = cards.findIndex(c => !c.hidden); if (j >= 0) cur = j; }
      const all = cards.filter(c => !c.hidden).length, n = { "": all, todo: 0, done: 0, mark: 0 };
      cards.forEach((c, i) => {
        const st = state(c), b = cells[i], done = !["", "half"].includes(st.s), mk = c.classList.contains("marked");
        b.dataset.d = done ? "1" : ""; if (!c.hidden) { n[done ? "done" : "todo"]++; if (mk) n.mark++; }
        const k = `${st.s ? "s-" + st.s : ""}${mk ? " mk" : ""}${i === cur ? " cur" : ""}`.trim(); if (b.className !== k) b.className = k;
        setText(b.lastElementChild, st.v || "");
        b.title = `${TYPE_NAME[c.dataset.type]} câu ${label(c)}: ${{ "": "chưa làm", half: "làm dở", done: "đã làm", ok: "đúng", bad: "chưa đúng", na: "đã làm" }[st.s]}${mk ? ", đã đánh dấu" : ""}`;
      });
      tab(filt);
      for (const b of el.querySelectorAll(".qnF button")) { b.classList.toggle("on", b.dataset.k === filt); setText(b.querySelector("small"), String(n[b.dataset.k])); }
      for (const s of el.querySelectorAll(".qnS")) { const a = [...s.querySelectorAll(".qnG button")].filter(b => !cards[b.dataset.i].hidden); s.hidden = a.every(b => b.hidden); setText(s.querySelector("h4 small"), `${a.filter(b => b.dataset.d).length}/${a.length}`); }
      el.querySelector(".qnE").hidden = cells.some(b => !b.hidden);
      el.querySelector(".qnSum").innerHTML = `<b>${n.done}/${all}</b><em>${n.mark ? "🔖" + n.mark : ""}</em>`;
      const c = cards[cur], m = el.querySelector('[data-go="mark"]'); setText(m, `🔖 ${c.classList.contains("marked") ? "Bỏ dấu" : "Đánh dấu"} câu ${label(c)}`); m.hidden = !c.querySelector(".mark");
      el.querySelector('[data-go="next"]').disabled = !n.todo;
    };
    const topOf = () => { const b = view().querySelector(".examBar") || view().querySelector(".fbar"); if (!b) return 70; const cs = getComputedStyle(b); return ["sticky", "fixed"].includes(cs.position) ? (parseFloat(cs.top) || 0) + b.offsetHeight + 10 : 70; };
    let hold = 0;
    const jump = i => {
      const c = cards[i]; if (c.hidden) reveal?.();
      cur = i; hold = Date.now() + 1100; if (!wide.matches && size === "lg") setSize("md", false); paint();
      const go = smooth => window.scrollTo({ top: c.getBoundingClientRect().top + scrollY - topOf(), behavior: smooth ? "smooth" : "auto" });
      go(true); let stop = false; const halt = () => { stop = true; }; for (const t of ["wheel", "touchstart", "keydown"]) addEventListener(t, halt, { once: true, passive: true });
      for (const ms of [700, 1100, 1600, 2300]) setTimeout(() => { if (!stop && cur === i && c.isConnected && Math.abs(c.getBoundingClientRect().top - topOf()) > 4) { hold = Date.now() + 500; go(false); } }, ms); // chỉnh lại khi công thức phía trên vẽ xong; học sinh tự cuộn thì thôi
      c.classList.remove("qnHit"); void c.offsetWidth; c.classList.add("qnHit");
    };
    el.onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const { z, k, i, go } = b.dataset;
      if (z === "t") setSize(size === "sm" ? "md" : "sm", true); else if (z) setSize(SZ[SZ.indexOf(size) + (z === "+" ? 1 : -1)], true);
      else if (i !== undefined) jump(+i);
      else if (k !== undefined) { filt = k; paint(); }
      else if (go === "mark") cards[cur].querySelector(".mark")?.click();
      else if (go === "next") { const o = cards.map((_, j) => (cur + 1 + j) % cards.length).find(j => cells[j].dataset.d !== "1" && !cards[j].hidden); if (o !== undefined) jump(o); }
    };
    let raf = 0; const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (el.isConnected) paint(); }); };
    const host = view().querySelector(".doc");
    new MutationObserver(later).observe(host, { subtree: true, attributes: true, attributeFilter: ["class", "data-v", "hidden"] }); host.addEventListener("input", later);
    const resize = () => { if (!el.isConnected) return wide.removeEventListener("change", resize); setSize(store.get(SK(), wide.matches ? "md" : "sm")); };
    wide.addEventListener("change", resize); resize();
    const onFs = () => { if (!el.isConnected) return removeEventListener("lhm-fs", onFs); document.body.classList.contains("fsOn") ? setSize("sm", false) : resize(); }; addEventListener("lhm-fs", onFs); if (document.body.classList.contains("fsOn")) setSize("sm", false);
    let tm = 0; const onScroll = () => { // tô viền câu đang xem
      if (!el.isConnected) return removeEventListener("scroll", onScroll); if (tm || Date.now() < hold) return;
      tm = setTimeout(() => { tm = 0; if (Date.now() < hold) return; const y = topOf() + 60; let j = cards.findIndex(c => !c.hidden && c.getBoundingClientRect().bottom > y); if (j < 0) j = cards.length - 1; if (j !== cur) { cur = j; paint(); if (size !== "sm") cells[j].scrollIntoView({ block: "nearest" }); } }, 120);
    };
    addEventListener("scroll", onScroll, { passive: true });
    paint();
  }

  // Màn hình chiếu lên máy chiếu/TV: mã QR lớn + đồng hồ chung.
  function projectExam(url, title, nq, m, startMs) {
    const o = document.createElement("div"); o.className = "project";
    o.innerHTML = `<button class="btn sm pjClose" type="button">✕ Đóng</button>
      <div class="pjInfo"><p class="eyebrow">Lớp Học Thầy Minh</p><h1>${esc(title)}</h1><p class="pjFacts">${nq} câu · ${m} phút</p>
        <p class="pjStep">📱 Mở camera hoặc Zalo, quét mã để vào làm bài</p><div class="pjClock" id="pjClock"></div><p class="pjUrl">${esc(url)}</p></div>
      <div class="pjQr">${qrSvg(url)}</div>`;
    document.body.append(o);
    try { o.requestFullscreen?.().catch(() => {}); } catch {}
    const clock = o.querySelector("#pjClock");
    const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ":" : "") + String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0"); };
    const tick = () => {
      if (!startMs) { clock.innerHTML = ""; return; }
      const now = Date.now(), end = startMs + m * 60e3;
      clock.innerHTML = now < startMs ? `Bắt đầu sau <b>${fmt(startMs - now)}</b> <small>(lúc ${hhmm(startMs)})</small>`
        : now < end ? `Đang làm bài · còn <b class="${end - now < 5 * 60e3 ? "warn" : ""}">${fmt(end - now)}</b>` : "<b>Hết giờ</b> · bài đã tự nộp";
    };
    tick(); const tm = setInterval(tick, 500);
    const close = () => { clearInterval(tm); try { document.fullscreenElement && document.exitFullscreen(); } catch {} o.remove(); document.removeEventListener("keydown", esc_); };
    const esc_ = e => { if (e.key === "Escape") close(); };
    o.querySelector(".pjClose").onclick = close; document.addEventListener("keydown", esc_);
  }
  /* ================= quay màn hình / ghi âm (lưu trên máy, không tải lên mạng) ================= */
  let REC = null;
  const fmtT = sec => String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  function openRecorder(card) {
    if (REC) { toast("Đang ghi: bấm ⏹ Dừng ở góc trái phía dưới."); return; }
    if (card) return openStudio(card);
    if (!window.MediaRecorder) { toast("Trình duyệt này chưa hỗ trợ ghi hình. Hãy dùng Chrome hoặc Edge."); return; }
    const canScreen = !!navigator.mediaDevices?.getDisplayMedia, canMic = !!navigator.mediaDevices?.getUserMedia, canCard = !!HTMLCanvasElement.prototype.captureStream;
    const d = document.createElement("dialog"); d.className = "examDlg";
    d.innerHTML = `<form method="dialog"><h3>${card ? "⏺ Ghi riêng câu này" : "⏺ Ghi hình / ghi âm"}</h3>
      ${card ? `<label class="chk"><input type="checkbox" name="screen" ${canCard ? "checked" : "disabled"}> Quay khung câu này + bảng nháp${canCard ? "" : " (trình duyệt này không hỗ trợ)"}</label>`
        : `<label class="chk"><input type="checkbox" name="screen" ${canScreen ? "checked" : "disabled"}> Quay màn hình${canScreen ? "" : " (thiết bị này không hỗ trợ)"}</label>`}
      <label class="chk"><input type="checkbox" name="mic" ${canMic ? "checked" : "disabled"}> Ghi âm micro (giọng giảng/giọng em)</label>
      <label class="chk" ${card ? "hidden" : ""}><input type="checkbox" name="sys"> Kèm âm thanh của máy/tab <small class="muted">(chỉ Chrome/Edge, chọn "Chia sẻ âm thanh")</small></label>
      <p class="muted sm">${card ? "Màn hình chỉ còn <b>câu này</b>: đề ở trên/bên trái, <b>bảng nháp lớn</b> để viết. Video chỉ quay đề + bảng nháp, chạy được cả trên <b>điện thoại</b> (Chrome, Safari). Cuộn phần đề thì video cuộn theo." : "Khi trình duyệt hỏi, chọn <b>Toàn bộ màn hình</b> hoặc tab này."} Bản ghi được lưu ngay trên máy bạn và <b>không tải lên mạng</b>. Ghi lâu sẽ nặng vì file lưu trong bộ nhớ đến khi bấm Dừng.</p>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Hủy</button><button value="ok" class="btn primary">Bắt đầu ghi</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    d.addEventListener("submit", e => {
      if (e.submitter?.value !== "ok") return; e.preventDefault();
      const fd = new FormData(d.querySelector("form")); d.close();
      startRec({ screen: !!fd.get("screen"), mic: !!fd.get("mic"), sys: !!fd.get("sys"), card });
    });
  }
  async function startRec(o) {
    if (!o.screen && !o.mic) { toast("Hãy chọn quay màn hình hoặc ghi âm."); return; }
    if (o.card && o.screen) return startCardRec(o);
    const all = []; let vs = null, mic = null, cropObs = null;
    if (o.card && o.screen && !(window.CropTarget && window.CropTarget.fromElement)) { toast("Trình duyệt này không quay riêng 1 câu được (cần Chrome/Edge trên máy tính). Bạn vẫn có thể ghi âm riêng."); return; }
    try {
      if (o.screen) {
        const opt = { video: { frameRate: 15 }, audio: !!o.sys };
        if (o.card) { opt.preferCurrentTab = true; opt.selfBrowserSurface = "include"; opt.audio = false; try { o.card.scrollIntoView({ block: "start" }); } catch {} }
        vs = await navigator.mediaDevices.getDisplayMedia(opt); all.push(...vs.getTracks());
        if (o.card) {
          const vt = vs.getVideoTracks()[0];
          if (!vt.cropTo) throw Object.assign(new Error("Hãy chọn thẻ \"Tab này\" (không chọn cả màn hình/cửa sổ) để quay riêng 1 câu."), { name: "CropErr" });
          const aim = () => (o.card.querySelector(".draft.big") || o.card);
          let cur = null; const crop = async () => { const el = aim(); if (el === cur) return; cur = el; await vt.cropTo(await CropTarget.fromElement(el)); };
          try { await crop(); } catch { throw Object.assign(new Error("Hãy chọn thẻ \"Tab này\" (không chọn cả màn hình/cửa sổ) để quay riêng 1 câu."), { name: "CropErr" }); }
          // nháp phóng to toàn màn hình → tự cắt theo bảng nháp; thu nhỏ → cắt lại theo câu
          cropObs = new MutationObserver(() => { crop().catch(() => {}); }); cropObs.observe(o.card, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
        }
      }
      if (o.mic) { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); all.push(...mic.getTracks()); }
    } catch (e) { all.forEach(t => t.stop()); cropObs?.disconnect(); toast(e.name === "NotAllowedError" ? "Chưa bắt đầu: bạn chưa cho phép." : "Không bắt đầu được: " + e.message); return; }
    const sys = vs ? vs.getAudioTracks() : [], mt = mic ? mic.getAudioTracks() : []; let ctx = null, audio = null;
    if (sys.length && mt.length) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); const dest = ctx.createMediaStreamDestination();
        ctx.createMediaStreamSource(new MediaStream(sys)).connect(dest); ctx.createMediaStreamSource(new MediaStream(mt)).connect(dest); audio = dest.stream.getAudioTracks()[0]; } catch { audio = mt[0]; }
    } else audio = mt[0] || sys[0] || null;
    const out = new MediaStream([...(vs ? vs.getVideoTracks() : []), ...(audio ? [audio] : [])]);
    if (!out.getTracks().length) { all.forEach(t => t.stop()); toast("Không có luồng hình hoặc tiếng để ghi."); return; }
    const hasV = out.getVideoTracks().length > 0;
    const mime = (hasV ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"] : ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"]).find(t => MediaRecorder.isTypeSupported(t)) || "";
    let rec; try { rec = new MediaRecorder(out, mime ? { mimeType: mime, videoBitsPerSecond: 1.5e6 } : {}); } catch (e) { all.forEach(t => t.stop()); toast("Không tạo được bộ ghi: " + e.message); return; }
    const chunks = []; rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
    const pill = document.createElement("div"); pill.className = "recPill";
    pill.innerHTML = `<i class="recDot"></i><b>00:00</b><span>${hasV ? "Đang quay" : "Đang ghi âm"}</span><button type="button" class="btn sm">⏹ Dừng</button>`;
    document.body.append(pill);
    const t0 = Date.now(), clock = setInterval(() => { pill.querySelector("b").textContent = fmtT(Math.round((Date.now() - t0) / 1000)); }, 500);
    const stop = () => { if (rec.state !== "inactive") rec.stop(); };
    rec.onstop = () => {
      clearInterval(clock); pill.remove(); all.forEach(t => t.stop()); out.getTracks().forEach(t => t.stop()); try { ctx?.close(); } catch {}
      window.removeEventListener("beforeunload", warn); REC = null;
      if (!chunks.length) { toast("Bản ghi trống."); return; }
      showRecResult(new Blob(chunks, { type: rec.mimeType || mime || (hasV ? "video/webm" : "audio/webm") }), hasV);
    };
    const warn = e => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    pill.querySelector("button").onclick = stop;
    vs?.getVideoTracks()[0]?.addEventListener("ended", stop);
    if (o.card) { const watch = setInterval(() => { if (!o.card.isConnected) { clearInterval(watch); stop(); toast("Câu hỏi đã đổi/đóng nên dừng ghi."); } }, 700); rec.addEventListener("stop", () => { clearInterval(watch); cropObs?.disconnect(); }); } // người dùng bấm "Ngừng chia sẻ" của trình duyệt
    REC = { rec, stop }; rec.start(1000); toast(hasV ? "Bắt đầu quay màn hình." : "Bắt đầu ghi âm.");
  }
  /* ghi riêng 1 câu: ghép ảnh đề + bảng nháp vào 1 canvas rồi quay canvas đó (chạy cả trên điện thoại, không cần chia sẻ màn hình) */
  const loadH2I = () => window.htmlToImage ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "vendor/html-to-image.js"; sc.onload = res; sc.onerror = () => rej(Error("Không tải được bộ chụp đề.")); document.head.append(sc); });
  // MathJax dùng chung bộ glyph (<use href="#…">) ở chỗ khác trong trang: chép glyph vào từng công thức để ảnh chụp không mất chữ
  function inlineMjx(root) {
    root.querySelectorAll("mjx-container svg").forEach(svg => {
      if (svg.dataset.ld) return; const ids = new Set();
      svg.querySelectorAll("use").forEach(u => { const h = u.getAttribute("href") || u.getAttribute("xlink:href"); if (h && h[0] === "#") ids.add(h.slice(1)); });
      if (!ids.size) return; const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      ids.forEach(id => { const g = document.getElementById(id); if (g) defs.append(g.cloneNode(true)); });
      svg.prepend(defs); svg.dataset.ld = "1";
    });
  }
  const BRAND = "Lớp Học Thầy Minh  ·  Zalo 0946 111 107";
  // cắt bỏ vùng trắng bên phải ảnh chụp (giữ tối thiểu minW), để phần tràn của công thức không bị mất
  function trimRight(im, minW) {
    try {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let right = Math.min(minW, c.width);
      for (let x = c.width - 1; x >= minW; x -= 2) { let ink = false;
        for (let y = 0; y < c.height; y += 2) { const i = (y * c.width + x) * 4; if (d[i + 3] > 20 && (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235)) { ink = true; break; } }
        if (ink) { right = Math.min(c.width, x + 16); break; } }
      const o = document.createElement("canvas"); o.width = right; o.height = c.height; o.getContext("2d").drawImage(c, 0, 0); return o;
    } catch { return im; }
  }
  /* ===== STUDIO "Ghi câu này" — studio bài giảng: thấy gì trên màn hình thì video ghi đúng như vậy =====
     Sân khấu (khung đúng tỉ lệ video) gồm: dải thương hiệu · vùng ĐỀ BÀI · vùng BẢNG GIẢNG – DỰNG HÌNH (+ camera).
     Mỗi khung hình (30 hình/giây) được ghép lại từ từng lớp: thương hiệu, đề (ảnh chụp sắc nét), nền giấy, nét bút,
     thước thẳng/thước đo độ/hình chèn, thanh công cụ đang dùng, máy tính bỏ túi, camera — nên ghi được cả quá trình. */
  const ARS = { auto: { t: "Theo màn hình", i: "▣" }, h: { t: "Ngang 16:9", i: "▭", w: 1920, h: 1080 }, v: { t: "Dọc 9:16", i: "▯", w: 1080, h: 1920 }, s: { t: "Vuông 1:1", i: "□", w: 1080, h: 1080 } };
  const ST_BRAND = "Lớp học Thầy Minh Zalo 0946111107";
  const stPref = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem("lhm-st-" + k)); localStorage.setItem("lhm-st-" + k, JSON.stringify(v)); } catch {} return null; };
  const svgCache = new Map();
  // SVG trên màn hình (thân thước, thước đo độ) → ảnh để vẽ vào video
  const svgImg = svg => {
    const key = svg.outerHTML; let im = svgCache.get(key); if (im) return im.complete && im.naturalWidth ? im : null;
    if (svgCache.size > 40) svgCache.clear();
    const c = svg.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.removeAttribute("style");
    im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(c.outerHTML); svgCache.set(key, im); return null;
  };
  const cssT = (g, el, cs) => { const t = cs.transform; if (!t || t === "none") return; const [ox, oy] = cs.transformOrigin.split(" ").map(parseFloat); const m = new DOMMatrix(t); g.translate(ox, oy); g.transform(m.a, m.b, m.c, m.d, m.e, m.f); g.translate(-ox, -oy); };
  // các lớp nằm trên bảng vẽ (cùng hệ toạ độ với nét bút): thước, thước đo độ, hình đang chèn
  function drawOverlays(g, vw, cv) {
    for (const el of vw.children) {
      if (el === cv || el.hidden) continue; const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") continue;
      g.save(); g.translate(el.offsetLeft, el.offsetTop); cssT(g, el, cs);
      if (el.classList.contains("dTool")) for (const s of el.querySelectorAll(":scope > svg")) { const im = svgImg(s), sc = getComputedStyle(s); if (im) g.drawImage(im, parseFloat(sc.left) || 0, parseFloat(sc.top) || 0, s.width.baseVal.value, s.height.baseVal.value); }
      if (el.classList.contains("dImg")) { const rot = el.querySelector(".dImgRot"), src = el.querySelector(".dImgC"); if (rot) cssT(g, rot, getComputedStyle(rot)); if (src) try { g.drawImage(src, 0, 0, el.clientWidth, el.clientHeight); } catch {} }
      g.restore();
    }
  }
  let STUDIO = null;
  async function startCardRec(o) { return openStudio(o.card, { mic: o.mic }); }
  async function openStudio(card, o = {}) {
    if (STUDIO || REC) { toast("Đang mở giao diện ghi hình."); return; }
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast("Trình duyệt này chưa ghi video được. Hãy cập nhật iOS/iPadOS hoặc dùng Chrome, Edge, Safari bản mới."); return; }
    try { await loadH2I(); } catch (e) { toast(e.message); return; }
    const openedDraft = !card.querySelector(".draft");
    if (openedDraft) toggleDraft(card);
    const box = card.querySelector(".draft"), cv = box.querySelector("canvas"), pane = cv.closest(".dPane"), vwEl = cv.parentElement;
    box.querySelector('[data-t="ve"]')?.click();
    if (box.classList.contains("big")) { box.classList.remove("big"); document.body.classList.remove("draftBig"); }
    focusDraft(card, box); card.classList.remove("split"); document.body.classList.remove("splitOn");
    const top = card.querySelector(":scope > .qTop");
    card.classList.add("studio"); card.dataset.rec = "1"; document.body.classList.add("studioOn");
    const TOUCH = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1, FPS = 30; // 30 hình/giây chia đều cho màn 60Hz/120Hz (24 hình/giây làm video giật, lắc)
    const S = STUDIO = { card, ar: stPref("ar") || "auto", q: stPref("q") || (TOUCH || (navigator.hardwareConcurrency || 8) <= 4 ? 720 : 1080), mic: o.mic ?? (stPref("mic") ?? true), cam: false, qz: stPref("qz") || 1, step: -1, state: "setup", lock: 0 };
    let wentFull = false; try { if (!fsEl() && document.documentElement.requestFullscreen) { await document.documentElement.requestFullscreen({ navigationUI: "hide" }); wentFull = true; } } catch {}
    // các phần cố định của sân khấu
    const mk = (cls, html) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; card.append(d); return d; };
    const brand = mk("stBrand", `<span><b>Lớp học Thầy Minh</b> <span>Zalo 0946111107</span></span><i class="stClock" hidden></i>`);
    const div = mk("stDiv", "<i></i>"); div.title = "Kéo để đổi kích thước vùng đề / vùng giảng";
    const camV = document.createElement("video"); camV.className = "stCam"; camV.muted = true; camV.playsInline = true; camV.setAttribute("playsinline", ""); camV.hidden = true; card.append(camV);
    // ---- camera: khung tròn, kéo để dời
    let camS = null, camPos = stPref("campos") || { x: .97, y: .95 };
    const placeCam = () => { const cr = card.getBoundingClientRect(), d = Math.round(Math.min(cr.width, cr.height) * .22); camV.style.width = camV.style.height = d + "px";
      camV.style.left = Math.round((cr.width - d) * Math.min(1, Math.max(0, camPos.x))) + "px"; camV.style.top = Math.round((cr.height - d) * Math.min(1, Math.max(0, camPos.y))) + "px"; };
    const dragOn = (el, mv, done) => el.addEventListener("pointerdown", e => { e.preventDefault(); el.setPointerCapture(e.pointerId); const st = mv(e, true);
      const m = ev => mv(ev, false, st), u = () => { el.removeEventListener("pointermove", m); el.removeEventListener("pointerup", u); el.removeEventListener("pointercancel", u); done?.(); };
      el.addEventListener("pointermove", m); el.addEventListener("pointerup", u); el.addEventListener("pointercancel", u); });
    dragOn(camV, (e, first, st) => { const cr = card.getBoundingClientRect(), r = camV.getBoundingClientRect(); if (first) return { dx: e.clientX - r.left, dy: e.clientY - r.top };
      camPos = { x: (e.clientX - st.dx - cr.left) / Math.max(1, cr.width - r.width), y: (e.clientY - st.dy - cr.top) / Math.max(1, cr.height - r.height) }; placeCam(); }, () => stPref("campos", camPos));
    const setCam = async on => {
      if (on && !camS) {
        try { camS = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } }, audio: false }); }
        catch (e) { toast(e.name === "NotAllowedError" ? "Chưa cho phép dùng camera." : "Không mở được camera."); camS = null; }
        if (camS) { camV.srcObject = camS; camV.play().catch(() => {}); }
      }
      if (!on && camS) { camS.getTracks().forEach(t => t.stop()); camS = null; camV.srcObject = null; }
      S.cam = !!camS; camV.hidden = !S.cam; placeCam(); paintBar();
    };
    // ---- đường chia 2 vùng (kéo được)
    const spKey = () => "sp-" + card.dataset.lay, spGet = () => stPref(spKey()) || (card.dataset.lay === "h" ? .4 : .42);
    const placeDiv = () => { const cr = card.getBoundingClientRect(), r = top.getBoundingClientRect();
      if (card.dataset.lay === "h") Object.assign(div.style, { left: (r.right - cr.left - 9) + "px", top: (r.top - cr.top) + "px", width: "18px", height: r.height + (cr.bottom - r.bottom) + "px" });
      else Object.assign(div.style, { left: "0px", top: (r.bottom - cr.top - 9) + "px", width: cr.width + "px", height: "18px" }); };
    dragOn(div, (e, first) => { if (first) { div.classList.add("on"); return {}; } const cr = card.getBoundingClientRect(), b = brand.getBoundingClientRect();
      const sp = card.dataset.lay === "h" ? (e.clientX - cr.left) / cr.width : (e.clientY - b.bottom) / (cr.bottom - b.bottom);
      card.style.setProperty("--sp", Math.min(.72, Math.max(.22, sp))); placeDiv(); }, () => { div.classList.remove("on"); stPref(spKey(), +card.style.getPropertyValue("--sp")); box._fit?.(); reSnap(); });
    // ---- sân khấu: đúng tỉ lệ đã chọn, tận dụng tối đa màn hình; bố cục ngang (trái/phải) hay dọc (trên/dưới)
    const aspect = () => S.lock || (S.ar === "auto" ? innerWidth / (visualViewport?.height || innerHeight) : ARS[S.ar].w / ARS[S.ar].h);
    const size = () => {
      if (STUDIO !== S) return;
      const vw = innerWidth, vh = visualViewport?.height || innerHeight, a = aspect();
      let w = vw, h = vw / a; if (h > vh) { h = vh; w = vh * a; }
      w = Math.floor(w); h = Math.floor(h);
      Object.assign(card.style, { left: Math.floor((vw - w) / 2) + "px", top: Math.floor((vh - h) / 2) + "px", width: w + "px", height: h + "px" });
      const NT = card.classList.contains("noteCard"); card.dataset.lay = !NT && w / h >= 1.15 ? "h" : "v"; card.style.setProperty("--sp", NT ? .1 : spGet()); card.style.setProperty("--qz", S.qz);
      const qb = Math.max(14, Math.min(24, Math.min(w, h) / (card.dataset.lay === "h" ? 34 : 28)));
      card.style.setProperty("--qb", qb + "px"); card.style.setProperty("--bf", Math.max(11, Math.min(qb * 1.1, (w - 130) / 19)) + "px");
      requestAnimationFrame(() => { box._fit?.(); placeCam(); placeDiv(); reSnap(); snapUi(); dirty(); });
    };
    // ---- ảnh chụp sắc nét phần đề (chụp lại khi chọn đáp án, đổi cỡ chữ, chuyển ý, xoay máy)
    let qN = 0, qImg = null, qPR = 2, snapT = null, snapping = false, again = false;
    const outW = () => S.W || (ARS[S.ar].w || 1920) * S.q / 1080;
    const snap = async () => {
      if (snapping) { again = true; return; } snapping = true; let qno = null, qnoT = "", back = [];
      try {
        const el = top; inlineMjx(el);
        const cw = el.clientWidth, cr = card.getBoundingClientRect(); if (!cw) return;
        qPR = Math.min(3, Math.max(1.5, outW() / Math.max(cr.width, 1)));
        qno = el.querySelector(".qh .qno"); qnoT = qno?.textContent; if (qno) qno.textContent = "Câu";
        const imgs = [...el.querySelectorAll("img")]; imgs.forEach(m => { m.loading = "eager"; });
        await Promise.all(imgs.map(m => m.complete && m.naturalWidth ? (m.decode ? m.decode().catch(() => {}) : 0) : new Promise(r => { m.addEventListener("load", r, { once: true }); m.addEventListener("error", r, { once: true }); setTimeout(r, 4000); })));
        // hình SVG (bảng số liệu, TikZ) → PNG tạm thời: Safari/iPad mới chụp được
        for (const m of imgs) { try { if (!m.naturalWidth || m.src.startsWith("data:image/png")) continue;
          const kk = Math.min(3, 1600 / Math.max(m.naturalWidth, m.naturalHeight, 1)) || 1, c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(m.naturalWidth * kk)); c.height = Math.max(1, Math.round(m.naturalHeight * kk));
          const gx = c.getContext("2d"); gx.fillStyle = "#fff"; gx.fillRect(0, 0, c.width, c.height); gx.drawImage(m, 0, 0, c.width, c.height);
          const r = m.getBoundingClientRect(); back.push([m, m.src, m.style.width, m.style.height]); m.style.width = r.width + "px"; m.style.height = r.height + "px"; m.src = c.toDataURL("image/png");
          if (m.decode) await m.decode().catch(() => {}); } catch {} }
        const cs = getComputedStyle(el);
        const opt = { width: cw + 240, height: el.scrollHeight, pixelRatio: qPR, backgroundColor: "#fff",
          filter: n => !(n.classList && (["draft", "solution", "qa"].some(c => n.classList.contains(c)) || (n.tagName === "BUTTON" && n.closest(".qh")))),
          style: { display: "block", width: cw + "px", height: el.scrollHeight + "px", maxHeight: "none", overflow: "visible", position: "static", inset: "auto", margin: "0", border: "0", padding: cs.padding, fontSize: cs.fontSize } };
        if (imgs.length && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent)) { try { await htmlToImage.toPng(el, opt); } catch {} }
        const url = await htmlToImage.toPng(el, opt);
        const im = new Image(); await new Promise(r => { im.onload = r; im.onerror = r; im.src = url; });
        if (im.width) { qImg = trimRight(im, Math.round(cw * qPR)); qN++; }
      } catch (e) { console.warn(e); }
      finally { for (const [m, src, w0, h0] of back) { m.src = src; m.style.width = w0; m.style.height = h0; } if (qno) qno.textContent = qnoT; snapping = false; if (again) { again = false; reSnap(); } }
    };
    const reSnap = () => { clearTimeout(snapT); snapT = setTimeout(snap, 250); };
    // thanh công cụ dựng hình đang dùng + máy tính bỏ túi: chụp lại khi có thao tác
    const UI = new Map(); let uiT = null;
    const shot = async el => { if (!el?.isConnected || !el.offsetWidth) { UI.delete(el); return; }
      try { const url = await htmlToImage.toPng(el, { width: el.offsetWidth, height: el.offsetHeight, style: { margin: "0" }, pixelRatio: Math.min(3, Math.max(1.5, outW() / card.getBoundingClientRect().width)), filter: n => !(n.classList && n.classList.contains("dMenu") && n.hidden) });
        const im = new Image(); await new Promise(r => { im.onload = r; im.onerror = r; im.src = url; }); if (im.width) UI.set(el, im); } catch {} };
    const uiEls = () => [box.querySelector(".dTabs"), pane.querySelector(".dRail"), document.querySelector(".dCalc")].filter(Boolean);
    const snapUi = () => { clearTimeout(uiT); uiT = setTimeout(() => { for (const k of UI.keys()) if (!k.isConnected) UI.delete(k); uiEls().forEach(shot); }, 120); };
    const mo = new MutationObserver(ms => { let q = false, u = false; for (const m of ms) { const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!t || t.closest(".qno")) continue; /* snap() tự đổi số câu rồi trả lại: bỏ qua, không thì tự chụp lại mãi */ if (top.contains(t)) q = true; else u = true; } if (q) reSnap(); if (u) snapUi(); });
    mo.observe(top, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true, characterData: true });
    mo.observe(box.querySelector(".dTabs"), { subtree: true, attributes: true, attributeFilter: ["class", "value"], childList: true, characterData: true });
    mo.observe(pane, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    mo.observe(document.body, { childList: true });
    const calcObs = new MutationObserver(snapUi); let calcEl = null;
    const watchCalc = setInterval(() => { const c = document.querySelector(".dCalc"); if (c !== calcEl) { calcObs.disconnect(); calcEl = c; if (c) { calcObs.observe(c, { subtree: true, childList: true, characterData: true, attributes: true }); snapUi(); } } }, 400);
    top.addEventListener("input", reSnap, true); box.addEventListener("change", snapUi, true);
    // ---- trình bày lần lượt từng ý (Đ/S) / từng phương án
    const items = () => [...top.querySelectorAll(".tf .tfrow, .opts .opt")];
    const setStep = i => { const it = items(); S.step = i < 0 || i >= it.length ? -1 : i; it.forEach((x, j) => x.classList.toggle("hlStep", j === S.step)); card.classList.toggle("stepping", S.step >= 0);
      if (S.step >= 0) it[S.step].scrollIntoView({ block: "nearest", behavior: "smooth" }); paintBar(); reSnap(); };
    // ---- ghép 1 khung hình video từ các lớp
    // Nhẹ cho iPad: vị trí các vùng đo lại tối đa 4 lần/giây; lớp tĩnh (thương hiệu, đề, nền giấy) vẽ sẵn 1 lần, chỉ vẽ lại khi đổi.
    let out = null, g = null, base = null, bg = null, paper = null, pg2 = null, baseKey = "", paperKey = "", RC = null, rcT = 0;
    const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const fitText = (t, maxW, fs, wt, c = g) => { c.font = `${wt} ${fs}px ${FONT}`; while (c.measureText(t).width > maxW && fs > 8) { fs--; c.font = `${wt} ${fs}px ${FONT}`; } return fs; };
    const dirty = () => { rcT = 0; };
    const measure = () => {
      const now = performance.now(); if (RC && now - rcT < 250) return RC; rcT = now;
      const cr = card.getBoundingClientRect(), k = out.width / Math.max(1, cr.width);
      const R = el => { const r = el.getBoundingClientRect(); return { x: (r.left - cr.left) * k, y: (r.top - cr.top) * k, w: r.width * k, h: r.height * k }; };
      RC = { k, cr, top: R(top), box: R(box), pane: pane.hidden ? null : R(pane), brand: R(brand), cam: S.cam && !camV.hidden ? R(camV) : null,
        ui: [...UI].filter(([el]) => el.isConnected && el.offsetWidth).map(([el, im]) => [R(el), im]),
        ang: [...pane.querySelectorAll(".dAng")].filter(a => !a.hidden && a.offsetWidth).map(a => [R(a), a.textContent]),
        note: box.querySelector('[data-p="note"]:not([hidden]) textarea'), pw: pane.clientWidth, ph: pane.clientHeight, lay: card.dataset.lay };
      if (RC.note) RC.noteR = R(RC.note);
      return RC;
    };
    const drawBase = (c) => {
      const W = base.width, H = base.height, k = c.k, tr = c.top, b = c.brand;
      bg.fillStyle = "#fff"; bg.fillRect(0, 0, W, H);
      if (qImg && qImg.width) {
        const kq = Math.min(k / qPR, tr.w / qImg.width), visH = tr.h / kq, maxS = Math.max(0, qImg.height - visH);
        const sr = top.scrollHeight > top.clientHeight ? top.scrollTop / (top.scrollHeight - top.clientHeight) : 0, sy = Math.min(maxS, sr * maxS), hh = Math.min(visH, qImg.height - sy);
        bg.save(); bg.beginPath(); bg.rect(tr.x, tr.y, tr.w, tr.h); bg.clip(); bg.drawImage(qImg, 0, sy, qImg.width, hh, tr.x, tr.y, qImg.width * kq, hh * kq); bg.restore();
        if (maxS > 2) { const bh = Math.max(30, tr.h * visH / qImg.height), by = tr.y + (tr.h - bh) * (sy / maxS); bg.fillStyle = "#1f63b055"; bg.fillRect(tr.x + tr.w - 5 * k, by, 3 * k, bh); }
      }
      const br = c.box; bg.fillStyle = "#fffef8"; bg.fillRect(br.x, br.y, br.w, br.h);
      bg.fillStyle = "#9fc0e6"; if (c.lay === "h") bg.fillRect(br.x - 2 * k, tr.y, 2 * k, H); else bg.fillRect(0, br.y - 2 * k, W, 2 * k);
      const gr = bg.createLinearGradient(0, b.y, 0, b.y + b.h); gr.addColorStop(0, "#1a3a66"); gr.addColorStop(1, "#0f2647");
      bg.fillStyle = gr; bg.fillRect(b.x, b.y, b.w, b.h); bg.fillStyle = "#f5b301"; bg.fillRect(b.x, b.y + b.h - 3 * k, b.w, 3 * k);
      bg.font = `700 ${Math.round(b.h * .32)}px ui-monospace, monospace`; const tw = bg.measureText("00:00").width + 16 * k;
      const fs = fitText(ST_BRAND, b.w - 2 * tw - 16 * k, Math.round(b.h * .5), 800, bg);
      bg.textAlign = "center"; bg.textBaseline = "middle"; bg.fillStyle = "#fff"; bg.font = `800 ${fs}px ${FONT}`; bg.fillText(ST_BRAND, b.x + b.w / 2, b.y + b.h / 2); bg.textAlign = "start";
    };
    const frame = () => {
      const W = out.width, H = out.height, c = measure(), k = c.k; if (!c.cr.width) return;
      // 1. lớp tĩnh: thương hiệu + đề + khung bảng giảng (vẽ lại chỉ khi đổi)
      const bk = [qImg?.width, qImg?.height, qN, top.scrollTop, c.top.x, c.top.y, c.top.w, c.top.h, c.box.x, c.box.y, c.box.w, c.brand.h, c.lay].join();
      if (bk !== baseKey) { baseKey = bk; drawBase(c); }
      g.drawImage(base, 0, 0);
      // 2. bảng giảng: nền giấy (vẽ sẵn) + nét bút + thước/thước đo độ/hình chèn
      if (cv.width && cv.height && c.pane) {
        const pr = c.pane, zv = box._zv ? box._zv() : { s: 1, x: 0, y: 0 }, kind = pane.dataset.bg || "";
        if (kind) {
          const pk = [kind, zv.s, zv.x, zv.y, Math.round(pr.w), Math.round(pr.h)].join();
          if (pk !== paperKey) { paperKey = pk; if (!paper) { paper = document.createElement("canvas"); pg2 = paper.getContext("2d"); }
            paper.width = Math.max(1, Math.round(pr.w)); paper.height = Math.max(1, Math.round(pr.h)); pg2.setTransform(k, 0, 0, k, 0, 0);
            drawPaper(pg2, kind, c.pw, c.ph, zv.s, zv.x, zv.y, cv.clientWidth, cv.clientHeight); }
          g.drawImage(paper, pr.x, pr.y);
        }
        g.save(); g.beginPath(); g.rect(pr.x, pr.y, pr.w, pr.h); g.clip(); g.translate(pr.x, pr.y); g.scale(k, k);
        g.translate(zv.x, zv.y); g.scale(zv.s, zv.s); g.drawImage(cv, 0, 0, cv.clientWidth, cv.clientHeight); if (vwEl.children.length > 1) drawOverlays(g, vwEl, cv); g.restore();
        for (const [r, t] of c.ang) { g.fillStyle = "#16355bdd"; g.fillRect(r.x, r.y, r.w, r.h); g.fillStyle = "#fff"; g.textBaseline = "middle"; fitText(t, r.w - 8 * k, Math.round(r.h * .6), 700); g.fillText(t, r.x + 4 * k, r.y + r.h / 2); }
      } else if (c.note) { const r = c.noteR; g.fillStyle = "#1b2a3a"; g.textBaseline = "top"; const fs = Math.round(18 * k); g.font = `${fs}px ${FONT}`; c.note.value.split("\n").forEach((l, i) => g.fillText(l, r.x + 8 * k, r.y + 8 * k + i * fs * 1.35)); }
      // 3. công cụ đang dùng (thanh công cụ, thanh dựng hình, máy tính bỏ túi)
      for (const [r, im] of c.ui) { if (r.x > W || r.y > H || r.x + r.w < 0 || r.y + r.h < 0) continue; g.drawImage(im, r.x, r.y, r.w, r.h); }
      // 4. camera (khung tròn, lật gương)
      if (c.cam && camV.videoWidth) {
        const q = c.cam, vw2 = camV.videoWidth, vh2 = camV.videoHeight, sq = Math.min(vw2, vh2);
        g.save(); g.beginPath(); g.arc(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, 0, 7); g.closePath(); g.clip();
        g.translate(q.x + q.w, q.y); g.scale(-1, 1); g.drawImage(camV, (vw2 - sq) / 2, (vh2 - sq) / 2, sq, sq, 0, 0, q.w, q.h); g.restore();
        g.strokeStyle = "#fff"; g.lineWidth = 3 * k; g.beginPath(); g.arc(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, 0, 7); g.stroke();
      }
      // 5. đồng hồ trên dải thương hiệu
      const b = c.brand; g.textAlign = "right"; g.textBaseline = "middle"; g.font = `700 ${Math.round(b.h * .32)}px ui-monospace, monospace`; g.fillStyle = "#cfe0f5";
      g.fillText(fmtT(Math.round(elapsed() / 1000)), b.x + b.w - 12 * k, b.y + b.h / 2); g.textAlign = "start";
    };
    // ---- thanh điều khiển gọn (nằm ngoài sân khấu, không vào video, tự thu gọn khi đang ghi)
    const bar = document.createElement("div"); bar.className = "stBar"; document.body.append(bar);
    let rec = null, chunks = [], micS = null, vt = null, alive = false, tPrev = 0, acc = 0, t0 = 0, clock = null, hideT = null, more = false;
    const elapsed = () => acc + (rec && rec.state === "recording" ? Date.now() - t0 : 0);
    const AR_ORDER = ["auto", "h", "v", "s"], AR_SHORT = { auto: "Màn hình", h: "16:9", v: "9:16", s: "1:1" };
    function paintBar() {
      if (STUDIO !== S) return;
      const recOn = S.state !== "setup", paused = rec?.state === "paused", nIt = items().length;
      const stepTxt = S.step < 0 ? "Ý ▶" : (top.querySelector(".tf") ? String.fromCharCode(97 + S.step) : "ABCD"[S.step] || S.step + 1) + " ▶";
      const B = (k, ic, t, cls = "") => `<button type="button" data-k="${k}" class="stB ${cls}" title="${t}">${ic}</button>`;
      bar.innerHTML = recOn
        ? `<span class="stTime"><i class="recDot${paused ? " p" : ""}"></i><b>${fmtT(Math.round(elapsed() / 1000))}</b></span>`
          + B("pause", paused ? "▶" : "⏸", paused ? "Tiếp tục" : "Tạm dừng") + B("stop", "⏹ Xong", "Kết thúc ghi", "red")
          + (micS ? B("mic", S.mic ? "🎙" : "🔇", "Bật/tắt micro", S.mic ? "on" : "") : "") + (nIt ? B("next", stepTxt, "Trình bày lần lượt từng ý", S.step >= 0 ? "on" : "") : "")
        : B("ar", `${ARS[S.ar].i} ${AR_SHORT[S.ar]}`, "Đổi tỉ lệ video (bấm để chuyển)", "wide")
          + B("mic", S.mic ? "🎙" : "🔇", "Bật/tắt micro", S.mic ? "on" : "") + B("cam", "📷", "Bật/tắt camera (kéo khung tròn để dời)", S.cam ? "on" : "")
          + B("more", "⚙", "Cỡ chữ đề, độ nét video", more ? "on" : "") + B("go", "● Ghi", "Bắt đầu ghi", "red") + B("exit", "✕", "Thoát, quay lại câu hỏi")
          + (more ? `<span class="stMore">${B("zout", "A−", "Chữ đề nhỏ lại")}${B("zin", "A+", "Chữ đề to lên")}<span class="stSeg">${[720, 1080].map(q => `<button type="button" data-q="${q}" class="${S.q === q ? "on" : ""}">${q}p</button>`).join("")}</span>${nIt ? B("next", stepTxt, "Trình bày lần lượt từng ý", S.step >= 0 ? "on" : "") : ""}</span>` : "");
    }
    const wake = () => { bar.classList.remove("mini"); clearTimeout(hideT); if (S.state === "rec") hideT = setTimeout(() => bar.classList.add("mini"), 3000); };
    bar.addEventListener("pointerdown", wake); bar.addEventListener("pointerenter", wake);
    bar.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b || b.disabled) return; wake();
      if (b.dataset.q) { S.q = +b.dataset.q; stPref("q", S.q); paintBar(); return; }
      const kk = b.dataset.k;
      if (kk === "ar") { S.ar = AR_ORDER[(AR_ORDER.indexOf(S.ar) + 1) % AR_ORDER.length]; stPref("ar", S.ar); size(); paintBar(); toast("Tỉ lệ video: " + ARS[S.ar].t); return; }
      if (kk === "more") { more = !more; paintBar(); return; }
      if (kk === "go") return go();
      if (kk === "stop") return finish();
      if (kk === "pause" && rec) { if (rec.state === "recording") { rec.pause(); acc += Date.now() - t0; } else if (rec.state === "paused") { rec.resume(); t0 = Date.now(); } paintBar(); }
      if (kk === "mic") { S.mic = !S.mic; if (S.state === "setup") stPref("mic", S.mic); micS?.getAudioTracks().forEach(t => t.enabled = S.mic); paintBar(); }
      if (kk === "cam") await setCam(!S.cam);
      if (kk === "zin" || kk === "zout") { S.qz = Math.round(Math.min(1.8, Math.max(.7, S.qz + (kk === "zin" ? .1 : -.1))) * 10) / 10; stPref("qz", S.qz); card.style.setProperty("--qz", S.qz); toast("Cỡ chữ đề: " + Math.round(S.qz * 100) + "%"); reSnap(); }
      if (kk === "next") setStep(S.step + 1 >= items().length ? -1 : S.step + 1);
      if (kk === "exit") { if (S.state === "rec" && !confirm("Đang ghi. Thoát sẽ BỎ bản ghi này?")) return; close(true); }
    });
    // ---- bắt đầu ghi: khoá tỉ lệ, đếm ngược 3-2-1
    async function go() {
      if (S.state !== "setup") return;
      const cr = card.getBoundingClientRect(), a = cr.width / cr.height, def = ARS[S.ar], L = S.q === 720 ? 1280 : 1920, ev = n => Math.round(n / 2) * 2;
      let W, H; if (def.w) { const f = S.q / 1080; W = ev(def.w * f); H = ev(def.h * f); } else if (a >= 1) { W = L; H = ev(L / a); } else { H = L; W = ev(L * a); }
      S.W = W; S.H = H; S.lock = W / H; S.state = "count"; size(); bar.classList.add("busy"); paintBar();
      if (S.mic) { try { micS = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { toast(e.name === "NotAllowedError" ? "Chưa cho phép micro: video sẽ không có tiếng." : "Không mở được micro: video sẽ không có tiếng."); S.mic = false; } }
      await new Promise(r => setTimeout(r, 300)); await snap(); uiEls().forEach(shot);
      const cd = document.createElement("div"); cd.className = "stCount"; document.body.append(cd);
      for (const n of [3, 2, 1]) { if (STUDIO !== S) { cd.remove(); return; } cd.textContent = n; await new Promise(r => setTimeout(r, 800)); }
      cd.remove(); if (STUDIO !== S) return;
      out = document.createElement("canvas"); out.width = W; out.height = H; g = out.getContext("2d", { alpha: false, desynchronized: true });
      base = document.createElement("canvas"); base.width = W; base.height = H; bg = base.getContext("2d", { alpha: false }); baseKey = ""; paperKey = ""; RC = null; frame();
      vt = out.captureStream(FPS).getVideoTracks()[0];
      const stream = new MediaStream([vt, ...(micS ? micS.getAudioTracks() : [])]);
      const mime = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.4D0028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "";
      const bps = Math.round(Math.min(8e6, Math.max(2.5e6, W * H * FPS * .08)));
      try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 128000 } : { videoBitsPerSecond: bps }); }
      catch { try { rec = new MediaRecorder(stream); } catch (e2) { toast("Không tạo được bộ ghi: " + e2.message); S.state = "setup"; S.lock = 0; S.W = 0; bar.classList.remove("busy"); size(); paintBar(); return; } }
      chunks = []; rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
      rec.onstop = () => { const blob = chunks.length ? new Blob(chunks, { type: rec.mimeType || mime || "video/webm" }) : null, keep = S.keep; close(false); if (!keep) return;
        if (!blob) { toast("Bản ghi trống."); return; } showRecResult(blob, true, { again: () => card.isConnected && openStudio(card), info: `${W}×${H} · ${ARS[S.ar].t}` }); };
      alive = true; const IV = 1000 / FPS; const loop = ts => { if (!alive) return; if (ts >= tPrev - 2) { tPrev = Math.max(tPrev + IV, ts + IV / 2); try { frame(); } catch (e) { console.warn(e); } } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      S.tick = setInterval(() => { if (alive && document.hidden) frame(); }, 200);
      S.state = "rec"; acc = 0; t0 = Date.now(); rec.start(1000); bar.classList.remove("busy"); brand.querySelector(".stClock").hidden = false;
      clock = setInterval(() => { const t = fmtT(Math.round(elapsed() / 1000)), b = bar.querySelector(".stTime b"); if (b) b.textContent = t; brand.querySelector(".stClock").textContent = t; }, 500);
      REC = { rec, stop: finish }; paintBar(); wake(); toast("Đang ghi. Thanh điều khiển tự thu gọn, chạm vào để mở lại.");
    }
    function finish() { if (rec && rec.state !== "inactive") { S.keep = true; try { frame(); } catch {} rec.stop(); } else close(false); }
    // ---- rời studio, trả trang về như cũ
    function close(discard) {
      if (STUDIO !== S) return; STUDIO = null;
      if (discard && rec && rec.state !== "inactive") { S.keep = false; rec.onstop = null; try { rec.stop(); } catch {} }
      alive = false; clearInterval(S.tick); clearInterval(clock); clearInterval(watchCalc); clearTimeout(hideT); clearTimeout(snapT); clearTimeout(uiT); mo.disconnect(); calcObs.disconnect();
      top.removeEventListener("input", reSnap, true); box.removeEventListener("change", snapUi, true);
      vt?.stop(); micS?.getTracks().forEach(t => t.stop()); camS?.getTracks().forEach(t => t.stop());
      [camV, brand, div].forEach(x => x.remove()); bar.remove(); document.querySelector(".stCount")?.remove();
      removeEventListener("resize", size); removeEventListener("orientationchange", onRot); visualViewport?.removeEventListener("resize", size); removeEventListener("beforeunload", warn);
      clearInterval(watch); REC = null;
      items().forEach(x => x.classList.remove("hlStep")); card.classList.remove("studio", "stepping");
      ["left", "top", "width", "height", "--qz", "--qb", "--sp", "--bf"].forEach(p => card.style.removeProperty(p));
      delete card.dataset.lay; delete card.dataset.rec; document.body.classList.remove("studioOn");
      if (wentFull && fsEl()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch {} }
      if (openedDraft && card.querySelector(".draft")) toggleDraft(card); else { unfocusDraft(card); card._layout?.(); }
    }
    const warn = e => { if (S.state === "rec") { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", warn);
    const watch = setInterval(() => { if (!card.isConnected || !card.querySelector(".draft")) { if (S.state === "rec") { toast("Câu hỏi đã đóng nên dừng ghi."); finish(); } else close(false); } }, 700);
    const onRot = () => { setTimeout(size, 300); if (S.state !== "setup") toast("Video vẫn giữ đúng tỉ lệ đã chọn khi xoay máy."); };
    addEventListener("resize", size); addEventListener("orientationchange", onRot); visualViewport?.addEventListener("resize", size);
    S.close = close; size(); paintBar(); wake();
    toast("Xem trước bố cục, chọn tỉ lệ video rồi bấm ● Bắt đầu ghi.");
  }
  function showRecResult(blob, hasV, ex = {}) {
    const url = URL.createObjectURL(blob), ext = /mp4/.test(blob.type) ? (hasV ? "mp4" : "m4a") : /ogg/.test(blob.type) ? "ogg" : "webm";
    const now = new Date(), pad = n => String(n).padStart(2, "0");
    const base = `${hasV ? "Lớp Học Thầy Minh" : "Ghi âm"} ${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(now.getHours())}h${pad(now.getMinutes())}`;
    const canShare = !!(navigator.canShare && navigator.share);
    const d = document.createElement("dialog"); d.className = "examDlg";
    d.innerHTML = `<form method="dialog"><h3>✅ Đã ghi xong</h3>
      ${hasV ? `<video controls playsinline src="${url}" class="recPrev"></video>` : `<audio controls src="${url}" style="width:100%"></audio>`}
      <label class="recName">Tên file <span class="row"><input type="text" value="${esc(base)}" maxlength="120" spellcheck="false"><b>.${ext}</b></span></label>
      <p class="muted sm">${ex.info ? esc(ex.info) + " · " : ""}${ext.toUpperCase()} · ${(blob.size / 1048576).toFixed(1)} MB. File chưa được lưu: bấm <b>Tải về</b> hoặc <b>Chia sẻ</b>.</p>
      <div class="row end wrap"><button value="cancel" class="btn">Bỏ bản ghi</button>${ex.again ? '<button type="button" class="btn" data-s="again">🔁 Ghi lại</button>' : ""}
        <button type="button" class="btn" data-s="share">📤 Chia sẻ (Zalo…)</button>
        <a class="btn primary" href="${url}">⬇ Tải về</a></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => { setTimeout(() => URL.revokeObjectURL(url), 60e3); d.remove(); });
    // video dọc/vuông: khung xem lại ôm sát video, không còn 2 dải đen hai bên
    const pv = d.querySelector("video.recPrev");
    pv?.addEventListener("loadedmetadata", () => { if (pv.videoWidth && pv.videoHeight) { pv.style.aspectRatio = pv.videoWidth + " / " + pv.videoHeight; pv.classList.toggle("tall", pv.videoHeight >= pv.videoWidth * .9); } });
    const inp = d.querySelector(".recName input");
    d.querySelector('[data-s="again"]')?.addEventListener("click", () => { if (!confirm("Bỏ bản ghi này và ghi lại?")) return; d.close(); ex.again(); });
    // tên file: giữ chữ có dấu, bỏ kí tự cấm trong tên file
    const fname = () => (inp.value.replace(/[\\/:*?"<>|#%&{}$!'@+`=\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim() || base) + "." + ext;
    const a = d.querySelector("a");
    a.addEventListener("click", () => { a.download = fname(); toast("Đang tải về: " + a.download); });
    d.querySelector('[data-s="share"]').onclick = async () => {
      // loại file phải "trơn" (video/mp4), kèm ";codecs=…" thì Chrome điện thoại từ chối chia sẻ
      const type = (blob.type || (hasV ? "video/mp4" : "audio/mp4")).split(";")[0].trim();
      let file = new File([blob], fname(), { type }), ok = false;
      try { ok = canShare && navigator.canShare({ files: [file] }); } catch {}
      if (!ok && canShare) { const alt = new File([blob], fname(), { type: hasV ? "video/mp4" : "audio/mpeg" }); try { if (navigator.canShare({ files: [alt] })) { file = alt; ok = true; } } catch {} }
      if (ok) {
        try { await navigator.share({ files: [file], title: fname(), text: "Lớp Học Thầy Minh · Zalo 0946 111 107" }); }
        catch (e) { if (e.name !== "AbortError") toast("Không chia sẻ được: " + e.message); }
      } else {
        // máy không chia sẻ file trực tiếp (thường là máy tính): tải về rồi mở Zalo để gửi
        a.download = fname(); a.click();
        toast("Máy này không chia sẻ trực tiếp được. Đã tải file về, mở Zalo để gửi file.");
        setTimeout(() => window.open("https://chat.zalo.me/", "_blank", "noopener"), 800);
      }
    };
  }
  document.addEventListener("click", e => { const q = e.target.closest?.(".recQ"); if (q) { e.preventDefault(); openRecorder(q.closest(".q")); return; } if (e.target.closest?.("button[data-rec]")) openRecorder(); });

  // ADMIN: gán mức độ cả đề (AI gợi ý + sửa tay), lưu dòng "% Mức: XX" vào từng câu
  const withLevel = (old, lv) => { // ghi dòng "% Mức:" vào nguồn của câu
    if (/%[ \t]*Mức:[ \t]*\S*/.test(old)) return lv ? old.replace(/%[ \t]*Mức:[ \t]*\S*/, "% Mức: " + lv) : old.replace(/\n?[ \t]*%[ \t]*Mức:[ \t]*\S*[ \t]*/, "");
    if (!lv) return old; const nl = old.indexOf("\n"); return nl < 0 ? old + "\n% Mức: " + lv : old.slice(0, nl + 1) + "% Mức: " + lv + "\n" + old.slice(nl + 1);
  };
  /* ---------- ADMIN: tổng hợp sao của học sinh, AI đề xuất đổi mức độ hoặc viết lại ---------- */
  async function rateDialog(f, doc) {
    const LVS = ["NB", "TH", "VD", "VDC"], MIN = 5, d = document.createElement("dialog"); d.className = "examDlg lvDlg ppDlg rtDlg";
    d.innerHTML = `<form method="dialog"><h3>⭐ Học sinh đánh giá – ${esc(f.title || "")}</h3><div class="rtBody"><p class="muted">Đang tải…</p></div>
      <p class="sm rtSt" role="status"></p><div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn rtAI" disabled>🤖 AI đề xuất</button><button type="button" class="btn primary rtSave" disabled>💾 Lưu mức độ</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const $r = x => d.querySelector(x), st = $r(".rtSt"), body = $r(".rtBody"); let it, top = [];
    try { if (!RATE_API) throw Error("Chưa có máy chủ gom sao."); [it, top] = await Promise.all([rateGet("/file?f=" + f.id).then(x => x.items || {}), rateGet("/top").then(x => x.files || []).catch(() => [])]); }
    catch (e) { body.innerHTML = `<p class="err">${esc(e.name === "AbortError" ? "Máy chủ gom sao không trả lời." : e.message || "Không nối được máy chủ gom sao.")}</p>`; return; }
    const plain = t => String(t || "").replace(/\s+/g, " ").trim(), rows = doc.qs.filter(q => q.span).map(q => ({ q, x: rateInfo(it[rateKey(q)]) })).filter(r => r.x);
    const need = r => r.x.n >= MIN && (r.x.avg <= 2.5 || r.x.hard * 2 >= r.x.n || r.x.easy * 2 >= r.x.n); // đủ lượt và lệch rõ mới coi là cần xem
    rows.sort((a, b) => need(b) - need(a) || a.x.avg - b.x.avg);
    const others = top.filter(x => x.f !== f.id && x.flag && S.byId.get(x.f)).slice(0, 12);
    body.innerHTML = (rows.length ? `<p class="muted sm">${rows.length} câu đã có học sinh chấm. Câu tô vàng cần xem lại: từ ${MIN} lượt trở lên và ít sao, hoặc từ nửa số bạn thấy quá khó hay quá dễ.</p>
      <div class="lvWrap"><table class="pickT lvT"><tr><th>Câu</th><th>Nội dung</th><th>Sao</th><th>Dễ / vừa / khó</th><th>Đúng</th><th>Mức độ</th><th></th></tr>${rows.map(r => `<tr data-no="${r.q.no}"${need(r) ? ' class="need"' : ""}><td>${r.q.dno || r.q.no}</td><td class="lvTx" title="${esc(plain(r.q.stem).slice(0, 400))}">${esc(plain(r.q.stem).slice(0, 80))}</td><td class="rtC"><b>${soVN(Math.round(r.x.avg * 10) / 10)}</b> <small>(${r.x.n})</small>${r.x.hot ? " 🔥" : ""}</td><td class="rtC">${r.x.easy} / ${r.x.fit} / ${r.x.hard}</td><td class="rtC">${r.x.pct == null ? "—" : r.x.pct + "%"}</td>
        <td><select data-no="${r.q.no}"><option value="">—</option>${LVS.map(l => `<option value="${l}"${r.q.level === l ? " selected" : ""}>${LEVEL_NAME[l]}</option>`).join("")}</select><div class="lvWhy muted"></div></td><td><button type="button" class="btn sm" data-rw="${r.q.no}">✨ Viết lại</button></td></tr>`).join("")}</table></div>` : '<p class="muted">Bài này chưa có học sinh nào chấm sao. Phần chấm hiện dưới mỗi câu sau khi các em bấm Kiểm tra.</p>')
      + (others.length ? `<h4>Bài khác có câu cần xem</h4><ul class="rtO">${others.map(x => { const g = S.byId.get(x.f); return `<li><a href="#/f/${x.f}">${esc(g.kind === "exam" ? g.title : lessonName(g.lesson || g.chapter) + " – " + g.title)}</a> <small class="muted">${x.flag} câu · ${x.n} lượt</small></li>`; }).join("")}</ul>` : "");
    for (const a of d.querySelectorAll(".rtO a")) a.addEventListener("click", () => d.close());
    const byNo = new Map(rows.map(r => [String(r.q.no), r])), sels = () => [...d.querySelectorAll("select[data-no]")], chg = () => sels().filter(s => (byNo.get(s.dataset.no).q.level || "") !== s.value);
    const paint = () => { const c = chg(); sels().forEach(s => s.classList.toggle("chg", c.includes(s))); $r(".rtSave").disabled = !c.length; $r(".rtSave").textContent = c.length ? `💾 Lưu ${c.length} mức độ` : "💾 Lưu mức độ"; };
    body.onchange = paint; body.onclick = e => { const b = e.target.closest("[data-rw]"); if (b) { d.close(); rewriteDialog(f, doc, b.dataset.rw); } };
    const cand = rows.filter(need).slice(0, 20); $r(".rtAI").disabled = !cand.length; if (rows.length && !cand.length) st.textContent = `Chưa có câu nào đủ ${MIN} lượt chấm và lệch rõ để AI đề xuất.`;
    $r(".rtAI").onclick = async () => {
      const b = $r(".rtAI"); b.disabled = true; st.textContent = `⏳ AI đang xem ${cand.length} câu…`;
      try {
        await loadAdminJs(); await loadAskJs(); const cut = (t, n) => { t = plain(LX.stripComments(String(t || "")).replace(/\\True\s*/g, "")); return t.length > n ? t.slice(0, n) + "…" : t; };
        const sys = `Bạn là giáo viên ${f.subject} ${f.grade} (chương trình Việt Nam 2018), xem lại câu hỏi theo đánh giá của học sinh.
Mức độ: NB nhớ, áp dụng 1 bước; TH hiểu, 1–2 bước; VD nhiều bước, kết hợp kiến thức; VDC tình huống mới, lập luận phức tạp.
Đánh giá của học sinh chỉ là tín hiệu: quyết định theo chính nội dung câu và lời giải. Học sinh kêu khó không tự động có nghĩa là mức cao hơn. Nếu mức đang ghi đã đúng thì giữ.
Mỗi câu chọn một việc: "giu" (giữ nguyên), "muc" (đổi mức độ, chỉ lên hoặc xuống 1 bậc), "sua" (đề khó hiểu, nhàm hoặc lời giải sơ sài, nên viết lại).
Chỉ trả về một mảng JSON: [{"no": số câu, "act": "giu|muc|sua", "level": "NB|TH|VD|VDC", "why": "lí do ngắn, tối đa 15 chữ"}]

` + cand.map(({ q, x }) => `### Câu ${q.no} (${TYPE_NAME[q.type]}) – mức đang ghi: ${q.level || "chưa có"}\nHọc sinh: ${x.n} lượt, trung bình ${x.avg.toFixed(1)} sao; dễ quá ${x.easy}, vừa ${x.fit}, khó quá ${x.hard}${x.pct == null ? "" : `; làm đúng ${x.pct}%`}\nĐề: ${cut(q.stem, 350)}${q.options?.length ? "\nPhương án/ý: " + q.options.map(o => cut(o.text, 60)).join(" | ") : ""}\nLời giải: ${cut(q.solution, 200) || "chưa có"}`).join("\n\n").slice(0, 12000);
        const out = await window.LHMAsk.ask(sys, [{ role: "user", text: `Xem ${cand.length} câu trên, trả về mảng JSON.` }], true); if (out == null) throw Error("Chưa có đường gọi AI. Thầy thêm khóa Gemini trong ⚙ Cài đặt.");
        let arr; try { const o = JSON.parse((/\[[\s\S]*\]/.exec(out) || [out])[0]); arr = Array.isArray(o) ? o : []; } catch { throw Error("AI trả về sai định dạng, Thầy bấm lại nhé."); }
        const C = { muc: 0, sua: 0, giu: 0 };
        for (const a of arr) { const r = byNo.get(String(a.no)), s = d.querySelector(`select[data-no="${CSS.escape(String(a.no))}"]`); if (!r || !s || !cand.includes(r)) continue;
          const L = String(a.level || "").toUpperCase(), i = LVS.indexOf(L), j = LVS.indexOf(r.q.level || ""), move = a.act === "muc" && i >= 0 && i !== j && (j < 0 || Math.abs(i - j) === 1), act = move ? "muc" : a.act === "sua" ? "sua" : "giu"; C[act]++;
          s.value = move ? L : r.q.level || ""; s.parentElement.querySelector(".lvWhy").textContent = `🤖 ${{ muc: "Đổi mức", sua: "Nên viết lại", giu: "Giữ nguyên" }[act]}: ${String(a.why || "").slice(0, 120)}`; d.querySelector(`[data-rw="${r.q.no}"]`).classList.toggle("primary", act === "sua"); }
        st.textContent = `✅ AI đề xuất: đổi mức ${C.muc} câu, viết lại ${C.sua} câu, giữ ${C.giu} câu. Thầy xem lại rồi bấm Lưu.`; paint();
      } catch (e) { st.textContent = "⚠️ " + (e.message || e); }
      b.disabled = false;
    };
    $r(".rtSave").onclick = async () => {
      const edits = chg().map(s => { const q = byNo.get(s.dataset.no).q, old = doc.text.slice(q.span[0], q.span[1]); return { old, new: withLevel(old, s.value), at: q.span[0] }; }); if (!edits.length) return;
      const b = $r(".rtSave"); b.disabled = true; st.textContent = `💾 Đang lưu ${edits.length} câu…`;
      try { await loadAdminJs(); await window.LHMAdmin.saveMany(f.path, edits, `Đổi mức độ ${edits.length} câu theo đánh giá của học sinh – ${f.path}`); toast("Đã lưu mức độ. Học sinh thấy sau 1–2 phút."); S.docs.delete(f.id); setTimeout(() => { d.close(); location.reload(); }, 900); }
      catch (e) { st.textContent = "⚠️ " + e.message; b.disabled = false; }
    };
  }
  function levelDialog(f, doc) {
    const qs = doc.qs.filter(q => q.span), LVS = ["NB", "TH", "VD", "VDC"];
    const plain = t => String(t || "").replace(/\$[^$]*\$/g, "[CT]").replace(/\\[a-zA-Z]+\*?/g, " ").replace(/[{}%]/g, " ").replace(/\s+/g, " ").trim();
    const d = document.createElement("dialog"); d.className = "examDlg lvDlg";
    d.innerHTML = `<form method="dialog"><h3>🏷 Gán mức độ – ${esc(f.title || "")}</h3>
      <p class="muted sm">Bấm <b>AI gợi ý</b> để Gemini đề xuất mức độ từng câu (dựa trên đề và lời giải), rồi chỉnh tay nếu cần. Ô tô vàng là đã đổi so với hiện tại.</p>
      <div class="row wrap"><button type="button" class="btn primary sm" id="lvAI">🤖 AI gợi ý mức độ</button><button type="button" class="btn sm" id="lvKeep">Chỉ gợi ý câu chưa có mức</button>
        <span class="lvSet">Đặt tất cả: ${LVS.map(l => `<button type="button" class="btn sm" data-all="${l}">${l}</button>`).join("")}</span></div>
      <p class="sm" id="lvSum"></p><p class="muted sm" id="lvSt"></p>
      <div class="lvWrap"><table class="pickT lvT"><tr><th>Câu</th><th>Loại</th><th>Nội dung</th><th>Hiện tại</th><th>Mức độ</th></tr>
      ${byShown(f, qs).map(q => `<tr data-no="${q.no}"><td>${noOf(f, q)}</td><td>${TYPE_NAME[q.type] || q.type}</td><td class="lvTx" title="${esc(plain(q.stem).slice(0, 400))}">${esc(plain(q.stem).slice(0, 90))}</td><td>${q.level || "—"}</td>
        <td><select data-no="${q.no}"><option value="">—</option>${LVS.map(l => `<option value="${l}"${q.level === l ? " selected" : ""}>${l} · ${LEVEL_NAME[l]}</option>`).join("")}</select><div class="lvWhy muted"></div></td></tr>`).join("")}</table></div>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary" id="lvSave">💾 Lưu</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const st = d.querySelector("#lvSt"), byNo = new Map(qs.map(q => [String(q.no), q]));
    const sels = () => [...d.querySelectorAll("select[data-no]")];
    const paint = () => {
      let ch = 0; const cnt = { NB: 0, TH: 0, VD: 0, VDC: 0, "": 0 };
      for (const s of sels()) { const q = byNo.get(s.dataset.no), diff = (q.level || "") !== s.value; s.classList.toggle("chg", diff); ch += diff; cnt[s.value]++; }
      d.querySelector("#lvSum").innerHTML = `Ma trận: ${LVS.map(l => `<b>${LEVEL_NAME[l]}</b> ${cnt[l]}`).join(" · ")}${cnt[""] ? ` · <b>Chưa có</b> ${cnt[""]}` : ""}`;
      const b = d.querySelector("#lvSave"); b.textContent = ch ? `💾 Lưu ${ch} thay đổi` : "💾 Lưu"; b.disabled = !ch;
    };
    d.addEventListener("change", e => { if (e.target.matches("select[data-no]")) paint(); });
    d.querySelectorAll("[data-all]").forEach(b => b.onclick = () => { sels().forEach(s => s.value = b.dataset.all); paint(); });
    paint();
    async function suggest(onlyEmpty) {
      try { await loadAdminJs(); } catch {}
      if (!window.LHMAdmin?.hasAI()) { const k = (await askKeyText()); if (!k) return; try { await window.LHMAdmin.setGeminiKey(k); } catch {} }
      const list = qs.filter(q => !onlyEmpty || !q.level);
      if (!list.length) { st.textContent = "Câu nào cũng đã có mức độ."; return; }
      const btns = d.querySelectorAll("#lvAI,#lvKeep"); btns.forEach(b => b.disabled = true);
      const cut = (t, n) => { t = String(t || "").replace(/\\True\s*/g, "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
      try {
        for (let i = 0; i < list.length; i += 20) {
          const part = list.slice(i, i + 20);
          st.textContent = `🤖 AI đang xếp mức độ câu ${i + 1}–${i + part.length}/${list.length}…`;
          const items = part.map(q => `### Câu ${q.no} (${TYPE_NAME[q.type] || q.type})\nĐề: ${cut(q.stem, 900)}${q.options?.length ? "\nPhương án/ý: " + q.options.map(o => cut(o.text, 160)).join(" | ") : ""}${q.solution ? "\nLời giải: " + cut(q.solution, 700) : ""}`).join("\n\n");
          const prompt = `Bạn là giáo viên ${f.subject} THPT Việt Nam, xếp mức độ nhận thức cho từng câu theo chương trình GDPT 2018 / cấu trúc đề thi tốt nghiệp THPT từ 2025:
- NB (Nhận biết): nhớ, nhận ra định nghĩa, công thức, tính chất; áp dụng trực tiếp 1 bước.
- TH (Thông hiểu): hiểu, giải thích, áp dụng công thức quen thuộc 1–2 bước, đọc đồ thị/bảng đơn giản.
- VD (Vận dụng): kết hợp nhiều kiến thức, nhiều bước tính, bài toán thực tế quen thuộc.
- VDC (Vận dụng cao): tình huống mới, lập luận/biến đổi phức tạp, cần sáng tạo.
Với câu Đúng/Sai có nhiều ý, xếp theo ý khó nhất. Môn: ${f.subject} · ${f.grade}${f.lesson ? " · " + f.lesson : ""}.
Trả về DUY NHẤT một mảng JSON, mỗi phần tử dạng {"no": số câu, "level": "NB|TH|VD|VDC", "why": "lí do ngắn ≤ 12 chữ"}.

${items}`;
          const out = await window.LHMAdmin.aiRaw([{ text: prompt }]);
          let arr = []; try { const m = /\[[\s\S]*\]/.exec(out); arr = JSON.parse(m ? m[0] : out); } catch { throw Error("AI trả về sai định dạng, bấm lại."); }
          for (const r of arr) { const s = d.querySelector(`select[data-no="${r.no}"]`), L = String(r.level || "").toUpperCase(); if (!s || !LVS.includes(L)) continue;
            s.value = L; const w = s.parentElement.querySelector(".lvWhy"); if (w) w.textContent = "🤖 " + String(r.why || "").slice(0, 80); }
          paint();
        }
        st.textContent = "✅ AI đã gợi ý xong. Thầy xem lại, chỉnh nếu cần rồi bấm Lưu.";
      } catch (e) { st.textContent = "⚠️ " + e.message; }
      btns.forEach(b => b.disabled = false);
    }
    d.querySelector("#lvAI").onclick = () => suggest(false);
    d.querySelector("#lvKeep").onclick = () => suggest(true);
    d.querySelector("#lvSave").onclick = async () => {
      const edits = [];
      for (const s of sels()) {
        const q = byNo.get(s.dataset.no); if ((q.level || "") === s.value) continue;
        const old = doc.text.slice(q.span[0], q.span[1]), nw = withLevel(old, s.value); if (nw === old) continue;
        edits.push({ old, new: nw, at: q.span[0] });
      }
      if (!edits.length) return;
      const b = d.querySelector("#lvSave"); b.disabled = true; st.textContent = `💾 Đang lưu ${edits.length} câu lên GitHub…`;
      try {
        await loadAdminJs();
        await window.LHMAdmin.saveMany(f.path, edits, `Gán mức độ ${edits.length} câu – ${f.path}`);
        st.textContent = "✅ Đã lưu. Đang tải lại đề…"; toast("Đã lưu mức độ. Web cập nhật sau 1–2 phút (Ctrl+F5).");
        S.docs?.delete?.(f.id); setTimeout(() => { d.close(); location.reload(); }, 900);
      } catch (e) { st.textContent = "⚠️ " + e.message; b.disabled = false; }
    };
  }
  /* ---------- AI viết lại câu (ADMIN: cả đề / từng câu; trưởng nhóm: chỉ đề bài hoặc lời giải) ----------
     KHÔNG BAO GIỜ XÓA CÂU: mỗi câu chỉ được thay bằng đúng MỘT câu mới hợp lệ (cùng loại, cùng số phương án, cùng đáp án, giữ hình);
     không hợp lệ thì giữ nguyên câu cũ; trước khi lưu kiểm tra lại tổng số câu của tệp không đổi. */
  const isLeaderUser = () => !adminSession() && !!leaderGroup();
  const loadAskJs = async () => { if (!window.LHMAsk) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "assets/askai.js?v=21"; sc.onload = res; sc.onerror = () => rej(Error("Không tải được trợ lí AI.")); document.head.append(sc); }); };
  const rwNorm = s => String(s || "").replace(/\\True\s*/g, "").replace(/\s+/g, " ").trim();
  const rwFigs = s => (s.match(/\\includegraphics|\\begin\{tikzpicture\}/g) || []).length;
  const rwOne = src => { const qs = LX.parseDoc(fixTikz(src)).filter(n => n.t === "q").map(n => n.q); return qs.length === 1 ? qs[0] : null; };
  function rwBraceEnd(s, i) { let d = 0; for (let k = i; k < s.length; k++) { const c = s[k]; if (c === "\\") { k++; continue; } if (c === "{") d++; else if (c === "}") { d--; if (!d) return k + 1; } } return -1; }
  function rwParts(src) {
    const m = /\\begin\{(ex|bt)\}/.exec(src); if (!m) return null;
    const s0 = m.index + m[0].length, t = /\\(?:choiceTFt?|choice|shortans|loigiai)\b/.exec(src.slice(s0)), e = src.lastIndexOf("\\end{" + m[1] + "}"); if (e < 0) return null;
    return { stem: src.slice(s0, t ? s0 + t.index : e), cut: t ? s0 + t.index : e, s0, end: e };
  }
  function rwSol(src) { const m = /\\loigiai\s*\{/.exec(src); if (!m) return null; const end = rwBraceEnd(src, m.index + m[0].length - 1); return end < 0 ? null : [m.index, end]; }
  // ghép kết quả AI vào câu cũ: chế độ "chỉ đề" / "chỉ lời giải" chỉ thay đúng phần đó, mọi thứ khác giữ nguyên văn
  function rwBuild(old, ai, mode) {
    const lead = /^(?:[ \t]*%[^\n]*\n)*/.exec(old)[0];
    if (mode === "full") return lead && !ai.startsWith(lead) ? lead + ai.replace(/^(?:[ \t]*%[^\n]*\n)*/, "") : ai;
    const po = rwParts(old), pa = rwParts(ai); if (!po || !pa) return null;
    if (mode === "stem") { const st = pa.stem.trim(); return st ? old.slice(0, po.s0) + "\n" + st + "\n" + old.slice(po.cut) : null; }
    const ra = rwSol(ai); if (!ra) return null; const blk = ai.slice(ra[0], ra[1]), ro = rwSol(old);
    return ro ? old.slice(0, ro[0]) + blk + old.slice(ro[1]) : old.slice(0, po.end) + blk + "\n" + old.slice(po.end);
  }
  function rwCheck(old, nw, mode, more) { // more: giáo viên xin thêm hình thì được nhiều hình hơn, không được ít hơn
    const a = rwOne(old), b = rwOne(nw);
    if (!a || !b) return "AI không trả về đúng một câu";
    if (a.type !== b.type) return "AI đổi loại câu";
    if ((a.options || []).length !== (b.options || []).length) return "AI đổi số phương án";
    if (more ? rwFigs(nw) < rwFigs(old) : rwFigs(old) !== rwFigs(nw)) return "AI làm mất hoặc thêm hình";
    const key = q => q.type === "TN" ? String((q.options || []).findIndex(o => o.ok)) : q.type === "DS" ? (q.options || []).map(o => o.ok ? 1 : 0).join("") : rwNorm(q.answer);
    if (key(a) !== key(b)) return "AI đổi đáp án";
    const opts = q => (q.options || []).map(o => rwNorm(o.text)).join("¦");
    if (mode === "sol" && (rwNorm(a.stem) !== rwNorm(b.stem) || opts(a) !== opts(b))) return "AI sửa cả đề/phương án";
    if (mode === "stem" && (rwNorm(a.solution) !== rwNorm(b.solution) || opts(a) !== opts(b))) return "AI sửa cả lời giải/phương án";
    if (rwNorm(b.stem).length < 8) return "Đề bài quá ngắn";
    if (rwNorm(a.solution) && !rwNorm(b.solution)) return "AI làm mất lời giải";
    return "";
  }
  // hộp nhập khóa AI trong trang (prompt() của trình duyệt trên máy tính bảng/ứng dụng không có ô nhập)
  function askKeyText() {
    return new Promise(res => {
      const d = document.createElement("dialog"); d.className = "examDlg"; let v = "";
      d.innerHTML = `<form method="dialog"><h3>🔑 Thêm khóa AI</h3><p class="muted sm">Dán khóa Gemini (bắt đầu bằng <code>AIza</code>) hoặc Claude (bắt đầu bằng <code>sk-ant-</code>). Nhiều khóa: mỗi khóa một dòng. Khóa mới được THÊM vào khóa đang có; khóa nào hết lượt máy tự chuyển sang khóa sau. Khóa Gemini miễn phí tạo tại aistudio.google.com/apikey.</p>
        <textarea id="akT" rows="4" style="width:100%" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="AIza… hoặc sk-ant-…"></textarea>
        <div class="row end"><button value="cancel" formnovalidate class="btn">Hủy</button><button type="button" class="btn primary" id="akOk">Lưu khóa</button></div></form>`;
      document.body.append(d); d.showModal();
      d.querySelector("#akOk").onclick = () => { v = d.querySelector("#akT").value.trim(); d.close(); };
      d.addEventListener("close", () => { d.remove(); res(v); }); setTimeout(() => d.querySelector("#akT").focus(), 60);
    });
  }
  async function askAiKey(st) {
    await loadAdminJs();
    const k = (await askKeyText()); if (!k) return false;
    try { const r = await window.LHMAdmin.addAiKey(k); toast(r.saved ? `Đã thêm khóa (tổng ${r.total}), lưu cho mọi máy.` : `Đã thêm khóa (tổng ${r.total}) trên máy này.`); if (st) st.textContent = `🔑 Đã có ${r.total} khóa AI. Bấm Chạy AI để chạy tiếp.`; return true; }
    catch (e) { if (st) st.textContent = "⚠️ " + e.message; return false; }
  }
  function addRewriteBtn(card, q, doc, f) {
    if (card.querySelector(".rwOne")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "btn sm rwOne"; b.textContent = "✨ AI viết lại"; b.title = "Cho AI viết lại câu này (xem trước rồi mới lưu)";
    b.onclick = () => rewriteDialog(f, doc, String(q.no)); (card.querySelector(".qh") || card).append(b);
  }
  // dạng của câu: \dangbt{…} đứng trước, hoặc câu mở đầu bằng "Trong dạng “…”"
  const rwDang = q => q.dang || ((/^\s*Trong dạng\s*[“"]([^”"]+)[”"]/.exec(String(q.stem || "")) || [])[1] || "").trim();
  function rewriteDialog(f, doc, preNo) {
    const adm = isAdmin(), mine = adm || f.group === leaderGroup(), qs = doc.qs.filter(q => q.span), byNo = new Map(qs.map(q => [String(q.no), q]));
    const plain = t => String(t || "").replace(/\$[^$]*\$/g, "[CT]").replace(/\\[a-zA-Z]+\*?/g, " ").replace(/[{}%]/g, " ").replace(/\s+/g, " ").trim();
    const MODES = [...(adm ? [["full", "Viết lại cả câu (đề + lời giải)"]] : []), ["stem", "Chỉ viết lại đề bài"], ["sol", "Chỉ viết lại lời giải"]], TASK = { full: "vietlai", stem: "vietde", sol: "vietloigiai" };
    const baseCount = LX.parseDoc(doc.text).filter(n => n.t === "q").length, results = new Map();
    const DANGS = [...qs.reduce((m, q) => m.set(rwDang(q), (m.get(rwDang(q)) || 0) + 1), new Map())];
    const d = document.createElement("dialog"); d.className = "examDlg lvDlg";
    d.innerHTML = `<form method="dialog"><h3>✨ AI viết lại – ${esc(f.title || "")}</h3>
      <p class="muted sm">${adm ? "Tick câu cần viết lại (tick hết = cả đề) rồi bấm <b>Chạy AI</b>. " : "Trưởng nhóm: AI chỉ viết lại <b>đề bài</b> hoặc <b>lời giải</b>, không đổi đáp án. "}AI <b>không xóa câu</b>: mỗi câu chỉ được thay bằng đúng một câu mới hợp lệ (cùng loại, cùng số phương án, cùng đáp án, giữ hình), sai thì giữ nguyên câu cũ. Bấm 👁 để xem bản mới trước khi lưu.${mine ? "" : " <b>Tệp này không thuộc nhóm của bạn</b> nên chỉ tạo được bản đề xuất để gửi ADMIN."}</p>
      <div class="row wrap"><label>Cách viết lại <select id="rwMode">${MODES.map(m => `<option value="${m[0]}">${m[1]}</option>`).join("")}</select></label>
        ${DANGS.length > 1 ? `<label>Dạng <select id="rwDang"><option value="*">Tất cả dạng (${qs.length} câu)</option>${DANGS.map(([k, n]) => `<option value="${esc(k)}">${esc(k || "(chưa phân dạng)")} (${n})</option>`).join("")}</select></label>` : ""}<button type="button" class="btn sm" id="rwAll">Chọn tất cả</button><button type="button" class="btn sm" id="rwNone">Bỏ chọn</button>${adm ? '<button type="button" class="btn sm" id="rwKey">🔑 Thêm khóa AI</button>' : ""}</div>
      <p class="sm" id="rwSt"></p>
      <div class="lvWrap"><table class="pickT lvT"><tr><th>Câu</th><th>Loại</th><th>Nội dung</th><th>Chọn</th><th>Kết quả</th></tr>
      ${byShown(f, qs).map(q => `<tr data-no="${q.no}"><td>${noOf(f, q)}</td><td>${TYPE_NAME[q.type] || q.type}</td><td class="lvTx" title="${esc(plain(q.stem).slice(0, 300))}">${esc(plain(q.stem).slice(0, 90))}</td>
        <td><input type="checkbox" data-no="${q.no}"${preNo ? (String(q.no) === preNo ? " checked" : "") : " checked"}></td><td class="rwRes muted">—</td></tr>
        <tr class="rwDet" data-det="${q.no}" hidden><td colspan="5"><div class="rwPrev"></div></td></tr>`).join("")}</table></div>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn" id="rwStop" hidden>⏹ Dừng</button><button type="button" class="btn" id="rwRun">✨ Chạy AI</button>
        ${mine ? '<button type="button" class="btn primary" id="rwSave" disabled>💾 Lưu</button>' : '<button type="button" class="btn" id="rwCopy" disabled>📋 Sao chép</button><button type="button" class="btn primary" id="rwSend" disabled>📨 Báo ADMIN</button>'}</div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const $d = s => d.querySelector(s), st = $d("#rwSt"), boxes = () => [...d.querySelectorAll("input[data-no]")];
    const cell = no => d.querySelector(`tr[data-no="${no}"] .rwRes`);
    const ready = () => boxes().filter(x => x.checked && results.get(x.dataset.no)?.nw);
    const paint = () => {
      const n = boxes().filter(x => x.checked).length, r = ready().length;
      $d("#rwRun").textContent = `✨ Chạy AI (${n} câu)`; $d("#rwRun").disabled = !n;
      const sv = $d("#rwSave"); if (sv) { sv.textContent = r ? `💾 Lưu ${r} câu` : "💾 Lưu"; sv.disabled = !r; }
      for (const id of ["#rwCopy", "#rwSend"]) { const b = $d(id); if (b) b.disabled = !r; }
    };
    d.addEventListener("change", e => { if (e.target.matches("input[data-no]")) paint(); });
    $d("#rwAll").onclick = () => { boxes().forEach(x => x.checked = true); paint(); };
    $d("#rwNone").onclick = () => { boxes().forEach(x => x.checked = false); paint(); };
    if ($d("#rwDang")) $d("#rwDang").onchange = e => { const v = e.target.value; boxes().forEach(x => { x.checked = v === "*" || rwDang(byNo.get(x.dataset.no)) === v; }); paint(); };
    d.addEventListener("click", async e => {
      const b = e.target.closest("[data-v]"); if (!b) return; e.preventDefault();
      const no = b.dataset.v, det = d.querySelector(`tr[data-det="${no}"]`), r = results.get(no); if (!r) return;
      det.hidden = !det.hidden; if (det.hidden || det.dataset.done) return; det.dataset.done = 1;
      const pq = { ...rwOne(r.nw), no: byNo.get(no).no }, ctx = { tikz: [] }, box = det.querySelector(".rwPrev");
      box.innerHTML = `<p class="muted sm">Bản mới:</p>` + questionHTML(pq, f, ctx, "review");
      const c = box.querySelector(".q"); c.querySelectorAll("button:not(.draftBtn):not(.recQ):not(.askAI)").forEach(x => x.disabled = true);
      showSolution(c, pq, f); typeset(box); drawFigures(box, ctx);
    });
    paint();
    let stop = false;
    $d("#rwStop").onclick = () => { stop = true; };
    if ($d("#rwKey")) $d("#rwKey").onclick = () => askAiKey(st);
    $d("#rwRun").onclick = async () => {
      const nos = boxes().filter(x => x.checked && !results.has(x.dataset.no)).map(x => x.dataset.no), mode = $d("#rwMode").value; if (!nos.length) return;
      try { await loadAdminJs(); await loadAskJs(); } catch (e) { st.textContent = "⚠️ " + e.message; return; }
      if (adm && !window.LHMAdmin.hasAI()) {
        const k = (await askKeyText()); if (!k) return;
        try { await window.LHMAdmin.setGeminiKey(k); } catch {}
      }
      stop = false; $d("#rwRun").disabled = true; $d("#rwStop").hidden = false; boxes().forEach(x => x.disabled = true); $d("#rwMode").disabled = true;
      let i = 0, ok = 0, keep = 0, quota = "", done = 0;
      const ki = adm && window.LHMAdmin.aiKeyInfo ? window.LHMAdmin.aiKeyInfo() : { g: 1, c: false }, gap = adm ? (ki.c ? 1500 : 4400 / Math.max(1, ki.g)) : 0; // miễn phí Gemini: 15 lượt/phút/khóa
      let last = 0; const sleep = ms => new Promise(r => setTimeout(r, ms));
      const srcOf = no => { const q = byNo.get(no); return doc.text.slice(q.span[0], q.span[1]); };
      const pause = no => { cell(no).className = "rwRes muted"; cell(no).textContent = "⏸ Tạm dừng – bấm Chạy AI để chạy tiếp"; };
      const fail = (no, why) => { results.delete(no); keep++; const cb = d.querySelector(`input[data-no="${no}"]`); if (cb) cb.checked = false; cell(no).className = "rwRes err"; cell(no).textContent = "⚠️ Giữ nguyên: " + (why || "đã dừng"); };
      // gọi AI có giãn cách; hết lượt/phút thì chờ rồi gọi lại, hết hẳn thì dừng
      const callAI = async (list, fn) => {
        let waits = 0;
        for (;;) {
          if (stop || quota) return { stop: true };
          const w = last + gap - Date.now(); if (w > 0) await sleep(w); last = Date.now();
          try { return { val: await fn() }; }
          catch (e) {
            const why = e.message, m = /retry in ([\d.]+)s/i.exec(why);
            if (/per ?minute|retry in/i.test(why) && !/per ?day/i.test(why) && waits < 3) {
              waits++; let sec = Math.min(70, Math.ceil(+(m && m[1] || 30)) + 2);
              for (; sec > 0 && !stop; sec--) { list.forEach(n => { cell(n).textContent = `⏳ Hết lượt/phút, chờ ${sec}s rồi tự chạy tiếp… (thêm khóa 🔑 để nhanh hơn)`; }); await sleep(1000); }
              continue;
            }
            if (/quota|exceeded|RESOURCE_EXHAUSTED|429|quá tải|hết lượt|nghỉ một lát|nhiều quá|chưa hoạt động|Chưa có khóa|API key/i.test(why)) { quota = why; return { stop: true }; }
            return { err: why };
          }
        }
      };
      const accept = (no, old, ai) => {
        const nw = ai && rwBuild(old, ai, mode), why = !nw ? "AI trả về sai định dạng" : nw.replace(/\s+/g, "") === old.replace(/\s+/g, "") ? "AI không đổi gì" : rwCheck(old, nw, mode);
        if (why) return why;
        results.set(no, { old, nw }); ok++; cell(no).className = "rwRes okc";
        cell(no).innerHTML = `✅ Sẵn sàng ${/CẦN KIỂM TRA ĐÁP ÁN/.test(nw) ? '<b class="err">· ⚠️ AI nghi đáp án đang sai</b> ' : ""}<button type="button" class="btn sm" data-v="${no}">👁 Xem</button>`; return "";
      };
      const one = async no => {
        const old = srcOf(no); let why = "";
        cell(no).className = "rwRes muted"; cell(no).textContent = "⏳ AI đang viết…";
        for (let t = 0; t < 2; t++) {
          const r = await callAI([no], () => window.LHMAdmin.aiQuestion(TASK[mode], old));
          if (r.stop) return pause(no);
          why = r.err || accept(no, old, r.val); if (!why) return;
        }
        fail(no, why);
      };
      // một lượt AI cho cả nhóm câu cùng dạng
      const batch = async list => {
        if (list.length === 1) return one(list[0]);
        const olds = list.map(srcOf); list.forEach(no => { cell(no).className = "rwRes muted"; cell(no).textContent = `⏳ AI đang viết (gộp ${list.length} câu cùng dạng)…`; });
        const r = await callAI(list, () => window.LHMAdmin.aiQuestions(TASK[mode], olds));
        if (r.stop) return list.forEach(pause);
        if (r.err || r.val.length !== list.length) { for (const no of list) { if (stop || quota) pause(no); else await one(no); } return; }
        const bad = []; list.forEach((no, k) => { if (accept(no, olds[k], r.val[k])) bad.push(no); });
        for (const no of bad) { if (stop || quota) pause(no); else await one(no); }
      };
      // chia việc theo dạng: câu cùng dạng đi chung một lượt (tối đa 6 câu / ~6000 chữ; trưởng nhóm gửi nhỏ hơn)
      const maxN = adm ? 6 : 3, maxC = adm ? 6000 : 4000, buckets = new Map();
      for (const no of nos) { const k = rwDang(byNo.get(no)); (buckets.get(k) || buckets.set(k, []).get(k)).push(no); }
      const jobs = []; for (const [k, arr] of buckets) { let cur = [], c = 0; for (const no of arr) { const len = srcOf(no).length; if (cur.length && (cur.length >= maxN || c + len > maxC)) { jobs.push({ k, list: cur }); cur = []; c = 0; } cur.push(no); c += len; } if (cur.length) jobs.push({ k, list: cur }); }
      for (const job of jobs) {
        if (stop || quota) break;
        st.textContent = `🤖 ${job.k ? "Dạng “" + job.k.slice(0, 60) + "”" : "Câu chưa phân dạng"} · đã xử lí ${done}/${nos.length} · ✅ ${ok} · giữ nguyên ${keep}`;
        await batch(job.list); done += job.list.length; paint();
      }
      for (const no of nos) if (!results.has(no) && /^(⏳|—)/.test(cell(no).textContent.trim())) { cell(no).className = "rwRes muted"; cell(no).textContent = "— (chưa chạy)"; }
      boxes().forEach(x => x.disabled = false); $d("#rwMode").disabled = false; $d("#rwStop").hidden = true; $d("#rwRun").disabled = false;
      st.innerHTML = `${quota ? "⚠️ " + esc(quota.slice(0, 300)) + "<br>👉 Bấm <b>🔑 Thêm khóa AI</b> (Gemini hoặc Claude) hoặc chờ hết lượt, rồi bấm <b>Chạy AI</b> để chạy tiếp các câu còn lại (câu đã xong được giữ).<br>" : ""}Xong: ✅ ${ok} câu có bản mới · ${keep} câu giữ nguyên.${ok ? " Bấm 👁 xem từng câu, bỏ tick câu không ưng, rồi bấm lưu." : ""}`;
      paint();
    };
    const chosen = () => ready().map(x => ({ no: x.dataset.no, ...results.get(x.dataset.no) }));
    if ($d("#rwSave")) $d("#rwSave").onclick = async () => {
      const edits = chosen(); if (!edits.length) return;
      let t = doc.text; for (const e of [...edits].sort((x, y) => byNo.get(y.no).span[0] - byNo.get(x.no).span[0])) { const q = byNo.get(e.no); t = t.slice(0, q.span[0]) + e.nw + t.slice(q.span[1]); }
      if (LX.parseDoc(t).filter(n => n.t === "q").length !== baseCount) { st.textContent = "⚠️ Số câu của tệp sẽ thay đổi – đã HỦY lưu để không mất câu."; return; }
      const b = $d("#rwSave"); b.disabled = true; st.textContent = `💾 Đang lưu ${edits.length} câu lên GitHub…`;
      try {
        await loadAdminJs();
        await window.LHMAdmin.saveMany(f.path, edits.map(e => ({ old: e.old, new: e.nw, at: byNo.get(e.no).span[0] })), `AI viết lại ${edits.length} câu – ${f.path}`);
        st.textContent = "✅ Đã lưu. Đang tải lại đề…"; toast("Đã lưu. Web cập nhật sau 1–2 phút (Ctrl+F5).");
        S.docs?.delete?.(f.id); setTimeout(() => { d.close(); location.reload(); }, 900);
      } catch (e) { st.textContent = "⚠️ " + e.message; b.disabled = false; }
    };
    if ($d("#rwCopy")) {
      $d("#rwCopy").onclick = async () => { const txt = chosen().map(e => `% Câu ${e.no}\n${e.nw}`).join("\n\n"); try { await copyText(txt); toast("Đã sao chép bản đề xuất."); } catch { prompt("Sao chép:", txt); } };
      $d("#rwSend").onclick = async () => {
        const es = chosen(), b = $d("#rwSend"); b.disabled = true;
        try { await loadAdminJs(); await window.LHMAdmin.reportAdd({ path: f.path, qno: es.map(e => e.no).join(",").slice(0, 20), kind: "dexuat", note: `Đề xuất AI ${$d("#rwMode").selectedOptions[0].textContent.toLowerCase()}: câu ${es.map(e => e.no).join(", ")}. Bản mới do trưởng nhóm sao chép gửi ADMIN.`, snippet: plain(byNo.get(es[0].no).stem).slice(0, 160) }); toast("Đã báo ADMIN."); }
        catch (e) { st.textContent = "⚠️ " + e.message; b.disabled = false; }
      };
    }
  }
  /* ---------- ADMIN: AI soạn phương pháp và ví dụ mẫu cho từng dạng ---------- */
  const PPB = /\\begin\{(phuongphap|vidumau)\}[\s\S]*?\\end\{\1\}(?:\s*\\begin\{(phuongphap|vidumau)\}[\s\S]*?\\end\{\2\})*/;
  // các dạng trong tệp: tên, câu thuộc dạng, đã có phương pháp / ví dụ chưa
  /* ---------- trang Phương pháp là nơi học theo dạng: bảng các dạng, câu luyện của từng dạng lấy từ các đề cùng bài ---------- */
  const dgKey = t => String(t || "").replace(/^\s*Dạng\s*\d+\s*[.:]\s*/i, "").replace(/\s+/g, " ").trim().toLowerCase();
  async function ppDangs(root, f, doc) {
    const docE = root.querySelector(".doc"), src = doc.nodes.filter(n => n.t === "h" && /^\s*Dạng\s*\d+/i.test(n.src)), hs = [...docE.querySelectorAll(".dh")].filter(h => /^\s*Dạng\s*\d+/i.test(h.textContent));
    if (!src.length || src.length !== hs.length) return;
    const L = src.map((n, i) => ({ h: hs[i], name: n.src.replace(/^\s*Dạng\s*\d+\s*[.:]\s*/i, "").trim(), key: dgKey(n.src), to: [] }));
    const fs = files().filter(x => isBt(x) && x.lesson && x.lesson === f.lesson && x.grade === f.grade && x.subject === f.subject && (!x.group || seeGroup(x)));
    const ds = await Promise.all(fs.map(x => loadDoc(x).catch(() => null))); if (!docE.isConnected) return;
    const qk = (d, q) => q.span ? d.text.slice(q.span[0], q.span[1]).replace(/(^|[^\\])%[^\n]*/g, "$1").replace(/\\dangbt\s*\{[^{}]*\}/g, "").replace(/\s+/g, "") : ""; // nội dung câu, bỏ chú thích và tên dạng
    fs.forEach((x, i) => { const d = ds[i]; for (const g of L) { const qs = (d?.qs || []).filter(q => dgKey(q.dg) === g.key); if (qs.length) g.to.push({ x, n: qs.length, dg: qs[0].dg, ks: qs.map((q, j) => qk(d, q) || x.id + "#" + j) }); } });
    for (const g of L) { // trang Theo dạng chép lại câu của Đề ôn, Luyện thêm: chỉ trỏ tới Theo dạng, không đếm một câu hai lần
      const dk = new Set(g.to.filter(t => t.x.kind === "dang").flatMap(t => t.ks));
      if (dk.size) g.to = g.to.filter(t => t.x.kind === "dang" || !t.ks.every(k => dk.has(k))).sort((a, b) => (b.x.kind === "dang") - (a.x.kind === "dang"));
      g.n = new Set(g.to.flatMap(t => t.ks)).size;
    }
    docE.insertAdjacentHTML("beforebegin", `<section class="dgBox"><b>📂 Bài này có ${L.length} dạng</b>${L.map((g, i) => { const n = g.n; return `<button type="button" class="dgRow" data-i="${i}"><span>${i + 1}</span><em>${rich(g.name, f, { tikz: [] })}</em><small>${n ? n + " câu luyện" : ""}</small></button>`; }).join("")}</section>`);
    const box = docE.previousElementSibling; lazyTypeset(box);
    const toi = h => { let dung = false; const nghi = () => { dung = true; }; for (const ev of ["wheel", "touchstart", "keydown"]) addEventListener(ev, nghi, { once: true, passive: true }); // công thức vẽ dần làm trang dài ra: chỉnh lại vài lần, người đọc tự cuộn thì thôi
      for (const t of [0, 250, 600, 1100]) setTimeout(() => { if (!dung && h.isConnected) scrollTo({ top: h.getBoundingClientRect().top + scrollY - 84, behavior: "instant" }); }, t); };
    box.onclick = e => { const b = e.target.closest(".dgRow"); if (b) toi(L[+b.dataset.i].h); };
    for (const g of L) {
      if (!g.to.length) continue;
      let e = g.h; while (e.nextElementSibling && !e.nextElementSibling.classList.contains("dh")) e = e.nextElementSibling;
      e.insertAdjacentHTML("afterend", `<div class="dgLuyen"><b>✏️ Luyện dạng này</b>${g.to.map(t => `<a class="btn" href="#/f/${t.x.id}?dg=${encodeURIComponent(t.dg)}">${t.x.kind === "dang" && g.to.filter(u => u.x.kind === "dang").length < 2 ? "🧩 Theo dạng" : esc(t.x.title)} · ${t.n} câu</a>`).join("")}</div>`);
    }
    const ve = dgKey(params().get("dg")), g0 = ve && L.find(g => g.key === ve); if (g0) toi(g0.h); // quay về từ trang luyện dạng
  }
  function ppTargets(f, doc) {
    const G = new Map(); let cur = "", pend = "";
    const names = new Set(); for (const n of doc.nodes) { if (n.t === "text") dangsIn(n.src).forEach(x => x.trim() && names.add(x.trim())); if (n.t === "q" && n.q.dang) names.add(n.q.dang.trim()); }
    const multi = names.size >= 2, get = k => G.get(k) || G.set(k, { name: k, qs: [], text: "" }).get(k);
    for (const n of doc.nodes) {
      if (n.t === "text") { const ms = dangsIn(n.src).map(x => x.trim()).filter(Boolean); if (ms.length) cur = ms[ms.length - 1]; if (!multi || cur) get(multi ? cur : "").text += "\n" + LX.stripComments(n.src); }
      else if (n.t === "q" && n.q.span) { cur = (n.q.dang || "").trim() || cur; if (!multi || cur) get(multi ? cur : "").qs.push(n.q); }
    }
    return [...G.values()].filter(g => g.qs.length).map(g => Object.assign(g, { multi, title: g.name || [...names][0] || (f.title || "").replace(/^Dạng:\s*/, "") || f.lesson,
      pp: /\\begin\{phuongphap\}|Phương pháp( giải)?\s*[:.}]/i.test(g.text), vd: /\\begin\{(vidumau|vd)\}|Ví dụ( mẫu)?\s*\d/i.test(g.text) }));
  }
  // lỗi cấu trúc làm hỏng trang → không cho lưu
  function ppBad(t, need) {
    const c = LX.stripComments(t).replace(/\\[{}$\\]/g, "  "); let d = 0; for (const ch of c) { if (ch === "{") d++; else if (ch === "}" && --d < 0) break; }
    if (d) return "ngoặc { } chưa khớp"; if ((c.match(/\$/g) || []).length % 2) return "thiếu dấu $";
    const st = []; for (const m of c.matchAll(/\\(begin|end)\{([^}]*)\}/g)) { if (m[1] === "begin") st.push(m[2]); else if (st.pop() !== m[2]) return `\\end{${m[2]}} không khớp`; } if (st.length) return `chưa đóng \\begin{${st[0]}}`;
    if (/\\begin\{(ex|bt)\}|\\dangbt|\\(sub)*section/.test(c)) return "không được chứa câu hỏi \\begin{ex}, \\begin{bt} hoặc tên dạng";
    if (LX.parseDoc(t).some(n => n.t === "q")) return "có câu hỏi lẫn trong phương pháp";
    if (c.replace(PPB, "").trim()) return "có chữ nằm ngoài khung phuongphap / vidumau";
    if (need.pp && !/\\begin\{phuongphap\}/.test(c)) return "thiếu khung phuongphap";
    return "";
  }
  /* ---------- ADMIN: mã LaTeX, đường dẫn GitHub của từng phần (lý thuyết, phương pháp, ví dụ, câu) ---------- */
  const SEC = { kienthuc: "Kiến thức", dinhnghia: "Định nghĩa", dinhli: "Định lí", tinhchat: "Tính chất", congthuc: "Công thức", nhanxet: "Nhận xét", cacbuoc: "Các bước thực hiện", phuongphap: "Phương pháp", vidumau: "Ví dụ mẫu", vd: "Ví dụ", chuy: "Chú ý", emcobiet: "Em có biết", emdahoc: "Em đã học", emcothe: "Em có thể", hoatdong: "Hoạt động", lt: "Luyện tập", dang: "Dạng" };
  const ghUrl = (f, doc, a, b) => { const ln = i => doc.text.slice(0, i).split("\n").length; return `https://github.com/${REPO}/blob/${BRANCH}/${f.path.split("/").map(encodeURIComponent).join("/")}?plain=1` + (a == null ? "" : `#L${ln(a)}-L${ln(b)}`); };
  // các khung \begin{phuongphap}… trong một đoạn: [{ env, a, b }] theo thứ tự xuất hiện
  function secBlocks(src) {
    const out = [], re = /\\(begin|end)\{(\w+)\}/g, st = []; let m;
    while ((m = re.exec(src))) {
      if (!SEC[m[2]] || /(^|[^\\])%/.test(src.slice(src.lastIndexOf("\n", m.index) + 1, m.index))) continue;
      if (m[1] === "begin") { const o = { env: m[2], a: m.index, b: 0 }; out.push(o); st.push(o); }
      else { const o = st.pop(); if (!o || o.env !== m[2]) return []; o.b = re.lastIndex; }
    }
    return st.length ? [] : out;
  }
  function secBtn(at, f, doc, a, b, title, cls = "") {
    const x = document.createElement("button"); x.type = "button"; x.className = "btn sm secBtn " + cls; x.textContent = "✏️ Sửa · </> Mã"; x.title = "Lấy mã LaTeX, mở đúng dòng trên GitHub hoặc sửa ngay (chỉ ADMIN thấy)";
    x.onclick = e => { e.stopPropagation(); secDialog(f, doc, a, b, title); }; at.append(x);
    if (!at.classList.contains("q")) { const h = document.createElement("button"); h.type = "button"; h.className = x.className; h.textContent = "🖼 Hình"; h.title = "AI vẽ hình TikZ mới, vẽ lại ảnh có sẵn hoặc xoay hình không gian trong phần này (chỉ ADMIN thấy)"; h.onclick = e => { e.stopPropagation(); secDialog(f, doc, a, b, title); [...document.querySelectorAll("dialog .secHinh")].pop()?.click(); }; x.after(h); }
    return x;
  }
  /* ADMIN soạn lại lý thuyết: prompt cho NotebookLM (nguồn là SGK thầy tải lên), đúng các khung web đọc được */
  function ltPrompt(f, cur = "", sec = "") { // ngắn gọn để dán vừa ô chat NotebookLM; hình cũ do nút Gộp giữ lại. sec: chỉ soạn lại một mục
    const bai = lessonName(f.lesson || f.chapter || f.title || ""), ml = [mon(f), (/\d+/.exec(f.grade || "") || [""])[0]].filter(Boolean).join(" "), has = ltHas(cur), ten = `${/^Bài\s/i.test(bai) ? "" : "bài "}${bai}${ml ? ` (${ml})` : ""}`;
    return `${sec ? `Dựa CHỈ vào SGK đã tải lên, soạn lại riêng mục « ${sec} » của ${ten} bằng LaTeX. Chỉ xuất code nội dung mục này, không viết lại tiêu đề mục, không giải thích.` : `Dựa CHỈ vào SGK đã tải lên, soạn phần lý thuyết ${ten} bằng LaTeX. Chỉ xuất code, không giải thích.`}
- Mục lớn \\subsubsection{...}, mục nhỏ \\paragraph{...}; không đánh số tay; nội dung dùng itemize.
- Khung vàng SGK (định nghĩa, định luật, kết luận): chép NGUYÊN VĂN trong \\begin{dl}...\\end{dl}, đúng vị trí; chỉ những gì nằm trong khung vàng.
- Hoạt động, câu hỏi SGK: \\begin{hoatdong}{Hoạt động [số] trang [trang]} đề \\par \\loigiai{lời giải} \\end{hoatdong}; mở đầu bài dùng {Khởi động}; nhiều ý dùng enumerate.
- Luyện tập thêm: \\begin{lt} đề \\par \\loigiai{lời giải} \\end{lt}.
${sec ? "" : "- Cuối bài: emdahoc, emcothe, emcobiet, mỗi khung dùng itemize.\n"}- Công thức $...$, \\[...\\] hoặc equation; số thập phân 0{,}6 (cỡ hình \\includegraphics giữ nguyên); đơn vị \\mathrm{...}.
- Không \\textbf, không tikz, không chèn hình; mỗi chỗ SGK có hình ghi đúng chỗ: (Xem Hình [số] SGK).
- Giữ đúng số hoạt động, số trang, thuật ngữ SGK.${has ? `
- Nếu có nguồn « Trang hiện có » thì giữ thêm các ý của nguồn đó mà SGK không có, đặt đúng mục; bỏ qua hình của nguồn đó.` : ""}`;
  }
  const ltHas = cur => String(cur || "").replace(/^[ \t]*%.*\n?/gm, "").trim().length >= 200; // trang đã có nội dung
  function ltPromptDlg(f, cur, sec) {
    const t = ltPrompt(f, cur, sec), d = document.createElement("dialog"); d.className = "ltPr";
    d.innerHTML = `<h3 style="margin:0 0 6px">📒 Prompt soạn ${sec ? "lại mục « " + esc(sec) + " »" : "lý thuyết"} cho NotebookLM</h3><p class="muted sm" style="margin:0 0 8px">Mở NotebookLM, tải SGK của bài lên làm nguồn, dán prompt này vào ô chat (${t.length.toLocaleString("vi")} kí tự).${ltHas(cur) ? " Muốn NotebookLM giữ cả ý riêng của trang đang có thì bấm 💾 Tải mã trang rồi thêm tệp đó làm nguồn « Trang hiện có »." : ""} ${sec ? "Chép câu trả lời của NotebookLM, dán vào ô 📥 trong khung sửa mục này, bấm Gộp hoặc Thay mục: hình cũ tự được giữ, xem trước rồi lưu." : "Chép câu trả lời của NotebookLM, mở ✏️ khung sửa, bấm 📥 Dán bản NotebookLM, chọn Gộp: hình cũ tự được giữ, xem trước rồi lưu."}</p><textarea readonly rows="16" style="width:100%;font:13px/1.5 ui-monospace,Consolas,monospace;border:1px solid var(--line);border-radius:10px;padding:8px 10px">${esc(t)}</textarea><div class="row wrap" style="margin-top:10px;gap:8px"><button type="button" class="btn primary" data-o="go">🔗 Chép và mở NotebookLM</button><button type="button" class="btn" data-o="cp">📋 Chép prompt</button>${ltHas(cur) ? '<button type="button" class="btn" data-o="dl" title="Tải mã LaTeX trang đang có thành tệp .txt để thêm làm nguồn trong NotebookLM">💾 Tải mã trang (.txt)</button>' : ""}${f.path && !sec && !location.hash.startsWith("#/admin") ? `<a class="btn" href="#/admin?p=${encodeURIComponent(f.path)}" data-o="x">✏️ Mở khung sửa</a>` : ""}<button type="button" class="btn ghost" data-o="x">Đóng</button></div>`;
    d.style.cssText = "border:0;border-radius:14px;padding:16px;width:min(760px,96vw);max-height:94dvh";
    const cp = () => copyText(t).then(() => toast("Đã chép prompt."), () => { d.querySelector("textarea").select(); toast("Máy chặn sao chép: bôi đen rồi Ctrl+C."); });
    d.onclick = e => { const o = e.target.closest("[data-o]")?.dataset.o; if (o === "go") { cp(); window.open("https://notebooklm.google.com/", "_blank", "noopener"); } else if (o === "cp") cp(); else if (o === "dl") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([String(cur)], { type: "text/plain;charset=utf-8" })); a.download = `Trang hien co - ${lessonName(f.lesson || f.chapter || "ly thuyet").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\w .-]+/g, " ").trim().slice(0, 60)}.txt`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } else if (o === "x") d.close(); };
    d.onclose = () => d.remove(); document.body.append(d); d.showModal(); cp();
  }
  function secTools(root, f, doc) {
    const bar = document.createElement("div"); bar.className = "ppBar row wrap secBar";
    bar.innerHTML = `<a class="btn sm" target="_blank" rel="noopener" href="${ghUrl(f, doc)}">🐙 Mở tệp trên GitHub</a><button type="button" class="btn sm">📋 Chép mã cả tệp</button><a class="btn sm" href="#/admin?p=${encodeURIComponent(f.path)}">✏️ Sửa cả tệp</a>${f.kind === "lt" ? '<button type="button" class="btn sm ltPrB" title="Tạo prompt soạn lại lý thuyết bài này từ SGK bằng NotebookLM">📒 Prompt NotebookLM</button>' : ""}`;
    bar.querySelector(".ltPrB")?.addEventListener("click", () => ltPromptDlg(f, doc.text));
    bar.querySelector("button").onclick = () => copyText(doc.text).then(() => toast("Đã chép mã LaTeX cả tệp."), () => toast("Máy chặn sao chép. Thầy mở tệp trên GitHub để chép."));
    const pop = root.querySelector(".admPop"); // trang có thanh công cụ: đưa 3 nút tệp vào menu 🛠 Công cụ cho gọn
    if (pop) { pop.insertAdjacentHTML("beforeend", '<hr class="admHr">'); pop.append(...bar.children); } else root.querySelector(".doc").before(bar);
    let from = 0; const texts = doc.nodes.filter(n => n.t === "text").map(n => { let i = doc.text.indexOf(n.src, from); if (i < 0) i = doc.text.indexOf(n.src); if (i < 0) return null; from = i + n.src.length; return { n, i }; });
    for (const p of root.querySelectorAll(".doc>.prose[data-k]")) {
      const t = texts[+p.dataset.k]; if (!t) continue;
      const { n, i } = t, bl = secBlocks(n.src), hs = [...p.querySelectorAll(".box-h,.dangT")];
      if (bl.length && bl.length === hs.length) {
        hs.forEach((h, k) => secBtn(h, f, doc, i + bl[k].a, i + bl[k].b, SEC[bl[k].env], "in"));
        const lead = n.src.slice(0, bl[0].a); if (lead.replace(/\\\w+|%.*|[{}\s]/g, "").length < 20) continue;
        const w = document.createElement("div"); w.className = "secTop"; p.prepend(w); secBtn(w, f, doc, i, i + bl[0].a, "Đoạn mở đầu");
      } else { const w = document.createElement("div"); w.className = "secTop"; p.prepend(w); secBtn(w, f, doc, i, i + n.src.length, n.cl ? "Thông tin chung của đề chùm" : "Đoạn này"); }
    }
    for (const c of root.querySelectorAll(".doc .q")) { const q = doc.qs.find(q => String(q.no) === c.dataset.no), ed = c.querySelector(".qedit"); if (!q?.span || !ed) continue; const x = secBtn(c, f, doc, q.span[0], q.span[1], "Câu " + (q.dno || q.no)); x.textContent = "</> Mã"; ed.after(x);
      if (GFX_RE().test(doc.text.slice(...q.span))) { const v = document.createElement("button"); v.type = "button"; v.className = "btn sm secBtn in veLai"; v.textContent = "🖼 Vẽ lại TikZ"; v.title = "AI đọc ảnh của câu rồi vẽ lại bằng TikZ, Thầy so hai hình rồi mới lưu (chỉ ADMIN thấy)"; v.onclick = e => { e.stopPropagation(); veLaiDlg(f, doc, q); }; x.after(v); }
      if (CO3D.test(doc.text.slice(...q.span))) { const v = document.createElement("button"); v.type = "button"; v.className = "btn sm secBtn in"; v.textContent = "🔄 Xoay hình"; v.title = "Đổi góc nhìn hình không gian rồi lưu (chỉ ADMIN thấy)"; x.after(v);
        v.onclick = e => { e.stopPropagation(); const old = doc.text.slice(...q.span); xoayDlg(old, `Câu ${q.dno || q.no}`, "💾 Lưu lên trang", async nw => { if (old.includes("\r\n")) nw = nw.replace(/\r?\n/g, "\r\n"); await loadAdminJs(); await window.LHMAdmin.saveMany(f.path, [{ old, new: nw, at: q.span[0] }], `Xoay hình câu ${q.dno || q.no} – ${f.path}`); toast("Đã lưu. Học sinh thấy sau 1–2 phút."); S.docs.delete(f.id); setTimeout(() => location.reload(), 900); }); }; }
      c._aiSol = box => { if (!box.querySelector(".aiSol")) aiSolBtn(box.querySelector(".lg>b") || box, () => secDialog(f, doc, q.span[0], q.span[1], "Lời giải câu " + (q.dno || q.no), aiSolQ), !!q.solution); };
      const open = c.querySelector(".solution:not([hidden])"); if (open?.childElementCount) c._aiSol(open); }
    // mã toàn dạng: gom mã của mọi câu trong dạng vào một ô để sửa một lượt
    for (const h of root.querySelectorAll(".doc .dangH[data-d]")) { const k = h.dataset.d;
      const qs = [...root.querySelectorAll(`.doc .q[data-d="${k}"]`)].map(c => doc.qs.find(q => String(q.no) === c.dataset.no)).filter(q => q?.span).sort((x, y) => x.span[0] - y.span[0]); if (!qs.length) continue;
      const x = document.createElement("button"); x.type = "button"; x.className = "btn sm secBtn in dangCode"; x.textContent = "</> Mã cả dạng"; x.title = `Lấy mã LaTeX của ${qs.length} câu trong dạng này để chép hoặc sửa một lượt (chỉ ADMIN thấy)`;
      x.onclick = e => { e.stopPropagation(); secDialog(f, doc, qs[0].span[0], qs[0].span[1], `Dạng ${k}: ${h.querySelector(".dt")?.textContent || ""} (${qs.length} câu)`, null, qs.map(q => q.span)); }; h.append(x); }
    // ví dụ mẫu: nút AI đặt cạnh từng nhãn "Lời giải"
    for (const p of root.querySelectorAll(".doc>.prose[data-k]")) {
      const t = texts[+p.dataset.k], hs = [...p.querySelectorAll(".ltGh")]; if (!t || !hs.length) continue;
      const rs = solRanges(t.n.src); if (rs.length !== hs.length) continue; // không khớp thì thôi, tránh sửa nhầm chỗ
      hs.forEach((h, k) => { const { stem, a, b } = rs[k]; aiSolBtn(h, () => secDialog(f, doc, t.i + a, t.i + b, "Lời giải ví dụ", aiSolV(stem)), true, true); });
    }
  }
  function aiSolBtn(at, go, has, after) {
    const x = document.createElement("button"); x.type = "button"; x.className = "btn sm secBtn in aiSol"; x.textContent = has ? "✨ AI viết lại lời giải" : "✨ AI viết lời giải"; x.title = "AI viết, Thầy xem trước và sửa mã rồi mới lưu (chỉ ADMIN thấy)";
    x.onclick = e => { e.stopPropagation(); go(); }; if (after) at.after(x); else at.append(x);
  }
  // vị trí từng lời giải của ví dụ trong mã LaTeX: từ sau nhãn "Lời giải" đến ví dụ, lời giải, khung hoặc mục kế tiếp
  function solRanges(src) {
    const t = src.replace(/(^|[^\\])%[^\n]*/g, (m, c) => c + " ".repeat(m.length - c.length)), out = []; let from = 0, cur = null, m, hd = false;
    const re = /\\(?:textbf|textit|emph)\{\s*(?:(Ví dụ|Bài mẫu)[^{}]*|(?:Hướng dẫn(?: giải)?|Gợi ý(?: trả lời)?|Lời giải|Bài giải|Giải)\s*[.:]?\s*)\}|\\(?:begin|end)\{(\w+)\}|\\(loigiai)\s*\{|\\(?:sub)*section\*?\s*\{|\\dangbt\b/gi;
    const close = e => { if (cur) { cur.b = e; out.push(cur); cur = null; } };
    while ((m = re.exec(t))) {
      if (m[2] && !SEC[m[2]]) continue; if (/^(hoatdong|lt)$/.test(m[2] || "")) hd = m[0][1] === "b";
      if (m[3]) { const e = rwBraceEnd(t, re.lastIndex - 1); if (e < 0) continue; if (!hd) { close(m.index); out.push({ stem: src.slice(from, m.index).trim(), a: re.lastIndex, b: e - 1 }); from = e; } re.lastIndex = e; continue; } // \loigiai{…} trong ví dụ; của hoạt động, luyện tập thì không có nút AI
      const lg = m[0].startsWith("\\text") || m[0].startsWith("\\emph") ? !m[1] : false; close(m.index);
      if (lg) cur = { stem: src.slice(from, m.index).trim(), a: re.lastIndex, b: 0 }; else from = re.lastIndex;
    }
    close(t.length);
    for (const o of out) { const s = src.slice(o.a, o.b); o.a += s.length - s.trimStart().length; o.b -= s.length - s.trimEnd().length; if (o.b < o.a) o.b = o.a; }
    return out;
  }
  // AI viết lại lời giải: chỉ đổi lời giải; đề, phương án, đáp án, hình giữ nguyên, không đạt thì báo và giữ bản cũ
  const wantFig = x => /tikz|(?<!\p{L})(hình|ảnh(?! hưởng)|vẽ|sơ đồ|đồ thị|minh h[oọ]a)/iu.test(x) && !/(không|bỏ|khỏi)\s+(cần\s+|vẽ\s+|thêm\s+|có\s+)*(hình|ảnh|tikz|vẽ|sơ đồ|đồ thị)|hình thức/i.test(x);
  const FIG = `\nVẼ HÌNH: thêm đúng MỘT hình minh họa bằng \\begin{tikzpicture}...\\end{tikzpicture} đặt TRONG \\loigiai, ở dòng riêng. Hình phải đúng số liệu của bài, rộng 7–9 cm, nét thick. Chỉ dùng TikZ lõi và thư viện arrows.meta, calc, positioning, angles, quotes, patterns, intersections, decorations.markings; KHÔNG dùng pgfplots, tkz-euclide, circuitikz, \\usetikzlibrary, \\includegraphics. Hàm lượng giác dùng radian, ví dụ plot (\\x, {sin(\\x r)}). Nhãn trên hình dùng kí hiệu trong $...$, không viết chữ tiếng Việt có dấu trong hình. Hình có sẵn giữ nguyên.`;
  const figEx = x => wantFig(x) ? x + FIG : x;
  const aiSolQ = async (cur, extra) => {
    const ai = fixTikz(await window.LHMAdmin.aiQuestion("vietloigiai", cur, figEx(extra))), nw = rwBuild(cur, ai, "sol"), why = nw ? rwCheck(cur, nw, "sol", wantFig(extra)) : "AI trả về sai định dạng"; if (why) throw Error(why); return nw;
  };
  const aiSolV = stem => async (cur, extra) => {
    const ai = fixTikz(await window.LHMAdmin.aiQuestion("vietloigiai", `\\begin{bt}\n${stem}\n\\loigiai{\n${cur}\n}\n\\end{bt}`, figEx(extra))), s = rwSol(ai); if (!s) throw Error("AI trả về sai định dạng");
    const blk = ai.slice(s[0], s[1]), nw = blk.slice(blk.indexOf("{") + 1, -1).trim();
    if (nw.length < 10) throw Error("AI trả về lời giải trống"); if (wantFig(extra) ? rwFigs(nw) < rwFigs(cur) : rwFigs(cur) !== rwFigs(nw)) throw Error("AI làm mất hoặc thêm hình"); return nw;
  };
  // hình đặt trong đề mà tô màu một đoạn chỉ được nhắc tới trong lời giải: dễ lộ đáp án. Trả tên các đoạn đó
  function loHinh(src) {
    const T = /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, out = new Set();
    for (const m of src.matchAll(/\\begin\{(vidumau|vd|ex|bt)\}([\s\S]*?)\\end\{\1\}/g)) {
      const b = m[2], k = b.search(/\\loigiai|\\text(?:it|bf)\{\s*(?:Lời giải|Giải|Hướng dẫn)/); if (k < 0) continue; const de = b.slice(0, k), d = de.replace(T, ""), g = b.slice(k).replace(T, "");
      for (const t of de.match(T) || []) for (const c of t.matchAll(/\\draw\s*\[([^\]]*)\]([^;]*);/g)) if (/blue|red|violet|orange|green|magenta/.test(c[1]))
        for (const s of c[2].matchAll(/\(([A-Z]'?\d?)\)\s*--\s*(?=\(([A-Z]'?\d?)\))/g)) { const x = s[1] + s[2], y = s[2] + s[1]; if (!d.includes(x) && !d.includes(y) && (g.includes(x) || g.includes(y))) out.add(g.includes(x) ? x : y); }
    }
    return [...out];
  }
  const loTxt = L => L.length ? `⚠️ Hình trong đề đang tô màu ${L.join(", ")}, đề không nhắc tới mà lời giải mới có: dễ lộ đáp án. Nên bỏ khỏi hình ở đề, chỉ vẽ trong lời giải.` : "";
  // lỗi cấu trúc hay gặp khi sửa tay: báo trước khi lưu
  function secBad(v) {
    const t = LX.stripComments(v), st = []; let d = 0;
    for (const m of t.matchAll(/\\(begin|end)\s*\{([^{}]+)\}/g)) if (m[1] === "begin") st.push(m[2]); else if (st.pop() !== m[2]) return `\\end{${m[2]}} không khớp với \\begin`;
    if (st.length) return `thiếu \\end{${st.pop()}}`;
    const u = t.replace(/\\[\\{}$]/g, ""); for (const c of u) { if (c === "{") d++; else if (c === "}" && --d < 0) return "thừa dấu }"; }
    if (d) return "thiếu dấu }"; if ((u.match(/\$/g) || []).length % 2) return "lẻ dấu $"; return "";
  }
  const loadChuan = () => window.LHMChuanHoa ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/chuanhoa.js?v=2"; s.onload = res; s.onerror = () => rej(Error("Không tải được bộ chuẩn hóa.")); document.head.append(s); });
  // 🔄 hình không gian xoay được: dữ liệu 3D nằm trong dòng "% 3D:" của khối tikzpicture, xoay xong viết lại mã
  const CO3D = /%[ \t]*3D:[ \t]*\{/;
  async function xoay(el, code, put) { el.innerHTML = ""; if (!CO3D.test(code)) return; try { await loadAdminJs(); await window.LHMAdmin.load3D(); const r = window.LHM3D.read(code); if (r) window.LHM3D.mount(el, r.sc, [r.az, r.el], put); return !!r; } catch (e) { el.textContent = "⚠️ " + e.message; } }
  // hình TikZ phẳng: cho dựng lại thành hình không gian xoay được
  const nut3D = (el, code, go) => { if (!code || CO3D.test(code)) return; el.innerHTML = '<p class="sm">Hình này là hình phẳng nên chưa xoay được. <button type="button" class="btn sm ve3d">🔄 Dựng hình xoay được</button></p>'; el.querySelector(".ve3d").onclick = go; };
  async function xoayDlg(src, title, ok, save) {
    const d = document.createElement("dialog"), P = [...src.matchAll(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g)].filter(m => CO3D.test(m[0])).map(m => ({ i: m.index, s: m[0], n: m[0] })); d.className = "examDlg lvDlg ppDlg";
    d.innerHTML = `<form method="dialog"><h3>🔄 Xoay hình – ${esc(title)}</h3>${P.map(() => '<div class="xoay"></div>').join("")}<p class="sm ppSt" role="status"></p><div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary ppSave" disabled>${ok}</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove()); const sv = d.querySelector(".ppSave"), st = d.querySelector(".ppSt");
    d.querySelectorAll(".xoay").forEach(async (el, k) => { if (await xoay(el, P[k].s, t => { P[k].n = t; sv.disabled = false; }) === false) el.textContent = "⚠️ Dữ liệu 3D của hình đã bị sửa hỏng, không xoay được."; });
    sv.onclick = async () => { let nw = src; for (const x of [...P].reverse()) nw = nw.slice(0, x.i) + x.n + nw.slice(x.i + x.s.length); sv.disabled = true; st.textContent = "⏳ Đang lưu…"; try { await save(nw); d.close(); } catch (e) { sv.disabled = false; st.textContent = "⚠️ Chưa lưu được: " + e.message; } };
  }
  // 🖼 Vẽ lại TikZ: AI đọc ảnh của câu, vẽ lại; Thầy so hai hình, sửa mã, chọn rồi lưu. Chỉ thay đúng lệnh \includegraphics, phần còn lại của câu giữ nguyên
  const GFX_RE = () => /\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  const anhPng = async url => { const im = new Image(); im.src = url; await im.decode(); const s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round((im.naturalWidth || 800) * s)), h = Math.max(1, Math.round((im.naturalHeight || 600) * s)), cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); return { mime: "image/png", b64: cv.toDataURL("image/png").split(",")[1] }; };
  // chỗ chèn hình mới: cuối dòng đang đặt con trỏ, không rơi vào giữa công thức, bảng, hình; đoạn chỉ gồm các khung (phương pháp, ví dụ…) thì hình luôn nằm trong khung
  function choHinh(v, p) {
    const B = secBlocks(v).filter((x, i, l) => !l.some(y => y !== x && y.a < x.a && y.b >= x.b)); let rest = "", o = 0, max = v.length; for (const b of B) { rest += v.slice(o, b.a); o = b.b; } rest += v.slice(o);
    if (B.length && !LX.stripComments(rest).trim()) { const b = B.filter(x => x.a <= p).pop() || B[0]; max = b.b - `\\end{${b.env}}`.length; const d = v.lastIndexOf("\n", max - 1) + 1; if (d > b.a && !v.slice(d, max).trim()) max = d; p = Math.max(b.a + 1, Math.min(p, max)); }
    const ho = t => { t = LX.stripComments(t).replace(/\\\\|\\\$/g, "").replace(/\$\$[\s\S]*?\$\$/g, ""); const n = r => (t.match(r) || []).length; if (n(/\\\[/g) !== n(/\\\]/g) || n(/\\\(/g) !== n(/\\\)/g) || n(/\$/g) % 2) return true;
      const st = []; for (const m of t.matchAll(/\\(begin|end)\{([^{}]+)\}/g)) m[1] === "begin" ? st.push(m[2]) : st.pop(); return st.some(e => !SEC[e] && !/^(itemize|enumerate|ex|bt|dl|itemchoice|document)$/.test(e)); };
    for (let q = p; q < max; q++) { const n = v.indexOf("\n", q); q = n < 0 ? max : n; if (q < max && !ho(v.slice(0, q))) return q; }
    return ho(v.slice(0, max)) ? -1 : max;
  }
  // 🖼 khung hình dùng chung cho Lý thuyết, Phương pháp, Ví dụ: chỉ đổi khung mã ta, Thầy xem rồi mới lưu
  function hinhBox(box, f, ta) {
    box.innerHTML = `<div class="row wrap"><select class="hbSel" aria-label="Hình cần làm"></select><input class="ppAsk" type="text" maxlength="500" placeholder="Mô tả hình (để trống: AI tự đọc nội dung), ví dụ: hình chóp S.ABCD có giao tuyến SO"><button type="button" class="btn sm primary hbGo"></button><button type="button" class="btn sm hbKey">🔑 Khóa AI</button></div><p class="muted sm hbTip"></p>
      <p class="sm hbSt" role="status"></p><div class="xoay"></div><div class="vlBox hbPrev" hidden></div><details class="vlC" hidden><summary class="sm">Xem, sửa mã TikZ</summary><textarea rows="10" spellcheck="false" aria-label="Mã TikZ của hình"></textarea></details>
      <div class="row end"><button type="button" class="btn sm hbUndo" hidden>↶ Bỏ hình vừa đưa vào</button><button type="button" class="btn sm primary hbPut" disabled>📥 Đưa hình vào khung mã</button></div>`;
    const $h = x => box.querySelector(x), sel = $h(".hbSel"), st = $h(".hbSt"), go = $h(".hbGo"), put = $h(".hbPut"), pv = $h(".hbPrev"), tc = $h(".vlC textarea"), un = $h(".hbUndo"), back = []; let L = [], x = null, code = "", busy = false, tm;
    const T = /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, scan = () => { const v = ta.value, tk = [...v.matchAll(T)].map(m => ({ i: m.index, s: m[0], tk: true })); let a = 0, b = 0;
      return [...[...v.matchAll(GFX_RE())].filter(m => !/(^|[^\\])%[^\n]*$/.test(v.slice(0, m.index)) && !tk.some(t => m.index > t.i && m.index < t.i + t.s.length)).map(m => ({ i: m.index, s: m[0], url: resolveImg(f, m[1].trim()), n: `🖼 Vẽ lại ảnh ${++a}: ${m[1].split("/").pop().slice(0, 30)}` })), ...tk.map(t => ({ ...t, n: `${CO3D.test(t.s) ? "🔄 Xoay hoặc vẽ lại" : "✏️ Vẽ lại"} hình TikZ ${++b}` }))]; };
    const bad = () => !/^\s*\\begin\{tikzpicture\}[\s\S]*\\end\{tikzpicture\}\s*$/.test(code) ? "mã phải là một khối tikzpicture" : secBad(code);
    const upd = () => { put.disabled = busy || !code || code === x?.s || !!bad(); go.disabled = sel.disabled = busy; tc.readOnly = busy; go.textContent = code && code !== x?.s ? "✨ Vẽ lại lần nữa" : x ? "✨ AI vẽ lại" : "✨ AI vẽ hình"; };
    const draw = () => { pv.hidden = !code && !x?.url; $h(".vlC").hidden = !code; const c = { tikz: [] }; pv.innerHTML = code ? LX.render(`\\begin{center}${code}\\end{center}`, c) : x?.url ? `<img src="${esc(x.url)}" alt="Ảnh đang có">` : ""; drawFigures(pv, c); };
    const quay = () => { const y = x; nut3D($h(".xoay"), code, () => busy || ve(true)); if (CO3D.test(code) || !code) xoay($h(".xoay"), code, t => { if (busy || x !== y) return; code = tc.value = t; draw(); upd(); }); };
    const pick = () => { x = sel.value === "" ? null : L[+sel.value]; code = tc.value = x?.tk ? x.s : ""; st.textContent = x && !x.tk && !x.url ? "⚠️ Không tìm thấy tệp ảnh này." : ""; $h(".hbTip").textContent = x ? "Hình mới sẽ thay đúng hình đang chọn, phần chữ giữ nguyên." : "Bấm vào khung mã để đặt con trỏ ở chỗ cần hình. Hình được chèn ngay dưới dòng đó; không đặt thì ví dụ chèn ở cuối đề, phần khác chèn ở cuối phần."; draw(); quay(); upd(); };
    const list = () => { L = scan(); const p = ta.selectionStart, k = L.findIndex(y => p > y.i && p < y.i + y.s.length); sel.innerHTML = `<option value="">➕ Vẽ hình mới tại con trỏ</option>` + L.map((y, i) => `<option value="${i}">${esc(y.n)}</option>`).join(""); if (k >= 0) sel.value = k; pick(); };
    sel.onchange = pick; $h(".hbKey").onclick = () => askAiKey(st); $h(".ppAsk").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (!busy) go.click(); } };
    sel.onfocus = () => { if (!busy && scan().map(y => y.s).join() !== L.map(y => y.s).join()) list(); }; // mã đã đổi: lập lại danh sách hình
    tc.oninput = () => { code = tc.value; clearTimeout(tm); upd(); const b = bad(); st.textContent = b ? "⚠️ Mã có lỗi: " + b + "." : ""; if (!b) tm = setTimeout(draw, 900); };
    const at = () => { const v = ta.value; return v.slice(x.i, x.i + x.s.length) === x.s ? x.i : v.indexOf(x.s); };
    go.onclick = () => ve(false);
    const ve = async ep => {
      const v = ta.value, i = x ? at() : choHinh(v, ta.selectionStart); if (i < 0) return st.textContent = x ? "⚠️ Hình này không còn trong khung mã. Thầy chọn lại." : "⚠️ Không tìm được chỗ chèn hình. Thầy đặt con trỏ ở dòng khác."; if (x && !x.tk && !x.url) return;
      const z = i + (x ? x.s.length : 0), src = v.slice(Math.max(0, i - 6000), i) + (x ? "[ẢNH CẦN VẼ LẠI]" : "\n[VỊ TRÍ HÌNH]\n") + v.slice(z, z + 6000); busy = true; upd(); st.textContent = "⏳ AI đang đọc nội dung và vẽ hình, khoảng 20–60 giây…"; let msg;
      try { await loadAdminJs(); const r = await window.LHMAdmin.aiVeLai(src, x?.url ? await anhPng(x.url) : null, "bai", $h(".ppAsk").value.trim(), code, ep); code = tc.value = fixTikz(r.code).trim(); const b = bad(); msg = b ? "⚠️ Mã AI viết bị lỗi: " + b + ". Thầy bấm vẽ lại." : (r.notes.length ? "⚠️ AI lưu ý: " + r.notes.join(" · ") + ". " : "✅ ") + "Thầy xem hình có đúng nội dung không, rồi bấm 📥 đưa vào khung mã."; const cu = loHinh(v), lo = b ? [] : loHinh(v.slice(0, i) + "\n" + code + "\n" + v.slice(z)).filter(s => !cu.includes(s) || x); if (lo.length) msg = loTxt(lo) + " Thầy ghi \"không vẽ " + lo.join(", ") + "\" rồi bấm vẽ lại."; }
      catch (e) { msg = "⚠️ " + (e.message || e); }
      busy = false; if (!box.isConnected) return; draw(); quay(); upd(); st.textContent = msg;
    };
    const doi = (v, a, b) => { ta.value = v; ta.dispatchEvent(new Event("input")); if (a != null) { ta.setSelectionRange(a, a); ta.blur(); ta.focus(); ta.setSelectionRange(a, b); } };
    put.onclick = () => {
      const v = ta.value, i = x ? at() : choHinh(v, ta.selectionStart), c = code.trim(); if (ta.readOnly || i < 0) return st.textContent = "⚠️ Chưa đưa vào được, Thầy chọn lại hình hoặc đặt lại con trỏ.";
      const z = i + (x ? x.s.length : 0), A = v.slice(0, i), Z = v.slice(z), one = x && !x.tk && /(^|\n)[ \t]*$/.test(A) && /^[ \t]*(\n|$)/.test(Z) && !/\\begin\{(center|figure)\}[^\n]*\s*$/.test(A), ct = `\\begin{center}\n${c}\n\\end{center}`, t = x ? (one ? ct : c) : (/(^|\n)$/.test(A) ? "" : "\n") + ct + (/^\s*\n/.test(Z) ? "" : "\n");
      back.push(v); un.hidden = false; doi(A + t + Z, i, i + t.length); list(); sel.value = ""; pick(); st.textContent = "✅ Đã đưa hình vào khung mã, chưa lưu. Thầy xem bản xem trước rồi bấm 💾 Lưu lên trang.";
    };
    un.onclick = () => { if (ta.readOnly) return; doi(back.pop()); un.hidden = !back.length; list(); st.textContent = "Đã bỏ hình vừa đưa vào."; };
    { const v = ta.value, p = ta.selectionStart, k = v.search(/\\loigiai(?![a-zA-Z])|\\(?:textbf|textit|emph)\{\s*(?:Lời giải|Bài giải|Giải|Hướng dẫn)/); // ví dụ mà Thầy chưa đặt con trỏ: mặc định vẽ vào cuối đề, không rơi vào lời giải
      if ((p === 0 || p === v.length) && k > 0 && (v.match(/\\begin\{(vidumau|vd)\}/g) || []).length === 1 && v.lastIndexOf("\\begin{v", k) >= 0) { const e = v.slice(0, k).trimEnd().length; ta.setSelectionRange(e, e); } }
    list();
  }
  function veLaiDlg(f, doc, q) {
    const old = doc.text.slice(...q.span), lg = rwSol(old), L = [...old.matchAll(GFX_RE())].filter(m => !/(^|[^\\])%[^\n]*$/.test(old.slice(0, m.index))).map(m => ({ i: m.index, s: m[0], url: resolveImg(f, m[1].trim()), giai: !!lg && m.index > lg[0] && m.index < lg[1], code: "", notes: [], use: false }));
    if (!L.length) return toast("Câu này không có ảnh."); const d = document.createElement("dialog"); d.className = "examDlg lvDlg ppDlg"; let k = 0;
    d.innerHTML = `<form method="dialog"><h3>🖼 Vẽ lại TikZ – Câu ${esc(String(q.dno || q.no))}</h3>${L.length > 1 ? `<div class="row wrap vlTabs">${L.map((x, i) => `<button type="button" class="btn sm" data-k="${i}">Ảnh ${i + 1}${x.giai ? " (lời giải)" : ""}</button>`).join("")}</div>` : ""}
      <div class="row wrap"><input class="ppAsk" type="text" maxlength="500" placeholder="Yêu cầu thêm (tuỳ chọn), ví dụ: tô mặt (SAB), SB là nét khuất"><button type="button" class="btn sm primary vlGo">✨ AI vẽ lại</button><button type="button" class="btn sm vlKey">🔑 Khóa AI</button></div>
      <p class="sm ppSt" role="status"></p><div class="vlTwo"><div><b>Ảnh gốc</b><div class="vlBox vlOld"></div></div><div><b>Hình TikZ</b><div class="vlBox vlNew"></div></div></div><div class="xoay"></div>
      <label class="vlUse"><input type="checkbox" disabled> Dùng hình TikZ này thay ảnh gốc</label>
      <details class="vlC"><summary class="sm">Xem, sửa mã TikZ</summary><textarea rows="12" spellcheck="false" aria-label="Mã TikZ"></textarea></details>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary ppSave" disabled>💾 Lưu lên trang</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const $v = s => d.querySelector(s), st = $v(".ppSt"), ta = $v("textarea"), use = $v(".vlUse input"), sv = $v(".ppSave"), go = $v(".vlGo"); let busy = false;
    const draw = () => { const x = L[k], c = { tikz: [] }, el = $v(".vlNew"); el.innerHTML = x.code ? LX.render(`\\begin{center}${x.code}\\end{center}`, c) : '<p class="muted sm">Chưa vẽ.</p>'; drawFigures(el, c); }, quay = () => { const x = L[k]; nut3D($v(".xoay"), x.code, () => busy || ve(true)); if (CO3D.test(x.code) || !x.code) xoay($v(".xoay"), x.code, t => { if (busy || L[k] !== x) return; x.code = ta.value = t; draw(); upd(); }); };
    const bad = x => !/^\s*\\begin\{tikzpicture\}[\s\S]*\\end\{tikzpicture\}\s*$/.test(x.code) ? "mã phải là một khối tikzpicture" : secBad(x.code);
    const upd = () => { const x = L[k], b = x.code && bad(x); use.disabled = busy || !x.code || !!b; if (b) x.use = false; use.checked = x.use; sv.disabled = busy || !L.some(y => y.use); go.disabled = busy; go.textContent = x.code ? "✨ Vẽ lại lần nữa" : "✨ AI vẽ lại"; ta.readOnly = busy; d.querySelectorAll(".vlTabs button").forEach((t, i) => { t.classList.toggle("primary", i === k); t.disabled = busy; }); return b; };
    const open = i => { k = i; const x = L[k]; $v(".vlOld").innerHTML = x.url ? `<img src="${esc(x.url)}" alt="Ảnh gốc">` : '<p class="err sm">Không tìm thấy tệp ảnh.</p>'; ta.value = x.code; st.textContent = x.notes.length ? "⚠️ AI lưu ý: " + x.notes.join(" · ") : ""; draw(); quay(); upd(); };
    d.querySelectorAll(".vlTabs button").forEach(b => b.onclick = () => open(+b.dataset.k));
    $v(".ppAsk").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (!busy) go.click(); } };
    $v(".vlKey").onclick = () => askAiKey(st);
    let tm; ta.oninput = () => { const x = L[k]; x.code = ta.value; x.use = false; clearTimeout(tm); const b = upd(); st.textContent = b ? "⚠️ Mã có lỗi: " + b + "." : ""; if (!b) tm = setTimeout(draw, 900); };
    use.onchange = () => { L[k].use = use.checked; upd(); };
    go.onclick = () => ve(false);
    const ve = async ep => {
      const x = L[k]; if (!x.url) return st.textContent = "⚠️ Không tìm thấy tệp ảnh của câu này."; busy = true; upd(); st.textContent = "⏳ AI đang đọc ảnh và vẽ lại, khoảng 20–60 giây…"; let msg;
      try { await loadAdminJs(); const r = await window.LHMAdmin.aiVeLai(old.slice(0, x.i) + "[ẢNH CẦN VẼ LẠI]" + old.slice(x.i + x.s.length), await anhPng(x.url), x.giai, $v(".ppAsk").value.trim(), x.code, ep); x.code = fixTikz(r.code).trim(); x.notes = r.notes; x.use = false; const b = bad(x);
        msg = b ? "⚠️ Mã AI viết bị lỗi: " + b + ". Thầy bấm vẽ lại." : (x.notes.length ? "⚠️ AI lưu ý: " + x.notes.join(" · ") + ". " : "✅ ") + "Thầy so hai hình: điểm, nét khuất, kí hiệu, số liệu. Đúng thì đánh dấu dùng rồi bấm Lưu."; }
      catch (e) { msg = "⚠️ " + (e.message || e); }
      busy = false; if (!d.isConnected) return; ta.value = x.code; draw(); quay(); upd(); st.textContent = msg;
    };
    sv.onclick = async () => {
      let nw = old; for (const x of [...L].reverse()) if (x.use) { const a = nw.slice(0, x.i), z = nw.slice(x.i + x.s.length), one = /(^|\n)[ \t]*$/.test(a) && /^[ \t]*(\r?\n|$)/.test(z) && !/\\begin\{center\}\s*$/.test(a); // ảnh đứng riêng một dòng: canh giữa như ảnh cũ
        nw = a + (one ? `\\begin{center}\n${x.code.trim()}\n\\end{center}` : x.code.trim()) + z; } // thay từ dưới lên để vị trí không lệch
      if (secBad(nw) && secBad(nw) !== secBad(old)) return st.textContent = "⚠️ Chưa lưu: " + secBad(nw) + ".";
      if (old.includes("\r\n")) nw = nw.replace(/\r?\n/g, "\r\n"); busy = true; upd(); st.textContent = "💾 Đang lưu…";
      try { await loadAdminJs(); await window.LHMAdmin.saveMany(f.path, [{ old, new: nw, at: q.span[0] }], `Vẽ lại hình TikZ câu ${q.dno || q.no} – ${f.path}`); toast("Đã lưu. Học sinh thấy sau 1–2 phút."); S.docs.delete(f.id); setTimeout(() => { d.close(); location.reload(); }, 900); }
      catch (e) { busy = false; upd(); st.textContent = "⚠️ Chưa lưu được: " + e.message; }
    };
    open(0);
  }
  // ✨ Soạn loại còn thiếu: AI soạn, AI giải lại độc lập để đối chiếu, Thầy duyệt từng câu; put(codes) đưa câu đã duyệt vào khung mã
  function soanPanel(box, f, title, dang, getSrc, put) {
    const CH = window.LHMChuanHoa, T = ["TN", "DS", "TLN", "TL"], qsOf = s => LX.parseDoc(s).filter(x => x.t === "q").map(x => x.q), have = {}; for (const q of qsOf(getSrc())) have[q.type] = (have[q.type] || 0) + 1;
    box.innerHTML = `<div class="row wrap">${T.map(t => `<label class="sm">${CH.NAME[t]} <span class="muted">(có ${have[t] || 0})</span> <input type="number" data-t="${t}" min="0" max="6" value="${have[t] || t === "TL" ? 0 : 2}"></label>`).join("")}</div>
      <div class="row wrap"><input class="soanAsk" type="text" maxlength="500" placeholder="Yêu cầu thêm (tuỳ chọn), ví dụ: mức vận dụng, bối cảnh thực tế"><label class="sm soanF"><input type="checkbox" class="soanFig" checked> Vẽ hình TikZ</label><button type="button" class="btn sm primary soanGo">✨ AI soạn</button><button type="button" class="btn sm soanKey">🔑 Khóa AI</button></div><p class="sm soanSt" role="status"></p><div class="soanL"></div><div class="row end"><button type="button" class="btn sm soanCopy" hidden></button><button type="button" class="btn sm primary soanPut" hidden></button></div>`;
    const $b = x => box.querySelector(x), st = $b(".soanSt"), go = $b(".soanGo"), L = $b(".soanL"), pb = $b(".soanPut"), cp = $b(".soanCopy"); let items = [];
    const count = () => { const k = items.filter(x => x.ok).length; pb.hidden = cp.hidden = !items.length; cp.textContent = `📋 Chép mã cả ${items.length} câu (kể cả hình)`; pb.disabled = !k; pb.textContent = k ? `📥 Đưa ${k} câu đã duyệt vào khung mã` : "Chưa duyệt câu nào"; };
    const key = q => q.type === "TN" ? "ABCD"[q.answer] || "" : q.type === "DS" ? q.answer.map(x => x ? "Đ" : "S").join("") : q.type === "TLN" ? String(q.answer).replace(/\{,\}/g, ",") : "";
    const num = x => { const s = String(x).replace(/\{,\}/g, ".").replace(",", ".").replace(/−/g, "-"), m = /^\s*(-?[\d.]+)\s*\/\s*([\d.]+)\s*$/.exec(s); return m ? m[1] / m[2] : parseFloat(s); };
    const eq = (t, a, b) => !!a && !!b && (t === "TLN" ? Math.abs(num(a) - num(b)) < 1e-9 : a.toUpperCase().replace(/[\s,]/g, "") === b.toUpperCase().replace(/[\s,]/g, ""));
    const nice = (t, a) => t === "DS" && /^[ĐS]{4}$/.test(a) ? [...a].map((v, k) => `${"abcd"[k]}) ${v === "Đ" ? "Đúng" : "Sai"}`).join(", ") : a || "không ghi rõ";
    const bare = q => q.stem + (q.type === "TN" || q.type === "DS" ? "\n" + q.options.map((o, i) => (q.type === "TN" ? "ABCD"[i] + ". " : "abcd"[i] + ") ") + o.text).join("\n") : "");
    // đối chiếu: đáp án đã ghi, kết luận trong lời giải, AI giải lại (lệch thì giải lại lần hai). Hai lần giải cùng ra một kết quả mới tin
    async function verify(x) {
      const q = x.q, t = q.type, A = key(q), B = CH.conclude(q); x.sol = B; x.re = []; x.st = t === "TL" ? "tl" : "none"; if (t === "TL") return;
      const solve = async () => { const r = await window.LHMAdmin.aiGiai(bare(q), t); if (r) x.re.push(r); return r; };
      const C = await solve(); if (!C) return; if (eq(t, A, C) && (!B || eq(t, A, B))) { x.st = "ok"; return; }
      x.st = "bad"; const D = await solve();
      if (eq(t, C, D) && eq(t, C, B) && t !== "TN") { const s = CH.setKey(x.code, B), n = qsOf(s)[0]; if (n && eq(t, key(n), C)) { x.old = A; x.code = s; x.q = n; x.st = "fix"; x.w = CH.run(s, 1, dang).warns.map(y => y[1]); } }
    }
    const noTikz = s => s.replace(/\\begin\{center\}\s*\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}\s*\\end\{center\}|\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, ""); // AI tự chèn hình khi soạn: bỏ, máy vẽ lại sau khi chốt đáp án
    const each = async (l, n, fn) => { const q = [...l]; await Promise.all([...Array(n)].map(async () => { while (q.length) await fn(q.shift()); })); };
    // hình minh họa: dùng bộ vẽ TikZ của khung Sửa câu; vẽ sau khi chốt đáp án nên không đổi đề, lời giải
    const DK = "Hình chỉ thể hiện dữ kiện đề bài cho, không ghi kết quả.", noFig = s => s.replace(/\n[ \t]*\\begin\{center\}\s*\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}\s*\\end\{center\}/, "");
    async function draw(x, must) {
      const c0 = noFig(x.code), t = fixTikz(await window.LHMAdmin.aiTikz(c0, must ? DK : DK + " Nếu câu này không cần hình để hiểu đề thì chỉ trả về chữ KHONG.")), m = /\n[ \t]*\\(choiceTF|choice|shortans|loigiai)(?![A-Za-z])/.exec(c0); if (!m) return;
      const s = c0.slice(0, m.index) + "\n\t\\begin{center}\n" + t.trim() + "\n\t\\end{center}" + c0.slice(m.index), q = qsOf(s)[0]; if (secBad(s) || !q || q.type !== x.q.type) throw Error("mã hình bị lỗi"); x.code = s; x.q = q;
    }
    box.onkeydown = e => { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); if (e.target.type !== "checkbox" && !go.disabled) go.click(); } };
    $b(".soanKey").onclick = () => askAiKey(st);
    L.onchange = e => { const i = e.target.dataset?.i; if (i == null) return; items[i].ok = e.target.checked; count(); };
    cp.onclick = () => copyText(items.map(x => (x.ok ? "" : "% Câu AI soạn, chưa duyệt đáp án\n") + x.code).join("\n\n")).then(() => toast(`Đã chép mã ${items.length} câu.`), () => toast("Máy chặn sao chép. Thầy bấm 📥 đưa câu vào khung mã rồi chép từ đó."));
    L.onclick = async e => { const b = e.target.closest("button[data-h]"); if (!b) return; if (b.dataset.h === "ma") return copyText(items[+b.dataset.i].code).then(() => toast("Đã chép mã câu này."), () => toast("Máy chặn sao chép.")); const i = +b.dataset.i, x = items[i], at = L.children[i];
      if (b.dataset.h === "bo") { x.code = noFig(x.code); x.q = qsOf(x.code)[0]; return card(i); }
      if (b.dataset.h === "xoay") return xoayDlg(x.code, "câu AI soạn", "✅ Dùng góc này", async nw => { const q = qsOf(nw)[0]; if (!q || items[i] !== x) throw Error("câu đã thay đổi"); x.code = nw; x.q = q; card(i); });
      at.querySelectorAll("button[data-h]").forEach(y => y.disabled = true); b.textContent = "⏳ Đang vẽ…"; try { await draw(x, true); } catch (er) { toast("Chưa vẽ được hình: " + (er.message || er)); } if (items[i] === x) card(i); };
    pb.onclick = () => { const ok = items.filter(x => x.ok); if (!ok.length) return; put(ok.map(x => x.code.replace(/^(\\begin\{(?:ex|bt)\})/, "$1\n% Câu AI soạn, giáo viên đã duyệt"))); items = []; L.innerHTML = ""; st.textContent = ""; count(); box.hidden = true; };
    go.onclick = async () => {
      const want = {}; let sum = 0; for (const t of T) sum += want[t] = Math.max(0, Math.min(6, Math.round(+$b(`[data-t="${t}"]`).value) || 0));
      if (!sum) return st.textContent = "Thầy nhập số câu cần soạn."; if (sum > 10) return st.textContent = "Mỗi lần soạn tối đa 10 câu để dễ duyệt.";
      if (items.length && !confirm(`Bỏ ${items.length} câu đang chờ duyệt để soạn lại?`)) return;
      go.disabled = true; items = []; L.innerHTML = ""; count(); let note = "";
      try {
        st.textContent = `⏳ AI đang soạn ${sum} câu, có thể mất vài phút…`; await loadAdminJs(); await loadAskJs();
        const old = qsOf(getSrc()), tidy = x => LX.stripComments(x).replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}|\\includegraphics(\[[^\]]*\])?\{[^}]*\}/g, "[hình]").replace(/\s+/g, " ").trim(), src = getSrc(), by = {}; let sample = "";
        for (const x of LX.parseDoc(src)) if (x.t === "q") { by[x.q.type] = (by[x.q.type] || 0) + 1; const s = LX.stripComments(src.slice(...x.q.span)); if (by[x.q.type] <= 3 && !/tikzpicture|includegraphics/.test(s) && sample.length + s.length < 12000) sample += s + "\n\n"; }
        const name = dang || title.replace(/^Dạng \d+:\s*|\s*\(\d+ câu\)$/g, ""), ctx = `MÔN: ${f.subject} ${f.grade} (chương trình Việt Nam 2018)\nBÀI: ${lessonName(f.lesson || f.chapter)}\nDẠNG: ${name}`;
        const left = { ...want }, seen = new Set(old.map(q => tidy(q.stem).toLowerCase())), fig = $b(".soanFig").checked || wantFig($b(".soanAsk").value), must = wantFig($b(".soanAsk").value), bad = []; let drop = 0, redo = 0;
        for (let k = 0; k < 2 && T.some(t => left[t] > 0); k++) { // lượt 2: soạn bù câu thiếu và câu lệch đáp án
          const need = { ...left }; if (k) st.textContent = `⏳ Đang soạn bù ${T.reduce((a, t) => a + need[t], 0)} câu chưa đạt…`; let r;
          try { r = await window.LHMAdmin.aiSoan(ctx, need, sample || "(không có)", [...seen].map(x => "- " + x.slice(0, 220)).join("\n").slice(0, 15000), $b(".soanAsk").value.trim()); } catch (e) { if (!k) throw e; break; }
          const got = [];
          for (const c of r.codes) { const n = CH.run(CH.steps(CH.run(noTikz(c), 1, dang).text), 1, dang), q = qsOf(n.text)[0], id = q && tidy(q.stem).toLowerCase();
            if (!q || n.total !== 1 || !(need[q.type] > 0) || seen.has(id) || secBad(n.text) || /tikzpicture|includegraphics/.test(n.text)) { drop++; continue; }
            need[q.type]--; seen.add(id); const m = window.LHMAsk?.sim?.badMath?.(q.solution) || ""; got.push({ code: n.text, q, ok: false, w: [...n.warns.map(x => x[1]), ...(m ? ["xem lại phép tính: " + m] : [])], re: [], st: "none" }); }
          let done = 0; const say = () => { st.textContent = `⏳ AI đang giải lại từng câu để đối chiếu đáp án (${done}/${got.length})…`; }; if (got.length) say();
          await each(got, 2, async x => { try { await verify(x); } catch (e) { x.err = e.message || String(e); } done++; say(); });
          for (const x of got) if (x.st === "bad") { bad.push(x); redo++; } else { items.push(x); left[x.q.type]--; }
        }
        for (const x of bad) if (left[x.q.type] > 0) { left[x.q.type]--; redo--; items.push(x); } // soạn bù vẫn thiếu: đưa câu lệch cho Thầy xem, có cảnh báo
        if (!items.length) throw Error("AI không trả về câu nào dùng được. Thầy bấm lại lần nữa.");
        if (fig) { let k = 0; await each(items, 2, async x => { st.textContent = `⏳ Đang vẽ hình cho câu cần hình (${++k}/${items.length})…`; try { await draw(x, must); } catch (e) { console.warn(e); } }); }
        const miss = T.filter(t => left[t] > 0).map(t => `${left[t]} ${CH.NAME[t]}`).join(", "), nb = items.filter(x => x.st === "bad").length;
        st.textContent = `✅ AI soạn ${items.length} câu.${redo ? ` Đã tự loại ${redo} câu lệch đáp án.` : ""}${drop ? ` Đã bỏ ${drop} câu trùng hoặc sai mẫu.` : ""}${miss ? ` Còn thiếu ${miss}.` : ""}${nb ? ` ⚠️ ${nb} câu còn lệch đáp án, không nên dùng khi chưa sửa.` : ""} Thầy đọc đề, hình, lời giải rồi đánh dấu từng câu đúng. Câu không đánh dấu sẽ không được đưa vào.`;
      } catch (e) { st.textContent = "⚠️ " + (e.message || e); }
      go.disabled = false; count(); L.innerHTML = items.map(() => "<div></div>").join(""); items.forEach((x, i) => card(i));
    };
    function card(i) {
      const x = items[i], q = x.q, t = q.type, c = { tikz: [] }, el = L.children[i], has = /\\begin\{tikzpicture\}/.test(x.code), N = a => esc(nice(t, a)), all = `đáp án ghi <b>${N(x.old || key(q))}</b>, lời giải ra <b>${N(x.sol)}</b>, AI giải lại ra <b>${x.re.map(N).join("</b>, rồi <b>") || "chưa có"}</b>`;
      const note = { tl: "Câu tự luận, máy không đối chiếu được.", none: "⚠️ AI chưa giải lại câu này" + (x.err ? " (" + esc(x.err) + ")" : "") + ". Thầy kiểm tra kĩ.", ok: "✅ AI giải lại độc lập ra cùng đáp án.", fix: "🔧 Đã sửa đáp án cho khớp: " + all + ".", bad: "⚠️ Kết quả lệch nhau: " + all + ". Không nên dùng câu này khi chưa sửa." }[x.st];
      el.className = "soanQ" + (x.st === "bad" ? " bad" : "");
      el.innerHTML = `${questionHTML({ ...q, no: "", dno: "" }, f, c, "practice")}<p><b>Đáp án: ${t === "TL" ? "xem lời giải" : N(key(q))}</b></p><div>${rich(q.solution, f, c)}</div><p class="sm">${note}${x.w.length ? " ⚠️ " + esc(x.w.join("; ")) + "." : ""}</p>
        <div class="row wrap"><button type="button" class="btn sm" data-h="ve" data-i="${i}">🖼 ${has ? "Vẽ lại hình TikZ" : "Vẽ hình TikZ"}</button><button type="button" class="btn sm" data-h="ma" data-i="${i}">📋 Chép mã</button>${has ? `<button type="button" class="btn sm" data-h="bo" data-i="${i}">Bỏ hình</button>${CO3D.test(x.code) ? `<button type="button" class="btn sm" data-h="xoay" data-i="${i}">🔄 Xoay hình</button>` : ""}<span class="muted sm">Hình do AI vẽ, Thầy xem có đúng đề không.</span>` : ""}</div><label><input type="checkbox" data-i="${i}"${x.ok ? " checked" : ""}> Tôi đã kiểm tra, đáp án đúng</label>`;
      lazyTypeset(el); drawFigures(el, c);
    }
  }
  function secDialog(f, doc, a, b, title, ai, spans) { // spans: nhiều đoạn rời nhau (mã toàn một dạng), ghép bằng dòng phân cách SEP
    const olds = spans ? spans.map(s => doc.text.slice(s[0], s[1])) : null, SEP = "\n%%=== HẾT CÂU, GIỮ NGUYÊN DÒNG NÀY ===\n", old = spans ? olds.join(SEP) : doc.text.slice(a, b), d = document.createElement("dialog"); d.className = "examDlg lvDlg ppDlg";
    const lt = f.kind === "lt" && !ai && !/\\begin\{(ex|bt)\}/.test(old), sec = lt ? ([...LX.stripComments(doc.text.slice(0, a)).matchAll(/\\(?:subsubsection|subsection|paragraph)\*?\s*\{([^{}]*)\}/g)].pop() || [])[1] || "" : ""; // mục lý thuyết: tên mục là tiêu đề gần nhất phía trên
    const isQ = !ai && /^\s*\\begin\{(ex|bt)\}/.test(old);
    d.innerHTML = `<form method="dialog"><h3>✏️ ${esc(title)}</h3><p class="muted sm">${esc(f.path)}</p>
      <div class="row wrap"><button type="button" class="btn sm secCopy">📋 Chép mã LaTeX</button><a class="btn sm" target="_blank" rel="noopener" href="${ghUrl(f, doc, a, b)}">🐙 Mở đúng dòng trên GitHub</a>${isQ ? "" : '<button type="button" class="btn sm secHinh">🖼 Hình</button>'}${isQ ? '<button type="button" class="btn sm primary secNorm" title="Đưa từng câu về đúng mẫu: trắc nghiệm, đúng/sai, trả lời ngắn, tự luận. Không đổi nội dung, đáp án; báo câu thiếu đáp án, lời giải">🧹 Chuẩn hóa</button><button type="button" class="btn sm secNormUndo" hidden>↶ Bản trước</button>' : ""}${isQ && spans ? '<button type="button" class="btn sm secSoan" title="AI soạn câu mới cho loại câu dạng này còn thiếu. Thầy duyệt đáp án từng câu rồi mới đưa vào khung mã">✨ Soạn loại còn thiếu</button>' : ""}</div>${isQ && spans ? '<div class="soanBox" hidden></div>' : ""}${isQ ? "" : '<div class="soanBox hinhBox" hidden></div>'}${ai ? `
      <div class="row wrap"><input class="ppAsk" type="text" placeholder="Yêu cầu thêm (tuỳ chọn), ví dụ: ngắn hơn, giải từng bước, thêm cách 2"><button type="button" class="btn sm primary ppRun">✨ AI viết lại lời giải</button><button type="button" class="btn sm ppUndo" hidden>↶ Bản trước</button><button type="button" class="btn sm ppKey">🔑 Khóa AI</button></div>` : ""}
${lt ? `
      <details class="ltSec"><summary class="btn sm">📒 Viết lại mục « ${esc(sec || title)} » bằng NotebookLM</summary><div class="row wrap" style="margin-top:6px"><button type="button" class="btn sm ltSecP">📒 Prompt cho mục này</button><span class="muted sm">Dán câu trả lời của NotebookLM vào ô dưới, chọn Gộp hoặc Thay mục. Hình của mục được giữ nguyên, kết quả vào khung mã để xem trước, bấm 💾 mới lưu.</span></div>
      <textarea class="ltSecIn" rows="5" spellcheck="false" placeholder="Dán câu trả lời của NotebookLM cho mục này"></textarea><div class="row wrap"><button type="button" class="btn sm primary ltSecGo" data-m="gop" title="Lấy bản mới, giữ thêm các ý nhỏ (\\paragraph) bản mới không có và mọi hình cũ">📥 Gộp</button><button type="button" class="btn sm ltSecGo" data-m="thay" title="Thay nội dung mục bằng bản mới, vẫn giữ mọi hình cũ">📥 Thay mục (giữ hình)</button><button type="button" class="btn sm ltSecUndo" hidden>↶ Bản trước</button></div></details>` : ""}
      <p class="sm ppSt" role="status"></p><p class="sm secLo" role="status" hidden></p><div class="secWarn" hidden></div><div class="ppTwo"><textarea class="ppCode" spellcheck="false" aria-label="Mã LaTeX"></textarea><div class="prose ppPrev"></div></div>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary ppSave" disabled>💾 Lưu lên trang</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const $s = x => d.querySelector(x), ta = $s("textarea.ppCode"), st = $s(".ppSt"), sv = $s(".ppSave"); ta.value = old; const base = ta.value; // ô nhập đổi xuống dòng \r\n thành \n
    const show = () => {
      const c = { tikz: [] }, box = $s(".ppPrev"), bad = secBad(ta.value), was = secBad(old); // mã cũ vốn đã có lỗi thì không chặn
      box.innerHTML = LX.parseDoc(ta.value).map(n => n.t === "q" ? questionHTML({ ...n.q, no: "", dno: "" }, f, c, "practice") + (n.q.solution ? `<p><b>Lời giải</b></p><div>${rich(n.q.solution, f, c)}</div>` : "") : n.t === "h" ? `<h3>${rich(n.src, f, c)}</h3>` : rich(n.src, f, c)).join("");
      lazyTypeset(box); drawFigures(box, c); st.textContent = bad ? "⚠️ Mã có lỗi: " + bad + "." : ""; const lo = $s(".secLo"); lo.textContent = loTxt(loHinh(ta.value)); lo.hidden = !lo.textContent; sv.disabled = !ta.value.trim() || ta.value === base || (!!bad && bad !== was);
    };
    let tm; ta.oninput = () => { clearTimeout(tm); sv.disabled = true; tm = setTimeout(show, 400); }; show();
    if (lt) { const un = $s(".ltSecUndo"), back = [];
      $s(".ltSecP").onclick = () => ltPromptDlg(f, ta.value, sec || title);
      un.onclick = () => { ta.value = back.pop(); un.hidden = !back.length; show(); };
      d.querySelectorAll(".ltSecGo").forEach(bt => bt.onclick = () => { const nw = $s(".ltSecIn").value.trim(); if (!nw) return st.textContent = "Chưa dán câu trả lời của NotebookLM.";
        if (LX.isPrompt(nw)) return st.textContent = "⚠️ Đây là prompt 📒, chưa phải câu trả lời của NotebookLM. Thầy dán prompt vào NotebookLM rồi chép câu trả lời dán vào đây.";
        const r = LX.ltSecMerge(ta.value, nw, bt.dataset.m, sec || title), I = r.info; back.push(ta.value); un.hidden = false; ta.value = r.text; show();
        st.textContent = `✅ Đã ${bt.dataset.m === "gop" ? "gộp" : "thay"} vào khung mã, chưa lưu.${I.oldFigs ? ` Mục có ${I.oldFigs} hình, bản mới giữ ${I.outFigs}.` : ""}${I.kept.length ? ` Giữ thêm ${I.kept.length} ý cũ: ${I.kept.slice(0, 3).join("; ")}.` : ""} Xem trước bên phải rồi bấm 💾 Lưu lên trang.`; }); }
    if (isQ) { // 🧹 Chuẩn hóa: chạy trên máy, chỉ đổi khung mã, Thầy xem rồi mới lưu
      const un = $s(".secNormUndo"), wb = $s(".secWarn"), back = [], n = spans ? spans.length : 1, dangs = new Set(LX.parseDoc(old).filter(x => x.t === "q").map(x => x.q.dang || "")), dang = dangs.size === 1 ? [...dangs][0] : "";
      un.onclick = () => { clearTimeout(tm); ta.value = back.pop(); un.hidden = !back.length; wb.hidden = true; show(); };
      $s(".secNorm").onclick = async () => {
        try { await loadChuan(); } catch (e) { return st.textContent = "⚠️ " + e.message; }
        clearTimeout(tm); const cur = ta.value, r = window.LHMChuanHoa.run(cur, n, dang), K = r.kinds;
        if (!r.total) return st.textContent = "⚠️ Không thấy câu hỏi nào trong khung mã.";
        if (r.text !== cur) { back.push(cur); un.hidden = false; ta.value = r.text; } show();
        const bad = st.textContent, kinds = Object.keys(K).filter(k => K[k]).map(k => `${K[k]} ${window.LHMChuanHoa.NAME[k]}`).join(", "), by = new Map(); for (const [i, w] of r.warns) by.set(i, [...(by.get(i) || []), w]);
        st.textContent = bad || (r.total < n ? `⚠️ Trong khung chỉ có ${r.total} câu, dạng này đang có ${n} câu. Thiếu câu nên chưa lưu được, Thầy bấm ↶ Bản trước hoặc dán đủ câu.` : `✅ ${r.text === cur ? `${r.total} câu đã đúng mẫu, không đổi gì` : `Đã chuẩn hóa, sửa ${r.changed}/${r.total} câu, chưa lưu`} (${kinds}).${r.total > n ? ` Có ${r.total - n} câu thêm so với trang, khi lưu sẽ nối vào cuối ${spans ? "dạng" : "câu này"}.` : ""}${by.size ? ` Còn ${by.size} câu cần Thầy xem:` : r.text === cur ? "" : " Thầy xem bên phải rồi bấm 💾 Lưu."}`);
        wb.hidden = !by.size; wb.innerHTML = [...by].map(([i, w]) => `<button type="button" data-i="${i}"><b>Câu ${i + 1}</b>: ${esc(w.join("; "))}</button>`).join("");
      };
      if (spans) $s(".secSoan").onclick = async () => {
        const box = $s(".soanBox"); if (box.childElementCount) { box.hidden = !box.hidden; return; }
        try { await loadChuan(); } catch (e) { return st.textContent = "⚠️ " + e.message; } box.hidden = false;
        soanPanel(box, f, title, dang, () => ta.value, codes => { const cur = ta.value; clearTimeout(tm); back.push(cur); un.hidden = false; wb.hidden = true; ta.value = cur.trimEnd() + "\n\n" + codes.join("\n\n"); show(); if (!st.textContent) st.textContent = `✅ Đã đưa ${codes.length} câu vào cuối khung mã, chưa lưu. Thầy bấm 💾 Lưu lên trang để lưu.`; ta.scrollTop = ta.scrollHeight; });
      };
      wb.onclick = e => { const b = e.target.closest("button"); if (!b) return; // nhảy tới câu trong khung mã và bản xem trước
        const q = LX.parseDoc(ta.value).filter(x => x.t === "q")[+b.dataset.i]; if (!q) return; const [x, y] = q.q.span; ta.focus(); ta.setSelectionRange(x, x); ta.blur(); ta.focus(); ta.setSelectionRange(x, y);
        const c = $s(".ppPrev").querySelectorAll(".q")[+b.dataset.i]; if (c) { const p = $s(".ppPrev"); p.scrollTop += c.getBoundingClientRect().top - p.getBoundingClientRect().top - 8; } };
    }
    if (!isQ) $s(".secHinh").onclick = () => { const b = $s(".hinhBox"); b.hidden = !b.hidden; if (!b.childElementCount) hinhBox(b, f, ta); };
    $s(".secCopy").onclick = () => copyText(ta.value).then(() => { st.textContent = "✅ Đã chép mã LaTeX."; }, () => { ta.focus(); ta.select(); st.textContent = "Máy chặn sao chép. Thầy bấm Ctrl+C để chép phần đang bôi đen."; });
    if (ai) {
      const run = $s(".ppRun"), ask = $s(".ppAsk"), un = $s(".ppUndo"), undo = [];
      ask.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (!run.disabled) run.click(); } };
      $s(".ppKey").onclick = () => askAiKey(st);
      un.onclick = () => { ta.value = undo.pop(); un.hidden = !undo.length; show(); };
      run.onclick = async () => {
        clearTimeout(tm); const cur = ta.value; run.disabled = un.disabled = sv.disabled = true; ta.readOnly = true; let msg = "";
        st.textContent = "⏳ AI đang viết lời giải, khoảng 10–30 giây (máy chủ đông thì lâu hơn, máy tự gọi lại)…";
        try {
          await loadAdminJs(); await loadAskJs(); const ex = ask.value.trim().slice(0, 500), nw = await ai(cur, ex), bad = secBad(nw);
          if (bad && bad !== secBad(cur)) throw Error("mã AI viết bị lỗi: " + bad);
          if (nw.replace(/\s+/g, "") === cur.replace(/\s+/g, "")) msg = "AI thấy lời giải đã ổn, không đổi gì. Thầy ghi yêu cầu thêm nếu muốn viết khác.";
          else {
            undo.push(cur); un.hidden = false; ta.value = nw; const m = window.LHMAsk?.sim?.badMath?.(nw) || "";
            msg = /CẦN KIỂM TRA ĐÁP ÁN/.test(nw) ? "⚠️ AI nghi đáp án đang sai, Thầy kiểm tra lại." : m ? "⚠️ Thầy xem lại phép tính: " + m : wantFig(ex) && rwFigs(nw) <= rwFigs(cur) ? "⚠️ AI viết xong nhưng chưa vẽ thêm hình. Thầy bấm lại lần nữa." : "✅ AI viết xong, chưa lưu. Thầy đọc lại, sửa mã nếu cần rồi bấm Lưu.";
          }
        } catch (e) { msg = "⚠️ Giữ nguyên bản đang có: " + (e.message || e); }
        run.disabled = un.disabled = false; ta.readOnly = false; show(); st.textContent = msg;
      };
    }
    sv.onclick = async () => {
      sv.disabled = true; ta.readOnly = true; st.textContent = "💾 Đang lưu…";
      try { await loadAdminJs(); let eds;
        if (spans) { const ps = ta.value.split(SEP); if (ps.length !== spans.length) throw Error(`đã có ${ps.length} đoạn, cần đúng ${spans.length}: bấm 🧹 Chuẩn hóa để máy dựng lại các dòng phân cách «%%=== HẾT CÂU…»`); eds = ps.map((x, i) => ({ old: olds[i], new: olds[i].includes("\r\n") ? x.replace(/\n/g, "\r\n") : x, at: spans[i][0] })).filter((e, i) => e.new.replace(/\r/g, "") !== olds[i].replace(/\r/g, "")); }
        else eds = [{ old, new: old.includes("\r\n") ? ta.value.replace(/\n/g, "\r\n") : ta.value, at: a }];
        await window.LHMAdmin.saveMany(f.path, eds, `Sửa ${title} – ${f.path}`); toast("Đã lưu. Học sinh thấy sau 1–2 phút."); S.docs.delete(f.id); setTimeout(() => { d.close(); location.reload(); }, 900); }
      catch (e) { st.textContent = "⚠️ Chưa lưu được: " + e.message; sv.disabled = false; ta.readOnly = false; }
    };
  }
  async function ppDialog(f, doc, t) {
    const q0 = t.qs[0], prev = doc.qs.filter(q => q.span && q.span[1] <= q0.span[0]).pop(), from = prev ? prev.span[1] : 0, zone = doc.text.slice(from, q0.span[0]);
    const hit = PPB.exec(zone), old = hit ? hit[0] : "", need = { pp: !t.pp || /phuongphap/.test(old), vd: !t.vd || /vidumau/.test(old) };
    if (!old && !need.pp && !need.vd) return toast("Phương pháp của dạng này viết theo kiểu cũ, Thầy sửa ở trang Giáo viên.");
    const d = document.createElement("dialog"); d.className = "examDlg lvDlg ppDlg";
    d.innerHTML = `<form method="dialog"><h3>💡 Phương pháp – ${esc(t.title)}</h3>
      <p class="muted sm">AI đọc ${t.qs.length} câu và lời giải của dạng này rồi viết phương pháp. Ví dụ lấy nguyên đề và lời giải có sẵn trong dạng (AI chỉ chọn câu). Thầy xem, sửa, rồi bấm Lưu; chưa lưu thì học sinh chưa thấy.</p>
      <div class="row wrap"><input class="ppAsk" type="text" placeholder="Yêu cầu thêm (tuỳ chọn), ví dụ: ngắn hơn, thêm mẹo nhớ, lấy 3 ví dụ"><button type="button" class="btn sm primary ppRun">✨ AI soạn</button><button type="button" class="btn sm ppUndo" hidden>↶ Bản trước</button><button type="button" class="btn sm secHinh">🖼 Hình</button></div><div class="soanBox hinhBox" hidden></div>
      <p class="sm ppSt" role="status"></p>
      <div class="ppTwo"><textarea spellcheck="false" aria-label="Nội dung LaTeX"></textarea><div class="prose ppPrev"></div></div>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary ppSave">💾 Lưu lên trang</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const $p = x => d.querySelector(x), ta = $p(".ppTwo textarea"), st = $p(".ppSt"), undo = []; ta.value = old;
    d.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".ppAsk")) { e.preventDefault(); $p(".ppRun").click(); } });
    const math = x => window.LHMAsk?.sim?.badMath?.(x) || "";
    const show = () => { const c = { tikz: [] }, b = $p(".ppPrev"); b.innerHTML = ta.value.trim() ? rich(ta.value, f, c) : '<p class="muted">Bản xem trước hiện ở đây.</p>'; lazyTypeset(b); drawFigures(b, c); $p(".ppSave").disabled = !ta.value.trim(); };
    const judge = () => { if (!ta.value.trim()) return st.textContent = ""; const b = ppBad(ta.value, need), m = b ? "" : math(ta.value); st.textContent = b ? "⚠️ Chưa lưu được: " + b + "." : m ? "⚠️ Thầy xem lại phép tính: " + m : "✅ Đã soát cấu trúc và phép tính số. Phương pháp do AI viết, Thầy đọc lại trước khi lưu."; };
    $p(".secHinh").onclick = () => { const b = $p(".hinhBox"); if (!ta.value.trim()) return st.textContent = "Chưa có nội dung. Thầy bấm ✨ AI soạn trước rồi mới vẽ hình."; b.hidden = !b.hidden; if (!b.childElementCount) hinhBox(b, f, ta); };
    let tm; ta.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { show(); judge(); }, 400); }; show();
    // câu dùng làm ví dụ được: có lời giải rõ, không phải câu chỉ hỏi "phát biểu nào sau đây"
    const noId = x => String(x || "").replace(/\{\\color\{red\}[^{}]*\[[^\]{}]*\]\s*\}\s*(?:\\par\b)?[ \t]*(?:%HienID)?/g, "").replace(/^\s*%.*$/gm, "").trim(), CHON = /(?:Vậy\s+)?[Cc]họn\s+(?:đáp án\s+|phương án\s+)?\$?[A-D]\$?\s*\.?/g;
    const cand = new Map(t.qs.filter(q => q.type !== "DS" && !q.cl && noId(q.stem).length > 25 && noId(q.solution).replace(CHON, "").trim().length > 60).filter(q => q.type !== "TN" || !/sau đây|dưới đây|phát biểu|khẳng định|(^|\s)nào(?=[\s?.]|$)/i.test(q.stem) && !/phương án|đáp án [A-D]/i.test(noId(q.solution).replace(CHON, ""))).map(q => [String(q.no), q]));
    const example = nos => `\\begin{vidumau}\n${nos.map((no, i) => { const q = cand.get(no); return `\\textbf{Ví dụ ${i + 1}.} ${noId(q.stem)}\n\n\\textit{Lời giải.}\n\n${noId(q.solution).replace(CHON, "").trim()}`; }).join("\n\n")}\n\\end{vidumau}`;
    // trích câu của dạng cho AI đọc: rải đều, ưu tiên câu làm ví dụ được rồi đến câu có lời giải
    const pickQ = max => {
      const a = t.qs.map(q => { const x = LX.stripComments(noId(doc.text.slice(q.span[0], q.span[1]))).replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, "[hình]").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim(); return { ok: cand.has(String(q.no)), sol: /\\loigiai/.test(x), x: `[CÂU ${q.no}${cand.has(String(q.no)) ? " – dùng làm ví dụ được" : ""}]\n` + (x.length > 1300 ? x.slice(0, 1300) + " …" : x) }; });
      const out = []; let n = 0; const take = (src, lim) => { const step = Math.max(1, src.length / lim); for (let i = 0, k = 0; i < src.length && k < lim; i += step, k++) { const y = src[Math.floor(i)].x; if (n + y.length > max) continue; out.push(y); n += y.length; } };
      take(a.filter(y => y.ok), 10); take(a.filter(y => !y.ok && y.sol), 14 - Math.min(10, out.length)); if (!out.length) take(a, 10); return out;
    };
    const run = async () => {
      const b = $p(".ppRun"); b.disabled = true; $p(".ppSave").disabled = true; ta.readOnly = true; const extra = $p(".ppAsk").value.trim().slice(0, 500);
      try {
        await loadAdminJs(); await loadAskJs();
        const pick = need.vd && cand.size > 0, want = `${need.pp ? `\\begin{phuongphap}
(2–4 câu nêu cách nhận ra dạng và kiến thức, công thức cần dùng, giải thích kí hiệu và đơn vị)
\\begin{enumerate}
\\item Từng bước giải, 3–5 bước, cụ thể cho dạng này.
\\end{enumerate}
\\textbf{Chú ý.} Lỗi hay gặp hoặc điều kiện áp dụng.
\\end{phuongphap}` : ""}${pick ? "\nVIDU: số của 2 câu tiêu biểu, câu cơ bản trước, câu khó hơn sau (giáo viên yêu cầu nhiều hơn thì tối đa 4)" : ""}`;
        const sys = `Bạn là giáo viên ${f.subject} ${f.grade} (chương trình Việt Nam 2018), soạn phần phương pháp cho sách bài tập.
BÀI: ${lessonName(f.lesson || f.chapter)}
DẠNG: ${t.title}
Đọc các câu và lời giải của dạng ở dưới, rút ra phương pháp giải CHUNG đúng với những câu đó, rồi trả lời theo đúng khung sau, không thêm gì ngoài khung:

${want}

QUY TẮC:
- Chỉ dùng kiến thức trong chương trình lớp này, đúng kí hiệu như trong các câu. Câu nào lạc khỏi tên dạng thì bỏ qua.
- KHÔNG tự đặt ví dụ, không tự giải bài mới. Mỗi ý phải đúng với các lời giải đã cho; không chắc thì không viết.${pick ? " Dòng VIDU chỉ được ghi số của câu có nhãn “dùng làm ví dụ được” và đúng với tên dạng, ví dụ: VIDU: 3, 12." : ""}
- Công thức trong $...$ hoặc \\[...\\]; số thập phân viết $2{,}5$; nhân dùng \\cdot; đơn vị $5\\ \\mathrm{kg}$, có dấu tiếng Việt thì dùng \\text{}.
- Không dùng \\begin{ex}, \\section, \\dangbt, hình, Markdown, dấu \`\`\`.${extra ? "\nYÊU CẦU THÊM CỦA GIÁO VIÊN: " + extra : ""}${/phuongphap/.test(ta.value) ? "\n\nPHƯƠNG PHÁP HIỆN CÓ (sửa cho tốt hơn):\n" + ta.value.replace(/\\begin\{vidumau\}[\s\S]*$/, "").slice(0, 3000) : ""}`;
        const all = sys + "\n\nCÁC CÂU CỦA DẠNG:\n" + pickQ(13500 - sys.length).join("\n---\n"); let why = "", best = "", bad = "";
        for (let k = 0; k < 3; k++) {
          st.textContent = k ? `⏳ Bản trước có lỗi (${bad}), AI đang soạn lại…` : "⏳ AI đang đọc dạng này và soạn, khoảng 10–30 giây…";
          let o = await window.LHMAsk.ask(all, [{ role: "user", text: "Soạn phần trên, chỉ trả lời theo khung." + why }], false);
          if (!d.isConnected) return; if (o == null) throw Error("Chưa có đường gọi AI. Thầy thêm khóa Gemini trong ⚙ Cài đặt.");
          o = o.replace(/```(?:latex|tex)?/gi, "").replace(/\*\*([^*\n]+)\*\*/g, "\\textbf{$1}");
          const m = /\\begin\{phuongphap\}[\s\S]*?\\end\{phuongphap\}/.exec(o), pp = need.pp ? (m ? window.LHMAsk.sim.viUnit(m[0]) : "") : "", so = ((/VIDU\s*:\s*([^\n]*)/i.exec(o) || [])[1] || "").match(/\d+/g) || [];
          let nos = [...new Set(so)].filter(x => cand.has(x)).slice(0, extra ? 4 : 2); if (pick && !nos.length) nos = [...cand.keys()].slice(0, 2);
          const cau = need.pp && !pp ? "không đúng khung" : ppBad(pp || "", need); bad = cau || math(pp); o = [pp, pick && example(nos)].filter(Boolean).join("\n\n");
          if (!cau) best = o; if (!bad) break; why = ` Bản trước bị loại vì: ${bad}. Soạn lại cho đúng.`;
        }
        if (need.vd && !pick) toast("Dạng này chưa có câu nào kèm lời giải đủ rõ để làm ví dụ.");
        if (!best) throw Error("AI soạn chưa đạt (" + bad + "). Thầy bấm lại nhé.");
        if (ta.value.trim()) { undo.push(ta.value); $p(".ppUndo").hidden = false; } ta.value = best; judge();
      } catch (e) { st.textContent = "⚠️ " + (e.message || e); }
      b.disabled = false; b.textContent = "✨ AI soạn lại"; ta.readOnly = false; show();
    };
    $p(".ppRun").onclick = run;
    $p(".ppUndo").onclick = () => { if (undo.length) ta.value = undo.pop(); $p(".ppUndo").hidden = !undo.length; show(); judge(); };
    $p(".ppSave").onclick = async () => {
      const nw = ta.value.trim(), bad = ppBad(nw, need), b = $p(".ppSave"); if (bad) return judge(); if (nw === old.trim()) return d.close();
      const src = doc.text.slice(q0.span[0], q0.span[1]), tag = t.multi && dangsIn(LX.stripComments(zone)).map(x => x.trim()).pop() !== t.name ? `\\dangbt{${t.name}}\n` : "";
      const e = old ? { old, new: nw, at: from + hit.index } : { old: src, new: tag + nw + "\n\n" + src, at: q0.span[0] };
      const next = doc.text.slice(0, e.at) + e.new + doc.text.slice(e.at + e.old.length);
      if (LX.parseDoc(next).filter(n => n.t === "q").length !== LX.parseDoc(doc.text).filter(n => n.t === "q").length) { st.textContent = "⚠️ Số câu của tệp sẽ thay đổi nên đã hủy lưu."; return; }
      b.disabled = true; st.textContent = "💾 Đang lưu…";
      try { await loadAdminJs(); await window.LHMAdmin.saveMany(f.path, [e], `Phương pháp dạng ${t.title.slice(0, 60)} – ${f.path}`); toast("Đã lưu. Học sinh thấy sau 1–2 phút."); S.docs.delete(f.id); setTimeout(() => { d.close(); location.reload(); }, 900); }
      catch (x) { st.textContent = "⚠️ " + x.message; b.disabled = false; }
    };
    if (!old) run();
  }
  /* ---------- ADMIN: tìm và xóa câu gần giống nhau trong một đề ---------- */
  function dedupeDialog(f, doc) {
    const qs = doc.qs.filter(q => q.span), baseCount = LX.parseDoc(doc.text).filter(n => n.t === "q").length;
    const txt = q => rwNorm([q.stem, ...(q.options || []).map(o => o.text)].join(" ")).toLowerCase().replace(/\\[a-zA-Z]+/g, "").replace(/[\s{}$\\]+/g, " ");
    const gram = s => { const g = new Set(); for (let i = 0; i + 3 <= s.length; i++) g.add(s.slice(i, i + 3)); return g; };
    const info = qs.map(q => { const t = txt(q); return { q, t, g: gram(t), nums: (t.match(/\d+(?:[.,]\d+)?/g) || []).join(","), sk: gram(t.replace(/\d+(?:[.,]\d+)?/g, "#")) }; });
    const jac = (a, b) => { if (!a.size || !b.size) return 0; let c = 0; for (const x of a) if (b.has(x)) c++; return c / (a.size + b.size - c); };
    const score = q => (q.solution ? 2 + Math.min(1, rwNorm(q.solution).length / 1000) : 0) + ((q.type === "TN" ? (q.options || []).some(o => o.ok) : q.answer != null || q.type === "DS" || q.type === "TL") ? 1 : 0);
    const plain = t => String(t || "").replace(/\{,\}/g, ",").replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2").replace(/\\cdot(?![a-z])/g, "·").replace(/\^\{?\\circ\}?/g, "°").replace(/\\(rho|alpha|beta|gamma|lambda|omega|pi|mu|eta|theta|varphi|Delta|Omega)(?![a-zA-Z])/g, (m, x) => ({ rho: "ρ", alpha: "α", beta: "β", gamma: "γ", lambda: "λ", omega: "ω", pi: "π", mu: "μ", eta: "η", theta: "θ", varphi: "φ", Delta: "Δ", Omega: "Ω" })[x]).replace(/\\[a-zA-Z]+\*?/g, " ").replace(/\\[ ,;!]/g, " ").replace(/\$/g, "").replace(/[{}%]/g, " ").replace(/\s+/g, " ").trim();
    const d = document.createElement("dialog"); d.className = "examDlg lvDlg";
    d.innerHTML = `<form method="dialog"><h3>🧹 Lọc câu gần giống – ${esc(f.title || "")}</h3>
      <p class="muted sm">Máy so sánh nội dung các câu trong đề, gom nhóm câu gần giống. Mỗi nhóm giữ lại <b>ít nhất một câu</b> (mặc định giữ câu đầy đủ lời giải nhất). Câu <b>khác số liệu</b> chưa được tick sẵn; muốn dọn nhanh thì bấm <b>Mỗi nhóm giữ 1 câu</b>. Bấm <b>AI phân tích</b> để AI đọc từng nhóm và kết luận trùng hay khác.</p>
      <div class="row wrap"><label>Độ giống ≥ <input id="ddT" type="range" min="60" max="98" value="82" style="width:140px"> <b id="ddTv">82%</b></label><button type="button" class="btn sm primary" id="ddAI">🤖 AI phân tích</button><button type="button" class="btn sm" id="ddKey">🔑 Thêm khóa AI</button></div>
      <div class="row wrap ddQ"><b>Chọn nhanh:</b><button type="button" class="btn sm" data-q="dup" title="Chỉ chọn các câu trùng cả nội dung lẫn số liệu"></button><button type="button" class="btn sm" data-q="one" title="Chọn cả câu cùng dạng chỉ khác số liệu, mỗi nhóm để lại một câu đầy đủ nhất"></button><button type="button" class="btn sm" data-q="none">Bỏ chọn hết</button></div>
      <p class="sm" id="ddSt"></p><div class="lvWrap" id="ddList" style="max-height:44vh"></div>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Đóng</button><button type="button" class="btn primary" id="ddDel" disabled>🗑 Xóa</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener("close", () => d.remove());
    const $d = s => d.querySelector(s), st = $d("#ddSt"); let groups = [];
    function build() {
      const T = +$d("#ddT").value / 100, p = info.map((_, i) => i), find = i => p[i] === i ? i : (p[i] = find(p[i]));
      for (let i = 0; i < info.length; i++) for (let j = i + 1; j < info.length; j++) {
        if (info[i].q.type !== info[j].q.type) continue;
        if (jac(info[i].g, info[j].g) >= T || (info[i].nums !== info[j].nums && jac(info[i].sk, info[j].sk) >= Math.max(T, 0.9))) p[find(j)] = find(i);
      }
      const m = new Map(); info.forEach((x, i) => { const r = find(i); (m.get(r) || m.set(r, []).get(r)).push(x); });
      groups = [...m.values()].filter(g => g.length > 1).map(g => {
        const ord = [...g].sort((a, b) => score(b.q) - score(a.q) || a.q.no - b.q.no), kept = [], del = new Set();
        for (const x of ord) { if (kept.some(y => y.nums === x.nums && jac(x.g, y.g) >= T)) del.add(String(x.q.no)); else kept.push(x); }
        return { items: g, keep: ord[0].q.no, del, dup: new Set(del), dupN: del.size, ai: null };
      });
      render();
    }
    function render() {
      $d("#ddList").innerHTML = groups.length ? groups.map((g, gi) => `<div class="card ddG" data-g="${gi}"><b>Nhóm ${gi + 1}</b> · ${g.items.length} câu ${g.dupN ? `<span class="vTag" style="background:#fee2e2">${g.dupN} câu trùng</span>` : '<span class="vTag">chỉ khác số liệu / cách diễn đạt</span>'}${g.ai ? ` <span class="vTag">🤖 ${esc(g.ai)}</span>` : ""}
        ${g.items.map(x => `<label class="ddRow"><input type="checkbox" data-del="${x.q.no}" data-g="${gi}"${g.del.has(String(x.q.no)) ? " checked" : ""}> <b>Câu ${noOf(f, x.q)}</b>${x.q.no === g.keep ? ' <span class="muted">(giữ)</span>' : ""} <span class="muted sm">${x.q.solution ? "có lời giải" : "chưa có lời giải"}</span><br><span class="sm">${esc(plain(x.q.stem).slice(0, 220))}</span></label>`).join("")}</div>`).join("") : '<p class="muted">✅ Không thấy câu nào gần giống ở mức này. Kéo thanh độ giống xuống thấp hơn để tìm rộng hơn.</p>';
      paint();
    }
    const sel = () => [...d.querySelectorAll("input[data-del]:checked")].map(x => x.dataset.del);
    function paint() { const n = sel().length; $d("#ddDel").textContent = n ? `🗑 Xóa ${n} câu` : "🗑 Xóa"; $d("#ddDel").disabled = !n;
      const all = groups.reduce((a, g) => a + g.items.length - 1, 0), dup = groups.reduce((a, g) => a + g.dup.size, 0), Q = k => $d(`[data-q="${k}"]`);
      Q("dup").textContent = `Câu trùng hẳn (${dup})`; Q("dup").disabled = !dup; Q("one").textContent = `Mỗi nhóm giữ 1 câu (chọn ${all})`; Q("one").disabled = !all; Q("none").disabled = !n;
      st.textContent = `${groups.length} nhóm câu gần giống (${groups.reduce((a, g) => a + g.items.length, 0)} câu).`; }
    d.addEventListener("change", e => {
      const c = e.target.closest("input[data-del]"); if (!c) return; const gi = +c.dataset.g, g = groups[gi];
      const boxes = [...d.querySelectorAll(`input[data-del][data-g="${gi}"]`)];
      if (boxes.every(b => b.checked)) { c.checked = false; st.textContent = "⚠️ Mỗi nhóm phải giữ lại ít nhất một câu."; return; }
      g.del = new Set(boxes.filter(b => b.checked).map(b => b.dataset.del)); paint();
    });
    d.querySelector(".ddQ").onclick = e => {
      const k = e.target.closest("[data-q]")?.dataset.q; if (!k) return;
      for (const g of groups) g.del = k === "none" ? new Set() : k === "dup" ? new Set(g.dup) : new Set(g.items.map(x => String(x.q.no)).filter(no => no !== String(g.keep)));
      const top = $d("#ddList").scrollTop; render(); $d("#ddList").scrollTop = top;
    };
    $d("#ddKey").onclick = () => askAiKey(st);
    $d("#ddT").oninput = () => { $d("#ddTv").textContent = $d("#ddT").value + "%"; build(); };
    $d("#ddAI").onclick = async () => {
      if (!groups.length) return; const btn = $d("#ddAI"); btn.disabled = true;
      try {
        await loadAdminJs();
        if (!window.LHMAdmin.hasAI()) { const k = (await askKeyText()); if (!k) return; try { await window.LHMAdmin.setGeminiKey(k); } catch {} }
        const cut = (t, n) => { t = String(t || "").replace(/\\True\s*/g, "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
        for (let i = 0; i < groups.length; i += 8) {
          st.textContent = `🤖 AI đang đọc nhóm ${i + 1}–${Math.min(groups.length, i + 8)}/${groups.length}…`;
          const part = groups.slice(i, i + 8), body = part.map((g, k) => `## Nhóm ${i + k + 1}\n` + g.items.map(x => `- Câu ${x.q.no}: ${cut(x.q.stem, 500)}${x.q.options?.length ? " | " + x.q.options.map(o => cut(o.text, 80)).join(" ; ") : ""}${x.q.solution ? " | Lời giải: " + cut(x.q.solution, 250) : ""}`).join("\n")).join("\n\n");
          const out = await window.LHMAdmin.aiRaw([{ text: `Bạn là giáo viên ${f.subject} THPT. Với mỗi nhóm câu dưới đây, quyết định các câu có TRÙNG nhau không. "trung": cùng một bài toán (chỉ khác cách diễn đạt, thứ tự phương án, hoặc giống hệt) nên chỉ cần giữ một câu. "khac": cùng dạng nhưng khác số liệu/bối cảnh/ý hỏi, nên giữ cả. Nếu "trung", chọn "keep" là số câu tốt nhất (đề rõ, đủ đáp án và lời giải).\nTrả về DUY NHẤT mảng JSON: [{"g": số nhóm, "verdict": "trung|khac", "keep": số câu giữ, "why": "≤ 12 chữ"}]\n\n${body}` }]);
          let arr = []; try { const m = /\[[\s\S]*\]/.exec(out); arr = JSON.parse(m ? m[0] : out); } catch { throw Error("AI trả về sai định dạng, bấm lại."); }
          for (const r of arr) { const g = groups[r.g - 1]; if (!g) continue;
            if (r.verdict === "khac") { g.del = new Set(g.dup); g.ai = (g.dup.size ? "chỉ bỏ câu trùng hẳn: " : "khác nhau – giữ cả: ") + String(r.why || "").slice(0, 60); }
            else { const keep = g.items.some(x => String(x.q.no) === String(r.keep)) ? String(r.keep) : String(g.keep); g.keep = isNaN(+keep) ? keep : +keep; g.del = new Set(g.items.filter(x => String(x.q.no) !== keep).map(x => String(x.q.no))); g.ai = "trùng – giữ câu " + keep + ": " + String(r.why || "").slice(0, 60); } }
          render();
        }
        st.textContent = "✅ AI đã phân tích xong. Thầy xem lại các ô tick rồi bấm Xóa.";
      } catch (e) { st.textContent = "⚠️ " + e.message; } finally { btn.disabled = false; }
    };
    $d("#ddDel").onclick = async () => {
      const nos = sel(); if (!nos.length) return;
      for (const g of groups) if (g.items.every(x => nos.includes(String(x.q.no)))) { st.textContent = "⚠️ Có nhóm bị chọn xóa hết – hủy."; return; }
      const dupAll = new Set(groups.flatMap(g => [...g.dup])), other = nos.filter(n => !dupAll.has(n)).length, show = new Map(qs.map(q => [String(q.no), noOf(f, q)]));
      if (!confirm(`Xóa ${nos.length} câu khỏi tệp này?\n(Câu ${nos.map(n => show.get(n)).sort((a, b) => parseInt(a) - parseInt(b)).join(", ")})\n\n${other ? `Trong đó ${other} câu KHÔNG trùng hẳn: cùng dạng nhưng khác số liệu hoặc cách diễn đạt.\n` : ""}Mỗi nhóm vẫn giữ lại ít nhất một câu. Bản cũ còn trong lịch sử GitHub.`)) return;
      const byNo = new Map(qs.map(q => [String(q.no), q])), edits = [];
      for (const no of nos) { const q = byNo.get(String(no)); let a = q.span[0], b = q.span[1]; while (doc.text[b] === "\n" && doc.text[b + 1] === "\n") b++; edits.push({ old: doc.text.slice(a, b), new: "", at: a }); }
      let t = doc.text; for (const e of [...edits].sort((x, y) => y.at - x.at)) t = t.slice(0, e.at) + t.slice(e.at + e.old.length);
      if (LX.parseDoc(t).filter(n => n.t === "q").length !== baseCount - nos.length) { st.textContent = "⚠️ Số câu còn lại không khớp dự kiến – đã HỦY, không xóa gì."; return; }
      const btn = $d("#ddDel"); btn.disabled = true; st.textContent = `💾 Đang lưu (xóa ${nos.length} câu)…`;
      try { await loadAdminJs(); await window.LHMAdmin.saveMany(f.path, edits, `Xóa ${nos.length} câu trùng – ${f.path}`);
        st.textContent = "✅ Đã lưu. Đang tải lại đề…"; toast("Đã xóa câu trùng. Web cập nhật sau 1–2 phút (Ctrl+F5)."); S.docs?.delete?.(f.id); setTimeout(() => { d.close(); location.reload(); }, 900);
      } catch (e) { st.textContent = "⚠️ " + e.message; btn.disabled = false; }
    };
    build();
  }
  function examDialog(f, doc, assign) {
    const duel = assign === "duel";
    const d = document.createElement("dialog"); d.className = "examDlg" + (duel ? " dDuel" : "");
    const n = doc.qs.length, def = f.kind === "exam" ? (f.term === "THPT" ? (f.subject === "Toán" ? 90 : 50) : 45) : Math.min(90, Math.max(10, Math.round(n * 1.5 / 5) * 5));
    const TYPES = ["TN", "DS", "TLN", "TL"].filter(t => doc.qs.some(q => q.type === t)), QUOTA = { TN: 18, DS: 4, TLN: 6, TL: 4 };
    const LV = ["NB", "TH", "VD", "VDC", ""].filter(l => doc.qs.some(q => (q.level || "") === l)), hasLv = LV.length >= 2;
    const DANGS = isOn(f) ? [] : [...new Set(doc.qs.map(q => q.dg || "").filter(Boolean))], hasDang = DANGS.length >= 2;
    const cntOf = pred => doc.qs.filter(pred).length, hasThpt = cntOf(q => q.type === "TN") > 0 && (cntOf(q => q.type === "DS") > 0 || cntOf(q => q.type === "TLN") > 0);
    const LVA = ["NB", "TH", "VD", "VDC", ""].filter(l => doc.qs.some(q => (q.level || "") === l));
    let myName = ""; try { myName = localStorage.getItem("lhm-duel-name") || ""; } catch {}
    d.innerHTML = `<form method="dialog"><h3>${duel ? "⚔️ Tạo thách đấu" : assign ? "Giao đề cho học sinh" : "Làm bài có tính giờ"}</h3>
      ${duel ? `<p class="muted sm">Chọn số câu, mức độ rồi gửi link cho bạn. Ai làm xong cũng gửi lại được kết quả để so điểm.</p><label>Tên của em (hiện cho bạn thấy)<input name="who" maxlength="30" required placeholder="VD: Minh Anh 12A1" value="${esc(myName)}"></label>` : ""}
      <label>Tên bài<input name="t" value="${esc(defTitle(f))}"></label>
      <div class="row"><label>Thời gian (phút)<input name="m" type="number" min="1" max="180" value="${def}"></label>
      </div>
      <label>Chọn câu<select name="pick"><option value="all">Tất cả ${n} câu</option>${hasDang ? `<option value="dang">Chọn dạng bài (${DANGS.length} dạng)</option>` : ""}${n > 10 ? `<option value="10">Ngẫu nhiên 10 câu</option>` : ""}${n > 20 ? `<option value="20">Ngẫu nhiên 20 câu</option>` : ""}${n > 28 ? `<option value="28">Ngẫu nhiên 28 câu</option>` : ""}<option value="custom">Chọn đúng số câu + mức độ</option><option value="part">Theo số câu từng phần</option>${hasLv ? '<option value="matrix">Theo ma trận (phần × mức độ)</option>' : ""}</select></label>
      <div class="pickBox" data-m="part" hidden>${hasThpt ? '<button type="button" class="btn sm" data-preset="thpt">Cấu trúc THPT 2025: 18 TN · 4 Đ/S · 6 TLN</button>' : ""}
        <table class="pickT"><tr><th>Phần</th><th>Có</th><th>Lấy</th></tr>${TYPES.map(t => { const a = cntOf(q => q.type === t); return `<tr><td>${TYPE_NAME[t]}</td><td>${a}</td><td><input class="pk" type="number" min="0" max="${a}" data-t="${t}" value="${Math.min(a, QUOTA[t] || a)}"></td></tr>`; }).join("")}</table></div>
      ${hasLv ? `<div class="pickBox" data-m="matrix" hidden><p class="muted sm">Nhập số câu cần lấy ở mỗi ô (phần × mức độ). Ô gạch là không có câu.</p>
        <table class="pickT"><tr><th></th>${LV.map(l => `<th>${l ? LEVEL_NAME[l] : "Chưa phân mức"}</th>`).join("")}</tr>${TYPES.map(t => `<tr><td>${TYPE_NAME[t]}</td>${LV.map(l => { const a = cntOf(q => q.type === t && (q.level || "") === l); return a ? `<td><input class="pk" type="number" min="0" max="${a}" data-t="${t}" data-l="${l}" value="${Math.round(a / 2)}" title="Có ${a} câu"><small>/${a}</small></td>` : "<td>–</td>"; }).join("")}</tr>`).join("")}</table></div>` : ""}
      ${hasDang ? `<div class="pickBox pickD" data-m="dang" hidden><div class="row"><button type="button" class="btn sm" data-all="1">Chọn hết</button><button type="button" class="btn sm" data-all="0">Bỏ hết</button><span class="muted sm">Chọn dạng, sửa được số câu.</span></div>
        <div class="pdL">${DANGS.map((g, i) => { const a = cntOf(q => q.dg === g); return `<div class="pdR"><label class="chk"><input type="checkbox" class="pkD"> <span>${i + 1}. ${esc(g)}</span></label><input class="pk" type="number" min="0" max="${a}" data-d="${esc(g)}" value="0" aria-label="Số câu lấy ở dạng ${esc(g)}"><small>/${a}</small></div>`; }).join("")}</div></div>` : ""}
      <div class="pickBox" data-m="custom" hidden>
        <label>Số câu<input class="pkN" type="number" min="1" max="${n}" value="${Math.min(10, n)}"></label>
        <div class="pk2"><div><p class="muted sm" style="margin:6px 0 2px">Mức độ${LVA.length < 2 ? " (đề này chưa phân mức độ)" : ""}:</p><div class="chkRow">${LVA.map(l => `<label class="chk"><input type="checkbox" class="pkL" value="${l}" checked> ${l ? LEVEL_NAME[l] : "Chưa phân mức"} <small class="muted">(${cntOf(q => (q.level || "") === l)})</small></label>`).join("")}</div></div>
        <div><p class="muted sm" style="margin:6px 0 2px">Loại câu:</p><div class="chkRow">${TYPES.map(t => `<label class="chk"><input type="checkbox" class="pkT" value="${t}" checked> ${TYPE_NAME[t]} <small class="muted">(${cntOf(q => q.type === t)})</small></label>`).join("")}</div></div></div>
      </div>
      <p class="muted sm" id="pickTotal"></p>
      <label>Sau khi nộp<select name="r"><option value="e">Chỉ xem điểm và câu đúng/sai</option><option value="p">Xem cả đáp án (lời giải vẫn cần VIP)</option></select></label>
      ${hasDang ? '<label class="chk pickBy"><input type="checkbox" name="by" checked> Cho học sinh chọn dạng để làm riêng</label>' : ""}
      ${assign && !duel ? `<div class="row"><label>Bắt đầu<select name="sm"><option value="self">Mỗi em tự bấm bắt đầu</option><option value="all">Cả lớp làm chung, bắt đầu cùng lúc</option></select></label>
      <label class="startAt" hidden>Giờ bắt đầu<input name="at" type="time"></label></div>` : ""}
      <div class="expBox"${duel ? " hidden" : ""}><label class="chk"><input type="checkbox" name="xk"> Kèm đáp án và lời giải (cuối đề)</label>
        <div class="row"><button type="button" class="btn sm" data-x="pdf">📄 Xuất PDF</button><button type="button" class="btn sm" data-x="word">📝 Word</button><button type="button" class="btn sm" data-x="zip" title="2 file Word: đề cho học sinh và bản có đáp án, lời giải">📦 Word ZIP (đề + đáp án)</button>${vipFor(f) ? '<button type="button" class="btn sm primary" data-x="slide">🖥 Slide</button>' : ""}</div></div>
      <div class="row end"><button value="cancel" formnovalidate class="btn">Hủy</button><button value="ok" class="btn primary">${duel ? "⚔️ Tạo link thách đấu" : assign ? "Tạo link + mã QR" : "Bắt đầu"}</button></div></form>`;
    document.body.append(d); d.showModal();
    d.addEventListener("close", () => d.remove());
    if (assign && !duel) {
      const sm = d.querySelector('[name="sm"]'), at = d.querySelector('[name="at"]');
      const soon = new Date(Date.now() + 5 * 60e3); at.value = `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}`;
      sm.onchange = () => { d.querySelector(".startAt").hidden = sm.value !== "all"; refresh(); };
    }
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const take = (pred, k) => shuffle(doc.qs.filter(pred)).slice(0, k).map(q => q.no);
    const val = el => Math.max(0, Math.min(+el.max, Math.floor(+el.value || 0)));
    const box = m => d.querySelector(`.pickBox[data-m="${m}"]`);
    function choose(mode) {
      let r;
      if (mode === "all") r = doc.qs.map(q => q.no);
      else if (mode === "part") r = [...box("part").querySelectorAll(".pk")].flatMap(i => take(q => q.type === i.dataset.t, val(i)));
      else if (mode === "matrix") r = [...box("matrix").querySelectorAll(".pk")].flatMap(i => take(q => q.type === i.dataset.t && (q.level || "") === i.dataset.l, val(i)));
      else if (mode === "custom") r = take(customPred(), Math.max(1, Math.floor(+d.querySelector(".pkN").value || 1)));
      else if (mode === "dang") r = [...box("dang").querySelectorAll(".pk")].flatMap(i => take(q => q.dg === i.dataset.d, val(i)));
      else r = take(() => true, +mode);
      return r.sort((a, b) => a - b);
    }
    function customPred() {
      const L = new Set([...d.querySelectorAll(".pkL:checked")].map(x => x.value)), T = new Set([...d.querySelectorAll(".pkT:checked")].map(x => x.value));
      return q => L.has(q.level || "") && T.has(q.type);
    }
    const sel = d.querySelector('[name="pick"]'), tot = d.querySelector("#pickTotal"), minI = d.querySelector('[name="m"]');
    let titleTouched = false; d.querySelector('[name="t"]').addEventListener("input", () => { titleTouched = true; });
    d.addEventListener("change", e => { if (e.target.matches(".pkD")) { const i = e.target.closest(".pdR").querySelector(".pk"); i.value = e.target.checked ? i.max : 0; refresh(); } });
    for (const b of d.querySelectorAll("[data-all]")) b.onclick = () => { d.querySelectorAll(".pickD .pk").forEach(i => { i.value = b.dataset.all === "1" ? i.max : 0; }); refresh(); };
    let minTouched = false; minI.addEventListener("input", () => { minTouched = true; });
    const refresh = () => {
      const by = d.querySelector(".pickBy"); if (by) by.hidden = !assign || duel || d.querySelector('[name="sm"]')?.value === "all" || (sel.value === "dang" && [...d.querySelectorAll(".pickD .pk")].filter(i => val(i)).length < 2);
      d.querySelectorAll(".pickBox").forEach(b => { b.hidden = b.dataset.m !== sel.value; });
      const b = box(sel.value);
      if (sel.value === "custom") {
        const av = doc.qs.filter(customPred()).length, want = Math.max(1, Math.floor(+d.querySelector(".pkN").value || 1)), got = Math.min(av, want);
        tot.innerHTML = av ? `Sẽ lấy ngẫu nhiên <b>${got}</b> câu trong ${av} câu phù hợp.${want > av ? " (Không đủ câu, đã lấy tối đa.)" : ""}` : "⚠️ Không có câu nào phù hợp: hãy chọn thêm mức độ hoặc loại câu.";
        if (!minTouched) minI.value = Math.max(5, Math.round(got * 1.5));
      } else if (sel.value === "dang") {
        const on = [...b.querySelectorAll(".pk")].filter(i => val(i)), k = on.reduce((x, i) => x + val(i), 0); tot.innerHTML = k ? `Đã chọn <b>${on.length}</b> dạng, <b>${k}</b> câu.` : "⚠️ Hãy chọn ít nhất một dạng.";
        b.querySelectorAll(".pdR").forEach(r => { r.querySelector(".pkD").checked = !!val(r.querySelector(".pk")); });
        if (!minTouched && k) minI.value = Math.max(5, Math.round(k * 1.5));
        const ti = d.querySelector('[name="t"]'); if (!titleTouched) ti.value = on.length === 1 ? `${defTitle(f)} – ${on[0].dataset.d}`.slice(0, 120) : defTitle(f);
      } else tot.textContent = b ? `Tổng: ${[...b.querySelectorAll(".pk")].reduce((x, i) => x + val(i), 0)} câu (chọn ngẫu nhiên trong từng ô).` : "";
    };
    sel.onchange = refresh; d.addEventListener("input", e => { if (e.target.matches(".pk,.pkN")) refresh(); }); d.addEventListener("change", e => { if (e.target.matches(".pkL,.pkT")) refresh(); });
    if (duel) { sel.value = "custom"; const tl = d.querySelector('.pkT[value="TL"]'); if (tl && TYPES.length > 1) tl.checked = false; } // tự luận không chấm tự động nên bỏ khi thách đấu
    if (hasDang && !duel && DANGS.includes(S.dangOn)) { sel.value = "dang"; const i = [...d.querySelectorAll(".pickD .pk")].find(x => x.dataset.d === S.dangOn); i.value = i.max; } // đang xem một dạng: chọn sẵn dạng đó
    refresh();
    d.querySelector('[data-preset="thpt"]')?.addEventListener("click", () => {
      d.querySelectorAll('.pickBox[data-m="part"] .pk').forEach(i => { i.value = Math.min(+i.max, { TN: 18, DS: 4, TLN: 6 }[i.dataset.t] ?? 0); }); refresh();
    });
    d.querySelectorAll("[data-x]").forEach(b => b.onclick = async () => {
      const fd = new FormData(d.querySelector("form")), nos = new Set(choose(fd.get("pick")));
      if (!nos.size) { toast("Chưa chọn câu nào: hãy nhập số câu cần lấy."); return; }
      const qs = doc.qs.filter(q => nos.has(q.no)), title = String(fd.get("t")).trim().slice(0, 120) || defTitle(f), fmt = b.dataset.x;
      if ((fd.get("xk") || fmt === "zip") && !vipFor(f)) { toast(student() ? "Bản kèm lời giải của đề này nằm ngoài gói của em." : "Bản kèm lời giải dành cho học viên VIP. Hãy đăng nhập, hoặc bỏ chọn « Kèm đáp án và lời giải »."); return; }
      if (fmt === "slide") { try { await loadSlide(); window.LHMSlide.openFor(slideApi(), f, qs, title); } catch (e) { toast(e.message); } return; }
      const w = fmt === "pdf" ? window.open("about:blank", "_blank") : null;
      if (fmt === "pdf" && !w) { toast("Trình duyệt chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên rồi bấm lại."); return; }
      const old = b.textContent; b.disabled = true; b.textContent = "Đang tạo…";
      try {
        if (!window.LHMExport) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/export.js?v=5"; s.onload = res; s.onerror = rej; document.head.append(s); });
        const api = { f, rich, clusterBox, typeset, drawFigures }, opt = { title, withKey: !!fd.get("xk"), minutes: +fd.get("m") || 0, name: slugify(title) };
        if (fmt === "pdf") { await LHMExport.pdf(api, qs, opt, w); toast("Đã mở bản in: chọn « Lưu thành PDF »."); }
        else { const zp = fmt === "zip", blob = await (zp ? LHMExport.wordZip : LHMExport.word)(api, qs, opt), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = slugify(title) + (zp ? ".zip" : ".docx"); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("Đã tải file Word."); }
      } catch (err) { console.warn(err); if (w) w.close(); toast("Xuất đề lỗi: " + (err?.message || err)); }
      b.disabled = false; b.textContent = old;
    });
    d.addEventListener("submit", e => {
      if (e.submitter?.value !== "ok") return; e.preventDefault();
      const fd = new FormData(d.querySelector("form")), m = Math.max(1, Math.min(180, +fd.get("m") || def));
      let qs = choose(fd.get("pick"));
      if (!qs.length) { toast("Chưa chọn câu nào: hãy nhập số câu cần lấy."); return; }
      const t = String(fd.get("t")).slice(0, 120).trim();
      let startMs = 0;
      if (assign && fd.get("sm") === "all") {
        const [hh, mi] = String(fd.get("at") || "").split(":").map(Number), s = new Date(); s.setHours(hh || 0, mi || 0, 0, 0);
        if (s.getTime() < Date.now() - 60e3) s.setDate(s.getDate() + 1); // giờ đã qua: hiểu là ngày mai
        startMs = s.getTime();
      }
      const byEl = d.querySelector(".pickBy"), by = byEl && !byEl.hidden && fd.get("by");
      const token = [f.id, m, by ? fd.get("r").toUpperCase() : fd.get("r"), qs.length === n ? "" : qs.map(no => noBen(f, doc.qs[no - 1].ono || no)).sort((a, b) => a - b).map(x => x.toString(36)).join(".")].join("-").replace(/-$/, "")
        + (startMs ? "@" + Math.round(startMs / 60e3).toString(36) : "")
        + (t && t !== defTitle(f) ? "~" + b64.enc(t) : "");
      const title = t || defTitle(f);
      if (duel) {
        const who = String(fd.get("who") || "").trim().slice(0, 30); try { localStorage.setItem("lhm-duel-name", who); } catch {}
        const dtok = token + "!" + b64.enc(JSON.stringify({ n: who }));
        const durl = location.origin + location.pathname + "#/thi/" + dtok + "/" + slugify(title);
        const dmsg = `⚔️ ${who} thách bạn: ${title}\n${qs.length} câu · ${m} phút. Làm xong gửi lại kết quả so điểm nhé!\n👉 ${durl}`;
        sharePanel(d.querySelector("form"), { h: "⚔️ Link thách đấu", intro: "Gửi thẻ mời có mã QR cho bạn, hoặc cho bạn quét ngay trên màn hình này. Em cũng nên tự làm trước để gửi điểm thách bạn.", msg: dmsg,
          card: { duel: true, who, title, facts: [`${qs.length} câu`, `${m} phút`], url: durl }, extra: `<a class="btn primary" href="#/thi/${dtok}/${slugify(title)}" id="dgo">Tự làm trước</a>` });
        d.querySelector("#dgo").onclick = () => d.close();
        return;
      }
      const url = location.origin + location.pathname + "#/thi/" + token + "/" + slugify(title);
      if (!assign) { d.close(); location.hash = "#/thi/" + token + "/" + slugify(title); return; }
      const when = startMs ? `\n🕒 Bắt đầu lúc ${hhmm(startMs)}` : "";
      const msg = `📘 ${title}\n${qs.length} câu · ${m} phút${when}\n👉 ${url}`;
      sharePanel(d.querySelector("form"), { h: "🔗 Link giao đề", intro: `Gửi thẻ mời có mã QR vào nhóm lớp, hoặc cho học sinh quét ngay trên màn hình.${startMs ? ` Cả lớp bắt đầu lúc <b>${hhmm(startMs)}</b>.` : ""}`, msg,
        card: { title, facts: [`${qs.length} câu`, `${m} phút`], when: startMs ? `🕒 Bắt đầu lúc ${hhmm(startMs)}` : "", url }, extra: '<button type="button" class="btn primary" id="show">📺 Chiếu cho cả lớp</button>' });
      d.querySelector("#show").onclick = () => { d.close(); projectExam(url, title, qs.length, m, startMs); };
    });
  }

  async function pageBattle(path) {
    setNav("");
    if (!window.LHMBattle) throw Error("Chưa tải được mô-đun đấu trường.");
    const isNew = path.startsWith("new/"), root = view();
    const fromId = async id => {
      const f = S.byId.get(id); if (!f || f.local) throw Error("Chỉ hỗ trợ đề có trên ngân hàng trực tuyến.");
      const d=await loadDoc(f); return { f, qs:d.qs };
    };
    await window.LHMBattle.open({root, token:isNew?path.slice(4):null, code:isNew?null:path,
      name:vipState.name || watchName(), admin:isAdmin(), get adminKey(){try{return isAdmin()?localStorage.getItem("lhm-admin-vip-secret")||"":"";}catch{return "";}}, banks:isAdmin()?files().filter(f=>f.kind!=="kh"&&!f.local).map(f=>({id:f.id,title:f.title||f.name||f.path,path:f.path,subject:f.subject,grade:f.grade})):[], get vip(){ return student() && vipState.token ? {token:vipState.token,device:vipDevice()} : null; },
      fromId, fromToken:async token => {
        const cfg=parseToken(token), d=await fromId(cfg.f);
        return {...d,title:cfg.t||defTitle(d.f),qs:(cfg.q?nosNay(d.f,cfg.q).map(no=>d.qs[no-1]):d.qs).filter(Boolean)};
      },
      render:(q,f,el)=>{
        const ctx={tikz:[]};el.innerHTML=withClusters([q],f,ctx,(x,d)=>questionHTML({...x,dno:d},f,ctx,"exam",String(x.no)));
        for(const item of el.querySelectorAll(".q,.prose"))lazyTypeset(item);
        drawFigures(el,ctx);
      },
      qr:loadQr,qrSvg
    });
  }

  async function pageExam(token) {
    setNav("de");
    let cfg; try { cfg = parseToken(token); } catch { view().innerHTML = '<p class="muted">Link đề không hợp lệ.</p>'; return; }
    const f = S.byId.get(cfg.f) || files().find(x => x.path === cfg.p);
    if (!f) { const c = S.byId.get(S.alias?.get(cfg.f)); view().innerHTML = c ? `<p class="muted">Đề này đã được soạn lại. <a href="#/f/${c.id}">Mở ${esc(c.title)} của bài</a></p>` : '<p class="muted">Đề này không còn trên hệ thống.</p>'; return; }
    if (!cfg.t) cfg.t = defTitle(f);
    view().innerHTML = '<p class="loading">Đang tải đề…</p>'; const ld = view().querySelector(".loading");
    const doc = await loadDoc(f); if (!ld.isConnected) return; // trang đã vẽ lại trong lúc tải
    const qs = (cfg.q ? nosNay(f, cfg.q).map(no => doc.qs[no - 1]) : doc.qs).filter(Boolean);
    const KEY = "lhm-exam-" + fnv(token.split("/")[0]), saved = store.get(KEY);
    if (rnOf(f) && !qs.length) { view().innerHTML = `<p class="muted">Các câu trong link này đã được gộp vào đề ôn vì bị trùng. <a href="#/f/${f.id}">Mở ${esc(defTitle(f))}</a></p>`; return; }
    if (saved && rnOf(f) && !saved.rn) { saved.a = ansNay(f, saved.a, no => doc.qs[no - 1]?.type === "TN"); if (saved.mk) saved.mk = nosNay(f, saved.mk); saved.rn = 1; store.set(KEY, saved); } // bài thi lưu trước khi xóa câu trùng
    const secs = seed => ["TN", "DS", "TLN", "TL"].map(t => [t, mixList(qs.filter(q => q.type === t), seed)]).filter(([, a]) => a.length);
    const sections = secs(0);
    // đề nhiều dạng: mỗi dạng là một bài con, thời gian chia theo số câu
    const byD = !cfg.by || cfg.s ? [] : [...new Set(qs.map(q => q.dg).filter(Boolean))].map(name => {
      const nos = qs.filter(q => q.dg === name).map(q => q.no).sort((a, b) => a - b), m = Math.max(3, Math.ceil(cfg.m * nos.length / qs.length)), t = `${cfg.t.slice(0, 80)} – ${name}`.slice(0, 160);
      return { name, nos, m, t, tok: `${f.id}-${m}-${cfg.r}-${nos.map(x => noBen(f, x).toString(36)).join(".")}~${b64.enc(t)}` };
    }); if (byD.length < 2) byD.length = 0;
    const watched = (sections, s) => ({ on: true, data: () => { const st = store.get(KEY) || s, st0 = st.end - cfg.m * 60e3; return { k: fnv(token.split("/")[0] + st.end), f: f.id, m: "thi", t: cfg.t.slice(0, 160), el: Math.max(0, (st.done || Date.now()) - st0), left: Math.max(0, st.end - Date.now()),
      a: watchCells(f, sections.flatMap(x => x[1]), q => st.a[String(q.no)]), done: st.done ? 1 : 0, sc: st.done ? s.sc : null }; } });
    const intro = () => {
      const dl = cfg.d && cfg.d.n ? `<div class="duelBan">⚔️ <b>${esc(cfg.d.n)}</b> thách em làm bài này${cfg.d.s != null ? `: đạt <b>${String(cfg.d.s).replace(".", ",")}/10</b>${cfg.d.k != null ? ` (đúng ${cfg.d.k}/${cfg.d.N} câu)` : ""}${cfg.d.sec ? ` trong ${mmssOf(cfg.d.sec)}` : ""}. Em có vượt qua không?` : "!"}</div>` : "";
      view().innerHTML = `<section class="examIntro">${dl}<p class="eyebrow">${esc(monLop(f))}</p><h1>${esc(cfg.t)}</h1>
        <ul class="facts"><li>⏱ <b>${cfg.m} phút</b></li><li>📄 <b>${qs.length} câu</b>: ${sections.map(([t, a]) => a.length + " " + TYPE_NAME[t].toLowerCase()).join(", ")}</li><li>Hết giờ bài tự nộp.</li></ul>
        ${student() || adminSession() || leaderGroup() ? "" : `<label class="whoIn">Họ tên và lớp của em<input id="exWho" maxlength="40" autocomplete="name" value="${esc(watchName())}" placeholder="VD: Nguyễn Minh Anh 12A1"></label>`}${adminSession() || leaderGroup() ? "" : watchNote("Trong lúc em làm, Thầy xem được em đang làm đề này, câu nào đúng, câu nào sai.")}
        <button class="btn primary big" id="go">${byD.length ? `Làm cả ${qs.length} câu` : "Bắt đầu làm bài"}</button>
        ${!f.local && qs.some(q=>["TN","DS","TLN"].includes(q.type)&&q.answer!=null) ? `<a class="btn big duelBtn" href="#/doi/new/${esc(token.split("/")[0])}">⚔️ Đối kháng đồng đội</a>` : ""}
        ${byD.length ? `<div class="byD"><p><b>Hoặc chọn một dạng để làm riêng:</b></p>${byD.map((g, i) => `<button type="button" class="dchip" data-i="${i}"><span>${store.get("lhm-exam-" + fnv(g.tok))?.done ? "✓" : i + 1}</span><em>${esc(g.name)}</em><small>${g.nos.length} câu · ${g.m} phút</small></button>`).join("")}</div>` : ""}</section>`;
      for (const b of view().querySelectorAll(".byD .dchip")) b.onclick = () => { const g = byD[b.dataset.i]; (S.parExam ||= {})[g.tok] = location.hash; location.hash = `#/thi/${g.tok}/${slugify(g.t)}`; };
      let auto = false; const who = $("#exWho"); if (who) who.oninput = () => { try { localStorage.setItem(WNAME, who.value.trim().slice(0, 40)); } catch {} };
      $("#go").onclick = () => { if (who?.isConnected && !student() && !who.value.trim() && !auto) { toast("Em ghi họ tên và lớp trước khi bắt đầu."); who.focus(); return; }
        if (isTablet()) goFull(); store.set(KEY, { end: cfg.s ? cfg.s + cfg.m * 60e3 : Date.now() + cfg.m * 60e3, a: {}, seed: newSeed(), ...(rnOf(f) ? { rn: 1 } : {}) }); run(); };
      if (cfg.s) {
        const go = $("#go"), end = cfg.s + cfg.m * 60e3;
        const wait = () => {
          if (!document.body.contains(go)) return clearInterval(w);
          const now = Date.now();
          if (now < cfg.s) { const s = Math.ceil((cfg.s - now) / 1000); go.disabled = true; go.textContent = `Cả lớp bắt đầu lúc ${hhmm(cfg.s)} · còn ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
          else if (now < end) { clearInterval(w); go.disabled = false; go.textContent = "Bắt đầu làm bài"; auto = true; go.click(); } // cả lớp vào giờ: chưa kịp ghi tên vẫn được làm
          else { clearInterval(w); go.disabled = true; go.textContent = "Đã hết giờ làm bài"; }
        };
        const w = setInterval(wait, 500); wait();
      }
    };
    const run = () => {
      const st = store.get(KEY); const ctx = { tikz: [] }; const sections = secs(st.seed || 0);
      jobAdd({ k: KEY, h: "#/thi/" + token, t: cfg.t });
      let no = 0, html = "";
      const renum = sections.map(([t, a]) => { const head = `<h2 class="secH partH p-${t}">${SEC_NAME[t]}</h2>`; return head + withClusters(a, f, ctx, (q, d) => questionHTML({ ...q, no: ++no, dno: d }, f, ctx, "exam", String(q.no))); });
      html = renum.join("");
      view().innerHTML = `<div class="examBar"><b>${esc(cfg.t)}</b><span id="clock">--:--</span><button class="btn sm" data-rec type="button" title="Quay màn hình / ghi âm">⏺</button><button class="btn sm" id="rmBtn" type="button" title="Hẹn giờ nhắc trong lúc làm bài">⏰ Nhắc <small id="rmN"></small></button><button class="btn primary sm" id="submit">Nộp bài</button><div class="rmPanel" id="rmPanel" hidden></div></div><div class="examSpace"></div><div class="doc exam">${html}</div><div class="row center"><button class="btn primary big" id="submit2">Nộp bài</button></div>`;
      for (const el of view().querySelectorAll(".q,.secH,.prose")) lazyTypeset(el);
      drawFigures(view(), ctx);
      setTimeout(() => { for (const i of view().querySelectorAll("img[loading=lazy]")) i.loading = "eager"; }, 1500); // tải sẵn hình mọi câu, mất mạng giữa chừng vẫn đủ hình
      const cards = [...view().querySelectorAll(".q")];
      const save = () => { const s = store.get(KEY); if (s && !s.done) { s.a = collect(); store.set(KEY, s); watchTouch(); } };
      const collect = () => { const a = {}; for (const c of cards) { const k = c.dataset.key, t = c.dataset.type;
        if (t === "TN") { const p = c.querySelector(".opt.picked"); if (p) a[k] = +p.dataset.i; }
        if (t === "DS") a[k] = [...c.querySelectorAll(".tfrow")].map(r => r.dataset.v ?? null);
        if (t === "TLN") a[k] = c.querySelector("input").value;
        if (t === "TL") { const ta = c.querySelector("textarea"); if (ta) a[k] = ta.value; } } return a; };
      for (const c of cards) {
        const k = c.dataset.key, t = c.dataset.type, v = st.a[k];
        { const q0 = sections.flatMap(x => x[1]).find(x => String(x.no) === k); if (q0) addAskBtn(c, { ...q0, dno: c.querySelector(".qno")?.textContent.replace(/\D+/g, "") || q0.no }, f); }
        if (t === "TN") c.querySelectorAll(".opt").forEach(b => { if (v === +b.dataset.i) b.classList.add("picked"); b.onclick = () => { c.querySelectorAll(".opt").forEach(x => x.classList.toggle("picked", x === b)); save(); }; });
        if (t === "DS") c.querySelectorAll(".tfrow").forEach((r, i) => { if (v && v[i] != null) { r.dataset.v = v[i]; r.querySelector(`[data-v="${v[i]}"]`)?.classList.add("on"); }
          r.querySelectorAll("button").forEach(b => b.onclick = () => { r.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); r.dataset.v = b.dataset.v; save(); }); });
        if (t === "TLN") { const inp = c.querySelector("input"); inp.value = v || ""; tlnPaint(inp); inp.oninput = save; }
        if (t === "TL") { c.querySelector(".stem").insertAdjacentHTML("afterend", '<textarea class="tlAns" rows="4" placeholder="Ghi tóm tắt bài làm (không chấm tự động)"></textarea>'); const ta = c.querySelector("textarea"); ta.value = v || ""; ta.oninput = save; }
      }
      if (!f.local) watchOn(watched(sections, st), true);
      // đánh dấu câu cần xem / làm lại: lưu cùng bài đang làm
      const mks = new Set((st.mk || []).map(String));
      for (const c of cards) {
        const b = document.createElement("button"), k = c.dataset.key; b.type = "button"; b.className = "btn sm mark"; c.querySelector(".qh").append(b);
        const pm = () => { const on = mks.has(k); c.classList.toggle("marked", on); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.title = on ? "Bỏ đánh dấu" : "Đánh dấu để làm lại câu này"; b.innerHTML = `🔖<span class="lg2"> ${on ? "Đã đánh dấu" : "Đánh dấu"}</span>`; };
        b.onclick = () => { mks.has(k) ? mks.delete(k) : mks.add(k); const s = store.get(KEY); if (s) { s.mk = [...mks]; store.set(KEY, s); } pm(); }; pm();
      }
      bindQNav({ state: c => { const v = ansOf(c); return { s: !v ? "" : c.dataset.type === "DS" && v.includes("–") ? "half" : "done", v }; } });
      // Hẹn giờ nhắc: nhắc khi còn X phút hoặc sau N phút; kêu bíp, rung và hiện thông báo; lưu để tải lại trang không mất
      const RK = KEY + "-rm"; let rms = store.get(RK, []).filter(r => r.at > Date.now()); let actx = null;
      const beep = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); [0, .35, .7].forEach(t => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + .2); }); } catch {} };
      const mmss = ms => { const x = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0"); };
      const saveRm = () => { store.set(RK, rms); paintRm(); };
      const fire = r => {
        beep(); try { navigator.vibrate?.([300, 150, 300]); } catch {}
        const left = Math.max(0, (store.get(KEY)?.end || 0) - Date.now());
        document.querySelector(".rmBanner")?.remove();
        const bn = document.createElement("div"); bn.className = "rmBanner"; bn.innerHTML = `⏰ <b>${esc(r.label)}</b> · còn <b>${mmss(left)}</b> <button class="btn sm" type="button">Đã biết</button>`;
        bn.querySelector("button").onclick = () => bn.remove(); document.body.append(bn); setTimeout(() => bn.remove(), 20000);
      };
      function paintRm() {
        const n = $("#rmN"), pn = $("#rmPanel"); if (!n || !pn) return;
        n.textContent = rms.length || ""; if (pn.hidden) return;
        const left = Math.max(0, (store.get(KEY)?.end || 0) - Date.now());
        pn.innerHTML = `<p class="rmH">Nhắc khi còn:</p><div class="rmChips">${[30, 15, 10, 5, 1].filter(x => x * 60e3 < left).map(x => `<button type="button" class="chip ${rms.some(r => r.k === "e" + x) ? "on" : ""}" data-e="${x}">${x} phút</button>`).join("")}</div>
          <p class="rmH">Hẹn giờ nhắc sau:</p><div class="rmRow"><input id="rmMin" type="number" min="1" max="180" value="10"><span>phút</span><input id="rmLabel" placeholder="Nội dung nhắc (tùy chọn)"><button type="button" class="btn sm primary" id="rmAdd">Đặt</button></div>
          ${rms.length ? `<p class="rmH">Đang chờ:</p><ul class="rmList">${[...rms].sort((a, b) => a.at - b.at).map(r => `<li><span>${esc(r.label)}</span><b>${mmss(r.at - Date.now())}</b><button type="button" class="x" data-id="${r.id}" aria-label="Xóa nhắc">✕</button></li>`).join("")}</ul>` : ""}`;
        pn.querySelectorAll("[data-e]").forEach(b => b.onclick = () => {
          const x = +b.dataset.e, k = "e" + x, st = store.get(KEY);
          if (rms.some(r => r.k === k)) rms = rms.filter(r => r.k !== k); else { rms.push({ id: k, k, at: st.end - x * 60e3, label: `Còn ${x} phút` }); beep(); }
          saveRm();
        });
        pn.querySelector("#rmAdd").onclick = () => {
          const m = Math.max(1, Math.min(180, +pn.querySelector("#rmMin").value || 10)), at = Date.now() + m * 60e3, st = store.get(KEY);
          if (at >= st.end) { toast("Hẹn giờ phải trước lúc hết giờ làm bài."); return; }
          rms.push({ id: "c" + at, k: "c", at, label: pn.querySelector("#rmLabel").value.trim().slice(0, 60) || `Đã ${m} phút` }); beep(); saveRm();
        };
        pn.querySelectorAll(".x").forEach(b => b.onclick = () => { rms = rms.filter(r => r.id !== b.dataset.id); saveRm(); });
      }
      $("#rmBtn").onclick = e => { e.stopPropagation(); const pn = $("#rmPanel"); pn.hidden = !pn.hidden; paintRm(); };
      document.addEventListener("click", e => { const pn = $("#rmPanel"); if (pn && !pn.hidden && !e.composedPath().includes(pn) && e.target.id !== "rmBtn") pn.hidden = true; });
      paintRm();
      const tick = () => {
        const s = store.get(KEY); if (!s || s.done) return;
        const left = Math.max(0, s.end - Date.now()), mm = Math.floor(left / 60e3), ss = Math.floor(left / 1000) % 60;
        const c = $("#clock"); if (!c) return clearInterval(timer);
        c.textContent = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`; c.classList.toggle("warn", left < 5 * 60e3);
        const due = rms.filter(r => r.at <= Date.now());
        if (due.length) { rms = rms.filter(r => r.at > Date.now()); saveRm(); due.forEach(fire); }
        else if (!$("#rmPanel").hidden) paintRm();
        if (left <= 0) { clearInterval(timer); finish(true); }
      };
      const finish = auto => {
        if (!auto) { const blank = cards.filter(c => { const a = collect()[c.dataset.key]; return a == null || a === "" || (Array.isArray(a) && a.some(x => x == null)); }).length;
          if (!confirm(blank ? `Còn ${blank} câu chưa làm xong. Nộp bài?` : "Nộp bài?")) return; }
        clearInterval(timer); const s = store.get(KEY); s.a = collect(); s.done = Math.min(Date.now(), s.end || Infinity); store.set(KEY, s); WT.fin = true; result();
      };
      $("#submit").onclick = () => finish(false); $("#submit2").onclick = () => finish(false);
      const timer = setInterval(tick, 500); tick(); // sau finish: bài mở lại có thể đã hết giờ
    };
    const result = () => {
      let lastT = null;
      const st = store.get(KEY), show = cfg.r === "p" || seeKey(f); const ctx = { tikz: [] }; const sections = secs(st.seed || 0);
      let got = 0, max = 0, no = 0; const rows = [];
      for (const [t, a] of sections) for (const q of a) {
        no++; const v = st.a[String(q.no)]; let pts = 0, mx = 0, ok = null;
        if (t === "TN" && q.answer != null) { mx = .25; ok = v === q.answer; pts = ok ? .25 : 0; }
        if (t === "DS" && q.answer) { mx = 1; const k = (v || []).filter((x, i) => x != null && (x === "1") === q.answer[i]).length; pts = dsScore(k); ok = k === 4; }
        if (t === "TLN" && q.answer != null) { const w = f.subject === "Toán" ? .5 : .25; mx = w; ok = !!tlnOk(v ?? "", q.answer); pts = ok ? w : 0; }
        got += pts; max += mx; rows.push({ q, no, dno: rows.filter(x => x.t === t).length + 1, t, v, ok, pts, mx });
      }
      const score10 = max ? Math.round(got / max * 100) / 10 : 0;
      if (WT.fin) { WT.fin = false; watchOn({ ...watched(sections, { ...st, sc: score10 }), on: false }, true); }
      if (student() && qs.length === doc.qs.length && max) { const p = PG.all[f.id] || {}; if (!(p.x && p.s >= score10)) setProg(f, { t: autoN(f), s: Math.max(p.s || 0, score10), x: p.x || Date.now() }); } // chỉ tính khi làm trọn đề
      const fmt = x => String(Math.round(x * 100) / 100).replace(".", ",");
      const mkd = rows.filter(r => (st.mk || []).map(String).includes(String(r.q.no)));
      const usedSec = st.done && st.end ? Math.max(0, Math.round((st.done - (st.end - cfg.m * 60e3)) / 1000)) : 0;
      const nOk = rows.filter(r => r.ok).length, nAuto = rows.filter(r => r.ok !== null).length;
      let vs = "";
      if (cfg.d && cfg.d.n && cfg.d.s != null) { const o = +cfg.d.s; vs = score10 > o || (score10 === o && cfg.d.sec && usedSec && usedSec < cfg.d.sec) ? "🏆 Em đã thắng" : score10 === o ? "🤝 Hòa với" : "💪 Em chưa vượt qua"; vs = `<p class="duelRes">${vs} <b>${esc(cfg.d.n)}</b> (${fmt(o)} điểm${cfg.d.sec ? ", " + mmssOf(cfg.d.sec) : ""})</p>`; }
      view().innerHTML = `<section class="scoreBox"><p class="eyebrow">${esc(cfg.t)}</p><div class="score">${fmt(score10)}<small>/10</small></div>
        <p>Đúng ${nOk}/${nAuto} câu chấm tự động · ${fmt(got)}/${fmt(max)} điểm thô${usedSec ? " · ⏱ " + mmssOf(usedSec) : ""}</p>${vs}
        ${rows.some(r => r.ok === false) ? `<div class="wrongSum"><b>❌ Các câu sai:</b> ${[...new Set(rows.map(r => r.t))].filter(t => rows.some(r => r.t === t && r.ok === false)).map(t => `<span class="wsPart">${SEC_NAME[t].split(".")[0]}: ${rows.filter(r => r.t === t && r.ok === false).map(r => `<a href="#r${r.no}" data-r="${r.no}" class="wsNo">Câu ${r.dno}</a>`).join("")}</span>`).join("")}</div>` : '<p class="allOk">🎉 Không sai câu nào được chấm tự động!</p>'}
        ${mkd.length ? `<div class="wrongSum mkSum"><b>🔖 Câu em đã đánh dấu:</b> ${[...new Set(mkd.map(r => r.t))].map(t => `<span class="wsPart">${SEC_NAME[t].split(".")[0]}: ${mkd.filter(r => r.t === t).map(r => `<a href="#r${r.no}" data-r="${r.no}" class="wsNo">Câu ${r.dno}</a>`).join("")}</span>`).join("")}<div><button type="button" class="btn sm mark on" id="redoMk">🔁 Làm lại ${mkd.length} câu này</button></div></div>` : ""}
        <div class="row center"><a class="btn" href="#/f/${f.id}">Xem lại đề</a><button class="btn" id="again">Làm lại</button>${byD.length ? '<button class="btn" id="othD">📂 Làm theo dạng</button>' : S.parExam?.[token.split("/")[0]] ? '<button class="btn" id="othD">📂 Chọn dạng khác</button>' : ""}<button class="btn primary" id="sendRes">📤 Gửi kết quả / thách bạn</button>${show ? "" : '<button class="btn primary" id="k">🔑 Mở đáp án</button>'}${vip() ? "" : '<button class="btn" id="kv">⭐ VIP: lời giải</button>'}</div></section>
        <div id="resGrid">${[...new Set(rows.map(r => r.t))].map(t => `<p class="gridH">${SEC_NAME[t]}</p><div class="grid10">${rows.filter(r => r.t === t).map(r => `<a href="#r${r.no}" data-r="${r.no}" class="cell ${r.ok === null ? "na" : r.ok ? "ok" : "bad"}">${r.dno}</a>`).join("")}</div>`).join("")}</div>
        <div class="doc review">${rows.map(r => {
          const q = { ...r.q, no: r.no, dno: r.dno }; let mine = "";
          let pre = ""; if (r.t !== lastT) { pre += `<h2 class="secH partH p-${r.t}">${SEC_NAME[r.t]}</h2>`; lastT = r.t; }
          if (q.cl && !rows.slice(0, rows.indexOf(r)).some(x => x.q.cl === q.cl)) pre += clusterBox(q.clSrc, rows.filter(x => x.q.cl === q.cl).map(x => x.dno), f, ctx);
          if (r.t === "TN") mine = r.v != null ? `Bạn chọn <b>${LETTERS[r.v]}</b>` : "Chưa chọn";
          if (r.t === "DS") mine = "Bạn chọn: " + (r.v || []).map((x, i) => `${SUBS[i]}) ${x == null ? "—" : x === "1" ? "Đ" : "S"}`).join(" · ");
          if (r.t === "TLN") mine = `Bạn trả lời: <b>${esc(r.v || "—")}</b>`;
          return pre + `<div id="r${r.no}" class="revWrap ${r.ok === null ? "" : r.ok ? "isOk" : "isBad"}"><p class="mine">${r.ok === null ? "📝" : r.ok ? "✅" : "❌"} <b>Câu ${r.dno}</b> <small>(${SEC_NAME[r.t].split(".")[0]})</small> — ${r.ok === null ? "Không chấm tự động" : r.ok ? "Đúng" : "<b>Sai</b>"} · ${mine}${r.mx ? ` · ${fmt(r.pts)}/${fmt(r.mx)} đ` : ""}</p>${questionHTML(q, f, ctx, "review", String(r.q.no))}</div>`;
        }).join("")}</div>`;
      for (const el of view().querySelectorAll(".q,.prose,.secH")) lazyTypeset(el); window.scrollTo(0, 0); markDrafts(view());
      drawFigures(view(), ctx);
      const cards = view().querySelectorAll(".q");
      rows.forEach((r, i) => {
        const c = cards[i];
        if (r.t === "TN" && r.v != null) c.querySelectorAll(".opt")[r.v]?.classList.add("picked", r.ok ? "right" : "wrong");
        if (r.t === "DS") c.querySelectorAll(".tfrow").forEach((row, j) => { const x = (r.v || [])[j]; if (x != null) row.querySelector(`[data-v="${x}"]`)?.classList.add("on"); });
        c.querySelectorAll("button:not(.draftBtn):not(.recQ):not(.askAI)").forEach(b => b.disabled = true);
        if (show) { if (cfg.r === "p" && !seeKey(f)) S.forceKey = true; showSolution(c, r.q, f); S.forceKey = false; }
        addAskBtn(c, { ...r.q, no: r.no, dno: r.dno }, f); if (!isAdmin()) { rateBox(c, r.q, f, () => r.ok); errBtn(c, { ...r.q, dno: r.dno }, f, r.q.ono || r.q.no); }
      });
      // bấm số câu trong bảng: cuộn tới câu đó (không đổi địa chỉ trang)
      for (const a of view().querySelectorAll(".grid10 .cell, .wsNo")) a.onclick = e => {
        e.preventDefault(); const el = document.getElementById("r" + a.dataset.r); if (!el) return;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => el.scrollIntoView({ block: "start" }), 700); // chỉnh lại sau khi công thức phía trên vẽ xong
        el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
      };
      view().insertAdjacentHTML("beforeend", '<button type="button" class="btn toGrid" id="toGrid">↑ Bảng kết quả</button>');
      $("#toGrid").onclick = () => $("#resGrid").scrollIntoView({ behavior: "smooth", block: "center" });
      $("#again").onclick = () => { store.del(KEY); intro(); };
      if ($("#othD")) $("#othD").onclick = () => { if (byD.length) intro(); else location.hash = S.parExam[token.split("/")[0]]; };
      if ($("#redoMk")) $("#redoMk").onclick = () => { // đề con chỉ gồm các câu đã đánh dấu, thời gian chia theo số câu
        const t = cfg.t.replace(/ – câu đánh dấu$/, "") + " – câu đánh dấu", m = Math.max(3, Math.ceil(cfg.m * mkd.length / qs.length));
        const tok = `${f.id}-${m}-${cfg.r}-${mkd.map(r => noBen(f, r.q.no)).sort((a, b) => a - b).map(x => x.toString(36)).join(".")}~${b64.enc(t)}`, h = `#/thi/${tok}/${slugify(t)}`;
        store.del("lhm-exam-" + fnv(tok)); if (location.hash === h) route(); else location.hash = h;
      };
      $("#sendRes").onclick = async () => {
        let who = ""; try { who = localStorage.getItem("lhm-duel-name") || ""; } catch {}
        who = (prompt("Tên của em (để bạn biết ai thách):", who) || "").trim().slice(0, 30); if (!who) return;
        try { localStorage.setItem("lhm-duel-name", who); } catch {}
        const part = [...new Set(rows.map(r => r.t))].filter(t => rows.some(r => r.t === t && r.ok !== null)).map(t => { const a = rows.filter(r => r.t === t && r.ok !== null); return `${{ TN: "Trắc nghiệm", DS: "Đúng/Sai", TLN: "Trả lời ngắn" }[t] || t} ${a.filter(r => r.ok).length}/${a.length}`; }).join(" · ");
        const lv = ["NB", "TH", "VD", "VDC"].filter(l => rows.some(r => r.q.level === l && r.ok !== null)).map(l => { const a = rows.filter(r => r.q.level === l && r.ok !== null); return `${LEVEL_NAME[l]} ${a.filter(r => r.ok).length}/${a.length}`; }).join(" · ");
        const wrong = [...new Set(rows.map(r => r.t))].filter(t => rows.some(r => r.t === t && r.ok === false)).map(t => `${{ TN: "TN", DS: "Đ/S", TLN: "TLN" }[t] || t}: ${rows.filter(r => r.t === t && r.ok === false).map(r => r.dno).join(", ")}`).join("; ");
        const base = token.split("/")[0].replace(/!.*$/, "");
        const link = location.origin + location.pathname + "#/thi/" + base + "!" + b64.enc(JSON.stringify({ n: who, s: score10, k: nOk, N: nAuto, sec: usedSec })) + "/" + slugify(cfg.t);
        const txt = [`⚔️ ${cfg.t}`, `👤 ${who}: ${fmt(score10)}/10 điểm · đúng ${nOk}/${nAuto} câu${usedSec ? " · ⏱ " + mmssOf(usedSec) : ""}`,
          part ? "📌 Theo phần: " + part : "", lv ? "📊 Theo mức độ: " + lv : "", wrong ? "❌ Câu sai: " + wrong : "🎯 Không sai câu nào!",
          cfg.d && cfg.d.n && cfg.d.s != null ? `${score10 > +cfg.d.s ? "🏆 Thắng" : score10 === +cfg.d.s ? "🤝 Hòa" : "😅 Thua"} ${cfg.d.n} (${fmt(+cfg.d.s)} điểm)` : "",
          `🔥 Bạn có vượt qua mình không? Làm cùng đề tại 👉 ${link}`, "— Lớp học Thầy Minh · Zalo 0946111107"].filter(Boolean).join("\n");
        await loadQr();
        const d = document.createElement("dialog"); d.className = "examDlg"; d.innerHTML = '<form method="dialog"></form>'; document.body.append(d); d.addEventListener("close", () => d.remove());
        sharePanel(d.firstChild, { h: "📤 Gửi kết quả / thách bạn", intro: "Bạn quét mã QR hoặc bấm link là vào làm đúng đề này và so điểm với em.", msg: txt,
          card: { duel: true, who, score: fmt(score10) + "/10", title: cfg.t, facts: [`${qs.length} câu`, `${cfg.m} phút`], url: link } });
        d.showModal();
      };
      if ($("#k")) $("#k").onclick = openUnlock;
      if ($("#kv")) $("#kv").onclick = openVip;
    };
    // bài bỏ dở từ trước, nay đã hết giờ: chưa làm câu nào thì cho làm mới, có làm thì nộp phần đã làm
    const late = saved && !saved.done && saved.end <= Date.now(), any = saved && Object.values(saved.a || {}).some(v => Array.isArray(v) ? v.some(x => x != null) : v != null && v !== "");
    if (late && !any) { store.del(KEY); intro(); }
    else if (late) { saved.done = saved.end; store.set(KEY, saved); WT.fin = true; result(); toast("Bài lần trước đã hết giờ nên tự nộp. Bấm « Làm lại » để làm mới."); }
    else if (!saved) intro(); else if (saved.done) result(); else run();
  }

  /* ================= admin ================= */
  async function pageAdmin() {
    setNav("");
    await loadAdminJs();
    await window.LHMAdmin.open({ S, view, outline, esc, rich, typeset, drawFigures, loadDoc, describe, toast, REPO, BRANCH, fnv, urlOf, crumbs, refUrl });
    if(isAdmin()&&location.hash.split("?")[0]==="#/admin"){const a=document.createElement("a");a.className="btn primary";a.href="#/doi/admin";a.textContent="⚽ Quản lý trận đấu · Luân lưu & Cuộc đua";view().prepend(a);}
  }

  /* ================= định tuyến ================= */

  /* ================= Sổ ghi chú: nhiều trang, mỗi trang là một bảng vẽ (bút, tô sáng, tẩy, hình, zoom, giấy kẻ…) ================= */
  function pageNote() {
    setNav("so"); const NK = "lhm-note-pages";
    let pg; try { pg = JSON.parse(localStorage.getItem(NK) || "null"); } catch {}
    if (!pg || !pg.list?.length) pg = { list: [{ id: "p1", name: "Trang 1" }], cur: "p1", n: 1 };
    const save = () => { try { localStorage.setItem(NK, JSON.stringify(pg)); } catch {} };
    const v = view();
    v.innerHTML = `<div class="noteWrap"><div class="noteBar"><b>📒 Sổ ghi chú</b><button type="button" class="btn sm" data-n="prev" title="Trang trước (PageUp)">◀</button><span class="noteNo muted"></span><button type="button" class="btn sm" data-n="next" title="Trang sau (PageDown)">▶</button><div class="noteTabs"></div>
      <button type="button" class="btn sm noteMenu" data-n="menu" title="Trang mới, đổi tên, quay phim, tải ảnh, xóa" aria-label="Việc với trang" aria-haspopup="true" aria-expanded="false">⋯</button><span class="noteAct"><button type="button" class="btn sm" data-n="add">＋ Trang mới</button><button type="button" class="btn sm" data-n="ren">✎ Đổi tên</button><button type="button" class="btn sm" data-n="rec">🎬 Quay phim</button><button type="button" class="btn sm" data-n="png">⬇ Tải ảnh</button><button type="button" class="btn sm noteDel" data-n="del">🗑 Xóa trang</button></span></div>
      <div class="noteHost"></div><p class="muted sm">Mỗi trang tự lưu trên máy này. Dán ảnh bằng Ctrl+V hoặc nút 🖼 Hình, kéo thả file ảnh vào bảng; viết lên ảnh bình thường. Nút giấy kẻ ở thanh công cụ đổi nền (kẻ dòng, ô li, chấm…).</p></div>`;
    const tabs = v.querySelector(".noteTabs"), host = v.querySelector(".noteHost");
    const cur = () => pg.list.find(x => x.id === pg.cur) || pg.list[0];
    const open = () => {
      const ix = pg.list.findIndex(x => x.id === pg.cur); v.querySelector(".noteNo").textContent = (ix + 1) + "/" + pg.list.length;
      v.querySelector('[data-n=prev]').disabled = ix <= 0; v.querySelector('[data-n=next]').disabled = ix >= pg.list.length - 1;
      tabs.innerHTML = pg.list.map(x => `<button type="button" class="nt${x.id === pg.cur ? " on" : ""}" data-id="${x.id}">${esc(x.name)}</button>`).join("");
      host.innerHTML = ""; const card = document.createElement("article"); card.className = "card q noteCard"; card.dataset.key = "note-" + pg.cur; card.innerHTML = `<div class="qTop"><div class="qh"><span class="qno">📒 ${esc(cur().name)}</span></div></div>`; host.append(card);
      toggleDraft(card); card.querySelector(".draft [data-t=ve]")?.click();
    };
    const go = d => { const ix = pg.list.findIndex(x => x.id === pg.cur) + d; if (ix < 0 || ix >= pg.list.length) return; pg.cur = pg.list[ix].id; save(); open(); };
    const key = e => { if (!v.isConnected || location.hash !== "#/so") return document.removeEventListener("keydown", key); if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === "PageDown") { e.preventDefault(); go(1); } else if (e.key === "PageUp") { e.preventDefault(); go(-1); } };
    document.addEventListener("keydown", key);
    tabs.onclick = e => { const b = e.target.closest("[data-id]"); if (!b || b.dataset.id === pg.cur) return; pg.cur = b.dataset.id; save(); open(); };
    const act = v.querySelector(".noteAct"), mb = v.querySelector(".noteMenu"), moMenu = m => { act.classList.toggle("mo", m); mb.setAttribute("aria-expanded", m); }; // điện thoại: các việc với trang gom vào nút ⋯
    const dong = e => { if (!act.isConnected) return document.removeEventListener("pointerdown", dong, true); if (act.classList.contains("mo") && !act.contains(e.target) && !mb.contains(e.target)) moMenu(false); };
    document.addEventListener("pointerdown", dong, true);
    v.querySelector(".noteBar").addEventListener("click", e => {
      const k = e.target.closest("[data-n]")?.dataset.n; if (!k) return;
      moMenu(k === "menu" && !act.classList.contains("mo")); if (k === "menu") return;
      if (k === "rec") { const c = host.querySelector(".noteCard"); if (c) openStudio(c); }
      if (k === "prev" || k === "next") go(k === "next" ? 1 : -1);
      if (k === "add") { pg.n++; const id = "p" + Date.now().toString(36); pg.list.push({ id, name: "Trang " + pg.n }); pg.cur = id; save(); open(); }
      if (k === "ren") { const n = prompt("Tên trang:", cur().name); if (n && n.trim()) { cur().name = n.trim().slice(0, 40); save(); open(); } }
      if (k === "del") {
        if (pg.list.length < 2) { toast("Sổ phải còn ít nhất 1 trang."); return; }
        if (!confirm("Xóa trang « " + cur().name + " »? Không khôi phục được.")) return;
        const id = pg.cur; try { const kk = draftKey({ dataset: { key: "note-" + id } }); localStorage.removeItem(kk); idb.del(kk); } catch {}
        pg.list = pg.list.filter(x => x.id !== id); pg.cur = pg.list[0].id; save(); open();
      }
      if (k === "png") {
        const box = host.querySelector(".draft"), cv = box?.querySelector("canvas"), pane = cv?.closest(".dPane"); if (!cv) return;
        const o = document.createElement("canvas"); o.width = cv.width; o.height = cv.height; const g = o.getContext("2d"), r = cv.width / Math.max(1, cv.clientWidth);
        g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height);
        g.save(); g.scale(r, r); drawPaper(g, pane.dataset.bg || "", cv.clientWidth, cv.clientHeight, 1, 0, 0, cv.clientWidth, cv.clientHeight); g.restore();
        g.drawImage(cv, 0, 0);
        const a = document.createElement("a"); a.href = o.toDataURL("image/png"); a.download = "so-ghi-chu-" + cur().name.replace(/[^\p{L}\p{N}]+/gu, "-") + ".png"; a.click();
      }
    });
    open();
  }

  /* ---------- Soạn đề & Slide (ADMIN, VIP) ---------- */
  const loadExport = () => window.LHMExport ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/export.js?v=5"; s.onload = res; s.onerror = () => rej(Error("Không tải được bộ xuất đề.")); document.head.append(s); });
  const loadSlide = () => window.LHMSlide ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/slide.js?v=1"; s.onload = res; s.onerror = () => rej(Error("Không tải được bộ làm slide.")); document.head.append(s); });
  /* chiếu trực tiếp (assets/live.js) */
  const loadLive = () => window.LHMLive ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/live.js?v=10"; s.onload = res; s.onerror = () => rej(Error("không tải được mô-đun chiếu")); document.head.append(s); });
  const liveAuth = () => { try { const d = { device: vipDevice() }, k = adminSession() ? localStorage.getItem("lhm-admin-vip-secret") : JSON.parse(localStorage.getItem("lhm-leader") || "null")?.key; return k ? { auth: k, ...d } : null; } catch { return null; } };
  const liveUnlock = async () => { if (!adminSession()) return ""; await loadAdminJs(); return window.LHMAdmin.vipUnlock(); };
  const liveApi = () => ({ liveAuth, liveUnlock, liveCan: () => isAdmin() || isLeaderUser(), noOf, byShown, view, esc, toast, store, fnv, coll, loadDoc, defTitle, byId: id => S.byId.get(id), myName: () => student() ? vipState.name : "", TYPE_NAME, SEC_NAME, questionHTML, clusterBox, typeset, drawFigures, tlnOk, tlnPaint, dsScore, qrSvg, loadQr, loadExport, jobAdd, jobDel, readQ,
    reveal: (c, q, f) => { S.forceKey = S.forceSol = true; try { showSolution(c, q, f); } finally { S.forceKey = S.forceSol = false; } } });
  /* thanh « Đang chiếu » trên app: học sinh bấm là vào phòng, khỏi quét mã. Hỏi máy chủ khi mở app, khi quay lại app và đều đặn lúc app đang mở */
  const LN = { at: 0, rooms: [], off: new Set(), busy: false };
  function livePaint() {
    const h = location.hash, hide = adminSession() || /^#\/(live|thi|doi|admin)/.test(h); let b = $("#liveNow");
    const L = hide ? [] : LN.rooms.filter(r => !LN.off.has(r.code) && (!r.grp || r.grp === (vipState.group || leaderGroup()))).slice(0, 3);
    if (!L.length) { b?.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "liveNow"; b.setAttribute("role", "status"); document.body.append(b); b.onclick = e => { const x = e.target.closest("[data-off]"); if (x) { LN.off.add(x.dataset.off); livePaint(); } }; }
    const html = L.map(r => `<div class="lnRow"><span><b><i></i>${esc(r.by || "Thầy")} đang chiếu${r.g ? " · " + esc(r.g) : ""}</b><small>${esc(r.t || "")}</small></span><a class="btn sm" href="#/live/${esc(r.code)}">Vào phòng</a><button type="button" data-off="${esc(r.code)}" aria-label="Ẩn thông báo này" title="Ẩn thông báo này">✕</button></div>`).join("");
    if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
  }
  async function liveAsk(now) {
    const u = (window.LHM_LIVE_API || "").replace(/\/$/, ""); if (!u || document.hidden || LN.busy || adminSession() || /^#\/(live|thi|doi|admin)/.test(location.hash)) return livePaint();
    if (Date.now() - LN.at < (now ? 3e3 : student() ? 15e3 : 45e3)) return; LN.at = Date.now(); LN.busy = true;
    try { const r = await fetch(u + "/live/now", { cache: "no-store", signal: AbortSignal.timeout(8000) }); if (r.ok) { const d = await r.json(); LN.rooms = (Array.isArray(d.rooms) ? d.rooms : []).filter(x => /^[A-Z0-9]{5}$/.test(x?.code || "")); } } catch {}
    LN.busy = false; livePaint();
  }
  setTimeout(() => liveAsk(true), 1200); setInterval(() => liveAsk(), 5e3);
  document.addEventListener("visibilitychange", () => liveAsk(true)); addEventListener("online", () => liveAsk(true)); addEventListener("hashchange", () => { livePaint(); liveAsk(true); });
  async function pageLive(token) { setNav("de"); await loadLive(); await window.LHMLive.student(liveApi(), token.split("/")[0]); }
  const slideApi = () => ({ files: () => files().filter(vipFor), countQ, lessonName, loadDoc, rich, clusterBox, typeset, drawFigures, resolveImg, refUrl, loadH2I, loadExport, slugify, toast, parseTex: t => markClusters(LX.parseDoc(t)).filter(n => n.t === "q").map((n, i) => (n.q.no ??= i + 1, n.q)) });
  // "Trên máy": tải bài về học không cần mạng, thư mục đề cá nhân (assets/may.js)
  const script = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(Error("Không tải được chức năng này. Kiểm tra mạng rồi thử lại.")); }; document.head.append(s); });
  let mayP = null;
  function loadMay() {
    return mayP ||= script("assets/may.js?v=2").then(() => { LHMMay.init({ S, store, view, esc, toast, rich, typeset, script, files, mon, lop, monOrder, urlOf, resolveImg, refUrl, sha1, setNav }); return LHMMay; }).catch(e => { mayP = null; throw e; });
  }
  // menu 🛠 Công cụ (ADMIN): đóng khi bấm ra ngoài, bấm một mục hoặc nhấn Esc
  const admClose = t => { for (const d of document.querySelectorAll("details.admMenu[open]")) if (!t || !d.contains(t) || t.closest(".admPop .btn")) d.open = false; };
  document.addEventListener("toggle", e => { const d = e.target; if (!d.matches?.("details.admMenu") || !d.open || innerWidth <= 760) return; const p = d.querySelector(".admPop"), r = d.querySelector("summary").getBoundingClientRect(); p.style.top = r.bottom + 6 + "px"; p.style.left = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8)) + "px"; }, true);
  addEventListener("scroll", () => admClose(), { passive: true });
  document.addEventListener("click", e => admClose(e.target)); document.addEventListener("keydown", e => { if (e.key === "Escape") admClose(); });
  document.addEventListener("click", e => { if (!e.target.closest?.("#keepBtn")) return; const f = S.byId.get(location.hash.split("?")[0].slice(4)); if (f) loadMay().then(m => m.cat(f)).catch(x => toast(x.message)); });
  async function pageSoan() {
    setNav("soan");
    if (!vip()) { view().innerHTML = `<h1 class="pageT">🧰 Soạn đề & Slide</h1><p class="muted">Mục này dành cho ADMIN và học viên VIP.</p><button class="btn primary" id="soVip">⭐ Đăng nhập VIP</button>`; $("#soVip").onclick = () => openVip(); return; }
    view().innerHTML = '<p class="loading">Đang mở…</p>'; const ld = view().querySelector(".loading"); await loadSlide(); if (ld.isConnected) await window.LHMSlide.page(slideApi(), view());
  }
  async function route() {
    const h = location.hash.split("?")[0] || "#/"; watchOff(); window.LHMDoc?.stop(); document.body.classList.remove("dRieng");
    window.scrollTo(0, 0);
    try {
      goBar(); syncFs();
      if (h === "#/" || h === "#") pageHome();
      else if (h === "#/bai") pageBai();
      else if (h === "#/de") pageDe();
      else if (h.startsWith("#/f/")) await pageFile(h.slice(4));
      else if (h.startsWith("#/thi/")) await pageExam(h.slice(6));
      else if (h.startsWith("#/doi/")) await pageBattle(h.slice(6));
      else if (h.startsWith("#/live/")) await pageLive(h.slice(7));
      else if (h === "#/may") { view().innerHTML = '<p class="loading">Đang mở…</p>'; await (await loadMay()).page(); }
      else if (h === "#/toi") pageMe();
      else if (h === "#/so") pageNote();
      else if (h === "#/soan") await pageSoan();
      else if (h === "#/admin") await pageAdmin();
      else pageHome();
      if (["#/", "#", "#/de"].includes(h)) jobBar();
      setTimeout(() => markDrafts(view()), 300);
    } catch (e) { console.error(e); view().innerHTML = `<p class="err">Có lỗi: ${esc(e.message)}</p>`; }
  }

  /* ================= cài thành app (PWA) ================= */
  function initInstall() {
    const b = $("#installBtn"); if (!b) return;
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    if ("serviceWorker" in navigator) {
      const first = !navigator.serviceWorker.controller; navigator.serviceWorker.register("sw.js").catch(() => {});
      // lần đầu vào web: tệp tải trước khi sw.js chạy chưa được lưu, lưu bù để mất mạng vẫn mở lại được bài đang làm
      if (first && window.caches) navigator.serviceWorker.ready.then(() => setTimeout(async () => { try {
        const c = await caches.open("lhm-v3");
        for (const u of new Set(performance.getEntriesByType("resource").map(e => e.name))) { const x = new URL(u); if (x.origin !== location.origin || !/\.(css|js|json|tex|png|svg|jpe?g|webp|woff2?)$/i.test(x.pathname)) continue; const k = /\.json$/.test(x.pathname) ? x.origin + x.pathname : u; if (!await c.match(k)) { const r = await fetch(u); if (r.ok) await c.put(k, r); } }
      } catch {} }, 2500));
    }
    if (standalone || /LHMApp/.test(navigator.userAgent)) return;
    const droid = /Android/i.test(navigator.userAgent); let ev = null;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); ev = e; b.hidden = false; });
    addEventListener("appinstalled", () => { b.hidden = true; toast("Đã cài app Lớp Học Thầy Minh."); });
    if (ios || droid) b.hidden = false;
    b.onclick = async () => {
      if (ev && !droid) { ev.prompt(); const r = await ev.userChoice; if (r.outcome === "accepted") b.hidden = true; ev = null; return; }
      const d = document.createElement("dialog");
      d.innerHTML = `<form method="dialog"><h3>📲 Cài app lên màn hình</h3>${ios
        ? `<ol class="steps"><li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút <b>Chia sẻ</b> <span class="kbd">⎋↑</span> ở thanh dưới.</li><li>Chọn <b>Thêm vào MH chính</b> (Add to Home Screen) › <b>Thêm</b>.</li></ol>
           <p class="muted sm">Trên iPhone/iPad, app cài xong là một "máy" riêng: học viên VIP cần đăng nhập lại một lần trong app và nếu báo "thiết bị chưa được duyệt" thì bấm xin đổi máy để thầy duyệt.</p>`
        : droid ? `<p><a class="btn primary" href="app/LopHocThayMinh.apk" download="LopHocThayMinh.apk">⬇️ Tải app Android</a></p><ol class="steps"><li>Bấm nút trên, tải xong thì mở tệp <b>LopHocThayMinh.apk</b>.</li><li>Máy hỏi thì cho phép <b>cài từ nguồn này</b>, rồi bấm <b>Cài đặt</b>.</li><li>Mở app lần đầu khi có mạng, vào <b>📥 Trên máy</b> để tải bài về học không cần mạng.</li></ol><p class="muted sm">App riêng với trình duyệt: học viên VIP đăng nhập lại một lần trong app. Không muốn tải tệp thì bấm menu <b>⋮</b> của Chrome › <b>Thêm vào màn hình chính</b>.</p>`
        : `<ol class="steps"><li>Mở trang bằng <b>Chrome</b> hoặc <b>Edge</b>.</li><li>Bấm menu <b>⋮</b> › <b>Cài đặt ứng dụng</b> / <b>Thêm vào màn hình chính</b>.</li></ol>`}
        <div class="row end"><button class="btn primary" value="ok">Đã hiểu</button></div></form>`;
      document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal();
    };
  }

  async function boot() {
    initInstall();
    initUnlock();
    // link cũ dạng ?view=bank, ?tab=de
    const p = new URLSearchParams(location.search);
    if (!location.hash && p.get("tab") === "de") location.hash = "#/de";
    else if (!location.hash && p.get("view") === "bank") location.hash = "#/bai";
    try { await loadData(); } catch (e) { view().innerHTML = `<p class="err">Không tải được ngân hàng đề. Kiểm tra mạng; có mạng lại trang sẽ tự mở tiếp.</p>`; addEventListener("online", () => location.reload(), { once: true }); return; }
    if (p.get("unlock") === "1") openUnlock();
    window.addEventListener("hashchange", route);
    route();
    vipRestore(); trialProbe();
  }
  window.LHM = { S, unlocked, vip, packCatalog, packName, monLop, countQ, loadDoc, describe, REPO, BRANCH, files, outline, lessonName, hashWith, rich, typeset, toast, isAdmin, loadAdminJs, subjects, grades, mon, ltPrompt, ltPromptDlg };
  boot();
})();
