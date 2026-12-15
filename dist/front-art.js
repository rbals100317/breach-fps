import {saltRemains,saltFall,saltOrb} from './front-ruins.js';
import {saltBurst} from './front-bursts.js';
import {SALT,saltRandom} from './saltwind.js';

// Shared art for WebGL and the software renderer. All scenery is generated
// locally and uses the same metre coordinates as the tactical map.
export function saltCanvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}

export function saltSurface(map,scale=2){
  const c=saltCanvas(1600*scale,1200*scale),g=c.getContext('2d',{willReadFrequently:true});
  const rnd=saltRandom(407);
  g.scale(scale,scale);g.translate(800,600);
  const rect=(x,z,w,h,color)=>{g.fillStyle=color;g.fillRect(x,z,w,h);};
  const stroke=(x,z,u,v,w,color,pattern=[])=>{
    g.lineWidth=w;g.strokeStyle=color;g.setLineDash(pattern);
    g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.stroke();
  };
  rect(-800,-600,1600,1200,'#959350');
  for(let i=0;i<9300;i++){
    const x=rnd()*1600-800,z=rnd()*1200-600,r=rnd()**2*98+6;
    const t=rnd();
    g.fillStyle=t<.35?'#455f4730':t<.64?'#ead48439':t<.91?'#70904d34':'#574d3b28';
    g.beginPath();g.ellipse(x,z,r,r*.51,Math.sin(z*.02)*.7,0,Math.PI*2);g.fill();
  }
  for(let i=0;i<104;i++){
    const x=(rnd()>.5?-1:1)*(90+630*rnd()),z=rnd()*1100-550;
    g.save();g.translate(x,z);g.rotate(Math.round(rnd()*4)*Math.PI/4);
    const w=50+rnd()*70,d=33+rnd()*49;
    rect(0,0,w,d,rnd()<.45?'#e4ba6f60':'#69905480');
    for(let j=1;j<d;j+=3.7)rect(0,j,w,1,'#584d3225');
    g.restore();
  }
  for(const p of [...SALT.zones,...SALT.bases]){
    g.fillStyle='#928974';g.beginPath();g.arc(p.x,p.z,61,0,7);g.fill();
    rect(p.x-44,p.z-47,88,94,'#aea693');
    for(let i=-40;i<=40;i+=8){
      rect(p.x+i,p.z-47,.22,94,'#7f776d');rect(p.x-44,p.z+i,88,.22,'#7f776d');
    }
  }
  // Tidal water. Three concrete decks carry the highways over it.
  rect(-50,-600,100,1200,'#338a91');
  for(let i=0;i<6100;i++)rect(-50+rnd()*96,rnd()*1200-600,1+rnd()*5,.3+rnd()*.5,rnd()>.5?'#a1dddc68':'#12547248');
  for(const z of [-270,0,270]){
    const r=z?13:40;
    rect(-52,z-r,104,r*2,'#9a9c91');
    for(const k of [-1,1])rect(-52,z+k*(r-1),104,.56,'#ffcc76');
  }
  g.lineCap='round';
  for(const [w,color] of [[6,'#bfad87'],[1.4,'#d5ceae'],[0,'#5b6162']]){
    for(const r of map.roads)stroke(r.x,r.z,r.u,r.v,r.width+w,color);
  }
  g.lineCap='butt';
  for(const r of map.roads){
    const {x,z,u,v,width:w,dx,dz,k}=r;
    stroke(x,z,u,v,.34,'#ffdda1',[4,5]);
    for(const side of [-1,1]){
      const n=side*Math.sqrt(k)*(w/2-.8);
      stroke(x+n*dz,z-n*dx,u+n*dz,v-n*dx,.27,'#e7e7db');
      for(const l of [1.4,3.1]){
        const t=side*Math.sqrt(k)*l;
        stroke(x+t*dz,z-t*dx,u+t*dz,v-t*dx,.66,'#292d361b');
      }
    }
  }
  for(const p of SALT.zones){
    g.setLineDash([5,2]);g.lineWidth=.58;g.strokeStyle='#f5d7a4';g.beginPath();g.arc(p.x,p.z,34,0,7);g.stroke();
    g.setLineDash([]);g.textAlign='center';g.font='bold 10px sans-serif';g.fillStyle='#ebe7d2aa';
    g.fillText(p.code,p.x,p.z+3);
    for(let i=-3;i<=3;i++){
      rect(p.x-36,p.z+1.9*i,3,.8,'#fff9df99');
      rect(p.x+33,p.z+1.9*i,3,.8,'#fff9df99');
    }
  }
  for(const t of map.trees){
    g.fillStyle='#162c2e45';g.beginPath();g.ellipse(t.x-t.h*.22,t.z-t.h*.36,t.h*.54,t.h*.21,1.06,0,7);g.fill();
  }
  for(const b of map.blocks){
    const x=b.x-b.w/2,z=b.z-b.d/2,dx=-b.h*.56,dz=-b.h*.78;
    g.fillStyle='#19273857';g.beginPath();g.moveTo(x+dx,z+dz);g.lineTo(x+b.w+dx,z+dz);
    g.lineTo(x+b.w,z);g.lineTo(x+b.w,z+b.d);g.lineTo(x,z+b.d);g.lineTo(x+dx,z+b.d+dz);g.closePath();g.fill();
    rect(x-.8,z-.8,b.w+1.6,b.d+1.6,'#16233744');
  }
  const img=g.getImageData(0,0,c.width,c.height),data=img.data;
  for(let i=0;i<data.length;i+=4){
    const t=rnd()*20-10;data[i]+=t;data[i+1]+=t;data[i+2]+=t;
  }
  g.putImageData(img,0,0);
  return c;
}

export function saltSky(){
  const w=6144,h=1280,c=saltCanvas(w,h),g=c.getContext('2d'),rnd=saltRandom(628);
  const grd=g.createLinearGradient(0,0,0,1050);
  for(const [s,color] of [[0,'#266390'],[.42,'#62aacb'],[.75,'#b1d8df'],[.91,'#fce7c3'],[1,'#a2c6ce']])grd.addColorStop(s,color);
  g.fillStyle=grd;g.fillRect(0,0,w,h);
  const glow=g.createRadialGradient(588,637,8,588,637,601);
  glow.addColorStop(0,'#fffddc');glow.addColorStop(.055,'#ffedcadb');glow.addColorStop(.4,'#ffd69f6b');glow.addColorStop(1,'#ffdcaa00');
  g.fillStyle=glow;g.fillRect(0,0,w,h);
  for(let i=0;i<72;i++){
    const x=rnd()*w,y=220+rnd()*630,q=45+rnd()*163;
    for(let j=0;j<24;j++){
      const k=(rnd()-.5)*2;
      g.fillStyle=j<8?'#bcd6df30':'#fffee82e';
      g.beginPath();g.ellipse(x+q*k,y-q*(.24-.23*Math.abs(k))*rnd(),q*(.16+rnd()*.52),q*(.05+rnd()*.18),-.035,0,7);g.fill();
    }
  }
  // Periodic ridges wrap seamlessly as the camera pans past north.
  for(let j=0;j<4;j++){
    const pts=[];
    for(let x=0;x<=w;x+=6){
      const t=x*Math.PI*2/w;
      const y=865+j*33+Math.cos(t*8+j*5)*52+Math.sin(t*19+j)*24+Math.sin(t*33+j)*14+Math.sin(t*122)*4+rnd()*5;
      pts.push([x,y]);
    }
    g.fillStyle=['#b0bec1','#869fae','#678699','#507383'][j];
    g.beginPath();g.moveTo(0,h);for(const [x,y] of pts)g.lineTo(x,y);g.lineTo(w,h);g.fill();
    for(let i=7;i<pts.length-3;i+=3){
      const [x,y]=pts[i];g.fillStyle=j<2&&y<833?'#fff8e155':'#cbe2da24';
      g.beginPath();g.moveTo(x,y);g.lineTo(...pts[i+3]);g.lineTo(x-27,y+29);g.fill();
    }
  }
  // Blend the sky texture at its horizontal wrap.
  const px=g.getImageData(0,0,w,h);
  for(let j=0;j<h;j++)for(let i=0;i<132;i++){
    const a=(w*j+i)*4,b=(w*j+w-1-i)*4,k=.5*(1-i/132)**2;
    for(let n=0;n<3;n++){
      const d=(px.data[b+n]-px.data[a+n])*k;
      px.data[a+n]+=d;px.data[b+n]-=d;
    }
  }
  g.putImageData(px,0,0);
  return c;
}

// Geometry is emitted as compact, equally lit triangles. Tile detail is
// selected before submitting a batch to either renderer.
export class SaltMesh {
  constructor(){
    this.xyz=[];this.rgb=[];this.setOrigin(0,0,0);
  }
  setOrigin(x,y,z,yaw=0,grade=0,roll=0){
    this.grade=grade;this.roll=roll;
    this.ox=x;this.oy=y;this.oz=z;this.cos=Math.cos(yaw);this.sin=Math.sin(yaw);
  }
  pos(x,y,z){
    return [this.ox+x*this.cos-z*this.sin,this.oy+y+x*this.grade+z*this.roll,this.oz+z*this.cos+x*this.sin];
  }
  tri(a,b,c,color,light=1){
    this.xyz.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
    this.rgb.push(Math.min(255,(color>>16)*light),Math.min(255,((color>>8)&255)*light),Math.min(255,(color&255)*light));
  }
  quad(a,b,c,d,color,l=1){
    this.tri(a,b,c,color,l);this.tri(a,c,d,color,l);
  }
  // width, height and depth are full extents. Local +X is forward.
  box(x,y,z,w,h,d,color,base=false){
    const u=w*.5,v=h*.5,t=d*.5;
    const a=this.pos(x-u,y-v,z-t),b=this.pos(x+u,y-v,z-t),c=this.pos(x+u,y-v,z+t),e=this.pos(x-u,y-v,z+t);
    const f=[a[0],a[1]+h,a[2]],i=[b[0],b[1]+h,b[2]],j=[c[0],c[1]+h,c[2]],k=[e[0],e[1]+h,e[2]];
    const sx=.14*this.cos+.2*this.sin,sz=.2*this.cos-.14*this.sin;
    this.quad(a,b,i,f,color,.78-sz);this.quad(c,e,k,j,color,.78+sz);
    this.quad(b,c,j,i,color,.78+sx);this.quad(e,a,f,k,color,.78-sx);
    this.quad(f,i,j,k,color,1.12);if(base)this.quad(e,c,b,a,color,.54);
  }
  cone(x,y,z,r,top,h,color,n=7,cap=true){
    let a=this.pos(x+r,y,z),b=this.pos(x+top,y+h,z);
    const center=this.pos(x,y+h,z);
    for(let i=1;i<=n;i++){
      const ang=2*Math.PI*i/n,dx=Math.cos(ang),dz=Math.sin(ang);
      const c=this.pos(x+r*dx,y,z+r*dz),d=this.pos(x+top*dx,y+h,z+top*dz);
      const l=.83+.24*Math.sin(ang+Math.atan2(this.sin,this.cos)+.33);
      this.tri(a,c,d,color,l);if(top)this.tri(a,d,b,color,l);
      if(cap&&top)this.tri(b,d,center,color,1.1);
      a=c;b=d;
    }
  }
  beam(a,b,r,color){
    const A=this.pos(...a),B=this.pos(...b);
    const ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2],flat=Math.hypot(ax,az);
    const u=flat?-az/flat*r:r,v=flat?ax/flat*r:0;
    this.quad([A[0]+u,A[1],A[2]+v],[B[0]+u,B[1],B[2]+v],[B[0]-u,B[1],B[2]-v],[A[0]-u,A[1],A[2]-v],color);
    const L=Math.hypot(flat,ay)||1,dx=flat?ax/flat*ay*r/L:0,dz=flat?az/flat*ay*r/L:r,H=-flat*r/L;
    this.quad([A[0]+dx,A[1]+H,A[2]+dz],[B[0]+dx,B[1]+H,B[2]+dz],[B[0]-dx,B[1]-H,B[2]-dz],[A[0]-dx,A[1]-H,A[2]-dz],color,.94);
  }
  pack(){
    return {xyz:new Float32Array(this.xyz),rgb:new Uint8Array(this.rgb)};
  }
}

// Moving meshes stream into a single pair of arrays. Subarray views only
// remain live until the end of the frame. Static terrain uses immutable data.
export class SaltStream extends SaltMesh {
  constructor(){
    super();
    this.xyz=new Float32Array(9*12288);this.rgb=new Uint8Array(3*12288);this.count=0;
  }
  tri(a,b,c,color,light=1){
    const k=this.count++*9;
    if(k>=this.xyz.length){
      const v=new Float32Array(this.xyz.length*2),t=new Uint8Array(this.rgb.length*2);
      v.set(this.xyz);t.set(this.rgb);this.xyz=v;this.rgb=t;
    }
    const v=this.xyz,t=this.rgb,j=k/3;
    v[k]=a[0];v[k+1]=a[1];v[k+2]=a[2];v[k+3]=b[0];v[k+4]=b[1];v[k+5]=b[2];
    v[k+6]=c[0];v[k+7]=c[1];v[k+8]=c[2];
    t[j]=Math.min(255,(color>>16)*light);t[j+1]=Math.min(255,((color>>8)&255)*light);t[j+2]=Math.min(255,(color&255)*light);
  }
  pack(){return {xyz:this.xyz.subarray(0,this.count*9),rgb:this.rgb.subarray(0,this.count*3)};}
}
export function saltGround(map,tiles=null) {
  const m=new SaltMesh();
  if(tiles)for(const t of tiles)t.land=new SaltMesh();
  const sample=(x,z,sea)=>[x,sea?.12:map.height(x,z),z];
  const rows=Array.from({length:121},(_,i)=>i*10-600).concat([-283,-257,257,283]).sort((a,b)=>a-b);
  for(let i=1;i<rows.length;i++)for(let x=-800;x<800;x+=10){
    const z=rows[i-1],v=rows[i],wet=map.wet(x+5,(z+v)/2);
    const a=sample(x,z,wet),b=sample(x+10,z,wet),c=sample(x,v,wet),d=sample(x+10,v,wet);
    const light=wet?1:Math.min(1,.94-(d[1]-a[1])*.018);
    const mesh=tiles?tiles[Math.floor((x+800)/100)+16*Math.floor((z+600)/100)].land:m;
    mesh.tri(a,b,c,0xffffff,light);mesh.tri(b,c,d,0xffffff,light);
  }
  if(tiles){
    for(const t of tiles)t.land={...t.land.pack(),ground:true};
    return null;
  }
  return {...m.pack(),ground:true};
}

// Give each district a skyline that can be read from the next junction.
function saltLandmark(m,b,fine){
  const {area,h}=b,n=fine?18:9,ice=0xf3ebd8,steel=0x3f555c,amber=0xe48e37;
  if(area===1){
    m.cone(0,h,0,5.4,5.4,2.6,steel,n);
    for(let j=0;j<5;j++){
      const r=k=>5.18*Math.cos(k*Math.PI/10),y=k=>5.18*Math.sin(k*Math.PI/10);
      m.cone(0,h+2.55+y(j),0,r(j),r(j+1),y(j+1)-y(j),j%2?0xe6e5dd:ice,n,false);
    }
    m.box(-3,h+9,2,.17,17,.17,steel);m.box(-3,h+17.5,2,.31,.44,.31,0xff7553);
  }
  if(area===2||area===5){
    const L=area===2?26:21,col=area===2?amber:0xd75b39;
    for(const sx of [-1,1])for(const sz of [-1,1]){
      m.box(sx*4,h+L/2,sz*3,1,L,.9,col);
      m.beam([sx*4,h,sz*3],[-sx*4,h+L*.5,sz*3],.21,steel);
      m.beam([sx*4,h+L*.5,sz*3],[-sx*4,h+L,sz*3],.21,col);
    }
    m.box(5,h+L,0,40,1.7,7.4,col,true);
    m.box(-8,h+L+1.75,0,6,2.1,6,steel,true);m.box(5,h+L-1.9,0,4,2.9,4,steel,true);
    m.box(5.4,h+L-1.2,0,3.4,.9,4.1,0x8ec6ca,true);
    for(const sx of [-1,1])m.beam([sx*4,h+L+7,0],[5+sx*19,h+L+1,0],.22,ice);
    m.box(0,h+L+4,0,8,7,1.34,col,true);
    if(fine)for(const sx of [-1,1])m.box(19+sx,h+L-4,0,.11,8,.11,steel,true);
    m.box(19,h+L-8,0,3,.71,1.1,amber,true);
  }
  if(area===4){
    for(let j=0;j<4;j++){
      const r=4-j*.64,y=h+j*7;
      for(const sx of [-1,1])for(const sz of [-1,1]){
        m.beam([sx*r,y,sz*r],[(r-.64)*sx,y+7,sz*(r-.64)],.27,steel);
        m.beam([sx*r,y,sz*r],[-(r-.64)*sx,y+7,sz*(r-.64)],.14,steel);
      }
      if(j>0)m.box(.1,y+7,0,18,.65,1.6,steel,true);
    }
    m.box(0,h+30,0,.4,6,.4,amber);
  }
  if(area===6)for(const sx of [-1,1]){
    for(let k=0;k<7;k++)m.cone(sx*3,h+4*k,0,2.35-k*.14,2.21-k*.14,4,k%2?ice:0xc94d36,n,false);
    m.cone(sx*3,h+27.96,0,1.47,1.57,.5,steel,n);
  }
}
function saltBlock(m,b,fine){
  const {x,y,z,w,d,h,type,paint}=b;
  m.setOrigin(x,y,z);
  const dark=0x293943,pale=0xd6d4be,painted=[0x348da1,0xbf5d43,0xe0a339,0x586a74,0x648e83][paint];
  if(type==='turbine'){
    m.cone(0,-1,0,2.42,1.1,h+1,0xf7f5de,fine?12:6);
    m.cone(0,1,0,2.39,2.27,4,0x42989e);
    m.box(0,h,0,5,3.1,3.35,0xfff3d6,true);
    m.box(1,h+1.65,0,1.1,.44,.94,0xff5421);
  }else if(type==='mast'){
    m.box(0,2.5,0,8,7,8,0x91928b);
    for(let i=0;i<7;i++){
      const r=3-i*.32;
      m.cone(0,6+i*3,0,r,r-.32,3,i%2?0xf5e9ce:0xcb6039,4,false);
    }
    m.box(0,h,0,1,1,1,0xff9451);
    m.box(0,19,0,9,1.2,2.6,dark,true);
    if(fine)for(const z of [-3,3])m.box(0,22,z,.65,4,.65,pale,true);
  }else if(type==='rock'){
    m.cone(0,-1,0,w*.53,w*.39,h*.85,paint%2?0x80796a:0x666c65,fine?7:4);
    m.cone(0,h*.85-1,0,w*.39,w*.18,h*.15+1,0x969183,fine?7:4);
  }else if(type==='silo'){
    const n=fine?17:7;
    m.cone(0,-2,0,w*.5,w*.5,h+2,0xc0c4ba,n);
    m.cone(0,h*.69,0,w*.506,w*.506,h*.16,painted,n,false);
    m.cone(0,h,0,w*.49,w*.18,1.6,0xcac7ba,n);
    if(fine)for(const sx of [-1,1]){
      m.box(.37*sx,h*.5,-w*.51,.1,h,.1,0xf1ca6e);
      m.box(0,h*.5,sx*w*.5,.48,h*1.1,.48,dark);
    }
  }else if(type==='cargo'||type==='wall'){
    const wall=type==='wall';
    m.box(0,(h-.5)/2,0,w,h+.5,d,wall?0xb8b8a9:painted);
    if(fine){
      m.box(0,h-.07,0,w+.07,.14,d+.07,wall?0xffbd3b:dark);
      for(const sz of [-1,1]){
        if(!wall)for(let i=-w*.45;i<w*.48;i+=.55)m.box(i,h*.49,d*.501*sz,.11,h*.96,.085,painted);
        m.box(w*.25,h*.72,sz*(d*.5+.07),w*.19,.29,.09,wall?dark:pale);
      }
      for(const sx of [-1,1])for(const sz of [-1,1])m.box(sx*(w/2+.04),h*.5,sz*d*.29,.12,h,.09,dark);
    }
  }else{
    m.box(0,(h-2)/2,0,w,h+2,d,paint%2?0xb8baa9:0xd6c9ab);
    m.box(0,h,0,w+.55,.52,d+.55,dark,true);
    m.box(0,h-.91,0,w+.11,1.36,d+.11,painted);
    if(b.landmark)saltLandmark(m,b,fine);
    if(!fine)return;
    for(const sz of [-1,1]){
      const edge=sz*(d*.5+.05);
      m.box(0,1.64,edge,4.8,3.6,.15,0x54636a);
      for(let i=0;i<6;i++)m.box(0,.41+.53*i,edge+sz*.1,4.82,.07,.1,0x899294);
      m.box(0,3.61,edge+sz*.6,5.55,.2,1.4,dark,true);
      for(const sx of [-1,1])m.box(sx*w*.42,h*.5,edge,.48,h,.44,0xede6ce);
    }
    for(const s of [-1,1]){
      m.box(s*(w*.5+.07),h*.52,0,.22,1.33,d*.87,0x29495b);
      for(let i=-2;i<=2;i++)m.box(s*(w*.5+.14),h*.52,i*d*.18,.21,1.51,.18,pale);
    }
    m.box(-w*.2,h+.66,d*.23,3,1.23,2.4,0xa4ada4);
    m.box(-w*.2,h+1.28,d*.23,2.63,.09,1.97,dark);
    if(!b.landmark&&b.area===1&&paint===1)m.cone(0,h,0,3.6,1.55,3.3,0xf7f7da,10);
  }
}

function saltBridge(m){
  const steel=0x546975,light=0xd0dadd,orange=0xd67042;
  for(const side of [-1,1]){
    m.box(side*51,3,0,2,10,1200,0x858985);
    for(const z of SALT.bridges){
      const w=z?13:40;
      m.box(0,6.99,z+w*side,100,2,.35,steel);
      m.box(0,8.24,z+(w-.28)*side,99,.51,.61,light);
      m.box(0,8.89,z+(w-.31)*side,99,.13,.12,steel,true);
      for(let i=-48;i<=48;i+=6)m.box(i,8.5,z+(w-.31)*side,.2,1,.24,steel);
    }
    for(const s of [-1,1]){
      const x=s*35,z=side*39.25;
      m.box(x,23,z,3.4,49,1.45,orange);
      m.box(x,43,z,3.5,3.6,1.55,light);
      m.box(x,47.8,z,.86,.87,.84,0xffb745);
      for(let i=0;i<6;i++){
        m.beam([x,47-i*2.7,z],[s*(4+i*5),8,z],.16,light);
        m.beam([x,47-i*2.7,z],[s*(98-i*10),8,z],.19,light);
      }
    }
  }
  for(const x of [-35,35])m.box(x,40,0,3,2.2,79,orange,true);
}

export function saltTiles(map){
  const tiles=Array.from({length:192},(_,i)=>({x:(i%16)*100-750,z:Math.floor(i/16)*100-550,blocks:[],trees:[]}));
  for(const obj of [...map.blocks,...map.trees]){
    const tile=tiles[Math.floor((obj.x+800)/100)+Math.floor((obj.z+600)/100)*16];
    if(tile)(obj.type?tile.blocks:tile.trees).push(obj);
  }
  for(const site of SALT.zones){
    if(site.id===0||site.id===3)continue;
    const d=b=>Math.hypot(b.x-site.x,b.z-site.z);
    const halls=map.blocks.filter(b=>b.area===site.id&&b.type==='hall');
    halls.sort((a,b)=>d(a)-d(b));
    if(halls.length)halls[0].landmark=true;
  }
  const bridge=new SaltMesh();saltBridge(bridge);
  for(const t of tiles){
    t.y=map.height(t.x,t.z);t.index=tiles.indexOf(t);t.version=map.tileVersions[t.index];
    t.make=fine=>{
      const m=new SaltMesh();
      for(const b of t.blocks){
        if(b.parts)saltRemains(m,map,b,fine);else saltBlock(m,b,fine);
      }
      for(let i=0;i<t.trees.length;i+=fine?1:3){
        const {x,z,h,tone}=t.trees[i],r=h*(.14+tone*.09);
        m.setOrigin(x,map.height(x,z),z);
        if(fine){
          m.cone(0,-.7,0,.28,.17,h*.47,0x675039,5,false);
          m.cone(0,h*.18,0,r,0,h*.57,0x234b40,6);
          m.cone(0,h*.38,0,r*.91,0,h*.49,tone>.5?0x386854:0x356452,6);
          m.cone(0,h*.61,0,r*.66,0,h*.39,tone>.5?0x598060:0x4f7455,6);
        }else m.cone(0,0,0,r*1.43,0,h,tone>.5?0x315f50:0x456b4d,4);
      }
      return m.pack();
    };
    t.coarse=t.make(false);
  }
  return {tiles,bridge:bridge.pack()};
}


// Procedural fenders, lights, split windows and wheel hubs distinguish each
// vehicle in third person. The medical livery uses a mint-coloured plus.
function saltVector(m,c,detail,t){
  const green=c.team?0xaf573a:0x336067,trim=c.team?0xff784d:0x5cf1ee;
  m.box(0,.12,0,6,.17,3.5,0x303533);
  m.box(0,1.05,0,5.6,1.2,2.69,green,true);
  for(const s of [-1,1]){
    m.box(0,.79,s*1.35,5.78,1.33,.67,0x202931,true);
    m.box(0,1.36,s*1.38,5.95,.44,.94,0x516166,true);
    m.box(-2.95,1.31,s*1.13,.12,.21,.43,0xff6441);
    m.box(2.99,1.42,s*1.32,.07,.17,.55,0xffebb3);
    if(detail){
      for(let j=-3;j<=3;j++)m.box(.76*j,.68,s*1.68,.61,.78,.10,0x606967);
      for(let j=-7;j<=7;j++)m.box(j*.367+Math.sin(c.odometer*4)*.085,.2,s*1.43,.15,.26,.68,0x313638);
      m.box(0,1.45,s*1.84,4.55,.1,.08,trim);
    }
  }
  m.cone(-.32,1.6,0,1.61,1.25,.94,green,detail?12:6);
  m.cone(-.32,2.53,0,1.28,1.18,.19,0x192830,10);
  m.cone(-.32,2.73,0,1.16,.93,.11,trim,10);
  for(const s of [-1,1]){
    m.box(1.09,2.12,s*.88,2.31,.52,.52,0x263944,true);
    m.box(1.22,2.39,s*.88,1.81,.06,.2,trim);
    m.box(-1.72,2.07,s*.59,.24,.26,.55,trim,true);
  }
  const charge=Math.max(0,1-(c.arcAt-t)/3.4);
  if(detail)for(let i=-3;i<=3;i++)m.box(-2.86,1.27,i*.25,.08,.19,.18,(i+4)/7<=charge?trim:0x263944);
}
function saltRide(m,c,detail,t,map){
  const carrier=c.type==='carrier',aid=c.type==='medic',bug=!carrier&&!aid;
  const paint=c.team?0xf4844f:0x42e0d0,body=aid?0xe6e8d9:carrier?0x566468:0xdca745;
  const black=0x18232d,rim=0x849398,glass=0x284352;
  const w=carrier?5.46:aid?4.95:3.98,d=carrier?2.61:aid?2.34:2.03;
  const z=d*.5,h=c.h;
  const dx=Math.cos(c.yaw),dz=Math.sin(c.yaw);
  const rise=(x,z)=>(map.height(c.x+x,c.z+z)-map.height(c.x-x,c.z-z))*.25;
  m.setOrigin(c.x,c.y,c.z,c.yaw,rise(2*dx,2*dz),rise(-2*dz,2*dx));
  if(c.type==='vector'){saltVector(m,c,detail,t);return;}
  m.box(0,.12,0,w*1.05,.16,d+.43,0x303533);
  m.box(0,.62,0,w,.45,d*.91,black,true);
  m.box(0,1.03,0,w-.16,.64,d,body,true);
  m.box(-.22,1.53,0,w*.59,.61,d*.846,glass,true);
  m.box(-.26,h-.1,0,w*.65,.2,d*.94,body,true);
  if(!bug){
    m.box(-.61,1.79,0,w*.713,h-1.36,d*.92,body);
    m.box(1.32,1.71,0,1.04,.77,d*.885,glass);
    m.box(1.29,2.11,0,1.16,.15,d*.92,body);
    m.box(-w*.49,1.65,0,.1,1.52,d*.8,0x394850);
  }
  for(const sign of [-1,1]){
    const edge=sign*z;
    m.box(0,1.14,edge,w*.95,.18,.08,paint);
    if(!bug)m.box(-.57,1.98,edge*.926,w*.55,.61,.06,glass);
    if(!detail)continue;
    m.box(-w*.5,1,edge*.74,.09,.2,.4,c.speed<0?0xffebb7:0xff4332);
    m.box(w*.5,1.13,edge*.65,.1,.17,.55,0xfff2bd);
    m.box(0,.77,edge,w-.17,.15,.17,black);
    m.box(w*.45,1.39,edge*.55,.77,.055,.24,black);
    m.box(-w*.36,1.49,edge*.8,.15,bug?.55:1.6,.17,black);
    if(bug){
      m.beam([1.29,1.17,edge*.86],[.75,1.82,edge*.87],.088,black);
      m.beam([-1.7,1.14,edge*.85],[-1.19,1.83,edge*.87],.094,black);
      m.box(-.55,1.48,edge*.84,.11,.61,.14,black);
    }else{
      for(let k=-2;k<=2;k++)m.box(-.6+k*.52,1.98,edge*.95,.13,.69,.085,body);
      m.box(-w*.49,1.55,edge*.37,.15,1.18,.72,body);
      m.box(-w*.51,1.87,edge*.37,.1,.35,.53,glass);
    }
    const wheels=carrier?[-1.8,0,1.8]:[-w*.34,w*.34];
    for(const wx of wheels){
      const rad=bug?.48:.57,off=edge+sign*.17;
      for(let k=0;k<10;k++){
        const a=k*Math.PI*.2+(c.odometer||0)/rad,b=a+Math.PI*.2;
        const p=(ang,z,r)=>m.pos(wx+Math.cos(ang)*r,rad+Math.sin(ang)*r,z);
        m.quad(p(a,off,rad),p(b,off,rad),p(b,edge*.7,rad),p(a,edge*.7,rad),k%2?0x1c2224:0x11171b);
        m.quad(p(a,off,rad),p(b,off,rad),p(b,off,.26),p(a,off,.26),0x1e2326);
        m.tri(p(a,off,.26),p(b,off,.26),m.pos(wx,rad,off),k%2?rim:0x58686c);
      }
      m.box(wx,rad*2+.08,edge,1.26,.13,.46,body,true);
    }
  }
  if(!detail){
    for(const s of [-1,1])for(const i of [-1,1])m.box(i*w*.31,.52,z*s,1.02,1.02,.44,black);
    return;
  }
  m.box(-w*.5,.68,0,.19,.22,d+.12,black);
  m.box(w*.5,.74,0,.14,.18,d,black);
  m.box(-w*.52,.92,0,.08,.17,.64,paint);
  m.box(-w*.36,h+.37,z*.71,.037,.93,.037,black);
  m.box(-w*.36,h+.8,z*.71,.062,.14,.062,paint);
  if(bug){
    for(let i=-2;i<=2;i++)m.box(.74,h+.075,i*.29,.12,.14,.25,0xfff4cb);
    m.box(-1.74,1.29,0,.46,.46,.89,0x394448);
    m.box(-1.78,1.55,0,.45,.08,.83,paint);
  }else if(aid){
    m.box(-.68,h+.02,0,1.34,.05,.41,0x1fb89e);
    m.box(-.68,h+.025,0,.41,.06,1.44,0x1fb89e);
    for(const sz of [-1,1])m.box(.78,h+.1,sz*.56,.26,.16,.63,Math.sin(t*11)*sz>0?0x8cfff7:0x297aaa);
  }else{
    m.cone(-.54,h,0,.72,.65,.16,0x34484e,10);
    m.box(.68,h+.12,0,.42,.27,1.21,black);
    m.box(.68,h+.28,0,.33,.1,1.14,paint);
  }
}

function saltTrooper(m,a,fine){
  const color=a.team?0xee6532:0x3dd8e2,vest=a.team?0x69433b:0x314454;
  const dy=a.crouch?-.42:0,bob=.045*Math.sin(a.step*2)*Math.min(1,a.move*.24);
  m.setOrigin(a.x,a.y+a.jump,a.z,a.yaw);
  if(fine)m.box(0,.026,0,.71,.047,.66,0x404643);
  m.box(0,1.13+dy+bob,0,.41,.69,.56,vest);
  m.box(0,1.68+dy+bob,0,.35,.42,.36,0x262f37);
  m.box(0,1.78+dy+bob,0,.415,.125,.395,color);
  for(const s of [-1,1]){
    const stride=Math.min(1,a.move*.15)*Math.sin(a.step)*s;
    m.box(.16*stride,.42+dy*.47+.06*Math.max(0,-stride),.15*s,.25,.85+dy,.225,0x303d41);
    m.box(.18,1.36+dy+bob,s*.293,.53,.22,.17,color);
    if(!fine)continue;
    m.box(.3*stride,.13+Math.max(0,-stride)*.17,s*.16,.35,.22,.217,0x151d24);
    m.box(.19*stride+.11,.48+dy*.55,s*.152,.12,.24,.17,0x566062);
    m.box(.22,1+dy,s*.166,.2,.2,.24,0x1e2a32);
    m.box(.32,1.24+dy+bob,s*.25,.36,.2,.22,vest);
  }
  if(!fine)return;
  m.box(.19,1.68+dy+bob,0,.08,.119,.354,0x8aa9ac);
  m.box(-.28,1.24+dy+bob,0,.23,.52,.44,0x252f33);
  m.box(-.4,1.3+dy+bob,0,.033,.092,.33,color);
  m.box(.46,1.42+dy+bob,.099,.86,.14,.139,0x182430);
}

export function saltMoving(game,cam,software=false,m=new SaltStream()){
  m.count=0;m.setOrigin(0,0,0);
  const t=game.time,dist=b=>Math.hypot(b.x-cam.x,b.z-cam.z);
  const co=Math.cos(cam.yaw),si=Math.sin(cam.yaw);
  const slope=Math.tan(cam.fov*.5)*(cam.aspect||1.9)+Math.abs(cam.pitch)*.7;
  const visible=(b,r=6)=>{
    const x=b.x-cam.x,z=b.z-cam.z,d=co*x+si*z;
    return d>=-r&&Math.abs(z*co-x*si)<Math.max(0,d)*slope+r*(1+slope);
  };
  for(const b of game.map.blocks){
    if(b.type!=='turbine'||b.parts||!visible(b,36)||dist(b)>940)continue;
    m.setOrigin(b.x+2.76,b.y+b.h,b.z);
    for(let i=0;i<3;i++){
      const a=t*.69+b.x*2+i*2*Math.PI/3,r=b.h*.57;
      const p=(radius,w)=>[0,radius*Math.cos(a)-w*Math.sin(a),radius*Math.sin(a)+w*Math.cos(a)];
      m.quad(m.pos(...p(0,-.84)),m.pos(...p(r,-.36)),m.pos(...p(r,.3)),m.pos(...p(4,1.85)),0xfff9dc);
      m.beam(p(r*.87,0),p(r,0),.47,0xf58645);
    }
    m.box(.25,0,0,1.54,2.51,2.71,0xe5e4d4,true);
  }
  const swatch=v=>v===0?0x3ee6e2:v===1?0xff7341:0xffdd95;
  for(const z of game.zones){
    if(!visible(z,40))continue;
    const tone=swatch(z.owner),y=game.map.height(z.x,z.z+7);
    m.setOrigin(z.x,y,z.z+7);m.cone(0,0,0,.19,.13,14,0xd5cfb7);
    for(let i=0;i<8;i++){
      const p=(k,o)=>m.pos(k*.64,10.7+o+.23*Math.cos(k*.6-t*4),Math.sin(k*.67-t*4)*k*.06);
      m.quad(p(i,0),p(i+1,0),p(i+1,3),p(i,3),i<1?0xf8efe0:tone,.91+.09*Math.cos(i-t*3));
    }
    if(dist(z)<130){
      for(let i=0;i<22;i++){
        const a=i*Math.PI/11,h=.35+.95*(.5+.5*Math.sin(4*t-i));
        const x=z.x+34*Math.cos(a),v=z.z+34*Math.sin(a);
        m.setOrigin(x,game.map.height(x,v),v);
        m.box(0,h*.5,0,.12,h,.12,tone);
      }
    }
  }
  for(const a of game.actors){
    if(!a.alive||a.car||!visible(a,3)||a===game.player&&!cam.overview||dist(a)>340||dist(a)<.61)continue;
    saltTrooper(m,a,dist(a)<(software?58:105));
  }
  for(const c of game.cars){
    if(c.hp<=0||!visible(c)||dist(c)>495||!cam.overview&&dist(c)<=c.r+.22)continue;
    saltRide(m,c,dist(c)<(software?48:108),t,game.map);
    if(c.hp<c.max*.34&&dist(c)<135){
      for(let j=0;j<4;j++){
        const k=(t*.96+j*.25)%1;
        m.cone(-1.7+.55*k,c.h*.65+k*3,Math.sin(t+j)*.25,.28+.42*k,.16+.35*k,.81,0x5a5651,5);
      }
    }
  }
  for(const b of [...game.boxes,...game.depots]){
    if(!visible(b,3)||dist(b)>240||dist(b)<1.44)continue;
    const depot=b.owner===undefined,h=depot?1.68:.74;
    const color=depot?swatch(b.id===-1?b.team:game.zones[b.id].owner):0x4fe695;
    m.setOrigin(b.x,b.y,b.z);
    m.box(0,h*.47,0,h*1.34,h*.94,h,0x354851);
    m.box(0,h,0,h*1.43,h*.16,h*1.09,color);
    for(const dir of [-1,1]){
      m.box(0,h*.5,h*.51*dir,h*.54,.13*h,.03,0xffffff);
      m.box(0,h*.5,h*.51*dir,h*.13,h*.53,.03,0xffffff);
    }
    m.box(0,h+.6,0,h*.055,1.11,h*.055,color);
  }
  for(const b of game.mines)if(visible(b,1)&&dist(b)<85){
    m.setOrigin(b.x,b.y+.22+.06*Math.sin(t*6),b.z,t);
    m.cone(0,0,0,.56,.36,.18,swatch(b.team),6);
    m.cone(0,.18,0,.23,.21,.06,0xefffff,6);
  }
  m.setOrigin(0,0,0);
  for(const orb of game.orbs)saltOrb(m,orb,t);
  m.setOrigin(0,0,0);
  for(const f of game.fx){
    const k=(t-f.start)/f.life;
    if(f.type==='line'){
      m.beam([f.x,f.y,f.z],[f.u,f.h,f.v],.025,0xffe4a1);
    }else if(f.type==='fall'){
      if(visible(f,25)&&dist(f)<335)saltFall(m,f,t-f.start,!software&&dist(f)<117);
      m.setOrigin(0,0,0);
    }else if(f.type==='wreck'||f.type==='burst'||f.type==='pulse'||f.type==='arc'||f.type==='ion'){
      if(f.type==='arc'||visible(f,18)&&dist(f)<510)saltBurst(m,f,t-f.start,dist(f)<119,software);
      m.setOrigin(0,0,0);
    }else if(visible(f,4)&&dist(f)<160&&(f.type==='hit'||f.type==='dust')){
      const size=f.type==='hit'?.66:1.05;
      m.setOrigin(f.x,f.y,f.z,t*3);
      for(let i=0;i<(software?4:8);i++){
        const x=Math.cos(i*7.3)*k*size,z=Math.sin(i*7.3)*k*size;
        const r=(1-k)*size*.32;
        m.box(x,(1+i%3)*size*k,z,r,r*1.23,r,f.type==='dust'?0xc3ad88:k<.47?0xffc862:0x605c56);
      }
      m.setOrigin(0,0,0);
    }
  }
  return m.pack();
}
