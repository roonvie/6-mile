/* ---------- state + UI ---------- */
const S={acts:[],base:[],chal:[],sample:true,year:null,month:null,type:null,unit:'km',name:''};
let imgs=[],gen=0,timer=null,idx=0,vi=0;
const deck=$('deck'),view=$('view'),viewImg=$('viewImg');
const AND=window.Android;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tick=()=>new Promise(r=>setTimeout(r,0));

function fontsReady(){
  const loads=['400 40px "Hanken Grotesk"','500 40px "Hanken Grotesk"','600 40px "Hanken Grotesk"','700 40px "Hanken Grotesk"','700 40px "Schibsted Grotesk"','800 40px "Schibsted Grotesk"'].map(f=>document.fonts.load(f));
  return Promise.race([Promise.all(loads),new Promise(r=>setTimeout(r,3000))]).catch(()=>{});
}
const yearsOf=()=>[...new Set(S.acts.map(a=>a.y))].sort((a,b)=>b-a);
const inYear=()=>S.acts.filter(a=>a.y===S.year);
const lastMonthOf=y=>{let m=-1;S.acts.forEach(a=>{if(a.y===y&&a.m>m)m=a.m});return m<0?0:m};

function chip(label,pressed,onClick,opts){
  const b=document.createElement('button');
  b.type='button';b.className='chip'+(opts&&opts.cls?' '+opts.cls:'');b.textContent=label;
  b.setAttribute('aria-pressed',String(pressed));
  if(opts&&opts.disabled)b.disabled=true;
  b.addEventListener('click',onClick);
  return b;
}
function buildControls(){
  const ys=yearsOf(),yr=inYear();
  const yEl=$('years');yEl.innerHTML='';yEl.hidden=ys.length<2;
  ys.forEach(y=>yEl.appendChild(chip(String(y),y===S.year,()=>{S.year=y;if(S.month!=null)S.month=lastMonthOf(y);buildControls();schedule()})));
  const mo=$('months');mo.innerHTML='';
  const md=$('mode');md.innerHTML='';
  md.appendChild(chip('Year',S.month==null,()=>{S.month=null;buildControls();schedule()}));
  md.appendChild(chip('Month',S.month!=null,()=>{if(S.month==null)S.month=lastMonthOf(S.year);buildControls();schedule()}));
  mo.hidden=S.month==null;
  MON.forEach((m,i)=>mo.appendChild(chip(m[0]+m.slice(1).toLowerCase(),S.month===i,()=>{S.month=i;buildControls();schedule()},{disabled:!yr.some(a=>a.m===i)})));
  const counts={};yr.forEach(a=>{counts[a.type]=(counts[a.type]||0)+1});
  if(S.type&&!counts[S.type])S.type=null;
  const tp=$('types');tp.innerHTML='';
  tp.appendChild(chip('All sports',S.type==null,()=>{S.type=null;buildControls();schedule()}));
  Object.keys(counts).sort((a,b)=>counts[b]-counts[a]).forEach(t=>tp.appendChild(chip(t,S.type===t,()=>{S.type=t;buildControls();schedule()})));
  $('uKm').setAttribute('aria-pressed',String(S.unit==='km'));
  $('uMi').setAttribute('aria-pressed',String(S.unit==='mi'));
}
function schedule(){clearTimeout(timer);timer=setTimeout(render,100)}
/* only errors and in-progress notes are shown; the idle status lines were removed */
function showMsg(t,isErr){const p=$('srcMsg'),show=!!isErr||/\u2026$/.test(t);p.textContent=show?t:'';p.hidden=!show;p.className='status'+(isErr?' err':'');if(isErr&&t)toast(t,5200)}

let cur=null;
/* t is null for a finished still, or seconds into the slide for motion */
function paint(c,i,t){
  const sl=cur.slides[i];
  AN.on=t!=null;AN.t=t||0;
  frame(c,sl.th,cur.D,i,cur.n,sl.cover,t,AN.dur);
  /* no progress bar is baked in (Instagram draws its own), so the content sits higher in the frame */
  c.save();if(!sl.cover)c.translate(0,-60);sl.draw(c,sl.th);c.restore();
  AN.on=false;
}
async function render(){
  const my=++gen;
  const base=S.acts.filter(a=>!S.type||a.type===S.type);
  const L=base.filter(a=>a.y===S.year&&(S.month==null||a.m===S.month));
  imgs=[];deck.innerHTML='';
  if(!L.length){
    const p=document.createElement('p');p.className='empty';p.textContent='No activities for this period and sport. Pick another month or sport.';
    deck.appendChild(p);$('count').textContent='0 / 0';return;
  }
  const now=new Date(),todayDn=dnOf(now.getFullYear(),now.getMonth(),now.getDate());
  const D={st:stats(L,S.year,S.month),all:base,type:S.type,year:S.year,month:S.month,isMonth:S.month!=null,unit:S.unit,name:S.name.trim(),sample:S.sample,prev:null,pm:null,todayDn};
  D.label=(D.isMonth?MON[S.month]+' ':'')+S.year+(S.type?' / '+S.type.toUpperCase():'');
  {
    const lastAct=L.reduce((m,a)=>Math.max(m,a.dn),0);
    if(D.isMonth){
      const dim=new Date(S.year,S.month+1,0).getDate(),end=dnOf(S.year,S.month,dim),cut=Math.min(end,Math.max(todayDn,lastAct));
      D.span=Math.max(1,cut-dnOf(S.year,S.month,1)+1);D.partial=cut<end;D.mspan=1;
    }else{
      const end=dnOf(S.year,11,31),cut=Math.min(end,Math.max(todayDn,lastAct));
      D.span=Math.max(1,cut-dnOf(S.year,0,1)+1);D.partial=cut<end;
      D.mspan=D.partial?Math.max(1,new Date(cut*864e5).getUTCMonth()+1):12;
    }
  }
  if(D.isMonth){
    const py=S.month===0?S.year-1:S.year,pm=(S.month+11)%12;
    const pl=base.filter(a=>a.y===py&&a.m===pm);
    if(pl.length){
      const pst=stats(pl,py,pm),useD=D.st.dist>0&&pst.dist>0;
      if((useD?pst.dist:pst.time)>0){D.prev=pst;D.pm=pm}
    }
  }
  if(!D.isMonth){
    /* compare like with like: only the months both years cover */
    const pl=base.filter(a=>a.y===S.year-1);
    if(pl.length){
      const m0=Math.min(...pl.map(a=>a.m)),m1=Math.min(D.partial?D.mspan-1:11,Math.max(...pl.map(a=>a.m)));
      const inR=a=>a.m>=m0&&a.m<=m1,cl=L.filter(inR),pl2=pl.filter(inR);
      if(cl.length&&pl2.length){
        const cs=stats(cl,S.year,null),ps=stats(pl2,S.year-1,null);
        if((cs.dist>0&&ps.dist>0)||(cs.time>0&&ps.time>0))D.yoy={cur:cs,prev:ps,py:S.year-1,m0,m1};
      }
    }
  }
  D.chal=S.type?[]:S.chal.filter(x=>x.done&&x.y===S.year&&(S.month==null||x.m===S.month));
  const slides=buildSlides(D),n=slides.length;
  cur={slides,D,n};
  /* Placeholders appear at once; each slide fades in as it is drawn. */
  const cards=slides.map((_,i)=>{
    const b=document.createElement('div');b.className='slide';b.setAttribute('role','button');b.tabIndex=-1;
    b.setAttribute('aria-label','Open slide '+(i+1)+' of '+n);deck.appendChild(b);return b;
  });
  idx=0;$('count').textContent='Making slides';
  if(AND)$('reelInfo').textContent='';
  await fontsReady();
  for(let i=0;i<n;i++){
    if(my!==gen)return;
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;
    const c=cv.getContext('2d');
    paint(c,i);
    const src=cv.toDataURL('image/png');
    imgs[i]=src;
    const im=new Image();im.alt='';im.src=src;cards[i].appendChild(im);
    cards[i].tabIndex=0;cards[i].onclick=()=>openView(i,cards[i]);
    cards[i].onkeydown=e=>{if(e.target===cards[i]&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openView(i,cards[i])}};
    if(AND){const pk=document.createElement('button');pk.type='button';pk.className='pick';pk.onclick=e=>{e.stopPropagation();toggleOff(i)};cards[i].appendChild(pk)}
    const pb=document.createElement('button');pb.type='button';pb.className='post';pb.textContent='Post';pb.setAttribute('aria-label','Post slide '+(i+1)+' to Instagram');
    pb.onclick=e=>{e.stopPropagation();postSlide(i,pb)};cards[i].appendChild(pb);
    requestAnimationFrame(()=>cards[i].classList.add('ready'));
    $('count').textContent='Making slide '+(i+1)+' of '+n;
    await tick();
  }
  if(my!==gen)return;
  updateCount();updateReel();
}

/* strip navigation */
const stepW=()=>{const f=deck.querySelector('.slide');return f?f.offsetWidth+12:1};
function updateCount(){
  if(!imgs.length)return;
  idx=Math.max(0,Math.min(imgs.length-1,Math.round(deck.scrollLeft/stepW())));
  $('count').textContent=(idx+1)+' / '+imgs.length;
}
function goto(i){
  i=Math.max(0,Math.min(imgs.length-1,i));
  deck.scrollTo({left:i*stepW(),behavior:reduced?'auto':'smooth'});
}
let raf=0;
deck.addEventListener('scroll',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(updateCount)});
$('prev').addEventListener('click',()=>goto(idx-1));
$('next').addEventListener('click',()=>goto(idx+1));

/* motion: the viewer plays the slide live, the exporter renders the same frames one by one */
const CLIP_DUR=5,CLIP_FPS=30,REEL_DUR=3.8,REEL_FPS=30;
let playRaf=0,playGen=0,busy=false;
function stopPlay(){cancelAnimationFrame(playRaf);playGen++}
function playView(){
  stopPlay();
  if(!cur||busy)return;
  const g=playGen,i=vi,cv=$('viewCv'),c=cv.getContext('2d'),sc=cv.width/W,t0=performance.now(),loop=CLIP_DUR+1.4;
  if(reduced){c.setTransform(sc,0,0,sc,0,0);paint(c,i);return}
  const tick=now=>{
    if(g!==playGen)return;
    const t=((now-t0)/1000)%loop;
    c.setTransform(sc,0,0,sc,0,0);AN.dur=CLIP_DUR;paint(c,i,Math.min(t,CLIP_DUR-.02));
    playRaf=requestAnimationFrame(tick);
  };
  playRaf=requestAnimationFrame(tick);
}
/* Render slides to frames and hand them to the app, which encodes an MP4.
   o: {w,h,fps,dur,name,mode,msg(text)} ; list: slide numbers in order. */
async function exportVideo(list,o){
  if(!AND||!AND.videoBegin){o.msg('Video needs the 6 Mile app on your phone.');return false}
  if(busy)return false;
  busy=true;stopPlay();
  const cv=document.createElement('canvas');cv.width=o.w;cv.height=o.h;
  const c=cv.getContext('2d',{alpha:false}),sc=o.w/W;
  /* a slide may carry its own length (the hook is short); the rest use o.dur */
  const durs=list.map(i=>(cur.slides[i]&&cur.slides[i].dur)||o.dur),pers=durs.map(d=>Math.round(d*o.fps)),total=pers.reduce((a,b)=>a+b,0);
  let k=0,ok=false;const t0=performance.now();
  try{
    if(!AND.videoBegin(o.w,o.h,o.fps,o.name))throw new Error('begin');
    for(let n=0;n<list.length;n++){
      const i=list[n],dur=durs[n],per=pers[n];
      for(let f=0;f<per;f++){
        c.setTransform(sc,0,0,sc,0,0);AN.dur=dur;paint(c,i,Math.min(f/o.fps,dur-.02));
        if(!AND.videoFrame(cv.toDataURL('image/jpeg',o.q||.88).slice(23)))throw new Error('frame');
        k++;
        if(k%4===0){
          const p=k/total,el=(performance.now()-t0)/1000;
          o.msg('Making video '+Math.round(p*100)+'%',p,p>.04?Math.max(0,el/p-el):null);
          await new Promise(r=>setTimeout(r,0));
        }
      }
    }
    o.msg('Finishing video',1,0);
    await new Promise(r=>setTimeout(r,30));
    ok=!!AND.videoEnd(o.mode);
  }catch(e){try{AND.videoAbort()}catch(_){}ok=false}
  busy=false;
  return ok;
}
const vidName=i=>'SixMile_'+S.year+(S.month!=null?'-'+pad2(S.month+1):'')+(S.type?'_'+S.type.replace(/\W+/g,''):'')+(i==null?'_story':'_'+pad2(i+1))+'.mp4';
/* which slides go into the full story video; a left-out slide stays in the deck */
let OFF=new Set();try{OFF=new Set(JSON.parse(store.get('sm-off')||'[]'))}catch(_){}
const slideDur=i=>(cur&&cur.slides[i]&&cur.slides[i].dur)||REEL_DUR;
const reelList=()=>cur?cur.slides.map((s,i)=>i).filter(i=>!OFF.has(cur.slides[i].id)):[];
const fmtSecs=s=>s<60?Math.round(s)+' s':Math.floor(s/60)+' min '+String(Math.round(s%60)).padStart(2,'0')+' s';
const DEF_HINT='Tap Post on any slide to send it to Instagram as a video. Tap the slide itself to watch it or save it.';
let hintTimer=0;
function setHint(t,back){clearTimeout(hintTimer);$('hint').textContent=t;if(back)hintTimer=setTimeout(()=>{$('hint').textContent=DEF_HINT},back)}
function updateReel(){
  if(!cur||!AND)return;
  const L=reelList(),n=cur.n,secs=L.reduce((a,i)=>a+slideDur(i),0);
  document.querySelectorAll('.slide').forEach((el,i)=>{
    const on=!OFF.has(cur.slides[i].id),pk=el.querySelector('.pick');
    el.classList.toggle('off',!on);
    if(pk){pk.textContent=on?'In video':'Left out';pk.setAttribute('aria-pressed',String(on));pk.setAttribute('aria-label',(on?'Leave slide ':'Put slide ')+(i+1)+(on?' out of the video':' back in the video'))}
  });
  $('reelInfo').textContent=L.length?(L.length===n?n+' slides in the video, '+fmtSecs(secs)+'.':L.length+' of '+n+' slides in the video, '+fmtSecs(secs)+'.')+' Tap In video on a slide to leave it out.':'No slides are in the video. Tap Left out on a slide to put it back.';
  const b=$('saveAll');
  if(!b.classList.contains('prog'))b.querySelector('.l1').textContent=L.length===n?'Save the full story video':'Save your story video';
  b.disabled=busy||!L.length;
}
function toggleOff(i){
  const id=cur.slides[i].id;
  if(OFF.has(id))OFF.delete(id);else OFF.add(id);
  store.set('sm-off',JSON.stringify([...OFF]));updateReel();
}
function lock(on){['vSave','vShare','saveAll'].forEach(id=>{const b=$(id);if(b)b.disabled=on||(id==='saveAll'&&!reelList().length)});document.querySelectorAll('.slide .post').forEach(b=>{b.disabled=on})}
/* the Post button on each card: render that slide as a video and hand it to Instagram */
function postSlide(i,btn){
  if(busy)return;
  if(!AND||!AND.videoBegin){btn.textContent='Needs the app';setTimeout(()=>{btn.textContent='Post'},2200);return}
  lock(true);
  exportVideo([i],{w:1080,h:1920,fps:CLIP_FPS,dur:CLIP_DUR,name:vidName(i),mode:'share',msg:t=>{btn.textContent=/%/.test(t)?t.replace('Making video ',''):'Almost'}}).then(ok=>{
    lock(false);
    btn.textContent=ok?'Opened':'Try again';
    setTimeout(()=>{btn.textContent='Post'},2200);
  });
}

/* full-screen viewer */
const fileName=i=>'SixMile_'+S.year+(S.month!=null?'-'+pad2(S.month+1):'')+(S.type?'_'+S.type.replace(/\W+/g,''):'')+'_'+pad2(i+1)+'.png';
function resetBtns(){['vSave','vShare'].forEach(id=>$(id).classList.remove('done','pulse'));$('vMsg').textContent=''}
function setViewImg(fade){
  viewImg.src=imgs[vi];playView();$('vCount').textContent=(vi+1)+' / '+imgs.length;resetBtns();
  if(fade&&!reduced&&viewImg.animate)viewImg.animate([{opacity:0},{opacity:1}],{duration:160,easing:'ease-out'});
}
function openView(i,from){
  if(!imgs[i])return;
  vi=i;setViewImg(false);
  view.classList.add('on');view.setAttribute('aria-hidden','false');
  if(from&&!reduced&&viewImg.animate){
    /* The tapped slide grows into the viewer. */
    requestAnimationFrame(()=>{
      const a=from.getBoundingClientRect(),b=viewImg.getBoundingClientRect();
      if(!b.width||!b.height)return;
      viewImg.animate([
        {transformOrigin:'0 0',transform:'translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale('+(a.width/b.width)+','+(a.height/b.height)+')'},
        {transformOrigin:'0 0',transform:'none'}
      ],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'});
    });
  }
}
function closeView(){
  stopPlay();
  view.classList.remove('on');view.setAttribute('aria-hidden','true');
  goto(vi);
}
window.closeViewer=closeView;
function step(d){const n=vi+d;if(n<0||n>=imgs.length)return;vi=n;setViewImg(true)}
$('vClose').addEventListener('click',closeView);
$('vStage').addEventListener('click',e=>{
  const r=viewImg.getBoundingClientRect();
  step(((e.clientX-r.left)/Math.max(1,r.width))<.35?-1:1);
});
let tx=null;
$('vStage').addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
$('vStage').addEventListener('touchend',e=>{
  if(tx==null)return;
  const dx=e.changedTouches[0].clientX-tx;tx=null;
  if(Math.abs(dx)>50){step(dx<0?1:-1);e.preventDefault()}
});
document.addEventListener('keydown',e=>{
  if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(view.classList.contains('on')){
    if(e.key==='Escape')closeView();
    else if(e.key==='ArrowRight')step(1);
    else if(e.key==='ArrowLeft')step(-1);
  }else if(e.key==='ArrowRight')goto(idx+1);
  else if(e.key==='ArrowLeft')goto(idx-1);
});

/* save and share */
function flash(btn){
  btn.classList.remove('pulse');void btn.offsetWidth;
  btn.classList.add('done','pulse');
  setTimeout(()=>btn.classList.remove('pulse'),340);
  setTimeout(()=>btn.classList.remove('done'),1800);
}
function sendImage(i,mode){
  const name=fileName(i),b64=imgs[i].split(',')[1];
  if(AND)return Promise.resolve(!!AND.saveImage(b64,name,mode));
  /* Outside the app: a plain browser download, or the system share sheet where available. */
  return fetch(imgs[i]).then(r=>r.blob()).then(blob=>{
    if(mode==='share'){
      const f=new File([blob],name,{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[f]}))return navigator.share({files:[f]}).then(()=>true);
      return false;
    }
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
    return true;
  }).catch(()=>false);
}
function clipExport(mode){
  const btn=mode==='save'?$('vSave'):$('vShare');
  lock(true);
  exportVideo([vi],{w:1080,h:1920,fps:CLIP_FPS,dur:CLIP_DUR,name:vidName(vi),mode,msg:t=>{$('vMsg').textContent=t}}).then(ok=>{
    lock(false);
    if(ok){flash(btn);$('vMsg').textContent=mode==='save'?'Saved to Movies/SixMile.':''}
    else if(!AND)$('vMsg').textContent='Video needs the 6 Mile app on your phone.';
    else $('vMsg').textContent=mode==='save'?'Could not make the video. Check that storage is not full.':'Could not open the share sheet.';
    playView();
  });
}
$('vSave').addEventListener('click',()=>clipExport('save'));
$('vShare').addEventListener('click',()=>clipExport('share'));

/* loading data */
/* S.base holds the imported (or example) activities, RECA the ones recorded on this phone; S.acts is both */
let RECA=[];
function mergeActs(){
  if(S.sample&&RECA.length){S.sample=false;S.base=[]}
  if(!S.sample&&!S.base.length&&!RECA.length){S.sample=true;S.base=sampleActs()}
  S.acts=S.base.concat(RECA);
  S.acts.forEach((a,i)=>{a.key=a.rid||('i'+i)});
}
function setActs(acts,sample,note){
  S.base=acts;S.sample=sample;mergeActs();
  const ys=yearsOf();S.year=ys[0];S.month=null;S.type=null;
  showMsg('');
  buildControls();schedule();refreshTabs();
}
function setRecorded(list){
  RECA=list;mergeActs();
  const ys=yearsOf();
  if(S.year==null||!ys.includes(S.year)){S.year=ys[0];S.month=null;S.type=null}
  buildControls();schedule();refreshTabs();
}
function errMsg(code){
  return {nozip:'Unzip the file first and choose activities.csv instead.',
    noentry:'That zip has no activities.csv. Check that it is the archive Strava emailed you.',
    cols:'That file does not look like Strava\'s activities.csv.',
    none:'No activities with a readable date were found in that file.',
    empty:'That file is empty.',cancel:''}[code]||'Could not read that file. Try activities.csv from the export.';
}
async function readFile(f){
  showMsg('Reading '+f.name+'…');
  try{
    if(/\.zip$/i.test(f.name))throw new Error('nozip');
    setActs(toActs(parseCSV(await f.text())),false);
  }catch(e){showMsg(errMsg(e.message),true)}
}
$('file').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f)readFile(f);e.target.value=''});
$('howBtn').addEventListener('click',()=>{const h=$('how');h.hidden=!h.hidden;$('howBtn').setAttribute('aria-expanded',String(!h.hidden))});
$('uKm').addEventListener('click',()=>{S.unit='km';store.set('sm-unit','km');buildControls();schedule();refreshTabs()});
$('uMi').addEventListener('click',()=>{S.unit='mi';store.set('sm-unit','mi');buildControls();schedule();refreshTabs()});
$('name').addEventListener('focus',e=>setTimeout(()=>e.target.scrollIntoView({block:'center',behavior:'smooth'}),300));
$('name').addEventListener('input',e=>{S.name=e.target.value;store.set('sm-name',S.name);schedule()});

/* Android app bridge */
if(AND){
  $('saveAll').hidden=false;
  document.querySelector('label[for="file"]').addEventListener('click',e=>{e.preventDefault();showMsg('Choose your export…');AND.pickExport()});
  window.onNativeExport=function(name,fromSaved){
    try{
      const bin=atob(window.__nx||'');window.__nx='';
      const u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
      const acts=toActs(parseCSV(new TextDecoder('utf-8').decode(u8)));
      try{
        const cb=atob(window.__nc||'');window.__nc='';
        const cu=new Uint8Array(cb.length);for(let i=0;i<cb.length;i++)cu[i]=cb.charCodeAt(i);
        S.chal=cb.length?toChal(parseCSV(new TextDecoder('utf-8').decode(cu))):[];
      }catch(_){S.chal=[]}
      if(!fromSaved)toast('Loaded '+num(acts.length)+' activities.');
      setActs(acts,false,fromSaved?'Showing your saved activities ('+num(acts.length)+'). Load a new export to replace them.':'Loaded '+num(acts.length)+' activities. They stay on this phone until you load a new export.');
    }catch(e){
      if(fromSaved){setActs(sampleActs(),true);showMsg('Could not read your saved activities. Load your export again.',true)}
      else showMsg(errMsg(e.message),true);
    }
  };
  window.onNativeError=function(code){if(code==='nosaved'){setActs(sampleActs(),true);return}if(code==='cancel'){showMsg('');return}showMsg(errMsg(code),true)};
  const reel=()=>{
    if(!imgs.length||imgs.length<document.querySelectorAll('.slide').length)return;
    const list=reelList();if(!list.length)return;
    const btn=$('saveAll'),l1=btn.querySelector('.l1');
    lock(true);btn.classList.add('prog');btn.style.setProperty('--p','0%');
    exportVideo(list,{w:1080,h:1920,fps:REEL_FPS,dur:REEL_DUR,name:vidName(null),q:.84,mode:'save',msg:(t,p,eta)=>{
      l1.textContent=t;btn.style.setProperty('--p',Math.round((p||0)*100)+'%');
      setHint(eta==null?'Making your video. Keep the app open and the screen on.':(eta>1?'Making your video. About '+fmtSecs(Math.max(5,Math.round(eta/5)*5))+' left. Keep the app open.':'Almost done.'));
    }}).then(ok=>{
      btn.classList.remove('prog');btn.style.removeProperty('--p');
      lock(false);updateReel();
      if(ok)flash(btn);
      setHint(ok?'Saved to Movies/SixMile.':'Could not make the video. Check that storage is not full.',ok?5000:8000);
    });
  };
  $('saveAll').addEventListener('click',reel);
}

S.name=store.get('sm-name')||'';$('name').value=S.name;
S.unit=store.get('sm-unit')==='mi'?'mi':'km';
if(AND&&AND.hasSaved&&AND.hasSaved()){showMsg('Loading your saved activities…');AND.loadSaved()}
else setActs(sampleActs(),true);
window.__sm={TH,bgWorld,AN,W,H,ids:()=>cur?cur.slides.map(s=>s.id):[],setChal:t=>{S.chal=toChal(parseCSV(t));render()}};
