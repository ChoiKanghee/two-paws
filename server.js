'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const createGame=require('./game-core');
// Randomized Puzzle Engine: mỗi phòng một engine với nguồn seed riêng (server authoritative). TWO_PAWS_SEED: seed cố định cho QA (không đặt = ngẫu nhiên).
const QA_SEED=process.env.TWO_PAWS_SEED===undefined||process.env.TWO_PAWS_SEED===''?null:Number(process.env.TWO_PAWS_SEED)>>>0;
function roomGame(start){const g=createGame(undefined,start);if(QA_SEED!==null)g.setSeed(QA_SEED);else g.seedEntropy(()=>crypto.randomInt(0x100000000)/0x100000000);g.reset();return g;}
const LEVELS=createGame.LEVELS;const GROUP_STARTS=LEVELS.map((l,i)=>i===0||l.group!==LEVELS[i-1].group?i:-1).filter(i=>i>=0);   
const rooms=new Map();const MAX_ROOMS=100, TTL=30*60*1000;
// Giới hạn chống lạm dụng. TRUST_PROXY = số proxy tin cậy phía trước server (0 = không có, dùng IP kết nối trực tiếp).
const MAX_ROOMS_PER_IP=5,CREATE_LIMIT=10,JOIN_LIMIT=30,WINDOW=60*1000,TRUST_PROXY=Math.max(0,Math.floor(Number(process.env.TRUST_PROXY))||0);
const SEC={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const CSP="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
// Chỉ phục vụ đúng các file này trong public/ (không có đường dẫn động nên không có path traversal).
const FILES={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/levels.js':'levels.js','/engine.js':'engine.js','/netsync.js':'netsync.js','/game.js':'game.js','/audio.js':'audio.js','/campsite.js':'campsite.js','/art-v5.js':'art-v5.js','/art-v5.css':'art-v5.css','/app.js':'app.js'};
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const hits=new Map();
function clientIp(req){const addr=req.socket.remoteAddress||'?';if(!TRUST_PROXY)return addr;const f=String(req.headers['x-forwarded-for']||'').split(',').map(s=>s.trim()).filter(Boolean);return f[f.length-TRUST_PROXY]||addr;}
function limited(ip,kind,max){const k=kind+'|'+ip,now=Date.now();let h=hits.get(k);if(!h||now>h.reset){h={n:0,reset:now+WINDOW};hits.set(k,h);}return ++h.n>max;}
function same(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y);}
const id=()=>crypto.randomBytes(24).toString('hex');const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){let c;do{c=Array.from({length:6},()=>alphabet[crypto.randomInt(alphabet.length)]).join('');}while(rooms.has(c));return c;}
// Mạng: mô phỏng 120 Hz; snapshot gửi theo nhịp mô phỏng (SNAP_HZ, mặc định 60 Hz; 120 chia hết). Mỗi snapshot mang `tick`/`st` (thời gian mô phỏng, ms) để client nội suy,
// `rev` (tăng khi trạng thái nhảy cóc: reset/next/retry/đổi trạng thái sẵn sàng) và `ack` (seq input cuối cùng đã áp vào mô phỏng của từng người).
const TICK_HZ=120,SNAP_HZ=Math.min(120,Math.max(10,Math.floor(Number(process.env.SNAP_HZ))||60)),SNAP_DIV=Math.max(1,Math.round(TICK_HZ/SNAP_HZ));
const diag={t0:Date.now(),loopAvg:0,loopMax:0,loopWinMax:0,ticks:0,snaps:0,sent:0,bytes:0,deltaMsgs:0,skipped:0,inFrames:0,inDup:0,inStale:0};
const {createSnapEncoder}=require('./public/netsync.js');
function slot(){return {token:id(),res:null,last:0,seq:0,ack:0,q:[],delta:false,needFull:true};}
function ready(r){return !!(r.bear?.res&&r.tiger?.res);}
// Campsite v2 · Ready System: ready theo VAI trong phòng, gắn với `camp.e` (epoch: tăng mỗi lần sang màn / chơi lại / về cờ) nên ready cũ không thể áp sang màn mới,
// và `next` mang epoch chỉ chuyển màn đúng một lần (gửi trùng/đến muộn → bỏ qua). Mất kết nối = hủy ready của người đó. Thời gian màn = số tick mô phỏng
// (server chỉ tick khi đủ hai người) từ đầu màn tới lúc thắng; `retry` giữ đồng hồ (cùng lượt chơi), `reset`/`next` bắt đầu lại.
function campNew(r,clock){r.camp={e:r.camp.e+1,bear:false,tiger:false};r.wonTick=null;if(clock)r.t0=r.tick;}
function campInfo(r){return {e:r.camp.e,bear:r.camp.bear,tiger:r.camp.tiger,ms:r.wonTick==null?null:Math.round((r.wonTick-r.t0)*1000/TICK_HZ)};}
function auth(body){const r=rooms.get(body.code);if(!r)throw Object.assign(Error('Phòng không tồn tại hoặc đã hết hạn.'),{status:404});const role=['bear','tiger'].find(k=>same(r[k]?.token,body.token));if(!role)throw Object.assign(Error('Phiên chơi không hợp lệ.'),{status:403});return {r,role,p:r[role]};}
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...SEC});res.end(JSON.stringify(data));}
function broadcast(r){const rd=ready(r);if(rd!==r.wasReady){r.wasReady=rd;r.rev++;}const gs=r.game.snapshot();if(gs.won&&r.wonTick==null)r.wonTick=r.tick;const head=JSON.stringify({ready:rd,tick:r.tick,st:r.tick*1000/TICK_HZ,rev:r.rev,ack:{bear:r.bear?.ack||0,tiger:r.tiger?.ack||0},players:{bear:!!r.bear?.res,tiger:!!r.tiger?.res,tigerJoined:!!r.tiger},...(gs.won?{camp:campInfo(r)}:{})}).slice(0,-1);
// Multiplayer Smoothness v2: client bật `d=1` nhận DELTA (chỉ phần game đổi so với tin trước của phòng, netsync.createSnapEncoder); kết nối mới hoặc vừa lỡ một tin (nghẽn) nhận bản đầy đủ.
// Client cũ / không có d=1: luôn nhận bản đầy đủ như trước. Mọi người trong phòng đi qua CÙNG chuỗi trạng thái nên một bản gốc cho cả phòng là đủ.
const gd=r.enc.encode(gs);let full=null,delta=null;const fullMsg=()=>full||(full='data: '+head+',"game":'+JSON.stringify(gs)+'}\n\n'),deltaMsg=()=>delta||(delta='data: '+head+',"gd":'+JSON.stringify(gd)+'}\n\n');
diag.snaps++;for(const role of ['bear','tiger']){const p=r[role];if(!p?.res||p.res.destroyed||p.res.writableEnded)continue;if(p.res.writableNeedDrain){p.needFull=true;diag.skipped++;continue;}const useDelta=p.delta&&!p.needFull&&gd;const m=useDelta?deltaMsg():fullMsg();p.res.write(m);p.needFull=false;diag.bytes+=m.length;diag.sent++;if(useDelta)diag.deltaMsgs++;}}
// Input: một frame {seq,held[3],jump,skill?} hoặc `frames:[…]` (client gửi lại mọi frame chưa được xác nhận nên mất/đảo gói cũng không mất nhấn nhảy/kỹ năng).
const okFrame=f=>f&&Array.isArray(f.held)&&f.held.length===3&&f.held.every(v=>typeof v==='boolean')&&Number.isSafeInteger(f.seq)&&typeof f.jump==='boolean'&&(f.skill===undefined||typeof f.skill==='boolean')&&(f.rev===undefined||Number.isSafeInteger(f.rev));
function frames(b){if(b.frames!==undefined){if(!Array.isArray(b.frames)||b.frames.length>32||!b.frames.every(okFrame))return null;return b.frames;}return okFrame(b)?[b]:null;}
// Frame vào hàng đợi, mỗi tick mô phỏng áp MỘT frame (đuôi hàng dài thì áp nhanh hơn): hai lần nhấn nhảy liên tiếp luôn nằm ở hai tick khác nhau, không bị gộp.
function ingest(r,p,role,fr){diag.inFrames+=fr.length;p.last=Date.now();if(!ready(r)){p.q.length=0;for(const f of fr)if(f.seq>p.seq)p.seq=f.seq;p.ack=p.seq;r.game.release(role);return;}
// Frame mang `rev` cũ hơn đời hiện tại của phòng (gửi trước reset/retry/next/đổi kết nối, đến muộn hoặc được gửi lại) bị bỏ, vẫn đánh dấu đã nhận để client ngừng gửi lại.
for(const f of fr.slice().sort((a,c)=>a.seq-c.seq)){if(f.seq<=p.seq){diag.inDup++;continue;}if(f.rev!==undefined&&f.rev<r.rev){p.seq=f.seq;diag.inStale++;if(!p.q.length)p.ack=p.seq;continue;}p.seq=f.seq;p.q.push({seq:f.seq,held:f.held,jump:f.jump,skill:f.skill===true});}
if(p.q.length>48)p.q=p.q.filter((f,i)=>f.jump||f.skill||i===p.q.length-1);}
// Hàng đợi dài thì áp tối đa 3 frame/tick để bắt kịp, nhưng mỗi tick chỉ một frame có sự kiện (nhảy/kỹ năng): engine gộp sự kiện cùng tick (Set), nên hai lần nhảy trong một tick sẽ mất Nhảy kép.
function drain(r){for(const role of ['bear','tiger']){const p=r[role],q=p.q;if(!q.length)continue;let n=q.length>12?3:q.length>5?2:1,ev=false;while(n--&&q.length){const f=q[0],has=!!(f.jump||f.skill);if(has&&ev)break;q.shift();r.game.input(role,f.held,f.jump,f.skill);p.ack=f.seq;if(has)ev=true;}}}
async function body(req){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>8192)throw Object.assign(Error('Yêu cầu quá lớn'),{status:413});chunks.push(c);}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{throw Object.assign(Error('JSON không hợp lệ'),{status:400});}}
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(req.method==='GET'&&u.pathname==='/local.html'){res.writeHead(302,{Location:'/','Cache-Control':'no-store',...SEC});return res.end();}
if(req.method==='GET'&&Object.hasOwn(FILES,u.pathname)){const file=FILES[u.pathname],ext=path.extname(file);res.writeHead(200,{'Content-Type':TYPES[ext],'Cache-Control':'no-cache',...(ext==='.html'?{'Content-Security-Policy':CSP}:{}),...SEC});const f=fs.createReadStream(path.join(__dirname,'public',file));f.on('error',()=>res.destroy());return f.pipe(res);}
if(req.method==='GET'&&u.pathname==='/api/diag'){const up=(Date.now()-diag.t0)/1000;return reply(res,200,{tickHz:TICK_HZ,snapHz:SNAP_HZ,rooms:rooms.size,uptimeS:Math.round(up),loopAvgMs:+diag.loopAvg.toFixed(2),loopMaxMs:+diag.loopMax.toFixed(1),ticksPerSec:+(diag.ticks/Math.max(1,up)).toFixed(1),snapsPerSec:+(diag.snaps/Math.max(1,up)).toFixed(1),avgSnapBytes:diag.sent?Math.round(diag.bytes/diag.sent):0,deltaShare:diag.sent?+(diag.deltaMsgs/diag.sent).toFixed(3):0,skippedWrites:diag.skipped,inFrames:diag.inFrames,inDup:diag.inDup,inStale:diag.inStale});}
if(req.method==='GET'&&u.pathname==='/healthz'){res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store',...SEC});return res.end('ok');}
if(req.method==='GET'&&u.pathname==='/api/events'){const {r,role,p}=auth(Object.fromEntries(u.searchParams));if(p.res)p.res.end();r.game.release(role);p.q.length=0;p.res=res;p.delta=u.searchParams.get('d')==='1';p.needFull=true;p.last=Date.now();r.touched=Date.now();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no',...SEC});res.flushHeaders();res.on('error',()=>{});res.on('close',()=>{if(p.res!==res)return;p.res=null;r.game.release(role);r.camp[role]=false;r.touched=Date.now();broadcast(r);});broadcast(r);return;}
if(req.method!=='POST'||!u.pathname.startsWith('/api/'))return reply(res,404,{error:'Không tìm thấy'});const b=await body(req);const action=u.pathname.slice(5);const ip=clientIp(req);
if(action==='create'){if(limited(ip,'create',CREATE_LIMIT))return reply(res,429,{error:'Thao tác quá nhanh. Hãy thử lại sau ít phút.'});if(rooms.size>=MAX_ROOMS)return reply(res,503,{error:'Server đang đầy.'});if([...rooms.values()].filter(x=>x.ip===ip).length>=MAX_ROOMS_PER_IP)return reply(res,429,{error:'Bạn đang có quá nhiều phòng. Hãy rời phòng cũ hoặc đợi vài phút.'});const start=b.start===undefined?0:b.start;if(!GROUP_STARTS.includes(start))return reply(res,400,{error:'Màn bắt đầu không hợp lệ.'});const r={code:code(),ip,bear:slot(),tiger:null,game:roomGame(start),touched:Date.now(),tick:0,rev:0,wasReady:false,camp:{e:1,bear:false,tiger:false},t0:0,wonTick:null,enc:createSnapEncoder()};rooms.set(r.code,r);return reply(res,200,{code:r.code,role:'bear',token:r.bear.token});}
if(action==='join'){if(limited(ip,'join',JOIN_LIMIT))return reply(res,429,{error:'Thao tác quá nhanh. Hãy thử lại sau ít phút.'});const r=rooms.get(b.code);if(!r)return reply(res,404,{error:'Không tìm thấy phòng.'});if(r.tiger)return reply(res,409,{error:'Phòng đã đủ 2 người.'});r.tiger=slot();r.touched=Date.now();return reply(res,200,{code:r.code,role:'tiger',token:r.tiger.token});}
const {r,role,p}=auth(b);r.touched=Date.now();if(action==='resume')return reply(res,200,{code:r.code,role,token:p.token});
if(action==='ping')return reply(res,200,{ok:true,st:r.tick*1000/TICK_HZ});
if(action==='input'){const fr=frames(b);if(!fr)return reply(res,400,{error:'Input không hợp lệ.'});ingest(r,p,role,fr);return reply(res,200,{ok:true,ack:p.ack,seq:p.seq});}
if(action==='leave'){r.game.release(role);r.camp[role]=false;if(p.res){const old=p.res;p.res=null;old.end();}if(role==='tiger')r.tiger=null;else{const t=r.tiger?.res;if(t){r.tiger.res=null;t.end();}rooms.delete(r.code);}broadcast(r);return reply(res,200,{ok:true});}
if(action==='ready'){if(typeof b.on!=='boolean'||!Number.isSafeInteger(b.epoch))return reply(res,400,{error:'Yêu cầu không hợp lệ.'});if(b.epoch!==r.camp.e)return reply(res,409,{error:'Lượt nghỉ này đã kết thúc.',stale:true,camp:campInfo(r)});if(!r.game.snapshot().won)return reply(res,409,{error:'Màn chưa hoàn thành.'});if(r.camp[role]!==b.on){r.camp[role]=b.on;broadcast(r);}return reply(res,200,{ok:true,camp:campInfo(r)});}
if(action==='warp'){if(!ready(r))return reply(res,409,{error:'Cần đủ hai người.'});const ok=r.game.warpGoal();if(ok){for(const k of ['bear','tiger'])if(r[k])r[k].q.length=0;r.rev++;broadcast(r);}return reply(res,200,{ok});}   /* lối tắt nội bộ: luật nằm ở engine.warpGoal (chỉ khi Hổ trên đầu Gấu) */
if(action==='reset'||action==='next'||action==='retry'){if(!ready(r))return reply(res,409,{error:'Cần đủ hai người.'});
if(action==='next'){if(b.epoch!==undefined&&(!Number.isSafeInteger(b.epoch)||b.epoch!==r.camp.e))return reply(res,200,{ok:true,stale:true});const gs=r.game.snapshot();if(!gs.won)return reply(res,409,{error:'Màn chưa hoàn thành.'});if(LEVELS[gs.index].world&&(b.epoch===undefined||!(r.camp.bear&&r.camp.tiger)))return reply(res,409,{error:'Cần cả hai bạn sẵn sàng.'});}
if(action==='retry'&&r.game.snapshot().won)return reply(res,200,{ok:true});r.game[action]();r.rev++;campNew(r,action!=='retry');for(const k of ['bear','tiger'])if(r[k])r[k].q.length=0;broadcast(r);return reply(res,200,{ok:true});}
return reply(res,404,{error:'Không tìm thấy'});
}catch(e){if(!res.headersSent)reply(res,e.status||500,{error:e.status?e.message:'Lỗi server'});else res.end();}});
let last=performance.now(),acc=0;setInterval(()=>{const t=performance.now(),lag=t-last;diag.loopAvg+=(lag-diag.loopAvg)*.02;if(lag>diag.loopMax)diag.loopMax=lag;acc+=Math.min(.1,lag/1000);last=t;const now=Date.now();while(acc>=1/TICK_HZ){diag.ticks++;for(const r of rooms.values())if(ready(r)){for(const role of ['bear','tiger'])if(now-r[role].last>1800){r.game.release(role);r[role].q.length=0;}drain(r);r.game.step(1/TICK_HZ);r.tick++;if(r.tick%SNAP_DIV===0)broadcast(r);}acc-=1/TICK_HZ;}},8);
// Mất kết nối giữa mini game: server ngừng tick (đồng hồ ván dừng, nối lại chơi tiếp đúng giờ). Mất quá MINI_DROP_MS thì hủy ván, không thưởng, đưa cả hai về chỗ vào.
const MINI_DROP_MS=5000;
setInterval(()=>{const now=Date.now();for(const [k,r] of rooms){if(ready(r)){r.lostAt=0;continue;}if(!r.lostAt)r.lostAt=now;if(now-r.touched>TTL){for(const role of ['bear','tiger'])r[role]?.res?.end();rooms.delete(k);continue;}if(r.tiger&&now-r.lostAt>MINI_DROP_MS&&r.game.cancelMini()){r.rev++;for(const q of ['bear','tiger'])if(r[q])r[q].q.length=0;}broadcast(r);}},100);
setInterval(()=>{const now=Date.now();for(const [k,h] of hits)if(now>h.reset)hits.delete(k);},WINDOW).unref();
const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log('Two Paws: http://localhost:'+port));
