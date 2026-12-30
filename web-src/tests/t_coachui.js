/* Walks every tab with a stubbed Android bridge and saves screenshots to out/. Set REAL_CSV to use your own activities.csv. */
const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const fs=require('fs');const {chromium}=require('playwright');
const csv=process.env.REAL_CSV&&fs.existsSync(process.env.REAL_CSV)?fs.readFileSync(process.env.REAL_CSV,'utf8'):
 'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Moving Time,Distance,Elevation Gain,Activity Gear\n'+
 Array.from({length:60},(_,i)=>{const d=new Date(Date.now()-i*2.2*864e5);const m=d.toLocaleString('en-US',{month:'short'});return `${i},"${m} ${d.getDate()}, ${d.getFullYear()}, 6:30:00 AM",Run ${i},Run,1900,${5+i%5},${1800+i*10},${(5+i%5)*1000},${40+i},Pegasus 41`}).join('\n');
(async()=>{
  const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:2})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text())});
  await p.addInitScript(c=>{
    const pts=[];let la=26.14,lo=91.74;for(let i=0;i<2400;i++){const a=i/2400*Math.PI*2;pts.push([+(26.14+Math.sin(a)*.012+Math.sin(a*5)*.001).toFixed(6),+(91.74+(1-Math.cos(a))*.012).toFixed(6),+(55+Math.sin(a*3)*12).toFixed(1),i])}
    const rec={id:'r1',type:'Run',start:Date.now()-3*864e5,el:2400,dist:7200,gain:96,name:'',gear:'Pegasus 41',pts};
    window.__sent=[];window.__rec='idle';window.__el=0;
    window.__ms={low:{installed:false,part:0},mid:{installed:false,part:0},high:{installed:false,part:0}};window.__m={cpu:true,ramMb:7400,cores:8,downloading:'',models:window.__ms};window.__asks=[];
    window.Android={coachState(){return JSON.stringify(window.__m)},coachDownload(id){window.__m.downloading=id;let d=0;const t=setInterval(()=>{d+=80e6;window.onCoachProgress(d,1280e6);if(d>=1280e6){clearInterval(t);window.__ms[id]={installed:true,part:0};window.__m.downloading='';window.onCoachDownload(true,'',id)}},60)},coachCancel(){},coachDelete(){window.__ms={low:{installed:false,part:0},mid:{installed:false,part:0},high:{installed:false,part:0}};window.__m={cpu:true,ramMb:7400,cores:8,downloading:'',models:window.__ms};window.onCoachDeleted()},coachStop(){},
      coachAsk(id,p,n,t){window.__asks.push(id+'|'+p);setTimeout(()=>window.onCoachLoading(),10);const txt=window.__reply||'To raise your VO2 max, do hard intervals of 3 to 5 minutes at about 8 out of 10 effort, with easy jogging between. Two sessions a week is plenty.';let i=0;const tm=setInterval(()=>{window.onCoachToken(txt.slice(i,i+12));i+=12;if(i>=txt.length){clearInterval(tm);window.onCoachDone(txt.length)}},40)},
      pickExport(){},saveImage(){return true},hasSaved(){return true},clearSaved(){},
      loadSaved(){setTimeout(()=>{window.__nx=btoa(unescape(encodeURIComponent(c)));window.onNativeExport('activities.csv',true)},50)},
      loadRecorded(){return JSON.stringify(window.__saved||[rec])},saveRecorded(j){window.__saved=JSON.parse(j);return true},
      recPerm(){return true},recRequestPerm(){setTimeout(()=>window.onNativePerm(true),50)},recStart(t){window.__rec='rec';window.__el=0;return true},recPause(){window.__rec='pause'},recResume(){window.__rec='rec'},
      recState(){if(window.__rec==='rec')window.__el+=1;return JSON.stringify({s:window.__rec,el:window.__el*60,dist:window.__el*180,acc:6,lat:26.14,lon:91.74,spd:3.1,n:5,fix:true})},
      recRoute(){return JSON.stringify(pts.filter((_,i)=>i%30===0&&i<(window.__el||1)*60))},
      recStop(){window.__rec='idle';return JSON.stringify(Object.assign({},rec,{id:'r2',start:Date.now()}))},recDiscard(){window.__rec='idle'},
      shareGpx(n,x,m){window.__sent.push([n,x.length,m]);return true},pickGpx(){},
      musicAccess(){return true},musicOpenAccessSettings(){},musicNow(){return JSON.stringify({ok:true,has:true,pkg:'dev.brahmkshatriya.echo',app:'Echo',title:'Midnight City',artist:'M83',playing:true,pos:1000,dur:200000})},musicKey(k){window.__k=k;return true},musicOpenEcho(){return true}};
  },csv);
  if(process.env.TILES)await p.route('**/tile.openstreetmap.org/**',r=>r.fulfill({path:process.env.TILES,contentType:'image/png'}));
  await p.goto(APP);
  await p.waitForFunction(()=>document.querySelectorAll('#feed .act').length>0,null,{timeout:8000}).catch(()=>{console.log('ERRS',errs);process.exit(1)});
  const shot=async n=>{await p.waitForTimeout(450);await p.screenshot({path:'out/'+n+'.png'})};
  await p.click('#tb-coach');await shot('c_setup');
  await p.click('[data-cf="goal"][data-v="vo2"]');await p.click('[data-cf="days"][data-v="5"]');
  await p.click('[data-cf="sex"][data-v="m"]');await p.fill('[data-cn="age"]','31');await p.fill('[data-cn="kg"]','68');await p.fill('[data-cn="cm"]','172');
  await p.click('[data-cf="diet"][data-v="lose"]');await shot('c_setup2');
  await p.click('[data-ca="save"]');await shot('c_plan');
  await p.click('[data-ca="open"] >> nth=1');await shot('c_plan_open');
  await p.evaluate(()=>window.scrollTo(0,900));await shot('c_plan2');
  await p.evaluate(()=>window.scrollTo(0,1900));await shot('c_plan3');
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.click('[data-ca="wknext"]');await shot('c_plan_wk2');
  await p.click('#coachTabs .chip >> nth=1');await shot('c_eat');
  await p.evaluate(()=>window.scrollTo(0,900));await shot('c_eat2');
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.click('#coachTabs .chip >> nth=2');await shot('c_ask_dl');
  await shot('c_models');await p.click('[data-ca="dlstart"][data-id="mid"]');await p.waitForTimeout(500);await shot('c_ask_prog');
  await p.waitForSelector('[data-ca="ask"]',{timeout:8000});await shot('c_ask_ready');
  await p.fill('#askQ','how do I raise my vo2 max');await p.click('[data-ca="ask"]');await p.waitForTimeout(300);await shot('c_ask_stream');
  await p.waitForFunction(()=>!document.getElementById('askGo').disabled,null,{timeout:8000});await shot('c_ask_done');
  console.log('prompt sent:',await p.evaluate(()=>window.__asks[0].slice(0,60)+' ... '+window.__asks[0].slice(-90)));
  await p.click('[data-ca="dlstart"][data-id="low"]');await p.waitForSelector('[data-ca="use"]',{timeout:8000});await shot('c_models2');await p.click('[data-ca="use"]');await p.fill('#askQ','how do I raise my vo2 max');await p.click('[data-ca="ask"]');await p.waitForFunction(()=>!document.getElementById('askGo').disabled,null,{timeout:8000});console.log('second model id sent:',await p.evaluate(()=>window.__asks[window.__asks.length-1].slice(0,6)));
  await p.evaluate(()=>{window.__reply='You should run 99 km every day for 7 weeks.'});
  await p.click('[data-ca="week"]');await p.waitForFunction(()=>!document.getElementById('askGo').disabled,null,{timeout:8000});
  console.log('week note after bad-number guard:',await p.$eval('#askOut',e=>e.textContent));
  await p.fill('#askQ','I get chest pain when I run');await p.click('[data-ca="ask"]');console.log('red flag:',await p.$eval('#askOut',e=>e.textContent));
  await p.fill('#askQ','xyzzy plugh');await p.click('[data-ca="ask"]');console.log('no notes:',await p.$eval('#askOut',e=>e.textContent));
  console.log('errors:',JSON.stringify(errs));
  await b.close();
})();
