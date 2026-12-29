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
    window.Android={pickExport(){},saveImage(){return true},hasSaved(){return true},clearSaved(){},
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
  await p.waitForFunction(()=>document.querySelectorAll('#feed .act').length>0,null,{timeout:30000});
  const shot=async n=>{await p.waitForTimeout(350);await p.screenshot({path:'out/'+n+'.png'})};
  await shot('home');
  await p.evaluate(()=>window.scrollTo(0,700));await shot('home2');
  await p.click('#feed .act:has(svg.th2)');await shot('detail');
  await p.evaluate(()=>document.getElementById('sheet').scrollTo(0,900));await shot('detail2');
  await p.evaluate(()=>document.getElementById('sheet').scrollTo(0,2000));await shot('detail3');
  await p.click('[data-gpx="share"]');console.log('gpx sent',await p.evaluate(()=>JSON.stringify(window.__sent)));
  await p.click('[data-back]');
  await p.click('#tb-rec');await shot('rec_idle');
  await p.click('#recStart');await p.waitForTimeout(2300);await shot('rec_live');
  await p.click('#recFinish');await shot('rec_ask');
  await p.click('#recSave');await shot('rec_review');
  await p.fill('#rName','Evening loop');await p.click('#rSave');await p.waitForTimeout(500);
  console.log('after save: tab sheet on',await p.$eval('#sheet',e=>e.classList.contains('on')),'saved count',await p.evaluate(()=>window.__saved.length));
  await p.click('[data-back]');
  await p.click('#tb-you');
  for(const k of ['Records','Goals','Gear','Log','Data']){await p.click('#youTabs .chip:has-text("'+k+'")');await shot('you_'+k.toLowerCase());}
  await p.click('#tb-story');await p.waitForTimeout(800);await shot('story');
  await p.evaluate(()=>window.onBackKey());
  console.log('back from story ->',await p.$eval('#tb-home',e=>e.getAttribute('aria-current')));
  console.log('errors',JSON.stringify(errs));
  await b.close();
})();
