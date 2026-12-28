function frame(c,th,D,i,n,cover,t,dur){
  AN.k=0;AN.d=0;AN.hold=true;
  bgWorld(c,th,i,t);chrome(c,th,D,i,n,t||0,dur||AN.dur,cover);
  AN.hold=false;AN.k=0;AN.d=0;
}

function buildSlides(D){
  const U=UNITS[D.unit],st=D.st,S=[];
  const hasD=st.dist>0;
  /* the top sport is the one with the most distance; sports with no distance fall back to time */
  const tlist=st.typeList.slice().sort((a,b)=>hasD?(b.dist-a.dist||b.time-a.time):(b.time-a.time));
  const dim=D.isMonth?new Date(D.year,D.month+1,0).getDate():0;
  const plural=(n,a,b)=>n===1?a:b;
  const hrs1=h=>h>=100?num(h):num(h,1);

  /* ===== the hook: one huge number that is on screen from the first frame and counts up at once; short on purpose ===== */
  {
    const fig=hasD?distStr(st.dist,U):hrs1(st.time/3600),unit=hasD?U.name:'hours';
    const mar=st.dist/MARATHON;
    const sub=hasD&&mar>=1?'That is '+num(mar,mar>=10?0:1)+' '+(Math.round(mar*10)/10===1?'marathon':'marathons')+' of moving.':num(st.n)+' '+plural(st.n,'activity','activities')+(D.isMonth?' this month.':' this year.');
    S.push({id:'hook',dur:2.6,th:TH.wine,draw:(c,th)=>{
      let size=400;const wide=fig.replace(/\d/g,'8');while(size>150&&mw(c,wide,size,800,-.03,true)>CW-20)size-=10;
      const was=AN.hold;AN.hold=true;
      T(c,figText(fig),LX,930,{size,w:800,tr:-.03,c:th.fg,d:true});
      AN.hold=was;
      T(c,unit,LX,1040,{size:100,w:800,tr:-.02,c:th.ac,d:true,maxW:CW});
      T(c,sub,LX,1112,{size:40,w:500,c:th.mute,maxW:CW});
      const cy=1400,ow=CW,oh=330,pg=gr(0,.1,1.7);
      for(let k=0;k<2;k++){
        const w=ow-k*70,h=oh-k*70,len=stadLen(w,h),p=pg;
        if(p<=.004)continue;
        stad(c,CX,cy,w,h,false);c.save();c.setLineDash([len*p,len*2]);c.lineWidth=k?12:16;c.lineCap='round';c.strokeStyle=k?th.ac:'rgba(255,255,255,.88)';c.stroke();c.restore();
      }
      if(pg>.004&&pg<.999){const p=stadPt(CX,cy,ow,oh,pg-(ow-oh)/2/stadLen(ow,oh));c.beginPath();c.arc(p.x,p.y,17,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.lineWidth=6;c.strokeStyle=th.g[1];c.stroke()}
    }});
  }

  /* ===== front page: six track lanes drawn in one after another, the period in the infield ===== */
  S.push({id:'cover',cover:true,th:TH.dusk,draw:(c,th)=>{
    eyebrow(c,th,'6 Mile Wrapped, '+D.year);
    c.save();c.font='800 560px '+DISP;c.fillStyle='rgba(255,255,255,.055)';c.textAlign='left';c.fillText(String(D.year),LX-34,1520);c.restore();
    [D.isMonth?'Monthly':'Yearly','Activity','Wrapped'].forEach((t,i)=>T(c,t,LX,640+i*150,{size:150,w:800,tr:-.03,c:i===2?th.ac:th.fg,d:true,maxW:CW}));
    const cy=1290,ow=CW,oh=440,gp=28;
    for(let k=0;k<6;k++){
      const w=ow-2*k*gp,h=oh-2*k*gp,len=stadLen(w,h),pg=gr(k,.35,1.1,.12);
      if(pg<=.004)continue;
      stad(c,CX,cy,w,h,false);c.save();c.setLineDash([len*pg,len*2]);c.lineWidth=14;c.lineCap='round';c.strokeStyle=k===2?th.ac:'rgba(255,255,255,.86)';c.stroke();c.restore();
    }
    const iw=ow-10*gp,txt=D.isMonth?MONL[D.month].slice(0,3)+' '+D.year:String(D.year);
    T(c,txt,CX,cy+48,{size:130,w:800,tr:-.02,c:th.fg,d:true,a:'center',maxW:iw-90});
    if(AN.on&&AN.t>1.8){
      const p=stadPt(CX,cy,ow-4*gp,oh-4*gp,((AN.t-1.8)/3)%1);
      c.beginPath();c.arc(p.x,p.y,15,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.lineWidth=5;c.strokeStyle=th.g[1];c.stroke();
    }
    const parts=[num(st.n)+' '+plural(st.n,'activity','activities')];
    if(hasD)parts.push(distStr(st.dist,U)+' '+U.u);
    parts.push(hrs1(st.time/3600)+' hours');
    if(D.sample)T(c,'Example data, not a real athlete',LX,1690,{size:26,w:400,c:th.mute});
    let x=LX;
    parts.forEach(t=>{
      const w=mw(c,t,30,600)+48,p=rv();
      if(p>0){c.save();c.globalAlpha=p;rr(c,x,1560+(1-p)*30,w,68,34);c.fillStyle='rgba(255,255,255,.12)';c.fill();c.lineWidth=2;c.strokeStyle='rgba(255,255,255,.26)';c.stroke();c.restore()}
      T(c,t,x+24,1604,{size:30,w:600,c:th.fg});x+=w+14;
    });
  }});

  /* ===== days active: one dot per day on four lanes, one lane per quarter ===== */
  {
    const span=D.span,dn=st.days.size,pct=Math.round(Math.min(1,dn/span)*100);
    const sub=pct+'% of the '+(D.isMonth?'month':(D.partial?'year so far':'year'));
    S.push({id:'days',draw:(c,th)=>{
      const R=head(c,th,String(dn),plural(dn,'day on the move','days on the move'),sub);
      if(D.isMonth){
        const first=(new Date(D.year,D.month,1).getDay()+6)%7,px=116,py=94,r=38,x0=CX-3*px;
        const rows6=Math.ceil((first+dim)/7),y0=R.y0+30+(R.y1-R.y0-30-rows6*py)/2;
        ['M','T','W','T','F','S','S'].forEach((l,i)=>T(c,l,x0+i*px,y0-14,{size:28,w:600,c:th.mute,a:'center'}));
        for(let d=1;d<=dim;d++){
          const k=first+d-1,x=x0+(k%7)*px,y=y0+Math.floor(k/7)*py+r,on=st.days.has(dnOf(D.year,D.month,d));
          dot(c,x,y,r,on?th.ac:th.tile);
          T(c,String(d),x,y+10,{size:28,w:on?700:500,c:on?th.onAc:th.mute,a:'center'});
        }
      }else{
        const cy=(R.y0+R.y1)/2+10,ow=CW-20,oh=Math.min(520,R.y1-R.y0-20),gp=42;
        for(let q=0;q<4;q++){
          const w=ow-2*q*gp,h=oh-2*q*gp,qs=dnOf(D.year,q*3,1),qe=dnOf(D.year,q*3+3,1),n=qe-qs,rad=q<2?7.5:6.5;
          for(let k=0;k<n;k++){
            const d=qs+k,p=stadPt(CX,cy,w,h,(k+.5)/n),on=st.days.has(d);
            dot(c,p.x,p.y,rad,on?th.ac:(d>D.todayDn?'rgba(255,255,255,.07)':th.track));
          }
        }
        const iw=ow-8*gp;
        T(c,pct+'%',CX,cy+30,{size:110,w:800,tr:-.02,c:th.fg,d:true,a:'center',maxW:iw-60});
        T(c,'of days active',CX,cy+78,{size:28,w:500,c:th.mute,a:'center'});
      }
    }});
  }

  /* ===== distance: a road with a marker for every marathon ===== */
  if(hasD){
    const mar=st.dist/MARATHON,laps=st.dist/400;
    S.push({id:'distance',draw:(c,th)=>{
      const R=head(c,th,distStr(st.dist,U),U.name+' covered',num(mar,mar>=10?0:1)+' '+(mar===1?'marathon':'marathons')+', '+num(laps)+' laps of a track');
      const a=R.y0+30,b=R.y1-70,gy=(b-a)/4;
      const pts=crPts([{x:860,y:a},{x:230,y:a+gy},{x:860,y:a+2*gy},{x:230,y:a+3*gy},{x:700,y:b}],26);
      c.lineJoin='round';c.lineCap='round';
      const tot=pts[pts.length-1].l,pg=gr(0,.5,1.8);
      if(pg>.004){c.save();c.setLineDash([tot*pg,tot*2]);poly(c,pts);c.lineWidth=56;c.strokeStyle=th.art1;c.stroke();c.restore()}
      const part=pts.filter(p=>p.l<=tot*pg);
      if(part.length>1){c.save();c.setLineDash([2,22]);poly(c,part);c.lineWidth=5;c.strokeStyle=th.g[1];c.stroke();c.restore()}
      const badge=(p,txt)=>{dot(c,p.x,p.y,32,th.fg);T(c,txt,p.x,p.y+11,{size:32,w:700,c:th.bg,a:'center',maxW:50,d:true})};
      if(mar>=1){
        const step=mar>10?Math.ceil(mar/10):1,cnt=Math.floor(mar/step);
        for(let k=1;k<=cnt;k++){const f=k*step/mar;if(f<.97&&f<=pg)badge(atLen(pts,tot*f),String(k*step))}
        if(pg>.98){const e=atLen(pts,tot);dot(c,e.x,e.y,24,th.ac)}
        T(c,step>1?'Each marker is '+step+' marathons':'Each marker is a marathon',LX,R.y1-6,{size:28,w:500,c:th.mute});
      }else{
        const s0=atLen(pts,0);dot(c,s0.x,s0.y,18,th.fg);
        badge(atLen(pts,tot),'42K');
        const p=atLen(pts,tot*Math.max(.03,mar)*pg);dot(c,p.x,p.y,24,th.ac);
        T(c,'One marathon is 42.2 km',LX,R.y1-6,{size:28,w:500,c:th.mute});
      }
    }});
  }

  /* ===== time ===== */
  {
    const hrs=st.time/3600;
    const vals=D.isMonth?Array.from({length:dim},(_,i)=>{const dd=[...st.days.values()].find(x=>x.d===i+1);return dd?dd.time:0}):st.wk.slice(0,Math.ceil((D.span+3)/7)).map(w=>w.time);
    S.push({id:'time',draw:(c,th)=>{
      const R=head(c,th,hrs1(hrs),plural(hrs,'hour moving','hours moving'),num(hrs/24,1)+' full days across '+num(st.n)+' '+plural(st.n,'activity','activities'),{lay:'bot'});
      const base=R.y1-70,hh=base-R.y0-60,b=vbars(c,th,vals,LX,base,CW,hh,{fill:D.isMonth?.62:.6});
      T(c,D.isMonth?'Longest day '+hm(vals[b.hi]):'Biggest week '+hm(vals[b.hi]),LX,R.y0+20,{size:30,w:600,c:th.mute});
      if(D.isMonth)[1,8,15,22,Math.min(29,dim)].forEach(d=>T(c,String(d),LX+(d-1)*b.pitch+b.pitch/2,base+46,{size:28,w:500,c:th.mute,a:'center'}));
      else for(let m=0;m<12;m+=1){const wk=Math.floor((dnOf(D.year,m,1)-dnOf(D.year,0,1))/7);if(wk<vals.length)T(c,MON[m][0]+MON[m].slice(1).toLowerCase(),LX+wk*b.pitch+b.pitch/2,base+46,{size:26,w:500,c:th.mute,a:'center',maxW:b.pitch*4.2})}
    }});
  }

  /* ===== sports ===== */
  {
    const tl=tlist.slice(0,5),top=tl[0],tot=hasD?st.dist:st.time,share=tot>0?(hasD?top.dist:top.time)/tot:0;
    S.push({id:'sports',draw:(c,th)=>{
      const R=head(c,th,top.type,tl.length>1?'is your top sport':'is your sport',tl.length>1?Math.round(share*100)+'% of your '+(hasD?'distance':'time'):num(top.n)+' '+plural(top.n,'activity','activities'));
      rows(c,th,tl.map((t,i)=>({l:t.type,sub:num(t.n)+' '+plural(t.n,'activity','activities')+', '+hrs1(t.time/3600)+' h',v:hasD&&t.dist>0?distStr(t.dist,U)+' '+U.u:hrs1(t.time/3600)+' h',share:tot>0?(hasD?t.dist:t.time)/tot:0,hi:i===0})),R);
    }});
  }

  /* ===== longest efforts ===== */
  {
    const L5=st.top5,byD=hasD;
    if(L5.length>=2)S.push({id:'top5',draw:(c,th)=>{
      const a=L5[0];
      const R=head(c,th,byD?distStr(a.dist,U):hm(a.time),(byD?U.u+' ':'')+'was your longest',(a.name||a.type)+', '+dShort(a));
      rows(c,th,L5.slice(1).map((x,i)=>({l:x.name||x.type,sub:dShort(x)+', '+x.type,v:byD?distStr(x.dist,U)+' '+U.u:hm(x.time)})),R);
    }});
  }

  /* ===== month by month / compared to last month ===== */
  if(!D.isMonth){
    const key=hasD?'dist':'time',vals=st.mon.map(m=>m[key]),pk=vals.indexOf(Math.max(...vals));
    const fmt=v=>hasD?distStr(v,U)+' '+U.u:hm(v);
    const act=vals.filter(v=>v>0).length,avg=vals.reduce((a,b)=>a+b,0)/Math.max(1,act);
    S.push({id:'months',draw:(c,th)=>{
      const R=head(c,th,MONL[pk],'was your biggest month',fmt(vals[pk])+', against an average of '+fmt(avg),{lay:'bot',size:240});
      const base=R.y1-70,b=vbars(c,th,vals,LX,base,CW,base-R.y0-20,{fill:.56,hi:pk});
      MON.forEach((m,i)=>T(c,m[0],LX+i*b.pitch+b.pitch/2,base+46,{size:30,w:i===pk?700:500,c:i===pk?th.fg:th.mute,a:'center'}));
    }});
  }else if(D.prev){
    const P=D.prev,pn=MONL[D.pm];
    const rs=[];
    if(hasD&&P.dist>0)rs.push(['Distance',st.dist,P.dist,v=>distStr(v,U)+' '+U.u]);
    rs.push(['Time',st.time,P.time,v=>hm(v)]);
    rs.push(['Activities',st.n,P.n,v=>num(v)]);
    const lead=rs[0],dl=lead[2]>0?(lead[1]-lead[2])/lead[2]:0;
    S.push({id:'compare',draw:(c,th)=>{
      const R=head(c,th,(dl>=0?'+':'-')+Math.round(Math.abs(dl)*100)+'%',lead[0].toLowerCase()+' vs '+pn,'');
      const gap=16,bh=Math.min(196,(R.y1-R.y0-gap*(rs.length-1))/rs.length),maxW=480;
      rs.forEach((r,i)=>{
        const y=R.y0+i*(bh+gap),mx=Math.max(r[1],r[2],1e-9);
        tile(c,LX,y,CW,bh,th.tile);
        T(c,r[0],LX+32,y+50,{size:34,w:700,c:th.fg});
        [[r[1],MONL[D.month],true],[r[2],pn,false]].forEach((b,k)=>{
          const by=y+76+k*46,bw=Math.max(14,b[0]/mx*maxW);
          T(c,b[1].slice(0,3),LX+32,by+22,{size:28,w:500,c:th.mute});
          pill(c,LX+118,by+4,bw,20,b[2]?th.ac:th.art1);
          T(c,r[3](b[0]),LX+118+bw+16,by+25,{size:30,w:b[2]?700:500,c:th.fg});
        });
      });
    }});
  }else{
    const wv=[0,0,0,0,0];
    for(const a of st.days.values())wv[Math.min(4,Math.floor((a.d-1)/7))]+=hasD?a.dist:a.time;
    const vals=wv.slice(0,Math.ceil(dim/7)),pk=vals.indexOf(Math.max(...vals));
    S.push({id:'weeks',draw:(c,th)=>{
      const R=head(c,th,'Week '+(pk+1),'was your biggest week',hasD?distStr(vals[pk],U)+' '+U.u:hm(vals[pk]),{lay:'bot',size:250});
      const base=R.y1-70,b=vbars(c,th,vals,LX+40,base,CW-80,base-R.y0-50,{fill:.5,hi:pk});
      vals.forEach((v,i)=>{
        const cx=LX+40+i*b.pitch+b.pitch/2;
        T(c,'Wk '+(i+1),cx,base+46,{size:28,w:i===pk?700:500,c:i===pk?th.fg:th.mute,a:'center'});
        T(c,hasD?distStr(v,U):hm(v),cx,base-Math.max(b.bw,v/b.mx*(base-R.y0-50))-18,{size:30,w:600,c:th.fg,a:'center'});
      });
    }});
  }

  /* ===== year on year, same months in both years ===== */
  if(D.yoy){
    const Y=D.yoy,C=Y.cur,P=Y.prev,pn=String(Y.py),cn=String(D.year);
    const rs=[];
    if(hasD&&P.dist>0&&C.dist>0)rs.push(['Distance',C.dist,P.dist,v=>distStr(v,U)+' '+U.u]);
    rs.push(['Time',C.time,P.time,v=>hm(v)]);
    rs.push(['Activities',C.n,P.n,v=>num(v)]);
    const lead=rs[0],dl=lead[2]>0?(lead[1]-lead[2])/lead[2]:0;
    const span=(Y.m0===0&&Y.m1===11)?'Full year compared':'Compared over '+MONL[Y.m0].slice(0,3)+' to '+MONL[Y.m1].slice(0,3);
    S.push({id:'yoy',draw:(c,th)=>{
      const R=head(c,th,(dl>=0?'+':'-')+Math.round(Math.abs(dl)*100)+'%',lead[0].toLowerCase()+' vs '+pn,span);
      const gap=16,bh=Math.min(196,(R.y1-R.y0-gap*(rs.length-1))/rs.length),maxW=480;
      rs.forEach((r,i)=>{
        const y=R.y0+i*(bh+gap),mx=Math.max(r[1],r[2],1e-9);
        tile(c,LX,y,CW,bh,th.tile);
        T(c,r[0],LX+32,y+50,{size:34,w:700,c:th.fg});
        [[r[1],cn,true],[r[2],pn,false]].forEach((b,k)=>{
          const by=y+76+k*46,bw=Math.max(14,b[0]/mx*maxW);
          T(c,b[1],LX+32,by+22,{size:28,w:500,c:th.mute});
          pill(c,LX+118,by+4,bw,20,b[2]?th.ac:th.art1);
          T(c,r[3](b[0]),LX+118+bw+16,by+25,{size:30,w:b[2]?700:500,c:th.fg});
        });
      });
    }});
  }

  /* ===== streak ===== */
  if(st.streak.len>=2){
    const sk=st.streak,sd=new Date(sk.start*864e5),ed=new Date(sk.end*864e5);
    let acts=0;for(let d=sk.start;d<=sk.end;d++){const x=st.days.get(d);if(x)acts+=x.n}
    S.push({id:'streak',draw:(c,th)=>{
      const R=head(c,th,String(sk.len),'days in a row',MONL[sd.getUTCMonth()].slice(0,3)+' '+sd.getUTCDate()+' to '+MONL[ed.getUTCMonth()].slice(0,3)+' '+ed.getUTCDate()+', '+num(acts)+' '+plural(acts,'activity','activities'));
      const n=sk.len,cols=n<=7?n:n<=16?8:n<=40?10:14,p=Math.min(n<=7?170:112,CW/cols),r=p*.42,rws=Math.ceil(n/cols);
      const y0=R.y0+(R.y1-R.y0-rws*p)/2;
      for(let i=0;i<n;i++){
        const rw=Math.floor(i/cols),inRow=Math.min(cols,n-rw*cols),x=LX+(i%cols)*p+r+(p-2*r)/2,y=y0+rw*p+p/2;
        dot(c,x,y,r,th.ac);
        if(r>=26){const dd=new Date((sk.start+i)*864e5).getUTCDate();T(c,String(dd),x,y+r*.34,{size:r*.8,w:700,c:th.onAc,a:'center'})}
      }
    }});
  }

  /* ===== rhythm: a 24 hour clock ===== */
  {
    const pk=st.peakHr,mxh=Math.max(1,...st.hr);
    const tag=pk<5?'early bird':pk<11?'morning mover':pk<15?'midday mover':pk<19?'after-work mover':'night owl';
    S.push({id:'rhythm',draw:(c,th)=>{
      const R=head(c,th,hr12(pk),'is when you start',WD[st.peakWd]+'s are your day. You are a '+tag+'.');
      const cx=CX,cy=(R.y0+R.y1)/2+4,r0=118,r1=Math.min(280,(R.y1-R.y0)/2-44);
      c.lineCap='round';
      for(let h=0;h<24;h++){
        const a=-Math.PI/2+h/24*Math.PI*2,v=Math.sqrt(st.hr[h]/mxh),L=r0+(v>0?Math.max(40,v*(r1-r0)):10)*Math.max(.02,gr(h,.5,.7,.025));
        c.beginPath();c.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);c.lineTo(cx+Math.cos(a)*L,cy+Math.sin(a)*L);
        c.lineWidth=18;c.strokeStyle=h===pk?th.ac:(v>0?th.art1:th.track);c.stroke();
      }
      [['12 AM',0],['6 AM',6],['12 PM',12],['6 PM',18]].forEach(([t,h])=>{
        const a=-Math.PI/2+h/24*Math.PI*2,rr2=r1+44;
        T(c,t,cx+Math.cos(a)*rr2,cy+Math.sin(a)*rr2+10,{size:26,w:500,c:th.mute,a:'center'});
      });
      T(c,WD[st.peakWd].slice(0,3),cx,cy+26,{size:64,w:800,tr:-.02,c:th.fg,d:true,a:'center'});
    }});
  }

  /* ===== fitness curve ===== */
  {
    const endDn=D.isMonth?dnOf(D.year,D.month,dim):dnOf(D.year,11,31),startDn=D.isMonth?dnOf(D.year,D.month,1):dnOf(D.year,0,1);
    const ser=fitnessSeries(D.all,Math.min(endDn,D.todayDn)).filter(p=>p.dn>=startDn);
    if(ser.length>=21&&st.n>=8){
      const pkI=ser.reduce((b,p,i)=>p.ctl>ser[b].ctl?i:b,0),pk=ser[pkI],pd=new Date(pk.dn*864e5);
      const mxv=Math.max(...ser.map(p=>Math.max(p.ctl,p.atl)))*1.1;
      S.push({id:'fitness',draw:(c,th)=>{
        const R=head(c,th,D.isMonth?MONL[pd.getUTCMonth()].slice(0,3)+' '+pd.getUTCDate():MONL[pd.getUTCMonth()],'was your fitness peak','Our own estimate from the load of every activity, not a Strava score.',{lay:'bot',size:240});
        const base=R.y1-70,hh=base-R.y0-40,n=ser.length,X=i=>LX+i/(n-1)*CW,Y2=v=>base-v/mxv*hh;
        const stp=Math.max(1,Math.floor(n/70)),ctl=[],atl=[];
        ser.forEach((p,i)=>{if(i%stp===0||i===n-1){ctl.push({x:X(i),y:Y2(p.ctl)});atl.push({x:X(i),y:Y2(p.atl)})}});
        const cp=crPts(ctl,6),pg=gr(0,.6,1.6);
        c.save();c.beginPath();c.rect(LX-30,R.y0-120,(CW+60)*pg,R.y1-R.y0+240);c.clip();
        poly(c,cp);c.lineTo(cp[cp.length-1].x,base);c.lineTo(cp[0].x,base);c.closePath();c.fillStyle=th.tile;c.fill();
        c.lineJoin='round';c.lineCap='round';
        poly(c,crPts(atl,6));c.lineWidth=3;c.strokeStyle=th.art2;c.stroke();
        poly(c,cp);c.lineWidth=8;c.strokeStyle=th.fg;c.stroke();
        const px=X(pkI),py=Y2(pk.ctl);dot(c,px,py,17,th.ac);
        T(c,'Peak '+num(pk.ctl),Math.max(LX+60,Math.min(RX-60,px)),py-34,{size:30,w:700,c:th.fg,a:'center'});
        c.restore();
        if(D.isMonth)[1,8,15,22,dim].forEach(d=>T(c,String(d),X(Math.min(n-1,d-1)),base+46,{size:28,w:500,c:th.mute,a:'center'}));
        else MON.forEach((m,i)=>{const k=dnOf(D.year,i,1)-startDn;if(k>=0&&k<n)T(c,m[0],X(k),base+46,{size:28,w:500,c:th.mute,a:'center'})});
      }});
    }
  }

  /* ===== relative effort ===== */
  if(st.effort>0&&st.topEffort.length>=2){
    const te=st.topEffort;
    S.push({id:'effort',draw:(c,th)=>{
      const R=head(c,th,num(st.effort),'total Relative Effort',num(st.effort/Math.max(1,st.days.size))+' per active day, '+num(st.effort/Math.max(1,st.n))+' per activity');
      rows(c,th,te.map((a,i)=>({l:a.name||a.type,sub:dShort(a)+', '+a.type,v:num(a.effort),hi:i===0})),R);
    }});
  }

  /* ===== heart rate zones (estimated) ===== */
  if(st.hrActs.length>=8){
    const mx=Math.max(st.maxHr,...D.all.map(a=>a.maxHr)),z=[0,0,0,0,0];let tt=0,sum=0;
    st.hrActs.forEach(a=>{const p=a.avgHr/mx,k=p<.6?0:p<.7?1:p<.8?2:p<.9?3:4;z[k]+=a.time;tt+=a.time;sum+=a.avgHr*a.time});
    const top=z.indexOf(Math.max(...z)),ZN=['Recovery','Endurance','Tempo','Threshold','Max effort'],zm=Math.max(...z);
    if(tt>0&&mx>100)S.push({id:'hr',draw:(c,th)=>{
      const R=head(c,th,'Zone '+(top+1),'is where you lived',ZN[top]+', average '+Math.round(sum/tt)+' bpm, highest '+mx+' bpm');
      rows(c,th,z.map((v,i)=>({l:'Zone '+(i+1)+'  '+ZN[i],v:Math.round(v/tt*100)+'%',share:v/zm,hi:i===top})),R,{rh:112});
    }});
  }

  /* ===== climb: layered ridges and an Everest line ===== */
  if(st.elev>0){
    const ev=st.elev/UNITS.km.everest,ex=st.elev*U.ef,fr=Math.min(1,ev),cl=st.climb;
    S.push({id:'climb',draw:(c,th)=>{
      const R=head(c,th,num(ex),(D.unit==='mi'?'feet':'meters')+' climbed',(ev>=1?num(ev,1)+' times the height of Everest':Math.max(1,Math.round(ev*100))+'% of Everest')+(cl?'. Biggest climb: '+num(cl.elev*U.ef)+' '+U.eu+'.':''),{lay:'bot'});
      const base=R.y1-20,apex=R.y0+90,H2=base-apex,g1=gr(0,.35,1.3),g2=gr(0,.9,1.4);
      const ridge=(pts,col)=>{c.beginPath();c.moveTo(LX,base);pts.forEach(p=>c.lineTo(LX+p[0]*CW,base-p[1]*H2*g1));c.lineTo(RX,base);c.closePath();c.fillStyle=col;c.fill()};
      ridge([[0,.2],[.12,.46],[.2,.36],[.33,.62],[.46,.4],[.58,.55],[.72,.3],[.86,.5],[1,.28]],'rgba(255,255,255,.09)');
      const peak=[[0,0],[.3,.34],[.38,.28],[.52,1],[.62,.62],[.7,.66],[.8,.3],[1,0]];
      ridge(peak,th.track);
      c.save();c.beginPath();c.moveTo(LX,base);peak.forEach(p=>c.lineTo(LX+p[0]*CW,base-p[1]*H2*g1));c.lineTo(RX,base);c.closePath();c.clip();
      const gy=base-H2*g1*fr*g2;c.fillStyle=th.art1;c.fillRect(LX,gy,CW,base-gy+2);c.restore();
      c.save();c.setLineDash([2,16]);c.lineCap='round';c.lineWidth=5;c.strokeStyle=th.fg;c.beginPath();c.moveTo(LX,apex);c.lineTo(RX,apex);c.stroke();c.restore();
      T(c,'Everest '+num(UNITS[D.unit].everest)+' '+U.eu,LX,apex-20,{size:28,w:600,c:th.fg});
      dot(c,RX-70,apex+64,44,th.ac);
    }});
  }

  /* ===== highlights: four tiles, one of them lit ===== */
  {
    const cards=[];
    if(st.longest)cards.push([st.longest.type==='Ride'?'Longest ride':st.longest.type==='Run'?'Longest run':'Longest effort',distStr(st.longest.dist,U)+' '+U.u,(st.longest.name||st.longest.type)+', '+dShort(st.longest)]);
    if(st.fastRun){
      const p=st.fastRun.pace*(D.unit==='mi'?1.609344:1);let s=Math.round(p%60),m=Math.floor(p/60);if(s===60){s=0;m++}
      cards.push(['Fastest run',m+':'+pad2(s)+' /'+U.u,(st.fastRun.a.name||'Run')+', '+dShort(st.fastRun.a)]);
    }else if(st.fastRide){
      const v=st.fastRide.v/(D.unit==='mi'?1.609344:1);
      cards.push(['Fastest ride',num(v,1)+(D.unit==='mi'?' mph':' km/h'),(st.fastRide.a.name||'Ride')+', '+dShort(st.fastRide.a)]);
    }
    if(st.bigDay)cards.push(['Biggest day',hm(st.bigDay.time),MONL[st.bigDay.m]+' '+st.bigDay.d+', '+st.bigDay.n+' '+plural(st.bigDay.n,'activity','activities')]);
    if(st.climb)cards.push(['Biggest climb',num(st.climb.elev*U.ef)+' '+U.eu,(st.climb.name||st.climb.type)+', '+dShort(st.climb)]);
    if(cards.length>=2)S.push({id:'highlights',draw:(c,th)=>{
      const R=head(c,th,'Highlights','your best moments','');
      const n=Math.min(4,cards.length),gap=16,rws=Math.ceil(n/2),tw=(CW-gap)/2,tH=Math.min(300,(R.y1-R.y0-gap*(rws-1))/rws);
      cards.slice(0,n).forEach((cd,i)=>{
        const x=LX+(i%2)*(tw+gap),y=R.y0+Math.floor(i/2)*(tH+gap),hi=i===0;
        tile(c,x,y,tw,tH,hi?th.ac:th.tile);
        const tc=hi?th.onAc:th.fg,mc=hi?th.onAc:th.mute;
        T(c,cd[0],x+32,y+60,{size:30,w:600,c:mc,maxW:tw-64});
        T(c,cd[1],x+32,y+142,{size:68,w:800,tr:-.02,c:tc,d:true,maxW:tw-64});
        wrapL(c,cd[2],x+32,y+196,tw-64,36,{size:28,w:500,c:mc},2);
      });
    }});
  }

  /* ===== trophy case: an original badge for every challenge finished in this period ===== */
  const chDone=D.chal||[];
  if(chDone.length){
    S.push({id:'trophies',draw:(c,th)=>{
      const R=head(c,th,String(chDone.length),plural(chDone.length,'challenge completed','challenges completed'),
        D.isMonth?'Badges you earned in '+MONL[D.month]:'Badges you earned in '+D.year,{size:200,base:620});
      R.y1+=40;R.y0-=40;
      const n=chDone.length,cols=n<=2?n:n<=6?3:n<=12?4:5,rows=Math.ceil(n/cols);
      const pw=CW/cols,ph=Math.min(pw*1.1,(R.y1-R.y0)/rows),sz=Math.min(pw*.86,ph-40,220);
      chDone.forEach((x,i)=>{
        const cx=LX+(i%cols)*pw+pw/2,top=R.y0+Math.floor(i/cols)*ph+(ph-sz-34)/2;
        const p=gr(i,.5,.75,.055),ob=1+1.7*Math.pow(p-1,3)+Math.pow(p-1,2)*.9;
        if(p<=0)return;
        const bob=AN.on?Math.sin(AN.t*1.6+i*.7)*3:0,s0=AN.on?ob:1;
        c.save();c.globalAlpha=cl01(p*2.2);
        c.shadowColor='rgba(0,0,0,.38)';c.shadowBlur=16;c.shadowOffsetY=7;
        drawBadge(c,cx,top+sz/2+bob,sz/2*s0,chalInfo(x.name),x.m);
        c.restore();
        c.save();c.globalAlpha=cl01((p-.35)*2.2);T(c,MON[x.m],cx,top+sz+30,{size:22,w:700,c:th.mute,tr:.14,a:'center'});c.restore();
      });
    }});
  }

  /* ===== gear: bubbles sized by time together ===== */
  if(st.gearList.length>=1){
    const gl=st.gearList.slice(0,5),tg=gl[0];
    S.push({id:'gear',draw:(c,th)=>{
      const R=head(c,th,tg.name,'is your most used gear',(hasD&&tg.dist>0?distStr(tg.dist,U)+' '+U.u:hm(tg.time))+' together over '+num(tg.n)+' '+plural(tg.n,'activity','activities'));
      if(gl.length>1){
        const mxT=Math.max(1,tg.time),gp=14,sh=gl.map(g=>Math.sqrt(Math.max(.05,g.time/mxT)));
        let k=Math.min(190,(CW-gp*(gl.length-1))/(2*sh.reduce((a,b)=>a+b,0)));
        const cy=(R.y0+R.y1)/2-30,tot=2*k*sh.reduce((a,b)=>a+b,0)+gp*(gl.length-1);let x=CX-tot/2;
        gl.forEach((g,i)=>{
          const r=k*sh[i],cx=x+r;dot(c,cx,cy,r,i===0?th.ac:th.art1);
          if(r>=58)T(c,hrs1(g.time/3600)+' h',cx,cy+12,{size:Math.min(44,r*.5),w:800,c:th.onAc,d:true,a:'center',maxW:r*1.6});
          const ln=wrapLines(c,g.name,Math.max(2*r,120),26,500,0,false).slice(0,2);
          ln.forEach((l,j)=>T(c,l,cx,cy+r+40+j*32,{size:26,w:500,c:th.mute,a:'center',maxW:Math.max(2*r,120)}));
          x+=2*r+gp;
        });
      }else{
        const cy=(R.y0+R.y1)/2;dot(c,CX,cy,150,th.ac);
        T(c,hrs1(tg.time/3600)+' h',CX,cy+22,{size:72,w:800,c:th.onAc,d:true,a:'center'});
      }
    }});
  }

  /* ===== persona ===== */
  const P=persona(st,D);
  S.push({id:'persona',draw:(c,th)=>{
    const R=head(c,th,P.name,'is your type',P.line);
    const gap=16,rh=Math.min(150,(R.y1-R.y0-gap*2)/3);
    P.bars.forEach((b,i)=>{
      const y=R.y0+i*(rh+gap);
      tile(c,LX,y,CW,rh,th.tile);
      T(c,b[0],LX+32,y+56,{size:38,w:700,c:th.fg});
      T(c,Math.round(b[1]*100)+'%',RX-32,y+56,{size:44,w:800,c:th.fg,d:true,a:'right'});
      pill(c,LX+32,y+rh-44,CW-64,12,th.track);pill(c,LX+32,y+rh-44,(CW-64)*Math.max(.04,b[1])*gr(i,.7,.9,.12),12,th.ac);
    });
  }});

  /* ===== summary: your year in one card ===== */
  S.push({id:'summary',draw:(c,th)=>{
    eyebrow(c,th,"That's a wrap");
    const p1='Your '+(D.isMonth?'month':'year')+', ';
    T(c,p1,LX,520,{size:80,w:800,tr:-.02,c:th.fg,d:true});
    T(c,'in one card',LX+mw(c,p1,80,800,-.02,true),520,{size:80,w:800,tr:-.02,c:th.ac,d:true});
    const cx=LX,cy=584,cw=CW,ch=1000,pad=44,pr=rv();
    if(pr>0){
      c.save();c.globalAlpha=pr;c.translate(0,(1-pr)*50);
      const g=c.createLinearGradient(cx,cy,cx+cw,cy+ch);g.addColorStop(0,'#6B4DFF');g.addColorStop(1,'#2B1D9E');
      rr(c,cx,cy,cw,ch,52);c.fillStyle=g;c.fill();c.save();c.clip();
      c.font='800 330px '+DISP;c.fillStyle='rgba(255,255,255,.08)';c.fillText(String(D.year),cx-20,cy+ch+40);c.restore();
      c.lineWidth=2;c.strokeStyle='rgba(255,255,255,.2)';rr(c,cx,cy,cw,ch,52);c.stroke();
      c.restore();
    }
    logo(c,cx+pad,cy+pad,52,th.logoBg);
    T(c,'6 Mile',cx+pad+52+16,cy+pad+36,{size:32,w:700,c:'#fff',d:true,tr:-.01});
    const pt=D.year+' WRAPPED',pw=mw(c,pt,22,800,.08)+36;
    rr(c,cx+cw-pad-pw,cy+pad+6,pw,40,20);c.fillStyle=th.ac;c.fill();
    T(c,pt,cx+cw-pad-pw+18,cy+pad+34,{size:22,w:800,c:INK,tr:.08});
    T(c,'My '+(D.isMonth?'month':'year'),cx+pad,cy+200,{size:96,w:800,tr:-.03,c:'#fff',d:true});
    T(c,'in motion',cx+pad,cy+296,{size:96,w:800,tr:-.03,c:th.ac,d:true});
    const cells=[];
    if(hasD)cells.push(['Distance',distStr(st.dist,U)+' '+U.u]);
    cells.push(['Activities',num(st.n)],['Active days',num(st.days.size)],['Time',hrs1(st.time/3600)+' h']);
    if(st.elev>0)cells.push(['Climbed',num(st.elev*U.ef)+' '+U.eu]);
    if(st.streak.len>=2)cells.push(['Best streak',st.streak.len+' days']);
    while(cells.length%2)cells.pop();
    const k=Math.min(6,cells.length),gap=16,tw=(cw-2*pad-gap)/2,tH=164,y0=cy+356;
    cells.slice(0,k).forEach((cl,i)=>{
      const x=cx+pad+(i%2)*(tw+gap),y=y0+Math.floor(i/2)*(tH+gap),hi=i===0;
      tile(c,x,y,tw,tH,hi?th.ac:'rgba(255,255,255,.13)');
      T(c,cl[0],x+28,y+50,{size:26,w:600,c:hi?INK:'rgba(255,255,255,.86)'});
      T(c,cl[1],x+28,y+122,{size:60,w:800,tr:-.02,c:hi?INK:'#fff',d:true,maxW:tw-56});
    });
    const ly=y0+Math.ceil(k/2)*(tH+gap)+34;
    T(c,P.name+',  '+tlist.slice(0,3).map(t=>t.type).join(', '),cx+pad,ly,{size:30,w:700,c:'#fff',maxW:cw-2*pad});
    if(D.name)T(c,D.name,cx+pad,ly+42,{size:26,w:500,c:'rgba(255,255,255,.8)',maxW:cw-2*pad});
  }});

  /* the eyebrow above each headline, and the world each slide lives in; neighbours never match */
  const EBS={days:'Days on the move',distance:'Distance covered',time:'Time moving',sports:'Top sport',top5:'Longest efforts',months:'Month by month',compare:'Against last month',weeks:'Week by week',streak:'Longest streak',rhythm:'Daily rhythm',fitness:'Fitness curve',effort:'Relative Effort',hr:'Heart rate',climb:'Elevation',highlights:'Best moments',trophies:'Trophy case',yoy:'Year on year',hook:(D.isMonth?MONL[D.month]:String(D.year))+' in one number',gear:'Your gear',persona:'Your persona'};
  let w=-1;
  S.forEach(s=>{
    const d=s.draw;s.draw=(c,th)=>{EB=EBS[s.id]||'';d(c,th)};
    if(s.id==='hook')return;
    if(s.id==='cover'||s.id==='summary'){s.th=TH.dusk;return}
    w=(w+1)%WORLDS.length;s.th=TH[WORLDS[w]];
  });
  return S;
}
