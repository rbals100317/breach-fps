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
    const yaw=actor?(reverse?-.65:2.6):vehicle?(reverse?2.49:-.70):(reverse?-1.21:1.256);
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
  let f=height*.5/Math.tan(27*Math.PI/180),far=0;
  if(studio){
    if(!bounds.isEmpty()){bounds.getCenter(center);bounds.getSize(size);}
    // Leave room for the closest face at end-on inspection angles.
    f=Math.max(size.x,size.y,size.z*1.75,.1)*5;
    far=f*Math.min(width*.932/Math.max(size.x,.01),height*.886/Math.max(size.y,.01));
  }
  const out=document.createElement('canvas');
  out.width=width;out.height=height;
  const ctx=out.getContext('2d'),img=ctx.createImageData(width,height),pixels=img.data;
  const depth=new Float32Array(width*height),surface=new Uint8Array(width*height);
  let x0=width,x1=-1,y0=height,y1=-1;
  const vertexBuffer=new Map();
  for(const {m,transform,stamp} of [...list,...stickers]){
    const {attributes,index}=m.geometry;
    const {position,normal,color,uv}=attributes,material=m.material,base=material.color;
    const n=index?index.count:position.count,metal=material.metalness>.2,glass=material.isShaderMaterial;
    const masked=pattern&&metal,crest=paint&&m.name==='Skin relief';
    let pts=vertexBuffer.get(position);
    if(!pts||!pts.mat.equals(transform)){
      const p=new Float32Array(position.count*8);
      nm.getNormalMatrix(transform);
      for(let i=0,j=0;i<position.count;i++,j+=8){
        pt.fromBufferAttribute(position,i).applyMatrix4(transform).sub(center);
        const z=(studio?f:0)-pt.z;
        if(z<.012)continue;
        const inv=1/z,mul=inv*(studio?far:f);
        p[j]=width*.5+pt.x*mul;p[j+1]=height*.5-pt.y*mul;p[j+2]=inv;
        if(stamp&&uv){p[j+6]=uv.getX(i)*inv;p[j+7]=(1-uv.getY(i))*inv;continue;}
        let r=(base?.r??.047)*(color?color.getX(i):1);
        let g=(base?.g??.129)*(color?color.getY(i):1);
        let b=(base?.b??.169)*(color?color.getZ(i):1);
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
      }
      pts={p,mat:transform};vertexBuffer.set(position,pts);
    }
    const p=pts.p,idx=index?.array;
    for(let k=0;k<n;k+=3){
      const a=(idx?idx[k]:k)*8,b=(idx?idx[k+1]:k+1)*8,c=(idx?idx[k+2]:k+2)*8;
      const iz=p[a+2],bz=p[b+2],cz=p[c+2];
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
          depth[i]=d;surface[i]=metal||vehicle?2:glass?3:1;
          pixels[j]=p[a+3]*w+p[b+3]*u+p[c+3]*v;
          pixels[j+1]=p[a+4]*w+p[b+4]*u+p[c+4]*v;
          pixels[j+2]=p[a+5]*w+p[b+5]*u+p[c+5]*v;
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
          pixels[j+3]=255;
          if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
        }
      }
    }
  }
  if(studio&&options.draft){ctx.putImageData(img,0,0);return out;}
  const offsets=[-1,1,-width,width,-width*3+2,width*3-2,3+width,-3-width,-width*7+3,6+width*4];
  const origin=pixels.slice();
  // Contact creases and tiny fibres stay locked to the cached artwork.
  for(let y=y0;y<=y1;y++)for(let x=x0,i=y*width+x;x<=x1;x++,i++){
    const z=depth[i];if(!z)continue;
    const j=i*4,cloth=surface[i]===1;
    let ao=0,edge=0;
    for(let k=0;k<offsets.length;k++){
      const delta=(depth[i+offsets[k]]-z)/z;
      if(delta>.002&&delta<.25)ao+=Math.min(1,delta*58);
      if((k===0||k===2)&&delta<-.004)edge++;
    }
    const rnd=(Math.imul((x*173)^Math.imul(y,1361),1597334677)>>>24)/255;
    const grain=(rnd-.5)*(cloth?16:10)+(cloth?((x+2*y)&3)*3-5:0);
    const line=edge*(cloth?7:14)*(rnd+.58);
    for(let k=0;k<3;k++){
      let value=origin[j+k];
      if(edge&&x>0&&y>0)value=.73*value+.135*(origin[j+k-4]||value)+.135*(origin[j+k-width*4]||value);
      pixels[j+k]=printLight(value*(1-.047*ao)+grain+line);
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
