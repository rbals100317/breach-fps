import {LEVELS,groundY,BOUNDS} from './maps.js';

// This game has a single walkable surface with height supplied by groundY.
// Decompose the free XZ space into convex cells. A portal is the actual common
// edge of two cells, including partial overlaps at T-junctions.
const EPS=1e-7;
const gap2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const area2=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const same2=(a,b)=>Math.abs(a.x-b.x)<EPS&&Math.abs(a.z-b.z)<EPS;
function clampXZ(p,b){
 return {x:Math.max(b.x0,Math.min(p.x,b.x1)),z:Math.max(b.z0,Math.min(p.z,b.z1))};
}

export function weightedPick(options,weight,rng){
 if(!options.length)return null;
 const w=options.map((o,i)=>Math.max(0,Number(weight(o,i))||0));
 const sum=w.reduce((s,n)=>s+n,0);
 if(sum<=0)return options[0];
 let roll=Math.min(1-Number.EPSILON,Math.max(0,rng()))*sum;
 for(let i=0;i<w.length;i++)if((roll-=w[i])<0)return options[i];
 return options.at(-1);
}

// Tighten each side of the viewing cone. A crossing commits the opposite side
// as a new apex, then replays portals after that corner. Positive area is left.
export function funnel(from,to,portals){
 const seq=[{left:from,right:from},...portals,{left:to,right:to}];
 let apex=from,left=from,right=from,li=0,ri=0;
 const path=[];
 const add=p=>{if(!path.length||!same2(path.at(-1),p))path.push({x:p.x,z:p.z});};
 for(let i=1;i<seq.length;i++){
  const l=seq[i].left,r=seq[i].right;
  if(area2(apex,right,r)>=-EPS){
   if(same2(apex,right)||area2(apex,left,r)<-EPS){
    right=r;ri=i;
   }else{
    add(left);apex=left;left=right=apex;ri=li;i=li;continue;
   }
  }
  if(area2(apex,left,l)<=EPS){
   if(same2(apex,left)||area2(apex,right,l)>EPS){
    left=l;li=i;
   }else{
    add(right);apex=right;left=right=apex;li=ri;i=ri;continue;
   }
  }
 }
 add(to);
 return path;
}

class Frontier {
 constructor(){this.items=[];}
 push(entry){
  const q=this.items;let i=q.length;q.push(entry);
  while(i>0){
   const p=(i-1)>>1;if(q[p].f<=entry.f)break;
   q[i]=q[p];i=p;
  }
  q[i]=entry;
 }
 pop(){
  const q=this.items,out=q[0],tail=q.pop();
  if(q.length){
   let i=0;
   while(i*2+1<q.length){
    let j=i*2+1;if(j+1<q.length&&q[j+1].f<q[j].f)j++;
    if(tail.f<=q[j].f)break;
    q[i]=q[j];i=j;
   }
   q[i]=tail;
  }
  return out;
 }
}
export class NavMesh {
 constructor(level=LEVELS.port,radius=.618){
  this.level=level;this.radius=radius;this.nodes=[];this.portals=[];
  this.stats={searches:0,expanded:0,plans:0,alternatives:0};
  const x0=-BOUNDS.x+radius,x1=BOUNDS.x-radius,z0=-BOUNDS.z+radius,z1=BOUNDS.z-radius;
  const walls=this.walls=level.solids.filter(o=>o.type!=='wall').map(o=>({
   x0:o.x-o.w/2-radius,x1:o.x+o.w/2+radius,z0:o.z-o.d/2-radius,z1:o.z+o.d/2+radius
  }));
  const cuts=[...new Set([x0,x1,...walls.flatMap(o=>[o.x0,o.x1]).filter(x=>x>x0&&x<x1)])].sort((a,b)=>a-b);
  let previous=new Map();
  for(let k=1;k<cuts.length;k++){
   const lo=cuts[k-1],hi=cuts[k],mid=(hi+lo)*.5;
   if(hi-lo<EPS)continue;
   const filled=walls.filter(o=>mid>o.x0&&mid<o.x1).sort((a,b)=>a.z0-b.z0);
   let cursor=z0;
   const next=new Map();
   const free=(start,end)=>{
    if(end-start<EPS)return;
    // Limit aspect ratios in long lanes, while keeping walls and alleyways exact.
    const bounds=[start,...[-43,-34,-25,-16,-8,0,8,16,25,34,43].filter(z=>z>start+1.1&&z<end-1.1),end];
    for(let i=1;i<bounds.length;i++){
     const a=bounds[i-1],b=bounds[i],key=a+'|'+b;
     let cell=previous.get(key);
     if(!cell||hi-cell.x0>10){
      cell={id:this.nodes.length,x0:lo,x1:hi,z0:a,z1:b,edges:[]};
      this.nodes.push(cell);
     }else cell.x1=hi;
     next.set(key,cell);
    }
   };
   for(const w of filled){free(cursor,Math.min(z1,w.z0));cursor=Math.max(cursor,w.z1);}
   free(cursor,z1);previous=next;
  }
  for(const a of this.nodes){
   a.x=(a.x0+a.x1)/2;a.z=(a.z0+a.z1)/2;a.y=groundY(level,a.x,a.z);
   a.vertices=[[a.x0,a.z0],[a.x1,a.z0],[a.x1,a.z1],[a.x0,a.z1]];
  }
  for(const a of this.nodes)for(let i=a.id+1;i<this.nodes.length;i++){
   const b=this.nodes[i];
   const xa=Math.max(a.x0,b.x0),xb=Math.min(a.x1,b.x1);
   const za=Math.max(a.z0,b.z0),zb=Math.min(a.z1,b.z1);
   if(xa>xb+EPS||za>zb+EPS||xb-xa+zb-za<EPS)continue;
   const p={x:xa,z:za},q={x:xb,z:zb},width=gap2(p,q);
   const [left,right]=area2(a,q,p)>0?[p,q]:[q,p];
   const id=this.portals.length;
   const cost=Math.hypot(b.x-a.x,b.z-a.z,b.y-a.y)+.13/(width+.3);
   this.portals.push({a:a.id,b:b.id,left,right,width});
   a.edges.push({to:b.id,id,left,right,cost});b.edges.push({to:a.id,id,left:right,right:left,cost});
  }
  this.distances=new Float64Array(this.nodes.length);
  this.parents=new Int32Array(this.nodes.length);
  this.entry=new Array(this.nodes.length);
 }
 nearest(p){
  let found=-1,min=Infinity;
  for(const cell of this.nodes){
   const dx=Math.max(cell.x0-p.x,0,p.x-cell.x1),dz=Math.max(cell.z0-p.z,0,p.z-cell.z1),d=dx*dx+dz*dz;
   if(d<min){min=d;found=cell.id;if(!d)break;}
  }
  return found;
 }
 project(p){return clampXZ(p,this.nodes[this.nearest(p)]);}
 // Reverse reachability for diagnostics only.
 field(start){
  const result=new Int32Array(this.nodes.length).fill(-1),q=[start];
  result[start]=start;
  for(let i=0;i<q.length;i++)for(const {to} of this.nodes[q[i]].edges){
   if(result[to]<0){result[to]=q[i];q.push(to);}
  }
  return result;
 }
 // Segment vs expanded rectangles, with open boundaries so a corner can be a waypoint.
 clear(p,q,margin=this.radius){
  const dx=q.x-p.x,dz=q.z-p.z,r=this.radius-margin+EPS;
  for(const b of this.walls){
   const x0=b.x0+r,x1=b.x1-r,z0=b.z0+r,z1=b.z1-r;
   if(Math.max(p.x,q.x)<=x0||Math.min(p.x,q.x)>=x1||Math.max(p.z,q.z)<=z0||Math.min(p.z,q.z)>=z1)continue;
   const ax=dx?(x0-p.x)/dx:-Infinity,bx=dx?(x1-p.x)/dx:Infinity;
   const az=dz?(z0-p.z)/dz:-Infinity,bz=dz?(z1-p.z)/dz:Infinity;
   if(Math.max(0,Math.min(ax,bx),Math.min(az,bz))<Math.min(1,Math.max(ax,bx),Math.max(az,bz)))return false;
  }
  return true;
 }
 // A* with Euclidean lower bound. All non-geometric costs are nonnegative.
 search(start,end,extra){
  this.stats.searches++;
  const dist=this.distances,parent=this.parents,via=this.entry,nodes=this.nodes;
  const goal=nodes[end],open=new Frontier();
  dist.fill(Infinity);dist[start]=0;parent[start]=start;
  open.push({f:gap2(nodes[start],goal),g:0,id:start});
  while(open.items.length){
   const {id,g}=open.pop();
   if(g>dist[id])continue;
   this.stats.expanded++;
   if(id===end){
    const corridor=[];
    for(let n=id;n!==start;n=parent[n])corridor.push(via[n]);
    return corridor.reverse();
   }
   for(const e of nodes[id].edges){
    const next=g+e.cost+(extra?.get(e.id)||0);
    if(next>=dist[e.to]-EPS)continue;
    dist[e.to]=next;parent[e.to]=id;via[e.to]=e;
    open.push({g:next,id:e.to,f:next+gap2(nodes[e.to],goal)});
   }
  }
  return null;
 }
 plan(a,b,{rng,traffic,locked=false,avoid}={}){
  this.stats.plans++;
  const start=this.nearest(a),end=this.nearest(b);
  const from=clampXZ(a,this.nodes[start]),to=clampXZ(b,this.nodes[end]);
  const prefix=gap2(from,a)>.05?[from]:[];
  // Direct visibility is checked with full navigation clearance, not with eye rays.
  if(this.clear(from,to))return {path:[...prefix,to],length:gap2(a,to),edges:[]};
  const penalty=new Map(avoid||[]),choices=[];
  for(let i=0;i<(rng&&!locked?3:1);i++){
   const portals=this.search(start,end,penalty);
   if(!portals)break;
   for(const p of portals)penalty.set(p.id,(penalty.get(p.id)||0)+5.5);
   const path=funnel(from,to,portals);
   if(choices.some(c=>c.path.length===path.length&&path.every((p,i)=>same2(p,c.path[i]))))continue;
   let length=0,prev=from;
   for(const p of path){length+=gap2(p,prev);prev=p;}
   const edges=portals.map(e=>e.id);
   const crowd=edges.reduce((total,id)=>total+(traffic?.get(id)||0),0)/Math.max(1,edges.length);
   choices.push({path,length,edges,crowd});
  }
  if(!choices.length)return {path:[],edges:[],length:Infinity};
  this.stats.alternatives+=choices.length-1;
  choices.sort((a,b)=>a.length-b.length);
  const min=choices[0].length;
  const picked=choices.length===1?choices[0]:weightedPick(choices,
   c=>c.length>min*1.45+2?0:Math.exp((min-c.length)/Math.max(2,min*.19)-1.36*c.crowd),rng);
  return {...picked,path:prefix.concat(picked.path)};
 }
 path(a,b){return this.plan(a,b).path;}
}

