import {FrontEarth} from './front-earth.js';
import {saltPieces,saltTileIndex,saltOpenRoutes,saltRelax} from './front-structures.js';
// SALTWIND · one set of metre coordinates drives drawing, navigation and contact.
// Three crossings link the two valleys. The physics surface is the same
// triangular tessellation as the ground mesh, including the deck approaches.
export function saltRandom(seed) {
  const draw=() => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  draw.state=()=>seed>>>0;
  return draw;
}
export const SALT = {
  id:'saltwind',title:'SALTWIND',name:'솔트윈드',x:800, z:600, grid:10, water:50, bridges:[-270,0,270], radius:34,
  bases:[{x:-732,z:0,name:'서부 본부',code:'HQ'},{x:732,z:0,name:'동부 본부',code:'HQ'}],
  zones:[
    [-550,0,'풍력 단지'],[-280,-270,'관측소'],[-280,270,'컨테이너 항'],
    [0,0,'해협 대교'],[280,-270,'송전소'],[280,270,'조선소'],[550,0,'정유 시설']
  ].map(([x,z,name],id)=>({id,x,z,name,code:'ABCDEFG'[id]}))
};

export class Saltwind {
  constructor(rules=SALT) {
    this.rules=rules;this.earth=new FrontEarth(this);
    this.sightRows=new Array(52*40);
    this.sightCache=new Float64Array(1024*8);
    const rand=saltRandom(66007);
    const {zones,bases}=SALT;
    this.roads=[];
    this.blocks=[];
    this.trees=[];
    this.cells=Array.from({length:52*40},()=>[]);
    if(rules!==SALT)return;
    const road=(x,z,u,v,width=15)=>{
      const dx=u-x,dz=v-z;
      this.roads.push({x,z,u,v,width,dx,dz,k:1/(dx*dx+dz*dz)});
    };
    road(-800,0,800,0,19);
    for(const s of [-1,1]){
      road(-600,270*s,600,270*s);
      for(const t of [-1,1]){
        road(280*t,270*s,280*t,0);
        road(550*t,0,280*t,270*s);
        road(280*t,270*s,92*t,0);
        road(550*t,0,600*t,270*s,11);
        road(600*t,270*s,400*t,466*s,11);
        road(400*t,466*s,280*t,270*s,11);
        road(730*t,0,600*t,270*s,11);
      }
    }
    // Leave a clear margin beside every road. Mirrored footprints keep the
    // two halves equally accessible while their buildings have different art.
    const free=(x,z,w,d,gap=3)=>{
      if(this.wet(x,z,Math.max(w,d)/2+3)||Math.abs(x)<62||
         Math.abs(x)+w/2>796||Math.abs(z)+d/2>596||
         this.roadDistance(x,z)<Math.hypot(w,d)/2+gap||
         [...zones,...bases].some(p=>Math.hypot(p.x-x,p.z-z)<16+Math.max(w,d)/2))return false;
      return !this.near(x,z).some(b=>Math.abs(b.x-x)<(w+b.w)/2+gap&&Math.abs(b.z-z)<(d+b.d)/2+gap);
    };
    const put=(x,z,w,d,h,type,area,paint)=>{
      const b={x,z,w,d,h,type,area,paint,index:this.blocks.length};
      this.blocks.push(b);
      for(let j=this.col(z-36-d/2,600);j<=this.col(z+36+d/2,600);j++)
        for(let i=this.col(x-36-w/2,800);i<=this.col(x+36+w/2,800);i++)
          if(i>=0&&i<52&&j>=0&&j<40)this.cells[i+52*j].push(b);
    };
    const pair=(x,z,w,d,h,type,area=-1,margin=3)=>{
      if(!free(x,z,w,d,margin)||!free(-x,z,w,d,margin))return false;
      const paint=Math.floor(rand()*5);
      put(x,z,w,d,h,type,area,paint);
      put(-x,z,w,d,h,type,area<0?-1:6-area+(area===1?-1:area===2?1:0),paint);
      return true;
    };
    for(const p of [...zones.slice(0,3),bases[0]]){
      const id=p.id??-1;
      for(const sx of [-1,1]) for(const sz of [-1,1]){
        pair(p.x+sx*18,p.z+sz*19,6,3,2.8,'cargo',id,1);
        pair(p.x+sx*39,p.z+sz*26,13,9,6,'hall',id,2);
        pair(p.x+sx*35,p.z+sz*12,5,2,1.25,'wall',id,1);
      }
      for(let n=0;n<95;n++){
        const x=p.x+(rand()-.5)*188,z=p.z+(rand()-.5)*184;
        if(x>-95)continue;
        const k=rand(),inside=Math.hypot(x-p.x,z-p.z)<45;
        if(k<.32&&!inside)pair(x,z,12+rand()*10,9+rand()*6,5+rand()*8,'hall',id);
        else if(k<.47&&!inside)pair(x,z,9,9,8+rand()*10,'silo',id);
        else if(k<.76)pair(x,z,7,3,2.8*(1+(rand()>.78?1:0)),'cargo',id);
        else pair(x,z,4.5,2.3,1.25,'wall',id,1);
      }
    }
    // The central deck is wide enough for traffic even with these side bays.
    for(const side of [-1,1])for(const flank of [-1,1]){
      for(const x of [21,44,71,114]){
        put(x*side,flank*(x===44?26:18),x===44?12:7,4,x===44?5.4:2.7,'cargo',3,x%5);
      }
      put(side*9,flank*30,6,2.6,1.24,'wall',3,0);
      for(const x of [68,120])pair(-x,flank*292,10,9,5,'hall',3);
    }
    for(let i=0;i<330;i++){
      const x=-72-rand()*708,z=rand()*1160-580;
      const v=4+rand()*7;
      if(rand()<.83)pair(x,z,v,v*.82,2+rand()*5,'rock');
      else pair(x,z,14,8,6,'hall');
    }
    // Roadside survey towers and turbines are visible across districts.
    for(const [x,z] of [[-622,-96],[-480,-85],[-464,103],[-571,141],[-702,176],[-356,398],[-158,406],[-227,-408],[-550,-380],[-88,-460]]){
      pair(x,z,5,5,45+rand()*12,'turbine',-1,1);
    }
    for(const [x,z] of [[-324,-354],[-180,-209],[-654,344],[-168,337],[-444,-152],[-146,84],[-384,188]]){
      pair(x,z,8,8,27,'mast',-1,1);
    }
    for(let i=0;i<145;i++){
      const x=66+rand()*720,z=rand()*1160-580;
      for(let j=0;j<25;j++){
        const tx=x+rand()*100-50,tz=z+rand()*92-46;
        if(this.roadDistance(tx,tz)<5||!free(tx,tz,1,1)||zones.some(p=>Math.hypot(p.x-tx,p.z-tz)<79))continue;
        const h=4+rand()**2*12;
        for(const side of [-1,1])this.trees.push({x:side*tx,z:tz,h,tone:rand()});
      }
    }
    this.heights=new Float32Array(161*121);
    for(let j=0;j<=120;j++) for(let i=0;i<=160;i++){
      const x=Math.abs(i*10-800),z=j*10-600;
      const flat=Math.min(1,Math.max(0,(x-60)/113));
      const valley=8+flat*(10+5*Math.cos(.012*x+.016*z)+5*Math.cos(.031*x-.003*z)+
         2.3*Math.sin(.048*z)+2*Math.cos(.065*x+.012*z)+
         Math.max(0,Math.abs(z)-320)*.17+18*Math.exp(-(((x-414)/120)**2+((z+138)/74)**2)));
      const near=Math.min(...zones.map(p=>Math.hypot(p.x-x,p.z-z)),Math.hypot(732-x,z));
      const mix=Math.min(1,Math.max(0,(near-51)/77));
      const level=x<137?8:18;
      this.heights[j*161+i]=level+(valley-level)*mix*mix*(3-2*mix);
    }
    for(const b of this.blocks)b.y=this.height(b.x,b.z);
    this.originalCells=this.cells.slice();
    this.modified=new Set();this.tileVersions=new Uint32Array(192);this.revision=0;
    this.buildRoutes();
  }
  restore(){
    this.resumeLog=null;
    this.earth.clear();
    if(!this.modified.size)return;
    for(const b of this.modified){delete b.parts;this.tileVersions[saltTileIndex(b.x,b.z)]++;}
    this.cells=this.originalCells.slice();this.modified.clear();this.revision++;
    // Restoring a round just truncates newly opened edges and copies back
    // the seven fields. This avoids another whole-map path search.
    const original=this.routingBase;
    this.cost.set(original.cost);this.queue.length=this.readAt=0;
    for(let i=0;i<this.edges.length;i++){
      if(this.edges[i].length!==original.lengths[i])this.edges[i].length=original.lengths[i];
    }
    for(let i=0;i<this.flows.length;i++){
      this.flows[i].set(original.flows[i]);this.costs[i].set(original.costs[i]);
    }
  }
  solid(x,z,r=0){
    for(const b of this.near(x,z))if(Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)return b;
    return null;
  }
  // Cursor selection for the two fictional abilities. Stop at the first
  // surface, even for scenery that cannot break. Units are game metres.
  surface(a,yaw,pitch,range){
    const co=Math.cos(yaw),si=Math.sin(yaw),slope=Math.tan(pitch);
    const eye=a.y+a.jump+(a.car?2.75:a.crouch?1.12:1.65);
    for(let d=.25;d<=range;d+=.5){
      const x=a.x+co*d,z=a.z+si*d,y=eye+slope*d,land=this.height(x,z);
      if(Math.abs(x)>=799||Math.abs(z)>=599||!this.wet(x,z)&&land>=y)
        return {x,y:land,z,block:null};
      const block=this.solid(x,z);
      if(block&&y<=block.y+block.h)return {x,y,z,block};
    }
    const x=a.x+co*range,z=a.z+si*range;
    return {x,y:this.wet(x,z)?.12:this.height(x,z),z,block:null};
  }
  breakAt(block,x,z,all=false){
    const b=this.blocks[block?.index];
    if(!b||b.type==='rock'||b.parts&&(!b.parts.length||!b.parts.includes(block)))return null;
    this.resumeLog?.push(['part',b.index,b.parts?b.parts.indexOf(block):-1,x,z,!!all]);
    const parts=saltPieces(b,x,z,all);
    this.modified.add(b);b.parts=parts;this.revision++;
    this.tileVersions[saltTileIndex(b.x,b.z)]++;
    for(let j=this.col(b.z-36-b.d/2,600);j<=this.col(b.z+36+b.d/2,600);j++){
      for(let i=this.col(b.x-36-b.w/2,800);i<=this.col(b.x+36+b.w/2,800);i++){
        if(i<0||i>=52||j<0||j>=40)continue;
        const k=i+52*j;
        this.cells[k]=this.cells[k].filter(q=>q.index!==b.index).concat(parts);
      }
    }
    saltOpenRoutes(this,b);
    return {id:b.index,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,full:parts.length===0};
  }
  advanceRoutes(){
    if(this.queue.length){this.resumeLog?.push(null);saltRelax(this);}
  }
  col(p,margin){return Math.floor((p+margin)/32)+1;}
  near(x,z){return this.cells[this.col(x,800)+52*this.col(z,600)]||[];}
  roadDistance(x,z){
    let dist=1e5;
    for(const r of this.roads){
      const t=Math.max(0,Math.min(1,((x-r.x)*r.dx+(z-r.z)*r.dz)*r.k));
      const a=x-r.x-t*r.dx,b=z-r.z-t*r.dz;
      dist=Math.min(dist,Math.sqrt(a*a+b*b)-r.width/2);
    }
    return dist;
  }
  wet(x,z,r=0){
    return Math.abs(x)<50+r&&Math.abs(z)>40-r&&Math.abs(Math.abs(z)-270)>13-r;
  }
  height(x,z){
    const land=this.baseHeight(x,z);
    return this.earth.count?land+this.earth.sample(x,z):land;
  }
  baseHeight(x,z){
    const i=Math.max(0,Math.min(159.99999,(x+800)*.1)),j=Math.max(0,Math.min(119.99999,(z+600)*.1));
    const u=i|0,v=j|0,dx=i-u,dz=j-v,k=u+161*v,h=this.heights;
    if(dx+dz<=1)return h[k]+dx*(h[k+1]-h[k])+dz*(h[k+161]-h[k]);
    return h[k+162]+(1-dx)*(h[k+161]-h[k+162])+(1-dz)*(h[k+1]-h[k+162]);
  }
  blocked(x,z,r=.48){
    if(Math.abs(x)+r>=800||Math.abs(z)+r>=600||this.wet(x,z,r))return true;
    for(const b of this.near(x,z))if(Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)return true;
    return false;
  }
  move(a,dx,dz,r=.48){
    const x=a.x,z=a.z;
    if(!this.blocked(x+dx,z,r))a.x+=dx;
    if(!this.blocked(a.x,z+dz,r))a.z+=dz;
    a.y=this.height(a.x,a.z);
    return Math.hypot(a.x-x,a.z-z);
  }
  // Movement rows include a 36 m apron. A sight sample only needs the
  // largest trace step on either side of its 32 m cell. Fractures swap
  // the source row, so no stale bounds survive a break or restoration.
  sightRow(i,j,x,z){
    const k=i+52*j,source=this.near(x,z),row=this.sightRows[k];
    if(row?.source===source)return row.blocks;
    const cx=i*32-816,cz=j*32-616,r=16+Math.max(6,this.rules.trace||0)+.001;
    const blocks=source.filter(b=>Math.abs(b.x-cx)<=r+b.w*.5&&Math.abs(b.z-cz)<=r+b.d*.5);
    this.sightRows[k]={source,blocks};
    return blocks;
  }
  // Trace a segment through the same solids as movement. Sample terrain
  // separately so a ridge also occludes distant silhouettes.
  clear(x,y,z,u,h,v){
    // Match the entire segment exactly. The hash only selects a slot.
    // A terrain edit, broken prop or restore invalidates all prior results.
    const key=((x*97+z*179+u*251+v*347)|0)&1023;
    const k=key*8,cache=this.sightCache,stamp=this.revision+1;
    if(cache[k]===stamp&&cache[k+1]===x&&cache[k+2]===y&&cache[k+3]===z&&
      cache[k+4]===u&&cache[k+5]===h&&cache[k+6]===v)return cache[k+7]===1;
    const answer=this.traceClear(x,y,z,u,h,v);
    cache[k]=stamp;cache[k+1]=x;cache[k+2]=y;cache[k+3]=z;
    cache[k+4]=u;cache[k+5]=h;cache[k+6]=v;cache[k+7]=+answer;
    return answer;
  }
  traceClear(x,y,z,u,h,v){
    const dx=u-x,dy=h-y,dz=v-z;
    const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/(this.earth.crosses(x,z,u,v)?1.35:this.rules.trace||6));
    let cell=-1;
    for(let i=0;i<=n;i++){
      const t=i/(n||1),px=x+dx*t,pz=z+dz*t;
      if(i&&i<n&&this.height(px,pz)>y+dy*t+.04&&!this.wet(px,pz))return false;
      const col=this.col(px,800),row=this.col(pz,600),key=col+52*row;
      if(cell===key)continue;
      cell=key;
      for(const b of this.sightRow(col,row,px,pz)){
        let lo=0,hi=1;
        if(Math.abs(dx)<1e-7){if(Math.abs(x-b.x)>b.w*.5)continue;}
        else{
          const a=(b.x-x-b.w*.5)/dx,c=(b.x-x+b.w*.5)/dx;
          lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
          if(lo>hi)continue;
        }
        if(Math.abs(dz)<1e-7){if(Math.abs(z-b.z)>b.d*.5)continue;}
        else{
          const a=(b.z-z-b.d*.5)/dz,c=(b.z-z+b.d*.5)/dz;
          lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
          if(lo>hi)continue;
        }
        if(y+dy*(dy>0?lo:hi)<=b.y+b.h)return false;
      }
    }
    return true;
  }
  // Reverse Dijkstra maps, shared by the whole team. Each edge is checked at
  // vehicle width, including diagonals. There is no per-agent path search.
  buildRoutes(){
    const N=200*150,edges=Array.from({length:N},()=>[]),cost=new Float32Array(N);
    const nodes=Array.from({length:N},(_,i)=>({x:i%200*8-796,z:Math.floor(i/200)*8-596}));
    for(let i=0;i<N;i++){
      const {x,z}=nodes[i];
      if(this.blocked(x,z,2.4))continue;
      cost[i]=this.roadDistance(x,z)<-1?1:1.38;
      for(const j of [i-1,i-201,i-200,i-199]){
        if(!cost[j]||Math.abs(nodes[j].x-x)>8)continue;
        const dx=nodes[j].x-x,dz=nodes[j].z-z;
        if(this.blocked(x+.25*dx,z+.25*dz,2.4)||this.blocked(x+.5*dx,z+.5*dz,2.4)||this.blocked(x+.75*dx,z+.75*dz,2.4))continue;
        const c=(cost[i]+cost[j])*(dx&&dz?Math.SQRT1_2:.5);
        edges[i].push(j,c);edges[j].push(i,c);
      }
    }
    this.nodes=nodes;this.edges=edges;this.cost=cost;this.costs=[];
    this.queue=[];this.readAt=0;
    this.flows=this.rules.zones.map(p=>{
      const start=this.nodeAt(p),dist=new Float64Array(N).fill(Infinity),next=new Int32Array(N).fill(-1);
      dist[start]=0;next[start]=start;
      const heap=[];
      function push(k,d){
        let i=heap.length,par;
        while(i&&heap[par=(i-1)>>1].d>d){heap[i]=heap[par];i=par;}
        heap[i]={k,d};
      }
      push(start,0);
      while(heap.length){
        const {k,d}=heap[0],last=heap.pop();
        if(heap.length){
          let i=0,j;
          while((j=i*2+1)<heap.length){
            if(j+1<heap.length&&heap[j+1].d<heap[j].d)j++;
            if(heap[j].d>=last.d)break;
            heap[i]=heap[j];i=j;
          }
          heap[i]=last;
        }
        if(d!==dist[k])continue;
        const e=edges[k];
        for(let l=0;l<e.length;l+=2){
          const j=e[l],v=d+e[l+1];
          if(v<dist[j]){dist[j]=v;next[j]=k;push(j,v);}
        }
      }
      this.costs.push(dist);return next;
    });
    this.routingBase={cost:cost.slice(),lengths:Uint8Array.from(edges,e=>e.length),
      flows:this.flows.map(a=>a.slice()),costs:this.costs.map(a=>a.slice())};
  }
  nodeAt(p){
    return Math.max(0,Math.min(199,Math.floor((p.x+800)/8)))+200*Math.max(0,Math.min(149,Math.floor((p.z+600)/8)));
  }
  // Reuse the seven route fields for human navigation. Simplify only
  // straight spans, never shortcut a bend at the bank or at an obstacle.
  trail(p,id,r=.68){
    const dest=this.rules.zones[id],flow=this.flows[id];
    if(!flow)return [];
    if(Math.hypot(p.x-dest.x,p.z-dest.z)<18)return [dest];
    const start=this.route(p,id,r),out=[start];
    let i=this.nodeAt(start),prev=null;
    for(let n=0;n<450&&flow[i]!==i&&flow[i]>=0;n++){
      const next=flow[i],dir=next-i;
      if(prev!==null&&dir!==prev)out.push(this.nodes[i]);
      prev=dir;i=next;
    }
    if(flow[i]===i)out.push(dest);
    return out;
  }
  route(p,id,r=2.1){
    const flow=this.flows[id],n=this.nodeAt(p),nodes=this.nodes;
    let k=n;
    if(flow[n]<0||this.blocked((p.x+nodes[n].x)/2,(p.z+nodes[n].z)/2,r)){
      let best=Infinity;
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const t=n+i*200+j,b=nodes[t];
        if(!b||flow[t]<0)continue;
        const d=(p.x-b.x)**2+(p.z-b.z)**2;
        if(d>=best||this.blocked((p.x+b.x)/2,(p.z+b.z)/2,r))continue;
        k=t;best=d;
      }
    }
    if(flow[k]<0)return this.rules.zones[id];
    for(let step=0;step<3;step++){
      const dest=flow[k],b=nodes[dest],x=b.x-p.x,z=b.z-p.z;
      let skip=false;
      for(let i=.125;i<1;i+=.125){
        if(this.blocked(p.x+x*i,p.z+z*i,r)){skip=true;break;}
      }
      if(skip||k===dest)break;
      k=dest;
    }
    return nodes[k];
  }
}

