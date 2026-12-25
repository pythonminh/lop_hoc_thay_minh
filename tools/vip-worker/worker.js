/* Máy chủ VIP “Lớp Học Thầy Minh” v2 — Cloudflare Worker + D1.
   Vai trò: ADMIN (khóa ADMIN_SECRET) > TRƯỞNG NHÓM (khóa riêng từng nhóm) > học viên VIP (SĐT + PIN 6 số, gắn 1 máy).
   Hướng dẫn cài: tools/vip-worker/README.md */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, folder TEXT NOT NULL UNIQUE, key_hash TEXT, disabled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS vips (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, group_id TEXT, is_leader INTEGER NOT NULL DEFAULT 0, pin_salt TEXT, pin_hash TEXT,
     device_hash TEXT, device_ref TEXT, device_label TEXT, bound_at INTEGER, last_seen INTEGER, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS vips_group ON vips(group_id)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, vip_id TEXT NOT NULL, device_hash TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sess_vip ON sessions(vip_id)`,
  `CREATE TABLE IF NOT EXISTS resets (token TEXT PRIMARY KEY, vip_id TEXT NOT NULL, request_name TEXT, old_ref TEXT, new_ref TEXT NOT NULL, new_hash TEXT NOT NULL, new_label TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending')`,
  `CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, vip_id TEXT, group_id TEXT, name TEXT, phone TEXT, old_ref TEXT, new_ref TEXT, approved_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT, author TEXT, path TEXT NOT NULL, qno TEXT, kind TEXT, note TEXT, snippet TEXT, status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL, done_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS rep_group ON reports(group_id, status)`,
  `CREATE TABLE IF NOT EXISTS fails (k TEXT NOT NULL, t INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS fails_k ON fails(k, t)`,
  // gói học: mỗi dòng là một gói của một học viên (kết thúc sớm thì đặt lại expires, không xóa, để còn dấu vết)
  `CREATE TABLE IF NOT EXISTS packs (vip_id TEXT NOT NULL, scope TEXT NOT NULL, expires INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (vip_id, scope))`,
  `CREATE TABLE IF NOT EXISTS pack_log (id INTEGER PRIMARY KEY AUTOINCREMENT, vip_id TEXT NOT NULL, name TEXT, phone TEXT, scope TEXT NOT NULL, action TEXT NOT NULL, expires INTEGER, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS progress (vip_id TEXT NOT NULL, file_id TEXT NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (vip_id, file_id))`,
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  // hồ sơ có TRƯỚC khi bật gói học vẫn xem toàn bộ cho tới khi ADMIN gán gói; hồ sơ tạo SAU mà chưa có gói thì không mở lời giải nào
  `INSERT OR IGNORE INTO meta(k, v) VALUES('packs_since', CAST(strftime('%s','now') AS INTEGER) * 1000)`,
];
let ready = null;
const ensure = env => ready ||= env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))).catch(e => { ready = null; throw e; });

const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const DAY = 864e5;
async function pbk(pin, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
function eq(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
const normPhone = p => { let d = String(p || "").replace(/[^\d+]/g, ""); d = d.replace(/^\+?84/, "0"); return d.replace(/\D/g, ""); };
const folderOf = n => String(n).normalize("NFC").replace(/[\\/:*?"<>|#%&{}$!'@`=+~^]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (s, m) => new HttpError(s, m);

function cors(req, env) {
  const allow = (env.ALLOWED_ORIGINS || "https://pythonminh.github.io,http://localhost:8777,http://localhost:8000").split(",").map(s => s.trim());
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": allow.includes(o) ? o : allow[0], "Vary": "Origin", "Access-Control-Allow-Headers": "Authorization, Content-Type, X-VIP-Device", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Max-Age": "86400" };
}
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function tooMany(env, key, limit, windowMs) {
  const t = Date.now(), since = t - windowMs;
  const r = await env.DB.prepare("SELECT COUNT(*) n FROM fails WHERE k=? AND t>?").bind(key, since).first();
  return (r?.n || 0) >= limit;
}
const addFail = (env, key) => env.DB.prepare("INSERT INTO fails(k,t) VALUES(?,?)").bind(key, Date.now()).run();

/* ---------- xác thực ADMIN / TRƯỞNG NHÓM ---------- */
async function who(req, env) {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const ip = req.headers.get("CF-Connecting-IP") || "local";
  if (!tok) throw bad(401, "Chưa nhập khóa.");
  if (await tooMany(env, "auth:" + ip, 15, 10 * 60e3)) throw bad(429, "Sai khóa quá nhiều lần. Thử lại sau 10 phút.");
  if (env.ADMIN_SECRET && eq(tok, env.ADMIN_SECRET)) return { role: "admin", group: null };
  if (/^[a-f0-9]{48}$/.test(tok)) { // học viên được ADMIN đặt làm trưởng nhóm: dùng chính phiên VIP, gắn máy
    const dev = req.headers.get("X-VIP-Device") || "";
    const row = DEVICE.test(dev) && await env.DB.prepare("SELECT v.*, s.device_hash sdev, s.expires_at sexp FROM sessions s JOIN vips v ON v.id=s.vip_id WHERE s.token_hash=?").bind(await sha(tok)).first();
    if (row && row.sexp > Date.now() && row.is_leader && row.group_id && !row.revoked && row.expires > Date.now() && row.device_hash && eq(row.sdev, await sha(dev)) && eq(row.device_hash, row.sdev)) {
      const g = await env.DB.prepare("SELECT * FROM groups WHERE id=? AND disabled=0").bind(row.group_id).first();
      if (g) return { role: "leader", group: g, via: row.id };
    }
    await addFail(env, "auth:" + ip); throw bad(403, "Không có quyền trưởng nhóm.");
  }
  const g = await env.DB.prepare("SELECT * FROM groups WHERE key_hash=? AND disabled=0").bind(await sha(tok)).first();
  if (g) return { role: "leader", group: g };
  await addFail(env, "auth:" + ip);
  throw bad(403, "Không có quyền: khóa không đúng.");
}
const needAdmin = w => { if (w.role !== "admin") throw bad(403, "Chỉ ADMIN mới làm được việc này."); };

async function ownVip(env, w, id) {
  const v = await env.DB.prepare("SELECT * FROM vips WHERE id=?").bind(String(id || "")).first();
  if (!v) throw bad(404, "Không thấy học viên.");
  if (w.role === "leader" && v.group_id !== w.group.id) throw bad(403, "Học viên này không thuộc nhóm của bạn.");
  return v;
}
const pub = (v, groups, sess) => ({ id: v.id, is_leader: !!v.is_leader, name: v.name, phone: v.phone, expires: v.expires, revoked: !!v.revoked, group_id: v.group_id || null, group_name: v.group_id ? (groups.get(v.group_id)?.name || "") : "",
  device_ref: v.device_ref || null, device_label: v.device_label || null, bound_at: v.bound_at || null, last_seen: v.last_seen || null, created_at: v.created_at, session_active: sess.has(v.id) });

/* ---------- gói học ----------
   scope: "all" · "thpt|<Môn>" (đề ôn thi tốt nghiệp) · "lop|<Lớp>" (mọi môn của lớp) · "mon|<Môn>|<Lớp>" */
const SCOPE = /^(all|thpt\|[^|]{1,30}|lop\|[^|]{1,20}|mon\|[^|]{1,30}\|[^|]{1,20})$/;
const scopeOf = x => { const s = String(x || "").normalize("NFC").trim(); if (!SCOPE.test(s)) throw bad(400, "Gói học không hợp lệ."); return s; };
const packsSince = async env => Number((await env.DB.prepare("SELECT v FROM meta WHERE k='packs_since'").first())?.v || 0);
// null = hồ sơ cũ chưa gán gói (xem toàn bộ); [] = chưa có gói; còn lại là danh sách gói
async function packsOf(env, v) {
  const rs = (await env.DB.prepare("SELECT scope, expires FROM packs WHERE vip_id=? ORDER BY scope").bind(v.id).all()).results;
  return rs.length || v.created_at >= await packsSince(env) ? rs.map(x => ({ scope: x.scope, expires: x.expires })) : null;
}
const packSql = (env, v, scope, expires, now) => [
  env.DB.prepare("INSERT INTO packs(vip_id,scope,expires,created_at) VALUES(?,?,?,?) ON CONFLICT(vip_id,scope) DO UPDATE SET expires=excluded.expires").bind(v.id, scope, expires, now),
  env.DB.prepare("INSERT INTO pack_log(vip_id,name,phone,scope,action,expires,at) VALUES(?,?,?,?,?,?,?)").bind(v.id, v.name, v.phone, scope, expires > now ? "cap" : "ket-thuc", expires, now)];
// hạn tài khoản luôn bằng hạn của gói dài nhất
const syncExpires = (env, id) => env.DB.prepare("UPDATE vips SET expires=(SELECT MAX(expires) FROM packs WHERE vip_id=?) WHERE id=?").bind(id, id);

/* ---------- tiến trình ---------- */
// d: số câu đã kiểm tra, t: tổng câu chấm được, c: số câu đúng, s: điểm thi cao nhất (thang 10), x: lúc hoàn thành, star: đánh dấu đề, m: câu đánh dấu
function cleanProg(p) {
  const n = (x, max) => { x = Number(x); return Number.isFinite(x) ? Math.max(0, Math.min(max, x)) : 0; }, o = { d: Math.round(n(p.d, 2000)), t: Math.round(n(p.t, 2000)), c: Math.round(n(p.c, 2000)) };
  if (p.s != null) o.s = Math.round(n(p.s, 10) * 100) / 100;
  if (p.x) o.x = n(p.x, Date.now() + DAY);
  if (p.star) o.star = 1;
  if (Array.isArray(p.m)) o.m = [...new Set(p.m.map(x => Math.round(n(x, 2000))).filter(Boolean))].slice(0, 300);
  return o;
}
async function progOf(env, id) {
  const out = {}; for (const r of (await env.DB.prepare("SELECT file_id, data, updated_at FROM progress WHERE vip_id=? ORDER BY updated_at DESC LIMIT 2000").bind(id).all()).results) { try { out[r.file_id] = { ...JSON.parse(r.data), u: r.updated_at }; } catch {} }
  return out;
}

async function body(req) { try { return await req.json(); } catch { return {}; } }
function resetToken(link) { const m = /reset=([a-f0-9]{16,64})/i.exec(String(link || "")) || /^([a-f0-9]{16,64})$/i.exec(String(link || "").trim()); if (!m) throw bad(400, "Link đổi máy không đúng."); return m[1].toLowerCase(); }

/* ---------- học viên ---------- */
const DEVICE = /^[a-f0-9]{64}$/;
async function studentSession(req, env) {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim(), dev = req.headers.get("X-VIP-Device") || "";
  if (!/^[a-f0-9]{48}$/.test(tok) || !DEVICE.test(dev)) throw bad(401, "Phiên VIP không hợp lệ.");
  const s = await env.DB.prepare("SELECT * FROM sessions WHERE token_hash=?").bind(await sha(tok)).first();
  if (!s || s.expires_at < Date.now()) throw bad(401, "Phiên VIP đã hết hạn. Hãy đăng nhập lại.");
  if (!eq(s.device_hash, await sha(dev))) throw bad(403, "Phiên này thuộc máy khác.");
  const v = await env.DB.prepare("SELECT * FROM vips WHERE id=?").bind(s.vip_id).first();
  if (!v || v.revoked) throw bad(403, "Tài khoản VIP đã bị khóa.");
  if (v.expires <= Date.now()) throw bad(403, "VIP đã hết hạn.");
  if (!v.device_hash || !eq(v.device_hash, s.device_hash)) throw bad(403, "Máy này không còn được gắn với tài khoản.");
  return { v, s };
}

async function handle(req, env, url) {
  const p = url.pathname, m = req.method, ip = req.headers.get("CF-Connecting-Ip") || req.headers.get("CF-Connecting-IP") || "local";

  if (p === "/" || p === "/admin") return new Response("<!doctype html><meta charset=utf-8><title>VIP</title><body style='font:16px system-ui;padding:2em'><h3>Máy chủ VIP — Lớp Học Thầy Minh</h3><p>Hãy dán link đổi máy vào <b>Trang Giáo viên</b> của website.</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } });

  /* ===== học viên ===== */
  if (p === "/api/vip/pin-login" && m === "POST") {
    const b = await body(req), phone = normPhone(b.phone), pin = String(b.pin || ""), dev = req.headers.get("X-VIP-Device") || "";
    if (!DEVICE.test(dev)) throw bad(400, "Thiếu mã máy.");
    if (!/^0\d{8,10}$/.test(phone) || !/^\d{6}$/.test(pin)) throw bad(400, "Nhập số điện thoại và PIN 6 số.");
    if (await tooMany(env, "pin:" + phone, 5, 15 * 60e3) || await tooMany(env, "pinip:" + ip, 30, 15 * 60e3)) throw bad(429, "Sai PIN quá nhiều lần. Thử lại sau 15 phút hoặc nhắn thầy.");
    const v = await env.DB.prepare("SELECT * FROM vips WHERE phone=?").bind(phone).first();
    const ok = v && v.pin_hash && eq(await pbk(pin, v.pin_salt), v.pin_hash);
    if (!ok) { await addFail(env, "pin:" + phone); await addFail(env, "pinip:" + ip); throw bad(401, "Sai số điện thoại hoặc PIN."); }
    if (v.revoked) throw bad(403, "Tài khoản VIP đã bị khóa. Nhắn thầy qua Zalo.");
    if (v.expires <= Date.now()) throw bad(403, "VIP đã hết hạn. Nhắn thầy để gia hạn.");
    const dh = await sha(dev), now = Date.now();
    if (v.device_hash && !eq(v.device_hash, dh)) throw bad(403, "Tài khoản đã gắn với máy khác. Bấm « Đổi máy » để gửi yêu cầu cho thầy.");
    if (!v.device_hash) await env.DB.prepare("UPDATE vips SET device_hash=?, device_ref=?, device_label=?, bound_at=? WHERE id=?").bind(dh, dh.slice(0, 8), (req.headers.get("User-Agent") || "").slice(0, 300), now, v.id).run();
    const token = rnd(24), ttl = b.remember ? 90 * DAY : DAY;
    await env.DB.batch([env.DB.prepare("INSERT INTO sessions(token_hash,vip_id,device_hash,created_at,expires_at) VALUES(?,?,?,?,?)").bind(await sha(token), v.id, dh, now, Math.min(now + ttl, v.expires)),
      env.DB.prepare("UPDATE vips SET last_seen=? WHERE id=?").bind(now, v.id), env.DB.prepare("DELETE FROM sessions WHERE vip_id=? AND expires_at<?").bind(v.id, now)]);
    return json({ ok: true, token, deviceBound: true, name: v.name, expires: v.expires });
  }
  if (p === "/api/vip/status" && m === "GET") {
    const { v, s } = await studentSession(req, env); await env.DB.prepare("UPDATE vips SET last_seen=? WHERE id=?").bind(Date.now(), v.id).run();
    const g = v.group_id ? await env.DB.prepare("SELECT id,name,folder,disabled FROM groups WHERE id=?").bind(v.group_id).first() : null;
    return json({ vip: true, deviceBound: true, id: v.id, packs: await packsOf(env, v), name: v.name, expires: v.expires, group: g?.folder || null,
      leader: !!(v.is_leader && g && !g.disabled), group_info: g ? { id: g.id, name: g.name, folder: g.folder } : null });
  }
  if (p === "/api/vip/progress") {
    const { v } = await studentSession(req, env);
    if (m === "GET") return json({ items: await progOf(env, v.id) });
    if (m === "POST") {
      const items = (await body(req)).items, now = Date.now();
      if (!items || typeof items !== "object" || Array.isArray(items)) throw bad(400, "Dữ liệu tiến trình không hợp lệ.");
      const es = Object.entries(items).filter(([k, x]) => /^[\w-]{4,40}$/.test(k) && x && typeof x === "object").slice(0, 100);
      // bản sửa sau thắng: máy gửi lại dữ liệu cũ (mất mạng rồi có lại) không đè bản mới hơn
      if (es.length) await env.DB.batch(es.map(([k, x]) => env.DB.prepare("INSERT INTO progress(vip_id,file_id,data,updated_at) VALUES(?,?,?,?) ON CONFLICT(vip_id,file_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at WHERE excluded.updated_at>=progress.updated_at")
        .bind(v.id, k, JSON.stringify(cleanProg(x)), Math.min(now, Number(x.u) || now))));
      return json({ ok: true, saved: es.length });
    }
    throw bad(405, "Phương thức không hỗ trợ.");
  }
  if (p === "/api/vip/logout" && m === "POST") {
    const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (/^[a-f0-9]{48}$/.test(tok)) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(tok)).run();
    return json({ ok: true });
  }
  if (p === "/api/vip/reset-request" && m === "POST") {
    const b = await body(req), phone = normPhone(b.phone), dev = req.headers.get("X-VIP-Device") || "";
    if (!DEVICE.test(dev)) throw bad(400, "Thiếu mã máy.");
    if (await tooMany(env, "rr:" + ip, 8, 3600e3)) throw bad(429, "Gửi yêu cầu quá nhiều lần. Thử lại sau.");
    await addFail(env, "rr:" + ip);
    const v = await env.DB.prepare("SELECT * FROM vips WHERE phone=?").bind(phone).first();
    if (!v) throw bad(404, "Không thấy số điện thoại này trong danh sách VIP.");
    const dh = await sha(dev), token = rnd(16), now = Date.now();
    await env.DB.prepare("INSERT INTO resets(token,vip_id,request_name,old_ref,new_ref,new_hash,new_label,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?)")
      .bind(token, v.id, String(b.name || "").slice(0, 100), v.device_ref || null, dh.slice(0, 8), dh, (req.headers.get("User-Agent") || "").slice(0, 300), now, now + DAY).run();
    return json({ ok: true, deviceRef: dh.slice(0, 8).toUpperCase(), link: `${url.origin}/admin#reset=${token}` });
  }

  /* ===== ADMIN / TRƯỞNG NHÓM ===== */
  if (p.startsWith("/api/admin/") || p.startsWith("/api/gh/")) {
    const w = await who(req, env), a = p.slice("/api/admin/".length);

    if (p.startsWith("/api/gh/")) return ghProxy(req, env, w, url);

    if (a === "whoami") return json({ role: w.role, group: w.group ? { id: w.group.id, name: w.group.name, folder: w.group.folder } : null });

    if (a === "list" && m === "GET") {
      const [vs, gs, ss, ps, pg, since] = await Promise.all([
        (w.role === "admin" ? env.DB.prepare("SELECT * FROM vips ORDER BY created_at DESC") : env.DB.prepare("SELECT * FROM vips WHERE group_id=? ORDER BY created_at DESC").bind(w.group.id)).all(),
        env.DB.prepare("SELECT * FROM groups").all(), env.DB.prepare("SELECT DISTINCT vip_id FROM sessions WHERE expires_at>?").bind(Date.now()).all(),
        env.DB.prepare("SELECT vip_id, scope, expires FROM packs ORDER BY scope").all(),
        env.DB.prepare("SELECT vip_id, COUNT(*) n, SUM(CASE WHEN json_extract(data,'$.x') IS NOT NULL THEN 1 ELSE 0 END) xong, MAX(updated_at) u FROM progress GROUP BY vip_id").all(), packsSince(env)]);
      const PK = new Map(); for (const x of ps.results) { if (!PK.has(x.vip_id)) PK.set(x.vip_id, []); PK.get(x.vip_id).push({ scope: x.scope, expires: x.expires }); }
      const PG = new Map(pg.results.map(x => [x.vip_id, { files: x.n, done: x.xong, last: x.u }]));
      const G = new Map(gs.results.map(g => [g.id, g])), S = new Set(ss.results.map(r => r.vip_id));
      return json({ codes: vs.results.map(v => ({ ...pub(v, G, S), packs: PK.get(v.id) || (v.created_at >= since ? [] : null), progress: PG.get(v.id) || null })) });
    }
    if (a === "create" && m === "POST") {
      const b = await body(req), name = String(b.name || "").trim().slice(0, 100), phone = normPhone(b.phone), days = Math.round(+b.days);
      if (!name || !/^0\d{8,10}$/.test(phone) || !(days >= 1 && days <= 366)) throw bad(400, "Nhập họ tên, số điện thoại hợp lệ và số ngày (1–366).");
      let gid = null;
      if (w.role === "leader") gid = w.group.id; else if (b.group_id) { const g = await env.DB.prepare("SELECT id FROM groups WHERE id=?").bind(String(b.group_id)).first(); if (!g) throw bad(404, "Không thấy nhóm."); gid = g.id; }
      if (await env.DB.prepare("SELECT id FROM vips WHERE phone=?").bind(phone).first()) throw bad(409, "Số điện thoại này đã có hồ sơ.");
      const id = rnd(8), now = Date.now(), scopes = [...new Set((Array.isArray(b.scopes) ? b.scopes : []).slice(0, 40).map(scopeOf))];
      if (scopes.length) needAdmin(w); // chỉ ADMIN cấp gói; trưởng nhóm tạo hồ sơ rồi ADMIN gán gói
      const exp = now + days * DAY, nv = { id, name, phone };
      await env.DB.batch([env.DB.prepare("INSERT INTO vips(id,name,phone,expires,group_id,created_at) VALUES(?,?,?,?,?,?)").bind(id, name, phone, exp, gid, now), ...scopes.flatMap(s => packSql(env, nv, s, exp, now))]);
      return json({ ok: true, id });
    }
    if (a === "pin-issue" && m === "POST") {
      const v = await ownVip(env, w, (await body(req)).id), pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0"), salt = rnd(16);
      await env.DB.batch([env.DB.prepare("UPDATE vips SET pin_salt=?, pin_hash=? WHERE id=?").bind(salt, await pbk(pin, salt), v.id), env.DB.prepare("DELETE FROM sessions WHERE vip_id=?").bind(v.id), env.DB.prepare("DELETE FROM fails WHERE k=?").bind("pin:" + v.phone)]);
      return json({ ok: true, phone: v.phone, pin });
    }
    if (a === "edit" && m === "POST") {
      const b = await body(req), v = await ownVip(env, w, b.id), name = String(b.name || v.name).trim().slice(0, 100);
      const scoped = await env.DB.prepare("SELECT 1 x FROM packs WHERE vip_id=? LIMIT 1").bind(v.id).first(), exp = scoped ? v.expires : Math.round(+b.expires); // đã có gói: hạn theo gói
      if (!name || !(exp > 0)) throw bad(400, "Dữ liệu không hợp lệ.");
      await env.DB.prepare("UPDATE vips SET name=?, expires=? WHERE id=?").bind(name, exp, v.id).run(); return json({ ok: true });
    }
    if (a === "phone" && m === "POST") {
      const b = await body(req), v = await ownVip(env, w, b.id), phone = normPhone(b.phone);
      if (!/^0\d{8,10}$/.test(phone)) throw bad(400, "Số điện thoại không hợp lệ.");
      const dup = await env.DB.prepare("SELECT id FROM vips WHERE phone=? AND id<>?").bind(phone, v.id).first(); if (dup) throw bad(409, "Số này đã có hồ sơ khác.");
      await env.DB.batch([env.DB.prepare("UPDATE vips SET phone=?, pin_hash=NULL, pin_salt=NULL WHERE id=?").bind(phone, v.id), env.DB.prepare("DELETE FROM sessions WHERE vip_id=?").bind(v.id)]);
      return json({ ok: true, needPin: true });
    }
    if (a === "revoke" && m === "POST") {
      const b = await body(req), v = await ownVip(env, w, b.id);
      await env.DB.batch([env.DB.prepare("UPDATE vips SET revoked=? WHERE id=?").bind(b.revoked ? 1 : 0, v.id), ...(b.revoked ? [env.DB.prepare("DELETE FROM sessions WHERE vip_id=?").bind(v.id)] : [])]);
      return json({ ok: true });
    }
    if (a === "delete" && m === "POST") { const v = await ownVip(env, w, (await body(req)).id); await env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE vip_id=?").bind(v.id), env.DB.prepare("DELETE FROM packs WHERE vip_id=?").bind(v.id), env.DB.prepare("DELETE FROM progress WHERE vip_id=?").bind(v.id), env.DB.prepare("DELETE FROM vips WHERE id=?").bind(v.id)]); return json({ ok: true }); }
    /* gói học: chỉ ADMIN cấp, đổi hạn, kết thúc */
    if (a === "packs-set" && m === "POST") {
      needAdmin(w); const b = await body(req), v = await ownVip(env, w, b.id), now = Date.now(), old = new Map((await env.DB.prepare("SELECT scope, expires FROM packs WHERE vip_id=?").bind(v.id).all()).results.map(x => [x.scope, x.expires]));
      if (!Array.isArray(b.packs) || b.packs.length > 60) throw bad(400, "Danh sách gói không hợp lệ.");
      const want = new Map(b.packs.map(x => { const e = Math.round(+x.expires); if (!(e > 0 && e < now + 3 * 366 * DAY)) throw bad(400, "Hạn của gói không hợp lệ (tối đa 3 năm)."); return [scopeOf(x.scope), e]; }));
      const qs = []; for (const [s, e] of want) if (old.get(s) !== e) qs.push(...packSql(env, v, s, e, now));
      for (const [s, e] of old) if (!want.has(s) && e > now) qs.push(...packSql(env, v, s, now, now)); // bỏ chọn = kết thúc ngay
      if (!old.size && !want.size) throw bad(400, "Hãy chọn ít nhất một gói.");
      if (qs.length) await env.DB.batch([...qs, syncExpires(env, v.id)]);
      return json({ ok: true, changed: qs.length / 2 });
    }
    if (a === "packs-log" && m === "GET") {
      needAdmin(w); const id = url.searchParams.get("id");
      return json({ log: (await (id ? env.DB.prepare("SELECT * FROM pack_log WHERE vip_id=? ORDER BY id DESC LIMIT 200").bind(id) : env.DB.prepare("SELECT * FROM pack_log ORDER BY id DESC LIMIT 300")).all()).results });
    }
    if (a === "progress" && m === "GET") { const v = await ownVip(env, w, url.searchParams.get("id")); return json({ items: await progOf(env, v.id) }); }
    if (a === "leader-set" && m === "POST") {
      needAdmin(w); const b = await body(req), v = await ownVip(env, w, b.id);
      if (b.leader && !v.group_id) throw bad(400, "Hãy chuyển học viên vào một nhóm trước.");
      await env.DB.prepare("UPDATE vips SET is_leader=? WHERE id=?").bind(b.leader ? 1 : 0, v.id).run(); return json({ ok: true });
    }
    if (a === "move" && m === "POST") {
      needAdmin(w); const b = await body(req), v = await ownVip(env, w, b.id); let gid = null;
      if (b.group_id) { const g = await env.DB.prepare("SELECT id FROM groups WHERE id=?").bind(String(b.group_id)).first(); if (!g) throw bad(404, "Không thấy nhóm."); gid = g.id; }
      await env.DB.prepare("UPDATE vips SET group_id=?, is_leader=0 WHERE id=?").bind(gid, v.id).run(); return json({ ok: true });
    }

    /* đổi máy */
    if (a === "reset-init") return json({ ok: true });
    if (a === "reset-inspect" && m === "POST") {
      const r = await env.DB.prepare("SELECT * FROM resets WHERE token=?").bind(resetToken((await body(req)).link)).first();
      if (!r || r.status !== "pending" || r.expires_at < Date.now()) throw bad(404, "Link đổi máy không còn hiệu lực (hết 24 giờ hoặc đã duyệt).");
      const v = await ownVip(env, w, r.vip_id);
      return json({ request: { vip_id: v.id, name: v.name, phone: v.phone, request_name: r.request_name, old_ref: v.device_ref || null, new_ref: r.new_ref, new_label: r.new_label || "", expires: v.expires } });
    }
    if (a === "reset-approve" && m === "POST") {
      const b = await body(req); if (b.confirm !== "VERIFIED_PHONE_RESET") throw bad(400, "Thiếu xác nhận.");
      const r = await env.DB.prepare("SELECT * FROM resets WHERE token=?").bind(resetToken(b.link)).first();
      if (!r || r.status !== "pending" || r.expires_at < Date.now()) throw bad(404, "Link đổi máy không còn hiệu lực.");
      const v = await ownVip(env, w, r.vip_id);
      if (b.vipId !== v.id || b.newRef !== r.new_ref || (b.oldRef || null) !== (v.device_ref || null)) throw bad(409, "Dữ liệu đã thay đổi, hãy bấm Kiểm tra lại.");
      const now = Date.now();
      await env.DB.batch([env.DB.prepare("UPDATE vips SET device_hash=?, device_ref=?, device_label=?, bound_at=? WHERE id=?").bind(r.new_hash, r.new_ref, r.new_label, now, v.id),
        env.DB.prepare("DELETE FROM sessions WHERE vip_id=?").bind(v.id), env.DB.prepare("UPDATE resets SET status='approved' WHERE token=?").bind(r.token),
        env.DB.prepare("INSERT INTO history(kind,vip_id,group_id,name,phone,old_ref,new_ref,approved_at) VALUES('reset',?,?,?,?,?,?,?)").bind(v.id, v.group_id, v.name, v.phone, v.device_ref, r.new_ref, now)]);
      return json({ ok: true });
    }
    if (a === "reset-history" || a === "recovery-history") {
      if (a === "recovery-history") return json({ history: [] });
      const rs = await (w.role === "admin" ? env.DB.prepare("SELECT * FROM history WHERE kind='reset' ORDER BY approved_at DESC LIMIT 300") : env.DB.prepare("SELECT * FROM history WHERE kind='reset' AND group_id=? ORDER BY approved_at DESC LIMIT 300").bind(w.group.id)).all();
      return json({ history: rs.results });
    }

    /* báo cáo lỗi câu hỏi: trưởng nhóm gửi, ADMIN xử lý */
    if (a === "report-add" && m === "POST") {
      const b = await body(req), path = String(b.path || "").slice(0, 300);
      if (!path.startsWith("ngan-hang/")) throw bad(400, "Đường dẫn tệp không hợp lệ.");
      const dup = await env.DB.prepare("SELECT id FROM reports WHERE path=? AND qno=? AND kind=? AND status='open'").bind(path, String(b.qno || ""), String(b.kind || "").slice(0, 40)).first();
      if (dup) return json({ ok: true, id: dup.id, duplicate: true });
      const r = await env.DB.prepare("INSERT INTO reports(group_id,author,path,qno,kind,note,snippet,created_at) VALUES(?,?,?,?,?,?,?,?)")
        .bind(w.group?.id || null, w.role === "admin" ? "ADMIN" : w.group.name, path, String(b.qno || "").slice(0, 20), String(b.kind || "").slice(0, 40), String(b.note || "").slice(0, 500), String(b.snippet || "").slice(0, 300), Date.now()).run();
      return json({ ok: true });
    }
    if (a === "reports" && m === "GET") {
      const st = url.searchParams.get("status") === "done" ? "done" : url.searchParams.get("status") === "all" ? "" : "open";
      const where = [st ? "r.status='" + st + "'" : "1=1", w.role === "leader" ? "r.group_id=?" : "1=1"].join(" AND ");
      const q = env.DB.prepare(`SELECT r.*, g.name group_name FROM reports r LEFT JOIN groups g ON g.id=r.group_id WHERE ${where} ORDER BY r.created_at DESC LIMIT 500`);
      return json({ reports: (await (w.role === "leader" ? q.bind(w.group.id) : q).all()).results });
    }
    if (a === "report-set" && m === "POST") {
      needAdmin(w); const b = await body(req), done = b.status === "done";
      await env.DB.prepare("UPDATE reports SET status=?, done_at=? WHERE id=?").bind(done ? "done" : "open", done ? Date.now() : null, Number(b.id)).run(); return json({ ok: true });
    }

    /* ===== chỉ ADMIN: nhóm, nhập hồ sơ ===== */
    if (a === "groups" && m === "GET") {
      needAdmin(w); const gs = await env.DB.prepare("SELECT g.*, (SELECT COUNT(*) FROM vips v WHERE v.group_id=g.id) members FROM groups g ORDER BY g.created_at").all();
      return json({ groups: gs.results.map(g => ({ id: g.id, name: g.name, folder: g.folder, disabled: !!g.disabled, members: g.members, created_at: g.created_at, has_key: !!g.key_hash })) });
    }
    if (a === "group-create" && m === "POST") {
      needAdmin(w); const b = await body(req), name = String(b.name || "").trim().slice(0, 60), folder = folderOf(b.folder || name);
      if (!name || !folder) throw bad(400, "Nhập tên nhóm.");
      if (await env.DB.prepare("SELECT id FROM groups WHERE folder=?").bind(folder).first()) throw bad(409, "Đã có nhóm trùng tên thư mục.");
      const id = rnd(6), key = "LK-" + rnd(16);
      await env.DB.prepare("INSERT INTO groups(id,name,folder,key_hash,created_at) VALUES(?,?,?,?,?)").bind(id, name, folder, await sha(key), Date.now()).run();
      return json({ ok: true, group: { id, name, folder }, key });
    }
    if (a === "group-key" && m === "POST") {
      needAdmin(w); const g = await env.DB.prepare("SELECT id FROM groups WHERE id=?").bind(String((await body(req)).id)).first(); if (!g) throw bad(404, "Không thấy nhóm.");
      const key = "LK-" + rnd(16); await env.DB.prepare("UPDATE groups SET key_hash=? WHERE id=?").bind(await sha(key), g.id).run(); return json({ ok: true, key });
    }
    if (a === "group-edit" && m === "POST") {
      needAdmin(w); const b = await body(req), g = await env.DB.prepare("SELECT * FROM groups WHERE id=?").bind(String(b.id)).first(); if (!g) throw bad(404, "Không thấy nhóm.");
      await env.DB.prepare("UPDATE groups SET name=?, disabled=? WHERE id=?").bind(String(b.name || g.name).trim().slice(0, 60), b.disabled ? 1 : 0, g.id).run(); return json({ ok: true });
    }
    if (a === "group-delete" && m === "POST") {
      needAdmin(w); const id = String((await body(req)).id), n = await env.DB.prepare("SELECT COUNT(*) n FROM vips WHERE group_id=?").bind(id).first();
      if (n.n) throw bad(409, `Nhóm còn ${n.n} học viên. Hãy chuyển họ sang nhóm khác trước.`);
      await env.DB.prepare("DELETE FROM groups WHERE id=?").bind(id).run(); return json({ ok: true });
    }
    if (a === "import" && m === "POST") {
      needAdmin(w); const rows = (await body(req)).rows; if (!Array.isArray(rows) || rows.length > 2000) throw bad(400, "Danh sách không hợp lệ (tối đa 2000 dòng).");
      const created = [], skipped = [], now = Date.now();
      for (const r of rows) {
        const phone = normPhone(r.phone), name = String(r.name || "").trim().slice(0, 100), exp = Math.round(+r.expires);
        if (!name || !/^0\d{8,10}$/.test(phone) || !(exp > 0)) { skipped.push({ name, phone: r.phone, why: "thiếu hoặc sai dữ liệu" }); continue; }
        if (await env.DB.prepare("SELECT id FROM vips WHERE phone=?").bind(phone).first()) { skipped.push({ name, phone, why: "đã có" }); continue; }
        const id = rnd(8), pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0"), salt = rnd(16);
        await env.DB.prepare("INSERT INTO vips(id,name,phone,expires,revoked,group_id,pin_salt,pin_hash,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id, name, phone, exp, r.revoked ? 1 : 0, r.group_id || null, salt, await pbk(pin, salt), now).run();
        await env.DB.batch(packSql(env, { id, name, phone }, "all", exp, now)); // hồ sơ chuyển từ máy chủ cũ: giữ quyền xem toàn bộ tới hết hạn cũ
        created.push({ id, name, phone, pin });
      }
      return json({ ok: true, created, skipped });
    }
    throw bad(404, "Không có chức năng này.");
  }
  throw bad(404, "Không tìm thấy.");
}

/* ---------- GitHub: trưởng nhóm chỉ ghi được trong thư mục nhóm của mình ---------- */
async function ghProxy(req, env, w, url) {
  if (!env.GH_TOKEN) throw bad(501, "Máy chủ chưa có GH_TOKEN.");
  const rel = decodeURIComponent(url.pathname.slice("/api/gh/".length)), seg = rel.split("/");
  if (seg.some(s => s === ".." || s === "." || s === "")) throw bad(400, "Đường dẫn không hợp lệ.");
  if (w.role === "leader") {
    const ok = seg[0] === "ngan-hang" && seg.length >= 6 && seg[3] === "Nhóm" && seg[4] === w.group.folder;
    if (!ok) throw bad(403, `Trưởng nhóm chỉ được sửa trong ngan-hang/<Môn>/<Lớp>/Nhóm/${w.group.folder}/…`);
  }
  if (!["GET", "PUT", "DELETE"].includes(req.method)) throw bad(405, "Phương thức không hỗ trợ.");
  const repo = env.GH_REPO || "pythonminh/lop_hoc_thay_minh", branch = env.GH_BRANCH || "main";
  const target = `https://api.github.com/repos/${repo}/contents/${seg.map(encodeURIComponent).join("/")}`;
  const init = { method: req.method, headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: req.headers.get("Accept") || "application/vnd.github+json", "User-Agent": "lhm-vip-worker", "X-GitHub-Api-Version": "2022-11-28" } };
  let q = "";
  if (req.method === "GET") q = "?ref=" + encodeURIComponent(branch);
  else {
    const b = await body(req); b.branch = branch; b.message = (w.role === "leader" ? `[${w.group.name}] ` : "") + String(b.message || "Cập nhật").slice(0, 200);
    if (w.role === "leader") b.committer = { name: w.group.name, email: "noreply@lophocthayminh.invalid" };
    init.body = JSON.stringify(b); init.headers["Content-Type"] = "application/json";
  }
  const r = await fetch(target + q, init);
  return new Response(r.body, { status: r.status, headers: { "Content-Type": r.headers.get("Content-Type") || "application/json" } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), c = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c });
    try {
      await ensure(env);
      const res = await handle(req, env, url);
      const h = new Headers(res.headers); for (const [k, v] of Object.entries(c)) h.set(k, v);
      return new Response(res.body, { status: res.status, headers: h });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      const h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...c };
      return new Response(JSON.stringify({ error: status === 500 ? "Lỗi máy chủ VIP." : e.message }), { status, headers: h });
    }
  }
};
