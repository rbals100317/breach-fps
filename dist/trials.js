import {groundY} from './maps.js';
import {createStride,playSurface} from './stride.js';

// Each leg has a direct line between its gate centres. The same collision
// solver and surface as a match are used. The clock begins on movement.
export const circuits={
 orbit:[[0,37],[0,29],[0,16,'jump'],[0,4.64],[-5.7,4.31],[-13,3,'low'],[-21,3],[-26.05,.5],[-26.05,-13],[-20,-15],[-16.7,-22.6],[0,-23],[0,-29],[0,-37]],
 alpine:[[2.6,31],[4.9,20],[5.5,5.4,'jump'],[0,5],[0,-3,'low'],[0,-8.87],[7,-10],[8,-15],[18.35,-14],[18.35,-21.69],[25.64,-21.69],[26,-30]],
 akari:[[2,32],[2.8,19],[2.61,6,'jump'],[2.46,-1],[0,-4.82],[12,-5.2,'low'],[20,-5.2],[19,-13],[19,-19],[19,-29],[3,-29]],
 port:[[0,32],[4.4,19],[4,7,'jump'],[0,4.5],[0,-5.4],[-11,-5.4,'low'],[-20,-5.4],[-20,-15.41],[-15,-18],[-15,-26],[-16,-34]],
 solara:[[0,31],[-.6,18],[-3.8,9,'jump'],[-4,-.75],[-10,-.75,'low'],[-16,-.75],[-20,-.75],[-20,-13],[-19,-19],[-13,-20],[-4,-22]]
};
export const gateRadius=1.77;
export const traceInterval=6; // frames at 60 Hz
export function trialClock(frames){
 const ms=Math.round(frames*1000/60);
 return String(Math.floor(ms/60000)).padStart(2,'0')+':'+
  String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
// Divide a complete run at the two checkpoints nearest one and two
// thirds of the course distance. Compare segment times, not totals.
export function trialSectors(s){
 if(!s.finished)return [];
 const lengths=[0],splits=s.splits,prior=s.previous?.splits;
 for(let i=1;i<s.gates.length;i++){
  const a=s.gates[i-1],b=s.gates[i];
  lengths.push(lengths[i-1]+Math.hypot(b.x-a.x,b.z-a.z));
 }
 const n=splits.length,results=[];
 let from=0;
 for(let part=1;part<=3;part++){
  const target=lengths[n]*part/3;
  let to=from+1;
  while(to<n-(3-part)&&Math.abs(lengths[to+1]-target)<Math.abs(lengths[to]-target))to++;
  const time=t=>t[to-1]-(t[from-1]||0);
  const frames=time(splits),delta=prior?frames-time(prior):null;
  results.push({from,to,frames,delta});from=to;
 }
 return results;
}
export function readTrial(id,store){
 let saved;
 try{saved=JSON.parse(store?.getItem('breach-run1-'+id));}catch{return null;}
 if(!saved||!Number.isSafeInteger(saved.frames)||saved.frames<1||
  !Array.isArray(saved.splits)||saved.splits.length!==circuits[id].length-1||
  !saved.splits.every((n,i)=>Number.isInteger(n)&&n>(saved.splits[i-1]||0)&&n<=saved.frames)||
  saved.frames!==saved.splits.at(-1))return null;
 const trace=saved.trace;
 if(!Array.isArray(trace)||trace.length>2401||trace.length*traceInterval<=saved.frames||
    trace.length!==Math.floor(saved.frames/traceInterval)+1||
    !trace.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=44&&Math.abs(p[2])<=52&&Math.abs(p[1])<5)){
  saved.trace=[];
 }
 return saved;
}

export function createTrial(level,store){
 const gates=circuits[level.id].map(([x,z,kind='run'])=>({x,y:groundY(level,x,z),z,kind}));
 gates.at(-1).kind='finish';
 const stride=createStride(),surface=playSurface(level);
 const player={},keys=new Set();
 const state={player,gates,f:stride.frame,keys,best:readTrial(level.id,store)};
 function record(){
  const {x,y,z}=player,q=n=>Math.round(n*100)/100;
  state.trace.push([q(x),q(y),q(z)]);
 }
 function restart(){
  const [p,next]=gates;keys.clear();stride.reset();
  Object.assign(player,{x:p.x,y:p.y,z:p.z,move:0,vy:0,crouch:0,airborne:false,yaw:Math.atan2(p.x-next.x,p.z-next.z)});
  Object.assign(state,{index:1,frames:0,finished:false,running:false,previous:state.best,
   splits:[],trace:[],saved:false,improved:false,needAction:false});
  record();
 }
 function tick(yaw){
  if(state.finished)return;
  if(!state.running){
   if(!keys.has('KeyW')&&!keys.has('KeyS')&&!keys.has('KeyA')&&!keys.has('KeyD')&&!keys.has('Space'))return;
   state.running=true;
  }
  stride.tick(player,keys,yaw,1/60,surface);
  state.frames++;
  if(state.frames%traceInterval===0&&state.trace.length<2401)record();
  const g=gates[state.index];
  state.needAction=false;
  if(Math.hypot(player.x-g.x,player.z-g.z)>gateRadius)return;
  if((g.kind==='jump'&&(!player.airborne||player.y<g.y+.11))||
     (g.kind==='low'&&!state.f.sliding&&player.crouch<.42)){
   state.needAction=true;return;
  }
  state.splits.push(state.frames);
  if(state.index<gates.length-1){state.index++;return;}
  state.finished=true;state.running=false;
  if(!state.best||state.frames<state.best.frames){
   state.improved=true;
   const trace=state.frames>=2401*traceInterval?[]:state.trace;
   state.best={frames:state.frames,splits:state.splits,trace};
   try{
    if(store){store.setItem('breach-run1-'+level.id,JSON.stringify(state.best));state.saved=true;}
   }catch{}
  }
 }
 restart();
 return {state,tick,restart,view:alpha=>stride.view(player,alpha),press:stride.press,interrupt(){keys.clear();stride.interrupt();}};
}
