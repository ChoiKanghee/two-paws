const {make,LEVELS}=require('./eng.js');const fs=require('fs');const states=JSON.parse(fs.readFileSync('states.json'));
const [,,mode,part,parts,budget]=process.argv;const t0=Date.now(),lim=+budget*1000;const DT=1/120;
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const g=make();const list=[];Object.entries(states).forEach(([id,a])=>a.forEach(s=>list.push({id,...s})));
const mine=list.filter((_,k)=>k%parts==part);const res={};const issues=[];let ticks=0,runs=0;
const pick=(r,bias)=>{const x=r();return bias?(x<.72?1:x<.84?-1:0):(x<.42?1:x<.8?-1:0);};
const key=(id,s)=>id+'#'+s;
outer:for(let seed=1;;seed++)for(const st of mine){if(Date.now()-t0>lim){console.error('hết giờ ở seed',seed);break outer;}
 const L=LEVELS.findIndex(l=>l.id===st.id);g.load(st.save);const r=rng(seed*7919+L*101+st.stage),bias=mode==='right';runs++;
 const c={bear:{d:0,n:0},tiger:{d:0,n:0}},air={bear:0,tiger:0};const R=res[key(st.id,st.stage)]??={n:0,adv:0,deaths:0,won:0};R.n++;const d0=g.raw().deathCount;const inp=[];let bad=null,embed={bear:0,tiger:0};
 const T=(bias?35:15)*120;let k=0;
 for(;k<T;k++){for(const w of ['bear','tiger']){const q=c[w];if(q.n--<=0){q.d=pick(r,bias);q.n=10+Math.floor(r()*110);}const j=r()<.018,sk=r()<.006;q.j=j;g.input(w,[q.d<0,q.d>0,false],j,sk);if(j||sk||q.n===undefined);}
  g.step(DT);ticks++;
  if(k%4===0){const w=g.raw();if(w.won){R.won++;break;}
   if(!w.frozen||1){const[lo,hi]=g.viewWin();const sol=g.solids();for(const n of ['bear','tiger']){const p=w[n];if(p.dead){air[n]=embed[n]=0;continue;}
    if(!Number.isFinite(p.x+p.y+p.vy)){bad='NaN '+n;break;}
    if(p.x<-1||p.x+p.w>hi+1){bad=`ngoài khung ${n} x=${p.x.toFixed(0)} khung ${lo}-${hi}`;break;}
    air[n]=p.grounded||(n==='tiger'&&w.riding)?0:air[n]+4;if(air[n]>8*120){bad=`lơ lửng >8s ${n} (${p.x.toFixed(0)},${p.y.toFixed(0)})`;break;}
    if(p.y<-700){bad=`bay quá cao ${n} y=${p.y.toFixed(0)}`;break;}
    const e=sol.find(a=>p.x+3<a.x+a.w&&p.x+p.w-3>a.x&&p.y+3<a.y+a.h&&p.y+p.h-3>a.y);embed[n]=e?embed[n]+4:0;if(embed[n]>60){bad=`lún trong vật rắn >0,5s ${n} (${p.x.toFixed(0)},${p.y.toFixed(0)}) trong {${[e.x,e.y,e.w,e.h].map(v=>Math.round(v))}}`;break;}}}
   if(bad)break;if(bias&&g.stage()>st.stage){R.adv++;R.t=Math.min(R.t||1e9,k/120);break;}}}
 R.deaths+=g.raw().deathCount-d0;
 // kiểm tra kẹt: mỗi nhân vật còn sống, thử 6 tổ hợp phím trong 2,5s xem có dời được không
 if(!bad&&!bias){const w=g.raw();if(!w.won&&!w.frozen&&!(w.mn&&w.mn.ph&&w.mn.ph!=='idle')){for(let q=0;q<150;q++){g.input('bear',[false,false,false],false,false);g.input('tiger',[false,false,false],false,false);g.step(DT);}const sv=g.save();for(const n of ['bear','tiger']){if(g.raw()[n].dead)continue;let mv=0;for(const [d,j] of [[1,0],[-1,0],[1,1],[-1,1]]){g.load(sv);const x0=g.raw()[n].x,dc=g.raw().deathCount;for(let q=0;q<300;q++){g.input(n,[d<0,d>0,false],j&&q%40===0,false);g.step(DT);mv=Math.max(mv,Math.abs(g.raw()[n].x-x0));if(g.raw().deathCount>dc)mv=99;if(mv>25)break;}if(mv>25)break;}if(mv<=25)bad=`KẸT ${n} (${sv.v&&sv[n==='bear'?'b':'t'].x.toFixed(0)},${sv[n==='bear'?'b':'t'].y.toFixed(0)}) chỉ dời ${mv.toFixed(0)}px`;}}}
 if(bad)issues.push({id:st.id,stage:st.stage,seed,sec:+(k/120).toFixed(1),bad});}
fs.writeFileSync(`monkey-${mode}-${part}.json`,JSON.stringify({res,issues,runs,ticks}));
const by={};for(const i of issues)(by[i.id+'#'+i.stage+' '+i.bad.replace(/[-\d.]+/g,'N')]??=[]).push(i);
console.log(mode,part,'lượt',runs,'giờ game',(ticks/432000).toFixed(1)+'h','vấn đề',issues.length);for(const [k,a] of Object.entries(by))console.log('  ',a.length+'×',k,'vd seed',a[0].seed,a[0].bad);
