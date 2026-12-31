const {make,LEVELS,ROOT}=require('./eng.js');const {Driver}=require(ROOT+'/tests/helpers/driver');const {levels}=require(ROOT+'/tests/helpers/solutions');const {playMini}=require(ROOT+'/tests/helpers/w2-mini');
const SOLS={2:require(ROOT+'/tests/helpers/w2-solutions'),3:require(ROOT+'/tests/helpers/w3-solutions'),4:require(ROOT+'/tests/helpers/w4-solutions')};const out={};
for(let i=0;i<28;i++){const L=LEVELS[i],g=make(),d=new Driver([g]);d.go(i);const tr=[];let last='',o=d.tick.bind(d);
 d.tick=(b,t,jb,jt,sb=false,st=false)=>{const k=[b,t,+!!jb,+!!jt,+!!sb,+!!st].join();if(k===last&&!(jb||jt||sb||st))tr[tr.length-1][0]++;else tr.push([1,k]);last=k;return o(b,t,jb,jt,sb,st);};
 if(i<13)levels('coop')[i].run(d);else{const S0=SOLS[L.world][L.id.replace('-','_').toLowerCase()]({extras:true,...(L.mini?{mini:(dd)=>playMini(dd,L,S0.kit,{leave:true,play:'best'})}:{})});for(const z of S0.zones)z(d);}d.expectWon(i);out[L.id]={i,pv:d.s.pv||{},n:tr.reduce((a,x)=>a+x[0],0),tr};}
require('fs').writeFileSync('traces.json',JSON.stringify(out));
