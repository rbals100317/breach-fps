import {frontRidge,frontPadCell} from './front-earth.js';
import {frontLivery,frontCoachTrim,FRONT_LIVERIES} from './front-livery.js';
import {frontMast,frontSurvey} from './front-marker.js';
import {frontStreak} from './front-trace.js';
import {coachFinish,coachPaint} from './front-coach.js';
import {mirageSurface,mirageTiles} from './mirage-art.js';
import {fleetTracks,fleetCrown,fleetTube,fleetWheel,fleetFlanks,fleetScreen,fleetBattery,fleetAtlas} from './front-fleet.js';
import {frontGadget} from './front-kit.js';
import {ashTiles,ashGround,ashSurface} from './ash-art.js';
import {saltRelief,saltCanopies,saltOffshore,saltAprons,saltLightPrint,saltLampposts} from './front-vista.js';
import {saltQuays,saltQuayFace,saltBeacon,saltTraffic,saltRotor,saltSurvey,saltWindWorks} from './front-harbour.js';
import {saltYards,saltAsphalt,saltSea,saltWeather} from './front-surface.js';
import {saltGrove,saltVerge} from './front-grove.js';
import {saltTyre,saltCoachwork,saltCases,saltRelay,saltLivery} from './front-outfit.js';
import {saltOperator,saltFar} from './front-cast.js';
import {coastLanes,coastRock,coastField,coastSky,coastFace,coastHall,COAST_W,COAST_H} from './front-coast.js';
import {saltRemains,saltFall,saltOrb} from './front-ruins.js';
import {saltBurst} from './front-bursts.js';
import {SALT,saltRandom} from './saltwind.js';

// Shared art for WebGL and the software renderer. All scenery is generated
// locally and uses the same metre coordinates as the tactical map.
export function saltCanvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}

export function saltSurface(map,scale=2){
  if(map.desert)return mirageSurface(map,saltCanvas,scale);
  if(map.trench)return ashSurface(map,saltCanvas,scale);
  const c=saltCanvas(1600*scale,1200*scale),g=c.getContext('2d',{willReadFrequently:true});
  const rnd=saltRandom(407);
  g.scale(scale,scale);g.translate(800,600);
  const rect=(x,z,w,h,color)=>{g.fillStyle=color;g.fillRect(x,z,w,h);};
  const stroke=(x,z,u,v,w,color,pattern=[])=>{
    g.lineWidth=w;g.strokeStyle=color;g.setLineDash(pattern);
    g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.stroke();
  };
  g.drawImage(coastField(saltCanvas),-800,-600,1600,1200);
  for(let i=0;i<104;i++){
    const x=(rnd()>.5?-1:1)*(90+630*rnd()),z=rnd()*1100-550;
    g.save();g.translate(x,z);g.rotate(Math.round(rnd()*4)*Math.PI/4);
    const w=50+rnd()*70,d=33+rnd()*49;
    const grain=g.createLinearGradient(0,0,w,0);
    const gold=rnd()<.45;
    for(const [at,alpha] of [[0,'00'],[.14,'52'],[.78,'65'],[1,'00']])grain.addColorStop(at,(gold?'#e7b95f':'#527241')+alpha);
    rect(0,0,w,d,grain);
    for(let j=1;j<d;j+=3.7)rect(0,j,w,1,'#584d3214');
    g.restore();
  }
  saltYards(g);
  saltAprons(map,g);
  saltSea(g);
  for(const z of [-270,0,270]){
    const r=z?13:40;
    rect(-52,z-r,104,r*2,'#9a9c91');
    for(const k of [-1,1])rect(-52,z+k*(r-1),104,.56,'#ffcc76');
  }
  g.lineCap='round';
  for(const [w,color] of [[6,'#a59979'],[1.4,'#b9b698'],[0,'#4b5154']]){
    for(const r of map.roads)stroke(r.x,r.z,r.u,r.v,r.width+w,color);
  }
  g.lineCap='butt';
  saltAsphalt(g,map);
  for(const p of SALT.zones){
    g.setLineDash([5,2]);g.lineWidth=.58;g.strokeStyle='#f5d7a4';g.beginPath();g.arc(p.x,p.z,34,0,7);g.stroke();
    g.setLineDash([]);g.textAlign='center';g.font='bold 10px sans-serif';g.fillStyle='#ebe7d2aa';
    g.fillText(p.code,p.x,p.z+3);
    for(let i=-3;i<=3;i++){
      rect(p.x-36,p.z+1.9*i,3,.8,'#fff9df99');
      rect(p.x+33,p.z+1.9*i,3,.8,'#fff9df99');
    }
  }
  saltLightPrint(map,g);
  saltCanopies(map,g,saltCanvas);
  for(const b of map.blocks){
    if(b.type!=='rock')continue;
    const x=b.x-b.w/2,z=b.z-b.d/2,dx=-b.h*.56,dz=-b.h*.78;
    g.fillStyle='#19273857';g.beginPath();g.moveTo(x+dx,z+dz);g.lineTo(x+b.w+dx,z+dz);
    g.lineTo(x+b.w,z);g.lineTo(x+b.w,z+b.d);g.lineTo(x,z+b.d);g.lineTo(x+dx,z+b.d+dz);g.closePath();g.fill();
    rect(x-.8,z-.8,b.w+1.6,b.d+1.6,'#16233744');
  }
  saltWeather(g,saltCanvas);
  saltRelief(map,g,saltCanvas);
  return c;
}

export function saltSky(light,pixelsOnly=false,trench=false){return coastSky(saltCanvas,light,pixelsOnly,trench);}

// Geometry is emitted as compact, equally lit triangles. Tile detail is
// selected before submitting a batch to either renderer.
// Shared unit rings avoid repeating sin/cos for every generated prop.
const saltCircles=new Map();
function saltCircleSamples(n){
  if(!saltCircles.has(n)){
    const data=new Float64Array(n*4);
    for(let i=0;i<n;i++){
      const a=2*Math.PI*(i+1)/n;
      data.set([Math.cos(a),Math.sin(a),Math.sin(a+.33),Math.cos(a+.33)],i*4);
    }
    saltCircles.set(n,data);
  }
  return saltCircles.get(n);
}

export class SaltMesh {
  // Give rebuilt ground its own exact-sized typed storage. It stays immutable
  // for as long as the scene or either rendering backend references the tile.
  static terrain(triangles){return new SaltStream(triangles);}
  constructor(){
    this.xyz=[];this.rgb=[];this.setOrigin(0,0,0);
  }
  setOrigin(x,y,z,yaw=0,grade=0,roll=0){
    this.grade=grade;this.roll=roll;
    this.ox=x;this.oy=y;this.oz=z;this.cos=Math.cos(yaw);this.sin=Math.sin(yaw);
    if(this.eye){
      const dx=this.eye.x-x,dz=this.eye.z-z;
      this.eyeX=dx*this.cos+dz*this.sin;this.eyeZ=dz*this.cos-dx*this.sin;
      this.eyeY=this.eye.y-y-this.eyeX*grade-this.eyeZ*roll;
    }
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
    // Skip back faces of moving boxes for a known camera. Reusable
    // scenery and gallery models keep all sides for future views.
    if(!this.eye||this.eyeZ<z-t)this.quad(a,b,i,f,color,.78-sz);
    if(!this.eye||this.eyeZ>z+t)this.quad(c,e,k,j,color,.78+sz);
    if(!this.eye||this.eyeX>x+u)this.quad(b,c,j,i,color,.78+sx);
    if(!this.eye||this.eyeX<x-u)this.quad(e,a,f,k,color,.78-sx);
    if(!this.eye||this.eyeY>y+v||!base&&this.eyeY<y-v)this.quad(f,i,j,k,color,1.12);
    if(base&&(!this.eye||this.eyeY<y-v))this.quad(e,c,b,a,color,.54);
  }
  cone(x,y,z,r,top,h,color,n=7,cap=true){
    let a=this.pos(x+r,y,z),b=this.pos(x+top,y+h,z);
    const center=this.pos(x,y+h,z),ring=saltCircleSamples(n);
    for(let i=0;i<n*4;i+=4){
      const dx=ring[i],dz=ring[i+1];
      const c=this.pos(x+r*dx,y,z+r*dz),d=this.pos(x+top*dx,y+h,z+top*dz);
      const l=.83+.24*(ring[i+2]*this.cos+ring[i+3]*this.sin);
      this.tri(a,c,d,color,l);if(top)this.tri(a,d,b,color,l);
      if(cap&&top)this.tri(b,d,center,color,1.1);
      a=c;b=d;
    }
  }
  beam(a,b,r,color){
    const A=this.pos(...a),B=this.pos(...b);
    const ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2],flat=Math.hypot(ax,az);
    // Vertical trim has no horizontal tangent. Use its parent's basis
    // to keep both ribbons fixed to the model as it rotates.
    const u=flat?-az/flat*r:r*this.cos,v=flat?ax/flat*r:r*this.sin;
    this.quad([A[0]+u,A[1],A[2]+v],[B[0]+u,B[1],B[2]+v],[B[0]-u,B[1],B[2]-v],[A[0]-u,A[1],A[2]-v],color);
    const L=Math.hypot(flat,ay)||1,dx=flat?ax/flat*ay*r/L:-r*this.sin,dz=flat?az/flat*ay*r/L:r*this.cos,H=-flat*r/L;
    this.quad([A[0]+dx,A[1]+H,A[2]+dz],[B[0]+dx,B[1]+H,B[2]+dz],[B[0]-dx,B[1]-H,B[2]-dz],[A[0]-dx,A[1]-H,A[2]-dz],color,.94);
  }
  pack(){
    const data={xyz:new Float32Array(this.xyz),rgb:new Uint8Array(this.rgb)};
    if(this.lamps)data.lamps=this.lamps;
    if(this.prints){
      const uv=data.uv=new Uint16Array(data.xyz.length/3*2);
      for(const {first,u,v,R,B} of this.prints){
        const l=Math.round(u*COAST_W),r=Math.round(R*COAST_W);
        const hi=Math.round(v*COAST_H),lo=Math.round(B*COAST_H);
        uv.set([l,lo,r,lo,r,hi,l,lo,r,hi,l,hi],2*first);
      }
    }
    return data;
  }
}

// Moving meshes stream into a single pair of arrays. Subarray views only
// remain live until the end of the frame. Static terrain uses immutable data.
export class SaltStream extends SaltMesh {
  constructor(capacity=12288){
    super();
    this.xyz=new Float32Array(9*capacity);this.rgb=new Uint8Array(3*capacity);this.count=0;
  }
  setOrigin(...args){
    // Flush the old basis before applying a newly articulated rotation.
    if(this.layerStart>=0)coachPaint(this);
    super.setOrigin(...args);
  }
  reserve(triangles){
    if(triangles*9<=this.xyz.length)return;
    let size=this.xyz.length||9;
    while(size<triangles*9)size*=2;
    const v=new Float32Array(size),t=new Uint8Array(size/3);
    v.set(this.xyz);t.set(this.rgb);this.xyz=v;this.rgb=t;
  }
  tri(a,b,c,color,light=1){
    const k=this.count++*9;
    if(k>=this.xyz.length)this.reserve(this.count);
    const v=this.xyz,t=this.rgb,j=k/3;
    v[k]=a[0];v[k+1]=a[1];v[k+2]=a[2];v[k+3]=b[0];v[k+4]=b[1];v[k+5]=b[2];
    v[k+6]=c[0];v[k+7]=c[1];v[k+8]=c[2];
    t[j]=Math.min(255,(color>>16)*light);t[j+1]=Math.min(255,((color>>8)&255)*light);t[j+2]=Math.min(255,(color&255)*light);
  }
  pack(){return {xyz:this.xyz.subarray(0,this.count*9),rgb:this.rgb.subarray(0,this.count*3),paintCount:this.paintCount||0,paintRuns:this.paintRuns};}
}
// The horizon mesh keeps all 40 edge samples of a tile. Neighbours of
// either resolution meet exactly. The coast and road decks stay full size.
export function saltHorizon(map,t){
  if(map.desert||frontPadCell(map,t.x-50,t.z-50,50))return frontRidge(map,t,SaltMesh);
  if(Math.abs(t.x)<100)return t.land;
  const mesh=new SaltMesh();
  const point=(i,j)=>{
    const x=t.x-50+i*10,z=t.z-50+j*10;
    return [x,map.height(x,z),z];
  };
  for(let z=0;z<10;z+=5)for(let x=0;x<10;x+=5){
    const middle=point(x+2.5,z+2.5),rim=[];
    for(let i=0;i<5;i+=z===0?1:5)rim.push(point(x+i,z));
    for(let j=0;j<5;j+=x===5?1:5)rim.push(point(x+5,z+j));
    for(let i=5;i>0;i-=z===5?1:5)rim.push(point(x+i,z+5));
    for(let j=5;j>0;j-=x===0?1:5)rim.push(point(x,z+j));
    for(let k=0;k<rim.length;k++){
      const a=rim[k],b=rim[(k+1)%rim.length];
      const dx=a[0]-middle[0],dz=a[2]-middle[2],ex=b[0]-middle[0],ez=b[2]-middle[2];
      const slope=((a[1]-middle[1])*(ez-ex)+(b[1]-middle[1])*(dx-dz))/(dx*ez-dz*ex);
      mesh.tri(a,b,middle,0xffffff,Math.min(1,.94-slope*.18));
    }
  }
  return {...mesh.pack(),ground:true};
}

export function saltGround(map,tiles=null) {
  if(map.trench)return ashGround(map,tiles,SaltMesh);
  const m=new SaltMesh();
  if(tiles)for(const t of tiles)t.land=new SaltMesh();
  const sample=(x,z,sea)=>[x,sea?.12:map.height(x,z),z];
  const rows=Array.from({length:121},(_,i)=>i*10-600).concat(map.desert?[]:[-283,-257,257,283]).sort((a,b)=>a-b);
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
    if(fine){
      m.cone(0,h+2.35,0,5.67,5.67,.27,0x273e4d,18,false);
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8;
        m.box(5.49*Math.cos(a),h+2.528,5.49*Math.sin(a),.21,.146,.24,j%4?0xbcc2bd:0xffcc88);
      }
      for(let j=0;j<7;j++){
        const at=k=>[5.29*Math.cos(k*Math.PI/7),h+2.55+5.29*Math.sin(k*Math.PI/7),.12];
        m.beam(at(j),at(j+1),.369,steel);
      }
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
    for(const s of [-1,1]){
      m.beam([s*4,h+L,0],[s*2.9,h+L+7,0],.461,col);
      m.beam([s*2.9,h+L+7,0],[-s*3.5,h+L,0],.182,steel);
      if(!fine)continue;
      m.box(5,h+L+1.81,s*3.46,39.75,.13,.136,ice,true);
      for(let j=0;j<16;j++)m.box(j*2.58-14.44,h+L+1.33,s*3.46,.117,1.01,.112,ice);
      for(const i of [-1,1])m.beam([s*2.97,h+L+7.16,0],[5+i*15,h+L+1.01,s*3.53],.096,steel);
      m.box(s*3,h+L+7.32,0,.29,.33,.31,0xff6347);
    }
    m.box(0,h+L+7,0,6.57,.45,1.07,col,true);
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
      if(j>0){
        m.box(.1,y+7,0,18,.65,1.6,steel,true);
        for(const side of [-1,1]){
          m.beam([side*r,y+4,0],[side*8.81,y+7,0],.185,steel);
          if(fine)for(let k=0;k<5;k++)
            m.cone(side*7.96,y+5.2+k*.295,0,.327,.19,.261,k%2?ice:0x5e8584,5);
        }
      }
    }
    m.box(0,h+30,0,.4,6,.4,amber);
  }
  if(area===6)for(const sx of [-1,1]){
    for(let k=0;k<7;k++)m.cone(sx*3,h+4*k,0,2.35-k*.14,2.21-k*.14,4,k%2?ice:0xc94d36,n,false);
    m.cone(sx*3,h+27.96,0,1.47,1.57,.5,steel,n);
    m.cone(sx*3,h+28.47,0,1.131,.97,.12,0x233139,n);
    if(fine)for(let k=1;k<4;k++){
      const radius=2.86-k*.29;
      m.cone(sx*3,h+7*k,0,radius,radius,.23,steel,14);
      m.cone(sx*3,h+7*k+.79,0,radius,radius,.114,amber,14,false);
      for(let j=0;j<8;j++)m.box(sx*3+radius*Math.cos(j*.785),h+7*k+.421,radius*Math.sin(j*.785),.092,.799,.092,steel);
    }
  }
}
function saltBlock(m,b,fine){
  const {x,y,z,w,d,h,type,paint}=b;
  m.setOrigin(x,y,z);
  const dark=0x293943,pale=0xd6d4be,painted=[0x348da1,0xbf5d43,0xe0a339,0x586a74,0x648e83][paint];
  if(!fine&&(type==='hall'||type==='cargo')){
    const site=b.area<0?7:b.area;
    const cargo=type==='cargo',height=h+(cargo?.03:.27);
    for(let j=0;j<4;j++){
      const W=j%2?d:w,Z=(j%2?w:d)*.5;
      m.setOrigin(x,y-.74,z,j*Math.PI*.5);
      coastFace(m,cargo?16+paint:site+(j%2?8:0),W,height+.74,Z,[1,.92,.74,.8][j]);
    }
    m.setOrigin(x,y+height,z);
    m.quad(m.pos(-w/2,0,-d/2),m.pos(w/2,0,-d/2),m.pos(w/2,0,d/2),m.pos(-w/2,0,d/2),cargo?painted:0x768186);
    if(b.landmark){m.setOrigin(x,y,z);saltLandmark(m,b,false);}
    return;
  }
  if(!fine&&type==='wall'){
    m.box(0,h*.5-.16,0,w,h+.32,d,0xabaea2);
    return;
  }
  if(type==='turbine'){
    m.cone(0,-1,0,2.42,1.1,h+1,0xf7f5de,fine?12:6);
    m.cone(0,1,0,2.39,2.27,4,0x42989e);
    if(fine){
      for(let i=1;i<5;i++){
        const r=2.461-i*.251;
        m.cone(0,h*.192*i,0,r,r,.134,0x929da1,12,false);
      }
      m.box(0,1.62,2.305,1.35,3.25,.198,0x283841);
      saltQuayFace(m,1,-.566,.07,.566,3.009,2.419);
      m.box(0,3.569,2.39,1.68,.172,.71,0xe1b459,true);
    }
    m.box(0,h,0,5,3.1,3.35,0xfff3d6,true);
    m.box(1,h+1.65,0,1.1,.44,.94,0xff5421);
    if(fine)saltWindWorks(m,b);
  }else if(type==='mast'){
    saltSurvey(m,b,fine);
  }else if(type==='rock'&&fine){
    coastRock(m,b);
  }else if(type==='rock'){
    m.cone(0,-1,0,w*.56,w*.253,h+1,paint%2?0x80796a:0x666c65,4);
  }else if(type==='silo'){
    const n=fine?17:7;
    m.cone(0,-2,0,w*.5,w*.5,h+2,0xc0c4ba,n);
    m.cone(0,h*.69,0,w*.506,w*.506,h*.16,painted,n,false);
    m.cone(0,h,0,w*.49,w*.18,1.6,0xcac7ba,n);
    if(fine){
      for(const y of [1,h*.36,h*.87,h-.13])m.cone(0,y,0,w*.509,w*.509,.127,0x61787b,n,false);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6,px=Math.cos(a)*w*.493,pz=Math.sin(a)*w*.493;
        m.beam([px,h,pz],[.34*px,h+1.63,.34*pz],.058,0x6c7674);
      }
      m.cone(0,h+1.62,0,w*.176,w*.159,.176,0x4a575a,12);
      for(let i=0;i<Math.floor(h/.57);i++)m.beam([-.34,i*.57,-w*.51],[.34,i*.57,-w*.51],.035,0xbc9d67);
    }
    if(fine)for(const sx of [-1,1]){
      m.box(.37*sx,h*.5,-w*.51,.1,h,.1,0xf1ca6e);
      m.box(0,h*.5,sx*w*.5,.48,h*1.1,.48,dark);
    }
  }else if(type==='cargo'){
    m.box(0,-.46,0,w,1,d,dark);
    const levels=h>4.5?2:1,H=h/levels;
    for(let level=0;level<levels;level++){
      for(let j=0;j<4;j++){
        m.setOrigin(x,y+level*H,z,j*Math.PI*.5);
        const W=j%2?d:w,Z=(j%2?w:d)*.5;
        coastFace(m,16+paint,W,H,Z,[1,.9,.65,.78][j]);
        m.box(-W*.5+.053,H*.5,Z,.11,H,.15,0x404951);
        m.box(0,H-.06,Z,W,.09,.102,0x39474e);
        if(j%2)for(const sign of [-1,1]){
          const X=sign*W*.21;
          m.beam([X,.14,Z+.04],[X,H-.19,Z+.04],.041,0xbbc0b5);
          m.box(sign*W*.18,.91,Z+.08,.37,.078,.08,pale);
          for(const Y of [.31,H-.32])m.box(X,Y,Z+.066,.155,.114,.095,dark);
        }
      }
    }
    m.setOrigin(x,y,z);m.box(0,h-.039,0,w+.04,.15,d+.04,painted);
    if(fine)for(let i=-5;i<=5;i++){
      const X=i*w*.082,Y=h+.041;
      m.quad(m.pos(X,Y,-d*.43),m.pos(X+.086,Y,-d*.43),m.pos(X+.086,Y,d*.43),m.pos(X,Y,d*.43),painted,.73);
    }
    if(fine)for(const s of [-1,1])m.box(0,h+.034,d*.46*s,w,.052,.08,dark);
  }else if(type==='wall'){
    m.box(0,.03,0,w,.84,d,0x787e7a);
    m.box(0,h*.51,0,w,h,d*.81,0xb8b9ac);
    m.box(0,h-.04,0,w+.07,.14,d*.83,0xeeb043);
    if(fine)for(const side of [-1,1]){
      const v=side*d*.414;
      for(let j=-2;j<=2;j++){
        m.beam([j*w*.183-.22,h*.35,v],[j*w*.183+.22,h*.83,v],.15,0x34414a);
      }
      for(const k of [-1,1])m.box(k*w*.41,.35,v,.16,.32,.13,0xf68637);
    }
  }else{
    coastHall(m,b,fine,painted);
    if(b.landmark)saltLandmark(m,b,fine);
    else if(b.area===1&&paint===1)m.cone(0,h+.3,0,3.6,1.55,3.3,0xf7f7da,10);
  }
}

function coastFaceAt(m,i,w,h,z,y){
  m.oy+=y;coastFace(m,i,w,h,z,1);m.oy-=y;
}
function saltBridge(m,map,far=false){
  const steel=0x546975,light=0xd0dadd,orange=0xd67042;
  for(const z of SALT.bridges){
    const w=z?13:40;
    m.quad([-50,.12,z-w],[50,.12,z-w],[50,.12,z+w],[-50,.12,z+w],0x265360);
    if(far)continue;
    for(const x of [-35,35]){
      m.box(x,5.71,z,5.8,.79,w*2-.28,0x485763,true);
      for(const k of [-1,1]){
        const at=z+k*(w-2.6);
        m.box(x,2.84,at,3.8,6.5,3.67,0x646f71);
        m.box(x,.43,at,5.65,1.62,5.61,0x526165);
        m.box(x,4.71,at,4.61,1.43,4.58,0x808989);
      }
    }
  }
  for(const side of [-1,1]){
    m.box(side*51,2.926,0,2,10,1200,0x858985);
    for(const z of SALT.bridges){
      const w=z?13:40;
      m.box(0,6.99,z+w*side,100,2,.35,steel);
      if(far){
        m.box(0,8.33,z+(w-.28)*side,99,.651,.61,light);
        continue;
      }
      m.box(0,6.18,z+w*side,100,.23,.644,0x253b48);
      m.box(0,7.847,z+w*side,100,.245,.664,0xc4c7b8);
      for(let j=-45;j<49;j+=15){
        m.beam([j,6.26,z+(w+.228)*side],[j+7.5,7.71,z+(w+.228)*side],.116,orange);
        m.beam([j+7.5,7.71,z+(w+.228)*side],[j+15,6.26,z+(w+.228)*side],.116,orange);
      }
      for(const x of [-24,0,24]){
        m.setOrigin(x,8,z+(w-.294)*side);saltBeacon(m,side);
        (m.lamps??=[]).push([...m.pos(0,8.1,-side*1.93),19]);
        m.setOrigin(0,0,0);
      }
      m.box(0,8.24,z+(w-.28)*side,99,.51,.61,light);
      m.box(0,8.89,z+(w-.31)*side,99,.13,.12,steel,true);
      for(let i=-48;i<=48;i+=6)m.box(i,8.5,z+(w-.31)*side,.2,1,.24,steel);
    }
    for(const s of [-1,1]){
      const x=s*35,z=side*39.25;
      m.box(x,23,z,3.4,49,1.45,orange);
      if(!far)for(const k of [-1,1]){
        m.box(x+k*1.615,25,z,.235,44,1.794,0x9d4126);
        m.box(x+k*1.719,25,z,.092,44,.57,0xea8951);
      }
      if(!far)for(let j=0;j<5;j++)m.box(x,10.5+j*6.312,z,3.67,.33,1.684,0x6d3c2e);
      m.box(x,43,z,3.5,3.6,1.55,light);
      m.box(x,47.8,z,.86,.87,.84,0xffb745);
      for(let i=0;i<6;i++){
        m.beam([x,47-i*2.7,z],[s*(4+i*5),8,z],.16,light);
        const end=s*(98-i*10),y=map.height(end,z);
        m.beam([x,47-i*2.7,z],[end,y+.36,z],.19,light);
        if(i<5&&!far)m.box(end,y+.16,z,1.19,1.26,.99,steel);
      }
    }
  }
  for(const x of [-35,35]){
    m.box(x,40,0,3,2.2,79,orange,true);
    m.box(x,39.02,0,3.42,.36,79.344,0x953e28,true);
    m.box(x,41.12,0,3.43,.216,79.344,0xf3ae73,true);
    if(!far)for(let j=-6;j<=6;j++){
      m.box(x,40,j*5.708,3.24,2.066,.197,0x9c3c25,true);
      if(j%2===0)m.box(x,38.88,j*5.708,.719,.276,1.464,0xffdd8b,true);
    }
    for(const side of [-1,1]){
      m.beam([x,27,39*side],[x,39,27*side],.71,orange);
      m.beam([x,9,39*side],[x,18,30*side],.55,orange);
      m.box(x,8.08,39.23*side,4.47,.44,1.42,steel);
    }
  }
  for(const s of [-1,1]){
    m.setOrigin(46*s,8,0,-s*Math.PI*.5);
    for(const side of [-1,1]){
      m.box(side*39.37,5.6,0,.41,11.26,.42,steel);
      m.box(side*39.37,.63,0,.58,1.23,.84,light);
      m.beam([side*39.37,6.74,0],[side*34,10.6,0],.23,steel);
    }
    m.box(0,10.47,0,79,.42,.59,steel,true);
    m.box(0,11.76,0,79,.21,.48,steel,true);
    if(!far)for(let j=-15;j<15;j++)m.beam([j*2.62,j%2?11.7:10.45,0],[(j+1)*2.62,j%2?10.45:11.7,0],.104,steel);
    if(!far)for(const lane of [-7,7]){
      m.box(lane,10.12,0,2.6,.32,.88,0x303c48);
      m.box(lane,9.91,0,2.38,.14,.75,0xffdc84);
      m.lamps.push([...m.pos(lane,9.76,0),23]);
    }
    m.box(0,9.94,0,8.51,3.44,.382,steel,true);
    coastFaceAt(m,s<0?22:21,8.41,3.31,.205,8.29);
    m.setOrigin(46*s,8,0,s*Math.PI*.5);coastFaceAt(m,23,8.41,3.31,.205,8.29);
  }
  m.setOrigin(0,0,0);
}

export function saltTiles(map){
  if(map.desert)return mirageTiles(map,SaltMesh);
  if(map.trench)return ashTiles(map,SaltMesh);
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
  coastLanes(map,tiles,SaltMesh);
  saltLampposts(map,tiles,SaltMesh);
  const bridge=new SaltMesh();saltBridge(bridge,map);
  for(const t of tiles){
    t.y=map.height(t.x,t.z);t.index=tiles.indexOf(t);t.version=map.tileVersions[t.index];
    t.make=(fine,blocks=t.blocks,trees=t.trees,step=fine?1:2)=>{
      const m=new SaltMesh();
      for(const b of blocks){
        if(b.parts)saltRemains(m,map,b,fine);else saltBlock(m,b,fine);
      }
      for(let i=0;i<trees.length;i+=step){
        const {x,z,h,tone}=trees[i],r=h*(.14+tone*.09);
        m.setOrigin(x,map.height(x,z),z);
        saltGrove(m,x,z,h,r,tone,fine);
      }
      return m.pack();
    };
    t.quay=()=>saltQuays(t,SaltMesh);
    t.understory=()=>saltVerge(map,t,SaltMesh);
    t.coarse=t.make(false);
  }
  const distant=new SaltMesh();
  saltBridge(distant,map,true);
  return {tiles,bridge:{...bridge.pack(),distant:distant.pack(),sea:saltOffshore(SaltMesh)}};
}


// Procedural fenders, lights, split windows and wheel hubs distinguish each
// vehicle in third person. The medical livery uses a mint-coloured plus.
function saltVector(m,c,detail,t,close,coat){
  const green=coat!==FRONT_LIVERIES.stock?coat.base:c.model==='atlas'?0xb09968:c.team?0xaf573a:0x375856,trim=c.team?0xff784d:0x60c8c8;
  if(!c.studio&&!m.softContact)m.box(0,.038,0,5.94,.026,3.471,0x353938);
  if(detail){
    saltShell(m,[0,.51,5.433,2.581,.48],[-.134,1.201,5.924,2.827,.26],0x243b42);
    saltShell(m,[-.134,1.185,5.924,2.827,.26],[-.159,1.68,5.086,2.592,.33],green);
    for(let i=0;i<7;i++)m.box(-2.436+i*.122,1.704,0,.068,.082,1.452,0x243236);
  }else m.box(0,1.05,0,5.6,1.2,2.69,green,true);
  for(const s of [-1,1]){
    if(!detail)m.box(0,.698,s*1.35,5.65,1.185,.67,0x202931,true);
    m.box(0,1.36,s*1.38,5.95,.44,.94,coat===FRONT_LIVERIES.stock?0x516166:coat.low,true);
    m.box(-2.95,1.31,s*1.13,.12,.21,.43,0xff6441);
    m.box(2.99,1.42,s*1.32,.07,.17,.55,0xffebb3);
    if(detail){
      m.box(0,1.46,s*1.852,5.69,.082,.08,trim);
      m.box(2.969,1.395,s*1.34,.174,.256,.711,0x263332);
      m.box(3.084,1.434,s*1.34,.055,.093,.552,0xfff5d1);
      m.box(-2.967,1.322,s*1.351,.095,.171,.551,0x202a2c);
      m.box(-3.021,1.356,s*1.351,.058,.046,.433,0xff4931);
    }
  }
  if(detail){
    fleetTracks(m,c,close);
    if(c.model==='atlas')fleetAtlas(m,c,close,trim,coat);
    else if(close)saltLivery(m,c,6,3.8);
  }
  const grade=m.grade,roll=m.roll,turn=(c.turret??c.yaw)-c.yaw;
  m.setOrigin(c.x,c.y,c.z,c.yaw+turn,grade*Math.cos(turn)+roll*Math.sin(turn),roll*Math.cos(turn)-grade*Math.sin(turn));
  fleetCrown(m,c,detail,close,trim,green,coat);
  m.setOrigin(c.x,c.y,c.z,c.yaw,grade,roll);
  const charge=Math.max(0,1-(c.arcAt-t)/3.4);
  if(detail)for(let i=-3;i<=3;i++)m.box(-2.86,1.27,i*.25,.08,.19,.18,(i+4)/7<=charge?trim:0x263944);
}
// A pair of clipped rectangles makes a bevelled shell or a sloped cabin.
// Reflections are two-tone even when running without programmable shading.
function saltShell(m,base,roof,color,glass=false){
  const ring=([x,y,l,d,r])=>{
    const a=x-l*.5,b=x+l*.5,z=d*.5;
    return [m.pos(a+r,y,-z),m.pos(b-r,y,-z),m.pos(b,y,-z+r),m.pos(b,y,z-r),
      m.pos(b-r,y,z),m.pos(a+r,y,z),m.pos(a,y,z-r),m.pos(a,y,-z+r)];
  };
  const a=ring(base),b=ring(roof);
  let old=b[7],p=a[7];
  const top=m.pos(roof[0],roof[1],0);
  for(let i=0;i<8;i++){
    const shade=.83+.23*Math.sin((i-3)*Math.PI*.25+Math.atan2(m.sin,m.cos)+.6);
    if(glass){
      const mid=(l,h)=>[l[0]*.4+h[0]*.6,l[1]*.4+h[1]*.6,l[2]*.4+h[2]*.6];
      const q=mid(p,old),r=mid(a[i],b[i]);
      const lerp=(u,v,t)=>[u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1]),u[2]+t*(v[2]-u[2])];
      const l=lerp(p,old,.23),k=lerp(a[i],b[i],.28);
      const l2=lerp(p,old,.79),k2=lerp(a[i],b[i],.95);
      m.quad(p,a[i],k,l,0x17222b,shade);
      m.quad(l,k,r,q,0x264256,shade);
      m.quad(q,r,k2,l2,color,shade);
      m.quad(l2,k2,b[i],old,0x89adbb,shade);
    }else m.quad(p,a[i],b[i],old,color,shade);
    m.tri(top,old,b[i],color,1.1);p=a[i];old=b[i];
  }
}

function frontMountArt(m,c,t,detail){
  if(c.type==='medic')return;
  const tank=c.type==='vector',light=c.type==='scout';
  const yaw=c.turret??c.yaw,tilt=Math.tan(c.tilt||0);
  const h=tank?2.51:light?2.42:3.24;
  const age=t-(c.flash??-10),kick=Math.max(0,1-age/(tank?.44:.1))**2;
  const paint=c.team?0xca684c:0x4d8680,metal=0x293037,edge=0x596463;
  const end=(tank?5.53:light?1.7:2.31)-kick*(tank?.55:.11);
  m.setOrigin(c.x,c.y,c.z,yaw);
  if(!tank){
    m.cone(-.15,c.h,0,.68,.47,.22,metal,8);
    m.box(-.16,h-.32,0,.37,.48,.38,paint,true);
    m.box(-.2,h,0,1.14,.34,.36,metal,true);
    if(detail){
      for(const s of [-1,1]){
        m.box(-.51,h-.03,s*.217,.37,.29,.061,edge,true);
        m.box(-.32,h+.14,s*.18,.84,.061,.064,paint);
        m.box(.22,h-.04,s*.43,.096,.74,.56,paint,true);
        m.box(.216,h+.28,s*.43,.11,.064,.56,metal,true);
      }
      m.box(-.24,h-.26,-.34,.49,.54,.42,0x776a50,true);
    }
  }
  m.setOrigin(c.x,c.y+h,c.z,yaw,tilt);
  const r=tank?.276:light?.091:.128;
  if(tank&&detail){
    const n=c.studio?16:10;
    fleetTube(m,0,0,0,end,r*.619,r*.457,metal,n,0x0e1418);
    fleetTube(m,.165,0,0,1.723,r*1.211,r*.963,paint,n,0x293539);
    fleetTube(m,1.846,0,0,.36,r*1.01,r*.69,edge,n,metal);
    fleetTube(m,2.411,0,0,.151,r*.68,r*.671,paint,n,metal);
    fleetTube(m,end-.532,0,0,.522,r*.681,r*.637,edge,n,0x18232b);
    fleetTube(m,end-.124,0,0,.14,r*.692,r*.68,metal,n,0x0e141c);
  }else if(!tank&&detail){
    fleetTube(m,0,0,0,end,r*.59,r*.43,metal,8,0x101c1e);
    m.box(end*.22,0,0,end*.45,r*1.65,r*1.62,edge,true);
    for(let i=0;i<6;i++)m.box(end*(.22+i*.044),0,0,.051,r*1.86,r*1.84,i===1?paint:metal,true);
    m.box(end-.213,0,0,.34,r*1.37,r*1.4,edge,true);
    m.box(end-.031,0,0,.073,r*1.49,r*1.49,0x202528,true);
    m.box(-.137,.25,0,.277,.16,.172,metal,true);
  }else m.box(end*.5,0,0,end,r,r,metal,true);
  if(kick>.47&&!c.studio){
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,R=tank?.82:.29;
      m.beam([end,0,0],[end+R*(1.4+(j%2)),Math.cos(a)*R,Math.sin(a)*R],R*.3,j%2?0xffb544:0xffefbe);
    }
  }
  m.setOrigin(c.x,c.y,c.z,c.yaw);
}
export function saltRide(m,c,detail,t,map,close=detail,finish=0,scheme='stock'){
  const livery=frontLivery(scheme);
  const carrier=c.type==='carrier',aid=c.type==='medic',bug=!carrier&&!aid;
  const orca=c.model==='orca',dart=c.model==='dart',haven=c.model==='haven';
  const paint=c.team?0xf4844f:0x55bfbe,body=livery!==FRONT_LIVERIES.stock?livery.base:orca?0xb99d77:dart?0x4b635d:haven?0xb5bba1:aid?0xe6e8d9:carrier?0x566468:0xcf8839;
  const black=0x18232d,rim=0x849398,glass=0x557889;
  const w=orca?5.78:carrier?5.46:aid?4.95:3.98,d=carrier?2.61:aid?2.34:2.03;
  const z=d*.5,h=c.h;
  const dx=Math.cos(c.yaw),dz=Math.sin(c.yaw);
  const rise=(x,z)=>(map.height(c.x+x,c.z+z)-map.height(c.x-x,c.z-z))*.25;
  const incline=s=>Math.max(-.24,Math.min(.24,s));
  const lean=c.type==='vector'||!c.steer?0:.033*c.steer*Math.min(1,Math.abs(c.speed)/24);
  m.setOrigin(c.x,c.y,c.z,c.yaw,incline(rise(2*dx,2*dz)),incline(rise(-2*dz,2*dx))+lean);
  const coat=finish&&close&&detail&&m.paintRuns&&!m.software;
  if(coat)m.layerStart=m.count;
  if(finish&&close&&detail)coachFinish(m,c,finish,livery);
  if(detail&&!c.fixed&&(finish||livery!==FRONT_LIVERIES.stock))frontCoachTrim(m,c,livery,w,d,finish>1);
  if(c.fixed||c.type==='vector'){
    if(c.fixed)fleetBattery(m,c,detail,close,t,livery,finish);else saltVector(m,c,detail,t,close,livery);
    frontMountArt(m,c,t,detail);
    if(coat)coachPaint(m,true);
    return;
  }
  // An octagonal contact patch follows the grade without hiding the tyres.
  const x=w*.51,v=z+.18;
  if(!c.studio&&!m.softContact)m.quad(m.pos(-x,.026,-v*.73),m.pos(x,.026,-v*.73),m.pos(x,.026,v*.73),m.pos(-x,.026,v*.73),0x363b39);
  if(!c.studio&&!m.softContact)for(const s of [-1,1])m.quad(m.pos(-x,.026,-v*.73*s),m.pos(x,.026,-v*.73*s),m.pos(x-.32,.026,-v*s),m.pos(.32-x,.026,-v*s),0x434848);
  m.box(0,.557,0,w-.18,.33,d*.91,black,true);
  if(!detail){
    m.box(0,1,0,w-.16,.64,d,body);
    m.box(-.22,1.53,0,w*.59,.61,d*.846,glass);
    m.box(-.26,h-.1,0,w*.65,.2,d*.94,body);
    if(!bug)m.box(-.66,1.77,0,w*.687,h-1.42,d*.91,body);
    for(const s of [-1,1]){
      m.box(0,1.14,z*s,w*.94,.117,.08,paint);
      const r=bug?.463:.538;
      for(const wx of orca?[-2.11,-.766,.766,2.11]:carrier?[-1.8,0,1.8]:[-w*.336,w*.336])fleetWheel(m,wx,z*s+s*.12,r,0,s,false);
    }
    frontMountArt(m,c,t,detail);return;
  }
  saltShell(m,[0,.65,w-.38,d-.18,.23],[0,.94,w,d,.17],black);
  saltShell(m,[0,.91,w,d,.17],[-.05,1.26,w-.19,d-.11,.21],body);
  if(bug){
    saltShell(m,[-.19,1.23,2.78,1.819,.136],[-.235,1.79,1.898,1.685,.09],glass,true);
    saltShell(m,[-.239,1.758,2.076,1.803,.09],[-.278,1.867,1.93,1.756,.095],body);
    m.box(-.235,1.875,0,1.726,.048,1.49,0x36444c);
    for(const i of [-1,1])m.box(-.237,1.91,i*.638,1.78,.071,.071,rim);
    for(let i=-2;i<=2;i++)m.box(i*.355-.263,1.923,0,.072,.072,1.412,black);
    m.box(.621,1.93,0,.217,.182,1.5,black);
    for(let i=-3;i<=3;i++)m.box(.736,1.934,i*.196,.033,.115,.152,0xfff4cb);
    m.box(-1.56,1.395,0,.56,.25,1.42,0x374851);
    m.box(-1.628,1.525,0,.536,.04,1.32,black);
    for(const i of [-1,1])m.box(-1.649,1.536,i*.466,.56,.049,.078,0xf4b04e);
    saltTyre(m,-2.188,1.154,.025,.43,0,1,true);
    m.box(-2.226,1.163,.025,.057,.097,.099,rim);
  }else{
    const f=w*.5;
    saltShell(m,[-.739,1.226,w*.693,d-.104,.132],[-.739,h-.147,w*.693-.044,d-.235,.15],body);
    saltShell(m,[-.739,h-.156,w*.693,d-.157,.099],[-.739,h,w*.693-.226,d-.294,.115],livery===FRONT_LIVERIES.stock?0xb1bab6:livery.base);
    saltShell(m,[f-1.105,1.224,1.75,d*.886,.156],[f-1.278,2.17,1.27,d*.795,.121],glass,true);
    m.box(f-1.289,2.202,0,1.387,.14,d*.849,body);
    m.box(-f+.022,1.773,0,.133,1.438,d*.819,black);
    for(const s of [-1,1]){
      m.box(-f-.06,1.739,s*z*.396,.081,1.334,d*.373,body);
      m.box(-f-.109,1.983,s*z*.394,.04,.47,d*.261,0x263b46);
      m.box(-f-.147,1.53,s*.143,.063,.226,.053,black);
      for(const i of [-1,1])m.box(-f-.111,1.69+i*.522,s*z*.726,.064,.135,.063,rim);
    }
    if(aid){
      m.box(-.68,h+.02,0,1.34,.05,.41,0x1fb89e);
      m.box(-.68,h+.025,0,.41,.06,1.44,0x1fb89e);
      for(const sz of [-1,1])m.box(.78,h+.1,sz*.56,.26,.16,.63,Math.sin(t*11)*sz>0?0x8cfff7:0x297aaa);
    }else{
      m.box(.74,h+.045,0,.23,.082,1.05,paint);
    }
  }
  for(const s of [-1,1]){
    const edge=s*z;
    m.box(0,1.104,edge*.984,w-.51,.105,.047,paint);
    m.box(-w*.51,.888,edge*.735,.094,.232,.444,black);
    m.box(-w*.526,.922,edge*.73,.07,.072,.36,c.speed<0?0xffebb7:0xff4133);
    m.box(-w*.527,.832,edge*.792,.07,.042,.192,0xffaa34);
    m.box(w*.485,1.061,edge*.681,.11,.169,.469,black);
    m.box(w*.501,1.084,edge*.675,.086,.084,.365,0xfff2ce);
    m.box(0,.669,edge,w*.416,.092,.224,rim);
    m.box(w*.379,1.287,edge*.486,.546,.061,.253,black);
    const front=bug?.818:w*.5-1.107;
    m.beam([front,1.345,edge*.73],[front,1.424,edge*1.104],.045,black);
    m.box(front,1.469,edge*1.096,.129,.185,.229,black);
    m.box(front-.067,1.47,edge*1.096,.018,.124,.172,0x90aeb6);
    if(bug){
      m.beam([1.221,1.236,edge*.807],[.679,1.814,edge*.769],.07,black);
      m.beam([-1.672,1.207,edge*.836],[-1.153,1.817,edge*.772],.079,black);
      m.beam([-1.936,1.216,edge*.765],[-1.146,1.826,-edge*.752],.052,rim);
      m.beam([-.779,1.244,edge*.89],[.494,1.759,edge*.855],.053,black);
      m.box(-.527,1.502,edge*.884,.098,.564,.121,black);
      m.box(-.271,1.213,edge*.948,.211,.038,.054,black);
    }else{
      if(carrier)fleetFlanks(m,s,z,paint,close,livery);
      else for(let j=1;j<=2;j++){
        const side=edge*.947;
        m.box(-.728+j*.579,1.963,side,.478,.53,.072,black);
        m.box(-.728+j*.579,1.977,side*1.038,.372,.429,.028,glass);
      }
      if(aid){
        m.box(-1.381,1.789,edge*.999,1.226,1.053,.052,body);
        m.box(-1.381,1.789,edge*1.031,.82,.24,.045,0x159888);
        m.box(-1.381,1.789,edge*1.035,.24,.82,.045,0x159888);
      }
    }
    const radius=bug?.463:.538;
    for(const wx of orca?[-2.11,-.766,.766,2.11]:carrier?[-1.8,0,1.8]:[-w*.336,w*.336]){
      const travel=close&&!c.studio?incline(map.height(c.x+wx*dx-edge*dz,c.z+wx*dz+edge*dx)-c.y-wx*m.grade-edge*m.roll):0;
      const steer=wx>0?(c.steer||0)*(wx<1?.17:bug?.48:.34):0;
      const grade=m.grade,roll=m.roll,pivot=edge+s*.151;
      if(steer){
        const [px,py,pz]=m.pos(wx,0,pivot);
        const co=Math.cos(steer),si=Math.sin(steer);
        m.setOrigin(px,py,pz,c.yaw+steer,grade*co+roll*si,roll*co-grade*si);
      }
      const xT=steer?0:wx,zT=steer?0:pivot;
      if(carrier&&(wx===0||orca&&Math.abs(wx)<1))fleetWheel(m,xT,zT,radius,-(c.odometer||0)/radius,s,true);
      else saltTyre(m,xT,radius+Math.max(-.12,Math.min(.072,travel)),zT,radius,-(c.odometer||0)/radius,s,false,!close);
      if(steer)m.setOrigin(c.x,c.y,c.z,c.yaw,grade,roll);
      m.box(wx,radius*2+.086,edge,1.156,.137,.439,black,true);
      m.box(wx,radius*2+.162,edge,1.111,.066,.438,body);
    }
  }
  for(const s of [-1,1]){
    if(orca){
      m.box(-.551,1.665,s*(z+.083),3.426,.276,.157,livery===FRONT_LIVERIES.stock?0x8f7d62:livery.low,true);
      m.box(-.551,1.683,s*(z+.171),3.312,.092,.025,paint);
    }else if(dart){
      m.box(-.369,1.192,s*z,2.223,.297,.171,livery===FRONT_LIVERIES.stock?0x60736b:livery.low,true);
      m.box(-.335,1.234,s*(z+.087),1.961,.076,.05,paint);
      for(let j=0;j<4;j++)m.box(-.638+j*.306,1.978,s*.603,.251,.22,.375,j%2?0x454e43:0x57695c,true);
      m.beam([-1.482,1.348,s*.677],[-1.886,2.739,s*.828],.019,black);
    }else if(haven){
      m.box(-.803,h+.153,s*.762,2.057,.354,.581,livery===FRONT_LIVERIES.stock?0x536158:livery.low,true);
      m.box(-.876,h+.346,s*.758,1.136,.051,.421,livery===FRONT_LIVERIES.stock?0xc7cdad:livery.base);
      for(let i=-1;i<=1;i++)m.box(-.803+i*.611,h+.164,s*.765,.087,.416,.642,0x404d4d);
      m.box(-.7,1.26,s*(z+.12),2.78,.122,.106,0xe8863b);
    }
  }
  fleetScreen(m,c,w,d,bug,close);
  if(close){saltCoachwork(m,c,w,d);saltLivery(m,c,w,d);}
  m.box(-w*.507,.594,0,.225,.192,d+.083,black);
  m.box(w*.506,.663,0,.184,.167,d,black);
  m.box(w*.506,.982,0,.076,.309,.846,black);
  for(const i of [-1,0,1])m.box(w*.519,1+i*.073,0,.042,.025,.761,rim);
  m.box(-w*.532,.731,-.567,.047,.116,.262,0xffddb4);
  // Travel bends the flexible aerial. Use interpolated wheel travel so
  // it freezes at rest and never jumps between simulation ticks.
  const mast=-w*.31,root=z*.71,travel=c.odometer||0;
  const wind=close?Math.max(-1,Math.min(1,(c.speed||0)/24)):0;
  const bend=wind*(.154+.034*Math.sin(travel*1.31));
  const sway=wind*(.034*Math.sin(travel*.82)+.084*(c.steer||0));
  if(wind){
    const joint=[mast-.22*bend,h+.345,root+.22*sway];
    m.beam([mast,h-.055,root],joint,.023,black);
    m.beam(joint,[mast-bend,h+.739,root+sway],.018,black);
  }else m.box(mast,h+.343,root,.023,.796,.023,black);
  m.box(mast-bend,h+.739,root+sway,.047,.082,.047,paint);
  frontMountArt(m,c,t,true);
  if(coat)coachPaint(m,true);
}

// Sort the visible subset by distance once. Upgrading the first few silhouettes
// keeps work bounded at a crowded flag, even when the nearest actors have high IDs.
function saltPriority(a,b){return a.priority-b.priority||a.item.id-b.item.id;}
function saltQueue(q,pool,item,d,own=false){
  const row=pool[q.length]??={};
  row.item=item;row.d=d;row.priority=own?-1:d;q.push(row);
}
export function saltMoving(game,cam,software=false,m=new SaltStream(),cast=null,sight=null,detail='high'){
  m.count=0;m.paintCount=0;m.eye=software||sight?cam:null;
  m.layerStart=-1;m.software=software;
  if(!software)m.paintRuns??=[];
  m.setOrigin(0,0,0);
  const t=game.time,dist=b=>{const x=b.x-cam.x,z=b.z-cam.z;return Math.sqrt(x*x+z*z);};
  const co=Math.cos(cam.yaw),si=Math.sin(cam.yaw);
  const slope=Math.tan(cam.fov*.5)*(cam.aspect||1.9)+Math.abs(cam.pitch)*.7;
  const visible=(b,r=6)=>{
    const x=b.x-cam.x,z=b.z-cam.z,d=co*x+si*z;
    return d>=-r&&Math.abs(z*co-x*si)<Math.max(0,d)*slope+r*(1+slope);
  };
  if(game.map.rules.water)saltTraffic(m,t,cam,software,visible);
  for(const b of (game.map.rotors??=game.map.blocks.filter(b=>b.type==='turbine'))){
    if(b.type!=='turbine'||b.parts||!visible(b,36)||dist(b)>1410)continue;
    m.setOrigin(b.x+2.76,b.y+b.h,b.z);
    saltRotor(m,t,b,dist(b)<(software?148:detail==='ultra'?408:detail==='low'?140:278));
  }
  const swatch=v=>v===0?0x3ee6e2:v===1?0xff7341:0xffdd95;
  for(const z of game.zones){
    if(!visible(z,game.map.rules.radius+2))continue;
    const active=game.surge?.id===z.id;
    const tone=swatch(z.owner),range=dist(z),clock=game.animationTime??t;
    const simple=software||detail==='low';
    frontMast(m,game.map,z,clock,range,tone,active,simple);
    frontSurvey(m,game.map,z,clock,range,tone,active,simple);
  }
  const hit={x:0,y:0,z:0,w:.88,h:1.24,d:.88};
  const pool=m.ranks??=[],nearby=m.sorted??=[];
  const low=detail==='low',ultra=detail==='ultra'&&!software;
  nearby.length=0;
  const fineActors=software?(low?2:4):low?5:ultra?20:11;
  const midActors=software?(low?12:18):low?26:ultra?64:42;
  for(const a of game.actors){
    if(!a.alive||a.car||a===game.player&&!cam.overview||cast?.has(a.id))continue;
    hit.x=a.x;hit.z=a.z;hit.y=a.y+a.jump+1;
    if(sight?sight.check(hit)<0:!visible(a,3))continue;
    const d=dist(a);
    if(d>(software?495:680)||d<.61)continue;
    saltQueue(nearby,pool,a,d);
  }
  nearby.sort(saltPriority);
  for(let i=0;i<nearby.length;i++){
    const {item:a,d}=nearby[i];
    if(i<midActors&&d<(software?52:112)||a.launcher&&d<115){
      saltOperator(m,a,i<fineActors&&d<(software?25:51),!low&&i<(software?3:ultra?12:6)&&d<(software?17:37));
    }else saltFar(m,a);
  }
  nearby.length=0;
  for(const c of game.cars){
    if(c.hp<=0||!visible(c))continue;
    const d=dist(c);
    if(d>(software?730:1020)||!cam.overview&&d<=c.r+.22)continue;
    saltQueue(nearby,pool,c,d,c===game.player.car);
  }
  const fineRides=software?(low?1:2):low?3:ultra?9:5;
  const midRides=software?(low?4:7):low?9:ultra?23:14;
  nearby.sort(saltPriority);
  for(let i=0;i<nearby.length;i++){
    const {item:c,d:near}=nearby[i],own=c===game.player.car;
    const coat=low?0:own?2:software?0:i<(ultra?4:2)&&near<(ultra?30:20)?(near<12?2:1):0;
    saltRide(m,c,own||i<midRides&&near<(software?32:98),t,game.map,own||i<fineRides&&near<(software?10:38),coat,own?m.livery:'stock');
    if(c.hp<c.max*.34&&near<135){
      for(let j=0;j<4;j++){
        const k=(t*.96+j*.25)%1;
        m.cone(-1.7+.55*k,c.h*.65+k*3,Math.sin(t+j)*.25,.28+.42*k,.16+.35*k,.81,0x5a5651,5);
      }
    }
  }
  m.bodyCount=m.count;
  for(const list of [game.boxes,game.depots])for(const b of list){
    if(!visible(b,3))continue;
    const d=dist(b);if(d>240||d<1.44)continue;
    const depot=b.owner===undefined;
    const color=depot?swatch(b.id===-1?b.team:game.zones[b.id].owner):0x4fe695;
    m.setOrigin(b.x,b.y,b.z);
    saltCases(m,depot,color,d<(software?19:44),t);
  }
  for(const b of game.mines)if(visible(b,1)&&dist(b)<85){
    m.setOrigin(b.x,b.y+.016,b.z);
    frontGadget(m,'mine',b.team,t<b.ready,dist(b)<22);
  }
  for(const b of game.chargesOnMap||[])if(visible(b,2)&&dist(b)<132){
    m.setOrigin(b.x,b.y+.015,b.z);
    frontGadget(m,b.kind,b.team,Math.sin(t*12)>0,dist(b)<28);
  }
  const now=game.animationTime??t;
  for(const f of game.shells||[]){
    m.setOrigin(f.x,f.y,f.z,f.yaw,f.slope);
    const trail=Math.min(4.4,f.travel??4.4);
    if(trail>.4)m.beam([-.4,0,0],[-trail,0,0],.054,0xffac48);
    m.box(0,0,0,.82,.2,.2,0xffefb8,true);
  }
  m.setOrigin(0,0,0);
  for(const orb of game.orbs)saltOrb(m,orb,now);
  for(const q of game.bolts){
    const length=Math.min(q.travel,4.6);
    const point=d=>[q.x-q.dx*d,q.y-q.dy*d,q.z-q.dz*d];
    const end=point(0);
    m.setOrigin(0,0,0);
    if(length>.01){
      m.beam(point(length),end,.074,0x47c6fc);
      m.beam(point(Math.min(length,.83)),end,.121,0xcefffd);
    }
    m.setOrigin(...end);m.cone(0,-.12,0,.11,.17,.12,0x77e8ff,8);
    m.cone(0,0,0,.17,.07,.13,0xd2ffff,8);
  }
  m.setOrigin(0,0,0);
  for(const f of game.fx){
    const age=now-f.start;
    if(age<0||age>=f.life)continue;
    const k=age/f.life;
    if(f.type==='line'){
      frontStreak(m,f,now,software||low);
    }else if(f.type==='fall'){
      if(visible(f,25)&&dist(f)<335)saltFall(m,f,age,!software&&dist(f)<117);
      m.setOrigin(0,0,0);
    }else if(f.type==='wreck'||f.type==='burst'||f.type==='pulse'||f.type==='arc'||f.type==='ion'){
      if(f.type==='arc'||visible(f,18)&&dist(f)<510)saltBurst(m,f,age,dist(f)<119,software||low);
      m.setOrigin(0,0,0);
    }else if(visible(f,4)&&dist(f)<160&&(f.type==='hit'||f.type==='dust')){
      const size=f.type==='hit'?.66:1.05;
      m.setOrigin(f.x,f.y,f.z,now*3);
      const spark=f.type==='hit',hot=spark&&!low&&!software&&m.effects!=='calm'&&dist(f)<80;
      const pieces=software||low?4:hot?11:8;
      for(let i=0;i<pieces;i++){
        const x=Math.cos(i*7.3)*k*size,z=Math.sin(i*7.3)*k*size;
        const r=(1-k)*size*(spark?.155:.32);
        const y=(1+i%3)*size*k*(spark?1-.66*k:1);
        if(hot&&i%3){
          m.beam([x*.54,y*.62,z*.54],[x*1.65,y,z*1.65],r*.19,k<.32?0xffef9b:0xff9738);
        }else m.box(x,y,z,r,r*1.23,r,spark?k<.47?0xffc862:0x605c56:0xc3ad88);
      }
      m.setOrigin(0,0,0);
    }
  }
  return m.pack();
}
