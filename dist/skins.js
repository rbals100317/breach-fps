import {haloGeometry,haloMaterial} from './halo.js';
import {PRINTS,inlaySheet,paintSwatch} from './inlays.js';
import {crestGeometry} from './crests.js';
export {PRINTS};

const printKey='breach-skins-v1',dyeKey='breach-dyes-v1',lightsKey='breach-lights-v1';
export function skinSelections(keys,storage){
 const allowed=new Set(keys),known=new Map(PRINTS.map(p=>[p.id,p]));
 const choices=new Map(),variants=new Map();
 const read=key=>{try{return JSON.parse(storage.getItem(key));}catch{return null;}};
 const saved=read(printKey),old=read(dyeKey);
 let fx=read(lightsKey);
 if(typeof fx!=='boolean')fx=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const get=key=>choices.get(key)||'stock';
 const dye=key=>variants.get(key)||0;
 const valid=(id,v)=>Number.isInteger(v)&&v>=0&&v<Math.max(1,known.get(id).dyes.length);
 for(const key of keys){
  const id=saved?.[key];
  if(!known.has(id))continue;
  choices.set(key,id);
  if(old?.[key]?.[0]===id&&valid(id,old[key][1]))variants.set(key,old[key][1]);
 }
 function set(key,id,all=false,v=get(key)===id?dye(key):0){
  if(!allowed.has(key)||!known.has(id)||!valid(id,v))return false;
  for(const k of all?keys:[key]){choices.set(k,id);variants.set(k,v);}
  try{
   // Keep the original selection format readable by the 5.5 offline edition.
   storage.setItem(printKey,JSON.stringify(Object.fromEntries(choices)));
   storage.setItem(dyeKey,JSON.stringify(Object.fromEntries(keys.map(k=>[k,[get(k),dye(k)]]))));
  }catch{}
  return true;
 }
 function effects(enable){
  if(typeof enable==='boolean'){
   fx=enable;
   try{storage.setItem(lightsKey,JSON.stringify(fx));}catch{}
  }
  return fx;
 }
 return {get,dye,set,effects};
}

const paletteGLSL=`
 uniform vec3 coatInk,coatBase,coatMetal,coatGlow;
 uniform float coatKind,coatTime,coatCharge,coatMotion,coatStage;
`;
// The glow is confined to the inlay. A still image keeps the same material
// when the OS prefers reduced motion or the user disables animation.
const sampleCoat=`
 vec2 plateUV=vec2((coatPosition.x-coatTransform.x)*coatTransform.y,
  .5-(coatPosition.y+coatPosition.z*.44+coatTransform.w)*coatTransform.z);
 vec3 paint=texture2D(coatMap,plateUV).rgb;
 float bodyLuma=dot(diffuseColor.rgb,vec3(.26,.61,.13));
 float coverage=mix(.38,.988,smoothstep(.004,.031,bodyLuma));
 float seam=paint.b;
 float glint=0.;
 float sweep=0.;
 float lane=plateUV.x,level=plateUV.y;
 if(coatKind<1.5){
  float corona=sin(lane*31.+level*4.-coatTime*1.75)*.5+.5;
  sweep=corona*corona;
  glint=.09*pow(corona,6.)*(paint.g+paint.r);
 }else if(coatKind<2.5){
  float wave1=sin(34.*lane+5.7*level-1.42*coatTime);
  float wave2=cos(24.*lane-9.*level+.85*coatTime+wave1);
  sweep=.5+.25*(wave1+wave2);
  glint=.17*pow(.5+.5*cos(6.*level+wave1+wave2+coatTime*1.23),12.);
 }else if(coatKind<3.5){
  float cell=floor(lane*42.+level*1.7);
  sweep=1.-smoothstep(.02,.42,fract(cell*.066+coatTime*.60));
  glint=.33*sweep*seam;
 }else if(coatKind<4.5){
  float cloud=sin(lane*27.+sin(4.*level+coatTime*.61)*3.+coatTime*.94);
  sweep=.5+.5*sin(lane*95.+level*21.+coatTime*1.9);
  glint=.14*pow(.5+.5*cloud,5.)+.09*paint.r;
  paint.r*=.72+.28*cloud;
 }else if(coatKind<5.5){
  vec2 facetID=floor(plateUV*vec2(13.,7.)+vec2(level*1.7,0.));
  sweep=.5+.5*sin(dot(facetID,vec2(2.7,3.1))-coatTime*1.76);
  glint=.18*pow(sweep,5.)*paint.r;
 }else{
  float circuit=fract(lane*3.15+.33*level-coatTime*.38);
  sweep=1.-smoothstep(.03,.28,abs(circuit-.5));
  glint=.14*sweep*(paint.g+seam);
 }
 vec3 pigment=mix(coatInk,coatBase,paint.r);
 pigment=mix(pigment,coatMetal,paint.g);
 pigment=mix(pigment,coatGlow,seam);
 diffuseColor.rgb=mix(diffuseColor.rgb,pigment,coverage);
`;
const coatLights=`
 float travel=mix(.44,sweep,coatMotion);
 float lightPower=seam*(.37+travel*.94+coatCharge*.9)+glint*coatMotion;
 outgoingLight+=coatGlow*(lightPower+.12*coatCharge*paint.r)*coverage;
 outgoingLight+=coatMetal*(.055+.095*travel)*paint.g*coverage;
 if(coatStage>.5){
  // A travelling line stays in the object's coordinates across the gallery,
  // the inspection animation and either first-person hand preference.
  float trail=level*2.4+lane*.45;
  if(coatKind<1.5)trail+=.38*abs(sin(lane*9.42))-.17*coatTime;
  else if(coatKind<2.5)trail+=.54*sin(13.*lane-coatTime*1.4)+.12*cos(39.*lane+coatTime);
  else if(coatKind<3.5)trail+=.42*clamp(16.*(lane-.34),0.,1.)-.51*clamp(14.*(lane-.72),0.,1.);
  else if(coatKind<4.5)trail+=.36*cos(18.*lane+level*3.-coatTime*.82);
  else if(coatKind<5.5)trail+=abs(fract(lane*7.)-.5)*1.51;
  else trail+=.59*clamp(15.*(lane-.52),0.,1.)-.44*clamp(12.*(lane-.31),0.,1.);
  float mark=abs(fract(trail)-.5);
  float aa=min(.09,.5*fwidth(trail));
  float line=1.-smoothstep(.006,.025+aa,mark);
  float bloom=1.-smoothstep(.0,.18+aa,mark);
  float wave=fract(lane*1.65+.10*level+coatTime*.32);
  float runner=pow(max(0.,1.-abs(wave-.5)*2.),5.);
  float wake=coatStage*.28*seam+paint.g*.22*travel;
  if(coatStage>1.5)wake+=(.49*line+.096*bloom)*(.39+travel)+runner*.18;
  if(coatStage>2.5)wake+=runner*(.23+.89*bloom)+.41*line+.055*paint.r;
  outgoingLight+=coverage*coatGlow*wake;
  outgoingLight+=vec3(.26)*line*runner*step(2.5,coatStage);
 }
`;
function inlayProgram(mat,uniforms,edge){
 const compile=mat.onBeforeCompile,cacheId=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>cacheId+(uniforms.coatMap.value?edge?'-crest-edge':'-crest-main':'');
 mat.onBeforeCompile=function(shader,...args){
  compile.call(this,shader,...args);
  if(!uniforms.coatMap.value)return;
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='varying vec3 coatPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ncoatPosition=position.'+(edge?'xyz':'zyx')+';');
  shader.fragmentShader=paletteGLSL+'varying vec3 coatPosition; uniform sampler2D coatMap; uniform vec4 coatTransform;\n'+shader.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n'+sampleCoat)
   .replace('#include <normal_fragment_begin>',`
    roughnessFactor=mix(roughnessFactor,.38-.15*paint.g,.92*coverage);
    metalnessFactor=mix(metalnessFactor,.18+.45*paint.g,.89*coverage);
    #include <normal_fragment_begin>
   `)
   .replace('#include <opaque_fragment>',coatLights+'\n#include <opaque_fragment>');
 };
}

function crestMaterial(T,uniforms){
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`
   attribute float crestRole;attribute vec2 crestPlane;
   varying vec3 crestNormal,crestEye;
   varying vec2 crestCoord;varying float crestIndex;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    crestNormal=normalMatrix*normal;crestEye=-p.xyz;
    crestIndex=crestRole;crestCoord=crestPlane;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:paletteGLSL+`
   varying vec3 crestNormal,crestEye;
   varying vec2 crestCoord;varying float crestIndex;
   void main(){
    vec3 N=normalize(crestNormal)*(gl_FrontFacing?1.:-1.),V=normalize(crestEye);
    vec3 R=reflect(-V,N);
    float band=dot(R,vec3(.28,.84,.36))+.032*crestCoord.x-.11*crestCoord.y;
    float spec=pow(max(0.,1.-abs(band-.2)),9.)+.42*pow(max(0.,1.-abs(band+.56)),17.);
    float rim=pow(1.-abs(clamp(dot(N,V),-1.,1.)),2.);
    float angle=atan(crestCoord.y,crestCoord.x+.000001);
    float phase=angle*3.-1.85*coatTime;
    if(coatKind>1.5&&coatKind<2.5)phase=crestCoord.x*3.+crestCoord.y*5.-coatTime*2.4;
    if(coatKind>2.5&&coatKind<3.5)phase=floor(crestCoord.x*2.5)*.93+coatTime*5.;
    if(coatKind>3.5&&coatKind<4.5)phase=angle-length(crestCoord)*4.+coatTime*1.64;
    if(coatKind>4.5&&coatKind<5.5)phase=abs(crestCoord.x)*2.8-coatTime*2.6;
    if(coatKind>5.5)phase=angle*6.+length(crestCoord)*3.-coatTime*2.5;
    float pulse=mix(.48,.5+.5*cos(phase),coatMotion);
    float lambert=max(dot(N,normalize(vec3(-.21,.72,1.))),0.);
    float illum=.38+.62*lambert;
    vec3 col=coatInk*illum+.014*rim;
    if(crestIndex>.5)col=coatBase*illum+(.024+.14*spec+.13*rim)*coatMetal;
    if(crestIndex>1.5)col=coatMetal*(.32+.45*lambert+.30*R.y+.12*pulse+.33*rim)+spec*mix(coatMetal,vec3(1.),.28);
    if(crestIndex>2.5)col=coatGlow*(.72+pulse*.84+.85*coatCharge)+vec3(.08+.24*pulse*pulse);
    if(crestIndex>3.5)col=mix(coatInk,coatGlow,.19+.64*lambert)*(.51+.78*pulse+.45*coatCharge)+spec*.5+.25*rim;
    if(crestIndex>4.5)col=mix(coatMetal,vec3(1.),.48)*(.31+.41*lambert+spec+.31*R.y);
    gl_FragColor=vec4(max(col,vec3(.002)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}
// A brief, model-local particle effect only during inspection. The regular
// play camera gets neither a screen overlay nor a permanent particle pass.
function inspectGlimmers(T,edge,min,span,uniforms){
 const geometry=new T.BufferGeometry();
 const points=35,position=new Float32Array(points*3);
 for(let j=0;j<points;j++){
  position[3*j]=(j+.5)/points;
  position[3*j+1]=(j*.618033989)%1;
  position[3*j+2]=(j*.3727)%1;
 }
 geometry.setAttribute('position',new T.BufferAttribute(position,3));
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{...uniforms,coatSpan:{value:new T.Vector3(min,span,edge?.053:Math.min(.15,span*.16))}},
  vertexShader:paletteGLSL+`
   uniform vec3 coatSpan;
   varying float spark;
   void main(){
    float seed=position.x,phi=position.y*6.283185;
    float f=fract(position.z+.51*coatTime);
    float a=phi+coatTime*1.62;
    float along=.17+.76*seed;
    vec2 offset=vec2(cos(a),sin(a))*(.52+f*.58);
    if(coatKind<1.5){
     along+=.026*sin(a*2.);
     offset=vec2(cos(phi)*.66,1.61*f-.25);
    }else if(coatKind<2.5){
     offset=vec2(cos(a),.31+sin(seed*10.+coatTime*2.)*.64);
    }else if(coatKind<3.5){
     along=.18+.74*fract(seed-coatTime*.52);
     offset=vec2(cos(phi)*.78,position.z>.53?.63:-.43);
    }else if(coatKind<4.5){
     along=.565+.348*cos(a);
     offset=vec2(sin(a)*.93,.61*cos(a)+.56*sin(a)+.25*sin(phi));
    }else if(coatKind<5.5){
     offset=vec2(cos(phi)*.7,abs(sin(seed*8.+coatTime))*(.65+f*.63));
    }else{
     offset=vec2(sin(a)*.78,1.73-2.1*f);
    }
    float x=coatSpan.x+along*coatSpan.y;
    vec2 yz=coatSpan.z*offset*(.45+.55*coatCharge);
    vec3 localPoint=vec3(x,yz.y,yz.x);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(${edge?'localPoint':'localPoint.zyx'},1.);
    spark=sin(f*3.141593)*coatCharge*(1.+coatStage*.14);
    gl_PointSize=(9.+16.*position.y)*sqrt(max(spark,0.));
   }`,
  fragmentShader:paletteGLSL+`
   varying float spark;
   void main(){
    vec2 q=abs(gl_PointCoord*2.-1.);
    float halo=max(0.,1.-length(q));
    float star=pow(max(0.,1.-sqrt(q.x)-sqrt(q.y)),1.65);
    float line=1.-smoothstep(.02,.19,q.y+q.x*.176);
    float diamond=1.-smoothstep(.07,.31,1.7*q.x+q.y);
    float core=coatKind==3.?line:(coatKind==5.?diamond:star);
    vec3 light=mix(coatGlow,vec3(1.),core*.72);
    gl_FragColor=vec4(light,spark*min(1.,core*3.5+.39*halo*halo));
    #include <colorspace_fragment>
   }`
 });
 const glimmers=new T.Points(geometry,material);
 glimmers.frustumCulled=false;glimmers.name='Inspect lights';glimmers.renderOrder=8;
 return glimmers;
}

export function createSkinRack(T,keys){
 let store;try{store=globalThis.localStorage;}catch{}
 const prefs=skinSelections(keys,store),sheets=new Map(),maps=new Map(),bindings=new Map();
 // A gallery trial is transient. It cannot overwrite an equipped look on
 // navigation, and never touches persistent storage until explicitly saved.
 let trial;
 const get=key=>trial&&trial.key===key?trial.id:prefs.get(key);
 const dye=key=>trial&&trial.key===key?trial.v:prefs.dye(key);
 function cancelTrial(){
  if(!trial)return;
  const key=trial.key;trial=null;bindings.get(key)?.apply();
 }
 function preview(key,id,v=0){
  const skin=PRINTS.find(p=>p.id===id);
  if(!keys.includes(key)||!skin||!Number.isInteger(v)||v<0||v>=Math.max(1,skin.dyes.length))return false;
  if(trial&&trial.key!==key)cancelTrial();
  trial={key,id,v};bindings.get(key)?.apply();return true;
 }
 function sheet(id){
  if(!sheets.has(id))sheets.set(id,inlaySheet(id));
  return sheets.get(id);
 }
 function texture(id){
  if(!maps.has(id)){
   const t=new T.CanvasTexture(sheet(id));t.flipY=false;
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;maps.set(id,t);
  }
  return maps.get(id);
 }
 function swatch(canvas,id,v=0){
  const palette=PRINTS.find(p=>p.id===id).dyes[v];
  paintSwatch(canvas,sheet(id),palette.colors);
 }
 function bind(key,display){
  if(bindings.has(key))return;
  const edge=key==='edge',bounds=new T.Box3().setFromObject(display,true);
  const min=edge?bounds.min.x:bounds.min.z,span=(edge?bounds.max.x:bounds.max.z)-min;
  const pieces=new Set(),targets=new Set([display]);
  display.traverse(m=>{
   if(m.isMesh&&(edge||m.material.userData.field))pieces.add(m.material);
   if(!edge&&m.isMesh&&m.material.isMeshBasicMaterial&&m.material.map)m.name='Original stamp';
  });
  const uniforms={
   coatMap:{value:null},coatStage:{value:0},coatTransform:{value:new T.Vector4(min,1/span,edge?11.9:span<.62?6.25:4.18,edge?0:.004)},
   coatInk:{value:new T.Color()},coatBase:{value:new T.Color()},coatMetal:{value:new T.Color()},coatGlow:{value:new T.Color()},
   coatTime:{value:0},coatKind:{value:0},coatCharge:{value:0},coatMotion:{value:1}
  };
  for(const mat of pieces)inlayProgram(mat,uniforms,edge);
  const mat=crestMaterial(T,uniforms),haloMat=haloMaterial(T,edge,uniforms);
  let geo=null,active=null,glimmers,halo;
  function syncHalo(target){
   target.getObjectByName('Stage halo')?.removeFromParent();
   if(halo){
    const jewel=new T.Mesh(halo,haloMat);jewel.name='Stage halo';
    jewel.visible=uniforms.coatStage.value>0;target.add(jewel);
   }
  }
  function sync(target){
   syncHalo(target);
   if(target!==display)target.getObjectByName('Inspect lights')?.removeFromParent();
   target.getObjectByName('Skin relief')?.removeFromParent();
   for(const child of target.children)if(child.name==='Original stamp')child.visible=!geo;
   if(geo){
    const relief=new T.Mesh(geo,mat);relief.name='Skin relief';
    target.add(relief);
   }
  }
  function apply(){
   const id=get(key),on=id!=='stock',index=PRINTS.findIndex(p=>p.id===id);
   if(on){
    const colors=PRINTS[index].dyes[dye(key)].colors;
    ['coatInk','coatBase','coatMetal','coatGlow'].forEach((n,i)=>uniforms[n].value.set(colors[i]));
   }
   if(id===active)return;
   if(!!uniforms.coatMap.value!==on)for(const m of pieces)m.needsUpdate=true;
   uniforms.coatMap.value=on?texture(id):null;
   uniforms.coatKind.value=index;active=id;
   if(glimmers)glimmers.visible=false;
   geo?.dispose();halo?.dispose();halo=null;uniforms.coatStage.value=0;
   geo=on?crestGeometry(T,key,id,min,span):null;
   for(const obj of targets)sync(obj);
  }
  function animate(time,charge,inspect,level){
   if(!geo)return;
   if(level!==uniforms.coatStage.value){
    uniforms.coatStage.value=level;
    if(level&&!halo){
     halo=haloGeometry(T,key,active,min,span);
     for(const target of targets)syncHalo(target);
    }else if(halo){
     for(const target of targets)target.getObjectByName('Stage halo').visible=level>0;
    }
   }
   const fx=prefs.effects();
   const shine=fx&&inspect&&charge>.025;
   if(shine&&!glimmers){
    glimmers=inspectGlimmers(T,edge,min,span,uniforms);display.add(glimmers);
   }
   if(glimmers)glimmers.visible=shine;
   uniforms.coatMotion.value=fx?1:0;
   uniforms.coatTime.value=fx?time:0;
   uniforms.coatCharge.value=fx?Math.min(1,Math.max(0,charge)):0;
  }
  bindings.set(key,{uniforms,apply,animate,mirror(obj){targets.add(obj);sync(obj);}});apply();
 }
 function choose(key,id,all=false,v){
  if(v===undefined&&id===get(key))v=dye(key);
  if(!prefs.set(key,id,all,v))return false;
  if(all||trial?.key===key)trial=null;
  for(const [k,entry] of bindings)if(all||k===key)entry.apply();
  return true;
 }
 function mirror(key,obj){bindings.get(key)?.mirror(obj);}
 function frame(key,time,charge=0,inspect=false,level=0){
  bindings.get(key)?.animate(time,charge,inspect,Number.isInteger(level)&&level>=1&&level<=3?level:0);
 }
 // Share the active paint masks with the software preview without creating
 // a second copy of the artwork or recompiling the material.
 function surface(key){
  const u=bindings.get(key)?.uniforms;
  if(!u?.coatMap.value)return null;
  return {map:u.coatMap.value,transform:u.coatTransform.value,
   inks:[u.coatInk.value,u.coatBase.value,u.coatMetal.value,u.coatGlow.value]};
 }
 return {bind,choose,mirror,frame,get,dye,preview,cancelTrial,effects:prefs.effects,swatch,surface};
}
