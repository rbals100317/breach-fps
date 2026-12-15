import {Saltwind,saltRandom} from './saltwind.js';
import {saltTileIndex} from './front-structures.js';

// ASHFALL 1917. All dimensions below are in BREACH world coordinates.
// Shared bounds let the radar, structure revisions and flow fields operate
// identically on both fronts. There is no sea or bridge in this valley.
export const ASH={
  id:'ashfall',title:'ASHFALL',name:'애시폴',x:800,z:600,grid:2,trace:1.5,radius:34,bridges:[],
  bases:[{x:-672,z:0,name:'서부 본부',code:'HQ'},{x:672,z:0,name:'동부 본부',code:'HQ'}],
  zones:[
    [-472,0,'구역사','철길과 대합실을 지나는 서부 보급로'],
    [-216,-184,'북쪽 참호','나무 발판을 따라 종탑 폐허로 이어지는 참호'],
    [-216,184,'야전 병원','붉은 지붕과 방풍림 옆의 남부 교차로'],
    [0,0,'무인지대'],[216,-184,'종탑 폐허'],[216,184,'잿빛 과수원'],[472,0,'제분소']
  ].map(([x,z,name,hint],id)=>({id,x,z,name,hint,code:'ABCDEFG'[id]}))
};
const ashClamp=v=>Math.max(0,Math.min(1,v));
function ashCurve(t){t=ashClamp(t);return t*t*(3-2*t);}
function ashSeg(x,z,u,v,width=0){
  const dx=u-x,dz=v-z;
  return {x,z,u,v,width,dx,dz,k:1/(dx*dx+dz*dz)};
}
function ashGap(r,x,z){
  const t=ashClamp(((x-r.x)*r.dx+(z-r.z)*r.dz)*r.k);
  return Math.hypot(x-r.x-t*r.dx,z-r.z-t*r.dz);
}
export class Ashfall extends Saltwind{
  constructor(){
    super(ASH);this.trench=true;
    const rand=saltRandom(191712),{zones,bases}=ASH;
    const road=(...a)=>this.roads.push(ashSeg(...a));
    road(-800,0,800,0,14);
    for(const s of [-1,1]){
      road(-728,s*184,728,s*184,12);
      road(s*344,-462,s*344,462,11);
      for(const t of [-1,1]){
        road(472*s,0,344*s,184*t,13);
        road(672*s,0,560*s,184*t,12);
        road(344*s,358*t,84*s,358*t,10);
      }
    }
    // Continuous zigzags, communication trenches, and forward saps.
    // Cut widths are blended at junctions. The continuous road mask
    // raises the floor to form driveable causeways across the trenches.
    const sections=this.cuts=[];
    const cut=(x,z,u,v)=>sections.push(ashSeg(x,z,u,v));
    for(const s of [-1,1]){
      for(const j of [0,1,2]){
        const base=[56,208,284][j],offset=[16,24,16][j];
        let old=(base+offset)*s;
        for(let i=0;i<12;i++){
          const z=-336+56*i,x=(base+(i%2?0:offset))*s;
          if(x!==old)cut(old,z,x,z);
          cut(x,z,x,z+56);old=x;
        }
      }
      for(const z of [-296,-168,-88,88,168,296]){
        const v=z+(z%88?16:-16);
        cut(64*s,z,136*s,z);cut(136*s,z,136*s,v);cut(136*s,v,292*s,v);
      }
      for(const z of [-240,-40,40,240])cut(0,z,70*s,z);
      // Connect both firing lines around the central flag.
      cut(24*s,-64,24*s,64);cut(24*s,-20,68*s,-20);cut(24*s,20,68*s,20);
    }
    for(const z of [-240,-40,40,240])cut(0,z-16,0,z+16);
    this.pits=[];
    for(let i=0;i<630;i++){
      const x=rand()*950-475,z=rand()*798-399,r=3.2+rand()*6.1;
      if(this.roadDistance(x,z)<r+1||this.cutDistance(x,z)<r+6||
        zones.some(b=>Math.hypot(x-b.x,z-b.z)<22))continue;
      this.pits.push({x,z,r,depth:.54+r*.106});
    }
    this.bakeGround();
    const reserve=[...zones,...bases];
    const place=(x,z,w,d,h,type,area=-1,style='',force=false)=>{
      if(Math.abs(x)+w/2>788||Math.abs(z)+d/2>589)return;
      const margin=Math.hypot(w,d)/2;
      if(!force&&(this.roadDistance(x,z)<margin+1||this.cutDistance(x,z)<7+margin||
          reserve.some(q=>Math.hypot(x-q.x,z-q.z)<margin+27)))return;
      if(this.near(x,z).some(q=>Math.abs(x-q.x)<(w+q.w)/2+1.5&&Math.abs(z-q.z)<(d+q.d)/2+1.5))return;
      const b={x,z,y:this.height(x,z),w,d,h,type,area,style,paint:Math.floor(rand()*5),index:this.blocks.length};
      this.blocks.push(b);
      for(let j=this.col(z-36-d/2,600);j<=this.col(z+36+d/2,600);j++)
        for(let i=this.col(x-36-w/2,800);i<=this.col(x+36+w/2,800);i++)
          if(i>=0&&i<52&&j>=0&&j<40)this.cells[i+52*j].push(b);
      return b;
    };
    // Distinct silhouettes mark each objective without overlapping the
    // motor pool, the three east-west roads or the central beacon.
    for(const [id,x,z,w,d,h,type,style] of [
      [0,-481,32,32,12,9,'hall','station'],[1,-176,-213,12,10,7,'hall','bunker'],
      [2,-175,216,24,11,8,'hall','medic'],[3,0,76,8,8,19,'silo','ruin'],
      [4,172,-220,10,10,28,'silo','chapel'],[5,172,216,16,11,10,'hall','farm'],
      [6,466,-36,11,11,21,'silo','mill']
    ]){
      const b=place(x,z,w,d,h,type,id,style,true);if(b)b.landmark=true;
    }
    for(const p of zones){
      for(const side of [-1,1]){
        for(const f of [-1,1]){
          const dir=p.x>0?1:-1;
          const dx=(f<0?34:13)*dir;
          place(p.x+dx,p.z+side*(f<0?13:p.id===3?18:14),6,1.9,1.26,'wall',p.id,'bags',true);
        }
      }
      for(let i=0;i<60;i++){
        const x=p.x+rand()*184-92,z=p.z+rand()*170-85,s=rand();
        if(s<.25&&p.id!==3)place(x,z,10+rand()*8,8+rand()*6,5+rand()*5,'hall',p.id,'farm');
        else if(s<.46)place(x,z,5.5,3.3,2.3,'cargo',p.id,'crib');
        else place(x,z,3+rand()*5,1.7,1.16+rand()*.6,'wall',p.id,'bags');
      }
    }
    for(let i=0;i<346;i++){
      const x=rand()*1490-745,z=rand()*1080-540,r=4+rand()*7;
      if(Math.abs(x)<150&&Math.abs(z)<344)continue;
      if(rand()<.23)place(x,z,15,10,7+rand()*4,'hall',-1,'farm');
      else place(x,z,r,r*.89,1.7+rand()*4,'rock');
    }
    // Low wrecked masonry on the disputed strip with gaps to either side.
    for(const s of [-1,1])for(const z of [-318,-269,-203,-146,-110,-68,69,114,148,209,268,316]){
      place(s*(12+rand()*19),z,5.1,2.1,1.13+rand()*1.25,'wall',3,'ruin');
    }
    for(let i=0;i<2560;i++){
      const x=rand()*1584-792,z=rand()*1184-592;
      const charred=Math.abs(x)<316&&Math.abs(z)<355;
      if(charred&&rand()<.56||this.blocked(x,z,1.6)||this.roadDistance(x,z)<2.6||
        this.cutDistance(x,z)<6||reserve.some(q=>Math.hypot(x-q.x,z-q.z)<21))continue;
      this.trees.push({x,z,h:charred?3+rand()*8:5+rand()*12,tone:rand(),charred});
    }
    this.originalCells=this.cells.slice();this.modified=new Set();
    this.tileVersions=new Uint32Array(192);this.revision=0;this.buildRoutes();
  }
  wet(){return false;}
  cutDistance(x,z){
    let d=Infinity;
    for(const r of this.cuts)d=Math.min(d,ashGap(r,x,z));
    return d;
  }
  bakeGround(){
    // An exact 2 m mesh near trenches/craters, 10 m triangles elsewhere.
    // Both the collision surface and render batches read these same samples.
    const W=801,H=601,N=W*H;
    const Ht=this.heights=new Float32Array(N),depth=this.excavation=new Float32Array(N);
    const fine=this.fineCells=new Uint8Array(160*120);
    const visit=(a,b,c,d,fn)=>{
      for(let j=Math.max(0,Math.floor((b+600)/2));j<=Math.min(600,(d+600)/2);j++)
        for(let i=Math.max(0,Math.floor((a+800)/2));i<=Math.min(800,(c+800)/2);i++)
          fn(i*2-800,j*2-600,i+j*W);
    };
    for(const r of this.cuts)visit(Math.min(r.x,r.u)-8,Math.min(r.z,r.v)-8,Math.max(r.x,r.u)+8,Math.max(r.z,r.v)+8,(x,z,k)=>{
      const d=ashGap(r,x,z);
      if(d>=7.9)return;
      const mix=ashCurve((this.roadDistance(x,z)-1)/6);
      const y=d<=2?2.42:d<4?2.42-(d-2)*1.39:d<6?-.36:.18*(d-8);
      const old=depth[k];
      if(y>0?y*mix>old:old<=0&&y*mix<old)depth[k]=y*mix;
    });
    for(const q of this.pits){
      const R=q.r*1.45;
      visit(q.x-R,q.z-R,q.x+R,q.z+R,(x,z,k)=>{
        const d=Math.hypot(x-q.x,z-q.z)/q.r;
        if(d>1.38)return;
        const y=q.depth*(1-ashCurve(d))-.34*Math.max(0,1-Math.abs(1-d)*2.7);
        if(Math.abs(depth[k])<Math.abs(y))depth[k]=y;
      });
    }
    // Linear interpolation inside each parent triangle keeps the edges of
    // different mesh resolutions coincident even at a distant tile seam.
    for(let z=-600;z<=600;z+=10)for(let x=-800;x<=800;x+=10){
      const u=Math.abs(x),v=Math.abs(z);
      const bank=ashCurve((v-276)/235),out=ashCurve((u-356)/350);
      const rise=4.5*Math.sin(u*.013+z*.014)+4*Math.cos(.026*z)+2.4*Math.sin(u*.022-z*.032);
      Ht[(x+800)/2+(z+600)/2*W]=18+bank*(29+rise*1.8)+out*(12+rise)+rise*.46+
          4*Math.cos(u*.018)*Math.sin(z*.017)+Math.max(0,v-476)*.31;
    }
    for(let j=0;j<=600;j++)for(let i=0;i<=800;i++){
      const k=i+j*W,a=i%5,b=j%5,o=k-a-W*b;
      const A=Ht[o],B=Ht[o+5]??A,C=Ht[o+5*W]??A,D=Ht[o+5*W+5]??A;
      Ht[k]=a+b<=5?A+(B-A)*a*.2+(C-A)*b*.2:D+(C-D)*(5-a)*.2+(B-D)*(5-b)*.2;
      if(depth[k]){
        const c=Math.floor(i/5)+Math.floor(j/5)*160;
        fine[c]=1;if(!a)fine[c-1]=1;if(!b)fine[c-160]=1;if(!a&&!b)fine[c-161]=1;
      }
    }
    for(let i=0;i<N;i++)Ht[i]-=depth[i];
  }
  baseHeight(x,z){
    const i=Math.max(0,Math.min(799.99999,(x+800)*.5)),j=Math.max(0,Math.min(599.99999,(z+600)*.5));
    const u=i|0,v=j|0,dx=i-u,dz=j-v,k=u+801*v,h=this.heights;
    if(dx+dz<=1)return h[k]+dx*(h[k+1]-h[k])+dz*(h[k+801]-h[k]);
    return h[k+802]+(1-dx)*(h[k+801]-h[k+802])+(1-dz)*(h[k+1]-h[k+802]);
  }
  // Avoid divergent coordinates for foot spawns and rendering. A tile only
  // needs its own small list of nearby trench runs when decorating the lip.
  splitRuns(){
    const all=Array.from({length:192},()=>[]);
    for(const r of this.cuts){
      const n=Math.round(Math.hypot(r.dx,r.dz)/4);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,x=r.x+r.dx*t,z=r.z+r.dz*t;
        const row={x,z,turn:Math.atan2(r.dz,r.dx),serial:i};
        if(this.roadDistance(x,z)>7)all[saltTileIndex(x,z)].push(row);
      }
    }
    return all;
  }
}
