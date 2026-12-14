import {clamp} from './core.js';

// These are sound-design parameters. A common sample rate keeps memory use
// independent of the player's output device.
export const FX_RATE=32000;
export function fxRandom(seed){
 let s=seed|0;
 return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s/2147483648;};
}
const ft=2*Math.PI/FX_RATE;
// Contact tone, sole noise, grit, resonance, decay, short reflection and brass sustain.
const surfaces={
 deck:  [106, .36,.22, 416,.065,.024,1.1],
 stair: [124, .51,.24, 605,.051,.015,.93],
 hall:  [92,  .35,.18, 308,.056,.037,.81],
 stone: [105, .44,.47, 510,.033,.004,.78],
 pier:  [75,  .27,.47, 191,.086,.012,.53],
 rain:  [88,  .34,.60, 279,.054,.008,.57],
 powder:[77,  .17,.91, 160,.043,.001,.13]
};
function foleyPrint(out,peak){
 let top=.001,dc=0;
 for(let i=0;i<out.length;i++){
  dc+=.0035*(out[i]-dc);
  out[i]=(out[i]-dc)*Math.min(1,i/17,(out.length-1-i)/330);
  top=Math.max(top,Math.abs(out[i]));
 }
 for(let i=0;i<out.length;i++)out[i]*=peak/top;
 return out;
}
export function renderFootstep(name,variant=0,action='walk'){
 const [pitch,hard,grit,bell,tail,echo]=surfaces[name];
 const random=fxRandom(751327+variant*37139+bell*7);
 const land=action==='land',sliding=action==='slide',snow=name==='powder',wet=name==='rain';
 const out=new Float32Array(Math.floor(FX_RATE*(sliding?.56:land?.42:.335)));
 const toe=(land?.026:.062)+random()*.008,shoe=1+.042*random();
 const scuff=sliding?.18:snow?.085:wet?.073:.054,body=pitch*shoe*(land?.84:1);
 let l=0,m=0,h=0,b=0,phase=0,glass=0,grain=0,dust=0;
 const deck=name==='deck'||name==='stair';
 const drops=wet?Array.from({length:24},()=>[.033+.165*Math.abs(random()),900+780*random(),.044+.12*Math.abs(random())]):[];
 for(let i=0;i<out.length;i++){
  const t=i/FX_RATE,v=t-toe,n=random();
  h+=.59*(n-h);m+=hard*(h-m);l+=.076*(m-l);b+=.028*(l-b);
  const foot=Math.min(1,t*490)*Math.exp(-t/(land?.047:.034));
  const roll=v>0?Math.min(1,v*420)*Math.exp(-v/(land?.041:.026)):0;
  const sole=foot+(land?.88:.6)*roll;
  const rub=Math.max(0,t-.016)/scuff;
  const drag=rub*Math.exp(1-rub);
  if(i%107===0)grain=.18+.82*Math.pow(Math.abs(random()),2);
  if(i%47===0)dust=.31+.69*Math.abs(random());
  const speck=(snow?m-l:wet?.8*(h-m)+.27*(m-l):h-l);
  const fabric=(h-m)*Math.exp(-Math.abs(v-.067)*31)*.071;
  const dirt=(.3+grain)*dust*speck*grit*(sliding?1.35:1)*drag;
  phase+=ft*body*(.77+1.35*Math.exp(-t*105)+.26*roll);
  const heel=Math.sin(phase)*.39+Math.sin(1.68*phase)*.15+2.13*b;
  const ring=(Math.sin(ft*bell*i)+.55*Math.sin(ft*bell*2.27*i))*.086*Math.exp(-t/tail);
  const tap=(m-l)*hard*1.23+(h-m)*hard*.58+1.52*(l-b);
  const follow=Math.max(0,t-toe*.61);
  const thud=follow>0?Math.exp(-follow*19)*Math.sin(i*ft*(deck?172:134))*.11:0;
  const dragTail=Math.exp(-Math.abs(t-.176)*22)*(m-l)*.12*grain;
  const plate=deck?Math.exp(-t*18)*(.072*Math.sin(i*ft*323)+.054*Math.sin(i*ft*627)+.022*Math.sin(i*ft*1203)):0;
  glass=.977*glass+(wet&&random()>.996?.23*random():0);
  const splash=(wet?glass*Math.sin(i*ft*(1400+3750*t))*drag:0);
  out[i]=(heel*sole+tap*(foot+.82*roll)+ring)*(sliding?.47:1)+fabric+dirt*(snow?1.52:wet?1.29:.89)+splash+thud+plate+dragTail;
 }
 for(const [start,freq,amp] of drops){
  const at=Math.round(start*FX_RATE);
  for(let i=0;i<FX_RATE*.047;i++){
   const t=i/FX_RATE;
   out[at+i]+=amp*Math.exp(-t*113)*Math.sin(ft*i*freq*(.85+19*t));
  }
 }
 if(echo>.01){
  for(const delay of [echo,echo*2.2]){
   const offset=Math.floor(delay*FX_RATE);let low=0;
   for(let i=offset;i<out.length;i++){
    low+=.29*(out[i-offset]-low);
    out[i]+=low*(delay===echo?.24:.12);
   }
  }
 }
 return foleyPrint(out,land?.77:sliding?.4:.56);
}

// Inharmonic partials with independent decay and close pairs give the
// small metallic ring its movement. Rebounds come from the scene clock.
export function renderBrass(name,variant=0,weight=1){
 const [,hard,,bell,,,sustain]=surfaces[name];
 const random=fxRandom(83287+variant*350017+bell*97);
 const pitch=(1+.063*random())*(weight===0?1.17:weight===2?.87:1);
 const out=new Float32Array(Math.ceil((.048+.26*sustain)*FX_RATE));
 const tones=[[1217,.21,.016],[2186,.24,.045],[2450,.22,.034],[3553,.29,.039],
  [3871,.16,.044],[4521,.19,.024],[5578,.21,.031],[5924,.17,.021],[7236,.16,.016],[9031,.15,.014]];
 for(const [freq,amp,life] of tones){
  const step=ft*freq*pitch*(1+random()*.009);
  const fall=Math.exp(-1/(FX_RATE*life*sustain));
  let a=amp*sustain*(.85+.15*random()),phase=random()*Math.PI;
  for(let i=0;i<out.length;i++,a*=fall,phase+=step)out[i]+=a*Math.sin(phase);
 }
 let low=0;
 for(let i=0;i<out.length;i++){
  const t=i/FX_RATE,n=random();low+=.16*(n-low);
  const ring=Math.exp(-t*57)*(.63*(n-low)+.34*low)*sustain;
  const flick=Math.exp(-Math.abs(t-.019-variant*.004)*249)*(.52*n+.16*low);
  out[i]+=ring+flick*sustain+(2.04*hard*(n-low)+1.12*low)*Math.exp(-t*246)
   +Math.sin(i*ft*bell*1.65)*.23*Math.exp(-t*132);
 }
 // A rolling contact adds two short secondary rattles; scene rebounds
 // still choose the timing, surface and location of subsequent impacts.
 const delay=Math.floor((.028+.009*random())*FX_RATE);
 for(let i=delay;i<out.length;i++)out[i]+=out[i-delay]*.32*sustain;
 return foleyPrint(out,.16+.44*sustain);
}

export function renderImpact(variant=0){
 const random=fxRandom(338831+variant*72917),out=new Float32Array(.32*FX_RATE);
 let lo=0,mid=0,air=0,phase=0;
 for(let i=0;i<out.length;i++){
  const t=i/FX_RATE,n=random();
  air+=.54*(n-air);mid+=.17*(air-mid);lo+=.042*(n-lo);
  phase+=ft*(57+185*Math.exp(-t*130));
  const snap=(air-mid)*1.27*Math.exp(-t*186);
  const pad=(.54*Math.sin(phase)+3.23*lo)*Math.exp(-t*28);
  const cloth=(mid-lo)*.84*Math.exp(-Math.abs(t-.043)*29);
  out[i]=Math.tanh(snap+pad+cloth);
 }
 return foleyPrint(out,.86);
}

export function renderGlass(variant=0){
 const random=fxRandom(913763+variant*711);
 const out=new Float32Array(Math.round(FX_RATE*.83));
 let low=0;
 for(let i=0;i<FX_RATE*.145;i++){
  const n=random();low+=.3*(n-low);
  out[i]=(n*.94-low)*Math.exp(-i/FX_RATE*39);
 }
 for(let i=0;i<54;i++){
  const time=Math.abs(random())**1.63*.61;
  const start=Math.floor(time*FX_RATE);
  const omega=ft*(3510+2370*random()),level=(1-time)*(.12+.13*random());
  for(let j=0;j<FX_RATE*.143;j++){
   const t=j/FX_RATE;
   out[start+j]+=level*Math.exp(-t*(64+i*.5))*(Math.sin(j*omega)+.44*Math.sin(j*omega*1.791)+.39*random());
  }
 }
 return foleyPrint(out,.76);
}

// Cinematic impact with three scales of turbulence, late stone ticks and
// a quiet tail. No oscillator nodes or extra timers per particle.
export function renderBlast(variant=0){
 const out=new Float32Array(Math.ceil(FX_RATE*1.82)),rng=fxRandom(997155+1349*variant);
 let bite=0,mid=0,low=0,bass=0,phase=0;
 for(let i=0;i<out.length;i++){
  const n=rng(),t=i/FX_RATE;
  bite+=.76*(n-bite);mid+=.157*(bite-mid);low+=.034*(mid-low);bass+=.014*(low-bass);
  phase+=ft*(31+87*Math.exp(-t*31)+bass*145);
  const rumble=(.37*Math.sin(phase)+8*bass)*Math.exp(-t*4.89);
  const dust=(mid-low)*Math.exp(-t*4.71);
  const body=(low-bass)*Math.exp(-t*3.43)*(2.54+1.4*Math.sin(47*t));
  const detonate=(bite-mid)*1.42*Math.exp(-t*51)+4.1*mid*Math.exp(-t*15);
  out[i]=Math.tanh((detonate+rumble+body+dust)*1.67);
 }
 for(const lag of [.131,.28,.44]){
  let state=0;
  for(let i=Math.floor(lag*FX_RATE);i<out.length;i++){
   state+=.23*(out[i-Math.floor(lag*FX_RATE)]-state);
   out[i]+=.21*state;
  }
 }
 for(let j=0;j<41;j++){
  const start=Math.floor(FX_RATE*(.17+Math.abs(rng())*1.02)),k=.23+.18*j/41;
  let grit=0;
  for(let i=0;i<1630;i++){
   grit+=k*(rng()-grit);
   out[start+i]+=grit*.27*Math.exp(-i/313);
  }
 }
 return foleyPrint(out,.96);
}

// A compact contact layer follows the same material and playback time
// as the particle burst. Independent variations keep repeated taps distinct.
export function renderContact(surface,variant=0){
 const hard=surface==='metal',ice=surface==='glass',snow=surface==='powder',wood=surface==='wood';
 const rng=fxRandom(278345+variant*427),length=hard?.4:ice?.238:snow?.22:.285;
 const out=new Float32Array(Math.floor(FX_RATE*length));
 let low=0,body=0;
 for(let i=0;i<out.length;i++){
  const t=i/FX_RATE,n=rng();low+=.32*(n-low);body+=.064*(low-body);
  const front=(Math.min(1,t*6700)*Math.exp(-(snow?57:103)*t));
  out[i]=front*((n-low)*(snow?.08:wood?.23:.7)+low*.83+body*(snow?3.7:1.15));
  if(hard||ice){
   const k=ice?4174:984;
   const a=ft*i*k*(1+.027*variant);
   out[i]+=.154*Math.exp(-t*(ice?39:17))*(Math.sin(a)+.56*Math.sin(2.185*a)+.39*Math.sin(2.792*a));
  }
  if(wood)out[i]+=.28*Math.sin(332*ft*i)*Math.exp(-t*57);
 }
 for(let j=0;j<(hard?6:17);j++){
  const start=Math.floor((.011+.72*length*Math.abs(rng())**1.4)*FX_RATE);
  const volume=.28*(1-start/out.length);
  for(let k=0;k<436&&start+k<out.length;k++)out[start+k]+=rng()*volume*Math.exp(-k/(snow?270:86))*(snow?.22:1);
 }
 return foleyPrint(out,snow?.35:ice?.65:.56);
}

export function foleyRack(ctx,master,stage){
 const cache=new Map(),voices=new Set(),buses={},rounds={};
 const rng=fxRandom(571009);
 let lastPing=-10,lastHurt=-10;
 for(const bus of ['step','brass','hurt','glass','blast','contact']){
  buses[bus]=ctx.createGain();buses[bus].connect(master);
 }
 function mix(step=.85,brass=.7){
  buses.step.gain.value=clamp(step,0,1);buses.brass.gain.value=clamp(brass,0,1);
 }
 mix();
 function sound(bus,name,action,pan,volume,speed,when,clip){
  if(!buses[bus].gain.value||!master.gain.value||!volume||ctx.state==='closed')return;
  const id=bus+name+action,variant=rounds[id]||0;
  rounds[id]=(variant+1)%(bus==='step'?4:3);
  const key=id+variant;
  let buf=cache.get(key);
  if(!buf){
   const pcm=bus==='step'?renderFootstep(name,variant,action):
    bus==='brass'?renderBrass(name,variant,action):bus==='glass'?renderGlass(variant):
    bus==='blast'?renderBlast(variant):bus==='contact'?renderContact(name,variant):renderImpact(variant);
   buf=ctx.createBuffer(1,pcm.length,FX_RATE);
   buf.getChannelData(0).set(pcm);cache.set(key,buf);
  }
  if(voices.size>=18){
   const item=Array.from(voices).find(v=>v.bus==='brass')||voices.values().next().value;
   stop(item);voices.delete(item);
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=(!clip||clip.local)?ctx.createStereoPanner?.():null;
  src.buffer=buf;src.playbackRate.value=speed;
  gain.gain.value=volume;src.connect(gain);
  if(stereo){stereo.pan.value=clamp(pan,-1,1);gain.connect(stereo);}
  const end=stereo||gain;
  const releaseRoom=clip&&stage?.route(end,buses[bus],clip,bus,buses[bus].gain.value);
  if(!releaseRoom)end.connect(buses[bus]);
  const v={src,gain,bus};voices.add(v);
  src.onended=()=>{releaseRoom?.();voices.delete(v);src.disconnect();gain.disconnect();stereo?.disconnect();};
  src.start(Math.max(ctx.currentTime,when||0)+(clip?.delay||0));
 }
 function stop(v){
  v.gain.gain.setTargetAtTime(0,ctx.currentTime,.002);v.src.stop(ctx.currentTime+.013);
 }
 function clear(){
  for(const v of voices)stop(v);
  voices.clear();lastPing=lastHurt=-10;
 }
 function step(name,phase,pace,action='walk',crouch=0,when=0,clip=null){
  const k=clamp(pace,0,1),land=action==='land';
  const level=(land?.53:action==='slide'?.44:.134+.245*k)*(1-.43*crouch);
  sound('step',name,action,land?0:Math.sin(phase)*.225,level,(land?1:.92+.133*k)+rng()*.024,when,clip);
 }
 function remoteStep(name,pan,distance,blocked,clip=null,when=0){
  if(distance>=16)return;
  const level=.29*(1-distance/16)**1.5;
  sound('step',name,'walk',pan,level*(blocked?.24:1),.946+rng()*.032,when,clip);
 }
 function brass(name,size,hit,speed,pan,distance=1,own=true,when=0,clip=null){
  const at=Math.max(ctx.currentTime,when);
  if(hit>3||distance>10||at-lastPing<(own?.022:.049))return;
  const g=(own?.428:.133)/(1+(distance/4)**2);
  const strength=Math.min(1,speed/4.1)**.56*[0,1,.68,.29][hit];
  if(strength*g<.009)return;
  lastPing=at;
  sound('brass',name,size<.044?0:size>.051?2:1,pan,g*strength,1+rng()*.043+(hit-1)*.035,at,clip);
 }
 function hurt(loss,pan,when=0){
  const t=Math.max(ctx.currentTime,when);
  if(t-lastHurt<.033)return;
  lastHurt=t;
  sound('hurt','',0,pan*.41,.38+.33*Math.min(1,loss/55),1+rng()*.06,t);
 }
 function glass(pan,amount,when=0,clip=null){
  sound('glass','',0,pan,.62*amount,.97+rng()*.063,when,clip);
 }
 function blast(pan,amount,when=0,clip=null){
  sound('blast','',0,pan*.77,amount,.996+rng()*.043,when,clip);
 }
 function contact(surface,amount,clip,when=0){
  sound('contact',surface,0,clip?.pan||0,.51*amount,.944+rng()*.076,when,clip);
 }
 return {mix,step,remoteStep,brass,hurt,glass,blast,contact,clear};
}
