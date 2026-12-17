// Pooled, clock-driven visual effects for the three arena items. No per-pixel
// ray queries, material creation at burst time, or changes to match state.
export function burstField(T){
 const n=256,data=new Uint8Array(n*n*4);
 let seed=12345678;
 for(let channel=0;channel<2;channel++){
  const values=new Float32Array(n*n);
  for(let size=4;size<=128;size*=2){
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
  if(params.x==4. || params.x==5. || params.x==7.){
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
  // Perspective interpolation can turn a constant 7 into 6.999999.
  // Quantize the layer before selecting a blend to avoid scan lines.
  float id=floor(style.x+.5),r=length(p),a=alpha;
  if(r>=1. || a<.001)discard;
  vec3 c=vec3(0.);
  if(id<1.5 || id==4. || id==7.){
   vec2 uv=p*.36+style.z+vec2(.095,-.23)*life;
   vec2 low=texture2D(field,uv).rg-.5;
   vec2 hi=texture2D(field,uv*2.8+.31*low+vec2(.54,-.38*life)).gr-.5;
   vec2 roll=texture2D(field,uv*6.63+hi*.26-low*.31+vec2(.07,-.94)*life).rg-.5;
   float billow=.57*low.x+.37*low.y+.27*hi.x+.16*hi.y+.123*roll.x+.08*roll.g;
   float shading=smoothstep(-.26,.36,billow+hi.x*.27+.36*p.y-.21*p.x);
   float f=1.-r+.66*billow;
   a*=smoothstep(.01,.26,1.-r);
   if(id==7.){
    c=vec3(.034,.022,.014)+vec3(.24,.034,.004)*max(0.,billow-life);
    a*=smoothstep(.013,.63,f+.31*hi.y)*.796;
   }else if(id==0.){
    // Hot core breaks into dark, rising lobes, each on its own clock.
    float curl=.26*roll.g+.23*hi.x-.1*low.y;
    float fire=clamp(.522*f+.93*billow+.403+.369*style.w-life*1.99+curl,0.,1.);
    float lineHeat=1.-smoothstep(.016,.13,abs(fire-.49));
    float vein=smoothstep(.07,.29,hi.x+.39*roll.x)*lineHeat;
    float rind=clamp(.59*low.g+.266*hi.r+.621*billow+.27*p.y,0.,1.);
    c=mix(vec3(.017,.016,.019),vec3(.129,.102,.085),rind+.21*life);
    c=mix(c,vec3(.473,.033,.002),smoothstep(.123,.465,fire));
    c=mix(c,vec3(1.47,.193,.003),smoothstep(.392,.69,fire));
    c=mix(c,vec3(1.92,.727,.077),smoothstep(.659,.897,fire));
    c=mix(c,vec3(2.11,1.33,.568),smoothstep(.88,1.,fire));
    c+=vec3(.33,.267,.208)*shading*life;
    c+=vec3(.46,.142,.037)*vein;
    c*=.68+.4*shading+.18*smoothstep(.74,.94,fire);
    c+=vec3(.25,.076,.012)*max(0.,.56-life)*smoothstep(.09,.26,f);
    c+=vec3(.11,.108,.106)*max(0.,p.y*.53+billow+.17)*life;
    a*=smoothstep(.073,.353,f-.137*life);
   }else if(id==4.){
    float wave=abs(r+.14*billow+.036*hi.r-.809);
    float front=1.-smoothstep(.002,.019+.063*life,wave);
    float dust=clamp(.27+billow*1.81+hi.g*.67,0.,1.);
    a*=(front*.57+.63*exp(-10.*wave))*(.19+.97*dust);
    c=mix(vec3(.27,.185,.107),vec3(.85,.633,.36),front*dust);
   }else{
    float rim=clamp(.49+.4*p.y+.91*billow+.47*low.y,0.,1.);
    c=mix(vec3(.068,.049,.042),vec3(.38,.298,.213),rim);
    c=mix(c,mix(vec3(.138,.158,.18),vec3(.65,.73,.77),rim),style.w);
    a*=smoothstep(.035,.68,f+.14*billow);
   }
  }else if(id==2.){
   float line=(1.-smoothstep(.03,.37,abs(p.y)))*smoothstep(-1.,.61,p.x);
   float ember=1.-smoothstep(.03,.78,length((p-vec2(.5,0.))*vec2(2.,1.)));
   float heat=clamp(.71*line+ember,0.,1.);
   c=mix(vec3(1.,.137,.006),vec3(1.8,1.16,.494),heat);
   a*=.84*line+.81*ember+.257*(1.-r);
  }else if(id==9.){
   // A torn, incandescent pressure front, fading to an amber afterimage.
   float theta=atan(p.y,p.x+.00001);
   float fold=texture2D(field,vec2(cos(theta),sin(theta))*.185+style.z+life*.13).r;
   float arc=abs(r-.80-.17*(fold-.5));
   float rim=1.-smoothstep(.004,.022,arc);
   float halo=exp(-arc*25.);
   float breaks=smoothstep(.22,.61,fold);
   float thread=1.-smoothstep(.002,.013,abs(r-.74-.072*fold));
   c=mix(vec3(1.,.14,.01),vec3(1.4,.86,.32),rim);
   a*=(rim+.4*halo+.45*thread)*(.035+.68*breaks)*(.46+.54*cos(31.*theta+fold*4.));
  }else if(id==8.){
   float edge=max(abs(p.x+.31*p.y),abs(p.y-.24*p.x));
    edge=max(edge,abs(p.x*.87-p.y*.74)+style.z*.27);
   float facet=step(.01,p.x-.36*p.y+.19);
   c=mix(vec3(.013,.012,.011),vec3(.184,.142,.102),facet*style.w);
   c+=vec3(.76,.154,.013)*smoothstep(.6,.81,edge)*max(0.,1.-2.5*life);
   a*=1.-smoothstep(.66,.82,edge+.154*p.x*style.z);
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

export function createBursts(T,scene,light=null){
 const noise=burstField(T),count=8;
 // Two shared draws keep all sparks above the softer layers.
 function pool(glow){
  const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
  geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);
  function stream(key,size){
   const attr=new T.InstancedBufferAttribute(new Float32Array(count*(glow?112:64)*size),size);
   geo.setAttribute(key,attr.setUsage(T.DynamicDrawUsage));return attr;
  }
  const origin=stream('origin',3),particle=stream('particle',4),params=stream('params',4);
  const mat=new T.ShaderMaterial({uniforms:{field:{value:noise}},vertexShader:burstVert,fragmentShader:burstFrag,
   transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
   // The colour pass keeps its regular over / additive blend. The unused
   // alpha channel tracks how much of the opaque surface is still visible,
   // so the post pass won't stamp background edges across bright particles.
   blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,
   blendDst:glow?T.OneFactor:T.OneMinusSrcAlphaFactor,
   blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor});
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
    if(mesh.visible){
     uploadEffect(origin,geo.instanceCount);uploadEffect(particle,geo.instanceCount);uploadEffect(params,geo.instanceCount);
    }
   }
  };
 }
 const haze=pool(false),glow=pool(true);
 let cursor=0,lightweight=false;
 const slots=Array.from({length:count},()=>({age:0,duration:0,pattern:new Float64Array(154),patternSeed:-1}));
 const pulse={life:1,x:0,y:0,z:0,power:0};
 function illuminate(point,power){
  pulse.life=0;pulse.x=point.x;pulse.y=point.y;pulse.z=point.z;pulse.power=power;
 }
 const highlights=Array.from({length:14},()=>({life:1}));
 let index=0;
 function glint(point,dim=true){
  const f=highlights[index++%highlights.length];
  f.x=point.x;f.y=point.y;f.z=point.z;f.life=0;f.strength=dim?.71:1;
 }
 const rand=(i)=>{const k=Math.sin(329.23*i+81)*4357.968;return k-Math.floor(k);};
 function emit(event,ground=event.y,dim=true){
  const {x,y,z,kind}=event;
  if(!['frag','flash','smoke'].includes(kind))return;
  let slot=slots.find(s=>s.age>=s.duration);
  if(!slot)slot=slots.reduce((a,b)=>a.age/a.duration>b.age/b.duration?a:b);
  Object.assign(slot,{x,y,z,kind,ground,age:0,dim,seed:cursor++*13,duration:kind==='frag'?1.94:kind==='flash'?.51:.89});
 }
 function frame(s){
  const {x,y,z,ground,seed,kind,dim}=s,a=s.age,u=a/s.duration;
  // All random coefficients belong to the event. Reuse the existing
  // eight slots on every replay seek, including a jump back to tick zero.
  const pattern=s.pattern;
  if(s.patternSeed!==seed){
   for(let i=0;i<pattern.length;i++)pattern[i]=rand(seed+i);
   s.patternSeed=seed;
  }
  const flash=kind==='flash',smoke=kind==='smoke',frag=kind==='frag';
  const base=ground+.029;
  if(flash){
   const size=1.47+2.36*(1-(1-u)**4),k=(1-u)**2*(dim?.63:1.05);
   glow.write(3,x,y+.42,z,u,size,size,.06,k,0,dim?0:1);
   glow.write(6,x,y+.42,z,u,2.1*size,.18*size,-.04,.75*k,0,1);
   glow.write(5,x,base,z,u,5,5,0,.64*k,0,1);
  }
  if(frag){
   const blast=a/.53,heat=Math.max(0,1-blast)**2,soft=dim?.69:1;
   const power=(32.6*heat+8.18*Math.exp(-a*3.71)*(1+.39*Math.cos(61*a)+.23*Math.sin(29*a)))*soft;
   if(light&&power>light.intensity){
    light.position.set(x,y+.82,z);light.intensity=power;
   }
   glow.write(6,x,y+.59,z,blast,6.31,5.83,0,.51*heat*soft);
   glow.write(5,x,base,z,blast,9.38,9.38,0,1.04*heat*soft);
   glow.write(6,x,y+.47,z,blast,9.76,.22,.023,.64*heat*soft);
   const w=a/.72,r=.43+8.92*(1-(1-w)**3);
   if(!lightweight&&w<1){
    const edge=.83+7.45*(1-(1-w)**2);
    glow.write(9,x,y+.45,z,w,edge,edge*.82,.05,1.45*soft*(1-w)**1.5,.13*seed);
    glow.write(6,x,y+.73,z,w,edge*1.59,.095,.09,.98*soft*(1-w)**2);
   }
   if(y-ground<1.6){
    // A single footprint under the expanding pressure front and its dust.
    haze.write(7,x,base,z,u,3.62,3.16,seed,.77*(1-u)**2,.151+seed);
    if(w<1)haze.write(4,x,base+.022,z,w,r,r,seed,.79*(1-w),seed);
    if(w<1)glow.write(4,x,base+.052,z,w,r*.952,r*.952,seed,.61*(1-w)**2*soft,seed);
    for(let i=0;i<11;i++){
     const j=i+seed,c=pattern[i+56],ang=j*2.4,t=(a-.014*c)/(.86+.51*c);
     if(t<0||t>=1)continue;
     const d=(1-(1-t)**4)*(1.65+2.05*c);
     const w=.57+t*1.89+.81*pattern[i+31];
     haze.write(1,x+Math.cos(ang)*d,base+.09+.37*t,z+Math.sin(ang)*d,t,
      w,w*(.26+.31*t),.24*Math.cos(ang)*(1-t),.84*(1-t)**1.6,c,.18);
    }
   }
  }
  const n=flash?4:smoke?13:11;
  for(let i=0;i<n;i++){
   const j=seed+i,b=pattern[i],c=pattern[i+37],ang=2.4*j,
    t=(u-i*.005)/(.7+.24*c),grow=1-(1-t)**4;
   if(t<0||t>=1)continue;
   const d=(smoke?2.3:flash?.45:2.41)*grow*(.43+.61*b);
   const sz=(smoke?2.4:flash?.86:1.93)*(.47+.77*t+.53*c);
   haze.write(1,x+Math.cos(ang)*d,y+.13+.47*t+c*t*.7,z+Math.sin(ang)*d,
    t,sz,sz*(smoke?.92:.67),.35*b-.46*t,(1-t)**1.38*(flash?.43:.82),b,frag?0:1);
  }
  if(!frag)return;
  // Rising, individually cooled lobes. Order the outer lobes after the
  // hot centre, so the fire breaks into distinct scalloped fronts.
  for(let i=0;i<13;i++){
   const j=seed+i,b=pattern[i+2],c=pattern[i+29],ang=j*2.4;
   const t=(a-.006*i)/(1.18+.72*c);
   if(t<0||t>=1)continue;
   const lift=1-(1-t)**8,d=i===0?0:lift*(.411+1.273*b);
   const size=(i?1.18:1.83)*(.401+lift*1.041+t*.91+b*.39);
   const up=i===0?.461:i%4===1?1.53:.173+c*.957;
   haze.write(0,x+Math.sin(ang)*d+.453*t*t+.17*t*Math.cos(8*t+ang),y+.127+lift*up+t*(.96+1.95*c),z+Math.cos(ang)*d,
    t,size,size*(1+.36*c),b*6+(b-.5)*3*t,1-t**1.8,c,i===0?1:pattern[i+33]);
  }
  // Silhouetted grit drops behind the bright trails. Each is a spun,
  // irregular shape in the dust draw, with no new geometry at runtime.
  for(let i=0;i<22;i++){
    // Project a smaller, sharp-edged silhouette against the hot gas.
   const j=i+seed,b=pattern[i+14],c=pattern[i+7],ang=2.4*j;
   const t=a/(.65+.85*b);
   if(t>=1)continue;
   const d=(1.43+c*3.46)*(1-(1-t)**2.4),size=.042+.14*pattern[i+132];
   const height=y+.216+4*t*(1-t)*(.491+1.957*b)-t*(y-ground);
   haze.write(8,x+Math.sin(ang)*d,height,z+Math.cos(ang)*d,t,
    size,size*(.317+.568*b),ang+t*(7+13*b),.978*(1-t**3),b,c);
  }
  // Hot specks linger in the wake of the plume using the same two
  // instanced draw calls. The low profile keeps the original short pass.
  if(!lightweight&&a>.41){
   for(let i=0;i<4;i++){
    const phase=pattern[i+33],t=(a-.41-.28*phase)/1.24;
    if(t<=0||t>=1)continue;
    const ang=2.4*(i+seed),d=.58+1.76*pattern[i+16]+.42*t;
    const px=x+Math.sin(ang)*d+t*(.39+.56*phase),pz=z+Math.cos(ang)*d+.11*Math.sin(ang+8*t);
    const py=y+.23+(1.42+3.11*phase)*t-.87*t*t,heat=Math.sin(Math.PI*t)*(dim?.46:.8);
    glow.write(6,px,py,pz,t,.114,.114,0,heat*.7);
    glow.write(2,px,py,pz,t,.089,.027,0,heat,ang,1.26);
   }
  }
  for(let i=0;i<(lightweight?40:96);i++){
   const j=seed+i,b=pattern[i+7],c=pattern[i+39],ang=j*2.39996;
   const t=(a-.023*pattern[i+5])/(.551+b*.727);
   if(t<0||t>=1)continue;
   const radius=1.342+4.16*c,drift=1-(1-t)**2.63,d=radius*drift;
   const h=.129+3.46*b*b+.346*c,vy=4*h*(1-2*t)/Math.max(.25,2.63*radius*(1-t)**1.63);
   const foil=pattern[i+54];
   const size=.017+foil*.051,span=.035+(.23+1.13*c)*(.21+foil*foil)*(1-t)**3.37;
   const sy=y+.178+4*t*(1-t)*h-t*(y-ground);
   glow.write(2,x+Math.sin(ang)*d,sy,z+Math.cos(ang)*d,t,
    span,size,0,(.81+.97*foil)*(1-t)**.5,ang,vy);
  }
 }
 function update(dt){
  if(light)light.intensity=0;
  if(light&&pulse.life<1){
   light.position.set(pulse.x,pulse.y,pulse.z);
   light.intensity=pulse.power*(1-pulse.life)**2;
   pulse.life+=dt/.119;
  }
  haze.mesh.geometry.instanceCount=glow.mesh.geometry.instanceCount=0;
  for(const s of slots)if(s.age<s.duration){
   s.age+=dt;
   if(s.age<s.duration)frame(s);
  }
  for(const f of highlights){
   if(f.life>=1)continue;
   const {x,y,z,life:t}=f,k=(1-t)**2*f.strength;
   glow.write(6,x,y,z,t,.62,.57,0,1.287*k);
   glow.write(3,x,y,z,t,.811,.584,.14,.88*k,0,1);
   f.life+=dt/.119;
  }
  haze.flush();glow.flush();
 }
 function clear(){pulse.life=1;for(const s of slots)s.duration=0;for(const f of highlights)f.life=1;update(0);cursor=index=0;}
 // Refill the same eight slots by event age. A timeline scrub must never
 // advance the live simulation or produce a different random variation.
 function seek(events,end,tick,floor,dim=true,still=false){
  let used=0;pulse.life=1;
  for(const f of highlights)f.life=1;
  if(!still)for(let i=end-1;i>=0&&used<slots.length;i--){
   const e=events[i],age=(tick-e.t)/60;
   if(age>=1.94||e.kind==='round')break;
   const kind=e.kind==='explode'?'frag':e.kind;
   if(!['frag','flash','smoke'].includes(kind))continue;
   const duration=kind==='frag'?1.94:kind==='flash'?.51:.89;
   if(age<0||age>=duration)continue;
   const ground=floor(e.x,e.z),y=e.y??ground+(e.kind==='explode'?.45:.12);
   Object.assign(slots[used++],{x:e.x,y,z:e.z,kind,ground,age,dim,duration,seed:i*13});
  }
  for(let i=used;i<slots.length;i++)slots[i].duration=0;
  update(0);
 }
 function wave(){
  let recent=null;
  for(const s of slots)if(s.kind==='frag'&&s.age<s.duration&&s.age<.83&&(!recent||s.age<recent.age))recent=s;
  return recent;
 }
 return {emit,update,clear,glint,illuminate,wave,seek,quality(q){lightweight=q==='low';}};
}

// Only the active prefix changes. Hidden or offscreen meshes may skip an upload,
// so replace any stale range with a complete prefix each time.
export function uploadEffect(attribute,n){
 attribute.clearUpdateRanges();
 attribute.addUpdateRange(0,n*attribute.itemSize);
 attribute.needsUpdate=true;
}

// One buffer for every contact in the scene. Recycle expired entries in O(1).
export function createImpactPool(T,scene,capacity=240){
 const slots=Array.from({length:capacity},()=>({p:new T.Vector3(),v:new T.Vector3(),t:0,life:0,size:0,tint:new T.Color(),hot:0}));
 const geometry=new T.BufferGeometry();
 function stream(name,size){
  const a=new T.BufferAttribute(new Float32Array(capacity*size),size).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute(name,a);return a;
 }
 const center=stream('position',3),color=stream('tint',4),motion=stream('motion',4);
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{height:{value:720}},
  vertexShader:`
   uniform float height;
   attribute vec4 tint,motion;
   varying vec4 shade;
   varying vec2 along;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    vec2 v=(mat3(viewMatrix)*motion.xyz).xy+vec2(.00001);
    along=normalize(v);shade=tint;
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(motion.w*height/max(.09,-view.z),1.,96.);
   }`,
  fragmentShader:`
   varying vec4 shade;
   varying vec2 along;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;
    vec2 q=vec2(dot(p,along),dot(p,vec2(-along.y,along.x)));
    float lit=step(0.,shade.w);
    float core=1.-smoothstep(.04,1.,q.x*q.x+q.y*q.y*mix(1.5,22.,lit));
    float light=lit*.31*max(0.,1.-dot(p,p));
    gl_FragColor=vec4(shade.rgb+lit*core*core*.49,(core+light)*abs(shade.w));
    #include <colorspace_fragment>
   }`
 });
 const points=new T.Points(geometry,material);
 points.frustumCulled=false;points.visible=false;points.name='Impact sparks';scene.add(points);
 let active=0;
 function emit(p,type='dust',direction,tone=0xffad45,lightweight=false,dim=true){
  const big=type==='burst',small=type==='light';
  const count=big?(lightweight?32:74):small?(lightweight?3:6):lightweight?9:18;
  for(let i=0;i<count&&active<capacity;i++){
   const a=slots[active++],lit=big||small||i%3===0;
   a.p.copy(p);a.t=0;
   a.v.set(Math.random()-.5,Math.random()-.36,Math.random()-.5).normalize();
   if(direction&&a.v.dot(direction)>0)a.v.reflect(direction);
   a.v.multiplyScalar((.3+Math.random())*(big?7:small?.52:lit?2.9:1.48));
   a.tint.setHex(lit?(i%5?tone:0xffedbd):i%4?0xb1a18b:0x494438);
   a.hot=lit?(dim?.74:1):-1;
   a.life=big?.42+Math.random()*.45:small?.064:.15+Math.random()*.18;
   a.size=(.6+Math.random())*(big?.23:small?.098:lit?.115:.025);
  }
 }
 function step(dt,height,relief){
  material.uniforms.height.value=height;
  for(let i=0;i<active;){
   const a=slots[i];a.t+=dt;
   if(a.t>=a.life){slots[i]=slots[--active];slots[active]=a;continue;}
   a.p.addScaledVector(a.v,dt);a.v.y-=dt*5.4;
   const base=.015+(a.p.y<.24&&relief?relief(a.p.x,a.p.z):0);
   if(a.p.y<base){a.p.y=base;a.v.y=Math.abs(a.v.y)*.35;}
   const fade=Math.sqrt(1-a.t/a.life);
   center.setXYZ(i,a.p.x,a.p.y,a.p.z);
   color.setXYZW(i,a.tint.r,a.tint.g,a.tint.b,a.hot*fade);
   motion.setXYZW(i,a.v.x,a.v.y,a.v.z,a.size*fade);i++;
  }
  geometry.setDrawRange(0,active);points.visible=active>0;
  if(active){uploadEffect(center,active);uploadEffect(color,active);uploadEffect(motion,active);}
 }
 return {step,emit,clear(){active=0;geometry.setDrawRange(0,0);points.visible=false;}};
}

