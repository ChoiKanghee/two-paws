const {make,LEVELS,ROOT}=require('./eng.js');const {Driver}=require(ROOT+'/tests/helpers/driver');const {levels}=require(ROOT+'/tests/helpers/solutions');const {playMini}=require(ROOT+'/tests/helpers/w2-mini');const fs=require('fs');
const SOLS={2:require(ROOT+'/tests/helpers/w2-solutions'),3:require(ROOT+'/tests/helpers/w3-solutions'),4:require(ROOT+'/tests/helpers/w4-solutions')};
const run=process.argv[2];const [mode,ex]=run.split('+');const out=[],states={};
for(let i=0;i<28;i++){const L=LEVELS[i];if(ex&&i<13)continue;const g=make();const d=new Driver([g],{solo:mode==='solo'});d.go(i);
 let n=0,act={b:0,t:0,both:0,none:0},sep=0;const st=[];let ls=-1;const o=d.tick.bind(d);let lastT=0;const zt=[];
 d.tick=(b,t,jb,jt,sb=false,sk=false)=>{n++;const B=!!(b||jb||sb),T=!!(t||jt||sk);act[B&&T?'both':B?'b':T?'t':'none']++;const r=o(b,t,jb,jt,sb,sk);const w=g.raw();sep=Math.max(sep,Math.abs(w.bear.x-w.tiger.x));const s=g.stage();if(s!==ls){if(ls>=0)zt.push(+((n-lastT)/120).toFixed(1));lastT=n;ls=s;st.push({stage:s,save:g.save()});}return r;};
 let err='';try{if(i<13)levels(mode)[i].run(d);else{const S0=SOLS[L.world][L.id.replace('-','_').toLowerCase()]({extras:!!ex,...(ex&&L.mini?{mini:(dd)=>playMini(dd,L,S0.kit,{leave:true,play:'best'})}:{})});for(const z of S0.zones)z(d);}d.expectWon(i);}catch(e){err=e.message.slice(0,200);}
 zt.push(+((n-lastT)/120).toFixed(1));
 const s=d.s;states[L.id]=st;
 out.push({id:L.id,mode:run,ok:!err&&s.won,sec:+(n/120).toFixed(1),deaths:s.deathCount,items:(L.items||[]).length,got:s.ledger?Object.keys(s.ledger.got).length:0,pz:(L.puzzles||[]).length,mini:L.mini?(L.mini.type||'coin'):'',minis:s.ledger?s.ledger.minis:{},stops:g.stops().length,cps:s.cpHit.length,act:Object.fromEntries(Object.entries(act).map(([k,v])=>[k,+(v/120).toFixed(1)])),sep:Math.round(sep),zt,score:s.ledger&&s.ledger.score,err});}
fs.writeFileSync(`baseline-${run}.json`,JSON.stringify(out));if(run==='coop')fs.writeFileSync('states.json',JSON.stringify(states));
for(const r of out)console.log(r.id,r.mode,r.ok?'OK':'FAIL',r.sec+'s','d'+r.deaths,`items ${r.got}/${r.items}`,'pz'+r.pz,r.mini,JSON.stringify(r.minis),'cp'+r.cps+'/st'+r.stops,'B'+r.act.b,'T'+r.act.t,'2x'+r.act.both,'idle'+r.act.none,'maxzone'+Math.max(...r.zt),'minzone'+Math.min(...r.zt),r.err);
