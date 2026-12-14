import {WEAPONS,clamp} from './core.js';

// The camera offset is sampled both by the renderer and by the game's
// pointer ray. Keeping it apart from mouse input avoids stealing a drag
// when the screen settles. All clocks use simulation seconds.
const kickFeel={
 //        rise   lateral   drift   return   hand
 ar:       [1.16, .39,     .28,     9.6,    .93],
 swift:    [ .93, .48,     .36,    12.3,    .77],
 forge:    [1.09, .54,     .43,     8.1,   1.13],
 sniper:   [1.38, .23,     .19,     6.9,   1.65],
 nival:    [1.31, .36,     .22,     8.9,   1.34],
 pistol:   [1.43, .29,     .23,    11.7,    .87],
 crown:    [1.42, .31,     .26,     7.4,   1.49]
};
export function cameraKick(){
 const state={};
 let count=0,sequence=0,drift=0,rest=0,spring=0,side=0,hold=0,speed=0;
 function reset(){
  count=sequence=drift=rest=spring=side=hold=speed=0;
  Object.assign(state,{pitch:0,yaw:0,roll:0,hand:0,tilt:0,age:5,chain:0});
 }
 reset();
 function fire(key,aimed=false,crouch=0){
  const w=WEAPONS[key],[up,sway,curve,recover,lift]=kickFeel[key];
  if(state.age>Math.max(.315,w.rate*1.48)){count=0;drift=0;}
  state.chain=++count;
  // A slowly changing lateral tendency plus distinct variation per take.
  const k=++sequence,heat=1-Math.exp(-(count-1)*.22);
  const noise=Math.sin(77.71*k+3.81)*.72+Math.cos(5.892*k)*.28;
  drift=drift*.54+noise*.46;
  const wobble=drift+curve*Math.sin(k*.83+.63)+.28*Math.sin(k*2.29);
  const impulse=w.kick*up*(aimed?(w.scope?.5:.72):1)*(1-.23*crouch);
  const rise=impulse*(count===1?1.19:.89+.37*heat)*(.97+.09*Math.cos(k*2.63));
  const yaw=impulse*sway*wobble*(.7+heat);
  // Separate long-lived aim displacement and transient bounce. A burst
  // recovers only the bounce. The player keeps control of the base view.
  const fixedPitch=rise*(.44+.23*heat),fixedYaw=yaw*.52;
  rest=Math.min(.175,rest+rise-fixedPitch);
  side=clamp(side+yaw-fixedYaw,-.082,.082);
  spring=Math.min(.054,spring+rise*.38);
  hold=Math.min(.19,w.rate*1.09+.018);
  speed=recover;
  state.age=0;state.hand=Math.min(1.74,lift+state.hand*.34);
  state.tilt=wobble*lift;sample();
  return {pitch:fixedPitch,yaw:fixedYaw};
 }
 function sample(){
  state.pitch=rest+spring;
  state.yaw=side;
  state.roll=.013*state.tilt;
 }
 function tick(dt){
  if(state.age>=3||dt<=0)return;
  const relax=Math.max(0,dt-Math.max(0,hold-state.age));
  state.age+=dt;
  rest*=Math.exp(-speed*relax);
  side*=Math.exp(-speed*.83*relax);
  spring*=Math.exp(-33*dt);
  state.hand*=Math.exp(-15.7*dt);state.tilt*=Math.exp(-13*dt);
  if(state.age>=3){rest=side=spring=state.hand=state.tilt=0;}
  sample();
 }
 return {state,reset,fire,tick};
}

export function hitBearing(dx,dz){
 return Math.hypot(dx,dz)<.05?null:Math.atan2(dx,-dz);
}

// Keep a short-lived record of the direction at contact, never a reference
// to a moving opponent. Nearby angles share an arc. Each fades independently.
export function hitSignals(){
 const marks=Array.from({length:4},()=>({age:2,bearing:0,weight:0}));
 const state={marks};
 function reset(){
  Object.assign(state,{loss:0,age:2,shock:0,direction:0,flash:0,critical:0,trail:100});
  for(const m of marks)m.age=2;
 }
 reset();
 function hit(loss,hp,bearing,yaw,head=false){
  if(loss<=0)return;
  const intensity=clamp(.43+loss*.011+(head?.15:0),0,1);
  if(bearing!==null){
   let slot=marks.find(m=>m.age<.87&&Math.cos(m.bearing-bearing)>.872);
   if(!slot)slot=marks.reduce((old,m)=>m.age>old.age?m:old);
   slot.age=0;slot.bearing=bearing;slot.weight=intensity;
  }
  state.loss=loss+(state.age<.68?state.loss:0);
  state.direction=bearing===null?0:Math.sin(bearing+yaw);
  state.trail=Math.min(100,Math.max(hp+loss,state.age<.6?state.trail:0));
  state.age=0;state.shock=Math.min(1,intensity+.33*state.flash);
 }
 function tick(dt,hp,reduced=false){
  state.age+=dt;
  for(const m of marks)if(m.age<1)m.age+=dt;
  const a=state.age;
  state.flash=state.shock*(1-clamp((a-.068)/.425,0,1))**2;
  if(a>.29)state.trail=Math.max(hp,state.trail-128*dt);
  state.critical=hp>0&&hp<=30?.24+(30-hp)*.005:0;
  if(reduced)state.flash*=.45;
 }
 return {state,reset,hit,tick};
}

const arcPath=`<svg viewBox="0 0 256 256" aria-hidden="true">
 <path d="M58 45Q128 -10 198 45Q128 1 58 45" fill="#530d16" opacity=".75"/>
 <path d="M61 43Q128 -9 195 43Q128 8 61 43" fill="#ff4036"/>
 <path d="M89 27Q128 8 167 27" stroke="#ffdad0" fill="none" stroke-width="2"/>
 <path d="m116 29 12 8 12-8-12-2Z" fill="#ff5c41" stroke="#61140c" stroke-width="1"/>
 <path d="m124 30 4 3 4-3" stroke="#fff6df" fill="none" stroke-width="1.7"/>
 <path d="m74 28-4 8m112-8 4 8" stroke="#ff8a66" stroke-width="2"/>
</svg>`;
export function damageHUD($){
 const signals=hitSignals(),s=signals.state;
 const hurt=$('hurt'),alert=$('injury'),readout=$('lifeDelta'),bars=$('lostHealth'),group=$('vitals');
 const arcs=s.marks.map(()=>{
  const mark=document.createElement('div');mark.className='bearing';
  mark.innerHTML=arcPath;alert.appendChild(mark);return mark;
 });
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 let dormant=false;
 function paint(yaw,hp,time,still,level){
  if(dormant&&s.age>1.4&&!s.critical)return;
  const calm=still||reduced?.matches||level==='quiet';
  const pulse=calm?1:.84+.16*Math.cos(time*5.35);
  const intensity=Math.max(s.critical*pulse,s.flash*(calm?.59:1));
  hurt.style.opacity=String(intensity);
  group.classList.toggle('low',s.critical>0);
  group.classList.toggle('impacted',s.age<.265);
  bars.style.width=s.trail+'%';
  readout.textContent=s.age<1.15?'−'+s.loss:'';
  readout.style.opacity=String(clamp((1.15-s.age)/.33,0,1));
  for(let i=0;i<arcs.length;i++){
   const m=s.marks[i],node=arcs[i],live=m.age<.86;
   node.hidden=!live;
   if(!live)continue;
   const angle=m.bearing+yaw,k=calm?1:1+.19*Math.exp(-m.age*14);
   node.style.transform='rotate('+angle+'rad) scale('+k+')';
   node.style.opacity=String((.81+.19*m.weight)*clamp((.86-m.age)/.47,0,1));
  }
  dormant=s.age>=1.35&&!s.critical;
 }
 function reset(){
  signals.reset();dormant=false;paint(0,100,0,true);
 }
 return {...signals,paint,reset};
}
