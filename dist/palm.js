// Two camera-space glove patterns share the same joints, pivot names and
// timing. Dimensions come from the seven display meshes, in model space.
const glovePatterns={
 ar:     [.030,-.032,.039,.020],
 nival:  [.031,-.036,.029,.018],
 sniper: [.032,-.032,.033,.021],
 swift:  [.035,-.066,.014,.012],
 forge:  [.042,-.058,.021,.020]
};
export function supportGlove(T,parent,key,front,grip,tools){
 const {group,batch,fabric,digitSection,leather,slate,welt,stitch,ochre}=tools;
 const short=!glovePatterns[key],ink=0x111b25,trim=0x697983;
 const [width,floor,shift,raise]=glovePatterns[key]||[.036,0,0,0];
 const palm=group(parent),skin=batch(palm,fabric),fingers=[];
 palm.name='Support';
 const home=short?new T.Vector3(-.051,-.129,grip-.016):new T.Vector3(-width-.013,floor-.012,front+shift+.021);
 const offset=short?new T.Vector3(-.013,-.032,.056):new T.Vector3(-.021,-.042,.066);

 // Taper the heel into the wrist with an oblique seam. The inner surface is
 // shallow, while the outer layer carries the padding, gussets and stitching.
 if(short){
  skin.contour([
   [-.063,-.003,.009,.026,.048,.61],[-.055,-.004,.003,.035,.079,.84],
   [-.043,-.006,.001,.041,.099],[-.024,-.006,.004,.044,.121],
   [.001,-.007,.002,.041,.119],[.017,-.005,-.004,.034,.108],
   [.029,-.004,-.004,.024,.092],[.034,-.002,-.002,.016,.068,.8]
  ],leather,16,.78);
 }else{
  skin.contour([
   [-.054,.009,.031,.049,.055,.64],[-.046,.009,.016,.062,.091,.79],
   [-.036,.009,.004,.074,.112],[-.021,.009,.001,.075,.12],
   [-.01,.006,0,.072,.119],[.002,-.005,.003,.047,.115],
   [.015,-.006,.009,.034,.092],[.023,-.004,.016,.023,.076],
   [.029,-.003,.03,.016,.047,.8]
  ],leather,18,.76);
 }
 skin.sweep([-.01,-.014,.019],offset.toArray(),[
  [-.43,.041,.046],[0,.047,.058],[.44,.059,.064],[1,.064,.065],[1.42,.048,.05,.72]
 ],leather,14);
 const outer=short?-.027:-.029;
 skin.sweep([outer,-.018,-.038],[outer-.003,-.011,.043],[
  [-.08,.006,.025,.62],[.07,.012,.039],[.31,.014,.054],[.76,.013,.048],[1,.01,.038],[1.13,.008,.026,.7]
 ],slate,12,.67);
 const patch=outer-.008;
 skin.sweep([patch,-.012,-.028],[patch-.003,-.01,.034],[
  [-.08,.003,.021,.69],[.07,.006,.037],[.69,.007,.036],[.94,.006,.027],[1.11,.003,.017,.7]
 ],ink,12,.58);
 for(let j=0;j<3;j++){
  const z=.004+j*.009;
  skin.box(patch-.0045,-.008,z,.002,.019,.004,j===2?trim:ochre,[.37,0,0]);
 }
 for(let j=0;j<9;j++){
  const z=-.024+j*.007;
  skin.box(patch-.001-.0003*j,-.032+j*.0007,z,.002,.0015,.0038,stitch,[-.12,0,0]);
 }
 // A curved reinforced strip and segmented ribs sewn into the back.
 skin.drape(12,7,(u,t)=>{
  const a=2*u-1,b=2*t-1;
  return [patch-.004-.006*(1-a*a)-.0035*(1-b*b),-.014+.017*b,-.031+.068*u+.0035*b,.82+.18*Math.cos(a*4)];
 },slate);
 for(let j=0;j<4;j++){
  const z=-.027+j*.016,x=patch-.011-.002*Math.sin(j);
  skin.sweep([x,-.027,z],[x-.001,.003,z+.003],[[0,.003,.008,.56],[.19,.007,.013],[.81,.008,.013,1.12],[1,.003,.009,.8]],ink,8,.64);
  skin.box(x-.0039,-.009,z+.002,.0017,.015,.0038,j===2?ochre:trim,[.27,0,0]);
 }
 for(let j=0;j<8;j++)skin.box(patch-.008,.005,-.026+j*.008,.002,.0014,.004,stitch);
 // An arched row of four pads moves with the palm. The finger sections
 // can still flex beneath them without opening a seam at the root.
 for(let j=0;j<4;j++){
  const size=[.952,1,.966,.844][j],w=.0236*size;
  const z=short?[-.046,-.051,-.049,-.043][j]:[-.04,-.014,.011,.034][j];
  const y=short?[.016,-.006,-.029,-.049][j]:[-.009,-.013,-.015,-.014][j];
  const x=short?-.004:.009;
  const a=short?[-.023,y,z-.004]:[-.018,y-.018,z];
  const b=short?[-.025,y,z+.032]:[-.022,y+.012,z+.003];
  skin.sweep(a,b,[[-.28,w*.41,.014,.68],[-.07,w,.023],[.4,w*1.03,.027],[.84,w*.95,.024],[1.16,w*.65,.012]],leather,10);
  const finger=group(palm,x,y,z),base=batch(finger,fabric);
  const len=(short?.035:width+.015)*size;
  const joint=short?[len,0,-.012]:[len,-.005,0];
  const tip=group(finger,...joint),cap=batch(tip,fabric);
  finger.name='Support knuckle '+j;tip.name='Support tip '+j;
  digitSection(base,[0,0,0],joint,w,slate);
  base.box(len*.47,short?0:-.012,short?-.016:0,len*.44,short?w*.68:.004,short?.004:w*.73,leather,[0,short?.32:0,short?0:-.08]);
  base.done();
  const mid=short?[.024*size,0,.008]:[width*.76*size,.011,0];
  const end=short?[.034*size,0,.029]:[mid[0]+.003,(.042+raise*.52)*size,.001];
  digitSection(cap,[0,0,0],mid,w*.97,slate);
  digitSection(cap,mid,end,w*.94,leather,true);
  cap.sweep(mid,end,[[-.25,w*.55,w*.45],[0,w*.86,w*.82],[.27,w*.97,w*.9],[.36,w*.87,w*.82]],welt,8);
  cap.done();fingers.push({finger,tip});
 }
 skin.done().name='Support panel';
 const thumb=group(palm,-.004,short?.004:.006,.035),base=batch(thumb,fabric);
 const joint=short?[.003,.033,-.03]:[-.003,.036,-.019];
 const finish=short?[.004,.004,-.048]:[.007,raise+.007,-.052];
 const end=group(thumb,...joint),cap=batch(end,fabric);
 thumb.name='Support thumb';end.name='Support thumb tip';
 base.sweep([-.003,-.016,.018],joint,[
  [-.24,.025,.039,.74],[.12,.045,.049],[.34,.046,.046],[.63,.041,.039],
  [.88,.036,.038,.91],[1.09,.032,.028],[1.2,.014,.016,.71]
 ],slate,14,.82);
 base.sweep([-.018,-.001,.009],[-.014,joint[1],joint[2]],[
  [-.12,.011,.014],[.18,.015,.025],[.75,.012,.022],[1.08,.009,.013]
 ],leather,10);
 base.done();
 digitSection(cap,[0,0,0],finish,.032,leather,true);
 cap.sweep([-.005,.014,-.003],[finish[0]-.006,finish[1]+.014,finish[2]+.008],
  [[0,.009,.003],[.16,.021,.008],[.72,.019,.008],[1,.012,.004]],slate,10,.68);
 for(let j=0;j<3;j++)cap.box(-.014,.003+raise*(.08+j*.09),-.007-.004*j,.003,.013,.002,j===0?trim:welt,[short?.14:.39,-.07,0]);
 cap.done();
 return {home,palm,offset,fingers,thumb,end};
}
