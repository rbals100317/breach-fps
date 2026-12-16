// A single right-hand bind pose. +X points towards the index finger,
// -Y runs from wrist to knuckles and +Z is the back of the glove.
// Only the outer view rig reflects for H. Keep joint transforms right-handed.
export function rightGloves(T,{batch,group,fabric,digitSection,leather,slate,welt,stitch,ochre}){
 const ink=0x151e26,edge=0x616f72,lining=0x303b43;
 const templates=[];
 // All poses share these three pieces of cloth. Scale the mesh itself,
 // never the joint, so curled fingertips don't inherit a distorted frame.
 function segment(node,k,length,width){
  if(!templates[k]){
   const tmp=new T.Group(),b=batch(tmp,fabric),l=[.041,.027,.023][k];
   digitSection(b,[0,0,0],[0,-l,0],.024,k===2?leather:slate,k===2);
   // Raised, curved panels and ribbing on the dorsal side only.
   b.sweep([0,-l*.83,.008],[0,-l*.12,.009],
    [[0,.009,.004,.64],[.09,.016,.007],[.24,.017,.007],[.82,.017,.007],
     [.95,.014,.006],[1,.008,.004,.75]],k===2?lining:leather,10,.76);
   if(k<2){
    for(let i=0;i<3;i++){
     const t=.33+i*.145;
     b.oval(0,-l*t,.0124-.001*t,.014,.0027,.0019,i===0?edge:welt);
    }
   }
   b.oval(0,-.64*l,-.0088,.016,l*.61,.006,lining);
   templates[k]=b.done().geometry;
  }
  const m=new T.Mesh(templates[k],fabric);
  m.scale.set(width/.024,length/[.041,.027,.023][k],width/.024);
  node.add(m);
 }
 function make(parent,style,key,origin){
  const close=style==='close',near=style==='near',item=style==='item';
  const broad=near&&(key==='pistol'||key==='crown');
  const hand=group(parent);hand.name='Right glove';
  if(!close)hand.quaternion.set(.5,.5,.5,.5);
  if(near)hand.position.set(0,-.121,origin+(key==='crown'?.019:broad?.009:.006));
  if(item)hand.position.set(0,-.015,0);
  const span=item?.009:broad?.012:near?.006:0;
  const z=item?.074:near?((broad||key==='forge')?.042:.039):.033;
  const pad=batch(hand,fabric);
  // Cupped palm. Keep the inside of the glove hollow around the prop.
  pad.contour([
   [-.032-span,-.004,z-.001,.058,.018,.62],[-.025-span,-.004,z,.086,.030,.87],
   [-.016-span,-.004,z,.099,.037,1,.016],[-.003,-.004,z+.001,.104,.040],
   [.015,-.004,z+.002,.101,.043,1,.012],[.028+span,-.005,z+.001,.098,.045],
   [.039+span,-.008,z-.003,.096,.050],[.052+span,-.012,z-.010,.089,.060,.96],
   [.066+span,-.016,z-.013,.076,.054,.87],[.078+span,-.017,z-.014,.065,.040,.75],
   [.084+span,-.017,z-.012,.047,.025,.63]],leather,20,.76);
  pad.sweep([-.031,.057+span,z-.021],[-.034,-.005,z-.011],
   [[-.1,.016,.017],[.12,.035,.035],[.48,.037,.033],[.83,.031,.023],[1,.016,.014]],lining,12);
  // Web and heel blend into the moving thumb, including its open pose.
  const webY=item?.052:near?.049+span:.039;
  pad.sweep([.003,.057+span,z-.015],[.029,webY,z-.008],
   [[-.4,.030,.023,.7],[-.08,.047,.045],[.39,.049,.054],[.8,.042,.043],[1.26,.023,.028,.77]],slate,14);
  pad.sweep([.002,.048+span,z-.008],[.031,.011,z-.002],
   [[-.14,.024,.032],[.19,.042,.043],[.58,.034,.038],[1,.025,.026]],leather,12);
  // Stitched leather inset, a pair of narrow thread chevrons, and soft
  // knuckle caps. The knuckles arc towards the shorter outer fingers.
  pad.contour([[-.003,-.005,z+.017,.081,.008,.62],[.005,-.006,z+.019,.088,.011],
   [.021,-.008,z+.020,.083,.012],[.036,-.013,z+.019,.068,.011],
   [.045,-.016,z+.014,.052,.010,.72]],lining,16,.61);
  pad.contour([[.004,-.007,z+.022,.052,.006,.7],[.01,-.007,z+.023,.067,.008],
   [.023,-.008,z+.024,.060,.009],[.036,-.013,z+.021,.046,.008,.93]],leather,14,.54);
  for(let k=0;k<2;k++){
   const y=.012+.008*k,x=-.008-.002*k;
   pad.link([x-.014,y+.005,z+.028],[x,y-.002,z+.0285],.0028,.0028,k?ochre:edge);
   pad.link([x,y-.002,z+.0285],[x+.014,y+.005,z+.028],.0028,.0028,k?ochre:edge);
  }
  for(let k=0;k<6;k++){
   const y=.006+k*.0049;
   pad.oval(-.043+.00052*k,y,z+.0228,.0015,.003,.0017,stitch);
   pad.oval(.030-.0017*k,y,z+.0227,.0016,.003,.0018,stitch,[0,0,.34]);
  }
  const fingers=[];
  for(let j=0;j<4;j++){
   const x=[.0315,.0065,-.018,-.0405][j],y=[-.015,-.019,-.016,-.009][j]-span;
   const fz=z-[.001,0,.001,.004][j];
   const size=[.98,1,.958,.845][j],width=[.0245,.025,.0236,.021][j];
   const length=near?[.046,.031,.028]:item?[.043,.029,.023]:[.041,.027,.023];
   const len=length.map(n=>n*(near?.41+.59*size:size));
   const finger=group(hand,x,y,fz),tip=group(finger,0,-len[0],0),end=group(tip,0,-len[1],0);
   finger.name=close?'Finger '+j:item?'Item finger '+j:j?'Near finger '+(j-1):'Near knuckle';
   tip.name=close?'Right fingertip '+j:near&&!j?'Near fingertip':style+' middle '+j;
   end.name='Right distal '+j;
   finger.rotation.order='ZXY';
   segment(finger,0,len[0],width);segment(tip,1,len[1],width*.945);segment(end,2,len[2],width*.887);
   const armorY=y+.003;
   pad.sweep([x,armorY-.015,fz+.011],[x-.002,armorY+.016,fz+.015],
    [[-.08,width*.42,.008,.72],[.05,width*.85,.021],[.34,width,.027],
     [.62,width*.97,.026],[.89,width*.84,.019],[1.07,width*.60,.008,.76]],ink,12,.76);
   const w=width*.76,h=.009;
   pad.contour([[-.011,-.002,.001,w*.61,h*.52,.64],[-.008,-.001,.002,w*.94,h*.86,.85],
     [-.003,0,.003,w,h],[.004,0,.003,w*.91,h],[.011,-.001,0,w*.68,h*.76],
     [.014,-.001,-.002,w*.49,h*.44,.62]].map(([u,v,t,b,d,shade])=>
      [armorY+u,x+v-.001,fz+.022+t,b,d,shade]),slate,12,.64);
   for(const side of [-1,1]){
    const px=x-.001+side*width*.169;
    pad.link([px,armorY-.005,fz+.0288],[px-.001,armorY+.006,fz+.029],.0016,.0016,welt);
   }
   // Each knuckle catches a narrow rim light when the hand turns.
   pad.drape(6,5,(u,t)=>{
    const a=u*2-1;
    return [x-.001+a*width*.314,armorY-.008+.015*t,
      fz+.0287-.003*a*a+.001*Math.sin(t*3.14),.88+.11*Math.cos(7*t)];
   },slate);
   for(let i=0;i<3;i++)pad.box(x-.001,armorY-.005+i*.0047,fz+.0301,width*.464,.0016,.0015,i===2&&j===0?ochre:welt,[0,0,.063]);
   fingers.push({finger,tip,end});
  }
  pad.done().name='Dorsal panel';
  const thumb=group(hand,.020,webY,z-.007),a=batch(thumb,fabric);
  const knuckle=item?[.017,.015,-.043]:near?[.016,.002,-.049]:[.014,.004,-.04];
  const finish=item?[.002,-.016,-.044]:near?[.004,-.052,-.023]:[.001,-.034,-.014];
  const distal=group(thumb,...knuckle),b=batch(distal,fabric);
  thumb.name=close?'Thumb':near?'Near thumb':'Item thumb';distal.name='Thumb tip';
  digitSection(a,[0,0,0],knuckle,.038,slate);
  a.sweep([.012,.001,.002],[knuckle[0]+.013,knuckle[1],knuckle[2]],
   [[0,.008,.012,.73],[.2,.014,.023],[.8,.014,.023],[1,.01,.015]],leather,12);
  for(let j=0;j<3;j++){
   const t=.33+.14*j;
   a.oval(.018+knuckle[0]*t,knuckle[1]*t,knuckle[2]*t,.006,.019,.0024,j===1?ochre:welt,[.12,-.3,.08]);
  }
  a.done();
  digitSection(b,[0,0,0],finish,.032,leather,true);
  b.oval(.012+finish[0]*.49,finish[1]*.5,finish[2]*.5,.009,.027,.020,slate,[item?1.24:.36,-.19,.08]);
  b.sweep([.004,0,-.012],[.004,finish[1]*.78,finish[2]*.78-.012],
    [[0,.006,.006,.68],[.21,.016,.009],[.82,.019,.008],[1,.011,.005,.71]],lining);
  b.done();
  const wrist=new T.Vector3(),pivot=new T.Vector3(-.018,.069+span,z-.015);
  function anchor(){return wrist.copy(pivot).applyQuaternion(hand.quaternion).add(hand.position);}
  anchor();
  return {hand,fingers,thumb,distal,wrist,anchor};
 }
 return make;
}
