// Two Paws — phần vẽ và animation Mochi. Engine (vật lý, luật chơi) nằm trong engine.js, dữ liệu màn trong levels.js; cả hai nạp trước file này.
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
// Vòng nhận biết nhân vật đang điều khiển (Solo Local). Vẽ dưới chân, không đụng tới hình dạng Mochi.
function drawMarker(role){const p=role==='bear'?bear:tiger;if(p.dead)return;const col=role==='bear'?'#b58a63':'#efb25c';const pulse=1+.08*Math.sin(performance.now()/160);c.save();c.lineWidth=3.5;c.strokeStyle=col;c.fillStyle=col+'33';c.beginPath();c.ellipse(p.x+p.w/2,p.y+p.h+2,(p.w*.62+4)*pulse,6*pulse,0,0,Math.PI*2);c.fill();c.stroke();c.restore();}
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
 const t=now/1000,k=fireK,fx=goalX()+FIRE_OFF,fy=ground,pulse=1+.05*Math.sin(t*7)+.03*Math.sin(t*11.3);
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
 if(label&&!won)text(!ready?'🚩 '+cpHit.filter(Boolean).length+'/'+cpHit.length:n===1?'Đang chờ… 1/2':'Lửa trại '+n+'/2',fx,fy-130,12,'#526950','center');
}
// Gấu và Hổ ngồi hai bên lửa khi thắng (chỉ khi vẽ: vị trí thật, hitbox và vật lý không đổi). Trượt về chỗ ngồi trong 0,7 giây.
function sitPose(p,isBear){
 const e=Math.min(1,(performance.now()-winAt)/700),k=1-Math.pow(1-e,3),br=Math.sin(performance.now()/1000*2.2+(isBear?0:1.5))*.018,sy=1-.1*k+br;
 return {...p,x:p.x+((goalX()+(isBear?SEAT_B_OFF:SEAT_T_OFF))-p.w/2-p.x)*k,y:p.y+(ground-p.h-p.y)*k,face:isBear?1:-1,motion:{sx:1/Math.sqrt(sy),sy,lift:0}};
}
// Camera: màn dài chia đoạn theo checkpoint (engine: viewWin()); mép khung nhìn trượt mượt sang đoạn mới. Màn ngắn: camX luôn 0 → vẽ y như trước.
let camX=0,camIdx=-1,camT=0;
function updateCam(){
 const now=performance.now(),gap=(now-camT)/1000,dt=Math.min(.1,Math.max(0,gap));camT=now;
 const tx=L===HERO_L?0:viewWin()[0];
 if(camIdx!==index||L===HERO_L||gap>1||Math.abs(tx-camX)>1200)camX=tx;else camX+=(tx-camX)*(1-Math.exp(-dt*5));   // đổi màn / chơi lại từ xa: nhảy thẳng; còn lại trượt mượt
 if(Math.abs(tx-camX)<.5)camX=tx;camIdx=index;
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
  plank(q.x+shake,q.y,q.w,h,s.k>.75?'#b98d5b':'#c9a06b','#e1c08f');
  const n=Math.ceil(s.k*5);for(let j=0;j<n;j++){const x=q.x+8+((j*37)%(q.w-16));line(x,q.y+1,x+5,q.y+h*.5,'#5e4330',2);line(x+5,q.y+h*.5,x-2,q.y+h-1,'#5e4330',2);}
  if(q.slam!==false)ell(q.x+q.w-7,q.y+h/2,2.5,2.5,'#7a5a3e');   // chấm: Slam phá được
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
// Địa hình (Terrain System): vẽ đúng polyline mà engine dùng để va chạm (mặt đất đặc từ mặt xuống đáy). Loại bề mặt báo bằng màu + hình: đất (cỏ), băng (xanh nhạt + vạch sáng), dốc đứng (đá tối + mũi tên).
function drawTerrain(){
 for(const t of L.terrain||[]){
  const q=t.pts,ice=t.kind==='ice',T=worldOf(L).theme,cv=!!T.cave;   // World 1 / Terrain Lab giữ đúng màu cũ; World hang dùng màu đất đá của World
  c.beginPath();c.moveTo(q[0][0],q[0][1]);for(const [x,y] of q)c.lineTo(x,y);c.lineTo(q[q.length-1][0],H+30);c.lineTo(q[0][0],H+30);c.closePath();
  c.fillStyle=ice?'#9cb9bd':cv?T.ground:'#a78b6f';c.fill();
  for(let i=1;i<q.length;i++){
   const a=q[i-1],b=q[i],s=(b[1]-a[1])/(b[0]-a[0]),st=Math.abs(s)>(t.steep??TR.WALK);
   c.save();c.lineCap='round';c.lineJoin='round';
   c.strokeStyle=st?'#6f7467':ice?'#dff3f5':cv?T.grass:'#779a69';c.lineWidth=st?10:9;c.beginPath();c.moveTo(a[0],a[1]+3);c.lineTo(b[0],b[1]+3);c.stroke();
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
function drawWater(front){
 const t=performance.now()/1000;
 for(const q of [].concat(L.water||[])){
  c.save();
  if(!front){
   const g=c.createLinearGradient(0,WTOP,0,H);g.addColorStop(0,'#a9dbe0');g.addColorStop(.35,'#7fbccb');g.addColorStop(1,'#4f8ea2');
   waterPath(q,t,H+30);c.fillStyle=g;c.fill();
   c.clip();
   c.globalAlpha=.18;   // vệt sáng lay động dưới nước
   for(let k=0;k<Math.ceil(q.w/70);k++){const x=q.x+20+k*70+Math.sin(t*.9+k*1.7)*10,y=ground+22+(k%3)*13;line(x,y,x+26,y+Math.sin(t+k)*3,'#ffffff',3);}
   c.restore();c.save();
   for(const [x,d] of [[q.x,1],[q.x+q.w,-1]]){   // bờ đất bo tròn hai bên
    c.fillStyle='#a78b6f';c.beginPath();c.moveTo(x,ground-2);c.quadraticCurveTo(x+d*10,ground+2,x+d*6,H+30);c.lineTo(x-d*4,H+30);c.lineTo(x-d*4,ground-2);c.fill();
    rr(x-7,ground-3,14,8,4,'#779a69');
   }
  }else{
   const g=c.createLinearGradient(0,WTOP,0,H);g.addColorStop(0,'#a9dbe0');g.addColorStop(.35,'#7fbccb');g.addColorStop(1,'#4f8ea2');
   c.globalAlpha=.78;waterPath(q,t,H+30);c.fillStyle=g;c.fill();c.globalAlpha=1;   // phủ lên phần thân Gấu dưới nước (vẫn thấy mờ mờ)
   c.strokeStyle='#eef9f6';c.lineWidth=2.5;c.lineCap='round';c.beginPath();
   for(let x=q.x+4;x<=q.x+q.w-4;x+=5)x===q.x+4?c.moveTo(x,waveY(x,t)):c.lineTo(x,waveY(x,t));c.stroke();
   for(let k=0;k<Math.floor(q.w/90);k++){const ph=(t*.6+k*.37)%1;if(ph<.5){c.globalAlpha=Math.sin(ph*Math.PI*2)*.9;const x=q.x+45+k*90+((k*53)%30);text('✦',x,WTOP+6,9,'#ffffff','center');}}
   c.globalAlpha=1;
   const cx=bear.x+bear.w/2;
   if(wadeSink()>0&&cx>q.x&&cx<q.x+q.w){const r=(t*1.3)%1;c.globalAlpha=.7*(1-r);c.strokeStyle='#f4fbf8';c.lineWidth=2;c.beginPath();c.ellipse(cx,WTOP+1,bear.w*.5+r*22,3+r*3,0,0,Math.PI*2);c.stroke();}
  }
  c.restore();
 }
}
function drawObstacles(front){obCfg().forEach((q,i)=>{const s=obs[i],f=OBD[q.type];if(s&&f)f(q,s,front);});}
// Bảng màu cảnh theo World của màn (levels.worlds[n].theme). Tutorial, Lab và màn không có `world` dùng World 1 (màu cũ).
function worldOf(l){return (levels.worlds||[]).find(w=>w.n===(l&&l.world||1))||{theme:{}};}
// ---- Vật phẩm (Gameplay v2): chỉ vẽ từ L.items + sổ `ledger` (Online: snapshot của server). Nhặt hay không là do engine quyết định, phần vẽ không cộng điểm. ----
const ITEM_COL={berry:['#d9604f','#6f9b5f'],coin:['#e9b949','#c98f2a'],honey:['#e6a23c','#b77a2a'],crystal:['#8fd3dc','#5aa7b6'],chest:['#b98a5a','#8d6640'],piece:['#e0b864','#a8823c']};
function drawItem(it,t){
 const [a,b]=ITEM_COL[it.kind]||ITEM_COL.coin,bob=Math.sin(t*3+it.x*.05)*3,x=it.x,y=it.y+(it.kind==='chest'?0:bob);
 if(it.kind!=='chest')glowItem(x,y,a);
 if(it.kind==='berry'){ell(x,y+2,10,10,a);ell(x-3,y-1,3,3,'#f3a093');line(x,y-8,x+4,y-14,b,3);ell(x+6,y-13,5,3,b);}
 else if(it.kind==='coin'){ell(x,y,11,11,a);ell(x,y,7,7,b);text('✦',x,y+5,12,'#fff6d6','center');}
 else if(it.kind==='honey'){rr(x-10,y-8,20,20,6,a);rr(x-11,y-12,22,6,3,b);text('MẬT',x,y+7,8,'#fff3dc','center');}
 else if(it.kind==='crystal'){tri(x,y-15,x+10,y,x-10,y,a);tri(x-10,y,x+10,y,x,y+13,b);line(x-3,y-8,x-6,y-1,'#e8fbff',2);}
 else if(it.kind==='piece'){rr(x-12,y-12,24,24,5,a);ell(x+12,y,5,5,a);ell(x,y-12,5,5,a);text('?',x,y+6,15,'#fff7e2','center');}
 else if(it.kind==='chest'){const r=itemRect(it);rr(r.x,r.y+8,r.w,r.h-8,6,a);rr(r.x-2,r.y,r.w+4,14,6,b);rr(x-5,r.y+10,10,10,2,'#f0d27a');badge('GẤU + HỔ',x,r.y-8,'#fffaf0','#8d6640');return;}
 if(it.who==='bear'||it.who==='tiger')text(it.who==='bear'?'🐻':'🐯',x+12,y-12,11,'#526950','center');
}
function glowItem(x,y,col){c.save();c.globalAlpha=.18;ell(x,y,18,18,col);c.restore();}
function drawItems(){const t=performance.now()/1000;(L.items||[]).forEach(it=>{if(!ledger.got[it.id])drawItem(it,t);});}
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
function drawPuzzle(q,s){
 if(q.type==='scale'){
  const need=q.need??3,ca=q.a.x+q.a.w/2,cb=q.b.x+q.b.w/2,m=(ca+cb)/2,by=150,tilt=s.ok?0:Math.max(-.22,Math.min(.22,(s.la-s.lb)*.05)),hl=(cb-ca)/2;
  rr(m-6,by,12,ground-by,4,'#9b8a6c');tri(m,by-10,m-16,by+12,m+16,by+12,'#8a7a5e');
  const ya=by+Math.sin(tilt)*hl,yb=by-Math.sin(tilt)*hl;line(ca,ya,cb,yb,'#8a6f4f',7);ell(m,by,6,6,'#6f5a40');
  for(const [q2,v,yy] of [[q.a,s.la,ya],[q.b,s.lb,yb]]){const cx=q2.x+q2.w/2,y=q2.y??ground,good=v===need;
   line(cx-18,yy,cx-26,yy+28,'#8a6f4f',2);line(cx+18,yy,cx+26,yy+28,'#8a6f4f',2);rr(cx-34,yy+26,68,10,5,'#b9a37c');
   badge(v+' / '+need,cx,yy+58,good||s.ok?'#d9ecd2':STONE,good||s.ok?'#3f7a48':'#6a5a40');
   rr(q2.x,y-8,q2.w,10,4,s.ok?'#8fbf8a':good?'#cfe0a8':'#c9b58c');for(let x=q2.x+14;x<q2.x+q2.w-6;x+=22)line(x,y-6,x,y,'#a48f68',1.5);
   if(q2.base){const sx=q2.x+q2.w-34;rr(sx,y-36,30,28,9,'#8f97a0');rr(sx+4,y-33,12,7,4,'#a9b1b9');text(String(q2.base),sx+15,y-15,13,'#f4f1ea','center');}}
  const base=q.a.base||q.b.base;text(s.ok?'✓ CÂN BẰNG':base?'🐻 3 · 🐯 1 · ĐÁ '+base:'🐻 3 · 🐯 1 · HỘP 2',m,by-22,13,s.ok?'#3f7a48':'#5f5440','center');
  if(!s.ok&&s.t>0){c.save();c.strokeStyle='#79ad79';c.lineWidth=4;c.beginPath();c.arc(m,by,13,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,s.t/(q.hold??.5)));c.stroke();c.restore();}
  return;}
 const roleIcon=r=>r==='bear'?'🐻':r==='tiger'?'🐯':'🐻🐯';
 (q.pads||[]).forEach((p,k)=>{const y=p.y??ground,cx=p.x+p.w/2,on=s.pb===k||s.pt===k;
  line(cx,y-8,cx,y-34,'#a48f68',3);rr(cx-18,y-70,36,36,9,STONE);c.strokeStyle=STONE_D;c.lineWidth=2;c.beginPath();c.roundRect(cx-18,y-70,36,36,9);c.stroke();sym(p.sym,cx,y-52,12);
  rr(p.x,y-7,p.w,9,4,s.ok?'#8fbf8a':on?'#f0c96b':'#c9b58c');});
 const P=pzPos(q);
 if(q.type==='code'){
  (q.clues||[q.clue]).forEach((cl,j)=>{   // nhiều bia: mỗi bia chỉ hiện vài vị trí (nums, đánh số từ 1) và sáng theo bit j của s.lit
   const cx=cl.x+cl.w/2,fy=cl.y??ground,lit=s.ok||(q.clues?(s.lit>>j)&1:s.lit),nums=cl.nums||q.seq.map((_,n)=>n+1),by=Math.min(130,fy-118);
   rr(cl.x,fy-5,cl.w,7,3,lit?'#f0c96b':'#c9b58c');line(cx,fy-6,cx,by+60,'#9b8a6c',5);
   const w=nums.length*44+20;rr(cx-w/2,by,w,60,12,lit?'#fff6d8':'#e4dccb');if(lit){c.save();c.globalAlpha=.25;ell(cx,by+30,w*.65,45,'#ffd86b');c.restore();}
   nums.forEach((n,k)=>{const sx=cx-w/2+32+k*44;if(lit)sym(q.seq[n-1],sx,by+26,13,'#fff6d8');else text('?',sx,by+34,22,'#b3a88f','center');if(q.clues)text(String(n),sx,by+55,10,'#8a7b5c','center');});
   text(q.clues?(lit?'BIA '+(j+1)+' · VỊ TRÍ '+nums.join(', '):roleIcon(cl.who||'any')+' ĐỌC BIA '+(j+1)):lit?'BẢNG MÃ':roleIcon(cl.who)+' ĐỨNG ĐÂY ĐỂ ĐỌC MÃ',...(fy<ground-1?[cx+w/2+8,by+34,12,'#5f5440','left']:[cx,by-12,12,'#5f5440','center']));});   // bia trên gờ cao: nhãn bên phải bảng (phía trên là HUD)
  slots(q,s,P.x,P.y,false);text(s.ok?'✓ ĐÃ MỞ':s.err>0?'SAI MÃ · NHẬP LẠI':roleIcon(q.input||'any')+' NHẬP MẬT MÃ',P.x,P.y-40,12,s.err>0?'#b4553c':'#5f5440','center');
 }else if(q.type==='memory'){
  const sh=q.show,cx=sh.x+sh.w/2,y=sh.y??ground,show=s.t>0;
  rr(sh.x,y-7,sh.w,9,4,show?'#f0c96b':'#c9b58c');text('XEM',cx,y+26,13,'#fff5de','center');
  const w=q.seq.length*44+20;rr(cx-w/2,130,w,60,12,show?'#fff6d8':'#e4dccb');
  for(let j=0;j<q.seq.length;j++){const sx=cx-w/2+32+j*44;if(show)sym(q.seq[j],sx,160,14,'#fff6d8');else text('?',sx,168,22,'#b3a88f','center');}
  if(show)rr(cx-w/2+10,196,(w-20)*s.t/(q.time??4),5,3,'#e3a93f');
  text(show?'NHỚ THỨ TỰ NÀY!':'BƯỚC LÊN ĐÁ "XEM" ĐỂ XEM LẠI',cx,118,12,'#5f5440','center');
  slots(q,s,P.x,P.y,false);text(s.ok?'✓ ĐÃ MỞ':s.err>0?'SAI THỨ TỰ · NHẬP LẠI':'NHẬP THEO TRÍ NHỚ',P.x,P.y-40,12,s.err>0?'#b4553c':'#5f5440','center');
 }}
// ---- Mini game Coin Rush (Gameplay v2 · M4): chỉ vẽ từ trạng thái engine `mn` + sổ điểm ----
function ring(x,y,r,f,col){c.save();c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,Math.min(1,f)));c.stroke();c.restore();}
const MINI_HELP={coin:'Coin Rush: nhặt xu màu của mình. Cả hai đứng ô THOÁT 1 giây để bỏ ván (không tính điểm).',memory:'Đấu trí ghi nhớ: nhớ chuỗi, rồi nhảy lên bục đúng thứ tự. Xuống đất giữa hai bục; nhập đủ là chốt.',survival:'Trụ vững: làn có dấu ! sắp có đá rơi, né sang làn khác. Trúng đá thì ra ghế chờ.'};
const MINI_T={coin:'🪙 COIN RUSH',memory:'🧠 ĐẤU TRÍ GHI NHỚ',survival:'🪨 TRỤ VỮNG'};
function drawMini(){
 const m=L.mini;if(!m||!mn)return;const t=performance.now()/1000,done=ledger.minis&&ledger.minis[m.id],cx=m.x+m.w/2;
 // biển vào (đường chính)
 rr(m.x,ground-6,m.w,8,4,done?'#b9c5b1':'#f0c96b');line(cx,ground-6,cx,236,'#9b8a6c',5);
 rr(cx-112,150,224,86,14,'#fff4d6');c.strokeStyle='#e0b45a';c.lineWidth=3;c.beginPath();c.roundRect(cx-112,150,224,86,14);c.stroke();
 const K=m.type||'coin';text(MINI_T[K],cx,178,17,'#9a6a1f','center');
 if(done){text('✓ Đã chơi ván này',cx,202,13,'#4f7a52','center');text(K==='coin'?'🐻 '+done.b+' xu · 🐯 '+done.t+' xu':K==='memory'?'🐻 '+(done.b?'đúng':'sai')+' · 🐯 '+(done.t?'đúng':'sai'):'🐻 '+done.b+' giây · 🐯 '+done.t+' giây',cx,222,13,'#6a5a40','center');}
 else{text((m.time??30)+' giây · không bắt buộc',cx,202,12,'#6a5a40','center');text('Cả hai đứng ở đây để vào',cx,222,12,'#6a5a40','center');}
 if(mn.ph==='ready')ring(cx,128,14,1-mn.t/1,'#e3a93f');
 // đấu trường
 const A=m.arena;
 text('ĐẤU TRƯỜNG '+MINI_T[K].replace(/^\S+ /,''),A+480,120,16,'#9a6a1f','center');
 if(K==='memory'){const show=mn.ph==='count',n=m.seq.length,w=n*44+20;rr(A+480-w/2,140,w,56,12,show?'#fff6d8':'#e4dccb');
  for(let j=0;j<n;j++){const sx=A+480-w/2+32+j*44;if(show)sym(m.seq[j],sx,168,13,'#fff6d8');else text('?',sx,176,20,'#b3a88f','center');}
  for(const [pads,r] of [[m.padsB,'b'],[m.padsT,'t']])pads.forEach((p,k)=>{const px=A+p.x+p.w/2,y=p.y??ground,on=mn['q'+r]===k;sym(p.sym,px,y-30,11);if(on)rr(A+p.x,y-4,p.w,4,2,'#f0c96b');});
  text('🐻 Gấu nhập bên trái',A+240,230,12,'#8a6544','center');text('🐯 Hổ nhập bên phải',A+720,230,12,'#b77a2a','center');}
 if(K==='survival'){const lanes=m.waves[mn.wv%m.waves.length],f=mn.wp===2?1-mn.wt/(m.fall??.45):0;
  for(const side of [m.lanesB,m.lanesT])side.forEach(([x,w],n)=>{const on=lanes.includes(n);rr(A+x+3,ground-3,w-6,4,2,on&&mn.wp?'#d9876a':'#c9b58c');
   if(on&&mn.wp===1&&blinkOn(150))text('!',A+x+w/2,150,22,'#c0623b','center');if(on&&mn.wp===2){const y=60+f*(ground-90);ell(A+x+w/2,y,16,14,'#90998a');}});
  text('GHẾ CHỜ',A+m.bench[0]+30,ground-20,11,'#6a5a40','center');text('GHẾ CHỜ',A+m.bench[1]+30,ground-20,11,'#6a5a40','center');}
 if(m.exit){const e=m.exit,ex=A+e.x;rr(ex,ground-6,e.w,8,4,'#d9a08a');text('THOÁT',ex+e.w/2,ground-16,12,'#8a4f3c','center');text('cả hai đứng 1 giây',ex+e.w/2,ground+24,11,'#fff5de','center');if(mn.ph==='run'&&mn.hold>0)ring(ex+e.w/2,ground-44,12,mn.hold/1,'#c46a4f');}
 if(mn.ph==='run'&&K==='coin'){const el=(m.time??30)-mn.t;m.coins.forEach((q,i)=>{if(mn.got[i]==='.'&&el+1e-9>=(q[2]||0))drawItem({kind:'coin',x:A+q[0],y:q[1],who:q[3]},t);});}
}
function drawMiniHud(){
 if(!mn||!(mn.ph==='count'||mn.ph==='run'||mn.ph==='end'))return;
 const solo=soloRun;
 const K=(L.mini&&L.mini.type)||'coin',m=L.mini;rr(330,10,300,62,16,'#fffaf0ee');text(MINI_T[K],480,32,14,'#9a6a1f','center');
 const sec=Math.ceil(mn.t-1e-9),unit=K==='survival'?'s':K==='memory'?'/'+m.seq.length:'';
 if(mn.ph==='run'){text('⏱ '+sec+'s',480,58,20,sec<=5?'#c4553c':'#4c6a4e','center');text('🐻 '+mn.sb+unit,370,58,20,'#8a6544','center');text('🐯 '+mn.st+unit,590,58,20,'#b77a2a','center');}
 else if(mn.ph==='count'){if(K==='memory')text('Nhớ chuỗi ký hiệu! '+sec+'s',480,58,16,'#4c6a4e','center');else{text('Sẵn sàng…',480,58,16,'#4c6a4e','center');c.save();c.globalAlpha=.9;text(String(sec),480,250,96,'#e3a93f','center');c.restore();}}
 else if(K!=='coin'){const d=(ledger.minis&&ledger.minis[m.id])||{b:0,t:0},solo=soloRun;let msg,sub;
  if(K==='memory'){msg=solo?'Thử thách một mình: '+(d.b+d.t)+'/2 đúng':d.b===d.t?(d.b?'Cả hai nhớ đúng!':'Cả hai nhầm rồi!'):(d.b?'🐻 Gấu':'🐯 Hổ')+' thắng Đấu trí!';sub='🐻 '+(d.b?'đúng (+'+(m.pts??50)+')':'sai')+'   ·   🐯 '+(d.t?'đúng (+'+(m.pts??50)+')':'sai');}
  else{msg=solo?'Thử thách một mình: '+(d.b+d.t)+' giây':d.sb===d.st?'Hòa! Cùng trụ '+d.b+' giây':(d.sb>d.st?'🐻 Gấu':'🐯 Hổ')+' trụ lâu hơn!';sub='🐻 '+d.b+' giây (+'+d.b*(m.pts??5)+')   ·   🐯 '+d.t+' giây (+'+d.t*(m.pts??5)+')';}
  text('Hết lượt!',480,58,16,'#4c6a4e','center');rr(250,190,460,96,20,'#fffaf0');text(msg,480,232,24,'#4c7255','center');text(sub,480,264,15,'#6a8068','center');}
 else{const b=mn.sb,ti=mn.st,msg=solo?'Thử thách một mình: '+(b+ti)+' xu':b===ti?'Hòa! Cả hai '+b+' xu':(b>ti?'🐻 Gấu':'🐯 Hổ')+' thắng Coin Rush!';
  text('Hết giờ!',480,58,16,'#4c6a4e','center');rr(250,190,460,96,20,'#fffaf0');text(msg,480,232,24,'#4c7255','center');text('🐻 '+b+' xu (+'+b*(L.mini.coin??10)+')   ·   🐯 '+ti+' xu (+'+ti*(L.mini.coin??10)+')',480,264,15,'#6a8068','center');}
}
function drawPuzzles(){(L.puzzles||[]).forEach((q,i)=>{if(pz[i])drawPuzzle(q,pz[i]);});}
// ---- Nền hang động (World có theme.cave): vách đá nhiều lớp, cột đá, khe sáng, pha lê phát sáng trên vách, trần có nhũ đá. Không có trời / mặt trời.
// Vị trí chi tiết suy ra từ chỉ số ô (không random) nên đứng yên khi camera đứng yên và cuộn theo thị sai như núi ở World khác.
const caveH=(k,m)=>((k*2654435761)>>>0)%m;
function drawCaveBack(o1,o2){
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#77736b');g.addColorStop(.45,'#a8a296');g.addColorStop(1,'#c4bdae');c.fillStyle=g;c.fillRect(0,0,W,H);
 const t=performance.now()/1000;
 c.save();for(let k=Math.floor(o1/320)-1;k<=Math.floor((o1+960)/320)+1;k++){const x=k*320-o1+caveH(k,120);c.globalAlpha=.10+.04*Math.sin(t*.6+k);c.fillStyle='#fff3cf';c.beginPath();c.moveTo(x,0);c.lineTo(x+46,0);c.lineTo(x+150,470);c.lineTo(x+40,470);c.fill();}c.restore();   // khe sáng từ trần
 c.fillStyle='#b3ac9f';c.beginPath();c.moveTo(0,470);for(let x=0;x<=960;x+=40){const k=Math.floor((x+o1)/40);c.lineTo(x,250+caveH(k,7)*14+Math.sin((x+o1)*.011)*30);}c.lineTo(960,470);c.fill();   // vách xa lởm chởm
 for(let k=Math.floor(o1/180)-1;k<=Math.floor((o1+960)/180)+1;k++){if(caveH(k,3))continue;const x=k*180-o1+caveH(k+7,90),y=170+caveH(k,5)*22,a=.5+.3*Math.sin(t*1.5+k);
  c.save();c.globalAlpha=a*.5;ell(x,y,16,16,'#c9eef0');c.restore();c.fillStyle='#9ed5d6';c.beginPath();c.moveTo(x,y-11);c.lineTo(x+6,y);c.lineTo(x,y+11);c.lineTo(x-6,y);c.fill();}   // pha lê trên vách
 c.fillStyle='#a19a8c';for(let k=Math.floor(o2/260)-1;k<=Math.floor((o2+960)/260)+1;k++){const x=k*260-o2+caveH(k,80),w=34+caveH(k+3,4)*8,h=150+caveH(k,4)*40;   // cột / măng đá
  c.beginPath();c.moveTo(x-w,470);c.quadraticCurveTo(x-w*.4,470-h*.5,x-6,470-h);c.lineTo(x+6,470-h);c.quadraticCurveTo(x+w*.4,470-h*.5,x+w,470);c.fill();}
 c.fillStyle='#958e80';c.beginPath();c.moveTo(0,470);for(let x=0;x<=960;x+=30){const k=Math.floor((x+o2)/30);c.lineTo(x,350+caveH(k,5)*6+Math.sin((x+o2)*.02)*8);}c.lineTo(960,470);c.fill();   // đá vụn gần
 c.fillStyle='#625d55';c.beginPath();c.moveTo(0,0);for(let x=0;x<=960;x+=24){const k=Math.floor((x+o2)/24);c.lineTo(x,14+caveH(k,4)*4);}c.lineTo(960,0);c.fill();   // trần
 for(let k=Math.floor(o2/56)-1;k<=Math.floor((o2+960)/56)+1;k++){const x=k*56-o2+caveH(k,20),len=caveH(k+11,6)*11+14,w=8+caveH(k,3)*4;   // nhũ đá
  if(caveH(k+5,4)===0)continue;c.fillStyle='#625d55';c.beginPath();c.moveTo(x-w,12);c.quadraticCurveTo(x-2,12+len*.6,x,14+len);c.quadraticCurveTo(x+2,12+len*.6,x+w,12);c.fill();}
}
function drawScene(){
 updateCam();const o1=camX*.25,o2=camX*.45,T=worldOf(L).theme;
 if(T.cave)drawCaveBack(o1,o2);else{
 c.fillStyle=T.sky||'#e7efdf';c.fillRect(0,0,W,H);ell(790,80,38,38,T.sun||'#f7df9f');
 c.fillStyle=T.far||'#d0dfc7';c.beginPath();c.moveTo(0,315);for(let x=0;x<=960;x+=120)c.lineTo(x,200+Math.sin((x+o1)*.013)*75);c.lineTo(960,470);c.lineTo(0,470);c.fill();
 c.fillStyle=T.near||'#bcd1b1';c.beginPath();c.moveTo(0,360);for(let x=0;x<=960;x+=60)c.lineTo(x,345+Math.sin((x+o2)*.012)*25);c.lineTo(960,470);c.lineTo(0,470);c.fill();}
 c.save();c.translate(-camX,0);
 if(L.floors){const fl=[...L.floors].sort((a,b)=>a.x-b.x);for(let i=0;i<fl.length-1;i++){const a=fl[i].x+fl[i].w,b=fl[i+1].x;if(b>a){rr(a,ground,b-a,70,0,T.pit||'#5c6d65');if(b-a>=120)text('VỰC SÂU',(a+b)/2,ground+54,14,'#e0e7d8','center');}}}
 for(const f of floors()){rr(f.x,ground,f.w,70,0,T.ground||'#a78b6f');rr(f.x,ground,f.w,10,3,T.grass||'#779a69');const bl=T.blade||'#88a976';for(let x=f.x+25;x<f.x+f.w-4;x+=83){line(x,ground+2,x-3,ground-7,bl,2);line(x,ground+2,x+6,ground-5,bl,2)}}
 drawWater(false);
 if(L.pit){let q=L.pit;if(leverOn){rr(q.x,ground,q.w,14,3,'#ba976b');for(let x=q.x+12;x<q.x+q.w;x+=24)line(x,ground+2,x,ground+12,'#8e6e4d',2);}else{rr(q.x,ground,q.w,70,0,'#5c6d65');text('VỰC SÂU',q.x+q.w/2,ground+38,14,'#e0e7d8','center');}}
 drawTerrain();
 for(const q of L.plat||[]){if(q.kind==='stone'){rr(q.x,q.y,q.w,q.h,5,'#9aa39a');rr(q.x,q.y,q.w,4,3,'#b9c1b6');continue;}rr(q.x,q.y,q.w,q.h,5,T.plat||'#a88d6f');rr(q.x,q.y,q.w,6,3,T.grass||'#779a69');}
 for(const q of L.walls||[]){
  if(q.on){if(cond(q.on)){rr(q.x,q.y,q.w,q.h,4,'#829284');for(let y=q.y+10;y<q.y+q.h;y+=16)line(q.x+4,y,q.x+q.w-4,y,'#aebbaa',2);}continue;}
  rr(q.x,q.y,q.w,q.h,6,T.cave?'#9c968a':'#a19e86');if(q.y>0)rr(q.x,q.y,q.w,7,4,T.cave?T.grass:'#779a69');   // World hang: khối đá không có viền cỏ xanhfor(let y=q.y+(q.y>0?32:30);y<q.y+q.h-6;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);
 }
 if(L.tunnel&&!leverOn){let q=L.tunnel;rr(q.x,q.y,q.w,q.h,7,'#a19e86');for(let y=q.y+30;y<q.y+q.h;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);text('LỐI NHỎ',q.x+q.w/2,q.y+32,15,'#f9f5e7','center');}
 if(L.lever)drawLever(L.lever,leverOn);
 (L.levers||[]).forEach((q,i)=>drawLever(q,!!lvOn[i]));
 if(L.plate){let q=L.plate;rr(q.x,ground-5,q.w,7,3,plateOn?'#70ae76':'#e3b357');text(plateOn?'ĐÃ BẬT':q.kind==='box'?'HỘP':'GẤU + HỔ',q.x+q.w/2,ground+28,12,'#fff5de','center');}
 (L.pads||[]).forEach((q,i)=>{const y=q.y||ground,on=!!padOn[i];rr(q.x,y-5,q.w,7,3,on?'#70ae76':'#e3b357');text(on?'ĐANG GIỮ':(q.label||'NÚT GIỮ'),q.x+q.w/2,y-14,11,'#6a7f5f','center');});
 (L.slamPads||[]).forEach((q,i)=>{const y=q.y||ground,on=!!swOn[i];rr(q.x,y-6,q.w,8,4,on?'#70ae76':'#e08f5f');text(on?'ĐÃ BẬT':'GẤU DẬM XUỐNG',q.x+q.w/2,y-14,11,'#6a7f5f','center');});
 (L.cracks||[]).forEach((q,i)=>{if(crkOn[i])return;rr(q.x,q.y,q.w,q.h,3,'#c9b27c');line(q.x+q.w*.2,q.y+2,q.x+q.w*.35,q.y+q.h-2,'#9d8754',2);line(q.x+q.w*.65,q.y+2,q.x+q.w*.55,q.y+q.h-2,'#9d8754',2);});
 (L.bridges||[]).forEach((q,i)=>{const b=br[i];const on=b&&b.on,blink=on&&b.warn>0&&Math.floor(performance.now()/90)%2===0;c.save();c.globalAlpha=on?(blink?.3:1):.22;rr(q.x,q.y,q.w,q.h,q.kind==='step'?4:3,'#ba976b');for(let x=q.x+12;x<q.x+q.w-4;x+=24)line(x,q.y+2,x,q.y+q.h-2,'#8e6e4d',2);c.restore();});
 drawPuzzles();
 drawMini();
 drawItems();
 drawObstacles(false);   // Obstacle System: bệ, ray, chông, bóng đá, sàn, cửa, quạt (sau lưng nhân vật)
 for(const q of [boxObj,...(typeof xb!=='undefined'?xb:[])])if(q){rr(q.x,q.y,q.w,q.h,4,'#bf976a');line(q.x+6,q.y+6,q.x+q.w-6,q.y+q.h-6,'#94704e',4);line(q.x+q.w-6,q.y+6,q.x+6,q.y+q.h-6,'#94704e',4);}
 for(const q of [].concat(L.spikes||[])){for(let x=q.x;x<q.x+q.w;x+=13){c.fillStyle='#8b9991';c.beginPath();c.moveTo(x,ground);c.lineTo(x+6.5,ground-17);c.lineTo(x+13,ground);c.fill();}}
 if(L.gate&&!unlocked()){rr(L.gate,80,23,ground-80,4,'#829284');for(let y=90;y<ground;y+=16)line(L.gate+4,y,L.gate+19,y,'#aebbaa',2);}
 cpList().forEach((cp,i)=>{const hit=cpHit[i];rr(cp-48,ground-3,96,5,2,hit?'#69ac76':'#b9c5b1');line(cp,ground-72,cp,ground-4,'#8e775e',3);c.fillStyle=hit?'#69ac76':'#b2b8a8';c.beginPath();c.moveTo(cp,ground-72);c.lineTo(cp+30,ground-72);c.lineTo(cp+23,ground-62);c.lineTo(cp+30,ground-52);c.lineTo(cp,ground-52);c.fill();text(hit?'✓ ĐÃ LƯU':'CHECKPOINT',cp,ground-83,11,'#557858','center');});
 (L.pass||[]).forEach((x,i)=>{const hit=psHit[i];line(x,ground-58,x,ground-4,'#8e775e',3);rr(x-34,ground-74,68,20,6,hit?'#cfe5c6':'#efe5cc');text(hit?'✓ QUA KHU':'CỬA KHU →',x,ground-60,10,'#557858','center');});
 drawCampfire(L!==HERO_L);
 if(won){const or=riding;riding=false;try{for(const [p,b] of [[bear,true],[tiger,false]])if(!p.dead){const s=sitPose(p,b);ell(s.x+s.w/2,ground+1,s.w*.45,3,'#00000018');animal(s,b);}}finally{riding=or;}}
 else{const sink=wadeSink();for(const p of [bear,tiger])if(!p.dead&&!(p===tiger&&riding)&&p.grounded&&!(p===bear&&sink))ell(p.x+p.w/2,p.y+p.h+1,p.w*.45,3,'#00000018');
  if(!bear.dead){c.save();c.translate(0,sink);animal(bear,true);c.restore();}if(!tiger.dead){c.save();c.translate(0,riding?sink:0);animal(tiger,false);c.restore();}}
 if(!won)drawFx();
 updateItemFx();drawItemFx();
 drawWater(true);       // lớp mặt nước phủ lên chân Gấu khi lội
 drawObstacles(true);    // trước mặt nhân vật: nước (nhìn thấy phần ngập), đá đang rơi, luồng gió, cảnh báo
 if(!won&&riding)text('♥',bear.x+bear.w+12,tiger.y+13,24,'#d88b83','center');if(markerRole&&!won)drawMarker(markerRole);   // thắng: nhân vật trượt về chỗ ngồi bên lửa nên vòng đánh dấu ở vị trí thật sẽ bị bỏ lại
 c.restore();
}
// Màn cuối của nhóm (Tutorial / Adventure): sau đó về Menu thay vì sang nhóm khác.
// Gợi ý hiện tại: màn dài có một gợi ý cho mỗi đoạn (theo số checkpoint đã mở).
function levelHint(){return L.hints&&L.hints.length?L.hints[Math.min(L.pass&&L.pass.length?stage():hitCount(),L.hints.length-1)]:L.hint;}
function zoneLabel(){if(!L.zoneNames||!L.zoneNames.length)return '';const k=Math.max(0,Math.min(L.zoneNames.length-1,Math.floor((camX+480)/850)));return 'Khu '+(k+1)+'/'+L.zoneNames.length+' · '+L.zoneNames[k];}
function lastInGroup(){return index>=levels.length-1||levels[index+1].group!==L.group;}
function drawHud(){
 if(worldOf(L).theme.cave){const tw=(t,z)=>{c.font='700 '+z+'px system-ui';return c.measureText(t).width;},lw=Math.max(tw((L.id||'')+' / '+L.name.toUpperCase(),17),scoredLevel()?tw('🐻 0000   🐯 0000   ♥ Đội 0000',14):0)+24,zl=zoneLabel(),rw=Math.max(tw('Hồi sinh: 00',15),zl&&!miniOn()?tw(zl,13):0)+24;   // nền nhạt vừa khít chữ: đọc được trên trần đá, che màn chơi ít nhất
  c.save();c.globalAlpha=.78;rr(12,16,lw,scoredLevel()?50:30,12,'#fffaf0');rr(W-12-rw,16,rw,zl&&!miniOn()?50:30,12,'#fffaf0');c.restore();}
 text((L.id||String(index+1).padStart(2,'0'))+' / '+L.name.toUpperCase(),24,35,17);text('Hồi sinh: '+deathCount,936,35,15,'#526950','right');if(scoredLevel()){const g=ledger.score;text('🐻 '+g.bear+'   🐯 '+g.tiger+'   ♥ Đội '+g.team,24,58,14,'#526950');}{const zl=zoneLabel();if(zl&&!won&&!miniOn())text(zl,936,58,13,'#526950','right');}if(won&&!scoredLevel()){rr(210,120,540,216,24,'#fffaf0');text('Cùng nghỉ một chút nào!',480,170,32,'#4c7255','center');text(lastInGroup()?(L.world?'🐻 ♥ 🐯  Hoàn thành màn '+L.id+'!':'🐻 ♥ 🐯  Hoàn thành phần Tutorial!'):'🐻  ♥  🐯',480,lastInGroup()?218:222,lastInGroup()?18:30,'#986b49','center');}/* hàng nút HTML #winBtns nằm ở phần dưới thẻ (app.js) */let msg=won?'Hoàn thành! Không ai bị bỏ lại phía sau.':noticeTime>0?notice:miniOn()&&L.mini?MINI_HELP[L.mini.type||'coin']:L.id==='T05'&&checkpoint&&leverOn&&!plateOn?'Gấu cõng Hổ, giữ D + nhấn W để nhảy qua gai. Sau đó cùng đứng trên nút vàng.':levelHint();setStatus(msg);}
function draw(){if(won&&campView()){drawCampView();return;}campAt=0;drawScene();drawHud();drawMiniHud();}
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
