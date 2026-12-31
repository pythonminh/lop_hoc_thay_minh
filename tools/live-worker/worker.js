/* Phòng chiếu trực tiếp “Lớp Học Thầy Minh” — Cloudflare Worker + Durable Object (WebSocket ngủ đông, hợp gói miễn phí).
   Máy chủ chỉ chuyển tiếp: câu đang chiếu, quyền xem, câu trả lời. Không có mật khẩu, không đụng dữ liệu VIP; phòng tự xóa sau 8 giờ. */
import { DurableObject } from "cloudflare:workers";
import { battleFetch, battleAlarm, historyFetch, readHistory, battleAdminFetch, battleAdminIndex } from "./battle.mjs";

const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", LIFE = 8 * 3600e3, MAXS = 200;
const rnd = (n, a) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => a[x % a.length]).join("");
const okOrigin = (req, env) => (env.ALLOWED_ORIGINS || "https://pythonminh.github.io").split(",").map(s => s.trim()).includes(req.headers.get("Origin") || "");
const J = (d, s, h) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...h } });

export default {
  async fetch(req, env) {
    const u = new URL(req.url), o = req.headers.get("Origin") || "";
    if (u.pathname === "/") return new Response("Phong chieu truc tiep - Lop Hoc Thay Minh: dang chay.");
    if (!okOrigin(req, env)) return J({ error: "Trang này không được phép." }, 403, {});
    const cors = { "Access-Control-Allow-Origin": o, "Vary": "Origin", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    // Đấu đội: namespace riêng trong cùng Durable Object, không thay đổi phòng chiếu.
    const battleReply = res => new Response(res.body,{status:res.status,headers:{...Object.fromEntries(res.headers),...cors}});
    if(/^\/battle\/admin\/(list|open)$/.test(u.pathname)&&req.method==="POST")return battleReply(await battleAdminFetch(req,env));
    if(u.pathname==="/battle/history"&&req.method==="POST")return battleReply(await readHistory(req,env));
    if(u.pathname==="/battle/new"&&req.method==="POST"){
      const raw=await req.text();if(raw.length>2000000)return J({error:"Dữ liệu quá lớn."},413,cors);
      for(let i=0;i<5;i++){
        const code=rnd(6,ABC), stub=env.ROOM.get(env.ROOM.idFromName("battle:"+code));
        const res=await stub.fetch("https://internal/battle/"+code+"/create",{method:"POST",headers:{"Content-Type":"application/json"},body:raw});
        if(res.status!==409)return battleReply(res);
      }
      return J({error:"Chưa tạo được phòng."},503,cors);
    }
    const bm=/^\/battle\/([A-Z0-9]{6})\/(state|join|leave|ready|start|answer)$/.exec(u.pathname);
    if(bm&&req.method==="POST"){const stub=env.ROOM.get(env.ROOM.idFromName("battle:"+bm[1]));return battleReply(await stub.fetch(req));}
    if (u.pathname === "/new" && req.method === "POST") {
      const st = clean(await req.json().catch(() => ({})));
      if (!st.f || !st.q) return J({ error: "Thiếu đề hoặc danh sách câu." }, 400, cors);
      for (let i = 0; i < 5; i++) { const code = rnd(5, ABC), key = rnd(32, ABC); if (await env.ROOM.get(env.ROOM.idFromName(code)).open(key, st)) return J({ code, key }, 200, cors); }
      return J({ error: "Chưa tạo được phòng, thử lại." }, 503, cors);
    }
    const m = /^\/ws\/([A-Z0-9]{5})$/.exec(u.pathname);
    if (m && req.headers.get("Upgrade") === "websocket") return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    return J({ error: "Không có địa chỉ này." }, 404, cors);
  }
};

// chỉ nhận đúng các trường đã biết: f đề, q số câu gốc theo thứ tự chiếu, c câu đang chiếu, x câu xa nhất đã chiếu, t tên; k báo đúng/sai, a đáp án, s lời giải, l khóa trả lời, g cho tự làm trong cả đề (0: bám câu đang chiếu), e kết thúc
function clean(p) {
  const o = {}; if (!p || typeof p !== "object") return o;
  if (/^[0-9a-f]{6,12}$/.test(p.f || "")) o.f = p.f;
  if (Array.isArray(p.q) && p.q.length && p.q.length <= 300 && p.q.every(n => Number.isInteger(n) && n > 0 && n < 5000)) o.q = p.q;
  if (typeof p.t === "string") o.t = p.t.slice(0, 160);
  if (Number.isInteger(p.c) && p.c >= 0 && p.c < 300) o.c = p.c;
  for (const k of ["k", "a", "s", "l", "g", "e"]) if (k in p) o[k] = p[k] ? 1 : 0;
  return o;
}

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.battleEnv=env; ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); }
  async open(key, st) {
    if (await this.ctx.storage.get("key")) return false;
    await this.ctx.storage.put({ key, st: { c: 0, k: 1, a: 0, s: 0, l: 0, g: 0, e: 0, t: "", ...st, x: st.c || 0 } });
    await this.ctx.storage.setAlarm(Date.now() + LIFE); return true;
  }
  async alarm() { if(await battleAlarm(this.ctx,this.battleEnv))return; for (const w of this.ctx.getWebSockets()) try { w.close(4404, "het gio"); } catch {} await this.ctx.storage.deleteAll(); }
  tell(tag, d, but) { const s = JSON.stringify(d); for (const w of this.ctx.getWebSockets(tag)) if (w !== but) try { w.send(s); } catch {} }
  count(but) { return new Set(this.ctx.getWebSockets("s").filter(w => w !== but).map(w => w.deserializeAttachment()?.s)).size; }
  spots(but) { const m = {}; for (const w of this.ctx.getWebSockets("s")) if (w !== but) { const a = w.deserializeAttachment() || {}; m[a.s] = a.i ?? -1; } return m; } // học sinh đang có mặt → câu đang xem
  async fetch(req) {
    const path=new URL(req.url).pathname;
    if(path.startsWith("/battle-admin/"))return battleAdminIndex(this.ctx,req);
    if(path.startsWith("/battle/"))return battleFetch(this.ctx,this.battleEnv,req);
    if(path.startsWith("/battle-history/"))return historyFetch(this.ctx,req);
    const u = new URL(req.url), pair = new WebSocketPair(), [cl, sv] = Object.values(pair), key = await this.ctx.storage.get("key");
    const end = (c, r) => { sv.accept(); sv.close(c, r); return new Response(null, { status: 101, webSocket: cl }); };
    if (!key) return end(4404, "khong co phong");
    const st = await this.ctx.storage.get("st");
    if (u.searchParams.has("k")) {
      if (u.searchParams.get("k") !== key) return end(4403, "sai khoa");
      this.ctx.acceptWebSocket(sv, ["h"]); sv.serializeAttachment({ h: 1 });
      const all = [...(await this.ctx.storage.list({ prefix: "s:" })).entries()].map(([k, v]) => ({ s: k.slice(2), ...v }));
      sv.send(JSON.stringify({ t: "hi", st, all, at: this.spots(), on: this.count() }));
    } else {
      const s = u.searchParams.get("s") || "", n = (u.searchParams.get("n") || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);
      if (!/^[a-z0-9]{16,40}$/.test(s) || !n) return end(4400, "thieu ten");
      let me = await this.ctx.storage.get("s:" + s);
      if (!me) { if ((await this.ctx.storage.list({ prefix: "s:" })).size >= MAXS) return end(4429, "phong day"); me = { n, a: {} }; }
      me.n = n; await this.ctx.storage.put("s:" + s, me);
      this.ctx.acceptWebSocket(sv, ["s"]); sv.serializeAttachment({ s });
      sv.send(JSON.stringify({ t: "hi", st, mine: me.a })); this.tell("h", { t: "in", s, n, on: this.count() });
    }
    return new Response(null, { status: 101, webSocket: cl });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 4000) return; let d; try { d = JSON.parse(raw); } catch { return; }
    const w = ws.deserializeAttachment() || {}, st = await this.ctx.storage.get("st"); if (!st) return;
    if (w.h && d.t === "set") {
      const p = clean(d.p); delete p.f; delete p.q; if (p.c >= st.q.length) delete p.c;
      Object.assign(st, p); st.x = Math.max(st.x, st.c); await this.ctx.storage.put("st", st); this.tell(undefined, { t: "st", st });
    } else if (w.s && d.t === "p" && Number.isInteger(d.i) && d.i >= 0 && d.i < st.q.length) {
      if (w.i !== d.i) { ws.serializeAttachment({ ...w, i: d.i }); this.tell("h", { t: "p", s: w.s, i: d.i }); }
    } else if (w.s && d.t === "a" && Number.isInteger(d.q) && typeof d.v === "string" && d.v.length <= 20) {
      const k = "s:" + w.s, me = await this.ctx.storage.get(k), i = st.q.indexOf(d.q); if (!me) return;
      // chọn rồi không chọn lại: câu trả lời đầu tiên là câu trả lời cuối cùng; câu chưa chiếu tới hoặc đang khóa thì không nhận
      const no = me.a[d.q] === undefined && (i < 0 || (i > st.x && !st.g) || st.l || st.e);
      if (!no && me.a[d.q] === undefined) { me.a[d.q] = d.v; await this.ctx.storage.put(k, me); this.tell("h", { t: "a", s: w.s, q: d.q, v: d.v }); }
      ws.send(JSON.stringify({ t: "ok", q: d.q, v: no ? null : me.a[d.q] }));
    }
  }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {} this.tell("h", { t: "on", on: this.count(ws), at: this.spots(ws) }, ws); }
  webSocketError(ws) { this.tell("h", { t: "on", on: this.count(ws), at: this.spots(ws) }, ws); }
}
