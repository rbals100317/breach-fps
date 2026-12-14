import {burstField,uploadEffect} from './effects.js';

// A clock-driven view effect. Keep the lighting slot in the rig, even at
// zero intensity, so repeated pulses never change the light shader layout.
const flareVertex=`
 varying vec2 screen,card;
 uniform float span;
 void main(){
  vec4 view=modelViewMatrix*vec4(0.,0.,0.,1.);
  card=position.xy*2.;
  view.xy+=position.xy*span;
  vec4 clip=projectionMatrix*view;
  screen=clip.xy/clip.w;
  gl_Position=clip;
 }`;
const flareFragment=`
 varying vec2 screen,card;
 uniform float age,seed,energy,fade,guard;
 uniform sampler2D field;
 void main(){
  float life=clamp(age/.46,0.,1.);
  float wake=clamp(age/.105,0.,1.);
  vec2 v=card;
   vec2 jet=normalize(vec2(-.49+.15*sin(seed*3.),.69));
   float reach=dot(v,jet);
   v-=jet*.065*wake;
  float angle=seed*2.441+.4*wake;
  mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  vec2 uv=spin*v;
  vec2 low=texture2D(field,v*.49+vec2(seed*.17,-.62*life)).rg-.5;
  vec2 hi=texture2D(field,v*1.536+.244*low+vec2(.113*seed,-.82*life)).rg-.5;
  vec2 curls=texture2D(field,v*3.51+.31*hi+.22*low-jet*life*1.27+seed*.731).rg-.5;
   float noise=.64*low.x+.45*low.y+.34*hi.x+.21*hi.y+.22*curls.g;
   float billow=.38*low.g+.23*hi.y+.19*curls.x;
  vec2 plume=(v-vec2(-.078-.136*life,.04+.581*life))/
    vec2(.213+.244*life,.235+.24*life);
  float cloud=1.-smoothstep(.05,1.04,length(plume)+noise*1.49);
   float filament=1.-smoothstep(.015,.19,abs(v.x+.46*v.y+billow*.66+.064*cos(v.y*15.-life*5.)));
   cloud=clamp(cloud+filament*(.5+.55*noise)*smoothstep(.1,.32,v.y),0.,1.);
  float tendril=1.-smoothstep(.01,.22,abs(v.x+.095+.09*life+.12*sin(9.*v.y-5.*life)+.51*noise));
  // A thin vortex peels off the top of the hot jet and curls sideways.
  vec2 drift=v-jet*(.122+.51*life)+.33*low+.17*hi;
  float rim=abs(length(drift*vec2(.94,1.22))-.096-.228*life+.068*curls.g);
  float roll=(1.-smoothstep(.003,.097+.05*life,rim))*smoothstep(-.19,.21,billow+.18*hi.r);
  float vapour=(.47*roll+cloud*(.43+.31*low.g)+tendril*.16*smoothstep(0.,.54,v.y)*cloud)*
    smoothstep(.002,.057,age)*(1.-life);
  vec3 soot=mix(vec3(.092,.109,.132),vec3(.56,.62,.66),clamp(.56+noise,0.,1.));
  float dist=length(v),a=atan(uv.y,uv.x+.0001);
  float ray=pow(max(0.,cos((3.+mod(seed,3.))*a+sin(3.*a)*.74+noise*2.36)),4.);
  float secondary=pow(max(0.,sin(7.*a+1.73*noise)),6.);
  float lobes=(.26+.178*ray+.155*secondary+.26*billow+.21*max(0.,reach))*(.62+.54*sin(wake*3.14));
  float crossJet=dot(v,vec2(-jet.y,jet.x));
  float tongue=length(vec2((reach-.18-.23*wake)*.68,crossJet*1.73)+.195*hi+.124*low);
  float gas=(1.-smoothstep(.017,.28,tongue+.13*curls.y))*(.41+.83*wake);
  float shreds=smoothstep(-.019,.25,noise+.34*hi.g-.16*billow);
  float rimLight=smoothstep(.08,.29,reach)*shreds*(1.-smoothstep(.03,.34,abs(crossJet+.49*billow)));
  float heat=1.-smoothstep(.08,1.,wake);
  float flame=dist/max(.088,lobes)-noise*.93-.29*curls.y;
  float core=max(gas,1.-smoothstep(.29,1.17,flame));
  float base=exp(-dist*9.1),halo=exp(-dist*4.66);
  float streak=exp(-abs(v.y+v.x*.051)*105.)*exp(-abs(v.x)*4.);
  float fire=clamp(core*.69+base*.85+noise*.72-.38*wake-.32*billow,0.,1.);
  vec3 warm=mix(vec3(.85,.045,.003),vec3(1.24,.337,.017),smoothstep(.14,.68,fire));
  warm=mix(warm,vec3(1.67,1.31,.78),smoothstep(.56,.96,fire));
  float corona=exp(-abs(flame-.76)*5.)*(.59+.41*ray);
  float flash=(core+.51*halo+.72*base+.37*streak+.32*corona)*heat;
  float after=exp(-dist*6.)*smoothstep(.013,.043,age)*(1.-smoothstep(.055,.18,age));
  flash+=.32*after+.86*rimLight*(1.-smoothstep(.18,1.,wake));
  warm+=vec3(.73,.22,.025)*shreds*gas;
  warm+=vec3(.55,.41,.27)*exp(-abs(crossJet)*14.-dist*3.1)*heat;
  soot+=after*vec3(.47,.20,.044);
  float motes=0.;
  if(age<.215){
   for(int i=0;i<16;i++){
    float j=float(i),phase=seed*2.441+j*2.4+sin(seed+j*3.72)*.313;
    float fleck=fract((j+seed*.173)*.3723);
    vec2 path=normalize(vec2(cos(phase),sin(phase))+.31*jet);
    float cycle=clamp(age*(4.9+2.61*fract(j*.713)),0.,1.);
    float reach=(.148+.793*(1.-pow(1.-cycle,3.)))*(.62+.37*fract(j*.211));
    vec2 local=v+vec2(0.,cycle*cycle*.235)-path*reach;
    vec2 diff=vec2(dot(local,path)*(6.3+fleck*19.+cycle*21.),dot(local,vec2(-path.y,path.x))*(101.+fleck*147.));
    motes+=max(0.,1.-length(diff))*(1.-cycle)*(.34+.93*fleck);
   }
  }
  float sparks=min(1.,motes*1.84);
  float hit=clamp((flash+sparks)*energy,0.,1.);
  vec3 colour=mix(soot,mix(warm,vec3(1.31,.72,.28),sparks),hit/max(.0001,hit+vapour));
  float opacity=min(1.,hit+vapour)*(1.-smoothstep(.774,1.,dist));
  opacity*=mix(1.,smoothstep(.022,.128,length(screen*vec2(1.45,1.))),guard);
  if(opacity<.004)discard;
  gl_FragColor=vec4(colour,opacity*fade);
  #include <colorspace_fragment>
 }`;

const pulseTextures=new WeakMap();
export const shotTail=.46;
export function pulseArt(T,root,anchor,key){
 if(!pulseTextures.has(T))pulseTextures.set(T,burstField(T));
 const span={ar:.895,swift:.69,nival:1.07,sniper:1.012,pistol:.476,crown:.645,forge:1.02}[key];
 const uniforms={field:{value:pulseTextures.get(T)},age:{value:0},seed:{value:0},
  span:{value:span},energy:{value:1},fade:{value:1},guard:{value:1}};
 const shader=new T.ShaderMaterial({vertexShader:flareVertex,fragmentShader:flareFragment,
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
 const card=new T.Mesh(new T.PlaneGeometry(1,1),shader);
 card.frustumCulled=false;card.renderOrder=5;card.name='Pulse and vapour';anchor.add(card);
 const amber=new T.PointLight(0xffa14c,0,1.31,1.54);
 amber.name='Pulse light';amber.position.copy(anchor.position);amber.position.z+=span*.32;
 amber.position.y+=.135;amber.position.x-=.117;root.add(amber);
 anchor.visible=false;
 return (age,seed=0,dim=true,zoom=0,preview=false)=>{
  const active=age>=0&&age<shotTail;
  anchor.visible=active;
  if(!active){amber.intensity=0;return;}
  uniforms.age.value=age;
  uniforms.seed.value=seed%47;
  uniforms.fade.value=(dim?.755:1)*(1-zoom*.66);
  uniforms.energy.value=.99+.11*Math.sin(seed*8.17);
  uniforms.span.value=span*(.964+.093*Math.sin(seed*3.71)+.16*Math.min(1,age/.13));
  uniforms.guard.value=preview?0:1;
  amber.intensity=Math.max(0,1-age/.149)**2*(dim?.44:.84)*(1-.78*zoom)*span;
 };
}

// A short gallery clip with deliberate spacing, independent of game rules.
export const previewShots=[.18,.63,1.125];
export function pulsePreview(elapsed,dim){
 const id=previewShots.findLastIndex(start=>start<=elapsed);
 const shotAge=id<0?-1:elapsed-previewShots[id];
 return {shotAge,shotIndex:id+4,preview:true,dim,
  recoil:shotAge<0?0:.822*Math.exp(-shotAge*14)};
}

export function animatePulse(model,frame){
 const {shotAge=-1,shotIndex=0,dim=true,zoom=0,preview=false,motion=1}=frame;
 model.pulse?.(shotAge,shotIndex,dim,zoom,preview);
 if(!(shotAge>=0&&shotAge<shotTail))return 0;
 const strength=motion*(1-.86*zoom)*(model.key==='crown'?1.28:model.key==='swift'?.789:1);
 const bounce=Math.sin(shotAge*41)*Math.exp(-shotAge*16)*strength;
 const settle=Math.sin(shotAge*28)*Math.exp(-shotAge*13)*strength;
 const side=Math.sin(shotIndex*4.39+.671);
 const {g}=model;
 g.position.x+=.009*settle*side;
 g.position.z+=.017*bounce;
 g.position.y+=.011*bounce-.006*settle;
 g.rotation.x+=.044*bounce-.023*settle;
 g.rotation.z+=.058*settle*(.6+.57*side);
 g.rotation.y+=.012*bounce*side;
 return .84*bounce+.67*settle;
}

// Screen-space ribbons. Clip both endpoints in view space before dividing
// by depth. Shared buffers replace transient line meshes in busy matches.
export function createLightTrails(T,scene){
 const capacity=56;
 const slots=Array.from({length:capacity},()=>({a:new T.Vector3(),b:new T.Vector3(),colour:new T.Color(),age:0,duration:0}));
 const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
 geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);
 const attr=name=>{
  const out=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
  geo.setAttribute(name,out.setUsage(T.DynamicDrawUsage));return out;
 };
 const start=attr('lineFrom'),end=attr('lineTo'),tint=attr('lineTint');
 const size=new T.Vector2(1280,720);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  side:T.DoubleSide,forceSinglePass:true,uniforms:{resolution:{value:size}},
  vertexShader:`
   uniform vec2 resolution;
   attribute vec3 lineFrom,lineTo,lineTint;
   varying vec2 xy;
   varying vec3 tint;
   void main(){
    vec4 a=modelViewMatrix*vec4(lineFrom,1.),b=modelViewMatrix*vec4(lineTo,1.);
    xy=position.xy+vec2(.5,0.);
    tint=lineTint;
    if(a.z>-.072&&b.z>-.072){gl_Position=vec4(-2.,-2.,-2.,1.);return;}
    if(a.z>-.072)a=mix(a,b,(-.072-a.z)/(b.z-a.z));
    if(b.z>-.072)b=mix(b,a,(-.072-b.z)/(a.z-b.z));
    a=projectionMatrix*a;b=projectionMatrix*b;
    vec2 dir=(b.xy/b.w-a.xy/a.w)*resolution;
    vec2 perp=vec2(-dir.y,dir.x)/max(.01,length(dir));
    vec4 screen=mix(a,b,xy.x);
    screen.xy+=perp*xy.y*11.2/resolution*screen.w;
    gl_Position=screen;
   }`,
  fragmentShader:`
   varying vec2 xy;
   varying vec3 tint;
   void main(){
    float core=exp(-24.*abs(xy.y));
    float line=core+.29*exp(-6.8*abs(xy.y));
    vec3 hot=mix(tint,vec3(max(tint.r,max(tint.g,tint.b))),core*.48);
    gl_FragColor=vec4(hot,clamp(line*(.27+.61*xy.x),0.,1.));
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.visible=false;
 mesh.name='Light trails';mesh.renderOrder=4;geo.instanceCount=0;scene.add(mesh);
 let cursor=0;
 function trace(a,b,hex=0xffcf77,duration=.091){
  const slot=slots[cursor++%capacity];
  slot.a.copy(a);slot.b.copy(b);slot.age=0;slot.duration=duration;slot.colour.setHex(hex);
 }
 function step(dt){
  let n=0;
  for(const s of slots){
   if(s.age>=s.duration)continue;
   const head=s.age/s.duration,fade=(1-head)**2;
   const t=.018+.691*head;
   start.setXYZ(n,s.a.x+(s.b.x-s.a.x)*t,s.a.y+(s.b.y-s.a.y)*t,s.a.z+(s.b.z-s.a.z)*t);
   end.setXYZ(n,s.b.x,s.b.y,s.b.z);
   tint.setXYZ(n,s.colour.r*fade,s.colour.g*fade,s.colour.b*fade);
   s.age+=dt;n++;
  }
  geo.instanceCount=n;
  mesh.visible=n>0;
  if(mesh.visible){uploadEffect(start,n);uploadEffect(end,n);uploadEffect(tint,n);}
 }
 function clear(){for(const s of slots)s.duration=0;step(0);cursor=0;}
 return {trace,step,size,clear};
}
