/* ---------- Coach engine: paces, plans, diet and note search. Pure functions, no DOM. ---------- */
/* Distances in this file are kilometres, times are seconds, paces are seconds per kilometre. */

/* Daniels and Gilbert oxygen-cost formulas. VDOT is a running-fitness score, not a lab VO2 max. */
const VO2c=v=>-4.60+0.182258*v+0.000104*v*v;
const PCTMAX=t=>0.8+0.1894393*Math.exp(-0.012778*t)+0.2989558*Math.exp(-0.1932605*t);
function vdotOf(distM,sec){const t=sec/60;return VO2c(distM/t)/PCTMAX(t)}
function paceAt(vdot,f){
  const need=4.60+f*vdot;
  const v=(-0.182258+Math.sqrt(0.182258*0.182258+4*0.000104*need))/(2*0.000104);
  return 60000/v;
}
function predictSec(vdot,distM){
  let lo=distM/8,hi=distM/1.2;
  for(let i=0;i<60;i++){const mid=(lo+hi)/2;if(vdotOf(distM,mid)>vdot)lo=mid;else hi=mid}
  return (lo+hi)/2;
}
const r5=x=>Math.round(x/5)*5;
function pacesFor(vdot){
  return {
    E:[r5(paceAt(vdot,.59)),r5(paceAt(vdot,.70))],
    M:[r5(paceAt(vdot,.80)),r5(paceAt(vdot,.80))],
    T:[r5(paceAt(vdot,.88)),r5(paceAt(vdot,.88))],
    I:[r5(paceAt(vdot,.98)),r5(paceAt(vdot,.98))],
    R:[r5(paceAt(vdot,1.05)),r5(paceAt(vdot,1.05))]
  };
}

/* ---------- reading the runner's history ---------- */
const DAYMS=864e5;
function mondayOf(ts){const d=new Date(ts);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()}
function addDays(ts,n){const d=new Date(ts);d.setDate(d.getDate()+n);return d.getTime()}
function dayKey(ts){const d=new Date(ts);return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()}
const okRun=a=>/run/i.test(a.type||'')&&a.dist>=800&&a.time>0&&a.time/a.dist*1000>=150&&a.time/a.dist*1000<=900;

function runnerStats(acts,now){
  const runs=acts.filter(okRun),m0=mondayOf(now),wk=[0,0,0,0,0,0],cnt=[0,0,0,0,0,0];
  let longest=0,last=0,vd=null,vdFrom=null;const cand=[];
  runs.forEach(a=>{
    if(a.ts>last)last=a.ts;
    const back=Math.floor((m0-mondayOf(a.ts))/(7*DAYMS));
    if(back>=1&&back<=6){wk[back-1]+=a.dist/1000;cnt[back-1]++;if(a.dist/1000>longest)longest=a.dist/1000}
    if(now-a.ts<=84*DAYMS&&a.dist>=3000){
      const v=vdotOf(a.dist,a.time);
      if(v>=20&&v<=80)cand.push([v,a]);
    }
  });
  cand.sort((x,y)=>y[0]-x[0]);
  /* A lone far-faster run is more likely a GPS error than real fitness, so skip it. */
  let ci=0;if(cand.length>=3&&cand[0][0]>cand[1][0]*1.1)ci=1;
  if(cand.length){vd=cand[ci][0];vdFrom=cand[ci][1]}
  const avg4=wk.slice(0,4).reduce((x,y)=>x+y,0)/4,runs4=cnt.slice(0,4).reduce((x,y)=>x+y,0)/4;
  return {n:runs.length,avg4,runs4,longest,vdot:vd,vdFrom,last,wk,cnt,daysSince:last?Math.floor((now-last)/DAYMS):9999};
}

/* ---------- quality sessions ---------- */
const VO2L=[[4,3,2],[5,3,2],[4,4,3],[5,4,3],[6,3,2],[4,5,3],[6,4,3],[5,5,3]];
const TL=[[3,6,1],[3,8,2],[2,12,2],[3,10,2],[2,15,3],[2,20,3],[3,15,3]];
const IL=[[6,400,200],[5,800,400],[6,800,400],[5,1000,400],[4,1200,400],[6,1000,400],[5,1200,400]];
const pick=(L,i)=>L[Math.max(0,Math.min(L.length-1,i))];

const fitReps=(reps,cap,f)=>{while(reps>3&&f(reps)>cap)reps--;return reps};
function qVo2(i,step,P,cap,wu){
  const s=pick(VO2L,i-(step?1:0));let reps=step?Math.max(3,s[0]-1):s[0];
  const kmF=r=>wu+r*s[1]*60/P.I[0]+r*s[2]*60/P.E[1];reps=fitReps(reps,cap,kmF);
  const km=kmF(reps);
  return {k:'intervals',pace:'I',km:+(km).toFixed(1),title:reps+' × '+s[1]+' min hard',
    det:['Warm up 10 to 15 minutes easy, then 4 short strides.',reps+' × '+s[1]+' minutes at {I}. Hard but controlled, about 8 out of 10 effort.','Jog or walk '+s[2]+' minutes between each one.','Cool down 10 minutes easy.'],
    why:'Repeated hard efforts near your top aerobic speed are what raise VO2 max.'};
}
function qTempo(i,step,P,cap,wu){
  const s=pick(TL,i-(step?1:0)),m=s[1],kmF=r=>wu+r*m*60/P.T[0]+(r-1)*s[2]*60/P.E[1];
  const reps=fitReps(s[0],cap,kmF),km=kmF(reps);
  return {k:'tempo',pace:'T',km:+km.toFixed(1),title:reps+' × '+m+' min steady-hard',
    det:['Warm up 15 minutes easy.',reps+' × '+m+' minutes at {T}. Comfortably hard: you could say a few words, not chat.','Jog '+s[2]+' minute'+(s[2]>1?'s':'')+' between each one.','Cool down 10 minutes easy.'],
    why:'Running at threshold pace trains you to hold a faster speed for longer.'};
}
function qReps(i,step,P,cap,wu){
  const s=pick(IL,i-(step?1:0));let reps=step?Math.max(4,s[0]-1):s[0];
  const kmF=r=>wu+r*(s[1]/1000)+r*(s[2]/1000);reps=fitReps(reps,cap,kmF);const km=kmF(reps);
  return {k:'intervals',pace:'I',km:+km.toFixed(1),title:reps+' × '+(s[1]>=1000?(s[1]/1000)+' km':s[1]+' m'),
    det:['Warm up 10 to 15 minutes easy, then 4 short strides.',reps+' × '+(s[1]>=1000?(s[1]/1000)+' km':s[1]+' m')+' at {I}.','Jog '+s[2]+' m (or about '+Math.round(s[2]/1000*P.E[1]/60*10)/10+' minutes) between each one.','Cool down 10 minutes easy.'],
    why:'Short fast repeats sharpen your speed and running economy.'};
}

/* ---------- plan builder ---------- */
const PATTERN={2:[1,6],3:[1,3,6],4:[1,3,5,6],5:[1,2,3,5,6],6:[0,1,2,3,5,6]};
const PEAKLONG={'5k':10,'10k':14,'half':21,'marathon':32};
const DAYN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const r05=x=>Math.max(0,Math.round(x*2)/2);

function newRunnerWeek(n,days){
  const T=[[1,2,8],[2,2,6],[3,2,5],[4,2,4],[5,2,4],[6,2,3],[8,2,3],[10,2,2]],t=T[Math.min(T.length-1,n-1)];
  const pat=days>=4?[1,3,5]:PATTERN[3];const out=[];
  pat.forEach((d,j)=>{
    const reps=t[2]+(j===pat.length-1?1:0),km=(t[0]*reps/7.5)+(t[1]*reps/12);
    out.push({d,k:'rw',km:+km.toFixed(1),title:'Run '+t[0]+' min, walk '+t[1]+' min × '+reps,
      det:['Walk briskly for 5 minutes to warm up.','Run '+t[0]+' minute'+(t[0]>1?'s':'')+' at an easy pace where you can talk, then walk '+t[1]+' minutes. Repeat '+reps+' times.','Walk 5 minutes to cool down.'],
      why:'Alternating running and walking builds the habit and lets your legs adapt without injury.',dur:Math.round(10+reps*(t[0]+t[1]))});
  });
  return out;
}

function buildWeek(i,W,L,ctx){
  const {paces,goal,days,N,step}=ctx,n=i+1,out=[],pat=PATTERN[days]||PATTERN[3];
  const test=(goal==='faster'||goal==='vo2')&&n===N&&N>=4;
  const bi=ctx.buildIdx[i];
  const heavy=goal==='faster'||goal==='vo2';
  const slots=pat.slice(),longD=slots.pop();
  const qDays=[];let longKm=L,med=null;
  const easyOnly=ctx.easyWeek;
  if(heavy&&!easyOnly){
    qDays.push(slots.shift());
    if(days>=4&&slots.length>=2)qDays.push(slots[days===4?0:1]);
  }else if(goal==='longer'&&slots.length>=2){
    med=slots[days>=5?1:0];
  }
  const sessions=[];
  const q=[],cap=Math.max(5,W*.36),wu=W<20?2.5:3.5;
  if(!easyOnly){
    if(goal==='vo2'){q.push(qVo2(bi,step,paces,cap,wu));if(qDays.length>1)q.push(qTempo(bi,step,paces,cap,wu))}
    else if(goal==='faster'){
      if(days<=3){q.push(n%2?qTempo(bi,step,paces,cap,wu):qReps(bi,step,paces,cap,wu))}
      else{q.push(qTempo(bi,step,paces,cap,wu));if(qDays.length>1)q.push(qReps(bi,step,paces,cap,wu))}
    }
  }
  qDays.forEach((d,j)=>{if(q[j])sessions.push(Object.assign({d},q[j]))});
  if(med!=null){
    const mk=r05(Math.max(5,L*.6));
    sessions.push({d:med,k:'medium',km:mk,pace:'E',title:'Medium run',det:['Run '+mk+' km at an easy, steady pace ({E}).','Finish with 4 strides if you feel fresh.'],why:'A midweek medium run builds endurance without the load of the long run.'});
  }
  const used=new Set(sessions.map(s=>s.d));
  const qSum=sessions.reduce((a,s)=>a+s.km,0),easyDays=slots.filter(d=>!used.has(d));
  const rest=Math.max(0,W-longKm-qSum);
  const each=easyDays.length?Math.max(3,r05(rest/easyDays.length)):0;
  easyDays.forEach((d,j)=>{
    const strides=(j===easyDays.length-1)&&!easyOnly;
    sessions.push({d,k:'easy',pace:'E',km:each,title:'Easy run',
      det:['Run '+each+' km at a relaxed pace ({E}). You should be able to talk in full sentences.'].concat(strides?['Add 4 to 6 strides of 20 seconds near the end, walking back to recover.']:[]),
      why:'Easy running builds your aerobic base and lets you recover from the hard days.'});
  });
  if(test){
    sessions.push({d:longD,k:'test',pace:'I',km:8,title:'5 km time trial',
      det:['Warm up 15 minutes easy with 4 strides.','Run 5 km as fast as you can hold evenly. If 5 km feels too much, run 3 km.','Cool down 10 minutes. Log it as a run and the app updates your paces.'],
      why:'A fresh race effort tells the plan your real fitness, so the next plan fits you better.'});
  }else{
    sessions.push({d:longD,k:'long',pace:'E',km:r05(longKm),title:'Long run',
      det:['Run '+r05(longKm)+' km at an easy pace ({E}). Walk breaks are fine.','Take water, and food if you will be out for more than 75 minutes.'],
      why:goal==='longer'?'The long run is the main driver of how far you can go.':'A weekly long run builds the endurance that supports your faster running.'});
  }
  sessions.sort((a,b)=>a.d-b.d);
  sessions.forEach(s=>{if(!s.dur)s.dur=Math.round(s.km*(s.pace==='E'?(paces.E[0]+paces.E[1])/2:s.pace==='T'?paces.T[0]*1.12:paces.E[1])/60)});
  return sessions;
}

/* opts: {fromWeek, firstKm, prevLong, startTs, easyWeeks:{idx:true}} */
function buildPlan(P,st,opts){
  opts=opts||{};
  const now=opts.now||Date.now(),goal=P.goal||'faster',days=Math.max(2,Math.min(6,P.days||4));
  const tier=(st.avg4<6||st.runs4<1.5||st.daysSince>42)?'new':'base';
  const N=tier==='new'?8:(P.weeks||8);
  const vdot=st.vdot||(tier==='new'?null:Math.max(28,Math.min(55,(st.avg4>0?36:30))));
  const paces=vdot?pacesFor(vdot):pacesFor(30);
  const startTs=opts.startTs||mondayOf(now);
  const plan={v:1,createdTs:now,startTs,P:Object.assign({},P),tier,N,vdot:st.vdot||null,vdFrom:st.vdFrom?{dist:st.vdFrom.dist,time:st.vdFrom.time,ts:st.vdFrom.ts}:null,vdotGuess:!st.vdot,paces,weeks:[],notes:[]};
  if(tier==='new'){
    for(let i=0;i<N;i++){
      const ss=newRunnerWeek(i+1,days),km=ss.reduce((a,s)=>a+s.km,0);
      plan.weeks.push({n:i+1,km:+km.toFixed(1),step:(i+1)%4===0,sessions:ss});
    }
    plan.notes.push('Your recent running is light, so the first 8 weeks build the habit with run and walk sessions. After that the plan can aim at your goal.');
    return plan;
  }
  const g=goal==='longer'?1.07:goal==='vo2'?1.05:1.04;
  const W0=Math.max(8,Math.min(150,opts.firstKm||st.avg4));
  const peakLong=goal==='longer'?(PEAKLONG[P.target]||Math.max(8,st.longest*1.6)):0;
  const capFrac=days<=3?.5:.4;
  const first=opts.fromWeek||0;
  let lastBuild=W0,prevLong=Math.max(opts.prevLong||st.longest||0,W0*.25),lastBuildLong=prevLong,bi=0;
  const buildIdx=[];let b=0;
  for(let i=0;i<N;i++){buildIdx[i]=b;if(!((i+1)%4===0))b++}
  const ctxBase={paces,goal,days,N,buildIdx};
  for(let i=first;i<N;i++){
    const n=i+1,stepW=n%4===0&&n>=4;
    const easyWeek=!!(opts.easyWeeks&&opts.easyWeeks[i]);
    let W;
    if(i===first)W=W0*(stepW?.8:1);
    else W=stepW?lastBuild*.78:Math.min(W0*1.55,lastBuild*g);
    if(!stepW&&i!==first)lastBuild=W;else if(i===first&&!stepW)lastBuild=W;
    W=Math.min(W,goal==='longer'&&P.target==='marathon'?95:120);
    if(easyWeek)W*=.7;
    let L;
    if(goal==='longer'){
      L=i===first?Math.min(prevLong,W*capFrac):(stepW?lastBuildLong*.8:Math.max(prevLong+1,prevLong*1.1));
      if(peakLong)L=Math.min(L,peakLong);
      L=Math.min(L,W*capFrac);
      if(!stepW&&!easyWeek){prevLong=L;lastBuildLong=L}
      if(easyWeek)L*=.75;
    }else{
      L=Math.min(W*.32,Math.max(5,W*.28));
      if(easyWeek)L*=.75;
    }
    const ctx=Object.assign({},ctxBase,{step:stepW,easyWeek});
    const ss=buildWeek(i,W,L,ctx);
    plan.weeks.push({n,km:+ss.reduce((a,s)=>a+s.km,0).toFixed(1),step:stepW,easy:easyWeek,sessions:ss});
  }
  if(goal==='longer'&&peakLong){
    const topL=Math.max.apply(null,plan.weeks.map(w=>Math.max.apply(null,w.sessions.filter(s=>s.k==='long').map(s=>s.km).concat([0]))));
    plan.peakLong=topL;plan.peakTarget=peakLong;
    if(topL<peakLong*.9)plan.notes.push('In '+N+' weeks this plan builds your long run to about '+topL+' km. That is a step toward '+(P.target==='marathon'?'a marathon':P.target==='half'?'a half marathon':'a '+P.target)+', not the full distance. Rebuild the plan when it ends to keep going.');
  }
  return plan;
}

/* ---------- matching plan to what the runner actually did ---------- */
function weekStatus(plan,wi,acts,now){
  const w=plan.weeks[wi];if(!w)return null;
  const mon=addDays(plan.startTs,7*wi),res=[];let actual=0;
  const runs=acts.filter(okRun);
  runs.forEach(a=>{if(a.ts>=mon&&a.ts<addDays(mon,7))actual+=a.dist/1000});
  const todayK=dayKey(now);
  w.sessions.forEach(s=>{
    const dt=addDays(mon,s.d),dk=dayKey(dt);
    const hit=runs.find(a=>dayKey(a.ts)===dk&&(a.dist/1000>=s.km*.6||a.time/60>=s.dur*.6));
    let state=hit?'done':dk<todayK?'missed':dk===todayK?'today':'next';
    if(dt<plan.createdTs-DAYMS&&!hit)state='pre';
    res.push({s,state,dt,hit});
  });
  const done=res.filter(r=>r.state==='done').length,due=res.filter(r=>r.state==='done'||r.state==='missed').length;
  return {mon,res,actual,done,due,planned:w.km};
}

/* The current week index, or the last one when the plan is over. -1 before it starts. */
function planWeekIndex(plan,now){
  const i=Math.floor((mondayOf(now)-plan.startTs)/(7*DAYMS));
  return i<0?-1:Math.min(i,plan.N);
}

/* ---------- diet ---------- */
const LIFE={desk:1.3,mixed:1.45,feet:1.6};
function bmrOf(P){return 10*P.kg+6.25*P.cm-5*P.age+(P.sex==='m'?5:-161)}
function dietReady(P){return P&&P.kg>=30&&P.kg<=250&&P.cm>=120&&P.cm<=230&&P.age>=18&&P.age<=90&&(P.sex==='m'||P.sex==='f')}
function bmiOf(P){return P.kg/Math.pow(P.cm/100,2)}
/* kind: rest, easy, quality, long. km: that day's distance. Returns kcal and macros in grams. */
function dietDay(P,kind,km){
  const bmr=bmrOf(P),pal=LIFE[P.pal]||LIFE.mixed,base=bmr*pal,train=P.kg*km*1.0;
  let kcal=base+train;
  const goal=(P.diet==='lose'&&bmiOf(P)<18.5)?'maintain':P.diet||'maintain';
  const floor=Math.max(bmr,P.sex==='m'?1500:1200);
  let adj=0;
  if(goal==='lose'&&(kind==='rest'||kind==='easy'))adj=-Math.min(500,kcal*.15);
  if(goal==='gain')adj=Math.min(300,kcal*.1);
  kcal=Math.max(floor,kcal+adj);
  const carbFloor={rest:3.5,easy:4.5,quality:5.5,long:6.5}[kind]*P.kg;
  const prot=P.kg*(goal==='lose'?1.8:1.6);
  let fat=Math.max(kcal*.25/9,P.kg*.8);
  let carbs=(kcal-prot*4-fat*9)/4;
  if(carbs<carbFloor){carbs=carbFloor;kcal=Math.max(kcal,prot*4+fat*9+carbs*4)}
  return {kcal:Math.round(kcal/10)*10,p:Math.round(prot/5)*5,c:Math.round(carbs/5)*5,f:Math.round(fat/5)*5,base:Math.round(base/10)*10,train:Math.round(train/10)*10,adj:Math.round(adj/10)*10,floor:Math.round(floor/10)*10,goal};
}
const KIND={easy:'easy',rw:'easy',medium:'easy',long:'long',tempo:'quality',intervals:'quality',test:'quality'};
function fuelFor(P,s){
  if(!s)return null;
  const mins=s.dur||0,kg=P.kg||0,out={};
  out.before=mins>=45?(kg?Math.round(kg*1)+' to '+Math.round(kg*2)+' g carbohydrate 1 to 3 hours before':'A carbohydrate snack 1 to 3 hours before'):'No special fuelling needed. A light snack if you are hungry.';
  out.during=mins>=75?'30 to 60 g carbohydrate per hour after the first hour, plus fluid.':mins>=45?'Water is enough.':'Nothing needed.';
  out.after=(s.k==='easy'||s.k==='rw'||s.k==='medium')&&mins<60?'A normal meal within a couple of hours.':(kg?Math.round(kg*1.0)+' to '+Math.round(kg*1.2)+' g carbohydrate and '+Math.round(kg*.3)+' g protein within 2 hours.':'Carbohydrate and protein within 2 hours.');
  out.fluid=mins>=45?'Drink to thirst. About 400 to 800 ml an hour is a typical range, more in heat.':'Drink to thirst.';
  return out;
}
const FOODS={
  any:{carb:['rice, roti or idli','poha or oats','banana, dates or raisins','potato or sweet potato','bread with jam or honey'],prot:['eggs','dal or chana','curd or yoghurt','paneer','chicken or fish','milk or whey']},
  veg:{carb:['rice, roti or idli','poha or oats','banana, dates or raisins','potato or sweet potato','bread with jam or honey'],prot:['dal, chana or rajma','curd or yoghurt','paneer','milk','sattu','tofu or soya chunks']},
  vegan:{carb:['rice, roti or idli','poha or oats','banana, dates or raisins','potato or sweet potato','bread with jam'],prot:['dal, chana or rajma','tofu or soya chunks','sattu','peanuts and peanut butter','lentil or bean soups','soy milk']}
};

/* ---------- note search ---------- */
const STOP=new Set('a an the and or of to in on for with is are was be do does did how what why when i my me you your it its at as by can should would could if so than then this that these those from into about'.split(' '));
const SYN={vo2:'vo2max',vo2max:'vo2max',faster:'faster speed pace',speed:'faster speed',slow:'pace faster',longer:'long endurance distance',farther:'long distance endurance',eat:'food nutrition carbohydrate protein',food:'nutrition carbohydrate protein',diet:'nutrition calories',gels:'gel carbohydrate fuelling',cramp:'cramps hydration',sore:'soreness recovery',pain:'injury pain',tired:'fatigue recovery',weight:'weight loss calories',drink:'hydration fluids',water:'hydration fluids',hydrate:'hydration'};
function tok(s){return String(s||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w)).map(w=>w.length>4?w.replace(/(ing|ed|es|s)$/,'').replace(/([^aeiou])\1$/,'$1'):w)}
let KBIDX=null;
function kbIndex(){
  if(KBIDX)return KBIDX;
  const docs=KB.map(d=>({d,t:tok(d.title+' '+d.title+' '+(d.tags||[]).join(' ')+' '+(d.tags||[]).join(' ')+' '+d.text)}));
  const df={};docs.forEach(x=>{new Set(x.t).forEach(w=>{df[w]=(df[w]||0)+1})});
  const avg=docs.reduce((a,x)=>a+x.t.length,0)/Math.max(1,docs.length);
  return KBIDX={docs,df,avg};
}
function kbSearch(q,k){
  if(typeof KB==='undefined'||!KB.length)return [];
  const I=kbIndex(),qt=tok(q),W={};
  qt.forEach(w=>{W[w]=Math.max(W[w]||0,1)});
  String(q||'').toLowerCase().split(/\W+/).forEach(w=>{if(SYN[w])tok(SYN[w]).forEach(x=>{W[x]=Math.max(W[x]||0,.35)})});
  const words=Object.keys(W);if(!words.length)return [];
  const qset=new Set(qt),N=I.docs.length,sc=[];
  I.docs.forEach(x=>{
    const tf={};x.t.forEach(w=>{tf[w]=(tf[w]||0)+1});
    let s=0;
    words.forEach(w=>{const f=tf[w];if(!f)return;const idf=Math.log(1+(N-I.df[w]+.5)/(I.df[w]+.5));s+=W[w]*idf*(f*2.2)/(f+1.2*(.25+.75*x.t.length/I.avg))});
    (x.d.tags||[]).forEach(t=>{const tt=tok(t);if(tt.length&&tt.every(w=>qset.has(w)))s+=2.5});
    if(s>0)sc.push([s,x.d]);
  });
  sc.sort((a,b)=>b[0]-a[0]);
  return sc.slice(0,k||3).filter(r=>r[0]>1.2).map(r=>r[1]);
}
/* Every number the model writes must come from the facts it was given. */
function numbersOk(out,facts){
  const have=new Set((String(facts).match(/\d+(?:\.\d+)?/g)||[]));
  const bad=(String(out).match(/\d+(?:\.\d+)?/g)||[]).filter(n=>!have.has(n));
  return bad;
}
/* pre: text placed at the start of the reply. Qwen3 needs an empty think block to answer without a long reasoning preamble. */
function chatML(system,user,pre){
  return '<|im_start|>system\n'+system+'<|im_end|>\n<|im_start|>user\n'+user+'<|im_end|>\n<|im_start|>assistant\n'+(pre||'');
}
