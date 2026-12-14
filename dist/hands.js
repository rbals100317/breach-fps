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
  const lastRoll=springs[2].x*.8-springs[0].x*.4;
  const s=followHand(springs[0],13,handLimit(side),dt);
  const f=followHand(springs[1],15,handLimit(front),dt);
  const yaw=followHand(springs[2],22,handLimit(x),dt);
  const pitch=followHand(springs[3],19,handLimit(y),dt);
  const lift=followHand(springs[4],15,air?handLimit(up/8):0,dt);
  const wrist=followHand(springs[5],12,(lastRoll+yaw*.8-s*.4)*.5,dt);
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
export const walkDuration=5.6;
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
   const slip=ramp((t-3.89)*6)*ramp((4.73-t)*5);
   const secondRun=ramp((t-3.35)*3.8)*ramp((4.13-t)*5);
   const run=ramp((t-.57)*4)*ramp((3.04-t)*5)+secondRun;
   const air=t>=1.44&&t<2.16;
   const bob=ramp((t-.12)*4)*ramp((4.19-t)*4)*(1-ramp((t-1.44)*6)*ramp((2.32-t)*6));
   const side=ramp((t-2.18)*5)*ramp((3.11-t)*6)-ramp((t-3)*6)*ramp((3.57-t)*5);
   const front=ramp((t-.15)*4)*ramp((3.34-t)*4)+ramp((t-3.24)*4)*ramp((4.66-t)*1.4),up=6.1-17*(t-1.44);
   const x=Math.sin(t*5)*.33*run-.83*side,y=air?-.35:Math.sin(t*8)*.17*bob;
   const hand=driver.advance(1/hz,{front,side,x,y,air,up,low:slip});
   step+=bob*(8+run*1.78)/hz;
   walkCache.push({step,run,bob,slide:slip,hand:{...hand},jump:hand.height,swayX:0,swayY:0});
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

// Preserve the last actual frame during a switch, even halfway through a
// flourish. Reuse mesh references and matrices, never clone a material or a
// large texture. The parent descends, and incoming art rises on its own clip.
export function handExit(T,scene){
 const root=new T.Group(),pool=[],inverse=new T.Matrix4();
 root.name='Outgoing pose';root.visible=false;scene.add(root);
 let age=1;
 function clear(){root.visible=false;age=1;}
 function start(){
  if(age<.05)return;
  clear();scene.updateMatrixWorld(true);inverse.copy(scene.matrixWorld).invert();
  let count=0;
  scene.traverseVisible(node=>{
   if(!node.isMesh||node.material.transparent)return;
   const part=pool[count]??(pool[count]=new T.Mesh(node.geometry,node.material));
   if(!part.parent)root.add(part);
   part.matrixAutoUpdate=false;part.matrix.multiplyMatrices(inverse,node.matrixWorld);part.matrixWorldNeedsUpdate=true;
   part.geometry=node.geometry;part.material=node.material;
   if(node.morphTargetInfluences){
    part.morphTargetInfluences=node.morphTargetInfluences.slice();
   }else part.morphTargetInfluences=undefined;
   part.visible=true;count++;
  });
  for(let i=count;i<pool.length;i++)pool[i].visible=false;
  if(!count)return;
  root.position.set(0,0,0);root.rotation.set(0,0,0);
  root.visible=true;age=0;
 }
 function advance(dt){
  if(!root.visible)return 0;
  age+=dt;
  const t=Math.min(1,age/.115);
  if(t>=1){clear();return 0;}
  const q=t*t*(2-t);
  root.rotation.set(-.329*q,.12*q,-.142*q);
  root.position.set(.026*q,-.52*q,.043*q);
  return Math.max(0,1-t*1.25);
 }
 return {start,advance,clear};
}
