// Surface study for the fictional BREACH gallery. Shared, tileable material
// maps keep all wear in object space, including during a pose or a mirror.
const patinaMaps=new WeakMap();
export function patinaAtlas(T){
 if(patinaMaps.has(T))return patinaMaps.get(T);
 const size=512,n=size*size,mask=size-1;
 const data=new Uint8Array(n*4),haze=new Float32Array(n),grain=new Float32Array(n);
 let state=0x854a23;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const cell=(x,y)=>(x&mask)+size*(y&mask);
 const byte=a=>Math.min(255,Math.max(0,Math.round(a*255)));
 function layer(out,nx,ny,gain){
  const field=Float32Array.from({length:nx*ny},()=>rand()-.5);
  for(let y=0;y<size;y++){
   const v=y*ny/size,b=v|0,fy=v-b,t=fy*fy*(3-2*fy);
   const row=b*nx,next=((b+1)%ny)*nx;
   for(let x=0;x<size;x++){
    const u=x*nx/size,a=u|0,fx=u-a,s=fx*fx*(3-2*fx),c=(a+1)%nx;
    out[x+y*size]+=gain*((field[row+a]*(1-s)+field[row+c]*s)*(1-t)+(field[next+a]*(1-s)+field[next+c]*s)*t);
   }
  }
 }
 for(const [f,w] of [[4,.58],[8,.42],[16,.31],[32,.19],[64,.15],[128,.109],[256,.083]])layer(haze,f,f,w);
 layer(grain,9,128,.41);layer(grain,32,512,.53);layer(grain,192,256,.26);
 // Fine scratches are sparse, tapered strokes with a narrow raised lip.
 // The other channels provide oxidation, brushed grain, and fine pits.
 for(let i=0;i<n;i++){
  data[4*i]=byte(.51+haze[i]);
  data[4*i+1]=byte(.5+grain[i]+(rand()-.5)*.23);
  data[4*i+3]=byte(rand());
 }
 for(let k=0;k<352;k++){
  const x=rand()*size,y=rand()*size,a=rand()*Math.PI;
  const span=3+rand()**4*92,dx=Math.cos(a),dy=Math.sin(a),curl=(rand()-.5)*.069;
  const power=.17+.83*rand();
  for(let i=0;i<span;i+=.55){
   const t=i/span,q=i*curl*(1-t),u=x+i*dx-q*dy,v=y+i*dy+q*dx;
   const shade=power*Math.sin(t*Math.PI)**.63*(.65+.35*rand());
   for(let p=0;p<4;p++){
    const r=(u|0)+(p&1),s=(v|0)+(p>>1),f=4*cell(r,s)+2;
    const ink=byte(shade*Math.max(0,1.1-Math.hypot(u-r,v-s)));
    data[f]=Math.max(data[f],ink);
   }
  }
 }
 const atlas=new T.DataTexture(data,size,size,T.RGBAFormat);
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.generateMipmaps=true;
 atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter;atlas.anisotropy=4;
 atlas.name='Brushed satin, wear and oil';atlas.needsUpdate=true;
 patinaMaps.set(T,atlas);return atlas;
}

// Classify original artist swatches before any optional skin is painted.
const surfaceCodes=new Map();
for(const [code,list] of [
 [1,[0x754530,0x552d25,0x905339,0x562f23,0x955738,0x42291e]],
 [2,[0x2c3b44,0x344155,0x354454,0x98aabc,0xae582d,0x7c795a,0x615846,0x5b6445,0x6b5e4b,0x79845f,0x617c93,0x514737,0x67674e,0x87835f]],
 [3,[0x17191c,0x202328,0x14191e,0x202428,0x23262a,0x26282b,0x212529,0x241e1c,0x222c37,0x1c2632,0x2c3134]],
 [4,[0xc19964,0xe1a344,0xd58a52,0xb97a4a,0x957447,0xb89763,0x774b34,0x855435,0x89744e,0xd19c3c,0xa07854]],
 [5,[0xb1d8e6,0x94bdcc,0x9da878,0x75818b,0x93a1a7,0x929ca3,0x646865,0x788187,0x808b90,0x747f89,0x7c8180,0x787d7b]],
 [6,[0x263035,0x282f32,0x4a3023]],
 [7,[0x101316,0x0d0e11,0x121619,0x11161a]]
])for(const hex of list)surfaceCodes.set(hex,code);
export const surfaceCode=hex=>surfaceCodes.get(hex)??0;

// Filter the studio's long softboxes by surface roughness. Analytic sources
// work on the existing forward pass, without a cube capture per object.
const reflectedRoom=`
 uniform sampler2D patinaSheet;
 uniform highp sampler3D contactMap;
 uniform vec4 roomKey;
 varying vec3 vBox,vExtent,vNorm;
 varying float vFinish;
 float finishIs(float t){return 1.-step(.2,abs(vFinish-t));}
 vec3 roomRadiance(vec3 dir,float rough){
  vec3 r=vec3(roomKey.w*dir.x+roomKey.z*dir.z,dir.y,roomKey.w*dir.z-roomKey.z*dir.x);
  float blur=rough*rough;
  float sky=smoothstep(-.22-blur,.36+blur,r.y);
  vec3 env=mix(vec3(.031,.024,.021),vec3(.154,.21,.282),sky);
  float soffit=abs(r.y+.32*r.x-.58);
  float soft=(1.-smoothstep(.045,.13+.56*blur,soffit))*(.52+.48*smoothstep(-.87,.41,r.z));
  float strip=(1.-smoothstep(.015,.066+.32*blur,abs(r.y+.31*r.x-.325)));
  float window=(1.-smoothstep(.06,.13+.47*blur,abs(r.x-.46*r.y+.575)))*smoothstep(-.46,.36,r.y);
  float rim=pow(max(0.,dot(r,normalize(vec3(.8,.41,-.51)))),max(3.,58.-69.*blur));
  vec3 key=vec3(.84,.922,1.08)*(soft*1.55+strip*.71);
  key+=vec3(1.,.881,.724)*window*1.23+vec3(.62,.782,1.)*rim*2.4;
  env+=key/(1.+6.3*blur);
  env+=vec3(.39,.297,.21)*(.49-.44*r.x)*pow(max(0.,-r.y),3.);
  return env*roomKey.x*mix(vec3(.77,.93,1.12),vec3(1.17,.989,.823),roomKey.y);
 }
`;
const prepareSurface=`
 #include <roughnessmap_fragment>
 vec3 pn=abs(normalize(vNorm));
 vec3 weights=pn*pn;weights*=weights;
 weights/=dot(weights,vec3(1.));
 vec3 localP=texPos*vec3(1.26,1.08,.97);
 vec4 film=texture2D(patinaSheet,localP.zy*4.29)*weights.x
          +texture2D(patinaSheet,localP.zx*4.29+.274)*weights.y
          +texture2D(patinaSheet,localP.xy*4.29+.652)*weights.z;
 vec2 grainUV=vec2(localP.z+.87*localP.x,localP.y+localP.x*.471);
 vec4 oil=texture2D(patinaSheet,grainUV*vec2(1.44,2.27)+.79);
 float timber=finishIs(1.);
 float ceramic=finishIs(2.);
 float elastomer=finishIs(3.);
 float bronze=finishIs(4.);
 float alloy=finishIs(5.);
 float checkering=finishIs(6.);
 float recess=finishIs(7.);
 float gripWood=checkering*step(diffuseColor.g*1.41,diffuseColor.r);
 timber=max(timber,gripWood);elastomer=max(elastomer,checkering-gripWood);
 vec3 inset=max(vExtent-abs(vBox),vec3(0.));
 float sideGap=max(min(inset.x,inset.y),min(inset.z,max(inset.x,inset.y)));
 float edgeWidth=min(.0028,.58*fwidth(sideGap));
 float worn=(1.-smoothstep(.00011,.00125+edgeWidth,sideGap))*smoothstep(.003,.008,max(vExtent.x,max(vExtent.y,vExtent.z)));
 float polish=worn*smoothstep(.21,.79,film.r+.18*(oil.g-.5));
 float chips=polish*smoothstep(.59,.87,film.a*.41+oil.r*.69+film.b*.65);
 float sensitivity=1.-.95*max(max(timber,elastomer),recess);
 float scratches=clamp(film.b*.83+oil.b*.21,0.,1.);
 float patina=clamp((oil.r-.5)*.85+(film.r-.5)*.66,-.57,.57);
 float resolved=1.-smoothstep(.00038,.00246,length(fwidth(grainUV)));
 float grooves=sin(1806.*grainUV.x+12.*sin(grainUV.y*72.)+16.*oil.r+film.r*7.);
 float woodFibre=sin(551.*grainUV.x+6.*oil.r+4.*cos(grainUV.y*37.));
 vec2 knurl=vec2(texPos.z+texPos.y*.67,texPos.z-texPos.y*.81)*228.;
 float resolveGrid=1.-smoothstep(.25,.99,max(fwidth(knurl.x),fwidth(knurl.y)));
 vec2 facets=abs(fract(knurl)-.5);
 float emboss=(1.-smoothstep(.19,.48,max(facets.x,facets.y)))*resolveGrid*checkering;
 float touch=clamp(polish*.39+scratches*.35+chips*.97,0.,1.)*sensitivity;
 float satin=clamp(.438+.069*ceramic-.117*alloy-.093*bronze+.277*elastomer+.148*timber+.29*recess,0.,1.);
 roughnessFactor=clamp(satin+.226*patina+.11*(film.g-.5)-.16*touch-.1*emboss,.208,.925);
 diffuseColor.rgb*=.872+.27*patina+.136*(film.g-.5)+.071*(film.a-.5);
 diffuseColor.rgb*=1.+timber*(.13*grooves*resolved+.226*woodFibre)+checkering*(.51*emboss-.16*resolveGrid);
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.28,.823,.57),timber);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.67,.73,.82),ceramic*.29);
 diffuseColor.rgb*=1.-.68*recess;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.364,.381,.4),touch*(.44+.24*chips));
 diffuseColor.rgb+=vec3(.055,.049,.035)*max(0.,film.r-.47)*max(0.,oil.r-.47);
`;
const finalSurface=`
 vec3 gaze=normalize(vViewPosition);
 vec3 refDir=reflect(-gaze,normal);
 float NV=clamp(dot(gaze,normal),0.,1.);
 float grazing=pow(1.-NV,5.);
 vec3 f0=mix(vec3(.039),diffuseColor.rgb,metalnessFactor);
 vec3 fSpec=f0+(max(vec3(1.-roughnessFactor),f0)-f0)*grazing;
 vec3 refl=roomRadiance(refDir,roughnessFactor)*fSpec;
 float anis=pow(max(0.,dot(refDir,normalize(vec3(.03,.93,.38)))),18.);
 refl+=vec3(.133,.158,.186)*anis*(.18+.78*alloy+.42*bronze)*(.81+film.g*.29);
 vec3 objN=normalize(vNorm);
 vec3 probe=(texPos+vec3(.17,.34,1.34))*vec3(1./.34,1./.68,1./1.76);
 vec3 texStep=objN*vec3(1./.34,1./.68,1./1.76);
 float contact=textureLod(contactMap,probe+.0105*texStep,.68).r;
 float middle=textureLod(contactMap,probe+.021*texStep,1.53).r;
 float broadAO=textureLod(contactMap,probe+.044*texStep,2.51).r;
 float ambient=clamp(1.044-.84*contact-.65*middle-.52*broadAO,.344,1.);
 float hardware=1.-max(elastomer,max(timber,recess));
 outgoingLight*=.94+.077*patina-.028*elastomer;
 outgoingLight+=refl*(.31+.66*hardware+.13*timber);
 outgoingLight+=vec3(.117,.134,.153)*sensitivity*(.64*polish+.35*scratches+.28*chips);
 outgoingLight+=vec3(.088,.099,.113)*alloy*(.57+.65*refDir.y+.25*oil.g)*roomKey.x;
 outgoingLight+=vec3(.009,.011,.014)*(.61+.48*refDir.y)*roomKey.x;
 // Cool skylight and a long narrow highlight on brushed bevels.
 float ridgeLine=1.-smoothstep(.022,.122+.114*roughnessFactor,abs(refDir.y+.23*refDir.x-.53));
 float stroke=clamp(.52+.62*film.g+.21*(film.r-.5),.22,1.);
 outgoingLight+=vec3(.071,.097,.123)*ridgeLine*stroke*hardware*(.25+.61*alloy+.44*polish)*roomKey.x;
 outgoingLight+=vec3(.105,.079,.044)*polish*stroke*bronze;
 outgoingLight*=ambient*(1.-.62*recess);
 // A soft highlight shoulder avoids clipping the pale silver finish.
 vec3 over=max(outgoingLight-.63,vec3(0.));
 outgoingLight=min(outgoingLight,vec3(.63))+over/(1.+2.53*over);
 #include <opaque_fragment>
`;
export function bindPatina(T,shader,contact,room){
 const s=shader;
 Object.assign(s.uniforms,{contactMap:{value:contact},patinaSheet:{value:patinaAtlas(T)},roomKey:room});
 s.vertexShader='attribute vec3 boxPosition,boxExtents;attribute float finishCode; varying vec3 vBox,vExtent,vNorm;varying float vFinish;\n'+s.vertexShader.replace('texPos=position;','texPos=position;vBox=boxPosition;vExtent=boxExtents;vNorm=normal;vFinish=finishCode;');
 s.fragmentShader=reflectedRoom+s.fragmentShader
  .replace('#include <roughnessmap_fragment>',prepareSurface)
  .replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   metalnessFactor=clamp(.614+.263*alloy+.245*bronze-.31*ceramic-.58*max(elastomer,timber)+touch*.31,.025,.91);
  `)
  .replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 gx=normalize(dFdx(vViewPosition)+vec3(.0000001));
   vec3 gy=normalize(dFdy(vViewPosition)+vec3(.0000001));
   vec2 rise=vec2(dFdx(emboss),dFdy(emboss))*.56;
   vec2 fibre=(film.ga-.5)*vec2(.103,.066)*(.59+.73*elastomer);
   vec2 cut=vec2(dFdx(scratches),dFdy(scratches))*.27;
   vec2 slope=fibre+rise-cut+vec2(.041,.027)*(oil.r-.5);
   normal=normalize(normal+slope.x*gx+slope.y*gy);
  `)
  .replace('#include <opaque_fragment>',finalSurface);
}