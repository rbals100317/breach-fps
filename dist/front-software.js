import {saltGrain} from './front-surface.js';
import {saltBake} from './front-studio.js';
// Small, opaque triangle backend for machines with WebGL disabled. Uses a
// reciprocal depth buffer, perspective-correct ground coordinates and near
// clipping. Both paths consume the same mesh and the same camera.
export class SaltRaster {
  constructor(canvas,ground,sheet){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');
    if(ground){
      this.grain=saltGrain();
      const img=ground.getContext('2d').getImageData(0,0,ground.width,ground.height);
      this.tex=new Uint32Array(img.data.buffer);this.tw=ground.width;this.th=ground.height;
    }
    if(sheet){
      const image=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height);
      this.atlas=new Uint32Array(image.data.buffer);this.aw=sheet.width;
    }
    this.points=Array.from({length:7},()=>new Float64Array(5));
  }
  begin(w,h,cam,layer=false,resume=false){
    if(this.w!==w||this.h!==h){
      this.w=this.canvas.width=w;this.h=this.canvas.height=h;
      this.img=this.ctx.createImageData(w,h);this.pixels=new Uint32Array(this.img.data.buffer);this.depth=new Float32Array(w*h);
      this.baseZ=this.baseInk=null;
    }else if(resume&&this.baseZ){
      this.depth.set(this.baseZ);this.pixels.set(this.baseInk);
    }else{
      this.depth.fill(0);this.pixels.fill(0);
    }
    this.camera=cam;
    this.f=h*.5/Math.tan(cam.fov*.5);this.sy=Math.sin(cam.yaw);this.cy=Math.cos(cam.yaw);
    this.sp=Math.sin(cam.pitch);this.cp=Math.cos(cam.pitch);this.layer=layer;
    this.near=layer?.015:.1;
    this.sx=w*.5/this.f;this.slope=h*.5/this.f;
  }
  remember(){
    this.baseZ??=new Float32Array(this.depth.length);
    this.baseInk??=new Uint32Array(this.pixels.length);
    this.baseZ.set(this.depth);this.baseInk.set(this.pixels);
  }
  finish(){this.ctx.putImageData(this.img,0,0);}
  // Clip only triangles crossing the camera plane. Scratch vertices are reused.
  draw(batch,sight){
    if(!sight||batch.inside||!batch.clusters){
      this.slice(batch,0,batch.xyz.length,!!batch.inside);
      return;
    }
    for(const cluster of batch.clusters){
      const state=sight.check(cluster);
      if(state>=0)this.slice(batch,cluster.start,cluster.end,state===1);
    }
  }
  slice(batch,first,end,inside){
    const {xyz,rgb,ground,uv}=batch;
    const {x,y,z}=this.camera,{sy,cy,sp,cp,sx,slope,near}=this;
    const pts=this.points;
    const u=this.tw/1600,v=this.th/1200;
    for(let i=first,j=first/3;i<end;i+=9,j+=3){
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
    const distance=(a[2]+b[2]+c[2])/1620;
    const haze=this.layer?0:1-Math.exp(-distance*distance);
    const color=(255<<24)|((blue+(210-blue)*haze)<<16)|((g+(203-g)*haze)<<8)|((r+(178-r)*haze)|0);
    const tex=textured===2?this.atlas:this.tex,tw=textured===2?this.aw:this.tw,br=r*(1-haze)/255;
    // Fixed-point red and blue occupy independent 16-bit lanes. Fog
    // stays in the same colour space as the palette and atlas.
    const intensity=Math.min(255,Math.round(br*256));
    const micro=this.grain;
    const leaves=textured===2&&a[4]>=1536;
    const rc=178*haze,gc=203*haze,bcFog=210*haze;
    const rbBias=((bcFog*256|0)<<16)+(rc*256|0),gBias=gc*256|0;
    const close=textured===1&&micro&&Math.min(a[2],b[2],c[2])<31;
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
          const inv=1/iz,X=tu*inv,Y=tv*inv,t=tex[Math.imul(Y,tw)+(X|0)]|0;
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
