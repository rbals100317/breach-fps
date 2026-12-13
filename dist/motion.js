import {animatePulse} from './flair.js';
import {walkDuration,applyInertia} from './hands.js';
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
 if(clip==='fire')return 1.7;
 if(clip==='walk')return walkDuration;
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
  draw:poseTrack([[0,.071,-.356,-.044,-.84,.43,-.92],[.31,.045,-.101,-.04,-.46,.09,-.6],
   [.61,-.031,.025,-.012,.18,-.23,.19],[.8,.004,-.009,.006,-.082,.041,-.03],poseEnd]),
  inspect:poseLoop([.061,.019,-.017,-.024,-.09,.07,-.18],[.17,-.092,.066,.024,-.44,-.7,.62],
   [.268,-.105,.083,.055,-.27,-.82,.55],[.4,-.101,.088,.063,-.16,-.84,.52],
   [.477,-.072,.107,.031,.31,-.62,.31],[.579,-.121,.088,.014,1.26,-.63,.07],
   [.711,-.132,.071,.009,1.09,-.71,.16],[.816,-.07,.055,.039,.01,-.69,.59],
   [.922,.013,-.017,-.012,-.16,.05,-.12]),
  hits:[
   poseLoop([.135,.039,.02,.01,-.32,.11,-.43],[.227,-.026,.084,-.036,.11,-.16,-.15],
    [.368,-.244,.021,-.098,.38,-.62,1.09],[.479,-.292,-.021,-.056,.03,-.38,1.42],
    [.665,-.181,-.061,-.015,-.31,-.23,1.03],[.912,.01,.005,.002,.071,.01,-.07]),
   poseLoop([.128,-.07,-.025,-.01,-.34,-.04,.67],[.219,-.24,-.054,-.04,-.19,-.34,1.22],
    [.34,-.176,.045,-.103,.24,-.66,.53],[.474,.039,.088,-.047,.39,-.14,-.44],
    [.578,.062,.047,-.015,.15,.05,-.52],[.86,-.008,-.011,.006,-.097,-.036,.059])]
 },
 arc:{
  draw:poseTrack([[0,-.17,-.29,-.056,.26,-.41,1.65],[.237,-.139,-.118,-.084,.47,-.52,1.3],
   [.47,-.068,.017,-.058,.23,-.55,.65],[.638,.022,.02,-.012,-.29,.13,-.41],
   [.852,-.008,-.009,.005,.04,-.06,.094],poseEnd]),
  inspect:poseLoop([.063,.021,-.016,-.013,.22,-.03,-.13],[.176,-.079,.062,.029,-.45,-.65,.62],
   [.277,-.146,.067,.059,-.14,-.93,.28],[.344,-.137,.052,.045,.06,-.85,.35],
   [.404,-.064,.029,-.062,.18,-.57,.23],[.506,-.123,.049,-.09,-.09,-.63,.42],
   [.605,-.103,.034,-.06,.07,-.63,.31],[.688,-.148,.074,.039,.37,-.57,.054],
   [.8,-.122,.071,.051,.3,-.79,.17],[.921,.012,-.022,-.025,-.11,.09,-.2]),
  hits:[
   poseLoop([.105,.045,-.042,.01,.36,.04,.51],[.237,-.032,.054,-.071,-.55,-.3,-.28],
    [.355,-.197,.089,-.061,-.44,-.65,.28],[.47,-.266,-.024,-.066,.14,-.47,1.04],
    [.6,-.145,-.042,-.035,.47,-.12,1.54],[.825,.023,-.01,.01,.16,.07,.17]),
   poseLoop([.122,-.127,-.032,-.002,.48,-.11,1.06],[.264,-.264,-.026,-.049,.38,-.38,1.39],
    [.389,-.177,.081,-.101,-.23,-.54,.41],[.491,-.026,.094,-.084,-.49,-.37,-.29],
    [.622,.043,.026,-.019,-.32,.14,-.54],[.831,-.006,-.019,0,.073,.032,.074])]
 },
 veil:{
  draw:poseTrack([[0,.191,-.27,-.04,-.73,.18,-1.84],[.24,.015,-.139,-.02,-.57,.22,-1.05],
   [.452,-.063,.04,-.031,.46,-.57,.58],[.552,-.038,.038,-.012,.29,-.36,.44],
   [.749,.022,-.014,.007,-.13,.26,-.29],[.87,-.005,.005,-.006,.07,-.04,.10],poseEnd]),
  inspect:poseLoop([.079,-.041,.029,-.041,-.18,-.14,.11],[.177,-.125,.092,.035,-.23,-.77,.66],
   [.256,-.084,.064,.024,.46,-.87,.31],[.335,-.095,-.005,-.063,.03,-.44,.24],
   [.392,-.118,.065,-.02,-.11,-.68,.62],[.493,-.121,-.039,-.02,-.46,-.59,.68],
   [.557,-.098,-.059,-.011,-.53,-.62,.64],[.668,-.118,.065,-.02,-.11,-.68,.62],
   [.702,-.127,.032,-.008,-.42,-.65,.91],[.799,-.102,.081,.052,.18,-.68,.59],
   [.87,-.109,.069,.049,.09,-.79,.49],[.958,.01,.003,-.015,-.11,.035,-.081]),
  hits:[
   poseLoop([.111,.021,-.015,-.003,.32,.19,.39],[.217,-.19,.008,-.059,.58,-.54,1.31],
    [.346,-.204,.066,-.09,-.08,-.62,.81],[.456,-.099,.093,-.067,-.43,-.19,.21],
    [.581,.032,.027,-.023,-.15,.14,-.33],[.771,-.019,-.023,.012,.14,-.083,.18],[.93,.004,.004,0,-.02,.04,-.046]),
   poseLoop([.096,.013,.048,.002,-.44,-.15,-.4],[.238,-.064,.084,-.041,-.24,-.39,.09],
    [.391,-.26,.026,-.083,.39,-.69,1.23],[.507,-.208,.007,-.054,.44,-.38,1.43],
    [.688,-.033,.008,-.01,-.29,.15,.31],[.807,.016,.014,.002,.11,.09,-.21],[.928,-.003,-.003,0,-.04,-.03,.026])]
 }
};
// End effectors are separate from the camera anchor. Keeping this calculation
// here also lets the collection preview sample the exact same timeline.
export function createCloseMotion(T){
 const a=new Float64Array(6),b=new Float64Array(6),d=new Float64Array(6);
 const goal=new T.Vector3(),center=new T.Vector3(),spinQ=new T.Quaternion(),euler=new T.Euler();
 const passive={wing:0,orbit:0,flight:0,flex:0,accent:0,trail:0,turn:0};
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
  applyInertia(root,opts.hand,travel);
  art.position.set(0,0,0);
  art.rotation.set(moon?PI:0,0,0);
  // IRIS performs a stylised suspended display, spinning about its visual
  // centre. Use an absolute quaternion, avoiding a snap at the loop seam.
  const u=Math.max(0,Math.min(1,(focus-.392)/.276));
  // TIDAL traces a single off-centre halo in screen space. The
  // model rests on either side of the arc, leaving the outline readable.
  const halo=moon?hump(focus,.369,.506,.639)*f:0;
  if(halo>0){
   const sweep=motionRamp(focus,.369,.639);
   const q=2*PI*sweep;
   art.rotation.set(PI+.19*sin(q)*halo,.21*halo*sin(q),-q);
   center.set(.042+.019*halo,-.01,0);
   art.position.copy(center).sub(goal.copy(center).applyQuaternion(art.quaternion).setZ(0));
   art.position.y-=.125*halo+.02;
   art.position.z-=.042*halo;
   // Blend cancellation to neutral with a quaternion, without rewinding.
   if(f<.999){
    art.quaternion.slerp(spinQ.setFromEuler(euler.set(PI,0,0)),1-f);
    art.position.multiplyScalar(f);
   }
  }
  if(flying>0){
   const fade=motionRamp(u,0,.125)*(1-motionRamp(u,.875,1))*f;
   const lift=4*u*(1-u);
   center.set(.074,0,0).applyQuaternion(root.quaternion).add(root.position);
   goal.set(-.01+.023*sin(2*PI*u),-.051+.108*lift,-.46-.111*lift);
   center.lerp(goal,fade);
   spinQ.setFromEuler(euler.set(.38*sin(u*PI*2),.37*sin(u*PI),PI-.03+2*PI*(2*motionRamp(u)+.125*sin(2*PI*motionRamp(u))),'ZXY'));
   spinQ.slerp(root.quaternion,1-fade);
   goal.set(.074,0,0).applyQuaternion(spinQ);
   art.quaternion.copy(root.quaternion).invert();
   art.position.copy(center).sub(goal).sub(root.position).applyQuaternion(art.quaternion);
   art.quaternion.multiply(spinQ);
  }
  passive.wing=iris?f*(.69*hump(u,.053,.342,.567)+1.14*hump(u,.425,.608,.923)):0;
  passive.orbit=halo;passive.phase=phase;passive.show=f;passive.focus=focus;
  passive.flex=flying+.53*halo;
  passive.accent=hump(focus,.11,.44,.86)*f;
  passive.flight=flying;
  passive.turn=hump(phase,0,.24,.9);
  passive.trail=Math.max(
   hump(phase,.12,moon?.354:.307,iris?.56:.608),.43*hump(draw,.16,.55,.84),
   .87*halo,iris?.82*f*(hump(u,.075,.237,.46)+hump(u,.54,.765,.965)):
    moon?0:.32*f*hump(focus,.411,.504,.605));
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
  const age=key==='edge'?.087:key==='arc'?.153:.122;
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
 const y=(long?-.254:short?-.129:compact?-.204:heavy?-.243:-.211)*(1-zoom)-aim*zoom;
 const z=short?-.363:long?-.426:compact?-.378:heavy?-.449:-.399;
 const settle=hump(refill,.636,.686,.735);
 g.position.set(
  x+d[0]+r[0]+f*i[0]*(short?.126:long?.062:.056)+swayX+.01*Math.sin(step)*walk-.013*sprint,
  y+d[1]+r[1]*rise+f*i[1]*(short?.096:long?.127:.123)+swayY+.002*Math.sin(time*2.4)+
   .007*Math.cos(step*2)*walk-.026*sprint+.031*jump*stride,
  z+d[2]+r[2]+.038*zoom+.034*recoil-f*i[2]*(short?.012:long?.166:.106)+.008*Math.cos(step)*walk-.018*sprint);
 g.rotation.set(.032*(1-zoom)+recoil*.062+d[3]+r[3]+f*i[3]+.2*jump*stride+.013*Math.cos(step*2)*walk,
  .112*(1-zoom)+d[4]+r[4]*weight+f*i[4]*(short?1.14:long?.94:.975)+.018*Math.sin(step)*walk+.281*sprint,
  -.082*(1-zoom)+d[5]*weight+r[5]+f*i[5]*(wheel?1.53:heavy?.72:1)+.028*Math.sin(step)*walk+.01*recoil-.16*sprint);
 const pressure=animatePulse(model,frame);
 applyInertia(g,frame.hand,stride*(1-zoom)*(1-draw));
 const arrive=motionRamp(refill,.042,.202),leave=motionRamp(refill,.76,.93);
 const weightShift=arrive*(1-leave);
 const offscreen=motionRamp(refill,.234,.42)*(1-motionRamp(refill,.468,.68));
 const loosen=hump(refill,.025,.11,.21)+hump(refill,.747,.837,.952);
 const turn=hump(refill,.025,.205,.42)-hump(refill,.445,.675,.91);
 poseHands(weightShift,offscreen,loosen,turn,f*i[4],settle+walk*.27+f*.27+pressure,frame);

}

// The gallery has a much wider aspect ratio than the match. Frame the arc
// of each whole clip, not just the first pose. Keep the camera steady.
export function frameMonitor(camera,key,action,aspect){
 const close=!!BLADES[key],focus=action==='inspect',crescent=key==='arc';
 const elevated=key==='veil'&&focus;
 const fov=!close?55:elevated?56:focus&&crescent?53:focus?44:crescent?50:48;
 const y=!close?(WEAPONS[key]?.side?-.074:-.049):elevated?-.01:focus?(crescent?-.045:-.074):crescent?-.083:-.102;
 camera.aspect=aspect;
 camera.fov=Math.max(fov,2*Math.atan((close?.76:.86)/aspect)*180/Math.PI);
 const extended=!close&&!WEAPONS[key].side;
 const offset=extended&&(focus||action==='reload')?(key==='forge'?.139:.096):0;
 camera.position.set(close?0:.034+offset*.61,y-.23*offset,.029+offset);
 camera.updateProjectionMatrix();
 camera.updateMatrixWorld();
}
