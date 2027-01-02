// Kuma & Tora — phần vẽ và animation Mochi. Engine (vật lý, luật chơi) nằm trong engine.js, dữ liệu màn trong levels.js; cả hai nạp trước file này.
// Ở đây: animal()/updateMotion() (tạo hình và animation Mochi), drawScene()/drawHud()/draw(), Menu/sảnh (drawHero, drawAvatar).
'use strict';const cv=document.querySelector('#game');let c=cv.getContext('2d');
const levels=TWO_PAWS_LEVELS;
function rr(x,y,w,h,r,col){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}function ell(x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}function line(x,y,x2,y2,color,width=3){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}function text(s,x,y,size=18,col='#526950',align='left'){c.font=`700 ${size}px system-ui`;c.fillStyle=col;c.textAlign=align;c.fillText(s,x,y)}function resetMotion(){
  for(const p of [bear,tiger])p.motion={sx:1,sy:1,phase:0,impact:0,grounded:true,x:p.x,lift:0,stack:false,aj:0,puff:0,px:0,py:0};
}
function updateMotion(dt){
  for(const p of [bear,tiger]){
    const m=p.motion, isBear=p===bear, stacked=p===tiger&&riding, carrying=isBear&&riding;
    const speed=Math.abs(p.x-m.x)/dt, moving=speed>12;
    if((p.grounded&&!m.grounded)||(riding&&!m.stack))m.impact=Math.max(m.impact,isBear?.19:.25);
    if(carrying&&bear.grounded&&moving)m.impact=Math.max(m.impact,.02);
    m.impact*=Math.exp(-dt*10);
    m.puff=Math.max(0,(m.puff||0)-dt);if(p.aj>(m.aj|0)){m.puff=.35;m.px=p.x+p.w/2;m.py=p.y+p.h;}m.aj=p.aj|0;   // làn khói khi nhảy kép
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
// Mũi tên nhận biết nhân vật đang điều khiển (chỉ Solo: markerRole). Hiện 1,2 giây khi vào màn, đổi vai, hồi sinh, chơi lại rồi tắt hẳn; không hẹn giờ, không đụng state.
// resetMotion() dựng lại p.motion và hai vai có hai p.motion khác nhau → chỉ cần so p.motion là biết vừa đổi vai / chơi lại / đổi màn.
const MARK_MS=1200,mark={m:null,t:0,dead:false};
function markSpot(p){   // [x, y, góc xoay] của mũi tên: trên đầu; đang cõng nhau / vướng trần, bạn mình, mũi tên và phím của Tutorial thì sang bên cạnh
 const cx=p.x+p.w/2,half=p.w/2+(p===bear?19:9),my=p.y+p.h*(riding&&p===tiger?.62:.5),mate=p===bear?tiger:bear;   // half: nửa bề ngang hình vẽ V5 (rộng hơn hitbox)
 const busy=[...solids(),...(L.plat||[]),...liveBridges(),...boxAll(),...(mate.dead||riding?[]:[mate]),...(typeof TutorUI!=='undefined'?TutorUI.marks:[])];
 const spots=[[cx,p.y-20,0],[cx-half-15,my,-Math.PI/2],[cx+half+15,my,Math.PI/2]];if(riding)spots.shift();
 const inView=([x,y])=>x>camX+14&&x<camX+W-14&&y>60,free=([x,y])=>!busy.some(q=>overlap({x:x-9,y:y-9,w:18,h:18},q));
 return spots.find(s=>inView(s)&&free(s))||spots.find(inView)||spots[0];
}
function drawMarker(role){
 const p=role==='bear'?bear:tiger,now=performance.now();
 if(p.dead){mark.dead=true;return;}
 if(mark.dead||mark.m!==p.motion){mark.m=p.motion;mark.dead=false;mark.t=now;}
 const left=mark.t+MARK_MS-now;if(left<=0)return;
 const [x,y,a]=markSpot(p),live=campOpts.motion;
 c.save();if(live)c.globalAlpha*=Math.min(1,left/220);
 c.translate(x,y+(riding||p===bear?wadeSink():0));c.rotate(a);if(live)c.translate(0,1.6*Math.sin(left*.009));
 c.beginPath();c.moveTo(-4.5,-2);c.lineTo(4.5,-2);c.lineTo(0,2.5);c.closePath();c.lineJoin='round';
 for(const [col,w] of [['#664531',6],['#fff3cc',2.4]]){c.strokeStyle=c.fillStyle=col;c.lineWidth=w;c.stroke();c.fill();}   // nét tròn đầu: góc bo, viền nâu ~1,8 px
 c.restore();
}
function doorOpen(){return unlocked()&&cpHit.every(Boolean);}
// ---- Lửa trại ở đích (thay ngôi nhà). Chỉ là hình vẽ: vùng đích (830–950), hitbox và điều kiện thắng nằm trong step() như cũ. ----
// Trạng thái tính từ chính state của game nên Online hai máy thấy giống nhau: 0/2 cháy nhẹ, 1/2 chờ bạn, thắng = ăn mừng.
const FIRE_OFF=38,SEAT_B_OFF=-34,SEAT_T_OFF=88;   // vị trí lửa và chỗ ngồi (tâm) so với x đầu vùng đích goalX(): Gấu bên trái, Hổ bên phải
let fireK=.8,fireT=0,winAt=0;   // fireK: độ lớn ngọn lửa (làm mượt); winAt: lúc bắt đầu ăn mừng
function goalCount(){const g=goalX();return (inZone(bear,g,120)?1:0)+(inZone(tiger,g,120)?1:0);}
function glow(x,y,rx,ry,a){c.save();for(let i=4;i>=1;i--){c.globalAlpha=a/4;ell(x,y,rx*i/4,ry*i/4,'#ffc766');}c.restore();}
function flame(x,y,w,h,sway,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+w,y-h*.12,x+w*.75+sway*.4,y-h*.7,x+sway,y-h);c.bezierCurveTo(x-w*.75+sway*.4,y-h*.7,x-w,y-h*.12,x,y);c.fill();}
function drawCampfire(label){
 const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-fireT)/1000));fireT=now;
 const n=goalCount(),ready=cpHit.every(Boolean);
 if(!won&&winAt){winAt=0;fireK=.8;}
 if(won&&!winAt)winAt=now;
 fireK+=((won?1.4:ready&&n===1?1.05:.8)-fireK)*(1-Math.exp(-dt*5));
 fireAt(goalX()+FIRE_OFF,ground,fireK,now,won);
 if(label&&!won)text(!ready?'🚩 '+cpHit.filter(Boolean).length+'/'+cpHit.length:n===1?'Đang chờ… 1/2':'Lửa trại '+n+'/2',goalX()+FIRE_OFF,ground-130,12,'#526950','center');
}
// Ngọn lửa tại (fx, fy), độ lớn k; không đọc vị trí / checkpoint của màn đang chơi (màn mở đầu di động cũng dùng)
function fireAt(fx,fy,k,now,won){
 const t=now/1000,pulse=1+.05*Math.sin(t*7)+.03*Math.sin(t*11.3);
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
  const e=(now-winAt)/1000;if(e<.9&&!L.world){c.globalAlpha=1-e/.9;c.strokeStyle='#ffd76a';c.lineWidth=4;c.beginPath();c.ellipse(fx,fy-24,22+e*190,12+e*100,0,0,Math.PI*2);c.stroke();}
 }
 c.restore();
}
// Gấu và Hổ ngồi hai bên lửa khi thắng (chỉ khi vẽ: vị trí thật, hitbox và vật lý không đổi). Trượt về chỗ ngồi trong 0,7 giây.
function sitPose(p,isBear){
 const e=Math.min(1,(performance.now()-winAt)/700),k=1-Math.pow(1-e,3),br=Math.sin(performance.now()/1000*2.2+(isBear?0:1.5))*.018,sy=1-.1*k+br;
 return {...p,x:p.x+((goalX()+(isBear?SEAT_B_OFF:SEAT_T_OFF))-p.w/2-p.x)*k,y:p.y+(ground-p.h-p.y)*k,face:isBear?1:-1,motion:{sx:1/Math.sqrt(sy),sy,lift:0}};
}
// Camera: màn dài chia đoạn theo checkpoint (engine: viewWin()); mép khung nhìn trượt mượt sang đoạn mới. Màn ngắn: camX luôn 0 → vẽ y như trước.
let camX=0,camIdx=-1,camT=0;
/* Multiplayer Smoothness v2 · Viewport Culling: chỉ vẽ thứ nằm trong khung nhìn (± CULL px để nhãn/bóng/chữ ở mép vẫn đủ). Màn World 2–3 dài 6.000–8.600 px
   nhưng khung nhìn chỉ 960 px: trước đây mỗi khung vẽ cả màn (3.300–4.600 lệnh canvas). Chỉ bỏ thứ ở NGOÀI khung nên hình không đổi. ?nocull: tắt để so sánh. */
const CULL=160,NOCULL=typeof location!=='undefined'&&/[?&]nocull\b/.test(location.search||'');
function vis(x0,x1){return NOCULL||(x1>camX-CULL&&x0<camX+W+CULL);}
function obSpan(q){switch(q.type){case 'spikes':case 'tgate':case 'fragile':case 'dial':case 'tank':return [q.x,q.x+(q.w||0)];case 'seesaw':return [q.x-q.len,q.x+q.len];case 'icicle':return [q.x-q.w,q.x+q.w];case 'mover':return [Math.min(q.a[0],q.b[0]),Math.max(q.a[0],q.b[0])+q.w];case 'rocks':{const S=q.size||34;return [Math.min(...q.lanes)-S,Math.max(...q.lanes)+S];}default:return null;}}   /* loại có hình phức tạp (gió, tia sáng, cầu tuyết, đối trọng…): luôn vẽ */
function updateCam(){
 const now=performance.now(),gap=(now-camT)/1000,dt=Math.min(.1,Math.max(0,gap));camT=now;
 let tx=L===HERO_L?0:viewWin()[0],keep=null;
 if(L.follow&&L!==HERO_L&&!miniOn()){const a=Math.min(bear.x,tiger.x),b=Math.max(bear.x+bear.w,tiger.x+tiger.w),end=L.cams[L.cams.length-1];   // World 1: bám điểm giữa hai bạn, luôn giữ cả hai trong khung; chỉ để vẽ, giới hạn đi lại vẫn là viewWin() của engine
  tx=Math.max(0,Math.min(end,b-a>840?(a+b)/2-480:Math.max(b-900,Math.min(a-60,(bear.x+tiger.x)/2-450))));const m=Math.max(0,Math.min(8,480-(b-a)/2));keep=[b-960+m,a-m];}
 if(camIdx!==index||L===HERO_L||gap>1||Math.abs(tx-camX)>1200)camX=tx;else camX+=(tx-camX)*(1-Math.exp(-dt*5));   // đổi màn / chơi lại từ xa: nhảy thẳng; còn lại trượt mượt
 if(Math.abs(tx-camX)<.5)camX=tx;camIdx=index;
 if(keep)camX+=Math.max(-600*dt,Math.min(600*dt,Math.max(keep[0],Math.min(keep[1],camX))-camX));   // hai bạn đứng xa nhau: độ trễ của camera không được làm ai lẹm mép khung
}
function drawLever(q,on){rr(q.x+2,q.y+29,28,10,3,'#637e65');line(q.x+16,q.y+29,q.x+(on?26:5),q.y+7,'#6f6759',5);ell(q.x+(on?26:5),q.y+7,7,7,on?'#6baf73':'#dc9a55');text(on?'ĐÃ MỞ':(q.label||'CẦN GẠT'),q.x+16,q.y<20?q.y+56:q.y-12,14,'#526950','center');}
// Hiệu ứng kỹ năng (chỉ là hình vẽ): vệt Dash, đường dậm và sóng chấn động của Slam, khói nhảy kép.
function drawFx(){
 if(!tiger.dead&&tiger.dash>0){c.save();for(let i=1;i<=3;i++){c.globalAlpha=.26-.06*i;animal({...tiger,x:tiger.x-(tiger.face||1)*i*15},false);}c.restore();}
 if(!bear.dead&&bear.slam){c.save();c.globalAlpha=.55;for(const dx of[-14,0,14])line(bear.x+bear.w/2+dx,bear.y-30-Math.abs(dx),bear.x+bear.w/2+dx,bear.y-6,'#b58a63',3);c.restore();}
 if(slamAt&&slamAt.t>0){const e=.5-slamAt.t;c.save();c.globalAlpha=Math.min(1,slamAt.t*2.4);c.strokeStyle='#e0a06a';c.lineWidth=4;c.beginPath();c.ellipse(slamAt.x,slamAt.y-2,12+e*260,4+e*42,0,0,Math.PI*2);c.stroke();c.restore();}
 for(const p of[bear,tiger]){const m=p.motion;if(m&&m.puff>0&&!p.dead){const e=1-m.puff/.35;c.save();c.globalAlpha=(1-e)*.75;ell(m.px,m.py,8+e*24,3+e*8,'#ffffff');ell(m.px-12-e*10,m.py-2,3+e*5,2+e*3,'#ffffff');ell(m.px+12+e*10,m.py-2,3+e*5,2+e*3,'#ffffff');c.restore();}}
}
// ---- Obstacle System: chỉ vẽ từ state (obs[] — Online là snapshot của server), không đổi vật lý. Mỗi trạng thái báo bằng HÌNH + màu + chuyển động. ----
function dashLine(x,y,x2,y2,col,w=3){c.save();c.setLineDash([7,7]);line(x,y,x2,y2,col,w);c.restore();}
function tri(x1,y1,x2,y2,x3,y3,col){c.fillStyle=col;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.lineTo(x3,y3);c.fill();}
function arrowTo(x,y,ang,col,sz=8){c.save();c.translate(x,y);c.rotate(ang);tri(sz,0,-sz*.7,-sz*.75,-sz*.7,sz*.75,col);c.restore();}
function blinkOn(ms=110){return Math.floor(performance.now()/ms)%2===0;}
function plank(x,y,w,h,col='#a9825a',top='#c9a77e'){rr(x,y,w,h,4,col);rr(x+2,y,w-4,Math.min(5,h-2),3,top);for(let xx=x+18;xx<x+w-6;xx+=24)line(xx,y+5,xx,y+h-2,'#8e694a',1.5);}
function badge(s,x,y,col='#fffaf0',ink='#4c6a4e'){c.font='700 12px system-ui';const w=c.measureText(s).width+14;rr(x-w/2,y-15,w,21,9,col);text(s,x,y,12,ink,'center');}
const OBD={};
OBD.mover=(q,s,front)=>{
 const h=q.h||14,ax=q.a[0],ay=q.a[1],bx=q.b[0],by=q.b[1],w=q.w,vert=ax===bx;
 if(front){if(s.warn>0&&blinkOn())badge('!',s.x+w/2,s.y-16,'#f6d27b','#7a4a1c');if(s.blk)badge('KẸT',s.x+w/2,s.y-16,'#f2c1b0','#8a3b2b');return;}
 if(vert){for(const xx of [ax+5,ax+w-5])line(xx,Math.min(ay,by),xx,Math.max(ay,by)+h,'#99a68e',4);}   // ray dọc hai bên
 else{dashLine(ax+w/2,ay+h/2,bx+w/2,by+h/2,'#99a68e',4);for(const [x,y] of [[ax,ay],[bx+w,by]])ell(x,y+h/2,5,5,'#7f8f78');}   // ray + chốt hai đầu
 const moving=s.t!==s.goal&&!(q.mode==='auto'&&s.wait>0);
 if(q.kind==='floe'){   // World 3: bè băng nổi. Chìm (gone): chỉ còn vòng nước; quá tải (sk): rung + nhấp nháy + biển cảnh báo
  if(s.gone>0){c.save();c.globalAlpha=.5;ell(s.x+w/2,s.y+h/2,w/2,5,'#e8f6fb');c.restore();text('BÈ CHÌM · nổi lại',s.x+w/2,s.y-10,11,'#3f6577','center');return;}
  const sh=s.sk>0?Math.sin(performance.now()/30)*2:0;c.save();if(s.sk>0&&!blinkOn(90))c.globalAlpha=.55;iceBlock(s.x+sh,s.y,w,h+4,6);c.restore();
  if(s.sk>0)badge('⚠ QUÁ TẢI',s.x+w/2,s.y-14,'#f6d27b','#7a4a1c');
  if(s.board>0){const k=1-s.board/(q.ride||1);rr(s.x+8,s.y+h+6,(w-16)*k,4,2,'#4d8fb0');}
  return;
 }
 if(q.kind==='raft'){   // World 4: bè gỗ (các khúc gỗ buộc dây). Chìm (gone): chỉ còn gợn nước; quá tải (sk): rung + biển cảnh báo
  if(s.gone>0){c.save();c.globalAlpha=.5;ell(s.x+w/2,s.y+h/2,w/2,5,'#dcefe6');c.restore();text('BÈ CHÌM · nổi lại',s.x+w/2,s.y-10,11,'#35594e','center');return;}
  const sh=s.sk>0?Math.sin(performance.now()/30)*2:0,n=Math.max(3,Math.round(w/22)),lw=w/n;c.save();if((s.sk>0||s.warn>0)&&!blinkOn(90))c.globalAlpha=.55;
  for(let k=0;k<n;k++){rr(s.x+sh+k*lw,s.y,lw-1,h+2,(h+2)/2,'#9a6b43');rr(s.x+sh+k*lw+2,s.y+1,lw-5,4,2,'#c39363');}
  for(const u of [.2,.8])rr(s.x+sh+w*u-3,s.y-1,6,h+4,2,'#e2cf9a');c.restore();
  if(s.sk>0)badge('⚠ QUÁ TẢI',s.x+w/2,s.y-14,'#f6d27b','#7a4a1c');
  if(moving){const ang=Math.atan2((s.goal?by:ay)-s.y,(s.goal?bx:ax)-s.x);arrowTo(s.x+w/2+Math.cos(ang)*(w/2+12),s.y+h/2,ang,'#3f7466');}
  if(s.board>0){const k=1-s.board/(q.ride||1);rr(s.x+8,s.y+h+6,(w-16)*k,4,2,'#3f7466');}
  if(q.mode==='auto')text('BÈ TRÔI ⟷',(ax+bx+w)/2,Math.min(ay,by)-26,12,'#35594e','center');
  return;
 }
 c.save();if(s.warn>0&&!blinkOn())c.globalAlpha=.45;plank(s.x,s.y,w,h);c.restore();
 if(moving){const ang=Math.atan2((s.goal?by:ay)-s.y,(s.goal?bx:ax)-s.x);arrowTo(s.x+w/2+Math.cos(ang)*(w/2+12),s.y+h/2+Math.sin(ang)*12,ang,'#608461');}
 if(s.board>0){const k=1-s.board/(q.ride||1);rr(s.x+8,s.y+h+4,(w-16)*k,4,2,'#608461');}   // thanh "sắp chạy" khi vừa có người bước lên
 if(q.mode==='auto')text('TỰ ĐỘNG ⟷',(ax+bx+w)/2,Math.min(ay,by)-26,12,'#4f6b50','center');
 if(q.mode==='hold'&&s.want===0&&s.t>0&&!moving&&s.warn<=0)text('◀ QUAY VỀ',s.x+w/2,s.y-12,11,'#6a7f5f','center');
};
OBD.counter=(q,s,front)=>{
 if(front)return;
 const h=q.h||14,py=q.pulley??30,ax=q.a.x+q.a.w/2,bx=q.b.x+q.b.w/2;
 for(const [x,y0,y1] of [[ax,q.a.y+(q.min??-1)*q.a.d,q.a.y+q.a.d],[bx,q.b.y-(q.min??-1)*q.b.d,q.b.y-q.b.d]])dashLine(x,Math.min(y0,y1),x,Math.max(y0,y1)+h,'#b9c4ae',2);   // hành trình
 line(ax,s.ya,ax,py,'#806e57',3);line(bx,s.yb,bx,py,'#806e57',3);line(ax,py-12,bx,py-12,'#806e57',3);
 for(const x of [ax,bx]){ell(x,py,13,13,'#8d9c86');ell(x,py,5,5,'#5d6d58');}
 plank(q.a.x,s.ya,q.a.w,h);plank(q.b.x,s.yb,q.b.w,h);
 const la=obLoad(obCfg().indexOf(q),0),lb=obLoad(obCfg().indexOf(q),1);
 if(la||lb)text('⚖ '+la+' : '+lb,(ax+bx)/2,py+22,12,'#6a5a44','center');
 if(s.lock)badge('🔒 CHỐT',(ax+bx)/2,py+44);
};
OBD.seesaw=(q,s,front)=>{
 if(front){if(s.fx>0){const x=q.x+(s.yl>s.yr?q.len/4:-q.len/4),y=Math.min(s.yl,s.yr);c.save();c.globalAlpha=Math.min(1,s.fx*2);for(const dx of[-16,0,16])line(x+dx,y-8,x+dx*1.6,y-34,'#efb25c',3);c.restore();}return;}
 const h=q.h||12,half=q.len/2;
 c.fillStyle='#8b9983';c.beginPath();c.moveTo(q.x,q.y+h);c.lineTo(q.x-24,ground);c.lineTo(q.x+24,ground);c.fill();   // trụ
 plank(q.x-half,s.yl,half,h,'#b58a63','#d2ad86');plank(q.x,s.yr,half,h,'#b58a63','#d2ad86');
 ell(q.x,Math.max(s.yl,s.yr)+h/2,7,7,'#6f5a44');   // bản lề
 const upL=s.yl<s.yr-1,upR=s.yr<s.yl-1;
 if(upL||(!upL&&!upR))text('GẤU DẬM ⬇',q.x-half/2,s.yl-16,11,'#6a5a44','center');
 if(upR)text('⬇ DẬM',q.x+half/2,s.yr-16,11,'#6a5a44','center');
};
OBD.fragile=(q,s,front)=>{
 if(front)return;
 const h=q.h||16;
 if(s.ph===0){
  const shake=s.k>.75?Math.sin(performance.now()/30)*1.2:0;
  if(q.skin){if(L.world===4){plank(q.x+shake,q.y,q.w,h,s.k>.75?'#8f7552':'#9c8059','#b9a27a');rr(q.x+shake+6,q.y,q.w*.35,3,2,'#7fa77c');}else iceBlock(q.x+shake,q.y,q.w,h,4,s.k>.75?'#d7eef5':ICE_C);if(q.skin==='tile')text(String(q.n||''),q.x+q.w/2,q.y+h+16,12,'#eaf7fb','center');if(q.probe)badge(s.pr?(q.safe?'✓ CHẮC':'✗ MỎNG'):'🐯 DÒ ?',q.x+q.w/2,q.y-10,s.pr?(q.safe?'#d9ecd2':'#f2c1b0'):'#eef6f9',s.pr?(q.safe?'#3f7a48':'#8a3b2b'):'#476f7f');}   // băng mỏng: các ô trông giống hệt nhau (đúng hay sai chỉ biết qua bản đồ)
  else plank(q.x+shake,q.y,q.w,h,s.k>.75?'#b98d5b':'#c9a06b','#e1c08f');
  const n=Math.ceil(s.k*5),ck=q.skin?'#4f8ea2':'#5e4330';for(let j=0;j<n;j++){const x=q.x+8+((j*37)%(q.w-16));line(x,q.y+1,x+5,q.y+h*.5,ck,2);line(x+5,q.y+h*.5,x-2,q.y+h-1,ck,2);}
  if(q.slam!==false&&!q.skin&&!q.safe)ell(q.x+q.w-7,q.y+h/2,2.5,2.5,'#7a5a3e');   // chấm: Slam phá được
 }else if(s.ph===1){const e=1-s.t/.35;c.save();c.globalAlpha=1-e;for(const [dx,r] of [[0,-.4],[q.w/2,.5]]){c.save();c.translate(q.x+dx+q.w/4,q.y+e*60);c.rotate(r*e);plank(-q.w/4,0,q.w/2-2,h,'#b98d5b','#d9b583');c.restore();}c.restore();}
 else{c.save();c.globalAlpha=.4;c.strokeStyle='#8e694a';c.lineWidth=2;c.setLineDash([5,5]);c.strokeRect(q.x+1,q.y+1,q.w-2,h-2);c.restore();
  if(q.regrow!==0){const k=1-s.t/(q.regrow??4);rr(q.x+4,q.y+h/2-2,(q.w-8)*k,4,2,'#9cbf88');}}
};
OBD.spikes=(q,s,front)=>{
 const y=q.y??ground,warn=s.ph===2,live=s.ph===0&&s.k>=1;
 if(front){if(warn&&blinkOn(140))badge('! CHÔNG SẮP BẬT',q.x+q.w/2,y-40,'#f6d27b','#7a4a1c');return;}
 rr(q.x,y-4,q.w,6,2,'#6f7b70');   // rãnh
 const k=warn?.25+.08*Math.sin(performance.now()/25):s.k,col=live?'#8b9991':warn?'#d9925a':'#b3b8ad';
 for(let x=q.x;x<q.x+q.w-4;x+=16)tri(x,y-1,x+8,y-1-17*k,x+16,y-1,col);
 if(s.k<=0&&!warn)text('AN TOÀN',q.x+q.w/2,y+24,11,'#e9f0e2','center');
};
OBD.rocks=(q,s,front)=>{
 const S=q.size||34,top=q.top??0,lanes=rockLanes(q,s),now=performance.now()/1000;
 if(!front){
  const x0=Math.min(...q.lanes)-S,x1=Math.max(...q.lanes)+S;rr(x0,-6,x1-x0,top+12,8,'#929e8b');for(const lx of q.lanes)line(lx-8,top+2,lx+6,top-6,'#717d6d',2);   // vách đá trên cao
  if(s.ph===1||s.ph===2)for(const j of lanes){const lx=q.lanes[j],st=rockStop(q,lx),e=s.ph===1?1-s.t/(q.warn??1):1;ell(lx,st,S*.35+S*.45*e,4+3*e,'rgba(74,52,34,'+(.18+.32*e)+')');}   // bóng báo trước
  return;
 }
 if(q.stop&&cond(q.stop)){badge('🛑 ĐÁ ĐÃ DỪNG',(Math.min(...q.lanes)+Math.max(...q.lanes))/2,(q.top??0)+30,'#e3f0dc');return;}
 if(s.ph===1)for(const j of lanes){const lx=q.lanes[j];for(let k=0;k<4;k++){const ph=(now*1.6+k*.27+j*.13)%1;ell(lx+Math.sin(k*7+j)*9,top+8+ph*150,2,2,'rgba(150,120,90,'+(1-ph)+')');}if(blinkOn(150))text('!',lx,top+40,20,'#c0623b','center');}
 if(s.ph===2)for(const j of lanes){const lx=q.lanes[j],y=rockY(q,s,j);c.fillStyle='#90998a';c.strokeStyle='#717d6d';c.lineWidth=2;c.beginPath();c.moveTo(lx-S/2+3,y+S*.35);c.lineTo(lx-S*.2,y+2);c.lineTo(lx+S*.3,y+4);c.lineTo(lx+S/2-2,y+S*.55);c.lineTo(lx+S*.15,y+S-2);c.lineTo(lx-S*.35,y+S-4);c.closePath();c.fill();c.stroke();}
 if(s.ph===3){const e=1-s.t/.35;for(const j of lanes){const lx=q.lanes[j],st=rockStop(q,lx);c.save();c.globalAlpha=1-e;for(let k=-2;k<=2;k++)ell(lx+k*(8+e*14),st-4-Math.abs(k)*e*10,4,3,'#90998a');c.restore();}}
};
OBD.tgate=(q,s,front)=>{
 const r=gateRect(q),closing=s.open&&s.t<1.2;
 if(front){badge(s.open?(s.t>0?'⏱ '+s.t.toFixed(1)+' s':'⏱ CHỜ NGƯỜI QUA'):'🔒 ĐÓNG',r.x+r.w/2,Math.max(r.y+40,r.y+r.h-120),closing&&blinkOn()?'#f6d27b':'#fffaf0');return;}
 rr(r.x-5,r.y,5,r.h,2,'#6f7f6d');rr(r.x+r.w,r.y,5,r.h,2,'#6f7f6d');   // khung cửa
 const ph=s.open?Math.min(r.h,28):r.h;   // mở: cánh cửa kéo lên gọn trên đỉnh
 rr(r.x,r.y,r.w,ph,4,'#839783');for(let y=r.y+10;y<r.y+ph-4;y+=16)line(r.x+4,y,r.x+r.w-4,y,'#aebbaa',2);
};
OBD.wind=(q,s,front)=>{
 const now=performance.now()/1000,hx=q.fx?(q.fx<0?q.x+q.w+34:q.x-34):q.x+q.w/2,hy=q.fx?ground-80:q.fy<0?ground-30:q.y+30;
 if(!front&&q.skin==='flag'){   // World 3: cột cờ gió đầu núi. Gió thổi: cờ bay phần phật theo hướng gió; lặng: cờ rủ. Thanh dưới cờ: thời gian tới lần đổi
  const d=Math.sign(q.fx)||1,px=d<0?q.x+q.w-18:q.x+18,top=q.flagY??Math.min(ground-150,q.y+q.h-150),foot=q.poleTo??ground;
  if(s.on){c.save();c.globalAlpha=.07;rr(q.x,q.y,q.w,q.h,0,'#6aa0b0');c.restore();}
  rr(px-3,top,6,foot-top,3,'#7c8e99');ell(px,top,5,5,'#c9a25a');
  c.fillStyle=s.on?'#d9534f':'#c98a86';c.beginPath();
  if(s.on){const f=Math.sin(now*12)*5;c.moveTo(px,top+4);c.quadraticCurveTo(px+d*22,top+4+f,px+d*46,top+12);c.lineTo(px+d*44,top+26);c.quadraticCurveTo(px+d*22,top+28-f,px,top+30);}
  else{c.moveTo(px,top+4);c.lineTo(px+d*10,top+8);c.lineTo(px+d*6,top+44);c.lineTo(px,top+40);}
  c.closePath();c.fill();
  text(s.on?'GIÓ GIẬT':'LẶNG GIÓ',px,top-12,11,s.on?'#8a3b2b':'#4f6b50','center');
  if(q.cycle&&s.t>0){const T=s.on?q.cycle[0]:q.cycle[1];rr(px-20,top-6,40,4,2,'#d6e2e8');rr(px-20,top-6,40*Math.min(1,s.t/T),4,2,s.on?'#d9534f':'#5f9a6a');}
  return;
 }
 if(q.skin==='current'){   // World 4: dòng nước xiết chảy ngang mặt đầm. Xiết: vệt nước trắng chạy theo hướng; êm: gợn nhẹ. Không có quạt.
  const d=Math.sign(q.fx)||1;
  if(!front){c.save();c.globalAlpha=s.on?.22:.1;rr(q.x,ground-46,q.w,46,8,'#5fa3b4');c.restore();text(s.on?'NƯỚC XIẾT':'NƯỚC ÊM',q.x+q.w/2,ground-58,11,s.on?'#2f6470':'#4f6b50','center');
   if(q.cycle&&s.t>0){const T=s.on?q.cycle[0]:q.cycle[1],cx=q.x+q.w/2;rr(cx-20,ground-52,40,4,2,'#d6e2e8');rr(cx-20,ground-52,40*Math.min(1,s.t/T),4,2,s.on?'#2f8aa0':'#5f9a6a');}return;}
  if(!s.on)return;c.save();c.globalAlpha=.85;
  for(let k=0;k<12;k++){const u=((k*.137+now*Math.abs(q.fx)/q.w*.9)%1),x=d>0?q.x+u*q.w:q.x+q.w-u*q.w,y=ground-8-((k*13)%34);line(x,y,x-d*26,y,'#effaf8',3);if(k%4===0)arrowTo(x+d*4,y,d>0?0:Math.PI,'#effaf8',6);}
  c.restore();return;
 }
 if(!front){
  if(s.on){c.save();c.globalAlpha=.07;rr(q.x,q.y,q.w,q.h,0,'#6aa0b0');c.restore();}
  if(s.on&&q.fx&&!bear.dead&&q.shield!==false&&overlap(bear,q)){const reach=q.reach??260,x=q.fx<0?bear.x-reach:bear.x+bear.w;c.save();c.globalAlpha=.16;rr(Math.max(q.x,x),bear.y,Math.min(reach,q.x+q.w-Math.max(q.x,x)),bear.h,10,'#fffaf0');c.restore();}   // vùng lặng sau lưng Gấu
  rr(hx-8,hy+18,16,ground-hy-18,3,'#8a9787');ell(hx,hy,32,32,'#a2b5a0');c.strokeStyle='#788e78';c.lineWidth=4;c.beginPath();c.arc(hx,hy,32,0,Math.PI*2);c.stroke();
  const a=s.on?now*14:0;for(let k=0;k<3;k++){c.save();c.translate(hx,hy);c.rotate(a+k*2.094);c.fillStyle='#58755d';c.beginPath();c.ellipse(0,-15,8,15,0,0,Math.PI*2);c.fill();c.restore();}
  ell(hx,hy,7,7,'#e1ebd6');
  text(s.on?'QUẠT BẬT':'QUẠT TẮT',hx,hy-44,11,s.on?'#4f6b50':'#8a978a','center');
  return;
 }
 if(!s.on)return;
 c.save();c.globalAlpha=.8;
 for(let k=0;k<14;k++){
  if(q.fx){const d=Math.sign(q.fx),u=((k*.137+now*Math.abs(q.fx)/q.w*.9)%1),x=d>0?q.x+u*q.w:q.x+q.w-u*q.w,y=q.y+40+((k*53)%Math.max(40,q.h-70));line(x,y,x-d*30,y,'#f4fbf6',3.5);if(k%3===0)arrowTo(x+d*4,y,d>0?0:Math.PI,'#f4fbf6',7);}
  else{const d=Math.sign(q.fy),u=((k*.137+now*.8)%1),y=d<0?q.y+q.h-u*q.h:q.y+u*q.h,x=q.x+14+((k*41)%Math.max(30,q.w-28));line(x,y,x,y-d*26,'#ffffff',3);}
 }
 c.restore();
};
OBD.flood=(q,s,front)=>{
 const low=q.low??ground;
 if(!front){
  dashLine(q.x,q.high,q.x+q.w,q.high,'#c0623b',2);text('MỨC NƯỚC TỐI ĐA',q.x+8,q.high-6,11,'#a2553a');
  for(let y=q.high;y<low;y+=20)line(q.x+q.w-6,y,q.x+q.w,y,'#7aa0aa',2);   // thước đo
  return;
 }
 if(s.ph===1&&blinkOn(140))badge('⚠ NƯỚC SẮP DÂNG',q.x+q.w/2,q.high-26,'#f6d27b','#7a4a1c');
 if(s.lv>=ground&&s.ph!==1)return;
 const y=Math.min(s.lv,ground),now=performance.now()/1000;
 c.save();c.globalAlpha=.72;rr(q.x,y,q.w,H+20-y,0,'#86bfcf');c.globalAlpha=1;
 c.strokeStyle='#e3f4ed';c.lineWidth=3;c.beginPath();for(let x=q.x;x<=q.x+q.w;x+=10)c.lineTo(x,y+Math.sin(x*.08+now*4)*2.2);c.stroke();c.restore();
 if(s.ph===2)arrowTo(q.x+q.w/2,y-14,-Math.PI/2,'#3f7f8f',9);
 if(s.ph===4)badge('▼ ĐANG RÚT',q.x+q.w/2,y-14,'#d9eef0','#2f6470');
 if(s.ph===3&&q.hold!==0)badge('rút sau '+Math.ceil(s.t)+' s',q.x+q.w/2,y-14,'#d9eef0','#2f6470');
};
// ---- World 3 · Thung lũng băng giá: chỉ vẽ từ state (obs[] / ledger / mn), không đổi vật lý. Hình + màu + chuyển động báo trạng thái, không chỉ dựa vào màu. ----
const ICE_C='#bfe3ee',ICE_D='#7fb6c8',ICE_L='#effaff',SNOW_C='#f4f9fb';
function iceBlock(x,y,w,h,r=5,body=ICE_C){rr(x,y+2,w,h,r,'#5f93a6');rr(x,y,w,h,r,body);if(h>8)rr(x+2,y+h-4,w-4,3,2,ICE_D);c.save();c.strokeStyle='#5f93a6';c.lineWidth=1.5;c.beginPath();c.roundRect(x+.75,y+.75,w-1.5,h-1.5,r);c.stroke();c.restore();rr(x+3,y+3,w-6,Math.min(6,h-4),3,ICE_L);c.save();c.globalAlpha=.55;line(x+w*.22,y+h*.35,x+w*.36,y+h*.6,'#ffffff',2);line(x+w*.62,y+h*.25,x+w*.7,y+h*.42,'#ffffff',2);c.restore();}
function flakeIcon(x,y,r,col){c.save();c.strokeStyle=col;c.lineWidth=Math.max(2,r*.2);c.lineCap='round';for(let k=0;k<3;k++){const a=k*Math.PI/3;c.beginPath();c.moveTo(x-Math.cos(a)*r,y-Math.sin(a)*r);c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.stroke();}
 for(let k=0;k<6;k++){const a=k*Math.PI/3,mx=x+Math.cos(a)*r*.6,my=y+Math.sin(a)*r*.6;c.beginPath();c.moveTo(mx,my);c.lineTo(mx+Math.cos(a+.7)*r*.3,my+Math.sin(a+.7)*r*.3);c.moveTo(mx,my);c.lineTo(mx+Math.cos(a-.7)*r*.3,my+Math.sin(a-.7)*r*.3);c.stroke();}c.restore();}
// nút xoay: đá tròn có kim chỉ nấc + tên nấc hiện tại; vai được giao bước lên để xoay
OBD.dial=(q,s,front)=>{
 if(front)return;
 const y=q.y??ground,cx=q.x+q.w/2,n=q.n||2,ok=s.v===(q.ok??1),wet=L.world===4;
 if(wet){rr(q.x,y-7,q.w,9,4,'#7d8f86');rr(cx-3,y-34,6,30,2,'#5d6f66');const a0=s.v*Math.PI/n;c.save();c.strokeStyle='#b5523b';c.lineWidth=4;c.beginPath();c.arc(cx,y-34,17,0,Math.PI*2);c.stroke();for(let k=0;k<4;k++){const a=a0+k*Math.PI/2;line(cx,y-34,cx+Math.cos(a)*17,y-34+Math.sin(a)*17,'#b5523b',3);}c.restore();ell(cx,y-34,5,5,'#e6c29a');
  text(q.names?q.names[s.v]:'NẤC '+(s.v+1),cx,y-62,11,'#35594e','center');text((q.who==='tiger'?'🐯':q.who==='bear'?'🐻':'')+' BƯỚC LÊN ĐỂ XOAY',cx,y+24,10,'#35594e','center');return;}
 rr(q.x,y-7,q.w,9,4,ok?'#8fc6a0':'#b9cdd6');
 ell(cx,y-34,19,19,'#dfeef3');c.strokeStyle=ok?'#5f9c74':'#7f9fae';c.lineWidth=3;c.beginPath();c.arc(cx,y-34,19,0,Math.PI*2);c.stroke();
 for(let k=0;k<n;k++){const a=-Math.PI/2+k*Math.PI*2/n;ell(cx+Math.cos(a)*14,y-34+Math.sin(a)*14,2.5,2.5,k===s.v?'#3f6f80':'#a9c2cc');}
 const a=-Math.PI/2+s.v*Math.PI*2/n;line(cx,y-34,cx+Math.cos(a)*12,y-34+Math.sin(a)*12,'#3f6f80',4);
 const nm=q.names?q.names[s.v]:'NẤC '+(s.v+1);text(nm,cx,y-62,11,ok?'#3f7a52':'#476f7f','center');
 text((q.who==='tiger'?'🐯':q.who==='bear'?'🐻':'')+' BƯỚC LÊN ĐỂ XOAY',cx,y+24,10,'#f4fbff','center');
};
// tia sáng: nguồn (đèn), gương hai hướng ('/' hoặc '\'), đầu nhận (pha lê sáng khi có tia); tia vẽ đúng đường engine tính
OBD.beam=(q,s,front)=>{
 const tr=beamTrace(q),t=performance.now()/1000;
 if(!front){
  if(q.skin==='flow'){const [sx,sy]=q.src;rr(sx-30,sy-12,30,24,6,'#7d8f86');rr(sx-4,sy-15,10,30,4,'#5d6f66');text('ỐNG XẢ',sx-14,sy-20,10,'#35594e','center');
   (q.mirrors||[]).forEach(m=>{const o=mirrorOri(m);ell(m.x,m.y,16,16,'#d8e7df');c.strokeStyle='#6f8f80';c.lineWidth=3;c.beginPath();c.arc(m.x,m.y,16,0,Math.PI*2);c.stroke();line(m.x-11,o?m.y-11:m.y+11,m.x+11,o?m.y+11:m.y-11,'#4f7466',6);});   // ngã rẽ: tấm chắn xoay hướng dòng
   (q.recv||[]).forEach((r,j)=>{const lit=(s.lit>>j)&1||s.ok,a=lit?t*3:0;c.strokeStyle=lit?'#3f8fa3':'#8aa59a';c.lineWidth=4;c.beginPath();c.arc(r.x,r.y,17,0,Math.PI*2);c.stroke();for(let k=0;k<6;k++){const b=a+k*Math.PI/3;line(r.x,r.y,r.x+Math.cos(b)*17,r.y+Math.sin(b)*17,lit?'#3f8fa3':'#8aa59a',3);}ell(r.x,r.y,4,4,'#e6f2ec');text('BÁNH XE',r.x,r.y+30,10,'#35594e','center');});
   return;}
  const [sx,sy]=q.src,on=!q.on||cond(q.on);rr(sx-14,sy-14,28,28,8,on?'#f6dc8a':'#c3cbcf');ell(sx,sy,8,8,on?'#fff6c8':'#e1e6e8');if(!on)text('🔒',sx,sy-20,12,'#5a6a72','center');
  (q.mirrors||[]).forEach(m=>{const o=mirrorOri(m),d=13;ell(m.x,m.y,15,15,'#e9f4f7');c.strokeStyle='#8aaab6';c.lineWidth=2;c.beginPath();c.arc(m.x,m.y,15,0,Math.PI*2);c.stroke();
   line(m.x-d,o?m.y-d:m.y+d,m.x+d,o?m.y+d:m.y-d,'#5d8fa3',5);line(m.x-d+2,o?m.y-d+4:m.y+d-4,m.x+d-2,o?m.y+d-4:m.y-d+4,'#ffffff',1.5);});
  (q.recv||[]).forEach((r,j)=>{const lit=(s.lit>>j)&1||s.ok;if(lit){c.save();c.globalAlpha=.35+.15*Math.sin(t*5);ell(r.x,r.y,22,22,'#ffe28a');c.restore();}tri(r.x,r.y-16,r.x+11,r.y,r.x-11,r.y,lit?'#ffe07a':'#a9d6e0');tri(r.x-11,r.y,r.x+11,r.y,r.x,r.y+14,lit?'#e9b949':'#79b4c4');});
  return;
 }
 if(!tr.segs.length)return;
 const fw=q.skin==='flow';c.save();c.lineCap='round';c.globalAlpha=.35;for(const [x,y,x2,y2] of tr.segs)line(x,y,x2,y2,fw?'#bfe6ef':'#fff1a8',10);c.globalAlpha=.95;for(const [x,y,x2,y2] of tr.segs)line(x,y,x2,y2,fw?'#4ea3bb':'#ffd95a',fw?5:3);c.restore();
 if(s.ok){const r=q.recv[0];badge('✓ ĐÃ MỞ',r.x,r.y-26,'#d9ecd2','#3f7a48');}
};
// mảnh tinh thể: ở chỗ cũ (nhấp nhô), đang cầm (trên đầu người cầm), trong ổ (đúng: sáng; sai: nhấp nháy đỏ rồi bật ra)
function shardShape(sh,x,y,r,col){sym(sh==='cir'?'cir':sh==='tri'?'tri':'sq',x,y,r,ICE_C,col);}
OBD.shards=(q,s,front)=>{
 const t=performance.now()/1000;
 if(!front){
  q.sockets.forEach((k,j)=>{const y=k.y??ground,cx=k.x+k.w/2;let it=-1;for(let n=0;n<q.items.length;n++)if(s['h'+n]===10+j)it=n;const good=it>=0&&q.items[it].shape===k.shape,bad=it>=0&&!good;
   rr(k.x,y-7,k.w,9,4,good?'#8fc6a0':bad&&blinkOn()?'#e39a86':'#b9cdd6');rr(cx-20,y-70,40,40,9,'#e8f3f6');c.save();c.globalAlpha=it>=0?1:.35;shardShape(k.shape,cx,y-50,12,it>=0?(good?'#5fae8a':'#c9694f'):'#7f9fae');c.restore();
   if(it<0)text('Ổ '+SHAPE_NAME[k.shape].toUpperCase(),cx,y-78,10,'#476f7f','center');if(bad)badge('SAI HÌNH',cx,y-82,'#f2c1b0','#8a3b2b');});
  if(s.ok)badge('✓ GHÉP ĐỦ',(q.sockets[0].x+q.sockets[q.sockets.length-1].x+q.sockets[q.sockets.length-1].w)/2,ground-96,'#d9ecd2','#3f7a48');
  q.items.forEach((it,k)=>{if(s['h'+k]!==-1)return;const y=it.y+Math.sin(t*3+k)*3;glowItem(it.x,y,'#8fd3dc');shardShape(it.shape,it.x,y,12,'#4f9fb3');if(it.who==='bear'||it.who==='tiger')text(it.who==='bear'?'🐻':'🐯',it.x+14,y-12,10,'#526950','center');});
  return;
 }
 q.items.forEach((it,k)=>{const h=s['h'+k];if(h!==1&&h!==2)return;const p=h===1?bear:tiger;if(p.dead)return;const top=p===bear&&riding?tiger.y:p.y;shardShape(it.shape,p.x+p.w/2,top-16,10,'#4f9fb3');});
};
// quả cầu tuyết: tròn trắng, xoay theo quãng lăn; bóng dưới chân
OBD.snowball=(q,s,front)=>{
 if(front||s.ph===2)return;
 const r=q.r,cx=s.x+r,cy=s.y+r;ell(cx,s.y+2*r+1,r*.8,3,'#00000018');
 ell(cx,cy,r,r,SNOW_C);c.strokeStyle='#c9dbe3';c.lineWidth=2;c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke();
 const a=(s.x-q.x)/r;for(let k=0;k<3;k++){const b=a+k*2.1;ell(cx+Math.cos(b)*r*.5,cy+Math.sin(b)*r*.5,r*.16,r*.12,'#dce9ef');}
 ell(cx-r*.35,cy-r*.4,r*.22,r*.14,'#ffffff');
 if(!s.vx&&!s.out)text('🐻 ĐẨY',cx,s.y-10,11,'#476f7f','center');
};
// tuyết lở: báo trước (chuông + vệt bóng trên đường lăn), quả cầu lớn đang lăn, tan thành bụi tuyết
OBD.avalanche=(q,s,front)=>{
 const d=2*q.r,y=q.y;
 if(q.kind==='boulder'){   // World 2: tảng đá lăn, cùng luật với tuyết lở
  if(!front){if(s.ph===1){c.save();c.globalAlpha=.22+.12*Math.sin(performance.now()/90);rr(Math.min(q.x0,q.x1),y-6,Math.abs(q.x1-q.x0),7,3,'#2a1a2c');c.restore();}return;}
  if(s.ph===1&&blinkOn(140))badge('⚠ ĐÁ LĂN!',q.x0+(q.x1>q.x0?70:-70),y-d-30,'#f6d27b','#7a4a1c');
  if(s.ph===2){const cx=s.x+q.r,cy=y-q.r,a=(s.x-q.x0)/q.r,dn=Math.sign(q.x1-q.x0)||1;
   c.save();c.globalAlpha=.4;for(let k=1;k<4;k++)ell(cx-dn*(q.r+k*11),y-4-k*3,6+k*2,4,'#d9b48f');c.restore();
   c.save();c.translate(cx,cy);c.rotate(a);c.beginPath();for(let k=0;k<9;k++){const b=k*Math.PI*2/9,z=q.r*(k%2?.93:1.02);c.lineTo(Math.cos(b)*z,Math.sin(b)*z);}c.closePath();c.fillStyle='#8d7a86';c.fill();c.strokeStyle='#4f3f52';c.lineWidth=3;c.stroke();
   ell(-q.r*.32,-q.r*.36,q.r*.3,q.r*.18,'#ab98a2');ell(q.r*.35,q.r*.2,q.r*.17,q.r*.12,'#6f5d6c');ell(-q.r*.15,q.r*.5,q.r*.13,q.r*.09,'#6f5d6c');line(q.r*.1,-q.r*.7,q.r*.4,-q.r*.2,'#6f5d6c',2);c.restore();}
  if(s.ph===3){const e=1-s.t/.4;c.save();c.globalAlpha=1-e;for(let k=-3;k<=3;k++)ell(s.x+q.r+k*(9+e*18),y-q.r-(3-Math.abs(k))*e*14,7-e*3,6-e*3,'#8d7a86');c.restore();}
  return;
 }
 if(!front){if(s.ph===1){c.save();c.globalAlpha=.18+.12*Math.sin(performance.now()/90);rr(Math.min(q.x0,q.x1),y-6,Math.abs(q.x1-q.x0),8,4,'#5d7f8c');c.restore();}return;}
 if(s.ph===1&&blinkOn(140))badge('⚠ TUYẾT LỞ!',q.x0+(q.x1>q.x0?60:-60),y-d-30,'#f6d27b','#7a4a1c');
 if(s.ph===2){const cx=s.x+q.r,cy=y-q.r;ell(cx,cy,q.r,q.r,SNOW_C);c.strokeStyle='#b7ccd6';c.lineWidth=3;c.beginPath();c.arc(cx,cy,q.r,0,Math.PI*2);c.stroke();const a=s.x/q.r;for(let k=0;k<4;k++){const b=a+k*1.57;ell(cx+Math.cos(b)*q.r*.55,cy+Math.sin(b)*q.r*.55,q.r*.14,q.r*.1,'#d4e3ea');}
  const dn=Math.sign(q.x1-q.x0)||1;c.save();c.globalAlpha=.6;for(let k=1;k<4;k++)ell(cx-dn*(q.r+k*12),y-4-k*3,6+k*2,4,'#ffffff');c.restore();}
 if(s.ph===3){const e=1-s.t/.4;c.save();c.globalAlpha=1-e;for(let k=-3;k<=3;k++)ell(s.x+q.r+k*(10+e*16),y-q.r-Math.abs(k)*e*8,7,5,'#ffffff');c.restore();}
};
// nhũ băng: treo (mũi nhọn), rung báo trước + bóng chỗ rơi, rơi, cắm thành cột (nhũ bậc: viền xanh có vạch bậc), vỡ tan rồi mọc lại
OBD.icicle=(q,s,front)=>{
 const w=q.w,x=q.x,len=q.len;
 if(!front){
  rr(x-w/2-8,q.top-10,w+16,12,5,'#c7dbe3');
  if(s.ph===1){const ly=iceLand(q);ell(x,ly,w*.6,4,'rgba(60,90,110,.35)');}
  if(s.ph===3){iceBlock(x-w/2,s.y,w,len,4,'#a9d6e4');for(let yy=s.y+18;yy<s.y+len-6;yy+=22)line(x-w/2+4,yy,x+w/2-4,yy,'#7fb6c8',2);}
  return;
 }
 if(s.ph===0||s.ph===1||s.ph===2){const sh=s.ph===1?Math.sin(performance.now()/25)*2:0,y=s.ph===2?s.y:q.top;tri(x-w/2+sh,y,x+w/2+sh,y,x+sh,y+len,q.step?'#9fd4e6':'#dff2f8');line(x-w/4+sh,y+4,x+sh,y+len*.7,'#ffffff',2);
  if(q.step&&s.ph===0)text('BẬC',x,y+len+16,10,'#476f7f','center');if(s.ph===1&&blinkOn(120))badge('!',x,y+len+20,'#f6d27b','#7a4a1c');}
 if(s.ph===4){const e=1-s.t/.35,ly=iceLand(q);c.save();c.globalAlpha=1-e;for(let k=-2;k<=2;k++)tri(x+k*(6+e*14),ly-6-Math.abs(k)*e*10,x+k*(6+e*14)+6,ly-6,x+k*(6+e*14)-6,ly-6,'#dff2f8');c.restore();}
 if(s.ph===5){const k=1-s.t/(q.regrow??2.5);tri(x-w/2*k,q.top,x+w/2*k,q.top,x,q.top+len*k,'#dff2f8');}
};
OBD.latch=()=>{};
// ---- World 4 · Đầm lầy ngập nước: chỉ vẽ từ state (obs[] / L.mud), không đổi vật lý ----
// bể nước (tank): mặt nước ở s.lv; bè nổi (float) đi theo mặt nước; vạch MỨC CAO; báo trước khi dâng (ph 1)
OBD.tank=(q,s,front)=>{
 const now=performance.now()/1000,y=s.lv,bot=Math.max(q.low,ground);
 if(!front){
  if(q.cycle){dashLine(q.x,q.high,q.x+q.w,q.high,'#c0623b',2);text('MỨC NƯỚC DÂNG',q.x+8,q.high-6,11,'#a2553a');}
  if(q.float){const f=q.float,fx=f.x??q.x+1,fw=f.w??q.w-2;rr(fx,y-6,fw,12,5,'#9a6b43');for(let x=fx+10;x<fx+fw-6;x+=20)line(x,y-5,x,y+5,'#c39363',2);text('BÈ NỔI',fx+fw/2,y+22,10,'#eaf6f0','center');}
  if(s.blk)badge('KẸT',q.x+q.w/2,y-24,'#f2c1b0','#8a3b2b');
  return;
 }
 if(q.cycle&&s.ph===1&&blinkOn(140))badge('⚠ NƯỚC SẮP DÂNG',q.x+q.w/2,q.high-26,'#f6d27b','#7a4a1c');
 if(y>=bot-1)return;
 c.save();c.globalAlpha=.66;rr(q.x,y,q.w,bot-y+(q.low>=ground?0:70),0,'#6fb0b8');c.globalAlpha=1;
 c.strokeStyle='#e3f4ed';c.lineWidth=2.5;c.beginPath();for(let x=q.x;x<=q.x+q.w;x+=10)c.lineTo(x,y+Math.sin(x*.08+now*3)*1.8);c.stroke();c.restore();
 const up=s.lv<s.plv-1e-6,dn=s.lv>s.plv+1e-6;if(up)arrowTo(q.x+q.w/2,y-14,-Math.PI/2,'#2f6470',9);if(dn)badge('▼ ĐANG RÚT',q.x+q.w/2,y-14,'#d9eef0','#2f6470');
};
// bùn lầy: dải bùn nâu trên mặt đất, bong bóng lăn tăn (Hổ không nhảy được, Gấu đi chậm)
function drawMud(){const t=performance.now()/1000;for(const m of L.mud||[]){if(!vis(m.x,m.x+m.w))continue;rr(m.x,ground-6,m.w,24,4,'#5a4633');rr(m.x,ground-6,m.w,6,3,'#7a5f45');for(let x=m.x+18;x<m.x+m.w-20;x+=46)ell(x,ground-3,14,3,'#4a3a2b');
 for(let k=0;k<Math.floor(m.w/60);k++){const ph=(t*.5+k*.31)%1,x=m.x+24+k*60+((k*37)%20);c.save();c.globalAlpha=1-ph;ell(x,ground-4-ph*6,3+ph*3,3+ph*3,'#a3866a');c.restore();}
 if(m.w>=140)text('BÙN LẦY',m.x+m.w/2,ground+30,12,'#efe2cf','center');}}
// World 4: nền theo màn (L.bg) vẽ thêm lên đồi gốc: đầm sen, rừng ngập nước, sông, mưa, đập cổ. Chỉ trang trí, cuộn thị sai.
function drawWetBack(o1,o2){const t=performance.now()/1000,bg=L.bg;
 if(bg==='dam'){c.fillStyle='#9aa89c';c.beginPath();c.moveTo(-40,330);for(let x=-40;x<=1000;x+=80){const X=x-(o1*.6%80);c.lineTo(X,230);c.lineTo(X+60,230);c.lineTo(X+60,214);c.lineTo(X+80,214);}c.lineTo(1000,330);c.fill();for(let k=0;k<3;k++){const x=((k*380-o1*.6)%1140+1140)%1140-90;rr(x,232,26,98,4,'#b8d9dc');}}   // tường đập cổ + thác tràn
 if(bg==='forest'){for(let k=Math.floor(o2/150)-1;k<=Math.floor((o2+960)/150)+1;k++){const x=k*150-o2+((k*7919)>>>0)%60,h=120+((k*31)>>>0)%3*30;rr(x,360-h,16,h,6,'#6d7e6b');ell(x+8,360-h,46,32,'#7f9d86');for(const d of [-12,12])line(x+8,350,x+8+d*1.6,372,'#6d7e6b',4);}}   // cây đước rễ chống
 if(bg==='river'){rr(0,352,960,22,0,'#8fc3c6');c.save();c.globalAlpha=.6;for(let k=0;k<8;k++){const x=((k*137-o2*.8+t*30)%1100+1100)%1100-70;line(x,360+(k%3)*4,x+34,360+(k%3)*4,'#eaf6f4',2);}c.restore();}
 if(bg==='lotus'||bg==='river'||bg==='dam'){for(let k=Math.floor(o2/90)-1;k<=Math.floor((o2+960)/90)+1;k++){if(((k*13)>>>0)%3===0)continue;const x=k*90-o2+((k*53)>>>0)%40,y=366+((k*17)>>>0)%3*6;ell(x,y,18,6,'#6f9f78');if(bg==='lotus'&&((k*29)>>>0)%4===0){ell(x+4,y-6,5,6,'#f2b6c6');ell(x+4,y-4,3,3,'#f7d6df');}}}   // lá sen (đầm sen có hoa)
 if(bg==='rain'){c.save();c.globalAlpha=.22;c.fillStyle='#5f6f73';c.fillRect(0,0,W,H);c.restore();}
}
// World 4: mưa (W4-04) và đom đóm (rừng ngập nước, đập cổ lúc chiều) — lớp trên cùng, tắt khi giảm chuyển động
function drawWetFx(o){const t=performance.now()/1000;
 if(L.bg==='rain'){c.save();c.globalAlpha=.55;c.strokeStyle='#e6f0f4';c.lineWidth=1.5;c.beginPath();for(let k=0;k<70;k++){const x=((k*173-o*.7+t*90)%1000+1000)%1000-20,y=((k*97+t*(420+(k%4)*60))%520)-30;c.moveTo(x,y);c.lineTo(x-5,y+14);}c.stroke();c.restore();}
 if(L.bg==='forest'||L.bg==='dam'){c.save();for(let k=0;k<14;k++){const x=((k*211-o*.4+Math.sin(t*.6+k)*30)%1000+1000)%1000-20,y=200+((k*67)%160)+Math.sin(t*.9+k*2)*14;c.globalAlpha=.35+.35*Math.sin(t*2+k);ell(x,y,5,5,'#fff3a8');ell(x,y,2,2,'#fffbe0');}c.restore();}}
// hồ băng: mặt hồ lạnh trong vực (thay chữ VỰC SÂU), mảng băng trôi, hơi lạnh
function drawLakes(){const t=performance.now()/1000;for(const q of L.lakes||[]){if(!vis(q.x,q.x+q.w))continue;rr(q.x,ground+16,q.w,54,0,L.world===4?'#5f9a94':'#6fa6bd');c.save();c.globalAlpha=.5;for(let x=q.x+20;x<q.x+q.w-30;x+=70){const dx=Math.sin(t*.5+x)*6;rr(x+dx,ground+20+((x/70)%2)*8,34,6,3,'#e8f6fb');}c.restore();
 c.strokeStyle='#e9f7fc';c.lineWidth=2;c.beginPath();for(let x=q.x;x<=q.x+q.w;x+=8)c.lineTo(x,ground+16+Math.sin(x*.07+t*2)*1.5);c.stroke();
 if(q.w>=110)text(L.world===4?'NƯỚC ĐẦM SÂU':'HỒ BĂNG LẠNH',q.x+q.w/2,ground+58,12,'#eaf7fb','center');}}
// biển bản đồ: chỉ hiện nội dung khi vai được giao đứng đọc (giống bia mật mã); nếu không chỉ thấy dấu "?"
// biển báo thường (w 0): luôn đọc được, cọc gỗ, không cần đứng đài
function drawSigns(){for(const q of signList()){const y=q.y??ground,on=!q.w||clueOn(q),bx=q.bx??q.x+q.w/2,by=q.by??120,n=(q.lines||[]).length,w=150,h=34+n*20;
 if(q.w)rr(q.x,y-5,q.w,7,3,on?'#f0c96b':'#b9cdd6');else rr(bx-3,by+34+n*20,6,ground-by-34-n*20,3,'#8f7a62');
 rr(bx-w/2,by,w,h,12,on?'#fff8e2':'#e3edf1');c.strokeStyle=on?'#e0b45a':'#9fb9c4';c.lineWidth=2;c.beginPath();c.roundRect(bx-w/2,by,w,h,12);c.stroke();
 text(q.title||'BẢN ĐỒ',bx,by+20,12,'#476f7f','center');
 (q.lines||[]).forEach((l,k)=>{if(on)text(l,bx,by+42+k*20,14,'#3f5f6c','center');else text('?',bx,by+44+k*20,16,'#9fb9c4','center');});
 if(!on)text((q.who==='tiger'?'🐯':q.who==='bear'?'🐻':'')+' ĐỨNG Ở ĐÀI ĐỂ ĐỌC',bx,by+h+16,11,'#476f7f','center');}}
// tuyết rơi nhẹ (chỉ trang trí, cuộn theo thị sai); tắt khi người chơi chọn giảm chuyển động
function drawSnowfall(o){const t=performance.now()/1000,st=L.bg==='storm',n=st?80:46;c.save();c.globalAlpha=.75;for(let k=0;k<n;k++){const sp=(18+(k%5)*7)*(st?2.2:1),x=((k*173-o*.6+Math.sin(t*.7+k)*24+(st?t*120:0))%1000+1000)%1000-20,y=((k*97+t*sp)%520)-30;ell(x,y,1.6+(k%3)*.7,1.6+(k%3)*.7,'#ffffff');}c.restore();}
// Phase 6 · đa dạng môi trường World 3 (L.bg, chỉ trang trí): lake = hồ băng phẳng phản chiếu; storm = trời xám, mây mù, tuyết giật; summit = hoàng hôn trên đỉnh.
const SNOW_BG={lake:{sky:'#d8ebf3',far:'#b2cad8',near:'#9fbccd',low:'#eef6fa',sun:'#f5e3a8',sy:80},storm:{sky:'#c9d3da',far:'#9fb0bc',near:'#8ea6b5',low:'#e9eef1',sun:'#e3e6e2',sy:70},summit:{sky:'#f0d9cc',far:'#c2c7d8',near:'#a9b4c8',low:'#f5eee9',sun:'#f4bd84',sy:212}};
function drawSnowBack(o1,o2,T0){
 const V=SNOW_BG[L.bg],T=V?{...T0,...V}:T0;
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,T.sky);g.addColorStop(1,T.low||'#f3f8fb');c.fillStyle=g;c.fillRect(0,0,W,H);ell(790,T.sy||80,34,34,T.sun);
 if(L.bg==='summit'){c.save();c.globalAlpha=.25;for(let k=0;k<3;k++){c.strokeStyle=['#9fd8c8','#b7c6ec','#e6c3dd'][k];c.lineWidth=14;c.beginPath();for(let x=0;x<=960;x+=40){const y=60+k*16+Math.sin((x+o1*.5)*.008+k)*14;x?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}c.restore();}   // dải cực quang nhạt
 if(L.bg==='storm'){c.save();c.globalAlpha=.35;for(let k=0;k<4;k++){const y=90+k*55,x=((k*260-o1*.8-performance.now()/1000*(campOpts.motion?18:0))%1300+1300)%1300-300;ell(x,y,190,26,'#f4f7f9');ell(x+150,y+8,140,20,'#eef3f6');}c.restore();}   // mây mù trôi
 c.fillStyle=T.far;c.beginPath();c.moveTo(0,330);const pk=[];for(let x=-120;x<=1080;x+=150){const k=Math.floor((x+o1)/150),px=k*150-o1,hy=(L.bg==='summit'?112:150)+((k*7919)>>>0)%5*22;pk.push([px,hy]);}
 c.moveTo(-120,470);for(const [x,y] of pk){c.lineTo(x-75,y+90);c.lineTo(x,y);c.lineTo(x+75,y+90);}c.lineTo(1080,470);c.fill();
 c.fillStyle='#ffffff';for(const [x,y] of pk){c.beginPath();c.moveTo(x,y);c.lineTo(x+26,y+31);c.lineTo(x+10,y+26);c.lineTo(x-4,y+34);c.lineTo(x-26,y+31);c.closePath();c.fill();}
 c.fillStyle=T.near;c.beginPath();c.moveTo(0,380);for(let x=0;x<=960;x+=60)c.lineTo(x,350+Math.sin((x+o2)*.012)*22);c.lineTo(960,470);c.lineTo(0,470);c.fill();
 if(L.bg==='lake'){rr(-10,366,980,40,0,'#cfe6ef');c.save();c.globalAlpha=.7;for(let k=Math.floor(o2/90)-1;k<=Math.floor((o2+960)/90)+1;k++){const x=k*90-o2+((k*40503)>>>0)%40;line(x,374+(k&1)*10,x+38,374+(k&1)*10,'#ffffff',2);}c.restore();}   // hồ băng xa: mặt phẳng, vệt sáng phản chiếu
 for(let k=Math.floor(o2/210)-1;k<=Math.floor((o2+960)/210)+1;k++){const x=k*210-o2+((k*2654435761)>>>0)%90,y=352+Math.sin((x+o2)*.012)*22;tri(x-16,y+4,x+16,y+4,x,y-38,'#7f9fa8');tri(x-12,y-14,x+12,y-14,x,y-46,'#8fb0b8');tri(x-9,y-24,x+9,y-24,x,y-48,'#ffffff');}
}
// Địa hình (Terrain System): vẽ đúng polyline mà engine dùng để va chạm (mặt đất đặc từ mặt xuống đáy). Loại bề mặt báo bằng màu + hình: đất (cỏ), băng (xanh nhạt + vạch sáng), dốc đứng (đá tối + mũi tên).
function drawTerrain(){
 for(const t of L.terrain||[]){
  const q=t.pts,ice=t.kind==='ice',T=worldOf(L).theme,cv=!!T.cave;   // World 1 / Terrain Lab giữ đúng màu cũ; World hang dùng màu đất đá của World
  c.beginPath();c.moveTo(q[0][0],q[0][1]);for(const [x,y] of q)c.lineTo(x,y);c.lineTo(q[q.length-1][0],H+30);c.lineTo(q[0][0],H+30);c.closePath();
  const sn=t.kind==='snow',fw=t.kind==='flow';c.fillStyle=ice?'#9cb9bd':sn?'#e4eff4':fw?'#6fb0b8':cv||T.snow||t.kind==='bank'?T.ground:'#a78b6f';c.fill();
  for(let i=1;i<q.length;i++){
   const a=q[i-1],b=q[i],s=(b[1]-a[1])/(b[0]-a[0]),st=Math.abs(s)>(t.steep??TR.WALK);
   if(!vis(Math.min(a[0],b[0]),Math.max(a[0],b[0])))continue;   /* đoạn dốc ngoài khung: bỏ viền + mũi tên (mặt đồi vẫn tô một lần) */
   c.save();c.lineCap='round';c.lineJoin='round';
   c.strokeStyle=st?'#6f7467':ice?'#dff3f5':sn?'#ffffff':fw?'#e3f4ed':cv||T.snow||t.kind==='bank'?T.grass:'#779a69';c.lineWidth=st?10:9;c.beginPath();c.moveTo(a[0],a[1]+3);c.lineTo(b[0],b[1]+3);c.stroke();
   c.restore();
   if(ice){const n=Math.max(1,Math.round((b[0]-a[0])/46));for(let k=0;k<n;k++){const u=(k+.5)/n,x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u+16;line(x-7,y,x+3,y-2,'#ffffffaa',2);}}
   else if(st){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;text(s<0?'▲':'▼',mx+(s<0?-14:14),my,16,'#e6e8dc','center');}
   else if(Math.abs(s)>.12&&b[0]-a[0]>50){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2+22;text(s<0?'↗':'↘',mx,my,16,'#f4efdc','center');}
  }
  if(t.kind==='ice')text('BĂNG TRƠN',(q[0][0]+q[q.length-1][0])/2,q[Math.floor(q.length/2)][1]+46,12,'#2e5a63','center');
  if(t.kind==='steep')text('DỐC ĐỨNG',(q[1][0]+q[2][0])/2-34,q[1][1]-70,12,'#f1ede0','center');
  if(t.box==='slide'&&q.length>2)text('HỘP TRƯỢT',(q[1][0]+q[2][0])/2,(q[1][1]+q[2][1])/2+46,11,'#f1ede0','center');
 }
}
// Nước nông (L.water): chỉ là hình vẽ, vùng nguy hiểm do engine quyết định. Lớp sau: lòng hồ có độ sâu (chuyển màu, vệt sáng đáy, bờ đất bo tròn).
// Lớp trước (sau khi vẽ nhân vật): mặt nước trong mờ gợn sóng phủ lên chân Gấu, có vòng sóng quanh Gấu đang lội.
const WTOP=ground+4;   // mặt nước thấp hơn mép cỏ một chút: nhìn như lòng hồ trũng, không dâng quá mặt đất
function waveY(x,t){return WTOP+Math.sin(x*.045+t*2.2)*1.6+Math.sin(x*.11-t*3.1)*.9;}
function waterPath(q,t,bottom){c.beginPath();c.moveTo(q.x,bottom);c.lineTo(q.x,waveY(q.x,t));for(let x=q.x+6;x<q.x+q.w;x+=6)c.lineTo(x,waveY(x,t));c.lineTo(q.x+q.w,waveY(q.x+q.w,t));c.lineTo(q.x+q.w,bottom);c.closePath();}
// Gấu đang đứng trong nước nông: vẽ lún xuống WADE px (chỉ hình vẽ, vị trí thật trong engine không đổi), Hổ ngồi trên đầu lún theo.
// Lún tới ngực Gấu (≈ cao bằng cả con Hổ) để nhìn là biết Hổ không lội được; lún dần trong 45 px đầu tính từ mép bờ (bờ dốc), không tụt đột ngột.
const WADE=28;
function wadeDepth(p){const cx=p.x+p.w/2;let d=0;for(const q of [].concat(L.water||[]))if(cx>q.x&&cx<q.x+q.w)d=Math.max(d,Math.min(1,Math.min(cx-q.x,q.x+q.w-cx)/45));return d;}
function wadeSink(){return !bear.dead&&bear.grounded&&Math.abs(bear.y+bear.h-ground)<1?Math.round(WADE*wadeDepth(bear)):0;}
const WATER_C={top:'#a9dbe0',mid:'#7fbccb',deep:'#4f8ea2',bank:'#a78b6f',lip:'#779a69',foam:'#eef9f6'};   /* màu nước (V5 đổi theo World) */
function drawWater(front){
 const t=performance.now()/1000;
 for(const q of [].concat(L.water||[])){
  c.save();
  if(!front){
   const g=c.createLinearGradient(0,WTOP,0,H);g.addColorStop(0,WATER_C.top);g.addColorStop(.35,WATER_C.mid);g.addColorStop(1,WATER_C.deep);
   waterPath(q,t,H+30);c.fillStyle=g;c.fill();
   c.clip();
   c.globalAlpha=.18;   // vệt sáng lay động dưới nước
   for(let k=0;k<Math.ceil(q.w/70);k++){const x=q.x+20+k*70+Math.sin(t*.9+k*1.7)*10,y=ground+22+(k%3)*13;line(x,y,x+26,y+Math.sin(t+k)*3,'#ffffff',3);}
   c.restore();c.save();
   for(const [x,d] of [[q.x,1],[q.x+q.w,-1]]){   // bờ đất bo tròn hai bên
    c.fillStyle=WATER_C.bank;c.beginPath();c.moveTo(x,ground-2);c.quadraticCurveTo(x+d*10,ground+2,x+d*6,H+30);c.lineTo(x-d*4,H+30);c.lineTo(x-d*4,ground-2);c.fill();
    rr(x-7,ground-3,14,8,4,WATER_C.lip);
   }
  }else{
   const g=c.createLinearGradient(0,WTOP,0,H);g.addColorStop(0,WATER_C.top);g.addColorStop(.35,WATER_C.mid);g.addColorStop(1,WATER_C.deep);
   c.globalAlpha=.78;waterPath(q,t,H+30);c.fillStyle=g;c.fill();c.globalAlpha=1;   // phủ lên phần thân Gấu dưới nước (vẫn thấy mờ mờ)
   c.strokeStyle=WATER_C.foam;c.lineWidth=2.5;c.lineCap='round';c.beginPath();
   for(let x=q.x+4;x<=q.x+q.w-4;x+=5)x===q.x+4?c.moveTo(x,waveY(x,t)):c.lineTo(x,waveY(x,t));c.stroke();
   for(let k=0;k<Math.floor(q.w/90);k++){const ph=(t*.6+k*.37)%1;if(ph<.5){c.globalAlpha=Math.sin(ph*Math.PI*2)*.9;const x=q.x+45+k*90+((k*53)%30);text('✦',x,WTOP+6,9,'#ffffff','center');}}
   c.globalAlpha=1;
   const cx=bear.x+bear.w/2;
   if(wadeSink()>0&&cx>q.x&&cx<q.x+q.w){const r=(t*1.3)%1;c.globalAlpha=.7*(1-r);c.strokeStyle='#f4fbf8';c.lineWidth=2;c.beginPath();c.ellipse(cx,WTOP+1,bear.w*.5+r*22,3+r*3,0,0,Math.PI*2);c.stroke();}
  }
  c.restore();
 }
}
function drawObstacles(front){obCfg().forEach((q,i)=>{const s=obs[i],f=OBD[q.type];if(!s||!f)return;const sp=obSpan(q);if(sp&&!vis(sp[0],sp[1]))return;f(q,s,front);});}
// Bảng màu cảnh theo World của màn (levels.worlds[n].theme). Tutorial, Lab và màn không có `world` dùng World 1 (màu cũ).
function worldOf(l){return (levels.worlds||[]).find(w=>w.n===(l&&l.world||1))||{theme:{}};}
// ---- Vật phẩm (Gameplay v2): chỉ vẽ từ L.items + sổ `ledger` (Online: snapshot của server). Nhặt hay không là do engine quyết định, phần vẽ không cộng điểm. ----
const ITEM_COL={berry:['#d9604f','#6f9b5f'],coin:['#e9b949','#c98f2a'],honey:['#e6a23c','#b77a2a'],crystal:['#8fd3dc','#5aa7b6'],chest:['#b98a5a','#8d6640'],piece:['#e0b864','#a8823c'],flake:['#bfe6f2','#5fa6c0'],flakeBig:['#d6f0f8','#3f8fb0'],lotus:['#f2a7bd','#6f9f78']};
function drawItem(it,t){
 const [a,b]=ITEM_COL[it.kind]||ITEM_COL.coin,bob=Math.sin(t*3+it.x*.05)*3,x=it.x,y=it.y+(it.kind==='chest'?0:bob);
 if(it.kind!=='chest')glowItem(x,y,a);
 if(it.kind==='berry'){ell(x,y+2,10,10,a);ell(x-3,y-1,3,3,'#f3a093');line(x,y-8,x+4,y-14,b,3);ell(x+6,y-13,5,3,b);}
 else if(it.kind==='coin'){ell(x,y,11,11,a);ell(x,y,7,7,b);text('✦',x,y+5,12,'#fff6d6','center');}
 else if(it.kind==='honey'){rr(x-10,y-8,20,20,6,a);rr(x-11,y-12,22,6,3,b);text('MẬT',x,y+7,8,'#fff3dc','center');}
 else if(it.kind==='crystal'){tri(x,y-15,x+10,y,x-10,y,a);tri(x-10,y,x+10,y,x,y+13,b);line(x-3,y-8,x-6,y-1,'#e8fbff',2);}
 else if(it.kind==='flake'||it.kind==='flakeBig'){const r=it.kind==='flake'?10:14;ell(x,y,r+2,r+2,'#f2fbfe');flakeIcon(x,y,r,b);}
 else if(it.kind==='lotus'){ell(x,y+7,14,5,b);for(const [dx,dy,r] of [[-7,1,.6],[7,1,-.6],[0,-3,0]]){c.save();c.translate(x+dx,y+dy);c.rotate(r);c.fillStyle=a;c.beginPath();c.ellipse(0,0,5,10,0,0,Math.PI*2);c.fill();c.restore();}ell(x,y+2,4,3,'#f7e08a');}
 else if(it.kind==='piece'){rr(x-12,y-12,24,24,5,a);ell(x+12,y,5,5,a);ell(x,y-12,5,5,a);text('?',x,y+6,15,'#fff7e2','center');}
 else if(it.kind==='chest'){const r=itemRect(it);rr(r.x,r.y+8,r.w,r.h-8,6,a);rr(r.x-2,r.y,r.w+4,14,6,b);rr(x-5,r.y+10,10,10,2,'#f0d27a');badge('GẤU + HỔ',x,r.y-8,'#fffaf0','#8d6640');return;}
 if(it.who==='bear'||it.who==='tiger')text(it.who==='bear'?'🐻':'🐯',x+12,y-12,11,'#526950','center');
}
function glowItem(x,y,col){c.save();c.globalAlpha=.18;ell(x,y,18,18,col);c.restore();}
function drawItems(){const t=performance.now()/1000;(L.items||[]).forEach(it=>{if(!ledger.got[it.id]&&vis(it.x-80,it.x+80))drawItem(it,t);});}
// Chữ "+điểm" bay lên khi có vật phẩm mới trong sổ (so với khung trước). Đổi màn, hoặc sổ mất vật phẩm đã thấy (chơi lại = lượt mới) thì bắt đầu lại.
let itemFx=[],seenGot={},seenIdx=-1;
function updateItemFx(){
 if(seenIdx!==index||Object.keys(seenGot).some(k=>!ledger.got[k])){seenIdx=index;seenGot={...ledger.got};itemFx=[];return;}
 for(const it of L.items||[]){const who=ledger.got[it.id];if(who&&!seenGot[it.id]){seenGot[it.id]=who;itemFx.push({x:it.x,y:it.y-10,s:itemScore(it)?'+'+itemScore(it)+(who==='team'?' đội':''):'Đường bí mật!',col:who==='bear'?'#986b49':who==='tiger'?'#c98a2c':'#4c7255',t:performance.now()});}}
 itemFx=itemFx.filter(f=>performance.now()-f.t<900);
}
function drawItemFx(){for(const f of itemFx){const e=(performance.now()-f.t)/900;c.save();c.globalAlpha=1-e;text(f.s,f.x,f.y-e*36,16,f.col,'center');c.restore();}}
// Có hệ thống điểm trong màn này không (vật phẩm, puzzle, mini game, thưởng đội): màn cũ không hiện dòng điểm.
function scoredLevel(){return scored();}
function sharedTotal(g,team=g.team){return g.bear+g.tiger+team;}   // điểm hiện cho người chơi: MỘT tổng chung; sổ của engine vẫn ghi riêng từng phần
// ---- Puzzle (Gameplay v2 · M3): chỉ vẽ từ trạng thái engine `pz` (server ở Online), không quyết định gì ----
const SYM_COL={tri:'#d9825b',cir:'#5e9bc4',sq:'#7caa6c',sun:'#e3a93f',gem:'#5fa8bf',moon:'#8f83c4',flower:'#d97f9f'};
const STONE='#f6efdc',STONE_D='#d8ccb0';
function sym(n,x,y,r,bg=STONE,col){col=col||SYM_COL[n]||'#6a7f5f';c.fillStyle=col;c.beginPath();
 if(n==='tri'){c.moveTo(x,y-r);c.lineTo(x+r*.95,y+r*.78);c.lineTo(x-r*.95,y+r*.78);c.closePath();c.fill();}
 else if(n==='cir'){c.arc(x,y,r*.85,0,Math.PI*2);c.fill();}
 else if(n==='sq'){c.roundRect(x-r*.78,y-r*.78,r*1.56,r*1.56,2);c.fill();}
 else if(n==='gem'){c.moveTo(x,y-r);c.lineTo(x+r*.75,y);c.lineTo(x,y+r);c.lineTo(x-r*.75,y);c.closePath();c.fill();}
 else if(n==='sun'){c.arc(x,y,r*.48,0,Math.PI*2);c.fill();for(let k=0;k<8;k++){const a=k*Math.PI/4;line(x+Math.cos(a)*r*.68,y+Math.sin(a)*r*.68,x+Math.cos(a)*r,y+Math.sin(a)*r,col,Math.max(2,r*.17));}}
 else if(n==='moon'){c.arc(x,y,r*.85,0,Math.PI*2);c.fill();ell(x+r*.42,y-r*.22,r*.66,r*.66,bg);}
 else if(n==='flower'){for(let k=0;k<5;k++){const a=k*Math.PI*2/5-Math.PI/2;ell(x+Math.cos(a)*r*.5,y+Math.sin(a)*r*.5,r*.38,r*.38,col);}ell(x,y,r*.3,r*.3,'#f3d27a');}
 else text('?',x,y+r*.4,r*1.4,col,'center');}
function pzPos(q){const cx=q.pads?(q.pads[0].x+q.pads[q.pads.length-1].x+q.pads[q.pads.length-1].w)/2:480;return q.board||{x:cx,y:150};}
function slots(q,s,x,y,showAll){const n=q.seq.length,w=n*44+20,bad=s.err>0;
 rr(x-w/2,y-30,w,60,12,s.ok?'#d9ecd2':bad&&blinkOn(120)?'#f2d0c4':STONE);c.strokeStyle=s.ok?'#79ad79':STONE_D;c.lineWidth=2;c.beginPath();c.roundRect(x-w/2,y-30,w,60,12);c.stroke();
 for(let j=0;j<n;j++){const sx=x-w/2+32+j*44,d=showAll?q.seq[j]:(s.in[j]!==undefined?q.pads[+s.in[j]].sym:null);if(d)sym(d,sx,y,14,s.ok?'#d9ecd2':STONE);else ell(sx,y,6,6,STONE_D);}}
function clueDark(cl){return !!cl.on&&!cond(cl.on);}
function memLit(q,s,j){if(!q.glow)return true;const T=q.time??4;return T-s.t>=j*T*.6/q.seq.length;}   // glow: pha lê sáng lần lượt theo thứ tự, sáng đủ sau 60% thời gian xem
function drawPuzzle(q,s){
 if(q.type==='scale'){
  const need=q.need??3,ca=q.a.x+q.a.w/2,cb=q.b.x+q.b.w/2,m=(ca+cb)/2,by=150,tilt=s.ok?0:Math.max(-.22,Math.min(.22,(s.la-s.lb)*.05)),hl=(cb-ca)/2;
  rr(m-6,by,12,ground-by,4,'#9b8a6c');tri(m,by-10,m-16,by+12,m+16,by+12,'#8a7a5e');
  const ya=by+Math.sin(tilt)*hl,yb=by-Math.sin(tilt)*hl;line(ca,ya,cb,yb,'#8a6f4f',7);ell(m,by,6,6,'#6f5a40');
  for(const [q2,v,yy] of [[q.a,s.la,ya],[q.b,s.lb,yb]]){const cx=q2.x+q2.w/2,y=q2.y??ground,good=v===need;
   line(cx-18,yy,cx-26,yy+28,'#8a6f4f',2);line(cx+18,yy,cx+26,yy+28,'#8a6f4f',2);rr(cx-34,yy+26,68,10,5,'#b9a37c');
   badge(v+' / '+need,cx,yy+58,good||s.ok?'#d9ecd2':STONE,good||s.ok?'#3f7a48':'#6a5a40');
   rr(q2.x,y-8,q2.w,10,4,s.ok?'#8fbf8a':good?'#cfe0a8':'#c9b58c');for(let x=q2.x+14;x<q2.x+q2.w-6;x+=22)line(x,y-6,x,y,'#a48f68',1.5);
   if(q2.base){const sx=cx-15,sy=yy-2;rr(sx,sy,30,28,9,'#8f97a0');rr(sx+4,sy+3,12,7,4,'#a9b1b9');text(String(q2.base),cx,sy+21,14,'#f4f1ea','center');}}   // đá đặt sẵn: vẽ trên đĩa cân treo (không bị hộp/nhân vật che)
  const base=q.a.base||q.b.base;text(s.ok?'✓ CÂN BẰNG':'🐻 3 · 🐯 1 · HỘP 2'+(base?' · ĐÁ GHI SỐ':''),m,by-22,13,s.ok?'#3f7a48':'#5f5440','center');
  if(!s.ok&&s.t>0){c.save();c.strokeStyle='#79ad79';c.lineWidth=4;c.beginPath();c.arc(m,by,13,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,s.t/(q.hold??.5)));c.stroke();c.restore();}
  return;}
 const roleIcon=r=>r==='bear'?'🐻':r==='tiger'?'🐯':'🐻🐯';
 (q.pads||[]).forEach((p,k)=>{const y=p.y??ground,cx=p.x+p.w/2,on=s.pb===k||s.pt===k;
  line(cx,y-8,cx,y-34,'#a48f68',3);rr(cx-18,y-70,36,36,9,STONE);c.strokeStyle=STONE_D;c.lineWidth=2;c.beginPath();c.roundRect(cx-18,y-70,36,36,9);c.stroke();if(q.hide&&!s.ok)text('?',cx,y-44,20,'#6a5a40','center');else sym(p.sym,cx,y-52,12);
  rr(p.x,y-7,p.w,9,4,s.ok?'#8fbf8a':on?'#f0c96b':'#c9b58c');});
 const P=pzPos(q);
 if(q.type==='code'){
  (q.clues||(q.clue?[q.clue]:[])).forEach((cl,j)=>{   // nhiều bia: mỗi bia chỉ hiện vài vị trí (nums, đánh số từ 1) và sáng theo bit j của s.lit
   const cx=cl.x+cl.w/2,fy=cl.y??ground,lit=s.ok||(q.clues?(s.lit>>j)&1:s.lit),nums=cl.nums||q.seq.map((_,n)=>n+1),by=cl.by??Math.min(130,fy-118);
   rr(cl.x,fy-5,cl.w,7,3,lit?'#f0c96b':'#c9b58c');line(cx,fy-6,cx,by+60,'#9b8a6c',5);
   const w=nums.length*44+20;rr(cx-w/2,by,w,60,12,lit?'#fff6d8':'#e4dccb');if(lit){c.save();c.globalAlpha=.25;ell(cx,by+30,w*.65,45,'#ffd86b');c.restore();}
   nums.forEach((n,k)=>{const sx=cx-w/2+32+k*44;if(lit)sym(q.seq[n-1],sx,by+26,13,'#fff6d8');else text('?',sx,by+34,22,'#b3a88f','center');if(q.clues)text(String(n),sx,by+55,10,'#8a7b5c','center');});
   text(clueDark(cl)&&!s.ok?'💡 BIA CHƯA SÁNG':q.clues?(lit?'BIA '+(j+1)+' · VỊ TRÍ '+nums.join(', '):roleIcon(cl.who||'any')+' ĐỌC BIA '+(j+1)):lit?'BẢNG MÃ':roleIcon(cl.who)+' ĐỨNG ĐÂY ĐỂ ĐỌC MÃ',...(fy<ground-1?[cx+w/2+8,by+34,12,'#5f5440','left']:[cx,by-12,12,'#5f5440','center']));});   // bia trên gờ cao: nhãn bên phải bảng (phía trên là HUD)
  slots(q,s,P.x,P.y,false);text(s.ok?'✓ ĐÃ MỞ':s.err>0?(q.hide?'CHƯA ĐÚNG · THỬ GỐC KHÁC':'SAI MÃ · NHẬP LẠI'):q.hide?'CÔNG TẮC BÍ ẨN':roleIcon(q.input||'any')+' NHẬP MẬT MÃ',P.x,P.y-40,12,s.err>0?'#b4553c':'#5f5440','center');
 }else if(q.type==='memory'){
  const sh=q.show,cx=sh.x+sh.w/2,y=sh.y??ground,show=s.t>0;
  rr(sh.x,y-7,sh.w,9,4,show?'#f0c96b':'#c9b58c');text('XEM',cx,y+26,13,'#fff5de','center');
  const w=q.seq.length*44+20;rr(cx-w/2,130,w,60,12,show?'#fff6d8':'#e4dccb');
  for(let j=0;j<q.seq.length;j++){const sx=cx-w/2+32+j*44;if(show&&memLit(q,s,j))sym(q.seq[j],sx,160,14,'#fff6d8');else text('?',sx,168,22,'#b3a88f','center');}
  if(show)rr(cx-w/2+10,196,(w-20)*s.t/(q.time??4),5,3,'#e3a93f');
  text(show?'NHỚ THỨ TỰ NÀY!':'BƯỚC LÊN ĐÁ "XEM" ĐỂ XEM LẠI',cx,118,12,'#5f5440','center');
  slots(q,s,P.x,P.y,false);text(s.ok?'✓ ĐÃ MỞ':s.err>0?'SAI THỨ TỰ · NHẬP LẠI':'NHẬP THEO TRÍ NHỚ',P.x,P.y-40,12,s.err>0?'#b4553c':'#5f5440','center');
 }}
// ---- Mini game Coin Rush (Gameplay v2 · M4): chỉ vẽ từ trạng thái engine `mn` + sổ điểm ----
function ring(x,y,r,f,col){c.save();c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,Math.min(1,f)));c.stroke();c.restore();}
const MINI_HELP={coin:'Coin Rush: nhặt xu màu của mình. Cả hai đứng ô THOÁT 1 giây để bỏ ván (không tính điểm).',memory:'Đấu trí ghi nhớ: nhớ chuỗi, rồi nhảy lên bục đúng thứ tự. Xuống đất giữa hai bục; nhập đủ là chốt.',survival:'Trụ vững: làn có dấu ! sắp có đá rơi, né sang làn khác. Trúng đá thì ra ghế chờ.',
downhill:'Ice Race đổ dốc: trượt xuống tới cờ, về đích 2 lượt. Dốc trơn có quán tính, nhảy qua rào. Vùng vàng tăng tốc, tuyết dày làm chậm: chọn đi dưới hay lên bục tắt. Cả hai đứng ô THOÁT 1 giây để bỏ ván.',
 race:'Ice Race: chạy tới cờ cuối làn rồi quay về vạch xuất phát, nhảy qua rào thấp. Cùng tốc độ. Cả hai đứng ô THOÁT 1 giây để bỏ ván.',floor:'Ice Floor: ô băng nhấp nháy đỏ sắp vỡ, nhảy sang ô khác. Rơi xuống thì ra ghế chờ. Trụ lâu hơn thắng.',
 raft:'Raft Race: theo dòng nước xuôi tới cờ, về đích 2 lượt. Nước chảy có quán tính, nhảy qua khúc gỗ. Vùng nước xiết nhanh, nước đọng chậm. Cả hai đứng ô THOÁT 1 giây để bỏ ván.',lotusRush:'Lotus Rush: nhặt hoa sen màu của mình. Cả hai đứng ô THOÁT 1 giây để bỏ ván.',flood:'Flood Survival: làn có dấu ! sắp có sóng nước tràn, né sang làn khác. Trúng sóng thì ra ghế chờ.',
 avalanche:'Avalanche Survival: làn có dấu ! sắp có tuyết lở, né sang làn khác. Trúng tuyết thì ra ghế chờ.',flake:'Snowflake Rush: nhặt bông tuyết màu của mình, bông lớn hiếm được nhiều điểm hơn. Cả hai đứng ô THOÁT 1 giây để bỏ ván.'};
const MINI_T={coin:'🪙 COIN RUSH',memory:'🧠 ĐẤU TRÍ GHI NHỚ',survival:'🪨 TRỤ VỮNG',race:'⛸ ICE RACE',downhill:'⛸ ICE RACE · ĐỔ DỐC',floor:'🧊 ICE FLOOR',avalanche:'❄ AVALANCHE SURVIVAL',flake:'❄ SNOWFLAKE RUSH',raft:'🛶 RAFT RACE',lotusRush:'🪷 LOTUS RUSH',flood:'🌊 FLOOD SURVIVAL'};
function miniKey(m){return m.skin==='raft'?'raft':m.skin==='lotus'?'lotusRush':m.skin==='flood'?'flood':m.skin==='snow'?'avalanche':m.skin==='flake'?'flake':m.course==='downhill'?'downhill':m.type||'coin';}   // tên / hướng dẫn theo biến thể World 3 (luật vẫn theo type)
function miniHelp(){return MINI_HELP[miniKey(miniCfg())];}
function drawMini(){if(!L.mini||!mn)return;miniAll().forEach((m,j)=>drawMiniOne(m,j));}
function drawMiniOne(m,j){
 const t=performance.now()/1000,done=ledger.minis&&ledger.minis[L.mini.id],cx=m.x+m.w/2,K=m.type||'coin',KT=miniKey(m),act=miniCfg()===m,other=done&&L.mini.alts&&done.v!==j;
 // biển vào (đường chính)
 rr(m.x,ground-6,m.w,8,4,done?'#b9c5b1':'#f0c96b');line(cx,ground-6,cx,236,'#9b8a6c',5);
 rr(cx-112,150,224,86,14,'#fff4d6');c.strokeStyle='#e0b45a';c.lineWidth=3;c.beginPath();c.roundRect(cx-112,150,224,86,14);c.stroke();
 text(MINI_T[KT],cx,178,17,'#9a6a1f','center');
 if(other){text('✓ Đã chơi ván bên cạnh',cx,202,13,'#4f7a52','center');text('Thưởng chỉ một lần mỗi khu',cx,222,12,'#6a5a40','center');}
 else if(done){text('✓ Đã chơi ván này',cx,202,13,'#4f7a52','center');text(K==='coin'?'🐻 '+done.b+' · 🐯 '+done.t+(KT==='flake'?' bông':' xu'):K==='memory'?'🐻 '+(done.b?'đúng':'sai')+' · 🐯 '+(done.t?'đúng':'sai'):K==='race'?'🐻 '+done.b+' chặng · 🐯 '+done.t+' chặng':'🐻 '+done.b+' giây · 🐯 '+done.t+' giây',cx,222,13,'#6a5a40','center');}
 else{text((m.time??30)+' giây · không bắt buộc',cx,202,12,'#6a5a40','center');text(L.mini.alts?'Chọn một trong hai ván':'Cả hai đứng ở đây để vào',cx,222,12,'#6a5a40','center');}
 if(act&&mn.ph==='ready')ring(cx,128,14,1-mn.t/1,'#e3a93f');
 // đấu trường
 const A=m.arena;
 text('ĐẤU TRƯỜNG '+MINI_T[KT].replace(/^\S+ /,''),A+480,120,16,'#9a6a1f','center');
 if(K==='memory'){const show=act&&mn.ph==='count',n=m.seq.length,w=n*44+20;rr(A+480-w/2,140,w,56,12,show?'#fff6d8':'#e4dccb');
  for(let j=0;j<n;j++){const sx=A+480-w/2+32+j*44;if(show)sym(m.seq[j],sx,168,13,'#fff6d8');else text('?',sx,176,20,'#b3a88f','center');}
  for(const [pads,r] of [[m.padsB,'b'],[m.padsT,'t']])pads.forEach((p,k)=>{const px=A+p.x+p.w/2,y=p.y??ground,on=act&&mn['q'+r]===k;sym(p.sym,px,y-30,11);if(on)rr(A+p.x,y-4,p.w,4,2,'#f0c96b');});
  text('🐻 Gấu nhập bên trái',A+240,230,12,'#8a6544','center');text('🐯 Hổ nhập bên phải',A+720,230,12,'#b77a2a','center');}
 if(K==='survival'){const run=act&&mn.wp!==undefined,lanes=m.waves[(run?mn.wv:0)%m.waves.length],f=run&&mn.wp===2?1-mn.wt/(m.fall??.45):0,snow=m.skin==='snow';
  for(const side of [m.lanesB,m.lanesT])side.forEach(([x,w],n)=>{const on=run&&lanes.includes(n);rr(A+x+3,ground-3,w-6,4,2,on&&mn.wp?'#d9876a':'#c9b58c');
   if(on&&mn.wp===1&&blinkOn(150))text('!',A+x+w/2,150,22,'#c0623b','center');if(on&&mn.wp===2){const y=60+f*(ground-90);if(m.skin==='flood'){rr(A+x+4,y-14,w-8,28,12,'#7fbccb');line(A+x+8,y-10,A+x+w-8,y-10,'#eef9f6',3);}else if(snow){ell(A+x+w/2,y,17,17,SNOW_C);c.strokeStyle='#b7ccd6';c.lineWidth=2;c.beginPath();c.arc(A+x+w/2,y,17,0,Math.PI*2);c.stroke();}else ell(A+x+w/2,y,16,14,'#90998a');}});
  text('GHẾ CHỜ',A+m.bench[0]+30,ground-20,11,'#6a5a40','center');text('GHẾ CHỜ',A+m.bench[1]+30,ground-20,11,'#6a5a40','center');}
 if(K==='race'){for(const [x0,who] of [[20,'🐻'],[510,'🐯']]){const fx=A+x0+415,sx=A+x0+35,lx=A+x0-20;
   for(const z of m.zones||[]){const zx=lx+z.x,zy=(trAt(zx+z.w/2)||{y:ground}).y,up=z.k>1;   // vùng tăng tốc (mũi tên vàng) / tuyết dày (gò trắng): vẽ theo mặt dốc
    if(up){rr(zx,zy-6,z.w,6,3,'rgba(255,207,92,.85)');for(let x=zx+8;x<zx+z.w-8;x+=22){c.fillStyle='#f2a93b';c.beginPath();c.moveTo(x,zy-20);c.lineTo(x+12,zy-14);c.lineTo(x,zy-8);c.fill();}text(m.skin==='raft'?'NƯỚC XIẾT':'TĂNG TỐC',zx+z.w/2,zy-26,10,'#a5661c','center');}
    else{for(let x=zx;x<zx+z.w;x+=16)ell(x+8,zy-3,11,7,m.skin==='raft'?'#7f9f86':'#ffffff');text(m.skin==='raft'?'NƯỚC ĐỌNG':'TUYẾT DÀY',zx+z.w/2,zy-16,10,'#6a7f93','center');}}
   line(fx,ground-4,fx,ground-90,'#8e775e',3);c.fillStyle='#e05a4f';c.beginPath();c.moveTo(fx,ground-90);c.lineTo(fx+26,ground-82);c.lineTo(fx,ground-72);c.fill();text('CỜ',fx,ground-98,11,'#6a5a40','center');
   const sy=(trAt(sx)||{y:ground}).y;for(let k=0;k<6;k++)rr(sx-3,sy-4,6,4,1,k%2?'#333':'#fff');dashLine(sx,sy-2,sx,sy-60,'#6a5a40',2);text('XUẤT PHÁT',sx,sy-66,10,'#6a5a40','center');
   const n=act?mn[x0<500?'sb':'st']:0,L2=(m.oneway?1:2)*(m.laps||2);if(act&&(mn.ph==='run'||mn.ph==='count'))text(who+' '+Math.min(n,L2)+'/'+L2+(n<L2?(m.oneway||n%2===0?' → tới cờ':' ← về vạch'):' ✓'),A+x0+225,200,14,'#4c6a4e','center');}
}
 if(K==='floor'){const el=act&&mn.ph==='run'?(m.time??30)-mn.t:-1,warn=m.warn??1.2;
  for(let k=0;k<5;k++)for(const o of [120,490]){const x=A+o+70*k,gone=el>=0&&floorGone(m,k),soon=el>=0&&!gone&&m.sched.some(([q,a])=>q===k&&el+1e-9>=a-warn&&el<a);
   if(gone)continue;rr(x+2,ground,66,12,3,soon&&blinkOn(120)?'#e39a86':'#cfe9f2');line(x+8,ground+4,x+20,ground+3,'#ffffff',2);if(soon)text('!',x+35,ground-12,16,'#c0623b','center');}
  text('GHẾ CHỜ',A+m.bench[0]+30,ground-20,11,'#6a5a40','center');text('GHẾ CHỜ',A+m.bench[1]+30,ground-20,11,'#6a5a40','center');}
 const ex=m.exit?[[m.exit.x,m.exit.w]]:m.exits||[];
 for(const [x,w] of ex){const X0=A+x;rr(X0,ground-6,w,8,4,'#d9a08a');text('THOÁT',X0+w/2,ground-16,12,'#8a4f3c','center');if(ex.length===1)text('cả hai đứng 1 giây',X0+w/2,ground+24,11,'#fff5de','center');if(act&&mn.ph==='run'&&mn.hold>0)ring(X0+w/2,ground-44,12,mn.hold/1,'#c46a4f');}
 if(ex.length>1)text('THOÁT: mỗi người đứng ô của mình 1 giây',A+480,ground+24,11,'#fff5de','center');
 if(act&&mn.ph==='run'&&K==='coin'){const el=(m.time??30)-mn.t;m.coins.forEach((q,i)=>{if(mn.got[i]==='.'&&el+1e-9>=(q[2]||0))drawItem({kind:m.skin==='flake'?(q[4]>1?'flakeBig':'flake'):m.skin==='lotus'?'lotus':'coin',x:A+q[0],y:q[1],who:q[3]},t);});}
}
function drawMiniHud(){
 if(!mn||!(mn.ph==='count'||mn.ph==='run'||mn.ph==='end'))return;
 const solo=soloRun,m=miniCfg(),K=m.type||'coin',KT=miniKey(m);rr(330,10,300,62,16,'#fffaf0ee');text(MINI_T[KT],480,32,14,'#9a6a1f','center');
 const sec=Math.ceil(mn.t-1e-9),unit=K==='survival'||K==='floor'?'s':K==='memory'?'/'+m.seq.length:K==='race'?'/'+(m.oneway?1:2)*(m.laps||2):'';
 if(mn.ph==='run'){text('⏱ '+sec+'s',480,58,20,sec<=5?'#c4553c':'#4c6a4e','center');text('🐻 '+mn.sb+unit,370,58,20,'#8a6544','center');text('🐯 '+mn.st+unit,590,58,20,'#b77a2a','center');}
 else if(mn.ph==='count'){if(K==='memory')text('Nhớ chuỗi ký hiệu! '+sec+'s',480,58,16,'#4c6a4e','center');else{text('Sẵn sàng…',480,58,16,'#4c6a4e','center');c.save();c.globalAlpha=.9;text(String(sec),480,250,96,'#e3a93f','center');c.restore();}}
 else if(K!=='coin'){const d=(ledger.minis&&ledger.minis[L.mini.id])||{b:0,t:0};let msg,sub;
  if(K==='memory'){msg=solo?'Thử thách một mình: '+(d.b+d.t)+'/2 đúng':d.b===d.t?(d.b?'Cả hai nhớ đúng!':'Cả hai nhầm rồi!'):(d.b?'🐻 Gấu':'🐯 Hổ')+' thắng Đấu trí!';sub='🐻 '+(d.b?'đúng (+'+(m.pts??50)+')':'sai')+'   ·   🐯 '+(d.t?'đúng (+'+(m.pts??50)+')':'sai');}
  else if(K==='race'){const L2=(m.oneway?1:2)*(m.laps||2),fin=(x)=>x>=0,pb=d.b*(m.pts??10)+(fin(d.fb)?(m.fin??20):0),pt=d.t*(m.pts??10)+(fin(d.ft)?(m.fin??20):0);
   msg=solo?'Thử thách một mình: '+(d.b+d.t)+' chặng':fin(d.fb)&&fin(d.ft)&&Math.abs(d.fb-d.ft)<1e-9?'Hòa! Cùng về đích':fin(d.fb)!==fin(d.ft)?(fin(d.fb)?'🐻 Gấu':'🐯 Hổ')+' về đích trước!':fin(d.fb)?(d.fb<d.ft?'🐻 Gấu':'🐯 Hổ')+' về đích trước!':d.b===d.t?'Hòa! Cùng '+d.b+'/'+L2+' chặng':(d.b>d.t?'🐻 Gấu':'🐯 Hổ')+' đi xa hơn!';
   sub='🐻 '+d.b+'/'+L2+' (+'+pb+')   ·   🐯 '+d.t+'/'+L2+' (+'+pt+')';}
  else{msg=solo?'Thử thách một mình: '+(d.b+d.t)+' giây':d.sb===d.st?'Hòa! Cùng trụ '+d.b+' giây':(d.sb>d.st?'🐻 Gấu':'🐯 Hổ')+' trụ lâu hơn!';sub='🐻 '+d.b+' giây (+'+d.b*(m.pts??5)+')   ·   🐯 '+d.t+' giây (+'+d.t*(m.pts??5)+')';}
  text('Hết lượt!',480,58,16,'#4c6a4e','center');rr(250,190,460,96,20,'#fffaf0');text(msg,480,232,24,'#4c7255','center');text(sub,480,264,15,'#6a8068','center');}
 else{const b=mn.sb,ti=mn.st,u=KT==='flake'?' điểm bông':' xu',nm=KT==='flake'?'Snowflake Rush':'Coin Rush',msg=solo?'Thử thách một mình: '+(b+ti)+u:b===ti?'Hòa! Cả hai '+b+u:(b>ti?'🐻 Gấu':'🐯 Hổ')+' thắng '+nm+'!';
  text('Hết giờ!',480,58,16,'#4c6a4e','center');rr(250,190,460,96,20,'#fffaf0');text(msg,480,232,24,'#4c7255','center');text('🐻 '+b+u+' (+'+b*(m.coin??10)+')   ·   🐯 '+ti+u+' (+'+ti*(m.coin??10)+')',480,264,15,'#6a8068','center');}
}
function drawPuzzles(){pzList().forEach((q,i)=>{if(pz[i])drawPuzzle(q,pz[i]);});}   // cấu hình biến thể của lượt (engine pzList): bia, ký hiệu, nút cùng một nguồn với điều kiện giải
// ---- Nền hang động (World có theme.cave): vách đá nhiều lớp, cột đá, khe sáng, pha lê phát sáng trên vách, trần có nhũ đá. Không có trời / mặt trời.
// Vị trí chi tiết suy ra từ chỉ số ô (không random) nên đứng yên khi camera đứng yên và cuộn theo thị sai như núi ở World khác.
const caveH=(k,m)=>((k*2654435761)>>>0)%m;
// ice: hang băng World 3 (L.cave === 'ice'): cùng bố cục, bảng màu xanh băng.
function drawCaveBack(o1,o2,ice){
 const P=ice?['#5f7f8f','#9dbfcc','#cfe3ea','#b4d0da','#a3c3cf','#93b5c2','#4f6f7e']:['#77736b','#a8a296','#c4bdae','#b3ac9f','#a19a8c','#958e80','#625d55'];
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,P[0]);g.addColorStop(.45,P[1]);g.addColorStop(1,P[2]);c.fillStyle=g;c.fillRect(0,0,W,H);
 const t=performance.now()/1000;
 c.save();for(let k=Math.floor(o1/320)-1;k<=Math.floor((o1+960)/320)+1;k++){const x=k*320-o1+caveH(k,120);c.globalAlpha=.10+.04*Math.sin(t*.6+k);c.fillStyle='#fff3cf';c.beginPath();c.moveTo(x,0);c.lineTo(x+46,0);c.lineTo(x+150,470);c.lineTo(x+40,470);c.fill();}c.restore();   // khe sáng từ trần
 c.fillStyle=P[3];c.beginPath();c.moveTo(0,470);for(let x=0;x<=960;x+=40){const k=Math.floor((x+o1)/40);c.lineTo(x,250+caveH(k,7)*14+Math.sin((x+o1)*.011)*30);}c.lineTo(960,470);c.fill();   // vách xa lởm chởm
 for(let k=Math.floor(o1/180)-1;k<=Math.floor((o1+960)/180)+1;k++){if(caveH(k,3))continue;const x=k*180-o1+caveH(k+7,90),y=170+caveH(k,5)*22,a=.5+.3*Math.sin(t*1.5+k);
  c.save();c.globalAlpha=a*.5;ell(x,y,16,16,'#c9eef0');c.restore();c.fillStyle='#9ed5d6';c.beginPath();c.moveTo(x,y-11);c.lineTo(x+6,y);c.lineTo(x,y+11);c.lineTo(x-6,y);c.fill();}   // pha lê trên vách
 c.fillStyle=P[4];for(let k=Math.floor(o2/260)-1;k<=Math.floor((o2+960)/260)+1;k++){const x=k*260-o2+caveH(k,80),w=34+caveH(k+3,4)*8,h=150+caveH(k,4)*40;   // cột / măng đá
  c.beginPath();c.moveTo(x-w,470);c.quadraticCurveTo(x-w*.4,470-h*.5,x-6,470-h);c.lineTo(x+6,470-h);c.quadraticCurveTo(x+w*.4,470-h*.5,x+w,470);c.fill();}
 c.fillStyle=P[5];c.beginPath();c.moveTo(0,470);for(let x=0;x<=960;x+=30){const k=Math.floor((x+o2)/30);c.lineTo(x,350+caveH(k,5)*6+Math.sin((x+o2)*.02)*8);}c.lineTo(960,470);c.fill();   // đá vụn gần
 c.fillStyle=P[6];c.beginPath();c.moveTo(0,0);for(let x=0;x<=960;x+=24){const k=Math.floor((x+o2)/24);c.lineTo(x,14+caveH(k,4)*4);}c.lineTo(960,0);c.fill();   // trần
 for(let k=Math.floor(o2/56)-1;k<=Math.floor((o2+960)/56)+1;k++){const x=k*56-o2+caveH(k,20),len=caveH(k+11,6)*11+14,w=8+caveH(k,3)*4;   // nhũ đá
  if(caveH(k+5,4)===0)continue;c.fillStyle=P[6];c.beginPath();c.moveTo(x-w,12);c.quadraticCurveTo(x-2,12+len*.6,x,14+len);c.quadraticCurveTo(x+2,12+len*.6,x+w,12);c.fill();}
}
function drawPlat(q,T){if(q.kind==='ice'){iceBlock(q.x,q.y,q.w,q.h,5);return;}if(q.kind==='snow'){rr(q.x,q.y+2,q.w,q.h,5,'#7f9fb0');rr(q.x,q.y,q.w,q.h,5,'#cfe0e8');rr(q.x,q.y,q.w,6,3,'#ffffff');return;}if(q.kind==='stone'){rr(q.x,q.y,q.w,q.h,5,'#9aa39a');rr(q.x,q.y,q.w,4,3,'#b9c1b6');return;}if(q.kind==='log'){rr(q.x,q.y,q.w,q.h,q.h/2,'#8f6a45');rr(q.x+3,q.y+2,q.w-6,4,2,'#b88d5f');ell(q.x+4,q.y+q.h/2,3,q.h/2-1,'#d2b083');return;}if(q.kind==='rock'){rr(q.x,q.y,q.w,q.h,8,'#8d998f');rr(q.x+4,q.y,q.w-8,5,3,'#b3beb3');ell(q.x+q.w*.3,q.y+3,6,2,'#7fb08a');return;}if(q.kind==='stump'){rr(q.x,q.y,q.w,q.h,5,'#9c7650');rr(q.x+2,q.y,q.w-4,5,3,'#d8b98a');ell(q.x+q.w/2,q.y+2,q.w*.22,1.6,'#b38c5e');return;}rr(q.x,q.y,q.w,q.h,5,T.plat||'#a88d6f');rr(q.x,q.y,q.w,6,3,T.grass||'#779a69');}
function drawWall(q,T){
  if(q.on){if(cond(q.on)){if(q.kind==='ice'||q.kind==='icewall'){iceBlock(q.x,q.y,q.w,q.h,4,q.kind==='icewall'?'#a9d6e4':ICE_C);if(q.kind==='icewall'){const y0=Math.max(q.y,ground-150);line(q.x+4,y0+20,q.x+q.w-4,y0+60,'#ffffff',2);line(q.x+q.w-4,y0+70,q.x+6,y0+110,'#ffffff',2);text('VÁCH BĂNG',q.x+q.w/2,y0-10,11,'#476f7f','center');}return;}if(q.kind==='reed'){rr(q.x,q.y,q.w,q.h,4,'#8a9c6a');for(let x=q.x+4;x<q.x+q.w-2;x+=6)line(x,q.y+q.h,x+2,q.y+4,'#b5c98a',2);text('CỔNG',q.x+q.w/2,q.y-8,11,'#4f6b3c','center');return;}if(q.kind==='sluice'){rr(q.x,q.y,q.w,q.h,3,'#7a8a86');for(let y=q.y+8;y<q.y+q.h;y+=18)rr(q.x,y,q.w,6,2,'#5d6c68');text('CỬA CỐNG',q.x+q.w/2,q.y-8,11,'#3f5450','center');return;}if(q.kind==='bar'){rr(q.x,q.y,q.w,q.h,4,'#f4efe4');for(let y=q.y+6;y<q.y+q.h;y+=22)rr(q.x,y,q.w,11,2,'#d9604f');text('CHẮN',q.x+q.w/2,q.y-8,11,'#8a4f3c','center');return;}rr(q.x,q.y,q.w,q.h,4,'#829284');for(let y=q.y+10;y<q.y+q.h;y+=16)line(q.x+4,y,q.x+q.w-4,y,'#aebbaa',2);}return;}
  if(q.kind==='hurdle'){rr(q.x,q.y,q.w,q.h,3,'#e05a4f');rr(q.x,q.y+8,q.w,6,2,'#ffffff');return;}
  if(q.kind==='log'){rr(q.x,q.y,q.w,q.h,Math.min(q.w,q.h)/2,'#8f6a45');rr(q.x+3,q.y+3,q.w-6,4,2,'#b88d5f');return;}
  if(q.kind==='bank'||q.kind==='mound'||q.kind==='stump'){rr(q.x,q.y,q.w,q.h,6,q.kind==='stump'?'#9c7650':'#7f8d70');rr(q.x,q.y,q.w,7,4,q.kind==='stump'?'#d8b98a':'#6fa9a4');return;}
  rr(q.x,q.y,q.w,q.h,6,T.cave?'#9c968a':T.snow?'#aebfc8':'#a19e86');if(q.y>0)rr(q.x,q.y,q.w,7,4,T.cave||T.snow?T.grass:'#779a69');   // World hang: khối đá không có viền cỏ xanhfor(let y=q.y+(q.y>0?32:30);y<q.y+q.h-6;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);
}
/* Graphics V5: hộp, vết nứt, biển cửa khu tách thành hàm có tên để art-v5.js thay; bản cũ vẽ y hệt trước khi tách. */
function drawCracks(T){
 (L.cracks||[]).forEach((q,i)=>{if(crkOn[i]||!vis(q.x,q.x+q.w))return;const ic=!!T.snow;rr(q.x,q.y,q.w,q.h,3,ic?'#bfe3ee':'#c9b27c');const k=ic?'#4f8ea2':'#9d8754';line(q.x+q.w*.2,q.y+2,q.x+q.w*.35,q.y+q.h-2,k,2);line(q.x+q.w*.65,q.y+2,q.x+q.w*.55,q.y+q.h-2,k,2);if(ic)text('GẤU DẬM',q.x+q.w/2,q.y-8,11,'#476f7f','center');});   // World 3: nắp băng nứt
}
function drawBoxes(){
 [boxObj,...(typeof xb!=='undefined'?xb:[])].forEach((q,j)=>{if(!q)return;const sk=j>0&&L.boxes&&L.boxes[j-1]&&L.boxes[j-1].skin;   // skin 'crystal' (World 3): khối tinh thể, cùng kích thước / vật lý với hộp
  if(sk==='crystal'){iceBlock(q.x,q.y,q.w,q.h,8,'#a9dbe8');tri(q.x+q.w/2,q.y+8,q.x+q.w-12,q.y+q.h/2,q.x+12,q.y+q.h/2,'#e6f8fd');tri(q.x+12,q.y+q.h/2,q.x+q.w-12,q.y+q.h/2,q.x+q.w/2,q.y+q.h-8,'#7fc3d6');return;}
  if(sk==='crate'){rr(q.x,q.y,q.w,q.h,4,'#a97c4f');for(const u of [.18,.82])rr(q.x,q.y+q.h*u-3,q.w,6,2,'#6f5a48');rr(q.x+q.w/2-8,q.y+q.h/2-6,16,12,3,'#e1c08f');return;}
  rr(q.x,q.y,q.w,q.h,4,'#bf976a');line(q.x+6,q.y+6,q.x+q.w-6,q.y+q.h-6,'#94704e',4);line(q.x+q.w-6,q.y+6,q.x+6,q.y+q.h-6,'#94704e',4);});
}
function drawPassSigns(){
 (L.pass||[]).forEach((x,i)=>{if(!vis(x-40,x+40))return;const hit=psHit[i];line(x,ground-58,x,ground-4,'#8e775e',3);rr(x-34,ground-74,68,20,6,hit?'#cfe5c6':'#efe5cc');text(hit?'✓ QUA KHU':'CỬA KHU →',x,ground-60,10,'#557858','center');});
}
/* Graphics V5 (art-v5.js, mặc định; ?art=legacy để tắt): các bước vẽ dưới đây là hàm có tên để bản V5 thay từng phần. Bản cũ vẽ y hệt trước khi tách. */
function drawBackdrop(o1,o2,T){
 if(T.cave||L.cave)drawCaveBack(o1,o2,L.cave==='ice');else if(T.snow)drawSnowBack(o1,o2,T);else{
 c.fillStyle=T.sky||'#e7efdf';c.fillRect(0,0,W,H);ell(790,80,38,38,T.sun||'#f7df9f');
 c.fillStyle=T.far||'#d0dfc7';c.beginPath();c.moveTo(0,315);for(let x=0;x<=960;x+=120)c.lineTo(x,200+Math.sin((x+o1)*.013)*75);c.lineTo(960,470);c.lineTo(0,470);c.fill();
 c.fillStyle=T.near||'#bcd1b1';c.beginPath();c.moveTo(0,360);for(let x=0;x<=960;x+=60)c.lineTo(x,345+Math.sin((x+o2)*.012)*25);c.lineTo(960,470);c.lineTo(0,470);c.fill();if(L.world===4)drawWetBack(o1,o2);}
}
function drawGround(T){
 if(L.floors){const fl=[...L.floors].sort((a,b)=>a.x-b.x);for(let i=0;i<fl.length-1;i++){const a=fl[i].x+fl[i].w,b=fl[i+1].x;if(b>a&&vis(a,b)){rr(a,ground,b-a,70,0,T.pit||'#5c6d65');if(b-a>=120&&!(L.lakes||[]).some(q=>q.x<b&&q.x+q.w>a))text(obCfg().some(q=>q.type==='tank'&&q.x<b&&q.x+q.w>a)?'GIẾNG NƯỚC':'VỰC SÂU',(a+b)/2,ground+54,14,'#e0e7d8','center');}}}
 for(const f of floors()){if(!vis(f.x,f.x+f.w))continue;rr(f.x,ground,f.w,70,0,T.ground||'#a78b6f');rr(f.x,ground,f.w,10,3,T.grass||'#779a69');const bl=T.blade||'#88a976',x0=NOCULL?f.x+25:f.x+25+83*Math.max(0,Math.floor((camX-CULL-f.x-25)/83)),xe=NOCULL?f.x+f.w-4:Math.min(f.x+f.w-4,camX+W+CULL);for(let x=x0;x<xe;x+=83){line(x,ground+2,x-3,ground-7,bl,2);line(x,ground+2,x+6,ground-5,bl,2)}}
}
// Vật chỉ Tutorial / Lab dùng (tách hàm để art-v5.js vẽ đè được)
function drawPit(q){if(leverOn){rr(q.x,ground,q.w,14,3,'#ba976b');for(let x=q.x+12;x<q.x+q.w;x+=24)line(x,ground+2,x,ground+12,'#8e6e4d',2);}else{rr(q.x,ground,q.w,70,0,'#5c6d65');text('VỰC SÂU',q.x+q.w/2,ground+38,14,'#e0e7d8','center');}}
function drawTunnel(q){rr(q.x,q.y,q.w,q.h,7,'#a19e86');for(let y=q.y+30;y<q.y+q.h;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);text('LỐI NHỎ',q.x+q.w/2,q.y+32,15,'#f9f5e7','center');}
function drawPlate(q){rr(q.x,ground-5,q.w,7,3,plateOn?'#70ae76':'#e3b357');text(plateOn?'ĐÃ BẬT':q.kind==='box'?'HỘP':'GẤU + HỔ',q.x+q.w/2,ground+28,12,'#fff5de','center');}
function drawGate(){if(unlocked())return;rr(L.gate,80,23,ground-80,4,'#829284');for(let y=90;y<ground;y+=16)line(L.gate+4,y,L.gate+19,y,'#aebbaa',2);}
// Pha lê phía trên cần gạt phản ánh trạng thái đã đồng bộ của màn chơi.
function drawMineLamp(q,on){
  const x=q.x+16,y=q.y-65;
  c.save();
  line(x,0,x,y-14,'#27354c',2);
  const glow=c.createRadialGradient(x,y,2,x,y,on?118:42);
  glow.addColorStop(0,on?'#fff5a9cc':'#84e2ff77');
  glow.addColorStop(1,on?'#ffd36700':'#5cdfff00');
  ell(x,y,120,120,glow);
  c.translate(x,y);
  c.scale(.72,1);
  c.rotate(Math.PI/4);
  rr(-12,-12,24,24,4,'#293c55');
  rr(-9,-9,18,18,3,on?'#ffdc72':'#72b5ce');
  rr(-7,-7,7,10,2,on?'#fffedd':'#ccf7ff');
  c.restore();
}
function drawScene(){
 updateCam();const o1=camX*.25,o2=camX*.45,T=worldOf(L).theme;
 drawBackdrop(o1,o2,T);
 c.save();c.translate(-camX,0);
 if(L.id==='W1-01'&&L.follow)drawForestSights();
 (L.levers||[]).forEach((q,i)=>{if(q.label==='BẬT ĐÈN'&&vis(q.x-110,q.x+140))drawMineLamp(q,!!lvOn[i]);});
 for(const q of L.dust||[])if(vis(q.x,q.x+q.w)){const t=performance.now()/1000;c.save();for(let k=0;k<8;k++){const u=(t*.32+k*.137)%1;c.globalAlpha=.42*(1-u);ell(q.x+q.w*((k*.618)%1)+Math.sin(t+k)*5,20+u*250,1.6+k%3,1.4+k%2,'#cdb39a');}c.restore();}   // bụi đá rơi từ trần hang: chỉ để vẽ
 for(const q of L.snow||[])if(vis(q.x,q.x+q.w)){const t=performance.now()/1000;c.save();c.fillStyle='#f4fbff';for(let k=0;k<26;k++){const u=(t*.09+k*.0385)%1;c.globalAlpha=.85*Math.sin(u*Math.PI);c.beginPath();c.arc(q.x+q.w*(((k*.618)%1+u*.25)%1)+Math.sin(t+k)*8,20+u*370,1.6+k%3*.7,0,Math.PI*2);c.fill();}c.restore();}   // W2-05: gió tuyết từ cửa hang, báo trước World 3
 for(const q of L.lamps||[])if(vis(q.x-120,q.x+120))drawMineLamp({x:q.x-16,y:q.y+65},cond(q.on));
 drawGround(T);
 drawWater(false);drawLakes();drawMud();
 if(L.pit)drawPit(L.pit);
 drawTerrain();
 for(const q of L.plat||[]){if(vis(q.x,q.x+q.w))drawPlat(q,T);}
 for(const q of L.walls||[]){if(vis(q.x,q.x+q.w))drawWall(q,T);}
 if(L.tunnel&&!leverOn)drawTunnel(L.tunnel);
 if(L.lever)drawLever(L.lever,leverOn);
 (L.levers||[]).forEach((q,i)=>{if(vis(q.x,q.x+32))drawLever(q,!!lvOn[i]);});
 if(L.plate)drawPlate(L.plate);
 (L.pads||[]).forEach((q,i)=>{if(vis(q.x,q.x+q.w))drawPad(q,i);});
 (L.slamPads||[]).forEach((q,i)=>{if(vis(q.x,q.x+q.w))drawSlamPad(q,i);});
 drawCracks(T);
 (L.bridges||[]).forEach((q,i)=>{if(vis(q.x,q.x+q.w))drawBridge(q,i);});
 drawPuzzles();drawSigns();
 drawMini();
 drawItems();
 drawObstacles(false);   // Obstacle System: bệ, ray, chông, bóng đá, sàn, cửa, quạt (sau lưng nhân vật)
 drawBoxes();
 for(const q of [].concat(L.spikes||[])){if(vis(q.x,q.x+q.w))drawSpikes(q);}
 if(L.gate)drawGate();
 cpList().forEach((cp,i)=>{if(vis(cp-60,cp+60))drawCheckpoint(cp,i,cpHit[i]);});
 drawPassSigns();
 if(L.follow&&!won)drawBounds();
 drawCampfire(L!==HERO_L);
 if(won){const or=riding;riding=false;try{for(const [p,b] of [[bear,true],[tiger,false]])if(!p.dead){const s=sitPose(p,b);charShadow(s,ground+1);animal(s,b);}}finally{riding=or;}}
 else{const sink=wadeSink();for(const p of [bear,tiger])if(!p.dead&&!(p===tiger&&riding)&&!(p===bear&&sink))dropShadow(p);
  if(!bear.dead){c.save();c.translate(0,sink);animal(bear,true);c.restore();}if(!tiger.dead){c.save();c.translate(0,riding?sink:0);animal(tiger,false);c.restore();}}
 if(!won)drawFx();
 updateItemFx();drawItemFx();
 drawWater(true);       // lớp mặt nước phủ lên chân Gấu khi lội
 drawObstacles(true);    // trước mặt nhân vật: nước (nhìn thấy phần ngập), đá đang rơi, luồng gió, cảnh báo
 if(!won&&riding)rideHeart();if(markerRole&&!won)drawMarker(markerRole);   // thắng: nhân vật trượt về chỗ ngồi bên lửa nên mũi tên ở vị trí thật sẽ bị bỏ lại
 c.restore();
 if(T.snow&&!L.cave&&campOpts.motion)drawSnowfall(camX);   // tuyết rơi nhẹ (trang trí); tắt khi giảm chuyển động
 if(L.world===4&&campOpts.motion)drawWetFx(camX);   // World 4: mưa / đom đóm
 artFront();
}
// W1-01 (mockup V6): hang đom đóm ở khu 7, thác nước ở khu 12. Chỉ trang trí, không có va chạm.
function drawForestSights(){
 const tm=campOpts.motion?performance.now()/1000:0,cave=L.cams[6]+536,fall=L.cams[11]+553;
 if(vis(cave-220,cave+220)){ell(cave,373,177,126,'#37554b');ell(cave,375,150,102,'#233f40');for(let i=0;i<19;i++)ell(cave+Math.sin(4*i)*139,311+i*4+Math.sin(tm+i)*6,2,2,'#ffe49a');}
 if(vis(fall-180,fall+180)){
  const mist=c.createLinearGradient(0,0,0,400);mist.addColorStop(0,'rgba(202,241,245,0)');mist.addColorStop(.36,'rgba(158,218,226,.72)');mist.addColorStop(1,'rgba(185,242,240,.9)');
  c.fillStyle=mist;c.fillRect(fall-104,0,208,400);
  for(let i=0;i<21;i++){const x=fall+i*10-100,y=(tm*(175+i*6)+i*137)%460;line(x,y-65,x,y,'rgba(248,255,244,.45)',3+i%6);}
  for(let i=0;i<20;i++)ell(fall+i*14-137,384+Math.cos(i+tm*3)*5,22,12+i%7,'rgba(245,255,251,.65)');}
}
// Camera World 1 nhìn được quá ranh giới khu đang chơi: vạch chấm sáng cho thấy chỗ dừng, chạm vào thì nói lý do (không có tường vô hình không lời giải thích).
function drawBounds(){
 const [lo,hi]=viewWin(),k=stage(),both=[bear,tiger].filter(p=>!p.dead);
 for(const [x,on,hit,msg] of [[hi,k<L.cams.length-1,p=>p.x+p.w>=hi-2-Math.max(12,lo-(p===bear?tiger:bear).x),'Đợi bạn ở biển chỉ đường nhé!'],[lo,k>0,p=>p.x<=lo+14&&p.face<0,'Lối cũ đã khép, mình đi tiếp nào!']]){
  if(!on||!vis(x,x))continue;
  const near=both.some(hit);c.save();c.globalAlpha=near?.95:.5;for(let y=150;y<ground-6;y+=16)ell(x,y,near?3.4:2.4,near?3.4:2.4,'#fff3c4');
  if(near){const w=250,bx=Math.max(camX+w/2+10,Math.min(camX+W-w/2-10,x));rr(bx-w/2,112,w,28,14,'#fffaf0');text(msg,bx,131,14,'#3f5e4b','center');}
  c.restore();}
}
function charShadow(p,y,k=1){c.save();c.globalAlpha*=k;ell(p.x+p.w/2,y,p.w*.45*(.5+.5*k),3,'#00000018');c.restore();}
// Bóng nằm trên mặt sẽ đáp xuống (cùng danh sách mặt đỡ với physics() của engine), càng cao càng nhỏ và nhạt. Dưới là vực: không có bóng; phần thò ra ngoài mép bị cắt.
function dropShadow(p){
 const b=p.y+p.h,on=(q)=>p.x+p.w>q.x&&p.x<q.x+q.w&&q.y>=b-2;
 const a=[...floors(),...(L.plat||[]),...liveCracks(),...liveBridges(),...solids(),...boxAll(),...obSurfaces()],hit=a.filter(on),g=L.terrain?trSup(p.x,p.w):null;
 const y=p.grounded?b:Math.min(...hit.map(q=>q.y),g&&g.y>=b-6?g.y:Infinity);if(y===Infinity)return;
 const flat=g&&Math.abs(g.y-y)<3?[]:a.filter(q=>Math.abs(q.y-y)<3);   // dốc: mặt liền, không cắt
 c.save();if(flat.length){c.beginPath();for(const q of flat)c.rect(q.x,y-8,q.w,16);c.clip();}
 charShadow(p,y+1,1/(1+Math.max(0,y-b)/90));c.restore();
}
function rideHeart(){text('♥',bear.x+bear.w+12,tiger.y+13,24,'#d88b83','center');}
function artFront(){}   /* lớp trước cùng (ánh sáng, tiền cảnh, QA): bản cũ không vẽ gì */
function padText(q,on){return q.load?'⚖ '+pzLoad(q,new Set())+' / '+q.load+(on?' ✓':''):on?'ĐANG GIỮ':(q.label||'NÚT GIỮ');}
function drawPad(q,i){const y=q.y||ground,on=!!padOn[i];rr(q.x,y-5,q.w,7,3,on?'#70ae76':'#e3b357');text(padText(q,on),q.x+q.w/2,y-14,11,'#6a7f5f','center');}
function drawSlamPad(q,i){const y=q.y||ground,on=!!swOn[i];rr(q.x,y-6,q.w,8,4,on?'#70ae76':'#e08f5f');text(on?'ĐÃ BẬT':'GẤU DẬM XUỐNG',q.x+q.w/2,y-14,11,'#6a7f5f','center');}
function drawBridge(q,i){const b=br[i];const on=b&&b.on,blink=on&&b.warn>0&&Math.floor(performance.now()/90)%2===0;c.save();c.globalAlpha=on?(blink?.3:1):.22;rr(q.x,q.y,q.w,q.h,q.kind==='step'?4:3,'#ba976b');for(let x=q.x+12;x<q.x+q.w-4;x+=24)line(x,q.y+2,x,q.y+q.h-2,'#8e6e4d',2);c.restore();}
function drawSpikes(q){for(let x=q.x;x<q.x+q.w;x+=13){c.fillStyle='#8b9991';c.beginPath();c.moveTo(x,ground);c.lineTo(x+6.5,ground-17);c.lineTo(x+13,ground);c.fill();}}
function drawCheckpoint(cp,i,hit){rr(cp-48,ground-3,96,5,2,hit?'#69ac76':'#b9c5b1');line(cp,ground-72,cp,ground-4,'#8e775e',3);c.fillStyle=hit?'#69ac76':'#b2b8a8';c.beginPath();c.moveTo(cp,ground-72);c.lineTo(cp+30,ground-72);c.lineTo(cp+23,ground-62);c.lineTo(cp+30,ground-52);c.lineTo(cp,ground-52);c.fill();text(hit?'✓ ĐÃ LƯU':'CHECKPOINT',cp,ground-83,11,'#557858','center');}
// Màn cuối của nhóm (Tutorial / Adventure): sau đó về Menu thay vì sang nhóm khác.
// Gợi ý hiện tại: màn dài có một gợi ý cho mỗi đoạn (theo số checkpoint đã mở).
function levelHint(){return L.hints&&L.hints.length?L.hints[Math.min(L.pass&&L.pass.length?stage():hitCount(),L.hints.length-1)]:L.hint;}
function zoneLabel(){if(!L.zoneNames||!L.zoneNames.length)return '';const k=Math.max(0,Math.min(L.zoneNames.length-1,L.follow?stage():Math.floor((camX+480)/850)));return 'Khu '+(k+1)+'/'+L.zoneNames.length+' · '+L.zoneNames[k];}
function lastInGroup(){return index>=levels.length-1||levels[index+1].group!==L.group;}
/* HUD gọn: vào màn thì hiện đủ "T01 / TÊN MÀN" 3 giây, sau đó chỉ còn mã màn (tên World + số màn vẫn ở thanh HUD trên) */
let hudTitleL=null,hudTitleT=0;
function hudTitle(){const now=performance.now();if(hudTitleL!==L){hudTitleL=L;hudTitleT=now;}const id=L.id||String(index+1).padStart(2,'0');return now-hudTitleT<3000?id+' / '+L.name.toUpperCase():id;}
/* cột chữ HUD bên phải: "Hồi sinh" chỉ hiện khi đã hồi sinh ít nhất một lần; tên khu (nếu có) ở dòng kế */
let winLine='';   // dòng chờ nhau ở thẻ cuối Tutorial (Online, app.js)
function hudRight(){const r=[];if(deathCount>0)r.push(['Hồi sinh: '+deathCount,15]);const zl=zoneLabel();if(zl&&!won&&!miniOn())r.push([zl,13]);return r;}
/* [trái, phải] đơn vị logic: chừa chỗ cho nút Menu / Gợi ý khi thanh HUD nổi trên khung chơi (app.js bigView); bình thường là 0 */
const hudPad=[0,0];
function drawHud(){
 if(worldOf(L).theme.cave||L.cave){const tw=(t,z)=>{c.font='700 '+z+'px system-ui';return c.measureText(t).width;},lw=Math.max(tw(hudTitle(),17),scoredLevel()?tw('⭐ 0000',14):0)+24,hr=hudRight(),rw=Math.max(0,...hr.map(([s,z])=>tw(s,z)))+24;   // nền nhạt vừa khít chữ: đọc được trên trần đá, che màn chơi ít nhất
  c.save();c.globalAlpha=.78;rr(12+hudPad[0],16,lw,scoredLevel()?50:30,12,'#fffaf0');if(hr.length)rr(W-12-rw-hudPad[1],16,rw,hr.length>1?50:30,12,'#fffaf0');c.restore();}
 text(hudTitle(),24+hudPad[0],35,17);hudRight().forEach(([s,z],i)=>text(s,936-hudPad[1],i?58:35,z,'#526950','right'));if(scoredLevel()){const g=ledger.score;text('⭐ '+sharedTotal(g),24+hudPad[0],58,14,'#526950');}if(won&&!scoredLevel()){rr(210,120,540,216,24,'#fffaf0');const te=L.group==='tutorial'&&lastInGroup();text(te?'Hoàn thành Tutorial!':'Cùng nghỉ một chút nào!',480,170,32,'#4c7255','center');text(te?'Hai bạn đã sẵn sàng cho chuyến phiêu lưu!':lastInGroup()?'🐻 ♥ 🐯  Hoàn thành màn '+L.id+'!':'🐻  ♥  🐯',480,te?207:lastInGroup()?218:222,lastInGroup()?18:30,'#986b49','center');if(te&&winLine)text(winLine,480,236,14,'#526950','center');}/* hàng nút HTML #winBtns nằm ở phần dưới thẻ (app.js) */let msg=won?'Hoàn thành! Không ai bị bỏ lại phía sau.':noticeTime>0?notice:miniOn()&&L.mini?miniHelp():levelHint();setStatus(msg);}
function draw(){c.setTransform(cv.width/960,0,0,cv.height/470,0,0);   /* High-DPI: bộ đệm canvas lớn hơn 960×470 (app.js setRes), mọi lệnh vẽ vẫn theo tọa độ logic */
 if(won&&campView()){drawCampView();return;}campAt=0;drawScene();drawHud();drawMiniHud();}
/* ---- Campsite v2: thắng màn của World thì chuyển mềm (0,8 s, nội suy độ trong suốt, không chớp) sang khu nghỉ vẽ bằng drawCampScene() (campsite.js).
   Chỉ là phần vẽ: vị trí thật, hitbox, đích và điều kiện thắng không đổi. Tutorial / Lab giữ lửa trại cũ. Sau khi chuyển xong chỉ vẽ khu nghỉ (nhẹ hơn vẽ cả màn). ---- */
let campAt=0;const CAMP_STILL_T=1.7;
function campView(){return !!(L&&L.world&&typeof drawCampScene==='function');}
let campFinalL=null,campFinalV=false;function campFinal(){if(campFinalL!==L){campFinalL=L;campFinalV=!!L.world&&lastInGroup()&&levels.filter(l=>l.group===L.group).length>=5;}return campFinalV;}   /* World chưa đủ 5 màn: không coi màn cuối hiện có là cuối World */
function drawCampView(){const now=performance.now();if(!campAt)campAt=now;const e=campOpts.motion?Math.min(1,(now-campAt)/800):1,k=e*e*(3-2*e);
 if(k<1){drawScene();drawHud();c.save();c.globalAlpha=k;}
 drawCampScene(c,{n:L.world,final:campFinal(),t:campOpts.motion?now/1000:CAMP_STILL_T,lights:campOpts.lights,loot:campOpts.loot});
 if(k<1)c.restore();
 const lb=(L.id||'')+' · '+L.name;c.font='700 15px system-ui';c.save();c.globalAlpha=.8;rr(12,14,c.measureText(lb).width+24,28,12,'#fffaf0');c.restore();text(lb,24,33,15,'#4c7255');{const tn=campTheme(L.world).name;c.font='700 13px system-ui';const tw=c.measureText(tn).width+22;c.save();c.globalAlpha=.7;rr(948-tw,430,tw,26,13,'#33413b');c.restore();text(tn,937,448,13,'#fffaf0','right');}setStatus('');}   /* tên khu nghỉ góc dưới phải (như mockup v3) */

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
// ---- Thẻ World trong hộp chọn màn: phong cảnh thu nhỏ theo bảng màu của World + Gấu và Hổ (chính animal() của game, không phải hình mới) ----
function drawWorldArt(ctx,w,h,wd){
  const T=wd.theme||{},oc=c,or=riding;c=ctx;riding=false;
  try{
    ctx.clearRect(0,0,w,h);c.fillStyle=T.sky;c.fillRect(0,0,w,h);
    if(T.night)for(const [x,y] of [[30,14],[78,26],[150,12],[205,30]])ell(x,y,1.6,1.6,'#f6e8b2');
    if(!T.cave)ell(w-44,24,14,14,T.sun);
    c.fillStyle=T.far;c.beginPath();c.moveTo(0,h*.62);c.lineTo(w*.28,h*.22);c.lineTo(w*.5,h*.5);c.lineTo(w*.74,h*.18);c.lineTo(w,h*.5);c.lineTo(w,h);c.lineTo(0,h);c.fill();
    c.fillStyle=T.near;c.beginPath();c.moveTo(0,h*.8);for(let x=0;x<=w;x+=20)c.lineTo(x,h*.68+Math.sin(x*.05+wd.n)*5);c.lineTo(w,h);c.lineTo(0,h);c.fill();
    const deco={2:()=>{c.fillStyle='#9ed5d6';c.beginPath();c.moveTo(w*.58,h*.42);c.lineTo(w*.62,h*.52);c.lineTo(w*.58,h*.64);c.lineTo(w*.54,h*.52);c.fill();},
      3:()=>{c.fillStyle='#ffffff';c.beginPath();c.moveTo(w*.74,h*.18);c.lineTo(w*.82,h*.3);c.lineTo(w*.66,h*.3);c.fill();},
      4:()=>{c.strokeStyle='#e8f5f2';c.lineWidth=2;c.beginPath();for(let x=0;x<=w;x+=6)c.lineTo(x,h*.82+Math.sin(x*.12)*2);c.stroke();},
      5:()=>{c.strokeStyle='#fbf1d8';c.lineWidth=2;c.beginPath();c.moveTo(w*.55,h*.36);c.quadraticCurveTo(w*.7,h*.28,w*.86,h*.38);c.stroke();},
      6:()=>{ell(w*.3,h*.22,18,6,'#ffffff');ell(w*.62,h*.3,22,7,'#ffffff');},
      7:()=>{c.fillStyle='#9a6d62';c.beginPath();c.moveTo(w*.66,h*.72);c.lineTo(w*.76,h*.26);c.lineTo(w*.86,h*.72);c.fill();ell(w*.76,h*.26,5,4,'#f0a060');},
      8:()=>{}};
    (deco[wd.n]||(()=>{}))();
    if(T.cave){c.fillStyle='#625d55';c.fillRect(0,0,w,8);for(let x=10;x<w;x+=26){const l=8+(x*7)%14;c.beginPath();c.moveTo(x-5,7);c.lineTo(x,7+l);c.lineTo(x+5,7);c.fill();}}
    c.fillStyle=T.ground;c.fillRect(0,h*.84,w,h*.16);c.fillStyle=T.grass;c.fillRect(0,h*.84,w,3);
    const k=.42,a=(p,isB,x)=>({x:x/k,y:(h*.84)/k-p.h,w:p.w,h:p.h,face:1,motion:{sx:1,sy:1,lift:0}});
    ctx.save();ctx.scale(k,k);animal(a(bear,true,10),true);animal(a(tiger,false,40),false);ctx.restore();
  }finally{c=oc;riding=or;}
}
