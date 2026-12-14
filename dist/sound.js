import {WEAPONS,clamp} from './core.js';

// Original offline-ready effects, rendered once per variation. The direct
// sound stays centred. Only the room response spreads across the speakers.
export const FX_RATE=32000;
const fxTau=2*Math.PI;
const acoustics={
 //            body decay,  room length,  punch,  reflections,  peak
 ar:          [.039,         .53,          .82,    .44,          .79],
 swift:       [.026,         .34,          .65,    .33,          .69],
 sniper:      [.115,        1.48,         1.24,    .94,          .96],
 nival:       [.078,        1.02,         1.09,    .74,          .90],
 forge:       [.048,         .63,          .96,    .45,          .82],
 pistol:      [.031,         .42,          .68,    .39,          .73],
 crown:       [.061,         .83,         1.00,    .63,          .87]
};
function fxRandom(seed){
 let s=seed|0;
 return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s/2147483648;};
}

// Noise bands, a falling pressure pulse and two brief dry transients.
// Randomness is local to the sample so rendering audio can't affect a match.
export function renderReport(key,variation=0){
 const [speed,pitch,colour]=WEAPONS[key].audio;
 const [decay,seconds,punch,wet,peak]=acoustics[key];
 const rate=FX_RATE,count=Math.ceil(rate*seconds);
 const rand=fxRandom((variation+1)*713437+colour*53);
 const crack=1-Math.exp(-fxTau*colour*1.64/rate);
 const pitchEnd=pitch*.49*(1+rand()*.041);
 const long=key==='sniper'||key==='nival';
 const slap=long?.032/speed+.027:.027;
 const direct=new Float32Array(count),dryEnd=Math.min(count,Math.ceil(decay*5*rate));
 const tap1=.013/speed+.002*rand(),tap2=.041/speed+.004*rand();
 let throat=0,air=0,edgeBand=0,grain=0,chest=0,rumble=0,phase=0;
 for(let i=0;i<dryEnd;i++){
  const t=i/rate,n=rand();
  air+=crack*(n-air);edgeBand+=.73*(air-edgeBand);grain+=.18*(edgeBand-grain);chest+=.034*(n-chest);rumble+=.005*(n-rumble);
  const fast=edgeBand-grain,mid=grain-chest,low=chest-rumble;
  const attack=Math.min(1,t*5300),edge=Math.exp(-t*(66*speed));
  const thump=Math.exp(-t/decay),drop=Math.exp(-t*82*speed);
  phase+=fxTau/rate*(pitchEnd+pitch*1.72*drop+pitchEnd*.26*thump+low*33);
  const body=.39*Math.sin(phase)+.135*Math.sin(phase*2.04+.5)+.07*Math.sin(3.24*phase);
  const punchIn=Math.min(1,t*420);
  const core=punch*(punchIn*body+2.55*low)*thump;
  const snap=fast*(1.6*edge+.14*thump)+mid*(1.53*thump+1.02*edge);
  const detail=(air-grain)*((t>tap1?.66*Math.exp((tap1-t)*330):0)+(t>tap2?.31*Math.exp((tap2-t)*240):0));
  throat+=.073*(grain-throat);
  const thud=t>slap?Math.exp((slap-t)/(decay*.47)):0;
  const texture=(1.75*(throat-rumble)+.46*fast)*thud*(long?1.33:.8);
  direct[i]=attack*(core+snap+detail+texture);
 }
 // Short, uneven early returns followed by a diffuse, progressively
 // darker tail. Stereo channels share a mono anchor for small speakers.
 const stereo=[new Float32Array(count),new Float32Array(count)];
 for(const [side,out] of stereo.entries()){
  const scatter=1/speed;
  for(const [at,gain,brightness] of [[.019,.34,.47],[.047,.27,.33],[.085,.20,.23],[.149,.18,.24],[.227,.132,.18]]){
   const offset=Math.round(at*scatter*(1+rand()*.13)*rate);
   let filtered=0;
   for(let i=offset;i<Math.min(count,dryEnd+offset);i++){
    filtered+=brightness*(direct[i-offset]-filtered);
    out[i]+=filtered*gain*wet;
   }
  }
  let light=0,dark=0,deep=0,dc=0;
  const offset=Math.round(rate*(.009+side*.003));
  for(let i=0;i<count;i++){
   const n=rand(),u=i/count;
   light+=.32*(n-light);dark+=.063*(n-dark);deep+=.012*(n-deep);dc+=.004*(n-dc);
   const fall=Math.exp(-u*4.95)*wet*clamp((i-offset)/650,0,1);
   const diffuse=fall*(1.69*(deep-dc)+.57*(dark-deep)+.22*(light-dark)*Math.exp(-u*5));
   const sample=direct[i]+out[i]+diffuse;
   // Rounded peaks at the source, with a short final fade for clean stops.
   out[i]=peak*Math.tanh(sample*1.13)*Math.min(1,(count-i-1)/650);
  }
 }
 return stereo;
}

// Inharmonic modes and contact noise. Short, uneven strikes inside each
// impact suggest a thin metal object tipping and rattling against a surface.
export function renderClink(variation=0){
 const rate=FX_RATE,out=new Float32Array(Math.ceil(.226*rate));
 const rand=fxRandom(8547381+variation*1267123);
 const pitch=(1+.068*rand())*fxTau/rate,second=Math.round(rate*(.017+.008*rand()));
 const modes=[[807,.14,.008],[1190,.17,.013],[1720,.18,.023],[2712,.22,.037],
  [3045,.17,.028],[3920,.20,.032],[4644,.16,.024],[5793,.115,.021],[7580,.10,.013],[9368,.06,.011]];
 const chatter=second+Math.round(rate*(.034+.016*rand()));
 for(const [frequency,amp,decay] of modes){
  const step=pitch*frequency*(1+rand()*.046),loss=Math.exp(-1/(decay*rate));
  for(const [start,k] of [[0,1],[second,.65],[chatter,.33]]){
   let level=amp*k*(1+.26*rand());
   for(let i=start;i<out.length&&level>.00015;i++,level*=loss)out[i]+=level*Math.sin(step*(i-start));
  }
 }
 let low=0,body=0;
 for(let i=0;i<out.length;i++){
  const n=rand();low+=.57*(n-low);body+=.25*(low-body);
  const dt=i/rate;
  const knock=Math.exp(-dt/.004)+(i>=second?.65*Math.exp((second-i)/(rate*.003)):0)+
   (i>=chatter?.39*Math.exp((chatter-i)/(rate*.002)):0);
  const grit=knock*(.63*(n-low)+.54*low+.35*body);
  out[i]=Math.tanh(.53*out[i]+grit)*Math.min(1,i/4,(out.length-i-1)/200);
 }
 return out;
}

// Leave quiet sounds alone. The smooth ceiling also covers simultaneous
// CPU effects, UI chimes and other sounds already connected to the master.
export function fxCeiling(ctx){
 const limiter=ctx.createWaveShaper(),curve=new Float32Array(4097);
 for(let i=0;i<curve.length;i++){
  const x=i/2048-1;
  curve[i]=Math.abs(x)<.64?x:Math.sign(x)*(.64+.30*Math.tanh((Math.abs(x)-.64)/.30));
 }
 limiter.curve=curve;
 return limiter;
}
export function soundRack(ctx,master){
 const jitter=fxRandom(344713);
 const samples=new Map(),voices=new Set(),turns=new Map();
 const reports=ctx.createGain(),metal=ctx.createGain();
 reports.connect(master);metal.connect(master);
 function mix(report,clink){
  for(const [bus,value] of [[reports,report],[metal,clink]])bus.gain.value=clamp(value,0,1);
 }
 function buffer(key,index){
  const id=key+index;
  if(!samples.has(id)){
   const data=key==='metal'?[renderClink(index)]:renderReport(key,index);
   const buf=ctx.createBuffer(data.length,data[0].length,FX_RATE);
   data.forEach((channel,i)=>buf.getChannelData(i).set(channel));
   samples.set(id,buf);
  }
  return samples.get(id);
 }
 function warm(){
  const keys=['metal',...Object.keys(acoustics)];
  const queue=[0,1,2].flatMap(i=>keys.map(k=>[k,i])).concat([['metal',3],['metal',4]]);
  const run=()=>{
   const entry=queue.shift();
   if(ctx.state==='closed'||!entry)return;
   buffer(...entry);if(queue.length)schedule();
  };
  const schedule=()=>globalThis.requestIdleCallback?globalThis.requestIdleCallback(run,{timeout:400}):setTimeout(run,35);
  schedule();
 }
 function release(v){
  const now=ctx.currentTime;
  v.env.gain.setTargetAtTime(0,now,.003);
  v.source.stop(now+.016);voices.delete(v);
 }
 function clear(){
  for(const v of voices)release(v);
 }
 function play(key,bus,gain,rate,pan,cutoff,delay,background=false){
  if(!bus.gain.value||!master.gain.value||ctx.state==='closed')return;
  if(voices.size>=40){
   const oldest=Array.from(voices).find(v=>v.background);
   if(!oldest&&background)return;
   release(oldest||voices.values().next().value);
  }
  const index=turns.get(key)||0;
  turns.set(key,(index+1)%(key==='metal'?5:3));
  const source=ctx.createBufferSource(),env=ctx.createGain();
  source.buffer=buffer(key,index);
  source.playbackRate.value=rate;
  env.gain.value=gain;
  let end=source;
  if(cutoff){
   const filter=ctx.createBiquadFilter();
   filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=-3;
   end.connect(filter);end=filter;
  }
  if(pan&&ctx.createStereoPanner){
   const stereo=ctx.createStereoPanner();stereo.pan.value=pan;
   end.connect(stereo);end=stereo;
  }
  end.connect(env);env.connect(bus);
  const voice={source,env,background};
  voices.add(voice);
  source.onended=()=>{voices.delete(voice);source.disconnect();env.disconnect();};
  source.start(ctx.currentTime+delay);
 }
 function shot(key,distance=0){
  if(!acoustics[key])return;
  const far=distance>0;
  const gain=far?.39/(1+(distance/20)**2):1;
  play(key,reports,gain,1+jitter()*.021,0,far?Math.max(950,7500/(1+distance/12)):0,0,far);
 }
 function clink(size,hit,speed,sign,delay=0){
  const gain=[0,.31,.167,.087][hit]*clamp(Math.sqrt(speed/5),.64,1.1);
  const rate=clamp(.047/size,.87,1.15)*(1+jitter()*.057);
  play('metal',metal,gain,rate,sign*(.46+.115*jitter()),0,delay);
 }
 return {shot,clink,mix,clear,warm};
}
