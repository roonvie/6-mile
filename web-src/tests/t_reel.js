const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const fs=require('fs');const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:2})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{window.__f=[];window.__keep=[];window.Android={pickExport(){},saveImage(){return true},hasSaved(){return false},loadSaved(){},clearSaved(){},
    videoBegin(w,h,fps,n){window.__f=[];window.__begin=[w,h,fps,n];return true},
    videoFrame(d){window.__f.push(window.__f.length<80&&[0,6,15,30,60,77].includes(window.__f.length)?d:d.length);return true},
    videoEnd(m){window.__end=m;return true},videoAbort(){}}});
  await p.goto(APP);await p.click('#tb-story');
  await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=19,null,{timeout:90000});
  console.log('info:',await p.textContent('#reelInfo'),'| button:',await p.textContent('#saveAll .l1'));
  await p.evaluate(()=>document.querySelector('.deck').scrollIntoView());await p.waitForTimeout(300);
  await p.screenshot({path:'out/picker_on.png'});
  const picks=await p.$$('.slide .pick');console.log('picks',picks.length);
  await picks[5].click();await picks[6].click();await picks[7].click();
  await p.waitForTimeout(200);
  console.log('after 3 off:',await p.textContent('#reelInfo'),'| button:',await p.textContent('#saveAll .l1'),'| off cards:',await p.$$eval('.slide.off',a=>a.length));
  await p.screenshot({path:'out/picker_off.png'});
  await picks[5].click();await picks[6].click();await picks[7].click();
  const t0=Date.now();
  await p.click('#saveAll');
  await p.waitForFunction(()=>document.querySelector('#saveAll').classList.contains('prog'));
  await p.waitForTimeout(2500);
  console.log('during:',await p.textContent('#saveAll .l1'),'|',await p.textContent('#hint'),'| --p',await p.$eval('#saveAll',e=>e.style.getPropertyValue('--p')));
  await p.screenshot({path:'out/saving.png'});
  await p.waitForFunction(()=>window.__end,null,{timeout:240000});
  await p.waitForTimeout(400);
  const f=await p.evaluate(()=>({n:window.__f.length,end:window.__end,begin:window.__begin,keep:[0,6,15,30,60,77].map(i=>window.__f[i])}));
  console.log('frames',f.n,'expected',78+18*114,'| mode',f.end,'| begin',f.begin.join(','),'| secs',(Date.now()-t0)/1000);
  f.keep.forEach((d,i)=>fs.writeFileSync('out/hook_'+i+'.jpg',Buffer.from(d,'base64')));
  console.log('after:',await p.textContent('#hint'),'| prog class:',await p.$eval('#saveAll',e=>e.classList.contains('prog')));
  await p.waitForTimeout(5300);console.log('hint later:',await p.textContent('#hint'));
  console.log('errors',JSON.stringify(errs));await b.close();
})();
