import {surfaceIndex,createScars} from './scars.js';
import {createSceneryCuller,createCrowdCuller} from './visibility.js';
import {furnish} from './props.js';
import {districts} from './districts.js';
import {buildOrbit,orbitSky,paintOrbitDeck,paintOrbitSign} from './orbit.js';
// Static scenery, procedurally weathered surfaces and local lighting.
// The map data is the only source of collision shapes.
export function createEnvironment(T,scene,level,renderer){
 const alpine=level.id==='alpine',night=level.id==='akari', old=level.id==='solara', port=level.id==='port',orbital=level.id==='orbit';
 const root=new T.Group(),solidsMeshes=[],textures=new Set();
 scene.add(root);
 let seed=night?71:old?214:986;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=arr=>arr[Math.floor(random()*arr.length)],pow=Math.pow,pi=Math.PI,cos=Math.cos,sin=Math.sin;
 const col=c=>new T.Color(c),V=(...args)=>new T.Vector3(...args);
 function canvas(n,h=n){const c=document.createElement('canvas');c.width=n;c.height=h;return c.getContext('2d');}
 function texture(c,srgb=true){
  const map=new T.CanvasTexture(c.canvas);textures.add(map);
  if(srgb)map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
 }
 // Seamless value noise, fine aggregate, chipped seams and mortar in four channels.
 function surface(){
  const n=512,ctx=canvas(n),p=ctx.createImageData(n,n),d=p.data;
  const field=new Float32Array(n*n);
  for(let cell=128;cell;cell>>=1){
   const m=n/cell,grid=Float32Array.from({length:m*m},()=>random()-.5),amp=cell===1?105:62;
   for(let z=0;z<n;z++){
    const v=z/cell|0,lo=v*m,hi=((v+1)%m)*m,fy=(z%cell)/cell;
    for(let x=0;x<n;x++){
     const a=x/cell|0,b=(a+1)%m,fx=(x%cell)/cell;
     field[z*n+x]+=amp*((grid[lo+a]*(1-fx)+grid[lo+b]*fx)*(1-fy)+(grid[hi+a]*(1-fx)+grid[hi+b]*fx)*fy);
    }
   }
  }
  const tones=Float32Array.from({length:256},()=>random());
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=x+n*y,k=i*4,f=field[i],dust=random();
   d[k]=128+f*.82;d[k+1]=dust*255;
   const v=y+f*.016+4,yy=(v|0)%32,row=Math.floor(v/32)%16;
   const u=x+field[(i+2486)%field.length]*.024+32*(row%2)+4,xx=(u|0)%64;
   const depth=Math.min(xx,63-xx,yy,31-yy),crease=depth<1?-.44:depth<2?-.17:depth<3?.14:0;
   d[k+2]=128+(tones[row*8+(Math.floor(u/64)%8)]-.5)*55+crease*150+f*.24;d[k+3]=255;
  }
  ctx.putImageData(p,0,0);
  const map=texture(ctx,false);map.wrapS=map.wrapT=T.RepeatWrapping;return map;
 }
 const grain=surface();
 const skyColor=orbital?0xb2acd0:alpine?0xdbe8fa:night?0x677895:old?0xffdfb1:0xe5eff5;
 scene.background=col(skyColor);scene.fog=new T.FogExp2(skyColor,orbital?.011:alpine?.0064:night?.016:old?.0105:.009);
 const ambient=new T.HemisphereLight(orbital?0xb6dfff:night?0xc0d6ff:0xe1efff,orbital?0xa59cbd:night?0x957775:old?0xe8b389:0xb6b2a5,alpine?1.89:night?1.42:1.91);
 const sun=new T.DirectionalLight(orbital?0xffc595:alpine?0xffe4c7:night?0xcce0ff:old?0xffe1ad:0xfff3da,orbital?2.5:alpine?2.09:night?1.24:old?3.33:3.1);
 sun.position.set(...(orbital?[-46,34,-28]:alpine?[-28,37,23]:old?[38,37,18]:night?[-23,63,22]:[-29,56,33])).multiplyScalar(1.62);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-70,right:70,bottom:-70,top:70,near:1,far:238});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.021;sun.shadow.radius=2;
 root.add(ambient,sun,sun.target);
 const time={value:0};
 const sky=new T.Mesh(new T.SphereGeometry(186,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{time,noiseMap:{value:grain},sunDir:{value:sun.position.clone().normalize()},topColor:{value:col(orbital?0x0b143a:alpine?0x246598:night?0x101c3b:old?0x4887ad:0x1466a4)},horizon:{value:col(orbital?0xf6ab9b:night?0x68758f:old?0xffdfb5:0xd1e9ee)}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec3 d;uniform float time;uniform sampler2D noiseMap;uniform vec3 sunDir,topColor,horizon;
   void main(){
    vec3 v=normalize(d);float h=max(v.y,0.);float l=max(dot(v,sunDir),0.);
    vec3 sky=mix(horizon,topColor,pow(smoothstep(-.03,.82,h),.4));
    `+(orbital?orbitSky:`
    vec2 wind=vec2(.00215,-.00062)*time;
    vec2 uv=v.xz/(h+.045)*vec2(.24,.39)+wind;
    float f=texture2D(noiseMap,uv*.11).r*.54+texture2D(noiseMap,uv*.39+wind*.17).r*.30+texture2D(noiseMap,uv*.95).r*.16;
    float cloud=smoothstep(.48,.68,f)*smoothstep(.015,.18,h);
    float rim=smoothstep(.42,.59,f)*(1.-smoothstep(.59,.69,f))*smoothstep(.05,.26,h);
    sky=mix(sky,horizon*(1.30-.21*cloud),cloud*.84);
    sky+=horizon*rim*(.065+.19*pow(l,7.));
    sky+=horizon*(pow(l,10.)*.28+pow(l,90.)*.57+pow(l,1600.));
    `)+`
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 }));
 // Draw the opaque sky last so roofs and buildings reject hidden sky fragments.
 sky.renderOrder=1000;root.add(sky);
 // Material detail uses world-space coordinates to keep one texel scale across walls of any size.
 const wet=new T.WebGLRenderTarget(1,1),mirror=new T.PerspectiveCamera(),resolution=new T.Vector2();
 const reflectOn={value:0},wetMatrix={value:new T.Matrix4()};
 function weather(material,type){
  material.customProgramCacheKey=()=>level.id+type;
  material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{detailMap:{value:grain},reflectionMap:{value:wet.texture},wetMatrix,reflectOn,time});
   s.vertexShader='varying vec3 vSite,vRim,vHalf;\n'+s.vertexShader.replace('#include <project_vertex>',`
    vec4 wp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vRim=position*span;vHalf=span*.5;
    wp=instanceMatrix*wp;
    #else
    vRim=vec3(0.);vHalf=vec3(1.);
    #endif
    vSite=(modelMatrix*wp).xyz;
    #include <project_vertex>`);
   s.fragmentShader='uniform sampler2D detailMap,reflectionMap; uniform float time,reflectOn;uniform mat4 wetMatrix; varying vec3 vSite,vRim,vHalf;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 wn=abs(normalize(cross(dFdx(vSite),dFdy(vSite))));
    vec2 uvw=wn.y>.72?vSite.xz:(wn.x>wn.z?vSite.zy:vSite.xy);
    vec3 grain=texture2D(detailMap,uvw*.36).rgb;
    vec3 coarse=texture2D(detailMap,uvw*.097).rgb;
    float scratch=texture2D(detailMap,uvw*vec2(.71,.064)).r;
    float raw=grain.r-.5;
    float patina=clamp(.94+(coarse.r-.5)*.44+raw*.53+(scratch-.5)*.18+(grain.g-.5)*.12,.38,1.48);
    vec3 edgeGap=vHalf-abs(vRim);
    float lip=min(max(edgeGap.x,edgeGap.y),max(min(edgeGap.x,edgeGap.y),edgeGap.z));
    float edgeDetail=(1.-smoothstep(.003,.024,lip))*(1.-smoothstep(.012,.06,fwidth(lip)));
    float baseDirt=1.-smoothstep(-.12,.56,vSite.y+(grain.r-.5)*.29);
    `+(type==='ground'?
     (old?'patina*=.99+(.8*(texture2D(detailMap,uvw*.20).b-.5));':'patina*=.95+raw*.33;')+
     'diffuseColor.rgb*=patina;':
     'diffuseColor.rgb*=patina*(1.-baseDirt*.42);'+(type==='stone'?'diffuseColor.rgb*=.94+(grain.b-.5)*.91;':'')+
     (type==='plaster'?'float erosion=(1.-smoothstep(.00,.58,coarse.r+raw*.6+vSite.y*.066));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.19,.122)*(grain.b+.38),erosion*.75);':'')
   ));
   if(type==='stone'||type==='plaster'||type==='step'||type==='ground')s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
    float aggregate=smoothstep(.39,.8,grain.g*.72+coarse.b*.37);
    float fleck=(1.-smoothstep(.14,.29,grain.b))*(1.-aggregate);
    diffuseColor.rgb*=1.+.091*aggregate-.21*fleck+.115*edgeDetail;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.79,.747,.68),baseDirt*(1.-wn.y)*smoothstep(.28,.66,scratch));
    #include <alphatest_fragment>`);
   if(type==='timber'||type==='wood')s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
    vec2 boards=${type==='wood'?'uvw.yx':'uvw'};
    float row=floor(boards.y*4.7);
    float phase=sin(row*51.419);
    vec2 q=vec2(boards.x+phase*2.,boards.y);
    vec2 knot=fract(q*vec2(.64,4.7))-.5;
    float sw=sin(length(knot*vec2(1.36,1.))*17.)*exp(-16.*dot(knot,knot));
    float streak=texture2D(detailMap,vec2(q.x*.063,q.y*2.16+sw*.052+coarse.r*.197)).r;
    float rings=sin(boards.y*256.+grain.r+.41*sin(q.x*5.)+sw*4.+streak*9.);
    float line=abs(fract(boards.y*4.7)-.5);
    diffuseColor.rgb*=(.97+phase*.067+(streak-.5)*.84+rings*.07-.34*smoothstep(.46,.5,line)-.24*abs(sw));
    #include <alphatest_fragment>`);
   if(['metal','paint','glass','window'].includes(type))s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 skyDir=normalize(vSite-cameraPosition);
    vec3 wallDir=normalize(cross(dFdx(vSite),dFdy(vSite)));
    vec3 bounce=reflect(skyDir,wallDir);
    float grazing=pow(1.-abs(dot(skyDir,wallDir)),3.);
    float band=smoothstep(-.24,.34,bounce.y);
    vec3 skyTint=${orbital?'vec3(.21,.32,.58)':night?'vec3(.07,.156,.27)':old?'vec3(.56,.485,.39)':'vec3(.398,.548,.715)'};
    `+((type==='glass'||type==='window')?`
     vec2 p=vec2(atan(bounce.x,bounce.z)*1.54,bounce.y);
     float strip=floor(p.x*2.);
     float roof=fract(sin(strip*23.13)*126.37)*.25-.034;
     float skyline=smoothstep(roof-.013,roof+.015,p.y);
     vec3 town=mix(vec3(.042,.045,.063),skyTint*.78,skyline);
     float room=step(.27,fract(p.x*8.))*step(.46,fract(p.y*24.))*(1.-skyline);
     town+=room*vec3(.072,.052,.031);
     outgoingLight=outgoingLight*(.78+.21*scratch)+town*(.182+.48*grazing);
     float streaks=smoothstep(.52,.75,scratch+.34*raw);
     outgoingLight+=skyTint*(.022+grain.g*.023)*smoothstep(.38,.59,coarse.g);
     outgoingLight*=1.-.21*streaks-.31*edgeDetail;
     outgoingLight+=vec3(.018,.035,.047)*edgeDetail*grazing;
     `+(type==='window'?`
       float shade=mod(floor(uvw.x*2.5)+floor(uvw.y*1.9)*1.6,5.);
       float slat=smoothstep(.75,.96,fract(vSite.y*11.9));
       outgoingLight*=.84+coarse.r*.3-.072*slat-.14*step(4.,shade);
       outgoingLight+=vec3(.047,.033,.013)*smoothstep(.82,.99,fract(uvw.y*.8));
     `:''):`
     float bright=pow(max(0.,dot(normalize(vec3(-.5,.76,.27)),bounce)),16.);
     float worn=smoothstep(.67,.82,grain.r*.5+coarse.r*.23+scratch*.27);
     float streak=texture2D(detailMap,uvw*vec2(1.67,.084)).r;
     outgoingLight+=skyTint*(.006+.024*band+.033*grazing+.066*bright)*(.46+.7*grain.r);
     float flake=edgeDetail*smoothstep(.29,.61,grain.b+.46*raw);
     outgoingLight+=skyTint*flake*(.071+.15*grazing+.19*bright);
     outgoingLight*=1.-.095*smoothstep(.45,.85,streak)*(.75+baseDirt);
     `+(type==='paint'?`
      outgoingLight=mix(outgoingLight,vec3(.155,.075,.04)*(.41+grain.g),worn*.73);
      outgoingLight+=vec3(.015)*smoothstep(.86,.93,grain.g)*step(.71,streak);
     `:'')
    )+'\n#include <opaque_fragment>');

   if(type==='step')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',level.sites.map(({x,z,name})=>{
    const c=name==='A'?'vec3(.62,.092,.016)':'vec3(.012,.194,.271)';
    const a='abs(length(vSite.xz-vec2('+x+'.0,'+z+'.0))-4.62)';
    return 'outgoingLight=mix(outgoingLight,'+c+'*patina,1.-smoothstep(.052,.092,'+a+'));';
   }).join('\n')+'\n#include <opaque_fragment>');
   if(night&&type==='ground')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    if(reflectOn>.5){
      // Project the floor into the last mirror frame. Small camera movements
      // should not slide neon signs around on the wet surface.
      vec4 projected=wetMatrix*vec4(vSite.x,0.,vSite.z,1.);
      vec2 tc=.5+.5*projected.xy/max(projected.w,.001);
      vec2 offset=(vec2(raw,scratch-.5)+vec2(grain.g-.5,coarse.r-.5)*.45);
      float amount=smoothstep(.18,.75,coarse.r)*.32+.10;
      vec2 st=tc+offset*vec2(.012,.065);
      vec3 image=texture2D(reflectionMap,st).rgb;
      image+=texture2D(reflectionMap,st+vec2(.001,.009)).rgb+texture2D(reflectionMap,st-vec2(.001,.009)).rgb;
      outgoingLight+=image*(amount/3.)*clamp(1.-abs(normalize(vViewPosition).y)*.35,.5,1.);
    }
    #include <opaque_fragment>`);
  };return material;
 }
 const geo={dome:new T.SphereGeometry(.5,40,22),box:new T.BoxGeometry(),rod:new T.CylinderGeometry(.5,.5,1,10),drum:new T.CylinderGeometry(.5,.5,1,36),orb:new T.IcosahedronGeometry(.5,1),bush:new T.DodecahedronGeometry(.5,0),cone:new T.ConeGeometry(.5,1,12)};
 const styles={step:weather(new T.MeshLambertMaterial(),'step'),metal:weather(new T.MeshLambertMaterial(),'metal'),stone:weather(new T.MeshLambertMaterial(),'stone'),plaster:weather(new T.MeshLambertMaterial(),'plaster'),unlit:new T.MeshBasicMaterial(),far:new T.MeshLambertMaterial(),fine:new T.MeshLambertMaterial()};
 // Rounded box for painted enclosures. One shared vertex buffer for all sizes.
 const bevel=new T.BoxGeometry(1,1,1,3,3,3);
 {
  const {position,normal}=bevel.attributes;
  const m=.467;
  for(let i=0;i<position.count;i++){
   const p=V().fromBufferAttribute(position,i);
   for(const k of ['x','y','z'])if(Math.abs(p[k])<.45)p[k]=Math.sign(p[k])*m;
   const core=p.clone().clampScalar(-m,m),n=p.sub(core).normalize();
   normal.setXYZ(i,n.x,n.y,n.z);core.addScaledVector(n,.5-m);
   position.setXYZ(i,core.x,core.y,core.z);
  }
 }
 geo.bevel=bevel;
 for(const t of ['wood','timber','paint','glass','window'])styles[t]=weather(t==='window'?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),t);

 // Repeated hand-sized ornaments use separate meshes from rooftop domes.
 // A market lantern used to cost 1,680 triangles even in the reflection.
 geo.lamp=new T.SphereGeometry(.5,14,9);
 geo.leaf=new T.IcosahedronGeometry(.5,0);
 geo.tile=new T.CylinderGeometry(.5,.5,1,8);
 const groups=new Map(),obj=new T.Object3D(),facades=surfaceIndex();
 function put(shape,x,y,z,w,h,d,color,type='metal',rotation=0){
  if(shape==='box'&&d<.81&&w>.13&&h>.13&&type!=='far'){
   const angle=typeof rotation==='number'?rotation:Array.isArray(rotation)&&!rotation[0]&&!rotation[2]?rotation[1]:null;
   if(angle!==null&&Math.abs(sin(2*angle))<.001)facades.register(x,y,z,w,h,d,angle,type);
  }
  if(shape==='box'&&(type==='metal'||type==='paint')&&Math.min(w,h,d)>.175&&Math.max(w,h,d)<2.51&&Math.max(w,h,d)<Math.min(w,h,d)*3.4)shape='bevel';
   if(shape==='dome'&&w<.6)shape='lamp';
  else if(shape==='bush'&&type==='fine'&&w<.79)shape='leaf';
  else if(shape==='orb'&&type==='fine'&&w<.2)shape='leaf';
  else if(shape==='rod'&&type==='fine'&&old&&w<.2)shape='tile';
  const id=shape+'-'+type;if(!groups.has(id))groups.set(id,{shape,type,items:[]});
  obj.position.set(x,y,z);obj.scale.set(w,h,d);
  if(typeof rotation==='number')obj.rotation.set(0,rotation,0);
  else if(rotation.isQuaternion)obj.quaternion.copy(rotation);
  else obj.rotation.set(...rotation,'YXZ');
  obj.updateMatrix();groups.get(id).items.push([obj.matrix.clone(),col(color)]);
 }
 const block=(...a)=>put('box',...a);
 function beam(a,b,w,c,type='fine',shape='box',depth=w){
  const p=V(...a),q=V(...b),dir=q.clone().sub(p),mid=p.lerp(q,.5);
  put(shape,mid.x,mid.y,mid.z,w,dir.length(),depth,c,type,new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
 }
 function cable(a,b,sag=.6,bulbs=false){
  let prev=a;
  for(let j=1;j<=16;j++){
   const t=j/16,f=a.map((v,i)=>v+(b[i]-v)*t-(i===1?4*t*(1-t)*sag:0));
   beam(prev,f,.023,0x27252a);prev=f;
   if(bulbs&&j%2===1){
    const [x,y,z]=f;
    block(x,y-.065,z,.054,.13,.054,0x202227,'fine');
    put('orb',x,y-.17,z,.107,.153,.107,0xffecba,'unlit');
    glow(x,y-.17,z,.65,0xffc781,.48);
   }
  }
 }
 // A shared atlas keeps street signs, painted lettering and windows in a single draw call.
 const atlas=canvas(2048),labels=new Map(),verts=[],uvs=[],indices=[];
 function badge(x,y,z,w,h,angle,str,bg,fg='#f6f2df',kind='sign'){
  const key=[str,bg,fg,kind].join(';');
  if(!labels.has(key)){
   const j=labels.size,X=j%8*256,Y=(j>>3)*128;
   if(j>=128)throw new Error('Sign atlas capacity exceeded');
   labels.set(key,[X,Y]);
   const c=atlas;c.save();c.translate(X,Y);c.beginPath();c.rect(0,0,256,128);c.clip();
   c.fillStyle=bg;c.fillRect(0,0,256,128);
   c.fillStyle=c.strokeStyle=fg;c.textAlign='center';c.textBaseline='middle';
   if(kind==='orbit')paintOrbitSign(c,str,bg,fg);
   else if(kind==='stack'){
    c.lineWidth=4;c.strokeRect(8,4,240,120);
    c.font='900 30px sans-serif';c.scale(6.5,1);
    [...str].forEach((v,i)=>c.fillText(v,19.7,9+110*(i+.5)/str.length,32));
   }else if(kind==='window'){
    for(let k=0;k<15;k++)for(let l=0;l<9;l++){
     c.globalAlpha=random()<.24?.6:.04;
     c.fillRect(17*k+3,14*l+3,12,8);
    }
   }else if(kind==='travel'||kind==='nightAd'||kind==='fruit'||kind==='freight'){
    // Small, separate district posters share one atlas with the shop lettering.
    const poly=(color,points)=>{
     c.fillStyle=color;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fill();
    };
    const disc=(u,v,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(u,v,r,0,pi*2);c.fill();};
    const dark='#142e39',warm='#efaa5f',paper='#fff0cd';
    if(alpine){
     disc(202,37,24,warm);
     poly('#acccd5',[[0,95],[44,53],[71,73],[153,24],[168,47],[189,38],[256,87],[256,128],[0,128]]);
     poly(paper,[[80,68],[153,24],[168,47],[152,35],[139,53],[133,42]]);
     poly('#365867',[[38,110],[100,68],[128,76],[186,53],[225,70],[256,69],[256,128],[0,128]]);
     for(let k=0;k<34;k++){
      const x=k*8,y=84+cos(k*.56)*10;
      poly(dark,[[x,y-11*(k%3)],[x-11,113],[x+11,113]]);
     }
    }else if(old){
     disc(191,43,28,'#f5b555');
     poly('#e69b6c',[[0,104],[151,62],[190,84],[220,56],[256,57],[256,128],[0,128]]);
     for(let i=0;i<13;i++){
      const x=i*21,y=68+sin(i)*15;
      c.fillStyle=i%3===0?'#d77750':paper;c.fillRect(x,y,22,60);
      poly('#9a4328',[[x,y],[x+11,y-9],[x+22,y]]);
      c.fillStyle=dark;c.fillRect(x+7,y+11,6,12);
     }
     c.fillStyle='#296564';c.fillRect(0,91,256,31);
     if(kind==='fruit'){
      disc(193,49,34,'#e68217');disc(216,54,30,'#f8b021');
      poly('#215845',[[175,17],[205,9],[218,31],[196,27]]);
     }
    }else if(port){
     poly('#dea760',[[138,98],[139,24],[226,24],[226,33],[152,33],[152,95]]);
     for(let k=0;k<5;k++){
      c.fillStyle=k%2?'#de7845':'#7496a0';c.fillRect(19+44*k,64-(k%2)*18,42,42);
     }
     poly('#102936',[[0,83],[61,83],[85,77],[225,77],[252,63],[240,113],[0,113]]);
     for(let k=0;k<4;k++)c.fillRect(214,26+k*8,2,11);
    }else{
     disc(192,51,35,'#f59563');
     for(let i=0;i<16;i++){
      let u=i*16,y=69+cos(i*1.7)*22;
      c.fillStyle='#142b3d';c.fillRect(u,y,17,62);
      c.fillStyle='#fada97';for(let j=0;j<4;j++)if((j+i)%3)c.fillRect(u+4,y+6+j*7,7,3);
     }
     c.fillStyle=paper;c.fillRect(144,36,104,6);c.fillRect(154,47,88,5);c.fillRect(166,38,5,61);c.fillRect(218,38,5,61);
    }
    c.fillStyle=dark;c.fillRect(0,100,256,28);c.fillStyle=paper;
    c.textAlign='left';c.font='900 36px Arial,sans-serif';c.fillText(str,14,32,119);
    c.font='bold 12px monospace';c.fillText(alpine?'NORD    /    LIFT  08':night?'AKARI    /    NIGHT MARKET':old?'SOLARA    /    MERCATO':'ATLAS    /    PIER  04',15,112);
    for(let i=0;i<18;i++)c.fillRect(184+i*3,105,1+i%2,13);
    c.lineWidth=3;c.strokeStyle=paper;c.strokeRect(7,5,242,118);
    c.globalAlpha=.21;c.fillStyle=dark;
    for(let i=0;i<720;i++)c.fillRect(i*47%249,(i*i*23+12)%121,1+i%3,1);

   }else if(kind==='poster'){
    c.font='900 41px sans-serif';c.fillText(str,128,36,204);
    for(let i=0;i<8;i++)c.fillRect(22,69+i*5,random()*80+120,2);
    c.lineWidth=4;c.strokeRect(9,6,238,116);
   }else{
    if(kind==='sign'){c.lineWidth=3;c.strokeRect(6,6,244,116);}
    const sz=kind==='paint'?108:76;
    c.font='900 '+sz+'px Arial, sans-serif';
    c.fillText(str,128,69,223);
    if(kind==='paint'){
     c.globalCompositeOperation='destination-out';
     c.globalAlpha=.48;
     for(let i=0;i<1100;i++)c.fillRect(random()*255,random()*128,random()*4,random()*2);
    }
   }
   c.restore();
  }
  const [X,Y]=labels.get(key),base=verts.length/3;
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   verts.push(x+(u-.5)*w*cos(angle),y+(v-.5)*h,z-(u-.5)*w*sin(angle));
   uvs.push((X+3+250*u)/2048,1-(Y+3+(1-v)*122)/2048);
  }
  indices.push(base,base+1,base+2,base,base+2,base+3);
 }
 const halos=[];
 function glow(x,y,z,r,color,alpha=.55){halos.push([x,y,z,r,color,alpha]);}
 const culling=createSceneryCuller(T),crowdCuller=createCrowdCuller(level);
 function flush(){
  for(const {shape,type,items} of groups.values()){
   const mesh=new T.InstancedMesh(geo[shape],styles[type],items.length);
   items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
   mesh.castShadow=!['unlit','far'].includes(type);
   mesh.receiveShadow=type!=='unlit';mesh.computeBoundingSphere();root.add(mesh);
   mesh.matrixAutoUpdate=false;culling.register(mesh);
  }
  groups.clear();
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);
  root.add(new T.Mesh(g,new T.MeshBasicMaterial({map:texture(atlas),alphaTest:.36})));
  const light=canvas(64);const grad=light.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'#ffffffdb');grad.addColorStop(.18,'#ffffff6a');grad.addColorStop(.5,'#ffffff1e');grad.addColorStop(1,'#ffffff00');light.fillStyle=grad;light.fillRect(0,0,64,64);
  const map=texture(light),a=new T.BufferGeometry(),p=[],tint=[],size=[];
  for(const [x,y,z,r,c,alpha] of halos){
   p.push(x,y,z);tint.push(...col(c).multiplyScalar(alpha).toArray());size.push(r);
  }
  a.setAttribute('position',new T.Float32BufferAttribute(p,3));a.setAttribute('tint',new T.Float32BufferAttribute(tint,3));a.setAttribute('radius',new T.Float32BufferAttribute(size,1));
  const m=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{sprite:{value:map},size:{value:resolution}},
   vertexShader:'attribute vec3 tint;attribute float radius;varying vec3 v;uniform vec2 size;void main(){v=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(radius*size.y*projectionMatrix[1][1]*.5/-p.z,1.,256.);}',
   fragmentShader:'uniform sampler2D sprite;varying vec3 v;void main(){gl_FragColor=texture2D(sprite,gl_PointCoord)*vec4(v,1.);}'});
  root.add(new T.Points(a,m));
 }


 function terrain(){
  const c=canvas(3072),s=3072/108;
  c.scale(s,s);c.translate(54,54);
  function rect(x,z,w,d,color){c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);}
  rect(0,0,108,108,old?'#c2b095':night?'#414957':'#93918a');
  if(orbital)paintOrbitDeck(c,rect,level);
  else if(old){
   for(let j=-54;j<54;j+=1.25){
    rect(0,j,108,.04,'#6459413b');
    for(let k=-45;k<45;k+=1.25)if(random()>.4)rect(k,j,1.25,1.25,'#563c2010');
   }
   for(const b of level.solids)if(b.type==='building'){
    rect(b.x,b.z,b.w+2.26,b.d+2.26,'#83755e');
    rect(b.x,b.z,b.w+2.16,b.d+2.16,'#d0bfa3');
    rect(b.x,b.z,b.w+1.71,b.d+1.71,'#b7a58f');
   }
  }else{
   for(let k=-54.6;k<=54;k+=5.4){
    rect(0,k,108,.034,'#29282b62');rect(k,0,.036,108,'#29282b75');
    if(k<52)for(let j=-43.8;j<=45;j+=5.4)if(random()>.6)rect(j+2.7,k+2.7,5.4,5.4,'#2723251c');
   }
   for(const sign of [-1,1]){
    rect(sign*5.22,0,.10,104,'#f7ebc989');
    rect(sign*5.44,0,.04,104,'#eaddc376');
    for(let j=-52;j<53;j+=4)rect(sign*(night?.12:3.24),j,.12,2,'#efbf5ac9');
   }
   for(const z of [-43,-31,-18,13,26,43])for(let j=-4.5;j<5;j+=.85)rect(j,z,.47,2,'#edeacc7c');
   for(const b of level.solids)if(b.type==='building'||b.type==='container'){
    if(night){
     rect(b.x,b.z,b.w+1.86,b.d+1.86,'#979fa7');rect(b.x,b.z,b.w+1.6,b.d+1.6,'#5b6270');
    }else{
     rect(b.x,b.z,b.w+1.42,b.d+1.4,'#e9c474');
     rect(b.x,b.z,b.w+1.15,b.d+1.15,'#8d887d');
    }
   }
  }
  // Fine fractures, tyre marks and debris.
  for(let j=0;j<620;j++){
   let x=random()*90-45,z=random()*106-53;const theta=random()*pi*2;
   c.beginPath();c.moveTo(x,z);
   for(let k=0;k<16;k++){x+=cos(theta+random()*2-1)*random()*.14;z+=sin(theta+random()*2-1)*.13;c.lineTo(x,z);}
   c.lineWidth=.016+random()*.016;c.strokeStyle='#30241847';c.stroke();
  }
  if(!old&&!orbital)for(let k=0;k<62;k++){
   const x=random()*84-42,z=random()*100-50;
   c.save();c.translate(x,z);c.rotate(random()*.7-.35);
   for(let i=-1;i<=1;i+=2)for(let j=0;j<4;j++)rect(i*.85+j*.04,0,.032,random()*4+7,'#15171f32');
   c.restore();
  }
  for(let j=0;j<45500;j++){
   const x=random()*90-45,z=random()*106-53;
   rect(x,z,random()*.08,random()*.05,pick(['#34271c6f','#4b392957','#f0d4a94a']));
  }
  if(alpine){
   rect(0,0,108,108,'#dce7ed');
   for(let k=0;k<224;k++){
    const x=random()*94-47,z=random()*106-53;
    const g=c.createRadialGradient(x,z,0,x,z,1.5+random()*7);
    g.addColorStop(0,random()>.54?'#ffffff55':'#68829d3d');g.addColorStop(1,'#ccd4ea00');rect(x,z,16,16,g);
   }
   for(let i=0;i<18;i++){
    c.save();c.rotate(i===1?pi/2:random()*.76-.38);c.translate(82*random()-41,0);
    for(let s of [-1,1]){
     rect(s*.88,0,.42,108,'#62799139');
     for(let z=-53;z<53;z+=.21)rect(s*.88,z,.382,.082,'#576c8127');
    }c.restore();
   }
   for(let k of [-38,-28,-19,-8,3,12,20,29,38]){
    for(let i=0;i<194;i++){
     const px=k+.19*(i%2)+sin(i*.09)*1.83,z=i*.53-51;
     c.save();c.translate(px,z);c.rotate(.32*cos(i*.09));
     rect(0,0,.139,.316,'#fafbfc89');rect(.017,-.021,.113,.27,'#5c739050');rect(.012,.016,.103,.041,'#dae0e9');
     c.restore();
    }
   }
  }
  for(const {open,alongX} of level.galleries){
   const {x,z,w,d}=open;
   rect(x,z,w,d,alpine?'#89969b':old?'#ad9a7e':night?'#2c3240':'#6b7378');
   for(let k=-6;k<=6;k++)rect(x+(alongX?w*k/13:0),z+(alongX?0:d*k/13),alongX?.022:w,alongX?d:.022,'#20273577');
   for(let j=0;j<9;j++)rect(x,z,w+.17*j,d+.17*j,'#150e1307');
  }
  for(const b of level.solids){
   const {x,z,w,d}=b;
   if(night&&['building','kiosk'].includes(b.type)){
    const g=c.createRadialGradient(x,z,1,x,z,Math.max(w,d)*.52+4);
    g.addColorStop(0,pick(['#ed9a7e','#8ad9ff','#fedaa1']));g.addColorStop(1,'#00000000');
    c.globalCompositeOperation='lighter';rect(x,z,w+13,d+13,g);c.globalCompositeOperation='source-over';
   }
   for(let j=0;j<16;j++){const r=pow(j/16,2)*1.35;
    rect(x,z,w+2*r,d+2*r,'#20160f16');
   }
   if(!alpine&&!orbital&&b.type==='building')for(let i=0;i<115;i++){
    const a=random()*pi*2;
    const px=x+Math.sign(cos(a))*Math.min(1,Math.abs(cos(a))*1.47)*(w/2+random()*.95);
    const pz=z+Math.sign(sin(a))*Math.min(1,Math.abs(sin(a))*1.47)*(d/2+random()*.95);
    c.save();c.translate(px,pz);c.rotate(a);rect(0,0,.06+random()*.12,random()*.07,pick(['#291e196b','#eedec770','#78502f95']));c.restore();
   }
  }
  for(const {x,z,name} of level.sites){
   c.save();c.translate(x,z);const tone=name==='A'?(night?'#ff8d47':'#be3a16'):(night?'#4ed3ff':'#136175');
   c.strokeStyle=c.fillStyle=tone;c.lineWidth=.14;c.globalAlpha=.85;c.beginPath();c.arc(0,0,4.62,0,2*pi);c.stroke();
   c.lineWidth=.07;c.setLineDash([.22,.15]);c.beginPath();c.arc(0,0,4.41,0,2*pi);c.stroke();
   c.font='900 3.8px Arial';c.textAlign='center';c.fillText(name,0,1.31);c.restore();
  }
  const mat=weather(new T.MeshLambertMaterial({map:texture(c)}),'ground');
  if(orbital){mat.map.repeat.set(88/108,104/108);mat.map.offset.set(10/108,2/108);}
  const m=new T.Mesh(new T.PlaneGeometry(orbital?88:108,orbital?104:108,18,18),mat);m.rotation.x=-pi/2;m.receiveShadow=true;
  root.add(m);m.updateMatrixWorld();solidsMeshes.push(m);return m;
 }
 const floor=terrain();
 function faces(b,cb){
  for(let j=0;j<4;j++){
   const a=j*pi/2,span=j%2?b.d:b.w,half=(j%2?b.w:b.d)/2;
   const at=(u,y,out)=>[b.x+cos(a)*u+sin(a)*(half+out),y,b.z-sin(a)*u+cos(a)*(half+out)];
   const part=(u,y,o,w,h,d,c,t='metal',r=0)=>block(...at(u,y,o),w,h,d,c,t,[r,a,0]);
   const text=(u,y,o,w,h,...args)=>badge(...at(u,y,o),w,h,a,...args);
   cb({at,part,text,span,a,j});
  }
 }
 const dark=0x303335,iron=0x484942,stone=0xd2b78d,white=0xf0debd;
 function plant(x,y,z,s=1,flowers=true){
  put('rod',x,y+.17*s,z,.39*s,.35*s,.39*s,0x9f5331);
  put('rod',x,y+.35*s,z,.455*s,.09*s,.455*s,0xb16a48);
  for(let i=0;i<10;i++){
   const a=random()*pi*2,l=random()*.26*s;
   put('bush',x+cos(a)*l,y+(.45+random()*.25)*s,z+sin(a)*l,.26*s,(random()*.31+.26)*s,.24*s,pick([0x404f22,0x59732d,0x717833]),'fine',[a,a,.46]);
   if(i%2&&flowers)put('bush',x+cos(a)*l,y+(.68+random()*.18)*s,z+sin(a)*l,.2*s,.145*s,.18*s,pick([0xb62546,0xf65070,0xd83756]),'fine');
  }
 }
 function cypress(x,y,z,H){
  put('rod',x,y+H*.24,z,.24,H*.48,.24,0x735637,'far');
  for(let j=0;j<16;j++){
   const w=(1-Math.abs(j-6)/13)*H*.195;
   put('bush',x+random()*.22,y+H*(.19+j*.05),z+random()*.22,w,H*.25,w,pick([0x394f30,0x445b33,0x2f492b,0x4e6435]),'far',random()*3);
  }
 }
 function rooftop(b){
  const {x,z,w,d,h}=b;
  const u=x+w*.28,v=z-d*.22;
  if(!old){
   block(u,h+.61,v,1.95,1,1.58,0x828992);
   for(let j=0;j<8;j++)block(u,h+.26+.1*j,v+.79,1.81,.055,.1,0x464e54,'fine');
   put('drum',x-w*.23,h+.86,z,1,1.7,1,0x677178);
   put('drum',x-w*.23,h+1.74,z,1.25,.22,1.25,dark);
  }else{
   block(u,h+.72,v,.71,1.35,.71,0xc89b6c,'plaster');
   block(u,h+1.44,v,.94,.19,.93,0xa0583e);
   for(let j=0;j<2;j++)put('rod',u-.19+j*.38,h+1.72,v,.24,.5,.24,0x794a35);
  }
  if(random()<.69){
   put('rod',x-.6,h+1.86,z-.4,.053,3.82,.053,dark,'fine');
   for(let k=0;k<6;k++)block(x-.6,h+3-k*.1,z-.4+k*.18,1-k*.085,.032,.038,dark,'fine');
   block(x-.6,h+2.78,z+.06,.05,.05,1.24,iron);
  }
 }
 function house(b,id){
  const {x,z,w,h,d}=b,base=[0xd99d6d,0xdda782,0xe5cd9b,0xc27753,0xf0d8ab,0xb58960,0xb67352,0xe9c997,0xf2ddb7,0xf3c486,0xcfa685,0xdfc19f][id%12];
  const wood=pick([0x345854,0x42636c,0x315870,0x795040,0x465757]);
  block(x,h/2,z,w,h,d,base,'plaster');
  block(x,.48,z,w+.10,.96,d+.1,0xbfa586,'stone');
  block(x,.99,z,w+.16,.09,d+.16,0xd8c7a9);
  for(const [off,wide,ht,c] of [[-.24,.18,.15,0xab7e54],[-.11,.39,.19,white],[.08,.56,.18,0x96573f]])
   block(x,h+off,z,w+wide,ht,d+wide,c);
  faces(b,({at,part,span:L,text,j,a})=>{
   const count=Math.max(1,Math.floor(L/3.1)),door=(id+j)%count;
   part(-L/2+.26,h/2,.061,.47,h-.44,.132,0xd5b58f,'stone');
   part(L/2-.24,h/2,.06,.106,h-.38,.125,0x7d6952);
   for(let k=1;k<h;k+=1.9)part(L/2-.24,k,.09,.16,.075,.18,dark);
   for(let k=0;k<Math.floor(L/.185);k++)
    put('rod',...at(-L/2+k*.185+.11,h+.146,.144),.183,.42,.183,k%3===1?0xb26647:0xaa5e3a,'fine',[pi/2,a,0]);
   function window(u,v,upper,balcony){
    const H=balcony?1.89:1.41,W=1.13;
    part(u,v,.039,W+.24,H+.28,.109,0xe4c89f,'plaster');
    part(u,v,.102,W+.045,H+.056,.065,wood);
    part(u,v,.144,W-.13,H-.12,.024,0x243335,'glass');
    part(u,v+H*.22,.158,W-.14,H*.42,.006,0x394e4f,'glass');
    for(const sign of [-1,1])part(u+sign*.4,v,.16,.106,H*.84,.005,0x35403d);
    for(let l=-1;l<=1;l++)part(u,v+l*H*.25,.17,W-.06,.041,.041,wood,'fine');
    part(u,v,.19,.057,H,.065,wood);
    part(u,v-H*.5-.11,.18,W+.35,.147,.44,0xd9bd95,'stone');
    if(upper)for(const dir of [-1,1]){
     const a=u+dir*.86;
     part(a,v,.07,.48,H,.098,wood);
     for(let m=0;m<10;m++)part(a,v-H/2+.15+m*(H-.22)/10,.129,.39,.034,.035,0x232c29,'fine');
    }
    if(balcony){
     part(u,v-H/2-.19,.42,2.72,.2,1.05,0xddc199,'stone');
     for(const l of [-1,1])part(u+l*1.24,v-.57,.46,.046,.045,.917,dark);
     for(const h of [-.15,-.85])part(u,v+h,.92,2.56,.057,.057,dark);
     for(let k=-7;k<=7;k++)part(u+k*.176,v-.576,.92,.027,.896,.027,dark,'fine');
     plant(...at(u-.7,v-.98,.64),.83);
    }else if(!upper){
     for(let k=-2;k<=2;k++)part(u+k*.18,v,.24,.027,H,.032,iron,'fine');
    }
   }
   for(let k=0;k<count;k++){
    const u=L*((k+.5)/count-.5),shop=k===door;
    if(shop){
     part(u,1.39,.035,2.31,2.77,.135,stone,'stone');
     part(u,1.28,.112,1.91,2.56,.081,0x282320);
     for(let m=-4;m<=4;m++)part(u+m*.199,1.22,.174,.191,2.43,.055,wood,'wood');
     for(const yy of [.24,1.74,2.28])part(u,yy,.206,1.84,.11,.045,0x303434);
     part(u,2.716,.159,2.42,.22,.455,white,'stone');
     for(const l of [-1,1])put('orb',...at(u+.13*l,1.18,.25),.11,.11,.09,0xae8450);
     text(u+.69,2.68,.394,.36,.21,String(id+12),'#274b58','#fcf1d5');
     if((j+id)%3!==2){
      const len=Math.min(3,L/count*.95),N=13;
      const cloth=pick([0xa04432,0x36746f,0x9b6436,0x325974]);
      for(let l=0;l<N;l++){
       const p=u+((l+.5)/N-.5)*len,c=l%2?0xf2daad:cloth;
       part(p,2.96,.62,len/N+.003,.065,1.38,c,'metal',.29);
       part(p,2.675,1.27,len/N,.19,.062,c);
      }
      for(let l of [-1,1])beam(at(u+l*len*.47,2.37,0),at(u+l*len*.47,2.77,1.28),.042,dark);
     }
    }else window(u,1.77,false,false);
    if(h>5.3)window(u,h>7?4.89:4.21,true,(id+j+k)%3===1&&h>6.1);
    if(h>7.6)part(u,h-1.02,.055,1,.49,.17,wood);
   }
   if((id+j)%2===1){
    const u=-L*.5+.74;
    part(u,2.89,.35,.085,.087,.64,dark);
    part(u,2.795,.59,.072,.183,.072,iron);
    part(u,2.72,.59,.242,.089,.252,iron);
    part(u,2.49,.59,.18,.35,.184,0xf2cf89,'unlit');
    part(u,2.28,.59,.22,.05,.222,iron);
    glow(...at(u,2.51,.73),.95,0xffb364,.24);
   }
   if((id+j)%4===1){
    const U=L*.5-.4;
    for(let k=0;k<70;k++){
     const a=random()*2.8,l=random(),v=h-.24-l*(3-a*.74);
     const u=U-a-.27*sin(k);const s=.19+random()*.42;
     put('bush',...at(u,v,.22+random()*.22),s,s*.81,s*.85,pick([0x4f682e,0x4b5922,0x778336,0x586c2d]),'fine',k);
     if(k%2)put('bush',...at(u,v+.1,.49),s*.59,s*.46,s*.59,pick([0xcd3052,0xb53155,0xe25877]),'fine');
    }
   }
  });
  rooftop(b);
 }


 function village(){
  // Sandstone bridges join buildings above head height.
  function arcade(x1,x2,z,top){
   const w=x2-x1,x=(x1+x2)/2;
   block(x,top-.72,z,w,1.44,1.14,0xdcb48a,'plaster');
   block(x,top+.12,z,w,.23,1.42,0xb7794d);
   for(let k=0;k<32;k++){
    const t=(k+.5)/32,u=w*(t-.5),v=top-1.43-(1-Math.sqrt(1-(2*t-1)**2))*1.61;
    block(x+u,(v+top-1.3)/2,z,w/32+.02,top-1.3-v,1.14,stone,'stone');
    const a=Math.atan(-6.44*(t-.5)/Math.sqrt(1-(2*t-1)**2)/w);
    block(x+u,v,z,w/32/cos(a)*.98,.28,1.32,k%2?0xe7c99c:0xdabc90,'metal',[0,0,a]);
   }
  }
  arcade(-16,-14,4.5,6.04);
  arcade(-14,-6.5,-16,6.65);
  arcade(-14.5,-6.5,-17.7,6.64);
  arcade(15.5,19,-20,6.57);
  arcade(-16,-14,5.66,6.04);
  arcade(-16,-14,3.34,6.04);
  const tower=(x,z,y,s)=>{
   const w=4.2*s;
   block(x,y/2,z,w,y,w,0xe1bc8b,'stone');
   block(x,y-4,z,w+.68,.5,w+.68,white);
   block(x,y,z,w+.54,.36,w+.54,0xba764d);
   block(x,y+.26,z,w+.8,.26,w+.8,white);
   put('drum',x,y+.88,z,w*.88,1.06,w*.88,0xdca174);
   put('orb',x,y+1.22,z,w*.99,w*1.26,w*.99,0x477474);
   put('rod',x,y+2.1+w*.5,z,.14,2.64,.14,0xb78236);
   put('orb',x,y+3.24+w*.5,z,.41,.49,.41,0xf1b55e);
   faces({x,z,w,d:w},({part,at,a})=>{
    for(let i=-1;i<=1;i++){
     const u=i*w*.278;
     part(u,y-2,.042,w*.176,2.3,.108,dark);
     put('drum',...at(u,y-.84,.055),w*.176,.13,w*.176,dark,'metal',[pi/2,a,0]);
     part(u,y-3.15,.12,w*.22,.21,.28,stone);
    }
    put('drum',...at(0,y-6.55,.13),w*.75,.33,w*.75,0x4b4739,'metal',[pi/2,a,0]);
    put('drum',...at(0,y-6.55,.33),w*.65,.15,w*.65,0xede0be,'metal',[pi/2,a,0]);
    for(let k=0;k<12;k++){
     const ang=k*pi/6;beam(at(sin(ang)*w*.24,y-6.55+cos(ang)*w*.24,.429),at(sin(ang)*w*.295,y-6.55+cos(ang)*w*.295,.429),.068,dark);
    }
    beam(at(-w*.15,y-6.01,.441),at(.14,y-6.66,.441),.092,dark);
    beam(at(.01,y-6.55,.447),at(w*.215,y-6.28,.447),.075,dark);
   });
  };
  tower(7,-57,19,1.38);tower(-50,19,16,1.08);tower(26,57,19,.9);
  for(let i=0;i<65;i++){
   const x=random()*124-62,z=random()*138-69;
   if(Math.abs(x)<46&&Math.abs(z)<54)continue;
   cypress(x,0,z,5+random()*8);
  }
  for(const [a,b] of [[[-6.06,6,4],[7.66,6.7,9]],[[7.76,6.44,2],[-6.04,5.9,-4]],[[8,6.1,11],[-8,6.8,15]],[[19,5.7,-21],[15,4.3,-5]],[[-20,4.2,7],[-12,7.8,18]],[[11,5.65,-18],[11,6,2]]]){
   cable(a,b,1.15,true);cable(a,b,.76);
  }
  for(const [x,z,s] of [[16,-62,13],[-27,-61,12],[22,66,13],[-55,1,11],[54,11,14]]){

put('drum',x,3.5,z,s,7,s,0xe1b58d,'plaster');
   put('dome',x,7,z,s,1.04*s,s,0x976045,'metal');
   for(let y of [5.07,6.66,7.04])put('drum',x,y,z,s+.36,.225,s+.36,0xd6af87,'stone');
   for(let j=0;j<28;j++){
    const a=2*pi*j/28,dx=sin(a),dz=cos(a);
    if(j%2){
     block(x+dx*s*.502,5.91,z+dz*s*.502,.53,1.19,.07,0x443932,'metal',a);
     for(const k of [-1,1])block(x+dx*s*.504+cos(a)*k*.164,5.91,z+dz*s*.504-sin(a)*k*.164,.041,1.21,.095,0x987655,'metal',a);
    }
    const pt=k=>[x+dx*s*.503*cos(k*pi/18),7+.522*s*sin(k*pi/18),z+dz*s*.503*cos(k*pi/18)];
    for(let k=0;k<9;k++)beam(pt(k),pt(k+1),.075,0xb87d57,'far');
   }
   put('drum',x,7+s*.52,z,1.33,.74,1.33,0xa58351);
   put('rod',x,7+s*.52+.96,z,.096,1.94,.096,0x906932);
   put('orb',x,7+s*.52+1.58,z,.496,.62,.496,0xd2a03a);
  }
 }
 function fountain(b){
  const {x,z}=b;
  // The square plinth is also the collision footprint.
  for(const [y,w,h,color] of [[.13,4.1,.26,0xb39570],[.52,3.88,.54,0xb3a184],[.93,4,.24,0xf0d5af]]){
   block(x,y,z,w,h,w,color,'stone');
  }
  block(x,1.064,z,3.61,.04,3.61,0x398689,'glass');
  faces(b,({at,part})=>{
   for(let j=-8;j<=8;j++){
    part(j*.231,.831,-.025,.222,.116,.062,j%2?0x386960:0x336d83);
    part(j*.231,.831,.011,.065,.056,.021,0xe5c872);
   }
   for(const s of [-1,1])for(const y of [.286,.752])part(s*1.756,y,-.052,.282,.038,.144,white,'stone');
  });
  for(const k of [-1,1]){
   block(x+k*1.89,1.1,z,.23,.12,4,white);
   block(x,1.1,z+k*1.89,4,.12,.23,white);
  }
  put('drum',x,1.31,z,1.11,.48,1.11,stone,'stone');
  put('drum',x,1.58,z,1.72,.24,1.72,white,'stone');
  put('drum',x,1.71,z,1.49,.045,1.49,0x569994);
  
  for(let k=0;k<12;k++){
   const a=k*pi/6;
   for(let j=0;j<6;j++){
    const arc=t=>[x+(.73+t*.69)*cos(a),1.71+.67*t-1.37*t*t,z+(.73+t*.69)*sin(a)];
    beam(arc(j/6),arc((j+1)/6),.027,0xadd4d0,'unlit','rod');
   }
  }
 }
 function warehouse(b,id){
  const {x,z,w,d,h}=b,paint=id%2?0x466975:0x637d88,trim=0xd3d6ca;
  block(x,h*.5,z,w,h,d,paint);
  block(x,1.32,z,w+.075,2.64,d+.075,0xbbbab1,'plaster');
  block(x,.41,z,w+.115,.82,d+.115,0x414b4e);
  for(const s of [-1,1])block(x+s*w*.25,h+.37,z,w*.55,.18,d+.8,0x505d63,'metal',[0,0,-s*.162]);
  faces(b,({span:L,j,part,text,at})=>{
   for(let i=0;i<L/.265;i++)part(i*.265-L/2,h-.5*(h-2.65),.034,.055,h-2.65,.083,paint,'fine');
   for(const k of [-1,1]){
    part(k*(L*.5-.13),h/2,.117,.227,h,.24,trim);
    part(k*(L*.5-.13),.44,.16,.23,.85,.24,0xf8bd4c);
   }
   part(0,2.62,.094,L,.18,.21,0x334558);
   part(0,h-.15,.07,L,.23,.23,trim);
   const v=j%2?2.5:0;
   part(v,1.89,.14,4.91,3.78,.13,0x303942);
   part(v,1.74,.207,4.51,3.48,.086,0x848d91);
   for(let k=1;k<25;k++)part(v,k*.14,.25,4.47,.017,.045,0x444d51,'fine');
   part(v,3.74,.28,5.02,.34,.64,0x394349);
   for(const k of [-1,1]){
    part(v+k*2.31,1.7,.266,.15,3.45,.108,0xebb047);
    for(let h=0;h<8;h++)part(v+k*2.31,.135+h*.4,.328,.15,.156,.012,0x2c3134);
   }
   part(v,4.05,.48,2.21,.088,.23,0xfff8d9,'unlit');
   if(j%2){
    for(let l=0;l<5;l++){
     const u=-7+l*1.397;
     part(u,4.36,.14,1.38,1.58,.13,trim);part(u,4.36,.215,1.25,1.43,.034,0x304e5e,'glass');
     for(const t of [-1,0,1])part(u+t*.34,4.36,.244,.033,1.5,.045,0x889cac);
     part(u,4.36,.23,1.35,.041,.051,trim);
    }
    part(-4.16,1.476,.127,1.64,2.95,.155,0x334953);
    part(-4.16,1.45,.22,1.48,2.77,.041,0x557482);
    part(-4.16,2.14,.24,1.04,.64,.041,0x2b3942,'glass');
    part(-4.62,1.24,.27,.34,.06,.05,0xb5b197);
    text(-1.96,1.67,.071,1.24,.78,'NOTICE','#e9e4db','#243849','poster');
   }
   text(v,4.99,.15,4.85,1.21,id%2?'PIER   02':'PIER   01','#d8d9cd','#21394a');
   text(v+3.28,1.61,.071,.92,.67,'CAUTION','#e3b653','#232b2e','poster');
  });
  rooftop(b);
 }
 function container(b){
  const {x,z,w,h,d,color}=b;
  block(x,h*.5,z,w,h,d,color,'paint');
  const rim=col(color).multiplyScalar(.52);
  faces(b,({span:L,part,text,j})=>{
   for(const y of [.078,h-.078])part(0,y,.04,L+.065,.143,.102,rim);
   for(const k of [-1,1])part(k*(L/2-.081),h/2,.027,.15,h,.118,rim);
   for(const dir of [-1,1]){
    for(const y of [.097,h-.097]){
     const u=dir*(L/2-.137);
     part(u,y,.106,.256,.169,.072,0x3b4449,'paint');
     part(u,y,.149,.128,.077,.026,0x181f25);
    }
    for(const y of [.396,h-.395])part(dir*(L/2-.072),y,.091,.133,.106,.026,0xb8b9ac);
   }
   if(L>=5){
    for(let l=.32;l<L-.25;l+=.28)part(l-L/2,h/2,.025,.12,h-.3,.098,color,'paint');
    text(-L*.15,h*.66,.087,L*.46,.69,'ATLAS','transparent','#eae8dc','paint');
    text(L*.33,h*.8,.086,.82,.49,'XT  14','#263f48','#dddccf','freight');
    for(let m=0;m<4;m++)part(-L*.34+m*.141,.299,.097,.086,.139,.034,m%2?0xeac052:0x303438);
    text(L*.323,.495,.092,.93,.243,'R   06  319','transparent','#dedcc1','paint');
   }else{
    part(0,h*.5,.05,.044,h,.068,dark);
    for(const k of [-.38,-.105,.105,.38]){
     part(k*L,h*.5,.085,.056,h-.21,.087,0xa8a79a);
     part(k*L,.83,.142,.25,.056,.081,0x797e80);
     for(const t of [.31,1.11,h-.34])part(k*L,t,.112,.09,.091,.079,0x505659);
    }
    text(.23*L,1.88,.071,.67,.52,'846 19','transparent','#fffff9','poster');
   }
  });
 }
 function dock(){
  function crane(x,z,h,dir){
   const yellow=0xe0a447,black=0x3d4b52;
   const p=(a,y,d=0)=>[x+cos(dir)*a+sin(dir)*d,y,z-sin(dir)*a+cos(dir)*d];
   for(const k of [-1,1])for(const m of [-1,1]){
    beam(p(k*5,0,m*3.5),p(k*2,h-1,m*2),.76,yellow,'far');
    beam(p(k*4,6,m*3),p(-k*2,h-1,m*2),.147,black,'far');
   }
   block(...p(0,h),10,1.54,5.76,yellow,'far',dir);
   block(...p(-5,h+1.75),5,2.75,4.6,black,'far',dir);
   block(...p(4,h+1.9),2.4,2.4,3.35,0xced9d9,'far',dir);
   block(...p(4,h+2.18),2.48,1.1,3.46,0x30495c,'far',dir);
   for(const k of [-1,1]){
    beam(p(-2,h,k*2),p(0,h+10,k*1.74),.59,yellow,'far');
    beam(p(4,h,k*2),p(0,h+10,k*1.74),.48,yellow,'far');
    for(const j of [-12,12,22])beam(p(0,h+10,k*1.74),p(j,h+1,k*1.36),.074,black,'far');
    for(const y of [h,h+1.66])beam(p(-12,y,k*1.38),p(24,y,k*1.38),.26,yellow,'far');
    for(let j=-12;j<24;j+=2)beam(p(j,h+(j%4?1.66:0),k*1.38),p(j+2,h+(j%4?0:1.66),k*1.38),.142,yellow,'far');
    beam(p(17+k,h),p(17+k,h-6),.059,black,'far');
   }
   block(...p(17,h-6),3,.6,.85,yellow,'far',dir);
   block(...p(0,h+10),.4,.41,4,yellow,'far',dir);
  }
  crane(-16,-65,20,.13);crane(24,-70,19,2.82);crane(-61,3,24,-.86);crane(60,24,20,2.16);crane(-18,65,18,-.05);
  for(const k of [-1,1])for(let l=-3;l<=3;l++){
   const x=l*8;
   for(let j=0;j<random()*4;j++)block(x,1.44+j*2.88,k*58,7.85,2.84,3,pick([0xa03e28,0xb18e5a,0x2c626e,0x376079]),'far');
  }
  for(const x of [-54,54])for(let k=0;k<4;k++){
   const z=k*10-24;
   put('drum',x,6,z,8.3,12,8.3,0xd1d3cc,'far');
   for(const y of [2,10,11.9])put('drum',x,y,z,8.37,.39,8.37,y===10?0xb94738:0x718084,'far');
   put('cone',x,12.5,z,8.4,1,8.4,0x889193,'far');
  }
  for(let x of [-45,45])for(let z of [-42,-15,14,42]){
   put('rod',x,6,z,.18,12,.18,dark);
   block(x,12,z,2,.82,.27,iron);
   for(let k=0;k<4;k++)block(x-.76+k*.49,12,z-.15*Math.sign(z),.4,.58,.16,0xfff3c3,'unlit');
  }
  for(const z of [-1,1]){
   beam([-7.1,5.2,z],[7.1,5.2,z],.35,0x465464);
   beam([-7.1,6.35,z],[7.1,6.35,z],.094,0xeca832);
   for(let x=-7;x<=7;x+=1.4)beam([x,5.2,z],[x,6.35,z],.074,0xeca832);
  }
  block(0,5.12,0,14,.16,1.96,0x465861);
  for(let z of [-.53,0,.53])beam([-7,4.65,z],[7,4.65,z],.364,0xa86439,'metal','rod');
 }


 const shops=[
  ['珈琲店','CAFE','#532927','#ffe4b1',0xffa253],
  ['青葉堂','AOBA','#bfe9e9','#16334b',0x91fbff],
  ['らーめん','中華そば','#b92718','#fff3cd',0xff4c26],
  ['時計屋','TOKI','#163443','#bdf5ff',0x78dfff],
  ['本の森','古書店','#dfab58','#281c20',0xffb947],
  ['大衆食堂','食事処','#993122','#ffead8',0xff6937]
 ];
 function shopfront(b,id){
  const {x,z,w,h,d}=b,small=b.type==='kiosk',base=pick([0x887e71,0x756961,0x715c54,0x9a9b91,0x485768,0x846e65]);
  block(x,h/2,z,w,h,d,base,'plaster');
  block(x,h-.09,z,w+.36,.19,d+.36,0x283443);
  faces(b,({at,j,span:L,a,part,text})=>{
   const [vertical,str,back,ink,tone]=shops[(id+j*2)%shops.length],glass=col(tone).multiplyScalar(.51);
   const n=small?1:Math.max(1,Math.floor(L/3.5)),unit=(L-.3)/n;
   const top=small?2.25:3.06;
   part(0,1.16,.037,L,2.32,.105,0x2e3033);
   for(let k=0;k<n;k++){
    const u=(k-(n-1)/2)*unit;
    if(!small&&(j+id+k)%3===0){
     part(u,1.25,.112,unit-.27,2.49,.064,0x68717c);
     for(let t=0;t<24;t++)part(u,.103*t,.148,unit-.26,.015,.032,0x333738,'fine');
     text(u,1.6,.176,.88,.86,'CLOSED','#e3ddcb','#a12e21','poster');
    }else{
     const tint=col(tone).multiplyScalar(.24+random()*.18);
     part(u,1.45,.12,unit-.33,1.42,.067,tint,'window');
     for(let l=0;l<3;l++){
      const p=u+(l-1)*(unit-.44)/3;
      part(p,1.47,.167,.47,.149,.022,0x393539);
      part(p,1.381,.18,.56,.039,.058,dark);
      for(let h=-1;h<=1;h++)part(p+h*.142,1.56,.177,.09,.28,.042,0x4a3735);
     }
     for(let t=0;t<5;t++){
      const p=u+(t-2)*(unit-.33)/5;
      part(p,1.45,.161,.028,1.52,.038,0x181d24);
      part(p+.05,1.93,.19,(unit-.44)/5,.46,.075,t%2?0x7a2b22:0x283340);
      if(random()<.5)part(p,1.18,.171,.21,.33,.04,0x423329);
     }
     part(u,.74,.19,unit-.19,.16,.22,0x493d37);
     part(u,1.72,.167,unit-.22,.052,.079,0x292828);
     glow(...at(u,1.38,.41),3.64,tone,.22);
    }
    part(u-unit/2,1.27,.15,.139,2.54,.174,0x192327);
   }
   part(0,top-.02,.32,L+.04,.19,.78,0x252d35);
   part(0,top-.137,.58,L*.88,.048,.122,glass,'unlit');
   if(L>=3.4){
    const y=small?2.45:2.64,depth=small?.34:.218;
    part(0,y,depth-.059,Math.min(4.3,L-.21),small?.51:.741,.128,0x1f252d);
    text(0,y,depth+.027,Math.min(4.16,L-.29),small?.42:.68,str,back,ink);
    glow(...at(0,y,depth+.149),3.56,tone,.33);
   }
   if(small)return;
   const upper=Math.max(1,Math.floor((h-2.9)/2.58)),height=(h-3.2)/upper;
   for(let row=0;row<upper;row++){
    const v=3.16+(row+.5)*height,cols=Math.floor(L/2.36);
    for(let i=0;i<cols;i++){
     const u=(i-(cols-1)*.5)*(L-.38)/cols,lit=random()>.56;
     part(u,v,.06,1.72,1.41,.134,0x353b46);
     part(u,v,.13,1.55,1.24,.044,lit?pick([0x928366,0xa9a28f,0xdac289,0x91a4bc]):0x273140,lit?'window':'glass');
     part(u,v,.17,.055,1.33,.063,0x2e3032);
     for(let i=0;i<3;i++)part(u,v+.56-i*.12,.18,1.62,.065,.05,0x454a50,'fine');
     part(u,v-.74,.105,1.86,.09,.38,0x333740);
    }
    if(row>0)part(0,v-height/2,.08,L,.09,.15,0x444959);
   }
   part(-L/2+.18,h/2,.109,.106,h,.14,0x555d63);
   const u=L*.5-1.14,v=h-1.14;
   part(u,v,.327,1.33,.81,.59,0x8c959c);
   put('drum',...at(u-.22,v,.63),.68,.06,.68,0x3a4146,'metal',[pi/2,a,0]);
   for(let i=0;i<8;i++)part(u-.19,v-.27+i*.075,.676,.67,.025,.025,0x969ca0,'fine');
   if(j%2===1||j===0&&id%2===0){
    const p=-L*.5+.75,v=Math.min(h-1.4,5.33);
    for(let l of [-1,1])part(p,v+l*.89,.71,.12,.108,1.37,0x1b2027);
    part(p,v,1.08,.308,2.88,.96,0x2d313c);
    part(p,v,1.56,.228,2.76,.064,glass,'unlit');
    for(const sign of [-1,1]){
     badge(...at(p+sign*.159,v,1.08),.90,2.72,a+sign*pi/2,vertical,back,ink,'stack');
     glow(...at(p+sign*.24,v,1.16),4.9,tone,.36);
    }
   }
   if((j+id)%2===0){
    for(let k=0;k<n;k++){
     const p=(k-(n-1)*.5)*unit+.33;
     put('orb',...at(p,2.3,.71),.411,.655,.411,0xff612c,'unlit');
     for(let y of [2,2.6])part(p,y,.71,.21,.087,.22,dark);
     glow(...at(p,2.29,.962),1.78,0xff5323,.69);
    }
   }
  });
  if(!small)rooftop(b);
 }
 function skyline(){
  for(let i=0;i<72;i++){
   const t=i*pi/36,r=79+random()*40,h=12+pow(random(),2)*42,w=6+random()*9,x=r*cos(t),z=r*sin(t);
   block(x,h/2,z,w,h,w,pick([0x223143,0x2d3541,0x182639,0x343a4a]),'far');
   block(x,h+.77,z,w*.56,1.56,w*.54,0x233140,'far');
   if(i%4===0){
    put('rod',x,h+4,z,.18,7,.18,0x26364a,'far');
    put('orb',x,h+7.52,z,.35,.38,.35,0xff3824,'unlit');glow(x,h+7.52,z,3,0xff261b);
   }
   for(let k=0;k<h/14;k++){
    const v=7+k*14;
    if(v>h)break;
    const back='#1d293b',fg=pick(['#9bb4c9','#ffca7f','#6e92ac']);
    badge(x,v,z-Math.sign(z)*(w*.5+.044),w*.92,12,z<0?0:pi,'',back,fg,'window');
    badge(x-Math.sign(x)*(w*.5+.044),v,z,w*.92,12,x<0?pi/2:-pi/2,'',back,fg,'window');
   }
  }
  for(let l of [-1,1]){
   for(const z of [-30,-14,3,19,31]){
    const x=l*43.91;
    put('rod',x,5.54,z,.265,11.08,.265,0x5e5650);
    block(x,9.51,z,2.78,.126,.172,0x24252b);
    if(z!==31)for(let i=0;i<4;i++)cable([x+i*.4-.6,9.58,z],[x+i*.4-.6,9.58,z+(z===-14?17:z===19?12:16)],1.12+i*.19);
   }
  }
  for(const [a,b] of [[[-6.15,7,5],[6.15,6.4,-1]],[[-6.1,6.23,-8],[6.12,8.7,-7]],[[-15,8,6],[9,7,12]],[[-10,7,-19],[11,5.52,-22]]]){
   cable(a,b,1.2);cable(a,b,1.62);cable(a,b,.92,true);
  }
  for(let x of [-24,-10,5,20]){
   block(x,3.2,-55,1.65,6.4,2.42,0x686a73,'plaster');
   block(x,6.12,-55,3.51,.86,3.56,0x545867);
  }
  block(0,6.87,-55,66,1.1,4.18,0x49515d);
  for(let x=-28;x<=28;x+=7.8){
   block(x,8.69,-55,7.66,2.56,3.52,0x8592a2);
   block(x,8.03,-53.18,7.64,.21,.14,0xb7442e);
   for(let i=0;i<6;i++)block(x-3+i*1.2,8.98,-53.21,.95,.93,.09,0xf1deab,'unlit');
  }
 }
 // Local prop sets use the same bounds as the movement and visibility tests.
 function masonry(b){
  const {x,z,w,d,h}=b;
  const tone=pick([0xb69671,0xceb693,0xb59b7c]);
  block(x,h*.5,z,w-.08,h,d-.08,tone,'stone');
  for(let y of [.13,h-.14])block(x,y,z,w,.24,d,0xdbc3a1,'stone');
  faces(b,({part,span,at})=>{
   for(let k of [-1,1])part(k*(span/2-.147),h*.5,-.038,.264,h-.15,.087,stone,'stone');
   for(let j=0;j<6;j++){
    const u=span*(random()-.5);
    for(let l=0;l<15;l++){
     const v=u+.26*(random()-.5),h=.04+random()*.149;
     beam(at(v,.001,.046),at(v+random()*.142-.071,h,.048+random()*.124),.018,pick([0x66662b,0x87824b,0x6d7039]),'fine','box',.006);
    }
   }
  });
  const n=Math.floor(w/.58);
  for(let i=0;i<n;i++){
   const w0=w*.9/n;
   for(const k of [-1,1])block(x+(i-(n-1)/2)*w0,h-.358,z+k*(d/2-.02),w0*.98,.13,.051,i%2?0x436263:0x365065);
  }
 }
 function stonePallet(b){
  const {x,z,w,d,h}=b;
  const split=w>d,nn=split?Math.floor(w/1.16):Math.floor(d/1.16);
  for(let l=0;l<nn;l++){
   const U=(l-(nn-1)/2)/nn,box={x:x+(split?w*U:0),z:z+(split?0:d*U),w:split?w/nn-.04:w,d:split?d:d/nn-.04};
   block(box.x,.08,box.z,box.w,.16,box.d,0x805c3e);
   for(let j=0;j<6;j++){
    const H=(h-.17)/6,tone=pick([0xaba79d,0xa39483,0xd7cdb5,0xc6b493]);
    block(box.x,.16+(j+.5)*H,box.z,box.w-.042,H-.015,box.d-.042,tone,'stone');
   }
   for(const dir of [-1,1])block(box.x+box.w*.32*dir,h*.5,box.z,.044,h,box.d,0x41433d);
   for(const dir of [-1,1])block(box.x,h*.5,box.z+box.d*.32*dir,box.w,h+.006,.044,0x565746);
  }
 }
 function delivery(b){
  const {x,z,w,d,h}=b;
  // Freight-lockers along the shopping lanes.
  block(x,h*.5,z,w-.042,h,d-.042,0x303942);
  faces(b,({part,span:L,text})=>{
   const n=Math.max(2,Math.round(L/.67));
   for(let i=0;i<n;i++){
    const u=(i-(n-1)*.5)*L/n;
    for(let k=0;k<3;k++){
     const y=.072+(k+.5)*(h-.22)/3;
     part(u,y,0,L/n-.025,(h-.22)/3-.02,.062,i===1?0x416170:0x878787);
     part(u-.21,y,.039,.073,.144,.019,0x2c3038);
     part(u-.21,y+.048,.052,.037,.017,.011,0x80efc4,'unlit');
    }
   }
   part(0,h-.087,.006,L,.108,.06,0xe4b65f);
   text(0,h-.087,.045,1.056,.098,'LOCKER','#f3bd61','#273946');
  });
 }
 function decor(){
  for(const b of level.solids.filter(b=>b.type==='building')){
   faces(b,({j,span:L,at,part,text,a})=>{
    if((Math.floor(b.x)+j)%3!==0||L<5.8)return;
    const u=L/2-.76;
    if(old){
     if(L>7){
      text(u-.25,1.74,.137,.72,.93,'MERCATO','#d7caa9','#532d22','poster');
      text(u-.67,1.28,.145,.46,.63,'15','#bb924d','#38251c','poster');
     }
    }else{
     const q=L/2-.52;
     part(q,1.72,.183,.46,.694,.232,0x747876);
     part(q,1.78,.31,.29,.18,.04,0x33393f);
     part(q,1.6,.314,.27,.02,.04,0xc4974f);
     for(const l of [-1,1])part(q+l*.12,.68,.161,.047,1.36,.051,0x494d4a);
     if(night)for(let k=0;k<3;k++)text(q-1.3+k*.27,1.21+k*.08,.238,.31,.53,['24H','OPEN','駅'][k],'#e9e1bf','#844127','poster');
    }
   });
  }
  if(old){
   for(const [x,z] of [[-47,12],[-48,-32],[48,26],[49,-15],[18,-56],[-10,-58]]){
    const base=V(x,0,z),top=V(x+1.48,9.7,z+.67);
    for(let i=0;i<21;i++){
     const q=base.clone().lerp(top,i/21),r=base.clone().lerp(top,(i+1)/21);
     beam(q.toArray(),r.toArray(),.49-i*.009,i%2?0x74523e:0x805f45,'far','rod');
    }
    for(let i=0;i<19;i++){
     const a=i*2.399,h=i/19*4-1.5,l=4.5-random();
     const arc=t=>[top.x+cos(a)*l*t,top.y+h*t+1.51*Math.sin(t*pi),top.z+sin(a)*l*t];
     for(let k=0;k<8;k++){
      const t=(k+.5)/8;
      const w=.9*Math.sin(t*pi)+.08;
      beam(arc(k/8),arc((k+1)/8),.059,i%2?0x516229:0x677236,'far','box',w);
     }
    }
   }
  }
 }

 function cargo(b){
  const {x,z,w,d,h}=b;
  // Split large cover into shrink-wrapped pallets or weathered shipping crates.
  const nx=Math.max(1,Math.round(w/1.56)),nz=Math.max(1,Math.round(d/1.58));
  for(let j=0;j<nx;j++)for(let k=0;k<nz;k++){
   const W=w/nx-.025,D=d/nz-.025,u=x+(j-(nx-1)/2)*w/nx,v=z+(k-(nz-1)/2)*d/nz;
   const frame=old?0x785336:0x4b514e,wrap=night&&random()>.45;
   const fill=wrap?0x3a6672:pick(old?[0xb0885e,0xb9946e,0x926847]:[0xad916c,0x846e54,0x918167]);
   block(u,h*.5,v,W,h-.045,D,fill,wrap?'paint':'timber');
   for(const y of [.085,h-.089])block(u,y,v,W+.04,.131,D+.036,frame,'timber');
   for(const a of [-1,1])for(const c of [-1,1])block(u+a*(W/2-.035),h/2,v+c*(D/2-.036),.103,h,.109,frame);
   for(const s of [-1,1]){
    block(u+W*.274*s,h/2,v,.047,h+.014,D+.039,0x464742);
    block(u,h/2,v+D*.274*s,W+.045,h+.016,.051,0x464742);
    if(!wrap&&s===1){
     for(let l=1;l<7;l++)block(u,h*l/7,v,W+.008,.012,D+.008,0x534636,'fine');
    }
   }
   faces({x:u,z:v,w:W,d:D},({text,at,j,part,span:L})=>{
    for(const side of [-1,1]){
     const a=side*(L/2-.129);
     part(a,.195,.033,.155,.121,.031,0x5a5b50);
     part(a,h-.193,.033,.155,.121,.031,0x646256);
     for(const y of [.19,h-.19])part(a,y,.052,.046,.044,.016,0xb7b1a0,'fine');
     part(L*.274*side,h*.312,.03,.093,.109,.041,0x716f64);
     part(L*.274*side,h*.312,.052,.044,.069,.008,0x232623,'fine');
    }
    if(old||(j%2&&port)){
     beam(at(-L*.36,.16,.039),at(L*.36,h-.16,.039),.083,0x8a6344,'timber');
    }
    if((j+k)%2===0){
     part(.012,h*.68,.081,.458,.319,.067,0x836844);
     text(.012,h*.68,.116,.438,.29,wrap?'荷　物':old?'FRUTTA':'ATLAS','#d0c3a4','#383532',old?'fruit':'freight');
    }
   });
  }
 }
 function surround(){
  for(let i=0;i<105;i++){
   const a=i*pi*2/105,r=92+random()*26,h=13+random()*13+sin(a*4)*7;
   put('bush',r*sin(a),-6,r*cos(a),39,h*2,31,old?0x7b7968:0x667885,'far',[.34,a,.5]);
  }
  if(!night)for(let i=0;i<54;i++){
   const a=i*pi/27,r=81+random()*23,x=r*sin(a),z=r*cos(a),h=4+random()*(old?9:12),w=6+random()*11;
   block(x,h*.5,z,w,h,w,old?pick([0xdec89e,0xdcb486,0xd59166,0xd7c3a7]):0x84969d,'far');
   block(x,h,z,w+.35,.28,w+.35,old?0x995940:0x606e75,'far');
   for(let k=0;k<4;k++){
    block(x-w*.38+w*k*.25,h-1.77,z-Math.sign(z)*w*.5,1,1.67,.14,0x3a4a4b,'far');
    block(x-Math.sign(x)*w*.5,h-1.77,z-w*.38+w*k*.25,.14,1.67,1,0x3a4a4b,'far');
   }
  }
  for(const wall of level.solids.slice(0,4)){
   const {w,d,x,z,h}=wall,angle=w>d?(z>0?pi:0):(x>0?-pi/2:pi/2);
   const L=Math.max(w,d),part=(u,y,v,W,H,D,c,type='metal')=>block(x+u*cos(angle)+v*sin(angle),y,z-u*sin(angle)+v*cos(angle),W,H,D,c,type,angle);
   part(0,h/2,0,L,h,2,old?0xc7b08b:night?0x5b626b:0x979892,old?'stone':'plaster');
   part(0,.32,.98,L,.65,.154,old?0x998468:0x545657);
   part(0,h,0,L,.17,2.38,old?0xb3744a:0x45505b);
   for(let u=-L/2;u<L/2;u+=4.7){
    part(u,h*.5,1,.35,h,.31,old?stone:0x7c8080,old?'stone':'metal');
    if(port){
     part(u,h+.68,.88,.054,1.54,.052,dark);
     for(let k=0;k<4;k++)part(u+2.35,h+.35+.316*k,.88,4.75,.019,.027,iron,'fine');
    }else if(random()<.43){
     const H=h+1.5+random()*5;
     part(u,H*.5,-3.7,5.83,H,5.38,old?pick([0xcba884,0xd8af84,0xbc8761]):0x485463,'far');
     part(u,H,-3.7,6.13,.24,5.72,old?0x90563a:0x495053);
     for(let j=0;j<2;j++)part(u-.95+j*1.94,H-1.52,-.98,1.02,1.51,.11,night&&random()>.5?0xceaf75:0x3c4a4b,night?'unlit':'far');
    }
   }
   for(let u=-23.5;u<=24;u+=11.75){
    part(u,1.34,1.02,3.91,2.68,.109,0x403c37);
    for(let k=-7;k<=7;k++)part(u+k*.244,1.29,1.101,.231,2.57,.066,old?0x6f5340:0x465564);
    part(u,2.72,1.07,4.11,.21,.34,old?stone:0x374047);
    for(let i of [.41,1.97])part(u,i,1.147,3.75,.113,.045,dark);
   }
  }
 }
 if(!alpine&&!orbital)surround();
 let number=0;
 for(const b of level.solids){
  const {x,z,w,d,h,type}=b;
  const m=new T.Mesh(geo.box,styles.metal);m.position.set(x,h/2,z);m.scale.set(w,h,d);m.updateMatrixWorld();solidsMeshes.push(m);
  if(orbital||['van','market','vend','snowcat','spire'].includes(type)||alpine||type==='wing'||type==='wall'||type==='bowl')continue;
  if(type==='building'||type==='kiosk'){(old?house:night?shopfront:warehouse)(b,number++);}
  else if(type==='well')fountain(b);
  else if(type==='container')container(b);
  else if(night&&b.x!==-2&&b.x!==2.8&&b.x!==9)delivery(b);
  else if(old&&[5,-17,24,-6].includes(b.x))masonry(b);
  else if(old&&[16,-10,10].includes(b.x))stonePallet(b);
  else cargo(b);
 }
 if(old)village();else if(port)dock();else if(night)skyline();
 for(const {open:b} of level.galleries){
  const m=new T.Mesh(geo.box,styles.metal);
  m.position.set(b.x,(b.h+b.bottom)*.5,b.z);m.scale.set(b.w,b.h-b.bottom,b.d);
  m.updateMatrixWorld();solidsMeshes.push(m);
 }
 if(!orbital)furnish({level,block,put,faces,beam,glow,badge});
 const tickDistrict=(orbital?buildOrbit:districts)({T,root,level,geo,styles,put,block,beam,badge,glow,faces,random,pick,cable,plant,texture});
 // Map-specific wayfinding stencils, mounted on real façades.
 if(!orbital)for(let i=0;i<level.sites.length;i++){
  const {x,z,name}=level.sites[i],a=x<0?pi/2:-pi/2;
  const ink=i?'#174c5c':'#b6351c';
  const flight=level.stairs.find(t=>t.dir===Math.sign(x)&&z>t.minZ&&z<t.maxZ);
  const ySign=flight?2.24:1.59;
  block(43.765*Math.sign(x),ySign,z,1.69,1.58,.095,old?0xdbbc92:0xd7d5ca,'metal',a);
  badge(43.699*Math.sign(x),ySign,z,1.58,1.49,a,name,'transparent',ink,'paint');
  const dir=i?'B  →':'←  A';
  const b=level.solids.filter(s=>s.type==='building'&&s.x*x>0&&Math.abs(s.x)<27&&Math.abs(s.z)<29).sort((a,b)=>Math.abs(a.z-3)-Math.abs(b.z-3))[0]||level.galleries[i].main;
  const y=Math.min(b.h-.5,alpine?3.39:old?3.61:night?3.51:4.5),u=port?b.x+(i?-3.2:3.2):b.x;
  badge(u,y,b.z+b.d*.5+.48,2.16,.86,0,dir,i?'#204b55':'#a43a22','#fff1da');
  for(const k of [-1,1])block(u+k*.79,y,b.z+b.d*.5+.23,.06,.075,.475,dark);
  block(x,1.68,-51.74,1.92,1.75,.115,old?0xdfbf95:0xd2d0c5);
  badge(x,1.68,-51.64,1.92,1.72,0,name,'transparent',ink,'paint');
 }
 // The same step volumes that block rays in the simulation are used for the meshes.
 for(const t of level.stairs){
  for(const [i,b] of t.steps.entries()){
   const {x,z,w,h,d}=b;
   block(x,h/2,z,w,h,d,orbital?0x72809c:old?0xbfa685:night?0x777b82:0x96999a,'step');
   const edge=orbital?(i%3?0xb2bdcb:0x8ee3e4):old?0xe5c799:i%2?0xceab5b:0xe0d299;
   block(x-t.dir*(w/2-.036),h+.006,z,.078,.013,d,edge);
   for(const r of [-1,1])block(x,h+.006,z+r*(d/2-.036),w,.014,.078,edge);
   const m=new T.Mesh(geo.box,styles.metal);m.position.set(x,h/2,z);m.scale.set(w,h,d);m.updateMatrixWorld();solidsMeshes.push(m);
  }
  const last=t.steps.at(-1),c=last.z,H=last.h;
  for(const offset of [-1,1]){
   const z=c+offset*last.d*.32,k=43.72*t.dir;
   if(orbital)continue;
   if(!night){
    block(t.dir*44.42,2.4,z,1,4.8,.41,old?stone:iron,'stone');
    block(t.dir*44.42,4.85,z,1.21,.21,.67,old?0xa75d37:0x444e51);
   }
   block(k,H+1.96,z,.24,.37,.48,dark);
   block(k-.092*t.dir,H+1.96,z,.101,.287,.36,0xfff5df,'unlit');
   glow(k-.165*t.dir,H+1.96,z,1.12,0xffc378,.34);
  }
  if(port){
   for(let d=-2;d<=2;d++){
    block(last.x,H+.015,c+d*1.07,2.39,.027,.11,0xf3c55a);
   }
  }
 }

 if(!alpine&&!orbital)decor();
 flush();
 // Moving details share one geometry per effect.
 let flyby=null,droplets=null;
 if(!night&&!alpine&&!orbital){
  const positions=new Float32Array(10*2*3*3);
  const g=new T.BufferGeometry();
  flyby=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);g.setAttribute('position',flyby);
  const birds=new T.Mesh(g,new T.MeshBasicMaterial({color:port?0xd8dee0:0x493d34,side:T.DoubleSide}));
  birds.frustumCulled=false;root.add(birds);
 }
 if(old){
  droplets=new T.InstancedMesh(new T.IcosahedronGeometry(.024,0),new T.MeshBasicMaterial({color:0xd7eff3}),84);
  droplets.frustumCulled=false;root.add(droplets);
 }
 function animateDetails(elapsed){
  if(flyby){
   for(let k=0;k<10;k++){
    const a=elapsed*.135+k*.048+k%2*.047,r=33+6*sin(k*11.32);
    const x=cos(a)*r,y=13+k%3*1.4+sin(a*4+k)*.66,z=sin(a)*r;
    const flap=.27*sin(elapsed*(5.8+k*.17)+k*2)*Math.max(0,cos(elapsed*.81+k));
    for(let j=0;j<2;j++){
     const i=k*6+j*3,s=(j?1:-1)*.55;
     flyby.setXYZ(i,x+.13*sin(a),y,z-.13*cos(a));
     flyby.setXYZ(i+1,x-.14*sin(a),y,z+.14*cos(a));
     flyby.setXYZ(i+2,x+cos(a)*s,y+flap+.09,z+sin(a)*s);
    }
   }
   flyby.needsUpdate=true;
  }
  if(droplets){
   for(let k=0;k<84;k++){
    const q=(elapsed*1.9+k*.618)%1,a=k*pi/6,r=.75+q*.69;
    obj.position.set(r*cos(a),1.71+.67*q-1.37*q*q,2+r*sin(a));obj.rotation.set(0,a,0);obj.scale.set(1,1+q*.78,1);obj.updateMatrix();
    droplets.setMatrixAt(k,obj.matrix);
   }
   droplets.instanceMatrix.needsUpdate=true;
  }
 }

 let rainfall=null;
 if(night){
  const g=new T.BufferGeometry(),pos=[];
  for(let i=0;i<5900;i++){
   const x=random()*90-45,z=random()*106-53,y=random()*13;
   if(level.galleries.some(({open:o})=>Math.abs(x-o.x)<o.w*.5+1.5&&Math.abs(z-o.z)<o.d*.5+.3))continue;
   pos.push(x,y,z,x+.021,y+.24,z-.039);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const m=new T.ShaderMaterial({uniforms:{time},transparent:true,depthWrite:false,
    vertexShader:'uniform float time;varying float a;void main(){vec3 p=position;float dy=mod(float(gl_VertexID),2.)*.24;p.y=mod(p.y-dy-time*10.,13.)+dy;p.x+=.09*p.y;vec4 v=modelViewMatrix*vec4(p,1.);a=.19*smoothstep(0.,.4,p.y)*(1.-smoothstep(7.,21.,-v.z));gl_Position=projectionMatrix*v;}',
    fragmentShader:'varying float a;void main(){gl_FragColor=vec4(.72,.82,.94,a);}'});
  rainfall=new T.LineSegments(g,m);root.add(rainfall);
 }
 // Flecks over the port and plaza drift at different heights. Reuse the
 // arena clock and one static attribute buffer to avoid per-particle work.
 let flecks;
 if(old||port){
  const data=[];
  for(let j=0;j<1850;j++){
   const x=43*sin(j*5.42537),z=51*cos(j*13.7321);
   if(level.galleries.some(({open:b})=>Math.abs(b.x-x)<b.w/2+2&&Math.abs(b.z-z)<b.d/2+2))continue;
   data.push(x,.32+7.4*(j*.381966%1),z);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const sheen=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{time,tint:{value:col(old?0xffd695:0xdbf2ff)}},
   vertexShader:`uniform float time;
    varying float alpha;
    void main(){
     float k=float(gl_VertexID);
     float t=k+time*(.51+.33*sin(k));
     vec3 pos=position+vec3(1.46*sin(t*.74),.26*cos(t),.89*sin(t*1.11));
     vec4 v=modelViewMatrix*vec4(pos,1.);
     alpha=.4*pow(.5+.5*sin(2.3*t),2.)*smoothstep(1.,3.5,-v.z)*(1.-smoothstep(8.,24.,-v.z));
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp((18.+7.*sin(k*.94))/max(-v.z,1.),1.,5.);
    }`,
   fragmentShader:`varying float alpha;uniform vec3 tint;
    void main(){
     vec2 c=gl_PointCoord-.5;
     gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.01,.25,dot(c,c))));
     #include <colorspace_fragment>
    }`
  });
  flecks=new T.Points(geo,sheen);root.add(flecks);
 }
 // Contact shading from the resolved depth buffer. The view model is rendered afterwards
 // so foreground hands never cause a dark halo on distant walls.
 // Independent periodic noise for the haze. Surface grain deliberately has
 // sharp transitions, which would cause streaks inside a volume.
 function makeCloudNoise(){
  const n=256,c=canvas(n),image=c.createImageData(n,n);
  const field=new Float32Array(n*n),fade=f=>f*f*(3-2*f);
  for(let count=4;count<=64;count*=2){
   const a=Float32Array.from({length:count*count},()=>random()-.5);
   const step=n/count,amplitude=166*Math.pow(4/count,.76);
   for(let y=0;y<n;y++){
    const l=(y/step|0)*count,u=(l+count)%(count*count),v=fade(y%step/step);
    for(let x=0;x<n;x++){
     const i=x/step|0,j=(i+1)%count,t=fade(x%step/step);
     field[x+y*n]+=amplitude*((a[l+i]*(1-t)+a[l+j]*t)*(1-v)+(a[u+i]*(1-t)+a[u+j]*t)*v);
    }
   }
  }
  for(let i=0;i<n*n;i++){
   image.data[4*i]=128+field[i];
   image.data[4*i+1]=128+field[(i+30117)%field.length];
   image.data[4*i+2]=128+field[(i+12781)%field.length];
   image.data[4*i+3]=255;
  }
  c.putImageData(image,0,0);
  const map=texture(c,false);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=1;return map;
 }

 const cameraPass=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const shadeTarget=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:4});
 const post=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,defines:{AO_TAPS:8},uniforms:{
   shockSpot:{value:new T.Vector4()},eye:{value:V()},eyeRotation:{value:new T.Matrix3()},mistTime:{value:0},mistNoise:{value:makeCloudNoise()},
   mistColor:{value:col(night?0x8995a9:old?0xc3b49f:alpine?0xc0cad3:0xacb4b5)},
   clouds:{value:Array.from({length:32},()=>new T.Vector4())},
   weights:{value:new Float32Array(32)},cloudCount:{value:0},
   source:{value:shadeTarget.texture},depth:{value:shadeTarget.depthTexture},pixel:{value:new T.Vector2()},projInv:{value:new T.Matrix4()},nearFar:{value:new T.Vector2()},radius:{value:1},haze:{value:new T.Color(night?0x1f3047:old?0xefad6a:0x86b3dc)}},
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  varying vec2 st;
  uniform vec2 pixel,nearFar;
  uniform mat4 projInv;
  uniform sampler2D depth,source;
  uniform float radius;
  uniform vec4 shockSpot;
  uniform vec3 haze;
  uniform sampler2D mistNoise;
  uniform float mistTime;
  uniform vec3 mistColor,eye;
  uniform mat3 eyeRotation;
  uniform vec4 clouds[32];
  uniform float weights[32];
  uniform int cloudCount;
  // Intersect the camera ray with each volume. Clip at the first depth
  // sample, so foreground walls remain crisp even when standing in mist.
  vec3 mist(vec3 base,vec3 p){
   vec3 ray=eyeRotation*p*vec3(1.,1.32,1.);
   float range=length(ray);
   vec3 dir=ray/max(range,.0001);
   float mass=0.,light=0.;
   for(int i=0;i<32;i++){
    if(i>=cloudCount)break;
    vec3 rel=(clouds[i].xyz-eye)*vec3(1.,1.32,1.);
    float r=clouds[i].w,along=dot(dir,rel);
    if(r<.001||along < -r||along>range+r)continue;
    float h2=r*r-dot(rel,rel)+along*along;
    if(h2<=0.)continue;
    float t=mistTime;
    float h=sqrt(h2),front=max(0.,along-h),back=min(range,along+h);
    if(back<=front)continue;
    // Roll the outer wisps at a different rate from the darker interior.
    // All noise is anchored to the world. A camera turn does not drag it.
    vec3 tangent=dir*max(0.,along)-rel;
    vec2 drift=clouds[i].xz*.137+vec2(.013,-.042)*t;
    vec2 edgeUV=vec2(tangent.x*.122+tangent.z*.088,tangent.y*.156-tangent.z*.105);
    vec2 wind=texture2D(mistNoise,edgeUV+drift).rg-.5;
    vec2 eddies=texture2D(mistNoise,edgeUV*2.13-.25*wind+drift*1.32).bg-.5;
    float edge=wind.x+.72*wind.y+.34*eddies.x+.25*eddies.y;
    float scallop=.115*sin(tangent.x*2.5+wind.x*1.8+t*.41)*cos(tangent.z*2.36+tangent.y*2.21-t*.34);
    float boundary=.79*edge+scallop;
    float rim=smoothstep(.15,.76,h/r+boundary);
    rim=max(rim,.88*smoothstep(.49,.78,h/r));
    float inside=1.-smoothstep(.47,1.05,length(rel)/r);
    float accum=0.,lit=0.;
    int slices=radius>0.?4:2;
    for(int k=0;k<4;k++){
     if(k>=slices)break;
     float u=(float(k)+.46)/float(slices);
     vec3 q=(front+(back-front)*u*u)*dir-rel;
     vec2 uv=vec2(q.x*.176+q.z*.085,q.y*.178-q.z*.125)+drift;
     vec2 coarse=texture2D(mistNoise,uv+.23*wind).rg-.5;
     vec2 fine=texture2D(mistNoise,uv*2.34+coarse*.29+vec2(.82,.031*t)).br-.5;
     float folding=.64*coarse.x+.45*coarse.y+.31*fine.x+.25*fine.y;
     float fill=clamp((1.-length(q)/r)*3.26+.33+.94*folding,.13,1.);
     float density=fill*clamp(.92+1.16*folding,.48,1.45);
     float lightSide=dot(q/r,vec3(-.24,.52,.11));
     float curl=folding*.93+smoothstep(-.21,.27,coarse.y-fine.y*.56)*.45;
     float illumination=clamp(.51+lightSide+.29*edge+curl+.21*(1.-fill),.22,1.69);
     float sampleWeight=density*(1.-.85*accum);
     lit+=sampleWeight*mix(illumination,.74+.43*folding+.11*dir.y,inside);
     accum+=sampleWeight;
    }
    float dense=(back-front)*weights[i]*rim*clamp(accum,.55,1.25);
    mass+=dense;
    light+=dense*lit/max(.001,accum);
   }
   float brightness=light/max(mass,.0001);
   vec3 tint=mix(vec3(.83,.905,1.02),vec3(1.04,1.01,.96),smoothstep(.28,1.29,brightness));
   return mix(base,mistColor*brightness*tint,1.-exp(-1.83*mass));
  }

  vec3 positionAt(vec2 uv){
   // Perspective views only. Skip zero terms of the inverse projection on
   // every depth tap, retaining the camera's off-centre frustum offset.
   vec2 ray=(uv*2.-1.)*vec2(projInv[0].x,projInv[1].y)+projInv[3].xy;
   float inverseW=projInv[2].w*(texture2D(depth,uv).r*2.-1.)+projInv[3].w;
   return vec3(ray,projInv[3].z)/inverseW;
  }
  vec3 closest(vec3 a,vec3 b){return dot(a,a)<dot(b,b)?a:b;}
  void main(){
   vec3 p=positionAt(st);
   vec2 src=st;
   if(shockSpot.z>0.){
    // A refractive front in view space. Keep foreground edges stable.
    float t=abs(shockSpot.w);
    float unit=2.*projInv[1].y*shockSpot.z;
    vec2 size=unit*vec2(pixel.y/pixel.x,1.);
    vec2 rel=(st-shockSpot.xy)*size;
    float r=length(rel),front=.21+5.34*(1.-exp(-4.3*t));
    float visibility=smoothstep(-.55,.02,-p.z-shockSpot.z);
    float envelope=(1.-smoothstep(.04,.83,t))*visibility*(shockSpot.w<0.?.48:1.);
    float q=(r-front)/(.11+.43*t);
    float ripple=exp(-q*q)*q;
    vec2 shift=rel/max(.1,r)*ripple*.136;
    if(r<2.6&&envelope>0.){
     vec2 heat=texture2D(mistNoise,rel*.29-vec2(.14,1.7)*t).rg-.5;
     shift+=heat*.081*(1.-smoothstep(.3,2.6,r))*smoothstep(0.,.18,t);
    }
    vec2 dst=clamp(st+clamp(envelope*shift/size,vec2(-.014),vec2(.014)),pixel,1.-pixel);
    if(-positionAt(dst).z>shockSpot.z-.51)src=dst;
   }
   vec4 sceneSample=texture2D(source,src);
   vec3 base=sceneSample.rgb;
   float dist=-p.z;
   float occ=0.;
   if(radius>0.&&dist<55.){
    vec3 dx=closest(positionAt(st+vec2(pixel.x,0.))-p,p-positionAt(st-vec2(pixel.x,0.)));
    vec3 dy=closest(positionAt(st+vec2(0.,pixel.y))-p,p-positionAt(st-vec2(0.,pixel.y)));
    vec3 n=normalize(cross(dx,dy)+vec3(0.,0.,.00000001));
    float pxRadius=clamp(radius/dist,3.,56.);
    float angle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
    vec2 dir=vec2(cos(angle),sin(angle));
    for(int i=0;i<AO_TAPS;i++){
     float t=(float(i)+.65)/float(AO_TAPS);
     vec2 coord=clamp(st+dir*pixel*(1.4+t*t*pxRadius),pixel,1.-pixel);
     vec3 diff=positionAt(coord)-p;
     float d=length(diff)+.0001;
     float c=max(0.,dot(n,diff)/d-.12);
     occ+=c*(1.-smoothstep(.09,.96,d));
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    occ*=(12./float(AO_TAPS))*(1.-smoothstep(30.,55.,dist));
   }
   // Transparent effects do not write depth. Apply the occlusion of the
   // stored background depth only to the uncovered fraction of the pixel.
   base*=1.-sceneSample.a*min(.53,occ*.131);
   vec2 coord=st-.5;
   base*=1.035-.24*dot(coord,coord);
   base=mix(base,base*(1.07-.04*base),.6);
   base+=haze*.008*smoothstep(12.,64.,dist);
   if(cloudCount>0)base=mist(base,p);
   gl_FragColor=vec4(base,1.);
   #include <colorspace_fragment>
   gl_FragColor.rgb+=.0055*(fract(sin(dot(gl_FragCoord.xy,vec2(.3551,.125)))*918.5)-.5);
  }`
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),post);cameraPass.add(quad);
 const fieldOfView=new T.Frustum(),clipSpace=new T.Matrix4(),volume=new T.Sphere();
 function visibleClouds(camera,clouds){
  const u=post.uniforms;
  u.cloudCount.value=0;
  if(!clouds.length)return 0;
  camera.updateMatrixWorld();
  fieldOfView.setFromProjectionMatrix(clipSpace.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  u.eye.value.copy(camera.position);u.eyeRotation.value.setFromMatrix4(camera.matrixWorld);
  u.mistTime.value=time.value;
  for(const c of clouds){
   volume.center.set(c.x,c.y,c.z);volume.radius=c.radius;
   if(c.weight<=0||!fieldOfView.intersectsSphere(volume))continue;
   const index=u.cloudCount.value++;
   u.clouds.value[index].set(c.x,c.y,c.z,c.radius);u.weights.value[index]=c.weight;
   if(u.cloudCount.value===u.clouds.value.length)break;
  }
  return u.cloudCount.value;
 }
 // Submit programs with the same colour space, shadow settings and lights
 // the match will use. No samples are rendered, and the match stays empty.
 function prepare(camera,samples){
  const saved=renderer.getRenderTarget();
  scene.add(...samples);
  try{
   if(quality!=='low'){
    renderer.getDrawingBufferSize(resolution);
    shadeTarget.setSize(resolution.x,resolution.y);
    renderer.setRenderTarget(shadeTarget);
   }else renderer.setRenderTarget(null);
   renderer.compile(scene,camera);
  }finally{
   scene.remove(...samples);
   renderer.setRenderTarget(saved);
  }
 }
 const waveCentre=V();
 function shaded(camera,wave){
  const {x:w,y:h}=resolution;
  shadeTarget.setSize(w,h);
  post.uniforms.projInv.value.copy(camera.projectionMatrixInverse);
  post.uniforms.pixel.value.set(1/w,1/h);post.uniforms.radius.value=quality==='low'?0:h*.36*camera.projectionMatrix.elements[5];
  renderer.setRenderTarget(shadeTarget);renderer.clear();renderer.render(scene,camera);
  const spot=post.uniforms.shockSpot.value;
  spot.z=0;
  if(wave&&quality!=='low'){
   waveCentre.set(wave.x,wave.y+.43,wave.z).applyMatrix4(camera.matrixWorldInverse);
   const distance=-waveCentre.z;
   if(distance>.72&&distance<35){
    waveCentre.applyMatrix4(camera.projectionMatrix);
    spot.set(.5+.5*waveCentre.x,.5+.5*waveCentre.y,distance,(wave.dim?-1:1)*Math.max(.001,wave.age));
   }
  }
  renderer.setRenderTarget(null);renderer.clear();renderer.render(cameraPass,quadCam);
 }

 let quality='high',configured=false,lastShadow=-Infinity;
 const mirrorFrame=reflectionSchedule(T),minSize=new T.Vector2(1,1);
 function configure(q){
  mirrorFrame.reset();lastShadow=-Infinity;
  if(configured&&q===quality)return;
  configured=true;
  const taps=q==='ultra'?12:8;
  if(post.defines.AO_TAPS!==taps){post.defines.AO_TAPS=taps;post.needsUpdate=true;}
  if((quality==='low')!==(q==='low')){shadeTarget.dispose();shadeTarget.samples=q==='low'?0:4;}
  quality=q;const enabled=q!=='low',size=q==='ultra'?4096:2048;
  if(sun.shadow.mapSize.x!==size&&sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  sun.shadow.mapSize.set(size,size);sun.castShadow=enabled;
  renderer.shadowMap.enabled=enabled;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=enabled;
  reflectOn.value=night&&enabled?1:0;
  if(flecks)flecks.visible=enabled;
  for(const m of Object.values(styles))m.needsUpdate=true;
  floor.material.needsUpdate=true;
 }
 function render(camera,elapsed,clouds=[],renderScale=1,models=null,wave=null){
  sky.position.copy(camera.position);time.value=elapsed;
  animateDetails(elapsed);tickDistrict(elapsed);
  if(quality==='ultra'&&(elapsed<lastShadow||elapsed-lastShadow>=1/30-1e-6)){
   renderer.shadowMap.needsUpdate=true;lastShadow=elapsed;
  }
  renderer.getDrawingBufferSize(resolution);
  if(renderScale<1)resolution.multiplyScalar(renderScale).floor().max(minSize);
  let reflect=false;
  if(reflectOn.value){
   const scale=quality==='ultra'?.71:.42;
   const width=Math.max(1,Math.floor(resolution.x*scale)),height=Math.max(1,Math.floor(resolution.y*scale));
   if(mirrorFrame.refresh(camera,elapsed,quality,width,height)){
    wet.setSize(width,height);
    mirror.copy(camera);mirror.position.y*=-1;
    mirror.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ');
    reflect=true;
   }
  }
  culling.update(camera,reflect?mirror:null,renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate);
  if(reflect){
   floor.visible=false;rainfall.visible=false;
   renderer.setRenderTarget(wet);renderer.clear();renderer.render(scene,mirror);
   wetMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
   renderer.setRenderTarget(null);floor.visible=true;rainfall.visible=true;
  }
  const count=visibleClouds(camera,clouds);
  // Mirrors see the entire cast above. Leave a pending shadow pass intact.
  const filter=models&&!(renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate);
  if(filter)crowdCuller.mask(camera.position,models);
  try{
   if(quality==='low'&&!count){renderer.clear();renderer.render(scene,camera);}
   else shaded(camera,wave);
  }finally{
   if(filter)crowdCuller.restore();
  }
 }
 const scars=createScars(T,root,level,floor,facades);
 function dispose(){
  scars.clear();scene.remove(root);quad.geometry.dispose();post.dispose();shadeTarget.dispose();wet.dispose();sun.shadow.dispose();
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.material?.dispose();o.geometry?.dispose();});
  for(const map of textures)map.dispose();
  for(const g of Object.values(geo))g.dispose();
  for(const m of Object.values(styles))m.dispose();
 }
 return {render,prepare,configure,dispose,sunDirection:sun.position.clone().normalize(),solidsMeshes,scars};
}

// Avoid a second full scene draw on every frame. Check the pose against the
// last rendered texture, so small camera movements accumulate correctly.
export function reflectionSchedule(T){
 const eye=new T.Vector3(),turn=new T.Quaternion(),projection=new T.Matrix4();
 let time=-Infinity,w=0,h=0;
 return {
  reset(){time=-Infinity;},
  refresh(camera,now,quality,width,height){
   const interval=quality==='ultra'?1/30:1/20;
   if(now>=time&&now-time<interval-1e-6&&w===width&&h===height&&
      projection.equals(camera.projectionMatrix)&&eye.distanceToSquared(camera.position)<.23*.23&&
      Math.abs(turn.dot(camera.quaternion))>.99995)return false;
   time=now;w=width;h=height;
   eye.copy(camera.position);turn.copy(camera.quaternion);projection.copy(camera.projectionMatrix);
   return true;
  }
 };
}

