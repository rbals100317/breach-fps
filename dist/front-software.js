import {saltScanBuffer} from './front-pixels.js';
import {saltGrain} from './front-surface.js';
import {saltBake} from './front-studio.js';
// Small, opaque triangle backend for machines with WebGL disabled. Uses a
// reciprocal depth buffer, perspective-correct ground coordinates and near
// clipping. Both paths consume the same mesh and the same camera.
// Match the accelerated path byte for byte. Interpolating two 8-bit
// channels simultaneously keeps each partial sum in its own 16-bit lane.
export function saltBlendTexels(a,b,f){
  const lo=256-f;
  const rb=(Math.imul(a&0xff00ff,lo)+Math.imul(b&0xff00ff,f))>>>8;
  const g=((a&0xff00)*lo+(b&0xff00)*f)>>>8;
  return (rb&0xff00ff)|(g&0xff00);
}
export class SaltRaster {
  constructor(canvas,ground,sheet,opaque=false){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',opaque?{alpha:false,desynchronized:true}:undefined);
    if(ground){
      this.grain=saltGrain();
      const img=ground.getContext('2d').getImageData(0,0,ground.width,ground.height);
      this.tex=new Uint32Array(img.data.buffer);this.tw=ground.width;this.th=ground.height;
    }
    if(sheet){
      const image=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height);
      this.atlas=new Uint32Array(image.data.buffer);this.aw=sheet.width;
    }
    this.fogR=178;this.fogG=203;this.fogB=210;
    this.curve=Uint8Array.from({length:768},(_,i)=>i&255);
    this.acceleration=saltScanBuffer(this);
    this.points=Array.from({length:7},()=>new Float64Array(5));
  }
  // Prepare one horizontal lookup per column. The original panorama is
  // read exactly once on creation, including while the vehicle FOV changes.
  panorama(source,w,h,x,y,span,q){
    if(this.sky?.length!==w*h)this.sky=new Uint32Array(w*h);
    else this.sky.fill(0);
    if(this.column?.length!==w){
      this.column=new Int32Array(w);this.mixX=new Uint8Array(w);
    }
    this.horizon=source;this.elevation=y;this.vertical=1/q;
    for(let i=0;i<w;i++){
      const u=(i+.5-x)*source.width/span-.5,k=Math.floor(u);
      this.column[i]=(k%source.width+source.width)%source.width;
      this.mixX[i]=(u-k)*256;
    }
  }
  // Fill only uncovered pixels. Cache samples as they are exposed, so
  // a vehicle moving past the camera cannot leave gaps in the skyline.
  backdrop(){
    const {w,h,horizon,sky,pixels,column,mixX}=this;
    const src=horizon.pixels,stride=horizon.width,rows=horizon.height;
    const lerp=(a,b,t)=>0xff000000|saltBlendTexels(a,b,t);
    for(let j=0,k=0;j<h;j++){
      const v=(j+.5-this.elevation)*this.vertical-.5;
      const t=Math.max(0,Math.min(rows-1,v)),a=Math.floor(t);
      const s=a*stride,b=Math.min(a+1,rows-1)*stride,f=(t-a)*256|0;
      for(let i=0;i<w;i++,k++){
        if(pixels[k])continue;
        if(sky[k]){pixels[k]=sky[k];continue;}
        const x=column[i],y=x+1===stride?0:x+1,u=mixX[i];
        pixels[k]=sky[k]=v>rows-.5?0xffbeb89c:
          lerp(lerp(src[s+x],src[s+y],u),lerp(src[b+x],src[b+y],u),f);
      }
    }
  }
  setLight(light,ground,sheet){
    // Always read from the original artwork. Grade the two texture banks
    // in place once, never on every redraw or in a full-screen pass.
    const dusk=light==='sunset',cloud=light==='cloud',moon=light==='moon';
    this.night=moon;
    [this.fogR,this.fogG,this.fogB]=moon?[46,70,101]:dusk?[242,163,128]:cloud?[163,186,199]:[178,203,210];
    const table=this.curve;
    for(let i=0;i<256;i++){
      table[i]=moon?i*.39+3:dusk?Math.min(255,i*(.89+i*.00117)+3):cloud?i*.78+5:i;
      table[i+256]=moon?i*.51+8:dusk?i*.756+4:cloud?i*.882+5:i;
      table[i+512]=moon?i*.71+15:dusk?i*.66+21:cloud?Math.min(255,i*.961+11):i;
    }
    for(const [c,memory] of [[ground,this.tex],[sheet,this.atlas]]){
      if(!c)continue;
      const ctx=c.getContext('2d',{willReadFrequently:true}),rows=256;
      for(let y=0;y<c.height;y+=rows){
        const pixels=ctx.getImageData(0,y,c.width,Math.min(rows,c.height-y)).data;
        if(dusk||cloud||moon)for(let j=0;j<pixels.length;j+=4){
          pixels[j]=table[pixels[j]];pixels[j+1]=table[pixels[j+1]+256];pixels[j+2]=table[pixels[j+2]+512];
        }
        memory.set(new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.length/4),y*c.width);
      }
    }
    this.baseZ=this.baseInk=null;
  }
  begin(w,h,cam,layer=false,resume=false){
    if(this.w!==w||this.h!==h){
      this.w=this.canvas.width=w;this.h=this.canvas.height=h;
      const n=w*h,a=this.acceleration;
      this.scan=a&&n<=a.capacity?a.scan:null;
      this.copy=false;
      if(this.scan){
        const bytes=new Uint8ClampedArray(a.buffer,0,4*n);
        this.pixels=new Uint32Array(a.buffer,0,n);this.depth=new Float32Array(a.buffer,a.depth,n);
        this.img=null;
        if(typeof ImageData!=='undefined'){
          try{this.img=new ImageData(bytes,w,h);}catch{}
        }
        this.img??=this.ctx.createImageData(w,h);
        if(this.img.data.buffer!==a.buffer)this.copy=bytes;
      }else{
        this.img=this.ctx.createImageData(w,h);
        this.pixels=new Uint32Array(this.img.data.buffer);this.depth=new Float32Array(n);
      }
      this.pitch=Math.ceil(w/8);this.floor=new Float32Array(this.pitch*Math.ceil(h/8));
      this.baseZ=this.baseInk=null;
    }
    if(resume&&this.baseZ){
      this.depth.set(this.baseZ);this.pixels.set(this.baseInk);
    }else{
      this.depth.fill(0);
      this.pixels.fill(0);
    }
    this.occlude=false;this.rejected=0;this.floor.fill(0);
    this.camera=cam;
    this.f=h*.5/Math.tan(cam.fov*.5);this.sy=Math.sin(cam.yaw);this.cy=Math.cos(cam.yaw);
    this.sp=Math.sin(cam.pitch);this.cp=Math.cos(cam.pitch);this.layer=layer;
    this.near=layer?.015:.1;
    this.sx=w*.5/this.f;this.slope=h*.5/this.f;
  }
  // Resolve the same soft silhouettes used by WebGL onto the depth
  // buffer, after saving any reusable backdrop. Reconstruct the hit in
  // world space so a nearby wall, wheel or boot never receives a shadow
  // from the ground behind it. Heights are sampled once per occupied cell.
  contacts(foot,map){
    if(!foot?.on||this.layer)return 0;
    const {pixels,depth,w,h,f,camera,cy,sy,cp,sp}=this;
    const x=(camera.x-foot.x)*4-.5,z=(camera.z-foot.z)*4-.5;
    const data=foot.data,heights=this.floorHeights??=new Float32Array(256*256);
    heights.fill(NaN);
    const light=foot.mood===2?.61:this.night?.68:.91;
    // The footprint is soft. Resolve at half linear resolution on large
    // surfaces, and depth-test each neighbour across silhouette edges.
    const step=w*h>125000?2:1;
    const stepX=-sy*step/f,stepZ=cy*step/f;
    const blend=(i,n)=>{
      const c=pixels[i];
      pixels[i]=0xff000000|((c&255)*(1-1.08*n))|((((c>>8)&255)*(1-.979*n))<<8)|((((c>>16)&255)*(1-.74*n))<<16);
      touched++;
    };
    const right=(.5-.5*w)/f;
    let touched=0;
    for(let j=0;j<h;j+=step){
      const up=(h*.5-j-.5)/f,front=cp-up*sp,rise=sp+up*cp;
      if(rise>.59)continue;
      let dx=front*cy-right*sy,dz=front*sy+right*cy;
      for(let k=j*w,end=k+w;k<end;k+=step,dx+=stepX,dz+=stepZ){
        const inv=depth[k];
        if(inv<.0213)continue;
        const d=1/inv,u=x+dx*d*4,v=z+dz*d*4;
        if(u<1||v<1||u>=254||v>=254)continue;
        const a=u|0,b=v|0,i=b*256+a;
        const A=data[i],B=data[i+1],C=data[i+256],D=data[i+257];
        if(!(A|B|C|D))continue;
        const U=u-a,V=v-b;
        const value=(A+U*(B-A))*(1-V)+(C+U*(D-C))*V;
        if(value<2)continue;
        const nearest=i+(U>=.5?1:0)+(V>=.5?256:0);
        let floor=heights[nearest];
        if(floor!==floor){
          const X=foot.x+((nearest&255)+.5)*.25,Z=foot.z+((nearest>>8)+.5)*.25;
          floor=heights[nearest]=map.height(X,Z);
        }
        const gap=Math.abs(camera.y+rise*d-floor);
        if(gap>=.3)continue;
        const pigment=light*value/255*Math.min(1,(.3-gap)*5)*Math.min(1,(47-d)*.118);
        blend(k,pigment);
        if(step===2){
          const delta=.12*inv*inv+.003*inv;
          if(k+1<end&&Math.abs(depth[k+1]-inv)<delta)blend(k+1,pigment);
          if(j+1<h){
            if(Math.abs(depth[k+w]-inv)<delta)blend(k+w,pigment);
            if(k+1<end&&Math.abs(depth[k+w+1]-inv)<delta)blend(k+w+1,pigment);
          }
        }
      }
    }
    return touched;
  }
  remember(){
    this.baseZ??=new Float32Array(this.depth.length);
    this.baseInk??=new Uint32Array(this.pixels.length);
    this.baseZ.set(this.depth);this.baseInk.set(this.pixels);
  }
  finish(){
    if(this.horizon&&!this.layer&&this.sky.length===this.pixels.length)this.backdrop();
    if(this.copy)this.img.data.set(this.copy);
    this.ctx.putImageData(this.img,0,0);
  }
  // Query only screen blocks touched by a distant bounding volume. A
  // positive minimum means every pixel in that block already has a nearer
  // surface. It remains conservative as later draws can only add depth.
  hidden(box){
    const {x,y,z}=this.camera;
    const dx=box.x-x,dy=box.y-y,dz=box.z-z;
    const forward=dx*this.cy+dz*this.sy;
    const depth=forward*this.cp+dy*this.sp;
    const ax=Math.abs(this.cy),az=Math.abs(this.sy),ap=Math.abs(this.sp);
    const span=box.w*ax+box.d*az;
    const rz=span*this.cp+box.h*ap,near=depth-rz;
    if(near<22)return false;
    const rx=box.w*az+box.d*ax,ry=box.h*this.cp+span*ap;
    const hx=dz*this.cy-dx*this.sy,hy=forward*this.sp-dy*this.cp;
    const {w,h,f}=this,far=depth+rz;
    const u=Math.max(0,Math.floor((hx-rx)*f/(hx>rx?far:near)+w*.5-.01))>>3;
    const v=Math.max(0,Math.floor((hy-ry)*f/(hy>ry?far:near)+h*.5-.01))>>3;
    const U=Math.min(w-1,Math.ceil((hx+rx)*f/(hx< -rx?far:near)+w*.5+.01))>>3;
    const V=Math.min(h-1,Math.ceil((hy+ry)*f/(hy< -ry?far:near)+h*.5+.01))>>3;
    const key=1/(near-.01),grid=this.floor,buffer=this.depth;
    for(let j=v;j<=V;j++)for(let i=u;i<=U;i++){
      const block=j*this.pitch+i;
      if(grid[block]>key)continue;
      const X=i*8,Y=j*8;
      if(X+8>w||Y+8>h)return false;
      let d=Infinity;
      for(let b=Y*w+X,last=b+w*8;b<last;b+=w){
        d=Math.min(d,buffer[b],buffer[b+1],buffer[b+2],buffer[b+3],buffer[b+4],buffer[b+5],buffer[b+6],buffer[b+7]);
        if(d<=key)return false;
      }
      grid[block]=d;
    }
    this.rejected++;
    return true;
  }
  scenery(props,terrain,sight){
    // Resolve nearby silhouettes first, then test distant terrain and
    // facades against actual coverage including cut-out trees.
    let i=0,j=0;
    while(i<props.length&&props[i].range<120*120)this.draw(props[i++],sight);
    while(j<terrain.length&&terrain[j].range<171*171)this.draw(terrain[j++],sight);
    this.occlude=true;
    while(i<props.length||j<terrain.length){
      const b=j===terrain.length||i<props.length&&props[i].range<terrain[j].range?props[i++]:terrain[j++];
      if(!this.hidden(b.bounds))this.draw(b,sight);
    }
    this.occlude=false;
  }
  // Clip only triangles crossing the camera plane. Scratch vertices are reused.
  draw(batch,sight){
    const {xyz,rgb,uv}=batch,a=this.acceleration;
    this.fastRun=!!(this.scan&&!this.layer&&xyz.length&&xyz.length<=a.xyz.length&&
      xyz instanceof Float32Array&&rgb instanceof Uint8Array&&(!uv||uv instanceof Uint16Array));
    if(this.fastRun){
      a.xyz.set(xyz);a.rgb.set(rgb);if(uv)a.uv.set(uv);
      // Texture banks are graded on a lighting change. Apply the same
      // transfer only to untextured triangles in the accelerated path.
      if(this.night&&!batch.ground)for(let i=0;i<rgb.length;i+=3){
        if(uv&&uv[i*2])continue;
        a.rgb[i]=this.curve[rgb[i]];
        a.rgb[i+1]=this.curve[256+rgb[i+1]];
        a.rgb[i+2]=this.curve[512+rgb[i+2]];
      }
    }
    if(!sight||batch.inside&&!this.occlude||!batch.clusters){
      this.slice(batch,0,batch.xyz.length,!!batch.inside);
      return;
    }
    for(const cluster of batch.clusters){
      const state=batch.inside?1:sight.check(cluster);
      if(state>=0&&(!this.occlude||!this.hidden(cluster)))this.slice(batch,cluster.start,cluster.end,state===1);
    }
  }
  slice(batch,first,end,inside){
    const {xyz,rgb,ground,uv}=batch;
    const {x,y,z}=this.camera,{sy,cy,sp,cp,sx,slope,near}=this;
    const pts=this.points;
    const u=this.tw/1600,v=this.th/1200;
    for(let i=first;i<end;i+=9){
      if(this.fastRun){
        const flags=(ground?1:0)|(uv?2:0)|(inside?4:0);
        i=this.acceleration.run(i/9,end/9,flags,this.w,this.h,this.tex.byteOffset,this.tw,this.tex.length,
          this.atlas.byteOffset,this.aw,this.atlas.length,this.fogR,this.fogG,this.fogB,x,y,z,sy,cy,sp,cp,sx,slope,near,this.f,u,v)*9;
        if(i>=end)return;
      }
      const j=i/3;
      const textured=ground?1:uv&&this.atlas&&uv[j*2]?2:0;
      let mask=31,clip=false;
      for(let k=0,n=i;k<3;k++,n+=3){
        const a=xyz[n]-x,b=xyz[n+1]-y,c=xyz[n+2]-z;
        const p=pts[k],forward=a*cy+c*sy;
        const dx=p[0]=c*cy-a*sy,dy=p[1]=b*cp-forward*sp,d=p[2]=forward*cp+b*sp;
        if(ground){p[3]=(xyz[n]+800)*u;p[4]=(xyz[n+2]+600)*v;}
        else if(textured===2){p[3]=uv[2*(j+k)];p[4]=uv[2*(j+k)+1];}
        if(inside)continue;
        mask&=(d<near?1:0)|(dx< -d*sx?2:0)|(dx>d*sx?4:0)|(dy< -d*slope?8:0)|(dy>d*slope?16:0);
        if(d<near)clip=true;
      }
      if(!inside&&mask)continue;
      const r=rgb[j],g=rgb[j+1],b=rgb[j+2];
      if(!clip){this.triangle(pts[0],pts[1],pts[2],r,g,b,textured);continue;}
      let count=3;
      for(let k=0;k<3;k++){
        const p=pts[k],q=pts[(k+1)%3];
        if(p[2]>=near){pts[count].set(p);count++;}
        if((p[2]<near)!==(q[2]<near)){
          const t=(near-p[2])/(q[2]-p[2]),v=pts[count++];
          for(let a=0;a<5;a++)v[a]=p[a]+(q[a]-p[a])*t;
        }
      }
      for(let k=5;k<count;k++)this.triangle(pts[3],pts[k-1],pts[k],r,g,b,textured);
    }
  }
  triangle(a,b,c,r,g,blue,textured){
    const w=this.w,h=this.h,f=this.f,depth=this.depth,pix=this.pixels;
    // Sort in projected Y once. One edge spans the whole triangle,
    // the opposing edge changes slope at most once.
    if(a[1]*b[2]<b[1]*a[2]){const t=b;b=a;a=t;}
    if(b[1]*c[2]<c[1]*b[2]){const t=c;c=b;b=t;}
    if(a[1]*b[2]<b[1]*a[2]){const t=b;b=a;a=t;}
    const ia=1/a[2],ib=1/b[2],ic=1/c[2];
    const y0=h*.5-a[1]*f*ia,y2=h*.5-c[1]*f*ic;
    const minY=Math.max(0,Math.ceil(y0-.5)),maxY=Math.min(h-1,Math.floor(y2-.5));
    if(maxY<minY)return;
    const x0=a[0]*f*ia+w*.5,x1=b[0]*f*ib+w*.5,x2=c[0]*f*ic+w*.5;
    if(Math.floor(Math.min(x0,x1,x2)+.5)===Math.floor(Math.max(x0,x1,x2)+.5))return;
    const y1=h*.5-b[1]*f*ib,ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,area=ax*by-bx*ay;
    if(Math.abs(area)<(textured===1||this.layer ? .00001 : .42))return;
    const du=by/area,dv=-ay/area;
    const dz=(ib-ia)*du+(ic-ia)*dv;
    const ab=ay?ax/ay:0,ac=bx/by,bc=y1===y2?0:(x2-x1)/(y2-y1);
    const az=(ic-ia)/by;
    let au=0,av=0,tx=0,ty=0,zu=0,zv=0;
    if(textured){
      au=a[3]*ia;av=a[4]*ia;
      const cu=c[3]*ic-au,cv=c[4]*ic-av;
      tx=(b[3]*ib-au)*du+cu*dv;ty=(b[4]*ib-av)*du+cv*dv;
      zu=cu/by;zv=cv/by;
    }
    const distance=(a[2]+b[2]+c[2])/2268;
    const haze=this.layer?0:1-Math.exp(-distance*distance);
    const cr=this.curve[r],cg=this.curve[g+256],cb=this.curve[blue+512];
    const color=(255<<24)|((cb+(this.fogB-cb)*haze)<<16)|((cg+(this.fogG-cg)*haze)<<8)|((cr+(this.fogR-cr)*haze)|0);
    const tex=textured===2?this.atlas:this.tex,tw=textured===2?this.aw:this.tw,br=r*(1-haze)/255;
    // Fixed-point red and blue occupy independent 16-bit lanes. Fog
    // stays in the same colour space as the palette and atlas.
    const intensity=Math.min(255,Math.round(br*256));
    const micro=this.grain;
    const leaves=textured===2&&a[4]>=1536;
    const rc=this.fogR*haze,gc=this.fogG*haze,bcFog=this.fogB*haze;
    const rbBias=((bcFog*256|0)<<16)+(rc*256|0),gBias=gc*256|0;
    const close=textured===1&&micro&&Math.min(a[2],b[2],c[2])<31;
    if(this.scan){
      this.scan(w,minY,maxY,textured?tex.byteOffset:0,tw,tex.length,color,intensity,rbBias,gBias,
        (leaves?1:0)|(close?2:0),x0,y0,x1,y1,ab,bc,ac,ia,az,dz,au,av,tx,ty,zu,zv);
      return;
    }
    for(let y=minY;y<=maxY;y++){
      const py=y+.5,v=py-y0;
      const long=x0+v*ac,short=py<y1?x0+v*ab:x1+(py-y1)*bc;
      const start=Math.max(0,Math.ceil(Math.min(long,short)-.50001)),end=Math.min(w-1,Math.floor(Math.max(long,short)-.49999));
      if(start>end)continue;
      const dx=start+.5-long;
      let iz=ia+az*v+dx*dz;
      if(!textured){
        for(let k=start+y*w,last=end+y*w;k<=last;k++,iz+=dz){
          if(iz<=depth[k])continue;
          depth[k]=iz;pix[k]=color;
        }
      }else{
        let tu=au+zu*v+dx*tx,tv=av+zv*v+dx*ty;
        for(let k=start+y*w,last=end+y*w;k<=last;k++,iz+=dz,tu+=tx,tv+=ty){
          if(iz<=depth[k])continue;
          const inv=1/iz,X=tu*inv,Y=tv*inv,index=Math.imul(Y,tw)+(X|0);
          let t=tex[index]|0;
          if(close&&iz>.032&&X>=0&&X<tw-1&&Y>=0&&index+tw+1<tex.length){
            const u=(X*256)&255,v=(Y*256)&255;
            const a=saltBlendTexels(t,tex[index+1],u),b=saltBlendTexels(tex[index+tw],tex[index+tw+1],u);
            t=saltBlendTexels(a,b,v);
          }
          if(leaves&&(t>>>24)<113)continue;
          const rb=((Math.imul(t&0xff00ff,intensity)+rbBias)>>>8)&0xff00ff;
          const green=((t>>>8&255)*intensity+gBias)&0xff00;
          let value=rb|green;
          if(close&&iz>.032){
            const amount=micro[((X*23)&255)+(((Y*23)&255)<<8)];
            // Reserve 32 code levels at either end so adding a signed
            // speckle can never carry into a neighbouring colour lane.
            if(((value&255)-32>>>0)<192&&(green-8192>>>0)<49152&&((rb>>16)-32>>>0)<192)value+=amount*65793;
          }
          depth[k]=iz;pix[k]=0xff000000|value;
        }
      }
    }
  }
}

// Bake a local view model once per loadout and zoom. The rig remains animated
// in WebGL, while software compositing uses a light-weight camera-space copy.
export function saltSnapshot(T,model,width,height,look){
  return saltBake(T,model.g,width,height,look);
}
