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
  const {size,minutes,f,questions,goal,mode,autoTime,questionSeconds}=body||{};
  const modern=autoTime===true, questionMs=modern?questionSeconds*1000:QUESTION_MS;
  const penalty=mode==="penalty";
  if(mode!=null&&mode!=="penalty"&&mode!=="race")throw fail("Chế độ không hợp lệ.");
  if(!modern&&penalty&&(size!==5||minutes!==10||goal!=null||!Array.isArray(questions)||questions.length<50))throw fail("Luân lưu cần đúng 5 vs 5 và ít nhất 50 câu khác nhau.");
  if(!integer(size,modern?2:1,modern?20:5)||(!modern&&!integer(minutes,1,10))||(modern&&![30,60,90,120].includes(questionSeconds))||!(/^[0-9a-f]{6,12}$/).test(f||""))throw fail("Thiết lập trận không hợp lệ.");
  if(modern&&penalty&&(goal!=null||!Array.isArray(questions)||questions.length!==2*size*size))throw fail("Luân lưu cần đúng "+(2*size*size)+" câu riêng cho "+size+" lượt mỗi đội.");
  if(modern&&!penalty&&goal==null)throw fail("Cần chọn mốc về đích.");
  if(!Array.isArray(questions)||questions.length<2*size||questions.length>1000)throw fail("Ngân hàng câu hỏi chưa đủ cho cả hai đội.");
  if(goal!=null&&!integer(goal,1,Math.min(50,Math.floor(questions.length/2))))throw fail("Mốc về đích chưa hợp lệ với số câu của ngân hàng.");
  const filters=modern?body.filters:null;
  if(modern&&(!filters||!Array.isArray(filters.types)||!filters.types.length||filters.types.some(t=>!["TN","DS","TLN"].includes(t))||!Array.isArray(filters.levels)||!filters.levels.length||filters.levels.some(l=>!["NB","TH","VD","VDC",""].includes(l))))throw fail("Bộ lọc câu hỏi không hợp lệ.");
  const seen=new Set(), pool=[];let promptBytes=0;
  for(const q of questions){
    if(!q||!integer(q.id,1,20000)||seen.has(q.id)||!["TN","DS","TLN"].includes(q.type)||!validAnswer(q,q.a))throw fail("Danh sách câu hỏi hoặc đáp án không hợp lệ.");
    const level=["NB","TH","VD","VDC"].includes(q.level)?q.level:"";
    if(modern&&(!filters.types.includes(q.type)||!filters.levels.includes(level)))throw fail("Có câu ngoài bộ lọc đã chọn.");
    if(modern&&penalty&&!q.prompt)throw fail("Thiếu nội dung câu hỏi luân lưu.");
    let prompt=null;
    if(penalty&&q.prompt){
      const d=q.prompt;
      if(typeof d.stem!=="string"||!d.stem.trim()||!Array.isArray(d.options)||d.options.some(o=>typeof o!=="string")||(q.type!=="TLN"&&d.options.length!==4))throw fail("Nội dung câu hỏi luân lưu không hợp lệ.");
      prompt={stem:d.stem,options:d.options,clSrc:typeof d.clSrc==="string"?d.clSrc:"",level:modern?level:["NB","TH","VD","VDC"].includes(d.level)?d.level:""};
      promptBytes+=new TextEncoder().encode(JSON.stringify(prompt)).length;
      if(promptBytes>(modern?1500000:80000))throw fail("Nội dung câu hỏi quá lớn để lưu báo cáo. Chọn ít người hơn hoặc ngân hàng khác.");
    }
    seen.add(q.id); pool.push({id:q.id,type:q.type,a:q.a,...(modern?{level}:{}),...(prompt?{prompt}:{})});
  }
  return {matchId:secret(),host:secret(),title:txt(body.title,160)||"Đấu trường đồng đội",matchName:txt(body.matchName,100),f,size,minutes:modern?null:minutes,...(modern?{autoTime:true,questionMs,filters:{types:[...new Set(filters.types)],levels:[...new Set(filters.levels)]}}:{}),created:now,status:"lobby",start:0,end:0,players:{},next:0,...(goal!=null?{goal,questionMs,lastScorer:null,teamRun:0}:{}),streakEvents:[[],[]],pool:shuffled(pool),...(penalty?{mode:"penalty",shoot:{turn:0,phase:"lobby",deadline:0,score:[0,0],rounds:[]}}:{})};
}
const list = st=>Object.values(st.players);
const byToken = (st,t)=>SECRET.test(t||"")?list(st).find(p=>p.token===t):undefined;
const hostOK = (st,t)=>SECRET.test(t||"")&&t===st.host;
const teamScore=(st,t)=>list(st).filter(p=>p.team===t).reduce((n,p)=>n+p.correct,0);
const expiry=st=>st.autoTime&&st.finishedAt?Math.max(st.created,st.finishedAt)+LIFE:st.created+LIFE;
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
// Luân lưu: mỗi thành viên một lượt tính bàn bí mật; cả đội giải đồng thời.
const SHOOT_PAUSE=3000;
const shootTurns=st=>2*st.size, shootMs=st=>st.questionMs||QUESTION_MS;
const shootTeam=st=>(st.shoot.starter+st.shoot.turn)%2;
function shootStart(st,now){
  const sh=st.shoot;
  sh.starter=crypto.getRandomValues(new Uint8Array(1))[0]%2;
  sh.order=[0,1].map(t=>shuffled(list(st).filter(p=>p.team===t).map(p=>p.id)));
  st.end=now+shootTurns(st)*(shootMs(st)+SHOOT_PAUSE);
  shootBegin(st,now);
}
function shootBegin(st,at){
  const sh=st.shoot,team=shootTeam(st),nth=Math.floor(sh.turn/2);
  const round={turn:sh.turn+1,team,nth:nth+1,chosen:sh.order[team][nth],shots:[]};
  for(const p of list(st)){
    p.q=null;p.qDeadline=0;
    if(p.team!==team)continue;
    const q=st.pool[st.next++];p.q=q.id;p.qDeadline=at+shootMs(st);
    round.shots.push({player:p.id,q:q.id,value:null,ok:null,timeout:false});
  }
  sh.rounds.push(round);sh.phase="answer";sh.deadline=at+shootMs(st);
}
function shootResolve(st,at){
  const sh=st.shoot,r=sh.rounds.at(-1);
  for(const a of r.shots){
    const p=st.players[a.player];
    if(a.ok===null){a.ok=false;a.timeout=true;}
    p.answered++;if(a.ok)p.correct++;else p.wrong++;
    p.q=null;p.qDeadline=0;
  }
  r.goal=r.shots.find(a=>a.player===r.chosen).ok;
  if(r.goal)sh.score[r.team]++;
  if(sh.turn===shootTurns(st)-1){sh.phase="finished";sh.deadline=0;finish(st,at,"penalty");return;}
  sh.phase="break";sh.deadline=at+SHOOT_PAUSE;
}
function shootRefresh(st,now){
  const sh=st.shoot;
  while(st.status==="playing"){
    if(sh.phase==="answer"){
      if(sh.deadline<=now){shootResolve(st,sh.deadline);continue;}
      if(sh.rounds.at(-1).shots.every(a=>a.ok!==null)){shootResolve(st,now);continue;}
      return;
    }
    if(sh.phase==="break"&&sh.deadline<=now){sh.turn++;shootBegin(st,sh.deadline);continue;}
    return;
  }
}
function shootAnswer(st,p,b,now){
  const sh=st.shoot,r=sh.rounds.at(-1);
  if(sh.phase!=="answer"||!r||p.team!==r.team||b.turn!==r.turn||p.q===null||b.q!==p.q)throw fail("Lượt sút này đã được xử lý hoặc chưa đến lượt đội em.",409);
  const a=r.shots.find(x=>x.player===p.id),q=st.pool.find(x=>x.id===p.q);
  if(!a||a.ok!==null)throw fail("Em đã nộp bài lượt này.",409);
  if(!q||!validAnswer(q,b.value))throw fail("Hãy trả lời đầy đủ.");
  a.value=b.value;a.ok=correct(q,b.value);p.q=null;p.qDeadline=0;
  shootRefresh(st,now);
}
function shootSnapshot(st,token,host,now){
  const sh=st.shoot,p=byToken(st,token),isHost=hostOK(st,host),done=st.status==="finished";
  const r=sh.rounds.at(-1),active=sh.phase==="answer";
  const submitted=id=>!!(r&&r.shots.find(a=>a.player===id&&a.ok!==null));
  // No individual answer correctness, question IDs, chosen player or order before the final whistle.
  const players=list(st).map(x=>done?publicPlayer(x,now):{id:x.id,name:x.name,team:x.team,ready:x.ready,...(active&&x.team===r.team?{submitted:submitted(x.id)}:{})});
  const rounds=sh.rounds.filter(x=>typeof x.goal==="boolean").map(x=>({turn:x.turn,team:x.team,nth:x.nth,goal:x.goal}));
  const review=done&&(isHost||p)?sh.rounds.filter(x=>isHost||x.team===p.team).map(x=>({
    turn:x.turn,team:x.team,nth:x.nth,goal:x.goal,chosen:x.chosen,
    shots:x.shots.map(a=>{const q=st.pool.find(q=>q.id===a.q);return {player:a.player,q:a.q,type:q.type,value:a.value,answer:q.a,ok:a.ok,timeout:a.timeout,...(q.prompt?{prompt:q.prompt}:{})};})
  })):undefined;
  return {title:st.title,matchName:st.matchName||"",f:st.f,size:st.size,minutes:st.minutes,status:st.status,start:st.start,end:st.end,now,total:st.pool.length,uniqueQuestions:true,
    host:isHost,mode:"penalty",questionMs:shootMs(st),autoTime:!!st.autoTime,filters:st.filters,score:[...sh.score],players,streakEvents:[],finishReason:st.finishReason||null,
    shoot:{turn:st.status==="lobby"?0:sh.turn+1,phase:sh.phase,team:r?.team??null,deadline:sh.deadline,rounds,submitted:active?r.shots.filter(a=>a.ok!==null).length:0,...(review?{review}:{})},
    me:p?{...(done?publicPlayer(p,now):{id:p.id,name:p.name,team:p.team,ready:p.ready}),q:active?p.q:null,qDeadline:active?p.qDeadline:0,...(active&&p.q!=null?{qType:st.pool.find(q=>q.id===p.q)?.type,prompt:st.pool.find(q=>q.id===p.q)?.prompt}:{}),submitted:active&&submitted(p.id),historyEligible:!!p.vipId,historySaved:!!st.historySaved}:null};
}
export function refresh(st,now){
  if(st.status!=="playing")return;
  if(st.mode==="penalty"){shootRefresh(st,now);return;}
  // Race rooms: expire a question once, at its server deadline, even when offline.
  // A match ending before the individual deadline does not penalize an unfinished question.
  if(st.questionMs){
    for(const p of list(st)){
      if(p.q!==null&&p.qDeadline>0&&p.qDeadline<=now&&(st.autoTime||p.qDeadline<st.end))expireQuestion(p,p.qDeadline);
    }
    if(teamScore(st,0)>=st.goal||teamScore(st,1)>=st.goal){finish(st,st.autoTime?now:Math.min(now,st.end),"goal");return;}
  }
  if(!st.autoTime&&now>=st.end){finish(st,st.end,"time");return;}
  for(const p of list(st))assign(st,p,now);
  if((Array.isArray(st.next)?st.next.every(n=>n>=st.pool.length):st.next>=st.pool.length)&&list(st).every(p=>p.q===null)){
    finish(st,now,"pool");
  }
}
export function nextBattleAlarm(st,now){
  if(st.status==="finished")return st.historySaved?(st.adminManaged?null:expiry(st)):now+30000;
  if(st.status!=="playing")return st.created+LIFE;
  if(st.mode==="penalty")return st.shoot.deadline;
  if(!st.questionMs)return st.end;
  const due=st.autoTime?[]:[st.end];
  for(const p of list(st)){
    if(p.q!==null&&p.qDeadline>now)due.push(p.qDeadline);
    if(p.q===null&&p.penaltyUntil>now)due.push(p.penaltyUntil);
  }
  return due.length?Math.min(...due):now+1000;
}
async function scheduleBattle(ctx,st,now){
  const at=nextBattleAlarm(st,now);
  const old=await ctx.storage.getAlarm();
  if(at===null){if(old!==null)await ctx.storage.deleteAlarm();return;}
  if(st.status==="finished"&&!st.historySaved&&old>now&&old<=at)return;
  if(old!==at)await ctx.storage.setAlarm(at);
}
// Event IDs are monotonic per team (team score); only a player in that team receives its feed.
const streakFeed=(st,p)=>p?(st.streakEvents?.[p.team]||[]):[];
const publicPlayer = (p,now)=>({id:p.id,name:p.name,team:p.team,ready:p.ready,correct:p.correct,wrong:p.wrong,answered:p.answered,penaltyUntil:p.penaltyUntil>now?p.penaltyUntil:0,...(p.timeouts!=null?{timeouts:p.timeouts}:{}),streak:p.streak||0});
export function snapshot(st,token,host,now){
  if(st.mode==="penalty")return shootSnapshot(st,token,host,now);
  const p=byToken(st,token), players=list(st).map(p=>publicPlayer(p,now));
  return {title:st.title,matchName:st.matchName||"",f:st.f,size:st.size,minutes:st.minutes,status:st.status,start:st.start,end:st.end,now,total:st.pool.length,uniqueQuestions:!Array.isArray(st.next),
    host:hostOK(st,host),autoTime:!!st.autoTime,filters:st.filters,players,streakEvents:streakFeed(st,p),...(st.questionMs?{goal:st.goal,questionMs:st.questionMs,finishReason:st.finishReason||null,teamRun:st.teamRun||0,lastScorer:st.lastScorer,opponentEvents:p?(st.streakEvents?.[1-p.team]||[]).filter(e=>e.streak>=2):[]}:{}),score:[0,1].map(t=>players.filter(p=>p.team===t).reduce((s,p)=>s+p.correct,0)),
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
    st.status="playing";st.start=now;st.end=st.autoTime?0:now+st.minutes*60000;
    if(st.mode==="penalty")shootStart(st,now);else refresh(st,now);
  }else if(op==="answer"){
    if(!p)throw fail("Em chưa tham gia phòng.",403);
    if(st.status!=="playing")throw fail("Trận đã kết thúc hoặc chưa bắt đầu.",409);
    if(st.mode==="penalty"){shootAnswer(st,p,b,now);return {state:snapshot(st,b.player,b.host,now)};}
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
// ADMIN uses the existing VIP server's authenticated whoami; secrets are never persisted.
async function verifyAdmin(key,env){
  if(typeof key!=="string"||!key||key.length>512)throw fail("Cần khóa ADMIN của máy chủ VIP.",401);
  const api=env.VIP_API||"https://lop-hocthayminh-vip.lienminh102.workers.dev";
  const r=await fetch(api+"/api/admin/whoami",{headers:{Authorization:"Bearer "+key}});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||j.role!=="admin")throw fail("Chỉ ADMIN được quản lý trận đấu.",403);
}
const indexStub=env=>env.ROOM.get(env.ROOM.idFromName("battle-admin-index"));
async function writeAdminIndex(env,st){
  if(!st.adminManaged||!st.roomCode)return;
  const score=st.mode==="penalty"?st.shoot.score:[0,1].map(t=>teamScore(st,t));
  const r=await indexStub(env).fetch("https://internal/battle-admin/write",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:st.roomCode,created:st.created,matchName:st.matchName||st.title,title:st.title,mode:st.mode||"race",size:st.size,questionMs:st.questionMs||QUESTION_MS,goal:st.goal||null,filters:st.filters,status:st.status,score,finishedAt:st.finishedAt||0})});
  if(!r.ok)throw Error("Không lưu được danh sách trận ADMIN.");
}
export async function battleAdminIndex(ctx,req){
  const path=new URL(req.url).pathname;
  if(path==="/battle-admin/read"){
    const b=await req.json().catch(()=>({}));
    const startAfter=typeof b.after==="string"&&/^room:[0-9]{13}:[A-Z0-9]{6}$/.test(b.after)?b.after:null;
    const rows=await ctx.storage.list({prefix:"room:",reverse:true,limit:101,...(startAfter?{end:startAfter}:{})});
    const entries=[...rows.entries()],items=entries.slice(0,100);
    return json({items:items.map(x=>x[1]),next:entries.length>100?items.at(-1)[0]:null});
  }
  if(path!=="/battle-admin/write")return json({error:"Không có địa chỉ này."},404);
  const b=await req.json();
  if(!ID.test(b.code||"")||!Number.isSafeInteger(b.created))return json({error:"Dữ liệu không hợp lệ."},400);
  const key="room:"+String(b.created).padStart(13,"0")+":"+b.code;
  // Never replace a completed summary with an earlier lobby update.
  await ctx.blockConcurrencyWhile(async()=>{const old=await ctx.storage.get(key);if(old?.status!=="finished"||b.status==="finished")await ctx.storage.put(key,b);});
  return json({ok:true});
}
export async function battleAdminFetch(req,env){
  try{
    const b=await req.json();await verifyAdmin(b.adminKey,env);
    const path=new URL(req.url).pathname;
    if(path==="/battle/admin/list")return await indexStub(env).fetch("https://internal/battle-admin/read",{method:"POST",body:JSON.stringify({after:b.after})});
    if(path==="/battle/admin/open"&&ID.test(b.code||""))return await env.ROOM.get(env.ROOM.idFromName("battle:"+b.code)).fetch("https://internal/battle/"+b.code+"/admin-open",{method:"POST",body:"{}"});
    return json({error:"Không có địa chỉ này."},404);
  }catch(e){return json({error:e.status?e.message:"Không kết nối được quản lý trận."},e.status||503);}
}
// Modern rooms keep the immutable question bank separately, so 800 prompts do not
// exceed Durable Object's per-value limit or get rewritten on each poll.
const chunks=(value,prefix)=>{
  const raw=JSON.stringify(value), out={};
  for(let i=0,n=0;i<raw.length;n++){
    let end=Math.min(raw.length,i+24000);
    if(end<raw.length&&/[\uD800-\uDBFF]/.test(raw[end-1]))end--;
    out[prefix+n]=raw.slice(i,end);i=end;
  }
  return out;
};
async function readChunks(ctx,keys){
  const values=await ctx.storage.get(keys);
  return JSON.parse(keys.map(k=>{if(!values.has(k))throw Error("Thiếu dữ liệu trận");return values.get(k);}).join(""));
}
async function loadBattle(ctx){
  let st=await ctx.storage.get("battle");
  if(st?.stateParts)st=await readChunks(ctx,st.stateParts);
  if(st?.poolParts)st.pool=await readChunks(ctx,st.poolParts);
  return st;
}
async function saveBattle(ctx,st){
  if(!st.autoTime){await ctx.storage.put("battle",st);return;}
  if(!st.poolParts){
    const parts=chunks(st.pool,"battle-pool:");
    st.poolParts=Object.keys(parts);
    await ctx.storage.put(parts);
  }
  const {pool,...meta}=st;
  const parts=chunks(meta,"battle-state:");
  if(Object.keys(parts).length===1){await ctx.storage.put("battle",meta);return;}
  await ctx.storage.put({...parts,battle:{stateParts:Object.keys(parts)}});
}
async function recordHistory(ctx,env,st){
  if(st.status!=="finished"||st.historySaved)return;
  if(st.adminManaged)await writeAdminIndex(env,st);
  const scores=st.mode==="penalty"?st.shoot.score:[0,1].map(t=>list(st).filter(p=>p.team===t).reduce((sum,p)=>sum+p.correct,0));
  await Promise.all(list(st).filter(p=>p.vipId).map(async p=>{
    const result=scores[0]===scores[1]?"draw":scores[p.team]>scores[1-p.team]?"win":"loss";
    const r=await historyStub(env,p.vipId).fetch("https://internal/battle-history/write",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({matchId:st.matchId,title:st.mode==="penalty"?"⚽ Luân lưu · "+st.title:st.title,result,correct:p.correct,wrong:p.wrong,at:st.finishedAt})});
    if(!r.ok)throw Error("Không lưu được lịch sử.");
  }));
  await ctx.blockConcurrencyWhile(async()=>{const cur=await loadBattle(ctx);if(cur&&cur.matchId===st.matchId){cur.historySaved=true;await saveBattle(ctx,cur);if(cur.adminManaged)await scheduleBattle(ctx,cur,Date.now());}});
}
export async function battleAlarm(ctx,env){
  let completed=null;
  const found=await ctx.blockConcurrencyWhile(async()=>{
    const st=await loadBattle(ctx);
    if(!st)return false;
    const now=Date.now();
    refresh(st,now);
    if(now>=expiry(st)&&!(st.autoTime&&st.status==="playing")&&!(st.adminManaged&&st.status==="finished")&&(st.status!=="finished"||st.historySaved)){await ctx.storage.deleteAll();return true;}
    await saveBattle(ctx,st);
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
    const m=/^\/battle\/([A-Z0-9]{6})\/(create|state|join|leave|ready|start|answer|admin-open)$/.exec(url.pathname);
    if(!m||!ID.test(m[1])||req.method!=="POST")return json({error:"Không có địa chỉ này."},404);
    const raw=await req.text(); if(raw.length>(m[2]==="create"?2000000:200000))return json({error:"Dữ liệu quá lớn."},413);
    let b;try{b=JSON.parse(raw);}catch{return json({error:"Dữ liệu không hợp lệ."},400);}
    if(!b||typeof b!=="object"||Array.isArray(b))return json({error:"Dữ liệu không hợp lệ."},400);
    const identity=m[2]==="join"&&b.vip?await vipIdentity(b,env):null;
    const adminManaged=m[2]==="create"&&b.adminKey!=null;if(adminManaged)await verifyAdmin(b.adminKey,env);
    let completed=null;
    const response=await ctx.blockConcurrencyWhile(async()=>{
      try{
        const st=await loadBattle(ctx);
        if(m[2]==="create"){
          if(st)return json({error:"Mã phòng đã tồn tại."},409);
          const next=newBattle(b);if(adminManaged){next.adminManaged=true;next.roomCode=m[1];await writeAdminIndex(env,next);}
          await saveBattle(ctx,next);await ctx.storage.setAlarm(Date.now()+LIFE);
          return json({code:m[1],host:next.host,state:snapshot(next,null,next.host,Date.now())});
        }
        if(!st)return json({error:"Không tìm thấy phòng hoặc phòng đã hết hạn."},404);
        const now=Date.now();
        if(m[2]==="admin-open"){if(!st.adminManaged)return json({error:"Trận không thuộc danh sách ADMIN."},403);return json({code:m[1],host:st.host});}
        // Persist expiration even if a late/replayed answer is rejected.
        const before=m[2]==="state"&&st.autoTime?JSON.stringify({...st,pool:undefined}):null;
        let result;
        try{result=action(st,m[2],b,now,identity);}
        catch(e){
          if(!e.status)throw e;
          await saveBattle(ctx,st);
          await scheduleBattle(ctx,st,now);
          if(st.status==="finished"&&!st.historySaved)completed=st;
          return json({error:e.message,state:snapshot(st,b.player,b.host,now)},e.status);
        }
        if(before===null||before!==JSON.stringify({...st,pool:undefined}))await saveBattle(ctx,st);
        await scheduleBattle(ctx,st,now);
        if(m[2]==="start"&&st.adminManaged)ctx.waitUntil(writeAdminIndex(env,st).catch(()=>{}));
        if(st.status==="finished"&&!st.historySaved)completed=st;
        return json(result);
      }catch(e){return json({error:e.status?e.message:"Lỗi xử lý trận đấu."},e.status||500);}
    });
    if(completed)ctx.waitUntil(recordHistory(ctx,env,completed).catch(()=>{}));
    return response;
  }catch(e){return json({error:e.status?e.message:"Không kết nối được phòng."},e.status||500);}
}
