// Large moving landmarks share one or two draws per district. Decorations
// sit on roofs, bridge existing spans or attach to the ends of the district.
export function landmarks({T,root,level,geo,styles,block,put,beam,badge,glow,cable}){
 const {PI:pi,sin,cos}=Math,tau=pi*2;
 const ink=0x253443,steel=0x566773,cream=0xf6ecce,snow=0xe8f3ff;
 const amber=0xf9c378,orange=0xf59139,red=0xbf402c,teal=0x146e78;
 const tick=[];
 // Compose a mobile object once, then move its parent instead of updating
 // hundreds of panel matrices. Lamps and hull have separate lighting.
 function carriage(author){
  const chassis=new T.Group(),lit=[],body=[],dummy=new T.Object3D();
  const part=(x,y,z,w,h,d,c,light=false,angle=0)=>{
   dummy.position.set(x,y,z);dummy.rotation.set(0,0,angle);dummy.scale.set(w,h,d);dummy.updateMatrix();
   (light?lit:body).push([dummy.matrix.clone(),new T.Color(c)]);
  };
  author(part);
  for(const set of [body,lit]){
   if(!set.length)continue;
   const packed=new T.InstancedMesh(geo.box,set===body?styles.fine:styles.unlit,set.length);
   set.forEach(([matrix,color],i)=>{packed.setMatrixAt(i,matrix);packed.setColorAt(i,color);});
   packed.computeBoundingSphere();packed.matrixAutoUpdate=false;
   chassis.add(packed);
  }
  root.add(chassis);return chassis;
 }

 function station(){
  // Timber gables, an inset clock and snow cornices on the central hall.
  const b=level.galleries[0].main,{x,z,w,h,d}=b;
  const H=2.86,oak=0x925738,cherry=0x693a28;
  const end=new T.Shape();
  end.moveTo(-.5,0);end.lineTo(.5,0);end.lineTo(0,1);end.closePath();
  geo.gable=new T.ExtrudeGeometry(end,{depth:1,bevelEnabled:false});
  geo.gable.translate(0,0,-.5);
  put('gable',x,h+.02,z,w,H,d,oak,'timber');
  for(const side of [-1,1]){
   const a=Math.atan2(H,w*.5),length=Math.hypot(H,w*.5);
   block(x+side*w*.25,h+H*.5+.17,z,length+.94,.384,d+1.21,cherry,'timber',[0,0,-side*a]);
   block(x+side*w*.25,h+H*.5+.42,z,length+1.05,.253,d+1.293,snow,'fine',[0,0,-side*a]);
   const q=z+(d*.5+.107)*side;
   for(let k=-8;k<=8;k++){
    const height=H*(1-Math.abs(k)*.11);
    block(x+k,h+height*.5,q,.13,height,.236,cherry,'fine');
   }
   for(const s of [-1,1]){
    beam([x+s*8.9,h+.147,q],[x+s*3.91,h+1.48,q],.204,cherry,'fine');
    beam([x+s*1.87,h+.035,q],[x+s*4.29,h+1.532,q],.166,cherry,'fine');
   }
   block(x,h+.034,q,w,.284,.323,cherry,'fine');
   for(let k=-8;k<=8;k+=2){
    const y=h+.32+H*(1-Math.abs(k)*.11);
    block(x+k,y,q+side*.529,.075,.17,.07,0xffe3ae,'unlit');
    glow(x+k,y,q+side*.57,.98,amber,.57);
   }
  }
  const front=z+d*.5+.3,cy=h+1.382;
  for(const [out,r,c] of [[0,2.63,cherry],[.116,2.4,ink],[.189,2.222,0xffebc5]]){
   put('drum',x,cy,front+out,r,.166,r,c,out>.18?'unlit':'fine',[pi/2,0,0]);
  }
  for(let i=0;i<12;i++){
   const a=i*tau/12;
   block(x+.933*sin(a),cy+.933*cos(a),front+.297,.065,i%3?.173:.251,.046,ink,'fine',[0,0,-a]);
  }
  const hand=(width,length,c,depth)=>{
   const hub=new T.Group(),needle=new T.Mesh(geo.box,new T.MeshBasicMaterial({color:c}));
   needle.position.y=length*.39;needle.scale.set(width,length,.029);
   hub.position.set(x,cy,front+.342+depth);hub.add(needle);root.add(hub);return hub;
  };
  const hours=hand(.118,.702,ink,0),minutes=hand(.074,.978,ink,.029),seconds=hand(.038,1.073,red,.06);
  put('orb',x,cy,front+.431,.18,.18,.18,red,'fine');
  tick.push(t=>{
   const s=8*3600+25*60+t;
   hours.rotation.z=-s*tau/43200;minutes.rotation.z=-s*tau/3600;seconds.rotation.z=-s*tau/60;
  });
  for(const s of [-1,1]){
   const p=x+7.28*s;
   for(let j=0;j<5;j++){
    block(p+.21*j*s,h-.49,front,.101,.94+.17*j,.086,steel);
    put('cone',p+.21*j*s,h-.974-.085*j,front,.144,.21+.096*j,.144,0xd8eeff,'fine',[pi,0,0]);
   }
   block(p,h-1.91,front+.148,1.512,3.71,.131,ink);
   badge(p,h-1.91,front+.231,1.43,3.647,0,s===1?'SKI':'ALP','#a22d25','#fff4d8','stack');
  }
 }

 function metro(){
  // The elevated loop clears the highest roof in this block. Amber windows
  // make the passing train visible in the wet pavement, too.
  const z=-23.54,y=11.385;
  for(const side of [-1,1]){
   block(0,y-.65,z+side*1.414,128,1.21,.37,ink,'fine');
   block(0,y-.81,z+side*1.642,128,.158,.151,teal,'fine');
   block(0,y-.711,z+side*1.738,128,.047,.039,0x67cfff,'unlit');
   block(0,y+.013,z+side*.821,128,.141,.199,steel,'fine');
   for(let i=-8;i<=8;i++){
    block(i*7.6,y-.36,z+side*1.686,4.6,.173,.142,i%3?0xaddff5:0xffc079,'unlit');
    if(i%2===0)glow(i*7.6,y-.31,z+side*1.82,2.8,0x71bafe,.47);
   }
  }
  block(0,y-.233,z,128,.354,3.736,steel,'fine');
  // Columns sit on existing buildings, never in the playable street.
  for(const [x,base,foot=z] of [[-59,0],[-32,8.4,-15.94],[-13,8.6,-21.74],[12,5.7],[33,7.1],[59,0]]){
   const H=y-1.29-base;
   if(foot!==z){
    block(x,base+.34,(z+foot)/2,1.451,.712,Math.abs(z-foot)+1.462,steel);
    beam([x,base+.32,foot],[x,y-1.38,z],.514,0x727f89,'fine','box',.783);
   }
   block(x,base+H*.5,z,1.4,H,1.66,0x73767b);
   block(x,y-1.472,z,4.19,.633,3.59,steel);
   for(const side of [-1,1])beam([x,base+.3*H,z],[x+side*2.01,y-1.292,z],.313,steel,'fine','box',.94);
  }
  const train=carriage(part=>{
   for(let i=-2;i<=2;i++){
    const x=10.671*i;
    part(x,1.571,0,10.359,2.16,2.73,0xb1c5c4);
    part(x,2.752,0,10.164,.272,2.666,ink);
    part(x+.2,2.955,0,4.101,.294,2.27,0x667484);
    part(x,.48,0,10.171,.27,2.646,teal);
    part(x,.96,0,10.363,.38,2.777,0x116877);
    if(i<2)part(x+5.34,1.55,0,.407,1.98,2.39,ink);
    for(const side of [-1,1]){
     part(x+side*3.31,.324,0,2.397,.466,2.542,ink);
     part(x,1.856,side*1.364,10.207,1.21,.104,0x293e52);
     part(x,.714,side*1.393,10.302,.067,.03,0x66f8f5,true);
     for(let j=-4;j<=4;j++){
      const u=x+j*1.106,dark=(j*j+i*3)%7===0;
      if(Math.abs(j)===3){
       part(u,1.582,side*1.427,1.092,1.89,.084,steel);
       for(const k of [-1,1])part(u+k*.253,1.81,side*1.478,.373,.787,.027,0xe3efed,true);
      }else{
       part(u,1.838,side*1.433,.932,.868,.038,dark?0x35536a:i%2?0xffe4ae:0xffcc8e,true);
       if(j%2===0&&!dark)part(u-.206,1.652,side*1.468,.259,.537,.027,0x334859);
      }
     }
    }
   }
   for(const s of [-1,1]){
    part(s*26.569,1.85,0,.224,1.31,2.61,ink);
    part(s*26.704,2.273,0,.073,.322,1.391,0xffb15d,true);
    for(const k of [-1,1])part(s*26.742,.928,k*.987,.091,.215,.283,s===1?0xc2ffff:0xe74839,true);
   }
  });
  tick.push(t=>train.position.set(((t*8.73+110)%245)-122,y+.026*sin(t*9),z));
 }

 function freight(){
  const z=-3.79,paint=0xe6a334,shadow=0xa35421;
  for(const s of [-1,1]){
   const x=s*10.92;
   for(const q of [-1,1]){
    block(x,6.48,z+q*1.481,2.3,.43,1.28,ink);
    beam([x,6.64,z+q*1.54],[s*9.79,13.71,z+q*1.01],.459,paint,'metal','box',.523);
    beam([x,6.91,z+q*1.55],[s*9.84,13.04,z-q*1.01],.154,shadow);
   }
   block(x,9.24,z,1.471,1.552,3.474,0xd7dad3);
   block(x,9.44,z,1.602,.661,3.529,0x2a4759,'glass');
   block(x,10.054,z,1.728,.143,3.757,ink);
   block(x,10.18,z,2.32,.173,4.19,paint);
   block(s*9.81,14.61,z,.985,1.16,2.651,paint);
   block(s*9.81,15.264,z,.29,.29,.29,0xff4d31,'unlit');
   glow(s*9.81,15.31,z,1.583,red,.82);
  }
  for(const q of [-1,1]){
   for(const y of [12.84,14.611])block(0,y,z+q*1.186,25.333,.339,.341,paint);
   for(let i=-8;i<8;i++)beam([i*1.552,13.039+(i%2?1.46:0),z+q*1.186],
    [(i+1)*1.552,13.039+(i%2?0:1.46),z+q*1.186],.142,orange);
   block(-3,13.705,z+q*1.329,5.121,1.6,.219,ink);
   badge(-3,13.704,z+q*1.458,4.92,1.474,q>0?0:pi,'ATLAS   //   04','#273645','#ffd58c','flat');
   block(0,12.534,z+q*.755,24.41,.22,.227,ink);
   for(let j=-2;j<=2;j++)block(4.63*j,12.715,z+q*1.19,.74,.08,.19,0xffdb91,'unlit');
  }
  const cart=carriage(part=>{
   part(0,12.25,0,4.61,.823,2.19,paint);
   part(0,11.826,0,4.39,.165,2.023,ink);
   for(const s of [-1,1]){
    part(s*1.967,12.451,0,.707,.512,2.216,steel);
    part(s*1.573,12.085,0,.228,.274,2.211,amber,true);
    part(s*1.707,10.927,.728,.084,2.16,.089,ink);
    part(s*1.707,10.927,-.728,.084,2.16,.089,ink);
   }
   part(0,9.92,0,4.13,.302,1.98,orange);
   part(0,8.649,0,5.721,2.259,2.111,0x9c3d21);
   for(const s of [-1,1]){
    part(0,8.649,1.063*s,5.58,2.12,.058,0xe86b3c);
    for(let j=-9;j<=9;j++)part(.28*j,8.649,1.114*s,.125,1.979,.069,0xc9562f);
    for(const h of [7.591,9.681])part(0,h,s*1.119,5.741,.119,.105,0x713821);
    part(.846,8.931,1.167*s,1.657,.466,.059,cream);
    for(let j=0;j<3;j++)part(-1.91+j*.312,8.577,1.18*s,.21,.82,.087,cream,false,-.37);
   }
  });
  tick.push(t=>cart.position.set(4.28*sin(t*.221+.07),0,z));
 }

 function festival(){
  // Alternating woven pennants are one indexed mesh. The top edge follows
  // the same parabola as its cable, so cloth cannot slide off the rope.
  const tapes=[
   [[-6.06,6,4],[7.66,6.7,9]],[[7.76,6.44,2],[-6.04,5.9,-4]],
   [[8,6.1,11],[-8,6.8,15]],[[19,5.7,-21],[15,4.3,-5]],[[-20,4.2,7],[-12,7.8,18]],
   [[11,5.65,-18],[11,6,2]]
  ];
  const pos=[],uv=[],tints=[],indices=[],heading=[];
  const palette=[0xc4362c,0x0d777c,0xeeb539,0xf8e8c7,0x38669d,0xde513a];
  for(const [n,[a,b]] of tapes.entries()){
   const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),N=Math.floor(len/1.11);
   const sag=.76;
   for(let k=1;k<N;k++){
    const width=.682+.172*sin(53*k),height=.773+.224*cos(19*k+2*n);
    const c=new T.Color(palette[(n+5*k)%palette.length]);
    const start=pos.length/3;
    for(let j=0;j<=5;j++)for(let i=0;i<=2;i++){
     const u=i*.5,f=j*.2,t=k/N+(u-.5)*width/len;
     const y=a[1]+t*(b[1]-a[1])-4*t*(1-t)*sag;
     const hem=(k+n)%2?1-.365*Math.abs(u-.5):.733+.532*Math.abs(u-.5);
     pos.push(a[0]+dx*t,y-hem*height*f,a[2]+dz*t);
     heading.push(-dz/len,dx/len);
     uv.push(u,f);tints.push(c.r,c.g,c.b);
     if(i>0&&j>0){const p=start+j*3+i;indices.push(p-4,p-1,p,p-4,p,p-3);}
    }
   }
  }
  const g=new T.BufferGeometry();
  for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['dye',tints,3],['drift',heading,2]]){
   g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  }
  g.setIndex(indices);
  const time={value:0};
  const material=new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{time},
   vertexShader:`
    attribute vec3 dye;attribute vec2 drift;uniform float time;
    varying vec3 cloth;varying vec2 coord;varying float range;
    void main(){
     vec3 p=position;
     float gust=time*2.24+p.x*.521+p.z*.738-uv.y*1.92;
     float curl=sin(gust)*.26+.09*sin(gust*2.4+uv.x*3.9);
     p.xz+=drift*(curl+.14)*uv.y;
     p.y+=abs(curl)*uv.y*.127;
     coord=uv;cloth=dye*(.875+.41*curl+.105*cos(uv.x*6.28+.617*gust));
     range=distance(cameraPosition,p);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 cloth;varying vec2 coord;varying float range;
    void main(){
     float ink=abs(coord.x-.5)+abs(coord.y-.43)*1.3;
     float seam=1.-smoothstep(.016,.038,abs(coord.y-.865));
     float crest=1.-smoothstep(.017,.042,abs(ink-.204));
     vec3 c=mix(cloth,vec3(1.,.799,.45),max(seam,crest)*.89);
     gl_FragColor=vec4(mix(c,vec3(1.,.736,.415),1.-exp(-range*range*.00011)),1.);
     #include <colorspace_fragment>
    }`
  });
  root.add(new T.Mesh(g,material));
  tick.push(t=>{time.value=t;});
 }

 if(level.id==='alpine')station();
 if(level.id==='akari')metro();
 if(level.id==='port')freight();
 if(level.id==='solara')festival();
 return t=>{for(const fn of tick)fn(t);};
}
