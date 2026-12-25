const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:2,colorScheme:process.argv[2]||'dark'});
  const p=await ctx.newPage();
  const errs=[];p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push('PE '+e.message));
  await p.addInitScript(()=>{window.__saved=[];window.Android={pickExport(){},saveImage(b,n,m){window.__saved.push([n,m]);return true},hasSaved(){return false},loadSaved(){},clearSaved(){}}});
  await p.goto(APP);
  await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=5&&/\d+ \/ \d+/.test(document.getElementById('count').textContent),null,{timeout:90000});
  const save=async tag=>{
    const srcs=await p.$$eval('.slide img',a=>a.map(i=>i.src));
    srcs.forEach((s,i)=>require('fs').writeFileSync(`out/${tag}_${String(i+1).padStart(2,'0')}.png`,Buffer.from(s.split(',')[1],'base64')));
    console.log(tag,srcs.length,'slides');
  };
  await save('year');
  await p.screenshot({path:'out/ui_'+(process.argv[2]||'dark')+'.png'});
  // month view
  await p.evaluate(()=>{[...document.querySelectorAll('#months .chip')].find(c=>c.textContent==='Nov').click()});
  await p.waitForFunction(()=>/\d+ \/ \d+/.test(document.getElementById('count').textContent)&&document.querySelectorAll('.slide.ready').length>=5,null,{timeout:90000});
  await p.waitForTimeout(100);await p.waitForFunction(()=>{const n=document.querySelectorAll('.slide').length;return n>0&&document.querySelectorAll('.slide.ready').length===n&&/^1 \/ \d+/.test(document.getElementById('count').textContent)},null,{timeout:90000});
  await save('month');
  console.log('errors',JSON.stringify(errs));
  console.log('overflow',await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]));
  await b.close();
})();
