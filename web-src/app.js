/* ===== App shell: tabs (Home, Record, You; Story, Coach and Settings live in You), activity pages, GPS recording, records, goals, gear, log ===== */
var appReady=false,toastT=0;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY={goals:'sm-goals',gear:'sm-gear',rtype:'sm-rtype'};
const jget=(k,d)=>{try{const v=store.get(k);return v?JSON.parse(v):d}catch(_){return d}};
const jset=(k,v)=>{try{store.set(k,JSON.stringify(v))}catch(_){}};
function toast(t,ms){const e=$('toast');if(!e)return;e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),ms||3200)}

/* ---------- formatting ---------- */
const uf=()=>UNITS[S.unit].f,uu=()=>UNITS[S.unit].u;
const fd=(m,dec)=>{const v=m/uf();return num(v,dec==null?(v>=100?0:2):dec)};
const isRide=t=>/ride|cycl|bike/i.test(t||'');
const isFoot=t=>/run|walk|hike/i.test(t||'');
function clock(s){s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;return h?h+':'+pad2(m)+':'+pad2(r):m+':'+pad2(r)}
function durTxt(s){s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;return h?h+'h '+pad2(m)+'m':m+'m '+pad2(r)+'s'}
function paceTxt(sec,dist){if(!(dist>0)||!(sec>0))return '--';const p=sec/(dist/uf());return Math.floor(p/60)+':'+pad2(Math.round(p%60)===60?59:Math.round(p%60))}
function speedTxt(sec,dist){if(!(dist>0)||!(sec>0))return '--';return num(dist/uf()/(sec/3600),1)}
function pace(a){return isRide(a.type)?{v:speedTxt(a.time,a.dist),u:uu()==='km'?'km/h':'mph',l:'Speed'}:{v:paceTxt(a.time,a.dist),u:'/'+uu(),l:'Pace'}}
const elevTxt=m=>num(S.unit==='mi'?m*3.28084:m,0)+(S.unit==='mi'?' ft':' m');
function defName(a){const h=a.hr;const part=h<5?'Night':h<12?'Morning':h<17?'Afternoon':h<21?'Evening':'Night';const t=/run/i.test(a.type)?'Run':/ride|cycl/i.test(a.type)?'Ride':/walk/i.test(a.type)?'Walk':/hike/i.test(a.type)?'Hike':a.type;return part+' '+t}
function dateLine(a){const d=new Date(a.ts);return d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:d.getFullYear()===new Date().getFullYear()?undefined:'numeric'})+' at '+d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}
const ICONS={
  run:'<circle cx="14.5" cy="4.5" r="1.8"/><path d="M5 13l3.5-2.5 3-1 2.2 2.4 2.8.6M9 21l2.2-5.2-2.8-2.4M12.8 11.8l.9 4.2 3.8 1.6"/>',
  ride:'<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l2 7M9 6h3"/>',
  walk:'<circle cx="12.5" cy="4.5" r="1.8"/><path d="M12 8.5l-2 5 3 2.5 1 5M10 13.5L7.5 20M12 8.5l3.5 2.5 2 .5M12 8.5l-3 1.5-1.5 3"/>',
  hike:'<path d="M3 20l6.5-11L13 15l2-3 6 8z"/>',
  other:'<path d="M3.5 12h3.5l2-5 4 10 2-5h5.5"/>'};
const iconKey=t=>/run/i.test(t)?'run':/ride|cycl|bike/i.test(t)?'ride':/walk/i.test(t)?'walk':/hike/i.test(t)?'hike':'other';
const icon=t=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS[iconKey(t)]+'</svg>';

/* ---------- data helpers ---------- */
const uacts=()=>S.sample?[]:S.acts.slice().sort((a,b)=>b.ts-a.ts);
const todayDn=()=>{const n=new Date();return dnOf(n.getFullYear(),n.getMonth(),n.getDate())};
const weekStartDn=(dn)=>{const wd=((dn+3)%7+7)%7;return dn-wd};   /* Monday; dn 0 is a Thursday */
const sumD=L=>L.reduce((t,a)=>t+a.dist,0),sumT=L=>L.reduce((t,a)=>t+a.time,0),sumE=L=>L.reduce((t,a)=>t+a.elev,0);
const inWeek=(L,ws)=>L.filter(a=>a.dn>=ws&&a.dn<ws+7);
let GOALS=jget(KEY.goals,{w:0,m:0,y:0}),GEAR=jget(KEY.gear,{});
const R={list:[]};   /* activities recorded or imported as GPX on this phone, with their GPS points */
function saveRecList(){const j=JSON.stringify(R.list);let ok=false;try{ok=AND&&AND.saveRecorded?!!AND.saveRecorded(j):false}catch(_){ok=false}if(!ok)toast('Could not save to this phone. Check that storage is not full.',5000);return ok}
function recToAct(r){const a=mkAct(new Date(r.start),r.type,r.name||'',r.dist,r.el,r.gain,{gear:r.gear||''});a.rid=r.id;return a}
function syncRec(){setRecorded(R.list.map(recToAct))}

/* ---------- tabs ---------- */
let TAB='home',youSub='story',feedN=25,DET=null,youBack='story';
const TABS=['home','rec','you'];
const onCoach=()=>TAB==='you'&&youSub==='coach';
function stagger(els){
  if(reduced)return;
  els.slice(0,9).forEach((el,i)=>{el.style.animation='rise .45s var(--out) '+(i*45)+'ms backwards';el.addEventListener('animationend',()=>{el.style.animation=''},{once:true})});
}
function animateIn(k){
  if(k==='home')stagger([...$('homeBody').children]);
  else if(k==='you')stagger([...(youSub==='coach'?$('coachBody'):youSub==='story'?$('secStory'):$('youBody')).children]);
}
function showTab(k){
  if(DET)closeDetail();
  closePop();
  TAB=k;
  document.querySelector('.tabbar .in').style.setProperty('--ti',TABS.indexOf(k));
  TABS.forEach(t=>{$('tab-'+t).hidden=t!==k;const b=$('tb-'+t);if(t===k)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  window.scrollTo(0,0);
  if(k==='home')renderHome();
  if(k==='rec')enterRec();
  if(k==='you')renderYou();
  if(k!=='rec')leaveRec();
  animateIn(k);
}
function showYou(sub){youSub=sub;if(sub==='coach')CS.editing=false;if(TAB!=='you')showTab('you');else{renderYou();animateIn('you')}window.scrollTo(0,0)}
function refreshTabs(){
  if(!appReady)return;
  if(TAB==='home')renderHome();else if(TAB==='you')renderYou();else if(TAB==='rec'&&REC.s==='idle')renderRecIdle();
}
document.querySelectorAll('.tabbtn').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab===TAB){if(DET)closeDetail();window.scrollTo({top:0,behavior:'smooth'});return}showTab(b.dataset.tab)}));
function loadExport(){if(AND&&AND.pickExport){showMsg('Choose your export…');AND.pickExport()}else $('file').click()}

/* ---------- Home ---------- */
const thumbSvg=pts=>{
  if(!pts||pts.length<2)return '';
  const P=projectPts(pts,400,72,8);
  return '<svg class="th2" viewBox="0 0 400 72" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><polyline points="'+P.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'" fill="none" style="stroke:var(--hi)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
};
function projectPts(pts,w,h,pad){
  let la0=1e9,la1=-1e9,lo0=1e9,lo1=-1e9;
  for(const p of pts){if(p[0]<la0)la0=p[0];if(p[0]>la1)la1=p[0];if(p[1]<lo0)lo0=p[1];if(p[1]>lo1)lo1=p[1]}
  const k=Math.cos((la0+la1)/2*Math.PI/180);
  const bw=Math.max(1e-6,(lo1-lo0)*k),bh=Math.max(1e-6,la1-la0);
  const sc=Math.min((w-2*pad)/bw,(h-2*pad)/bh);
  const ox=(w-bw*sc)/2,oy=(h-bh*sc)/2;
  const step=Math.max(1,Math.floor(pts.length/400));
  const out=[];
  for(let i=0;i<pts.length;i+=step){const p=pts[i];out.push([ox+(p[1]-lo0)*k*sc,oy+(la1-p[0])*sc])}
  const L=pts[pts.length-1];if((pts.length-1)%step)out.push([ox+(L[1]-lo0)*k*sc,oy+(la1-L[0])*sc]);
  return out;
}
function actCard(a){
  const r=a.rid?R.list.find(x=>x.id===a.rid):null,pc=pace(a),name=a.name||defName(a);
  const stats=[];
  if(a.dist>0)stats.push('<span>'+fd(a.dist)+' '+uu()+'</span>');
  stats.push('<span>'+durTxt(a.time)+'</span>');
  if(a.dist>0)stats.push('<span>'+pc.v+' '+pc.u+'</span>');
  return '<article class="fi"><button class="ahit" type="button" data-open="'+esc(a.key)+'"><span class="ahead"><span class="ico">'+icon(a.type)+'</span><span><b>'+esc(name)+'</b><small>'+esc(dateLine(a))+'</small></span></span><span class="astats">'+stats.join('')+'</span>'+(r?thumbSvg(r.pts):'')+'</button>'
    /* what the three dots open is still to be decided */
    +'<button class="dots3" type="button" aria-label="More for '+esc(name)+'">&bull;&bull;&bull;</button></article>';
}
function goalBar(done,goal,label){
  if(!(goal>0))return '';
  const p=Math.min(1,done/goal);
  return '<div class="prog'+(done>goal?'':'')+'" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(p*100)+'"><i style="width:'+(p*100).toFixed(1)+'%"></i></div><p class="note">'+label+': '+fd(done,1)+' of '+fd(goal,0)+' '+uu()+(done>=goal?'. Goal reached.':'. '+fd(goal-done,1)+' '+uu()+' to go.')+'</p>';
}
function gearTotals(A){
  const t={};A.forEach(a=>{if(a.gear)t[a.gear]=(t[a.gear]||0)+a.dist});
  Object.keys(GEAR).forEach(n=>{if(!(n in t))t[n]=0});
  Object.keys(t).forEach(n=>{t[n]+=(GEAR[n]&&GEAR[n].start)||0});
  return t;
}
function gearAlerts(A){
  const tot=gearTotals(A),recent=A.filter(a=>a.dn>=todayDn()-60&&a.gear).map(a=>a.gear),used=new Set(recent),out=[];
  Object.keys(tot).forEach(n=>{const g=GEAR[n];if(!g||!(g.limit>0)||!used.has(n))return;const p=tot[n]/g.limit;if(p>=.9)out.push({n,p,left:g.limit-tot[n]})});
  return out;
}
/* weeks in a row with at least one activity; a week that has just started does not break the run */
function weekStreak(A,ws){
  const W=new Set(A.map(a=>weekStartDn(a.dn)));
  let n=0;for(let s=W.has(ws)?ws:ws-7;W.has(s);s-=7)n++;
  return n;
}
let homePane=0;
function renderHome(){
  const A=uacts(),b=$('homeBody');
  $('hPip').hidden=!gearAlerts(A).length;
  if(!A.length){
    b.innerHTML='<section class="card empty-card"><h3>Nothing here yet</h3><p class="note">Record an activity with GPS, or load the export you downloaded from Strava to see your activities, records and recap.</p><button class="btn big" type="button" data-go="rec"><span class="l1">Record an activity</span></button><button class="btn big ghost" type="button" data-go="load"><span class="l1">Load my Strava export</span></button></section>';
    return;
  }
  const t=todayDn(),ws=weekStartDn(t),W0=inWeek(A,ws).filter(a=>a.dn<=t),streak=weekStreak(A,ws);
  const bars=[0,0,0,0,0,0,0];W0.forEach(a=>{bars[a.dn-ws]+=a.dist>0?a.dist:a.time*1.2});
  const mx=Math.max(1,...bars),dl=['M','T','W','T','F','S','S'],todayIx=t-ws;
  let h='<section class="homeweek"><div class="swipe" id="swipe">'
    +'<div class="pane" aria-label="This week"><h3>This week</h3><div><span class="big-n">'+fd(sumD(W0),1)+'</span><span class="unit">'+uu()+'</span></div>'
    +'<div class="kv"><div><b>'+durTxt(sumT(W0))+'</b><span>Time</span></div><div><b>'+W0.length+'</b><span>'+(W0.length===1?'Activity':'Activities')+'</span></div><div><b>'+elevTxt(sumE(W0))+'</b><span>Climb</span></div></div></div>'
    +'<div class="pane" aria-label="Weekly streak"><h3>Weekly streak<small>'+streak+' '+(streak===1?'week':'weeks')+'</small></h3>'
    +'<div class="wkbars">'+bars.map((v,i)=>'<div'+(i===todayIx?' class="td"':'')+'><i class="'+(v>0?'':'z')+'" style="height:'+(v>0?Math.max(14,v/mx*100):0)+'%"></i><span>'+dl[i]+'</span></div>').join('')+'</div></div>'
    +'</div><div class="dots" aria-hidden="true"><i></i><i></i></div></section>';
  h+='<div class="feedh"><h2>Activities</h2><span class="note">'+W0.length+' this week</span></div>';
  h+=W0.length?'<div id="feed">'+W0.map(actCard).join('')+'</div>':'<p class="note">Nothing yet this week. Older activities are in You, under Log.</p>';
  b.innerHTML=h;
  const sw=$('swipe');
  const mark=()=>{homePane=sw.clientWidth?Math.round(sw.scrollLeft/sw.clientWidth):0;[...sw.nextElementSibling.children].forEach((d,i)=>d.classList.toggle('on',i===homePane))};
  sw.scrollLeft=homePane*sw.clientWidth;mark();
  sw.addEventListener('scroll',mark,{passive:true});
}
$('homeBody').addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');if(o){openDetail(o.dataset.open);return}
  const g=e.target.closest('[data-go]');if(g){if(g.dataset.go==='load')loadExport();else showTab(g.dataset.go)}
});

/* ---------- the + and bell buttons on Home ---------- */
function closePop(){
  const p=$('hPop');if(!p)return;p.hidden=true;p.dataset.k='';
  $('hAdd').setAttribute('aria-expanded','false');$('hBell').setAttribute('aria-expanded','false');
}
function alertsHtml(){
  const A=uacts(),out=[];
  gearAlerts(A).forEach(g=>out.push(esc(g.n)+(g.left<=0?' is past its '+fd(GEAR[g.n].limit,0)+' '+uu()+' limit. Time for a replacement.':' is at '+Math.round(g.p*100)+'% of its limit. About '+fd(g.left,0)+' '+uu()+' left.')));
  if(GOALS.w>0){const d=periodDone(A).w;out.push('Weekly goal: '+fd(d,1)+' of '+fd(GOALS.w,0)+' '+uu()+(d>=GOALS.w?'. Reached.':'. '+fd(GOALS.w-d,1)+' '+uu()+' to go.'))}
  return out.length?out.map(t=>'<p>'+t+'</p>').join(''):'<p>No alerts. Gear warnings and your weekly goal show up here.</p>';
}
function openPop(k){
  const p=$('hPop');
  if(!p.hidden&&p.dataset.k===k){closePop();return}
  closePop();p.dataset.k=k;
  p.innerHTML=k==='add'?'<button type="button" data-add="rec">Record an activity</button><button type="button" data-add="gpx">Import a GPX file</button><button type="button" data-add="export">Load my Strava export</button>':alertsHtml();
  p.hidden=false;$(k==='add'?'hAdd':'hBell').setAttribute('aria-expanded','true');
}
$('hAdd').addEventListener('click',()=>openPop('add'));
$('hBell').addEventListener('click',()=>openPop('bell'));
$('hPop').addEventListener('click',e=>{
  const x=e.target.closest('[data-add]');if(!x)return;closePop();
  if(x.dataset.add==='rec')showTab('rec');else if(x.dataset.add==='gpx')importGpx();else loadExport();
});
document.addEventListener('click',e=>{if(!e.target.closest('#hPop,#hAdd,#hBell'))closePop()});

/* ---------- GPS maths shared by the detail page and records ---------- */
function hav(a,b){const R=6371000,t=Math.PI/180,dl=(b[0]-a[0])*t,dn=(b[1]-a[1])*t,x=Math.sin(dl/2)**2+Math.cos(a[0]*t)*Math.cos(b[0]*t)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(x)))}
function track(pts){
  const d=[0],t=[pts[0][3]||0];
  for(let i=1;i<pts.length;i++){d.push(d[i-1]+hav(pts[i-1],pts[i]));t.push(pts[i][3])}
  return{d,t};
}
function timeAt(tr,x){   /* seconds at cumulative distance x */
  const d=tr.d;let lo=0,hi=d.length-1;
  if(x<=0)return tr.t[0];if(x>=d[hi])return tr.t[hi];
  while(hi-lo>1){const m=(lo+hi)>>1;if(d[m]<=x)lo=m;else hi=m}
  const f=(x-d[lo])/Math.max(1e-9,d[hi]-d[lo]);return tr.t[lo]+f*(tr.t[hi]-tr.t[lo]);
}
function bestEffort(tr,target){
  const n=tr.d.length,total=tr.d[n-1];if(total<target)return null;
  let best=Infinity;
  for(let i=0;i<n&&tr.d[i]+target<=total;i++){const e=timeAt(tr,tr.d[i]+target)-tr.t[i];if(e<best)best=e}
  return Number.isFinite(best)&&best>0?best:null;
}
function splits(pts,tr){
  const u=uf(),out=[],total=tr.d[tr.d.length-1];
  let prevT=tr.t[0],prevD=0;
  const elevAt=x=>{let lo=0,hi=tr.d.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(tr.d[m]<=x)lo=m;else hi=m}return pts[lo][2]||0};
  for(let k=1;k*u<=total+u*.12;k++){
    const x=Math.min(k*u,total),t=timeAt(tr,x),len=x-prevD;
    if(len<u*.12)break;
    out.push({n:k,len,sec:t-prevT,dEle:elevAt(x)-elevAt(prevD)});prevT=t;prevD=x;
  }
  return out;
}
function elevChart(pts,tr){
  const ys=pts.map(p=>p[2]);if(!ys.some(v=>v))return '';
  const sm=ys.map((v,i)=>{let s=0,c=0;for(let j=Math.max(0,i-4);j<=Math.min(ys.length-1,i+4);j++){s+=ys[j];c++}return s/c});
  const lo=Math.min(...sm),hi=Math.max(...sm);if(hi-lo<3)return '';
  const W=400,H=110,total=tr.d[tr.d.length-1],step=Math.max(1,Math.floor(pts.length/200));
  let line='';for(let i=0;i<pts.length;i+=step)line+=(line?' L':'M')+(tr.d[i]/total*W).toFixed(1)+' '+(H-8-(sm[i]-lo)/(hi-lo)*(H-26)).toFixed(1);
  const area=line+' L'+W+' '+H+' L0 '+H+' Z';
  return '<svg class="chart" viewBox="0 0 '+W+' '+(H+4)+'" role="img" aria-label="Elevation from '+Math.round(lo)+' to '+Math.round(hi)+' metres"><path d="'+area+'" style="fill:var(--hi)" opacity=".22"/><path d="'+line+'" fill="none" style="stroke:var(--hi)" stroke-width="2.5" stroke-linejoin="round"/></svg><div class="feedh"><span class="note">Low '+elevTxt(lo)+'</span><span class="note">High '+elevTxt(hi)+'</span></div>';
}
/* ---------- street map (OpenStreetMap tiles) ---------- */
const MAPK='sm-map',ROUTES={};let routeSeq=0;
const mapOn=()=>{try{return store.get(MAPK)!=='off'}catch(_){return true}};
const TILES=new Map();
function tileGet(z,x,y,cb){
  const k=z+'/'+x+'/'+y;let t=TILES.get(k);
  if(t&&t.fail&&Date.now()-t.fail>60000){TILES.delete(k);t=null}
  if(!t){
    if(TILES.size>240)TILES.delete(TILES.keys().next().value);
    t={img:new Image(),ok:false,fail:0,cbs:[]};TILES.set(k,t);
    const done=()=>{const l=t.cbs;t.cbs=[];l.forEach(f=>f())};
    t.img.onload=()=>{t.ok=true;done()};t.img.onerror=()=>{t.fail=Date.now();done()};
    t.img.src='https://tile.openstreetmap.org/'+k+'.png';
  }
  if(!t.ok&&!t.fail&&cb)t.cbs.push(cb);
  return t;
}
const mapX=lo=>(lo+180)/360;
const mapY=la=>{const s=Math.sin(Math.max(-85,Math.min(85,la))*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)};
function mapView(pts,w,h,pad,maxZ){
  let x0=1,x1=0,y0=1,y1=0;
  for(const p of pts){const x=mapX(p[1]),y=mapY(p[0]);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  const T=Math.round(w*.75);let z=maxZ;
  while(z>2&&((x1-x0)*Math.pow(2,z)*T>w-2*pad||(y1-y0)*Math.pow(2,z)*T>h-2*pad))z--;
  const n=Math.pow(2,z),cx=(x0+x1)/2*n,cy=(y0+y1)/2*n;
  return {z,n,T,cx,cy,pt:(la,lo)=>[(mapX(lo)*n-cx)*T+w/2,(mapY(la)*n-cy)*T+h/2]};
}
function paintMap(cv,pts,o){
  const c=cv.getContext('2d'),w=cv.width,h=cv.height;
  c.clearRect(0,0,w,h);
  let v=mapOn()&&navigator.onLine!==false?mapView(pts,w,h,o.pad,o.maxZ):null,got=0;
  if(v){
    let need=0,failed=0;
    const tx0=Math.floor(v.cx-w/2/v.T),tx1=Math.floor(v.cx+w/2/v.T),ty0=Math.floor(v.cy-h/2/v.T),ty1=Math.floor(v.cy+h/2/v.T);
    for(let ty=ty0;ty<=ty1;ty++){
      if(ty<0||ty>=v.n)continue;
      for(let tx=tx0;tx<=tx1;tx++){
        need++;
        const t=tileGet(v.z,((tx%v.n)+v.n)%v.n,ty,()=>{if(cv.isConnected)paintMap(cv,pts,o)});
        if(t.ok){c.drawImage(t.img,Math.round((tx-v.cx)*v.T+w/2),Math.round((ty-v.cy)*v.T+h/2),v.T+1,v.T+1);got++}else if(t.fail)failed++;
      }
    }
    if(need&&failed===need)v=null;
  }
  let P;
  if(v){const step=Math.max(1,Math.floor(pts.length/400));P=[];for(let i=0;i<pts.length;i+=step)P.push(v.pt(pts[i][0],pts[i][1]));const L=pts[pts.length-1];if((pts.length-1)%step)P.push(v.pt(L[0],L[1]))}
  else P=projectPts(pts,w,h,o.pad);
  const lw=o.lw,on=got>0;
  c.lineJoin='round';c.lineCap='round';
  if(P.length>1&&(pts.length>1)){
    if(on){c.lineWidth=lw+6;c.strokeStyle='rgba(255,255,255,.92)';c.beginPath();P.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.stroke()}
    c.lineWidth=lw;c.strokeStyle=on?'#2338F2':css('--hi');c.beginPath();P.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.stroke();
  }
  const dot=(q,col)=>{c.beginPath();c.arc(q[0],q[1],lw*1.5,0,Math.PI*2);c.fillStyle=col;c.fill();c.lineWidth=lw*.55;c.strokeStyle='#fff';c.stroke()};
  if(o.start&&P.length>1)dot(P[0],'#35C46B');
  dot(P[P.length-1],css('--hot'));
  if(on){
    const fs=Math.round(w/50);c.font='600 '+fs+'px "Hanken Grotesk",sans-serif';
    const tx='\u00A9 OpenStreetMap contributors',tw=c.measureText(tx).width;
    const m=fs*1.5,py=h-m*.6-fs*1.8;c.fillStyle='rgba(255,255,255,.85)';c.fillRect(w-m-tw-fs,py,tw+fs,fs*1.8);
    c.fillStyle='#333';c.textAlign='left';c.textBaseline='middle';c.fillText(tx,w-m-tw-fs*.5,py+fs*.9);c.textBaseline='alphabetic';
  }
}
function routeMap(pts){
  const id='rm'+(++routeSeq);ROUTES[id]=pts;
  return '<canvas class="routebox" id="'+id+'" data-rm="1" width="800" height="600" role="img" aria-label="Route on a map"></canvas>';
}
function paintRoutes(root){
  root.querySelectorAll('canvas[data-rm]').forEach(cv=>{const p=ROUTES[cv.id];if(p)paintMap(cv,p,{pad:70,maxZ:17,lw:10,start:true})});
}

/* ---------- activity page ---------- */
function gearOptions(sel){
  const names=Object.keys(gearTotals(S.sample?[]:S.acts)).sort();
  return '<option value="">No gear</option>'+names.map(n=>'<option value="'+esc(n)+'"'+(n===sel?' selected':'')+'>'+esc(n)+'</option>').join('');
}
function detailHtml(a,r){
  const pc=pace(a);
  const cells=[];
  if(a.dist>0)cells.push([fd(a.dist),uu()==='km'?'Kilometers':'Miles']);
  cells.push([durTxt(a.time),'Moving time']);
  if(a.dist>0)cells.push([pc.v,pc.l+' ('+pc.u+')']);
  if(a.elev>0)cells.push([elevTxt(a.elev),'Climb']);
  if(a.avgHr>0)cells.push([Math.round(a.avgHr),'Avg heart rate']);
  if(a.maxHr>0)cells.push([Math.round(a.maxHr),'Max heart rate']);
  if(a.cal>0)cells.push([num(a.cal),'Calories']);
  if(a.effort>0)cells.push([Math.round(a.effort),'Relative effort']);
  let h='<div class="bar"><button class="btn ghost small" type="button" data-back="1"><span class="l1">Back</span></button></div>';
  h+='<header class="stack"><h2>'+esc(a.name||defName(a))+'</h2><p class="note">'+esc(a.type)+' · '+esc(dateLine(a))+(a.gear?' · '+esc(a.gear):'')+'</p></header>';
  h+='<div class="stack"><section class="card"><div class="kv">'+cells.map(c=>'<div><b>'+c[0]+'</b><span>'+esc(c[1])+'</span></div>').join('')+'</div></section>';
  if(r&&r.pts&&r.pts.length>1){
    const tr=track(r.pts);
    h+='<section class="card"><h3>Route</h3>'+routeMap(r.pts)+'</section>';
    const ec=elevChart(r.pts,tr);if(ec)h+='<section class="card"><h3>Elevation</h3>'+ec+'</section>';
    const sp=splits(r.pts,tr);
    if(sp.length>1){
      const fast=Math.min(...sp.map(s=>s.sec/(s.len/uf()))),slow=Math.max(...sp.map(s=>s.sec/(s.len/uf())));
      h+='<section class="card"><h3>Splits per '+uu()+'</h3><div class="tbl">'+sp.map(s=>{
        const p=s.sec/(s.len/uf()),w=slow>fast?35+65*(slow-p)/(slow-fast):80;
        const lab=isRide(a.type)?num(3600/p,1):Math.floor(p/60)+':'+pad2(Math.round(p%60)===60?59:Math.round(p%60));
        return '<div class="r'+(p===fast?' best':'')+'"><span>'+(s.len<uf()*.98?num(s.len/uf(),2):s.n)+'</span><span class="sb" style="width:'+w.toFixed(0)+'%"></span><span>'+lab+'</span><span class="muted">'+(Math.abs(s.dEle)<.5?'0':(s.dEle>0?'+':'')+Math.round(S.unit==='mi'?s.dEle*3.28084:s.dEle))+'</span></div>'}).join('')+'</div><p class="note">Fastest split in orange. Elevation change on the right.</p></section>';
    }
    const be=[[1000,'1 km'],[5000,'5 km'],[10000,'10 km'],[21097.5,'Half marathon']].map(x=>[x[1],bestEffort(tr,x[0])]).filter(x=>x[1]);
    if(be.length)h+='<section class="card"><h3>Best efforts</h3><div class="kv">'+be.map(x=>'<div><b>'+clock(x[1])+'</b><span>'+x[0]+'</span></div>').join('')+'</div></section>';
  }
  if(r){
    h+='<section class="card field"><h3>Details</h3><label class="lbl" for="dName">Name</label><input type="text" id="dName" value="'+esc(r.name||'')+'" placeholder="'+esc(defName(a))+'" maxlength="60"><label class="lbl" for="dGear">Gear</label><select id="dGear">'+gearOptions(r.gear||'')+'</select></section>';
    h+='<section class="card"><h3>Send to Strava</h3><p class="note">6 Mile saves a GPX file and opens it in the Strava app, which asks you to save it as an activity. If Strava does not open, use Save GPX file and upload it at strava.com/upload/select.</p><div class="row2"><button class="btn" type="button" data-gpx="share"><span class="l1">Send to Strava</span></button><button class="btn ghost" type="button" data-gpx="save"><span class="l1">Save GPX file</span></button></div></section>';
    h+='<button class="link danger" type="button" data-del="1" id="dDel">Delete this activity</button>';
  }else{
    h+='<section class="card"><p class="note">This activity comes from your Strava export. The export file lists totals only, so the route and splits are not available here. Activities you record in 6 Mile keep their full route.</p></section>';
  }
  return h+'</div>';
}
function openDetail(key){
  const a=S.acts.find(x=>x.key===key);if(!a)return;
  const r=a.rid?R.list.find(x=>x.id===a.rid):null;
  DET=key;
  const sh=$('sheet');$('sheetBody').innerHTML=detailHtml(a,r);paintRoutes($('sheetBody'));sh.scrollTop=0;sh.classList.add('on');sh.setAttribute('aria-hidden','false');
}
function closeDetail(){DET=null;const sh=$('sheet');sh.classList.remove('on');sh.setAttribute('aria-hidden','true')}
const GPXT={Run:'running',Ride:'cycling',Walk:'walking',Hike:'hiking'};
function gpxOf(r){
  const x=s=>esc(s),iso=ms=>new Date(ms).toISOString();
  const pts=r.pts.map(p=>'<trkpt lat="'+p[0]+'" lon="'+p[1]+'">'+(p[2]?'<ele>'+p[2]+'</ele>':'')+'<time>'+iso(r.start+p[3]*1000)+'</time></trkpt>').join('');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="6 Mile" xmlns="http://www.topografix.com/GPX/1/1"><metadata><time>'+iso(r.start)+'</time></metadata><trk><name>'+x(r.name||defName(recToAct(r)))+'</name><type>'+(GPXT[r.type]||'running')+'</type><trkseg>'+pts+'</trkseg></trk></gpx>';
}
function gpxName(r){return (r.name||defName(recToAct(r))).replace(/[^A-Za-z0-9 ._-]/g,'').trim().replace(/\s+/g,'_').slice(0,40)+'_'+new Date(r.start).toISOString().slice(0,10)+'.gpx'}
$('sheet').addEventListener('click',e=>{
  if(e.target.closest('[data-back]')){closeDetail();return}
  const g=e.target.closest('[data-gpx]');
  if(g&&DET){
    const a=S.acts.find(x=>x.key===DET),r=a&&R.list.find(x=>x.id===a.rid);if(!r)return;
    if(!AND||!AND.shareGpx){toast('Exporting needs the 6 Mile app.');return}
    const ok=AND.shareGpx(gpxName(r),gpxOf(r),g.dataset.gpx);
    if(!ok)toast('Could not save the GPX file.',4200);
    else if(g.dataset.gpx==='save')toast('Saved to Downloads/SixMile.');
    return;
  }
  const d=e.target.closest('[data-del]');
  if(d&&DET){
    if(!d.dataset.sure){d.dataset.sure='1';d.textContent='Tap again to delete for good';setTimeout(()=>{if(d.isConnected){delete d.dataset.sure;d.textContent='Delete this activity'}},4000);return}
    const a=S.acts.find(x=>x.key===DET);R.list=R.list.filter(x=>!a||x.id!==a.rid);saveRecList();syncRec();closeDetail();toast('Deleted.');
  }
});
$('sheet').addEventListener('change',e=>{
  if(!DET)return;const a=S.acts.find(x=>x.key===DET),r=a&&R.list.find(x=>x.id===a.rid);if(!r)return;
  if(e.target.id==='dName'){r.name=e.target.value.trim();saveRecList();const k=DET;syncRec();DET=k;const h2=$('sheetBody').querySelector('h2');if(h2){const a2=S.acts.find(x=>x.key===k);if(a2)h2.textContent=a2.name||defName(a2)}}
  if(e.target.id==='dGear'){r.gear=e.target.value;saveRecList();const k=DET;syncRec();DET=k}
});

/* ---------- Record ---------- */
const REC={s:'idle',type:jget(KEY.rtype,'Run'),done:null,n:0,route:[]};
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#2338F2';
function setRecView(v){$('recIdle').hidden=v!=='idle';$('recLive').hidden=v!=='live';$('recDone').hidden=v!=='done'}
function renderRecIdle(){
  setRecView('idle');
  const tp=$('recTypes');tp.innerHTML='';
  ['Run','Walk','Ride','Hike'].forEach(t=>tp.appendChild(chip(t,REC.type===t,()=>{REC.type=t;jset(KEY.rtype,t);renderRecIdle()})));
  let perm=false;try{perm=!!(AND&&AND.recPerm&&AND.recPerm())}catch(_){}
  const g=$('recGps'),b=$('recStart');
  if(!AND||!AND.recStart){g.textContent='Recording needs the 6 Mile app on your phone.';b.disabled=true;b.textContent='Start';return}
  b.disabled=false;
  if(!perm){g.textContent='Allow location so 6 Mile can track your route while you record.';b.textContent='Allow location'}
  else{g.textContent='Wait for a GPS signal outdoors, then tap Start. Recording continues with the screen off.';b.textContent='Start'}
}
function enterRec(){
  if(REC.s==='review'&&REC.done){setRecView('done');}
  else if(REC.s==='rec'||REC.s==='pause')setRecView('live');
  else renderRecIdle();
  tickRec(true);tickMusic();
}
function leaveRec(){}
$('recStart').addEventListener('click',()=>{
  let perm=false;try{perm=!!AND.recPerm()}catch(_){}
  if(!perm){AND.recRequestPerm();return}
  let ok=false;try{ok=!!AND.recStart(REC.type)}catch(_){}
  if(!ok){toast('Could not start recording. Check that location is on.',4600);return}
  REC.s='rec';REC.route=[];REC.n=0;REC.lastRoute=0;$('recAsk').hidden=true;$('recPause').textContent='Pause';$('rcTime').textContent='0:00';
  setRecView('live');applyLive({s:'rec',el:0,dist:0,acc:-1,spd:0,n:0,fix:false});
});
window.onNativePerm=function(ok){
  if(TAB==='rec'&&REC.s==='idle')renderRecIdle();
  toast(ok?'Location allowed. Tap Start when you are ready.':'Location is off for 6 Mile. Allow it in Android settings to record.',ok?3200:5200);
};
function applyLive(st){
  $('rcTime').textContent=clock(st.el);
  $('rcDist').textContent=fd(st.dist,2);$('rcDistU').textContent=uu()==='km'?'Kilometers':'Miles';
  const ride=isRide(REC.type);
  $('rcPace').textContent=ride?speedTxt(st.el,st.dist):paceTxt(st.el,st.dist);
  $('rcPaceU').textContent=(ride?'Avg speed ':'Avg pace ')+(ride?(uu()==='km'?'km/h':'mph'):'/'+uu());
  $('rcSpd').textContent=num(st.spd*3.6/(uu()==='km'?1:1.609344),1);
  $('rcSpd').nextElementSibling.textContent=(uu()==='km'?'km/h':'mph')+' now';
  $('recPause').textContent=st.s==='pause'?'Resume':'Pause';
  $('rcFix').textContent=st.s==='pause'?'Paused. Your time and distance are on hold.':st.fix?'GPS signal good, accurate to about '+Math.max(1,Math.round(st.acc))+' m.':'Waiting for GPS. Stay outdoors with a clear view of the sky.';
}
function drawRoute(cv,pts,cur){
  const P=pts&&pts.length>1?pts:(cur?[cur]:null);
  if(!P){const c=cv.getContext('2d'),w=cv.width,h=cv.height;c.clearRect(0,0,w,h);c.fillStyle=css('--muted');c.font='500 26px "Hanken Grotesk",sans-serif';c.textAlign='center';c.fillText('The map appears once GPS finds you',w/2,h/2+8);return}
  paintMap(cv,P,{pad:80,maxZ:17,lw:9});
}
let musTick=0;
function tickRec(force){
  if(document.hidden||!AND||!AND.recState)return;
  if(!force&&TAB!=='rec'&&REC.s!=='rec'&&REC.s!=='pause')return;
  let st;try{st=JSON.parse(AND.recState())}catch(_){return}
  if(st.s==='idle'){
    if(REC.s==='rec'||REC.s==='pause'){REC.s='idle';if(TAB==='rec')renderRecIdle()}
  }else{
    if(REC.s!==st.s){const was=REC.s;REC.s=st.s;if(TAB==='rec'&&was!=='rec'&&was!=='pause')setRecView('live')}
    if(TAB==='rec'){
      applyLive(st);
      if(Date.now()-(REC.lastRoute||0)>3000){REC.lastRoute=Date.now();try{REC.route=JSON.parse(AND.recRoute())}catch(_){}drawRoute($('rcMap'),REC.route,(st.lat||st.lon)?[st.lat,st.lon]:null)}
    }
  }
  if(TAB==='rec'&&++musTick%3===0)tickMusic();
}
$('recPause').addEventListener('click',()=>{
  try{if(REC.s==='pause'){AND.recResume();REC.s='rec'}else{AND.recPause();REC.s='pause'}}catch(_){}
  tickRec(true);
});
$('recFinish').addEventListener('click',()=>{$('recAsk').hidden=false;$('recAsk').scrollIntoView({block:'nearest',behavior:'smooth'})});
$('recKeep').addEventListener('click',()=>{$('recAsk').hidden=true});
$('recDrop').addEventListener('click',()=>{try{AND.recDiscard()}catch(_){}REC.s='idle';$('recAsk').hidden=true;renderRecIdle();toast('Discarded.')});
$('recSave').addEventListener('click',()=>{
  let j='';try{j=AND.recStop()}catch(_){}
  $('recAsk').hidden=true;
  let r=null;try{r=j?JSON.parse(j):null}catch(_){}
  if(!r||!(r.dist>=20)){REC.s='idle';renderRecIdle();toast(r?'That was too short to save.':'Nothing was recorded.',4200);return}
  r.name='';r.gear='';REC.s='review';REC.done=r;renderReview();
});
function renderReview(){
  const r=REC.done;if(!r)return;setRecView('done');
  const a=recToAct(r),pc=pace(a);
  $('recDone').innerHTML='<section class="card"><h3>Nice work</h3><div class="kv"><div><b>'+fd(r.dist)+'</b><span>'+(uu()==='km'?'Kilometers':'Miles')+'</span></div><div><b>'+durTxt(r.el)+'</b><span>Moving time</span></div><div><b>'+pc.v+'</b><span>'+pc.l+' ('+pc.u+')</span></div></div>'+(r.pts.length>1?routeMap(r.pts):'')+'</section>'
   +'<section class="card field"><h3>Save it</h3><label class="lbl" for="rName">Name</label><input type="text" id="rName" maxlength="60" placeholder="'+esc(defName(a))+'"><label class="lbl" for="rGear">Gear</label><select id="rGear">'+gearOptions('')+'</select></section>'
   +'<div class="row2"><button class="btn big ghost" type="button" id="rDrop"><span class="l1">Discard</span></button><button class="btn big" type="button" id="rSave"><span class="l1">Save activity</span></button></div>';
  paintRoutes($('recDone'));
}
$('recDone').addEventListener('click',e=>{
  if(e.target.closest('#rDrop')){REC.done=null;REC.s='idle';renderRecIdle();toast('Discarded.');return}
  if(e.target.closest('#rSave')){
    const r=REC.done;if(!r)return;
    r.name=$('rName').value.trim();r.gear=$('rGear').value;
    R.list.unshift(r);const ok=saveRecList();
    REC.done=null;REC.s='idle';syncRec();
    toast(ok?'Saved.':'Saved for now, but not written to storage.');showTab('home');openDetail(r.id);
  }
});

/* GPX import */
function parseGpx(text,fallback){
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw new Error('xml');
  let nodes=[...doc.getElementsByTagName('trkpt')];if(!nodes.length)nodes=[...doc.getElementsByTagName('rtept')];
  const raw=[];
  for(const n of nodes){
    const la=parseFloat(n.getAttribute('lat')),lo=parseFloat(n.getAttribute('lon'));
    const e=n.getElementsByTagName('ele')[0],t=n.getElementsByTagName('time')[0];
    if(!Number.isFinite(la)||!Number.isFinite(lo)||!t)continue;
    const ms=Date.parse(t.textContent.trim());if(!Number.isFinite(ms))continue;
    raw.push([la,lo,e?parseFloat(e.textContent)||0:0,ms]);
  }
  if(raw.length<2)throw new Error(nodes.length?'notime':'nopts');
  raw.sort((a,b)=>a[3]-b[3]);
  const start=raw[0][3],pts=[];let dist=0,tt=0,last=null,lastKept=-9;
  for(let i=0;i<raw.length;i++){
    const p=raw[i];
    if(last){const dt=(p[3]-last[3])/1000;if(dt<=0)continue;const d=hav(last,p);if(d/dt>25)continue;dist+=d;if(dt<=30)tt+=dt}
    last=p;
    if(tt-lastKept>=1||i===raw.length-1||!pts.length){pts.push([+p[0].toFixed(6),+p[1].toFixed(6),Math.round(p[2]*10)/10,Math.round(tt*10)/10]);lastKept=tt}
  }
  if(dist<50)throw new Error('short');
  let gain=0,acc=0;const ys=pts.map(p=>p[2]);
  const sm=ys.map((v,i)=>{let s=0,c=0;for(let j=Math.max(0,i-2);j<=Math.min(ys.length-1,i+2);j++){s+=ys[j];c++}return s/c});
  for(let i=1;i<sm.length;i++){const d=sm[i]-sm[i-1];if(d>0){acc+=d;if(acc>=2){gain+=acc;acc=0}}else acc=Math.max(0,acc+d)}
  const ty=((doc.querySelector('trk > type')||{}).textContent||'').toLowerCase();
  const nm=((doc.querySelector('trk > name')||doc.querySelector('metadata > name')||{}).textContent||'').trim();
  const type=/cycl|bik|ride/.test(ty)?'Ride':/walk/.test(ty)?'Walk':/hik/.test(ty)?'Hike':/run/.test(ty)?'Run':(dist/Math.max(1,tt)>6?'Ride':'Run');
  return{id:'r'+start,type,start,el:Math.round(tt),dist:Math.round(dist),gain:Math.round(gain),name:nm&&nm.length<=60?nm:(fallback||''),gear:'',pts};
}
window.onNativeGpx=function(name){
  try{
    const b=atob(window.__ng||'');window.__ng='';
    const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
    const r=parseGpx(new TextDecoder('utf-8').decode(u),String(name||'').replace(/\.gpx$/i,''));
    if(R.list.some(x=>x.id===r.id)){toast('You already have this activity.');return}
    R.list.unshift(r);saveRecList();syncRec();toast('Imported '+fd(r.dist,1)+' '+uu()+'.');showTab('home');openDetail(r.id);
  }catch(e){
    toast({xml:'That does not look like a GPX file.',notime:'That GPX file has no timestamps, so it cannot be used.',nopts:'No track points were found in that file.',short:'That track is too short to import.'}[e.message]||'Could not read that file.',5000);
  }
};
window.onNativeGpxError=function(code){if(code==='cancel')return;toast(code==='big'?'That file is too large.':'Could not read that file.',4200)};
function importGpx(){if(AND&&AND.pickGpx)AND.pickGpx();else toast('Importing needs the 6 Mile app.')}
$('recImport').addEventListener('click',importGpx);

/* ---------- Music ---------- */
function tickMusic(){
  const np=$('npBox');
  if(!AND||!AND.musicNow){np.innerHTML='<b>Music</b><span>Music controls need the 6 Mile app.</span>';return}
  let m={ok:false};try{m=JSON.parse(AND.musicNow())}catch(_){}
  const on=!!(m.ok&&m.playing);
  np.innerHTML=on?'<b>Music is playing</b><span>Use the buttons to skip or pause. They work with any music app.</span>':'<b>Nothing playing</b><span>Start a song in any music app, then control it from here.</span>';
  $('mPlay').querySelector('svg').innerHTML=on?'<path d="M8 5v14M16 5v14" style="stroke-width:3.4"/>':'<path d="M8 5.5v13l11-6.5z"/>';
}
const mkey=k=>{let ok=false;try{ok=!!(AND&&AND.musicKey&&AND.musicKey(k))}catch(_){}if(!ok)toast('Music controls need the 6 Mile app.');setTimeout(tickMusic,700)};
$('mPrev').addEventListener('click',()=>mkey('prev'));
$('mPlay').addEventListener('click',()=>mkey('play_pause'));
$('mNext').addEventListener('click',()=>mkey('next'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tickRec(true);if(TAB==='rec')tickMusic()}});

/* ---------- You ---------- */
const YSUBS=[['story','Story'],['coach','Coach'],['records','Records'],['goals','Goals'],['gear','Gear'],['log','Log']];
let RSEL=null,LOGDAY=null;
const MONF=['January','February','March','April','May','June','July','August','September','October','November','December'];
const dnDate=dn=>{const d=new Date(dn*864e5);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())};
const shortDay=dn=>dnDate(dn).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
function emptyYou(){return '<section class="card empty-card"><h3>Nothing to show yet</h3><p class="note">Record an activity or load your Strava export and this page fills in.</p><button class="btn big" type="button" data-go="rec"><span class="l1">Record an activity</span></button><button class="btn big ghost" type="button" data-go="load"><span class="l1">Load my Strava export</span></button></section>'}
function renderYou(){
  const A=uacts(),set=youSub==='settings';
  $('youTag').textContent=set?'Settings':A.length?num(A.length)+' activities on this phone':'Story, coach, records and your training log.';
  const tabs=$('youTabs'),at=tabs.scrollLeft;tabs.innerHTML='';
  YSUBS.forEach(([k,l])=>tabs.appendChild(chip(l,k===youSub,()=>showYou(k))));
  tabs.scrollLeft=at;
  $('youGear').setAttribute('aria-pressed',String(set));
  const b=$('youBody');
  $('secStory').hidden=youSub!=='story';$('secCoach').hidden=youSub!=='coach';
  b.hidden=youSub==='story'||youSub==='coach';
  /* once an export is loaded, changing it belongs in Settings */
  $('source').classList.toggle('loaded',!S.sample);
  if(youSub==='story')updateCount();
  else if(youSub==='coach')renderCoach();
  else({records:recordsHtml,goals:goalsHtml,gear:gearHtml,log:logHtml,settings:settingsHtml})[youSub](A,b);
}
$('youGear').addEventListener('click',()=>{
  if(youSub==='settings'){showYou(youBack);return}
  youBack=youSub;showYou('settings');
});
function recRow(label,value,sub,key){return '<button class="rec" type="button"'+(key?' data-open="'+esc(key)+'"':' disabled')+'><span class="t">'+esc(label)+'</span><b>'+value+'</b><span>'+esc(sub||'')+'</span></button>'}
function groupBest(L,keyFn){const m={};L.forEach(a=>{const k=keyFn(a);m[k]=(m[k]||0)+a.dist});let bk=null;Object.keys(m).forEach(k=>{if(bk==null||m[k]>m[bk])bk=k});return bk==null?null:{k:bk,v:m[bk]}}
function recordsHtml(A,b){
  if(!A.length){b.innerHTML=emptyYou();return}
  const counts={};A.forEach(a=>{counts[a.type]=(counts[a.type]||0)+1});
  const types=Object.keys(counts).sort((x,y)=>counts[y]-counts[x]);
  if(!RSEL||!counts[RSEL])RSEL=types.find(t=>sumD(A.filter(a=>a.type===t))>0)||types[0];
  const ride=isRide(RSEL),foot=isFoot(RSEL);
  /* Strava exports can hold GPS glitches, such as 21 km in 12 minutes. Leave those out of the records. */
  const ok=a=>!(a.dist>0&&a.time>0)||(foot?a.time/a.dist*1000>=150:ride?a.dist/a.time*3.6<=75:true);
  const all=A.filter(a=>a.type===RSEL),L=all.filter(ok),skipped=all.length-L.length;
  let h='<div class="chips scroll" role="group" aria-label="Sport">'+types.map(t=>'<button type="button" class="chip" data-rt="'+esc(t)+'" aria-pressed="'+(t===RSEL)+'">'+esc(t)+'</button>').join('')+'</div>';
  const best=(f,pick)=>L.filter(f).reduce((m,a)=>m==null||pick(a,m)?a:m,null);
  let rows='';
  const ld=best(a=>a.dist>0,(a,m)=>a.dist>m.dist);if(ld)rows+=recRow('Longest distance',fd(ld.dist,2)+' '+uu(),dateLine(ld),ld.key);
  const lt=best(a=>a.time>0,(a,m)=>a.time>m.time);if(lt)rows+=recRow('Longest time',durTxt(lt.time),dateLine(lt),lt.key);
  const bc=best(a=>a.elev>0,(a,m)=>a.elev>m.elev);if(bc)rows+=recRow('Biggest climb',elevTxt(bc.elev),dateLine(bc),bc.key);
  if(ride){const f=best(a=>a.dist>=10000&&a.time>0,(a,m)=>a.dist/a.time>m.dist/m.time);if(f)rows+=recRow('Fastest average speed',speedTxt(f.time,f.dist)+' '+(uu()==='km'?'km/h':'mph'),'Rides of 10 km or more. '+dateLine(f),f.key)}
  else if(foot){const f=best(a=>a.dist>=3000&&a.time>0,(a,m)=>a.time/a.dist<m.time/m.dist);if(f)rows+=recRow('Fastest average pace',paceTxt(f.time,f.dist)+' /'+uu(),'Efforts of 3 km or more. '+dateLine(f),f.key)}
  const bw=groupBest(L,a=>weekStartDn(a.dn));if(bw&&bw.v>0)rows+=recRow('Best week',fd(bw.v,1)+' '+uu(),'Week of '+shortDay(+bw.k));
  const bm=groupBest(L,a=>a.y*12+a.m);if(bm&&bm.v>0){const k=+bm.k;rows+=recRow('Best month',fd(bm.v,1)+' '+uu(),MONF[k%12]+' '+Math.floor(k/12))}
  const days=[...new Set(A.map(a=>a.dn))].sort((x,y)=>x-y);let bs=0,bsEnd=0,run=0;
  days.forEach((d,i)=>{run=i&&d===days[i-1]+1?run+1:1;if(run>bs){bs=run;bsEnd=d}});
  if(bs>1)rows+=recRow('Longest streak, any sport',bs+' days',shortDay(bsEnd-bs+1)+' to '+shortDay(bsEnd));
  rows+=recRow('All time',fd(sumD(L),0)+' '+uu(),L.length+' '+(L.length===1?'activity':'activities')+', '+durTxt(sumT(L)));
  h+='<section class="card flat"><h3>Personal records, '+esc(RSEL)+'</h3><div>'+rows+'</div>'+(skipped?'<p class="note">Left out '+skipped+' '+(skipped===1?'activity':'activities')+' with an impossible speed, probably a GPS error.</p>':'')+'</section>';
  const gps=R.list.filter(r=>r.type===RSEL&&r.pts&&r.pts.length>1);
  if(gps.length){
    const trs=gps.map(r=>({r,tr:track(r.pts)}));
    const eff=[[1000,'1 km'],[5000,'5 km'],[10000,'10 km'],[21097.5,'Half marathon']].map(([m,l])=>{let bt=null,br=null;trs.forEach(x=>{const t=bestEffort(x.tr,m);if(t&&(bt==null||t<bt)){bt=t;br=x.r}});return bt?recRow(l,clock(bt),dateLine(recToAct(br)),br.id):''}).join('');
    if(eff)h+='<section class="card"><h3>Best efforts</h3><div>'+eff+'</div><p class="note">Worked out from the GPS tracks you recorded or imported in 6 Mile.</p></section>';
  }
  b.innerHTML=h;
}
function periodDone(A){
  const n=new Date(),ws=weekStartDn(todayDn());
  return{w:sumD(inWeek(A,ws)),m:sumD(A.filter(a=>a.y===n.getFullYear()&&a.m===n.getMonth())),y:sumD(A.filter(a=>a.y===n.getFullYear()))};
}
function goalsHtml(A,b){
  const d=periodDone(A),n=new Date();
  const row=(k,label,done)=>{
    const g=GOALS[k]||0;
    return '<section class="card field"><h3>'+label+'</h3><div class="row2"><div><span class="lbl">Done</span><p class="big-n" style="font-size:34px">'+fd(done,1)+'<span class="unit">'+uu()+'</span></p></div><div><label class="lbl" for="g_'+k+'">Goal ('+uu()+')</label><input class="num" id="g_'+k+'" data-goal="'+k+'" inputmode="decimal" value="'+(g>0?+(g/uf()).toFixed(1):'')+'" placeholder="Not set"></div></div>'+goalBar(done,g,label.replace('This ','')+' goal')+'</section>';
  };
  let h=row('w','This week',d.w)+row('m','This month',d.m)+row('y','This year',d.y);
  if(GOALS.y>0){
    const doy=Math.max(1,Math.round((Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(n.getFullYear(),0,0))/864e5)),proj=d.y/doy*365;
    h+='<p class="note">At your pace so far you finish the year at about '+fd(proj,0)+' '+uu()+(proj>=GOALS.y?', past your goal.':', short of your goal by '+fd(GOALS.y-proj,0)+' '+uu()+'.')+'</p>';
  }
  h+='<p class="note">Goals count distance from every sport.</p>';
  b.innerHTML=h;
}
function gearHtml(A,b){
  const tot=gearTotals(A),names=Object.keys(tot).sort((x,y)=>tot[y]-tot[x]),used=new Set(A.map(a=>a.gear).filter(Boolean));
  let h='';
  names.forEach(n=>{
    const g=GEAR[n]||{},lim=g.limit||0,p=lim>0?tot[n]/lim:0;
    h+='<section class="card gear field"><div class="top"><b>'+esc(n)+'</b><span class="muted">'+fd(tot[n],0)+' '+uu()+'</span></div>'
      +(lim>0?'<div class="prog'+(p>=.9?' warn':'')+'"><i style="width:'+Math.min(100,p*100).toFixed(1)+'%"></i></div><p class="note">'+(p>=1?'Past its limit. Time for a replacement.':p>=.9?'Replace soon. About '+fd(lim-tot[n],0)+' '+uu()+' left.':fd(lim-tot[n],0)+' '+uu()+' left before the limit.')+'</p>':'<p class="note">Set a limit to get a warning before it wears out.</p>')
      +'<label class="lbl" for="gl_'+esc(n)+'">Limit ('+uu()+')</label><input class="num" id="gl_'+esc(n)+'" data-glimit="'+esc(n)+'" inputmode="decimal" value="'+(lim>0?+(lim/uf()).toFixed(0):'')+'" placeholder="For example 800">'
      +(used.has(n)?'':'<button class="link danger" type="button" data-delgear="'+esc(n)+'">Remove</button>')+'</section>';
  });
  if(!names.length)h+='<section class="card"><h3>No gear yet</h3><p class="note">Shoes and bikes from your Strava export appear here with their total distance. You can also add your own below and pick them when you save a recording.</p></section>';
  h+='<section class="card field"><h3>Add gear</h3><label class="lbl" for="gaName">Name</label><input type="text" id="gaName" maxlength="40" placeholder="For example Pegasus 41"><div class="row2"><div><label class="lbl" for="gaLim">Limit ('+uu()+')</label><input class="num" id="gaLim" inputmode="decimal" placeholder="800"></div><div><label class="lbl" for="gaStart">Already used ('+uu()+')</label><input class="num" id="gaStart" inputmode="decimal" placeholder="0"></div></div><button class="btn" type="button" data-addgear="1"><span class="l1">Add gear</span></button></section>';
  b.innerHTML=h;
}
function logHtml(A,b){
  if(!A.length){b.innerHTML=emptyYou();return}
  const t=todayDn(),ws=weekStartDn(t),first=ws-25*7,by={};
  A.forEach(a=>{if(a.dn>=first)(by[a.dn]=by[a.dn]||[]).push(a)});
  const lvl=L=>{if(!L)return 0;const s=sumD(L)/1000+(sumD(L)>0?0:sumT(L)/3600*6);return s>=15?4:s>=8?3:s>=3?2:1};
  let cells='';
  for(let c=0;c<26;c++)for(let r=0;r<7;r++){const dn=first+c*7+r,fut=dn>t;cells+='<i class="l'+lvl(by[dn])+(LOGDAY===dn?' sel':'')+'" data-day="'+dn+'"'+(fut?' style="visibility:hidden"':'')+' title="'+esc(shortDay(dn))+'"></i>'}
  let h='<section class="card"><h3>Last 26 weeks</h3><div class="hm" role="img" aria-label="Calendar of your activity over the last 26 weeks">'+cells+'</div><p class="note">'+(LOGDAY!=null?esc(shortDay(LOGDAY))+': '+((by[LOGDAY]||[]).length||'no')+' '+((by[LOGDAY]||[]).length===1?'activity':'activities')+'.':'Darker squares are bigger days. Tap one to see it.')+'</p></section>';
  if(LOGDAY!=null&&(by[LOGDAY]||[]).length)h+='<div>'+by[LOGDAY].map(actCard).join('')+'</div>';
  const wk=[];for(let i=11;i>=0;i--){const s=ws-i*7;wk.push({s,v:sumD(inWeek(A,s))})}
  const mx=Math.max(1,...wk.map(w=>w.v)),W=400,H=150,bw=W/12;
  h+='<section class="card"><h3>Weekly distance</h3><svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Distance for each of the last 12 weeks">'
    +wk.map((w,i)=>{const bh=w.v/mx*(H-48),x=i*bw+5,y=H-24-bh;return '<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+(bw-10).toFixed(1)+'" height="'+Math.max(2,bh).toFixed(1)+'" rx="5" style="fill:var(--hi)" opacity="'+(i===11?1:.55)+'"/>'
      +(w.v>0?'<text x="'+(x+(bw-10)/2).toFixed(1)+'" y="'+(y-5).toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700" style="fill:var(--fg)">'+num(w.v/uf(),0)+'</text>':'')
      +'<text x="'+(x+(bw-10)/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" font-size="9" style="fill:var(--muted)">'+(dnDate(w.s).getDate()+'/'+(dnDate(w.s).getMonth()+1))+'</text>'}).join('')
    +'</svg><p class="note">Distance in '+uu()+' per week. Weeks start on Monday.</p></section>';
  const mo=[];const n=new Date();for(let i=5;i>=0;i--){const d=new Date(n.getFullYear(),n.getMonth()-i,1),L=A.filter(a=>a.y===d.getFullYear()&&a.m===d.getMonth());mo.push('<button class="rec" type="button" disabled><span class="t">'+MONF[d.getMonth()]+' '+d.getFullYear()+'</span><b>'+fd(sumD(L),0)+' '+uu()+'</b><span>'+L.length+' '+(L.length===1?'activity':'activities')+', '+durTxt(sumT(L))+'</span></button>')}
  h+='<section class="card flat"><h3>Month by month</h3><div>'+mo.reverse().join('')+'</div></section>';
  h+='<div class="feedh"><h2>All activities</h2><span class="note">'+num(A.length)+' in total</span></div><div id="allActs">'+A.slice(0,feedN).map(actCard).join('')+'</div>';
  if(A.length>feedN)h+='<button class="btn ghost big" type="button" data-more="1"><span class="l1">Show more</span></button>';
  b.innerHTML=h;
}
let armed='',armT=0;   /* destructive buttons ask for a second tap */
function confirmTap(k){
  if(armed===k){armed='';clearTimeout(armT);return true}
  armed=k;clearTimeout(armT);armT=setTimeout(()=>{armed='';if(TAB==='you')renderYou()},4000);return false;
}
function settingsHtml(A,b){
  const imp=S.sample?0:S.base.length;
  let h='<section class="card"><h3>Strava export</h3><p class="note">'+(imp?num(imp)+' activities from your export are saved on this phone.':'No export is loaded.')+' '+(R.list.length?num(R.list.length)+' recorded or imported as GPX here.':'')+'</p><div class="btnrow"><button class="btn" type="button" data-go="load"><span class="l1">'+(imp?'Change export':'Load export')+'</span></button>'+(imp?'<button class="btn ghost" type="button" data-unload="1"><span class="l1">'+(armed==='unload'?'Tap again to unload':'Unload')+'</span></button>':'')+'</div>'+(imp?'<p class="note">Unloading removes the export from 6 Mile. Your recordings and the zip on your phone stay.</p>':'')+'</section>';
  h+=modelSettingsHtml();
  h+='<section class="card"><h3>Import a GPX file</h3><p class="note">Add a track from a watch or another app. It becomes an activity with a route you can send to Strava.</p><div class="btnrow"><button class="btn ghost" type="button" data-importgpx="1"><span class="l1">Import a GPX file</span></button></div></section>';
  h+='<section class="card"><h3>Units</h3><div class="chips" role="group" aria-label="Units">'+['km','mi'].map(u=>'<button type="button" class="chip" data-unit="'+u+'" aria-pressed="'+(S.unit===u)+'">'+(u==='km'?'Kilometers':'Miles')+'</button>').join('')+'</div></section>';
  h+='<section class="card"><h3>Street map</h3><div class="chips" role="group" aria-label="Street map">'+[['on','On'],['off','Off']].map(m=>'<button type="button" class="chip" data-map="'+m[0]+'" aria-pressed="'+((mapOn()?'on':'off')===m[0])+'">'+m[1]+'</button>').join('')+'</div><p class="note">Maps load from OpenStreetMap over the internet. They only show the area around your route, and OpenStreetMap can see roughly where that is. Turn this off to draw routes as plain lines. Map data \u00A9 OpenStreetMap contributors.</p></section>';
  b.innerHTML=h;
}
function unloadExport(){
  try{if(AND&&AND.clearSaved)AND.clearSaved()}catch(_){}
  S.chal=[];setActs(sampleActs(),true);toast('Export unloaded.');
}
const youBody=$('youBody');
youBody.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');if(g){if(g.dataset.go==='load')loadExport();else showTab(g.dataset.go);return}
  const o=e.target.closest('[data-open]');if(o){openDetail(o.dataset.open);return}
  const rt=e.target.closest('[data-rt]');if(rt){RSEL=rt.dataset.rt;renderYou();return}
  const dy=e.target.closest('[data-day]');if(dy){const d=+dy.dataset.day;LOGDAY=LOGDAY===d?null:d;renderYou();return}
  if(e.target.closest('[data-more]')){feedN+=25;renderYou();return}
  if(e.target.closest('[data-unload]')){if(confirmTap('unload'))unloadExport();else renderYou();return}
  if(e.target.closest('[data-mdl]')){modelSettingsClick(e.target.closest('[data-mdl]').dataset.mdl);return}
  const u=e.target.closest('[data-unit]');if(u){$(u.dataset.unit==='mi'?'uMi':'uKm').click();return}
  const mp=e.target.closest('[data-map]');if(mp){try{store.set(MAPK,mp.dataset.map)}catch(_){}renderYou();return}
  if(e.target.closest('[data-importgpx]')){importGpx();return}
  const ag=e.target.closest('[data-addgear]');
  if(ag){
    const n=$('gaName').value.trim();if(!n){toast('Give the gear a name first.');return}
    const lim=parseFloat($('gaLim').value),st=parseFloat($('gaStart').value);
    GEAR[n]={limit:lim>0?lim*uf():0,start:st>0?st*uf():0};jset(KEY.gear,GEAR);renderYou();toast('Added '+n+'.');return;
  }
  const dg=e.target.closest('[data-delgear]');if(dg){delete GEAR[dg.dataset.delgear];jset(KEY.gear,GEAR);renderYou()}
});
youBody.addEventListener('change',e=>{
  const t=e.target,num_=parseFloat(String(t.value).replace(',','.'));
  if(t.dataset.goal){GOALS[t.dataset.goal]=num_>0?num_*uf():0;jset(KEY.goals,GOALS);renderYou();return}
  if(t.dataset.glimit){const n=t.dataset.glimit;GEAR[n]=Object.assign({start:0},GEAR[n]||{},{limit:num_>0?num_*uf():0});jset(KEY.gear,GEAR);renderYou()}
});

/* ---------- back key and start ---------- */
window.onBackKey=function(){
  if(view.classList.contains('on')){window.closeViewer&&window.closeViewer();return true}
  if(DET){closeDetail();return true}
  if(!$('hPop').hidden){closePop();return true}
  if(onCoach()&&CS.editing&&coachPlan()){CS.editing=false;renderCoach();return true}
  if(TAB==='you'&&youSub==='settings'){showYou(youBack);return true}
  if(TAB!=='home'){showTab('home');return true}
  return false;
};
const cb=$('coachBody');cb.addEventListener('click',coachClick);cb.addEventListener('input',coachInput);
(function init(){
  try{if(AND&&AND.loadRecorded){const l=JSON.parse(AND.loadRecorded()||'[]');if(Array.isArray(l))R.list=l.filter(r=>r&&r.id&&Array.isArray(r.pts))}}catch(_){}
  appReady=true;
  if(R.list.length)syncRec();
  try{if(AND&&AND.recState){const st=JSON.parse(AND.recState());if(st.s==='rec'||st.s==='pause')REC.s=st.s}}catch(_){}
  showTab('home');
  setInterval(tickRec,1000);
})();
