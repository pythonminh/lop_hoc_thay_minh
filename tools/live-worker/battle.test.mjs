import assert from "node:assert/strict";
import {newBattle,action,refresh,snapshot,correct,historyFetch} from "./battle.mjs";
const now=1e9;
const qs=Array.from({length:12},(_,i)=>({id:i+1,type:"TN",a:0}));
assert.throws(()=>newBattle({size:5,minutes:11,f:"e8f86d98",questions:qs}),/không hợp lệ/);
assert.throws(()=>newBattle({size:2,minutes:5,f:"e8f86d98",questions:[qs[0],qs[0],qs[1],qs[2]]}),/không hợp lệ/);
const st=newBattle({size:2,minutes:10,f:"e8f86d98",title:"Bài 14",questions:qs},now);
const tokens=[];
for(let team=0;team<2;team++)for(let j=0;j<2;j++){
 const r=action(st,"join",{name:"HS"+team+j,team},now,{id:"vip"+team+j,name:"HS"+team+j});
 tokens.push(r.player);action(st,"ready",{player:r.player,ready:true},now);
}
assert.throws(()=>action(st,"join",{name:"Extra",team:0},now),/đủ người/);
assert.throws(()=>action(st,"start",{},now),/chủ phòng/);
action(st,"start",{host:st.host},now);
assert.equal(st.end-now,600000);
let p=Object.values(st.players).find(x=>x.token===tokens[0]);
let same=Object.values(st.players).find(x=>x.token===tokens[1]);
assert.notEqual(p.q,same.q);
const used=new Set(Object.values(st.players).map(p=>p.q));
assert.equal(used.size,4);
assert.equal(snapshot(st,p.token,"",now).uniqueQuestions,true);
for(let i=0;i<3;i++){
 let old=p.q;
 action(st,"answer",{player:p.token,q:old,value:1},now+1000+i);
 assert.throws(()=>action(st,"answer",{player:p.token,q:old,value:0},now+1000+i),/được xử lý|tạm dừng/);
 if(p.q!==null){assert(!used.has(p.q));used.add(p.q);}
}
assert.equal(p.wrong,3);assert.equal(p.q,null);assert.equal(p.penaltyUntil,now+181002);
let q=same.q;action(st,"answer",{player:same.token,q,value:0},now+3000);assert.equal(same.correct,1);assert(!used.has(same.q));used.add(same.q);
refresh(st,now+181001);assert.equal(p.q,null);
refresh(st,now+181003);assert(p.q!==null);assert(!used.has(p.q));assert.equal(p.penaltyUntil,0);
assert.equal(snapshot(st,p.token,"",now+181003).me.errors,0);
refresh(st,now+600000);assert.equal(st.status,"finished");
assert.throws(()=>action(st,"answer",{player:p.token,q:p.q,value:0},now+600001),/kết thúc/);
assert(correct({type:"TLN",a:"2,5"},"2.5"));assert(!correct({type:"TLN",a:"2,5"},"2"));
assert(correct({type:"DS",a:[true,false,false,true]},[true,false,false,true]));assert(!correct({type:"DS",a:[true,false,false,true]},[true,false,false,false]));
const mem=new Map(), ctx={storage:{get:async k=>mem.get(k),put:async o=>Object.entries(o).forEach(([k,v])=>mem.set(k,v))},blockConcurrencyWhile:async f=>f()};
const data={matchId:"a".repeat(48),title:"Từ trường",correct:4,wrong:1,at:now,result:"win"};
for(let i=0;i<2;i++){const r=await historyFetch(ctx,new Request("https://internal/battle-history/write",{method:"POST",body:JSON.stringify(data)}));assert(r.ok);}
const history=await (await historyFetch(ctx,new Request("https://internal/battle-history/read"))).json();assert.equal(history.win,1);assert.equal(history.played,1);assert.equal(history.recent.length,1);
console.log("PASS: giới hạn thời gian, phân câu, chống nộp trùng, phạt 3 lỗi, tiếp tục, kết thúc, chấm điểm và lịch sử chống trùng.");

const streakState=newBattle({size:2,minutes:10,f:"e8f86d98",questions:qs},now);
const ssTokens=[];
for(let team=0;team<2;team++)for(let j=0;j<2;j++){
  const r=action(streakState,"join",{name:"Streak "+team+j,team},now);
  ssTokens.push(r.player);action(streakState,"ready",{player:r.player,ready:true},now);
}
action(streakState,"start",{host:streakState.host},now);
const a=Object.values(streakState.players).find(p=>p.token===ssTokens[0]);
for(let i=0;i<6;i++)action(streakState,"answer",{player:a.token,q:a.q,value:0},now+i+1);
const feed=snapshot(streakState,ssTokens[1],"",now+7).streakEvents;
assert.deepEqual(feed.map(e=>e.streak),[1,2,3,4,5,6]);
assert.equal(feed.every(e=>e.name===a.name),true);
assert.equal(snapshot(streakState,ssTokens[2],"",now+7).streakEvents.length,0);
assert.equal(snapshot(streakState,null,streakState.host,now+7).streakEvents.length,0);
action(streakState,"answer",{player:a.token,q:a.q,value:1},now+8);
assert.equal(snapshot(streakState,a.token,"",now+8).me.streak,0);
action(streakState,"answer",{player:a.token,q:a.q,value:0},now+9);
assert.deepEqual(snapshot(streakState,ssTokens[1],"",now+9).streakEvents.map(e=>e.streak),[1,2,3,4,5,6,1]);
assert.deepEqual(snapshot(streakState,ssTokens[1],"",now+9).streakEvents.map(e=>e.id),[1,2,3,4,5,6,7]);
console.log("PASS: chuỗi đúng 1–6, thông báo riêng đội, reset khi sai, không lặp ID.");

// New rooms: exhaust the full pool without reusing a question, even across teams.
const race=newBattle({size:5,minutes:10,f:"e8f86d98",questions:Array.from({length:50},(_,i)=>({id:i+1,type:"TN",a:0}))},now);
const racePlayers=[];
for(let t=0;t<2;t++)for(let j=0;j<5;j++){
  const r=action(race,"join",{name:"Race "+t+j,team:t},now);
  action(race,"ready",{player:r.player,ready:true},now);
  racePlayers.push(r.player);
}
action(race,"start",{host:race.host},now);
const seenRace=new Set();
while(race.status==="playing"){
  let active=Object.values(race.players).filter(p=>p.q!==null);
  assert(active.length>0);
  for(const student of active){
    assert(!seenRace.has(student.q),"Question repeated across players or teams");
    seenRace.add(student.q);
    action(race,"answer",{player:student.token,q:student.q,value:0},now+1000);
  }
}
assert.equal(seenRace.size,50);
assert.equal(Object.values(race.players).reduce((n,p)=>n+p.correct,0),50);
assert.throws(()=>newBattle({size:5,minutes:5,f:"e8f86d98",questions:qs.slice(0,9)}),/chưa đủ/);
// Backward compatibility for in-progress rooms with the old per-team cursor.
const legacy=newBattle({size:1,minutes:10,f:"e8f86d98",questions:qs},now);
legacy.next=[0,0];
for(let t=0;t<2;t++){const r=action(legacy,"join",{name:"Old "+t,team:t},now);action(legacy,"ready",{player:r.player,ready:true},now);}
action(legacy,"start",{host:legacy.host},now);
assert.equal(snapshot(legacy,null,legacy.host,now).uniqueQuestions,false);
assert.equal(Object.values(legacy.players)[0].q,Object.values(legacy.players)[1].q);
// Histories persist independent of devices; all outcomes and idempotency are retained.
for(const [i,result] of ["loss","draw"].entries()){
 const r=await historyFetch(ctx,new Request("https://internal/battle-history/write",{method:"POST",body:JSON.stringify({...data,matchId:String(i+1).repeat(48),result})}));assert(r.ok);
}
const stats=await (await historyFetch(ctx,new Request("https://internal/battle-history/read"))).json();
assert.deepEqual([stats.played,stats.win,stats.loss,stats.draw],[3,1,1,1]);
console.log("PASS: 10 người, 50 câu duy nhất toàn trận; ngân hàng thiếu; tương thích phòng cũ; lịch sử thắng/thua/hòa.");

// Race mode: independent 60-second deadlines, server-side timeout, goal and opponent feed.
const {nextBattleAlarm,battleFetch}=await import("./battle.mjs");
const many=Array.from({length:60},(_,i)=>({id:i+1,type:"TN",a:0}));
function raceRoom(goal=10,minutes=10){
 const r=newBattle({size:1,minutes,f:"e8f86d98",questions:many,goal},now);
 for(let t=0;t<2;t++){
  const j=action(r,"join",{name:"Racer "+t,team:t},now);
  action(r,"ready",{player:j.player,ready:true},now);
 }
 action(r,"start",{host:r.host},now);
 return r;
}
const timed=raceRoom(), [blue,red]=Object.values(timed.players);
assert.equal(blue.qDeadline,now+60000);
assert.equal(nextBattleAlarm(timed,now),now+60000);
const initial=blue.q;
refresh(timed,now+59999);
assert.equal(blue.q,initial);
assert.equal(blue.wrong,0);
refresh(timed,now+60000);
assert.notEqual(blue.q,initial);
assert.equal(blue.last.timeout,true);
assert.equal(blue.wrong,1);
assert.equal(blue.qDeadline,now+120000);
assert.throws(()=>action(timed,"answer",{player:blue.token,q:initial,value:0},now+60000),/được xử lý/);
assert.equal(blue.wrong,1);
refresh(timed,now+120000);refresh(timed,now+180000);
assert.equal(blue.wrong,3);assert.equal(blue.q,null);assert.equal(blue.penaltyUntil,now+360000);
assert.equal(nextBattleAlarm(timed,now+180000),now+360000);
refresh(timed,now+359999);assert.equal(blue.q,null);
refresh(timed,now+360000);assert.notEqual(blue.q,null);assert.equal(blue.qDeadline,now+420000);
assert.equal(blue.timeouts,3);
const finishFast=raceRoom(3),[fast,other]=Object.values(finishFast.players);
action(finishFast,"answer",{player:fast.token,q:fast.q,value:0},now+1000);
action(finishFast,"answer",{player:fast.token,q:fast.q,value:0},now+2000);
let viewOther=snapshot(finishFast,other.token,"",now+2000);
assert.equal(viewOther.goal,3);assert.equal(viewOther.teamRun,2);assert.equal(viewOther.lastScorer,0);
assert.equal(viewOther.opponentEvents.at(-1).streak,2);
assert.equal(viewOther.streakEvents.length,0);
action(finishFast,"answer",{player:fast.token,q:fast.q,value:0},now+3000);
assert.equal(finishFast.status,"finished");assert.equal(finishFast.finishReason,"goal");assert.equal(finishFast.finishedAt,now+3000);
assert.throws(()=>action(finishFast,"answer",{player:other.token,q:other.q,value:0},now+3001),/kết thúc/);
const endShort=raceRoom(10,1);
refresh(endShort,now+60000);assert.equal(endShort.finishReason,"time");assert.equal(Object.values(endShort.players)[0].wrong,0);
assert.throws(()=>newBattle({size:1,minutes:5,f:"e8f86d98",questions:many,goal:31}),/Mốc về đích/);
// A rejected late answer must persist expiration, not roll back storage.
const late=raceRoom(), lp=Object.values(late.players)[0];
let stored=structuredClone(late), alarmAt=late.end;
const fake={
 storage:{get:async()=>structuredClone(stored),put:async(k,v)=>{assert.equal(k,"battle");stored=structuredClone(v);},getAlarm:async()=>alarmAt,setAlarm:async a=>{alarmAt=a;}},
 blockConcurrencyWhile:async fn=>fn(),waitUntil:()=>{}
};
let oldNow=Date.now;
try{
 Date.now=()=>now+60000;
 const req=new Request("https://internal/battle/ABCDEF/answer",{method:"POST",body:JSON.stringify({player:lp.token,q:lp.q,value:0})});
 const res=await battleFetch(fake,{},req);assert.equal(res.status,409);
 const body=await res.json();assert.equal(body.state.me.wrong,1);assert.equal(body.state.me.last.timeout,true);
 assert.equal(stored.players[lp.id].wrong,1);assert.equal(alarmAt,now+120000);
}finally{Date.now=oldNow;}
console.log("PASS: 60s deadline, timeout exactly once, 3 timeouts=180s lock, alarm scheduling, goal finish, opponent streak feed, late answer persisted, overall end does not count a tie-deadline as wrong.");
