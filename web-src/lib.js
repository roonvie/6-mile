/* ---------- canvas library: flat colour worlds, one left edge, one tile style ---------- */
const LX=88,RX=W-88,CW=RX-LX,CX=W/2;
const hexA=(h,a)=>{const n=parseInt(h.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'};
function rp(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function rr(c,x,y,w,h,r){c.beginPath();rp(c,x,y,w,h,r)}
/* Animation state. When AN.on is false everything draws in its finished state (stills).
   When it is true, AN.t is the time in seconds; text, tiles and dots reveal one after another. */
const AN={on:false,t:0,k:0,d:0,hold:false,dur:5};
const cl01=x=>x<0?0:x>1?1:x,ez=x=>{x=cl01(x);return 1-(1-x)*(1-x)*(1-x)};
function rv(){if(!AN.on||AN.hold)return 1;const i=AN.k++;return ez((AN.t-.12-Math.min(i*.06,1))/.55)}
/* growth 0..1 for the i-th element of a group */
function gr(i,delay,dur,step){if(!AN.on)return 1;return ez((AN.t-(delay==null?.5:delay)-i*(step==null?.05:step))/(dur||.9))}
/* o.d uses the display face, o.tr is tracking in em, o.w weight, o.maxW shrinks to fit; text is left aligned unless o.a says otherwise */
function T(c,s,x,y,o){
  o=o||{};let size=o.size||40;const tr=o.tr||0,fam=o.d?DISP:SANS,p=rv();
  c.save();
  const set=()=>{c.font=(o.w||400)+' '+size+'px '+fam;if('letterSpacing' in c)c.letterSpacing=(tr*size)+'px'};
  c.textBaseline='alphabetic';c.textAlign=o.a||'left';c.fillStyle=o.c||'#fff';
  set();let w=c.measureText(s).width;
  if(o.maxW&&w>o.maxW){size=size*o.maxW/w;set();w=c.measureText(s).width}
  if(p>0){if(p<1){c.globalAlpha=p;y+=(1-p)*34}c.fillText(s,x,y)}
  c.restore();
  return w;
}
function mw(c,s,size,w,tr,d){
  c.save();c.font=(w||400)+' '+size+'px '+(d?DISP:SANS);if('letterSpacing' in c)c.letterSpacing=((tr||0)*size)+'px';
  const m=c.measureText(s).width;c.restore();return m;
}
/* wrap into lines no wider than maxW; returns the lines */
function wrapLines(c,s,maxW,size,w,tr,d){
  const words=String(s).split(' '),lines=[];let cur='';
  for(const wd of words){const t=cur?cur+' '+wd:wd;if(cur&&mw(c,t,size,w,tr,d)>maxW){lines.push(cur);cur=wd}else cur=t}
  if(cur)lines.push(cur);return lines;
}
function wrapL(c,s,x,y,maxW,lh,o,maxLines){
  let ln=wrapLines(c,s,maxW,o.size,o.w,o.tr,o.d);
  if(maxLines&&ln.length>maxLines){ln=ln.slice(0,maxLines);ln[maxLines-1]=ln[maxLines-1].replace(/\s+\S*$/,'')+'...'}
  ln.forEach((l,i)=>T(c,l,x,y+i*lh,Object.assign({},o,{maxW})));
  return ln.length;
}

/* Every slide is one colour world: a three stop gradient with two soft glows, drifting slowly,
   plus a little grain. Text is white or a light tint of the same hue. */
const INK='#0E1330',SUN='#FFD23F';
const mkW=(g,blobs,ac,art1,art2,mute,dec,x)=>Object.assign({bg:g[1],g,blobs,ac,onAc:INK,art1,art2,mute,dec,fg:'#FFFFFF',sh:'rgba(255,255,255,.06)',rule:'rgba(255,255,255,.22)',track:'rgba(255,255,255,.18)',tile:'rgba(255,255,255,.12)',tileLine:'rgba(255,255,255,.14)',logoBg:INK},x||{});
const TH={
  dusk:mkW(['#2E0C8A','#2431DB','#0B4C9A'],[{x:.0,y:1.04,r:.95,c:'#19D3C5',a:.6},{x:1,y:.0,r:.85,c:'#D63CF2',a:.55}],'#5CF5DC','#A9B4FF','#D5DAFF','#E4E7FF','lanes'),
  ember:mkW(['#3D0C00','#A8330A','#4B1202'],[{x:.95,y:.0,r:.8,c:'#FF7A1A',a:.6},{x:.0,y:1.05,r:.8,c:'#FFB020',a:.45}],'#FFD166','#FFC49A','#FFE4CE','#FFEDDF','bokeh'),
  forest:mkW(['#032E2A','#0A6A52','#0A4A1E'],[{x:0,y:.02,r:.7,c:'#22D3A0',a:.55},{x:.6,y:1.08,r:.8,c:'#9BCB1C',a:.45}],'#8CF7C8','#7CEFD2','#C2F9EA','#DCFAF1','bokeh'),
  wine:mkW(['#4A0618','#A80E36','#33061A'],[{x:1,y:1.0,r:.95,c:'#FF6A1F',a:.55},{x:.0,y:.0,r:.7,c:'#F03A7A',a:.5}],'#FFD23F','#FFA8A0','#FFD6D0','#FFE6E2','ripples'),
  ocean:mkW(['#06208A','#1048C8','#0A2A8A'],[{x:1,y:.02,r:.8,c:'#22B8FF',a:.55},{x:0,y:1.05,r:.9,c:'#7A3CF0',a:.55}],'#8BE0FF','#A6C6FF','#D2E2FF','#E2ECFF','waves'),
  orchid:mkW(['#3B0A66','#A21CAF','#1B1F8A'],[{x:.0,y:.0,r:.8,c:'#FF4FD8',a:.4},{x:1,y:1.04,r:.95,c:'#35C46B',a:.4}],'#CBF76B','#F0B3FF','#F8DEFF','#F7E8FF','ripples')
};
const WORLDS=['ember','forest','wine','ocean','orchid'];
function stad(c,cx,cy,w,h,vertical){
  const r=(vertical?w:h)/2;
  c.beginPath();
  if(vertical){
    c.moveTo(cx,cy-h/2);c.arc(cx,cy-h/2+r,r,-Math.PI/2,0);c.lineTo(cx+r,cy+h/2-r);
    c.arc(cx,cy+h/2-r,r,0,Math.PI);c.lineTo(cx-r,cy-h/2+r);c.arc(cx,cy-h/2+r,r,Math.PI,Math.PI*1.5);
  }else{
    c.moveTo(cx-w/2+r,cy-h/2);c.lineTo(cx+w/2-r,cy-h/2);c.arc(cx+w/2-r,cy,r,-Math.PI/2,Math.PI/2);
    c.lineTo(cx-w/2+r,cy+h/2);c.arc(cx-w/2+r,cy,r,Math.PI/2,Math.PI*1.5);
  }
  c.closePath();
}
/* a point t (0..1) round a horizontal stadium, starting at the top centre and running clockwise */
function stadPt(cx,cy,w,h,t){
  const r=h/2,S=w-h,P=2*S+2*Math.PI*r;let d=((t%1)+1)%1*P;
  if(d<S/2)return{x:cx+d,y:cy-r};
  d-=S/2;if(d<Math.PI*r){const a=-Math.PI/2+d/r;return{x:cx+S/2+r*Math.cos(a),y:cy+r*Math.sin(a)}}
  d-=Math.PI*r;if(d<S)return{x:cx+S/2-d,y:cy+r};
  d-=S;if(d<Math.PI*r){const a=Math.PI/2+d/r;return{x:cx-S/2+r*Math.cos(a),y:cy+r*Math.sin(a)}}
  d-=Math.PI*r;return{x:cx-S/2+d,y:cy-r};
}
const stadLen=(w,h)=>2*(w-h)+Math.PI*h;
function logo(c,x,y,s,bgCol){
  c.save();
  rr(c,x,y,s,s,s*.24);c.fillStyle=bgCol;c.fill();c.clip();
  c.translate(x+s/2,y+s/2);c.rotate(-22*Math.PI/180);
  const d=s*.043;c.lineWidth=s*.03;
  for(let k=0;k<6;k++){stad(c,0,0,s*.9-2*k*d,s*.56-2*k*d,false);c.strokeStyle=k===2?SUN:'rgba(255,255,255,.92)';c.stroke()}
  c.restore();
}
const Y={seg:232,mast:280,eb:404,foot:1640};
let EB='';
/* grain, drawn once; it keeps the gradients from banding in the video */
let GRAIN=null;
const GPAT=new WeakMap();
function grain(){
  if(GRAIN)return GRAIN;
  const g=document.createElement('canvas');g.width=g.height=256;const x=g.getContext('2d'),d=x.createImageData(256,256),r=rng(7);
  for(let i=0;i<d.data.length;i+=4){const v=r()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=16}
  x.putImageData(d,0,0);GRAIN=g;return g;
}
function bgWorld(c,th,i,t){
  const q=AN.on?AN.t:2.4;
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,th.g[0]);g.addColorStop(.5,th.g[1]);g.addColorStop(1,th.g[2]);
  c.fillStyle=g;c.fillRect(0,0,W,H);
  th.blobs.forEach((b,k)=>{
    const ph=i*1.7+k*2.3,cx=(b.x+Math.sin(q*.45+ph)*.07)*W,cy=(b.y+Math.cos(q*.38+ph)*.05)*H,r=b.r*H*.62;
    const rg=c.createRadialGradient(cx,cy,0,cx,cy,r);
    rg.addColorStop(0,hexA(b.c,b.a));rg.addColorStop(.55,hexA(b.c,b.a*.4));rg.addColorStop(1,hexA(b.c,0));
    c.fillStyle=rg;c.fillRect(0,0,W,H);
  });
  decor(c,th,i,q);
  /* a darker foot keeps the lower text readable */
  const v=c.createLinearGradient(0,H*.62,0,H);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.34)');
  c.fillStyle=v;c.fillRect(0,H*.62,W,H*.38);
  let gp=GPAT.get(c);if(!gp){gp=c.createPattern(grain(),'repeat');GPAT.set(c,gp)}
  c.fillStyle=gp;c.fillRect(0,0,W,H);
}
/* the quiet layer behind each slide: track lanes, bokeh, waves or ripples, all very low contrast */
function decor(c,th,i,q){
  const r=rng(i*97+13);c.save();
  if(th.dec==='lanes'){
    c.strokeStyle='rgba(255,255,255,.075)';c.lineWidth=10;
    for(let k=0;k<7;k++){stad(c,W/2+160,H-180+Math.sin(q*.4)*14,1700-k*150,980-k*150,false);c.stroke()}
  }else if(th.dec==='bokeh'){
    for(let k=0;k<46;k++){
      const x0=r()*W,y0=r()*H,sp=14+r()*34,rad=8+r()*34,tw=.5+.5*Math.sin(q*(.8+r()*1.6)+r()*6);
      const y=((y0-q*sp)%(H+120)+H+120)%(H+120)-60,x=x0+Math.sin(q*.5+k)*18;
      const rg=c.createRadialGradient(x,y,0,x,y,rad);
      rg.addColorStop(0,'rgba(255,255,255,'+(.2*tw+.04)+')');rg.addColorStop(.7,'rgba(255,255,255,'+(.06*tw)+')');rg.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=rg;c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fill();
    }
  }else if(th.dec==='waves'){
    c.lineWidth=5;
    for(let k=0;k<9;k++){
      c.strokeStyle='rgba(255,255,255,'+(.035+.012*k)+')';c.beginPath();
      for(let x=-20;x<=W+20;x+=20){const y=H*.58+k*86+Math.sin(x*.006+q*.7+k*.9)*38+Math.sin(x*.013-q*.5+k)*14;x<0?c.moveTo(x,y):c.lineTo(x,y)}
      c.stroke();
    }
  }else{
    c.lineWidth=6;const cx=W*.78,cy=H*.74;
    for(let k=0;k<9;k++){
      const rad=140+k*120+((q*28)%120);c.strokeStyle='rgba(255,255,255,'+(.08*(1-rad/1250))+')';
      c.beginPath();c.arc(cx,cy,rad,0,Math.PI*2);c.stroke();
    }
  }
  c.restore();
}
/* story furniture: segmented progress, then the brand row. Segment i of n fills while slide i plays. */
function chrome(c,th,D,i,n,t,dur,cover){
  if(cover){
  const s=56;
  logo(c,LX,Y.mast,s,th.logoBg);
  T(c,'6 Mile',LX+s+18,Y.mast+s/2+13,{size:38,w:700,c:th.fg,d:true,tr:-.01});
  const px=LX+s+18+mw(c,'6 Mile',38,700,-.01,true)+20,ptxt=String(D.year);
  const pw=mw(c,ptxt,24,700,.04)+36;
  rr(c,px,Y.mast+10,pw,36,18);c.fillStyle='rgba(255,255,255,.16)';c.fill();
  T(c,ptxt,px+18,Y.mast+35,{size:24,w:700,c:th.fg,tr:.04});
  }
  const ft=cover?'':(D.isMonth?MONL[D.month]+' '+D.year:'Yearly Activity Wrapped '+D.year)+(D.type?', '+D.type.toLowerCase()+' only':'');
  if(ft)T(c,ft,LX,Y.foot,{size:28,w:500,c:th.mute,maxW:CW});
  if(D.sample&&!cover)T(c,'Example data, not a real athlete',LX,Y.foot+40,{size:26,w:400,c:th.mute});
}
/* small caps line with a dash in front, like a magazine section marker */
function eyebrow(c,th,s,y){
  const p=rv();
  if(p>0){c.save();c.globalAlpha=p;c.fillStyle=th.ac;rr(c,LX,(y||Y.eb)-10-(1-p)*20,44,4,2);c.fill();c.restore()}
  T(c,s.toUpperCase(),LX+64,y||Y.eb,{size:26,w:700,c:th.ac,tr:.16,maxW:CW-80});
}
/* The headline of a slide: one figure, one line saying what it is, one line of context.
   lay 'top' puts the figure up high and the art below it; 'bot' puts the art up high and the figure below it.
   Returns the free band {y0,y1} for the art. Numeric figures count up. */
function figText(fig){
  if(!AN.on)return fig;
  const m=/^([+-]?)(\d[\d,]*\.?\d*)(%?)$/.exec(fig);if(!m)return fig;
  const raw=m[2].replace(/,/g,''),dec=(raw.split('.')[1]||'').length,v=parseFloat(raw)*ez((AN.t-.1)/1.5);
  return m[1]+v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+m[3];
}
function head(c,th,fig,line,sub,o){
  o=o||{};const bot=o.lay==='bot';
  if(EB)eyebrow(c,th,EB);
  let size=o.size||290;
  let lines=[String(fig)];
  while(size>150&&mw(c,fig,size,800,-.03,true)>CW)size-=10;
  if(mw(c,fig,size,800,-.03,true)>CW){size=150;lines=wrapLines(c,fig,CW,size,800,-.03,true).slice(0,2)}
  const lh=size*.94,base=o.base||(bot?1286:720),fy=base-(lines.length-1)*lh;
  if(lines.length===1)lines=[figText(String(fig))];
  lines.forEach((l,i)=>T(c,l,LX,fy+i*lh,{size,w:800,tr:-.03,c:th.fg,d:true,maxW:CW}));
  const ly=base+(bot?100:96);
  T(c,line,LX,ly,{size:62,w:700,tr:-.01,c:th.ac,d:true,maxW:CW});
  let n=0;
  if(sub)n=wrapL(c,sub,LX,ly+60,CW,48,{size:36,w:500,c:th.mute},2);
  return bot?{y0:450,y1:1040}:{y0:ly+60+(n?(n-1)*48:0)+72,y1:1580};
}
/* the one card style: a rounded tile, 32px corners, a hairline edge */
function tile(c,x,y,w,h,fill){
  const p=rv();if(p<=0)return;
  c.save();c.globalAlpha=p;y+=(1-p)*34;rr(c,x,y,w,h,32);c.fillStyle=fill;c.fill();
  if(fill===TH.dusk.tile||/^rgba\(255,255,255/.test(fill)){c.lineWidth=2;c.strokeStyle='rgba(255,255,255,.12)';c.stroke()}
  c.restore();
}
function pill(c,x,y,w,h,col){rr(c,x,y,Math.max(w,h),h,h/2);c.fillStyle=col;c.fill()}
/* ranked rows: each is a tile with a name, a figure and, when it has a share, a round-capped bar */
function rows(c,th,items,R,o){
  o=o||{};const n=items.length,gap=16,rh=Math.min(o.rh||140,(R.y1-R.y0-gap*(n-1))/n);
  const sub=rh>=124,bh=12;
  items.forEach((r,i)=>{
    const y=R.y0+i*(rh+gap),hi=!!r.hi;
    tile(c,LX,y,CW,rh,hi?th.ac:th.tile);
    const tc=hi?th.onAc:th.fg,mc=hi?th.onAc:th.mute,hasBar=r.share!=null;
    const ty=sub?y+(hasBar?54:62):y+(hasBar?52:rh/2+14);
    T(c,r.l,LX+32,ty,{size:40,w:700,c:tc,maxW:CW-300});
    if(sub&&r.sub)T(c,r.sub,LX+32,ty+38,{size:28,w:500,c:mc,maxW:CW-300});
    T(c,r.v,RX-32,ty+(sub?0:0),{size:50,w:800,tr:-.02,c:tc,d:true,a:'right',maxW:260});
    if(hasBar){
      const by=y+rh-bh-24,bw=CW-64;
      pill(c,LX+32,by,bw,bh,hi?'rgba(14,19,48,.2)':th.track);
      pill(c,LX+32,by,bw*Math.max(.04,r.share)*gr(i,.7,.9,.08),bh,hi?th.onAc:th.art1);
    }
  });
}
function crPts(pts,steps){
  steps=steps||20;const out=[];
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
    for(let s=0;s<steps;s++){
      const t=s/steps,t2=t*t,t3=t2*t;
      out.push({
        x:.5*(2*p1.x+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),
        y:.5*(2*p1.y+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)
      });
    }
  }
  out.push({x:pts[pts.length-1].x,y:pts[pts.length-1].y});
  let l=0;out.forEach((p,i)=>{if(i)l+=Math.hypot(p.x-out[i-1].x,p.y-out[i-1].y);p.l=l});
  return out;
}
function poly(c,pts,close){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(close)c.closePath()}
function atLen(pts,L){
  const tot=pts[pts.length-1].l;L=Math.max(0,Math.min(tot,L));
  for(let i=1;i<pts.length;i++)if(pts[i].l>=L){const a=pts[i-1],b=pts[i],t=(L-a.l)/Math.max(1e-6,b.l-a.l);return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}
  return pts[pts.length-1];
}
function rng(seed){let s=seed|0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function dot(c,x,y,r,col){if(AN.on&&!AN.hold){const p=ez((AN.t-.35-Math.min(AN.d++*.004,1.3))/.4);if(p<=0)return;r*=p}c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
const distStr=(m,U)=>{const v=m/U.f;return num(v,v>=100?0:1)};
const dShort=a=>MONL[a.m].slice(0,3)+' '+a.d;
/* vertical bars with full round caps */
function vbars(c,th,vals,x,base,w,h,o){
  o=o||{};const n=vals.length,mx=Math.max(1e-9,...vals),pitch=w/n,bw=Math.max(5,pitch*(o.fill||.6));
  const hi=o.hi==null?vals.indexOf(Math.max(...vals)):o.hi;
  const stp=Math.min(.05,1.1/n);
  vals.forEach((v,i)=>{
    const bh=(v>0?Math.max(bw,v/mx*h):bw*.5)*Math.max(.02,gr(i,.45,.8,stp)),bx=x+i*pitch+(pitch-bw)/2;
    rr(c,bx,base-bh,bw,bh,bw/2);c.fillStyle=v<=0?th.track:(i===hi?th.ac:th.art1);c.globalAlpha=(i===hi||v<=0)?1:.9;c.fill();c.globalAlpha=1;
  });
  return{hi,pitch,bw,mx};
}

/* ---------- challenge badges: original medal designs, one colour per month ---------- */
const BTONE=['#5B8DEF','#F2B33D','#2FCFB4','#7ED957','#FF8A3D','#2BB7F2','#FF5C7A','#B072F5','#6A7CF7','#FF6B35','#E5C21F','#3CC8E0'];
function bShade(hex,k){const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(v*k)));return 'rgb('+f(n>>16)+','+f((n>>8)&255)+','+f(n&255)+')'}
function bPath(c,cx,cy,r,shape){
  c.beginPath();
  if(shape==='h'){for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3;c[i?'lineTo':'moveTo'](cx+r*Math.cos(a),cy+r*Math.sin(a))}c.closePath()}
  else c.arc(cx,cy,r,0,Math.PI*2);
}
function drawBadge(c,cx,cy,r,info,m){
  const tone=BTONE[((m%12)+12)%12],sh=info.shape;
  c.save();c.lineJoin='round';
  const g=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r);g.addColorStop(0,bShade(tone,1.28));g.addColorStop(.5,tone);g.addColorStop(1,bShade(tone,.62));
  bPath(c,cx,cy,r,sh);c.fillStyle=g;c.fill();
  c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
  bPath(c,cx,cy,r*.8,sh);c.fillStyle='#0E1530';c.fill();
  c.lineWidth=Math.max(2,r*.04);c.strokeStyle=bShade(tone,1.15);c.stroke();
  /* soft light across the top of the face */
  bPath(c,cx,cy,r*.8,sh);c.save();c.clip();
  const hg=c.createLinearGradient(cx,cy-r*.8,cx,cy+r*.1);hg.addColorStop(0,'rgba(255,255,255,.2)');hg.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=hg;c.fillRect(cx-r,cy-r,2*r,1.1*r);c.restore();
  c.textAlign='center';c.textBaseline='alphabetic';
  let fs=r*(info.t.length>3?.46:.66);c.font='800 '+fs+'px '+DISP;
  const mw=c.measureText(info.t).width;if(mw>r*1.3){fs*=r*1.3/mw;c.font='800 '+fs+'px '+DISP}
  c.fillStyle='#fff';c.fillText(info.t,cx,cy+fs*.22);
  const cs=Math.max(7,r*.15);c.font='700 '+cs+'px '+SANS;c.fillStyle=bShade(tone,1.35);
  if('letterSpacing' in c)c.letterSpacing=(cs*.12)+'px';
  c.fillText(info.cap,cx,cy+r*.56);
  if('letterSpacing' in c)c.letterSpacing='0px';
  c.restore();
}
