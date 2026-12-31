// Trận đối kháng đồng đội: trạng thái và chấm điểm tập trung trong Durable Object.
const LIFE = 8 * 3600e3;
const QUESTION_MS = 60000;
const ID = /^[A-Z0-9]{6}$/;
const SECRET = /^[a-f0-9]{48}$/;
const txt = (v, n) => typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0,n) : "";
const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2,"0")).join("");
const shuffled = a => { a = [...a]; for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[j]]=[a[j],a[i]];} return a; };
const fail = (message, status=400) => Object.assign(new Error(message), {status});
const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const integer = (v,min,max) => Number.isInteger(v) && v>=min && v<=max;
const numberOf = s => {const t=String(s).trim().replace(/\s/g,"").replace(/,/g,".");return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t) && Number.isFinite(Number(t)) ? Number(t) : null;};
export function validAnswer(q,v){
  if(q.type==="TN") return integer(v,0,3);
  if(q.type==="DS") return Array.isArray(v)&&v.length===4&&v.every(x=>typeof x==="boolean");
  return typeof v==="string" && v.trim().length>0 && v.length<=24;
}
export function correct(q,v){
  if(!validAnswer(q,v))return false;
  if(q.type==="TN")return q.a===v;
  if(q.type==="DS")return q.a.every((x,i)=>x===v[i]);
  const a=numberOf(q.a),b=numberOf(v);
  return a!==null&&b!==null?Math.abs(a-b)<=Math.max(1e-9,Math.abs(a)*1e-6):String(q.a).trim().toLowerCase()===v.trim().toLowerCase();
}
export function newBattle(body, now=Date.now()){
  const {size,minutes,f,questions,goal}=body||{};
  if(!integer(size,1,5)||!integer(minutes,1,10)||!(/^[0-9a-f]{6,12}$/).test(f||""))throw fail("Thiết lập trận không hợp lệ.");
  if(!Array.isArray(questions)||questions.length<2*size||questions.length>1000)throw fail("Ngân hàng câu hỏi chưa đủ cho cả hai đội.");
  if(goal!=null&&!integer(goal,1,Math.min(50,Math.floor(questions.length/2))))throw fail("Mốc về đích chưa hợp lệ với số câu của ngân hàng.");
  const seen=new Set(), pool=[];
  for(const q of questions){
    if(!q||!integer(q.id,1,20000)||seen.has(q.id)||!["TN","DS","TLN"].includes(q.type)||!validAnswer(q,q.a))throw fail("Danh sách câu hỏi hoặc đáp án không hợp lệ.");
    seen.add(q.id); pool.push({id:q.id,type:q.type,a:q.a});
  }
  return {matchId:secret(),host:secret(),title:txt(body.title,160)||"Đấu trường đồng đội",f,size,minutes,created:now,status:"lobby",start:0,end:0,players:{},next:0,...(goal!=null?{goal,questionMs:QUESTION_MS,lastScorer:null,teamRun:0}:{}),streakEvents:[[],[]],pool:shuffled(pool)};
}
const list = st=>Object.values(st.players);
const byToken = (st,t)=>SECRET.test(t||"")?list(st).find(p=>p.token===t):undefined;
const hostOK = (st,t)=>SECRET.test(t||"")&&t===st.host;
const teamScore=(st,t)=>list(st).filter(p=>p.team===t).reduce((n,p)=>n+p.correct,0);
const finish=(st,at,reason)=>{st.status="finished";st.finishedAt=at;st.finishReason=reason;};
const wrongAnswer=(p,at)=>{
  p.streak=0;p.wrong++;p.errors=(p.errors||0)+1;
  if(p.errors>=3){p.errors=0;p.penaltyUntil=at+180000;}
};
const expireQuestion=(p,at)=>{
  p.answered++;p.last={q:p.q,ok:false,timeout:true,at};p.q=null;p.qDeadline=0;
  p.timeouts=(p.timeouts||0)+1;wrongAnswer(p,at);
};
const assign=(st,p,now)=>{
  if(st.status!=="playing"||p.q!==null||p.penaltyUntil>now)return;
  if(p.penaltyUntil){p.penaltyUntil=0;}
  if(Array.isArray(st.next)){if(st.next[p.team]<st.pool.length)p.q=st.pool[st.next[p.team]++].id;}else if(st.next<st.pool.length)p.q=st.pool[st.next++].id;
  if(p.q!==null&&st.questionMs)p.qDeadline=now+st.questionMs;
};
export function refresh(st,now){
  if(st.status!=="playing")return;
  // Race rooms: expire a question once, at its server deadline, even when offline.
  // A match ending before the individual deadline does not penalize an unfinished question.
  if(st.questionMs){
    for(const p of list(st)){
      if(p.q!==null&&p.qDeadline>0&&p.qDeadline<=now&&p.qDeadline<st.end)expireQuestion(p,p.qDeadline);
    }
    if(teamScore(st,0)>=st.goal||teamScore(st,1)>=st.goal){finish(st,Math.min(now,st.end),"goal");return;}
  }
  if(now>=st.end){finish(st,st.end,"time");return;}
  for(const p of list(st))assign(st,p,now);
  if((Array.isArray(st.next)?st.next.every(n=>n>=st.pool.length):st.next>=st.pool.length)&&list(st).every(p=>p.q===null)){
    finish(st,now,"pool");
  }
}
export function nextBattleAlarm(st,now){
  if(st.status==="finished")return st.historySaved?st.created+LIFE:now+30000;
  if(st.status!=="playing")return st.created+LIFE;
  if(!st.questionMs)return st.end;
  const due=[st.end];
  for(const p of list(st)){
    if(p.q!==null&&p.qDeadline>now)due.push(p.qDeadline);
    if(p.q===null&&p.penaltyUntil>now)due.push(p.penaltyUntil);
  }
  return Math.min(...due);
}
async function scheduleBattle(ctx,st,now){
  const at=nextBattleAlarm(st,now);
  const old=await ctx.storage.getAlarm();
  if(st.status==="finished"&&!st.historySaved&&old>now&&old<=at)return;
  if(old!==at)await ctx.storage.setAlarm(at);
}
// Event IDs are monotonic per team (team score); only a player in that team receives its feed.
const streakFeed=(st,p)=>p?(st.streakEvents?.[p.team]||[]):[];
const publicPlayer = (p,now)=>({id:p.id,name:p.name,team:p.team,ready:p.ready,correct:p.correct,wrong:p.wrong,answered:p.answered,penaltyUntil:p.penaltyUntil>now?p.penaltyUntil:0,...(p.timeouts!=null?{timeouts:p.timeouts}:{}),streak:p.streak||0});
export function snapshot(st,token,host,now){
  const p=byToken(st,token), players=list(st).map(p=>publicPlayer(p,now));
  return {title:st.title,f:st.f,size:st.size,minutes:st.minutes,status:st.status,start:st.start,end:st.end,now,total:st.pool.length,uniqueQuestions:!Array.isArray(st.next),
    host:hostOK(st,host),players,streakEvents:streakFeed(st,p),...(st.questionMs?{goal:st.goal,questionMs:st.questionMs,finishReason:st.finishReason||null,teamRun:st.teamRun||0,lastScorer:st.lastScorer,opponentEvents:p?(st.streakEvents?.[1-p.team]||[]).filter(e=>e.streak>=2):[]}:{}),score:[0,1].map(t=>players.filter(p=>p.team===t).reduce((s,p)=>s+p.correct,0)),
    me:p?{...publicPlayer(p,now),q:p.q,qDeadline:st.questionMs&&p.q!==null?p.qDeadline||0:0,errors:p.errors,streak:p.streak||0,last:p.last||null,historyEligible:!!p.vipId,historySaved:!!st.historySaved}:null};
}
export function action(st,op,b,now=Date.now(),identity=null){
  refresh(st,now);
  const p=byToken(st,b.player), host=hostOK(st,b.host);
  let issued=null;
  if(op==="join"){
    if(st.status!=="lobby")throw fail("Trận đã bắt đầu; chỉ thành viên cũ được vào lại.",409);
    if(p)throw fail("Em đã có mặt trong phòng.",409);
    const name=txt(identity?.name||b.name,40),team=b.team;
    if(identity&&list(st).some(x=>x.vipId===identity.id))throw fail("Tài khoản này đã tham gia phòng.",409);
    if(!name||!integer(team,0,1))throw fail("Nhập tên và chọn đội.");
    if(list(st).some(x=>x.name.toLocaleLowerCase("vi")===name.toLocaleLowerCase("vi")))throw fail("Tên này đã có trong phòng.");
    if(list(st).filter(x=>x.team===team).length>=st.size)throw fail("Đội đã đủ người.",409);
    const id=secret().slice(0,16),token=secret();
    st.players[id]={id,token,name,team,vipId:identity?.id||null,ready:false,correct:0,wrong:0,answered:0,errors:0,streak:0,penaltyUntil:0,q:null,last:null};
    issued=token;
  }else if(op==="leave"){
    if(!p||st.status!=="lobby")throw fail("Chỉ có thể rời đội trước khi bắt đầu.",409);
    delete st.players[p.id];
  }else if(op==="ready"){
    if(!p||st.status!=="lobby")throw fail("Không thể đổi trạng thái sẵn sàng.",409);
    p.ready=!!b.ready;
  }else if(op==="start"){
    if(!host)throw fail("Chỉ chủ phòng được bắt đầu.",403);
    if(st.status!=="lobby"||[0,1].some(t=>list(st).filter(p=>p.team===t&&p.ready).length!==st.size))throw fail("Hai đội phải đủ thành viên và đều sẵn sàng.",409);
    st.status="playing";st.start=now;st.end=now+st.minutes*60000;
    refresh(st,now);
  }else if(op==="answer"){
    if(!p)throw fail("Em chưa tham gia phòng.",403);
    if(st.status!=="playing")throw fail("Trận đã kết thúc hoặc chưa bắt đầu.",409);
    if(p.penaltyUntil>now)throw fail("Em đang bị tạm dừng.",409);
    if(p.q===null||b.q!==p.q)throw fail("Câu này đã được xử lý hoặc không được giao cho em.",409);
    const q=st.pool.find(x=>x.id===p.q);
    if(!q||!validAnswer(q,b.value))throw fail("Hãy trả lời đầy đủ.");
    const ok=correct(q,b.value);
    p.answered++;p.q=null;p.qDeadline=0;p.last={q:q.id,ok,at:now};
    if(ok){
      p.correct++;p.streak=(p.streak||0)+1;
      if(st.questionMs){st.teamRun=st.lastScorer===p.team?(st.teamRun||0)+1:1;st.lastScorer=p.team;}
      const events=(st.streakEvents??=[[],[]])[p.team];
      const id=list(st).filter(x=>x.team===p.team).reduce((n,x)=>n+x.correct,0);
      events.push({id,name:p.name,streak:p.streak,at:now});
      if(events.length>40)events.splice(0,events.length-40);
    }
    else wrongAnswer(p,now);
    refresh(st,now);
  }else if(op!=="state")throw fail("Thao tác không hợp lệ.",404);
  return {state:snapshot(st,issued||b.player,b.host,now),...(issued?{player:issued}:{})};
}
// Chỉ lưu ID VIP đã được máy chủ VIP xác thực; không lưu token/PIN/mã máy.
export async function vipIdentity(b,env){
  if(!b?.vip?.token||!b?.vip?.device)throw fail("Phiên đăng nhập không hợp lệ.",401);
  const api=env.VIP_API||"https://lop-hocthayminh-vip.lienminh102.workers.dev";
  const r=await fetch(api+"/api/vip/status",{headers:{Authorization:"Bearer "+b.vip.token,"X-VIP-Device":b.vip.device}});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||j.vip!==true||!j.deviceBound||typeof j.id!=="string"||j.id.length>100||!j.id)throw fail("Hãy đăng nhập lại để lưu lịch sử.",401);
  return {id:j.id,name:j.name};
}
const historyStub=(env,id)=>env.ROOM.get(env.ROOM.idFromName("battle-history:"+id));
export async function historyFetch(ctx,req){
  const path=new URL(req.url).pathname;
  if(path==="/battle-history/read"){
    const stats=await ctx.storage.get("stats")||{win:0,loss:0,draw:0,played:0,recent:[]};
    return json(stats);
  }
  if(path!=="/battle-history/write")return json({error:"Không có địa chỉ này."},404);
  const b=await req.json();
  if(!SECRET.test(b.matchId||"")||!["win","loss","draw"].includes(b.result))return json({error:"Kết quả không hợp lệ."},400);
  await ctx.blockConcurrencyWhile(async()=>{
    if(await ctx.storage.get("match:"+b.matchId))return;
    const stats=await ctx.storage.get("stats")||{win:0,loss:0,draw:0,played:0,recent:[]};
    stats[b.result]++;stats.played++;
    stats.recent=[{title:txt(b.title,160),result:b.result,correct:b.correct,wrong:b.wrong,at:b.at},...stats.recent].slice(0,30);
    await ctx.storage.put({["match:"+b.matchId]:1,stats});
  });
  return json({ok:true});
}
export async function readHistory(req,env){
  try{const b=await req.json();const who=await vipIdentity(b,env);return await historyStub(env,who.id).fetch("https://internal/battle-history/read",{method:"POST"});}
  catch(e){return json({error:e.status?e.message:"Không tải được lịch sử đấu."},e.status||503);}
}
async function recordHistory(ctx,env,st){
  if(st.status!=="finished"||st.historySaved)return;
  const scores=[0,1].map(t=>list(st).filter(p=>p.team===t).reduce((sum,p)=>sum+p.correct,0));
  await Promise.all(list(st).filter(p=>p.vipId).map(async p=>{
    const result=scores[0]===scores[1]?"draw":scores[p.team]>scores[1-p.team]?"win":"loss";
    const r=await historyStub(env,p.vipId).fetch("https://internal/battle-history/write",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({matchId:st.matchId,title:st.title,result,correct:p.correct,wrong:p.wrong,at:st.finishedAt})});
    if(!r.ok)throw Error("Không lưu được lịch sử.");
  }));
  await ctx.blockConcurrencyWhile(async()=>{const cur=await ctx.storage.get("battle");if(cur&&cur.matchId===st.matchId){cur.historySaved=true;await ctx.storage.put("battle",cur);}});
}
export async function battleAlarm(ctx,env){
  let completed=null;
  const found=await ctx.blockConcurrencyWhile(async()=>{
    const st=await ctx.storage.get("battle");
    if(!st)return false;
    const now=Date.now();
    refresh(st,now);
    if(now>=st.created+LIFE&&(st.status!=="finished"||st.historySaved)){await ctx.storage.deleteAll();return true;}
    await ctx.storage.put("battle",st);
    if(st.status==="finished"&&!st.historySaved)completed=st;
    await scheduleBattle(ctx,st,now);
    return true;
  });
  if(completed){
    try{await recordHistory(ctx,env,completed);}catch{/* alarm already scheduled for retry */}
  }
  return found;
}
export async function battleFetch(ctx,env,req){
  try{
    const url=new URL(req.url);
    const m=/^\/battle\/([A-Z0-9]{6})\/(create|state|join|leave|ready|start|answer)$/.exec(url.pathname);
    if(!m||!ID.test(m[1])||req.method!=="POST")return json({error:"Không có địa chỉ này."},404);
    const raw=await req.text(); if(raw.length>200000)return json({error:"Dữ liệu quá lớn."},413);
    let b;try{b=JSON.parse(raw);}catch{return json({error:"Dữ liệu không hợp lệ."},400);}
    if(!b||typeof b!=="object"||Array.isArray(b))return json({error:"Dữ liệu không hợp lệ."},400);
    const identity=m[2]==="join"&&b.vip?await vipIdentity(b,env):null;
    let completed=null;
    const response=await ctx.blockConcurrencyWhile(async()=>{
      try{
        const st=await ctx.storage.get("battle");
        if(m[2]==="create"){
          if(st)return json({error:"Mã phòng đã tồn tại."},409);
          const next=newBattle(b);await ctx.storage.put("battle",next);await ctx.storage.setAlarm(Date.now()+LIFE);
          return json({code:m[1],host:next.host,state:snapshot(next,null,next.host,Date.now())});
        }
        if(!st)return json({error:"Không tìm thấy phòng hoặc phòng đã hết hạn."},404);
        const now=Date.now();
        // Persist expiration even if a late/replayed answer is rejected.
        let result;
        try{result=action(st,m[2],b,now,identity);}
        catch(e){
          if(!e.status)throw e;
          await ctx.storage.put("battle",st);
          await scheduleBattle(ctx,st,now);
          if(st.status==="finished"&&!st.historySaved)completed=st;
          return json({error:e.message,state:snapshot(st,b.player,b.host,now)},e.status);
        }
        await ctx.storage.put("battle",st);
        await scheduleBattle(ctx,st,now);
        if(st.status==="finished"&&!st.historySaved)completed=st;
        return json(result);
      }catch(e){return json({error:e.status?e.message:"Lỗi xử lý trận đấu."},e.status||500);}
    });
    if(completed)ctx.waitUntil(recordHistory(ctx,env,completed).catch(()=>{}));
    return response;
  }catch(e){return json({error:e.status?e.message:"Không kết nối được phòng."},e.status||500);}
}
