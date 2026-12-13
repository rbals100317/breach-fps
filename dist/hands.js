// Camera-space motion. Separate dampers for the torso and wrists. Exact
// integrations keep the same weight from 30 Hz to high refresh rates.
const handLimit=(value,max=1)=>Math.max(-max,Math.min(max,value));
function followHand(band,hz,goal,dt){
 const delta=band.x-goal,k=band.v+hz*delta,e=Math.exp(-hz*dt);
 band.v=(band.v-hz*dt*k)*e;
 band.x=goal+(delta+k*dt)*e;
 return band.x;
}
export function handDynamics(){
 const springs=Array.from({length:7},()=>({x:0,v:0}));
 const frame={};
 let flying=false;
 function reset(){
  flying=false;
  for(const s of springs)s.x=s.v=0;
  for(const k in frame)frame[k]=0;
 }
 function advance(dt,input){
  const {side=0,front=0,x=0,y=0,air=false,up=0,low=0,scale=1}=input;
  if(flying&&!air)springs[4].v=-Math.min(7.7,4.1+Math.abs(springs[4].x)*5);
  if(!flying&&air&&up>0)springs[4].v=-4.1;
  flying=air;
  const s=followHand(springs[0],13,handLimit(side),dt);
  const f=followHand(springs[1],15,handLimit(front),dt);
  const yaw=followHand(springs[2],22,handLimit(x),dt);
  const pitch=followHand(springs[3],19,handLimit(y),dt);
  const lift=followHand(springs[4],15,air?handLimit(up/8):0,dt);
  const wrist=followHand(springs[5],12,yaw*.8-s*.4,dt);
  const dip=followHand(springs[6],14,low,dt);
  frame.side=scale*s;frame.front=scale*f;
  frame.turn=scale*yaw;frame.tilt=scale*pitch;
  frame.roll=scale*(wrist+.1*s);
  frame.stop=scale*handLimit(springs[1].v/5.15);
  frame.lean=scale*handLimit(springs[0].v/6.9);
  frame.height=scale*(lift-.078*springs[6].v);
  frame.low=scale*dip;
  frame.snap=scale*handLimit(springs[4].v/6);
  return frame;
 }
 return {reset,advance};
}

// A repeatable run, change of direction, leap and brake. Bake a lightweight
// pose cache for scrubbing the same live springs backwards in the gallery.
export const walkDuration=4.6;
let walkCache;
export function previewStride(seconds){
 const hz=120;
 if(!walkCache){
  const driver=handDynamics();
  walkCache=[];
  let step=0;
  const ramp=q=>Math.min(1,Math.max(0,q));
  for(let j=0;j<=Math.round(walkDuration*hz);j++){
   const t=j/hz;
   const run=ramp((t-.57)*4)*ramp((3.04-t)*5);
   const air=t>=1.44&&t<2.16;
   const bob=ramp((t-.12)*4)*ramp((3.7-t)*4)*(1-ramp((t-1.44)*6)*ramp((2.32-t)*6));
   const side=ramp((t-2.18)*5)*ramp((3.11-t)*6)-ramp((t-3)*6)*ramp((3.57-t)*5);
   const front=ramp((t-.15)*4)*ramp((3.34-t)*4),up=6.1-17*(t-1.44);
   const x=Math.sin(t*5)*.33*run-.83*side,y=air?-.35:Math.sin(t*8)*.17*bob;
   const hand=driver.advance(1/hz,{front,side,x,y,air,up});
   step+=(4.4+bob*(2.7+run*1.2))/hz;
   walkCache.push({step,run,bob,hand:{...hand},jump:hand.height,swayX:0,swayY:0});
  }
 }
 return walkCache[Math.max(0,Math.min(walkCache.length-1,Math.round(seconds*hz)))];
}
export function applyInertia(g,hand,scale){
 if(!hand)return;
 const {side,front,turn,tilt,lean,stop,roll,low,snap}=hand;
 g.position.x+=scale*(-.022*side-.009*lean-.018*turn+.009*roll);
 g.position.y+=scale*(-.007*low-.012*tilt-.012*stop+.009*snap);
 g.position.z+=scale*(.017*front+.023*stop-.009*low);
 g.rotation.z+=scale*(.067*side+.039*lean-.062*roll-.021*stop);
 g.rotation.x+=scale*(-.053*tilt-.054*stop+.026*snap);
 g.rotation.y+=scale*(.047*turn+.029*roll-.024*side);
}
