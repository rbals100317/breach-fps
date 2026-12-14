import {clamp} from './core.js';

// Source-local room estimates use the same static scenery as the renderer.
// Only emitted sounds are placed in the mix. Keep the position of the event,
// rather than following its actor for the lifetime of a recorded tail.
export function roomAt(level,x,y,z){
 let left=14,right=14,north=14,south=14,roof=false;
 for(const b of level.occluders){
  const dx=b.x-x,dz=b.z-z,u=Math.abs(dx)-b.w*.5,v=Math.abs(dz)-b.d*.5;
  if(u>14||v>14||b.h<y+.12)continue;
  if((b.bottom||0)>y){
   if(u<0&&v<0&&b.bottom-y<5)roof=true;
   continue;
  }
  if(v<.25&&u>-.1){
   if(dx<0)left=Math.min(left,u);else right=Math.min(right,u);
  }
  if(u<.25&&v>-.1){
   if(dz<0)north=Math.min(north,v);else south=Math.min(south,v);
  }
 }
 const near=Math.max(0,Math.min(left,right,north,south));
 const narrow=Math.min(left+right,north+south);
 const type=roof?'hall':narrow<12||near<2.5?'lane':'open';
 const reflectivity={alpine:.56,orbit:1.08,port:.93,solara:1,akari:1.02}[level.id]??1;
 return {type,near,amount:reflectivity*(.57+.43/(1+.41*near)),wallX:right-left,wallZ:south-north};
}
export function acousticPoint(source,listener,yaw,room,blocked=false,local=false){
 const x=source.x-listener.x,y=source.y-listener.y,z=source.z-listener.z;
 const distance=Math.hypot(x,y,z),flat=Math.max(.12,Math.hypot(x,z));
 const pan=clamp((x*Math.cos(yaw)-z*Math.sin(yaw))/flat,-1,1);
 const front=clamp((-x*Math.sin(yaw)-z*Math.cos(yaw))/flat,-1,1);
 const delay=local?0:Math.min(.158,distance*.00272);
 const cutoff=local?20000:Math.max(520,(blocked?2130:16600)/(1+.042*distance));
 return {x:source.x,y:source.y,z:source.z,room,pan,front,local,distance,blocked,delay,cutoff};
}

// Original stereo room responses. A sparse, asymmetric set of reflections
// leads into a filtered diffuse tail. The first attack stays completely dry.
export function roomImpulse(type,rate){
 const [duration,start,damping,seed]=type==='hall'?[.79,.047,5.2,283]:
  type==='lane'?[.62,.061,5.45,839]:[.53,.096,6.75,117];
 const count=Math.ceil(duration*rate);
 return [0,1].map(channel=>{
  let state=seed+177*channel,air=0,low=0,bass=0,power=0;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)*2-1;
  const data=new Float32Array(count);
  for(let i=0;i<12;i++){
   const t=start+(i*1.29+1+rand()*.66)*(type==='hall'?.006:.012);
   const pos=Math.floor(t*rate),gain=(.53+rand()*.28)*Math.exp(-i*.22)*(i%2?1:-1);
   for(let k=0;k<42;k++)data[pos+k]+=gain*Math.exp(-k*.22);
  }
  for(let i=Math.ceil(start*rate);i<count;i++){
   const t=(i/rate-start)/(duration-start);
   air+=(.56-.45*t)*(rand()-air);low+=.11*(air-low);bass+=.018*(low-bass);
   data[i]+=(.47*air+.88*low-.67*bass)*Math.min(1,t*18)*Math.exp(-damping*t)*Math.min(1,(count-i-1)*.003);
   power+=data[i]*data[i];
  }
  const scale=1/Math.sqrt(power);
  for(let i=0;i<count;i++)data[i]*=scale;
  return data;
 });
}

export function createAcousticStage(ctx,output){
 let mode='headphones',listener={x:0,y:1.5,z:0},yaw=0;
 const active=new Set(),responses=new Map(),returns=new Map();
 let ears=0;
 function bus(type){
  if(!ctx.createConvolver)return null;
  if(returns.has(type))return returns.get(type);
  let impulse=responses.get(type);
  if(!impulse){
   const samples=roomImpulse(type,ctx.sampleRate);
   impulse=ctx.createBuffer(2,samples[0].length,ctx.sampleRate);
   samples.forEach((s,i)=>impulse.getChannelData(i).set(s));responses.set(type,impulse);
  }
  const tail=ctx.createConvolver();tail.normalize=false;tail.buffer=impulse;
  tail.connect(output);returns.set(type,tail);return tail;
 }
 function point(v,immediate=false){
  const {p,pan,filter,clip}=v;
  const dx=clip.x-listener.x,dz=clip.z-listener.z;
  const x=Math.cos(yaw)*dx-Math.sin(yaw)*dz,z=Math.sin(yaw)*dx+Math.cos(yaw)*dz;
  const y=clip.y-listener.y,r=Math.max(.05,Math.hypot(x,y,z));
  const adjust=(param,val)=>{
   if(immediate||!param.setTargetAtTime)param.value=val;
   else param.setTargetAtTime(val,ctx.currentTime,.016);
  };
  if(p){
   adjust(p.positionX,x/r);adjust(p.positionY,y/r);adjust(p.positionZ,z/r);
  }else if(pan)adjust(pan.pan,clamp(x/r,-.94,.94));
  const behind=Math.max(0,z/r);
  if(filter)adjust(filter.frequency,clip.cutoff*(1-behind*(p?.23:.57)));
 }
 function view(at,angle){
  if(Math.abs(yaw-angle)<.002&&Math.abs(at.x-listener.x)+Math.abs(at.y-listener.y)+Math.abs(at.z-listener.z)<.045)return;
  listener={x:at.x,y:at.y,z:at.z};yaw=angle;
  for(const v of active)point(v);
 }
 function route(input,busNode,clip,group,mix){
  const nodes=[],v={clip};
  let end=input;
  function next(node){nodes.push(node);end.connect(node);end=node;return node;}
  if(!clip.local){
   v.filter=next(ctx.createBiquadFilter());v.filter.type='lowpass';v.filter.Q.value=-3;
   if(mode==='headphones'&&ctx.createPanner&&ears<10&&group!=='brass'){
    const node=ctx.createPanner();
    if(node.positionX){
     node.panningModel='HRTF';node.rolloffFactor=0;node.refDistance=1;
     v.p=next(node);ears++;
    }
   }
   if(!v.p&&ctx.createStereoPanner)v.pan=next(ctx.createStereoPanner());
   point(v,true);active.add(v);
  }
  end.connect(busNode);
  // Feed a shared room return from each voice, not a convolver per sound.
  // The return bypasses the dry group and takes its matching mix gain.
  const room=clip.room,roomMix=room.type==='hall'?.46:room.type==='lane'?.32:.17;
  const level=roomMix*room.amount*(clip.blocked?1.17:1)*(group==='shot'||group==='blast'?1:.69);
  if(level>.025){
   const reverb=bus(room.type);
   if(reverb){
    const send=ctx.createGain();send.gain.value=level*mix;
    nodes.push(send);(v.filter||input).connect(send);send.connect(reverb);
   }
  }
  let done=false;
  return ()=>{
   if(done)return;done=true;
   if(active.delete(v)&&v.p)ears--;
   for(const node of nodes)node.disconnect();
  };
 }
 function clear(){
  for(const room of returns.values())room.disconnect();
  returns.clear();active.clear();ears=0;
 }
 return {route,view,clear,mode(value){mode=value==='stereo'?'stereo':'headphones';},
  stats:()=>({voices:active.size,hrtf:ears,rooms:returns.size,mode})};
}