import {frontIlluminant} from './front-night.js';
// One byte per metre. Each structure owns a small stamp, including a
// two-metre margin. Only stamps intersecting an edit can contribute to it.
export class SaltShade {
  constructor(map,raster=null,light='day'){
    const [dx,,dz]=frontIlluminant(light).shadow;
    this.dx=dx;this.dz=dz;
    const inv=1/Math.hypot(dx,dz);
    this.nx=dz*inv;this.nz=dx*inv;
    this.revision=-1;this.raster=raster;
    this.data=new Uint8Array(1600*1200).fill(255);
    this.items=[];
    for(const b of map.blocks){
      if(b.type==='rock')continue;
      const x=Math.max(0,Math.floor(800+b.x-b.w/2-b.h*dx-2));
      const z=Math.max(0,Math.floor(600+b.z-b.d/2-b.h*dz-2));
      const w=Math.min(1600,Math.ceil(800+b.x+b.w/2+2))-x;
      const d=Math.min(1200,Math.ceil(600+b.z+b.d/2+2))-z;
      const item={b,x,z,w,d,stamp:new Uint8Array(w*d)};
      if(raster){
        const scale=raster.tw/1600,width=w*scale;
        item.clean=new Uint32Array(width*d*scale);
        for(let i=0;i<d*scale;i++){
          const lo=(z*scale+i)*raster.tw+x*scale;
          item.clean.set(raster.tex.subarray(lo,lo+width),i*width);
        }
      }
      this.items.push(item);
    }
    for(const a of this.items)a.neighbours=this.items.filter(q=>
      q.x<a.x+a.w&&a.x<q.x+q.w&&q.z<a.z+a.d&&a.z<q.z+q.d);
    this.sync(map);
  }
  project({x,z,w,d,stamp},b){
    const u=b.x+800-x,v=b.z+600-z,W=b.w*.5,D=b.d*.5;
    const run=this.dx*b.h,rise=this.dz*b.h,{nx,nz}=this;
    const r=Math.min(1.65,.46+b.h*.063);
    for(let j=Math.max(0,Math.floor(v-D-rise-2));j<Math.min(d,v+D+2);j++){
      const dz=v-j-.5;
      // Distance to the six half-planes of the swept footprint. Project
      // the sloped edges onto their unit normal for an even penumbra.
      for(let i=Math.max(0,Math.floor(u-W-run-2));i<Math.min(w,u+W+2);i++){
        const dx=u-i-.5;
        const edge=Math.max(-dx-W,dx-W-run,-dz-D,dz-D-rise,
          Math.abs(nx*dx-nz*dz)-nx*W-nz*D);
        const rim=Math.max(Math.abs(dx)-W,Math.abs(dz)-D);
        if(edge>=r&&rim>1.7)continue;
        const t=Math.max(0,Math.min(1,.5-.5*edge/r));
        const occlusion=Math.max(0,Math.min(1,1-rim*.59));
        const alpha=255-79*t*t*(3-2*t)-34*occlusion*occlusion;
        const k=j*w+i;
        stamp[k]=Math.min(stamp[k],Math.round(alpha));
      }
    }
  }
  compose(item){
    const {x,z,w,d,neighbours,clean}=item;
    for(let j=z;j<z+d;j++)this.data.fill(255,1600*j+x,1600*j+x+w);
    for(const q of neighbours){
      const left=Math.max(x,q.x),right=Math.min(x+w,q.x+q.w);
      const bottom=Math.min(z+d,q.z+q.d);
      for(let j=Math.max(z,q.z);j<bottom;j++){
        let a=j*1600+left,b=(j-q.z)*q.w+left-q.x;
        for(let i=left;i<right;i++,a++,b++)this.data[a]=Math.min(this.data[a],q.stamp[b]);
      }
    }
    if(!clean)return;
    const {tex,tw}=this.raster,scale=tw/1600;
    let k=0;
    for(let row=0;row<d*scale;row++){
      const base=1600*(z+Math.floor(row/scale))+x;
      let i=(z*scale+row)*tw+x*scale;
      for(let j=0;j<w*scale;j++,i++,k++){
        const c=clean[k],a=(255-this.data[base+Math.floor(j/scale)])/255;
        tex[i]=!a?c:0xff000000|((c&255)*(1-a*1.12)|0)|((((c>>8)&255)*(1-a))<<8)|((((c>>16)&255)*(1-a*.73))<<16);
      }
    }
  }
  // A disturbed patch replaces road paint and markings with exposed
  // material. Keep a clean copy of just the edited cells so rebuilding
  // a shadow never blends soil into itself, even over multiple rounds.
  prepareSoil(map,dirty){
    if(!this.raster||!map.earth)return [];
    const {tex,tw}=this.raster,earth=map.earth,scale=tw/1600,width=scale*10;
    const cache=this.earthCache??=new Map(),changed=[];
    for(const [id,cell] of cache){
      const {x,z,base,clean}=cell;
      const exists=earth.cells.has(id);
      if(exists&&cell.stamp===earth.versions[id]&&!dirty.some(b=>x<b.x+b.w&&x+10>b.x&&z<b.z+b.d&&z+10>b.z))continue;
      for(let j=0;j<width;j++)
        tex.set(clean.subarray(j*width,(j+1)*width),base+tw*j);
      if(!exists)cache.delete(id);
      else{cell.stamp=earth.versions[id];changed.push(cell);}
    }
    for(const [id] of earth.cells){
      if(cache.has(id))continue;
      const x=id%160*10,z=Math.floor(id/160)*10;
      const cell={id,x,z,stamp:earth.versions[id],base:(x+tw*z)*scale,clean:new Uint32Array(width*width)};
      cache.set(id,cell);changed.push(cell);
    }
    return changed;
  }
  paintSoil(map,{x,z,base,clean}){
    const {tex,tw,curve}=this.raster,scale=tw/1600,width=scale*10;
    const color=map.desert?[158,119,84]:map.trench?[111,88,66]:[125,103,74];
    const red=curve?.[color[0]]??color[0],green=curve?.[256+color[1]]??color[1],blue=curve?.[512+color[2]]??color[2];
    for(let j=0,k=0;j<width;j++){
      const v=(j+.5)/scale;
      for(let i=0,b=base+tw*j;i<width;i++,k++,b++){
        const u=(i+.5)/scale,pixel=clean[k]=tex[b];
        const h=map.earth.sample(x+u-800,z+v-600);
        const amount=Math.min(.976,h<0?-h*2.08:h*1.73);
        if(amount<.015)continue;
        const mix=1-amount;
        const hash=Math.imul(b^(b>>>15),0x67b1259f)>>>24;
        const shade=this.data[(z+Math.floor(v))*1600+x+Math.floor(u)];
        const level=amount*(.83+hash*.00122)*(.16+.84*shade/255);
        tex[b]=0xff000000|((pixel&255)*mix+red*level)|((((pixel>>8)&255)*mix+green*level)<<8)|((((pixel>>16)&255)*mix+blue*level)<<16);
      }
    }
  }
  sync(map){
    if(this.revision===map.revision)return false;
    this.revision=map.revision;
    const dirty=[];
    for(const item of this.items){
      const b=item.b;
      if(item.ready&&item.previous===b.parts)continue;
      item.ready=true;item.previous=b.parts;item.stamp.fill(255);
      if(b.parts){for(const part of b.parts)this.project(item,part);}
      else this.project(item,b);
      dirty.push(item);
    }
    const soil=this.prepareSoil(map,dirty);
    for(const item of dirty)this.compose(item);
    for(const cell of soil)this.paintSoil(map,cell);
    this.redrawn=dirty.length;
    return !!dirty.length||!!soil.length;
  }
}

// A 64 m patch anchored to the world grid. An 8-bit mask combines soft
// projected silhouettes by maximum opacity and follows the terrain in
// the ground pass. It needs no camera, shadow-map render or new draw call.
const contactRays=['day','sunset','cloud','moon'].map(light=>{
  const [x,,z]=frontIlluminant(light).shadow,k=light==='cloud'?-2.32:-4;
  return {dx:x*k,dz:z*k};
});
export class SaltContact {
  constructor(){
    this.data=new Uint8Array(256*256);
    this.on=false;this.x=0;this.z=0;
  }
  capsule(x,z,X,Z,r,opacity){
    const radius=r*4,soft=.81,outer=(radius+soft)**2;
    const lowX=Math.max(0,Math.floor(Math.min(x,X)-radius-soft));
    const lowZ=Math.max(0,Math.floor(Math.min(z,Z)-radius-soft));
    const highX=Math.min(255,Math.ceil(Math.max(x,X)+radius+soft));
    const highZ=Math.min(255,Math.ceil(Math.max(z,Z)+radius+soft));
    const u=X-x,v=Z-z,k=1/Math.max(.0001,u*u+v*v);
    const inner=Math.max(0,radius-soft)**2,gain=opacity/(outer-inner);
    for(let j=lowZ;j<=highZ;j++){
      const b=j+.5-z;
      for(let i=lowX;i<=highX;i++){
        const a=i+.5-x,t=Math.max(0,Math.min(1,(a*u+b*v)*k));
        const d=(a-t*u)**2+(b-t*v)**2;
        if(d>=outer)continue;
        const at=i+256*j;
        const s=d<inner?opacity:gain*(outer-d);
        if(s>this.data[at])this.data[at]=s;
      }
    }
  }
  update(game,cam,quality,scale,mood){
    if(cam.overview||quality==='low'||scale<.81){
      this.on=false;return false;
    }
    const x=2*Math.round((cam.x+14*Math.cos(cam.yaw))/2)-32;
    const z=2*Math.round((cam.z+14*Math.sin(cam.yaw))/2)-32;
    if(this.on&&this.x===x&&this.z===z&&game.tick===this.tick&&game===this.game&&mood===this.mood)return false;
    this.x=x;this.z=z;this.on=true;this.game=game;this.tick=game.tick;this.mood=mood;
    this.data.fill(0);
    const {dx,dz}=contactRays[mood]||contactRays[0];
    for(const a of game.actors){
      if(!a.alive||a.car)continue;
      const u=4*(a.x-x),v=4*(a.z-z);
      if(u< -13||v< -13||u>269||v>269)continue;
      const stride=Math.min(1,a.move*.18)*Math.sin(a.step)*.34;
      const c=Math.cos(a.yaw),s=Math.sin(a.yaw),jump=a.jump||0;
      const lift=(a.crouch?.61:1)+jump,torso=lift+.38;
      const toeX=4*(stride*c-.156*s),toeZ=4*(stride*s+.156*c);
      const hipX=u+lift*dx,hipZ=v+lift*dz;
      const shoulderX=u+torso*dx,shoulderZ=v+torso*dz;
      for(let j=-1;j<2;j+=2){
        const i=u+j*toeX+dx*jump,k=v+j*toeZ+dz*jump;
        this.capsule(i,k,hipX,hipZ,.144,79);
        if(jump<.12)this.capsule(i,k,i+c,k+s,.157,132);
      }
      this.capsule(hipX,hipZ,shoulderX,shoulderZ,.331,106);
      this.capsule(shoulderX,shoulderZ,u+(lift+.72)*dx,v+(lift+.72)*dz,.199,92);
      this.capsule(shoulderX,shoulderZ,shoulderX+3.8*c,shoulderZ+3.8*s,.119,73);
    }
    for(const a of game.cars){
      if(a.hp<=0)continue;
      const u=(a.x-x)*4,v=(a.z-z)*4;
      if(u< -31||v< -31||u>287||v>287)continue;
      const r=a.type==='vector'?1.69:a.type==='carrier'?1.24:a.type==='medic'?1.11:.95;
      const l=r>1.3?6.1:r>1?5.7:4.7,c=l*Math.cos(a.yaw),s=l*Math.sin(a.yaw);
      this.capsule(u-c,v-s,u+c,v+s,r,129);
      for(let j=1;j<=2;j++){
        const h=j*.43*a.h;
        this.capsule(u-c+dx*h,v-s+dz*h,u+c*.77+dx*h,v+s*.77+dz*h,r*(1-j*.103),j===1?101:84);
      }
    }
    return true;
  }
}
