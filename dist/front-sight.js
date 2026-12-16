import {frontGroundEdit} from './front-earth.js';
import {saltHorizon,SaltMesh} from './front-art.js';

// Plane tests use the same basis as saltProject and SaltRaster. Bounds come
// from actual vertices, including the parts above a roof or over a tile edge.
export function saltBox(xyz,start=0,end=xyz.length){
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=start;i<end;i+=3){
    const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;
  }
  return {x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
    w:(x1-x0)*.5,h:(y1-y0)*.5,d:(z1-z0)*.5,start,end};
}

// A full Ashfall tile can hold thousands of triangles even when just its
// front corner is visible. Consecutive spatial runs use typed array views,
// retaining the exact vertices and UVs of each face without copying them.
export function frontSections(source){
  if(source.sections)return source.sections;
  const {xyz,rgb,uv,ground}=source,sections=[];
  const length=xyz.length,limit=9*(ground?224:336);
  for(let first=0;first<length;){
    const x=xyz[first],z=xyz[first+2];
    let end=first+9*(ground?40:76);
    while(end<length&&end-first<limit&&Math.abs(x-xyz[end])<33&&Math.abs(z-xyz[end+2])<29)end+=9*2;
    end=Math.min(length,end);
    const a=xyz.subarray(first,end);
    const part={xyz:a,rgb:rgb.subarray(first/3,end/3),ground,bounds:saltBox(a)};
    if(source.ink)part.ink=source.ink.subarray(first,end);
    if(uv)part.uv=uv.subarray(first/3*2,end/3*2);
    sections.push(part);
    first=end;
  }
  source.sections=sections;
  return sections;
}

export class SaltSight {
  constructor(){this.planes=new Float64Array(5*7);}
  turn(cam){
    const {x,y,z}=cam,p=this.planes;
    const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),u=Math.cos(cam.pitch),v=Math.sin(cam.pitch);
    const h=Math.tan(cam.fov*.5),w=h*cam.aspect;
    const plane=(i,a,b,d,bias=0)=>{
      p[i]=a;p[i+1]=b;p[i+2]=d;p[i+3]=-(a*x+b*y+d*z)+bias;
      p[i+4]=Math.abs(a);p[i+5]=Math.abs(b);p[i+6]=Math.abs(d);
    };
    plane(0,c*u,v,s*u,-.1);
    plane(7,c*u*w-s,v*w,s*u*w+c);
    plane(14,c*u*w+s,v*w,s*u*w-c);
    plane(21,c*(u*h-v),v*h+u,s*(u*h-v));
    plane(28,c*(u*h+v),v*h-u,s*(u*h+v));
    return this;
  }
  // -1 fully out, 0 crosses one or more planes, 1 fully inside.
  check(b){
    const p=this.planes;
    let inside=1;
    for(let j=0;j<35;j+=7){
      const center=p[j]*b.x+p[j+1]*b.y+p[j+2]*b.z+p[j+3];
      const radius=p[j+4]*b.w+p[j+5]*b.h+p[j+6]*b.d+.002;
      if(center< -radius)return -1;
      if(center<radius)inside=0;
    }
    return inside;
  }
}

// Visible submeshes are appended to a fixed GPU store. Steady-state frames
// only change an index range on entering or leaving a tile. Dirty tiles get a
// new slot. A bounded compaction replaces the store instead of growing a list
// of dead meshes. No synchronous readback, renderer query or extension needed.
export class SaltDeck {
  constructor(T,material,capacity,atlas=false){
    this.atlas=atlas;
    this.T=T;this.capacity=capacity;this.rebuilds=0;this.uploads=0;this.reindexes=0;
    this.mesh=new T.Mesh(new T.BufferGeometry(),material);
    this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;
    this.allocate(capacity);
  }
  allocate(capacity){
    const T=this.T;
    this.capacity=capacity;this.resident=0;this.used=0;this.last=[];this.slots=new WeakMap();
    const g=new T.BufferGeometry();
    const array=(v,n,normalized=false)=>new T.BufferAttribute(v,n,normalized).setUsage(T.DynamicDrawUsage);
    this.pos=array(new Float32Array(capacity*3),3);
    this.ink=array(new Uint8Array(capacity*3),3,true);
    this.index=array(new Uint32Array(capacity),1);
    g.setAttribute('position',this.pos);g.setAttribute('ink',this.ink);
    if(this.atlas){
      this.uv=array(new Uint16Array(capacity*2),2);
      g.setAttribute('uv',this.uv);
    }
    g.setIndex(this.index);g.setDrawRange(0,0);
    this.mesh.geometry.dispose();this.mesh.geometry=g;
  }
  sync(batches){
    const n=batches.length;
    let count=0,append=0,changed=this.last.length!==n;
    for(let i=0;i<n;i++){
      const b=batches[i],size=b.xyz.length/3;
      if(!this.slots.has(b))append+=size;
      if(b!==this.last[i])changed=true;
      count+=size;
    }
    if(!changed)return;
    if(count>this.capacity||this.used+append>this.capacity){
      this.rebuilds++;
      if(count>.78*this.capacity)this.allocate(Math.ceil(Math.max(count*1.45,this.capacity*1.25)));
      else{this.slots=new WeakMap();this.used=0;}
    }
    const start=this.used,tint=this.ink.array,indices=this.index.array;
    this.resident=0;
    let first=-1,offset=0;
    for(let i=0;i<n;i++){
      const batch=batches[i],size=batch.xyz.length/3,colors=batch.rgb;
      let slot=this.slots.get(batch);
      if(slot===undefined){
        // Adjacent faces in a quad share two corners. Match the preceding
        // triangle only. A UV seam or a different facet colour splits a vertex.
        const xyz=batch.xyz,uv=this.uv&&batch.uv,pos=this.pos.array,ink=batch.ink;
        const data=new Uint32Array(size),base=this.used;
        for(let tri=0;tri<size;tri+=3){
          const a=colors[tri],b=colors[tri+1],c=colors[tri+2];
          const shared=tri>0&&(ink||a===colors[tri-3]&&b===colors[tri-2]&&c===colors[tri-1]);
          corners:for(let k=tri;k<tri+3;k++){
            const x=k*3,u=k*2;
            if(shared)for(let l=tri-3;l<tri;l++){
              const y=l*3;
              if(xyz[x]!==xyz[y]||xyz[x+1]!==xyz[y+1]||xyz[x+2]!==xyz[y+2])continue;
              if(ink&&(ink[x]!==ink[y]||ink[x+1]!==ink[y+1]||ink[x+2]!==ink[y+2]))continue;
              if(uv&&(uv[u]!==uv[l*2]||uv[u+1]!==uv[l*2+1]))continue;
              data[k]=data[l];continue corners;
            }
            const index=this.used++,o=index*3;
            data[k]=index;
            pos[o]=xyz[x];pos[o+1]=xyz[x+1];pos[o+2]=xyz[x+2];
            tint[o]=ink?ink[x]:a;tint[o+1]=ink?ink[x+1]:b;tint[o+2]=ink?ink[x+2]:c;
            if(this.uv){
              this.uv.array[index*2]=uv?uv[u]:0;
              this.uv.array[index*2+1]=uv?uv[u+1]:0;
            }
          }
        }
        slot={data,unique:this.used-base};this.slots.set(batch,slot);
        this.uploads++;
        if(first<0)first=offset;
      }
      if(first<0&&batch!==this.last[i])first=offset;
      this.resident+=slot.unique;
      if(first>=0)indices.set(slot.data,offset);
      this.last[i]=batch;offset+=size;
    }
    this.last.length=n;
    if(this.used>start)for(const buf of [this.pos,this.ink,this.uv]){
      if(!buf)continue;
      buf.clearUpdateRanges();buf.addUpdateRange(start*buf.itemSize,(this.used-start)*buf.itemSize);buf.needsUpdate=true;
    }
    if(first>=0&&offset>first){
      this.index.clearUpdateRanges();this.index.addUpdateRange(first,offset-first);
      this.index.needsUpdate=true;this.reindexes++;
    }
    this.mesh.geometry.setDrawRange(0,count);this.mesh.visible=count>0;
  }
}

export function saltScenery(map,tiles,bridge,software){
  const sight=new SaltSight(),terrain=[],props=[];
  const frontToBack=(a,b)=>a.range-b.range;
  let eye;
  const visible=(batch,list)=>{
    if(!batch?.xyz.length)return;
    batch.bounds??=saltBox(batch.xyz);
    const result=sight.check(batch.bounds);
    if(result<0)return;
    batch.inside=result===1;
    if(software){
      const b=batch.bounds;
      batch.range=(eye.x-b.x)**2+(eye.y-b.y)**2+(eye.z-b.z)**2;
    }
    if(software&&!batch.clusters&&batch.xyz.length>=9*28){
      batch.clusters=[];
      const chunk=batch.ground?9*20:9*24;
      for(let i=0;i<batch.xyz.length;i+=chunk){
        batch.clusters.push(saltBox(batch.xyz,i,Math.min(batch.xyz.length,i+chunk)));
      }
    }
    list.push(batch);
  };
  const visibleDetailed=(b,list)=>{
    if(!b?.xyz.length)return;
    if(!map.trench||b.xyz.length<9*784){visible(b,list);return;}
    b.bounds??=saltBox(b.xyz);
    if(sight.check(b.bounds)<0)return;
    for(const piece of frontSections(b))visible(piece,list);
  };
  // Conservative bounds for deciding whether high detail is needed.
  for(const t of tiles){
    t.shell={x:t.x,y:t.y+20,z:t.z,w:84,h:102,d:84};
    t.index??=tiles.indexOf(t);
  }
  // Large tiles keep GPU uploads contiguous. The CPU path can instead
  // discard entire off-screen walls before transforming a single vertex.
  function closeTile(t,cam,quality){
    if(!t.local){
      t.groves=[];
      const groups=new Map();
      for(const tree of t.trees){
        const ix=Math.floor(tree.x/25),iz=Math.floor(tree.z/25),key=iz*80+ix;
        let q=groups.get(key);
        if(!q){
          q={x:ix*25+12.5,z:iz*25+12.5,trees:[]};
          groups.set(key,q);t.groves.push(q);
        }
        q.trees.push(tree);
      }
      t.local=t.blocks.map(b=>({
        b,version:b.parts,box:{x:b.x,y:b.y+b.h*.5,z:b.z,
          w:b.landmark?30:b.w*.5+3,h:b.h*.5+(b.landmark?46:8),d:b.d*.5+3}
      }));
    }
    const radius=(quality==='low'?51:quality==='ultra'?119:76)*Math.max(1,1.04/cam.fov);
    for(const item of t.local){
      const {b,box}=item;
      if(sight.check(box)<0)continue;
      if(item.version!==b.parts){
        item.version=b.parts;item.close=item.outer=null;
      }
      const dx=b.x-cam.x,dz=b.z-cam.z;
      if(dx*dx+dz*dz<radius*radius)visible(item.close??=t.make(true,[b],[]),props);
      else visible(item.outer??=t.make(false,[b],[]),props);
    }
    for(const q of t.groves){
      const dx=q.x-cam.x,dz=q.z-cam.z;
      if(dx*dx+dz*dz<radius*radius*.423)visible(q.near??=t.make(true,[],q.trees),props);
      else visible(q.mid??=t.make(2,[],q.trees),props);
    }
  }
  function select(cam,quality){
    sight.turn(cam);eye=cam;
    terrain.length=props.length=0;
    const limited=software&&quality==='low';
    const range=limited?770:software?(quality==='ultra'?1320:1060):quality==='ultra'?2150:quality==='low'?1260:1780;
    result.range=range;
    const limit=limited?138:software?170:quality==='low'?215:quality==='ultra'?428:344;
    const horizon=limited?192:quality==='ultra'?310:244;
    const bridgeRange=Math.max(1,1.14/cam.fov)*(software?185:345);
    const dz=Math.max(0,Math.abs(cam.z)-285);
    const farDeck=bridge?.distant&&cam.x*cam.x+dz*dz>bridgeRange*bridgeRange;
    visible(farDeck?bridge.distant:bridge,props);
    if(bridge?.rim)for(const batch of bridge.rim)visible(batch,props);
    if(bridge?.sea)for(const batch of bridge.sea){
      const b=batch.bounds??=saltBox(batch.xyz);
      if((cam.x-b.x)**2+(cam.z-b.z)**2<(range+b.d)**2)visible(batch,props);
    }
    for(const t of tiles){
      const dx=t.x-cam.x,dz=t.z-cam.z,r2=dx*dx+dz*dz;
      if(t.version!==map.tileVersions[t.index]){
        t.version=map.tileVersions[t.index];t.fine=t.coarse=t.sparse=t.distant=null;
      }
      if(r2>Math.max(395,limit)**2){
        if(t.fine)t.fine=null;
        t.verge=null;
        if(t.local)t.local=t.groves=null;
      }
      // The tile shell encloses the terrain, including edited lips and
      // depressions. Reconcile its latest version when it enters the view.
      if(sight.check(t.shell)<0)continue;
      const far=software?r2>horizon*horizon:r2>(quality==='ultra'?640:quality==='low'?360:474)**2;
      const paintRange=Math.max(limit,222);
      frontGroundEdit(map,t,SaltMesh,software,far&&(!t.paint||r2>=paintRange*paintRange));
      if(far)t.horizon??=saltHorizon(map,t);
      visibleDetailed(far?t.horizon:t.land,terrain);
      if(r2>range*range)continue;
      if(t.boards&&r2<(software?172:quality==='ultra'?407:296)**2){
        if(r2<(software?(limited?72:107):quality==='low'?132:219)**2)visibleDetailed(t.trim??=t.boards(true),props);
        else visibleDetailed(t.timber??=t.boards(false),props);
      }else if(t.boards)t.trim=null;
      if(t.rubble&&!far)visible(t.rubble,props);
      if(t.quay&&Math.abs(t.x)===50&&r2<(software&&!cam.overview?219:410)**2){
        t.dock??=t.quay();visible(t.dock,props);
      }
      if(t.street&&r2<(software?195:330)**2)visible(t.street,props);
      if(t.paint&&r2<paintRange*paintRange)visible(t.paint,props);
      if(quality!=='low'&&t.understory&&!cam.overview&&r2<(software?83:quality==='ultra'?192:146)**2){
        t.verge??=t.understory();
        visibleDetailed(t.verge,props);
      }
      if(software&&r2<limit*limit&&t.make){
        closeTile(t,cam,quality);
      }else if(r2<limit*limit){
        t.fine??=t.make(true);
        visibleDetailed(t.fine,props);
      }else if(software&&r2>357*357&&t.trees?.length>4){
        if(limited)visible(t.sparse??=t.make(false,t.blocks,t.trees,6),props);
        else visible(t.distant??=t.make(false,t.blocks,t.trees,4),props);
      }else{
        t.coarse??=t.make(false);
        visible(t.coarse,props);
      }
    }
    // Write near scenery first to reject hidden texels before sampling.
    // Keep WebGL submission order stable for the indexed deck cache.
    if(software){props.sort(frontToBack);terrain.sort(frontToBack);}
    return result;
  }
  const result={select,terrain,props,sight};
  return result;
}
