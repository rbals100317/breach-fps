// One texel per metre. A structural edit changes just the old footprint and
// its projected shadow. Static hills, road paint and trees never get rebaked.
export class SaltShade {
  constructor(map,raster=null){
    this.revision=-1;this.raster=raster;
    this.data=new Uint8Array(1600*1200);
    this.items=[];
    for(const b of map.blocks){
      if(b.type==='rock')continue;
      const x=Math.max(0,Math.floor(800+b.x-b.w/2-b.h*.56-2));
      const z=Math.max(0,Math.floor(600+b.z-b.d/2-b.h*.78-2));
      const w=Math.min(1600,Math.ceil(800+b.x+b.w/2+2))-x;
      const d=Math.min(1200,Math.ceil(600+b.z+b.d/2+2))-z;
      const item={b,x,z,w,d,previous:null};
      // Save clean colours only under potential shadows, including overlaps.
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
    this.sync(map);
  }
  project(b){
    const x=800+b.x-b.w*.5,z=600+b.z-b.d*.5;
    const run=.56*b.h,rise=.78*b.h;
    for(let j=Math.max(0,Math.floor(z-rise));j<Math.min(1200,Math.ceil(z+b.d));j++){
      const from=Math.max(0,(z-j-.5)/rise),to=Math.min(1,(z+b.d-j-.5)/rise);
      const lo=Math.max(0,Math.floor(x-run*to)),hi=Math.min(1600,Math.ceil(x+b.w-run*from));
      if(hi>lo)this.data.fill(181,j*1600+lo,j*1600+hi);
    }
  }
  apply({x,z,w,d,clean}){
    const {tex,tw}=this.raster,scale=tw/1600;
    let k=0;
    for(let row=0;row<d*scale;row++){
      const base=1600*(z+Math.floor(row/scale))+x;
      let i=(z*scale+row)*tw+x*scale;
      for(let j=0;j<w*scale;j++,i++,k++){
        const c=clean[k];
        if(this.data[base+Math.floor(j/scale)]===255)tex[i]=c;
        else tex[i]=0xff000000|((c&255)*.71|0)|((((c>>8)&255)*.725)<<8)|((((c>>16)&255)*.78)<<16);
      }
    }
  }
  sync(map){
    if(this.revision===map.revision)return false;
    this.revision=map.revision;this.data.fill(255);
    for(const {b} of this.items){
      if(b.parts){for(const part of b.parts)this.project(part);}
      else this.project(b);
    }
    if(this.raster)for(const item of this.items){
      if(item.previous===item.b.parts)continue;
      item.previous=item.b.parts;this.apply(item);
    }
    return true;
  }
}
