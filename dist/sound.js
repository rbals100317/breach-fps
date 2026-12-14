import {createAcousticStage} from './acoustic.js';
import {WEAPONS,clamp} from './core.js';

// Original offline-ready effects, rendered once per variation. The direct
// sound stays centred. Only the room response spreads across the speakers.
import {FX_RATE,fxRandom,foleyRack} from './foley.js';
export {FX_RATE};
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
// The two responses use identical dry takes. Outdoor returns arrive in
// distinct clusters. A gallery has earlier, denser and brighter reflections.
const returnsByRoom={
 open:[[.019,.33,.52],[.047,.28,.34],[.085,.21,.26],[.149,.17,.23],[.227,.129,.19]],
 hall:[[.009,.45,.67],[.015,.4,.54],[.027,.38,.49],[.041,.28,.44],[.064,.25,.37],[.097,.19,.34],[.136,.15,.32],[.196,.11,.22]]
};
const colours={
 //          snap length, hollow midrange, initial pressure, crackle
 ar:         [.0082, 532, 1.11,.75], swift:[.0052, 783,.84,.94],
 sniper:     [.0135, 273, 1.45,1.19], nival:[.011, 364,1.26,.86],
 forge:      [.0092, 415, 1.27,.78], pistol:[.0064, 688,.89,.81],
 crown:      [.0104, 343, 1.36,.69]
};

// Noise bands, a falling pressure pulse and two brief dry transients.
// Randomness is local to the sample so rendering audio can't affect a match.
export function renderReport(key,variation=0,room="open"){
 const [speed,pitch,colour]=WEAPONS[key].audio;
 const [decay,seconds,punch,wet,peak]=acoustics[key];
 const indoor=room==='hall',rate=FX_RATE,count=Math.ceil(rate*(indoor?seconds*.86+.15:seconds));
 const [bite,centre,mass,rasp]=colours[key];
 const rand=fxRandom((variation+1)*713437+colour*53);
 const crack=1-Math.exp(-fxTau*colour*1.64/rate);
 const pitchEnd=pitch*.49*(1+rand()*.041);
 const long=key==='sniper'||key==='nival';
 const slap=long?.032/speed+.027:.027;
 const direct=new Float32Array(count),dryEnd=Math.min(count,Math.ceil(decay*5*rate));
 const tap1=.013/speed+.002*rand(),tap2=.041/speed+.004*rand();
 const resonance=fxTau*centre*(1+rand()*.05)/rate;
 const spring=2*Math.cos(resonance)*.971;
 let box0=0,box1=0;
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
  // A short broadband whip, a noisy body and an asymmetric
  // low-frequency lobe. Separate envelopes avoid a pitched drum tail.
  const pop=Math.exp(-t/bite),front=t*speed;
  const pressure=(1-front*429)*Math.exp(-front*257);
  const box=mid*.042+spring*box0-.942841*box1;
  box1=box0;box0=box;
  const rip=(n-air)*rasp*pop*(.78+1.62*Math.abs(mid));
  const throatNoise=box*.72*Math.exp(-t/(decay*.74));
  const burst=1+.17*Math.sin(301*front+.87)*Math.sin(589*front+variation);
  direct[i]=attack*(.86*core+mass*(1.69*pressure+1.8*low*thump)+snap*burst+
    rip+throatNoise+detail*1.36+texture+fast*pop*.26);
 }
 // Short, uneven early returns followed by a diffuse, progressively
 // darker tail. Stereo channels share a mono anchor for small speakers.
 const stereo=[new Float32Array(count),new Float32Array(count)];
 for(const [side,out] of stereo.entries()){
  const scatter=1/speed;
  for(const [at,gain,brightness] of returnsByRoom[indoor?'hall':'open']){
   const offset=Math.round(at*(indoor?1:scatter)*(1+rand()*.12)*rate);
   let filtered=0,base=0;
   for(let i=offset;i<Math.min(count,dryEnd+offset);i++){
    filtered+=brightness*(direct[i-offset]-filtered);
    base+=.021*(filtered-base);
    out[i]+=(filtered-.38*base)*gain*wet*(indoor?1.6:1);
   }
  }
  let light=0,dark=0,deep=0,dc=0;
  const offset=Math.round(rate*(.009+side*.003));
  for(let i=0;i<count;i++){
   const n=rand(),u=i/count;
   light+=.32*(n-light);dark+=.063*(n-dark);deep+=.012*(n-deep);dc+=.004*(n-dc);
   const fall=Math.exp(-u*(indoor?4.41:4.95))*wet*clamp((i-offset)/(indoor?280:650),0,1)*(indoor?1.52:1);
   const diffuse=fall*(1.69*(deep-dc)+.57*(dark-deep)+.22*(light-dark)*Math.exp(-u*5));
   const t=i/rate;
   const hiss=Math.max(0,t-.047);
   const bed=hiss>0?wet*(indoor?1.38:1)*Math.exp(-hiss/(seconds*.27))*(.38*(light-dark)+.42*(dark-deep))*
    Math.min(1,33*hiss):0;
   const sample=direct[i]+out[i]+diffuse+bed;
   // Rounded peaks at the source, with a short final fade for clean stops.
   out[i]=peak*Math.tanh(sample*1.13)*Math.min(1,(count-i-1)/650);
  }
 }
 balanceAttack(key,stereo);
 return stereo;
}

// Match the short attack and the full leading edge of all three takes
// to the louder 5.8 levels. This is done once, before playback. Leave
// the rest of the sample (especially the stereo echo) untouched.
const attackLevels={
 ar:[.361,.276],swift:[.325,.215],sniper:[.479,.439],nival:[.487,.402],
 forge:[.392,.316],pistol:[.345,.242],crown:[.445,.370]
};
function balanceAttack(key,channels){
 const [front,body]=attackLevels[key],split=.012*FX_RATE,end=.045*FX_RATE,blend=.002*FX_RATE;
 let early=0,late=0;
 for(const data of channels){
  for(let i=0;i<split;i++)early+=data[i]**2;
  for(let i=split;i<end;i++)late+=data[i]**2;
 }
 const a=front*Math.sqrt(2*split/early);
 const b=Math.sqrt(2*(body**2*end-front**2*split)/late);
 for(const data of channels){
  for(let i=0;i<end+blend;i++){
   const g=i<end?a+(b-a)*clamp((i-split)/blend+.5,0,1):b+(1-b)*(i-end)/blend;
   const x=data[i]*g;
   data[i]=Math.abs(x)<.92?x:Math.sign(x)*(.92+.045*Math.tanh((Math.abs(x)-.92)/.045));
  }
 }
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
 const stage=createAcousticStage(ctx,master),jitter=fxRandom(344713),foley=foleyRack(ctx,master,stage);
 const samples=new Map(),voices=new Set(),turns=new Map();
 const reports=ctx.createGain();
 reports.connect(master);
 let foreground=null,readyAt=0;
 function mix(level){reports.gain.value=clamp(level,0,1);}
 function buffer(key,index,room='open'){
  const id=key+index+room;
  if(!samples.has(id)){
   const data=renderReport(key,index,room);
   const buf=ctx.createBuffer(2,data[0].length,FX_RATE);
   data.forEach((channel,i)=>buf.getChannelData(i).set(channel));
   samples.set(id,buf);
  }
  return samples.get(id);
 }
 function prime(){
  // Open the output with silence on the user's gesture. Never ramp the
  // master or consume a shot variation while the audio device starts up.
  if(readyAt>ctx.currentTime)return;
  readyAt=ctx.currentTime+.035;
  const wake=ctx.createBufferSource();
  wake.buffer=ctx.createBuffer(1,Math.ceil(.04*ctx.sampleRate),ctx.sampleRate);
  wake.connect(master);wake.onended=()=>wake.disconnect();wake.start();
 }
 function warm(preferred){
  const keys=Object.keys(acoustics).filter(k=>k!==preferred);
  const takes=[0,1,2];
  const queue=takes.flatMap(i=>keys.map(k=>[k,i]));
  if(acoustics[preferred])queue.unshift(...takes.map(i=>[preferred,i,'hall']));
  if(acoustics[preferred])queue.unshift(...takes.map(i=>[preferred,i]));
  const run=()=>{
   const entry=queue.shift();
   if(ctx.state==='closed'||!entry)return;
   buffer(...entry);if(queue.length)schedule();
  };
  const schedule=()=>globalThis.requestIdleCallback?globalThis.requestIdleCallback(run,{timeout:320}):setTimeout(run,25);
  schedule();
 }
 function release(v,at){
  v.env.gain.setTargetAtTime(0,at,.002);
  v.source.stop(at+.012);
 }
 function clear(){
  for(const v of voices)release(v,ctx.currentTime);
  voices.clear();foreground=null;foley.clear();stage.clear();
 }
 function shot(key,distance=0,when=0,room='open',pan=0,blocked=false,clip=null,comparisonTake=null){
  if(!acoustics[key]||!reports.gain.value||!master.gain.value||ctx.state==='closed')return;
  const far=distance>0;
  if(voices.size>=40){
   const oldest=Array.from(voices).find(v=>v.background);
   if(!oldest&&far)return;
   const drop=oldest||voices.values().next().value;
   release(drop,ctx.currentTime);voices.delete(drop);
  }
  const take=(far?'cpu:':'local:')+key,index=comparisonTake??(turns.get(take)||0);
  if(comparisonTake===null)turns.set(take,(index+1)%3);
  const source=ctx.createBufferSource(),env=ctx.createGain();
  source.buffer=buffer(key,index,room);
  let at=Math.max(ctx.currentTime,when,readyAt)+(clip?.delay||0);
  let stereo,filter;
  if(far){
   source.playbackRate.value=1+jitter()*.021;
   env.gain.value=(blocked?.19:.43)/(1+(distance/20)**2);
   if(clip){source.connect(env);}else{
   filter=ctx.createBiquadFilter();
   filter.type='lowpass';filter.frequency.value=Math.max(650,(blocked?1950:9400)/(1+distance/15));filter.Q.value=-3;
   source.connect(filter);
   if(ctx.createStereoPanner){
    stereo=ctx.createStereoPanner();stereo.pan.value=clamp(pan,-.86,.86);
    filter.connect(stereo);stereo.connect(env);
   }else filter.connect(env);
   }
  }else{
   // Retire only the previous local tail. On a slow render frame, two
   // simulation ticks can arrive together. Keep their attacks distinct.
   if(foreground){
    at=Math.max(at,Math.min(foreground.at+.045,at+.075));
    release(foreground,at);
   }
   env.gain.value=1;source.connect(env);
  }
  const releaseRoom=clip&&stage.route(env,reports,clip,'shot',reports.gain.value);
  if(!releaseRoom)env.connect(reports);
  const voice={source,env,at,background:far};
  voices.add(voice);
  if(!far)foreground=voice;
  source.onended=()=>{
   if(voice===foreground)foreground=null;
   releaseRoom?.();voices.delete(voice);source.disconnect();env.disconnect();filter?.disconnect();stereo?.disconnect();
  };
  source.start(at);
 }
 return {shot,mix,clear,warm,prime,foley,stage};
}
