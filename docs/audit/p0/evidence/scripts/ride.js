// Quét: Gấu cõng Hổ đi vào mọi vật rắn trên đường chính; đo Hổ có lún / xuyên không. Bắt đầu từ trạng thái thật ở đầu khu, chỉ dùng phím.
const {make,LEVELS}=require('./eng.js');const states=JSON.parse(require('fs').readFileSync('states.json'));const g=make();const DT=1/120;const out=[];
for(const [id,a] of Object.entries(states))for(const st of a){g.load(st.save);
 // Hổ nhảy lên đầu Gấu: thử vài thời điểm
 let ok=false;for(let wait=0;wait<60&&!ok;wait+=6){g.load(st.save);for(let q=0;q<60;q++){g.input('bear',[false,false,false],false,false);g.input('tiger',[false,false,false],false,false);g.step(DT);}
  const w=g.raw();for(let q=0;q<240&&!g.raw().riding;q++){const w=g.raw(),dx=w.bear.x+31-(w.tiger.x+20);g.input('tiger',[dx<-6,dx>6,false],q===wait,false);g.input('bear',[false,false,false],false,false);g.step(DT);}ok=g.raw().riding;}
 if(!ok){out.push([id,st.stage,'không lên đầu được']);continue;}
 g.input('tiger',[false,false,false],false,false);const s0=g.save();
 for(const [nm,dir,jump] of [['đi phải',1,0],['nhảy phải',1,1],['đi trái',-1,0]]){g.load(s0);let em=0,mx=0,rec=null;for(let q=0;q<120*9;q++){g.input('bear',[dir<0,dir>0,false],!!(jump&&q%90===0),false);g.step(DT);const w=g.raw();if(!w.riding||g.stage()!==st.stage)break;const p=w.tiger;const e=g.solids().find(a=>p.x+3<a.x+a.w&&p.x+p.w-3>a.x&&p.y+3<a.y+a.h&&p.y+p.h-3>a.y);if(e){em++;if(!rec)rec=[Math.round(p.x),Math.round(p.y),[e.x,e.y,e.w,e.h].map(Math.round).join()];}}
  if(em>12)out.push([id,st.stage,nm,'lún '+(em/120).toFixed(1)+'s',rec.join(' | ')]);}}
for(const o of out)console.log(o.join('  '));console.log('tổng',out.length);
