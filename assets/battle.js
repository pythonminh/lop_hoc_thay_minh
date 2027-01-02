/* Đấu trường đội – giao diện độc lập, dùng bộ dựng LaTeX của website. */
(() => {
  "use strict";
  const $ = (r,s)=>r.querySelector(s);
  const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  const API=()=>String(window.LHM_LIVE_API||"").replace(/\/$/,"");
  const key=(c,k)=>"lhm-battle:"+c+":"+k;
  const get=(c,k)=>{try{return localStorage.getItem(key(c,k))||"";}catch{return "";}};
  const put=(c,k,v)=>{try{localStorage.setItem(key(c,k),v||"");}catch{}};
  const fmt=ms=>{let s=Math.max(0,Math.ceil(ms/1e3));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");};
  const teams=["Đội Xanh","Đội Đỏ"];
  const lv=["NB","TH","VD","VDC",""];
  const typeLabels={TN:"Trắc nghiệm",DS:"Đúng / Sai",TLN:"Trả lời ngắn"},levelLabels={NB:"Nhận biết",TH:"Thông hiểu",VD:"Vận dụng",VDC:"Vận dụng cao","":"Chưa phân mức"};
  const levelOf=q=>lv.includes(q.level)?q.level:"";
  const filterSummary=s=>s.filters? s.filters.types.map(t=>typeLabels[t]).join(", ")+" · "+s.filters.levels.map(l=>levelLabels[l]).join(", "):"";
  const choice=(name,value,label)=>'<label class="bd-choice"><input type="checkbox" name="'+name+'" value="'+value+'" checked><span>'+label+' <small data-count="'+name+':'+value+'"></small></span></label>';
  const streakTitles=["","FIRST SOLVE","DOUBLE KILL","TRIPLE KILL","QUADRA KILL","PENTA KILL"];
  const streakLabel=n=>streakTitles[n]||"LEGENDARY";
  // Original short non-musical applause effect. Audio stays optional and never interrupts the question.
  function applause(ctx,level){
    if(!ctx||ctx.state!=="running")return;
    try{
      const samples=Math.floor(ctx.sampleRate*.55), buffer=ctx.createBuffer(1,samples,ctx.sampleRate), data=buffer.getChannelData(0);
      const bursts=level>=5?9:level>=3?6:4;
      for(let i=0;i<samples;i++){
        const t=i/ctx.sampleRate;
        let env=0;
        for(let b=0;b<bursts;b++){const d=t-b*.045;if(d>=0)env+=Math.exp(-d*95)*Math.min(1,d*500);}
        data[i]=(Math.random()*2-1)*env*.25*Math.max(0,1-t/.55);
      }
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      src.buffer=buffer;filter.type="bandpass";filter.frequency.value=1300;filter.Q.value=.7;gain.gain.value=.45;
      src.connect(filter).connect(gain).connect(ctx.destination);src.start();src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();};
    }catch{}
  }
  const frozenQ=(q,prompt,answer)=>({no:q.id||q.q,type:q.type,stem:prompt.stem,options:prompt.options.map(text=>({text})),cl:prompt.clSrc?1:0,clSrc:prompt.clSrc,level:prompt.level,answer});
  const cleanQ=q=>q&&q.answer!=null&&((q.type==="TN"&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<=3)||(q.type==="DS"&&Array.isArray(q.answer)&&q.answer.length===4&&q.answer.every(a=>typeof a==="boolean"))||(q.type==="TLN"&&String(q.answer).trim().length>0&&String(q.answer).length<=24));
  const pool=qs=>{const seen=new Set(),ids=new Set();return qs.filter(cleanQ).filter(q=>{
    const k=[q.type,q.stem,...(q.options||[]).map(o=>o.text)].map(x=>String(x||"").replace(/\s+/g," ").trim().toLowerCase()).join("|");
    if(seen.has(k)||ids.has(q.no))return false;seen.add(k);ids.add(q.no);return true;
  }).slice(0,1000).map(q=>({id:q.no,type:q.type,a:q.type==="TLN"?String(q.answer):q.answer,level:levelOf(q)}));};
  async function http(path,data){
    if(!API())throw Error("Chưa cấu hình máy chủ đối kháng.");
    const res=await fetch(API()+"/battle/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    let j;try{j=await res.json();}catch{throw Error("Máy chủ chưa hỗ trợ đấu đội. Cần cập nhật Live Worker.");}
    if(!res.ok)throw Object.assign(Error(j.error||"Lỗi kết nối phòng."),{state:j.state});
    return j;
  }
  function ranking(p){
    const acc=p.answered?p.correct/p.answered:0;
    if(p.correct>=10&&acc>=.9)return ["💎","Kim cương"];
    if(p.correct>=7&&acc>=.8)return ["🏆","Bạch kim"];
    if(p.correct>=5&&acc>=.7)return ["🥇","Vàng"];
    if(p.correct>=3&&acc>=.6)return ["🥈","Bạc"];
    if(p.correct>=1)return ["🥉","Đồng"];
    return ["🌱","Tân binh"];
  }
  const sorted=ps=>[...ps].sort((a,b)=>b.correct-a.correct||a.wrong-b.wrong||a.name.localeCompare(b.name,"vi"));
  function result(s){
    const all=sorted(s.players), best=all[0], tie=s.score[0]===s.score[1], win=s.score[0]>s.score[1]?0:1;
    const mvp=best&&best.correct>0?all.filter(p=>p.correct===best.correct&&p.wrong===best.wrong):[];
    return '<div class="bd-celebrate"><div class="bd-trophy">🏆</div><h2>'+ (tie?"HAI ĐỘI HÒA NHAU":esc(teams[win])+" VÔ ĐỊCH!") +'</h2>'+(s.finishReason==='goal'?'<p>🏁 Đã chạm mốc '+s.goal+' câu đúng</p>':'')+'<p>'+s.score[0]+' – '+s.score[1]+(s.mode==="penalty"?' bàn thắng':' câu đúng')+'</p>'+
      (mvp.length?'<div class="bd-mvp">⭐ MVP · '+mvp.map(p=>esc(p.name)).join(" · ")+'<br><small>'+best.correct+' câu đúng · '+(best.answered?Math.round(100*best.correct/best.answered):0)+'% chính xác</small></div>':'')+'</div>'+
      '<h3>Vinh danh từng đội</h3><div class="bd-teams">'+teams.map((name,t)=>'<section class="bd-team t'+t+'"><h3>'+name+' · '+(tie?"ĐỒNG HẠNG":t===win?"VÔ ĐỊCH":"Á QUÂN")+'</h3>'+sorted(s.players.filter(p=>p.team===t)).map((p,i)=>{const [icon,rank]=ranking(p);return '<div class="bd-rank"><b>'+(i+1)+'. '+esc(p.name)+'</b><span>'+icon+' '+rank+'</span><small>'+p.correct+' đúng · '+p.wrong+' sai · '+(p.answered?Math.round(p.correct/p.answered*100):0)+'%</small></div>';}).join("")+'</section>').join("")+'</div>'+
      '<p class="muted sm">Cấp bậc tính theo thành tích của trận này, không phải cấp tài khoản.</p>';
  }
  async function open(args){
    const root=args.root, marker=location.hash;
    let shell;const alive=()=>location.hash===marker&&root.isConnected&&!!shell&&root.contains(shell);
    root.innerHTML='<section class="bd-shell"><div class="bd-head"><h1>⚔️ Đấu trường đồng đội</h1></div><div class="bd-msg" role="status"></div><div id="bdBody"></div></section>';
    shell=$(root,".bd-shell");const box=$(root,"#bdBody"),msg=$(root,".bd-msg");
    const notice=(t,bad=false)=>{if(!alive())return;msg.textContent=t;msg.classList.toggle("err",bad);};
    if(args.code==="admin"){
      if(!args.admin){notice("Hãy đăng nhập ADMIN để quản lý trận đấu.",true);box.innerHTML='<a class="btn primary" href="#/admin">Trang ADMIN</a>';return;}
      box.innerHTML='<h2>⚽ Quản lý trận đấu</h2><section class="bd-admin-create"><h3>Tạo trận mới</h3><label>Tìm ngân hàng câu hỏi<input id="bdBankSearch" placeholder="Tên bài, môn, lớp…"></label><div id="bdBanks"></div></section><h3>Danh sách trận đã tạo</h3><div id="bdAdminList"></div><button class="btn" id="bdMore" hidden>Xem thêm</button>';
      const search=$(root,"#bdBankSearch"),banks=$(root,"#bdBanks"),rows=$(root,"#bdAdminList"),more=$(root,"#bdMore");
      let cursor=null;
      const renderBanks=()=>{
        const norm=x=>String(x||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");
        const words=norm(search.value).trim().split(/\s+/).filter(Boolean);
        const found=(args.banks||[]).filter(f=>words.every(w=>norm([f.title,f.path,f.subject,f.grade].join(" ")).includes(w))).slice(0,30);
        banks.innerHTML=found.length?found.map(f=>'<a class="bd-bank" href="#/doi/new/'+esc(f.id)+'-10-e"><b>'+esc(f.title||f.id)+'</b><small>'+esc([f.subject,f.grade].filter(Boolean).join(" · ")||f.path||"")+'</small><span>Tạo trận ›</span></a>').join(""):'<p>Không tìm thấy ngân hàng phù hợp.</p>';
      };
      search.oninput=renderBanks;renderBanks();
      const loadList=async()=>{
        more.disabled=true;notice("Đang tải danh sách…");
        try{
          if(!args.adminKey)throw Error("Chưa có khóa ADMIN VIP. Hãy nhập khóa trong Trang Giáo viên, sau đó quay lại.");
          const j=await http("admin/list",{adminKey:args.adminKey,after:cursor});if(!alive())return;
          if(!cursor)rows.innerHTML="";
          if(!j.items.length&&!rows.innerHTML)rows.innerHTML='<p class="muted">Chưa có trận ADMIN nào được tạo.</p>';
          for(const r of j.items){
            const item=document.createElement("article");item.className="bd-admin-row";
            item.innerHTML='<div><b>'+esc(r.matchName||r.title)+'</b><small>'+(r.mode==="penalty"?"⚽ Luân lưu":"⚔️ Cuộc đua")+(r.size?' · '+r.size+' vs '+r.size:'')+' · '+esc(r.code)+' · '+new Date(r.created).toLocaleString("vi-VN")+' · '+({lobby:"Chờ bắt đầu",playing:"Đang đấu",finished:"Đã kết thúc"}[r.status]||"")+(r.status==="finished"?' · '+r.score.join(" – "):"")+'</small></div><button class="btn primary">'+(r.status==="finished"?"Xem báo cáo":"Mở phòng")+'</button>';
            $(item,"button").onclick=async()=>{try{const out=await http("admin/open",{adminKey:args.adminKey,code:r.code});if(!alive())return;put(out.code,"host",out.host);location.hash="#/doi/"+out.code;}catch(e){notice(e.message,true);}};
            rows.append(item);
          }
          cursor=j.next;more.hidden=!cursor;notice("");
        }catch(e){notice(e.message,true);}finally{more.disabled=false;}
      };
      more.onclick=loadList;await loadList();return;
    }
    if(args.token){
      try{
        notice("Đang tải đề…");
        const d=await args.fromToken(args.token);if(!alive())return;
        const source=d.qs.filter(cleanQ); if(!source.length)throw Error("Đề không có câu chấm tự động.");
        box.innerHTML='<h2>'+esc(d.title)+'</h2><form class="bd-form bd-cfg" id="bdCreate"><div class="bd-left">'+
          '<label>Tên trận đấu<input name="matchName" maxlength="100" value="'+esc(d.title)+'" required></label>'+
          '<label>Chế độ thi đấu<select name="mode"><option value="race">⚔️ Cuộc đua về đích</option><option value="penalty">⚽ Sút luân lưu</option></select></label>'+
          '<div class="bd-setting-grid"><label>Số học sinh mỗi đội<select name="size">'+Array.from({length:19},(_,i)=>i+2).map(n=>'<option value="'+n+'" '+(n===Math.min(5,Math.max(2,Math.floor(pool(source).length/2)))?"selected":"")+'>'+n+' vs '+n+'</option>').join("")+'</select></label>'+
          '<label>Thời gian tối đa mỗi câu<select name="seconds">'+[30,60,90,120].map(n=>'<option value="'+n+'" '+(n===60?"selected":"")+'>'+n+' giây</option>').join("")+'</select></label></div>'+
          '<label data-race-field>Mốc về đích (số câu đúng của mỗi đội)<input name="goal" type="number" min="1" max="50" step="1" value="10" required></label>'+
          '<fieldset class="bd-filter"><legend>Loại câu hỏi trong bộ đề</legend><div class="bd-filter-options">'+Object.entries(typeLabels).map(([t,label])=>choice("qtype",t,label)).join("")+'</div></fieldset>'+
          '<fieldset class="bd-filter"><legend>Mức độ có trong ngân hàng</legend><div class="bd-filter-options">'+lv.map(l=>choice("qlevel",l,levelLabels[l])).join("")+'</div></fieldset>'+
          '</div><aside class="bd-side"><h3>Tóm tắt trận đấu</h3><dl id="bdSum"></dl><div class="bd-config-summary" id="bdCount" aria-live="polite"></div><button class="btn primary big" type="submit">Tạo phòng đối kháng</button><p class="bd-rule" id="bdRule"></p></aside></form><a class="btn" href="#/thi/'+esc(args.token)+'">Quay lại đề</a>';
        const form=$(root,"#bdCreate"),field=n=>form.elements.namedItem(n),selected=n=>[...form.querySelectorAll('input[name="'+n+'"]:checked')].map(e=>e.value);
        if(args.admin){form.insertAdjacentHTML("afterbegin",'<label class="bd-admin-archive"><input name="archive" type="checkbox" '+(args.adminKey?"checked":"")+'> Lưu báo cáo đồng bộ ADMIN</label>');box.insertAdjacentHTML("beforeend",'<p><a class="btn" href="#/doi/admin">📋 Danh sách trận ADMIN</a></p>');if(!args.adminKey)form.insertAdjacentHTML("afterbegin",'<p class="bd-wait">Nhập khóa ADMIN VIP trong trang giáo viên để lưu báo cáo dùng chung. Nếu bỏ chọn lưu đồng bộ, phòng vẫn tạo được nhưng chỉ giữ theo hạn phòng giao lưu.</p>');}
        const want={qtype:new Set(Object.keys(typeLabels)),qlevel:new Set(lv)};
        for(const e of form.querySelectorAll("[name=qtype],[name=qlevel]"))e.addEventListener("input",()=>want[e.name][e.checked?"add":"delete"](e.value));
        // loại, mức không còn câu nào thì tự bỏ chọn và mờ đi; có câu lại thì trả về lựa chọn cũ của Thầy
        const paint=(name,v,n)=>{const c=form.querySelector('input[name="'+name+'"][value="'+v+'"]');form.querySelector('[data-count="'+name+":"+v+'"]').textContent="("+n+")";c.disabled=!n;c.checked=!!n&&want[name].has(v);};
        const getFilters=()=>({types:selected("qtype"),levels:selected("qlevel")});
        const getPool=()=>{const f=getFilters();return pool(source.filter(q=>f.types.includes(q.type)&&f.levels.includes(levelOf(q))));};
        const count=()=>{
          const shoot=field("mode").value==="penalty",size=Number(field("size").value),seconds=Number(field("seconds").value),goal=Number(field("goal").value),nOf=(t,l)=>pool(source.filter(q=>t(q.type)&&l(levelOf(q)))).length;
          for(const t of Object.keys(typeLabels))paint("qtype",t,nOf(x=>x===t,x=>want.qlevel.has(x)));
          for(const l of lv)paint("qlevel",l,nOf(x=>want.qtype.has(x),x=>x===l));
          const filters=getFilters(),nq=getPool().length;
          form.querySelectorAll("[data-race-field]").forEach(el=>{el.hidden=shoot;el.querySelector("input,select").disabled=shoot;});
          const needed=shoot?2*size*size:Math.max(2*size,2*goal);
          const valid=filters.types.length&&filters.levels.length&&(shoot||Number.isInteger(goal)&&goal>=1&&goal<=50)&&nq>=needed;
          const el=$(root,"#bdCount");el.classList.toggle("bd-insufficient",!valid);
          el.innerHTML='<b>'+nq+' câu phù hợp, không trùng</b><span>Cần ít nhất '+needed+' câu'+(shoot?' · '+(2*size)+' lượt · tối đa '+fmt(2*size*seconds*1000+Math.max(0,2*size-1)*3000)+' (gồm chuyển lượt)':' · Kết thúc khi về đích hoặc hết ngân hàng')+'</span>'+(valid?'':'<strong>Chưa đủ câu hoặc thiết lập chưa hợp lệ. Hãy đổi bộ lọc, số người hoặc mốc đích.</strong>');
          $(root,"#bdSum").innerHTML=[['Chế độ',shoot?'⚽ Sút luân lưu':'⚔️ Cuộc đua về đích'],['Đội hình',size+' vs '+size],['Mỗi câu',seconds+' giây'],shoot?['Số lượt',size+' lượt mỗi đội']:['Về đích',goal+' câu đúng']].map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('');
          $(root,"#bdRule").textContent=shoot?size+' vs '+size+' · '+size+' lượt mỗi đội · mỗi lượt cả '+size+' bạn giải câu riêng trong '+seconds+' giây · bí mật chọn đúng một người tính bàn, mỗi bạn được chọn một lần · chỉ xem đúng/sai cá nhân sau trận · hòa nếu bằng bàn.':'Mỗi câu tối đa '+seconds+' giây, hết giờ tính sai · sai đủ 3 câu tạm dừng 3 phút · không giới hạn thời lượng trận cố định · đội chạm mốc về đích trước thắng; nếu hết câu, đội nhiều câu đúng hơn thắng.';
          form.querySelector("button").disabled=!valid;
        };
        form.addEventListener("input",count);form.addEventListener("change",count);count();notice("");
        form.onsubmit=async e=>{
          e.preventDefault();count();const btn=form.querySelector("button");if(btn.disabled)return;
          const matchName=field("matchName").value.trim(),archive=args.admin&&field("archive")?.checked,adminKey=archive?args.adminKey:"";
          if(!matchName){notice("Hãy đặt tên trận đấu.",true);return;}if(archive&&!adminKey){notice("Nhập khóa ADMIN VIP trong Trang Giáo viên để lưu báo cáo đồng bộ.",true);return;}
          const mode=field("mode").value,shoot=mode==="penalty",size=Number(field("size").value),questionSeconds=Number(field("seconds").value),goal=Number(field("goal").value),filters=getFilters();
          let questions=getPool();btn.disabled=true;notice("Đang tạo phòng…");
          try{
            if(shoot){
              for(let i=questions.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[questions[i],questions[j]]=[questions[j],questions[i]];}
              const byId=new Map(source.map(x=>[x.no,x]));
              questions=questions.slice(0,2*size*size).map(q=>{const item=byId.get(q.id);return {...q,prompt:{stem:String(item.stem||""),options:(item.options||[]).map(x=>String(x.text||"")),clSrc:String(item.clSrc||""),level:q.level}};});
            }
            const j=await http("new",{mode,size,autoTime:true,questionSeconds,filters,f:d.f.id,title:d.title,questions,...(shoot?{}:{goal}),matchName,...(adminKey?{adminKey}:{})});
            if(!alive())return;put(j.code,"host",j.host);location.hash="#/doi/"+j.code;
          }catch(e){notice(e.message,true);count();}
        };
      }catch(e){notice(e.message,true);}
      return;
    }
    if(!/^[A-Z0-9]{6}$/.test(args.code)){notice("Mã phòng không hợp lệ.",true);return;}
    const code=args.code;
    let state=null, player=get(code,"player"),host=get(code,"host"),busy=false,pendingUser=false,activeRequest=null,skew=0,bodySig="",qSig="",qDoc=null,seenStreak=0,feedKey="",streakTimer=null,streakQueue=[],audioCtx=null,muted=false,deadlineKey="",warnedAt=0,expiryPoll="",raceSig="";
    const url=location.origin+location.pathname+"#/doi/"+code;
    box.innerHTML='<div class="bd-room"><b>Mã phòng: '+code+'</b><button class="btn" id="bdCopy">Sao chép link</button><button class="btn" id="bdQrBtn">QR</button><button class="btn" id="bdSound" type="button" aria-pressed="true">🔊 Cổ vũ</button><div id="bdQr" hidden></div></div><div class="bd-score" id="bdScore"></div><div id="bdRace" class="bd-race" hidden></div><div class="bd-clock" id="bdClock"></div><div id="bdTeams"></div><div id="bdControls"></div><div id="bdStreakLane" class="bd-streak-lane" hidden><aside id="bdStreak" class="bd-streak" role="status" aria-live="polite" aria-atomic="true"></aside></div><div id="bdQuestionClock" class="bd-qclock" hidden><div class="bd-qclock-head"><span id="bdQuestionHint">Thời gian câu này</span><strong id="bdQuestionTime">01:00</strong></div><div class="bd-qtrack" aria-hidden="true"><div id="bdQuestionBar"></div></div></div><div id="bdQuestion"></div><div id="bdResults"></div>';
    try{muted=localStorage.getItem("lhm-battle-muted")==="1";}catch{}
    const soundBtn=$(root,"#bdSound");
    const soundLabel=()=>{soundBtn.textContent=muted?"🔇 Cổ vũ":"🔊 Cổ vũ";soundBtn.setAttribute("aria-pressed",String(!muted));};
    const unlock=()=>{
      if(!alive()||muted)return;
      try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!audioCtx)audioCtx=new Audio();if(audioCtx.state==="suspended")audioCtx.resume().catch(()=>{});}catch{}
    };
    soundLabel();
    shell.addEventListener("click",unlock,{capture:true});
    soundBtn.onclick=()=>{muted=!muted;try{localStorage.setItem("lhm-battle-muted",muted?"1":"0");}catch{}soundLabel();if(!muted){unlock();if(audioCtx)audioCtx.resume().then(()=>applause(audioCtx,2)).catch(()=>{});}};
    $(root,"#bdCopy").onclick=async()=>{try{await navigator.clipboard.writeText(url);notice("Đã sao chép link phòng.");}catch{prompt("Sao chép link phòng:",url);}};
    $(root,"#bdQrBtn").onclick=async()=>{const el=$(root,"#bdQr");el.hidden=!el.hidden;if(!el.hidden&&!el.innerHTML){await args.qr();if(alive())el.innerHTML=args.qrSvg(url);}};
    const send=async(op,data={})=>{
      if(!alive())return;
      const isPoll=op==="state";
      if(isPoll){if(activeRequest||pendingUser)return;}
      else {
        if(pendingUser)return;
        pendingUser=true;
        // Wait for the current poll; never silently discard a student's click.
        if(activeRequest)await activeRequest;
        if(!alive()){pendingUser=false;return;}
      }
      busy=true;
      const request=(async()=>{
        try{
          const j=await http(code+"/"+op,{player,host,...data});
          if(!alive())return;
          if(j.player){player=j.player;put(code,"player",player);}
          if(op==="leave"){player="";put(code,"player","");}
          state=j.state;skew=state.now-Date.now();paint();
          if(op!=="state"||msg.classList.contains("err"))notice("");
        }catch(e){if(e.state&&alive()){state=e.state;skew=state.now-Date.now();paint();}notice(e.message,true);}
      })();
      activeRequest=request;
      try{await request;}
      finally{if(activeRequest===request)activeRequest=null;busy=false;if(!isPoll)pendingUser=false;}
    };
    let shootSeen=0,reviewDone=false;
    const paintShoot=s=>{
      const sh=s.shoot,rounds=sh.rounds,done=s.status==="finished",live=s.status==="playing",score=$(root,"#bdScore");
      const marks=t=>Array.from({length:s.size},(_,i)=>{const r=rounds.find(x=>x.team===t&&x.nth===i+1);return '<span class="bd-pen-dot '+(r?(r.goal?"goal":"miss"):"pending")+'" aria-label="Lượt '+(i+1)+': '+(r?(r.goal?"Vào":"Trượt"):"Chưa sút")+'">'+(r?(r.goal?"✓":"×"):"·")+'</span>';}).join("");
      score.innerHTML='<div class="bd-blue">🔵 Đội Xanh <strong>'+s.score[0]+'</strong><div class="bd-pen-marks">'+marks(0)+'</div></div><span>VS</span><div class="bd-red">🔴 Đội Đỏ <strong>'+s.score[1]+'</strong><div class="bd-pen-marks">'+marks(1)+'</div></div>';
      $(root,"#bdTeams").innerHTML='<div class="bd-teams">'+teams.map((name,t)=>'<section class="bd-team t'+t+'"><b>'+name+' · '+s.players.filter(p=>p.team===t).length+'/'+s.size+'</b>'+s.players.filter(p=>p.team===t).map(p=>'<div class="bd-member"><span>'+esc(p.name)+(s.me?.id===p.id?' (em)':'')+'</span><small>'+(s.status==="lobby"?(p.ready?"✓ Sẵn sàng":"Chưa sẵn sàng"):done?p.correct+" đúng":live&&sh.phase==="answer"&&sh.team===t?(p.submitted?"✓ Đã nộp":"Đang giải"):"Chờ lượt")+'</small></div>').join("")+'</section>').join("")+'</div>';
      const line=$(root,"#bdRace");line.hidden=false;line.classList.remove("urgent");
      const last=rounds.at(-1),fresh=rounds.length>shootSeen;
      if(fresh){shootSeen=rounds.length;if(live&&!muted&&last?.goal)applause(audioCtx,3);}
      let title="⚽ SÚT LUÂN LƯU · "+s.size+" LƯỢT MỖI ĐỘI",detail="🔒 Người tính bàn được giữ bí mật.";
      if(live&&sh.phase==="answer"){title="⚽ Lượt "+Math.ceil(sh.turn/2)+"/"+s.size+" · "+teams[sh.team]+" đang sút";detail=sh.submitted+"/"+s.size+" đã nộp · "+(s.me?.team===sh.team?"Cả "+s.size+" cầu thủ phải giải bài!":"Đội em chờ lượt tiếp theo.");}
      if(live&&sh.phase==="break"){title=(last.goal?"⚽ VÀOOOO! ":"❌ SÚT TRƯỢT! ")+teams[last.team];detail="Chuyển lượt sau 3 giây · chưa tiết lộ cầu thủ được chọn.";}
      if(done){title=s.score[0]===s.score[1]?"🤝 Hai đội hòa luân lưu":"🏆 "+teams[s.score[0]>s.score[1]?0:1]+" thắng luân lưu";detail="Đã mở kết quả cá nhân và xem lại câu hỏi theo lượt.";}
      const sig=JSON.stringify([title,detail,sh.phase]);if(sig!==raceSig){raceSig=sig;line.classList.toggle("bd-pen-goal",sh.phase==="break"&&last?.goal);line.innerHTML='<strong>'+title+'</strong><span>'+detail+'</span>';}
    };
    const answerText=(type,value)=>value==null?"Không nộp":type==="TN"?String.fromCharCode(65+value):type==="DS"?value.map((v,i)=>String.fromCharCode(97+i)+") "+(v?"Đúng":"Sai")).join(" · "):String(value);
    function penaltyReview(s){
      const area=$(root,"#bdResults");
      if(reviewDone||!s.shoot.review)return;reviewDone=true;
      const wrap=document.createElement("section");wrap.className="bd-review";area.append(wrap);
      wrap.innerHTML='<h3>📋 Xem lại từng lượt sút và câu hỏi của '+(s.host?"hai đội":"đội em")+'</h3><p class="muted sm">Cầu thủ được tính bàn được đánh dấu ⭐; các bạn khác vẫn có kết quả học tập riêng. Chạm vào từng câu để xem đề và đáp án.</p>'+[0,1].filter(t=>s.shoot.review.some(r=>r.team===t)).map(t=>'<section class="bd-review-team"><h3>'+teams[t]+'</h3>'+s.shoot.review.filter(r=>r.team===t).map(r=>'<section class="bd-review-round"><h4>Lượt '+r.nth+' · '+(r.goal?"⚽ Bàn thắng":"❌ Sút trượt")+'</h4>'+r.shots.map(a=>'<details class="bd-review-card" data-q="'+a.q+'"><summary><span>'+esc(s.players.find(p=>p.id===a.player)?.name||"")+(a.player===r.chosen?' ⭐ Tính bàn':'')+'</span><b class="'+(a.ok?"ok":"bad")+'">'+(a.timeout?"Hết giờ":a.ok?"✓ Đúng":"✗ Sai")+'</b></summary><div class="bd-review-answers"><p>Đã trả lời: <b>'+esc(answerText(a.type,a.value))+'</b></p><p>Đáp án đúng: <b>'+esc(answerText(a.type,a.answer))+'</b></p></div><div class="doc bd-review-q"></div></details>').join("")+'</section>').join("")+'</section>').join("");
      wrap.querySelectorAll("details").forEach(d=>d.addEventListener("toggle",async()=>{
        if(!d.open||d.dataset.loaded)return;d.dataset.loaded="1";
        const target=$(d,".bd-review-q");target.textContent="Đang tải câu hỏi…";
        try{const a=s.shoot.review.flatMap(r=>r.shots).find(x=>x.q===Number(d.dataset.q));if(!qDoc)qDoc=await args.fromId(s.f).catch(()=>null);if(!alive()||!d.isConnected)return;const q=a?.prompt?frozenQ(a,a.prompt,a.answer):qDoc?.qs.find(x=>x.no===Number(d.dataset.q));if(!q)throw Error("Không tìm thấy câu.");target.textContent="";if(qDoc)args.render(q,qDoc.f,target);else {target.style.whiteSpace="pre-wrap";target.textContent=[q.clSrc,q.stem,...q.options.map((o,i)=>String.fromCharCode(65+i)+". "+o.text)].filter(Boolean).join("\n");}target.querySelectorAll("button,input,textarea,select").forEach(el=>{el.disabled=true;});}
        catch(e){target.textContent=e.message;delete d.dataset.loaded;}
      }));
    }
    const paintTeams=s=>{
      if(s.mode==="penalty"){paintShoot(s);return;}
      const meter=t=>s.goal?'<div class="bd-score-track" role="progressbar" aria-label="'+teams[t]+' tiến độ" aria-valuemin="0" aria-valuemax="'+s.goal+'" aria-valuenow="'+Math.min(s.goal,s.score[t])+'"><i style="width:'+Math.min(100,100*s.score[t]/s.goal)+'%"></i></div><small>'+s.score[t]+'/'+s.goal+' về đích</small>':'';
      $(root,"#bdScore").innerHTML='<div class="bd-blue">🔵 Đội Xanh <strong>'+s.score[0]+'</strong>'+meter(0)+'</div><span>VS</span><div class="bd-red">🔴 Đội Đỏ <strong>'+s.score[1]+'</strong>'+meter(1)+'</div>';
      $(root,"#bdTeams").innerHTML='<div class="bd-teams">'+teams.map((name,t)=>'<section class="bd-team t'+t+'"><b>'+name+' · '+s.players.filter(p=>p.team===t).length+'/'+s.size+'</b>'+s.players.filter(p=>p.team===t).map(p=>'<div class="bd-member"><span>'+esc(p.name)+(s.me?.id===p.id?' (em)':'')+'</span><small>'+ (s.status==="lobby"?(p.ready?"✓ Sẵn sàng":"Chưa sẵn sàng"):p.penaltyUntil?"⏸ Tạm dừng":p.correct+" đúng"+(p.streak>=2?" · 🔥"+p.streak:""))+'</small></div>').join("")+'</section>').join("")+'</div>';
      const el=$(root,"#bdRace");
      el.hidden=!s.goal;if(!s.goal)return;
      const me=s.me,own=me?.team,opp=own==null?null:1-own,delta=s.score[0]-s.score[1],lead=delta===0?null:delta>0?0:1;
      let line=s.status==="finished"?(s.finishReason==="goal"?"🏁 "+teams[lead]+" đã cán đích!":"🏁 Trận đã kết thúc"):"🏁 Mốc đích: "+s.goal+" câu đúng";
      let urgent=false, detail="";
      if(s.status==="playing"){
        if(own!=null){
          const gap=s.score[own]-s.score[opp],left=Math.max(0,s.goal-s.score[opp]);
          line=gap===0?"⚡ Hai đội đang ngang điểm!":gap>0?"🏆 Đội em đang dẫn "+gap+" câu!":"🔥 Đội em đang kém "+(-gap)+" câu – cùng bứt phá!";
          if(left<=Math.min(2,Math.max(1,Math.floor(s.goal/3)))){detail="⚠ "+teams[opp]+" chỉ còn "+left+" câu đúng để về đích!";urgent=true;}
          else if(s.goal-s.score[own]<=2){detail="🏁 Đội em sắp cán đích – còn "+(s.goal-s.score[own])+" câu đúng!";}
          else if(s.lastScorer===opp&&s.teamRun>=2){detail="⚡ "+teams[opp]+" đang ghi "+s.teamRun+" điểm liên tiếp!";urgent=true;}
          const rival=(s.opponentEvents||[]).filter(e=>s.now-e.at<=6000).at(-1);
          if(rival)detail+=(detail?" · ":"")+"⚡ Đối phương "+esc(rival.name)+" · "+streakLabel(rival.streak)+" ("+rival.streak+" đúng liên tiếp)";
        }else{
          line=lead==null?"⚡ Hai đội đang ngang điểm!":"🏆 "+teams[lead]+" dẫn "+Math.abs(delta)+" câu";
          if(lead!=null&&s.goal-s.score[lead]<=2){detail="🏁 "+teams[lead]+" còn "+(s.goal-s.score[lead])+" câu đúng để cán đích!";urgent=true;}
          else if(s.lastScorer!=null&&s.teamRun>=2)detail=teams[s.lastScorer]+" ghi "+s.teamRun+" điểm liên tiếp";
        }
      }
      const signature=JSON.stringify([line,detail,urgent]);
      if(signature!==raceSig){raceSig=signature;el.classList.toggle("urgent",urgent);el.innerHTML='<strong>'+line+'</strong>'+(detail?'<span>'+detail+'</span>':'');}
    };
    // Dedicated lane above the question, never an overlay. Each new event gets 3 seconds.
    const clearStreak=()=>{
      if(streakTimer!==null)clearTimeout(streakTimer);
      streakTimer=null;streakQueue=[];seenStreak=0;feedKey="";
      const el=$(shell,"#bdStreak");if(el){el.classList.remove("visible");el.textContent="";}
    };
    const nextStreak=()=>{
      if(!alive()||!streakQueue.length){streakTimer=null;return;}
      const el=$(root,"#bdStreak"),e=streakQueue.shift(),n=e.streak;
      el.dataset.level=String(Math.min(6,n));
      el.classList.toggle("t1",state.me?.team===1);
      el.innerHTML='<div class="bd-streak-title">'+(n>=5?"👑":n>=2?"⚡":"✅")+' '+streakLabel(n)+'</div><div class="bd-streak-event"><b>'+esc(e.name)+'</b> đã phá giải thành công <strong>'+n+' câu'+(n>1?" liên tiếp":"")+'</strong>!</div>';
      el.classList.remove("visible");void el.offsetWidth;el.classList.add("visible");
      if(!muted)applause(audioCtx,n);
      streakTimer=setTimeout(()=>{el.classList.remove("visible");el.textContent="";streakTimer=null;nextStreak();if(state?.status==="finished"&&streakTimer===null){const lane=$(root,"#bdStreakLane");if(lane)lane.hidden=true;}},3000);
    };
    const paintStreak=s=>{
      const lane=$(root,"#bdStreakLane");if(s.mode==="penalty"){lane.hidden=true;return;}const events=s.me&&Array.isArray(s.streakEvents)?s.streakEvents:[];
      if(!s.me||s.status==="lobby"){lane.hidden=true;if(feedKey)clearStreak();return;}
      lane.hidden=s.status==="finished"&&streakTimer===null;
      const k=s.me.id+":"+s.start;
      const freshFeed=feedKey!==k;
      if(freshFeed){clearStreak();feedKey=k;}
      const newer=events.filter(e=>Number.isInteger(e.id)&&e.id>seenStreak&&Number.isInteger(e.streak)&&e.streak>0).sort((a,b)=>a.id-b.id);
      if(newer.length)seenStreak=newer.at(-1).id;
      // On reconnect, avoid replaying old celebrations; subsequent polls retain every new event.
      streakQueue.push(...newer.filter(e=>!freshFeed||s.now-e.at<=5000));
      if(streakTimer===null)nextStreak();if(streakTimer!==null)lane.hidden=false;
    };
    const paintQuestion=async(s)=>{
      const el=$(root,"#bdQuestion"),me=s.me;
      if(s.status!=="playing"||!me||me.q==null||me.penaltyUntil>s.now){qSig="";if(s.mode==="penalty"&&me&&s.status==="playing"){el.innerHTML='<div class="bd-wait">'+(s.shoot.phase==="break"?'⚽ Đang chuyển lượt…':me.submitted?'🔒 Đã nộp bài – kết quả cá nhân được giữ bí mật. Chờ đồng đội.':'🧤 Chờ lượt đội em sút.')+'</div>';return;}el.innerHTML=me&&s.status==="playing"?'<div class="bd-wait">'+(me.penaltyUntil>s.now?'⏸ Sai đủ 3 câu. Chờ hết thời gian phạt để tiếp tục.':'Đang chờ câu mới hoặc ngân hàng đã hết câu.')+'</div>':"";return;}
      if(qSig===String(me.q))return;qSig=String(me.q);el.innerHTML='<p>Đang tải câu hỏi…</p>';
      try{
        if(!qDoc)qDoc=await args.fromId(s.f);
        if(!alive()||qSig!==String(me.q))return;
        const original=qDoc.qs.find(q=>q.no===me.q);const q=s.mode==="penalty"&&me.prompt?frozenQ({id:me.q,type:me.qType||original?.type},me.prompt,null):original;if(!q)throw Error("Không tìm thấy câu hỏi trong đề.");
        el.innerHTML='<div class="doc bd-qdoc" id="bdQDoc"></div><button class="btn primary big" id="bdSubmit">Chốt đáp án</button><p class="muted sm">Không được sửa sau khi chốt.</p>';
        const target=$(el,"#bdQDoc");args.render(q,qDoc.f,target);
        const card=$(target,".q"),type=q.type;
        if(type==="TN")card.querySelectorAll(".opt").forEach(b=>b.onclick=()=>card.querySelectorAll(".opt").forEach(x=>x.classList.toggle("picked",x===b)));
        if(type==="DS")card.querySelectorAll(".tfrow").forEach(r=>r.querySelectorAll("button").forEach(b=>b.onclick=()=>{r.dataset.v=b.dataset.v;r.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));}));
        const btn=$(el,"#bdSubmit");
        btn.onclick=async()=>{
          if(pendingUser)return;if(me.qDeadline&&Date.now()+skew>=me.qDeadline){notice("Câu này đã hết thời gian.",true);send("state");return;}let value;
          if(type==="TN"){const p=$(card,".opt.picked");if(!p){notice("Em chưa chọn đáp án.",true);return;}value=+p.dataset.i;}
          if(type==="DS"){const rows=[...card.querySelectorAll(".tfrow")];if(rows.some(r=>r.dataset.v==null)){notice("Em cần trả lời đủ 4 ý.",true);return;}value=rows.map(r=>r.dataset.v==="1");}
          if(type==="TLN"){value=$(card,".tlnReal").value.trim();if(!value){notice("Em chưa nhập đáp số.",true);return;}}
          btn.disabled=true;await send("answer",{q:me.q,value,...(s.mode==="penalty"?{turn:s.shoot.turn}:{})});if(btn.isConnected)btn.disabled=!!(me.qDeadline&&Date.now()+skew>=me.qDeadline);
        };
      }catch(e){el.innerHTML='<p class="err">'+esc(e.message)+'</p>';qSig="";}
    };
    function paint(){
      if(!alive()||!state)return;const s=state,me=s.me,controls=$(root,"#bdControls");
      $(root,".bd-head h1").textContent=s.matchName|| (s.mode==="penalty"?"⚽ Sút luân lưu":"⚔️ Đấu trường đồng đội");
      paintTeams(s);paintStreak(s);
      const sig=JSON.stringify([s.status,s.host,me?.ready,me?.id]);
      if(sig!==bodySig){
        const oldName=$(controls,'[name="name"]')?.value||args.name||"";bodySig=sig;
        if(s.status==="lobby"){
          controls.innerHTML='<h2>'+esc(s.title)+'</h2><p>'+(s.mode==="penalty"?'⚽ Sút luân lưu · '+s.size+' vs '+s.size+' · '+s.size+' lượt mỗi đội · '+s.questionMs/1000+' giây/lượt · kết quả cá nhân giữ kín':(s.autoTime?'Không giới hạn thời lượng cố định':s.minutes+' phút')+' · '+s.total+(s.uniqueQuestions?' câu/toàn trận · ':' câu/đội (máy chủ cũ) · ')+s.size+' vs '+s.size+(s.goal?' · đích '+s.goal+' câu đúng · '+s.questionMs/1000+' giây/câu':''))+'</p>'+(s.filters?'<p class="muted">'+esc(filterSummary(s))+'</p>':'')+
          (me?'<div class="bd-actions"><button class="btn primary" id="bdReady">'+(me.ready?"Hủy sẵn sàng":"✓ Sẵn sàng")+'</button><button class="btn" id="bdLeave">Rời đội</button></div>':'<form class="bd-form" id="bdJoin"><label>Họ tên và lớp<input name="name" maxlength="40" value="'+esc(oldName)+'" required></label><label>Chọn đội<select name="team"><option value="0">🔵 Đội Xanh</option><option value="1">🔴 Đội Đỏ</option></select></label><button type="submit" class="btn primary">Vào đội</button></form>')+
          (s.host?'<button class="btn primary big" id="bdStart" '+([0,1].every(t=>s.players.filter(p=>p.team===t&&p.ready).length===s.size)?"":"disabled")+'>Bắt đầu trận</button>':'<p class="muted">Chủ phòng sẽ bắt đầu khi hai đội đủ người và sẵn sàng.</p>');
          const join=$(controls,"#bdJoin");if(join)join.onsubmit=e=>{e.preventDefault();send("join",{name:join.elements.namedItem("name").value,team:+join.elements.namedItem("team").value,...(args.vip?{vip:args.vip}:{})});};
          const ready=$(controls,"#bdReady");if(ready)ready.onclick=()=>send("ready",{ready:!me.ready});
          const leave=$(controls,"#bdLeave");if(leave)leave.onclick=()=>send("leave");
          const start=$(controls,"#bdStart");if(start)start.onclick=()=>send("start");
        }else if(s.status==="playing"){controls.innerHTML=me?'<p id="bdMine"></p>':'<p>Đang xem trực tiếp trận đấu.</p>';}
        else controls.innerHTML=(args.admin?'<a class="btn" href="#/doi/admin">📋 Danh sách trận ADMIN</a> ':"")+'<a class="btn primary" href="#/doi/new/'+esc(s.f+"-10-e")+'">Tạo trận mới</a> <a class="btn" href="#/f/'+esc(s.f)+'">Về bài học</a>';
      }
      if(s.status==="lobby"){
        const start=$(controls,"#bdStart");if(start)start.disabled=![0,1].every(t=>s.players.filter(p=>p.team===t&&p.ready).length===s.size);
      }
      if(s.status==="playing"&&me){const m=$(controls,"#bdMine");if(m)m.textContent=s.mode==="penalty"?"🔒 Kết quả cá nhân chỉ được công bố sau trận.":"Cá nhân: "+me.correct+" đúng · "+me.wrong+" sai · "+(me.streak?"🔥 Chuỗi "+me.streak+" đúng · ":"")+me.errors+"/3 lỗi trước khi bị phạt"+(me.last?" · Câu trước: "+(me.last.timeout?"Hết "+(s.questionMs||60000)/1000+" giây – tính sai":me.last.ok?"Đúng":"Sai"):"");}
      if(s.status==="finished"){
        const r=$(root,"#bdResults");if(!r.innerHTML)r.innerHTML=result(s)+'<p class="bd-history-status" id="bdSaved"></p>';
        const saved=$(root,"#bdSaved");
        if(s.mode==="penalty")penaltyReview(s);
        if(saved)saved.textContent=me?.historyEligible?(me.historySaved?"✓ Đã lưu kết quả vào tài khoản.":"Đang đồng bộ kết quả vào tài khoản…"):"";
      }
      paintQuestion(s);tick();
    }
    const tick=()=>{
      if(!alive()||!state)return;
      const c=$(root,"#bdClock"), now=Date.now()+skew,s=state;
      c.textContent=s.mode==="penalty"?(s.status==="playing"?(s.shoot.phase==="break"?"⏱ Chuyển lượt ":"⏱ Lượt này ")+fmt(s.shoot.deadline-now):s.status==="finished"?"TRẬN LUÂN LƯU ĐÃ KẾT THÚC":"⚽ "+s.size+" lượt mỗi đội"):s.status==="playing"?(s.autoTime?"⏱ Đã đấu "+fmt(now-s.start):"⏱ Trận "+fmt(s.end-now)):s.status==="finished"?"TRẬN ĐÃ KẾT THÚC":s.autoTime?"🏁 Đua về đích":"⏱ "+s.minutes+":00";
      if(s.me?.penaltyUntil>now&&s.status==="playing")c.textContent+=" · ⏸ Phạt "+fmt(s.me.penaltyUntil-now);
      const qclock=$(root,"#bdQuestionClock"),me=s.me;
      const running=s.status==="playing"&&me?.q!=null&&me.qDeadline>0&&(me.penaltyUntil||0)<=now;
      qclock.hidden=!running;
      if(!running)return;
      const deadline=s.autoTime&&s.mode!=="penalty"?me.qDeadline:Math.min(me.qDeadline,s.end),left=Math.max(0,deadline-now),k=String(me.q)+":"+me.qDeadline;
      if(k!==deadlineKey){deadlineKey=k;warnedAt=0;}
      $(root,"#bdQuestionTime").textContent=fmt(left);
      $(root,"#bdQuestionHint").textContent=left===0?"Hết giờ · đang cập nhật câu tiếp":left<=5000?"⚠ Chốt đáp án ngay!":left<=15000?"⚡ Còn rất ít thời gian":"Thời gian câu này";
      $(root,"#bdQuestionBar").style.width=(100*Math.min(1,left/(s.questionMs||60000)))+"%";
      qclock.classList.toggle("warning",left<=15000);qclock.classList.toggle("danger",left<=5000);
      // A brief original sound at the final warning, controlled by the existing mute button.
      const stage=left<=5000?2:left<=15000?1:0;
      if(stage>warnedAt&&left>0){warnedAt=stage;if(!muted)applause(audioCtx,1);}
      if(left<=0){
        const btn=$(root,"#bdSubmit");if(btn)btn.disabled=true;
        if(expiryPoll!==k&&!busy&&!pendingUser){expiryPoll=k;send("state");}
      }
    };
    await send("state");
    const timer=setInterval(()=>{if(!alive()){clearInterval(timer);clearStreak();if(audioCtx)audioCtx.close().catch(()=>{});return;}tick();if(!busy&&(!state||state.status!=="finished"||(state.me?.historyEligible&&!state.me.historySaved)))send("state");},1800);
    const clock=setInterval(()=>{if(!alive()){clearInterval(clock);return;}tick();},250);
  }
  async function history(el,vip){
    el.innerHTML='<h2>⚔️ Lịch sử đối kháng</h2><p>Đang tải lịch sử…</p>';
    try {const s=await http("history",{vip});if(!el.isConnected)return;
      el.innerHTML='<h2>⚔️ Lịch sử đối kháng</h2><div class="bd-stats"><div><strong>'+s.played+'</strong><span>Trận</span></div><div><strong>'+s.win+'</strong><span>Thắng</span></div><div><strong>'+s.loss+'</strong><span>Thua</span></div><div><strong>'+s.draw+'</strong><span>Hòa</span></div></div>'+
       (s.recent.length?'<h3>30 trận gần nhất</h3>'+s.recent.map(r=>'<div class="bd-history"><b>'+esc(r.title)+'</b><span>'+({win:"🏆 Thắng",loss:"Thua",draw:"Hòa"}[r.result])+'</span><small>'+new Date(r.at).toLocaleString("vi-VN")+' · '+r.correct+' đúng · '+r.wrong+' sai</small></div>').join(""):'<p>Em chưa có trận đấu nào được lưu.</p>');
    }catch(e){if(el.isConnected)el.innerHTML='<h2>⚔️ Lịch sử đối kháng</h2><p class="muted">'+esc(e.message)+'</p>';}
  }
  window.LHMBattle={open,history};
})();
