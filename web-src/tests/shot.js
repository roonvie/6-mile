const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:1})).newPage();
await p.addInitScript(()=>{window.Android={pickExport(){},saveImage(){return true},hasSaved(){return false},loadSaved(){},clearSaved(){},videoBegin(){return true},videoFrame(){return true},videoEnd(){return true},videoAbort(){}}});
await p.goto('file://'+require('path').resolve('../../app/src/main/assets/www/index.html'));await p.click('#tb-story');
await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=2,null,{timeout:60000});await p.waitForTimeout(900);
await p.screenshot({path:'out/top.png'});await p.evaluate(()=>window.scrollTo(0,99999));await p.waitForTimeout(300);await p.screenshot({path:'out/bot.png'});await b.close()})();
