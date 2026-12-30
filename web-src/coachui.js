/* ---------- Coach tab: plan, eating, and the on-device model ---------- */
const CK={prof:'sm-coach',plan:'sm-plan'};
const CS={sub:'plan',wk:null,open:{},form:null,editing:false,ask:null,model:null,dl:null,q:''};
const GOALN={faster:'Run faster',longer:'Run longer',vo2:'Raise VO2 max'};
const GOALS_LONG={faster:'run faster',longer:'run longer',vo2:'raise your VO2 max'};
const TARGETN={'5k':'5 km','10k':'10 km',half:'Half marathon',marathon:'Marathon',none:'Just farther'};
const KINDN={easy:'Easy run',long:'Long run',tempo:'Tempo',intervals:'Intervals',medium:'Medium run',test:'Time trial',rw:'Run and walk'};
const coachActs=()=>uacts();
const cget=k=>{try{return JSON.parse(store.get(k)||'null')}catch(_){return null}};
const cset=(k,v)=>store.set(k,JSON.stringify(v));
function pz(sec){const p=sec*uf()/1000;return Math.floor(p/60)+':'+pad2(Math.round(p%60)===60?59:Math.round(p%60))}
function pzr(a){return a[0]===a[1]?pz(a[0])+' /'+uu():pz(a[0])+' to '+pz(a[1])+' /'+uu()}
function distT(km){return fd(km*1000,1)+' '+uu()}
function fillP(t,paces){return t.replace(/\{([EMTIR])\}/g,(_,k)=>pzr(paces[k]))}
function tstr(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+':'+pad2(m)+':'+pad2(s):m+':'+pad2(s)}
function dstr(ts){return new Date(ts).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}
function coachProf(){return cget(CK.prof)||null}
function coachPlan(){return cget(CK.plan)||null}

function factsText(P,plan,acts){
  const now=Date.now(),st=runnerStats(acts,now),out=[];
  out.push('Goal: '+(GOALS_LONG[P.goal]||'train')+(P.target&&P.target!=='none'?' ('+(TARGETN[P.target]||P.target)+')':'')+'.');
  if(plan){
    const wi=Math.min(planWeekIndex(plan,now),plan.N-1);
    if(wi>=0){
      const w=plan.weeks[wi],ws=weekStatus(plan,wi,acts,now);
      out.push('Plan: '+P.days+' days a week, week '+w.n+' of '+plan.N+'.');
      out.push('This week: '+w.sessions.map(s=>DAYN[s.d]+' '+(KINDN[s.k]||s.k).toLowerCase()+' '+distT(s.km)).join(', ')+'.');
      if(ws)out.push('Done this week: '+ws.done+' sessions, '+distT(ws.actual)+' of '+distT(w.km)+'.');
    }
  }
  if(st.n)out.push('Last 4 weeks: '+distT(st.avg4)+' a week on average, longest run '+distT(st.longest)+'.');
  else out.push('No recent runs on record.');
  if(plan&&plan.vdot)out.push('Running fitness score '+Math.round(plan.vdot)+'. Easy pace '+pzr(plan.paces.E)+'.');
  return out.join(' ');
}

/* ---------- plan building and weekly adaptation ---------- */
function makePlan(P){
  const acts=coachActs(),st=runnerStats(acts,Date.now());
  const plan=buildPlan(P,st,{now:Date.now()});
  plan.easyWeeks={};plan.shift=0;plan.log=[];plan.adaptedTo=planWeekIndex(plan,Date.now());
  cset(CK.plan,plan);CS.wk=null;
  return plan;
}
function rebuildFrom(plan,P,wi,firstKm,st){
  const part=buildPlan(P,st,{now:Date.now(),fromWeek:wi,firstKm,startTs:plan.startTs,easyWeeks:plan.easyWeeks,prevLong:st.longest});
  for(let i=wi;i<plan.N&&i<part.weeks.length;i++)if(part.weeks[i])plan.weeks[i]=part.weeks[i];
}
function adaptPlan(plan,P){
  const acts=coachActs(),now=Date.now(),wi=planWeekIndex(plan,now);
  if(wi<1||wi>=plan.N||plan.adaptedTo>=wi)return false;
  const prev=weekStatus(plan,wi-1,acts,now),st=runnerStats(acts,now);
  plan.adaptedTo=wi;
  if(!prev||prev.due===0){cset(CK.plan,plan);return false}
  const msgBase='Week '+(wi)+': ';
  if(plan.tier==='new'){
    if(prev.done<=prev.due/2&&prev.due>=2){
      plan.shift=(plan.shift||0)+1;
      for(let j=wi;j<plan.N;j++){const ss=newRunnerWeek(Math.max(1,j+1-plan.shift),P.days||3);plan.weeks[j]={n:j+1,km:+ss.reduce((a,s)=>a+s.km,0).toFixed(1),step:false,sessions:ss}}
      plan.log.unshift({ts:now,msg:msgBase+'you did '+prev.done+' of '+prev.due+' sessions, so this week repeats last week before moving on.'});
    }else plan.log.unshift({ts:now,msg:msgBase+'you did '+prev.done+' of '+prev.due+' sessions. On track.'});
  }else{
    const planned=prev.planned,actual=prev.actual;
    if(actual<planned*.6){
      const base=Math.max(8,Math.min(planned,Math.max(actual,st.avg4)));
      rebuildFrom(plan,P,wi,base,st);
      plan.log.unshift({ts:now,msg:msgBase+'you ran '+distT(actual)+' of the planned '+distT(planned)+', so the plan restarts from '+distT(base)+' this week.'});
    }else if(actual>planned*1.25){
      plan.log.unshift({ts:now,msg:msgBase+'you ran '+distT(actual)+', more than the planned '+distT(planned)+'. The plan holds its load so you stay fresh.'});
    }else plan.log.unshift({ts:now,msg:msgBase+'you ran '+distT(actual)+' of '+distT(planned)+'. On track.'});
  }
  plan.log=plan.log.slice(0,6);cset(CK.plan,plan);return true;
}

/* ---------- rendering ---------- */
const COACHSUBS=[['plan','Plan'],['eat','Eat'],['ask','Ask']];
function renderCoach(){
  const P=coachProf(),plan=coachPlan(),b=$('coachBody');
  const tabs=$('coachTabs');tabs.innerHTML='';
  if(!P||!plan||CS.editing){
    $('coachTag').textContent='A training plan built from your own runs.';
    tabs.hidden=true;b.innerHTML=setupHtml(P);return;
  }
  tabs.hidden=false;
  $('coachTag').textContent=GOALN[P.goal]+(P.target&&P.target!=='none'?' · '+TARGETN[P.target]:'')+' · '+P.days+' days a week';
  COACHSUBS.forEach(([k,l])=>tabs.appendChild(chip(l,k===CS.sub,()=>{CS.sub=k;renderCoach();stagger([...$('coachBody').children])})));
  if(CS.sub==='plan'){adaptPlan(plan,P);b.innerHTML=planHtml(P,coachPlan())}
  else if(CS.sub==='eat')b.innerHTML=eatHtml(P,plan);
  else{b.innerHTML=askHtml(P,plan);paintAsk()}
}
function chips(label,key,opts,val){
  return '<div class="field"><span class="lbl">'+label+'</span><div class="chips" role="group" aria-label="'+label+'">'+opts.map(o=>'<button type="button" class="chip" data-cf="'+key+'" data-v="'+o[0]+'" aria-pressed="'+(String(val)===String(o[0]))+'">'+o[1]+'</button>').join('')+'</div></div>';
}
function numField(label,key,val,ph,unit){
  return '<label class="field"><span class="lbl">'+label+(unit?' ('+unit+')':'')+'</span><input class="num" inputmode="decimal" data-cn="'+key+'" value="'+(val>0?val:'')+'" placeholder="'+ph+'" autocomplete="off"></label>';
}
function setupHtml(P0){
  const F=CS.form||(CS.form=Object.assign({goal:'faster',target:'10k',days:4,weeks:8,diet:'maintain',pal:'mixed',eats:'any'},P0||{}));
  const tg=F.goal==='faster'?[['5k','5 km'],['10k','10 km']]:F.goal==='longer'?[['5k','5 km'],['10k','10 km'],['half','Half marathon'],['marathon','Marathon'],['none','Just farther']]:null;
  if(tg&&!tg.some(t=>t[0]===F.target))F.target=tg[0][0];
  let h='<section class="card flat field"><h3>Set your goal</h3><p class="note">The plan uses your last weeks of running to decide where you start, then builds from there with standard training rules.</p></section>';
  h+=chips('What do you want?','goal',[['faster','Run faster'],['longer','Run longer'],['vo2','Raise VO2 max']],F.goal);
  if(tg)h+=chips(F.goal==='faster'?'Race distance':'Aiming at','target',tg,F.target);
  h+=chips('Days a week you can run','days',[[3,'3'],[4,'4'],[5,'5'],[6,'6']],F.days);
  h+=chips('Plan length','weeks',[[4,'4 weeks'],[8,'8 weeks'],[12,'12 weeks']],F.weeks);
  h+='<section class="card flat field"><h3>For the eating plan</h3><p class="note">Optional. Needed for calorie and nutrient targets. It stays on this phone.</p></section>';
  h+=chips('Sex used for the calorie formula','sex',[['m','Male'],['f','Female']],F.sex||'');
  h+='<div class="row2">'+numField('Age','age',F.age,'Years')+numField('Weight','kg',F.kg,'For example 68','kg')+'</div>'+numField('Height','cm',F.cm,'For example 172','cm');
  h+=chips('Daily life outside training','pal',[['desk','Mostly sitting'],['mixed','Mixed'],['feet','On my feet']],F.pal);
  h+=chips('Eating style','eats',[['any','Anything'],['veg','Vegetarian'],['vegan','Vegan']],F.eats);
  h+=chips('Weight goal','diet',[['maintain','Stay the same'],['lose','Lose slowly'],['gain','Gain slowly']],F.diet);
  h+='<button class="btn big" type="button" data-ca="save">'+(coachPlan()?'Save and rebuild plan':'Build my plan')+'</button>';
  if(coachPlan())h+='<button class="link" type="button" data-ca="cancel">Cancel</button>';
  h+='<p class="note">General fitness guidance, not medical advice. If you have a health condition, are pregnant, or have had pain or dizziness when exercising, talk to a doctor before you start.</p>';
  return h;
}
const STATEI={done:'Done',missed:'Missed',today:'Today',next:'',pre:''};
function planHtml(P,plan){
  const now=Date.now(),acts=coachActs(),cur=planWeekIndex(plan,now);
  const wi=CS.wk!=null?Math.max(0,Math.min(plan.N-1,CS.wk)):Math.max(0,Math.min(plan.N-1,cur));
  const w=plan.weeks[wi],ws=weekStatus(plan,wi,acts,now),st=runnerStats(acts,now);
  let h='';
  if(cur>=plan.N)h+='<section class="card"><h3>Plan finished</h3><p class="note">You reached the end of the plan. Rebuild it to carry on from your latest runs.</p><button class="btn big" type="button" data-ca="rebuild">Build the next plan</button></section>';
  if(cur<0)h+='<p class="note">This plan starts on '+dstr(plan.startTs)+'.</p>';
  /* fitness */
  h+='<section class="card flat"><h3>Your running fitness</h3>';
  if(plan.vdot&&!plan.vdotGuess){
    const v=plan.vdot;
    h+='<p class="big-n" style="font-size:44px">'+Math.round(v)+'<span class="unit"> VDOT</span></p><p class="note">Estimated from your recent runs, not a lab test. It suggests about <b>'+tstr(predictSec(v,5000))+'</b> for 5 km, <b>'+tstr(predictSec(v,10000))+'</b> for 10 km and <b>'+tstr(predictSec(v,21097.5))+'</b> for a half marathon on a good day.</p>'+(plan.vdFrom?'<p class="note">Based on your '+distT(plan.vdFrom.dist/1000)+' run on '+dstr(plan.vdFrom.ts)+' in '+tstr(plan.vdFrom.time)+'. If that run looks wrong, rebuild after a fresh effort.</p>':'');
  }else h+='<p class="note">There is no recent hard run of 3 km or more, so the paces below are a cautious guess. Run one 3 to 5 km effort and rebuild the plan to sharpen them.</p>';
  h+='<div class="pz"><span>Easy</span><b>'+pzr(plan.paces.E)+'</b><span>Tempo</span><b>'+pzr(plan.paces.T)+'</b><span>Hard intervals</span><b>'+pzr(plan.paces.I)+'</b></div></section>';
  /* week header */
  h+='<section class="card flat"><div class="wkhead"><button class="chip" type="button" data-ca="wkprev" aria-label="Previous week"'+(wi===0?' disabled':'')+'>‹</button><div><h3>Week '+w.n+' of '+plan.N+(wi===cur?' · this week':'')+'</h3><p class="note">'+dstr(ws.mon)+' to '+dstr(addDays(ws.mon,6))+(w.step?' · lighter week':'')+(w.easy?' · easy week':'')+'</p></div><button class="chip" type="button" data-ca="wknext" aria-label="Next week"'+(wi>=plan.N-1?' disabled':'')+'>›</button></div>';
  h+='<div class="prog" style="margin:12px 0 6px"><i style="width:'+Math.min(100,ws.actual/Math.max(1,w.km)*100).toFixed(1)+'%"></i></div><p class="note">'+distT(ws.actual)+' run of '+distT(w.km)+' planned'+(ws.due?' · '+ws.done+' of '+ws.due+' sessions done':'')+'</p>';
  h+='<div class="sess">';
  ws.res.forEach((r,j)=>{
    const s=r.s,key=wi+'-'+j,open=CS.open[key];
    h+='<div class="srow '+r.state+'"><button type="button" class="shead" data-ca="open" data-k="'+key+'" aria-expanded="'+(!!open)+'"><span class="sd">'+DAYN[s.d]+'<small>'+new Date(r.dt).getDate()+'</small></span><span class="st"><b>'+esc(s.title)+'</b><small>'+(KINDN[s.k]===s.title?'':esc(KINDN[s.k]||s.k)+' · ')+distT(s.km)+' · about '+s.dur+' min</small></span><span class="ss">'+STATEI[r.state]+'</span></button>';
    if(open)h+='<div class="sbody">'+s.det.map(t=>'<p>'+esc(fillP(t,plan.paces))+'</p>').join('')+'<p class="muted">'+esc(s.why)+'</p></div>';
    h+='</div>';
  });
  h+='</div>';
  if(wi===cur&&cur<plan.N)h+='<button class="link" type="button" data-ca="easywk">'+(w.easy?'Undo easy week':'Feeling worn out? Make this week easy')+'</button>';
  if(plan.notes&&plan.notes.length)h+=plan.notes.map(n=>'<p class="note">'+esc(n)+'</p>').join('');
  h+='</section>';
  /* overview */
  const mx=Math.max.apply(null,plan.weeks.map(x=>x.km));
  h+='<section class="card flat"><h3>The whole plan</h3><div class="ovw" role="img" aria-label="Weekly distance for each plan week">'+plan.weeks.map((x,i)=>'<button type="button" data-ca="wk" data-i="'+i+'" class="'+(i===wi?'sel ':'')+(i===cur?'now ':'')+(x.step?'step':'')+'" aria-label="Week '+x.n+', '+distT(x.km)+'"><i style="height:'+Math.max(8,x.km/mx*100).toFixed(0)+'%"></i><small>'+x.n+'</small></button>').join('')+'</div><p class="note">Every fourth week is lighter so your body can absorb the training.</p></section>';
  /* how you work */
  h+='<section class="card flat"><h3>What the plan sees</h3><p class="note">'+(st.n?'Last 4 weeks: '+distT(st.avg4)+' a week on average over about '+num(st.runs4,1)+' runs a week. Longest run '+distT(st.longest)+'.':'No runs found yet. Record a run or load your Strava export and the plan adapts to it.')+'</p>';
  if(plan.log&&plan.log.length)h+=plan.log.slice(0,3).map(l=>'<p class="note">'+esc(l.msg)+'</p>').join('');
  h+='</section>';
  h+='<div class="row2"><button class="btn ghost" type="button" data-ca="rebuild">Rebuild from my runs</button><button class="btn ghost" type="button" data-ca="edit">Change goal</button></div>';
  h+='<p class="note">Plans follow common training guidelines. They are not medical advice. Stop and see a doctor for sharp or lasting pain, chest pain, or dizziness.</p>';
  return h;
}

function todaySession(plan){
  const now=Date.now(),wi=planWeekIndex(plan,now);
  if(wi<0||wi>=plan.N)return null;
  const mon=addDays(plan.startTs,7*wi),d=Math.round((mondayOf(now)===mon?(new Date(now).setHours(0,0,0,0)-mon)/DAYMS:0));
  return plan.weeks[wi].sessions.find(s=>s.d===d)||null;
}
function eatHtml(P,plan){
  if(!dietReady(P))return '<section class="card flat field"><h3>Eating plan</h3><p class="note">Add your sex, age, weight and height to get calorie and nutrient targets. Calorie targets are for adults.</p><button class="btn big" type="button" data-ca="edit">Add my details</button></section>';
  const now=Date.now(),wi=planWeekIndex(plan,now),s=todaySession(plan),kind=s?KIND[s.k]||'easy':'rest',km=s?s.km:0;
  const d=dietDay(P,kind,km),fu=fuelFor(P,s),foods=FOODS[P.eats]||FOODS.any;
  const lbl={rest:'Rest day',easy:'Easy day',quality:'Hard session day',long:'Long run day'}[kind];
  let h='<section class="card flat"><h3>Today · '+lbl+'</h3><p class="big-n" style="font-size:48px">'+num(d.kcal)+'<span class="unit"> kcal</span></p>';
  h+='<div class="macros"><div><b>'+d.p+' g</b><span>Protein</span></div><div><b>'+d.c+' g</b><span>Carbs</span></div><div><b>'+d.f+' g</b><span>Fat</span></div></div>';
  h+='<p class="note">'+(s?'Includes about '+num(d.train)+' kcal for '+distT(km)+' of running. ':'')+'Carbs are '+num(d.c/P.kg,1)+' g per kg of body weight, set by how hard the day is.'+(d.adj<0?' A small cut of '+Math.abs(d.adj)+' kcal is applied because today is light.':'')+(P.diet==='lose'&&d.goal!=='lose'?' Your weight is already low for your height, so no cut is applied.':'')+'</p></section>';
  if(fu&&s)h+='<section class="card flat"><h3>Around today\'s run</h3><div class="fuel"><span>Before</span><p>'+esc(fu.before)+'</p><span>During</span><p>'+esc(fu.during)+'</p><span>After</span><p>'+esc(fu.after)+'</p><span>Fluid</span><p>'+esc(fu.fluid)+'</p></div></section>';
  h+='<section class="card flat"><h3>Easy foods to build meals from</h3><p class="note"><b>Carbs:</b> '+foods.carb.join(', ')+'.</p><p class="note"><b>Protein:</b> '+foods.prot.join(', ')+'.</p></section>';
  /* week table */
  const w=plan.weeks[Math.max(0,Math.min(plan.N-1,wi))];
  let rows='',tot=0,totM=0;
  for(let dd=0;dd<7;dd++){
    const ss=w.sessions.find(x=>x.d===dd),k=ss?KIND[ss.k]||'easy':'rest',x=dietDay(P,k,ss?ss.km:0),m=dietDay(Object.assign({},P,{diet:'maintain'}),k,ss?ss.km:0);
    tot+=x.kcal;totM+=m.kcal;
    rows+='<tr><td>'+DAYN[dd]+'</td><td>'+(ss?esc(KINDN[ss.k]||ss.k)+' '+distT(ss.km):'Rest')+'</td><td>'+num(x.kcal)+'</td><td>'+x.c+' g</td></tr>';
  }
  const kgw=(totM-tot)/7700;
  h+='<section class="card flat"><h3>This week</h3><div class="tbl"><table><thead><tr><th>Day</th><th>Run</th><th>kcal</th><th>Carbs</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  if(P.diet==='lose'&&kgw>0.02)h+='<p class="note">At these targets you would lose about '+num(kgw,2)+' kg a week if the numbers are right. Keep it under 0.5 kg a week. Hard and long days are never cut, so training stays fuelled.</p>';
  if(P.diet==='gain')h+='<p class="note">A small surplus on top of training. Aim for slow gain, about 0.25 kg a week.</p>';
  h+='</section>';
  h+='<p class="note">These are estimates from standard formulas, so treat them as a starting point and adjust to your energy, sleep and weight trend over a few weeks. Persistent tiredness, illness, injuries or missed periods can mean you are eating too little: see a doctor or dietitian. Not for pregnancy, medical diets or anyone with a history of disordered eating.</p>';
  h+='<button class="link" type="button" data-ca="edit">Change my details</button>';
  return h;
}

/* ---------- Ask: the on-device model ---------- */
function modelState(){
  try{if(AND&&AND.coachState)return JSON.parse(AND.coachState())}catch(_){}
  return null;
}
const SUGG=['How do I raise my VO2 max?','What should I eat before a long run?','Why do my legs feel heavy?','How do I stop getting side stitches?'];
const MODELS_UI=[
  {id:'low',tier:'Basic',name:'SmolLM2 360M',size:'271 MB',mb:271,fit:'Budget and older phones. About 4 GB of RAM is enough.',note:'Fastest and lightest. Short, plain answers that can miss detail.',pre:''},
  {id:'mid',tier:'Balanced',name:'Qwen3 0.6B',size:'484 MB',mb:484,fit:'Mid-range phones with 6 GB of RAM or more.',note:'Follows instructions better and explains more clearly. Replies take longer.',pre:'<think>\n\n</think>\n\n'},
  {id:'high',tier:'Smartest',name:'Qwen3 1.7B',size:'1.3 GB',mb:1280,fit:'High-end phones with 8 GB of RAM or more.',note:'The best answers of the three. Slowest to reply, and uses the most battery and memory.',pre:'<think>\n\n</think>\n\n'}
];
const MKEY='sm-coach-model';
function recModel(m){const r=m&&m.ramMb||0;return r>=7000?'high':r>=5000?'mid':'low'}
function activeModel(m){
  if(!m||!m.models)return null;
  let want='';try{want=store.get(MKEY)||''}catch(_){}
  const order=[want,recModel(m),'high','mid','low'];
  for(const id of order)if(id&&m.models[id]&&m.models[id].installed)return MODELS_UI.find(x=>x.id===id);
  return null;
}
function cleanAns(t){return String(t||'').replace(/<think>[\s\S]*?<\/think>/g,'').replace(/<think>[\s\S]*$/,'').replace(/<\|im_end\|>[\s\S]*$/,'').trim()}
function modelRow(m,x,act){
  const st=m.models[x.id]||{},dl=m.downloading===x.id,rec=recModel(m)===x.id,busy=!!m.downloading&&!dl;
  const pct=dl&&CS.dl&&CS.dl.id===x.id&&CS.dl.total?Math.round(CS.dl.done/CS.dl.total*100):(st.part>0?Math.round(st.part/(x.mb*1e6)*100):0);
  let h='<div class="mrow'+(act&&act.id===x.id?' on':'')+'"><div class="mt"><b>'+x.tier+' · '+x.name+'</b>'+(rec?'<span class="tag2">Recommended for this phone</span>':'')+'<small>'+x.size+' · '+x.fit+'</small><small>'+x.note+'</small></div><div class="ma">';
  if(dl)h+='<button class="btn ghost" type="button" data-ca="dlstop">Pause</button>';
  else if(st.installed)h+=(act&&act.id===x.id?'<span class="inuse">In use</span>':'<button class="btn" type="button" data-ca="use" data-id="'+x.id+'">Use</button>')+'<button class="link danger" type="button" data-ca="dldel" data-id="'+x.id+'">Remove</button>';
  else h+='<button class="btn'+(rec?'':' ghost')+'" type="button" data-ca="dlstart" data-id="'+x.id+'"'+(busy?' disabled':'')+'>'+(st.part>0?'Resume '+pct+'%':'Download')+'</button>';
  h+='</div>';
  if(dl)h+='<div class="mp"><div class="prog"><i id="dlbar" style="width:'+pct+'%"></i></div><p class="note" id="dltxt">Downloading… '+pct+'%</p></div>';
  return h+'</div>';
}
function askHtml(P,plan){
  const m=CS.model=modelState();
  let h='';
  if(!m||!m.models){h+='<section class="card flat"><h3>Ask the coach</h3><p class="note">The on-device coach runs in the Android app.</p></section>';return h}
  if(!m.cpu){h+='<section class="card flat"><h3>Ask the coach</h3><p class="note">This phone cannot run the coach model. It needs a 64-bit ARM phone from the last several years. Your plan and eating targets still work.</p></section>';return h}
  const act=activeModel(m),gb=m.ramMb?Math.ceil(m.ramMb/1024):0;
  h+='<section class="card flat"><h3>Coach model</h3><p class="note">The model answers questions on your phone with no account. Bigger models answer better but need more memory and take longer. Download one once, on Wi-Fi if you can. Even the biggest is far smaller than the AI in chat apps, so expect short, simple answers. The plan and eating targets do not need a model.'+(gb?' This phone has about '+gb+' GB of RAM.':'')+'</p><div class="mlist">'+MODELS_UI.map(x=>modelRow(m,x,act)).join('')+'</div>';
  if(CS.dl&&CS.dl.err)h+='<p class="note">'+esc(CS.dl.err)+'</p>';
  h+='</section>';
  if(!act)return h;
  h+='<section class="card flat field"><h3>Ask the coach</h3><p class="note">It reads short notes on training and nutrition. It can be wrong. Treat it as a pointer, and see a coach or doctor for anything serious.</p>';
  h+='<div class="chips scroll" role="group" aria-label="Examples">'+SUGG.map(q=>'<button type="button" class="chip" data-ca="sugg" data-q="'+esc(q)+'">'+esc(q)+'</button>').join('')+'</div>';
  h+='<label class="lbl" for="askQ">Your question</label><textarea id="askQ" class="num" rows="2" maxlength="240" placeholder="Ask about your plan, pace, food or recovery">'+esc(CS.q)+'</textarea>';
  h+='<div class="row2"><button class="btn" type="button" data-ca="ask" id="askGo">Ask</button><button class="btn ghost" type="button" data-ca="week">Summarise my week</button></div></section>';
  h+='<section class="card flat" id="askOutWrap" hidden><p class="lbl" id="askQ1"></p><p class="ans" id="askOut" aria-live="polite"></p><p class="note" id="askSrc"></p><p class="note" id="askWarn"></p><button class="link" type="button" data-ca="askstop" id="askStop" hidden>Stop</button></section>';
  return h;
}
function paintAsk(){
  const a=CS.ask;if(!a)return;
  const w=$('askOutWrap');if(!w)return;
  w.hidden=false;$('askQ1').textContent=a.label||a.q;$('askOut').textContent=cleanAns(a.a)||(a.busy?(a.loading?'Loading the model…':'Thinking…'):'');
  $('askSrc').textContent=a.src&&a.src.length?'Based on: '+a.src.join(' · '):'';
  $('askWarn').textContent=a.warn||'';
  $('askStop').hidden=!a.busy;const g=$('askGo');if(g)g.disabled=!!a.busy;
}
const RED=/\b(chest pain|can'?t breathe|cannot breathe|faint|passed out|blood|heart attack|suicid|kill myself|self.?harm)\b/i;
const SYS='You are the coach inside a running app. Answer in 2 to 5 short plain sentences. Use only the NOTES and RUNNER FACTS below. Do not invent numbers, paces or medical claims. If the notes do not answer the question, say you are not sure and suggest asking a coach or doctor. If the runner describes sharp pain, illness, dizziness or chest symptoms, tell them to stop and see a doctor.';
function runAsk(q,kind){
  const P=coachProf(),plan=coachPlan(),acts=coachActs();
  if(CS.ask&&CS.ask.busy)return;
  q=String(q||'').trim();
  if(kind!=='week'&&q.length<3){toast('Type a question first.');return}
  if(RED.test(q)){CS.ask={q,label:q,a:'That sounds like something to check with a doctor. If it is urgent, stop exercising and call your local emergency number. The coach cannot help with this.',src:[],busy:false};paintAsk();return}
  const mst=modelState(),am=activeModel(mst);
  if(!am){toast('Download a coach model first.');return}
  const facts=factsText(P,plan,acts);
  let notes=[],label=q,user;
  if(kind==='week'){
    label='Summarise my week';
    user='RUNNER FACTS:\n'+facts+'\n\nWrite 3 short, encouraging sentences about this week for the runner. Use only the facts above. Do not add any numbers that are not in the facts.';
  }else{
    notes=kbSearch(q,3);
    if(!notes.length){CS.ask={q,label:q,a:'I do not have notes on that. Try asking about pace, intervals, long runs, recovery, injuries, fuelling or hydration, or ask a coach or doctor.',src:[],busy:false};paintAsk();return}
    user='NOTES:\n'+notes.map((n,i)=>'['+(i+1)+'] '+n.title+'. '+n.text).join('\n')+'\n\nRUNNER FACTS:\n'+facts+'\n\nQUESTION: '+q;
  }
  CS.ask={q,label,a:'',src:notes.map(n=>n.title),busy:true,loading:false,facts:facts+' '+notes.map(n=>n.text).join(' ')+' '+q,kind,tries:1,sys:SYS,user,nn:notes,mid:am.id,pre:am.pre};
  CS.q='';const t=$('askQ');if(t)t.value='';
  paintAsk();
  AND.coachAsk(am.id,chatML(SYS,user,am.pre),kind==='week'?140:220,0.3);
}
window.onCoachLoading=function(){if(CS.ask){CS.ask.loading=true;paintAsk()}};
window.onCoachToken=function(s){const a=CS.ask;if(!a||!a.busy)return;a.loading=false;a.a+=s;paintAsk()};
window.onCoachDone=function(rc){
  const a=CS.ask;if(!a)return;
  if(rc===-2&&a.nn&&a.nn.length>1&&a.tries<2){
    a.tries++;a.nn=a.nn.slice(0,1);a.a='';a.src=a.nn.map(n=>n.title);
    const user='NOTES:\n[1] '+a.nn[0].title+'. '+a.nn[0].text+'\n\nQUESTION: '+a.q;
    paintAsk();AND.coachAsk(a.mid,chatML(a.sys,user,a.pre),160,0.3);return;
  }
  a.busy=false;a.loading=false;
  if(rc===-3){a.a='The model could not load. Remove it and download it again.'}
  else if(rc<0&&!a.a){a.a=rc===-9?'The coach is still answering. Wait a moment.':'Something went wrong while answering. Try again.'}
  else{
    a.a=cleanAns(a.a);
    if(!a.a)a.a='I could not come up with an answer. Try rephrasing the question.';
    const bad=numbersOk(a.a,a.facts||'');
    if(a.kind==='week'&&bad.length){a.a=weekTemplate()}
    else if(bad.length)a.warn='Some numbers in this answer ('+[...new Set(bad)].slice(0,3).join(', ')+') are not in the coach\'s notes. Double-check them.';
  }
  paintAsk();
};
function weekTemplate(){
  const P=coachProf(),plan=coachPlan();if(!plan)return '';
  const now=Date.now(),wi=Math.min(planWeekIndex(plan,now),plan.N-1);if(wi<0)return 'Your plan has not started yet.';
  const w=plan.weeks[wi],ws=weekStatus(plan,wi,coachActs(),now);
  return 'Week '+w.n+' of '+plan.N+': you have run '+distT(ws.actual)+' of the planned '+distT(w.km)+(ws.due?' and finished '+ws.done+' of '+ws.due+' sessions so far. ':'. ')+(ws.done>=ws.due?'You are on track, so keep the easy days easy.':'Some sessions slipped, which is fine. Do not squeeze them in. Carry on with what is next.');
}
window.onCoachProgress=function(done,total){CS.dl={id:(CS.dlId||''),done,total};const bar=$('dlbar');if(bar){const p=Math.round(done/total*100);bar.style.width=p+'%';const t=$('dltxt');if(t)t.textContent='Downloading… '+p+'% ('+Math.round(done/1e6)+' of '+Math.round(total/1e6)+' MB)'}};
window.onCoachDownload=function(ok,err,id){CS.dl=ok?null:{err};if(ok){try{store.set(MKEY,id)}catch(_){}toast('Coach model ready.')}if(TAB==='coach'&&CS.sub==='ask')renderCoach()};
window.onCoachDeleted=function(){CS.ask=null;CS.dl=null;toast('Model removed.');if(TAB==='coach'&&CS.sub==='ask')renderCoach()};

/* ---------- clicks and inputs ---------- */
function coachClick(e){
  const cf=e.target.closest('[data-cf]');
  if(cf){const F=CS.form||(CS.form={});let v=cf.dataset.v;if(['days','weeks'].includes(cf.dataset.cf))v=+v;F[cf.dataset.cf]=v;$('coachBody').innerHTML=setupHtml(coachProf());return}
  const c=e.target.closest('[data-ca]');if(!c)return;
  const a=c.dataset.ca,P=coachProf(),plan=coachPlan();
  if(a==='save'){
    const F=CS.form||{};
    if(F.age&&F.age<18){toast('Calorie targets are for adults. Your plan is still built.');F.kg=0;F.cm=0}
    const prof=Object.assign({},F);if(prof.goal==='vo2')prof.target='none';cset(CK.prof,prof);CS.editing=false;CS.sub='plan';makePlan(prof);toast('Plan ready.');renderCoach();window.scrollTo(0,0);return;
  }
  if(a==='cancel'){CS.editing=false;renderCoach();return}
  if(a==='edit'){CS.form=Object.assign({},P);CS.editing=true;renderCoach();window.scrollTo(0,0);return}
  if(a==='rebuild'){makePlan(P);toast('Plan rebuilt from your latest runs.');renderCoach();window.scrollTo(0,0);return}
  if(a==='wkprev'||a==='wknext'||a==='wk'){
    const cur=Math.max(0,Math.min(plan.N-1,planWeekIndex(plan,Date.now())));
    const wi=CS.wk!=null?CS.wk:cur;CS.wk=a==='wk'?+c.dataset.i:a==='wkprev'?wi-1:wi+1;renderCoach();return;
  }
  if(a==='open'){CS.open[c.dataset.k]=!CS.open[c.dataset.k];renderCoach();return}
  if(a==='easywk'){
    const wi=planWeekIndex(plan,Date.now());plan.easyWeeks=plan.easyWeeks||{};
    if(plan.easyWeeks[wi])delete plan.easyWeeks[wi];else plan.easyWeeks[wi]=true;
    const st=runnerStats(coachActs(),Date.now()),w=plan.weeks[wi];
    if(plan.tier==='new'){
      const ss=newRunnerWeek(Math.max(1,wi+1-(plan.shift||0)),P.days||3);
      if(plan.easyWeeks[wi])ss.forEach(s=>{s.km=+(s.km*.7).toFixed(1);s.dur=Math.round(s.dur*.7)});
      plan.weeks[wi]={n:wi+1,km:+ss.reduce((x,y)=>x+y.km,0).toFixed(1),step:false,easy:!!plan.easyWeeks[wi],sessions:ss};
    }else rebuildFrom(plan,P,wi,w.easy||plan.easyWeeks[wi]?Math.max(8,w.km/(w.easy?.7:1)):w.km,st);
    cset(CK.plan,plan);toast(plan.easyWeeks[wi]?'This week is now easy.':'Easy week removed.');renderCoach();return;
  }
  if(a==='dlstart'){CS.dlId=c.dataset.id;CS.dl={id:c.dataset.id,done:0,total:0};AND.coachDownload(c.dataset.id);setTimeout(renderCoach,250);return}
  if(a==='use'){try{store.set(MKEY,c.dataset.id)}catch(_){}CS.ask=null;renderCoach();return}
  if(a==='dlstop'){AND.coachCancel();return}
  if(a==='dldel'){AND.coachDelete(c.dataset.id);return}
  if(a==='sugg'){const t=$('askQ');if(t)t.value=c.dataset.q;CS.q=c.dataset.q;runAsk(c.dataset.q);return}
  if(a==='ask'){const t=$('askQ');runAsk(t?t.value:CS.q);return}
  if(a==='week'){runAsk('','week');return}
  if(a==='askstop'){AND.coachStop();return}
}
function coachInput(e){
  const t=e.target;
  if(t.dataset&&t.dataset.cn){CS.form=CS.form||{};CS.form[t.dataset.cn]=parseFloat(String(t.value).replace(',','.'))||0}
  if(t.id==='askQ')CS.q=t.value;
}
function leaveCoach(){}
