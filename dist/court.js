import {targetRadius} from './practice.js';

// A separate indoor arcade. All distances below are in scene space.
export const COURT={floor:-1.57,eye:3.15,z:-8.65,depth:9.45};
export function createCourt(T){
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
 const disk=drawing(384,384,(c,w,h)=>{
  c.translate(192,192);
  const ring=(r,color,width=0)=>{
   c.beginPath();c.arc(0,0,r,0,Math.PI*2);
   if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke();}else{c.fillStyle=color;c.fill();}
  };
  ring(187,'#061825');ring(175,'#fff6d7',6);ring(157,'#ff7336');ring(137,'#ffb749');
  ring(124,'#562823');ring(114,'#ff5535');ring(76,'#371e26');ring(65,'#ff9838');ring(47,'#fff9cd');
  for(let j=0;j<32;j++){
   c.rotate(Math.PI/16);c.fillStyle='#fef9df';c.fillRect(-2,-164,4,j%4?9:20);
  }
 });
 const glow=drawing(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#ff903ac9');g.addColorStop(.50,'#ff72387d');g.addColorStop(1,'#ff462400');
  c.fillStyle=g;c.fillRect(0,0,128,128);
 });
 const targetLayer=new T.Scene(),targets=[];
 const face=new T.PlaneGeometry(targetRadius*2,targetRadius*2);
 const luminous=new T.MeshBasicMaterial({map:disk,transparent:true,depthWrite:false,fog:false});
 const halo=new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 const track=new T.MeshBasicMaterial({color:0x8fffee,side:T.DoubleSide});
 for(let j=0;j<5;j++){
  const node=new T.Group(),logo=new T.Mesh(face,luminous);
  const flare=new T.Sprite(halo);flare.scale.setScalar(2.27);flare.position.z=-.04;
  const timer=new T.Mesh(new T.RingGeometry(.526,.565,96,1,Math.PI/2),track);
  node.add(flare,logo,timer);targetLayer.add(node);targets.push({node,timer});
 }
 const ripples=Array.from({length:7},()=>{
  const ring=new T.Mesh(new T.RingGeometry(.96,1,48),new T.MeshBasicMaterial({color:0xffe293,transparent:true,depthWrite:false}));
  targetLayer.add(ring);ring.visible=false;return ring;
 });
 let at=0;
 function feedback(hit){
  const ring=ripples[at++%ripples.length];
  ring.position.set(hit.x,COURT.eye+hit.y,COURT.z+.04);
  ring.userData.life=1;ring.visible=true;
 }
 // In cursor mode place the holograms last so models cannot hide a clickable disk.
 function drawTargets(renderer){
  renderer.clearDepth();renderer.render(targetLayer,lens);
 }
 function draw(renderer,state,halfWidth,halfHeight,dt,deferTargets=false){
  for(const [i,{node,timer}] of targets.entries()){
   const t=state.targets[i];
   node.visible=!!t;
   if(!t)continue;
   node.position.set(t.x*halfWidth,COURT.eye+t.y*halfHeight,COURT.z);
   timer.visible=state.mode==='pulse';
   if(timer.visible)timer.geometry.setDrawRange(0,6*Math.ceil(96*t.remaining));
  }
  for(const r of ripples)if(r.visible){
   r.userData.life=Math.max(0,r.userData.life-dt*3.6);
   r.scale.setScalar(.54+(1-r.userData.life)*.58);
   r.material.opacity=r.userData.life**2;r.visible=r.userData.life>0;
  }
  renderer.clear();renderer.render(room,lens);
  if(!deferTargets)drawTargets(renderer);
 }
 return {room,lens,draw,drawTargets,feedback,clear(){for(const r of ripples)r.visible=false;}};
}
