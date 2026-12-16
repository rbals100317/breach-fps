import {saltEnamel,saltEnamelRelief,saltCuff} from './edition.js';
import {tailorWrist,tailorFront,tailorArm,tailorLeg} from './front-tailor.js';
import {CAST_COLORS,castRegalia,castCuffs,frontWardrobe} from './regalia.js';
import {bindPatina,surfaceCode} from './patina.js';
import {castPanels,reliefForms} from './relief.js';
import {detailPass} from './finish.js';
import {createTextiles} from './textiles.js';
import {rightGloves} from './gloves.js';
import {supportGlove} from './palm.js';
import {createFootwork} from './locomotion.js';
import {pulseArt} from './flair.js';
import {applyInertia} from './hands.js';
import {createCloseMotion,createRibbon,motionRamp} from './motion.js';
import {bladeArt,BLADE_KEYS} from './blades.js';
import {createSkinRack} from './skins.js';
import {UTILITIES,GEAR_KEYS} from './utility.js';
import {WEAPONS} from './core.js';
// Artist-authored silhouette ratios for the seven fictional models. Pivoting
// the body at the hand keeps the gloves aligned when its proportions change.
// Top pieces have their own seat plane, so the base stays in contact with
// the body, independent of the width, length or height of the upper detail.
// Adjust the art in a single local space, including labels, animated panels,
// optical overlays and remote silhouettes. Keep the existing animation clock.
const modelFit={
 ar:     {body:[.629,.719,1.302],top:[.056,.87,.88,.95],aim:.07843},
 swift:  {body:[.634,.705,1.364],top:[.061,.77,.87,.82],aim:.05734},
 sniper: {body:[.655,.734,1.248],top:[.081,.74,.75,.79],aim:.08301},
 nival:  {body:[.641,.711,1.190],top:[.081,.67,.71,.72],aim:.07999},
 forge:  {body:[.609,.691,1.294],top:[.098,.81,.88,.87],aim:.07447},
 pistol: {body:[.634,.737,1.329],top:[.051,.85,.75,.89],aim:.03905},
 crown:  {body:[.611,.712,1.345],top:[.055,.87,.76,.85],aim:.03713}
};
function artPivot(T,x,y,z,sx,sy,sz){
 return new T.Matrix4().makeScale(sx,sy,sz).setPosition(x*(1-sx),y*(1-sy),z*(1-sz));
}

// Original game-only silhouettes. Geometry is merged by pose group to minimise draw calls.
import {bevelLibrary,shadeGarment,outfitDetail} from './sculpt.js';
export function modelFactory(T,audit,editions={},customArt=null){
 const bevelPart=bevelLibrary(T);
 const room={value:new T.Vector4(1,.49,0,1)};
 function reflectedLight(strength=1,warmth=.49,angle=0){
  room.value.set(strength,warmth,Math.sin(angle),Math.cos(angle));
 }
 const skins=createSkinRack(T,[...Object.keys(WEAPONS),...BLADE_KEYS,...Object.keys(editions)]);
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,v=(x,y,z)=>new T.Vector3(x,y,z);
 const dotShell=new T.SphereGeometry(.5,6,4);
 // The ends of piping and cuff rings sit inside their parent fabric.
 const piping=new T.CylinderGeometry(.5,.5,1,4,1,true);
 const binding=new T.CylinderGeometry(.5,.5,1,8,1,true);
 const steel=0x41474c,edge=0x53595b,carbon=0x26282b,black=0x17191c,canvas=0x595c4b,thread=0x817c68;
 const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0});
 const coating=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.42});
 const crowd=new T.MeshLambertMaterial({vertexColors:true});
 for(const mat of [fabric,coating]){
  mat.customProgramCacheKey=()=>mat===fabric?'cloth':'coating';
  mat.onBeforeCompile=function(s){
   s.vertexShader='varying vec3 texPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntexPos=position;');
   if(mat===coating){
    s.fragmentShader='varying vec3 texPos;\n'+s.fragmentShader;
    bindPatina(T,s,this.userData.field,room);return;
   }
   s.fragmentShader='varying vec3 texPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 local=vec2(texPos.x-texPos.z*.73,texPos.y+texPos.z*.52);
   float n=fract(sin(dot(floor(local*1520.),vec2(3.113,48.781)))*1373.);
   float worn=sin(local.x*320.)*cos(local.y*245.+sin(local.x*12.));
   float pixelWidth=length(fwidth(local));
    float resolved=1.-smoothstep(.00037,.0024,pixelWidth);
    diffuseColor.rgb*=1.+(n-.5)*.2*resolved+.048*worn;
   diffuseColor.rgb*=.92+.12*smoothstep(-.08,.06,texPos.y);
   `+(mat===fabric?'diffuseColor.rgb*=.96+.11*sin(1650.*local.x)*sin(1920.*local.y);float dye=sin(local.x*201.+sin(local.y*111.))+sin(local.y*167.+2.*cos(local.x*103.))+sin(local.x*317.+local.y*278.);diffuseColor.rgb*=1.-.2*smoothstep(.25,.51,dye)+.095*smoothstep(1.4,1.55,-dye);':
    ''));
   if(mat===fabric){
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 pores=vec2(local.x+.374*local.y,local.y-.21*local.x);
     float weaveSlope=.5+.5*sin(pores.x*1637.)*cos(pores.y*1374.);
     float shadePatch=smoothstep(.012,.055,diffuseColor.g);
     vec3 eye=normalize(vViewPosition);
     vec3 fiberNormal=normalize(normal+vec3(.047*(weaveSlope-.5),.046*(n-.5),0.)*resolved);
     float softSheen=pow(max(0.,dot(reflect(-eye,fiberNormal),normalize(vec3(-.42,.68,.7)))),15.);
     outgoingLight*=.89+.16*shadePatch;
     outgoingLight+=vec3(.061,.072,.078)*softSheen*(.83-.53*shadePatch);
     float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
     float meshFade=1.-smoothstep(.00034,.00186,length(fwidth(local)));
     float weave=.52+.48*sin(2590.*local.x+1310.*local.y)*cos(2230.*local.y-1760.*local.x);
     float binding=smoothstep(.023,.076,diffuseColor.g);
     outgoingLight*=1.+(.19*weave-.085)*meshFade;
     float leatherEdge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),4.);
     vec3 clothBand=vec3(.069,.095,.123)*(fresnel+.36*leatherEdge);
     outgoingLight*=.88+.15*binding;
     outgoingLight+=clothBand*(.73+.61*binding);
     outgoingLight+=vec3(.019,.021,.023)*(1.-binding)*pow(max(normal.y,0.),4.);
     #include <opaque_fragment>
    `);
   }
  };
 }
 const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,12,9),low=new T.SphereGeometry(.5,9,6),tube=new T.CylinderGeometry(.5,.5,1,32),tubeLow=new T.CylinderGeometry(.5,.5,1,8);
 const up=v(0,1,0);
 // Use a separate vertex transform for sleeve fabric. The wrist band stays
 // the same size while the folded cloth takes up changes in reach.
 const textiles=createTextiles(T),rawCloth=fabric.onBeforeCompile;
 const neutral=fabric.clone(),cuffFabric=fabric.clone();
 neutral.customProgramCacheKey=()=> 'unprinted-canvas';
 neutral.onBeforeCompile=rawCloth;
 fabric.onBeforeCompile=shader=>{rawCloth(shader);textiles.bind(shader);};
 cuffFabric.customProgramCacheKey=()=> 'cuff-twill';
 cuffFabric.onBeforeCompile=shader=>{
  rawCloth(shader);textiles.bind(shader,true);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float reach=length(modelMatrix[1].xyz);
   float bandScale=clamp(.425/max(.18,reach),.54,1.64);
   float release=1.-smoothstep(.15,.59,position.y);
   transformed.y+=min(.158,position.y)*(bandScale-1.)*release;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Printed panels follow the cloth. Filter the secondary weave and
   // stitching on grazing surfaces to avoid shimmering while moving.
   float sleeve=smoothstep(.166,.20,texPos.y);
   vec2 cloth=vec2(atan(texPos.x,texPos.z+.00001)*.054,texPos.y*.43);
   float aa=max(.0003,length(fwidth(cloth))*.65);
   float tape=abs(cloth.x+.024+.005*sin(29.*cloth.y));
   float seam=1.-smoothstep(.003-aa,.003+aa,tape);
   float twill=sin(561.*(cloth.x-cloth.y))*cos(491.*cloth.y);
   float wrinkle=sin(cloth.y*98.+.83*cos(cloth.x*43.)+1.8*sin(cloth.x*18.+cloth.y*7.));
    float herringbone=sin(1250.*(cloth.y+.26*abs(fract(cloth.x*56.)-.5)/56.));
    float fold=(.093*twill+.052*herringbone)*(1.-smoothstep(.001,.006,aa))+.089*wrinkle;
    float seamStitch=(1.-smoothstep(.00028,.00076+aa,abs(tape-.00465)))*smoothstep(.18,.42,fract(cloth.y*223.));
   vec2 cells=floor(cloth*vec2(122.,143.));
   float tiles=fract(sin(dot(cells,vec2(94.1,281.16)))*911.663);
   float camo=.81+.11*step(.38,tiles)+.11*step(.79,tiles);
   float embroidery=1.-smoothstep(.0018-aa,.0018+aa,abs(tape-.009));
   vec3 clothDye=outgoingLight*vec3(.70,.83,1.04)*(camo+fold);
       clothDye=mix(clothDye,clothDye*.24,seam);
    clothDye+=vec3(.08,.096,.085)*seamStitch*(1.-smoothstep(.0004,.0017,aa));
   clothDye+=vec3(.076,.121,.164)*embroidery*(1.-smoothstep(.101,.19,cloth.y));
   outgoingLight=mix(outgoingLight,clothDye,sleeve);
   #include <opaque_fragment>
  `);
 };
 function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
 // Bake a low-resolution occupancy volume once per display mesh. The shader
 // samples its filtered levels just above the surface for soft contact shading.
 function contactVolume(parts){
  const W=34,H=68,D=176,N=W*H*D,field=new Uint8Array(N);
  const from=v(-.17,-.34,-1.34),step=.01;
  for(const b of parts){
   const {min:a,max:c}=b;
   const x0=Math.max(0,Math.round((a.x-from.x)/step)),x1=Math.min(W,Math.round((c.x-from.x)/step));
   const y0=Math.max(0,Math.round((a.y-from.y)/step)),y1=Math.min(H,Math.round((c.y-from.y)/step));
   const z0=Math.max(0,Math.round((a.z-from.z)/step)),z1=Math.min(D,Math.round((c.z-from.z)/step));
   for(let z=z0;z<z1;z++)for(let y=y0;y<y1;y++){
    const i=(z*H+y)*W;field.fill(255,i+x0,i+x1);
   }
  }
  const tex=new T.Data3DTexture(field,W,H,D);
  tex.format=T.RedFormat;tex.unpackAlignment=1;tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
 }

 function batch(parent,mat=crowd,key){
  const shells=audit&&mat===coating?[]:null;
  const localBox=[],extents=[],code=[],parts=[];
  const inset=[],lenses=[];
  function accentLayer(draw){
   const i=idx.length;
   draw();
   for(let j=i;j<idx.length;j++)inset.push(idx[j]);
   idx.length=i;
  }
  const pos=[],norm=[],rgb=[],idx=[],obj=new T.Object3D(),nm=new T.Matrix3(),q=v(0,0,0);
  let transform=null;
  function fit(matrix,draw){
   const prev=transform;
   transform=prev?prev.clone().multiply(matrix):matrix;
   draw();
   transform=prev;
  }
  function insert(g,x,y,z,w,h,d,color,rot){
   const offset=pos.length/3;
   obj.position.set(x,y,z);obj.scale.set(w,h,d);
   obj.rotation.set(0,0,0);
   if(rot?.isQuaternion)obj.quaternion.copy(rot);else if(rot)obj.rotation.set(...rot);
   obj.updateMatrix();
   if(transform)obj.matrix.premultiply(transform);
   nm.getNormalMatrix(obj.matrix);
   const a=g.attributes,c=new T.Color(color);
   if(mat===coating){
    if(!g.boundingBox)g.computeBoundingBox();
    const b=g.boundingBox,half=b.getSize(v()).multiply(obj.scale).multiplyScalar(.5),center=b.getCenter(v());
    const special=surfaceCode(color);
    if(shells){
     // Test-only access to each transformed surface before batching.
     shells.push(Object.assign(b.clone().applyMatrix4(obj.matrix),{g,mat:obj.matrix.clone()}));
    }
    if(half.x*half.y*half.z>1.55e-6)parts.push(b.clone().applyMatrix4(obj.matrix));
    for(let j=0;j<a.position.count;j++){
     q.fromBufferAttribute(a.position,j).sub(center).multiply(obj.scale);
     localBox.push(q.x,q.y,q.z);code.push(special);
     if(g===tube||g===sphere)extents.push(1,1,1);
     else extents.push(half.x,half.y,half.z);
    }
   }
   for(let j=0;j<a.position.count;j++){
    q.fromBufferAttribute(a.position,j).applyMatrix4(obj.matrix);pos.push(q.x,q.y,q.z);
    q.fromBufferAttribute(a.normal,j).applyMatrix3(nm).normalize();norm.push(q.x,q.y,q.z);
    rgb.push(c.r,c.g,c.b);
    if(!g.index)idx.push(offset+j);
   }
   if(g.index)for(const i of g.index.array)idx.push(offset+i);
  }
  const box=(...a)=>{
    const w=a[3],h=a[4],d=a[5],min=Math.min(w,h,d);
    const shaped=mat!==crowd&&min>.0036&&Math.max(w,h,d)>.015;
    insert(shaped?bevelPart(w,h,d):cube,...a);
   },oval=(...a)=>insert(mat===crowd?(Math.max(a[3],a[4],a[5])<.081?dotShell:low):sphere,...a);
  function link(a,b,w,d,c,soft=false){
   const start=v(...a),end=v(...b),dir=end.clone().sub(start),p=start.lerp(end,.5);
   insert(soft?(mat===crowd?low:sphere):(mat===crowd?(w<.026?piping:binding):mat===cuffFabric||mat===fabric&&w<.004?tubeLow:tube),p.x,p.y,p.z,w,dir.length()*(soft?1.15:1),d,c,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  // Chamfered cross sections with independently shaded edges.
  function shell(x,y,z,w,h,d,r,c,rot){
   const a=w*.5,b=h*.5,e=Math.min(a,b,r);
   const outline=new T.Shape();
   outline.moveTo(-a+e,-b);outline.lineTo(a-e,-b);outline.lineTo(a,-b+e);outline.lineTo(a,b-e);outline.lineTo(a-e,b);outline.lineTo(-a+e,b);outline.lineTo(-a,b-e);outline.lineTo(-a,-b+e);outline.closePath();
   const g=new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:true,bevelSize:Math.min(.0014,r/3),bevelThickness:Math.min(.0018,d/8),bevelSegments:mat===crowd?1:2});
   g.translate(0,0,-d*.5);
   insert(g,x,y,z,1,1,1,c,rot);g.dispose();
  }
  function profile(path,w,color,x=0,b=.0014){
   const shape=new T.Shape(path.map(([z,y])=>new T.Vector2(-z,y)));
   shape.closePath();
   const geo=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:!!b,bevelSize:b,bevelThickness:b,bevelSegments:2});
   geo.translate(0,0,-w/2);geo.rotateY(pi/2);
   insert(geo,x,0,0,1,1,1,color);geo.dispose();
  }
 // Cross sections give the fabric a fitted silhouette. The centre of
 // each row can shift independently, with irregular folds at the joints.
 function contour(rows,color,n=14,power=.82){
  // The join between a sleeve band and its cuff is internal. Fewer
  // sections on the small tubes leave head and eye curvature intact.
  if(mat===crowd&&n<15)n=n<=8?Math.max(6,n-1):n-2;
  const start=pos.length/3,tint=new T.Color(color);
  const powerOf=a=>Math.sign(a)*Math.pow(Math.abs(a),power);
  const pt=(i,j)=>{
   const [y,x,z,w,d,,crease=0,bias=0]=rows[i],a=j*2*pi/n;
   const bump=1+crease*(.69*sin(a*3+i*2.5)+.31*cos(5*a+i*1.14));
   return v(x+w*.5*powerOf(cos(a))*bump,y+bias*(sin(a)+.22*cos(2*a)),z+d*.5*powerOf(sin(a))*bump);
  };
  for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
   const p=pt(i,j),vertical=pt(Math.min(rows.length-1,i+1),j).sub(pt(Math.max(0,i-1),j));
   const normal=vertical.cross(pt(i,j+1).sub(pt(i,j-1))).normalize();
   const light=(rows[i][5]??1)*(.95+.05*cos(j*7.4+i));
   pos.push(p.x,p.y,p.z);norm.push(normal.x,normal.y,normal.z);rgb.push(tint.r*light,tint.g*light,tint.b*light);
   if(i){
    const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n;
    idx.push(a,a+n,b,b,a+n,b+n);
   }
  }
  if(mat===crowd&&(color===0x299fc4||color===0xe87c30))lenses.push([start,pos.length/3]);
  if(mat===crowd&&rows.length===2)return;
  const end=start+(rows.length-1)*n;
  for(let j=1;j<n-1;j++)idx.push(start,start+j,start+j+1,end,end+j+1,end+j);
 }

  // Turn the cross sections into a single, tapered piece in any direction.
  function sweep(a,b,rows,c,n=10,power=.86){
   const start=v(...a),axis=v(...b).sub(start),len=axis.length();
   const q=new T.Quaternion().setFromUnitVectors(up,axis.normalize()),at=pos.length;
   contour(rows.map(([t,w,d,light=1,crease=0,x=0,z=0])=>[t*len,x,z,w,d,light,crease]),c,n,power);
   const p=v(0,0,0);
   // Profiled pieces belong in the same fitted coordinates as inserted
   // trim. Applying the transform after sweeping keeps detail attached.
   if(transform)nm.getNormalMatrix(transform);
   for(let i=at;i<pos.length;i+=3){
    p.fromArray(pos,i).applyQuaternion(q).add(start);
    if(transform)p.applyMatrix4(transform);
    p.toArray(pos,i);
    p.fromArray(norm,i).applyQuaternion(q);
    if(transform)p.applyNormalMatrix(nm);
    p.toArray(norm,i);
   }
  }
  function done(){
   const g=new T.BufferGeometry();
   for(const [name,array] of [['position',pos],['normal',norm],['color',rgb]])g.setAttribute(name,new T.Float32BufferAttribute(array,3));
   g.setIndex(idx);g.computeBoundingSphere();
   let material=mat;
   if(mat===crowd||mat===cuffFabric||mat===fabric)shadeGarment(g);
   if(mat===crowd){
    const glass=new Uint8Array(pos.length/3);
    for(const [first,last] of lenses)glass.fill(1,first,last);
    g.setAttribute('visor',new T.BufferAttribute(glass,1));
   }
   if(mat===coating){
    if(shells)audit(key,shells);
    material=mat.clone();material.userData.field=contactVolume(parts);
    material.onBeforeCompile=mat.onBeforeCompile;material.customProgramCacheKey=mat.customProgramCacheKey;
    g.setAttribute('boxPosition',new T.Float32BufferAttribute(localBox,3));
    g.setAttribute('boxExtents',new T.Float32BufferAttribute(extents,3));
    g.setAttribute('finishCode',new T.Float32BufferAttribute(code,1));
   }
   if(inset.length){
    // Split the authored colour block by triangle index. Keep the same
    // attribute buffers, surface shader and contact shading in both passes.
    const detail=new T.BufferGeometry();
    for(const [id,attr] of Object.entries(g.attributes))detail.setAttribute(id,attr);
    detail.setIndex(inset);
    detail.boundingBox=new T.Box3();
    const point=v(0,0,0);
    for(const i of inset)detail.boundingBox.expandByPoint(point.fromBufferAttribute(g.attributes.position,i));
    detail.boundingSphere=detail.boundingBox.getBoundingSphere(new T.Sphere());
    const part=new T.Mesh(detail,material);part.name='Inset';parent.add(part);
   }
   const mesh=new T.Mesh(g,material);mesh.receiveShadow=mat===crowd;mesh.castShadow=mat===crowd;parent.add(mesh);
   if(inset.length)parent.children.reverse();
   return mesh;
  }
  // Parametric fabric panels. Adjacent faces share normals but the
  // separate hem, lining and top stitch can each keep their own colour.
  function drape(w,h,at,color){
   const start=pos.length/3,ink=new T.Color(color);
   const p=(u,t)=>v(...at(u,t));
   const du=.28/w,dt=.28/h;
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const u=i/w,t=j/h,[x,y,z,light=1]=at(u,t);
    const across=p(Math.min(1,u+du),t).sub(p(Math.max(0,u-du),t));
    const fall=p(u,Math.min(1,t+dt)).sub(p(u,Math.max(0,t-dt)));
    const n=across.cross(fall).normalize();
    pos.push(x,y,z);norm.push(n.x,n.y,n.z);
    rgb.push(ink.r*light,ink.g*light,ink.b*light);
    if(i&&j){
     const a=start+(j-1)*(w+1)+i-1;
     idx.push(a,a+1,a+w+1,a+1,a+w+2,a+w+1);
    }
   }
  }
  return {box,oval,shell,link,profile,contour,sweep,fit,done,accentLayer,insert,drape};
 }
 // Glove sections follow the knuckle and then taper into a flattened
 // finger pad. The far end overlaps the next pivot through the full curl.
 const leather=0x212a32,slate=0x39434a,welt=0x515e63,stitch=0xabaa90,ochre=0xe7ac53;
 function digitSection(part,a,b,w,c,tip=false){
  const rows=tip?[
   [-.24,.61,.56,.76],[-.09,.91,.84,.87],[.05,1,.92],[.23,.93,.91],
   [.44,.898,.868,.88],[.51,.84,.834,.69],[.59,.898,.839,.99],
   [.82,.869,.868],[.977,.762,.744,.91],[1.087,.535,.506,.81],[1.14,.242,.255,.66]
  ]:[
   [-.212,.626,.614,.71],[-.081,.978,.914],[.065,1.066,.962],
   [.236,1,.984],[.498,.943,.865,.96],[.691,.899,.857,.86],[.789,.851,.832,.73],
   [.91,.982,.922],[1.012,.978,.891,.94],[1.13,.75,.721,.83],[1.193,.392,.386,.68]
  ];
  part.sweep(a,b,rows.map(([t,x,z,l])=>[t,x*w,z*w,l]),c,10,.82);
 }
 const sewing={group,batch,fabric,digitSection,leather,slate,welt,stitch,ochre};
 const makeRight=rightGloves(T,sewing);
 function hands(g,short,front,grip,key){
  const near=makeRight(g,'near',key,grip);
  const right=animatedSleeve(g,near.wrist,.106,1,short);
  const {palm,fingers,thumb,end,offset,home}=supportGlove(T,g,key,front,grip,sewing);
  const center=v(0,0,0),wrist=v(0,0,0);
  const left=animatedSleeve(g,wrist,short?.103:.11,-1,short);
  const channel=g.getObjectByName('Inset');
  if(channel){
   channel.geometry.boundingBox.getCenter(center);
   center.x=key==='forge'?-.089:-.052;
   center.y-=.014;
  }else center.set(-.075,-.145,grip-.01);
  const travel=v(0,0,0),cameraSpace=new T.Quaternion();
  const relaxed=near.hand.quaternion.clone(),jointTurn=new T.Quaternion(),turnAngles=new T.Euler();
  function squeeze(frame,delay){
   const age=frame.shotAge-delay;
   return age>=0&&age<.36?sin(age*31)*Math.exp(-age*15)*(frame.motion??1):0;
  }
  function pose(weight,slide,relax,turn,check,energy,frame={}){
   const {time=0,focus=0,draw=0,hand:h}=frame;
   const lift=check*motionRamp(focus,.15,.417)*(1-motionRamp(focus,.458,.747));
   const settle=motionRamp(draw,.015,.283)*(1-motionRamp(draw,.293,.885));
   const open=relax+.57*lift+.32*settle;
   const swing=(h?.roll||0),shift=h?.lean||0;
   const bend=.063*swing+.05*(h?.height||0);
   const drift=.012*sin(time*3.3);

   // Secondary motion stays local to the palm. The two hands reach
   // their accents at different times and settle independently.
   const accent=check*motionRamp(focus,.441,.604)*(1-motionRamp(focus,.638,.866));
   const pulse=.36*weight+.32*settle+.23*lift+.54*accent;
   // The glove compresses in a short wave, then relaxes at the wrist.
   for(let j=0;j<4;j++){
    const {finger,tip,end}=near.fingers[j];
    const flex=motionRamp(pulse,j*.046,.62+.063*j);
    const ripple=squeeze(frame,j*.012);
    const curl=.041*flex+.017*energy-.043*ripple+.006*shift;
    if(j===0){
     const raise=key==='forge'?.097:key==='swift'?.053:short?-.028:0;
     finger.rotation.set(.008+.029*accent+.017*settle+drift-raise,.043*pulse+.034*swing,.299+.032*turn);
     tip.rotation.x=.023+.041*accent+.016*weight;
     end.rotation.x=.059+.046*lift-.043*turn+drift;
    }else{
     const wide=short||key==='forge';
     finger.rotation.set(1.084+.011*j-(short?.008:0)+curl*.65+drift,.019*turn,.025*(2-j)-.019*flex);
     tip.rotation.x=.767+.012*j+.21*curl-.008*turn;
     end.rotation.x=1.125-.100*j-(wide?.192:0)-.32*curl+.016*ripple;
    }
   }
   near.thumb.rotation.set(.088*lift-.049*accent,.129*pulse+.046*bend,.072*settle+.093*turn+.048*squeeze(frame,.029));
   near.distal.rotation.set(-.031*accent+.049*turn,.09*lift+.052*bend,.044*weight+drift);
   // Lead the pose with the palm, then allow the cuff to follow the
   // thumb-side roll. Rebuild from bind space for every timeline seek.
   turnAngles.set(.026*turn-.017*lift,.027*swing+.022*settle,-.029*accent+.026*bend);
   near.hand.quaternion.copy(relaxed).multiply(jointTurn.setFromEuler(turnAngles));
   near.anchor();
   right((short?.238:.34)+.018*swing+.012*shift,-.448-.014*settle,-.045);
   palm.position.lerpVectors(home,center,weight);
   travel.set(-.092*slide,-.398*slide,.096*slide);
   if(key==='crown'){
    // The pronounced roll on this clip would otherwise cross the near plane.
    travel.set(-.145*slide,-.192*slide-.018*turn,-.038*slide)
     .applyQuaternion(cameraSpace.copy(g.quaternion).invert());
   }
   palm.position.add(travel);
   const arc=4*weight*(1-weight);
   palm.position.x-=relax*.048+.027*lift+.016*settle+.037*arc;
   palm.position.z+=relax*.027*turn+.014*lift-.014*arc*turn;
   palm.position.y+=.019*lift-.009*settle-.047*relax-.056*arc+.002*squeeze(frame,.023);
   if(channel)channel.position.copy(travel);
   palm.rotation.set((short?.37*weight:0)+.17*turn-.24*slide+.045*check+.18*lift+bend,.29*turn+.27*slide-.14*check+.2*lift,
    (short?.029:0)+.17*weight+.26*relax-.15*check);
   for(let j=0;j<4;j++){
    const {finger,tip}=fingers[j];
    const release=motionRamp(open,.06*j,.75+.067*j);
    const lag=motionRamp(open,.048+.075*j,.821+.053*j);
    const ripple=sin(4.7*time-j*.52)*.013+.051*squeeze(frame,.025+j*.011);
    finger.rotation.set(.067*release*(j-1.5),(short?.62:0)*release+.018*(j-1.5)*release,-(short?.33:.48)*release+.035*energy+ripple-.024*shift);
    tip.rotation.y=short?.59*lag+.08*lift-ripple:0;
    tip.rotation.z=(short?.01:.075)*(1-release)*(1-weight)-(short?.05:.67)*lag-.068*lift+ripple+.04*energy;
   }
   thumb.rotation.set((short?.23*weight:0)-.26*open+.086*check+drift,.32*open-.026*energy,.16*open-.03*energy+bend);
   end.rotation.set(.218*open-.063*lift,.32*lift+drift,.174*check-.098*relax);
   wrist.copy(offset).applyQuaternion(palm.quaternion).add(palm.position);
   left((short?-.232:-.39)-.045*slide-.024*swing-.02*shift,-.489-.03*slide,-.087);
  }
  pose(0,0,0,0,0,0);
  return pose;
 }
 // These shapes are drawn in glove space. Lengthening the upper silhouette
 // must not stretch a hand-sized feature sideways or flatten it vertically.
 // The distant view uses the same outlines without bevels and surface trim.
 function lowerArt(key,art,grip,detail,drum=false){
  const {profile,box,link,accentLayer}=art;
  const short=key==='pistol',wood=key==='crown',heavy=key==='forge',small=key==='swift';
  const panel=wood?0x754530:short?0x35404a:heavy?0x44463e:0x33383c;
  const height=wood?.201:short?.205:heavy?.208:small?.191:.198;
  const half=wood?.043:short?.045:heavy?.035:.032;
  const width=wood?.047:short?.043:heavy?.046:.041;
  const bevel=detail?.0016:0;
  const travel=wood?.051:short?.036:small?.031:.029;
  const at=t=>grip-.009+travel*t+(wood?.012*t*t:0);
  const point=(t,side)=>[at(t)+half*side,-.046-(height-.046)*t];
  const outline=[point(0,-1.28),point(.2,-1.05),point(.31,-.89),point(.63,-.89),
   point(.89,-1),point(1,-1.07),point(1,.91),point(.96,1.07),point(.74,.98),
   point(.52,.89),point(.31,.85),point(.19,.98),point(.12,1.31),point(0,1.36)];
  profile(outline,width,wood?0x241e1c:0x202328,0,bevel);
  const guard=wood?.106:short?.091:.106,back=grip-half*.93-.006;
  const arc=[[0,-.071],[.17,-.099],[.34,-.107],[.72,-.107],[.87,-.1],[.97,-.078],[1,-.039]]
   .map(([r,y])=>[0,y,back-guard*r]);
  if(detail){
   const curve=new T.CatmullRomCurve3(arc.map(p=>v(...p)),false,'centripetal');
   const border=new T.TubeGeometry(curve,34,.0051,10);
   border.scale(1.54,1,1);
   art.insert(border,0,0,0,1,1,1,wood?0x374553:0x303538);
   border.dispose();
  }else for(let i=1;i<arc.length;i++)link(arc[i-1],arc[i],.008,.011,wood?0x374553:carbon);
  if(detail){
   link([0,-.049,back-.038],[0,-.077,back-.034],.012,.012,steel);
   link([0,-.077,back-.034],[0,-.091,back-.025],.011,.011,steel);
   for(const d of [-1,1]){
    const x=d*(width*.5+.001);
    profile([point(.22,-.76),point(.68,-.73),point(.921,-.84),point(.952,.76),
     point(.88,.81),point(.51,.73),point(.32,.68),point(.234,.79)],.004,panel,x,.0009);
    const trim=[point(.312,-.65),point(.584,-.62),point(.88,-.74),point(.91,.56),
      point(.79,.669),point(.45,.57),point(.316,.65)];
    profile(trim,.0023,wood?0x4a3023:0x282f32,x+d*.0031,.0006);
    for(const lean of [-1,1]){
     const edge=[.343,.53,.73,.842].map(t=>point(t,lean*(t>.6?.673:.615)));
     for(let i=0;i<3;i++){
      const [z1,y1]=edge[i],[z2,y2]=edge[i+1];
      link([x+.00405*d,y1,z1],[x+.00405*d,y2,z2],.0018,.0018,wood?0x955738:0x42484b);
     }
    }
    const [brandZ,brandY]=point(.57,0);
    reliefForms(T).coin(art,x+(short?.00255:.0042)*d,brandY,brandZ,.007,wood?0xa07854:0x485055);
    for(const t of [.278,.883]){
     const [z,y]=point(t,.02);
     link([x,y,z],[x+d*.0044,y,z],.009,.009,wood?0xa07854:edge);
     link([x+d*.004,y,z],[x+d*.0049,y,z],.004,.004,black);
    }
   }
  }
  if(wood)return;
  const layer=detail?accentLayer:draw=>draw();
  if(short){
   layer(()=>{
    const z=at(1);
    profile([[z-.043,-.194],[z+.042,-.194],[z+.049,-.208],[z+.046,-.216],
     [z-.048,-.216],[z-.052,-.21]],.049,black,0,bevel);
    if(detail){
     profile([[z-.03,-.196],[z+.029,-.196],[z+.005,-.078],[z-.052,-.078]],.032,steel);
     box(0,-.21,z,.051,.003,.087,0x515961);
    }
   });
   return;
  }
  if(drum)return;
  // Side contours, inset flutes and edging all follow a common curve.
  // Each curve is authored in display units, independent of the stat table.
  const [offset,length,depth,thickness,rake,bow,colour]={
   ar:[.234,.194,.086,.045,.009,.029,0x373c41],
   swift:[.188,.207,.062,.038,.014,.032,0x30353b],
   sniper:[.239,.142,.098,.048,.011,.002,0x363c38],
   nival:[.227,.134,.101,.049,-.009,.002,0x384453],
   forge:[.284,.207,.16,.098,.013,.001,0x505446]
  }[key];
  const edgeAt=(t,u)=>[grip-offset-rake*t-bow*t*t+depth*u,
   -.046-length*t-(rake+2*bow*t)*depth*u/length];
  const band=(a,b,r)=>[edgeAt(a,-r),edgeAt((a+b)*.5,-r),edgeAt(b,-r),
   edgeAt(b,r),edgeAt((a+b)*.5,r),edgeAt(a,r)];
  layer(()=>{
   profile(band(-.065,.99,.5),thickness,colour,0,bevel);
   profile(band(.937,1.014,.546),thickness+.007,small?0xad552c:0x212529,0,bevel);
   if(!detail)return;
   const n=heavy?5:small?2:3;
   for(const d of [-1,1]){
    const x=d*thickness*.5;
    for(let i=0;i<n;i++){
     const u=((i+.5)/n-.5)*.81;
     const rib=(u,r)=>[edgeAt(.242,u-r),edgeAt(.493,u-r),edgeAt(.879,u-r),edgeAt(.904,u),
       edgeAt(.879,u+r),edgeAt(.493,u+r),edgeAt(.242,u+r),edgeAt(.217,u)];
     profile(rib(u,.24/n),.003,heavy?0x343833:0x202328,x,.0007);
     profile(rib(u+.12/n,.05/n),.001,heavy?0x6d6b53:0x52585a,x+d*.002,.00035);
    }
   }
   profile(band(.13,.197,.518),thickness+.004,heavy?0x202321:carbon,0,.0008);
   if(heavy)profile(band(.194,.226,.506),thickness+.003,0xd19c3c,0,.0006);
  });
 }

 function view(code){
  const edition=editions[code],key=edition?.rig||code;
  const g=new T.Group(),p=key==='pistol',l=key==='sniper';
  const display=group(g),art=batch(display,coating,key),{box,link,shell,oval,profile,fit,done}=art,accent=l?0x79845f:0x6b5e4b;
  const w=WEAPONS[key],side=w.side,orange=0xdf7c39,gun=0x35404d,silver=0x93a1a7,copper=0xb97a4a;
  const grip={pistol:-.172,crown:-.164,swift:-.132,nival:-.103,forge:-.094}[key]??-.081;
  const frontHand={swift:-.406,nival:-.507,forge:-.54,sniper:-.485}[key]??-.47;
  const {body,top,aim}=modelFit[key],[seat,sx,sy,sz]=top;
  const bodyTransform=artPivot(T,0,-.063,grip,...body);
  const upper=z=>artPivot(T,0,seat,z,sx,sy,sz);
  const lensFrame=upper(l?-.219:-.224);
  const archFrame=upper(key==='swift'?-.117:-.096);
  const finish=new T.Color(w.color);
  const {coin,curvedBand}=reliefForms(T);
  const rings=(z,y,r,length,count,space,c)=>{for(let j=0;j<count;j++)pipe(y,z-j*space,length,r,c)};
  function rivet(x,y,z,r=.006){
   coin(art,x,y,z,r,0x697077);
  }
  function pad(z,y,width,height,fill){
   shell(0,y,z,width,height,.027,.012,fill);
   for(let i=-5;i<=5;i++){
    const fraction=Math.abs(i)*.2;
    box(0,y+i*height*.084,z+.0155,width*(.91-.19*fraction),.006,.0065,0x282f32);
   }
   for(const s of [-1,1])box(.49*width*s,y,z,.004,height*.82,.013,0x282f32);
  }
  function arch(z,y,a,b,depth,fill){
   const strut=(x1,y1,x2,y2)=>box((x1+x2)*.5,y+(y1+y2)*.5,z,.009,Math.hypot(x2-x1,y2-y1)+.003,depth,fill,[0,0,-Math.atan2(x2-x1,y2-y1)]);
   for(const d of [-1,1]){
    strut(d*a,0,d*a,b*.74);strut(d*a,b*.74,d*a*.69,b);
    rivet(d*(a+.004),y+.01,z,.004);
   }
   box(0,y+b,z,1.39*a,.009,depth,fill);
   shell(0,y,z,2*a+.009,.018,depth+.016,.005,black);
   oval(0,y+.011,z+depth/2+.01,.005,.005,.002,orange);
  }
  const tip=key==="crown"?-.492:key==="swift"?-.592:key==="nival"?-1.116:key==="forge"?-.978:p?-.414:l?-1.04:-.813;
  const pipe=(y,z,length,r,c,x=0)=>link([x,y,z-length/2],[x,y,z+length/2],r*2,r*2,c);
  fit(bodyTransform,()=>{
  if(key==='crown'){
   const blue=0x334151;
   profile([[-.112,-.004],[-.156,.057],[-.319,.046],[-.332,-.042],[-.287,-.076],[-.21,-.065],[-.185,-.092],[-.14,-.078]],.064,blue);
   shell(0,.013,-.388,.067,.074,.207,.013,blue);
   shell(0,-.026,-.392,.052,.034,.194,.012,0x1c2632);
   shell(0,.054,-.338,.041,.017,.299,.004,copper);
   fit(upper(-.47),()=>shell(0,.067,-.47,.012,.021,.026,.004,black));
   shell(0,.043,-.196,.071,.022,.157,.005,gun);
   pipe(.009,tip+.005,.014,.025,edge);
   for(const x of [-1,1]){
    fit(upper(-.151),()=>{
     shell(.022*x,.065,-.151,.018,.028,.044,.004,black);
     oval(.022*x,.065,-.128,.007,.007,.004,0xffbc68);
    });
    shell(x*.037,-.026,-.156,.017,.027,.044,.004,copper,[.22,0,0]);
    rivet(x*.044,-.026,-.159);
    rivet(x*.035,-.041,-.327);
    }
   pipe(-.008,-.248,.119,.063,black);
   pipe(-.008,-.25,.1,.0638,0x364252);
   profile([[-.151,.023],[-.132,.049],[-.085,.04],[-.085,.031],[-.115,.022],[-.121,-.004]],.029,steel);
   for(let j=0;j<4;j++)box(0,.042+j*.001,-.091-j*.008,.032,.003,.004,copper);
   pipe(.015,-.495,.002,.018,black);
  }else if(key==='swift'){
   const warm=0xae582d,mist=0x59636c;
   profile([[.008,.043],[-.079,.063],[-.353,.063],[-.49,.028],[-.494,-.047],[-.437,-.073],[-.268,-.067],[-.24,-.089],[-.103,-.072],[-.014,-.038]],.092,gun);
   shell(0,.026,-.251,.096,.068,.471,.02,0x46515c);
   shell(0,-.005,-.067,.105,.092,.127,.021,black);
   shell(0,.013,-.228,.106,.049,.227,.006,warm);
   shell(0,.05,-.24,.073,.018,.231,.005,0x171e25);
   shell(0,.064,-.24,.076,.011,.23,.003,edge);
   for(const d of [-1,1]){
    shell(.052*d,-.029,-.226,.011,.025,.235,.004,black);
    shell(.054*d,-.027,-.206,.011,.008,.135,.002,mist);
    for(let j=0;j<4;j++)box(.054*d,.002,-.037-j*.017,.006,.058,.009,j===3?orange:mist,[.32,0,0]);
    for(const z of [-.14,-.317])rivet(d*.057,.012,z,.008);
    for(const y of [-.033,.019])link([d*.033,y,-.034],[d*.033,y-.016,.143],.018,.021,mist);
   }
   pad(.144,-.048,.074,.166,carbon);
   shell(0,-.032,-.402,.103,.084,.111,.018,0x24282e);
   for(let i=0;i<5;i++)shell(0,-.033,-.377-i*.016,.107,.084,.008,.013,steel);
   fit(archFrame,()=>{
    arch(-.117,.067,.043,.063,.052,carbon);
    shell(0,.064,-.123,.076,.023,.094,.004,black);
   });
   for(let j=0;j<10;j++)box(0,.068,-.171-j*.018,.079,.011,.009,carbon);
   pipe(.004,-.514,.073,.032,black);
   pipe(.004,-.552,.078,.043,steel);
   rings(-.526,.004,.045,.007,2,.013,orange);
   rings(-.551,.004,.045,.005,4,.011,carbon);
  }else if(key==='nival'){
   const snow=0x98aabc,ice=0x617c93,slate=0x303f51;
   profile([[.005,.049],[-.286,.059],[-.404,.027],[-.41,-.04],[-.301,-.079],[-.101,-.076],[.005,-.043]],.094,slate);
   profile([[.224,.014],[-.076,.019],[-.046,-.056],[.034,-.052],[.182,-.133],[.231,-.129]],.066,ice);
   profile([[.177,-.071],[.091,-.018],[.195,-.022]],.071,black);
   pad(.233,-.068,.084,.203,carbon);
   shell(0,.037,.121,.085,.046,.186,.011,slate);
   shell(0,.009,-.198,.101,.081,.389,.014,snow);
   shell(0,.049,-.214,.075,.046,.413,.008,gun);
   shell(0,.009,-.549,.089,.102,.387,.019,snow);
   shell(0,-.037,-.502,.07,.04,.266,.009,slate);
   shell(0,.058,-.519,.052,.019,.413,.004,gun);
   shell(0,.066,-.257,.061,.014,.434,.003,gun);
   for(let d of [-1,1]){
    for(let j=0;j<3;j++)box(.051*d,.01,-.036-j*.015,.006,.047,.01,j===2?0xbed9e7:ice,[.3,0,0]);
    for(const z of [-.084,-.266,-.319])rivet(.052*d,.009,z,.008);
    shell(.053*d,.042,-.179,.008,.014,.199,.003,black);
    shell(.06*d,.041,-.124,.029,.021,.037,.004,gun);
   }
   pipe(.006,-.913,.411,.0175,gun);
   pipe(.006,-.766,.082,.032,slate);
   rings(-.743,.006,.034,.008,4,.017,edge);
   pipe(.006,-1.045,.142,.037,slate);rings(-.989,.006,.038,.009,3,.017,ice);
   for(let j=0;j<19;j++)box(0,.076,-.054-j*.022,.065,.011,.013,steel);
   fit(lensFrame,()=>{
   shell(0,.095,-.256,.094,.041,.313,.009,black);
   shell(0,.149,-.226,.122,.102,.285,.025,slate);
   shell(0,.152,-.243,.121,.111,.183,.028,ice);
   shell(0,.147,-.379,.124,.119,.103,.023,carbon);
   pipe(.151,-.071,.11,.062,carbon);
   pipe(.151,-.39,.155,.063,slate);
   pipe(.151,-.457,.056,.074,black);
   pipe(.151,-.488,.007,.061,0x294558);
   rings(-.016,.151,.063,.007,5,.012,edge);
   rings(-.437,.151,.075,.005,4,.011,gun);
   pipe(.151,-.01,.008,.054,0x142737);
   pipe(.151,-.005,.005,.044,0x284759);

   for(const d of [-1,1]){
    shell(d*.064,.152,-.221,.009,.057,.119,.003,gun);
    for(let j=0;j<4;j++)box(d*.07,.149,-.195-j*.019,.003,.027,.009,j===3?orange:snow,[-.17,0,0]);
   }
   link([0,.202,-.227],[0,.217,-.227],.057,.057,black);
   });
  }else if(key==='forge'){
   const khaki=0x7c795a,sand=0x9c9268,yellow=0xd39e40;
   profile([[.01,.042],[-.349,.061],[-.506,.034],[-.532,-.032],[-.462,-.089],[-.191,-.099],[-.138,-.057],[.004,-.063]],.119,khaki);
   profile([[-.018,.037],[.155,.013],[.242,.021],[.231,-.17],[.055,-.063],[-.02,-.049]],.089,carbon);
   pad(.239,-.071,.094,.21,black);
   shell(0,.002,.086,.105,.077,.171,.023,khaki);
   shell(0,.012,-.213,.125,.092,.432,.018,0x67674e);
   shell(0,.056,-.187,.134,.056,.394,.014,gun);
   shell(0,.079,-.203,.091,.019,.36,.006,carbon);
   shell(0,-.038,-.188,.126,.036,.242,.007,gun);
   shell(0,.004,-.579,.106,.115,.282,.021,gun);
   for(let i=0;i<9;i++)shell(0,.004,-.482-i*.026,.11,.119,.013,.017,0x464941);
   for(const d of [-1,1]){
    for(let j=0;j<4;j++)box(d*.064,.004,-.254-j*.026,.006,.046,.016,j===0?yellow:carbon,[.34,0,0]);
    shell(d*.067,.054,-.197,.009,.021,.353,.003,black);
    for(let j=0;j<9;j++)box(d*.072,.054,-.063-j*.016,.003,.008,.008,edge);
    for(const z of [-.047,-.234,-.375])rivet(d*.065,.009,z,.009);
    shell(d*.06,-.021,-.579,.013,.039,.212,.005,black);
    for(let j=0;j<3;j++)box(d*.053,.005,.034+j*.016,.004,.046,.01,j?steel:yellow,[-.25,0,0]);
   }
   for(let j=0;j<16;j++)box(0,.092,-.041-j*.022,.084,.014,.012,steel);
   fit(archFrame,()=>{
    shell(0,.099,-.096,.089,.021,.113,.005,steel);
    arch(-.096,.101,.041,.062,.048,black);
   });
   fit(artPivot(T,0,.056,-.695,.91,.9,.91),()=>{
    shell(0,.095,-.695,.034,.095,.039,.008,black);
    shell(0,.14,-.695,.009,.033,.029,.003,yellow);
   });
   pipe(.012,-.837,.281,.027,steel);
   pipe(-.029,-.761,.184,.021,black);
   rings(-.72,.012,.039,.01,7,.016,carbon);
   pipe(.012,-.923,.11,.036,carbon);
   rings(-.876,.012,.037,.008,6,.017,edge);
   for(const d of [-1,1])link([d*.039,.055,-.391],[d*.039,.118,-.43],.02,.02,steel);
   shell(0,.115,-.429,.11,.031,.044,.007,carbon);
  }else if(p){
   shell(0,-.038,-.264,.076,.061,.262,.011,carbon);
   shell(0,.014,-.275,.067,.071,.269,.012,0x75818b);
   shell(0,.042,-.279,.046,.023,.25,.005,0x535d69);
   fit(upper(-.156),()=>{for(const x of [-.024,.024]){
    shell(x,.063,-.156,.018,.024,.026,.003,black);
    oval(x,.065,-.142,.008,.008,.003,0xf6eed2);
   }});
   fit(upper(-.383),()=>{
    shell(0,.062,-.383,.012,.026,.019,.003,black);
    oval(0,.067,-.373,.007,.008,.003,0xffce80);
   });
   pipe(.013,tip+.013,.032,.022,black);
   for(let j=0;j<3;j++)shell(0,-.063,-.348-j*.018,.076,.014,.01,.002,steel);
  }else{
   const front=l?-.66:-.584;
   pipe(.008,(tip+front)/2,front-tip,.019,steel);
   pipe(.008,tip+.046,.094,.0245,carbon);
   for(let i=0;i<5;i++)pipe(.008,tip+.01+i*.015,.006,.026,0x35383c);
   shell(0,-.031,.031,.084,.088,.225,.012,carbon,[.087,0,0]);
   shell(0,-.004,.006,.083,.075,.185,.023,0x323637);
   shell(0,-.011,-.174,.092,.102,.318,.014,accent);
   shell(0,.027,-.174,.096,.082,.35,.015,0x30353b);
   const center=(front-.343)/2;
   shell(0,.012,center,.087,.098,-front-.327,.02,l?canvas:0x474640);
   for(let k=0;k<2;k++){
    const x=(k?1:-1)*.049;
    pipe(.022,-.192,.252,.005,0x4a4f51,x);
    shell(x,.005,-.064,.008,.025,.093,.003,carbon);
    shell(x,.004,-.054,.01,.017,.037,.002,0x474e50);
   }
   const n=l?21:20;
   shell(0,.066,-.024-n*.0105,.061,.013,n*.021+.04,.004,black);
   for(let i=0;i<n;i++){
    const z=-.03-i*.021;
    box(0,.077,z,.065,.01,.012,0x383a3a);
    for(let d of [-1,1])box(d*.032,.073,z,.01,.012,.012,0x393e42,[0,0,d*.52]);
   }
   for(const x of [-1,1]){
    shell(x*.05,.006,-.196,.011,.039,.168,.004,carbon);
    shell(x*.055,.014,-.195,.007,.012,.117,.002,black);
    shell(x*.051,-.029,-.067,.009,.026,.101,.003,steel);
    for(const z of [-.044,-.113,-.256,-.311]){
     link([x*.046,-.022,z],[x*.058,-.022,z],.014,.014,0x646865);
     link([x*.058,-.022,z],[x*.059,-.022,z],.007,.007,black);
    }
   }
   shell(-.063,.003,-.166,.029,.023,.047,.004,steel);
   for(let i=0;i<5;i++)box(-.078,.003,-.15-i*.008,.002,.013,.002,black);
   for(let i=0;i<3;i++)box(-.05,.029,-.045-.011*i,.003,.022,.005,i===2?0xcc9e59:0x848985,[.28,0,0]);
   if(l){
    fit(lensFrame,()=>{
    for(const z of [-.105,-.356]){
     shell(0,.084,z,.079,.02,.073,.005,steel);
     shell(0,.112,z,.054,.069,.046,.006,black);pipe(.148,z,.049,.054,carbon);
    }
    pipe(.148,-.252,.473,.046,steel);
    for(let i=0;i<3;i++){
     const z=[-.032,-.478,-.279][i],r=[.066,.075,.055][i];
     pipe(.148,z,.109,r,carbon);
     for(let j=0;j<5;j++)pipe(.148,z-.038+j*.019,.006,r+.002,0x40454a);
    }
    pipe(.148,.026,.008,.059,0x12242f);
    pipe(.148,.031,.003,.048,0x263c44);

    pipe(.148,.03,.008,.052,0x212e35);
    link([0,.18,-.25],[0,.231,-.25],.058,.058,carbon);
    link([-.035,.148,-.25],[-.085,.148,-.25],.054,.054,black);
    });
   }else{
    const u=-.582;
    fit(upper(u),()=>{
    shell(0,.052,u,.047,.026,.061,.006,steel);
    profile([[u-.024,.059],[u-.012,.111],[u+.014,.108],[u+.021,.091],[u+.025,.062]],.029,carbon,0,.0023);
    for(const s of [-1,1]){
     profile([[u-.019,.062],[u-.008,.09],[u+.005,.089],[u+.015,.064]],.003,0x3f474e,s*.016,.0005);
     coin(art,.0172*s,.072,u,.0061,0x697374);

    }
    for(const x of [-1,1])shell(.019*x,.115,u,.009,.031,.027,.002,black,[0,0,-x*.18]);
    shell(0,.115,u,.006,.026,.012,.002,steel);
    });
    fit(upper(-.105),()=>{
    shell(0,.088,-.105,.057,.022,.061,.006,black);
    for(const s of [-1,1]){
     shell(.03*s,.092,-.103,.008,.019,.032,.003,0x333a40);
     coin(art,.034*s,.092,-.103,.0071,0x4d565a);
    }
    for(const x of [-1,1])shell(x*.024,.105,-.096,.012,.039,.042,.004,0x35393a,[0,0,-x*.17]);
    });
   }
  }
  if(p){
   for(const d of [-1,1]){
    rivet(d*.039,-.034,-.176);
    rivet(d*.039,-.031,-.278);
    shell(d*.036,-.023,-.212,.012,.017,.048,.003,steel);
   }
   shell(0,.015,-.136,.048,.048,.013,.007,gun);
   for(let j=0;j<5;j++)box(0,.001+j*.007,-.129,.043,.003,.004,black);
   shell(0,.053,-.241,.039,.005,.064,.002,0x222935);
  }else if(key==='ar'||l){
   pad(.211,-.067,.091,.197,black);
   profile([[-.022,.005],[.206,.009],[.205,-.144],[.058,-.069],[-.033,-.061]],.075,0x373c40);
   shell(0,.016,.095,.091,.044,.204,.012,l?0x5b6445:0x615846);
   for(const d of [-1,1]){
    profile([[.026,-.012],[.165,-.014],[.177,-.083],[.083,-.041]],.006,black,d*.039);
    for(let j=0;j<4;j++)box(.045*d,.013,.049+j*.019,.003,.027,.008,carbon,[-.22,0,0]);
    for(let j=0;j<10;j++){
     const z=-.36-j*(l?.03:.022);
     if(j%3===0)rivet(d*.045,-.009,z,.005);
    }
    shell(d*.045,-.018,-.44,.009,.018,.152,.002,carbon);
    shell(d*.05,-.044,-.214,.009,.012,.218,.002,l?0x8a9269:0x8a7650);
    box(d*.051,.044,-.27,.005,.012,.038,black);
    for(let i=0;i<3;i++)box(d*.054,.041,-.259-i*.011,.003,.007,.005,finish);
   }
   if(l){
    fit(lensFrame,()=>{
    pipe(.148,-.535,.006,.067,black);
    pipe(.148,-.538,.005,.059,0x253e49);
    for(let j=0;j<24;j++){
     const a=j*pi/12;
     box(.03*Math.cos(a),.22,-.25+.03*Math.sin(a),.004,.021,.004,steel,[0,-a,0]);
    }
    rings(-.063,.148,.067,.006,2,.01,0x7a8361);
    for(let j=0;j<4;j++)box(0,.231,-.238-j*.008,.018,.003,.002,finish);
    });
   }else{
    for(const y of [.011,.024,.037])box(0,y,.199,.064,.002,.006,black);
    rings(-.578,.008,.029,.007,2,.012,0x957447);
   }
  }
  // Small edge highlights, cast housings and countersunk details. These are
  // static decoration, merged into the same draw call as the main body.
  if(key==='pistol'){
   for(const d of [-1,1]){
    for(let j=0;j<3;j++)box(d*.033,-.035,-.216-.021*j,.012,.008,.01,edge);
    shell(d*.025,.047,-.213,.007,.006,.036,.001,silver);
   }
   shell(0,.053,-.154,.059,.009,.044,.003,black);
   shell(0,.05,-.382,.045,.012,.051,.003,edge);
  }else if(key==='crown'){
   shell(0,.053,-.148,.064,.012,.058,.004,gun);
   for(let j=0;j<8;j++)box(0,.063,-.281-j*.02,.028,.003,.009,0x855435);
   for(const d of [-1,1]){
    for(let i=0;i<4;i++)box(d*.047,-.026,-.144-.007*i,.003,.016,.003,0x774b34,[.22,0,0]);
    rivet(d*.034,.017,-.159,.009);
    rivet(d*.035,-.039,-.191,.005);
    shell(.02*d,.007,-.117,.012,.029,.016,.003,gun);
   }
   for(let k=0;k<8;k++){
    const angle=pi*k/4;
    pipe(-.008+.046*sin(angle),-.188,.015,.009,copper,.046*cos(angle));
   }
  }else if(key==='swift'||key==='forge'){
   const swift=key==='swift',z=swift?-.117:-.096,y=swift?.067:.101;
   fit(archFrame,()=>{
   for(const d of [-1,1]){
    const x=d*(swift?.05:.048);
    shell(x,y+.016,z,.012,.029,.048,.004,gun);
    rivet(x+d*.007,y+.018,z,.008);

   }
   for(let j=0;j<5;j++)box(0,y-.01,z+.039+j*.006,.054,.003,.003,edge);
   });
   const tr=swift?-.008:.011;
   shell(0,swift?.04:.066,tr-.038,.072,.016,.047,.004,gun);
   for(let j=-2;j<=2;j++)box(j*.011,swift?.05:.076,tr-.038,.004,.003,.029,black);
   if(swift){
    shell(0,.008,.003,.084,.067,.019,.011,carbon);
    for(const d of [-1,1]){
     rivet(.054*d,.008,-.023,.007);
     shell(d*.047,-.066,-.094,.009,.013,.094,.002,0xb76c3c);
    }
   }else{
    shell(0,.026,.006,.117,.061,.028,.009,gun);
    for(let j=0;j<5;j++)box(0,.012+j*.008,.022,.084,.003,.003,black);
    for(const d of [-1,1]){
     shell(d*.062,-.007,-.042,.016,.039,.048,.005,0x414039);
     rivet(d*.071,-.009,-.038,.009);
    }
   }
  }else if(w.scope){
   const y=l?.148:.151;
   const color=l?0x898956:0x8197a8;
   const z=l?.018:-.021;
   fit(lensFrame,()=>{
   pipe(y,z,.019,.065,0x212529);
   curvedBand(art,0,y,z,.069,.021,0x323941,48,.042);
    curvedBand(art,0,y,z-.013,.067,.004,color,0,0);
    curvedBand(art,0,y,l?-.47:-.451,.078,.032,0x292f33,40,.038);
    curvedBand(art,0,y,l?-.491:-.473,.076,.005,l?0x7e8765:steel,0,0);
    for(let j=0;j<12;j++){
     const a=j*pi/6;
     box(.068*cos(a),y+.068*sin(a),z,.003,.0031,.012,j%3?steel:color,[0,0,a]);
    }
   for(const d of [-1,1]){
    for(let j=0;j<6;j++)box(d*.026,.126,-.237+j*.008,.004,.013,.004,0x272c2f);
   }
   });
   for(const d of [-1,1])rivet(d*(l?.047:.052),-.028,-.138);
   if(!l){
    shell(0,.026,.032,.073,.031,.056,.007,black);
    for(const d of [-1,1]){
     for(let r=0;r<3;r++)rivet(d*.035,-.012+r*.001,.04+.053*r,.006);
     rivet(d*.036,-.107,.196,.011);
     shell(d*.045,.03,.124,.011,.026,.142,.005,steel);
     for(let j=0;j<4;j++)box(d*.051,.029,.071+j*.016,.004,.012,.006,black);
    }
   }
  }else{
   fit(upper(-.105),()=>{
   for(const d of [-1,1]){
    rivet(d*.033,.099,-.097,.006);
    shell(d*.021,.095,-.129,.016,.012,.029,.003,gun);
    oval(d*.023,.107,-.073,.006,.006,.003,0xe8d399);
   }
   shell(0,.111,-.089,.047,.008,.014,.002,black);
   });
  }

  detailPass(art,key);castPanels(T,art,key);saltEnamelRelief(art,key);
  if(edition)customArt(code,art,pipe,rivet);
  const lip=key==='crown'?.015:p?.014:key==='swift'?.004:key==='forge'?.012:key==='nival'?.006:.008;
  const r=side?.019:key==='swift'?.038:key==='forge'||key==='nival'?.033:.022;
   curvedBand(art,0,lip,tip+.008,r*1.16,.017,0x2c3439,22,.04);
   curvedBand(art,0,lip,tip-.004,r*.98,.006,0x454e52,0,0);
  pipe(lip,tip-.001,.008,r,edge);pipe(lip,tip-.005,.002,r*.73,0x0d0e11);
  });
  lowerArt(key,art,grip,true,code==='lark'||code==='bastion');
  done();const poseHands=hands(g,side,grip+body[2]*(frontHand-grip),grip,key);

  if(w.scope){
   // Convex coated display lens. Specular bands move with the viewing angle.
   const optic=new T.ShaderMaterial({
    vertexShader:`
     varying vec2 lensUV;varying vec3 surface,observer;
     void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      lensUV=uv;surface=normalMatrix*normal;observer=-v.xyz;
      gl_Position=projectionMatrix*v;
     }`,
    fragmentShader:`
     varying vec2 lensUV;varying vec3 surface,observer;
     void main(){
      vec2 p=(lensUV-.5)*2.;float r=length(p);
      vec3 eye=normalize(observer),normal=normalize(surface);
      normal=normalize(normal+vec3(p*.104,0.));
      vec2 bias=eye.xy-normal.xy;
      vec2 q=p+.67*bias;
      float reflection=exp(-pow(abs((q.y-.44*q.x-.5)*3.39),2.));
      float streak=exp(-pow(abs((q.y-.38*q.x-.58)*13.),2.));
      vec3 c=mix(vec3(.006,.013,.022),vec3(.028,.102,.145),.26+.23*q.y+.3*dot(eye,normal));
      c+=vec3(.079,.251,.329)*reflection*.61+vec3(.15,.27,.35)*streak*.62;
      c+=vec3(.112,.018,.088)*exp(-7.*length(q+vec2(.4,.62)));
      c+=vec3(.56,.77,.84)*exp(-39.*length(q-vec2(-.24,.5)));
      float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),2.);
      vec2 disc=q-vec2(.44,-.71);
      float curved=abs(length(disc)-.87);
      c+=vec3(.031,.154,.185)*exp(-curved*29.)*smoothstep(.01,.67,r);
      c+=vec3(.37,.134,.061)*exp(-abs(length(p-.18*bias)-.812)*37.)*(.11+.54*fresnel);
      c+=vec3(.043,.057,.066)*fresnel;
      c*=1.-.73*smoothstep(.59,1.,r);
      c+=vec3(.102,.135,.106)*(1.-smoothstep(.002,.022,abs(r-.933)));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`
   });
   const front=new T.Mesh(new T.CircleGeometry(l?.0515:.049,56),optic);
   front.position.set(0,l?.148:.151,l?.036:.0003);
   const rear=front.clone();rear.rotation.y=pi;rear.scale.setScalar(1.12);
   rear.position.z=l?-.542:-.493;
   for(const lens of [front,rear]){
    lens.applyMatrix4(lensFrame);lens.applyMatrix4(bodyTransform);
    display.add(lens);
   }
  }

  const stamp=document.createElement('canvas');stamp.width=768;stamp.height=192;
  const ink=stamp.getContext('2d');
  const id=Object.keys(WEAPONS).indexOf(key)+1;
  ink.fillStyle='#d2cdc2';ink.font='bold 84px monospace';
  ink.fillText(edition?.name||w.name,33,89);
  ink.font='bold 45px monospace';ink.fillText('BRCH  0'+id+'   F-64',35,157);
  ink.fillStyle=w.color;ink.fillRect(5,15,9,148);
  for(let j=0;j<3;j++)ink.fillRect(566+j*58,149,49,9);
  ink.fillStyle='#c1c8c7';
  for(let j=0;j<11;j++)for(let k=0;k<11;k++){
   const tile=(j<3&&k<3)||(j>7&&k<3)||(k>7&&j<3);
   const centre=(j===1||j===9)&&(k===1||k===9);
   if(tile?!centre:(j*59+k*29+j*k*31+id*57)%23>11)ink.fillRect(586+j*11,16+k*11,11,11);
  }
  ink.globalCompositeOperation='destination-out';
  for(let j=0;j<402;j++)ink.fillRect(j*37%768,j*71%192,j%4+1,2);
  const map=new T.CanvasTexture(stamp);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  const decal=new T.Mesh(new T.PlaneGeometry(side?.085:.111,side?.021:.027),new T.MeshBasicMaterial({map,transparent:true,opacity:.79,depthWrite:false}));
  decal.rotation.y=-pi/2;
  const stamps={pistol:[-.03955,.013,-.273],crown:[-.037,.015,-.377],ar:[-.05,.043,-.161],sniper:[-.05,.043,-.161],swift:[-.055,.011,-.236],forge:[-.065,.011,-.159],nival:[-.054,.006,-.187]};
  decal.position.set(...stamps[key]);
  decal.applyMatrix4(bodyTransform);display.add(decal);
  const other=decal.clone();other.rotation.y=pi/2;other.position.x*=-1;display.add(other);
  const flash=group(g,0,.008,tip-.037);
  flash.position.applyMatrix4(bodyTransform);
  const pulse=pulseArt(T,g,flash,key);
  skins.bind(code,display);
  return {g,flash,display,aim,poseHands,key,pulse};
 }


 // The skeleton is split into a torso and two articulated legs. Invisible simplified
 // proxies are used for hit testing so decorative folds don't alter gameplay.
 const shade=document.createElement('canvas');shade.width=shade.height=64;
 const c=shade.getContext('2d'),grad=c.createRadialGradient(32,32,3,32,32,32);
 grad.addColorStop(0,'#000b');grad.addColorStop(.5,'#0005');grad.addColorStop(1,'#0000');c.fillStyle=grad;c.fillRect(0,0,64,64);
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
 const friendMark=new T.MeshBasicMaterial({color:0xa8f6fa}),dummy=new T.MeshBasicMaterial({visible:false});
 // Low-detail shared silhouettes for remote characters.
 const outlines=new Map(),decalQuad=new T.PlaneGeometry();
 // Use a separate finish on carried props so clothing dye and folds never
 // cross onto a hard surface in an enlarged portrait or in the world.
 const carriedFinish=new T.MeshLambertMaterial({vertexColors:true});
 carriedFinish.customProgramCacheKey=()=>'carried-satin';
 carriedFinish.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 objectPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n objectPoint=position;');
  s.fragmentShader='varying vec3 objectPoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 look=normalize(vViewPosition);
   vec3 reflected=reflect(-look,normal);
   float satin=smoothstep(.007,.079,diffuseColor.g);
   float grazing=pow(clamp(1.-abs(dot(normal,look)),0.,1.),3.);
   float band=1.-smoothstep(.025,.23,abs(reflected.y-.36*reflected.x-.24));
   float sky=smoothstep(.18,.78,reflected.y);
   vec2 uvDetail=objectPoint.zy+objectPoint.x*vec2(.47,.31);
   float resolved=1.-smoothstep(.0004,.004,length(fwidth(uvDetail)));
   float grain=fract(sin(dot(floor(uvDetail*vec2(324.,1221.)),vec2(3.17,42.19)))*7853.);
   float glint=pow(max(0.,dot(reflected,normalize(vec3(-.29,.59,.79)))),38.);
   outgoingLight*=1.+.16*resolved*(grain-.5);
   outgoingLight+=vec3(.124,.157,.201)*(.19+.77*satin)*(.5*sky+.41*band+.63*grazing+1.11*glint);
   outgoingLight+=vec3(.093,.078,.058)*max(0.,reflected.x)*satin;
   #include <opaque_fragment>`);
 };
 function silhouette(key){
  if(outlines.has(key))return outlines.get(key);
  const art=batch(new T.Group()),{box,link,done,sweep,shell,fit}=art,w=WEAPONS[key],side=w.side;
  const tint=new T.Color(w.color).multiplyScalar(.54);
  const len={ar:.73,swift:.54,sniper:.95,nival:1.03,forge:.89,crown:.48,pistol:.41}[key];
  const center=side?-.26:-.16;
  fit(artPivot(T,0,-.063,-.135,...modelFit[key].body),()=>{
  const span=side?.135:.27,thick=side?.078:.101;
  sweep([0,.003,center+span],[0,.003,center-span],[
   [0,.06,.069,.7],[.076,thick,.104],[.36,thick,.113],[.68,thick,.113],
   [.89,thick*.957,.104],[1,thick*.844,.092]],0x313941,10,.39);
  shell(0,.014,center,thick+.003,.047,span*1.53,.008,tint);
  for(const sign of [-1,1]){
   for(let i=0;i<3;i++)box(sign*(thick*.5+.002),.013,center+span*(.17+.19*i),.006,.037,.013,carbon,[-.41,0,0]);
   art.insert(decalQuad,sign*(thick*.5+.0035),.015,center-.38*span,.051,.014,1,black,[0,sign*pi/2,0]);
  }
  sweep([0,.012,-.309],[0,.012,-len],[
   [0,.044,.044],[.69,.034,.034],[.741,.029,.029],[.762,.045,.045],
   [.96,.045,.045],[1,.041,.041]],black,12);
  if(customArt){
   // The small world prop gets a matching enamel signature and warm inlays.
   const dye=saltEnamel[key],stripe=dye[1];
   const edge=0xb6b8ad,slate=0x45535b;
   sweep([0,.012,-len+.036],[0,.012,-len-.004],
    [[0,.047,.047,.8],[.16,.051,.051],[.24,.052,.052],[.8,.051,.051],[1,.048,.048]],slate,14);
   sweep([0,.012,-len-.004],[0,.012,-len-.005],[[0,.039,.039],[1,.036,.036]],0x111921,12);
   for(const s of [-1,1]){
    shell(s*(thick*.51+.006),.008,center-span*.21,.007,.063,span*.94,.003,0x29313a);
    box(s*(thick*.51+.011),.029,center-span*.21,.006,.007,span*.79,stripe);
    for(let i=0;i<4;i++)box(s*(thick*.51+.011),.003,center+span*(.134-.132*i),.005,.023,.009,i===1?stripe:slate,[-.4,0,0]);
    for(const j of [0,1])box(s*(thick*.51+.011),-.01,center+span*(.182-.798*j),.006,.009,.009,edge);
   }
  }
  for(const t of [.79,.913]){
   const z=-.309-t*(len-.309);
   link([0,.012,z],[0,.012,z-.007],.048,.048,t>.8?steel:tint);
  }
  if(side){
   if(key==='crown')link([0,0,-.185],[0,0,-.289],.127,.127,steel);
  }else{
   const big=key==='forge',compact=key==='swift';
   const front=compact?.468:big?.665:key==='nival'?.679:.58;
   sweep([0,.004,-.289],[0,.004,-front],[[0,.09,.097],[.15,.099,.101],
    [.73,.094,.091],[.97,.081,.082],[1,.064,.076]],key==='nival'?tint:steel,10,.59);
   for(const side of [-1,1]){
    for(let i=0;i<(compact?4:7);i++)box(side*.046,.017,-.333-(front-.373)*i/(compact?4:7),.009,.021,.015,black,[-.32,0,0]);
    box(side*.041,-.016,-.294-(front-.294)*.47,.014,.012,(front-.294)*.81,tint);
    if(customArt){
     const n=compact?5:9;
     for(let j=0;j<n;j++){
      const z=-.321-(front-.368)*j/(n-1);
      box(side*.048,.02,z,.012,.027,.009,0x1d282f,[-.31,0,0]);
      box(side*.05,-.015,z,.006,.009,.014,j%4?0x455760:saltEnamel[key][1]);
     }
     box(side*.043,.042,-.303-(front-.323)*.51,.012,.008,front-.358,saltEnamel[key][1]);
    }
   }
   box(0,.056,-.32,.065,.014,.317,carbon);
   for(let j=0;j<8;j++)box(0,.067,-.296-.021*j,.069,.012,.01,steel);
   box(0,.067,-.16,.083,.047,.26,black);
   for(const s of [-1,1]){
    box(.042*s,.067,-.139,.003,.018,.161,steel);
    // A painted stripe needs only its visible face.
    art.insert(decalQuad,.0438*s,.067,-.153,.081,.007,1,saltEnamel[key][1],[0,s*pi/2,0]);
    for(let j=0;j<3;j++)art.insert(decalQuad,.0438*s,.067,-.092+j*.011,.005,.011,1,j===0?0xb89763:0x7c8180,[.22,s*pi/2,0]);
   }
   if(w.scope){
    const [,a,b,c]=modelFit[key].top,z=-.196;
    const y=.084+.044*b;
    link([0,y,z+.213*c],[0,y,z-.21*c],.087*a,.087*a,carbon);
    link([0,y,z-.122*c],[0,y,z-.288*c],.124*a,.124*a,black);
   }else{
    shell(0,.099,-.094,.054,.041,.05,.005,carbon);
    art.insert(decalQuad,0,.1198,-.094,.044,.038,1,steel,[-pi/2,0,0]);
    box(0,.098,-.12,.034,.022,.004,0x32505b);
    art.insert(decalQuad,0,.104,-.1223,.031,.005,1,0x7699a2,[0,pi,0]);
   }
  }
  });
  lowerArt(key,art,-.135,false);
  const geo=done().geometry;
  outlines.set(key,geo);return geo;
 }

 // Share the fabric shader across outfit variants. Fade the weave with
 // distance to prevent tiny checks from sparkling on moving characters.
 const uniformFabric=crowd.clone();
 uniformFabric.customProgramCacheKey=()=>'operator-fabric';
 uniformFabric.onBeforeCompile=s=>{
  s.vertexShader='attribute float visor;varying float lens;varying vec3 localCloth;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlens=visor;localCloth=position;');
  s.fragmentShader='varying float lens;varying vec3 localCloth;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 clothUV=vec2(localCloth.x+.79*localCloth.z,localCloth.y+.27*localCloth.z);
   float closeness=1.-smoothstep(.001,.008,length(fwidth(clothUV)));
   float dye=sin(133.*clothUV.x+sin(79.*clothUV.y)*2.)+.76*cos(141.*clothUV.y)+sin(283.*clothUV.x-106.*clothUV.y);
   float speck=fract(sin(dot(floor(clothUV*730.),vec2(14.37,37.72)))*9513.73);
   outgoingLight*=1.+closeness*((speck-.5)*.19-.19*smoothstep(.44,.53,dye)+.13*smoothstep(.95,1.04,-dye));
   float fabricEdge=pow(max(0.,1.-abs(normal.z)),3.);
   float chroma=max(diffuseColor.b,diffuseColor.r)-min(diffuseColor.b,diffuseColor.r);
   float enamel=smoothstep(.66,.88,chroma/max(.001,max(diffuseColor.b,diffuseColor.r)))*smoothstep(.109,.25,chroma);
   vec3 bounce=reflect(-normalize(vViewPosition),normal);
   vec2 cotton=vec2(clothUV.x+.49*clothUV.y,clothUV.y-.37*clothUV.x);
   float ridges=sin(cotton.x*1387.)*sin(cotton.y*1505.);
   float canvasMask=1.-smoothstep(.06,.146,chroma);
   float foldLine=sin(45.*localCloth.y+2.4*cos(clothUV.x*29.)+sin(clothUV.y*43.));
   float flecks=.59*sin(43.*cotton.x+sin(63.*cotton.y)*1.8)+.34*cos(132.*cotton.y)+.19*dye;
   float clump=smoothstep(.27,.44,flecks)-.57*smoothstep(.77,.92,-flecks);
   vec2 patches=floor(cotton*117.);
   float checker=fract(sin(dot(patches,vec2(87.697,53.776)))*17369.);
   float seam=step(.91,checker)*smoothstep(-.72,.62,flecks);
   float foldShade=.092*foldLine-.216*clump+(.084*ridges+.118*seam)*closeness;
   outgoingLight*=.914+.065*smoothstep(-.08,.26,localCloth.y)+canvasMask*foldShade;
   outgoingLight+=vec3(.036,.046,.059)*fabricEdge;
   outgoingLight+=vec3(.032,.044,.056)*pow(max(0.,dot(bounce,normalize(vec3(.2,.84,.58)))),13.)*canvasMask;
   outgoingLight+=.16*enamel*diffuseColor.rgb;
   if(lens>.5){
    // Pan a broad horizon and two softbox reflections over the curved visor.
    vec3 r=inverseTransformDirection(bounce,viewMatrix);
    float skylight=smoothstep(-.04,.075,r.y);
    float glint=pow(max(0.,dot(bounce,normalize(vec3(.43,.37,.82)))),54.);
    float strip=1.-smoothstep(.021,.056,abs(r.y-.27-.094*r.x));
    float fresnel=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
    outgoingLight=diffuseColor.rgb*(.36+.62*skylight)+vec3(.052,.086,.136)*skylight;
    outgoingLight+=vec3(.68,.82,.97)*(.43*strip+.38*fresnel+.78*glint);
    vec2 skyline=vec2(atan(r.x,r.z),r.y);
    float mult=floor(skyline.x*14.);
    float tower=.03+.16*fract(sin(mult*371.)*103.05);
    float structure=1.-smoothstep(tower-.023,tower+.021,r.y);
    float speckle=smoothstep(.988,1.,speck)*closeness;
    outgoingLight*=.75-.26*structure;
    outgoingLight+=vec3(.27,.43,.56)*smoothstep(.15,.97,r.y)*.54;
    outgoingLight+=vec3(.012,.023,.04)+.083*speckle;
    outgoingLight+=vec3(.44,.62,.79)*exp(-abs(r.x+.71*r.y-.36)*33.)*.37;
   }
   outgoingLight+=vec3(.139,.174,.211)*enamel*pow(max(0.,dot(bounce,normalize(vec3(-.46,.53,.63)))),10.);
   #include <opaque_fragment>
  `);
 };

 const templates=new Map();
 function operator(ally,variant){
  const g=new T.Group(),body=group(g,0,.94,0),legs=[];
  const tint=CAST_COLORS[+!ally],suit=tint.suit[variant];
  const {trim,pants,vest,band,edge}=tint;
  const panel=batch(body);
  const {link,oval,box,contour,shell,done,sweep}=panel;
  // The waist narrows between the folded hem and the chest. Keep the
  // weight on the pelvis and let the shoulder silhouette change with gait.
  contour([[-.162,0,.026,.288,.206,.52],[-.12,0,.021,.368,.273,.81,.045],
   [-.058,0,.006,.394,.291,1,.04],[-.017,0,.01,.383,.278,.78,.06],
   [.018,0,.01,.374,.282,.72]],pants,16,.84);
  contour([[.005,0,.01,.378,.285,.73],[.042,0,.016,.369,.273,1,.046],[.067,0,.013,.332,.251,.61,.038],
   [.098,0,.009,.367,.292,1,.046],[.125,0,.007,.353,.265,.76,.069],
   [.22,0,-.01,.391,.282,1,.049],[.34,0,-.028,.453,.305],
   [.429,0,-.034,.498,.295,1,.03],[.479,0,-.037,.449,.246],
   [.53,0,-.037,.257,.183,.9]],suit,16,.84);
  contour([[.102,0,-.01,.374,.335,.64],[.142,0,-.011,.41,.354,.99,.012],
   [.229,0,-.022,.424,.359],[.358,0,-.029,.454,.351],
   [.421,0,-.03,.39,.318],[.476,0,-.047,.31,.249,.8]],vest,14,.69);
  contour([[.146,0,-.187,.257,.057,.72],[.189,0,-.19,.327,.066],
   [.337,0,-.198,.328,.082],[.417,0,-.191,.229,.072],
   [.437,0,-.189,.183,.058]],ally?0x354857:0x635141,12,.42);
  const strap=ally?0x394958:0x73604e;
  for(const k of [-1,1]){
   sweep([k*.12,.354,-.188],[k*.181,.494,-.097],[[0,.069,.052],[.58,.081,.057],[1,.08,.062]],strap,8,.58);
   sweep([k*.181,.493,-.111],[k*.148,.474,.107],[[0,.083,.069],[.46,.092,.066],[1,.083,.063]],strap,8,.59);
   box(k*.148,.427,-.182,.071,.043,.034,carbon,[-.44,.07,-k*.41]);
   box(k*.148,.432,-.197,.048,.012,.014,trim,[-.44,.07,-k*.41]);
   link([k*.164,.215,-.21],[k*.156,.347,-.222],.009,.011,trim);
   for(let j=0;j<3;j++){
    box(k*.072,.241+.032*j,-.239,.128,.017,.01,strap);
    box(k*.203,.156+.054*j,-.003,.022,.029,.167,strap);
   }
   box(k*.179,.047,-.108,.061,.092,.114,vest,[0,-.25*k,0]);
   box(k*.179,.068,-.151,.067,.028,.054,strap,[0,-.25*k,0]);
  }
  for(let i=-1;i<=1;i++){
   const x=i*.106;
   contour([[.092,x,-.201,.083,.059,.56],[.106,x,-.215,.096,.071],
    [.213,x,-.222,.099,.074],[.225,x,-.22,.093,.069]],strap,8,.41);
   box(x,.204,-.26,.094,.044,.011,vest);
   box(x,.167,-.267,.021,.081,.007,carbon);
   box(x,.153,-.272,.03,.014,.007,trim);
  }
  // Cloth team tabs, individual chest chevrons and a rear identification band.
  box(0,.368,-.234,.187,.06,.017,carbon);
  box(0,.37,-.245,.173,.043,.007,band);
  for(let j=0;j<=variant;j++){
   const x=(j-variant*.5)*.035;
   box(x,.369,-.25,.014,.038,.006,vest,[0,0,-.52]);
  }
  box(.117,.296,-.241,.038,.068,.034,black,[0,0,-.12]);
  box(.117,.31,-.26,.027,.012,.005,edge);
  contour([[.104,0,.17,.264,.098,.74],[.158,0,.176,.326,.144],
   [.324,0,.155,.344,.157],[.41,0,.142,.278,.102]],strap,12,.56);
  box(0,.32,.227,.264,.058,.016,band);
  for(let j=0;j<3;j++)box(0,.165+.038*j,.249,.284,.018,.013,vest);
  for(const k of [-1,1])box(k*.09,.228,.251,.026,.17,.014,carbon);
  contour([[-.019,0,.009,.405,.32,.57],[.011,0,.011,.408,.324],[.052,0,.01,.39,.31]],carbon,14,.72);
  box(0,.018,-.153,.071,.042,.024,steel);
  box(0,.018,-.167,.047,.026,.009,carbon);
  for(let i=-2;i<=2;i++)box(.076*i,.013,.17-.008*i*i,.062,.081,.049,vest);
  // Different collars and head covers, a common neck pivot and eye line.
  link([0,.426,-.043],[0,.656,-.079],.167,.165,black);
  contour([[.443,0,-.045,.229,.222,.71],[.486,0,-.039,.276,.259,1,.06],
   [.504,0,-.053,.241,.222,.68,.07],[.524,0,-.064,.273,.236,1,.08],
   [.552,0,-.057,.235,.212,.73,.06],[.571,0,-.06,.226,.209,1,.063],
   [.582,0,-.058,.188,.193,.7]],variant===1?vest:suit,16);
  const head=group(body,0,.558,-.071);head.name='Head';
  const h=batch(head),lid=ally?0x394f60:0x785c42,skin=ally?0xb57e61:0xbb8365;
  const shade=ally?0x745144:0x815441;
  const lens=ally?0x299fc4:0xe87c30,shine=ally?0xc1f2ff:0xffdf9e;
  const cap=variant===0,hood=variant===1;
  head.scale.set(.96,.98,.98);
  h.contour([[-.009,0,.002,.141,.15,.56],[.018,0,-.022,.163,.207],
   [.05,0,-.029,.18,.233,1,.016],[.097,0,-.012,.204,.235,1,.015],
   [.15,0,-.002,.214,.238],[.22,0,.006,.208,.219],[.26,0,.012,.173,.175],
   [.283,0,.013,.098,.135]],0x242b33,20,.87);
  // Angular cheeks curve into the chin under a soft, stitched face cover.
  h.contour([[.002,0,-.088,.085,.077,.49],[.016,0,-.091,.119,.097],
   [.051,0,-.078,.162,.142,1,.025],[.082,0,-.064,.197,.183,.89,.018],
   [.096,0,-.071,.184,.181],[.11,0,-.109,.099,.122,1,.021],
   [.124,0,-.122,.058,.08,.74]],hood?0x393d3c:0x303a44,16,.94);
  for(const k of [-1,1]){
   h.link([k*.026,.021,-.138],[k*.069,.069,-.127],.005,.007,black);
   h.link([k*.052,.085,-.145],[k*.098,.099,-.073],.006,.006,steel);
   for(let j=0;j<3;j++)h.link([k*.007,.046+j*.012,-.151-.002*j],[k*.036,.041+j*.012,-.144-.002*j],.003,.005,black);
  }
  if(hood){
   h.contour([[.083,0,-.084,.14,.107,.74],[.111,0,-.078,.173,.124],
    [.141,0,-.075,.179,.123],[.168,0,-.061,.177,.127,.74]],skin,18,.79);
   h.oval(0,.119,-.131,.034,.045,.042,skin);
   for(const k of [-1,1]){
    const angle=[0,-k*.19,-k*.122];
    h.oval(k*.042,.127,-.128,.068,.027,.021,shade,angle);
    h.oval(k*.041,.127,-.137,.035,.009,.009,0xb09e8e,angle);
    h.oval(k*.04,.127,-.141,.011,.009,.007,0x281e17);
    h.oval(k*.042,.129,-.145,.002,.002,.001,0xddd6cc);
    h.sweep([k*.018,.141,-.141],[k*.058,.147,-.132],[[0,.004,.006],[.21,.007,.008],[.78,.006,.007],[1,.004,.004]],0x332726,7);
    h.link([k*.058,.147,-.132],[k*.071,.143,-.122],.004,.005,0x352823);
    h.link([k*.022,.131,-.143],[k*.059,.133,-.138],.003,.003,0x44332d);
    h.link([k*.022,.123,-.141],[k*.058,.123,-.136],.002,.003,shade);
   }
  }else{
   // Sculpted wrap-around visor with separate upper and lower tints.
   h.contour([[.099,0,-.097,.143,.083,.78],[.108,0,-.093,.214,.112],
    [.157,0,-.086,.23,.133],[.169,0,-.085,.211,.122]],0x11181d,20,.78);
   h.contour([[.106,0,-.112,.141,.078,.5],[.114,0,-.105,.203,.108,.59],
    [.137,0,-.106,.214,.114,.88],[.151,0,-.103,.218,.113,1.35],[.158,0,-.1,.206,.11,.88]],lens,24,.85);
   for(const k of [-1,1]){
    h.link([k*.009,.146,-.163],[k*.071,.147,-.148],.003,.003,shine);
    h.link([k*.075,.147,-.146],[k*.102,.148,-.125],.002,.003,edge);
    h.link([k*.028,.151,-.16],[k*.048,.152,-.155],.005,.004,shine);
    h.link([k*.077,.13,-.093],[k*.117,.135,.019],.025,.028,black);
   }
   h.oval(0,.107,-.148,.041,.029,.036,black);
  }
  if(cap){
   h.contour([[.163,0,.004,.237,.266,.71],[.197,0,.003,.248,.275],
    [.237,0,.009,.227,.242],[.269,0,.014,.17,.193],[.285,0,.019,.081,.109]],lid,18);
   h.oval(0,.165,-.15,.228,.023,.164,lid,[-.18,0,0]);
   h.box(0,.209,-.135,.065,.039,.014,vest);
   h.box(0,.208,-.144,.041,.008,.005,band);
   // Curved brim binding, upright crown seams and sewn insignia.
   h.oval(0,.157,-.153,.232,.013,.163,vest,[-.155,0,0]);
   h.oval(0,.29,.018,.037,.014,.038,vest);
   for(const k of [-1,1]){
    h.link([.008*k,.285,-.022],[k*.053,.255,-.079],.005,.005,trim);
    h.link([k*.053,.255,-.079],[k*.073,.178,-.109],.005,.005,trim);
    h.link([0,.217,-.148],[k*.018,.209,-.148],.004,.004,edge);
    h.link([k*.052,.273,.065],[k*.068,.187,.125],.005,.005,trim);
    h.box(.12*k,.196,.025,.008,.019,.058,band,[0,.18*k,0]);
   }
  }else if(hood){
   const cover=ally?0x354755:0x675a4b;
   h.contour([[-.048,0,.054,.222,.158,.63],[.045,0,.054,.259,.178,.81,.07],
    [.15,0,.049,.251,.177,1,.06],[.216,0,.015,.253,.239,.87,.05],
    [.263,0,.004,.229,.248,1,.04],[.29,0,.006,.156,.183]],cover,16,.84);
   h.contour([[.159,0,-.012,.218,.257,.44],[.176,0,-.018,.242,.266,1,.043],
    [.23,0,-.011,.239,.266,.99,.044],[.277,0,.002,.192,.212],
    [.298,0,.005,.081,.115]],cover,16);
   h.contour([[.153,0,-.016,.219,.257,.77],[.16,0,-.018,.232,.268],[.167,0,-.018,.237,.26,.73]],vest,16);
   for(const k of [-1,1]){
    h.sweep([k*.103,.034,-.033],[k*.096,.174,-.092],[[-.42,.073,.189,.64,.062],[.18,.06,.145,1,.081],[.6,.058,.127,1,.062],[1,.053,.093]],cover,10);
    h.link([k*.071,.154,-.132],[k*.081,.106,-.135],.009,.011,vest);
    h.link([k*.081,.106,-.135],[k*.091,.032,-.11],.011,.013,vest);
    h.link([k*.091,.032,-.11],[k*.073,-.012,-.105],.01,.012,vest);
    h.link([k*.009,.284,-.055],[k*.023,.257,-.101],.003,.003,trim);
    h.link([k*.023,.257,-.101],[k*.027,.166,-.151],.003,.003,vest);
    h.sweep([k*.094,.036,-.089],[k*.09,.206,-.084],
     [[-.31,.056,.083,.52],[.01,.081,.088],[.56,.069,.086,.69],[.87,.061,.094],[1.19,.038,.057,.68]],cover,8);
    h.link([k*.086,.036,-.138],[k*.082,.149,-.137],.006,.007,trim);
    h.link([k*.099,.152,-.129],[k*.067,.189,-.142],.012,.012,vest);
    h.link([k*.067,.189,-.142],[0,.198,-.148],.008,.009,vest);
    h.link([k*.077,.02,-.122],[k*.09,-.061,-.144],.007,.007,carbon);
    h.link([k*.09,-.061,-.144],[k*.089,-.087,-.142],.011,.01,edge);
    h.box(k*.117,.108,-.081,.021,.048,.054,vest,[0,0,.067*k]);
    h.box(k*.129,.113,-.084,.005,.017,.036,band);
   }
   h.contour([[-.026,0,-.114,.118,.066,.61],[.025,0,-.118,.17,.062],[.064,0,-.112,.163,.077,.86]],cover,10);
   for(const k of [-1,1]){
    h.link([0,.004,-.151],[k*.056,.053,-.145],.005,.006,vest);
   }
  }else{
   h.contour([[.162,0,.012,.236,.272,.5],[.176,0,.012,.259,.302],
    [.218,0,.012,.264,.302],[.254,0,.011,.237,.268],
    [.286,0,.008,.175,.211],[.303,0,.013,.092,.13]],lid,18);
   h.contour([[.166,0,.009,.251,.29],[.177,0,.009,.269,.31],[.184,0,.009,.265,.306]],carbon,18);
   h.box(0,.214,-.14,.065,.051,.025,carbon);
   h.box(0,.215,-.154,.046,.018,.007,steel);
   h.box(0,.215,-.16,.025,.007,.006,edge);
   for(const k of [-1,1]){
    h.box(k*.104,.218,-.016,.068,.038,.167,steel,[0,0,-k*.21]);
    h.box(k*.121,.211,-.018,.036,.041,.138,vest,[0,-.035*k,-k*.24]);
    h.box(k*.139,.218,-.029,.012,.014,.062,band);
    h.link([k*.031,.293,-.038],[k*.059,.238,-.119],.041,.031,carbon);
    h.link([k*.048,.275,-.079],[k*.063,.238,-.12],.023,.018,lid);
    h.box(k*.055,.203,-.137,.042,.017,.013,vest,[.17,.23*k,0]);
    h.link([k*.116,.188,-.091],[k*.094,.197,-.125],.009,.009,edge);
    h.box(k*.077,.149,.13,.046,.07,.033,black);
    h.box(k*.077,.153,.148,.031,.017,.006,band);
    h.link([k*.069,.235,-.123],[k*.057,.298,-.01],.008,.01,trim);
    h.link([k*.057,.298,-.01],[k*.067,.257,.105],.008,.011,trim);
    for(let j=0;j<3;j++)h.link([k*(.045+j*.013),.195,-.141+j*.006],[k*(.049+j*.013),.211,-.14+j*.006],.004,.006,carbon);
   }
  }
  if(!hood)for(const k of [-1,1]){
   h.oval(k*.113,.113,.021,.064,.113,.091,black);
   h.oval(k*.131,.112,.02,.047,.088,.076,lid);
   h.box(k*.151,.117,.022,.012,.034,.051,steel);
   h.box(k*.157,.118,.022,.004,.008,.032,edge);
   h.link([k*.087,.06,-.104],[k*.044,.004,-.123],.008,.01,trim);
   h.link([k*.051,.027,-.139],[k*.064,.04,-.13],.006,.008,band);
   h.link([k*.136,.147,.036],[k*.116,.223,-.012],.017,.021,carbon);
   h.link([k*.09,.051,-.061],[k*.115,.11,-.021],.014,.016,black);
  }
  if(!cap){
   h.link([.126,.093,-.007],[.117,.053,-.132],.008,.009,trim);
   h.link([.117,.053,-.132],[.079,.048,-.156],.008,.008,black);
   h.oval(.072,.048,-.157,.031,.021,.017,black);
  }
  outfitDetail(h,{link,box},cap,hood,ally,variant);
  castRegalia(panel,h,ally,variant);
  if(customArt){frontWardrobe(panel,h,ally,variant);tailorFront(panel,h,ally,variant);}
  h.done();
  // Each uniform also has a different outline from the rear.
  for(const k of [-1,1]){
   box(k*.127,.331,.24,.017,.034,.012,edge);
   box(k*.083,.268,.259,.049,.036,.016,steel);
   box(k*.083,.269,.27,.028,.013,.004,trim);
   if(cap){
    link([k*.121,.319,.211],[k*.159,.478,.117],.029,.028,carbon);
    link([k*.131,.307,.224],[k*.05,.183,.252],.012,.01,band);
   }else if(hood){
    sweep([k*.045,.488,.087],[k*.09,.345,.211],
     [[0,.165,.156,.56],[.46,.173,.13],[.85,.136,.099,.86],[1,.109,.086,.44]],suit,8);
    box(k*.084,.381,.258,.044,.016,.024,band,[0,0,k*.34]);
   }else{
    shell(k*.147,.28,.188,.074,.159,.105,.018,vest);
    box(k*.147,.314,.244,.051,.038,.018,steel);
    box(k*.147,.317,.254,.037,.013,.007,band);
    link([k*.184,.458,.099],[k*.219,.461,-.107],.049,.031,trim);
   }
  }
  if(cap)link([-.174,.13,.223],[.174,.13,.223],.071,.067,vest);

  // The outer silhouette runs continuously over the shoulder. The lower
  // mesh turns around the elbow, tucked into the upper seam even in motion.
  for(const k of [-1,1]){
   const shoulder=[k*.218,.416,-.022],elbow=k>0?[.319,.163,-.174]:[-.24,.156,-.242];
   const wrist=k>0?[.115,.307,-.34]:[.044,.323,-.551];
   sweep(shoulder,elbow,[
    [-.205,.065,.073,.77],[-.153,.134,.142],[-.02,.188,.18],
    [.16,.191,.174,1,.037],[.32,.176,.164,.95,.018],[.49,.177,.157,1,.061],
    [.601,.155,.154,.69,.08],[.68,.163,.163,1,.076],[.745,.145,.141,.68,.066],
    [.849,.161,.155,1,.062],[.959,.157,.141,.97,.078],[1.104,.124,.12,.72],
    [1.159,.081,.072,.51]],suit,12);
   sweep(shoulder,elbow,[[.185,.196,.182,.64],[.21,.199,.183],[.34,.193,.177],[.367,.189,.174,.66]],band,12);
   sweep(shoulder,elbow,[[.375,.188,.175],[.393,.187,.174]],trim,12);
   const outer=shoulder[0]+k*(k>0?.094:.085);
   // Seat each patch on the slope of its own shoulder.
   const tabTilt=k>0?.325:-.057;
   box(outer,.395,-.033,.019,.067,.081,vest,[.4,0,tabTilt]);
   box(outer+k*.009,.398,-.032,.009,.018,.056,edge,[.4,0,tabTilt]);
   oval(elbow[0]+k*.029,elbow[1]-.019,elbow[2]+.026,.125,.129,.102,vest);
   const arm=group(body,...elbow),lower=batch(arm);
   arm.name=k===1?'Right sleeve':'Left sleeve';
   lower.sweep(elbow,wrist,[
    [-.153,.07,.074,.66],[-.077,.118,.11,.86],[.047,.144,.14],[.173,.161,.158,1,.055],
    [.283,.152,.145,.84,.048],[.354,.149,.142,1,.056],[.471,.131,.129,.84,.054],
    [.536,.135,.14,1,.063],[.63,.117,.119,.71,.067],[.691,.127,.129,1,.068],
    [.8,.113,.117,.91,.04],[.98,.095,.096,.65]],suit,10);
   lower.sweep(elbow,wrist,[[.75,.127,.125,.77],[.77,.128,.126],[.897,.117,.118],[.92,.108,.114,.72]],carbon);
   lower.sweep(elbow,wrist,[[.841,.124,.125],[.867,.124,.123]],trim);
   const [x,y,z]=wrist;
   lower.contour([[y-.047,x,z,.073,.083,.68],[y-.027,x,z-.012,.105,.109],
    [y+.029,x,z-.023,.108,.121],[y+.051,x,z-.03,.081,.104]],carbon,10);
   for(let j=0;j<4;j++){
    const w=z-.069+.026*j,lift=.047-.004*Math.abs(j-1);
    lower.sweep([x+.019*k,y+.013,w],[x+.014*k,y+lift+.026,w-.01],
     [[0,.055,.03],[.43,.061,.028],[.72,.057,.027],[1,.033,.023,.69]],0x393f41,7);
   }
   lower.link([x-.044*k,y+.006,z],[x-.053*k,y+.059,z-.054],.039,.035,steel,true);
   castCuffs(lower,k,elbow,wrist,ally,variant);
   if(customArt)tailorArm(panel,lower,shoulder,elbow,wrist,k,ally,variant);
   lower.done().position.copy(arm.position).multiplyScalar(-1);
  }


  done();
  for(const k of [-1,1]){
   const hip=group(g,.114*k,.877,0),knee=group(hip,.037*k,-.423,-.031);
   const a=batch(hip);
   a.contour([[-.427,.037*k,-.033,.158,.184,.78],[-.36,.032*k,-.024,.189,.218,.86,.058],
    [-.324,.034*k,-.035,.203,.234,1,.07],[-.27,.027*k,-.018,.191,.223,.81,.078],
    [-.228,.026*k,-.02,.218,.24,1,.07],[-.172,.02*k,-.012,.221,.239,.97,.043],
    [-.1,.011*k,-.014,.239,.271,1,.032],[-.016,0,.003,.237,.29,.91],[.06,0,.01,.205,.261,.75]],pants);
   a.link([k*.033,-.339,-.03],[k*.034,-.377,-.027],.212,.229,carbon);
   a.shell(k*.121,-.19,-.012,.081,.155,.153,.017,vest,[.09,0,k*.075]);
   a.shell(k*.143,-.148,-.012,.067,.063,.16,.012,trim,[.09,0,k*.075]);
   a.box(k*.179,-.17,-.011,.007,.067,.031,carbon);
   a.link([.081*k,-.055,-.13],[.095*k,-.303,-.11],.009,.011,trim);
   if(customArt)tailorLeg(a,k,ally,variant,'thigh');
   a.done().scale.set(.929,1,.93);
   const b=batch(knee);
   b.contour([[-.311,.018*k,.042,.136,.15,.75],[-.248,.019*k,.046,.147,.168,1,.04],
    [-.218,.018*k,.03,.182,.17,1,.09],[-.188,.016*k,.045,.148,.17,.75,.06],
    [-.148,.014*k,.041,.174,.195,.98,.055],[-.101,.008*k,.035,.18,.19,1,.047],
    [-.03,0,.007,.19,.19],[.04,0,0,.183,.198],[.085,0,0,.168,.159]],pants);
   b.link([0,-.049,.007],[0,-.086,.022],.188,.211,carbon);
   b.shell(0,.001,-.09,.154,.191,.077,.036,carbon);
   b.shell(0,.001,-.123,.134,.151,.033,.03,steel);
   for(let j=-1;j<=1;j++)b.box(0,.03*j,-.142,.084,.009,.009,carbon);
   const shoe=group(knee,.018*k,-.355,.043);shoe.name='Boot';
   b.box(k*.073,-.009,-.11,.018,.077,.027,trim,[.17,0,.12*k]);
   b.box(k*.076,.013,-.122,.021,.018,.013,band);
   b.box(0,-.057,-.132,.068,.008,.014,trim);
   if(customArt)tailorLeg(b,k,ally,variant,'shin');
   b.done().scale.set(.881,1,.92);
   const boot=batch(shoe);
   boot.contour([[-.067,0,-.047,.154,.278],[0,0,-.029,.155,.226],[.052,0,.002,.146,.168],[.128,0,.004,.156,.171]],carbon,12,.65);
   boot.shell(0,-.074,-.062,.164,.041,.286,.014,black);
   boot.oval(0,-.035,-.116,.163,.105,.21,0x333234);
   for(let j=0;j<5;j++){
    boot.box(0,.091-.023*j,-.084-.008*j,.082,.007,.014,steel,[.33,0,.15*(j%2?1:-1)]);
    boot.box(0,-.091,-.177+j*.056,.163,.015,.027,carbon);
   }
   boot.link([0,.107,.004],[0,.135,.004],.161,.177,trim);
   for(const s of [-1,1]){
    boot.box(s*.076,-.035,-.066,.009,.025,.189,vest);
    boot.box(s*.078,-.008,.04,.008,.04,.029,trim,[.31,0,0]);
    boot.box(s*.082,-.054,-.121,.008,.014,.061,trim);
   }
   if(customArt)tailorLeg(boot,k,ally,variant,'foot');
   boot.done().scale.set(.882,1,.962);legs.push({hip,knee});
  }

  const contact=new T.Mesh(new T.PlaneGeometry(1.26,.93),shadow);
  contact.rotation.x=-pi/2;contact.position.y=.014;g.add(contact);
  const marker=new T.Mesh(new T.OctahedronGeometry(.084),friendMark);marker.name='Team marker';marker.position.y=2.114;g.add(marker);
  g.traverse(m=>{if(m.material===crowd)m.material=uniformFabric;});
  return g;
 }
 function bot(id,ally,hitMeshes){
  const variant=id%3,style=Number(ally)*3+variant;
  if(!templates.has(style))templates.set(style,operator(ally,variant));
  const g=templates.get(style).clone(),[body,left,right,contact,marker]=g.children;marker.visible=ally;
  const proxy=(parent,geo,x,y,z,w,h,d,head=false)=>{
   const m=new T.Mesh(geo,dummy);m.scale.set(w,h,d);m.position.set(x,y,z);
   m.userData={actor:id,head};parent.add(m);hitMeshes.push(m);
  };
  proxy(body,low,0,.712,-.091,.366,.421,.388,true);proxy(body,cube,0,.236,-.022,.547,.607,.412);
  for(let i=0;i<2;i++){
   const k=i?1:-1,hip=i?right:left;
   proxy(body,low,k*.267,.287,-.111,.236,.448,.339);
   proxy(hip,cube,k*.024,-.18,-.018,.218,.523,.243);
   proxy(hip.children[0],cube,k*.039,-.19,0,.209,.458,.253);
  }
  const sleeveL=body.getObjectByName('Left sleeve'),sleeveR=body.getObjectByName('Right sleeve');
  const prop=new T.Mesh(silhouette('ar'),carriedFinish);sleeveR.add(prop);
  prop.receiveShadow=true;
  const head=body.getObjectByName('Head'),steps=createFootwork(T,id,left,right);
  let outfit,pose=0,prior=0,after=0,reach=0,seen=-99,beat=1;
  function tick(a,dt,t,studio,floor,poseAt=a){
   g.visible=a.alive;if(!a.alive){beat=1;seen=-99;steps.clear();return;}
   if(a.lastSeen>=0&&a.lastSeen!==seen&&!a.cast&&!a.melee)beat=0;
   seen=a.lastSeen;beat=Math.min(1,beat+dt);
   const snap=sin(beat*30)*Math.exp(-beat*15),follow=sin(beat*23)*Math.exp(-beat*12);
   if((a.slot||'ar')!==outfit){
    outfit=a.slot||'ar';prop.geometry=silhouette(outfit);prop.position.set(.103,.39,WEAPONS[outfit].side?-.232:-.221).sub(sleeveR.position);
   }
   prop.visible=!a.cast;
   prior+=dt;
   if(a.reloadAt&&prior>=WEAPONS[outfit].reload)prior=0;
   if(!a.reloadAt)prior=WEAPONS[outfit].reload;
   const wave=a.reloadAt?sin(prior/WEAPONS[outfit].reload*pi):0;
   pose=T.MathUtils.damp(pose,wave,16,dt);
   after=T.MathUtils.damp(after,pose,10.5,dt);
   reach=T.MathUtils.damp(reach,a.cast?(a.cast.released?1:-.71):0,15,dt);
   g.position.set(poseAt.x,poseAt.y||0,poseAt.z);
   const gap=a.yaw-g.rotation.y;
   g.rotation.y+=Math.atan2(Math.sin(gap),Math.cos(gap))*(1-Math.exp(-dt*21));
   const {phase,speed,tilt,forward,drop,crouch}=steps.step(poseAt,dt,g.rotation.y,studio,floor);
   const gait=sin(phase),breathe=sin(t*2.3+id);
   const lead=T.MathUtils.clamp(Math.atan2(sin(gap),cos(gap)),-.39,.39);
   const lift=.024*speed*cos(phase*2-.32)+.009*breathe;
   sleeveR.rotation.set(lift+.109*snap+.219*pose+.46*reach,-.08*pose+.042*lead,-.18*pose-.21*reach);
   sleeveL.rotation.set(.91*lift+.099*snap-.365*after-.41*reach,.301*pose+.041*lead,.144*after-.2*reach+.026*gait*speed);
   body.position.y=.929-.404*crouch+(.026*Math.abs(gait)-.014)*speed+.005*breathe-Math.min(.068,drop*.51);
   body.position.x=.018*speed*gait+.168*tilt;
   body.position.z=.021*follow+.072*crouch;
   body.rotation.x=-.188*crouch+.048*follow-.047-(.045+.069*forward)*speed+(a.cast?.released?.19:a.cast?-.14:0);
   body.rotation.z=.039*speed*cos(phase)-tilt;
   body.rotation.y=.087*gait*speed+.24*lead+.68*tilt;
   head.rotation.set(.058+.153*crouch-.034*follow+.095*speed+.013*breathe,.67*lead-.066*gait*speed-.55*tilt+.038*sin(t*1.7+id),-.62*body.rotation.z);
   marker.position.y=2.114-.43*crouch;marker.rotation.y=t*2.4;
  }
  function highlight(){
   if(!prop.geometry.boundingBox)prop.geometry.computeBoundingBox();
   return prop.localToWorld(v(0,.004,prop.geometry.boundingBox.min.z));
  }
  return {g,tick,highlight,prop};
 }
 // Fictional arena tokens share a colour band and symbol with the HUD.
 // One static mesh per colour, plus a separate glove for the release pose.
 const tokens=new Map();
 const tokenFinish=neutral.clone();
 tokenFinish.metalness=.24;tokenFinish.roughness=.47;
 tokenFinish.customProgramCacheKey=()=>'utility-enamel';
 tokenFinish.onBeforeCompile=s=>{
  rawCloth(s);
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 refl=reflect(-normalize(vViewPosition),normal);
   float paintRing=1.-smoothstep(.019,.16,abs(refl.y-.24*refl.x-.465));
   float seamLight=smoothstep(.41,.95,abs(refl.y));
   outgoingLight+=vec3(.099,.129,.162)*(paintRing+.47*seamLight);
   #include <opaque_fragment>
  `);
 };
 function token(kind){
  if(tokens.has(kind))return tokens.get(kind);
  const g=new T.Group(),{box,shell,link,oval,done}=batch(g,fabric);
  const mist=kind==='smoke',pulse=kind==='frag',accent=UTILITIES[kind].color;
  const enamel=mist?0x285862:pulse?0x8c4231:0xbbb8a2;
  const disc=(y,w,h,color)=>link([0,y-h/2,0],[0,y+h/2,0],w,w,color);
  const radius=pulse?.066:mist?.054:.049,H=pulse?.057:mist?.084:.075;
  const ring=(y,r,size,col)=>{
   for(let k=0;k<24;k++){
    const pt=i=>[r*sin(i*pi/12),y,r*cos(i*pi/12)];
    link(pt(k),pt(k+1),size,size,col);
   }
  };
  if(pulse){
   oval(0,0,0,.137,.149,.137,0x2a3035);
   for(let k=0;k<10;k++){
    const a=k*pi/5;
    for(const s of [-1,1]){
     const b=groupVector(a,.053,s*.028);
     oval(...b,.04,.063,.026,k%2?0x804434:enamel,[s*.31,a,0]);
    }
   }
  }else{
   disc(0,radius*2,H*2,carbon);
   disc(.002,radius*2+.002,H*1.62,enamel);
   for(let j=0;j<12;j++){
    const a=j*pi/6;
    box(...groupVector(a,radius,.043),.012,.028,.006,mist?0x183339:0x3e4449,[0,a,0]);
    box(...groupVector(a,radius,-.044),.012,.026,.006,mist?0x29505b:0x767a79,[0,a,0]);
   }
  }
  function groupVector(a,r,y){return [sin(a)*r,y,cos(a)*r];}
  for(const s of [-1,1]){
   disc(s*H,radius*1.75,.018,steel);
   ring(s*H*.91,radius*.89,.008,black);
   ring(s*H*.83,radius*.96,.0055,accent);
   ring(s*.022,radius+.001,.0045,accent);
  }
  disc(H+.011,radius*1.54,.014,black);disc(H+.018,radius*1.24,.006,accent);
  disc(H+.022,radius*1.08,.005,carbon);
  for(let j=0;j<6;j++)box(...groupVector(j*pi/3,radius*.37,H+.025),.005,.002,.009,accent,[0,j*pi/3,0]);
  disc(0,radius*2+.004,.04,0x182227);
  for(let j=0;j<20;j++){
   const a=j*pi/10;
   box(...groupVector(a,radius+.002,.001),.006,j%5?.008:.021,.002,j%5?0x5f686c:accent,[0,a,0]);
  }
  shell(0,0,radius+.002,.049,.042,.013,.009,black);
  shell(0,0,radius+.01,.044,.036,.005,.007,0x263137);
  const line=(x,y,X,Y,w=.0034)=>link([x,y,radius+.014],[X,Y,radius+.014],w,w,accent);
  if(pulse){
   for(let k=0;k<8;k++){
    const a=k*pi*.25;line(.006*cos(a),.006*sin(a),.014*cos(a),.014*sin(a));
   }
   oval(0,0,radius+.014,.007,.007,.006,accent);
  }else if(mist){
   for(let j=-1;j<=1;j++){
    line(-.013,j*.008,-.004,j*.008+.002);
    line(-.004,j*.008+.002,.005,j*.008-.002);
    line(.005,j*.008-.002,.013,j*.008);
   }
  }else{
   line(.006,.014,-.009,-.002,.005);line(-.009,-.002,.009,.002,.005);
   line(.009,.002,-.005,-.014,.005);
  }
  for(let k=0;k<12;k++){
   const a=k*pi/6;
   box(...groupVector(a,radius+.0039,-.013),.009,.002,.002,steel,[0,a,0]);
   if(!pulse)box(...groupVector(a,radius+.0006,.036),.005,.017,.002,0x3e4443,[0,a,0]);
  }
  done().material=tokenFinish;
  // Keep the same transform in first person and on a moving world token.
  const bead=new T.Mesh(new T.SphereGeometry(.008,12,8),new T.MeshBasicMaterial({color:accent}));
  bead.position.y=H+.024;g.add(bead);tokens.set(kind,g);
  return g;
 }

 function utilityArt(scene,viewScene){
  const grip=group(viewScene),pool=new Map(),held=new Map();
  const item=makeRight(grip,'item');
  const sleeve=animatedSleeve(grip,item.wrist,.107,1);
  for(const kind of GEAR_KEYS){
   const obj=token(kind).clone();obj.visible=false;obj.rotation.y=-.33;grip.add(obj);held.set(kind,obj);
   pool.set(kind,[]);
  }
  let raised=0,last=null;
  function clear(){
   for(const queue of pool.values())for(const item of queue)item.visible=false;
   grip.visible=false;last=null;raised=0;
  }
  function update(match,dt,t,weapon,opts={}){
   const p=match.player,kind=p.held||p.cast?.kind,age=p.cast?match.time-p.cast.start:0;
   const active=kind&&p.alive&&age<.5;
   grip.visible=!!active;
   if(active){
    if(last!==kind)raised=0;
    raised=T.MathUtils.damp(raised,1,20,dt);
    for(const [k,m] of held)m.visible=k===kind&&!p.cast?.released;
    const swing=Math.sin(pi*Math.min(1,age/.42)),lower=1-raised+Math.max(0,age-.19)*3.6;
    grip.position.set(.168-.139*swing+.004*sin(t*6),-.114+.081*swing-.29*lower+.003*sin(4*t),
      -.426-.196*swing-.01*sin(t*3));
    grip.rotation.set(.19+.88*swing-.59*lower,.19-.41*swing,-.22-.43*swing+.03*sin(t*3));
    const pace=(opts.bob||0)*(1-swing),step=opts.step||0;
    grip.position.x+=sin(step)*pace*.02;
    grip.position.y+=cos(step*2)*pace*.014+.041*(opts.jump||0);
    grip.rotation.z+=.073*pace*sin(step);
    applyInertia(grip,opts.hand,1-swing);
    grip.position.y-=.27*(opts.lower||0);
    const open=motionRamp(age,.135,.222)*(1-motionRamp(age,.29,.50));
    const radius=kind==='frag'?.012:kind==='flash'?-.007:0;
    item.hand.position.x=radius*(1-open);
    item.anchor();
    sleeve(.32-.045*swing,-.458,-.041);
    item.thumb.rotation.set(-.005+5*radius-.41*open,-.11+.36*open,.028*sin(t*2.4)-.17*open);
    item.distal.rotation.set(.325-.32*open,.15*open,-.19*open);
    for(let j=0;j<4;j++){
     const {finger,tip,end}=item.fingers[j];
     const relax=motionRamp(open,j*.083,.71+j*.091);
     const spread=(1.5-j)*(.038+.126*relax);
     finger.rotation.set((.610+.035*j-.025*j*j-5.1*radius-(j===0&&kind==='frag'?.059:0))*(1-relax)+.095*relax+.018*sin(t*2.31-j*.42),0,spread);
     tip.rotation.x=(.65-.018*j-3*radius)*(1-relax)+.13*relax;
     end.rotation.x=(.51+.011*j-2*radius)*(1-relax)+.082*relax;
    }
   }
   last=kind;
   if(active)weapon.visible=false;
   if(p.cast&&age>=.5)weapon.position.y-=.25*(.67-age)/.17;
   const counts={frag:0,smoke:0,flash:0};
   for(const a of match.utility.flying){
    const queue=pool.get(a.kind),n=counts[a.kind]++;
    if(!queue[n]){
     queue[n]=token(a.kind).clone();
     queue[n].scale.setScalar(1.51);scene.add(queue[n]);
    }
    const m=queue[n];
    m.visible=true;m.position.set(a.x,a.y,a.z);
    m.rotation.set(a.rest?1.57:a.age*10.4,.017*a.id+(a.rest?0:a.age*4.62),a.rest?0:a.age*1.49);
   }
   for(const [k,queue] of pool)for(let i=counts[k];i<queue.length;i++)queue[i].visible=false;
  }
  return {clear,update};
 }

 // Cached stage art is shared by the gallery and the two animation previews.
 const cutlery=new Map();
 function blade(key){
  if(!cutlery.has(key)){
   const art=bladeArt(T,key,audit);
   skins.bind(key,art);cutlery.set(key,art);
  }
  return cutlery.get(key);
 }
 // Cuffs follow the wrist. The far end is constrained in camera space:
 // a rotating hand can never pull a cut-off sleeve across the lens.
 function animatedSleeve(parent,anchor,radius,side,short=false){
  const cuffArt=batch(parent,cuffFabric);
  const {link,done,contour,box,shell}=cuffArt;
  const section=(y,w,d,light=1,ruffle=.008,offset=0,z=0)=>[y,offset*side,z,radius*w,radius*d,light,ruffle];
  // Model a flattened wrist, an asymmetric forearm and compression folds.
  // Section offsets keep the inner seam straighter than the outer elbow.
  const folds=[
   section(.117,.628,.598,.67),section(.158,.809,.739,.84),
   section(.183,.895,.817,1,.052),section(.21,.924,.845,1.055,.049),
   section(.244,.841,.779,.72,.078),section(.275,.954,.871,1.05,.085,.001),
   section(.318,.989,.887,1,.044,.002),section(.348,.931,.831,.78,.074,.004),
   section(.372,.997,.917,1.014,.074,.005),section(.462,1.072,.936,1,.04,.006,.003),
   section(.535,1.098,.958,.91,.045,.009,.003),section(.576,1.092,.967,.85,.056,.009,.002),
   section(.645,1.149,1.029,1,.04,.007),section(.721,1.184,1.099,1,.052,.005),
   section(.771,1.121,1.034,.81,.074,.003),section(.806,1.24,1.118,1,.045,.003),
   section(.942,1.208,1.126,.97,.028),section(1.19,1.201,1.134,.82,.026)];
  // Slant the compression folds so the fabric bunches at one side of
  // the wrist. Use the same displacement for the seam running over them.
  const drape=[0,0,.006,.013,.018,.008,-.007,-.019,-.018,.007,.029,.023,.007,-.026,-.032,-.023,0,0];
  folds.forEach((row,i)=>row.push(drape[i]*side));
  contour(folds,0x47565d,24,.93);
  saltCuff(cuffArt,section,side,radius);
  tailorWrist(cuffArt,side,radius,section);
  const signed=t=>Math.sign(t)*Math.pow(Math.abs(t),.93);
  for(const a of [.66,.73,2.24,4.03,4.124,5.53]){
   let previous;
   for(let k=0;k<folds.length;k++){
    const [y,x,z,w,d,,c,bias]=folds[k];
    const r=.503*(1+c*(.69*sin(a*3+k*2.5)+.31*cos(5*a+k*1.14)));
    const p=[x+r*w*signed(cos(a)),y+bias*(sin(a)+.22*cos(2*a)),z+r*d*signed(sin(a))];
    if(previous){
     const raised=a===4.124||a===.73;
     link(previous,p,raised?.00125:.00195,.00165,raised?0x778384:0x26353c);
    }
    previous=p;
   }
  }
  contour([section(-.081,.395,.324,.62),section(-.062,.512,.461,.79),section(-.026,.649,.596),
   section(-.014,.666,.602,.83),section(.003,.667,.641,.95),section(.018,.719,.68),section(.047,.751,.713),
   section(.098,.792,.723),section(.151,.815,.78),section(.186,.813,.777,.71)],leather,20,.84);
  contour([section(.029,.754,.72),section(.042,.805,.758),section(.139,.86,.821),
   section(.153,.846,.808,.65)],0x141e26,24,.87);
  contour([section(.05,.817,.781),section(.058,.827,.79),section(.124,.873,.846),
   section(.137,.871,.842,.77)],slate,24,.87);
  for(const t of [.06,.118])contour([section(t,.81+.63*t,.776+.61*t),
   section(t+.005,.812+.63*t,.779+.61*t)],t===.06?0xbb9258:leather,24,.87);
  for(let j=0;j<24;j++){
   const a=j*pi/12,b=a+.128;
   link([radius*.445*signed(cos(a)),.098,radius*.423*signed(sin(a))],
    [radius*.445*signed(cos(b)),.098,radius*.423*signed(sin(b))],.00135,.00135,0x929889);
  }
  // Raised, stitched travel dial on the support wrist. It follows the
  // sleeve frame, sharing the same fabric batch and motion constraint.
  const top=radius*.402;
  if(side<0){
   const dial=top+.011;
   shell(0,.091,top,.058,.072,.013,.005,leather);
   shell(0,.091,top+.007,.053,.059,.009,.004,0x87918c);
   shell(0,.091,dial,.049,.056,.006,.003,0x16212a);
   shell(0,.091,dial+.003,.041,.046,.002,.001,0x123a43);
   for(let j=0;j<12;j++){
    const a=j*pi/6;
    box(.017*sin(a),.091+.018*cos(a),dial+.0049,.0017,j%3?.003:.006,.0012,j%3?0x9dbfbe:0xf9c56e,[0,0,-a]);
   }
   link([0,.091,dial+.006],[.012,.082,dial+.006],.0018,.0016,0x7be6ed);
   link([0,.091,dial+.006],[-.009,.085,dial+.006],.002,.0018,0xfff2d1);
   for(const k of [-1,1]){
    box(k*.027,.101,dial,.004,.009,.005,ochre);
    box(k*.024,.065,dial+.004,.003,.003,.002,0xbfc6bc);
    box(k*.024,.117,dial+.004,.003,.003,.002,0xbfc6bc);
   }
  }else{
   shell(0,.091,top,.052,.071,.012,.005,leather);
   shell(0,.09,top+.006,.043,.055,.006,.003,slate);
   for(const k of [-1,1]){
    box(.007*k,.091,top+.01,.006,.033,.002,ochre,[0,0,-.32]);
    box(.022*k,.091,top+.006,.003,.044,.003,0x6a7679);
   }
  }
  // Two raised ribs, a woven return and an inset badge in the same mesh.
  for(let j=0;j<2;j++){
   const a=.157+j*.014;
   contour([section(a,.83,.786),section(a+.005,.85,.797),section(a+.011,.831,.786)],j?0x1e2b33:0x67757e,16,.82);
  }
  const arm=done(),direction=v(0,0,0),inverse=new T.Quaternion();
  const frame=new T.Matrix4(),cross=v(0,0,0),face=v(0,0,0);
  arm.name='Cuff';arm.position.copy(anchor);
  const palmAxis=v(0,0,0),swing=new T.Quaternion(),part=new T.Quaternion();
  return (x,y,z,palm)=>{
   // All parents are unscaled camera-space roots.
   arm.position.copy(anchor);
   inverse.copy(parent.quaternion).invert();
   direction.set(x??(short?.232:.34)*side,y??-.47,z??-.045).sub(parent.position).applyQuaternion(inverse).sub(anchor);
   if(palm){
    // A single camera-space swing aligns the whole pose with the forearm.
    // Split the remaining arc between the elbow and the wrist. A soft limit
    // avoids a kink at full extension and makes seeks independent of history.
    const length=direction.length();
    palmAxis.copy(up).applyQuaternion(palm.quaternion);
    swing.setFromUnitVectors(palmAxis,direction.normalize());
    const angle=2*Math.acos(Math.min(1,swing.w));
    const slack=angle>1e-6?Math.tanh(angle/.68)/angle:1/.68;
    parent.quaternion.multiply(part.identity().slerp(swing,1-.536*slack));
    arm.quaternion.identity().slerp(swing,.30*slack).multiply(palm.quaternion);
    arm.scale.y=Math.max(.46,Math.min(.60,length));
    return;
   }
   arm.scale.y=Math.max(.16,direction.length());
   // A reference normal in view space prevents sudden half turns near
   // vertical. Keep the badge facing the same side through idle and turns.
   direction.normalize();
   face.set(side*.26,.93,.33).applyQuaternion(inverse);
   cross.crossVectors(direction,face);
   if(cross.lengthSq()<1e-5)cross.set(1,0,0).applyQuaternion(inverse).cross(direction);
   cross.normalize();face.crossVectors(cross,direction);
   arm.quaternion.setFromRotationMatrix(frame.makeBasis(cross,direction,face));
  };
 }
 // Left silhouette in camera space. The back of the glove faces +Y and
 // fingertips point down -Z in bind pose. The cuff always meets the wrist.
 function freeHand(scene){
  const palm=group(scene),wrist=v(-.003,-.008,.047);
  palm.name='Free hand';palm.visible=false;
  const shell=batch(palm,fabric),ink=leather,gum=slate,olive=welt;
  const sleeve=animatedSleeve(palm,wrist,.106,-1);
  shell.sweep([-.003,-.005,.054],[.004,.003,-.051],[
   [-.12,.06,.045,.72],[.026,.077,.052],[.22,.089,.057],[.39,.104,.059],
   [.641,.109,.057],[.763,.107,.054],[.89,.103,.051],[.98,.083,.042,.88],
   [1.044,.057,.024,.72]],leather,20,.8);
  shell.sweep([.019,-.015,.031],[.038,-.012,-.024],
   [[-.2,.026,.028],[.05,.045,.047],[.44,.05,.05],[.84,.043,.04],[1,.026,.027]],slate,12);
  shell.sweep([-.002,.017,.034],[.002,.019,-.03],[
   [0,.054,.013,.62],[.14,.076,.024],[.59,.093,.031],[.9,.085,.023],[1,.052,.013,.69]],gum,16,.64);
  shell.sweep([-.002,.029,.025],[.001,.031,-.021],[
   [0,.044,.008,.75],[.16,.064,.012],[.74,.068,.013],[1,.051,.007,.79]],ink,12,.68);
  for(const z of [-.003,.006]){
   const color=z>0?ochre:olive;
   shell.link([-.015,.036,z+.006],[-.001,.037,z-.002],.0028,.0028,color);
   shell.link([-.001,.037,z-.002],[.013,.036,z+.006],.0028,.0028,color);
  }
  for(const s of [-1,1])for(let i=0;i<6;i++){
   const z=-.016+i*.0075;
   shell.box(s*.031-.003,.033,z,.0016,.0015,.004,stitch);
  }
  const fingers=[];
  for(let j=0;j<4;j++){
   const x=.0365-j*.0245,z=[-.042,-.049,-.045,-.033][j];
   const scale=[.953,1,.939,.775][j];
   const finger=group(palm,x,.002,z),tip=group(finger,0,0,-.036);
   const nail=group(tip,0,-.002,-.023);
   finger.name='Left knuckle '+j;tip.name='Left fingertip '+j;nail.name='Left distal '+j;
   finger.scale.set(.52+.48*scale,.73+.27*scale,scale);
   shell.sweep([x,.016,z-.009],[x,.022,z+.025],[
    [0,.011,.011,.72],[.13,.022,.023],[.56,.024,.025],[.81,.022,.021],[1,.012,.009,.68]],ink,12,.7);
   shell.sweep([x,.023,z-.004],[x,.029,z+.021],[
    [0,.01,.005,.78],[.15,.018,.011],[.55,.019,.012],[.9,.016,.008],[1,.01,.005,.69]],slate,12,.68);
   for(const side of [-1,1])shell.oval(x+side*.004,.031,z+.01,.002,.002,.015,olive,[-.19,0,0]);
   const base=batch(finger,fabric),pad=batch(tip,fabric),end=batch(nail,fabric);
   digitSection(base,[0,0,0],[0,0,-.036],.0245,slate);
   base.shell(0,.01,-.018,.019,.008,.021,.003,welt);
   for(let i=0;i<3;i++)base.box(0,.014,-.023+.005*i,.015,.002,.0017,leather);
   base.done();
   digitSection(pad,[0,0,0],[0,-.002,-.023],.022,slate);
   pad.shell(0,.007,-.011,.017,.008,.018,.003,welt,[.08,0,0]);
   pad.box(0,.011,-.015,.013,.0016,.0016,stitch);pad.done();
   digitSection(end,[0,0,0],[0,-.003,-.021],.021,leather,true);
   end.shell(0,.005,-.012,.015,.005,.014,.002,slate,[.15,0,0]);end.done();
   fingers.push({finger,tip,nail});
  }
  shell.done();
  const thumb=group(palm,.036,-.009,.014),end=group(thumb,.027,-.01,-.033);
  thumb.name='Left thumb';end.name='Left thumb tip';
  const base=batch(thumb,fabric),pad=batch(end,fabric);
  digitSection(base,[0,0,0],[.027,-.01,-.033],.039,slate);
  base.oval(.017,.009,-.019,.022,.013,.034,slate,[-.19,-.66,0]);
  for(let j=0;j<3;j++)base.oval(.011+.003*j,.014-.001*j,-.015-.004*j,.019,.003,.0024,j===1?ochre:welt,[-.19,-.66,.02]);
  base.done();
  digitSection(pad,[0,0,0],[.012,-.001,-.035],.031,leather,true);
  pad.oval(.008,.01,-.02,.019,.008,.023,slate,[0,-.32,0]);pad.done();
  function pose(t,draw,p,opts){
   palm.visible=true;
   const {step=t*6.4,bob=0,run=0,jump=0,hand:h}=opts;
   const {phase,focus:u,show}=p;
   const beat=(start,peak,stop)=>motionRamp(u,start,peak)*(1-motionRamp(u,peak,stop))*show;
   const open=beat(.078,.284,.567);
   const wave=beat(.412,.615,.823);
   const rest=beat(.71,.845,.98);
   const reach=motionRamp(phase,.012,.354)*(1-motionRamp(phase,.354,.934));
   const stride=bob*(1-.76*show)*(1-reach),swing=sin(step-.62)*stride;
   const travel=run*(1-show)*(1-reach),slip=(opts.slide||0)*(1-show)*(1-reach);
   const roll=h?.roll||0,side=h?.side||0,lift=h?.snap||0;
   const breathe=sin(t*2.36-.87)*.0036;
   // Sweep below the prop rather than crossing the centre of the screen.
   palm.position.set(
    -.209+.037*swing+.024*travel+.02*open-.032*slip-.053*wave-.016*side+.013*roll-.06*reach,
    -.176+breathe+.018*cos(step*2-.75)*stride+.021*swing-.013*travel+.008*open+.025*wave-.033*rest+
      jump*.043+.014*lift-.081*reach-.325*draw-.058*slip,
    -.431-.063*swing-.067*travel-.041*open+.025*wave+.056*reach-.032*jump);
   palm.rotation.set(
    .515+.13*swing+.10*open+.073*wave-.22*reach-.32*draw+.28*jump+.039*lift,
    -.617-.106*swing-.16*open+.37*wave+.143*side+.066*roll+.31*reach,
    .815-.128*swing+.187*open-.436*wave-.201*travel-.33*reach-.14*roll+.26*draw-.25*slip,
    'YXZ');
   for(let j=0;j<4;j++){
    const {finger,tip,nail}=fingers[j];
    const spread=motionRamp(open,.082*j,.694+.084*j);
    const curl=motionRamp(wave,.072*(3-j),.78+.07*(3-j));
    const trail=sin(t*2.68-.53*j)*.032+sin(step-.36*j)*stride*.084;
    const flex=.174+j*.098+trail+.26*travel+.28*reach+.15*draw+.22*curl-.325*spread+.083*jump;
    finger.rotation.set(-flex,-(1.5-j)*(.092+.071*spread-.013*travel),.026*(j-1.5));
    tip.rotation.x=-.207-.126*j-.48*flex+.46*spread-.21*curl+.097*lift;
    nail.rotation.x=-.104-.073*j-.27*flex+.16*spread-.161*curl+.048*sin(t*3.4-.65*j);
   }
   thumb.rotation.set(-.23-.35*travel+.08*swing-.47*wave+.21*open,-.34-.25*open+.21*wave,-.37+.23*open+.14*reach);
   end.rotation.set(-.166-.21*wave-.135*travel,.27-.268*open,.12*wave);
   sleeve(-.368+.028*swing-.026*side,-.458-.04*draw,-.027-.024*travel);
  }
  function lapPose(state,t,amount,sign){
   palm.visible=true;
   const phase=state.phase+(sign>0?0:pi),pace=Math.min(1,state.speed/7.1);
   const air=state.air*amount,slide=state.slide*amount,impact=state.landing*amount;
   const run=pace*amount*(1-state.slide)*(1-state.air);
   const bank=sign*state.bank*amount;
   // Elbows alternate a half-cycle apart. The hand follows a curved path,
   // leading on the upswing and relaxing as the arm returns behind the hip.
   const swing=sin(phase-.61)*run,drive=cos(phase-.55)*run;
   const reach=sign>0?air+.82*slide:.58*air+.15*slide;
   const lift=sin(t*2.71+sign*.46)*.004*amount;
   palm.position.set(
    -.231+.043*run+.042*swing+.012*drive+.008*sign-.033*reach-.02*bank,
    -.212+.025*run+.084*swing+.016*drive+.009*sign+lift+.077*reach-.038*slide-.031*impact,
    -.437-.043*run-.073*swing-.047*reach+.023*sign+.009*bank);
   palm.rotation.set(
    .414+.149*swing+.054*drive+.082*air-.223*slide-.046*impact,
    -.284-.138*swing-.043*drive+.056*reach+.139*bank,
    .769+.356*run+.072*drive-.482*reach+.054*sign-.064*bank,'YXZ');
   // Close the smaller fingers first. Open the lead hand while airborne
   // and allow each fingertip to follow through fractionally later.
   const curl=.319+.346*run+.062*swing-.221*reach+.073*impact;
   const spread=.048-.023*run+.078*reach;
   for(let j=0;j<4;j++){
    const {finger,tip,nail}=fingers[j],lag=sin(phase-j*.19-.28)*run;
    const flex=curl*(j===0?.8:1)+.036*lag;
    finger.rotation.set(-.14-flex-.05*j,-(1.5-j)*spread,.023*(j-1.5));
    tip.rotation.x=-.262-.89*flex-.032*j-.047*lag+.098*reach;
    nail.rotation.x=-.116-.77*flex-.048*j-.042*lag+.081*reach;
   }
   thumb.rotation.set(-.189+.098*run-.061*reach,.011+.118*run-.278*reach,-.17-.12*reach);
   end.rotation.set(-.225-.068*run+.054*reach,.17+.112*reach,-.057*drive);
   sleeve(-.373-.022*bank+.012*swing,-.493-.035*slide,-.04);
  }
  return {palm,pose,lapPose};
 }
 function runner(scene){
  const right=group(scene);right.scale.x=-1;
  const lead=freeHand(scene),trail=freeHand(right);
  return (state,t,amount)=>{
   lead.lapPose(state,t,amount,1);
   trail.lapPose(state,t,amount,-1);
  };
 }
 function bladeView(scene){
  const root=group(scene),art=group(root);
  root.name='Close view';root.visible=false;
  const animate=createCloseMotion(),ribbon=createRibbon(T,scene),free=freeHand(scene);
  const rig=makeRight(root,'close'),{hand,fingers,thumb,distal}=rig;
  const sleeve=animatedSleeve(root,rig.wrist,.103,1);
  let key=null;
  function update(match,t,draw,inspect,bob,swayX,swayY,opts={}){
   const p=match.player;
   const lowering=p.cast?1-(match.time-p.cast.start-.5)/.17:0;
   root.visible=p.alive&&p.melee&&!p.held&&lowering<=1;
   if(!root.visible){free.palm.visible=false;ribbon.reset();return false;}
   if(key!==p.blade||blade(p.blade).parent!==art){
    key=p.blade;art.clear();art.add(blade(key));ribbon.reset();
   }
   draw=Math.max(draw,lowering);
   const state=animate(root,key,t,draw,inspect,bob,swayX,swayY,match.time-p.swungAt,opts);
   free.pose(t,draw,state,opts);
   // Stagger the finger pads, letting them settle a little after the wrist.
   const press=state.turn+.62*draw,look=state.accent;
   const lift=sin(t*3.42)*.009;
   const cue=state.show*(motionRamp(state.focus,.062,.216)*(1-motionRamp(state.focus,.218,.398))+
     .81*motionRamp(state.focus,.628,.746)*(1-motionRamp(state.focus,.75,.947)));
   const squeeze=(opts.hand?.snap||0)*.062+state.turn*.04;
   for(let j=0;j<4;j++){
    const {finger,tip,end}=fingers[j];
    const follow=motionRamp(cue,.11*j,.675+.09*j);
    const settle=lift+.025*look*sin(t*5-j)+.031*press+.34*squeeze+.017*sin(t*2.82-j*.93)*state.show;
    finger.rotation.set(.972-.017*j+settle-.056*follow,0,.016*(1.5-j),'ZXY');
    tip.rotation.x=1.068-.028*j+.029*press-.045*follow;
    end.rotation.x=1.111+.002*j-.026*j*j+.024*look*sin(t*4-j*.75);
   }
   thumb.rotation.set(-.08*cue,.036*look+.035*cue,.05*press+lift+.075*cue);
   distal.rotation.set(.025*cue,.064*cue,-.073*press-.106*cue);
   const showBack=state.show*motionRamp(state.focus,.41,.565)*(1-motionRamp(state.focus,.72,.83));
   hand.rotation.set(.205-.29*showBack+.06*look,-.018*look,.132+.035*look);
   rig.anchor();
   sleeve(.282+.021*(opts.hand?.side||0),-.54-.34*draw,-.099,hand);
   ribbon.update(key,root,art,t,state.trail);
   return true;
  }
  return {update,root,art,hand,left:free.palm,reset:()=>{root.visible=free.palm.visible=false;ribbon.reset();}};
 }

 const models=new Map();
 function equip(key){if(!models.has(key))models.set(key,view(key));return models.get(key);}
 return {bot,equip,reflectedLight,utilityArt,token,blade,bladeView,skins,textiles,runner};
}

