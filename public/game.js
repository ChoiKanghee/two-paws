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
  const e=(now-winAt)/1000;if(e<.9){c.globalAlpha=1-e/.9;c.strokeStyle='#ffd76a';c.lineWidth=4;c.beginPath();c.ellipse(fx,fy-24,22+e*190,12+e*100,0,0,Math.PI*2);c.stroke();}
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
function drawLever(q,on){rr(q.x+2,q.y+29,28,10,3,'#637e65');line(q.x+16,q.y+29,q.x+(on?26:5),q.y+7,'#6f6759',5);ell(q.x+(on?26:5),q.y+7,7,7,on?'#6baf73':'#dc9a55');text(on?'ĐÃ MỞ':'CẦN GẠT',q.x+16,q.y-12,14,'#526950','center');}
// Hiệu ứng kỹ năng (chỉ là hình vẽ): vệt Dash, đường dậm và sóng chấn động của Slam, khói nhảy kép.
function drawFx(){
 if(!tiger.dead&&tiger.dash>0){c.save();for(let i=1;i<=3;i++){c.globalAlpha=.26-.06*i;animal({...tiger,x:tiger.x-(tiger.face||1)*i*15},false);}c.restore();}
 if(!bear.dead&&bear.slam){c.save();c.globalAlpha=.55;for(const dx of[-14,0,14])line(bear.x+bear.w/2+dx,bear.y-30-Math.abs(dx),bear.x+bear.w/2+dx,bear.y-6,'#b58a63',3);c.restore();}
 if(slamAt&&slamAt.t>0){const e=.5-slamAt.t;c.save();c.globalAlpha=Math.min(1,slamAt.t*2.4);c.strokeStyle='#e0a06a';c.lineWidth=4;c.beginPath();c.ellipse(slamAt.x,slamAt.y-2,12+e*260,4+e*42,0,0,Math.PI*2);c.stroke();c.restore();}
 for(const p of[bear,tiger]){const m=p.motion;if(m&&m.puff>0&&!p.dead){const e=1-m.puff/.35;c.save();c.globalAlpha=(1-e)*.75;ell(m.px,m.py,8+e*24,3+e*8,'#ffffff');ell(m.px-12-e*10,m.py-2,3+e*5,2+e*3,'#ffffff');ell(m.px+12+e*10,m.py-2,3+e*5,2+e*3,'#ffffff');c.restore();}}
}
function drawScene(){
 updateCam();const o1=camX*.25,o2=camX*.45;
 c.fillStyle='#e7efdf';c.fillRect(0,0,W,H);ell(790,80,38,38,'#f7df9f');
 c.fillStyle='#d0dfc7';c.beginPath();c.moveTo(0,315);for(let x=0;x<=960;x+=120)c.lineTo(x,200+Math.sin((x+o1)*.013)*75);c.lineTo(960,470);c.lineTo(0,470);c.fill();
 c.fillStyle='#bcd1b1';c.beginPath();c.moveTo(0,360);for(let x=0;x<=960;x+=60)c.lineTo(x,345+Math.sin((x+o2)*.012)*25);c.lineTo(960,470);c.lineTo(0,470);c.fill();
 c.save();c.translate(-camX,0);
 if(L.floors){const fl=[...L.floors].sort((a,b)=>a.x-b.x);for(let i=0;i<fl.length-1;i++){const a=fl[i].x+fl[i].w,b=fl[i+1].x;if(b>a){rr(a,ground,b-a,70,0,'#5c6d65');if(b-a>=120)text('VỰC SÂU',(a+b)/2,ground+54,14,'#e0e7d8','center');}}}
 for(const f of floors()){rr(f.x,ground,f.w,70,0,'#a78b6f');rr(f.x,ground,f.w,10,3,'#779a69');for(let x=f.x+25;x<f.x+f.w-4;x+=83){line(x,ground+2,x-3,ground-7,'#88a976',2);line(x,ground+2,x+6,ground-5,'#88a976',2)}}
 for(const q of [].concat(L.water||[])){rr(q.x,ground-22,q.w,92,0,'#8dc5d1');for(let x=q.x+7;x<q.x+q.w-8;x+=35){line(x,ground-15,x+16,ground-15,'#bce1df',2);}if(q.w>=200)text('Gấu cõng Hổ qua nước',q.x+q.w/2,ground+39,14,'#386e7b','center');}
 if(L.pit){let q=L.pit;if(leverOn){rr(q.x,ground,q.w,14,3,'#ba976b');for(let x=q.x+12;x<q.x+q.w;x+=24)line(x,ground+2,x,ground+12,'#8e6e4d',2);}else{rr(q.x,ground,q.w,70,0,'#5c6d65');text('VỰC SÂU',q.x+q.w/2,ground+38,14,'#e0e7d8','center');}}
 for(const q of L.plat||[]){rr(q.x,q.y,q.w,q.h,5,'#a88d6f');rr(q.x,q.y,q.w,6,3,'#779a69');}
 for(const q of L.walls||[]){
  if(q.on){if(cond(q.on)){rr(q.x,q.y,q.w,q.h,4,'#829284');for(let y=q.y+10;y<q.y+q.h;y+=16)line(q.x+4,y,q.x+q.w-4,y,'#aebbaa',2);}continue;}
  rr(q.x,q.y,q.w,q.h,6,'#a19e86');if(q.y>0)rr(q.x,q.y,q.w,7,4,'#779a69');for(let y=q.y+(q.y>0?32:30);y<q.y+q.h-6;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);
 }
 if(L.tunnel&&!leverOn){let q=L.tunnel;rr(q.x,q.y,q.w,q.h,7,'#a19e86');for(let y=q.y+30;y<q.y+q.h;y+=30)line(q.x+6,y,q.x+q.w-6,y,'#8f8d75',2);text('LỐI NHỎ',q.x+q.w/2,q.y+32,15,'#f9f5e7','center');}
 if(L.lever)drawLever(L.lever,leverOn);
 (L.levers||[]).forEach((q,i)=>drawLever(q,!!lvOn[i]));
 if(L.plate){let q=L.plate;rr(q.x,ground-5,q.w,7,3,plateOn?'#70ae76':'#e3b357');text(plateOn?'ĐÃ BẬT':q.kind==='box'?'HỘP':'GẤU + HỔ',q.x+q.w/2,ground+28,12,'#fff5de','center');}
 (L.pads||[]).forEach((q,i)=>{const y=q.y||ground,on=!!padOn[i];rr(q.x,y-5,q.w,7,3,on?'#70ae76':'#e3b357');text(on?'ĐANG GIỮ':'NÚT GIỮ',q.x+q.w/2,y-14,11,'#6a7f5f','center');});
 (L.slamPads||[]).forEach((q,i)=>{const y=q.y||ground,on=!!swOn[i];rr(q.x,y-6,q.w,8,4,on?'#70ae76':'#e08f5f');text(on?'ĐÃ BẬT':'GẤU DẬM XUỐNG',q.x+q.w/2,y-14,11,'#6a7f5f','center');});
 (L.cracks||[]).forEach((q,i)=>{if(crkOn[i])return;rr(q.x,q.y,q.w,q.h,3,'#c9b27c');line(q.x+q.w*.2,q.y+2,q.x+q.w*.35,q.y+q.h-2,'#9d8754',2);line(q.x+q.w*.65,q.y+2,q.x+q.w*.55,q.y+q.h-2,'#9d8754',2);});
 (L.bridges||[]).forEach((q,i)=>{const b=br[i];const on=b&&b.on,blink=on&&b.warn>0&&Math.floor(performance.now()/90)%2===0;c.save();c.globalAlpha=on?(blink?.3:1):.22;rr(q.x,q.y,q.w,q.h,q.kind==='step'?4:3,'#ba976b');for(let x=q.x+12;x<q.x+q.w-4;x+=24)line(x,q.y+2,x,q.y+q.h-2,'#8e6e4d',2);c.restore();});
 if(boxObj){let q=boxObj;rr(q.x,q.y,q.w,q.h,4,'#bf976a');line(q.x+6,q.y+6,q.x+q.w-6,q.y+q.h-6,'#94704e',4);line(q.x+q.w-6,q.y+6,q.x+6,q.y+q.h-6,'#94704e',4);}
 for(const q of [].concat(L.spikes||[])){for(let x=q.x;x<q.x+q.w;x+=13){c.fillStyle='#8b9991';c.beginPath();c.moveTo(x,ground);c.lineTo(x+6.5,ground-17);c.lineTo(x+13,ground);c.fill();}}
 if(L.gate&&!unlocked()){rr(L.gate,80,23,ground-80,4,'#829284');for(let y=90;y<ground;y+=16)line(L.gate+4,y,L.gate+19,y,'#aebbaa',2);}
 cpList().forEach((cp,i)=>{const hit=cpHit[i];rr(cp-48,ground-3,96,5,2,hit?'#69ac76':'#b9c5b1');line(cp,ground-72,cp,ground-4,'#8e775e',3);c.fillStyle=hit?'#69ac76':'#b2b8a8';c.beginPath();c.moveTo(cp,ground-72);c.lineTo(cp+30,ground-72);c.lineTo(cp+23,ground-62);c.lineTo(cp+30,ground-52);c.lineTo(cp,ground-52);c.fill();text(hit?'✓ ĐÃ LƯU':'CHECKPOINT',cp,ground-83,11,'#557858','center');});
 drawCampfire(L!==HERO_L);
 if(won){const or=riding;riding=false;try{for(const [p,b] of [[bear,true],[tiger,false]])if(!p.dead){const s=sitPose(p,b);ell(s.x+s.w/2,ground+1,s.w*.45,3,'#00000018');animal(s,b);}}finally{riding=or;}}
 else{for(const p of [bear,tiger])if(!p.dead&&!(p===tiger&&riding)&&p.grounded)ell(p.x+p.w/2,p.y+p.h+1,p.w*.45,3,'#00000018');if(!bear.dead)animal(bear,true);if(!tiger.dead)animal(tiger,false);}
 if(!won)drawFx();
 if(!won&&riding)text('♥',bear.x+bear.w+12,tiger.y+13,24,'#d88b83','center');if(markerRole&&!won)drawMarker(markerRole);   // thắng: nhân vật trượt về chỗ ngồi bên lửa nên vòng đánh dấu ở vị trí thật sẽ bị bỏ lại
 c.restore();
}
// Màn cuối của nhóm (Tutorial / Adventure): sau đó về Menu thay vì sang nhóm khác.
// Gợi ý hiện tại: màn dài có một gợi ý cho mỗi đoạn (theo số checkpoint đã mở).
function levelHint(){return L.hints?L.hints[Math.min(hitCount(),L.hints.length-1)]:L.hint;}
function lastInGroup(){return index>=levels.length-1||levels[index+1].group!==L.group;}
function drawHud(){
 text((L.id||String(index+1).padStart(2,'0'))+' / '+L.name.toUpperCase(),24,35,17);text('Hồi sinh: '+deathCount,936,35,15,'#526950','right');if(won){rr(210,126,540,204,24,'#fffaf0');text('Cùng nghỉ một chút nào!',480,200,32,'#4c7255','center');text('🐻  ♥  🐯',480,250,35,'#986b49','center');text(lastInGroup()?(L.group==='adventure'?'Hoàn thành màn '+L.id+'!':'Hoàn thành phần Tutorial!'):'Nhấn "Đi tiếp thôi!" để sang màn mới',480,295,16,'#6a8068','center');}let msg=won?'Hoàn thành! Không ai bị bỏ lại phía sau.':noticeTime>0?notice:L.id==='T05'&&checkpoint&&leverOn&&!plateOn?'Gấu cõng Hổ, giữ D + nhấn W để nhảy qua gai. Sau đó cùng đứng trên nút vàng.':levelHint();setStatus(msg);}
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
