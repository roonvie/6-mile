const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const {chromium}=require('playwright');const fs=require('fs');const {execSync}=require('child_process');
const picks=(process.argv[2]||'1').split(',').map(Number);   // 1-based slide numbers
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:411,height:860},deviceScaleFactor:1});
  const p=await ctx.newPage();
  let dir='',n=0,meta={};
  p.on('pageerror',e=>console.log('PE',e.message.slice(0,300)));
  await p.exposeFunction('__sink',(kind,arg)=>{
    if(kind==='begin'){meta=arg;n=0;dir='vid_'+arg.name.replace(/\W/g,'_');fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir)}
    else if(kind==='frame'){fs.writeFileSync(dir+'/f_'+String(n++).padStart(4,'0')+'.jpg',Buffer.from(arg,'base64'))}
    else if(kind==='end'){console.log('clip',meta.name,n,'frames')}
    return true;
  });
  await p.addInitScript(()=>{window.Android={pickExport(){},saveImage(){return true},hasSaved(){return false},loadSaved(){},clearSaved(){},
    videoBegin(w,h,f,name){window.__sink('begin',{w,h,f,name});return true},videoFrame(b){window.__sink('frame',b);return true},videoEnd(m){window.__sink('end',m);return true},videoAbort(){}}});
  await p.goto(APP);await p.click('#tb-story');
  await p.waitForFunction(()=>document.querySelectorAll('.slide.ready').length>=17,null,{timeout:120000});
  if(process.argv[3]==='reel'){
    const t0=Date.now();await p.click('#saveAll');
    await p.waitForFunction(()=>/Saved the full|Could not/.test(document.getElementById('hint').textContent),null,{timeout:900000});
    console.log('reel',await p.textContent('#hint'),(Date.now()-t0)/1000+'s');await b.close();return;
  }
  for(const k of picks){
    await p.click('.slide:nth-child('+k+')');await p.waitForTimeout(500);
    const t0=Date.now();
    await p.click('#vSave');
    await p.waitForFunction(()=>/Saved to|Could not/.test(document.getElementById('vMsg').textContent),null,{timeout:240000});
    console.log('slide',k,'msg:',await p.textContent('#vMsg'),(Date.now()-t0)/1000+'s');
    await p.click('#vClose');await p.waitForTimeout(400);
  }
  await b.close();
})();
