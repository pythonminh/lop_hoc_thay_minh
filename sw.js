/* sw.js — cài được thành app, tải nhanh: tệp tĩnh (JS/CSS/MathJax/hình/đề .tex) trả ngay từ bộ nhớ rồi cập nhật ngầm;
   trang + danh mục (manifest, data/*.json) luôn ưu tiên mạng, mất mạng hoặc mạng chậm thì dùng bản đã lưu. */
const CACHE = "lhm-v3", TAI = "lhm-tai"; // TAI: bài học sinh chủ động tải về (assets/may.js), chỉ xóa khi học sinh bấm Xóa
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "index.html"]).catch(() => {}))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TAI).map(k => caches.delete(k)))).then(() => caches.open(CACHE)).then(c => c.keys().then(ks => Promise.all(ks.filter(k => /\.json\?|\/(index\.html)?\?/.test(k.url)).map(k => c.delete(k))))).then(() => self.clients.claim())));
const STATIC = /\.(css|js|png|svg|tex|jpg|jpeg|webp|gif|woff2?)$/i;
const put = (r, res) => { if (res && res.ok && res.type === "basic") { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; };
const bare = r => { const u = new URL(r.url); return u.origin + u.pathname; }; // danh mục gọi kèm ?t=phút: lưu một bản theo tên tệp, mất mạng vẫn tìm thấy
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === "GET" && /^https:\/\/cdn\.jsdelivr\.net\/npm\/(pdfjs-dist|@rod2ik\/tikzjax)@/.test(r.url)) { // bộ đọc PDF, vẽ hình: phiên bản cố định, có bản lưu thì dùng luôn
    e.respondWith(caches.match(r.url).then(m => m || fetch(r).then(res => { if (res.ok && res.type === "cors") { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r.url, cp)); } return res; })));
    return;
  }
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".apk")) return; // API VIP, Gemini, GitHub: không can thiệp
  if (STATIC.test(u.pathname) && r.mode !== "navigate") {
    e.respondWith(caches.match(r).then(async m => {
      const tai = m ? null : await caches.open(TAI).then(c => c.match(bare(r))); // bài đã tải về máy: lưu không kèm ?v=
      const net = fetch(r).then(res => put(r, res)).catch(() => m || tai || Response.error());
      if (m || !tai) return m || net; // có bản lưu: trả ngay, mạng cập nhật ngầm cho lần sau
      return Promise.race([net, new Promise(ok => setTimeout(() => ok(tai.clone()), 3000))]).then(x => x.ok ? x : tai); // mạng quá chậm: dùng bản đã tải
    }));
    return;
  }
  // trang, manifest, JSON: mạng trước (tối đa 4 giây), rồi mới tới bản lưu
  e.respondWith(new Promise(res => {
    let done = false; const k = bare(r), fall = () => caches.match(k).then(m => m || (r.mode === "navigate" ? caches.match("index.html") : null));
    const t = setTimeout(() => fall().then(m => { if (m && !done) { done = true; res(m); } }), 4000);
    fetch(r, { cache: "no-cache" }).then(x => { clearTimeout(t); if (!done) { done = true; res(put(k, x)); } else put(k, x); })
      .catch(() => { clearTimeout(t); fall().then(m => { if (!done) { done = true; res(m || Response.error()); } }); });
  }));
});
