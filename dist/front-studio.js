import {patinaAtlas} from './patina.js';
import {gloveStyles} from './textiles.js';
// A small studio for the deployment screen and cached software poses.
// Draw the real indexed meshes. Nothing here runs in the gameplay frame loop.
const saltStamps=new WeakMap();
function saltStamp(map){
  const image=map?.image;
  if(!image?.getContext)return null;
  if(!saltStamps.has(image)){
    const {width:w,height:h}=image;
    const rgba=image.getContext('2d').getImageData(0,0,w,h).data;
    saltStamps.set(image,{w,h,rgba});
  }
  return saltStamps.get(image);
}
const printLight=x=>Math.min(255,Math.max(0,x));
export function saltBake(T,root,width,height,options={}){
  const {studio=false,vehicle=false,reverse=false,actor=false,paint=null,glove='charcoal'}=options;
  const pattern=paint?saltStamp(paint.map):null;
  const swatch=gloveStyles.find(item=>item.id===glove&&glove!=='charcoal');
  const textile=swatch?[swatch.carbon,swatch.panel,swatch.ink].map(hex=>new T.Color(hex)):null;
  const paintRGB=paint?.inks.map(v=>[v.r,v.g,v.b]);
  const dye=new T.Color(),thread=new T.Color(.78,.81,.76);
  root.updateWorldMatrix(true,true);
  const list=[],stickers=[],pt=new T.Vector3(),norm=new T.Vector3(),nm=new T.Matrix3();
  const orient=new T.Matrix4(),bounds=new T.Box3();
  if(studio){
    const yaw=actor?(reverse?-.59:options.bust?2.856:2.6):vehicle?(reverse?2.49:-.70):(reverse?-1.21:1.256);
    const spin=(options.turn||0)*Math.PI/12;
    const tilt=(actor ? .06 : vehicle ? .29 : .228)+(options.tilt||0)*.272;
    orient.makeRotationFromEuler(new T.Euler(tilt,yaw+spin,vehicle||actor?0:.074,'ZXY'));
    orient.multiply(root.matrixWorld.clone().invert());
  }
  root.traverseVisible(m=>{
    if(!m.isMesh||!m.material?.visible||m.material.opacity<.06||!m.geometry?.attributes.position)return;
    const transform=orient.clone().multiply(m.matrixWorld);
    const data={m,transform,stamp:saltStamp(m.material.map)};
    if(data.stamp)stickers.push(data);
    else{
      list.push(data);
      if(studio){
        const p=m.geometry.attributes.position;
        for(let k=0;k<p.count;k++)bounds.expandByPoint(pt.fromBufferAttribute(p,k).applyMatrix4(transform));
      }
    }
  });
  const center=new T.Vector3(),size=new T.Vector3();
  let f=height*.5/Math.tan(27*Math.PI/180),far=0,shiftX=0,shiftY=0;
  if(studio){
    if(!bounds.isEmpty()){bounds.getCenter(center);bounds.getSize(size);}
    // Leave room for the closest face at end-on inspection angles.
    f=Math.max(size.x,size.y,size.z*1.75,.1)*5;
    far=f*Math.min(width*.932/Math.max(size.x,.01),height*.886/Math.max(size.y,.01));
    if(options.bust){
      // Orbit a point on the chest instead of the complete silhouette.
      // The long focal distance prevents the hands from hiding the face.
      center.set(0,1.401,-.048).applyMatrix4(root.matrixWorld).applyMatrix4(orient);
      f=4.8;far=f*height/.926;
      // Preserve a close portrait without clipping the crown or gear as
      // the shoulders turn. Only the bottom is intentionally cropped.
      let left=0,right=0,top=0;
      for(const {m,transform} of list){
        const p=m.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          pt.fromBufferAttribute(p,i).applyMatrix4(transform).sub(center);
          const k=far/Math.max(.05,f-pt.z);
          left=Math.min(left,pt.x*k);right=Math.max(right,pt.x*k);top=Math.max(top,pt.y*k);
        }
      }
      const scale=Math.min(1,width*.938/Math.max(1,right-left),height*.66/Math.max(1,top));
      far*=scale;
      shiftX=Math.min(width*.469-right*scale,Math.max(0,-width*.469-left*scale));
      shiftY=Math.max(0,top*scale-height*.464);
    }
  }
  // Magnify before rasterization so the viewer reveals actual geometry
  // and surface texture at every zoom level, including the drag preview.
  let originX=width*.5+shiftX,originY=height*.5+shiftY;
  if(studio&&options.frame){
    const {zoom,x,y}=options.frame;
    far*=zoom;
    originX+=width*x+(zoom-1)*shiftX;
    // The equipment stage is slightly shorter than the turntable.
    originY+=width*(566/1024)*y+(zoom-1)*shiftY;
  }
  const out=document.createElement('canvas');
  out.width=width;out.height=height;
  const ctx=out.getContext('2d'),img=ctx.createImageData(width,height),pixels=img.data;
  const depth=new Float32Array(width*height),surface=new Uint8Array(width*height);
  let x0=width,x1=-1,y0=height,y1=-1;
  const vertexBuffer=new Map();
  for(const {m,transform,stamp} of [...list,...stickers]){
    const {attributes,index}=m.geometry;
    const {position,normal,color,uv,visor}=attributes,material=m.material,base=material.color;
    const n=index?index.count:position.count,metal=material.metalness>.2,glass=material.isShaderMaterial;
    const masked=pattern&&metal,crest=paint&&m.name==='Skin relief';
    const film=metal&&attributes.finishCode&&!options.draft?patinaAtlas(T).image.data:null;
    const lens=glass&&uv&&material.isShaderMaterial;
    const fabric=!options.draft&&!masked&&!vehicle&&!glass&&!metal&&!stamp;
    const woven=fabric?new Float32Array(position.count*2):null;
    const coords=film?new Float32Array(position.count*2):null;
    let pts=vertexBuffer.get(position);
    if(!pts||!pts.mat.equals(transform)){
      const p=new Float32Array(position.count*8);
      nm.getNormalMatrix(transform);
      for(let i=0,j=0;i<position.count;i++,j+=8){
        pt.fromBufferAttribute(position,i).applyMatrix4(transform).sub(center);
        const z=(studio?f:0)-pt.z;
        if(z<.012)continue;
        const inv=1/z,mul=inv*(studio?far:f);
        p[j]=originX+pt.x*mul;p[j+1]=originY-pt.y*mul;p[j+2]=inv;
        if(stamp&&uv){p[j+6]=uv.getX(i)*inv;p[j+7]=(1-uv.getY(i))*inv;continue;}
        let r=(base?.r??.047)*(color?color.getX(i):1);
        let g=(base?.g??.129)*(color?color.getY(i):1);
        let b=(base?.b??.169)*(color?color.getZ(i):1);
        if(lens){p[j+6]=(uv.getX(i)*2-1)*inv;p[j+7]=(uv.getY(i)*2-1)*inv;}
        if(masked){
          const tr=paint.transform;
          p[j+6]=(position.getZ(i)-tr.x)*tr.y*inv;
          p[j+7]=(.5-(position.getY(i)+position.getX(i)*.44+tr.w)*tr.z)*inv;
        }else if(crest){
          [r,g,b]=paintRGB[2];
        }else if(textile&&material.roughness>.77&&!actor&&!vehicle){
          const f=position.getX(i)*26+position.getZ(i)*12,t=position.getY(i)*23;
          const print=Math.sin(f*2.41+t*4)*.22+Math.sin(f*12-t)*.171;
          const intensity=.213*r+.715*g+.072*b;
          const panel=Math.min(1,Math.max(0,(intensity-.013)*17+print));
          dye.copy(textile[0]).lerp(textile[1],panel);
          dye.multiplyScalar(Math.min(1.13,.68+intensity*7));
          if(r-b>.042)dye.copy(textile[2]);
          else if(intensity>.15)dye.lerp(thread,.5);
          r=dye.r;g=dye.g;b=dye.b;
        }
        if(vehicle&&!options.draft){
          p[j+6]=(position.getX(i)+position.getZ(i)*.739)*inv;
          p[j+7]=(position.getY(i)+position.getZ(i)*.24)*inv;
        }
        if(woven){
          const u=position.getX(i),v=position.getY(i),w=position.getZ(i);
          const stride=actor?1:1.8;
          woven[i*2]=(u+.741*w-.164*v)*stride*inv;
          woven[i*2+1]=(v-.424*w+.283*u)*stride*inv;
        }
        if(actor&&!options.draft){
          const u=position.getX(i)+position.getZ(i)*.76,v=position.getY(i)-position.getZ(i)*.36;
          const patch=Math.sin(56*u+1.8*Math.sin(51*v))+.69*Math.cos(66*v)+.34*Math.sin(119*(v+u));
          const weight=Math.abs(r-b)<.147?1+.12*patch:1;
          r*=weight;g*=weight;b*=weight;
        }
        if(normal)norm.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
        else norm.set(0,0,1);
        const flip=vehicle&&norm.z<0?-1:1;
        const nx=norm.x*flip,ny=norm.y*flip,nz=norm.z*flip;
        // Two broad strip lights, a warm top, and blue skylight along bevels.
        const key=Math.max(0,-.48*nx+.808*ny+.34*nz);
        const fill=Math.max(0,.86*nx+.44*ny-.26*nz);
        const reflect=Math.max(0,2*nz*ny),rim=(1-Math.abs(nz))**3;
        const strip=Math.max(0,1-Math.abs(reflect-.69)*3.7);
        const value=.38+.84*key+.23*ny+.24*fill+(studio?.23:.04);
        const shine=(metal?1:vehicle?.56:glass?1.45:.19)*
          (8+24*reflect+38*strip*strip+31*rim+33*fill**4+52*Math.max(0,-.29*nx+.62*ny+.728*nz)**14);
        const light=Math.max(.18,value);
        p[j+3]=253*Math.sqrt(r*light)+shine*.77+key*5;
        p[j+4]=249*Math.sqrt(g*light)+shine*.91+3;
        p[j+5]=235*Math.sqrt(b*light)+shine+8+fill*7;
        if(visor?.getX(i)>.5){
          const sky=Math.min(1,Math.max(0,.47+reflect*1.81));
          const gleam=98*Math.max(0,1-3.17*Math.abs(reflect-.38-.21*nx))+44*rim;
          for(let k=3;k<=5;k++)p[j+k]=p[j+k]*(.45+.6*sky)+gleam;
        }
      }
      pts={p,mat:transform,weave:woven};vertexBuffer.set(position,pts);
    }
    const p=pts.p,idx=index?.array;
    if(film){
      for(let i=0;i<position.count;i++){
        const inv=p[i*8+2]*2142,px=position.getX(i),py=position.getY(i),pz=position.getZ(i);
        coords[2*i]=(pz+.772*px)*inv;coords[2*i+1]=(py+.469*px)*inv;
      }
    }
    for(let k=0;k<n;k+=3){
      const a=(idx?idx[k]:k)*8,b=(idx?idx[k+1]:k+1)*8,c=(idx?idx[k+2]:k+2)*8;
      const iz=p[a+2],bz=p[b+2],cz=p[c+2];
      const finish=film?attributes.finishCode.getX(a>>3):0;
      const isVisor=actor&&visor?.getX(a>>3)>.5;
      const weave=pts.weave;
      if(!iz||!bz||!cz)continue;
      const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
      const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),right=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5));
      const top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5));
      if(right<left||bottom<top)continue;
      const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(Math.abs(det)<.00001||stamp&&det>0)continue;
      const du=(cy-ay)/det,dv=(ay-by)/det,eu=(ax-cx)/det,ev=(bx-ax)/det;
      for(let y=top;y<=bottom;y++){
        let u=(left+.5-ax)*du+(y+.5-ay)*eu,v=(left+.5-ax)*dv+(y+.5-ay)*ev;
        for(let x=left,i=width*y+left;x<=right;x++,i++,u+=du,v+=dv){
          const w=1-u-v;
          if(u<-.00001||v<-.00001||w<-.00001)continue;
          const d=iz*w+bz*u+cz*v;
          if(d<depth[i]*(stamp?.99902:1))continue;
          const j=i*4;
          if(stamp){
            const sx=Math.min(stamp.w-1,(stamp.w*(p[a+6]*w+p[b+6]*u+p[c+6]*v)/d)|0);
            const sy=Math.min(stamp.h-1,(stamp.h*(p[a+7]*w+p[b+7]*u+p[c+7]*v)/d)|0);
            const t=(sy*stamp.w+sx)*4,mix=stamp.rgba[t+3]/255*material.opacity;
            if(!mix||!depth[i])continue;
            for(let l=0;l<3;l++)pixels[j+l]+=(stamp.rgba[t+l]-pixels[j+l])*mix;
            continue;
          }
          depth[i]=d;surface[i]=glass||isVisor?3:metal||vehicle?2:1;
          pixels[j]=p[a+3]*w+p[b+3]*u+p[c+3]*v;
          pixels[j+1]=p[a+4]*w+p[b+4]*u+p[c+4]*v;
          pixels[j+2]=p[a+5]*w+p[b+5]*u+p[c+5]*v;
          if(weave){
            const U=(weave[a>>2]*w+weave[b>>2]*u+weave[c>>2]*v)/d;
            const V=(weave[(a>>2)+1]*w+weave[(b>>2)+1]*u+weave[(c>>2)+1]*v)/d;
            if(isVisor){
              const strip=Math.max(0,1-Math.abs(V-.195-.154*U)*402);
              const ray=Math.max(0,1-Math.abs(U+.74*V-.066)*82);
              const reflection=37*strip+41*ray;
              pixels[j]+=reflection*.74;pixels[j+1]+=reflection*.93;pixels[j+2]+=reflection;
            }else{
              // Warp and weft are measured in the rigid part's coordinates.
              const u0=U*312,v0=V*327,stitch=Math.sin(u0*4.29)*Math.sin(v0*3.47);
              const noise=(((Math.floor(u0)^Math.imul(Math.floor(v0),173))*17133767)>>>23)/512-.5;
              const patch=Math.sin(47*U+1.53*Math.cos(52*V))+.58*Math.sin(91*V)+.45*Math.sin(94*U+31*V);
              const bright=actor&&Math.abs(pixels[j+2]-pixels[j])<90;
              const wear=(bright?(patch>.71?-.1:patch<-.68?.064:0):0)+.054*noise+.052*stitch;
              for(let k=0;k<3;k++)pixels[j+k]*=1+wear;
            }
          }
          if(vehicle&&!options.draft){
            const U=(p[a+6]*w+p[b+6]*u+p[c+6]*v)/d,V=(p[a+7]*w+p[b+7]*u+p[c+7]*v)/d;
            // Dried silt along the lower hull, less wear on the glass.
            const grit=(((Math.floor(U*113)^Math.imul(Math.floor(V*119),257)) * 18412711)>>>23)/512;
            const blue=pixels[j+2]-pixels[j];
            const broad=Math.sin(U*4.3+V*3.2)+Math.cos(7*V-U)+.48*Math.sin(U*18.2+V*8);
            const line=Math.cos(U*104+18*Math.sin(V*.3+U))*.36+Math.sin(V*28+U)*.65;
            const wear=blue>27?.32:1;
            const soil=wear*Math.max(0,Math.min(1,(1.04-V)*1.35+grit*.53-.29+line*.079));
            const stain=1+wear*(line*.036+grit*.052-.021+(broad>1.02?.042:broad<-.64?-.069:0));
            pixels[j]=pixels[j]*stain+soil*(129-pixels[j])*.41;
            pixels[j+1]=pixels[j+1]*stain+soil*(108-pixels[j+1])*.41;
            pixels[j+2]=pixels[j+2]*stain+soil*(85-pixels[j+2])*.41;
          }
          if(masked){
            const X=(p[a+6]*w+p[b+6]*u+p[c+6]*v)/d,Y=(p[a+7]*w+p[b+7]*u+p[c+7]*v)/d;
            const pos=(Math.floor((X-Math.floor(X))*pattern.w)+Math.floor((Y-Math.floor(Y))*pattern.h)*pattern.w)*4;
            const color=pattern.rgba[pos]/255,metal=pattern.rgba[pos+1]/255,seam=pattern.rgba[pos+2]/255;
            const tone=(pixels[j]+2*pixels[j+1]+pixels[j+2])*.25;
            const blend=Math.min(.963,.16+tone*.011);
            for(let k=0;k<3;k++){
              let value=paintRGB[0][k]*(1-color)+paintRGB[1][k]*color;
              value=value*(1-metal)+metal*paintRGB[2][k];
              value=value*(1-seam)+seam*paintRGB[3][k];
              const dye=Math.sqrt(value)*(119+tone*1.09+seam*55);
              pixels[j+k]=pixels[j+k]*(1-blend)+dye*blend;
            }
          }
          if(film){
            const u0=(coords[a>>2]*w+coords[b>>2]*u+coords[c>>2]*v)/d;
            const v0=(coords[(a>>2)+1]*w+coords[(b>>2)+1]*u+coords[(c>>2)+1]*v)/d;
            const q=4*((Math.floor(u0)&511)+((Math.floor(v0)&511)<<9));
            const hardware=finish!==3&&finish!==7&&finish!==1;
            const luma=(film[q]-128)*.088+(film[q+1]-128)*.15+(film[q+3]-128)*.029;
            const mark=hardware?film[q+2]*.238:0;
            const gain=finish===7?.52:finish===3?.78:finish===5?1.119:finish===4?1.13:.964;
            const fibre=finish===1?Math.sin(u0*.91+4*Math.sin(v0*.019))*12:0;
            const knit=finish===6&&((u0+.7*v0)&7)<3&&((u0-.7*v0)&7)<3?21:0;
            const patina=luma*(hardware?.78:.49)+mark*.86+fibre*.84+knit*.79;
            pixels[j]=pixels[j]*gain+patina;pixels[j+1]=pixels[j+1]*gain+patina;
            pixels[j+2]=pixels[j+2]*gain+patina+(finish===5?7:0);
          }else if(lens){
            // Two softboxes and a warm lower horizon reflected across a
            // curved lens. Sample in model UVs to follow the turntable.
            const lx=(p[a+6]*w+p[b+6]*u+p[c+6]*v)/d,ly=(p[a+7]*w+p[b+7]*u+p[c+7]*v)/d;
            const r=Math.sqrt(lx*lx+ly*ly),h=ly-.407*lx+.13*r*r;
            const glint=109*Math.exp(-((h-.487)**2)*117)+58*Math.exp(-((h-.274)**2)*35);
            const warm=71*Math.exp(-((h+.581)**2)*36),edge=1-.69*Math.max(0,(r-.759)*4.1);
            const rim=Math.max(0,1-Math.abs(r-.91)*47)*79;
            pixels[j]=(12+warm+.55*glint)*edge+rim;
            pixels[j+1]=(37+16*h+glint+.38*warm)*edge+rim;
            pixels[j+2]=(52+29*h+1.28*glint+.62*warm)*edge+rim;
          }
          pixels[j+3]=255;
          if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
        }
      }
    }
  }
  if(studio&&options.draft){ctx.putImageData(img,0,0);return out;}
  // Depth-aware contact shading. Work in opposite pairs to distinguish a
  // smooth sloping panel from a recessed edge. Outside the crop is sky.
  const offsets=[1,width,2+width,1-2*width,4+3*width,3-4*width,10-2*width,2+10*width,13+10*width,10-13*width];
  const origin=pixels.slice(),limit=vehicle?.083:actor?.094:.159;
  for(let y=y0;y<=y1;y++)for(let x=x0,i=y*width+x;x<=x1;x++,i++){
    const z=depth[i];if(!z)continue;
    const j=i*4,cloth=surface[i]===1,glass=surface[i]===3;
    const room=Math.min(x,y,width-x-1,height-y-1);
    const count=room>=13?10:room>=10?8:room>=4?6:room>=2?4:room>=1?2:0;
    let ao=0,edge=0;
    for(let k=0;k<count;k++){
      const n=offsets[k];
      const a=depth[i+n]/z-1,b=depth[i-n]/z-1;
      const weight=k<4?1:k<8?.81:.59;
      const ramp=k<4?.00091:.0023;
      const close=a>ramp&&a<limit?a:0,back=b>ramp&&b<limit?b:0;
      // Remove the plane gradient only for locally continuous surfaces.
      const bend=Math.max(0,close+back+(a<0&&a>-.011?a:0)+(b<0&&b>-.011?b:0));
      ao+=weight*Math.min(1,bend*(k<4?131:61));
      if(k<2&&b<-.0037)edge+=b<-.25?.63:1;
    }
    const rnd=(Math.imul((x*173)^Math.imul(y,1361),1597334677)>>>24)/255;
    const grain=(rnd-.5)*(cloth?7:glass?2:4);
    const line=edge*(cloth?6:vehicle?17:13)*(rnd+.61);
    const contact=1-ao*(glass?.025:cloth?.056:.059);
    const inner=room>0,lo=inner?i-1:i,hi=inner?i+1:i;
    const up=inner?i-width:i,down=inner?i+width:i;
    const open=+!depth[lo]+ +!depth[hi]+ +!depth[up]+ +!depth[down];
    // Single-pixel details remain visible. Smooth stair steps along a
    // diagonal without leaking pixels from the far edge of a cropped view.
    if(open)pixels[j+3]=255-Math.min(119,open===1?32:open*43);
    const contrast=Math.max(Math.abs(origin[lo*4+1]-origin[hi*4+1]),Math.abs(origin[up*4+1]-origin[down*4+1]));
    const smooth=inner&&!open&&contrast>48;
    for(let k=0;k<3;k++){
      const base=origin[j+k];
      const value=smooth?base*.80+.05*(origin[lo*4+k]+origin[hi*4+k]+origin[up*4+k]+origin[down*4+k]):base;
      const tint=(k===2?2:k===0?.85:1.04)*Math.min(1,ao*.26);
      pixels[j+k]=printLight((value-84)*1.062*contact+84*contact+grain+line+tint);
    }
  }
  if(studio){ctx.putImageData(img,0,0);return out;}
  if(x1<0)return {out,x:0,y:0,w:0,h:0};
  x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);
  out.width=Math.min(width,x1+2)-x0;out.height=Math.min(height,y1+2)-y0;
  ctx.putImageData(img,-x0,-y0);
  return {out,x:x0/width,y:y0/height,w:out.width/width,h:out.height/height};
}


// Convert an unindexed world prop only on a garage selection. Pre-baked
// daylight is lifted slightly for the neutral studio lighting.
export function saltDisplayMesh(T,batch){
  const g=new T.BufferGeometry(),colours=new Float32Array(batch.xyz.length);
  for(let i=0;i<batch.rgb.length;i+=3){
    for(let j=0;j<3;j++){
      const value=Math.min(1,batch.rgb[i+j]/230)**2,k=i*3+j;
      colours[k]=colours[k+3]=colours[k+6]=value;
    }
  }
  g.setAttribute('position',new T.BufferAttribute(batch.xyz,3));
  g.setAttribute('color',new T.BufferAttribute(colours,3));g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true}));
}
