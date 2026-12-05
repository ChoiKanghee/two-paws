// Two Paws — engine và phần vẽ (v0.4.0).
// Vật lý, dữ liệu 5 màn, animal()/updateMotion() (tạo hình và animation Mochi) giữ nguyên từ v0.3.0.
// Chỉ khác: bỏ các lệnh chạm DOM trong reset()/step()/draw(); thêm setStatus, markerRole, drawMarker.
'use strict';const cv=document.querySelector('#game');let c=cv.getContext('2d');const W=960,H=470,ground=400;const keys=new Set(),pressed=new Set();
const COYOTE=.12,JUMP_BUFFER=.15;
const bear={w:62,h:88,speed:185,jump:420},tiger={w:40,h:48,speed:240,jump:540};
const levels=[
 {name:'Cùng nhau đến bên lửa',hint:'Hổ nhảy lên đầu Gấu, rồi bật lên bục cao để mở đường.',plat:[{x:450,y:214,w:182,h:19}],lever:{x:557,y:175,w:32,h:39},gate:755,cp:670},
 {name:'Cõng nhau qua sông',hint:'Gấu đi được dưới nước. Hổ phải ngồi trên đầu Gấu để qua sông.',water:{x:300,w:330},cp:690},
 {name:'Gấu khỏe quá',hint:'Gấu đẩy hộp lên nút vàng. Hổ theo cùng đến lửa trại.',box:{x:280,y:350,w:50,h:50},plate:{x:500,w:66,kind:'box'},gate:690,cp:740},
 {name:'Hổ đi trước nhé',hint:'Hổ chui qua khe hẹp và chạm cần gạt để mở đường cho Gấu.',tunnel:{x:345,y:80,w:140,h:260},lever:{x:535,y:361,w:32,h:39},cp:650},
 {name:'Không bỏ ai lại phía sau',hint:'Hổ bật từ đầu Gấu lên cần gạt để bắc cầu. Cùng vượt gai và đứng lên nút đôi.',plat:[{x:180,y:214,w:120,h:19}],lever:{x:245,y:175,w:32,h:39},pit:{x:350,w:250},spikes:{x:690,w:39},plate:{x:760,w:118,kind:'both'},cp:615}
];
let index=0,L,boxObj,leverOn=false,plateOn=false,riding=false,won=false,detach=0,checkpoint=false,cpHit=[],deathCount=0,notice='',noticeTime=0;
function spawn(p,atCheckpoint=false){let x=atCheckpoint?respawnX()+(p===bear?-35:10):(p===bear?130:50);Object.assign(p,{x,y:ground-p.h,vy:0,grounded:true,face:1,dead:0,coyote:COYOTE,jumpBuffer:0});}
function reset(){L=levels[index];boxObj=L.box?{...L.box}:null;leverOn=plateOn=riding=won=checkpoint=false;cpHit=cpList().map(()=>false);detach=0;deathCount=0;notice='';noticeTime=0;spawn(bear);spawn(tiger);resetMotion();keys.clear();pressed.clear();}
function next(){if(!won)return;index=(index+1)%levels.length;reset();}

function overlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}function dir(l,r){return Number(keys.has(r))-Number(keys.has(l))}
function unlocked(){return (!L.lever||leverOn)&&(!L.plate||plateOn)}
function solids(){let a=[];if(L.gate&&!unlocked())a.push({x:L.gate,y:0,w:23,h:ground});if(L.tunnel&&!leverOn)a.push(L.tunnel);return a;}
function floors(){return L.pit&&!leverOn?[{x:0,y:ground,w:L.pit.x,h:70},{x:L.pit.x+L.pit.w,y:ground,w:W-L.pit.x-L.pit.w,h:70}]:[{x:0,y:ground,w:W,h:70}];}
function moveX(p,dx){if(!dx)return;p.x=Math.max(12,Math.min(W-p.w-12,p.x+dx));for(const a of solids())if(overlap(p,a))p.x=dx>0?a.x-p.w:a.x+a.w;
 if(boxObj&&overlap(p,boxObj)){if(p===bear&&p.grounded){let target=dx>0?p.x+p.w:p.x-boxObj.w;target=Math.max(12,Math.min(W-boxObj.w-12,target));const old=boxObj.x;boxObj.x=target;if(solids().some(a=>overlap(boxObj,a)))boxObj.x=old;}if(overlap(p,boxObj))p.x=dx>0?boxObj.x-p.w:boxObj.x+boxObj.w;}}
function physics(p,dt,l,r,j){let d=dir(l,r);if(d)p.face=d;if(p.grounded)p.coyote=COYOTE;else p.coyote=Math.max(0,p.coyote-dt);
 if(pressed.has(j))p.jumpBuffer=JUMP_BUFFER;else p.jumpBuffer=Math.max(0,p.jumpBuffer-dt);
 if(p.jumpBuffer>0&&p.coyote>0){p.vy=-p.jump;p.grounded=false;p.coyote=0;p.jumpBuffer=0;}moveX(p,d*p.speed*dt);let oldY=p.y,oldBottom=p.y+p.h;p.vy+=1050*dt;p.y+=p.vy*dt;p.grounded=false;let a=[...floors(),...(L.plat||[]),...solids(),...(boxObj?[boxObj]:[])];if(p.vy>=0){let land=a.filter(q=>oldBottom<=q.y+.15&&p.y+p.h>=q.y&&p.x+p.w>q.x&&p.x<q.x+q.w).sort((u,v)=>u.y-v.y)[0];if(land){p.y=land.y-p.h;p.vy=0;p.grounded=true}}else{for(const q of [...solids(),...(boxObj?[boxObj]:[])])if(oldY>=q.y+q.h-.1&&p.y<q.y+q.h&&p.x+p.w>q.x&&p.x<q.x+q.w){p.y=q.y+q.h;p.vy=0;break;}}}
function kill(p,reason){if(p.dead)return;let victims=p===bear&&riding?[bear,tiger]:[p];if(riding&&(p===bear||p===tiger)){riding=false;detach=.3;}for(const q of victims){q.dead=1;q.vy=0;q.grounded=false;q.coyote=0;q.jumpBuffer=0;deathCount++;}notice=reason+' · Hồi sinh sau 1 giây';noticeTime=1.5;}
function inZone(p,x,w){return !p.dead&&p.x+p.w/2>=x&&p.x+p.w/2<=x+w;}
// Mỗi màn có một hoặc nhiều checkpoint (L.cp là số hoặc mảng số). Muốn qua màn phải mở hết; hồi sinh ở checkpoint đã mở xa nhất.
function cpList(){return [].concat(L.cp);}
function respawnX(){let x=-Infinity;cpList().forEach((v,i)=>{if(cpHit[i]&&v>x)x=v;});return x;}
function step(dt){if(won){pressed.clear();return}detach=Math.max(0,detach-dt);noticeTime=Math.max(0,noticeTime-dt);for(const p of [bear,tiger])if(p.dead){p.dead=Math.max(0,p.dead-dt);if(p.dead<=.00001){spawn(p,checkpoint);p.motion.x=p.x;p.motion.impact=.12;}}
 let oldBearY=bear.y,oldTigerBottom=tiger.y+tiger.h;if(!bear.dead)physics(bear,dt,'KeyA','KeyD','KeyW');if(!tiger.dead){if(riding){tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.vy=0;tiger.face=bear.face;tiger.grounded=bear.grounded;tiger.coyote=0;tiger.jumpBuffer=0;if(pressed.has('ArrowUp')){riding=false;detach=.23;tiger.vy=-tiger.jump;tiger.grounded=false;tiger.coyote=0;tiger.jumpBuffer=0;pressed.delete('ArrowUp');physics(tiger,dt,'ArrowLeft','ArrowRight','ArrowUp')}}else{physics(tiger,dt,'ArrowLeft','ArrowRight','ArrowUp');if(!bear.dead&&!detach&&tiger.vy>=0&&oldTigerBottom<=oldBearY+4&&tiger.y+tiger.h>=bear.y&&tiger.x+tiger.w>bear.x+7&&tiger.x<bear.x+bear.w-7){riding=true;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.vy=0;tiger.grounded=bear.grounded;tiger.coyote=0;tiger.jumpBuffer=0}}}
 for(const p of [bear,tiger]){if(p.dead)continue;if(p.y>H+20)kill(p,'Rơi xuống vực!');else if(L.spikes&&p.y+p.h>ground-12&&p.x+p.w>L.spikes.x+10&&p.x<L.spikes.x+L.spikes.w-10)kill(p,'Chạm gai!');else if(p===tiger&&L.water&&!riding&&p.y+p.h>ground-18&&p.x+p.w>L.water.x+5&&p.x<L.water.x+L.water.w-5)kill(p,'Hổ rơi xuống nước!');}
 if(L.lever&&!tiger.dead&&!riding&&tiger.grounded&&overlap(tiger,L.lever))leverOn=true;
 if(L.plate){let q=L.plate;if(q.kind==='box'&&boxObj&&boxObj.x+boxObj.w/2>=q.x&&boxObj.x+boxObj.w/2<=q.x+q.w)plateOn=true;if(q.kind==='both'&&inZone(bear,q.x,q.w)&&inZone(tiger,q.x,q.w)&&bear.grounded&&tiger.grounded)plateOn=true;}
 cpList().forEach((cx,i)=>{if(!cpHit[i]&&inZone(bear,cx-48,96)&&inZone(tiger,cx-48,96)&&bear.grounded&&tiger.grounded&&Math.abs(bear.y+bear.h-ground)<2){cpHit[i]=true;checkpoint=true;const n=cpHit.length,k=cpHit.filter(Boolean).length;notice=n>1?'Checkpoint '+k+'/'+n+' đã kích hoạt!':'Checkpoint chung đã kích hoạt!';noticeTime=2;}});
 if(unlocked()&&inZone(bear,830,120)&&inZone(tiger,830,120)&&bear.grounded&&tiger.grounded&&Math.abs(bear.y+bear.h-ground)<2){if(cpHit.every(Boolean))won=true;else{notice='Chưa mở hết checkpoint ('+cpHit.filter(Boolean).length+'/'+cpHit.length+')!';noticeTime=1.5;}}pressed.clear();}
function rr(x,y,w,h,r,col){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}function ell(x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}function line(x,y,x2,y2,color,width=3){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}function text(s,x,y,size=18,col='#526950',align='left'){c.font=`700 ${size}px system-ui`;c.fillStyle=col;c.textAlign=align;c.fillText(s,x,y)}function resetMotion(){
  for(const p of [bear,tiger])p.motion={sx:1,sy:1,phase:0,impact:0,grounded:true,x:p.x,lift:0,stack:false};
}
function updateMotion(dt){
  for(const p of [bear,tiger]){
    const m=p.motion, isBear=p===bear, stacked=p===tiger&&riding, carrying=isBear&&riding;
    const speed=Math.abs(p.x-m.x)/dt, moving=speed>12;
    if((p.grounded&&!m.grounded)||(riding&&!m.stack))m.impact=Math.max(m.impact,isBear?.19:.25);
    if(carrying&&bear.grounded&&moving)m.impact=Math.max(m.impact,.02);
    m.impact*=Math.exp(-dt*10);
    m.phase+=dt*(moving?(isBear?12:17):(isBear?3.4:4.6));
    let sy=1, lift=0;
    if(stacked){sy=1+.025*Math.sin(bear.motion.phase)-m.impact;}
    else if(!p.grounded){sy=1+Math.min(isBear?.17:.24,Math.abs(p.vy)/2300);}
    else if(moving){sy=1+(isBear?.065:.10)*Math.sin(m.phase)-m.impact;lift=(isBear?2:3)*Math.max(0,Math.sin(m.phase));}
    else{sy=1+(isBear?.023:.033)*Math.sin(m.phase)-m.impact;}
    if(carrying)sy-=.025;
    sy=Math.max(.68,Math.min(1.25,sy));
    const sx=1/Math.sqrt(sy);
    const blend=1-Math.exp(-dt*22);
    m.sy+=(sy-m.sy)*blend;m.sx+=(sx-m.sx)*blend;m.lift+=(lift-m.lift)*blend;
    m.x=p.x;m.grounded=p.grounded;m.stack=riding;
  }
}
function animal(p,isBear){
  const {x,y,w,h,face,motion:m}=p;
  const base=isBear?'#b58a63':'#efb25c', ear=isBear?'#9b704e':'#e2a14e', light=isBear?'#e1c5a4':'#ffe2b7', ink='#40312a', stripe='#72503a';
  let bottom=y+h-m.lift;
  if(!isBear&&riding){const bm=bear.motion;bottom=bear.y+bear.h-bm.lift-bear.h*bm.sy+6*bm.sy;}
  c.save(); c.translate(x+w/2,bottom);c.scale(face*m.sx,m.sy);c.translate(0,-h);
  const r=w/2, top=h*.10;
  // A single rounded, seamless mochi silhouette; no limbs or outline.
  if(!isBear){c.strokeStyle=ear;c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(-r*.78,h*.79);c.quadraticCurveTo(-r*1.65,h*.90,-r*1.45,h*.53);c.stroke();line(-r*1.49,h*.62,-r*1.45,h*.53,stripe,3.4);}
  const er=isBear?10:6.8;
  ell(-r*.69,top+1,er,er,ear);ell(r*.69,top+1,er,er,ear);
  c.fillStyle=base;c.beginPath();c.moveTo(-r*.98,h*.75);
  c.bezierCurveTo(-r*1.02,h*.29,-r*.73,top,0,top);
  c.bezierCurveTo(r*.73,top,r*1.02,h*.29,r*.98,h*.75);
  c.bezierCurveTo(r*.98,h*.94,r*.72,h,r*.28,h);
  c.lineTo(-r*.28,h);c.bezierCurveTo(-r*.72,h,-r*.98,h*.94,-r*.98,h*.75);c.closePath();c.fill();
  if(isBear)ell(0,h*.77,r*.53,h*.18,light);
  else{
    line(-r*.27,top+1,-r*.18,top+8,stripe,3.4);line(r*.26,top+1,r*.17,top+8,stripe,3.4);
    line(-r*.91,h*.44,-r*.67,h*.48,stripe,3);line(r*.91,h*.44,r*.67,h*.48,stripe,3);
  }
  const fy=isBear?h*.45:h*.55, ex=w*.18, fx=face===0?0:1.5;
  const blink=(performance.now()+(isBear?0:1700))%4400>4280;
  for(const xx of [-ex+fx,ex+fx]){if(blink)line(xx-2,fy,xx+2,fy,ink,1.8);else ell(xx,fy,isBear?2.8:2.3,isBear?3:2.5,ink);}
  ell(fx,fy+h*.14,w*.145,h*.098,light);ell(fx,fy+h*.105,isBear?3.3:2.6,isBear?2.5:2,ink);
  c.restore();
}
let setStatus=()=>{};let markerRole=null;
// Vòng nhận biết nhân vật đang điều khiển (Solo Local). Vẽ dưới chân, không đụng tới hình dạng Mochi.
function drawMarker(role){const p=role==='bear'?bear:tiger;if(p.dead)return;const col=role==='bear'?'#b58a63':'#efb25c';const pulse=1+.08*Math.sin(performance.now()/160);c.save();c.lineWidth=3.5;c.strokeStyle=col;c.fillStyle=col+'33';c.beginPath();c.ellipse(p.x+p.w/2,p.y+p.h+2,(p.w*.62+4)*pulse,6*pulse,0,0,Math.PI*2);c.fill();c.stroke();c.restore();}
function doorOpen(){return unlocked()&&cpHit.every(Boolean);}
// ---- Lửa trại ở đích (thay ngôi nhà). Chỉ là hình vẽ: vùng đích (830–950), hitbox và điều kiện thắng nằm trong step() như cũ. ----
// Trạng thái tính từ chính state của game nên Online hai máy thấy giống nhau: 0/2 cháy nhẹ, 1/2 chờ bạn, thắng = ăn mừng.
const FIRE_X=868,SEAT_B=796,SEAT_T=918;   // vị trí lửa và chỗ ngồi (tâm) của Gấu bên trái, Hổ bên phải
let fireK=.8,fireT=0,winAt=0;   // fireK: độ lớn ngọn lửa (làm mượt); winAt: lúc bắt đầu ăn mừng
function goalCount(){return (inZone(bear,830,120)?1:0)+(inZone(tiger,830,120)?1:0);}
function glow(x,y,rx,ry,a){c.save();for(let i=4;i>=1;i--){c.globalAlpha=a/4;ell(x,y,rx*i/4,ry*i/4,'#ffc766');}c.restore();}
function flame(x,y,w,h,sway,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+w,y-h*.12,x+w*.75+sway*.4,y-h*.7,x+sway,y-h);c.bezierCurveTo(x-w*.75+sway*.4,y-h*.7,x-w,y-h*.12,x,y);c.fill();}
function drawCampfire(label){
 const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-fireT)/1000));fireT=now;
 const n=goalCount(),ready=cpHit.every(Boolean);
 if(!won&&winAt){winAt=0;fireK=.8;}
 if(won&&!winAt)winAt=now;
 fireK+=((won?1.4:ready&&n===1?1.05:.8)-fireK)*(1-Math.exp(-dt*5));
 const t=now/1000,k=fireK,fx=FIRE_X,fy=ground,pulse=1+.05*Math.sin(t*7)+.03*Math.sin(t*11.3);
 glow(fx,fy-22,50+62*k,34+44*k,.2+.3*(k-.8));
 ell(fx,fy-1,44+16*k,6,'#ffd98a55');
 for(const [dx,dy,rx,ry] of [[-30,-6,9,6],[31,-6,8,5.5],[-14,-9,7,5]])ell(fx+dx,fy+dy,rx,ry,'#a3a99c');   // đá phía sau
 const log=(a,len,y,col)=>{c.save();c.translate(fx,fy-y);c.rotate(a);rr(-len/2,-5,len,11,5,col);ell(-len/2+4,.5,4,5,'#c79b6d');ell(len/2-4,.5,4,5,'#c79b6d');c.restore();};
 log(-.3,64,9,'#8a6445');log(.3,64,9,'#7d5a3e');log(0,52,4,'#6f4f37');
 const fb=fy-13,sw=Math.sin(t*4.2)*3*k;
 flame(fx-13,fb,9*k,34*k*(1+.08*Math.sin(t*6+1)),-sw*.6,'#f7a53f');flame(fx+13,fb,9*k,30*k*(1+.08*Math.sin(t*5.3+2)),sw*.6,'#f7a53f');
 flame(fx,fb,19*k,60*k*pulse,sw,'#f58f33');flame(fx,fb,12*k,38*k*(1+.07*Math.sin(t*8)),sw*.7,'#ffc857');flame(fx,fb,6*k,19*k*pulse,sw*.4,'#fff0b8');
 for(const [dx,rx,ry] of [[-38,10,7],[-22,8,6],[24,8,6],[40,10,7]])ell(fx+dx,fy-2,rx,ry,'#b4baa9');   // đá phía trước
 // đốm lửa bay lên
 const cols=won?['#ffd76a','#f58f33','#e58f86','#a6d9ae']:['#ffd76a','#f58f33'],N=won?18:7;
 c.save();
 for(let i=0;i<N;i++){const ph=(t*(.32+(i%3)*.08)+i*.137)%1;c.globalAlpha=Math.max(0,1-ph);ell(fx+Math.sin(i*5.1+t*2+ph*6)*(8+ph*(won?34:20)),fy-24*k-ph*(60+34*k),(1.3+(i%3)*.6)*(1-ph*.5)+.3,(1.3+(i%3)*.6)*(1-ph*.5)+.3,cols[i%cols.length]);}
 if(won){
  for(let i=0;i<5;i++){const ph=(t*.28+i*.2)%1;c.globalAlpha=Math.min(1,(1-ph)*2.5);text('♥',fx-52+i*26+Math.sin(t*2+i*1.7)*6,fy-70-ph*92,13+(i%2)*4,'#e58f86','center');}
  const e=(now-winAt)/1000;if(e<.9){c.globalAlpha=1-e/.9;c.strokeStyle='#ffd76a';c.lineWidth=4;c.beginPath();c.ellipse(fx,fy-24,22+e*190,12+e*100,0,0,Math.PI*2);c.stroke();}
 }
 c.restore();
 if(label&&!won)text(!ready?'🚩 '+cpHit.filter(Boolean).length+'/'+cpHit.length:n===1?'Đang chờ… 1/2':'Lửa trại '+n+'/2',fx,fy-130,12,'#526950','center');
}
// Gấu và Hổ ngồi hai bên lửa khi thắng (chỉ khi vẽ: vị trí thật, hitbox và vật lý không đổi). Trượt về chỗ ngồi trong 0,7 giây.
function sitPose(p,isBear){
 const e=Math.min(1,(performance.now()-winAt)/700),k=1-Math.pow(1-e,3),br=Math.sin(performance.now()/1000*2.2+(isBear?0:1.5))*.018,sy=1-.1*k+br;
 return {...p,x:p.x+((isBear?SEAT_B:SEAT_T)-p.w/2-p.x)*k,y:p.y+(ground-p.h-p.y)*k,face:isBear?1:-1,motion:{sx:1/Math.sqrt(sy),sy,lift:0}};
}
function drawScene(){c.fillStyle='#e7efdf';c.fillRect(0,0,W,H);ell(790,80,38,38,'#f7df9f');c.fillStyle='#d0dfc7';c.beginPath();c.moveTo(0,315);for(let x=0;x<=960;x+=120)c.lineTo(x,200+Math.sin(x*.013)*75);c.lineTo(960,470);c.lineTo(0,470);c.fill();c.fillStyle='#bcd1b1';c.beginPath();c.moveTo(0,360);for(let x=0;x<=960;x+=60)c.lineTo(x,345+Math.sin(x*.012)*25);c.lineTo(960,470);c.lineTo(0,470);c.fill();
 for(const f of floors()){rr(f.x,ground,f.w,70,0,'#a78b6f');rr(f.x,ground,f.w,10,3,'#779a69');for(let x=f.x+25;x<f.x+f.w-4;x+=83){line(x,ground+2,x-3,ground-7,'#88a976',2);line(x,ground+2,x+6,ground-5,'#88a976',2)}}
 if(L.water){let q=L.water;rr(q.x,ground-22,q.w,92,0,'#8dc5d1');for(let x=q.x+7;x<q.x+q.w-8;x+=35){line(x,ground-15,x+16,ground-15,'#bce1df',2);}text('Gấu cõng Hổ qua nước',q.x+q.w/2,ground+39,14,'#386e7b','center');}
 if(L.pit){let q=L.pit;if(leverOn){rr(q.x,ground,q.w,14,3,'#ba976b');for(let x=q.x+12;x<q.x+q.w;x+=24)line(x,ground+2,x,ground+12,'#8e6e4d',2);}else{rr(q.x,ground,q.w,70,0,'#5c6d65');text('VỰC SÂU',q.x+q.w/2,ground+38,14,'#e0e7d8','center');}}
 for(const q of L.plat||[]){rr(q.x,q.y,q.w,q.h,5,'#a88d6f');rr(q.x,q.y,q.w,6,3,'#779a69');}
 if(L.tunnel&&!leverOn){let q=L.tunnel;rr(q.x,q.y,q.w,q.h,7,'#a19e86');for(let y=q.y+30;y<q.y+q.h;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);text('LỐI NHỎ',q.x+q.w/2,q.y+32,15,'#f9f5e7','center');}
 if(L.lever){let q=L.lever;rr(q.x+2,q.y+29,28,10,3,'#637e65');line(q.x+16,q.y+29,q.x+(leverOn?26:5),q.y+7,'#6f6759',5);ell(q.x+(leverOn?26:5),q.y+7,7,7,leverOn?'#6baf73':'#dc9a55');text(leverOn?'ĐÃ MỞ':'CẦN GẠT',q.x+16,q.y-12,14,'#526950','center');}
 if(L.plate){let q=L.plate;rr(q.x,ground-5,q.w,7,3,plateOn?'#70ae76':'#e3b357');text(plateOn?'ĐÃ BẬT':q.kind==='box'?'HỘP':'GẤU + HỔ',q.x+q.w/2,ground+28,12,'#fff5de','center');}
 if(boxObj){let q=boxObj;rr(q.x,q.y,q.w,q.h,4,'#bf976a');line(q.x+6,q.y+6,q.x+q.w-6,q.y+q.h-6,'#94704e',4);line(q.x+q.w-6,q.y+6,q.x+6,q.y+q.h-6,'#94704e',4);}
 if(L.spikes){let q=L.spikes;for(let x=q.x;x<q.x+q.w;x+=13){c.fillStyle='#8b9991';c.beginPath();c.moveTo(x,ground);c.lineTo(x+6.5,ground-17);c.lineTo(x+13,ground);c.fill();}}
 if(L.gate&&!unlocked()){rr(L.gate,80,23,ground-80,4,'#829284');for(let y=90;y<ground;y+=16)line(L.gate+4,y,L.gate+19,y,'#aebbaa',2);}
 cpList().forEach((cp,i)=>{const hit=cpHit[i];rr(cp-48,ground-3,96,5,2,hit?'#69ac76':'#b9c5b1');line(cp,ground-72,cp,ground-4,'#8e775e',3);c.fillStyle=hit?'#69ac76':'#b2b8a8';c.beginPath();c.moveTo(cp,ground-72);c.lineTo(cp+30,ground-72);c.lineTo(cp+23,ground-62);c.lineTo(cp+30,ground-52);c.lineTo(cp,ground-52);c.fill();text(hit?'✓ ĐÃ LƯU':'CHECKPOINT',cp,ground-83,11,'#557858','center');});
 drawCampfire(L!==HERO_L);
 if(won){const or=riding;riding=false;try{for(const [p,b] of [[bear,true],[tiger,false]])if(!p.dead){const s=sitPose(p,b);ell(s.x+s.w/2,ground+1,s.w*.45,3,'#00000018');animal(s,b);}}finally{riding=or;}}
 else{for(const p of [bear,tiger])if(!p.dead&&!(p===tiger&&riding)&&p.grounded)ell(p.x+p.w/2,p.y+p.h+1,p.w*.45,3,'#00000018');if(!bear.dead)animal(bear,true);if(!tiger.dead)animal(tiger,false);}
 if(!won&&riding)text('♥',bear.x+bear.w+12,tiger.y+13,24,'#d88b83','center');if(markerRole)drawMarker(markerRole);
}
function drawHud(){
 text(String(index+1).padStart(2,'0')+' / '+L.name.toUpperCase(),24,35,17);text('Hồi sinh: '+deathCount,936,35,15,'#526950','right');if(won){rr(210,126,540,204,24,'#fffaf0');text('Cùng nghỉ một chút nào!',480,200,32,'#4c7255','center');text('🐻  ♥  🐯',480,250,35,'#986b49','center');text(index===levels.length-1?'Hoàn thành cả 5 màn!':'Nhấn "Đi tiếp thôi!" để sang màn mới',480,295,16,'#6a8068','center');}let msg=won?'Hoàn thành! Không ai bị bỏ lại phía sau.':noticeTime>0?notice:index===4&&checkpoint&&leverOn&&!plateOn?'Gấu cõng Hổ, giữ D + nhấn W để nhảy qua gai. Sau đó cùng đứng trên nút vàng.':L.hint;setStatus(msg);}
function draw(){drawScene();drawHud();}

// ---- Menu và sảnh: vẽ lại đúng cảnh nền và nhân vật của game (animal() và drawScene() không đổi), chỉ đổi nơi vẽ ----
const HERO_L={name:'',hint:'',cp:99999};   // màn "trống": chỉ có đồi, mặt đất và lửa trại
function heroPose(){   // Hổ ngồi trên đầu Gấu, gần lửa trại; dùng chính đối tượng bear/tiger để updateMotion() tạo nhịp thở/nảy nhẹ
  index=0;reset();bear.x=690;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.face=bear.face=1;riding=true;resetMotion();
}
function drawHero(ctx,w,h){
  const oc=c,oL=L,oh=cpHit;c=ctx;L=HERO_L;cpHit=[];   // màn "trống": không cờ, lửa trại
  try{ctx.save();const k=w/640;ctx.scale(k,k);ctx.translate(-320,-40);drawScene();ctx.restore();}
  finally{c=oc;L=oL;cpHit=oh;}
}
function drawAvatar(ctx,w,h,isBear){
  const oc=c,or=riding;c=ctx;riding=false;
  const p=isBear?bear:tiger,k=Math.min((w-10)/(p.w*(isBear?1.2:1.7)),(h-6)/p.h);
  const a={x:(w/k-p.w)/2+(isBear?0:p.w*.18),y:h/k-p.h-3,w:p.w,h:p.h,face:1,motion:{sx:1,sy:1,lift:0}};
  try{ctx.clearRect(0,0,w,h);ctx.save();ctx.scale(k,k);animal(a,isBear);ctx.restore();}
  finally{c=oc;riding=or;}
}
