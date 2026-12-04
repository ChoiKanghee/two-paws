'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const createGame=require('./game-core');const rooms=new Map();const MAX_ROOMS=100, TTL=30*60*1000;
const id=()=>crypto.randomBytes(24).toString('hex');const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){let c;do{c=Array.from({length:6},()=>alphabet[crypto.randomInt(alphabet.length)]).join('');}while(rooms.has(c));return c;}
function slot(){return {token:id(),res:null,last:0,seq:0};}
function ready(r){return !!(r.bear?.res&&r.tiger?.res);}
function auth(body){const r=rooms.get(body.code);if(!r)throw Object.assign(Error('Phòng không tồn tại hoặc đã hết hạn.'),{status:404});const role=['bear','tiger'].find(k=>r[k]?.token===body.token);if(!role)throw Object.assign(Error('Phiên chơi không hợp lệ.'),{status:403});return {r,role,p:r[role]};}
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function broadcast(r){const msg='data: '+JSON.stringify({ready:ready(r),game:r.game.snapshot()})+'\n\n';for(const role of ['bear','tiger']){const p=r[role];if(p?.res&&!p.res.destroyed&&!p.res.writableNeedDrain)p.res.write(msg);}}
async function body(req){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>8192)throw Object.assign(Error('Yêu cầu quá lớn'),{status:413});chunks.push(c);}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{throw Object.assign(Error('JSON không hợp lệ'),{status:400});}}
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(req.method==='GET'&&['/','/index.html','/local.html'].includes(u.pathname)){const file=u.pathname==='/local.html'?'local.html':'index.html';res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});return fs.createReadStream(path.join(__dirname,'public',file)).pipe(res);}
if(req.method==='GET'&&u.pathname==='/api/events'){const {r,role,p}=auth(Object.fromEntries(u.searchParams));if(p.res)p.res.end();r.game.release(role);p.res=res;p.last=Date.now();r.touched=Date.now();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();res.on('close',()=>{if(p.res!==res)return;p.res=null;r.game.release(role);r.touched=Date.now();broadcast(r);});broadcast(r);return;}
if(req.method!=='POST'||!u.pathname.startsWith('/api/'))return reply(res,404,{error:'Không tìm thấy'});const b=await body(req);const action=u.pathname.slice(5);
if(action==='create'){if(rooms.size>=MAX_ROOMS)return reply(res,503,{error:'Server đang đầy.'});const r={code:code(),bear:slot(),tiger:null,game:createGame(),touched:Date.now()};rooms.set(r.code,r);return reply(res,200,{code:r.code,role:'bear',token:r.bear.token});}
if(action==='join'){const r=rooms.get(b.code);if(!r)return reply(res,404,{error:'Không tìm thấy phòng.'});if(r.tiger)return reply(res,409,{error:'Phòng đã đủ 2 người.'});r.tiger=slot();r.touched=Date.now();return reply(res,200,{code:r.code,role:'tiger',token:r.tiger.token});}
const {r,role,p}=auth(b);r.touched=Date.now();if(action==='resume')return reply(res,200,{code:r.code,role,token:p.token});
if(action==='input'){if(!Array.isArray(b.held)||b.held.length!==3||b.held.some(v=>typeof v!=='boolean')||!Number.isSafeInteger(b.seq)||typeof b.jump!=='boolean')return reply(res,400,{error:'Input không hợp lệ.'});if(b.seq>p.seq){p.seq=b.seq;p.last=Date.now();if(ready(r))r.game.input(role,b.held,b.jump);else r.game.release(role);}return reply(res,200,{ok:true});}
if(action==='leave'){r.game.release(role);if(p.res){const old=p.res;p.res=null;old.end();}if(role==='tiger')r.tiger=null;else{if(r.tiger?.res)r.tiger.res.end();rooms.delete(r.code);}broadcast(r);return reply(res,200,{ok:true});}
if(action==='reset'||action==='next'){if(!ready(r))return reply(res,409,{error:'Cần đủ hai người.'});r.game[action]();broadcast(r);return reply(res,200,{ok:true});}
return reply(res,404,{error:'Không tìm thấy'});
}catch(e){if(!res.headersSent)reply(res,e.status||500,{error:e.status?e.message:'Lỗi server'});else res.end();}});
let last=performance.now(),acc=0;setInterval(()=>{const t=performance.now();acc+=Math.min(.1,(t-last)/1000);last=t;const now=Date.now();while(acc>=1/120){for(const r of rooms.values())if(ready(r)){for(const role of ['bear','tiger'])if(now-r[role].last>1800)r.game.release(role);r.game.step(1/120);}acc-=1/120;}},8);
setInterval(()=>{const now=Date.now();for(const [k,r] of rooms){if(!ready(r)&&now-r.touched>TTL){for(const role of ['bear','tiger'])r[role]?.res?.end();rooms.delete(k);}else broadcast(r);}},1000/30);
const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log('Two Paws: http://localhost:'+port));
