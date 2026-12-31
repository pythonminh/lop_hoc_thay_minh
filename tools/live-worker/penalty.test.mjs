import assert from "node:assert/strict";
import {newBattle,action,refresh,snapshot,nextBattleAlarm,battleAdminFetch,battleAdminIndex,battleFetch,battleAlarm} from "./battle.mjs";
const now=1700000000000;
const qs=Array.from({length:55},(_,i)=>({id:i+1,type:"TN",a:0,prompt:{stem:"Đề gốc "+(i+1),options:["A gốc","B gốc","C gốc","D gốc"],clSrc:"",level:"NB"}}));
const setup={size:5,minutes:10,mode:"penalty",f:"12345678",title:"Ngân hàng",matchName:"Luân lưu lớp 12",questions:qs};
assert.throws(()=>newBattle({...setup,size:4},now),/5 vs 5/);
assert.throws(()=>newBattle({...setup,questions:qs.slice(0,49)},now),/50 câu/);
const st=newBattle(setup,now),tokens=[[],[]];
for(let team=0;team<2;team++)for(let i=0;i<5;i++){
  const r=action(st,"join",{team,name:"TEST "+team+"-"+i},now);
  tokens[team].push(r.player);
  action(st,"ready",{player:r.player,ready:true},now);
}
action(st,"start",{host:st.host},now);
const seen=new Set(),chosen=[new Set(),new Set()],goals=[0,0];
const all=Object.values(st.players);
let at=now;
function assertPrivate(s) {
 assert(!("review" in s.shoot));
 assert(!("chosen" in s.shoot));assert(!("order" in s.shoot));
 for(const p of s.players){assert(!("correct" in p));assert(!("wrong" in p));assert(!("answered" in p));assert(!("q" in p));}
 if(s.me){assert(!("correct" in s.me));assert(!("wrong" in s.me));assert(!("last" in s.me));}
 for(const r of s.shoot.rounds){assert.deepEqual(Object.keys(r).sort(),["goal","nth","team","turn"]);}
}
for(let turn=0;turn<10;turn++){
 const r=st.shoot.rounds.at(-1),team=r.team,active=all.filter(p=>p.team===team);
 assert.equal(r.turn,turn+1);assert.equal(team,(st.shoot.starter+turn)%2);
 assert.equal(active.length,5);assert.equal(r.shots.length,5);assert(!chosen[team].has(r.chosen));chosen[team].add(r.chosen);
 assert.equal(nextBattleAlarm(st,at),at+60000);
 for(const p of active){assert(!seen.has(p.q));seen.add(p.q);assert.equal(p.qDeadline,at+60000);}
 for(const p of all.filter(p=>p.team!==team)){assert.equal(p.q,null);assert.throws(()=>action(st,"answer",{player:p.token,q:active[0].q,turn:turn+1,value:0},at+1),/chưa đến lượt/);}
 for(const p of all){const snap=snapshot(st,p.token,"",at);assertPrivate(snap);if(p.team===team){assert.equal(snap.me.prompt.stem,"Đề gốc "+p.q);assert(!("answer" in snap.me.prompt));}else assert(!snap.me.prompt);}
 assertPrivate(snapshot(st,"",st.host,at));assertPrivate(snapshot(st,"","",at));
 // Team 0: selected player always scores, others wrong. Team 1: selected player misses, others right.
 // Team 1's total correct is four times larger but must lose 0–5.
 const timeout=turn===3?active.find(p=>p.id!==r.chosen):null;
 for(const p of active){
   if(p===timeout)continue;
   const q=p.q,value=(team===0)===(p.id===r.chosen)?0:1;
   const ans=action(st,"answer",{player:p.token,q,turn:turn+1,value},at+100);
   if(st.status!=="finished")assertPrivate(ans.state);
   if(st.shoot.phase==="answer")assert.throws(()=>action(st,"answer",{player:p.token,q,turn:turn+1,value},at+200),/đã được xử lý/);
 }
 if(timeout){assert.equal(st.shoot.phase,"answer");refresh(st,at+60000);assert.equal(r.shots.find(a=>a.player===timeout.id).timeout,true);assert.equal(r.shots.find(a=>a.player===timeout.id).ok,false);}
 assert.equal(r.goal,team===0);goals[team]+=Number(r.goal);
 if(turn<9){assert.equal(st.shoot.phase,"break");assertPrivate(snapshot(st,active[0].token,st.host,at));at=st.shoot.deadline;refresh(st,at);}
}
assert.equal(st.status,"finished");assert.deepEqual(st.shoot.score,[5,0]);assert.equal(seen.size,50);
assert.equal(all.filter(p=>p.team===0).reduce((n,p)=>n+p.correct,0),5);
assert(all.filter(p=>p.team===1).reduce((n,p)=>n+p.correct,0)>5);
assert(all.every(p=>p.answered===5));
for(let team=0;team<2;team++){
 assert.equal(chosen[team].size,5);
 const s=snapshot(st,tokens[team][0],"",at);assert.equal(s.shoot.review.length,5);
 assert(s.shoot.review.every(r=>r.team===team&&r.shots.length===5&&r.shots.every(x=>"answer" in x&&"value" in x)));
}
assert.equal(snapshot(st,"",st.host,at).shoot.review.length,10);
assert(!("review" in snapshot(st,"","",at).shoot));assert(snapshot(st,"",st.host,at).shoot.review.every(r=>r.shots.every(a=>a.prompt.stem==="Đề gốc "+a.q)));
assert.equal(snapshot(st,"",st.host,at).matchName,"Luân lưu lớp 12");
console.log("PASS: 10 lượt luân phiên, 50 câu duy nhất, 5 cầu thủ bí mật khác nhau/đội, đủ 5 bài hoặc hết giờ, không tiết lộ kết quả trước trận, tính bàn thay vì tổng đúng, báo cáo giới hạn theo nhóm/chủ phòng.");

// Test ADMIN authentication + index and permanent completed room retention without real credentials.
const store=new Map(), indexCtx={blockConcurrencyWhile:async f=>f(),storage:{
  get:async k=>store.get(k),put:async(k,v)=>store.set(k,v),
  list:async opts=>new Map([...store.entries()].filter(([k])=>k.startsWith(opts.prefix)&&(!opts.end||k<opts.end)).sort(([a],[b])=>b.localeCompare(a)).slice(0,opts.limit))
}};
const env={ROOM:{idFromName:x=>x,get:id=>({fetch:async(url,opts)=>id==="battle-admin-index"?battleAdminIndex(indexCtx,new Request(url,opts)):new Response(JSON.stringify({code:"ABCDEF",host:"secret-test"}),{headers:{"Content-Type":"application/json"}})})}};
const oldFetch=globalThis.fetch;
try{
 globalThis.fetch=async(url,opts)=>new Response(JSON.stringify({role:opts.headers.Authorization==="Bearer test-admin"?"admin":"leader"}),{status:200});
 const req=(path,b)=>new Request("https://live.test"+path,{method:"POST",body:JSON.stringify(b)});
 let r=await battleAdminFetch(req("/battle/admin/list",{adminKey:"not-admin"}),env);assert.equal(r.status,403);
 r=await battleAdminFetch(req("/battle/admin/list",{adminKey:"test-admin"}),env);assert.equal(r.status,200);assert.deepEqual((await r.json()).items,[]);
 let saved,alarm;
 const ctx={blockConcurrencyWhile:async f=>f(),storage:{get:async()=>saved&&structuredClone(saved),put:async(k,v)=>{saved=structuredClone(v);},setAlarm:async v=>{alarm=v;},getAlarm:async()=>alarm??null,deleteAlarm:async()=>{alarm=null;},deleteAll:async()=>{saved=null;}},waitUntil:p=>p};
 r=await battleFetch(ctx,env,req("/battle/ABCDEF/create",{...setup,adminKey:"test-admin"}));assert.equal(r.status,200);
 assert(saved.adminManaged);assert.equal(saved.roomCode,"ABCDEF");assert(!JSON.stringify(saved).includes("test-admin"));
 r=await battleAdminFetch(req("/battle/admin/list",{adminKey:"test-admin"}),env);assert.equal((await r.json()).items[0].code,"ABCDEF");
 // Direct internal open returns host token; external router does not expose admin-open.
 r=await battleFetch(ctx,env,req("/battle/ABCDEF/admin-open",{}));assert.equal((await r.json()).host,saved.host);
 saved={...structuredClone(st),adminManaged:true,roomCode:"ABCDEF",created:now,historySaved:false};
 await battleAlarm(ctx,env);
 assert.equal(saved.status,"finished");assert(saved.historySaved);assert.equal(nextBattleAlarm(saved,Date.now()),null);
 assert.equal(alarm,null);
 r=await battleAdminFetch(req("/battle/admin/list",{adminKey:"test-admin"}),env);assert((await r.json()).items.some(x=>x.status==="finished"&&x.score[0]===5));
 console.log("PASS: xác thực ADMIN, không lưu khóa, danh sách trận, khôi phục quyền chủ phòng, lưu báo cáo đã hoàn tất không tự hết hạn.");
}finally{globalThis.fetch=oldFetch;}
