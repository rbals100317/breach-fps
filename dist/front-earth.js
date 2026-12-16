import {frontRefreshWays} from './front-flow.js';
// A sparse displacement field. Each 10 m cell stores one metre samples
// only after an explosion reaches it. Both backends rebuild changed 100 m
// tiles on demand. Neither stores a per-frame list of all prior blasts.
export const FRONT_PITS={
  orb:[6.8,1.73],arc:[6.2,1.51],mine:[6.7,1.92],wreck:[7.8,1.84],
  cannon:[8.8,2.16],c4:[11.4,3.16],dynamite:[10,2.85]
};
// The apron covers every vertex sampled by the one-metre triangle grid.
// A smooth cap on both the rim and bowl keeps repeated edits continuous.
export const FRONT_FOUNDATION=Object.freeze({zone:14,base:19,fade:6});
function foundationMask(rules){
  const cells=new Map();
  for(const [sites,radius] of [[rules.zones,FRONT_FOUNDATION.zone],[rules.bases,FRONT_FOUNDATION.base]]){
    for(const p of sites){
      const inner=radius+1.5,r=inner+FRONT_FOUNDATION.fade;
      for(let j=Math.floor((p.z+600-r)/10);j<=Math.floor((p.z+600+r)/10);j++){
        for(let i=Math.floor((p.x+800-r)/10);i<=Math.floor((p.x+800+r)/10);i++){
          const k=j*160+i;
          let mask=cells.get(k);
          for(let v=0;v<=10;v++)for(let u=0;u<=10;u++){
            const d=Math.hypot(i*10+u-800-p.x,j*10+v-600-p.z);
            if(d>=r)continue;
            if(!mask){mask=new Float32Array(121).fill(1);cells.set(k,mask);}
            const t=Math.max(0,(d-inner)/FRONT_FOUNDATION.fade),q=u+11*v;
            mask[q]=Math.min(mask[q],t*t*(3-2*t));
          }
        }
      }
    }
  }
  return cells;
}
export class FrontEarth{
  constructor(map){
    this.map=map;
    this.tiles=new Uint32Array(192);this.versions=new Uint32Array(160*120);
    this.samples=new Array(160*120);this.cells=new Map();this.foundation=foundationMask(map.rules);
    this.count=0;this.stamp=0;
  }
  clear(){
    if(!this.count)return;
    this.samples.fill(undefined);this.cells.clear();this.versions.fill(0);this.count=0;this.tiles.fill(0);this.map.revision++;
  }
  // A distant edit must not change the trace spacing on pristine terrain.
  // Reject clean 100 m tiles first, then walk only the crossed 10 m cells.
  crosses(x,z,u,v){
    if(!this.count)return false;
    if(!(Math.max(Math.abs(x),Math.abs(u))<800&&Math.max(Math.abs(z),Math.abs(v))<600))return true;
    let i=Math.floor((x+800)*.1),j=Math.floor((z+600)*.1);
    const a=Math.floor((u+800)*.1),b=Math.floor((v+600)*.1);
    const left=Math.min(i,a)/10|0,right=Math.max(i,a)/10|0;
    const top=Math.min(j,b)/10|0,bottom=Math.max(j,b)/10|0;
    let dirty=false;
    for(let row=top;row<=bottom&&!dirty;row++)for(let col=left;col<=right;col++){
      if(this.tiles[col+16*row]){dirty=true;break;}
    }
    if(!dirty)return false;
    const sx=u>x?1:-1,sz=v>z?1:-1;
    const dx=Math.abs(u-x),dz=Math.abs(v-z);
    // Compare crossing times by cross multiplication, including axis-aligned segments.
    let tx=Math.abs((i+(sx>0?1:0))*10-800-x)*dz;
    let tz=Math.abs((j+(sz>0?1:0))*10-600-z)*dx;
    for(;;){
      if(this.versions[i+j*160])return true;
      if(i===a&&j===b)return false;
      // At an exact corner the sample belongs to the positive-side cell
      // in both directions. Visit that cell before crossing both axes.
      if(i!==a&&j!==b&&tx===tz){
        if(this.versions[Math.max(i,i+sx)+160*Math.max(j,j+sz)])return true;
        i+=sx;j+=sz;tx+=10*dz;tz+=10*dx;
      }else if(j===b||i!==a&&tx<tz){i+=sx;tx+=10*dz;}
      else{j+=sz;tz+=10*dx;}
    }
  }
  sample(x,z){
    const i=Math.floor((x+800)*.1),j=Math.floor((z+600)*.1);
    if(i<0||j<0||i>=160||j>=120)return 0;
    const index=i+j*160;
    const h=this.samples[index];if(!h)return 0;
    const a=x+800-10*i,b=z+600-10*j,u=a|0,v=b|0,k=u+v*11,dx=a-u,dz=b-v;
    return dx+dz<=1?h[k]+dx*(h[k+1]-h[k])+dz*(h[k+11]-h[k]):
      h[k+12]+(1-dx)*(h[k+11]-h[k+12])+(1-dz)*(h[k+1]-h[k+12]);
  }
  dig(at,kind){
    const recipe=FRONT_PITS[kind],{x,z,y}=at,map=this.map;
    if(!recipe||!Number.isFinite(x+z+y)||Math.abs(x)>=800||Math.abs(z)>=600||map.wet(x,z))return false;
    const altitude=y-map.height(x,z);
    if(altitude>recipe[0]*.86)return false;
    const energy=Math.max(.3,1-Math.max(0,altitude-1.25)/recipe[0]);
    const R=recipe[0]*Math.sqrt(energy),D=recipe[1]*energy,angle=x*.74-z*1.32;
    if(!Number.isFinite(D))return false;
    let changed=false;
    for(let j=Math.max(0,Math.floor((z-R+600)/10));j<=Math.min(119,Math.floor((z+R+600)/10));j++)
      for(let i=Math.max(0,Math.floor((x-R+800)/10));i<=Math.min(159,Math.floor((x+R+800)/10));i++){
        const index=i+160*j;
        const mask=this.foundation.get(index);
        let samples=this.cells.get(index),dirty=false;
        for(let v=0;v<=10;v++)for(let u=0;u<=10;u++){
          const k=v*11+u,weight=mask?mask[k]:1;
          if(!weight)continue;
          const X=i*10-800+u,Z=j*10-600+v,a=X-x,b=Z-z;
          const d=Math.sqrt(a*a+b*b)/R;
          if(d>=1||map.wet(X,Z)||Math.abs(X)>=800||Math.abs(Z)>=600)continue;
          const fleck=Math.sin(X*6.61+Z*7.32+angle)*Math.cos(Z*4.12-X*8.57);
          const wave=d+(.068*Math.sin(Math.atan2(b,a)*7+angle)+.045*fleck)*d*(1-d);
          const bowl=Math.max(0,1-(wave/.76)**2);
          const lip=Math.max(0,1-Math.abs(wave-.78)/.21);
          const h=-D*bowl**1.46*(1+fleck*.084)+D*.218*lip**1.5*(1+fleck*.4);
          if(h===0)continue;
          const old=samples?samples[k]:0;
          // Keep the elevated steel decks and their approaches passable.
          const floor=!map.trench&&!map.desert&&Math.abs(X)<=51?-.89:-4.8;
          const value=h<0?old+h*weight*(old<0?.66:1):old<0?old:Math.max(old,h*weight);
          const next=Math.fround(Math.max(floor*weight,Math.min(.84*weight,value)));
          if(next===old)continue;
          if(!samples){samples=new Float32Array(121);this.samples[index]=samples;this.cells.set(index,samples);}
          samples[k]=next;dirty=true;
        }
        if(dirty){
          if(!changed){this.stamp++;changed=true;}
          this.versions[index]=this.tiles[(i/10|0)+(j/10|0)*16]=this.stamp;
        }
      }
    // A 7.5 checkpoint can contain valid edits entirely inside a pad.
    if(!changed)return true;
    map.resumeLog?.push([kind,x,y,z]);
    this.count++;map.revision++;
    return true;
  }
}

// Every raised lip and excavated cell is interpolated on the same diagonal
// as the movement sampler. Coastline boundaries remain straight.
// Far batches share the exact border of any neighbouring fine tile. Inside
// each quadrant a fan replaces the thousands of triangles of nearby ground.
function frontPadOverlap(sites,r,x,z,half){
  for(const p of sites){
    const u=Math.max(0,Math.abs(p.x-x-half)-half),v=Math.max(0,Math.abs(p.z-z-half)-half);
    if(u*u+v*v<=r*r)return true;
  }
  return false;
}
export function frontPadCell(map,x,z,half){
  return frontPadOverlap(map.rules.zones,FRONT_FOUNDATION.zone,x,z,half)||
    frontPadOverlap(map.rules.bases,FRONT_FOUNDATION.base,x,z,half);
}
export function frontRidge(map,t,Mesh){
  if(!map.trench&&!map.desert&&Math.abs(t.x)<100)return t.land;
  const m=new Mesh(),at=(x,z)=>[x,map.height(x,z),z];
  // Keep fine edges on tile seams and on either side of a cell that
  // retains its original triangles. Do not expand an entire distant
  // crater or trench just because it shares a tile with an objective.
  function fan(x,z,size){
    const rim=[],center=at(x+size/2,z+size/2);
    function edge(a,b,dx,dz){
      const border=dx?Math.abs(b-t.z)===50:Math.abs(a-t.x)===50;
      for(let j=0;j<size;j+=10){
        const u=a+dx*j,v=b+dz*j;
        const i=Math.floor((u+dx*5-dz*3+800)/10),l=Math.floor((v+dz*5+dx*3+600)/10);
        const k=i+160*l;
        let n=map.earth.cells.has(k)?1:map.fineCells?.[k]?2:10;
        if(n<10&&!border&&!frontPadCell(map,(i+dz)*10-800,(l-dx)*10-600,5))n=10;
        for(let q=0;q<10;q+=n)rim.push(at(u+dx*q,v+dz*q));
      }
    }
    edge(x,z,1,0);edge(x+size,z,0,1);
    edge(x+size,z+size,-1,0);edge(x,z+size,0,-1);
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length];
      const k=(a[0]+a[2]+b[0]+b[2]-2*(center[0]+center[2]))/size;
      m.tri(a,b,center,0xffffff,Math.min(1,.95-(a[1]+b[1]-2*center[1])*k*.0037));
    }
  }
  for(let z=t.z-50;z<=t.z;z+=50)for(let x=t.x-50;x<=t.x;x+=50){
    if(!frontPadCell(map,x,z,25)){fan(x,z,50);continue;}
    for(let v=z;v<z+50;v+=10)for(let u=x;u<x+50;u+=10){
      const k=(u+800)/10+(v+600)*16;
      const step=map.earth.cells.has(k)?1:map.fineCells?.[k]?2:10;
      if(step<10&&!frontPadCell(map,u,v,5)){fan(u,v,10);continue;}
      for(let j=v;j<v+10;j+=step)for(let i=u;i<u+10;i+=step){
        const a=at(i,j),b=at(i+step,j),c=at(i,j+step),d=at(i+step,j+step);
        const light=Math.min(1.08,Math.max(.5,(map.trench?.96:.94)-(d[1]-a[1])*.18/step));
        m.tri(a,b,c,0xffffff,light);m.tri(b,c,d,0xffffff,light);
      }
    }
  }
  return {...m.pack(),ground:true};
}
// The simulation surface remains the exact collision mesh. The GPU
// interpolates soil colour at the shared corners of each excavation.
// Software keeps a compact equivalent at each triangle's centroid.
function earthTone(h,light,desert){
  const v=Math.max(0,-h),dark=1-1/(1+v*4.36),lip=Math.min(1,Math.max(0,h)*3.8);
  const r=(255-dark*(desert?88:93))*light;
  const g=(255-dark*119-lip*24)*light;
  const b=(255-dark*147-lip*40)*light;
  return (Math.min(r,255)<<16)|(Math.min(g,255)<<8)|Math.min(b,255);
}
function earthChips(m,x,z,h,map){
  // Scalloped toe buried in the slope. Cant the exposed faces by a fixed
  // local angle so a rebuilt tile never scatters in a new direction.
  const seed=Math.sin(x*21.28+z*.724),rot=x*3.57+z*8.65;
  const ox=x+seed*.22,oz=z+.21*Math.sin(rot*5);
  const s=.105+Math.abs(Math.sin(x+z*43.661))*.188;
  const c=Math.cos(rot),d=Math.sin(rot),rise=.061+Math.min(.27,h)*.33+s*.36;
  const desert=map.desert;
  m.setOrigin(ox,map.height(ox,oz)-.018,oz);
  function at(u,w,v){
    const p=m.pos((u*c-v*d)*s,w*rise,(u*d+v*c)*s);
    if(w<0)p[1]=Math.min(p[1],map.height(p[0],p[2])-.02);
    return p;
  }
  const A=at(-1.29,-.86,-.53),B=at(.83,-.85,-1.04),C=at(1.47,-.91,.73),D=at(-.85,-.76,1.08);
  const E=at(-.82,.94+seed*.3,-.25),F=at(.54,1.13,-.45),G=at(.9,.52,.48),H=at(-.29,.59,.77);
  const color=desert?seed<0?0x90694b:0xb09472:seed<0?0x665747:0x746552;
  m.quad(A,B,F,E,color,.77-.15*c);
  m.quad(B,C,G,F,color,.77+.24*d);
  m.quad(C,D,H,G,color,.76+.24*c);
  m.quad(D,A,E,H,color,.76-.19*d);
  m.tri(E,F,H,color,1.06+.2*seed);
  m.tri(F,G,H,color,.97);
  if(seed<.73)return;
  const i=at(1.55,-.55,1.04),j=at(2.08,-.44,1.59),k=at(1.17,-.47,1.71),l=at(1.52,.43,1.37);
  m.tri(i,k,l,color,.83);m.tri(k,j,l,color,1.22);m.tri(j,i,l,color,.6);
}
export function frontGroundEdit(map,t,Mesh,software=false,horizonOnly=false){
  if(!map.earth)return;
  const version=map.earth.tiles[t.index];
  // Defer the metre mesh, soil tints and debris while the renderer only
  // submits the distant surface. Bridge decks always use their full mesh.
  const distant=horizonOnly&&(map.trench||map.desert||Math.abs(t.x)>=100);
  if((t.dig||0)===version){
    if(!t.pendingLand||distant)return;
  }else{
    t.fine=t.coarse=t.distant=t.sparse=null;
    t.dig=version;t.trim=t.timber=t.verge=t.local=t.groves=null;
    if(!t.cleanLand){
      t.cleanLand=t.land;t.cleanFar=t.horizon;t.cleanPaint=t.paint;
    }
    t.land=t.cleanLand;t.horizon=t.cleanFar;t.paint=t.cleanPaint;t.rubble=null;
    t.pendingLand=false;
    if(!version)return;
    if(distant){
      t.horizon=frontRidge(map,t,Mesh);t.pendingLand=true;
      return;
    }
  }
  const rubble=new Mesh(),earth=map.earth,corners=[];
  const coast=!map.trench&&!map.desert;
  const channel=z=>z===-290?-283:z===-260?-257:z===250?257:z===280?283:0;
  let triangles=0;
  for(let j=t.z-50;j<t.z+50;j+=10)for(let i=t.x-50;i<t.x+50;i+=10){
    const idx=(i+800)/10+(j+600)*16;
    triangles+=earth.versions[idx]?200:map.fineCells?.[idx]?50:coast&&channel(j)?4:2;
  }
  const ground=Mesh.terrain(triangles);
  // Cache each solid corner once per build. A shoreline may share x/z
  // with a submerged vertex, so water keeps its independent flat height.
  const vertices=new Array(101*101);
  function p(x,z,sea){
    if(sea)return [x,.12,z];
    const k=x-t.x+50+(z-t.z+50)*101;
    return vertices[k]??=[x,map.height(x,z),z,earth.sample(x,z)];
  }
  function cell(x,z,u,v,fine){
    const mx=(x+u)*.5,mz=(z+v)*.5,wet=map.wet(mx,mz);
    const A=p(x,z,wet),B=p(u,z,wet),C=p(x,v,wet),D=p(u,v,wet);
    const h=fine&&!wet?earth.sample(mx,mz):0;
    const tilt=(D[1]-A[1])/(u-x);
    const light=wet?1:Math.min(1.08,Math.max(.5,(map.trench?.96:.94)-tilt*.18));
    if(!fine||wet){
      ground.tri(A,B,C,0xffffff,light);ground.tri(B,C,D,0xffffff,light);
      return;
    }
    const a=A[3],b=B[3],c=C[3],d=D[3];
    const base=map.trench?.96:.94;
    if(!software){
      const ta=earthTone(a,base,map.desert),tb=earthTone(b,base,map.desert);
      const tc=earthTone(c,base,map.desert),td=earthTone(d,base,map.desert);
      corners.push(ground.count*9,ta,tb,tc,td);
    }
    ground.tri(A,B,C,earthTone((a+b+c)/3,light,map.desert));
    ground.tri(B,C,D,earthTone((b+c+d)/3,light,map.desert));
    if(h>.065&&Math.abs(Math.sin(x*21.28+z*.724))>.694)
      earthChips(rubble,mx,mz,h,map);
  }
  for(let j=t.z-50;j<t.z+50;j+=10)for(let i=t.x-50;i<t.x+50;i+=10){
    const idx=(i+800)/10+(j+600)*16,changed=earth.cells.has(idx);
    const s=changed?1:map.fineCells?.[idx]?2:10;
    for(let z=j;z<j+10;z+=s)for(let x=i;x<i+10;x+=s){
      const split=coast&&s===10&&channel(z);
      if(split){cell(x,z,x+s,split,false);cell(x,split,x+s,z+s,false);}
      else cell(x,z,x+s,z+s,changed);
    }
  }
  t.land={...ground.pack(),ground:true};
  if(corners.length){
    // The remaining cells in an edited tile retain their authored light.
    const {xyz,rgb}=t.land,ink=t.land.ink=new Uint8Array(xyz.length);
    for(let i=0,k=0;i<rgb.length;i+=3){
      for(let j=0;j<3;j++){ink[k++]=rgb[i];ink[k++]=rgb[i+1];ink[k++]=rgb[i+2];}
    }
    function set(k,tint){ink[k]=tint>>16;ink[k+1]=tint>>8;ink[k+2]=tint;}
    for(let i=0;i<corners.length;i+=5){
      const k=corners[i],a=corners[i+1],b=corners[i+2],c=corners[i+3],d=corners[i+4];
      set(k,a);set(k+3,b);set(k+6,c);set(k+9,b);set(k+12,c);set(k+15,d);
    }
  }
  if(!t.pendingLand)t.horizon=frontRidge(map,t,Mesh);
  t.pendingLand=false;t.rubble=rubble.pack();
  if(t.cleanPaint){
    const m=new Mesh(),{xyz,rgb}=t.cleanPaint;
    for(let i=0;i<xyz.length;i+=9){
      const A=xyz.slice(i,i+3),B=xyz.slice(i+3,i+6),C=xyz.slice(i+6,i+9);
      if([A,B,C,[(A[0]+C[0])*.5,0,(A[2]+C[2])*.5]].some(v=>Math.abs(earth.sample(v[0],v[2]))>.02))continue;
      const j=i/3;m.tri(A,B,C,(rgb[j]<<16)|(rgb[j+1]<<8)|rgb[j+2]);
    }
    t.paint=m.pack();
  }
}

export function frontDig(game,point,kind){
  const before=game.map.earth.stamp;
  if(!game.map.earth.dig(point,kind)||game.map.earth.stamp===before)return false;
  const r=FRONT_PITS[kind][0]+2;
  frontRefreshWays(game,point.x,point.z,r);
  // Settle even stationary objects and exit points in the simulation tick.
  for(const list of [game.cars,game.actors,game.zones,game.boxes,game.mines,game.depots,game.chargesOnMap]){
    for(const a of list)if(Math.abs(a.x-point.x)<r&&Math.abs(a.z-point.z)<r)
      a.y=game.map.height(a.x,a.z);
  }
  game.stats.craters++;return true;
}
