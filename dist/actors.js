// Original game-only silhouettes. Geometry is merged by pose group to minimise draw calls.
export function modelFactory(T){
 const pi=Math.PI,v=(x,y,z)=>new T.Vector3(x,y,z);
 const steel=0x41474c,edge=0x53595b,carbon=0x26282b,black=0x17191c,canvas=0x595c4b,thread=0x817c68;
 const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0});
 const coating=new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.35});
 const crowd=new T.MeshLambertMaterial({vertexColors:true});
 for(const mat of [fabric,coating]){
  mat.customProgramCacheKey=()=>mat===fabric?'cloth':'coating';
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 texPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntexPos=position;');
   s.fragmentShader='varying vec3 texPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 local=vec2(texPos.x-texPos.z*.73,texPos.y+texPos.z*.52);
   float n=fract(sin(dot(floor(local*1520.),vec2(3.113,48.781)))*1373.);
   float worn=sin(local.x*320.)*cos(local.y*245.+sin(local.x*12.));
   diffuseColor.rgb*=.90+n*.20+.048*worn;
   diffuseColor.rgb*=.92+.12*smoothstep(-.08,.06,texPos.y);
   `+(mat===fabric?'diffuseColor.rgb*=.96+.11*sin(1650.*local.x)*sin(1920.*local.y);float dye=sin(local.x*201.+sin(local.y*111.))+sin(local.y*167.+2.*cos(local.x*103.))+sin(local.x*317.+local.y*278.);diffuseColor.rgb*=1.-.2*smoothstep(.25,.51,dye)+.095*smoothstep(1.4,1.55,-dye);':
    'diffuseColor.rgb+=.012*step(.985,n)*step(.5,fract(texPos.z*300.));'));
  };
 }
 const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,12,9),low=new T.SphereGeometry(.5,9,6),tube=new T.CylinderGeometry(.5,.5,1,20),tubeLow=new T.CylinderGeometry(.5,.5,1,8);
 const up=v(0,1,0);
 function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
 function batch(parent,mat=crowd){
  const pos=[],norm=[],rgb=[],idx=[],obj=new T.Object3D(),nm=new T.Matrix3(),q=v(0,0,0);
  function insert(g,x,y,z,w,h,d,color,rot){
   const offset=pos.length/3;
   obj.position.set(x,y,z);obj.scale.set(w,h,d);
   obj.rotation.set(0,0,0);
   if(rot?.isQuaternion)obj.quaternion.copy(rot);else if(rot)obj.rotation.set(...rot);
   obj.updateMatrix();nm.getNormalMatrix(obj.matrix);
   const a=g.attributes,c=new T.Color(color);
   for(let j=0;j<a.position.count;j++){
    q.fromBufferAttribute(a.position,j).applyMatrix4(obj.matrix);pos.push(q.x,q.y,q.z);
    q.fromBufferAttribute(a.normal,j).applyMatrix3(nm).normalize();norm.push(q.x,q.y,q.z);
    rgb.push(c.r,c.g,c.b);
    if(!g.index)idx.push(offset+j);
   }
   if(g.index)for(const i of g.index.array)idx.push(offset+i);
  }
  const box=(...a)=>insert(cube,...a),oval=(...a)=>insert(mat===crowd?low:sphere,...a);
  function link(a,b,w,d,c,soft=false){
   const start=v(...a),end=v(...b),dir=end.clone().sub(start),p=start.lerp(end,.5);
   insert(soft?(mat===crowd?low:sphere):(mat===crowd?tubeLow:tube),p.x,p.y,p.z,w,dir.length()*(soft?1.15:1),d,c,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  // Chamfered cross sections with independently shaded edges.
  function shell(x,y,z,w,h,d,r,c,rot){
   const a=w*.5,b=h*.5,e=Math.min(a,b,r);
   const outline=new T.Shape();
   outline.moveTo(-a+e,-b);outline.lineTo(a-e,-b);outline.lineTo(a,-b+e);outline.lineTo(a,b-e);outline.lineTo(a-e,b);outline.lineTo(-a+e,b);outline.lineTo(-a,b-e);outline.lineTo(-a,-b+e);outline.closePath();
   const g=new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:true,bevelSize:Math.min(.0014,r/3),bevelThickness:Math.min(.0018,d/8),bevelSegments:2});
   g.translate(0,0,-d*.5);
   insert(g,x,y,z,1,1,1,c,rot);g.dispose();
  }
  function done(){
   const g=new T.BufferGeometry();
   for(const [name,array] of [['position',pos],['normal',norm],['color',rgb]])g.setAttribute(name,new T.Float32BufferAttribute(array,3));
   g.setIndex(idx);g.computeBoundingSphere();
   const mesh=new T.Mesh(g,mat);mesh.receiveShadow=mat===crowd;mesh.castShadow=mat===crowd;parent.add(mesh);return mesh;
  }
  return {box,oval,shell,link,done};
 }
 function hands(g,short,front,grip){
  const {link,oval,shell,done}=batch(g,fabric);
  function sleeve(a,b,r){
   const A=v(...a),B=v(...b),at=t=>A.clone().lerp(B,t).toArray();
   link(a,at(.83),r,r*.92,0x495048);
   for(let i=0;i<7;i++){
    const t=.35+i*.072,s=r*(1.16-t*.17+.055*Math.sin(i*4.5));
    link(at(t-.105),at(t+.119),s,s*.95,i%2?0x495248:0x55584d,true);
   }
   link(at(.71),at(.85),r*.94,r*.89,0x393d36);
   link(at(.80),at(.925),r*.87,r*.825,carbon);
   link(at(.88),b,r*.77,r*.775,0x232528);
   for(const t of [.78,.815,.914])link(at(t),at(t+.007),r*.946,r*.90,t>.8?steel:thread);
  }
  const gZ=grip;
  sleeve([.215,-.302,.223],[.025,-.126,gZ+.032],.113);
  oval(.013,-.102,gZ,.115,.128,.147,carbon,[.2,0,.12]);
  oval(-.028,-.081,gZ+.012,.077,.069,.095,0x333634);
  for(let k=0;k<3;k++){
   const y=-.095-k*.023;
   link([-.037,y,gZ+.03],[-.042,y,gZ-.026],.032,.035,carbon);
   oval(-.037,y,gZ-.025,.046,.034,.041,steel);
  }
  link([-.041,-.069,gZ],[-.052,-.056,gZ-.048],.028,.032,0x393b39);
  oval(-.052,-.056,gZ-.048,.029,.029,.03,0x343735);
  link([-.052,-.056,gZ-.048],[-.048,-.053,gZ-.088],.026,.028,0x363936);
  oval(-.048,-.053,gZ-.088,.026,.026,.026,0x323533);
  if(short){
   sleeve([-.29,-.316,.116],[-.063,-.143,gZ-.022],.105);
   oval(-.055,-.127,gZ-.014,.098,.107,.155,carbon);
   link([-.078,-.089,gZ+.011],[-.048,-.054,gZ-.097],.039,.046,0x383a36);
   for(let i=0;i<4;i++)oval(-.074,-.119,gZ-.067+.024*i,.042,.069,.027,0x555445);
  }else{
   const z=front;
   sleeve([-.378,-.349,.134],[-.074,-.106,z+.031],.121);
   oval(-.045,-.079,z+.013,.124,.109,.154,0x272a2a,[.14,.15,.3]);
   oval(-.085,-.073,z+.009,.063,.093,.131,0x404239,[.13,.15,-.33]);
   shell(-.105,-.069,z+.012,.018,.051,.094,.006,0x31342e,[.11,.04,-.23]);
   for(let j=0;j<4;j++){
    const p=z-.058+.029*j;
    link([-.065,-.097,p],[.025,-.085,p-.012],.027,.025,0x292c2b);
    oval(.029,-.071,p-.009,.031,.055,.026,0x3b3d38);
    oval(-.105,-.064,p+.013,.018,.038,.024,0x565848);
   }
   oval(-.077,-.045,z+.024,.069,.074,.087,0x303530,[-.12,.29,.38]);
   link([-.086,-.052,z+.045],[-.074,-.016,z+.001],.047,.055,0x383d38);
   oval(-.074,-.016,z+.001,.052,.048,.054,0x515347);
   link([-.074,-.016,z+.001],[-.052,.014,z-.038],.041,.044,0x46483f);
   oval(-.052,.014,z-.038,.044,.04,.051,0x343734);
   oval(-.052,.015,z-.058,.039,.041,.061,0x292c28);
   link([-.067,.021,z-.057],[-.076,-.001,z-.02],.002,.002,0x8e8672);
   for(let k=0;k<4;k++){
    const t=z-.031+k*.026;
    oval(-.113,-.067,t,.022,.043,.023,0x272d2c,[.12,0,.14]);
    oval(-.125,-.064,t,.009,.033,.019,0x494d45,[.16,0,.14]);
    link([-.114,-.08,t],[-.122,-.048,t],.003,.004,0x666861);
   }
   for(let k=0;k<7;k++)link([-.115,-.085,z-.031+k*.012],[-.115,-.081,z-.024+k*.012],.0018,.0018,thread);
  }
  done();
 }
 function view(key){
  const g=new T.Group(),p=key==='pistol',s=key==='smg',l=key==='sniper';
  const {box,link,shell,oval,done}=batch(g,coating),accent=s?0x50575a:l?0x70735b:0x514e45;
  const tip=p?-.414:s?-.595:l?-1.04:-.813;
  const pipe=(y,z,length,r,c,x=0)=>link([x,y,z-length/2],[x,y,z+length/2],r*2,r*2,c);
  if(p){
   shell(0,-.038,-.264,.076,.061,.262,.011,carbon);
   shell(0,.014,-.275,.067,.071,.269,.012,steel);
   shell(0,.042,-.279,.046,.023,.25,.005,0x454b51);
   shell(0,-.113,-.162,.066,.14,.086,.013,black,[.25,0,0]);
   for(let i=0;i<9;i++)box(-.034,.012,-.159-i*.006,.003,.044,.003,black,[.25,0,0]);
   for(const x of [-.024,.024]){
    shell(x,.063,-.156,.018,.024,.026,.003,black);
    oval(x,.065,-.142,.008,.008,.003,0xf6eed2);
   }
   shell(0,.062,-.383,.012,.026,.019,.003,black);
   oval(0,.067,-.373,.007,.008,.003,0xffce80);
   pipe(.013,tip+.013,.032,.022,black);
   for(let j=0;j<3;j++)shell(0,-.063,-.348-j*.018,.076,.014,.01,.002,steel);
  }else if(s){
   const bronze=0x766b52,rubber=0x202426;
   shell(0,-.058,-.191,.09,.132,.267,.022,0x383f42);
   shell(0,-.12,-.116,.081,.134,.074,.013,black,[.18,0,0]);
   shell(0,-.144,-.24,.077,.188,.093,.012,rubber,[-.21,0,0]);
   shell(0,-.098,-.319,.078,.131,.103,.019,bronze,[.12,0,0]);
   shell(0,-.018,-.395,.087,.114,.199,.019,carbon);
   pipe(.014,-.267,.527,.046,0x3c4245);
   pipe(.014,-.044,.063,.049,black);
   pipe(.014,-.011,.02,.036,0x3c4042);
   pipe(.014,-.003,.013,.026,carbon);
   for(let j=0;j<4;j++)pipe(.014,-.022-j*.009,.005,.051,steel);
   for(let j=0;j<6;j++)pipe(.014,-.374-j*.019,.007,.048,black);
   pipe(.015,-.546,.098,.027,steel);
   pipe(.015,-.57,.048,.031,rubber);
   shell(0,-.022,-.178,.099,.06,.25,.014,bronze);
   for(let k=0;k<5;k++)shell(-.05,-.018,-.084-k*.015,.006,.039,.008,.002,0x403e37,[-.2,0,0]);
   shell(-.048,-.02,-.226,.008,.028,.13,.004,black);
   shell(-.065,-.015,-.196,.044,.019,.028,.004,steel);
   shell(0,.048,-.172,.052,.021,.228,.004,carbon);
   for(const z of [-.082,-.468]){
    const y=.085,r=z<-.2?.028:.022;
    shell(0,.057,z,.037,.043,.031,.004,rubber);
    for(let j=0;j<16;j++){
     const f=k=>[r*Math.sin(k*pi/8),y+r*Math.cos(k*pi/8),z];
     link(f(j),f(j+1),.009,.011,carbon);
    }
   }
   shell(0,.074,-.468,.005,.022,.009,.001,steel);
   for(let i=0;i<4;i++){
    const z=-.11-i*.042;
    link([-.047,-.064,z],[-.053,-.064,z],.012,.012,steel);
    link([-.053,-.064,z],[-.054,-.064,z],.006,.006,black);
   }
  }else{
   const front=l?-.66:-.584;
   pipe(.008,(tip+front)/2,front-tip,.019,steel);
   pipe(.008,tip+.046,.094,.0245,carbon);
   for(let i=0;i<5;i++)pipe(.008,tip+.01+i*.015,.006,.026,0x35383c);
   shell(0,-.031,.031,.084,.088,.225,.012,carbon,[.087,0,0]);
   shell(0,-.004,.006,.083,.075,.185,.023,0x323637);
   shell(0,-.011,-.174,.092,.102,.318,.014,accent);
   shell(0,.027,-.174,.096,.082,.35,.015,0x30353b);
   shell(0,-.092,-.089,.068,.141,.093,.012,carbon,[.2,0,0]);
   shell(0,-.127,-.272,.077,.177,.113,.011,s?black:0x343637,[-.15,0,0]);
   shell(0,-.206,-.285,.084,.027,.116,.005,black,[-.15,0,0]);
   for(let i=0;i<4;i++)box(-.04,-.139,-.24-i*.021,.005,.097,.01,black,[-.15,0,0]);
   const center=(front-.343)/2;
   shell(0,.012,center,.087,.098,-front-.327,.02,l?canvas:s?0x33393a:0x474640);
   for(let i=0;i<(s?6:10);i++){
    const z=-.356-(i+.14)*(-front-.342)/(s?6:10);
    shell(-.043,.024,z,.006,.014,.016,.001,black);
    box(-.044,-.001,z,.004,.007,.015,0x262929);
   }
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
    for(const z of [-.105,-.356]){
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
    oval(-.014,.173,.034,.046,.014,.003,0x497e88,[0,0,.433]);
    pipe(.148,.03,.008,.052,0x212e35);
    link([0,.18,-.25],[0,.231,-.25],.058,.058,carbon);
    link([-.035,.148,-.25],[-.085,.148,-.25],.054,.054,black);
   }else{
    const u=s?-.48:-.596;
    shell(0,.078,u,.03,.077,.039,.005,carbon);
    for(const x of [-1,1])shell(.019*x,.115,u,.009,.031,.027,.002,black,[0,0,-x*.18]);
    shell(0,.115,u,.006,.026,.012,.002,steel);
    shell(0,.088,-.105,.057,.022,.061,.006,black);
    for(const x of [-1,1])shell(x*.024,.105,-.096,.012,.039,.042,.004,0x35393a,[0,0,-x*.17]);
   }
  }
  done();hands(g,p,s?-.414:l?-.485:-.47,p?-.172:s?-.115:-.067);
  const stamp=document.createElement('canvas');stamp.width=512;stamp.height=128;
  const ink=stamp.getContext('2d');
  ink.fillStyle='#b9b8a9';ink.font='bold 62px monospace';
  ink.fillText(({pistol:'P12',ar:'AR-4',smg:'V-9',sniper:'SPECTRE'})[key],14,56);
  ink.font='28px monospace';ink.fillText('BRCH  /  0'+(p?4:s?2:l?3:1)+'     761-8',14,101);
  for(let j=0;j<23;j++)ink.fillRect(312+j*7,17,2+j%3,41);
  ink.globalCompositeOperation='destination-out';
  for(let j=0;j<757;j++)ink.fillRect(j*37%512,j*71%128,j%4+1,2);
  const map=new T.CanvasTexture(stamp);map.colorSpace=T.SRGBColorSpace;
  const decal=new T.Mesh(new T.PlaneGeometry(.089,.022),new T.MeshBasicMaterial({map,transparent:true,opacity:.64,depthWrite:false}));
  decal.rotation.y=-pi/2;
  if(p)decal.position.set(-.0348,.012,-.279);
  else if(s)decal.position.set(-.0515,-.034,-.238);
  else decal.position.set(-.0499,.03,-.103);
  g.add(decal);

  const flash=group(g,0,.008,tip-.037),glow=new T.MeshBasicMaterial({color:0xffd38b,transparent:true,opacity:.87,blending:T.AdditiveBlending,depthWrite:false});
  for(let k=0;k<9;k++){
   const o=new T.Mesh(new T.OctahedronGeometry(1),glow),a=k*pi/4;
   o.scale.set(.021,.024,k===8?.19:.084);o.rotation.set(.9*Math.sin(a),-.9*Math.cos(a),a);
   o.position.set(.048*Math.cos(a),.048*Math.sin(a),-.035);flash.add(o);
  }
  flash.visible=false;
  return {g,flash};
 }


 // The skeleton is split into a torso and two articulated legs. Invisible simplified
 // proxies are used for hit testing so decorative folds don't alter gameplay.
 const shade=document.createElement('canvas');shade.width=shade.height=64;
 const c=shade.getContext('2d'),grad=c.createRadialGradient(32,32,3,32,32,32);
 grad.addColorStop(0,'#000b');grad.addColorStop(.5,'#0005');grad.addColorStop(1,'#0000');c.fillStyle=grad;c.fillRect(0,0,64,64);
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
 const friendMark=new T.MeshBasicMaterial({color:0xa8f6fa}),dummy=new T.MeshBasicMaterial({visible:false});
 const templates=new Map();
 function operator(ally){
  const g=new T.Group(),body=group(g,0,.94,0),legs=[];
  const suit=ally?0x3e5366:0xb79265,trim=ally?0x607287:0x856c4e,pants=ally?0x344657:0x645943,vest=ally?0x293845:0x594d37,band=ally?0x5997bf:0x993b29;
  const {link,oval,box,done}=batch(body);
  oval(0,.162,0,.56,.717,.372,suit);
  oval(0,-.056,.018,.49,.329,.35,pants);
  link([0,.012,0],[0,.476,-.032],.511,.392,vest);
  box(0,.26,-.181,.41,.407,.116,vest);
  box(0,.265,.176,.392,.412,.12,vest);
  for(const k of [-1,1]){
   link([k*.164,.469,-.163],[k*.15,.448,.138],.108,.124,carbon);
   link([k*.169,.475,-.179],[k*.172,.487,.165],.093,.102,trim);
   for(let i=0;i<3;i++){
    box(k*.181,.13+i*.108,.232,.066,.04,.014,trim);
    box(k*.242,.14+i*.065,0,.043,.018,.191,carbon);
   }
  }
  for(let i=-1;i<=1;i++){
   box(i*.118,.179,-.247,.103,.186,.071,trim);
   box(i*.118,.201,-.283,.094,.054,.011,vest);
   box(i*.118,.152,-.289,.021,.121,.008,vest);
  }
  box(0,.397,-.247,.21,.072,.011,band);
  box(0,.385,.239,.31,.071,.014,band);
  box(0,.196,.257,.296,.207,.118,vest);
  for(let j=0;j<4;j++)box(0,.126+j*.042,.321,.275,.023,.014,trim);
  link([0,-.014,0],[0,.084,0],.539,.43,carbon);
  for(let i=-2;i<=2;i++)box(.096*i,.033,.207,.081,.095,.047,vest);
  // Balaclava, eye protection, communications headset and helmet.
  link([0,.421,-.046],[0,.651,-.097],.219,.216,black);
  oval(0,.695,-.086,.298,.403,.335,0x323739);
  oval(0,.641,-.174,.229,.203,.229,0x282828);
  oval(0,.793,-.073,.355,.256,.388,ally?0x384451:0x827054);
  link([0,.744,-.078],[0,.781,-.078],.36,.399,carbon);
  box(0,.794,-.265,.087,.075,.039,steel);
  for(const k of [-1,1]){
   oval(k*.147,.668,-.075,.072,.165,.124,carbon);
   link([k*.151,.674,-.096],[k*.154,.826,-.091],.037,.047,steel);
   oval(k*.069,.705,-.236,.151,.089,.084,0x10161b,[0,-k*.251,0]);
   link([k*.029,.725,-.273],[k*.092,.725,-.261],.009,.009,0x829293);
  }
  link([.149,.613,-.106],[.084,.603,-.302],.012,.014,black);
  oval(.07,.606,-.299,.062,.026,.022,black);
  for(let k of [-1,1]){
   const shoulder=[k*.246,.416,-.02],elbow=k>0?[.362,.163,-.187]:[-.252,.121,-.305],wrist=k>0?[.111,.303,-.321]:[.041,.292,-.53];
   link(shoulder,elbow,.209,.201,suit,true);oval(...shoulder,.186,.164,.174,suit);
   oval(...elbow,.155,.16,.162,vest);link(elbow,wrist,.141,.146,trim);
   const mark=shoulder.map((s,i)=>s*.56+elbow[i]*.44);
   link(mark,mark.map((s,i)=>s+(elbow[i]-shoulder[i])*.16),.213,.203,band);
   oval(...wrist,.138,.144,.158,carbon);
  }
  box(.112,.4,-.362,.094,.127,.49,carbon);box(.107,.403,-.621,.079,.083,.23,steel);
  link([.107,.411,-.706],[.107,.411,-.882],.044,.041,black);
  box(.109,.315,-.42,.069,.182,.118,black,[-.13,0,0]);
  done();
  for(let k of [-1,1]){
   const hip=group(g,.131*k,.877,0),knee=group(hip,0,-.427,-.021);
   const a=batch(hip);
   a.link([0,.04,0],[k*.036,-.395,-.03],.203,.218,pants);
   a.oval(k*.011,-.16,-.013,.242,.506,.259,pants);
   a.box(k*.112,-.208,-.008,.094,.185,.154,vest);
   a.box(k*.121,-.171,-.008,.093,.061,.164,trim);
   a.link([k*.034,-.337,-.021],[k*.035,-.39,-.025],.204,.225,carbon);
   a.done();
   const b=batch(knee);
   b.oval(k*.034,.009,-.011,.201,.235,.234,pants);
   b.oval(k*.034,.016,-.095,.153,.211,.095,carbon);
   b.link([k*.036,0,0],[k*.041,-.32,.035],.179,.175,pants);
   for(let i=0;i<3;i++)b.oval(k*.038,-.134-i*.052,.023,.186,.088,.191,pants);
   b.link([k*.043,-.213,.033],[k*.046,-.392,.024],.157,.164,carbon);
   b.oval(k*.046,-.373,-.024,.179,.159,.301,0x303033);
   b.box(k*.045,-.424,-.023,.164,.042,.279,black);
   for(let j=0;j<4;j++)b.box(k*.045,-.281-j*.019,-.061,.092,.008,.016,steel);
   b.done();legs.push({hip,knee});
  }
  const contact=new T.Mesh(new T.PlaneGeometry(1.26,.93),shadow);
  contact.rotation.x=-pi/2;contact.position.y=.014;g.add(contact);
  const marker=new T.Mesh(new T.OctahedronGeometry(.084),friendMark);marker.position.y=2.114;g.add(marker);
  return g;
 }
 function bot(id,ally,hitMeshes){
  if(!templates.has(ally))templates.set(ally,operator(ally));
  const g=templates.get(ally).clone(),[body,left,right,contact,marker]=g.children;marker.visible=ally;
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
  let phase=id*.76,speed=0;
  function tick(a,dt,t){
   g.visible=a.alive;if(!a.alive)return;
   speed=T.MathUtils.damp(speed,Math.min(1,a.move/3.5),15,dt);phase+=dt*speed*10.4;
   g.position.set(a.x,a.y||0,a.z);
   const gap=a.yaw-g.rotation.y;
   g.rotation.y+=Math.atan2(Math.sin(gap),Math.cos(gap))*(1-Math.exp(-dt*21));
   body.position.y=.935+.024*Math.abs(Math.sin(phase))*speed+Math.sin(t*2.3+id)*.004;
   body.rotation.x=-.075*speed;
   body.rotation.z=.038*speed*Math.sin(phase);
   for(let j=0;j<2;j++){
    const leg=j?right:left,p=phase+j*pi;
    leg.rotation.x=.052+speed*Math.sin(p)*.451;
    leg.children[0].rotation.x=-.1-speed*Math.max(0,Math.cos(p))*.51;
   }
   marker.rotation.y=t*2.4;
  }
  return {g,tick};
 }
 const models=new Map();
 function equip(key){if(!models.has(key))models.set(key,view(key));return models.get(key);}
 return {bot,equip};
}

