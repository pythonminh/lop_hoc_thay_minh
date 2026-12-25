// Máy chủ gom sao đánh giá và báo lỗi câu hỏi — Lớp Học Thầy Minh. Cloudflare Worker + D1.
// Ẩn danh: chỉ giữ mã máy ngẫu nhiên (đã băm), không giữ tên, số điện thoại hay địa chỉ IP.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS rates (f TEXT NOT NULL, q TEXT NOT NULL, d TEXT NOT NULL, s INTEGER NOT NULL, h INTEGER, ok INTEGER, t INTEGER NOT NULL, PRIMARY KEY (f, q, d))`,
  // học sinh báo đề sai / đề lỗi; flags: trưởng nhóm tick chuyển ADMIN (send), ADMIN xử lí xong (done)
  `CREATE TABLE IF NOT EXISTS errs (f TEXT NOT NULL, q TEXT NOT NULL, d TEXT NOT NULL, no INTEGER, k TEXT NOT NULL, note TEXT, t INTEGER NOT NULL, PRIMARY KEY (f, q, d))`,
  `CREATE TABLE IF NOT EXISTS flags (f TEXT NOT NULL, q TEXT NOT NULL, st TEXT NOT NULL, who TEXT, at INTEGER NOT NULL, PRIMARY KEY (f, q))`,
];
const KINDS = ["de", "loi", "da"];
let ready = null;
const ensure = env => ready ||= env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))).catch(e => { ready = null; throw e; });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
const ID = /^[0-9a-f]{6,12}$/;
const hits = new Map(), WIN = 10 * 60e3, LIMIT = 600; // cả lớp có thể chung một mạng nên để rộng
const wrong = new Map(); // khóa sai theo IP
// Hỏi máy chủ VIP xem khóa này là ADMIN hay trưởng nhóm (nối nội bộ qua binding VIP); máy chủ này không giữ khóa nào.
async function role(req, env) {
  const a = req.headers.get("Authorization") || "", ip = req.headers.get("CF-Connecting-IP") || "local", w = wrong.get(ip), bad = (m, s) => Object.assign(Error(m), { status: s });
  if (!/^Bearer \S{8,}$/.test(a)) throw bad("Cần đăng nhập trưởng nhóm hoặc ADMIN.", 401);
  if (w && Date.now() - w.t < WIN && w.n >= 10) throw bad("Sai khóa quá nhiều lần. Thử lại sau 10 phút.", 429);
  if (!env.VIP) throw bad("Máy chủ gom sao chưa nối với máy chủ VIP.", 503);
  const ask = p => env.VIP.fetch("https://vip/api/admin/" + p, { headers: { Authorization: a, "X-VIP-Device": req.headers.get("X-VIP-Device") || "", "CF-Connecting-IP": ip } });
  let r = await ask("whoami");
  if (r.ok) { const x = await r.json(); if (x.role === "admin") return { role: "admin", name: "ADMIN" }; if (x.role === "leader" && x.group) return { role: "leader", name: String(x.group.name || "").slice(0, 80) }; }
  else if (r.status === 404 && (await ask("list")).ok) return { role: "admin", name: "ADMIN" }; // máy chủ VIP cũ: chỉ có ADMIN
  if (r.status >= 500) throw bad("Máy chủ VIP đang bận.", 503);
  if (wrong.size > 5000) wrong.clear(); wrong.set(ip, w && Date.now() - w.t < WIN ? { t: w.t, n: w.n + 1 } : { t: Date.now(), n: 1 });
  throw bad("Không có quyền: chỉ trưởng nhóm và ADMIN.", 403);
}

export default {
  async fetch(req, env) {
    const allow = (env.ALLOWED_ORIGINS || "https://pythonminh.github.io").split(",").map(s => s.trim()), o = req.headers.get("Origin") || "";
    const cors = { "Access-Control-Allow-Origin": allow.includes(o) ? o : allow[0], "Vary": "Origin", "Access-Control-Allow-Headers": "Content-Type, Authorization, X-VIP-Device", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "86400" };
    const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === "/ping") return json({ ok: true });
      if ((p === "/rate" || p === "/err") && req.method === "POST") {
        if (!allow.includes(o)) return json({ error: "Không được phép" }, 403);
        const ip = req.headers.get("CF-Connecting-IP") || "local", now = Date.now(); let h = hits.get(ip);
        if (!h || now - h.t > WIN) h = { t: now, n: 0 }; h.n++; hits.set(ip, h); if (hits.size > 5000) hits.clear();
        if (h.n > LIMIT) return json({ error: "Gửi quá nhiều, thử lại sau." }, 429);
        const raw = await req.text(); if (raw.length > 20000) return json({ error: "Dữ liệu quá lớn" }, 413);
        let b; try { b = JSON.parse(raw); } catch { return json({ error: "Dữ liệu sai" }, 400); }
        const items = Array.isArray(b?.items) ? b.items.slice(0, 40) : [], dev = String(b?.d || "");
        if (!/^[0-9a-f]{32}$/.test(dev)) return json({ error: "Thiếu mã máy" }, 400);
        if (p === "/err") {
          const ok = items.filter(x => x && ID.test(x.f) && ID.test(x.q) && (x.k === "" || KINDS.includes(x.k))); if (!ok.length) return json({ error: "Dữ liệu sai" }, 400);
          await ensure(env); const d = await sha("lhm-sao:" + dev);
          await env.DB.batch(ok.map(x => x.k === "" ? env.DB.prepare("DELETE FROM errs WHERE f=? AND q=? AND d=?").bind(x.f, x.q, d)
            : env.DB.prepare("INSERT INTO errs(f,q,d,no,k,note,t) VALUES(?,?,?,?,?,?,?) ON CONFLICT(f,q,d) DO UPDATE SET no=excluded.no, k=excluded.k, note=excluded.note, t=excluded.t")
              .bind(x.f, x.q, d, Number.isInteger(x.no) && x.no > 0 && x.no < 1e5 ? x.no : null, x.k, String(x.note || "").replace(/\s+/g, " ").trim().slice(0, 200), now)));
          return json({ ok: true, n: ok.length });
        }
        const good = items.filter(x => x && ID.test(x.f) && ID.test(x.q) && Number.isInteger(x.s) && x.s >= 0 && x.s <= 5); if (!good.length) return json({ error: "Dữ liệu sai" }, 400);
        await ensure(env); const d = await sha("lhm-sao:" + dev);
        await env.DB.batch(good.map(x => x.s === 0 ? env.DB.prepare("DELETE FROM rates WHERE f=? AND q=? AND d=?").bind(x.f, x.q, d)
          : env.DB.prepare("INSERT INTO rates(f,q,d,s,h,ok,t) VALUES(?,?,?,?,?,?,?) ON CONFLICT(f,q,d) DO UPDATE SET s=excluded.s, h=excluded.h, ok=COALESCE(rates.ok, excluded.ok), t=excluded.t")
            .bind(x.f, x.q, d, x.s, [-1, 0, 1].includes(x.h) ? x.h : null, x.ok === 1 || x.ok === 0 ? x.ok : null, now)));
        return json({ ok: true, n: good.length });
      }
      if (p === "/errs" && req.method === "GET") { // trưởng nhóm, ADMIN: danh sách câu bị báo
        const w = await role(req, env), done = url.searchParams.get("st") === "done"; await ensure(env);
        const r = await env.DB.prepare(`SELECT e.f, e.q, MAX(e.no) no, COUNT(*) n, SUM(e.k='de') de, SUM(e.k='loi') loi, SUM(e.k='da') da, MAX(e.t) t, GROUP_CONCAT(NULLIF(e.note,''), char(10)) notes, MAX(g.st) st, MAX(g.who) who, MAX(g.at) at
          FROM errs e LEFT JOIN flags g ON g.f=e.f AND g.q=e.q WHERE ${done ? "g.st='done' AND e.t<=g.at" : "g.st IS NULL OR g.st<>'done' OR e.t>g.at"} GROUP BY e.f, e.q ORDER BY MAX(g.st='send') DESC, n DESC, t DESC LIMIT 300`).all();
        return json({ role: w.role, items: r.results.map(x => ({ ...x, st: done ? "done" : x.st === "send" ? "send" : "new", who: x.st === "send" || done ? x.who : "", notes: String(x.notes || "").split("\n").filter(Boolean).slice(0, 8) })) });
      }
      if (p === "/err-set" && req.method === "POST") { // trưởng nhóm: tick / bỏ tick chuyển ADMIN; chỉ ADMIN được ghi "đã xử lí"
        const w = await role(req, env); let b; try { b = JSON.parse((await req.text()).slice(0, 1000)); } catch { b = null; }
        if (!b || !ID.test(b.f) || !ID.test(b.q) || !["send", "", "done"].includes(b.st)) return json({ error: "Dữ liệu sai" }, 400);
        await ensure(env); const now = Date.now();
        if (w.role !== "admin") {
          if (b.st === "done") return json({ error: "Chỉ ADMIN mới ghi đã xử lí." }, 403);
          const g = await env.DB.prepare("SELECT st, at FROM flags WHERE f=? AND q=?").bind(b.f, b.q).first();
          if (g?.st === "done" && !(await env.DB.prepare("SELECT 1 x FROM errs WHERE f=? AND q=? AND t>? LIMIT 1").bind(b.f, b.q, g.at).first())) return json({ error: "ADMIN đã xử lí câu này." }, 403);
        }
        await (b.st ? env.DB.prepare("INSERT INTO flags(f,q,st,who,at) VALUES(?,?,?,?,?) ON CONFLICT(f,q) DO UPDATE SET st=excluded.st, who=excluded.who, at=excluded.at").bind(b.f, b.q, b.st, w.name, now) : env.DB.prepare("DELETE FROM flags WHERE f=? AND q=?").bind(b.f, b.q)).run();
        return json({ ok: true });
      }
      const AGG = "COUNT(*) n, SUM(s) sum, SUM(h=-1) easy, SUM(h=0) fit, SUM(h=1) hard, SUM(ok=1) ok, SUM(ok=0) bad";
      if (p === "/file" && req.method === "GET") {
        const f = url.searchParams.get("f") || ""; if (!ID.test(f)) return json({ error: "Thiếu mã đề" }, 400);
        await ensure(env); const r = await env.DB.prepare(`SELECT q, ${AGG} FROM rates WHERE f=? GROUP BY q LIMIT 1000`).bind(f).all();
        return json({ items: Object.fromEntries(r.results.map(x => [x.q, [x.n, x.sum, x.easy || 0, x.fit || 0, x.hard || 0, x.ok || 0, x.bad || 0]])) });
      }
      if (p === "/top" && req.method === "GET") { // các tệp có câu cần xem: ít sao, nhiều bạn kêu khó hoặc dễ
        await ensure(env);
        const r = await env.DB.prepare(`SELECT f, COUNT(*) qs, SUM(n) n, SUM(sum) sum, SUM(n>=3 AND (sum*1.0/n<=2.5 OR hard*2>=n OR easy*2>=n)) flag FROM (SELECT f, q, ${AGG} FROM rates GROUP BY f, q) GROUP BY f ORDER BY flag DESC, n DESC LIMIT 60`).all();
        return json({ files: r.results });
      }
      return json({ error: "Không có" }, 404);
    } catch (e) { return json({ error: e.status ? e.message : "Máy chủ bận" }, e.status || 500); }
  }
};
