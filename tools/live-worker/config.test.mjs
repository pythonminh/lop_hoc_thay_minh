import assert from "node:assert/strict";
import {newBattle,action,refresh,snapshot,nextBattleAlarm,battleFetch} from "./battle.mjs";
const now=1700000000000, types=["TN","DS","TLN"], levels=["NB","TH","VD","VDC",""];
const qs=n=>Array.from({length:n},(_,i)=>{const type=types[i%3],level=levels[i%5];return {id:i+1,type,level,a:type==="TN"?2:type==="DS"?[true,false,true,false]:"2,5",prompt:{stem:"Câu riêng "+(i+1)+" "+("vật lí ".repeat(65)),options:type==="TLN"?[]:["A","B","C","D"],clSrc:"",level}};});
const setup={f:"12345678",title:"Ngân hàng",autoTime:true,questionSeconds:90,filters:{types,levels}};
assert.throws(()=>newBattle({...setup,mode:"race",size:21,goal:5,questions:qs(50)},now),/không hợp lệ/);
assert.throws(()=>newBattle({...setup,mode:"race",size:3,questionSeconds:31,goal:5,questions:qs(50)},now),/không hợp lệ/);
assert.throws(()=>newBattle({...setup,mode:"race",size:3,goal:5,filters:{types:["TN"],levels},questions:qs(50)},now),/ngoài bộ lọc/);
assert.throws(()=>newBattle({...setup,mode:"penalty",size:7,questions:qs(97)},now),/98 câu/);
function join(st,at=now){for(let t=0;t<2;t++)for(let i=0;i<st.size;i++){const r=action(st,"join",{name:"Test "+t+" "+i,team:t},at);action(st,"ready",{player:r.player,ready:true},at);}action(st,"start",{host:st.host},at);}
const race=newBattle({...setup,mode:"race",size:7,goal:5,questions:qs(100)},now);join(race);
assert.equal(race.end,0);
assert.equal(nextBattleAlarm(race,now),now+90000);
refresh(race,now+11*60000);assert.equal(race.status,"playing");
const p=Object.values(race.players)[0], at=now+11*60000+1;
assert.equal(p.wrong,1);assert.equal(p.qDeadline,at-1+90000);
for(let i=0;i<5;i++){const q=race.pool.find(q=>q.id===p.q);action(race,"answer",{player:p.token,q:p.q,value:q.a},at+i);}
assert.equal(race.status,"finished");assert.equal(race.finishedAt,at+4);assert.equal(race.finishReason,"goal");
assert.equal(snapshot(race,p.token,"",at+4).autoTime,true);
for(const size of [2,3,7,20]){
 const st=newBattle({...setup,mode:"penalty",size,questions:qs(2*size*size)},now);join(st);let t=now;
 const seen=new Set(), chosen=[new Set(),new Set()];
 for(let i=0;i<2*size;i++){
  const round=st.shoot.rounds.at(-1);assert.equal(round.shots.length,size);
  assert.equal(st.shoot.deadline,t+90000);
  assert(!chosen[round.team].has(round.chosen));chosen[round.team].add(round.chosen);
  for(const a of round.shots){
   assert(!seen.has(a.q));seen.add(a.q);
   const q=st.pool.find(q=>q.id===a.q),player=st.players[a.player];
   const v=snapshot(st,player.token,"",t);assert(!("review" in v.shoot));assert(!("correct" in v.me));assert(!("answer" in v.me.prompt));
   action(st,"answer",{player:player.token,q:a.q,value:q.a,turn:i+1},t+1);
  }
  assert.equal(round.goal,true);
  if(st.status==="playing"){t=st.shoot.deadline;refresh(st,t);}
 }
 assert.equal(st.status,"finished");assert.equal(seen.size,2*size*size);assert.deepEqual(st.shoot.score,[size,size]);
 const review=snapshot(st,"",st.host,t).shoot.review;assert.equal(review.length,2*size);
 assert.equal(review.flatMap(r=>r.shots).length,2*size*size);
}
console.log("PASS: 2–20 người/đội; 90 giây; 800 câu riêng; 40 lượt; chấm TN/DS/TLN; không lộ kết quả; cuộc đua qua 10 phút; kiểm tra bộ lọc.");
// Simulate deployed storage max per key and batched reads, including a large bank.
const mem=new Map();let alarm=null,writes=0;
const storage={get:async k=>Array.isArray(k)?new Map(k.filter(x=>mem.has(x)).map(x=>[x,structuredClone(mem.get(x))])):structuredClone(mem.get(k)),put:async(k,v)=>{
 const entries=typeof k==="string"?[[k,v]]:Object.entries(k);for(const [key,value] of entries){assert(Buffer.byteLength(JSON.stringify(value))<131072,"value exceeds DO cap");mem.set(key,structuredClone(value));writes++;}
},setAlarm:async v=>{alarm=v;},getAlarm:async()=>alarm,deleteAlarm:async()=>{alarm=null;}};
const ctx={storage,blockConcurrencyWhile:async f=>f(),waitUntil:()=>{}};
const invoke=async(op,b)=>{const res=await battleFetch(ctx,{},new Request("https://test/battle/ABCDEF/"+op,{method:"POST",body:JSON.stringify(b)}));assert.equal(res.status,200,await res.clone().text());return res.json();};
const created=await invoke("create",{...setup,mode:"penalty",size:20,questions:qs(800)});
assert.equal(created.state.total,800);assert(mem.get("battle").poolParts.length>1);
const before=writes;const v=await invoke("state",{host:created.host});assert.equal(v.state.size,20);assert.equal(writes,before);
const joined=await invoke("join",{name:"Kiểm thử",team:0});assert.equal(joined.state.players.length,1);
assert.equal((await invoke("state",{player:joined.player})).state.me.name,"Kiểm thử");
assert.equal(mem.get("battle").pool,undefined);
console.log("PASS: lưu ngân hàng lớn theo từng khóa, đọc lại phòng, không ghi lại ngân hàng khi polling.");
