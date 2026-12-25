const APP='file://'+require('path').resolve(__dirname,'../../app/src/main/assets/www/index.html');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:411,height:860}})).newPage();
  await p.addInitScript(()=>{window.Android={pickExport(){},saveImage(){return true},hasSaved(){return false},loadSaved(){},clearSaved(){}}});
  await p.goto(APP);
  await p.waitForFunction(()=>window.__sm&&document.querySelectorAll('.slide.ready').length>=5,null,{timeout:60000});
  const r=await p.evaluate(()=>{
    const {TH,bgWorld,AN,W,H}=window.__sm;const cv=document.createElement('canvas');cv.width=W/4;cv.height=H/4;const c=cv.getContext('2d');
    const L=(r,g,b)=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
    const hex=h=>{const n=parseInt(h.slice(1),16);return L(n>>16&255,n>>8&255,n&255)};
    const out={};
    Object.keys(TH).forEach((k,wi)=>{
      let worst=1e9,worstM=1e9;
      [0,1,2,3,4,5].forEach(q=>{
        AN.on=true;AN.t=q;AN.hold=true;c.setTransform(.25,0,0,.25,0,0);bgWorld(c,TH[k],wi+1,q);
        const d=c.getImageData(22,100,(W-44)/4,(1620-400)/4).data,ls=[];
        for(let i=0;i<d.length;i+=4)ls.push(L(d[i],d[i+1],d[i+2]));
        ls.sort((a,b)=>a-b);const hi=ls[Math.floor(ls.length*.995)];
        worst=Math.min(worst,(1.05)/(hi+.05));worstM=Math.min(worstM,(hex(TH[k].mute)+.05)/(hi+.05));
      });
      out[k]={white:+worst.toFixed(1),mute:+worstM.toFixed(1)};
    });
    AN.on=false;AN.hold=false;return out;
  });
  console.log(JSON.stringify(r,null,1));await b.close();
})();
