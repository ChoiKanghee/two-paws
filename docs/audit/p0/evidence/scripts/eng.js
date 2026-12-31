'use strict';
// Engine thật (public/engine.js) + lưu/khôi phục trạng thái đầy đủ cho bot kiểm thử. Không sửa luật, không dịch chuyển.
const fs=require('fs'),path=require('path');const ROOT='E:/Two Paws';
const SRC=fs.readFileSync(ROOT+'/public/engine.js','utf8');const LEVELS=require(ROOT+'/public/levels.js');
const VARS='index,leverOn,plateOn,riding,won,detach,checkpoint,cpHit,deathCount,notice,noticeTime,lvOn,padOn,swOn,crkOn,br,slamAt,cpSnap,pz,mn,soloRun,frozen,psHit,xb,boxObj,ledger,obs,pv,runSeed'.split(',');
const make=new Function('levels',SRC+`
;reset();
return {step,reset,next,retry,input,release,snapshot,setLevel,setSolo,forceVariant,setSeed,cancelMini,
 save(){return structuredClone({v:{${VARS.join(',')}},b:bear,t:tiger,k:[...keys],p:[...pressed]});},
 load(s0){const s=structuredClone(s0);({${VARS.join(',')}}=s.v);L=levels[index];Object.assign(bear,s.b);Object.assign(tiger,s.t);keys.clear();pressed.clear();s.k.forEach(x=>keys.add(x));s.p.forEach(x=>pressed.add(x));},
 raw(){return {bear,tiger,riding,won,cpHit,psHit,pz,mn,obs,ledger,frozen,index,deathCount};},
 solids(){return solids();},viewWin(){return viewWin();},stage(){return stage();},stops(){return stops();},boxAll(){return boxAll();},overlap};`);
module.exports={make:()=>make(LEVELS),LEVELS,ROOT};
