import assert from "node:assert/strict";
import {newBattle,action,refresh,snapshot,correct,historyFetch} from "./battle.mjs";
const now=1e9;
const qs=Array.from({length:12},(_,i)=>({id:i+1,type:"TN",a:0}));
assert.throws(()=>newBattle({size:5,minutes:11,f:"e8f86d98",questions:qs}),/không hợp lệ/);
assert.throws(()=>newBattle({size:2,minutes:5,f:"e8f86d98",questions:[qs[0],qs[0]]}),/không hợp lệ/);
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
const used=new Set([p.q,same.q]);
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
for(let i=0;i<4;i++)action(streakState,"answer",{player:a.token,q:a.q,value:0},now+i+1);
const feed=snapshot(streakState,ssTokens[1],"",now+5).streakEvents;
assert.deepEqual(feed.map(e=>e.streak),[1,2,3,4]);
assert.equal(feed.every(e=>e.name===a.name),true);
assert.equal(snapshot(streakState,ssTokens[2],"",now+5).streakEvents.length,0);
assert.equal(snapshot(streakState,null,streakState.host,now+5).streakEvents.length,0);
action(streakState,"answer",{player:a.token,q:a.q,value:1},now+6);
assert.equal(snapshot(streakState,a.token,"",now+6).me.streak,0);
action(streakState,"answer",{player:a.token,q:a.q,value:0},now+7);
assert.deepEqual(snapshot(streakState,ssTokens[1],"",now+7).streakEvents.map(e=>e.streak),[1,2,3,4,1]);
assert.deepEqual(snapshot(streakState,ssTokens[1],"",now+7).streakEvents.map(e=>e.id),[1,2,3,4,5]);
console.log("PASS: chuỗi đúng 1–4, thông báo riêng đội, reset khi sai, không lặp ID.");
