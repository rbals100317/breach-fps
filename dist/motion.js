import {WEAPONS} from './core.js';
import {BLADES,SWING_TIME} from './blades.js';

// Artist-authored first-person clips. Transforms live in camera space, not
// in the world simulation. A clip's phase is a function of the match clock.
export const poseLength={
 edge:[.34,2.65],arc:[.43,3.08],veil:[.5,3.56],
 ar:[.34,2.7],smg:[.29,2.48],swift:[.3,2.6],sniper:[.45,3.12],nival:[.415,3],
 forge:[.51,3.34],pistol:[.26,2.4],crown:[.33,2.94]
};
export function poseDuration(key,clip){
 if(clip==='draw')return poseLength[key][0];
 if(clip==='inspect')return poseLength[key][1];
 if(clip==='swing')return SWING_TIME;
 return WEAPONS[key].reload;
}
export function motionRamp(t,a=0,b=1){
 const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return x*x*(3-2*x);
}
function hump(t,a,b,c){return motionRamp(t,a,b)*(1-motionRamp(t,b,c));}
// Cubic Hermite spline, with monotone slopes: no overshooting a rest pose,
// no pause at intermediate waypoints. Reuse the output at every frame.
function poseTrack(frames){
 const end=frames.length-1,count=frames[0].length;
 const slopes=frames.map((f,j)=>f.map((v,k)=>{
  if(!j||j===end)return 0;
  const prev=frames[j-1],next=frames[j+1];
  const a=(v-prev[k])/(f[0]-prev[0]),b=(next[k]-v)/(next[0]-f[0]);
  return a*b>0?2*a*b/(a+b):0;
 }));
 return (t,out)=>{
  let i=0;
  while(i<end-1&&t>frames[i+1][0])i++;
  const a=frames[i],b=frames[i+1],d=b[0]-a[0],u=Math.max(0,Math.min(1,(t-a[0])/d));
  const h=u*u*(3-2*u),j=d*u*(1-u);
  for(let k=1;k<count;k++)out[k-1]=a[k]+h*(b[k]-a[k])+j*((1-u)*slopes[i][k]-u*slopes[i+1][k]);
  return out;
 };
}
const poseRest=[0,0,0,0,0,0,0],poseEnd=[1,0,0,0,0,0,0];
const poseLoop=(...rows)=>poseTrack([poseRest,...rows,poseEnd]);
const closeClips={
 edge:{
  draw:poseTrack([[0,.13,-.32,.046,-.46,.64,-.7],[.42,.024,-.069,-.012,-.22,.19,-.25],[.71,-.009,.018,-.015,.055,-.11,.034],poseEnd]),
  inspect:poseLoop([.105,-.034,.018,-.013,-.16,-.25,.28],[.26,-.107,.069,.039,-.34,-.74,.51],
   [.45,-.089,.075,.055,.105,-.85,.47],[.59,-.116,.088,.024,.86,-.66,.24],
   [.685,-.13,.07,.019,1.07,-.55,.19],[.83,-.081,.057,.021,.088,-.83,.56],[.945,.005,-.012,-.012,-.061,.04,-.025]),
  hits:[
   poseLoop([.105,.025,.014,.015,-.15,.07,-.22],[.32,-.158,.056,-.087,.3,-.32,.51],
     [.475,-.254,-.019,-.072,.12,-.5,1.15],[.666,-.123,-.062,-.027,-.25,-.28,.61],[.91,.007,.006,0,.03,.04,-.04]),
   poseLoop([.12,-.096,-.068,.017,-.36,.07,.55],[.33,-.207,-.03,-.092,-.18,-.4,.85],
     [.53,-.046,.093,-.069,.36,-.24,-.1],[.74,.019,.014,.011,.09,.03,-.21])]
 },
 arc:{
  draw:poseTrack([[0,-.064,-.312,-.04,.55,-.66,1.37],[.26,-.075,-.135,-.051,.41,-.51,1.07],
   [.58,.016,.018,-.024,-.22,.065,-.17],[.79,.004,-.007,.001,.012,-.024,.038],poseEnd]),
  inspect:poseLoop([.085,.018,-.015,-.023,.16,-.22,.28],[.24,-.117,.038,.05,-.4,-.59,.54],
   [.37,-.15,.047,.063,-.04,-.92,.21],[.525,-.158,.064,.073,.54,-.68,-.01],
   [.68,-.09,.046,.01,.06,-.26,.53],[.795,-.132,.055,.053,-.43,-.88,.41],
   [.91,-.023,-.017,-.021,-.13,-.05,-.13]),
  hits:[
   poseLoop([.094,.031,-.014,.007,.21,.01,.27],[.256,-.052,.07,-.052,-.44,-.33,-.24],
    [.42,-.239,.049,-.078,-.24,-.61,.53],[.58,-.182,-.06,-.084,.32,-.21,1.25],[.82,.013,-.027,.004,.18,.09,.26]),
   poseLoop([.145,-.141,-.079,.002,.51,-.15,.99],[.317,-.243,-.004,-.096,.28,-.37,1.21],
    [.485,-.116,.084,-.09,-.17,-.63,.2],[.65,.028,.033,-.022,-.27,.07,-.41],[.834,.006,-.017,0,.038,.08,.045])]
 },
 veil:{
  draw:poseTrack([[0,.158,-.29,-.025,-.98,.61,-1.22],[.25,.055,-.094,.03,-.28,.27,-.75],
   [.48,-.032,.029,-.017,.56,-.49,.37],[.68,.023,-.013,.004,-.23,.11,-.19],[.86,-.004,.003,0,.073,-.09,.029],poseEnd]),
  inspect:poseLoop([.124,-.107,.064,.055,-.36,-.69,.58],[.229,-.105,.074,.021,.52,-.93,.38],
   [.31,-.117,.027,-.032,.09,-.65,.71],[.392,-.119,.068,-.022,-.13,-.74,.71],
   [.532,-.093,-.05,-.002,-.66,-.7,.85],[.668,-.119,.068,-.022,-.13,-.74,.71],
   [.724,-.1,.032,.008,-.36,-.61,.87],[.837,-.117,.077,.044,.16,-.86,.59],[.95,.009,.002,-.016,-.089,.063,-.09]),
  hits:[
   poseLoop([.086,-.008,-.035,.013,.15,.18,.24],[.252,-.212,-.05,-.074,.5,-.51,1.04],
    [.445,-.146,.081,-.081,-.25,-.45,.58],[.615,.014,.049,-.053,-.3,.11,-.21],[.835,-.014,-.013,.014,.12,-.075,.149]),
   poseLoop([.12,.012,.039,.017,-.512,-.13,-.332],[.368,-.236,.032,-.068,.39,-.53,.87],
    [.513,-.194,-.049,-.062,.31,-.54,1.14],[.718,-.044,-.049,.008,-.37,.05,.37],[.875,.008,.009,0,.095,.02,-.119])]
 }
};

// End effectors are separate from the camera anchor. Keeping this calculation
// here also lets the collection preview sample the exact same timeline.
export function createCloseMotion(T){
 const a=new Float64Array(6),b=new Float64Array(6),d=new Float64Array(6);
 const goal=new T.Vector3(),center=new T.Vector3(),spinQ=new T.Quaternion(),euler=new T.Euler();
 const passive={flight:0,flex:0,accent:0,trail:0,turn:0};
 return function place(root,art,key,t,draw,inspect,bob,swayX,swayY,age,opts={}){
  const {sin,cos,PI}=Math,clip=closeClips[key],moon=key==='arc',iris=key==='veil';
  const focus=opts.focus??(t/poseLength[key][1])%1;
  const phase=Math.min(1,Math.max(0,age/SWING_TIME));
  const run=opts.run||0,jump=opts.jump||0,step=opts.step??t*6.4;
  clip.draw(1-draw,d);clip.inspect(focus,a);
  clip.hits[opts.alternate?1:0](phase,b);
  const f=inspect*(1-hump(phase,0,.135,.85))*(1-draw);
  const flying=iris?hump(focus,.392,.532,.668)*f:0;
  const travel=(1-f*.83)*(1-draw)*(1-.87*hump(phase,0,.36,1));
  const breath=.0019*sin(t*2.4)+.0008*sin(t*1.36);
  const move=bob*travel;
  root.position.set(
   (moon?.18:.183)+d[0]+a[0]*f+b[0]+swayX+.011*sin(step)*move+run*.012*travel,
   -(moon?.115:.124)+d[1]+a[1]*f+b[1]+swayY+breath+.008*cos(step*2)*move+(-.031*run+jump*.037)*travel,
   (moon?-.475:-.428)+d[2]+a[2]*f+b[2]+.009*cos(step)*move-.02*run*travel);
  root.rotation.set(
   .13+.024*sin(t*3)+d[3]+a[3]*f+b[3]+.055*move*sin(step)+jump*.31*travel,
   (moon?.63:.76)+d[4]+a[4]*f+b[4]+.044*move*cos(step)+.21*run*travel,
   (moon?2.76:2.4)+d[5]+a[5]*f+b[5]-.055*move*sin(step)+(.29*run-.12*jump)*travel,'ZXY');
  art.position.set(0,0,0);
  art.rotation.set(moon?PI:0,0,0);
  // IRIS performs a stylised suspended display, spinning about its visual
  // centre. Use an absolute quaternion, avoiding a snap at the loop seam.
  const u=Math.max(0,Math.min(1,(focus-.392)/.276));
  if(flying>0){
   const fade=motionRamp(u,0,.125)*(1-motionRamp(u,.875,1))*f;
   const lift=4*u*(1-u);
   center.set(.074,0,0).applyQuaternion(root.quaternion).add(root.position);
   goal.set(-.01+.023*sin(2*PI*u),-.051+.107*lift,-.46-.092*lift);
   center.lerp(goal,fade);
   spinQ.setFromEuler(euler.set(.38*sin(u*PI*2),.37*sin(u*PI),PI-.03+4*PI*motionRamp(u),'ZXY'));
   spinQ.slerp(root.quaternion,1-fade);
   goal.set(.074,0,0).applyQuaternion(spinQ);
   art.quaternion.copy(root.quaternion).invert();
   art.position.copy(center).sub(goal).sub(root.position).applyQuaternion(art.quaternion);
   art.quaternion.multiply(spinQ);
  }
  passive.flex=flying;
  passive.accent=hump(focus,.11,.44,.86)*f;
  passive.flight=flying;
  passive.turn=hump(phase,0,.24,.9);
  passive.trail=Math.max(hump(phase,.075,.33,.68),flying*.74);
  return passive;
 };
}

// A short camera-space ribbon follows the actual moving mesh. It shrinks
// with elapsed time, even when the framerate changes mid animation.
export function createRibbon(T,scene){
 const n=28,geom=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(n*6),3);
 const colors=new T.BufferAttribute(new Float32Array(n*8),4),indices=[];
 for(let j=1;j<n;j++){const a=j*2;indices.push(a-2,a-1,a,a,a-1,a+1);}
 geom.setAttribute('position',positions);geom.setAttribute('color',colors);geom.setIndex(indices);
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,
  depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true});
 const ribbon=new T.Mesh(geom,mat);ribbon.visible=false;ribbon.frustumCulled=false;
 scene.add(ribbon);
 const first=new T.Vector3(),second=new T.Vector3(),matrix=new T.Matrix4(),last=new T.Vector3();
 const times=new Float64Array(n),strength=new Float32Array(n);
 let used=0,previous;
 function reset(){used=0;ribbon.visible=false;}
 function update(key,root,art,now,gain){
  const age=.12;
  if(!root.visible||previous!==key||now-times[0]>age||now<times[0])reset();
  previous=key;
  if(!gain&&!used)return;
  root.updateMatrix();art.updateMatrix();matrix.multiplyMatrices(root.matrix,art.matrix);
  const arc=key==='arc';
  first.set(arc?.161:.247,arc?.103:.002,0).applyMatrix4(matrix);
  second.set(arc?.171:.139,arc?.046:0,0).applyMatrix4(matrix);
  if(used&&first.distanceTo(last)>.385)reset();
  if(!used||now>times[0]+.003){
   positions.array.copyWithin(6,0,6*(n-1));times.copyWithin(1,0,n-1);strength.copyWithin(1,0,n-1);
   used=Math.min(used+1,n);
  }
  times[0]=now;strength[0]=gain;
  positions.setXYZ(0,first.x,first.y,first.z);positions.setXYZ(1,second.x,second.y,second.z);
  last.copy(first);
  while(used&&now-times[used-1]>=age)used--;
  let visible=false;
  for(let j=0;j<used;j++){
   const alpha=strength[j]*(1-(now-times[j])/age)**2;
   colors.setXYZW(j*2,1,1,1,.46*alpha);colors.setXYZW(j*2+1,.88,.9,1,0);
   if(alpha>.015)visible=true;
  }
  if(!visible){reset();return;}
  positions.needsUpdate=colors.needsUpdate=true;
  ribbon.visible=used>=2;geom.setDrawRange(0,Math.max(0,(used-1)*6));
  mat.color.set(BLADES[key].color);
 }
 return {reset,update};
}

// Broad pose, weight transfer, accent and settle. The visible movement and
// its sound cues use the same normalised phase as the existing reload timer.
const reloadTracks={
 standard:poseLoop([.14,.041,.068,-.013,.129,.53,-.42],[.3,.016,.104,-.022,.143,.69,-.59],
  [.43,.031,.084,.009,.106,.63,-.48],[.596,.023,.102,-.02,.179,.68,-.415],
  [.684,.009,.138,-.042,.206,.696,-.46],[.739,.019,.092,-.01,.142,.58,-.389],
  [.837,-.001,.072,-.037,.236,.324,-.096],[.955,-.009,-.014,0,-.047,-.004,.044]),
 compact:poseLoop([.135,.024,.065,-.022,.148,.32,-.39],[.285,-.005,.083,.012,.195,.592,-.67],
  [.483,.028,.071,.006,.136,.654,-.41],[.676,.012,.105,-.041,.259,.51,-.51],
  [.746,.037,.067,.007,.18,.413,-.32],[.9,-.008,-.011,-.022,-.041,.022,.039]),
 long:poseLoop([.17,.038,.106,-.049,.084,.478,-.39],[.31,.048,.132,-.034,.128,.521,-.513],
  [.49,.027,.103,-.015,.084,.477,-.39],[.605,.022,.114,-.043,.106,.55,-.463],
  [.681,.011,.155,-.065,.134,.565,-.51],[.755,.024,.111,-.047,.085,.524,-.485],
  [.844,.003,.104,-.077,.049,.4,-.17],[.942,-.013,-.007,.011,-.037,.081,.015]),
 heavy:poseLoop([.12,-.006,.066,-.041,.053,.477,-.241],[.26,.034,.129,-.077,.172,.664,-.455],
  [.363,.034,.094,-.04,.147,.59,-.54],[.53,.051,.112,-.036,.161,.64,-.378],
  [.646,.041,.148,-.031,.136,.756,-.396],[.679,.032,.167,-.057,.162,.74,-.46],
  [.729,.044,.116,-.049,.132,.678,-.38],[.81,.046,.118,-.033,.094,.711,-.219],
  [.9,.019,.046,-.004,.002,.277,.038],[.961,-.003,-.013,.007,-.027,-.008,.005]),
 small:poseLoop([.122,.018,.066,.007,.212,.42,-.34],[.296,-.027,.081,-.019,.343,.583,-.63],
  [.475,-.017,.073,.012,.255,.499,-.379],[.665,-.022,.127,-.038,.31,.551,-.49],
  [.757,-.014,.068,.004,.225,.396,-.297],[.903,-.005,-.009,-.003,-.057,.026,.048]),
 wheel:poseLoop([.133,-.014,.022,-.046,.125,.56,-.455],[.29,.022,.077,-.043,.17,.858,-.838],
  [.455,.053,.086,.031,.131,.937,-1.09],[.556,.037,.079,.025,.105,.882,-.954],
  [.673,.042,.083,-.018,.213,.847,-.891],[.78,.025,.057,-.01,.058,.615,-.62],
  [.88,.003,.049,-.057,.287,.184,.082],[.962,.004,-.009,.012,-.04,-.018,-.031])
};
const gunProfiles={
 ar:['standard',1,.98],smg:['compact',.98,1.02],swift:['compact',1.18,.89],
 sniper:['long',1,1],nival:['long',1.07,.88],forge:['heavy',1,1],
 pistol:['small',1,1],crown:['wheel',1,1]
};
const gunFocus=poseLoop([.086,.22,.12,-.08,-.13,.23,.07],[.238,.86,.89,.83,.14,.86,.06],
 [.385,1,1,1,.167,1,.02],[.543,.93,.761,.67,.071,.91,-.46],[.684,.68,.88,1.16,.201,.746,.407],
 [.781,.91,1,.93,.131,.95,.205],[.933,.082,.04,.015,-.041,.11,-.055]);
const gunArrival=poseTrack([[0,.06,-.326,.01,-.7,.31,-.66],[.42,.036,-.056,-.026,-.12,.18,-.36],
 [.715,-.009,.017,-.014,.062,-.02,.056],poseEnd]);
const gunRows=Array.from({length:3},()=>new Float64Array(6));
export function placeGun(model,frame){
 const {g,key,aim,poseHands}=model,w=WEAPONS[key];
 const {time=0,look=0,focus=0,draw=0,refill=0,zoom=0,run=0,bob=0,step=time*6.4,
  jump=0,swayX=0,swayY=0,recoil=0}=frame;
 const [profile,rise,weight]=gunProfiles[key];
 const d=gunArrival(1-draw,gunRows[0]),r=reloadTracks[profile](refill,gunRows[1]);
 const i=gunFocus(focus,gunRows[2]);
 const short=w.side,long=w.scope,compact=profile==='compact',heavy=profile==='heavy',wheel=profile==='wheel';
 const f=look*(1-draw)*(1-zoom)*(1-motionRamp(refill,0,.145));
 const stride=(1-f*.79)*(1-.78*zoom)*(1-.62*hump(refill,0,.33,1));
 const walk=bob*stride,sprint=run*stride;
 const x=(short?.152:long?.216:compact?.174:heavy?.218:.196)*(1-zoom);
 const y=(long?-.254:short?-.159:compact?-.204:heavy?-.243:-.211)*(1-zoom)-aim*zoom;
 const z=short?-.322:long?-.426:compact?-.378:heavy?-.449:-.399;
 const settle=hump(refill,.636,.686,.735);
 g.position.set(
  x+d[0]+r[0]+f*i[0]*(short?.126:long?.062:.056)+swayX+.01*Math.sin(step)*walk-.013*sprint,
  y+d[1]+r[1]*rise+f*i[1]*(short?.096:long?.127:.123)+swayY+.002*Math.sin(time*2.4)+
   .007*Math.cos(step*2)*walk-.026*sprint+.031*jump*stride,
  z+d[2]+r[2]+.038*zoom+.034*recoil-f*i[2]*(short?.012:long?.166:.106)+.008*Math.cos(step)*walk-.018*sprint);
 g.rotation.set(.032*(1-zoom)+recoil*.062+d[3]+r[3]+f*i[3]+.2*jump*stride+.013*Math.cos(step*2)*walk,
  .112*(1-zoom)+d[4]+r[4]*weight+f*i[4]*(short?1.14:long?.94:.975)+.018*Math.sin(step)*walk+.281*sprint,
  -.082*(1-zoom)+d[5]*weight+r[5]+f*i[5]*(wheel?1.53:heavy?.72:1)+.028*Math.sin(step)*walk+.01*recoil-.16*sprint);
 const arrive=motionRamp(refill,.042,.202),leave=motionRamp(refill,.76,.93);
 const weightShift=arrive*(1-leave);
 const offscreen=motionRamp(refill,.234,.42)*(1-motionRamp(refill,.468,.68));
 const loosen=hump(refill,.025,.11,.21)+hump(refill,.747,.837,.952);
 const turn=hump(refill,.025,.205,.42)-hump(refill,.445,.675,.91);
 poseHands(weightShift,offscreen,loosen,turn,f*i[4],settle+walk*.27+f*.27);

}

// The gallery has a much wider aspect ratio than the match. Frame the arc
// of each whole clip, not just the first pose. Keep the camera steady.
export function frameMonitor(camera,key,action,aspect){
 const close=!!BLADES[key],focus=action==='inspect',crescent=key==='arc';
 const elevated=key==='veil'&&focus;
 const fov=!close?55:elevated?56:focus?42:crescent?50:46;
 const y=!close?-.049:elevated?-.01:focus?(crescent?-.045:-.074):crescent?-.083:-.102;
 camera.aspect=aspect;
 camera.fov=Math.max(fov,2*Math.atan((close?.76:.86)/aspect)*180/Math.PI);
 camera.position.set(close?.043:.034,y,.029);
 camera.updateProjectionMatrix();
 camera.updateMatrixWorld();
}
