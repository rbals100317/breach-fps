// Small, opaque triangle backend for machines with WebGL disabled. Uses a
// reciprocal depth buffer, perspective-correct ground coordinates and near
// clipping. Both paths consume the same mesh and the same camera.
export class SaltRaster {
  constructor(canvas,ground,sheet){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');
    if(ground){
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
    const ia=1/a[2],ib=1/b[2],ic=1/c[2];
    const x0=a[0]*f*ia+w*.5,y0=h*.5-a[1]*f*ia;
    const x1=b[0]*f*ib+w*.5,y1=h*.5-b[1]*f*ib;
    const x2=c[0]*f*ic+w*.5,y2=h*.5-c[1]*f*ic;
    if((x0<.5&&x1<.5&&x2<.5)||(x0>w-.5&&x1>w-.5&&x2>w-.5))return;
    const minY=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),maxY=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)-.5));
    if(maxY<minY)return;
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,area=ax*by-bx*ay;
    if(Math.abs(area)<.00001)return;
    const du=by/area,dv=-ay/area,eu=-bx/area,ev=ax/area;
    const dz=(ib-ia)*du+(ic-ia)*dv;
    const au=a[3]*ia,bu=b[3]*ib-au,cu=c[3]*ic-au,av=a[4]*ia,bv=b[4]*ib-av,cv=c[4]*ic-av;
    const tx=bu*du+cu*dv,ty=bv*du+cv*dv;
    const ab=ay?ax/ay:0,ac=by?bx/by:0,bc=y1===y2?0:(x2-x1)/(y2-y1);
    const distance=(a[2]+b[2]+c[2])/1620;
    const haze=this.layer?0:1-Math.exp(-distance*distance);
    const color=(255<<24)|((blue+(210-blue)*haze)<<16)|((g+(203-g)*haze)<<8)|((r+(178-r)*haze)|0);
    const tex=textured===2?this.atlas:this.tex,tw=textured===2?this.aw:this.tw,br=r*(1-haze)/255;
    const rc=178*haze,gc=203*haze,bcFog=210*haze;
    for(let y=minY;y<=maxY;y++){
      const py=y+.5;
      let l=Infinity,m=-Infinity;
      if((py>=y0)!==(py>=y1))l=m=x0+(py-y0)*ab;
      if((py>=y0)!==(py>=y2)){const q=x0+(py-y0)*ac;l=Math.min(q,l);m=Math.max(q,m);}
      if((py>=y1)!==(py>=y2)){const q=x1+(py-y1)*bc;l=Math.min(q,l);m=Math.max(q,m);}
      const start=Math.max(0,Math.ceil(l-.50001)),end=Math.min(w-1,Math.floor(m-.49999));
      if(start>end)continue;
      const px=start+.5-x0,u=du*px+eu*(py-y0),v=dv*px+ev*(py-y0);
      let iz=ia+(ib-ia)*u+(ic-ia)*v,tu=au+bu*u+cu*v,tv=av+bv*u+cv*v;
      if(!textured){
        for(let k=start+y*w,last=end+y*w;k<=last;k++,iz+=dz){
          if(iz<=depth[k])continue;
          depth[k]=iz;pix[k]=color;
        }
      }else{
        for(let k=start+y*w,last=end+y*w;k<=last;k++,iz+=dz,tu+=tx,tv+=ty){
          if(iz<=depth[k])continue;
          const inv=1/iz,t=tex[((tv*inv)|0)*tw+((tu*inv)|0)];
          const noise=(Math.imul(k,1597334677)>>>29)-4;
          // Preserve the hue of the brightest window and signage texels.
          const rr=(t&255)*br+rc,gg=((t>>8)&255)*br+gc,bb=((t>>16)&255)*br+bcFog;
          const grain=textured===1?noise:0;
          depth[k]=iz;pix[k]=(255<<24)|((bb+grain)<<16)|((gg+grain)<<8)|((rr+grain)|0);
        }
      }
    }
  }
}

// Bake a local view model once per loadout and zoom. The rig remains animated
// in WebGL, while software compositing uses a light-weight camera-space copy.
export function saltSnapshot(T,model,width,height,zoom,left){
  const out=document.createElement('canvas'),raster=new SaltRaster(out);
  const origin={x:0,y:0,z:0,yaw:-Math.PI/2,pitch:0,fov:58*Math.PI/180};
  raster.begin(width,height,origin,true);
  const v=new T.Vector3(),col=new T.Color();
  model.g.updateMatrixWorld(true);
  model.g.traverseVisible(m=>{
    if(!m.isMesh||!m.geometry?.attributes.position||m.material?.opacity<.1)return;
    const {position,color}=m.geometry.attributes,index=m.geometry.index;
    const n=index?index.count:position.count,xyz=new Float32Array(n*3),rgb=new Uint8Array(n);
    const base=m.material?.color||new T.Color(.18,.23,.26);
    for(let i=0;i<n;i++){
      const k=index?index.getX(i):i;
      v.fromBufferAttribute(position,k).applyMatrix4(m.matrixWorld);v.toArray(xyz,i*3);
      if(i%3===2){
        const j=(i-2)*3,ax=xyz[j+3]-xyz[j],ay=xyz[j+4]-xyz[j+1],az=xyz[j+5]-xyz[j+2];
        const bx=xyz[j+6]-xyz[j],by=xyz[j+7]-xyz[j+1],bz=xyz[j+8]-xyz[j+2];
        const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
        const shade=.49+.93*Math.max(0,(ny-.52*nx+.37*nz)/(Math.hypot(nx,ny,nz)||1));
        if(color)col.fromBufferAttribute(color,k).multiply(base);
        else col.copy(base);
        col.multiplyScalar(shade).convertLinearToSRGB();
        rgb[i-2]=Math.min(255,col.r*255);rgb[i-1]=Math.min(255,col.g*255);rgb[i]=Math.min(255,col.b*255);
      }
    }
    raster.draw({xyz,rgb});
  });
  // Retain only the nonempty rectangle of each cached pose. Transparent
  // screen-sized copies used to dominate the overlay at high resolutions.
  let x0=width,x1=0,y0=height,y1=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(!raster.depth[y*width+x])continue;
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
  }
  x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);
  out.width=Math.max(1,Math.min(width,x1+2)-x0);
  out.height=Math.max(1,Math.min(height,y1+2)-y0);
  raster.ctx.putImageData(raster.img,-x0,-y0);
  return {out,x:x0/width,y:y0/height,w:out.width/width,h:out.height/height};
}

