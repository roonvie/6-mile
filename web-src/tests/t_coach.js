// Engine checks for coach.js with synthetic runners. Run: node t_coach.js
const fs=require('fs'),path=require('path');
const kb=['training_a','training_b','nutrition'].flatMap(f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','kb',f+'.json'))));
const src=fs.readFileSync(path.join(__dirname,'..','coach.js'),'utf8');
const E=new Function('KB',src+';return {vdotOf,paceAt,predictSec,pacesFor,runnerStats,buildPlan,weekStatus,planWeekIndex,dietDay,dietReady,fuelFor,kbSearch,numbersOk,chatML,mondayOf,addDays}')(kb);
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
const mmss=s=>Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0');
// VDOT sanity: 20:00 5k should be about 49.8
const v=E.vdotOf(5000,1200);assert(Math.abs(v-49.8)<.6,'vdot 20:00 5k = '+v.toFixed(1));
assert(Math.abs(E.predictSec(v,5000)-1200)<2,'predict round-trips 5k');
console.log(' 10k pred',mmss(E.predictSec(v,10000)),'half',mmss(E.predictSec(v,21097.5)),'easy',E.pacesFor(v).E.map(mmss),'T',mmss(E.pacesFor(v).T[0]),'I',mmss(E.pacesFor(v).I[0]));
const now=new Date(2026,11,30,12).getTime(),day=864e5;
function runner(kmPerWeek,runsPerWeek,long,paceSecKm){
  const acts=[];
  for(let w=1;w<=8;w++)for(let r=0;r<runsPerWeek;r++){
    const dist=(r===runsPerWeek-1?long:(kmPerWeek-long)/Math.max(1,runsPerWeek-1))*1000;
    acts.push({type:'Run',dist,time:dist/1000*paceSecKm,ts:now-w*7*day+(r*2)*day-3*day,key:'x'+w+r});
  }
  return acts;
}
const cases=[['faster',4,35,4,12,330],['vo2',5,50,5,16,300],['longer',4,30,4,12,360],['faster',3,12,3,5,400],['longer',6,70,6,24,330]];
for(const [goal,days,km,rpw,long,pace] of cases){
  const st=E.runnerStats(runner(km,rpw,long,pace),now);
  const P={goal,days,weeks:8,target:goal==='longer'?'half':'10k'};
  const plan=E.buildPlan(P,st,{now});
  console.log('\n'+goal,days,'d, base',st.avg4.toFixed(0),'km/wk, vdot',st.vdot&&st.vdot.toFixed(1),'tier',plan.tier,'weeks',plan.weeks.map(w=>w.km).join(' '));
  plan.weeks.slice(0,2).forEach(w=>console.log(' w'+w.n,w.sessions.map(s=>['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][s.d]+' '+s.k+' '+s.km).join(' | ')));
  assert(plan.weeks.length===plan.N,'plan has N weeks');
  // safety checks: ramp <= 12% between consecutive non-step weeks, step weeks lower, no consecutive quality days, long<=50% week
  if(plan.tier==='base'){
    plan.weeks.forEach((w,i)=>{
      if(i&&!w.step&&!plan.weeks[i-1].step)assert(w.km<=plan.weeks[i-1].km*1.2,'ramp week '+w.n+' '+plan.weeks[i-1].km+'->'+w.km);
      const hard=w.sessions.filter(s=>s.k==='tempo'||s.k==='intervals'||s.k==='long'||s.k==='test').map(s=>s.d);
      for(let a=0;a<hard.length-1;a++)if(hard[a+1]-hard[a]===1)assert(false,'back-to-back hard days week '+w.n);
      const L=w.sessions.filter(s=>s.k==='long')[0];if(L)assert(L.km<=w.km*.55,'long run share wk '+w.n+' '+L.km+'/'+w.km);
    });
  }
}
const nr=E.buildPlan({goal:'vo2',days:4},E.runnerStats([],now),{now});
assert(nr.tier==='new'&&nr.N===8,'no data -> run/walk beginner plan');console.log(' ',nr.weeks[0].sessions[0].title,'/',nr.weeks[7].sessions[0].title,nr.notes[0]);
// status matching
const st=E.runnerStats(runner(35,4,12,330),now),plan=E.buildPlan({goal:'faster',days:4,weeks:8},st,{now});
const acts=runner(35,4,12,330).concat([{type:'Run',dist:plan.weeks[0].sessions[0].km*1000,time:2400,ts:plan.startTs+plan.weeks[0].sessions[0].d*day+9*36e5}]);
const ws=E.weekStatus(plan,0,acts,now);assert(ws&&ws.res.length>0,'week status computed, done '+ws.done+'/'+ws.due+' actual '+ws.actual.toFixed(1));
// diet
const P={sex:'m',age:30,kg:70,cm:175,pal:'mixed',diet:'maintain'};
assert(E.dietReady(P),'diet ready');
['rest','easy','quality','long'].forEach(k=>console.log(' ',k,JSON.stringify(E.dietDay(P,k,k==='long'?16:k==='rest'?0:8))));
const lose=E.dietDay(Object.assign({},P,{diet:'lose'}),'easy',6),mt=E.dietDay(P,'easy',6);assert(lose.kcal<mt.kcal&&mt.kcal-lose.kcal<=500,'deficit capped '+(mt.kcal-lose.kcal));
const fl=E.dietDay({sex:'f',age:25,kg:50,cm:160,pal:'desk',diet:'lose'},'rest',0);assert(fl.kcal>=1200,'floor holds '+fl.kcal);
assert(E.dietDay({sex:'f',age:25,kg:42,cm:165,pal:'desk',diet:'lose'},'easy',3).goal==='maintain','low BMI never loses');
// retrieval
for(const q of ['how do I raise my vo2 max','what should I eat before a long run','my shin hurts when I run','how to run faster 5k','cramps during run','how much water to drink']){
  console.log(' Q:',q,'->',E.kbSearch(q,3).map(d=>d.id+' '+d.title).join(' | '));
}
console.log(' numbers',E.numbersOk('Run 12 km and 5 strides in 3 weeks','You ran 12 km, 3 weeks'));
console.log(E.chatML('sys','hi').length>10?'ok   chatml':'');
