// Pooled, clock-driven visual effects for the three arena items. No per-pixel
// ray queries, material creation at burst time, or changes to match state.
function burstField(T){
 const n=128,data=new Uint8Array(n*n*4);
 let seed=12345678;
 for(let channel=0;channel<2;channel++){
  const values=new Float32Array(n*n);
  for(let size=4;size<=64;size*=2){
   const grid=Float32Array.from({length:size*size},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5);
   for(let i=0;i<n*n;i++){
    const x=(i%n)*size/n,y=(i/n|0)*size/n,a=x|0,b=y|0,c=(a+1)%size,d=(b+1)%size;
    const u=(x-a)**2*(3-2*(x-a)),v=(y-b)**2*(3-2*(y-b));
    values[i]+=((grid[a+b*size]*(1-u)+grid[c+b*size]*u)*(1-v)+
     (grid[a+d*size]*(1-u)+grid[c+d*size]*u)*v)*Math.pow(4/size,.69);
   }
  }
  for(let j=0;j<n*n;j++)data[4*j+channel]=Math.max(0,Math.min(255,127+values[j]*171));
 }
 const tex=new T.DataTexture(data,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}

const burstVert=`
 attribute vec3 origin;
 attribute vec4 particle;
 attribute vec4 params;
 varying vec2 p;
 varying vec4 style;
 varying float alpha,life;
 void main(){
  vec4 center=modelViewMatrix*vec4(origin,1.);
  p=position.xy*2.;
  style=params;
  life=particle.x;
  float a=particle.w;
  if(params.x==2.){
   vec3 drift=mat3(viewMatrix)*vec3(sin(params.z),params.w,cos(params.z));
   a=atan(drift.y,drift.x+.00001);
  }
  mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 delta=turn*(position.xy*particle.yz);
  if(params.x==4. || params.x==5.){
   center.xyz+=mat3(viewMatrix)*vec3(delta.x,0.,delta.y);
  }else center.xy+=delta;
  // Keep the in-world card from filling the screen at point blank range.
  alpha=params.y*smoothstep(.11, .7+particle.y*.21,-center.z);
  gl_Position=projectionMatrix*center;
 }`;
const burstFrag=`
 uniform sampler2D field;
 varying vec2 p;
 varying vec4 style;
 varying float alpha,life;
 void main(){
  float id=style.x,r=length(p),a=alpha;
  if(r>=1. || a<.001)discard;
  vec3 c=vec3(0.);
  if(id<1.5 || id==4.){
   vec2 uv=p*.36+style.z+vec2(.095,-.23)*life;
   vec2 low=texture2D(field,uv).rg-.5;
   vec2 hi=texture2D(field,uv*2.8+.31*low+vec2(.54,-.38*life)).gr-.5;
   float billow=.57*low.x+.37*low.y+.27*hi.x+.16*hi.y;
   float f=1.-r+.66*billow;
   a*=smoothstep(.01,.26,1.-r);
   if(id==0.){
    // Hot core breaks into dark, rising lobes, each on its own clock.
    float fire=clamp(.67*f+.9*billow+.634-life*1.77,0.,1.);
    c=mix(vec3(.045,.035,.032),vec3(.37,.044,.007),smoothstep(.01,.39,fire));
    c=mix(c,vec3(1.9,.27,.015),smoothstep(.28,.65,fire));
    c=mix(c,vec3(1.9,1.35,.43),smoothstep(.57,.94,fire));
    c+=vec3(.11,.095,.08)*max(0.,p.y*.52+billow+.19)*life;
    a*=smoothstep(.067,.44,f-.2*life);
   }else if(id==4.){
    float wave=abs(r+.07*billow-.78);
    a*=(1.-smoothstep(.006,.043+.21*life,wave))*(.8+.69*billow);
    c=vec3(.87,.63,.37);
   }else{
    float rim=clamp(.49+.4*p.y+.91*billow+.47*low.y,0.,1.);
    c=mix(vec3(.068,.049,.042),vec3(.38,.298,.213),rim);
    c=mix(c,mix(vec3(.138,.158,.18),vec3(.65,.73,.77),rim),style.w);
    a*=smoothstep(.035,.68,f+.14*billow);
   }
  }else if(id==2.){
   float hot=1.-smoothstep(0.,.83,r);
   c=mix(vec3(1.,.114,.012),vec3(1.7,.98,.28),hot);
   a*=hot*hot;
  }else if(id==3.){
   float star=exp(-abs(p.y)*114.)+.54*exp(-abs(p.x)*116.);
   float ghost=exp(-abs(r-.64)*59.)+.48*exp(-abs(r-.61)*25.);
   c=mix(vec3(.33,.6,.79),vec3(1.05,.95,.72),style.w);
   a*=(.85*star+exp(-r*5.3)+.29*ghost)*smoothstep(0.,.42,1.-r);
  }else{
   c=mix(vec3(1.,.34,.042),vec3(.41,.68,.93),style.w);
   a*=(1.-r)*(1.-r);
  }
  gl_FragColor=vec4(c,min(1.,a));
  #include <colorspace_fragment>
 }`;

export function createBursts(T,scene){
 const noise=burstField(T),count=8;
 // Two shared draws keep all sparks above the softer layers.
 function pool(glow){
  const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
  geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);
  function stream(key,size){
   const attr=new T.InstancedBufferAttribute(new Float32Array(count*(glow?36:20)*size),size);
   geo.setAttribute(key,attr.setUsage(T.DynamicDrawUsage));return attr;
  }
  const origin=stream('origin',3),particle=stream('particle',4),params=stream('params',4);
  const mat=new T.ShaderMaterial({uniforms:{field:{value:noise}},vertexShader:burstVert,fragmentShader:burstFrag,
   transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending});
  const mesh=new T.Mesh(geo,mat);scene.add(mesh);mesh.frustumCulled=false;mesh.visible=false;
  mesh.name=glow?'Glow and streaks':'Dust and embers';mesh.renderOrder=glow?3:2;
  geo.instanceCount=0;
  return {
   mesh,write(id,x,y,z,t,w,h,angle,strength,seed=0,shade=0){
    if(strength<.001||t>=1||t<0||geo.instanceCount>=origin.count)return;
    const i=geo.instanceCount++;
    origin.setXYZ(i,x,y,z);particle.setXYZW(i,t,w,h,angle);
    params.setXYZW(i,id,strength,seed,shade);
   },
   flush(){
    mesh.visible=geo.instanceCount>0;
    if(mesh.visible)origin.needsUpdate=particle.needsUpdate=params.needsUpdate=true;
   }
  };
 }
 const haze=pool(false),glow=pool(true);
 let cursor=0;
 const slots=Array.from({length:count},()=>({age:0,duration:0}));
 const rand=(i)=>{const k=Math.sin(329.23*i+81)*4357.968;return k-Math.floor(k);};
 function emit(event,ground=event.y,dim=true){
  const {x,y,z,kind}=event;
  if(!['frag','flash','smoke'].includes(kind))return;
  let slot=slots.find(s=>s.age>=s.duration);
  if(!slot)slot=slots.reduce((a,b)=>a.age/a.duration>b.age/b.duration?a:b);
  Object.assign(slot,{x,y,z,kind,ground,age:0,dim,seed:cursor++*13,duration:kind==='frag'?1.72:kind==='flash'?.51:.89});
 }
 function frame(s){
  const {x,y,z,ground,seed,kind,dim}=s,a=s.age,u=a/s.duration;
  const flash=kind==='flash',smoke=kind==='smoke',frag=kind==='frag';
  const base=ground+.029;
  if(flash){
   const size=1.47+2.36*(1-(1-u)**4),k=(1-u)**2*(dim?.63:1.05);
   glow.write(3,x,y+.42,z,u,size,size,.06,k,0,dim?0:1);
   glow.write(6,x,y+.42,z,u,2.1*size,.18*size,-.04,.75*k,0,1);
   glow.write(5,x,base,z,u,5,5,0,.64*k,0,1);
  }
  if(frag){
   const blast=a/.48,heat=Math.max(0,1-blast)**2;
   glow.write(6,x,y+.38,z,blast,5.7,5.7,0,.74*heat);
   glow.write(5,x,base,z,blast,8.2,8.2,0,1.06*heat);
   const w=a/.67,r=1+6.5*(1-(1-w)**3);
   if(y-ground<1.6)haze.write(4,x,base,z,w,r,r,seed,.66*(1-w));
  }
  const n=flash?4:smoke?13:9;
  for(let i=0;i<n;i++){
   const j=seed+i,b=rand(j),c=rand(j+37),ang=2.4*j,
    t=(u-i*.005)/(.7+.24*c),grow=1-(1-t)**4;
   if(t<0||t>=1)continue;
   const d=(smoke?2.3:flash?.45:2.03)*grow*(.43+.61*b);
   const sz=(smoke?2.4:flash?.86:1.86)*(.47+.77*t+.53*c);
   haze.write(1,x+Math.cos(ang)*d,y+.13+.47*t+c*t*.7,z+Math.sin(ang)*d,
    t,sz,sz*(smoke?.92:.67),.35*b-.46*t,(1-t)**1.38*(flash?.43:.82),b,frag?0:1);
  }
  if(!frag)return;
  for(let i=0;i<9;i++){
   const j=seed+i,b=rand(j+2),c=rand(j+29),ang=j*2.4;
   const t=(a-.008*i)/(.98+.63*c);
   if(t<0||t>=1)continue;
   const lift=(1-(1-t)**7),d=i===0?0:lift*(.42+.78*b);
   const size=(i?1.06:1.85)*(.52+lift*.86+t*.74+b*.44);
   haze.write(0,x+Math.sin(ang)*d,y+.14+lift*(.17+c*.76)+t*(.64+1.37*c),z+Math.cos(ang)*d,
    t,size,size,b*6+(b-.5)*2*t,1-t**1.64,c);
  }
  for(let i=0;i<31;i++){
   const j=seed+i,b=rand(j+7),c=rand(j+39),ang=j*2.4,t=a/(.41+b*.58);
   if(t>=1)continue;
   const d=(.9+3.1*c)*(1-(1-t)**2),vx=Math.sin(ang),vy=1.8*b-1.32*t;
   const size=.087+c*.158;
   glow.write(2,x+vx*d,y+.135+vy*d,z+Math.cos(ang)*d,t,
    size+(1-t)**3*.68,size*.41,0,1.4*(1-t)**.61,ang,vy);
  }
 }
 function update(dt){
  haze.mesh.geometry.instanceCount=glow.mesh.geometry.instanceCount=0;
  for(const s of slots)if(s.age<s.duration){
   s.age+=dt;
   if(s.age<s.duration)frame(s);
  }
  haze.flush();glow.flush();
 }
 function clear(){for(const s of slots)s.duration=0;update(0);cursor=0;}
 return {emit,update,clear};
}

