const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:2})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  let log=[];await p.exposeFunction('__log',s=>{log.push(s);return true});
  await p.addInitScript(()=>{let n=0;window.Android={pickExport(){},saveImage(){return true},hasSaved(){return false},loadSaved(){},clearSaved(){},
    videoBegin(w,h,f,name){window.__log('begin '+name+' '+w+'x'+h+'@'+f);n=0;return true},videoFrame(){n++;return true},videoEnd(m){window.__log('end '+m+' frames='+n);return true},videoAbort(){}}});
  await p.goto(APP);await p.click('#tb-story');
  await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=17,null,{timeout:90000});
  await p.waitForTimeout(500);
  await p.screenshot({path:'out/deck_post.png'});
  await p.click('.slide:nth-child(4) .post');
  await p.waitForTimeout(1500);
  console.log('mid text:',await p.textContent('.slide:nth-child(4) .post'),'| others disabled:',await p.evaluate(()=>document.querySelector('.slide:nth-child(2) .post').disabled));
  await p.waitForFunction(()=>/Opened|Try again/.test(document.querySelector('.slide:nth-child(4) .post').textContent),null,{timeout:120000});
  console.log('end text:',await p.textContent('.slide:nth-child(4) .post'));
  console.log(log.join('\n'),'\nerrors',errs);
  await b.close();
})();
