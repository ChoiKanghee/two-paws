'use strict';
module.exports=function createGame(levelsOverride){   // levelsOverride chỉ dùng cho test; chạy thật gọi createGame()
const W=960,H=470,ground=400;const keys=new Set(),pressed=new Set();
const COYOTE=.12,JUMP_BUFFER=.15;
const bear={w:62,h:88,speed:185,jump:420},tiger={w:40,h:48,speed:240,jump:540};
const levels=levelsOverride||[
 {name:'Cùng nhau đến bên lửa',hint:'Hổ nhảy lên đầu Gấu, rồi bật lên bục cao để mở đường.',plat:[{x:450,y:214,w:182,h:19}],lever:{x:557,y:175,w:32,h:39},gate:755,cp:670},
 {name:'Cõng nhau qua sông',hint:'Gấu đi được dưới nước. Hổ phải ngồi trên đầu Gấu để qua sông.',water:{x:300,w:330},cp:690},
 {name:'Gấu khỏe quá',hint:'Gấu đẩy hộp lên nút vàng. Hổ theo cùng đến lửa trại.',box:{x:280,y:350,w:50,h:50},plate:{x:500,w:66,kind:'box'},gate:690,cp:740},
 {name:'Hổ đi trước nhé',hint:'Hổ chui qua khe hẹp và chạm cần gạt để mở đường cho Gấu.',tunnel:{x:345,y:80,w:140,h:260},lever:{x:535,y:361,w:32,h:39},cp:650},
 {name:'Không bỏ ai lại phía sau',hint:'Hổ bật từ đầu Gấu lên cần gạt để bắc cầu. Cùng vượt gai và đứng lên nút đôi.',plat:[{x:180,y:214,w:120,h:19}],lever:{x:245,y:175,w:32,h:39},pit:{x:350,w:250},spikes:{x:690,w:39},plate:{x:760,w:118,kind:'both'},cp:615}
];
let index=0,L,boxObj,leverOn=false,plateOn=false,riding=false,won=false,detach=0,checkpoint=false,cpHit=[],deathCount=0,notice='',noticeTime=0;
function spawn(p,atCheckpoint=false){let x=atCheckpoint?respawnX()+(p===bear?-35:10):(p===bear?130:50);Object.assign(p,{x,y:ground-p.h,vy:0,grounded:true,face:1,dead:0,coyote:COYOTE,jumpBuffer:0});}
function reset(){L=levels[index];boxObj=L.box?{...L.box}:null;leverOn=plateOn=riding=won=checkpoint=false;cpHit=cpList().map(()=>false);detach=0;deathCount=0;notice='';noticeTime=0;spawn(bear);spawn(tiger);for(const p of [bear,tiger])p.motion={};keys.clear();pressed.clear();}
function next(){if(!won)return;index=(index+1)%levels.length;reset();}
reset();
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

const controls={bear:['KeyA','KeyD','KeyW'],tiger:['ArrowLeft','ArrowRight','ArrowUp']};
function input(role,held,jump){const b=controls[role];for(let i=0;i<3;i++){if(held[i])keys.add(b[i]);else keys.delete(b[i]);}if(jump)pressed.add(b[2]);}
function release(role){input(role,[false,false,false],false);pressed.delete(controls[role][2]);const p=role==='bear'?bear:tiger;p.jumpBuffer=0;}
function snapshot(){const player=p=>({x:p.x,y:p.y,vy:p.vy,face:p.face,grounded:p.grounded,dead:p.dead});return {index,bear:player(bear),tiger:player(tiger),boxObj,leverOn,plateOn,riding,won,checkpoint,cpHit:[...cpHit],deathCount,notice,noticeTime};}
return {step,reset,next,input,release,snapshot};};
