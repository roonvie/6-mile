/* ---------- constants ---------- */
const W=1080,H=1920,M=72;
const PAL={sun:'#FFD23F',tomato:'#FF5A36',cobalt:'#2338F2',ink:'#0E1330',paper:'#F3F4F7',mint:'#7FF0D6',violet:'#A58BFF',sky:'#6FB7FF',pink:'#FF7AA8'};
const SANS='"Hanken Grotesk",-apple-system,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif';
const DISP='"Schibsted Grotesk","Hanken Grotesk",-apple-system,"SF Pro Display",system-ui,sans-serif';
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
const WD=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const UNITS={
  km:{f:1000,u:'km',name:'kilometers',ef:1,eu:'m',everest:8849},
  mi:{f:1609.344,u:'mi',name:'miles',ef:3.28084,eu:'ft',everest:29032}
};
const MARATHON=42195,EVEREST_M=8849;

const $=id=>document.getElementById(id);
const dnOf=(y,m,d)=>Math.round(Date.UTC(y,m,d)/864e5);
const pad2=n=>String(n).padStart(2,'0');
const num=(x,dec)=>Number(x).toLocaleString(undefined,{maximumFractionDigits:dec||0,minimumFractionDigits:0});
const hm=sec=>{let h=Math.floor(sec/3600),m=Math.round((sec%3600)/60);if(m===60){h++;m=0}return h+'h '+pad2(m)+'m'};
const hr12=h=>(h%12||12)+' '+(h<12?'AM':'PM');
const store={
  get(k){try{return localStorage.getItem(k)}catch(e){return null}},
  set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
};

/* ---------- parsing ---------- */
function parseCSV(text){
  if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){
      if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c;
    }else if(c==='"')q=true;
    else if(c===','){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){
      if(c==='\r'&&text[i+1]==='\n')i++;
      row.push(f);rows.push(row);row=[];f='';
    }else f+=c;
  }
  if(f!==''||row.length){row.push(f);rows.push(row)}
  return rows;
}
const MIDX={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function mkAct(date,type,name,dist,time,elev,x){
  x=x||{};
  const y=date.getFullYear(),m=date.getMonth(),d=date.getDate();
  return{ts:date.getTime(),y,m,d,hr:date.getHours(),wd:(date.getDay()+6)%7,dn:dnOf(y,m,d),type,name,dist,time,elev,
    effort:x.effort||0,avgHr:x.avgHr||0,maxHr:x.maxHr||0,cal:x.cal||0,gear:x.gear||''};
}
function toActs(rows){
  if(!rows.length)throw new Error('empty');
  const hdr=rows[0].map(h=>h.trim().toLowerCase());
  const idx=n=>{const r=[];hdr.forEach((h,i)=>{if(h===n)r.push(i)});return r};
  const iDate=idx('activity date')[0],iName=idx('activity name')[0],iType=idx('activity type')[0];
  if(iDate==null||iType==null)throw new Error('cols');
  const iMov=idx('moving time'),iEla=idx('elapsed time'),iDist=idx('distance'),iElev=idx('elevation gain');
  const iEff=idx('relative effort'),iHr=idx('average heart rate'),iMax=idx('max heart rate'),iCal=idx('calories'),iGear=idx('activity gear');
  const lastNum=(r,ix)=>{if(!ix.length)return 0;const v=parseFloat(r[ix[ix.length-1]]);return Number.isFinite(v)?v:0};
  const anyNum=(r,ix)=>{for(let k=ix.length-1;k>=0;k--){const v=parseFloat(r[ix[k]]);if(Number.isFinite(v)&&v>0)return v}return 0};
  const body=rows.slice(1).filter(r=>r.length>iType&&r[iDate]);
  /* Newer exports carry two Distance columns: a rounded one in your display unit, then meters. Use the last. */
  let distScale=1;
  if(iDist.length===1){
    let mx=0;body.forEach(r=>{mx=Math.max(mx,lastNum(r,iDist))});
    if(mx>0&&mx<1000)distScale=1000;
  }
  const out=[];
  for(const r of body){
    const s=(r[iDate]||'').trim();
    let utc=null;
    const m=/^([A-Za-z]{3})\w*\s+(\d{1,2}),\s*(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)?$/i.exec(s);
    if(m){
      let h=+m[4];
      if(m[7]){h=h%12+(m[7].toUpperCase()==='PM'?12:0)}
      const mo=MIDX[m[1].toLowerCase()];
      if(mo!=null)utc=Date.UTC(+m[3],mo,+m[2],h,+m[5],+m[6]);
    }
    if(utc==null){const t=Date.parse(s);if(Number.isFinite(t))utc=t}
    if(utc==null)continue;
    const mov=lastNum(r,iMov),ela=lastNum(r,iEla);
    out.push(mkAct(new Date(utc),(r[iType]||'Workout').trim()||'Workout',iName!=null?(r[iName]||'').trim():'',
      lastNum(r,iDist)*distScale,mov>0?mov:ela,lastNum(r,iElev),
      {effort:anyNum(r,iEff),avgHr:anyNum(r,iHr),maxHr:anyNum(r,iMax),cal:anyNum(r,iCal),gear:iGear[0]!=null?(r[iGear[0]]||'').trim():''}));
  }
  if(!out.length)throw new Error('none');
  return out;
}


/* ---------- challenges and milestones ---------- */
/* An original badge design for any challenge, built from its name: label, caption, shape. */
function chalInfo(name){
  const n=String(name).toLowerCase();let t='',cap='CHALLENGE',shape='c',k;
  if(/ten days active/.test(n)){t='10\u00d7';cap='DAYS';shape='h'}
  else if((k=/(\d+)[- ]?minute/.exec(n))){t=k[1]+'\u2032';cap='MINUTES';shape='h'}
  else if(/steps/.test(n)&&(k=/(\d+)\s*k\b/.exec(n))){t=k[1]+'K';cap='STEPS';shape='h'}
  else if((k=/(\d+)\s*k\b/.exec(n))){t=k[1]+'K';cap=/walk/.test(n)?'WALK':/ride|cycl|bike/.test(n)?'RIDE':'RUN'}
  else if(/something beats nothing/.test(n)){t='GO'}
  else{
    const w=String(name).replace(/\b(challenge|with|x|the|of|and)\b/gi,'').split(/[^A-Za-z0-9]+/).filter(Boolean);
    t=(w.slice(0,2).map(s=>s[0]).join('')||'\u2605').toUpperCase();
  }
  return {t,cap,shape};
}
/* global_challenges.csv: Join Date, Name, Completed */
function toChal(rows){
  if(!rows.length)return [];
  const hdr=rows[0].map(h=>h.trim().toLowerCase()),iD=hdr.indexOf('join date'),iN=hdr.indexOf('name'),iC=hdr.indexOf('completed');
  if(iN<0||iC<0)return [];
  const out=[];
  rows.slice(1).forEach((r,k)=>{
    const name=(r[iN]||'').trim();if(!name)return;
    const m=/^([A-Za-z]{3})\w*\s+(\d{1,2}),\s*(\d{4})/.exec((r[iD]||'').trim());
    if(!m||MIDX[m[1].toLowerCase()]==null)return;
    out.push({name,y:+m[3],m:MIDX[m[1].toLowerCase()],d:+m[2],done:/^true$/i.test((r[iC]||'').trim()),o:k});
  });
  return out.sort((a,b)=>a.y-b.y||a.m-b.m||a.d-b.d||a.o-b.o);
}

/* ---------- example data ---------- */
function sampleActs(){
  let s=20261219;
  const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const season=[.55,.6,.7,.75,.8,.6,.5,.55,.8,.95,.85,.65];
  const dow=[.6,.25,.65,.3,.55,.8,.9];
  const out=[];
  for(let u=Date.UTC(2025,0,1);u<=Date.UTC(2026,11,19);u+=864e5){
    const d=new Date(u),y=d.getUTCFullYear(),mo=d.getUTCMonth(),dd=d.getUTCDate(),wd=(d.getUTCDay()+6)%7;
    if(rnd()>=dow[wd]*season[mo])continue;
    const at=(h,mi)=>new Date(y,mo,dd,h,mi);
    const r=rnd();
    if(wd===5&&r<.55){
      const dist=30+rnd()*50,t=dist/(24+rnd()*5)*3600;
      out.push(mkAct(at(6,10+Math.floor(rnd()*40)),'Ride','Saturday Ride',dist*1000,t,dist*(8+rnd()*9),{effort:Math.round(t/60*.9),avgHr:Math.round(128+rnd()*14),maxHr:Math.round(166+rnd()*10),cal:Math.round(dist*26),gear:'Cannondale Synapse'}));
    }else if(r<.62||(wd===6&&r<.9)){
      const long=wd===6,dist=long?14+rnd()*8:4+rnd()*8,early=rnd()<.8,t=dist*(320+rnd()*60);
      out.push(mkAct(at(early?5+Math.floor(rnd()*2):18,Math.floor(rnd()*50)),'Run',long?'Long Run':(early?'Morning Run':'Evening Run'),dist*1000,t,dist*(8+rnd()*18),{effort:Math.round(t/60*1.3),avgHr:Math.round((long?146:154)+rnd()*12),maxHr:Math.round(172+rnd()*10),cal:Math.round(dist*68),gear:(y===2026&&mo>5)?'Pegasus 41':'Pegasus 40'}));
    }else if(r<.8){
      const dist=2+rnd()*4;
      out.push(mkAct(at(rnd()<.5?12:18,Math.floor(rnd()*50)),'Walk','Walk',dist*1000,dist*(660+rnd()*90),dist*(4+rnd()*8),{effort:Math.round(dist*4),avgHr:Math.round(104+rnd()*10),maxHr:Math.round(122+rnd()*8),cal:Math.round(dist*45)}));
    }else{
      const t=1800+rnd()*2400;
      out.push(mkAct(at(rnd()<.5?7:19,Math.floor(rnd()*40)),'Workout','Weights',0,t,0,{effort:Math.round(t/60*.7),avgHr:Math.round(118+rnd()*14),maxHr:Math.round(150+rnd()*10),cal:Math.round(t/60*6)}));
    }
    if(rnd()<.07){
      const dist=1.5+rnd()*3;
      out.push(mkAct(at(20,Math.floor(rnd()*40)),'Walk','Evening Walk',dist*1000,dist*700,dist*5,{effort:Math.round(dist*4),avgHr:Math.round(102+rnd()*8),maxHr:118,cal:Math.round(dist*45)}));
    }
  }
  return out;
}

/* ---------- stats ---------- */
function stats(L,y,mo){
  const s={n:L.length,dist:0,time:0,elev:0,effort:0,cal:0,maxHr:0,types:{},gear:{},days:new Map(),
    wd:Array(7).fill(0),hr:Array(24).fill(0),
    mon:Array.from({length:12},()=>({n:0,dist:0,time:0})),
    wk:Array.from({length:54},()=>({n:0,dist:0,time:0})),
    longest:null,climb:null,toughest:null,fastRun:null,fastRide:null,hrActs:[],
    early:0,night:0,weekend:0,longTime:0};
  const jan1=y!=null?dnOf(y,0,1):0;
  for(const a of L){
    s.dist+=a.dist;s.time+=a.time;s.elev+=a.elev;s.cal+=a.cal;
    const t=s.types[a.type]||(s.types[a.type]={type:a.type,n:0,dist:0,time:0});
    t.n++;t.dist+=a.dist;t.time+=a.time;
    let d=s.days.get(a.dn);
    if(!d){d={dn:a.dn,n:0,time:0,dist:0,y:a.y,m:a.m,d:a.d};s.days.set(a.dn,d)}
    d.n++;d.time+=a.time;d.dist+=a.dist;
    s.wd[a.wd]++;s.hr[a.hr]++;
    const m=s.mon[a.m];m.n++;m.dist+=a.dist;m.time+=a.time;
    const w=s.wk[Math.max(0,Math.min(53,Math.floor((a.dn-jan1)/7)))];w.n++;w.dist+=a.dist;w.time+=a.time;
    if(a.dist>0&&(!s.longest||a.dist>s.longest.dist))s.longest=a;
    if(a.elev>0&&(!s.climb||a.elev>s.climb.elev))s.climb=a;
    if(a.effort>0){s.effort+=a.effort;if(!s.toughest||a.effort>s.toughest.effort)s.toughest=a}
    if(a.maxHr>s.maxHr)s.maxHr=a.maxHr;
    if(a.avgHr>0)s.hrActs.push(a);
    if(a.gear){const g=s.gear[a.gear]||(s.gear[a.gear]={name:a.gear,n:0,dist:0,time:0});g.n++;g.dist+=a.dist;g.time+=a.time}
    if(a.hr<7)s.early++;
    if(a.hr>=19)s.night++;
    if(a.wd>=5)s.weekend++;
    if(a.time>=5400)s.longTime+=a.time;
    if(a.type==='Run'&&a.dist>=3000){const p=a.time/(a.dist/1000);if(!s.fastRun||p<s.fastRun.pace)s.fastRun={a,pace:p}}
    if(a.type==='Ride'&&a.dist>=10000){const v=a.dist/1000/(a.time/3600);if(!s.fastRide||v>s.fastRide.v)s.fastRide={a,v}}
  }
  s.typeList=Object.values(s.types).sort((x,z)=>z.time-x.time);
  s.gearList=Object.values(s.gear).sort((x,z)=>z.time-x.time);
  s.top5=(s.dist>0?L.filter(a=>a.dist>0).sort((x,z)=>z.dist-x.dist):L.slice().sort((x,z)=>z.time-x.time)).slice(0,5);
  s.topEffort=L.filter(a=>a.effort>0).sort((x,z)=>z.effort-x.effort).slice(0,3);
  const dns=[...s.days.keys()].sort((a,b)=>a-b);
  let best={len:0,start:0,end:0},cur=null;
  for(const dn of dns){
    if(cur&&dn===cur.end+1){cur.end=dn;cur.len++}else cur={start:dn,end:dn,len:1};
    if(cur.len>best.len)best={len:cur.len,start:cur.start,end:cur.end};
  }
  s.streak=best;
  s.bigDay=[...s.days.values()].sort((a,b)=>b.time-a.time)[0]||null;
  s.peakHr=s.hr.indexOf(Math.max(...s.hr));
  s.peakWd=s.wd.indexOf(Math.max(...s.wd));
  s.activeWeeks=new Set(dns.map(dn=>Math.floor((dn+3)/7))).size;
  return s;
}

/* Fitness and fatigue: exponential averages of daily load (42 days and 7 days), the same idea
   training apps use. Load is Relative Effort when most activities have it, otherwise minutes
   weighted by sport. */
function fitnessSeries(all,endDn){
  const eff=all.filter(a=>a.effort>0).length/Math.max(1,all.length)>=.6;
  const fac={Run:1,Ride:.7,Walk:.4,Hike:.6,Swim:1,Workout:.8,'Weight Training':.8};
  const load=new Map();let first=Infinity;
  for(const a of all){
    if(a.dn>endDn)continue;
    first=Math.min(first,a.dn);
    load.set(a.dn,(load.get(a.dn)||0)+(eff?a.effort:a.time/60*(fac[a.type]!=null?fac[a.type]:.6)));
  }
  const out=[];if(!isFinite(first))return out;
  let ctl=0,atl=0;
  for(let dn=first;dn<=endDn;dn++){
    const l=load.get(dn)||0;
    ctl+=(l-ctl)/42;atl+=(l-atl)/7;
    out.push({dn,ctl,atl});
  }
  return out;
}

/* A persona drawn from how the period actually looked. */
function persona(st,D){
  const n=Math.max(1,st.n);
  const bigTypes=st.typeList.filter(t=>t.n>=3).length;
  const streakNeed=D.isMonth?7:14;
  const dayPct=st.days.size/(D.isMonth?new Date(D.year,D.month+1,0).getDate():365);
  let p;
  if(st.streak.len>=streakNeed)p={name:'Streak Machine',line:'Rest days were optional.'};
  else if(bigTypes>=4)p={name:'Multi-Sport Explorer',line:'One sport was never enough.'};
  else if(st.early/n>=.4)p={name:'Dawn Patroller',line:'You beat the sun more often than not.'};
  else if(st.night/n>=.35)p={name:'Night Owl',line:'Your best moments happen after dark.'};
  else if(st.weekend/n>=.55)p={name:'Weekend Warrior',line:'The weekend is your training camp.'};
  else if(st.time>0&&st.longTime/st.time>=.35)p={name:'Long Hauler',line:'You like it long and unhurried.'};
  else p={name:'Steady Mover',line:'Small efforts, stacked up all year.'};
  p.bars=[
    ['Consistency',Math.min(1,st.activeWeeks/(D.isMonth?4.5:52))],
    ['Variety',Math.min(1,(st.typeList.length-1)/4)],
    ['Endurance',st.time>0?Math.min(1,st.longTime/st.time*1.6):0]
  ];
  p.pct=dayPct;
  return p;
}
