const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const csv='Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Moving Time,Distance,Elevation Gain\n'+
    Array.from({length:14},(_,i)=>`${i},"Mar ${i+1}, 2026, 6:30:00 AM",Run ${i},Run,1900,5.0,1800,5000,40`).join('\n');
  await p.addInitScript(c=>{window.__cleared=0;window.Android={pickExport(){},saveImage(){return true},hasSaved(){return !window.__cleared},
    loadSaved(){setTimeout(()=>{window.__nx=btoa(c);window.onNativeExport('activities.csv',true)},50)},clearSaved(){window.__cleared=1}}},csv);
  await p.goto(APP);
  await p.waitForFunction(()=>document.querySelectorAll('.slide').length>0);
  console.log('status line hidden:',await p.isHidden('#srcMsg'),'| sample link gone:',(await p.$('#useSample'))===null,'| clear link gone:',(await p.$('#clearSaved'))===null,'| 720p gone:',(await p.$('#saveQuick'))===null);
  await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=3,null,{timeout:60000});
  console.log('slides ready, first label:',await p.$$eval('.slide',a=>a.length));
  console.log('errors',JSON.stringify(errs));
  await b.close();
})();
