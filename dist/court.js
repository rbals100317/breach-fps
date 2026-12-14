import {targetRadius} from './practice.js';
import {stageFor} from './awakening.js';

// A separate indoor arcade. All distances below are in scene space.
export const COURT={floor:-1.57,eye:3.15,z:-8.65,depth:9.45};
export function createCourt(T,settings={}){
 const room=new T.Scene(),lens=new T.PerspectiveCamera(65,1,.04,80);
 room.background=new T.Color(0x1a2838);room.fog=new T.FogExp2(0x324861,.023);
 lens.rotation.order='YXZ';
 const sun=new T.DirectionalLight(0xf8f7ff,2.25);sun.position.set(-4,8,3);
 room.add(new T.HemisphereLight(0xe7f7ff,0x5b849f,1.81),sun);
 const solid=[],lit=[];
 function beam(x,y,z,w,h,d,c,glow=false,tilt=0){
  (glow?lit:solid).push([x,y,z,w,h,d,c,tilt]);
 }
 function batch(boxes,mat){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,boxes.length);
  const temp=new T.Object3D();
  boxes.forEach(([x,y,z,w,h,d,color,a],i)=>{
   temp.position.set(x,y,z);temp.rotation.z=a;temp.scale.set(w,h,d);temp.updateMatrix();
   mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,new T.Color(color));
  });
  mesh.computeBoundingSphere();room.add(mesh);
 }
 function drawing(width,height,make){
  const map=document.createElement('canvas');map.width=width;map.height=height;
  make(map.getContext('2d'),width,height);
  const print=new T.CanvasTexture(map);print.colorSpace=T.SRGBColorSpace;print.anisotropy=4;return print;
 }
 function panel(map,x,y,z,w,h,rx=0,ry=0,fade=false){
  const mat=new T.MeshBasicMaterial({map,transparent:fade,depthWrite:!fade});
  const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  m.position.set(x,y,z);m.rotation.set(rx,ry,0);room.add(m);return m;
 }
 const navy=0x142434,metal=0x3b5060,brace=0x263945,ice=0xabfcff,amber=0xffab44,teal=0x41e0d4;
 const back=drawing(2048,864,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#334452');g.addColorStop(.41,'#1b3041');g.addColorStop(1,'#0c1e2b');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<=w;i+=16)for(let j=0;j<h;j+=16){
   c.fillStyle='#abc9e114';c.fillRect(i,j,2,2);
  }
  for(let i=0;i<17;i++){
   c.fillStyle='#718c9e32';c.fillRect(i*128,0,2,h);
   for(let y=26;y<830;y+=128){c.fillStyle='#a8ebf551';c.fillRect(i*128-6,y,14,2);c.fillRect(i*128,y-6,2,14);}
  }
  for(let y=28;y<860;y+=128){c.fillStyle='#738b9d33';c.fillRect(0,y,w,2);}
  c.textAlign='center';
  for(const sign of [-1,1]){
   c.save();c.translate(1024+sign*588,353);c.transform(1,0,-.13,1,0,0);
   c.fillStyle='#567380';c.font='900 196px Arial';c.fillText('0'+(sign<0?1:2),0,0);
   c.font='800 30px monospace';c.fillStyle='#97b1b9';c.fillText(sign<0?'WEST':'EAST',0,48);c.restore();
  }
  c.fillStyle='#a8c4cf';c.font='italic 1000 98px Arial';c.fillText('BREACH',1024,175);
  for(const sign of [-1,1])for(let i=0;i<4;i++){
   c.fillStyle=sign===-1?'#61ecdc':'#ffc25f';c.save();c.translate(1024+sign*(284+i*22),130);c.transform(1,0,-.46,1,0,0);c.fillRect(0,-21,12,42);c.restore();
  }
  c.fillStyle='#9ab0be';c.font='700 24px monospace';c.fillText('P R A C T I C E    /    0 5',1024,215);
  for(let x=0;x<w;x+=26){c.fillStyle='#97bbc579';c.fillRect(x,709,3,x%130===0?31:14);}
 });
 panel(back,0,3.54,-14.24,25.6,10.8);
 const floor=drawing(1536,1536,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,w,0);
  for(const [k,v] of [[0,'#182633'],[.21,'#475c6a'],[.5,'#283e4d'],[.79,'#475e6b'],[1,'#162838']])g.addColorStop(k,v);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<17;i++){
   c.fillStyle='#0716238f';c.fillRect(96*i,0,2,h);c.fillRect(0,96*i,w,2);
   c.fillStyle='#c6deeb32';c.fillRect(96*i+2,0,1,h);c.fillRect(0,96*i+2,w,1);
  }
  for(const [x,tint] of [[.14,'#32ddca'],[.86,'#ffaf49'],[.37,'#9dd6ee'],[.63,'#9dd6ee']]){
   const q=c.createLinearGradient(x*w-77,0,x*w+77,0);
   q.addColorStop(0,tint+'00');q.addColorStop(.5,tint+'49');q.addColorStop(1,tint+'00');
   c.fillStyle=q;c.fillRect(x*w-77,0,154,h);
   c.fillStyle=tint;c.fillRect(x*w,0,5,h);
   for(let j=0;j<90;j++){c.fillStyle='#0a16234a';c.fillRect(x*w-91,j*17,182,2);}
  }
  c.lineWidth=3;c.strokeStyle='#c0f0ffa6';
  for(const r of [149,161,372]){
   c.beginPath();c.arc(768,418,r,0,2*Math.PI);c.stroke();
  }
  for(let i=0;i<6;i++){
   c.fillStyle='#c7e9ec80';c.fillRect(755,530+i*106,26,59);
  }
 });
 panel(floor,0,COURT.floor,-2,26,26,-Math.PI/2);
 beam(0,8.87,-2,26,.35,26,navy);
 for(let i=0;i<7;i++){
  const z=-14+i*3.8;
  beam(0,8.5,z,25,.44,.47,metal);
  beam(0,8.18,z,20,.19,.37,navy);
  for(const side of [-1,1]){
   const tint=side<0?teal:amber;
   beam(side*12.64,3.4,z,1,10.7,3.8,brace);
   beam(side*12.05,3.4,z,.53,10.7,.57,navy);
   beam(side*11.68,3.4,z,.14,9,.18,metal);
   beam(side*11.54,3.6,z,.11,4.1,.12,tint,true);
   beam(side*10.88,7.06,z,3.87,.69,.64,metal,false,-side*.79);
   beam(side*10.78,6.83,z+.33,3.2,.10,.06,ice,true,-side*.79);
   beam(side*5.71,8.06,z,6.69,.10,.25,ice,true);
   beam(side*10.97,-.9,z,1.49,1.4,3.58,navy);
   beam(side*10.83,-.146,z,1.51,.13,3.59,tint,true);
   beam(side*10.23,-.85,z,.18,.68,2.97,brace);
   beam(side*4,8.07,z,3.1,.08,.55,ice,true);
  }
 }
 for(const side of [-1,1]){
  const tint=side<0?teal:amber;
  beam(side*9.8,3.48,-13.94,.83,10.46,.59,navy);
  beam(side*9.42,3.49,-13.61,.075,9.48,.09,tint,true);
  beam(side*6.4,7.91,-13.87,5.7,.095,.07,ice,true);
  for(let j=0;j<11;j++){
   const y=1.1+j*.48;
   beam(side*10.72,y,-13.49,.8,.12,.18,j%3===0?tint:metal,j%3===0);
  }
  for(let j=0;j<4;j++)beam(side*(7+j*.48),-.88,-13.45,.23,.65,.08,tint,true,-.33);
 }
 beam(0,-.83,-14.0,24.8,1.5,.89,navy);beam(0,-.11,-13.48,24.8,.05,.05,ice,true);
 for(let j=-4;j<=4;j++){
  beam(j*2.4,-1.43,-8.65,2.31,.21,1.54,brace);
  beam(j*2.4,-1.30,-8.16,2.04,.035,.063,j===0?amber:ice,true);
 }
 batch(solid,new T.MeshLambertMaterial());
 batch(lit,new T.MeshBasicMaterial());
 // One instanced layer holds every face, countdown arc and hit wave.
 const targetLayer=new T.Scene(),geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
 geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);
 const ripples=Array.from({length:7},()=>({x:0,y:0,age:1,stage:0}));
 const marks=new T.InstancedBufferAttribute(new Float32Array((5+ripples.length)*4),4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('marker',marks);
 const uniforms={clock:{value:0},radius:{value:targetRadius},origin:{value:new T.Vector2(COURT.eye,COURT.z)},
  intensity:{value:1},lite:{value:false}};
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:`
   uniform float radius;
   uniform vec2 origin;
   attribute vec4 marker;
   varying vec2 p,params;
   void main(){
    params=marker.zw;
    p=position.xy*(marker.w>0.?8.:4.);
    vec3 center=vec3(marker.x,marker.y+origin.x,origin.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(center+vec3(p*radius,0.),1.);
   }`,
  fragmentShader:`
   uniform float clock,intensity;
   uniform bool lite;
   varying vec2 p,params;
   const float tau=6.2831853;
   float band(float x,float width,float aa){
    return 1.-smoothstep(max(0.,width-aa*.65),width+aa*.65,abs(x));
   }
   void main(){
    float r=length(p),aa=max(.002,fwidth(r));
    float angle=atan(p.y,p.x+.00001),phase=fract(angle/tau+.75);
    vec3 ice=vec3(.13,1.,.84),gold=vec3(1.,.61,.105),white=vec3(1.,.965,.69);
    vec3 tint;
    float alpha;
    if(params.y<.5){
     // The bright outer line sits on the scoring radius. Only the
     // decorative arcs and mint countdown sit outside that line.
     float face=1.-smoothstep(1.-aa*.5,1.+aa*.5,r);
     float tick=smoothstep(.66,.90,cos(24.*angle));
     vec3 disk=mix(vec3(1.,.055,.018),vec3(.37,.015,.031),r);
     disk+=vec3(.20,.08,.018)*p.y;
     disk=mix(disk,vec3(.033,.012,.029),band(r-.44,.059,aa)+band(r-.83,.09,aa));
     disk=mix(disk,gold,band(r-.665,.048,aa));
     disk=mix(disk,white,band(r-.95,.038,aa)+band(r-.835,.045,aa)*tick*.95);
     disk=mix(disk,gold,1.-smoothstep(.27,.395,r));
     disk=mix(disk,white,1.-smoothstep(.205,.25+aa,r));
     float sweep=lite?0.:pow(.5+.5*cos(angle-2.6*clock),9.);
     disk+=vec3(.32,.17,.065)*sweep*smoothstep(.32,.74,r);
     float arc=band(r-1.145,.037,aa)*smoothstep(.09,.37,cos(angle*4.+clock*.74));
     float glow=.46*pow(max(0.,2.-r),2.)*intensity;
     vec3 outer=mix(vec3(1.,.079,.012),gold,arc);
     alpha=clamp(glow+arc*.88,0.,1.);
     if(params.x>=0.){
      float countdown=band(r-1.27,.071,aa);
      float filled=step(phase,params.x);
      outer=mix(outer,mix(vec3(.012,.071,.087),ice,filled),countdown);
      alpha=max(alpha,countdown);
     }
     tint=mix(outer,disk,face);alpha=mix(alpha,1.,face);
    }else{
     float age=params.x,level=params.y;
     float fade=1.-age;
     vec3 accent=level>2.5?vec3(.51,.29,1.):level>1.5?ice:gold;
     float travel=1.-fade*fade*fade;
     float ring=1.+travel*(1.11+.23*level);
     float slice=.35+.65*smoothstep(-.5,.2,cos(6.*angle+3.*age));
     float rim=band(r-ring,.041,aa)*slice;
     float echo=band(r-ring*.79,.024,aa)*(.46+.41*cos(4.*angle-3.*age));
     float halo=.34*exp(-abs(r-ring)*5.)+.67*exp(-2.6*r);
     // Polar cells scatter the fragments without per-hit meshes.
     float n=lite?11.:17.+level*3.,cell=phase*n;
     float seed=fract(sin(floor(cell)*23.71+1.63)*463.7);
     float d=r-(.55+travel*(1.08+1.92*seed));
     float side=abs(fract(cell)-.5)*tau*r/n;
     float shard=band(side,.021+.018*seed,aa)*band(d,.042+fade*seed*.33,aa);
     float star=band(min(abs(p.x),abs(p.y)),.025,aa)*max(0.,1.-r/3.)*fade;
     float energy=(rim+echo+halo+1.32*shard+star)*fade*intensity;
     alpha=clamp(energy*1.42,0.,1.);
     tint=mix(accent,white,clamp(shard+rim*.52+star,0.,1.));
    }
    gl_FragColor=vec4(tint,alpha);
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.name='Range holograms';targetLayer.add(mesh);
 let at=0;
 function feedback(hit,combo=1){
  const pulse=ripples[at++%ripples.length];
  pulse.x=hit.x;pulse.y=hit.y;pulse.age=0;pulse.stage=stageFor(combo,true)||1;
 }
 // In cursor mode place the holograms last so models cannot hide a clickable disk.
 function drawTargets(renderer){
  renderer.clearDepth();renderer.render(targetLayer,lens);
 }
 function draw(renderer,state,halfWidth,halfHeight,dt,deferTargets=false){
  uniforms.clock.value+=dt;
  uniforms.intensity.value=settings.flare==='dim'?.78:1;
  uniforms.lite.value=settings.quality==='low';
  let n=0;
  for(const pulse of ripples)if(pulse.age<1){
   pulse.age+=dt/.44;
   if(pulse.age<1)marks.setXYZW(n++,pulse.x,pulse.y,pulse.age,pulse.stage);
  }
  for(const t of state.targets)marks.setXYZW(n++,t.x*halfWidth,t.y*halfHeight,state.mode==='pulse'?t.remaining:-1,0);
  geo.instanceCount=n;marks.needsUpdate=true;
  renderer.clear();renderer.render(room,lens);
  if(!deferTargets)drawTargets(renderer);
 }
 return {room,lens,draw,drawTargets,feedback,clear(){for(const pulse of ripples)pulse.age=1;at=0;uniforms.clock.value=0;}};
}
