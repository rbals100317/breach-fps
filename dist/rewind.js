import {LEVELS} from './maps.js';
import {WEAPONS} from './core.js';
import {makeRelay} from './relay.js';
import {smokeCloud} from './utility.js';

// Snapshots use the simulation clock (60 Hz), never wall time. Capture at
// 10 Hz plus transitions. Keep discrete state on the left side of a seek.
const tapeVersion=1, tapeFPS=60, tapeHeader=10, actorWords=7;
const tapeProps=Object.keys(WEAPONS);
const tapePhase=['buy','live','roundEnd','ended'];
const tapeBomb=['carried','dropped','planted','exploded','defused'];
const sceneEvents=new Set(['pit','crack','glass','smoke','frag','flash','explode']);
const boardEvents=new Set(['core','bank','deny','expire','round','live','plant','pickup','drop','roundEnd','station','overtime','matchEnd']);
const transitions=new Set(['hit','kill','spawn','control','burst',...boardEvents]);
const tapeCoordinate=v=>Math.max(0,Math.min(65535,Math.round(v*256)+32768));
const unpackCoord=v=>(v-32768)/256;
const tapeTick=t=>Math.round(t*tapeFPS);
const tapeRow=n=>tapeHeader+actorWords*n;

export function makeRecorder(m){
 const names=m.actors.map(a=>a.name),width=tapeRow(names.length);
 let words=new Uint16Array(width*512),count=0,prior=-1,changed=false;
 const events=[];
 let pins=0,from=-60;
 // One simulation timestamp per press. A held key and rapid double
 // presses cannot fill the playlist or perturb the match's random stream.
 function markMoment(focus=0){
  const tick=tapeTick(m.time);
  if(tick-from<60)return 0;
  if(pins>=24)return -1;
  from=tick;
  const actor=m.actors[focus]||m.player;
  events.push({kind:'bookmark',t:tick,a:actor.id,b:-1,x:actor.x,z:actor.z,value:++pins});
  capture(true);
  return pins;
 }
 function capture(force=false){
  const now=tapeTick(m.time);
  const score=m.timeline.at(-1),last=(count-1)*width;
  // No event is emitted on a relay scoring tick or on a neutral to contested
  // transition. Store those changes at the actual tick, including a pause.
  const control=m.relay?(m.relay.contested?3:m.relay.owner+1):0;
  if(!force&&!changed&&now%6&&score[1]===words[last+2]&&score[2]===words[last+3]&&
     (!m.relay||control===words[last+7]))return;
  changed=false;
  if(prior===now)count--;
  if((count+1)*width>words.length){
   const grown=new Uint16Array(words.length*2);grown.set(words);words=grown;
  }
  const offset=count*width;
  words[offset]=now;words[offset+1]=now>>>16;
  words[offset+2]=score[1];words[offset+3]=score[2];
  words[offset+4]=m.round;
  words[offset+5]=tapePhase.indexOf(m.phase);
  const r=m.relay,b=m.bomb;
  if(r){
   words[offset+6]=r.point.id;
   words[offset+7]=control;
   words[offset+8]=tapeTick(r.seconds);
   words[offset+9]=Number(r.overtime);
  }else if(b){
   words[offset+6]=tapeBomb.indexOf(b.state);
   words[offset+7]=tapeCoordinate(b.x);
   words[offset+8]=tapeCoordinate(b.z);
   words[offset+9]=b.carrier==null?0:b.carrier+1;
  }
  let i=offset+tapeHeader;
  for(const a of m.actors){
   words[i++]=tapeCoordinate(a.x);
   words[i++]=tapeCoordinate(a.z);
   words[i++]=tapeCoordinate(a.y||0);
   words[i++]=Math.round(a.yaw*32768/Math.PI)&65535;
   words[i++]=a.alive?a.health:0;
   words[i++]=a.lifeId;
   words[i++]=Math.max(0,tapeProps.indexOf(a.slot))|(a.melee||a.cast||a.held?16:0);
  }
  count++;prior=now;
 }
 function event(e){
  if(!transitions.has(e.type))return;
  changed=true;
  if(e.type==='spawn'||e.type==='control')return;
  const kind=e.type==='burst'?e.kind:e.type;
  if(kind==='core'||kind==='bank'||kind==='deny'||kind==='expire'){
   events.push({t:tapeTick(m.time),kind,a:e.actor??-1,b:-1,x:e.x??0,z:e.z??0,
    id:e.id,team:e.team??-1,value:e.value??0});
   return;
  }
  const a=e.actor??-1,b=e.attacker??-1,at=e.type==='explode'?m.bomb:
   e.type==='station'?m.relay.point:e.type==='burst'?e:m.actors[a]||m.bomb;
  events.push({t:tapeTick(m.time),kind,a,b,x:at?.x??0,z:at?.z??0,
   ...(e.type==='burst'&&Number.isFinite(e.y)?{y:e.y}:{}),
   value:e.loss??e.round??e.team??e.id??e.winner??0,head:!!e.head});
 }
 function terrain(kind,spot){
  if(kind==='print'||kind==='wipe'){
   events.push({...spot,kind,t:tapeTick(m.time),a:-1,b:-1});return;
  }
  const {x,z,id,u,v}=spot;
  events.push({kind,x,z,id,u,v,t:tapeTick(m.time),a:-1,b:-1});
 }
 function finish(stamp=Date.now()){
  capture(true);
  return {version:tapeVersion,stamp,map:m.level.id,mode:m.mode,names,
   frames:words.slice(0,count*width),events:events.slice(),duration:prior};
 }
 capture(true);
 return {capture,event,terrain,markMoment,finish};
}

function frameTick(frames,start){return frames[start]+frames[start+1]*65536;}
export function validReplay(tape,row){
 if(!tape||tape.version!==tapeVersion||!Object.hasOwn(LEVELS,tape.map)||
    !['dm','tactical','relay','cache'].includes(tape.mode)||!Number.isFinite(tape.stamp)||
    row&&(row.stamp!==tape.stamp||row.map!==tape.map||row.mode!==tape.mode))return false;
 const {names,frames,events,duration}=tape,n=tape.mode==='dm'?8:10,w=tapeRow(n);
 if(!Array.isArray(names)||names.length!==n||!names.every(s=>typeof s==='string'&&s.length<32)||
    !(frames instanceof Uint16Array)||frames.length<w||frames.length%w||frames.length>w*150000||
    !Array.isArray(events)||events.length>75000||!Number.isInteger(duration)||duration<0||
    duration>150000||frameTick(frames,0)!==0||frameTick(frames,frames.length-w)!==duration)return false;
 let prev=-1;
 for(let i=0;i<frames.length;i+=w){
  const tick=frameTick(frames,i);
  if(tick<=prev||frames[i+5]>=tapePhase.length||tape.mode==='relay'&&frames[i+6]>2)return false;
  prev=tick;
 }
 prev=-1;
 let markers=0;
 for(const e of events){
  if(!e||!Number.isInteger(e.t)||e.t<prev||e.t>duration||
   !(boardEvents.has(e.kind)||sceneEvents.has(e.kind)||e.kind==='bookmark'||e.kind==='hit'||e.kind==='kill'||e.kind==='print'||e.kind==='wipe')||
   !Number.isFinite(e.x)||!Number.isFinite(e.z)||Math.abs(e.x)>128||Math.abs(e.z)>128||
   !Number.isInteger(e.a)||e.a< -1||e.a>=n||!Number.isInteger(e.b)||e.b< -1||e.b>=n)return false;
  if(e.y!==undefined&&(!Number.isFinite(e.y)||Math.abs(e.y)>128))return false;
  if(e.kind==='bookmark'&&(e.a<0||++markers>24||e.value!==markers))return false;
  if(e.kind==='wipe'&&(!Number.isInteger(e.id)||e.id<0||e.id>=256))return false;
  if(e.kind==='print'&&(!Number.isInteger(e.id)||e.id<0||e.id>1000000||
   ![e.nx,e.ny,e.nz,e.y,e.size].every(Number.isFinite)||Math.abs(e.y)>128||
   Math.abs(Math.hypot(e.nx,e.ny,e.nz)-1)>.01||e.size<=0||e.size>2||
   e.ink!==undefined&&(!Number.isInteger(e.ink)||e.ink<0||e.ink>4)||
   typeof e.metal!=='boolean'||typeof e.terrain!=='boolean'))return false;
  if(['core','bank','deny','expire'].includes(e.kind)&&
   (!Number.isInteger(e.id)||![-1,0,1].includes(e.team)||!Number.isFinite(e.value)))return false;
  if((e.kind==='hit'||e.kind==='kill')&&(e.a<0||e.b<0||!Number.isFinite(e.value)))return false;
  if((e.kind==='glass'||e.kind==='crack')&&(!Number.isInteger(e.id)||e.id<0||!Number.isFinite(e.u)||!Number.isFinite(e.v)))return false;
  prev=e.t;
 }
 return true;
}

export function eventEnd(list,tick){
 let lo=0,hi=list.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(list[mid].t<=tick)lo=mid+1;else hi=mid;}
 return lo;
}
export function openReplay(tape){
 if(!validReplay(tape))throw Error('Invalid BREACH replay');
 const {names,frames,events,duration,mode}=tape,width=tapeRow(names.length);
 const stations=mode==='relay'?makeRelay(LEVELS[tape.map]).stations:null;
 const starts=events.filter(e=>e.kind==='round'),surfaces=events.filter(e=>['pit','crack','glass'].includes(e.kind));
 const paint=events.filter(e=>e.kind==='print'||e.kind==='wipe');
 const count=frames.length/width;
 const drops=[],activeDrops=new Map();
 if(mode==='cache')for(const e of events){
  if(e.kind==='core'){
   const piece={id:e.id,team:e.team,x:e.x,z:e.z,at:e.t/60,off:duration+1};
   activeDrops.set(e.id,piece);drops.push(piece);
  }else if(['bank','deny','expire'].includes(e.kind)&&activeDrops.has(e.id)){
   activeDrops.get(e.id).off=e.t;activeDrops.delete(e.id);
  }
 }
 function source(tick){
  let lo=0,hi=count;
  while(lo+1<hi){
   const mid=(lo+hi)>>>1;
   if(frameTick(frames,mid*width)<=tick)lo=mid;else hi=mid;
  }
  const offset=lo*width,next=lo+1<count?offset+width:offset;
  const time=frameTick(frames,offset),span=frameTick(frames,next)-time;
  return {offset,next,f:span?(tick-time)/span:0,span};
 }
 function pose(src,id,out={}){
  const {offset,next,f,span}=src;
  const i=offset+tapeHeader+id*actorWords,j=i+next-offset;
  const life=frames[i+5],alive=frames[i+4]>0;
  const blend=alive&&life===frames[j+5]&&span>0;
  const u=blend?f:0,dx=(frames[j]-frames[i])/256,dz=(frames[j+1]-frames[i+1])/256;
  const spin=((frames[j+3]-frames[i+3]+32768)&65535)-32768;
  out.x=unpackCoord(frames[i])+dx*u;out.z=unpackCoord(frames[i+1])+dz*u;
  out.y=unpackCoord(frames[i+2]+u*(frames[j+2]-frames[i+2]));
  out.yaw=(frames[i+3]+u*spin)*Math.PI/32768;
  out.alive=alive;out.health=frames[i+4];out.lifeId=life;
  out.id=id;out.name=names[id];out.team=mode==='dm'?id:Number(id>=5);
  out.slot=tapeProps[frames[i+6]&15]||'ar';out.cast=!!(frames[i+6]&16);
  out.move=blend?Math.min(12,Math.hypot(dx,dz)*tapeFPS/span):0;
  return out;
 }
 const actors=names.map(()=>({})),clouds=[],score=[0,0];
 let from=-1,until=-1,terrain=[];
 let paintEnd=-1,paintStart=-1;
 const state={actors,clouds,score,terrain,cores:[],marks:[],collected:[]};
 function seek(value){
  const tick=Math.max(0,Math.min(duration,Number(value)||0)),src=source(tick),i=src.offset;
  for(let j=0;j<actors.length;j++)pose(src,j,actors[j]);
  state.tick=tick;state.time=tick/tapeFPS;state.round=frames[i+4];state.phase=tapePhase[frames[i+5]];
  score[0]=frames[i+2];score[1]=frames[i+3];
  if(stations){
   const k=frames[i+7];
   state.relay={point:stations[frames[i+6]],owner:k===3?-1:k-1,contested:k===3,
    seconds:frames[i+8]/tapeFPS,overtime:!!frames[i+9]};
  }
  if(mode==='cache'){
   state.cores.length=0;
   for(const c of drops)if(c.at*60<=tick+1e-6&&c.off>tick)state.cores.push(c);
  }
  if(mode==='tactical'){
   const carrier=actors[frames[i+9]-1];
   state.bomb={state:tapeBomb[frames[i+6]],x:carrier?.x??unpackCoord(frames[i+7]),z:carrier?.z??unpackCoord(frames[i+8])};
  }
  const start=starts[eventEnd(starts,tick)-1]?.t??0;
  const end=eventEnd(surfaces,tick);
  if(from!==start||until!==end){
   from=start;until=end;
   terrain=surfaces.slice(eventEnd(surfaces,start-1),end);state.terrain=terrain;
  }
  const paintIndex=eventEnd(paint,tick);
  if(paintEnd!==paintIndex||paintStart!==start){
   paintEnd=paintIndex;paintStart=start;
   const marks=[],seen=new Set();
   // An erase and a later write can concern the same buffer slot.
   // Reading backwards keeps only its last operation in this round.
   for(let j=paintIndex-1;j>=0&&paint[j].t>=start&&seen.size<256;j--){
    const e=paint[j],slot=e.id%256;
    if(seen.has(slot))continue;
    seen.add(slot);if(e.kind==='print')marks.push(e);
   }
   state.marks=marks.reverse();
  }
  state.eventIndex=eventEnd(events,tick);
  state.collected.length=0;
  if(mode==='cache')for(let k=state.eventIndex-1;k>=0;k--){
   const e=events[k];
   if(tick-e.t>=30)break;
   if(e.kind==='bank'||e.kind==='deny')state.collected.push(e);
  }
  clouds.length=0;
  if(state.phase==='live')for(let k=state.eventIndex-1;k>=0;k--){
   const e=events[k],age=(tick-e.t)/tapeFPS;
   if(age>10.5||e.t<start)break;
   if(e.kind==='smoke')clouds.push(smokeCloud({x:e.x,y:e.y??0,z:e.z},age));
  }
  return state;
 }
 function sample(tick,id,target){return pose(source(Math.max(0,Math.min(duration,tick))),id,target);}
 function scoreAt(tick){
  const {offset}=source(Math.max(0,Math.min(duration,Number(tick)||0)));
  return [frames[offset+2],frames[offset+3]];
 }
 return {seek,sample,scoreAt};
}
export function selectReplayEvents(tape,group,focus){
 return tape.events.filter(e=>{
  if(e.kind==='expire'||e.kind==='print'||e.kind==='wipe')return false;
  if(group==='bookmarks')return e.kind==='bookmark';
  if(e.kind==='bookmark')return group==='all'||group==='focus'&&e.a===focus;
  if(group==='focus')return ['hit','kill','bank','deny'].includes(e.kind)&&(e.a===focus||e.b===focus);
  if(e.kind==='core')return e.team===-1&&(group==='all'||group==='goal');
  if(group==='scene')return sceneEvents.has(e.kind);
  if(group==='goal')return boardEvents.has(e.kind);
  return e.kind!=='hit'&&e.kind!=='live'&&e.kind!=='crack';
 });
}
