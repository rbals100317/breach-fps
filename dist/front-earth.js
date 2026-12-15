// A sparse displacement field. Each 10 m cell stores one metre samples
// only after an explosion reaches it. Both backends rebuild changed 100 m
// tiles on demand. Neither stores a per-frame list of all prior blasts.
export const FRONT_PITS={
  orb:[6.8,1.73],arc:[6.2,1.51],mine:[6.7,1.92],wreck:[7.8,1.84],
  cannon:[8.8,2.16],c4:[11.4,3.16],dynamite:[10,2.85]
};
export class FrontEarth{
  constructor(map){
    this.map=map;
    this.tiles=new Uint32Array(192);
    this.cells=new Map();
    this.count=0;this.stamp=0;
  }
  clear(){
    if(!this.count)return;
    this.cells.clear();this.count=0;this.tiles.fill(0);this.map.revision++;
  }
  sample(x,z){
    const i=Math.floor((x+800)*.1),j=Math.floor((z+600)*.1);
    if(i<0||j<0||i>=160||j>=120)return 0;
    const h=this.cells.get(i+j*160);if(!h)return 0;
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
    this.stamp++;
    for(let j=Math.max(0,Math.floor((z-R+600)/10));j<=Math.min(119,Math.floor((z+R+600)/10));j++)
      for(let i=Math.max(0,Math.floor((x-R+800)/10));i<=Math.min(159,Math.floor((x+R+800)/10));i++){
        const index=i+160*j;
        let samples=this.cells.get(index);
        for(let v=0;v<=10;v++)for(let u=0;u<=10;u++){
          const X=i*10-800+u,Z=j*10-600+v,a=X-x,b=Z-z;
          const d=Math.sqrt(a*a+b*b)/R;
          if(d>=1||map.wet(X,Z)||Math.abs(X)>=800||Math.abs(Z)>=600)continue;
          const fleck=Math.sin(X*6.61+Z*7.32+angle)*Math.cos(Z*4.12-X*8.57);
          const wave=d+(.068*Math.sin(Math.atan2(b,a)*7+angle)+.045*fleck)*d*(1-d);
          const bowl=Math.max(0,1-(wave/.76)**2);
          const lip=Math.max(0,1-Math.abs(wave-.78)/.21);
          const h=-D*bowl**1.46*(1+fleck*.084)+D*.218*lip**1.5*(1+fleck*.4);
          if(h===0)continue;
          if(!samples){samples=new Float32Array(121);this.cells.set(index,samples);}
          const k=v*11+u,old=samples[k];
          // Keep the elevated steel decks and their approaches passable.
          const floor=!map.trench&&!map.desert&&Math.abs(X)<=51?-.89:-4.8;
          samples[k]=Math.max(floor,Math.min(.84,h<0?old+h*(old<0?.66:1):old<0?old:Math.max(old,h)));
        }
        if(samples)this.tiles[(i/10|0)+(j/10|0)*16]=this.stamp;
      }
    this.count++;map.revision++;
    return true;
  }
}

// Every raised lip and excavated cell is interpolated on the same diagonal
// as the movement sampler. Coastline boundaries remain straight.
// Far batches share the exact border of any neighbouring fine tile. Inside
// each quadrant a fan replaces the thousands of triangles of nearby ground.
export function frontRidge(map,t,Mesh){
  if(!map.trench&&!map.desert&&Math.abs(t.x)<100)return t.land;
  const m=new Mesh(),at=(x,z)=>[x,map.height(x,z),z];
  for(let z=t.z-50;z<=t.z;z+=50)for(let x=t.x-50;x<=t.x;x+=50){
    const rim=[],center=at(x+25,z+25);
    function edge(a,b,dx,dz,outer){
      for(let j=0;j<50;j+=10){
        const u=a+dx*j,v=b+dz*j;
        const k=Math.floor((u+dx*5-dz*3+800)/10)+160*Math.floor((v+dz*5+dx*3+600)/10);
        const n=outer?(map.earth.cells.has(k)?1:map.fineCells?.[k]?2:10):10;
        for(let q=0;q<10;q+=n)rim.push(at(u+dx*q,v+dz*q));
      }
    }
    edge(x,z,1,0,z<t.z);edge(x+50,z,0,1,x===t.x);
    edge(x+50,z+50,-1,0,z===t.z);edge(x,z+50,0,-1,x<t.x);
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length];
      const k=(a[0]+a[2]+b[0]+b[2]-2*(center[0]+center[2]))*.02;
      m.tri(a,b,center,0xffffff,Math.min(1,.95-(a[1]+b[1]-2*center[1])*k*.0037));
    }
  }
  return {...m.pack(),ground:true};
}
export function frontGroundEdit(map,t,Mesh){
  if(!map.earth)return;
  const version=map.earth.tiles[t.index];
  if((t.dig||0)===version)return;
  t.fine=t.coarse=t.distant=t.sparse=null;
  t.dig=version;t.trim=t.timber=t.verge=t.local=t.groves=null;
  if(!t.cleanLand){
    t.cleanLand=t.land;t.cleanFar=t.horizon;t.cleanPaint=t.paint;
  }
  if(!version){
    t.land=t.cleanLand;t.horizon=t.cleanFar;t.paint=t.cleanPaint;t.rubble=null;
    return;
  }
  const ground=new Mesh(),rubble=new Mesh(),earth=map.earth;
  const p=(x,z,sea)=>[x,sea?.12:map.height(x,z),z];
  function cell(x,z,u,v,fine){
    const mx=(x+u)*.5,mz=(z+v)*.5,wet=map.wet(mx,mz);
    const A=p(x,z,wet),B=p(u,z,wet),C=p(x,v,wet),D=p(u,v,wet);
    const h=fine&&!wet?earth.sample(mx,mz):0;
    const tilt=(D[1]-A[1])/(u-x);
    const light=wet?1:Math.min(1.08,Math.max(.5,(map.trench?.96:.94)-tilt*.18));
    const scorch=Math.max(0,Math.min(1,Math.abs(h)*3.8));
    const tint=h<0?((255-96*scorch)<<16)|((255-124*scorch)<<8)|(255-139*scorch):
      h>.018?0xffeacb:0xffffff;
    ground.tri(A,B,C,tint,light);ground.tri(B,C,D,tint,light);
    if(h>.08&&Math.abs(Math.sin(x*21.28+z*.724))>.67){
      const s=.126+Math.abs(Math.sin(x+z*43.661))*.195;
      rubble.setOrigin(mx,map.height(mx,mz)-.08,mz);
      rubble.cone(0,-.09,0,s*1.3,.08,s+.17,0x625240,4);
    }
  }
  for(let j=t.z-50;j<t.z+50;j+=10)for(let i=t.x-50;i<t.x+50;i+=10){
    const idx=(i+800)/10+(j+600)*16,changed=earth.cells.has(idx);
    const s=changed?1:map.fineCells?.[idx]?2:10;
    for(let z=j;z<j+10;z+=s)for(let x=i;x<i+10;x+=s){
      const split=!map.trench&&!map.desert&&s===10&&[-283,-257,257,283].find(q=>q>z&&q<z+s);
      if(split){cell(x,z,x+s,split,false);cell(x,split,x+s,z+s,false);}
      else cell(x,z,x+s,z+s,changed);
    }
  }
  t.land={...ground.pack(),ground:true};
  t.horizon=frontRidge(map,t,Mesh);t.rubble=rubble.pack();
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
  if(!game.map.earth.dig(point,kind))return false;
  const r=FRONT_PITS[kind][0]+2;
  // Settle even stationary objects and exit points in the simulation tick.
  for(const list of [game.cars,game.actors,game.zones,game.boxes,game.mines,game.depots,game.chargesOnMap]){
    for(const a of list)if(Math.abs(a.x-point.x)<r&&Math.abs(a.z-point.z)<r)
      a.y=game.map.height(a.x,a.z);
  }
  game.stats.craters++;return true;
}
