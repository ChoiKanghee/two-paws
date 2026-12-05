// Two Paws — engine và phần vẽ (v0.4.0).
// Vật lý, dữ liệu 5 màn, animal()/updateMotion() (tạo hình và animation Mochi) giữ nguyên từ v0.3.0.
// Chỉ khác: bỏ các lệnh chạm DOM trong reset()/step()/draw(); thêm setStatus, markerRole, drawMarker.
'use strict';const cv=document.querySelector('#game');let c=cv.getContext('2d');const W=960,H=470,ground=400;const keys=new Set(),pressed=new Set();
const COYOTE=.12,JUMP_BUFFER=.15;
const bear={w:62,h:88,speed:185,jump:420},tiger={w:40,h:48,speed:240,jump:540};
const levels=[
 {name:'Cùng nhau về nhà',hint:'Hổ nhảy lên đầu Gấu, rồi bật lên bục cao để mở cửa.',plat:[{x:450,y:214,w:182,h:19}],lever:{x:557,y:175,w:32,h:39},gate:755,cp:670},
 {name:'Cõng nhau qua sông',hint:'Gấu đi được dưới nước. Hổ phải ngồi trên đầu Gấu để qua sông.',water:{x:300,w:330},cp:690},
 {name:'Gấu khỏe quá',hint:'Gấu đẩy hộp lên nút vàng. Hổ theo cùng đến nhà.',box:{x:280,y:350,w:50,h:50},plate:{x:500,w:66,kind:'box'},gate:690,cp:740},
 {name:'Hổ đi trước nhé',hint:'Hổ chui qua khe hẹp và chạm cần gạt để mở đường cho Gấu.',tunnel:{x:345,y:80,w:140,h:260},lever:{x:535,y:361,w:32,h:39},cp:650},
 {name:'Không bỏ ai lại phía sau',hint:'Hổ bật từ đầu Gấu lên cần gạt để bắc cầu. Cùng vượt gai và đứng lên nút đôi.',plat:[{x:180,y:214,w:120,h:19}],lever:{x:245,y:175,w:32,h:39},pit:{x:350,w:250},spikes:{x:690,w:39},plate:{x:760,w:118,kind:'both'},cp:615}
];
let index=0,L,boxObj,leverOn=false,plateOn=false,riding=false,won=false,detach=0,checkpoint=false,deathCount=0,notice='',noticeTime=0;
function spawn(p,atCheckpoint=false){let x=atCheckpoint?L.cp+(p===bear?-35:10):(p===bear?130:50);Object.assign(p,{x,y:ground-p.h,vy:0,grounded:true,face:1,dead:0,coyote:COYOTE,jumpBuffer:0});}
function reset(){L=levels[index];boxObj=L.box?{...L.box}:null;leverOn=plateOn=riding=won=checkpoint=false;detach=0;deathCount=0;notice='';noticeTime=0;spawn(bear);spawn(tiger);resetMotion();keys.clear();pressed.clear();}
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
function step(dt){if(won){pressed.clear();return}detach=Math.max(0,detach-dt);noticeTime=Math.max(0,noticeTime-dt);for(const p of [bear,tiger])if(p.dead){p.dead=Math.max(0,p.dead-dt);if(p.dead<=.00001){spawn(p,checkpoint);p.motion.x=p.x;p.motion.impact=.12;}}
 let oldBearY=bear.y,oldTigerBottom=tiger.y+tiger.h;if(!bear.dead)physics(bear,dt,'KeyA','KeyD','KeyW');if(!tiger.dead){if(riding){tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.vy=0;tiger.face=bear.face;tiger.grounded=bear.grounded;tiger.coyote=0;tiger.jumpBuffer=0;if(pressed.has('ArrowUp')){riding=false;detach=.23;tiger.vy=-tiger.jump;tiger.grounded=false;tiger.coyote=0;tiger.jumpBuffer=0;pressed.delete('ArrowUp');physics(tiger,dt,'ArrowLeft','ArrowRight','ArrowUp')}}else{physics(tiger,dt,'ArrowLeft','ArrowRight','ArrowUp');if(!bear.dead&&!detach&&tiger.vy>=0&&oldTigerBottom<=oldBearY+4&&tiger.y+tiger.h>=bear.y&&tiger.x+tiger.w>bear.x+7&&tiger.x<bear.x+bear.w-7){riding=true;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.vy=0;tiger.grounded=bear.grounded;tiger.coyote=0;tiger.jumpBuffer=0}}}
 for(const p of [bear,tiger]){if(p.dead)continue;if(p.y>H+20)kill(p,'Rơi xuống vực!');else if(L.spikes&&p.y+p.h>ground-12&&p.x+p.w>L.spikes.x+10&&p.x<L.spikes.x+L.spikes.w-10)kill(p,'Chạm gai!');else if(p===tiger&&L.water&&!riding&&p.y+p.h>ground-18&&p.x+p.w>L.water.x+5&&p.x<L.water.x+L.water.w-5)kill(p,'Hổ rơi xuống nước!');}
 if(L.lever&&!tiger.dead&&!riding&&tiger.grounded&&overlap(tiger,L.lever))leverOn=true;
 if(L.plate){let q=L.plate;if(q.kind==='box'&&boxObj&&boxObj.x+boxObj.w/2>=q.x&&boxObj.x+boxObj.w/2<=q.x+q.w)plateOn=true;if(q.kind==='both'&&inZone(bear,q.x,q.w)&&inZone(tiger,q.x,q.w)&&bear.grounded&&tiger.grounded)plateOn=true;}
 if(!checkpoint&&inZone(bear,L.cp-48,96)&&inZone(tiger,L.cp-48,96)&&bear.grounded&&tiger.grounded&&Math.abs(bear.y+bear.h-ground)<2){checkpoint=true;notice='Checkpoint chung đã kích hoạt!';noticeTime=2;}
 if(unlocked()&&inZone(bear,830,120)&&inZone(tiger,830,120)&&bear.grounded&&tiger.grounded&&Math.abs(bear.y+bear.h-ground)<2){won=true;}pressed.clear();}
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
 let cp=L.cp;rr(cp-48,ground-3,96,5,2,checkpoint?'#69ac76':'#b9c5b1');line(cp,ground-72,cp,ground-4,'#8e775e',3);c.fillStyle=checkpoint?'#69ac76':'#b2b8a8';c.beginPath();c.moveTo(cp,ground-72);c.lineTo(cp+30,ground-72);c.lineTo(cp+23,ground-62);c.lineTo(cp+30,ground-52);c.lineTo(cp,ground-52);c.fill();text(checkpoint?'✓ ĐÃ LƯU':'CHECKPOINT',cp,ground-83,11,'#557858','center');
 rr(831,300,108,100,22,'#779b78');rr(844,314,82,86,15,unlocked()?'#d7e9c6':'#526b57');text('NHÀ',885,340,16,unlocked()?'#526950':'#e6eddf','center');ell(910,360,3,3,'#b29860');text('GẤU + HỔ',885,387,11,unlocked()?'#526950':'#e6eddf','center');
 for(const p of [bear,tiger])if(!p.dead&&!(p===tiger&&riding)&&p.grounded)ell(p.x+p.w/2,p.y+p.h+1,p.w*.45,3,'#00000018');if(!bear.dead)animal(bear,true);if(!tiger.dead)animal(tiger,false);if(riding)text('♥',bear.x+bear.w+12,tiger.y+13,24,'#d88b83','center');if(markerRole)drawMarker(markerRole);
}
function drawHud(){
 text(String(index+1).padStart(2,'0')+' / '+L.name.toUpperCase(),24,35,17);text('Hồi sinh: '+deathCount,936,35,15,'#526950','right');if(won){rr(210,126,540,204,24,'#fffaf0');text(index===levels.length-1?'Hai bạn đã về nhà!':'Cùng nhau vượt qua!',480,200,32,'#4c7255','center');text('🐻  ♥  🐯',480,250,35,'#986b49','center');text(index===levels.length-1?'Hoàn thành cả 5 màn!':'Nhấn Tiếp theo để sang màn mới',480,295,16,'#6a8068','center');}let msg=won?'Hoàn thành! Không ai bị bỏ lại phía sau.':noticeTime>0?notice:index===4&&checkpoint&&leverOn&&!plateOn?'Gấu cõng Hổ, giữ D + nhấn W để nhảy qua gai. Sau đó cùng đứng trên nút vàng.':L.hint;setStatus(msg);}
function draw(){drawScene();drawHud();}

// ---- Menu và sảnh: vẽ lại đúng cảnh nền và nhân vật của game (animal() và drawScene() không đổi), chỉ đổi nơi vẽ ----
const HERO_L={name:'',hint:'',cp:99999};   // màn "trống": chỉ có đồi, mặt đất và ngôi nhà
function heroPose(){   // Hổ ngồi trên đầu Gấu, gần nhà; dùng chính đối tượng bear/tiger để updateMotion() tạo nhịp thở/nảy nhẹ
  index=0;reset();bear.x=690;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.face=bear.face=1;riding=true;resetMotion();
}
function drawHero(ctx,w,h){
  const oc=c,oL=L;c=ctx;L=HERO_L;
  try{ctx.save();const k=w/640;ctx.scale(k,k);ctx.translate(-320,-40);drawScene();ctx.restore();}
  finally{c=oc;L=oL;}
}
function drawAvatar(ctx,w,h,isBear){
  const oc=c,or=riding;c=ctx;riding=false;
  const p=isBear?bear:tiger,k=Math.min((w-10)/(p.w*(isBear?1.2:1.7)),(h-6)/p.h);
  const a={x:(w/k-p.w)/2+(isBear?0:p.w*.18),y:h/k-p.h-3,w:p.w,h:p.h,face:1,motion:{sx:1,sy:1,lift:0}};
  try{ctx.clearRect(0,0,w,h);ctx.save();ctx.scale(k,k);animal(a,isBear);ctx.restore();}
  finally{c=oc;riding=or;}
}
