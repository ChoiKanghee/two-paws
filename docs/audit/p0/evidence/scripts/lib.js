const { chromium } = require('playwright-core');const { spawn } = require('child_process');const path=require('path');
const ROOT='E:/Two Paws';const S=path.join(__dirname,'..');let ip=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function server(port,env={}){const p=spawn(process.execPath,[ROOT+'/server.js'],{env:{...process.env,PORT:String(port),TRUST_PROXY:'1',...env},stdio:['ignore','pipe','inherit']});await new Promise(r=>p.stdout.once('data',r));return p;}
async function ctx(b,o={}){const {init,...r}=o;const c=await b.newContext({viewport:{width:1366,height:768},extraHTTPHeaders:{'X-Forwarded-For':'10.9.0.'+(++ip)},...r});if(init)await c.addInitScript(init);return c;}
async function page(c,url,o={}){const p=await c.newPage();p.errs=[];p.cons=[];p.bad=[];p.on('pageerror',e=>p.errs.push(String(e)));p.on('console',m=>{if(/error|warning/.test(m.type()))p.cons.push(m.type()+': '+m.text());});p.on('response',r=>{if(r.status()>=400)p.bad.push(r.status()+' '+r.url());});if(url)await p.goto(url);return p;}
const results=[];async function t(name,fn){const t0=Date.now();try{const r=await fn();results.push({name,ok:true,ms:Date.now()-t0,note:r});console.log('PASS',name,r===undefined?'':typeof r==='string'?r:JSON.stringify(r));}catch(e){results.push({name,ok:false,note:e.message});console.log('FAIL',name,'—',e.message.split('\n').slice(0,3).join(' '));}}
module.exports={chromium,server,ctx,page,sleep,t,results,S,ROOT,shot:(p,n)=>p.screenshot({path:S+'/shots/'+n+'.jpg',type:'jpeg',quality:70})};
