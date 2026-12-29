const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:2})).newPage();
  await p.addInitScript(()=>{window.Android={pickExport(){},saveImage(){return true},hasSaved(){return false},loadSaved(){},clearSaved(){},videoBegin(){return true},videoFrame(){return true},videoEnd(){return true},videoAbort(){}}});
  await p.goto(APP);await p.click('#tb-story');
  await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=17,null,{timeout:90000});
  await p.evaluate(()=>document.querySelector('.deck').scrollIntoView());await p.waitForTimeout(400);
  await p.screenshot({path:'out/deck_cards.png'});await b.close();
})();
