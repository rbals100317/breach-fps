import {FrontMatch,FRONT} from './front-match.js';
import {saltRandom} from './saltwind.js';
import {FRONT_PITS} from './front-earth.js';
import {FRONT_MAIN,FRONT_SIDE} from './front-kit.js';

// One local interruption slot. No snapshots are written during the frame
// loop. Page dismissal is best-effort and must never block returning home.
const interruptionKey='breach-resume-75';
const interruptionSize=1750000;
const resumeField=map=>map.rules.id+(map.desert?(map.attack?'-defend':'-attack'):'');
const resumeSkip=new Set(['map','random','ai','fx','events']);
const resumeUnsafe=new Set(['prototype','__proto__','constructor']);
function requireSave(value){
  if(!value)throw new Error('Invalid match snapshot');
}
// Actors, their squadmates and vehicle occupants are shared references.
// Encode the graph once and restore links in a second pass. Normal numbers
// are JSON scalars. Only a singleton array denotes a reference.
function packMatch(g){
  const ids=new Map(),nodes=new Map(),rows=[];
  for(let i=0;i<g.map.nodes.length;i++){
    const node=g.map.nodes[i];
    if(node)nodes.set(node,i);
  }
  function ref(value){
    if(value===undefined)return [];
    // Retired vehicles and persistent game items use an open-ended timer.
    if(value===Infinity)return ['forever'];
    if(value===null||typeof value!=='object'){
      requireSave(typeof value!=='function'&&(typeof value!=='number'||Number.isFinite(value)));
      return value;
    }
    if(nodes.has(value))return [-1-nodes.get(value)];
    if(ids.has(value))return [ids.get(value)];
    const i=rows.length,row=Array.isArray(value)?[]:Object.create(null);
    ids.set(value,i);rows.push(row);
    for(const key of Object.keys(value)){
      if(value===g&&resumeSkip.has(key))continue;
      requireSave(!resumeUnsafe.has(key));
      row[key]=ref(value[key]);
    }
    return [i];
  }
  ref(g);return rows;
}
function unpackMatch(game,rows){
  requireSave(Array.isArray(rows)&&rows.length>128&&rows.length<20000&&!Array.isArray(rows[0]));
  const objects=rows.map((row,i)=>{
    requireSave(row&&typeof row==='object');
    return i===0?game:Array.isArray(row)?[]:{};
  });
  function resolve(v){
    if(!Array.isArray(v)){
      requireSave(v===null||typeof v!=='object');
      return v;
    }
    if(v.length===0)return undefined;
    if(v.length===1&&v[0]==='forever')return Infinity;
    const id=v[0];
    requireSave(v.length===1&&Number.isSafeInteger(id));
    const target=id<0?game.map.nodes[-id-1]:objects[id];
    requireSave(target);return target;
  }
  for(let i=0;i<rows.length;i++){
    for(const [k,v] of Object.entries(rows[i])){
      requireSave(!resumeUnsafe.has(k));
      if(i===0)requireSave(Object.hasOwn(game,k)&&!resumeSkip.has(k));
      objects[i][k]=resolve(v);
    }
  }
  const {actors,cars,zones,tickets,player,loadout,sidearm}=game;
  requireSave(!game.finished&&!game.auto&&actors?.length===128&&player===actors[0]&&zones?.length===7);
  requireSave(FRONT_MAIN.includes(loadout)&&FRONT_SIDE.includes(sidearm));
  requireSave(cars?.length===(game.map.desert?60:24));
  requireSave(tickets?.length===2&&tickets.every(t=>Number.isFinite(t)&&t>=0&&t<=FRONT.tickets));
  requireSave(game.time===game.tick*FRONT.step&&game.time>=0&&game.time<FRONT.seconds+.1);
  for(const [i,a] of actors.entries()){
    requireSave(a.id===i&&a.team===+(i>=64)&&Number.isFinite(a.x+a.y+a.z+a.yaw+a.health));
    requireSave(a.alive===(a.health>0));
    requireSave(!a.car||cars[a.car.id]===a.car&&a.car.riders.includes(a));
  }
  for(const [i,c] of cars.entries()){
    requireSave(c.id===i&&Number.isFinite(c.x+c.y+c.z+c.hp+c.yaw)&&Array.isArray(c.riders));
    requireSave(c.riders.every(a=>actors[a.id]===a&&a.car===c));
    requireSave(!c.driver||c.riders.includes(c.driver));
  }
}
export function beginInterruption(game){
  game.map.resumeLog=[];
}
function replayLandscape(map,log){
  requireSave(Array.isArray(log)&&log.length<=36000);
  for(const row of log){
    if(row===null){map.advanceRoutes();continue;}
    requireSave(Array.isArray(row));
    if(row[0]==='part'){
      const [,i,j,x,z,clear]=row;
      const b=map.blocks[i];
      requireSave(b&&Number.isInteger(i)&&Number.isInteger(j)&&Number.isFinite(x+z));
      requireSave(map.breakAt(j<0?b:b.parts?.[j],x,z,clear));
    }else{
      const [kind,x,y,z]=row;
      requireSave(Object.hasOwn(FRONT_PITS,kind)&&Number.isFinite(x+y+z));
      requireSave(map.earth.dig({x,y,z},kind));
    }
  }
  map.resumeLog=log;
}
function saveHash(s){
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  return (h>>>0).toString(36);
}
export function storeInterruption(storage,game,level,orbit,tilt,committed){
  if(!game?.map?.resumeLog||game.auto||game.finished||game.tick===0)return false;
  try{
    const s=JSON.stringify({version:1,field:resumeField(game.map),tick:game.tick,
      level,orbit,tilt,seed:game.random.state(),edits:game.map.resumeLog,rows:packMatch(game)});
    if(s.length>interruptionSize)return false;
    const value=saveHash(s)+'|'+s;
    storage.setItem(interruptionKey,value);committed?.(value);return true;
  }catch{return false;}
}
// A background tab may be discarded without a final pagehide. Save once
// on hide and retract that exact copy when the same page becomes visible.
// Never overwrite another tab's interruption merely because focus changed.
export function interruptionGuard(storageFor=()=>localStorage){
  let snapshot=null,source=null,tick=-1;
  function park(game,level,orbit,tilt,closing=false){
    try{
      const storage=storageFor();
      if(snapshot&&game===source&&game.tick===tick)return true;
      if(!closing&&storage.getItem(interruptionKey))return false;
      return storeInterruption(storage,game,level,orbit,tilt,value=>{
        snapshot=value;source=game;tick=game.tick;
      });
    }catch{return false;}
  }
  function release(){
    if(!snapshot)return;
    try{
      const storage=storageFor();
      if(storage.getItem(interruptionKey)===snapshot)storage.removeItem(interruptionKey);
    }catch{}
    snapshot=source=null;tick=-1;
  }
  return {park,release};
}
export function findInterruption(storage,map){
  try{
    const raw=storage.getItem(interruptionKey);
    if(!raw||raw.length>interruptionSize+10)return null;
    const n=raw.indexOf('|'),s=raw.slice(n+1);
    if(n<1||n>8||saveHash(s)!==raw.slice(0,n))return null;
    const saved=JSON.parse(s);
    if(saved.version!==1||saved.field!==resumeField(map))return null;
    requireSave(Number.isInteger(saved.tick)&&saved.tick>0&&saved.tick<=FRONT.seconds/FRONT.step);
    requireSave(Number.isSafeInteger(saved.seed)&&saved.seed>=0&&saved.seed<=4294967295);
    requireSave(['normal','easy','hard'].includes(saved.level));
    requireSave(Number.isFinite(saved.orbit)&&Number.isFinite(saved.tilt));
    const forget=()=>{
      // Do not discard a newer match that closed in a different tab.
      try{if(storage.getItem(interruptionKey)===raw)storage.removeItem(interruptionKey);}catch{}
    };
    return {seconds:Math.floor(saved.tick*FRONT.step),forget,load(){
      const game=new FrontMatch(map,{difficulty:saved.level,ride:'foot',spawn:map.starts?.[0]??1});
      try{
        replayLandscape(map,saved.edits);
        unpackMatch(game,saved.rows);
        // A 7.5 interruption may have recorded a lowered flag or depot.
        for(const list of [game.zones,game.depots,game.boxes,game.mines,game.chargesOnMap,game.cars,game.actors]){
          for(const p of list){
            const key=Math.floor((p.x+800)*.1)+Math.floor((p.z+600)*.1)*160;
            if(map.earth.foundation.has(key))p.y=map.height(p.x,p.z);
          }
        }
        requireSave(game.tick===saved.tick);
        game.random=saltRandom(saved.seed);
        return {game,level:saved.level,orbit:saved.orbit,tilt:saved.tilt};
      }catch{
        map.restore();return null;
      }
    }};
  }catch{return null;}
}
