import {createPlayGuard,skipPlayShortcut} from './play-guard.js';
import {createAftermath} from './aftermath.js';
import {roomAt,acousticPoint} from './acoustic.js';
import {cameraKick,hitBearing,damageHUD} from './feedback.js';
import {adaptiveResolution} from './resolution.js';
import {createMapTour} from './tour.js';
import {createTrack} from './track.js';
import {fxCeiling,soundRack} from './sound.js';
import {stageMeter,ringChime} from './awakening.js';
import {shotTail,createLightTrails} from './flair.js';
import {createCasings,projectBrass,brassRelease} from './casings.js';
import {createRecap} from './record.js';
import {makeRecorder} from './rewind.js';
import {makeReplayArchive} from './archive.js';
import {replayStage} from './cinema.js';
import {createReview} from './review.js';
import {createSideline} from './sideline.js';
import {RELAY} from './relay.js';
import {CACHE} from './cache.js';
import {createBeacons,coreHUD,drawCore,createCoreGuide,drawCoreRoute} from './beacons.js';
import {stationDisplay,stationColor} from './station.js';
import {handDynamics,handExit} from './hands.js';
import {placeGun,poseDuration} from './motion.js';
import {createBursts,createImpactPool} from './effects.js';
import {PRINTS} from './inlays.js';
import {BLADES} from './blades.js';
import {UTILITIES,GEAR_KEYS,throughMist,smokeCloud} from './utility.js';
import {createObserver} from './observer.js';
import {createPractice} from './range.js';
import {createArmory,iconFor} from './armory.js';
import * as THREE from './vendor/three.module.js';
import {Match,WEAPONS,PRIMARY,SIDEARMS,clamp,dist,lineBlocked} from './core.js';
import {createStepView,createStride,playSurface,strideCamera} from './stride.js';
import {stepSurface,createFootprints} from './footfalls.js';
import {LEVELS,locationName,groundY,BOUNDS} from './maps.js';
import {drawFloorPlan,planX,planZ,planWidth,planHeight} from './cartography.js';
import {createEnvironment} from './environment.js';
import {modelFactory} from './actors.js';
import {POSTERS} from './posters.js';

const $=id=>document.getElementById(id),show=(id,on=true)=>$(id).classList.toggle('hidden',!on);
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'});}catch(e){show('loading',false);show('error');$('errorText').textContent='WebGL을 사용할 수 없습니다. 브라우저의 하드웨어 가속을 켜고 Chrome 또는 Edge에서 다시 열어 주세요.';throw e;}
renderer.autoClear=false;
renderer.info.autoReset=false;
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.055,265);
camera.rotation.order='YXZ';
const burstLight=new THREE.PointLight(0xff8839,0,6.7,1.7);
scene.add(burstLight);
const bursts=createBursts(THREE,scene,burstLight),impacts=createImpactPool(THREE,scene);
const airEffects=createAftermath(THREE,scene);
const trails=createLightTrails(THREE,scene);
const brassPoint=new THREE.Vector3(),spentBrass=new Map();
const casings=createCasings(THREE,scene,96),prints=createFootprints(THREE,scene);
const tracer=trails.trace;
let tremor=0,shock=1;
function blastWave(event){
 const amount=clamp(1-dist(event,match.player)/13,0,1);
 if(amount<tremor*Math.exp(-shock*9))return;
 tremor=amount;shock=0;
}
const station=stationDisplay(THREE,scene,$);
const beacons=createBeacons(THREE,scene);
const viewScene=new THREE.Scene(),viewCamera=new THREE.PerspectiveCamera(58,camera.aspect,.015,5);
const viewLight=new THREE.DirectionalLight(0xfff3d7,3.25),viewAmbient=new THREE.HemisphereLight(0xe1efff,0xbbaf9e,2.07);
const invLight=new THREE.Quaternion();
const samplePoint=new THREE.Vector3(),lightTarget=new THREE.Vector3(),lightOrigin=new THREE.Vector3();
let sunCoverage=1,skyCoverage=1,skyLevel,sunGoal=1,skyGoal=1;
function shadeViewModel(dt){
 const axis=world.sunDirection,refresh=skyLevel!==currentLevel;
 if(refresh||lightOrigin.distanceToSquared(camera.position)>.024){
  lightOrigin.copy(camera.position);
  let visible=0;
  for(const offset of [-.26,0,.26]){
   samplePoint.copy(lightOrigin);
   samplePoint.x+=offset*axis.z;samplePoint.z-=offset*axis.x;
   samplePoint.y-=.18;
   lightTarget.copy(samplePoint).addScaledVector(axis,43);
   if(!lineBlocked(samplePoint,lightTarget,currentLevel))visible++;
  }
  sunGoal=visible/3;
  lightTarget.copy(lightOrigin);lightTarget.y+=6.5;
  skyGoal=lineBlocked(lightOrigin,lightTarget,currentLevel)?.59:1;
  skyLevel=currentLevel;
 }
 sunCoverage=refresh?sunGoal:THREE.MathUtils.damp(sunCoverage,sunGoal,12,dt);
 skyCoverage=refresh?skyGoal:THREE.MathUtils.damp(skyCoverage,skyGoal,7,dt);
 invLight.copy(camera.quaternion).invert();
 viewLight.position.copy(axis).applyQuaternion(invLight);
 viewLight.intensity=(currentLevel.id==='akari'?1.94:2.77)*(.14+.86*sunCoverage);
 viewAmbient.intensity=2.18*skyCoverage;
 rimLight.intensity=.61+.47*sunCoverage;
}
const bounceLight=new THREE.PointLight(0xff8e47,0,2.2,1.53);
 const flashPosition=new THREE.Vector3(),flashAxis=new THREE.Vector3();
 viewScene.add(bounceLight);
const rimLight=new THREE.DirectionalLight(0xb6d4ff,1.03);
rimLight.position.set(-.54,1,-2.18);viewLight.position.set(-1,3,1);
const viewRig=new THREE.Group();
viewScene.add(viewAmbient,viewLight,rimLight,viewRig);
const modelKit=modelFactory(THREE);
const closeView=modelKit.bladeView(viewRig);
const tokens3D=modelKit.utilityArt(scene,viewRig);
function skinChime(id,stage){
 if(!volume)return;
 if(!audioCtx&&(window.AudioContext||window.webkitAudioContext))audioStart();
 ringChime(audioCtx,master,id,stage);
}
const streakMeter=stageMeter($('gameStage'),modelKit.skins,skinChime);
let stagedFloor=null;
function resetStageFloor(){
 stagedFloor?.clear();stagedFloor=null;
}
const fxAudio={
  resetStageFloor,
  start:audioStart,shot:shotSound,blast:()=>{
   if(!rack)return;
   rack.stage.view(sampleCamera.position,sampleCamera.rotation.y);
   const source={x:sampleCamera.position.x,y:sampleCamera.position.y-.84,z:sampleCamera.position.z-6.2};
   rack.foley.blast(0,.87,0,acousticPoint(source,sampleCamera.position,sampleCamera.rotation.y,{type:'lane',amount:1}));
  },clear:()=>rack?.clear(),
  step:(name,phase,pace,action)=>rack?.foley.step(name,phase,pace,action,0,0,fixedRoom('lane')),
  brass:(name,size,hit,speed,pan)=>rack?.foley.brass(name,size,hit,speed,pan,1,true,0,fixedRoom('lane'))
 };
const armory=createArmory(THREE,renderer,modelKit,$,show,stageEffect,skinChime,key=>practice.open(key),fxAudio);
const observer=createObserver($,show,()=>({map:currentLevel.id,mode,difficulty:$('difficulty').value}));
const mapList=['alpine','solara','akari','port','orbit'];
let currentLevel=LEVELS.orbit,world,solidsMeshes=[],menuTime=0,viewAim=0,drawProgress=0,swayX=0,swayY=0;
try{
 const remembered=localStorage.getItem('breach-map');
 if(mapList.includes(remembered))currentLevel=LEVELS[remembered];
}catch{}
const requestedMap=location.hash.replace(/^#(?:(?:run|tour)-)?/,'');
if(mapList.includes(requestedMap))currentLevel=LEVELS[requestedMap];
// The collection borrows the loaded map, light rig and particle pool.
// Nothing is spawned in Match. Seeking reconstructs a single instant.
const sampleCamera=new THREE.PerspectiveCamera(36,1,.055,265);
const exhibition=[];
function prepareActors(){
 if(exhibition.length)return;
 for(const id of [1,2]){
  const model=modelKit.bot(id,id===2,[]);
  model.g.traverse(part=>{part.castShadow=false;});
  exhibition.push(model);
 }
}
// The gallery already owns representative rigs. Borrow them and the cached
// props while the lobby is visible, before a new material enters the frame.
const warmedPaths=new Set();
function prepareMatch(){
 const path=settings.quality==='low'?'direct':'shaded';
 if(warmedPaths.has(path))return;
 prepareActors();
 world.prepare(camera,[exhibition[1].g,...GEAR_KEYS.map(modelKit.token)]);
 warmedPaths.add(path);
}
function burstDebris(event,ground){
 const type=ground>.12?'metal':({alpine:'powder',orbit:'metal',port:'wood'})[currentLevel.id]||'stone';
 airEffects.blast(event,ground,type,settings.flare==='dim');
}
function visibleWave(cam){
 if(lessMotion.matches||!settings.movement)return null;
 const wave=bursts.wave();
 return wave&&!lineBlocked(cam.position,wave,currentLevel)?wave:null;
}
function stageEffect(kind,time,aspect,prior=null){
 const [x,z]={alpine:[-4,7],port:[-6,9],akari:[0,7],solara:[0,7],orbit:[0,9]}[currentLevel.id];
 const ground=groundY(currentLevel,x,z);
 const age=time-.32,smoke=kind==='smoke';
 const distance=smoke?8.35:6.2;
 const cam=sampleCamera;
 cam.aspect=aspect;
 cam.fov=Math.max(smoke?46:kind==='frag'?41:34,2*Math.atan(.62/aspect)*180/Math.PI);
 const after=kind==='frag'&&!lessMotion.matches&&settings.movement?clamp((age-1.12)/1.52,0,1):0;
 const reveal=after*after*(3-2*after);
 cam.position.set(x,ground+(smoke?1.76:1.08)+reveal*1.9,z+distance-reveal*1.55);
 cam.lookAt(x,ground+(smoke?1.74:kind==='frag'?1.36-reveal*1.17:1.24),z);
 cam.updateProjectionMatrix();
 const event={kind,x,y:ground+.24,z};
 if(age>=0&&kind==='frag'){
  if(stagedFloor!==world.scars){
   resetStageFloor();stagedFloor=world.scars;stagedFloor.previewPit(x,z);
  }
 }else resetStageFloor();
 prepareActors();
 for(const [i,bot] of exhibition.entries()){
  const side=i?1:-1,bx=x+side*2.32,bz=z-.6;
  bot.g.rotation.y=Math.PI+.47*side;
  bot.tick({alive:true,x:bx,y:groundY(currentLevel,bx,bz),z:bz,yaw:Math.PI+.47*side,move:0},1,time);
  scene.add(bot.g);
 }
 bursts.clear();
 airEffects.clear();
 if(age>=0){
  if(kind==='frag')burstDebris(event,ground);
  // Seeking reconstructs particles from time zero. Only the audible
   // playback interval may trigger a contact in the preview.
   const listen=rack&&prior!==null&&kind==='frag';
   if(listen)rack.stage.view(cam.position,cam.rotation.y);
   airEffects.update(age,world.scars.height,listen?(type,x,y,z,size,t)=>{
    if(t>prior-.32&&t<=age){
     const clip=acousticPoint({x,y:y+.08,z},cam.position,cam.rotation.y,{type:'lane',amount:.85});
     rack.foley.contact(type,.13+1.37*size,clip);
    }
   }:null);
  bursts.emit(event,ground,settings.flare==='dim');bursts.update(age);
 }
 try{
  world.render(cam,time,smoke&&age>=0&&age<10.5?[smokeCloud(event,age)]:[],1,null,visibleWave(cam));
 }finally{
  for(const bot of exhibition)scene.remove(bot.g);
  bursts.clear();airEffects.clear();
 }
}

function selectMap(id,remember=true){
 if(started&&(remember||match?.phase!=='ended')||!mapList.includes(id))return;
 if(!world||id!==currentLevel.id){
  world?.dispose();currentLevel=LEVELS[id];menuTime=0;
  world=createEnvironment(THREE,scene,currentLevel,renderer);
  solidsMeshes=world.solidsMeshes;applyQuality();
  viewLight.color.setHex(id==='akari'?0xbed3fc:id==='orbit'?0xd1ebff:id==='alpine'?0xe9f3ff:id==='port'?0xf8f7ee:0xffe4bd);
  rimLight.color.setHex(id==='akari'?0xff9d77:id==='orbit'?0x80f7ff:0xcbe1ff);
  viewLight.intensity=id==='akari'?1.94:2.77;
  if(remember)try{localStorage.setItem('breach-map',id)}catch{}
 }
 $('mapName').textContent=currentLevel.title;
 $('mapWeather').textContent=currentLevel.ko+'  /  '+currentLevel.district+'     ·     '+currentLevel.weather;
 $('mapIndex').textContent='0'+(mapList.indexOf(id)+1)+'  /  0'+mapList.length;
 for(const btn of document.querySelectorAll('[data-map]')){
  btn.setAttribute('aria-pressed',String(btn.dataset.map===id));
 }
}
for(const btn of document.querySelectorAll('[data-map]')){
 btn.querySelector('img').src=POSTERS[btn.dataset.map];
 btn.onclick=()=>selectMap(btn.dataset.map);
}
function cycleMap(n){selectMap(mapList[(mapList.indexOf(currentLevel.id)+n+mapList.length)%mapList.length]);}
$('prevMap').onclick=()=>cycleMap(-1);$('nextMap').onclick=()=>cycleMap(1);
$('fullscreen').hidden=!document.fullscreenEnabled;
$('fullscreen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}
};
const materials=new Map(),boxGeo=new THREE.BoxGeometry(1,1,1);
function mat(color,roughness=.8,metalness=.05){const key=[color,roughness,metalness].join();if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));return materials.get(key);}
function box(parent,x,y,z,w,h,d,color,shadow=true){const mesh=new THREE.Mesh(boxGeo,typeof color==='number'?mat(color):color);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
const botModels=new Map(),hitMeshes=[];let weaponGroup=null,weaponKey=null,shotIndex=0,muzzleTimer=0,recoil=0,hitTime=0,noticeUntil=0,noticePriority=0,bombBeepAt=0;
const bombModel=new THREE.Group();box(bombModel,0,.13,0,.45,.24,.3,0x353c37);box(bombModel,0,.26,0,.2,.03,.14,new THREE.MeshBasicMaterial({color:0xe97053}));scene.add(bombModel);bombModel.visible=false;

function makeBot(a){
 const model=modelKit.bot(a.id,match.mode!=='dm'&&a.team===0,hitMeshes);
 model.g.traverse(m=>{if(m.material?.isMeshLambertMaterial)m.castShadow=settings.quality==='ultra';});
 model.view=createStepView();model.stepDistance=(a.id*.725)%1.86;
 scene.add(model.g);botModels.set(a.id,model);model.tick(a,1,0);
}
function clearBots(){
 beacons.render(null);world.scars.listen(null);
 world.scars.clear();prints.clear();casings.clear();spentBrass.clear();
 depart.clear();tokens3D.clear();emptyGearUntil=0;
 for(const b of botModels.values())scene.remove(b.g);
 botModels.clear();hitMeshes.length=0;
 trails.clear();airEffects.clear();bounceLight.intensity=0;tremor=0;shock=1;impacts.clear();bursts.clear();
}
function makeWeapon(key){
 kick.reset();if(weaponGroup)viewRig.remove(weaponGroup);
 inspectUntil=0;inspection=0;weaponKey=key;const model=modelKit.equip(key);weaponGroup=model.g;
 model.pulse(-1);muzzleTimer=0;viewAim=0;drawProgress=1;stepMotion.reload=0;closeView.reset();
 viewRig.add(weaponGroup);
}
let audioCtx=null,master=null,noiseBuffer=null,volume=.6,rack=null;
function audioStart(preferred=$('loadout').value){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return;
 const cold=!audioCtx||audioCtx.state!=='running';
 if(!audioCtx){
  try{audioCtx=new Context({latencyHint:'interactive'});}catch{return;}
  master=audioCtx.createGain();master.gain.value=volume;
  master.connect(fxCeiling(audioCtx)).connect(audioCtx.destination);
  rack=soundRack(audioCtx,master);rack.stage.mode(settings.spatial);
  rack.mix(settings.shotVolume);
  rack.foley.mix(settings.stepVolume,settings.brassVolume);
  rack.warm(preferred);
  noiseBuffer=audioCtx.createBuffer(1,audioCtx.sampleRate*.3,audioCtx.sampleRate);
  const d=noiseBuffer.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/d.length*8);
 }
 if(cold)rack.prime();
 if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{});
}
function tone(freq,duration=.1,gain=.1,type='sine',end=freq){if(!audioCtx||audioCtx.state!=='running')return;const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(1,end),t+duration);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(master);o.start();o.stop(t+duration);}
const inspectBeats=[.17,.575,.817];
function motionSound(event,key,beat=0){
 if(audioCtx?.state!=='running'||!noiseBuffer)return;
 const glint=event==='glint',heavy=key==='forge'||key==='crown',deep=event==='settle';
 const timbre=heavy?.7:1;
 const gain=glint?.047:deep?.147:.085,duration=glint?.135:deep?.095:.062;
 const now=audioCtx.currentTime,src=audioCtx.createBufferSource();
 const filter=audioCtx.createBiquadFilter(),env=audioCtx.createGain();
 src.buffer=noiseBuffer;src.playbackRate.value=glint?.65:1;
 filter.type='bandpass';filter.Q.value=glint?1.36:.81;
 filter.frequency.setValueAtTime((glint?880:deep?2200:3500)*timbre,now);
 filter.frequency.exponentialRampToValueAtTime((glint?3680:deep?175:613)*timbre,now+duration);
 env.gain.setValueAtTime(.001,now);
 env.gain.exponentialRampToValueAtTime(gain,now+(glint?.027:.005));
 env.gain.exponentialRampToValueAtTime(.001,now+duration);
 src.connect(filter);filter.connect(env);env.connect(master);src.start(now);src.stop(now+duration+.01);
 if(deep)tone(184*timbre,.086,.048,'triangle',62);
 else if(glint)tone((783+beat%2*204)*timbre,.125,.012,'sine',716*timbre);
 else tone((event==='finish'?491:298)*timbre,.051,.025,'triangle',191*timbre);
}
function contact(p,phase,pace,action){
 const floor=stepSurface(currentLevel,p.x,p.z);
 if(settings.quality!=='low'&&adaptive.scale>=.8){
  if(started&&p===match?.player)airEffects.step(p,floor.name,Math.sin(phase),.72+.27*pace,action==='land');
  prints.stamp(floor,p,phase,(.71+.28*pace)*settings.movement/100,action);
 }
 return floor;
}
function skidAudio(p,phase){
 const floor=contact(p,phase,1,'slide');
 rack?.foley.step(floor.name,phase,1,'slide',0,0,localRoom(p));
}
function stepAudio(p,phase,pace,landing=false){
 const action=landing?'land':'walk',floor=contact(p,phase,pace,action);
 rack?.foley.step(floor.name,phase,pace,action,p.crouch||0,0,localRoom(p));
}
function audioPlace(source,lift=0,local=false){
 const at={x:source.x,y:(source.y||0)+lift,z:source.z};
 const ear=camera.position;
 const room=roomAt(currentLevel,at.x,Math.max(.78,at.y),at.z);
 const covered=!local&&lineBlocked(ear,at,currentLevel);
 if(!local)rack?.stage.view(ear,camera.rotation.y);
 return acousticPoint(at,ear,camera.rotation.y,room,covered,local);
}
function localRoom(p){
 return started&&match&&p===match.player?audioPlace(p,1.31,true):null;
}
function fixedRoom(type){
 return {local:true,room:{type,amount:1},delay:0};
}
function shotSound(key,distance=0,actor=null,room='open'){
 if(!distance&&audioCtx&&audioCtx.state!=='running')audioStart(key);
 if(!rack)return;
 if(!actor){rack.shot(key,0,0,room,0,false,fixedRoom(room));return;}
 const clip=audioPlace(actor,1.39,!distance);
 const indoor=clip.room.type==='hall'||stepSurface(currentLevel,actor.x,actor.z).name==='hall';
 rack.shot(key,distance,0,indoor?'hall':'open',clip.pan,clip.blocked,clip);
}
function brassSound(at,size,hit,speed,own,height){
 if(!rack||!match.player.alive)return;
 const p=match.player,d=dist(at,p);
 if(d>10)return;
 const clip=audioPlace(at,.041);
 if(!own&&clip.blocked)return;
 const surface=height>groundY(currentLevel,at.x,at.z)+.1?'deck':stepSurface(currentLevel,at.x,at.z).name;
 rack.foley.brass(surface,size,hit,speed,clip.pan,d,own,0,clip);
}
function botFootstep(a,model,dt){
 const p=match.player;
 if(!a.alive||!p.alive||a.move<.9)return;
 const stride=model.stepDistance+a.move*dt;
 model.stepDistance=stride%1.86;
 if(stride<1.86)return;
 model.stepFoot=-(model.stepFoot||1);
 const d=dist(a,p);
 if(d<16){
  const clip=audioPlace(a,.19);
  const ground=stepSurface(currentLevel,a.x,a.z).name;
  if(!clip.blocked&&d<11)airEffects.step(a,ground,model.stepFoot,.85,false);
  rack?.foley.remoteStep(ground,clip.pan,d,clip.blocked,clip);
 }
}

let match=null,mode='dm',paused=false,shopOpen=false,settingsOpen=false,settingsBack='menu',started=false,locked=false,dragLook=false,ads=false,yaw=0,pitch=0,matchConfig=null,surface;
const stride=createStride(),gait=stride.frame;
const kick=cameraKick(),injury=damageHUD($),sideline=createSideline($);
const lessMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let inspectUntil=0,inspection=0,inspectStarted=-10,inspectBeat=0,otherSwing=false,inspectPhase=0;
const wrists=handDynamics(),depart=handExit(THREE,viewRig);
const stepMotion={phase:0,walk:0,run:0,land:-1,reload:0};
let keys=new Set(),shooting=false,mousePressed=false,stepAccumulator=0,lastFrame=performance.now(),renderTime=0,hudAt=0;
let settings={spatial:'headphones',handSide:'right',damageFX:'full',movement:100,sensitivity:1,volume:.6,shotVolume:1,brassVolume:.7,stepVolume:.85,quality:'high',fov:75,modelSize:100,stats:'off',flare:'dim'};
try{settings={...settings,...JSON.parse(localStorage.getItem('breach-settings')||'{}')};}catch{}
const fields=['spatial','sensitivity','volume','shotVolume','brassVolume','stepVolume','quality','fov','modelSize','stats','flare','damageFX','movement','handSide'];
for(const id of fields)$(id).value=settings[id];
function setDisplay(){
 viewRig.scale.x=settings.handSide==='left'?-1:1;
 for(const key of ['volume','shotVolume','brassVolume','stepVolume'])settings[key]=Number($(key).value);
 volume=settings.volume;
 rack?.mix(settings.shotVolume);rack?.stage.mode(settings.spatial);
 rack?.foley.mix(settings.stepVolume,settings.brassVolume);
 $('brassValue').textContent=Math.round(settings.brassVolume*100)+'%';
 $('stepValue').textContent=Math.round(settings.stepVolume*100)+'%';
 $('shotValue').textContent=Math.round(settings.shotVolume*100)+'%';
 $('sensValue').textContent=Number(settings.sensitivity).toFixed(2);
 $('volumeValue').textContent=Math.round(volume*100)+'%';
 $('sizeValue').textContent=settings.modelSize+'%';
 $('moveValue').textContent=settings.movement+'%';
 $('fovValue').textContent=settings.fov+'°';
 viewCamera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(29))*100/Number(settings.modelSize)));
 viewCamera.updateProjectionMatrix();
 show('fps',settings.stats==='on');
 if(master)master.gain.value=volume;
}
const adaptive=adaptiveResolution();
function applyQuality(){
 adaptive.reset();
 const q=$('quality').value==='auto'?'high':$('quality').value;
 const maxPixels=q==='low'?1450000:q==='ultra'?8294400:3200000;
 const ratio=Math.sqrt(maxPixels/(innerWidth*innerHeight));
 renderer.setPixelRatio(Math.min(ratio,q==='low'?.84:Math.min(devicePixelRatio,q==='ultra'?2:1.35)));
 world.configure(q);bursts.quality(q);airEffects.quality(q);if(q==='low')prints.clear();
 for(const b of botModels.values())b.g.traverse(m=>{if(m.material?.isMeshLambertMaterial)m.castShadow=q==='ultra';});
}
setDisplay();
selectMap(currentLevel.id);
const practice=createPractice(THREE,renderer,modelKit,$,show,settings,fxAudio,tone,skinChime);
const course=createTrack({T:THREE,scene,camera,renderer,kit:modelKit,settings,$,show,adaptive,tone,audioStart,clearAudio:fxAudio.clear,stepAudio,skidAudio,prints});
function startRun(){resetInputs();station.render(null);course.open(currentLevel,world,true);}
const tour=createMapTour({$,show,camera,settings,level:()=>currentLevel,cycleMap,startRun});
function startTour(){station.render(null);tour.open();}
$('mapRun').onclick=startRun;
$('mapTour').onclick=startTour;
for(const id of fields)$(id).oninput=()=>{
 const el=$(id);
 settings[id]=el.type==='range'?Number(el.value):el.value;
 try{localStorage.setItem('breach-settings',JSON.stringify(settings));}catch{}
 setDisplay();
 if(id==='quality')applyQuality();
};
let frameCount=0,frameStart=performance.now();
function monitor(now){
 if(settings.stats!=='on')return;
 frameCount++;
 if(now-frameStart<650)return;
 $('fps').textContent=Math.round(frameCount*1000/(now-frameStart))+' FPS   /   '+renderer.domElement.width+' × '+renderer.domElement.height+
  (settings.quality==='auto'&&(started||course.active)?'   /   배경 '+Math.round(adaptive.scale*100)+'%':'');
 frameCount=0;frameStart=now;
}

function notice(title,sub='',duration=3,labelText='FIELD REPORT',priority=1){if(match&&match.time<noticeUntil&&priority<noticePriority)return;$('noticeTitle').textContent=title;$('noticeSub').textContent=sub;$('noticeLabel').textContent=labelText;show('notification');noticeUntil=(match?.time||0)+duration;noticePriority=priority;}
function resetInputs(){
 keys.clear();
 if(!paused||!started){inspectUntil=0;inspection=0;}
 shooting=false;mousePressed=false;ads=false;stride.interrupt();
}
const classicGuard=createPlayGuard();
function capture(){if(started&&match?.phase!=='ended')classicGuard.set(true);audioStart(match?.player.slot);try{const p=$('game').requestPointerLock();p?.catch(()=>{if(!match||!started)return;dragLook=true;notice('마우스를 움직여 시점을 조작하세요','이 브라우저에서는 마우스 고정이 제한됩니다.',5);});}catch{dragLook=true;}}
function release(){classicGuard.set(started&&!!match&&match.phase!=='ended',false);if(document.pointerLockElement)document.exitPointerLock();resetInputs();}
let recorder=null;
function startGame(){adaptive.reset();streakMeter.reset();document.activeElement?.blur();matchConfig={mode,map:currentLevel.id,difficulty:$('difficulty').value,weapon:$('loadout').value,sidearm:$('sidearm').value,blade:armory.blade};match=new Match(matchConfig);match.level={...match.level,relief:world.scars.height};surface=playSurface(match.level);stride.reset();showBladeSlot(match.player.blade);started=true;paused=false;stepAccumulator=0;noticeUntil=0;noticePriority=0;hitTime=0;injury.reset();kick.reset();ads=false;dragLook=false;camera.fov=settings.fov;hudAt=0;shopOpen=false;settingsOpen=false;clearBots();
 coreGuide.clear();coreRoute=null;
 recorder=makeRecorder(match);world.scars.listen(recorder.terrain);
 for(const a of match.actors)if(a.id)makeBot(a);yaw=match.player.yaw;pitch=0;recoil=0;makeWeapon(match.player.slot);for(const id of ['menu','results','pause','shop','settings','death','scoreboard'])show(id,false);show('hud');$('feed').innerHTML='';resetInputs();capture();handleEvents();radarLevel=null;station.hud(match);
 if(mode==='cache')notice('5 대 5  ·  코어 회수전','상대 코어 1점 · 황금 코어 3점 · 아군 코어는 득점 방어',4,'CORE RUSH / FIRST TO '+CACHE.goal);
 if(mode==='relay')notice('5 대 5  ·  거점전','거점을 단독 점유하세요 · 초당 1점 · 100점 선승',3,'RELAY');
 if(mode==='dm')notice(currentLevel.ko+'  ·  개인전','먼저 20킬을 달성하세요',2,'DEATHMATCH');}
function lobby(){sideline.reset();recorder=null;injury.reset();kick.reset();adaptive.reset();fxAudio.clear();streakMeter.reset();closeView.reset();started=false;paused=false;shopOpen=false;match=null;release();clearBots();bombModel.visible=false;for(const id of ['hud','results','pause','shop','settings','scoreboard'])show(id,false);show('menu');recap.update();}
function pauseGame(){if(!started||match.phase==='ended'||shopOpen||settingsOpen)return;paused=true;fxAudio.clear();release();show('pause');show('scoreboard',false);}
function resume(){paused=false;show('pause',false);capture();}
function toggleShop(open){if(open&&(!match||match.mode!=='tactical'||match.phase!=='buy')){if(match)notice('구매 시간이 아닙니다','다음 라운드 준비 시간에 B를 누르세요.',2);return;}shopOpen=open;show('shop',open);if(open){release();$('shopMessage').textContent='생존하면 구매한 장비를 다음 라운드에 가져갑니다.';drawShop();}else if(started&&!paused&&!settingsOpen)capture();}
function drawShop(){
 const p=match.player;
 $('shopMoney').textContent='$'+Math.floor(p.money).toLocaleString();
 $('shopTimer').textContent='구매 종료까지 '+Math.ceil(match.phaseTime)+'초';
 $('shopItems').innerHTML=[...PRIMARY,...SIDEARMS.filter(k=>WEAPONS[k].price),'armor'].map(key=>{
  const w=WEAPONS[key],armor=key==='armor',price=armor?650:w.price;
  const owned=armor?p.armor===100:[p.primary,p.sidearm].includes(key);
  return `<button class="shop-item" data-buy="${key}" style="--shade:${w?.color||'#adbece'}" ${p.money<price||owned?'disabled':''}>
    ${iconFor(key)}<div><b>${armor?'방어구':w.name}</b><small>${armor?'방어구 100 회복':w.label+' · '+w.mag+'발'}</small></div>
    <strong>${owned?'보유 중':'$'+price.toLocaleString()}</strong></button>`;
 }).join('');
 for(const btn of $('shopItems').querySelectorAll('button'))btn.onclick=()=>{
  if(match.buy(btn.dataset.buy)){
   tone(650,.08,.09);makeWeapon(p.slot);drawShop();
   $('shopMessage').textContent=(WEAPONS[btn.dataset.buy]?.name||'방어구')+' 구매 완료';
  }
 };
}
function openSettings(back){$('sampleFloor').value=stepSurface(currentLevel,0,0).name;settingsBack=back;settingsOpen=true;show('settings');if(started){paused=true;release();show('pause',false);}}
// Audition the live buses under the current volume settings. Scheduled
// Web Audio sources are cancelled when the user leaves or changes sounds.
const audition=$('listenFX');
function stopAudition(){
 fxAudio.clear();
 for(const button of audition.querySelectorAll('button'))button.classList.remove('playing');
}
let auditionTimer;
function testSound(clip,button){
 clearTimeout(auditionTimer);stopAudition();
 const key=$('loadout').value;
 audioStart(key);
 if(!rack)return;
 const t=audioCtx.currentTime+.082,floor=$('sampleFloor').value,f=rack.foley;
 const ear={x:0,y:1.57,z:0};
 rack.stage.view(ear,0);
 const place=(x,y,z,blocked=false,type='lane')=>acousticPoint({x,y,z},ear,0,{type,amount:1},blocked);
 button.classList.add('playing');
 if(clip==='pass'){
  for(let i=0;i<9;i++){
   const k=(i-4)/4,source=place(k*5.8,.1,2.4-.7*Math.abs(k));
   f.remoteStep(floor,source.pan,source.distance,false,source,t+.285*i);
  }
 }else if(clip==='wall'){
  for(let i=0;i<2;i++){
   const source=place(2,1.32,-5,!!i);
   rack.shot(key,source.distance,t+.98*i,'open',source.pan,source.blocked,source,0);
  }
 }else if(clip.startsWith('material-')){
  f.contact(clip.slice(9),1,place(0,.91,-2.3),t);
 }else if(clip==='walk'){
  for(let i=0;i<4;i++)f.step(floor,i%2?-1.57:1.57,.89,'walk',0,t+.37*i);
 }else if(clip==='brass'){
  f.brass(floor,.049,1,5.7,.48,1,true,t);
  f.brass(floor,.049,2,2,.59,1.42,true,t+.318);
  f.brass(floor,.049,3,.81,.71,1.53,true,t+.438);
 }else if(clip==='glass')f.glass(.25,.82,t,place(0,.91,-2.3));
 else if(clip==='blast')f.blast(0,.86,t,place(-1,.3,-6));
 else rack.shot(key,0,t,clip==='hall'?'hall':'open',0,false,fixedRoom(clip),0);
 auditionTimer=setTimeout(()=>button.classList.remove('playing'),clip==='pass'?2850:clip==='wall'?2340:clip==='blast'?2200:clip==='walk'?1580:clip==='brass'||clip.startsWith('material-')?800:1300);
}
for(const b of audition.querySelectorAll('button'))b.onclick=()=>testSound(b.dataset.clip,b);
function closeSettings(){stopAudition();settingsOpen=false;show('settings',false);if(settingsBack==='pause')show('pause');}
const replayRoom=replayStage({T:THREE,scene,kit:modelKit,camera,level:()=>currentLevel,
 change:selectMap,world:()=>world,station,bomb:bombModel,beacons,bursts,visibleWave,
 dim:()=>settings.flare==='dim',auto:()=>settings.quality==='auto',still:()=>lessMotion.matches||!settings.movement,
 clear:()=>{clearBots();bombModel.visible=false;station.render(null);}});
const review=createReview({$,stage:replayRoom,level:()=>currentLevel,reduce:()=>lessMotion.matches||!settings.movement});
const recap=createRecap($,show,clock,makeReplayArchive(),review);
recap.update();
const modeDetails={
 dm:$('modeDetails').textContent,
 tactical:'라운드마다 장비를 구매하세요. 6라운드가 끝나면 공수가 바뀝니다.',
 relay:'45초마다 거점이 이동합니다. 단독 점유 중에는 초당 1점을 얻습니다.',
 cache:'상대가 떨어뜨린 코어는 1점, 황금 코어는 3점입니다. 아군 코어로 상대 득점을 막으세요. M 키로 경로를 켜고 끕니다.'
};
const modeButtons=document.querySelectorAll('[data-mode]');
modeButtons.forEach(btn=>btn.onclick=()=>{
 mode=btn.dataset.mode;$('modeDetails').textContent=modeDetails[mode];
 for(const b of modeButtons){
  const selected=b===btn;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));
 }
});
$('deploy').onclick=startGame;$('again').onclick=startGame;$('resultLobby').onclick=()=>started?lobby():recap.close();$('resume').onclick=resume;$('quit').onclick=lobby;$('settingsBtn').onclick=()=>openSettings('menu');$('pauseSettings').onclick=()=>openSettings('pause');$('closeSettings').onclick=closeSettings;$('closeShop').onclick=()=>toggleShop(false);$('shopDone').onclick=()=>toggleShop(false);
function selectGear(kind){
 const p=match.player;
 if(!match.utility.select(p,kind)){
  if(kind&&p.alive&&!p.pack[kind]){
   emptyGearUntil=match.time+1.35;emptyGearName=UTILITIES[kind].name;
   tone(149,.08,.024,'triangle',85);
  }
  return;
 }
 depart.start();emptyGearUntil=0;inspectUntil=0;inspection=0;ads=shooting=mousePressed=false;
 muzzleTimer=0;viewAim=0;recoil=0;kick.reset();
 if(!kind)drawProgress=.84;
 closeView.reset();
 tone(kind?307:255,.061,.035,'triangle',kind?540:119);
}
let emptyGearUntil=0,emptyGearName='';
function showBladeSlot(key){
 const w=BLADES[key],tile=$('pack-blade');
 tile.style.setProperty('--tint',w.color);
 tile.innerHTML='<kbd>V</kbd>'+iconFor(key)+w.label;
 $('ammoPanel').style.setProperty('--blade',w.color);
 $('bladeStatus').innerHTML=iconFor(key)+'근접';
}
function gearUI(p){
 const active=p.melee&&!p.held&&!p.cast;
 $('pack-blade').classList.toggle('chosen',active);
 $('ammoPanel').classList.toggle('blade',active);
 if(active)$('weaponName').textContent=BLADES[p.blade].name+' / '+BLADES[p.blade].label;
 const phase=match.phase;
 for(const kind of GEAR_KEYS){
  const tile=$('pack-'+kind);
  tile.classList.toggle('empty',!p.pack[kind]);
  tile.classList.toggle('chosen',p.held===kind);
 }
 show('packBar',p.alive&&(phase==='live'||phase==='buy'));
 const veil=$('dazzle'),value=p.alive?Math.min(1,p.dazzle*1.23):0;
 veil.classList.toggle('dim',settings.flare==='dim');
 veil.style.opacity=String(.935*value*value*(3-2*value));
 veil.style.setProperty('--veil-blur',(value*9).toFixed(1)+'px');
 veil.style.setProperty('--veil-scale',String(1.45-value*.51));
 $('dazzleText').style.setProperty('--remaining',String(Math.min(1,p.dazzle/2.45)));
 show('dazzleText',value>.15);
 $('crosshair').classList.toggle('ready',!!p.held);
 if(p.held||p.cast){
  const item=UTILITIES[p.held||p.cast.kind];
  $('mag').textContent=p.held?'1':'0';
  $('reserve').textContent='1';
  $('weaponName').textContent=item.code+' / '+item.name;
 }
}
function changeSurface(e,gain){
 const glass=world.scars.blast(e);
 casings.refit(match.level);prints.refit(match.level);
 if(glass&&gain)rack?.foley.glass(0,gain,0,audioPlace(e));
}
function itemSound(e){
 if(e.type==='cast'&&e.actor===0){tone(193,.12,.044,'triangle',376);return;}
 if(e.type==='toss'&&e.actor===0){tone(296,.15,.052,'triangle',57);return;}
 if(!['bounce','burst'].includes(e.type))return;
 const gain=Math.max(0,1-dist(e,match.player)/38);
 const clip=gain&&rack?audioPlace(e,.04):null;
 if(e.type==='bounce'){
  if(clip)rack.foley.contact(stepSurface(currentLevel,e.x,e.z).name==='deck'?'metal':'stone',gain*.32,clip);
  return;
 }
 bursts.emit(e,groundY(match.level,e.x,e.z),settings.flare==='dim');
 if(e.kind==='frag'){burstDebris(e,groundY(match.level,e.x,e.z));changeSurface(e,gain);}
 if(!gain)return;
 if(e.kind==='frag'){
  blastWave(e);
  rack?.foley.blast(0,gain*(clip?.blocked?.49:1),0,clip);return;
 }else if(e.kind==='flash')tone(597,.28,.07*gain,'sine',366);
 else tone(194,.3,.085*gain,'triangle',39);
 if(!audioCtx||audioCtx.state!=='running')return;
 const noise=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),amp=audioCtx.createGain();
 noise.buffer=noiseBuffer;
 noise.playbackRate.value=e.kind==='smoke'?.16:.91;
 filter.type=e.kind==='smoke'?'highpass':'lowpass';filter.frequency.value=1950;
 amp.gain.value=.19*gain;
 noise.connect(filter);filter.connect(amp);amp.connect(master);noise.start();
}

document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===$('game');if(!locked&&started&&!paused&&!shopOpen&&!settingsOpen&&match.phase!=='ended')pauseGame();});
document.addEventListener('pointerlockerror',()=>{dragLook=true;});
document.addEventListener('contextmenu',e=>{if(started)e.preventDefault();});
document.addEventListener('keydown',e=>{
 if(graphicsLost)return;
 const moving=started&&!paused&&!shopOpen&&!settingsOpen&&match?.phase!=='ended';
 if(skipPlayShortcut(e,moving||course.active&&!course.paused||practice.playing,moving?
   ()=>notice('앉기 · 슬라이딩은 C','달리다가 C를 누르면 미끄러집니다.',2,'MOVEMENT'):null))return;
 if(review.active){review.keydown(e);return;}
 if(tour.active){tour.keydown(e);return;}
 if(course.active){course.keydown(e);return;}
 if(practice.active){practice.keyboard(e);return;}
 if(recap.active){
  if(e.code==='Escape')started?lobby():recap.close();
  return;
 }
 if(e.code==='KeyH'&&!e.repeat&&(armory.active||started&&!paused&&!shopOpen&&!settingsOpen)){
  const el=$('handSide');el.value=el.value==='left'?'right':'left';el.oninput();return;
 }
 if(observer.active){observer.keyboard(e);return;}if(armory.active){armory.keyboard(e);return;}if(!started){
 if(e.code==='Escape'&&settingsOpen)closeSettings();
 if(!settingsOpen&&e.target.tagName!=='SELECT'&&!e.repeat){
  if(e.code==='KeyT'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)startTour();
  if(e.code==='ArrowRight')cycleMap(1);
  if(e.code==='ArrowLeft')cycleMap(-1);
  if(e.code==='Enter'&&e.target.tagName!=='BUTTON')startGame();
 }
 return;}if(['Space','Tab','KeyW','KeyA','KeyS','KeyD','KeyC','ShiftLeft'].includes(e.code))e.preventDefault();if(e.code==='Escape'){if(settingsOpen)closeSettings();else if(shopOpen)toggleShop(false);else if(paused)resume();else pauseGame();return;}if(e.code==='KeyB'&&!e.repeat&&!paused&&!settingsOpen){toggleShop(!shopOpen);return;}if(paused||shopOpen||settingsOpen||match.phase==='ended')return;keys.add(e.code);
 if(e.code==='KeyJ'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  if(!e.repeat&&recorder){
   const id=recorder.markMoment(sideline.focus);
   if(id>0)notice('장면 표시　'+id+' / 24','경기 후 다시보기에서 J로 모아 볼 수 있습니다.',1.6,'REWIND',2);
   else if(id<0)notice('표시 24개 완료','다시보기에서 J를 눌러 확인하세요.',1.6,'REWIND',2);
  }
  return;
 }
 if(e.code==='KeyM'&&match.cache&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  const on=coreGuide.toggle();hudAt=0;
  notice(on?'코어 경로 켬':'코어 경로 끔',on?'미니맵 점선과 화살표가 다음 모퉁이를 안내합니다.':'화살표가 코어 방향을 가리킵니다.',1.9,'CORE RUSH',1);
  return;
 }
 if(!match.player.alive&&match.mode==='tactical'&&['ArrowLeft','ArrowRight'].includes(e.code)){
  e.preventDefault();
  if(!e.repeat){sideline.choose(match,e.code==='ArrowLeft'?-1:1);hudAt=0;}
  return;
 }
 if(!e.repeat&&match.player.alive&&match.phase==='live')stride.press(e.code);
 if(!e.repeat&&['Digit3','Digit4','Digit5'].includes(e.code)){
  const kind=GEAR_KEYS[Number(e.code.at(-1))-3];
  selectGear(kind===match.player.held?null:kind);return;
 }
 if(!e.repeat&&(e.code==='KeyV'||e.code==='Digit6')){
  const p=match.player;
  const returnToGun=e.code==='KeyV'&&p.melee&&!p.held;
  if(returnToGun?match.selectWeapon(p.slot):match.selectBlade()){
   depart.start();
   if(returnToGun)makeWeapon(p.slot);
   else {inspectUntil=inspection=muzzleTimer=viewAim=0;drawProgress=1;}
   kick.reset();recoil=emptyGearUntil=0;ads=shooting=mousePressed=false;
   tone(411,.105,.039,'triangle',p.melee?993:192);
  }
  return;
 }
 if(e.code==='KeyF'&&!e.repeat&&match.player.alive&&!ads&&!match.player.reloadAt&&!match.player.held&&!match.player.cast){
  const p=match.player;
  if(inspectUntil>match.time)inspectUntil=0;
  else if(inspection<.06&&!shooting&&(!p.melee||match.time>=p.fireAt)){
   inspectStarted=match.time;inspectBeat=0;
   inspectUntil=inspectStarted+poseDuration(p.melee?p.blade:p.slot,'inspect');
  }
 }
 if(e.code==='KeyR')match.reload();if(e.code==='Digit1'||e.code==='Digit2'){
  if(match.selectWeapon(e.code==='Digit1'?match.player.primary:match.player.sidearm)){
   depart.start();makeWeapon(match.player.slot);ads=shooting=false;recoil=0;emptyGearUntil=0;
  }
 }
 if(e.code==='Tab')show('scoreboard');});
document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Tab')show('scoreboard',false);});
document.addEventListener('mousemove',e=>{if(!started||paused||shopOpen||settingsOpen||match.phase==='ended'||!match.player.alive)return;if(!locked&&!dragLook)return;const sens=settings.sensitivity*.002*(ads&&WEAPONS[match.player.slot].scope?WEAPONS[match.player.slot].scope/settings.fov:ads?.65:1);swayX=clamp(swayX+e.movementX*.000044,-.014,.014);swayY=clamp(swayY-e.movementY*.000041,-.011,.011);yaw-=e.movementX*sens;pitch=clamp(pitch-e.movementY*sens,-1.5,1.5);});
document.addEventListener('mousedown',e=>{
 if(!started||paused||shopOpen||settingsOpen||match.phase==='ended')return;
 if(!match.player.alive){
  if(match.mode==='tactical'&&(e.button===0||e.button===2)){
   sideline.choose(match,e.button===0?1:-1);hudAt=0;
  }
  return;
 }
 const p=match.player;
 if(e.button===0){
  if(!locked&&!dragLook){capture();return;}
  if(p.held){match.utility.use(p,pitch,yaw);return;}
  if(p.cast)return;
  if(p.melee){
   if(match.swing(pitch,yaw)){inspectUntil=0;otherSwing=!otherSwing;}
   return;
  }
  shooting=true;mousePressed=true;shoot();
 }
 if(e.button===2&&!p.cast){
  if(p.held){selectGear(null);return;}
  if(p.melee)return;
  inspectUntil=0;ads=!ads;
 }
});
document.addEventListener('mouseup',e=>{if(e.button===0){shooting=false;mousePressed=false;}});
window.addEventListener('blur',()=>{if(started)pauseGame();resetInputs();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)pauseGame();});
const ray=new THREE.Raycaster();
const accents=new Map(PRINTS.map(print=>[print.id,print.dyes.map(d=>parseInt(d.colors[3].slice(1),16))]));
function impact(p,type,direction,color){
 impacts.emit(p,type,direction,color,settings.quality==='low',settings.flare==='dim');
}
function landingSound(type,x,y,z,size){
 if(!rack)return;
 const clip=audioPlace({x,y,z},.08);
 if(clip.distance<19)rack.foley.contact(type,(.17+1.61*size)*(clip.blocked?.23:1)/(1+.067*clip.distance),clip);
}
function updateParticles(dt){
 world.scars.step(dt);airEffects.update(dt,surface.floor,landingSound);casings.advance(dt,match.level,brassSound);
 bursts.update(dt);trails.step(dt);shock=Math.min(1,shock+dt);
 renderer.getDrawingBufferSize(trails.size);
 impacts.step(dt,trails.size.y,world.scars.height);
}
const traceStart=new THREE.Vector3(),traceEnd=new THREE.Vector3();
function shoot(){if(!match||paused||shopOpen||settingsOpen||!match.player.alive)return;const p=match.player,w=WEAPONS[p.slot];if(!match.fire(p))return;
 // Play the local attack on the accepted input, before the frame's scene work.
 shotSound(p.slot,0,p);inspectUntil=0;
 updateCamera(0);camera.updateMatrixWorld();const spread=w.spread*(ads?.35:1)*(p.move>2?3:1)*(gait.crouch>.5?.6:1)+(w.scope&&!ads?.045:0);ray.setFromCamera({x:(Math.random()-.5)*spread,y:(Math.random()-.5)*spread},camera);
 const targets=hitMeshes.filter(m=>match.actors[m.userData.actor]?.alive);
 scene.updateMatrixWorld(true);
 const hits=ray.intersectObjects([...solidsMeshes,...targets],false),hit=hits[0];
 const end=hit?hit.point:ray.ray.at(85,traceEnd);
 const tint=modelKit.skins.effects()?accents.get(modelKit.skins.get(p.slot))?.[modelKit.skins.dye(p.slot)]:undefined;
 tracer(traceStart.set(.15,-.13,0).applyQuaternion(camera.quaternion).add(ray.ray.origin),end,tint);
 flashAxis.copy(ray.ray.direction);
 flashPosition.set(.14*viewRig.scale.x,-.113,-.87).applyQuaternion(camera.quaternion).add(ray.ray.origin);
 if(!ads&&!w.scope)airEffects.vapour(flashPosition,flashAxis,.93,true);
 bursts.illuminate(flashPosition,settings.flare==='dim'?2.7:5.39);
 if(hit){if(hit.object.userData.actor!==undefined){const target=match.actors[hit.object.userData.actor],head=hit.object.userData.head;match.damage(target,w.damage*(head?w.head:1),p,head);}if(hit.object.userData.actor===undefined){
   const strike=world.scars.strike(hit,ray.ray.direction);
   if(rack){
    const at=traceEnd.copy(strike.point).addScaledVector(strike.normal,.072);
    const clip=audioPlace(at),gain=(clip.blocked?.46:1)/(1+clip.distance*.064);
    if(strike.shattered)rack.foley.glass(clip.pan,gain,0,clip);
    else rack.foley.contact(strike.surface,gain,clip);
   }
   const matter=strike.surface;
   airEffects.strike(strike.point,strike.normal,matter,strike.shattered);
   if(matter==='metal'||matter==='glass'||matter==='stone')impact(strike.point,'dust',ray.ray.direction,matter==='glass'?0xb6ecff:matter==='stone'?0xc7bca5:tint);
  }}
 const bump=kick.fire(p.slot,ads,gait.crouch);
 pitch=clamp(pitch+bump.pitch,-1.5,1.5);yaw+=bump.yaw;
 recoil=kick.state.hand;muzzleTimer=shotTail;shotIndex++;
}

function castBrass(a,key,count){
 if(a.id){
  const rig=botModels.get(a.id);
  if(!rig||!rig.g.visible||dist(a,match.player)>(settings.quality==='low'?9:18))return;
  rig.prop.localToWorld(brassPoint.set(.047,-.01,-.25));
  casings.emit(key,brassPoint,rig.g.quaternion,1,false,count);
 }else{
  const model=modelKit.equip(key);
  if(model.g.visible&&model.g.parent===viewRig&&model.g.position.z<-.1){
   projectBrass(brassPoint,model,viewCamera,camera);
  }else{
   brassPoint.set(.19*viewRig.scale.x,-.22,-.54).applyQuaternion(camera.quaternion).add(camera.position);
  }
  casings.emit(key,brassPoint,camera.quaternion,viewRig.scale.x,true,count);
 }
}
function handleEvents(){for(const e of match.events.splice(0)){
 recorder?.event(e);sideline.event(e,match);
 if(e.type==='shot'){
  if(e.weapon==='crown')spentBrass.set(e.actor,Math.min(WEAPONS.crown.mag,(spentBrass.get(e.actor)||0)+1));
  else castBrass(match.actors[e.actor],e.weapon,1);
 }
 if(e.type==='spawn')spentBrass.delete(e.actor);
 if(e.type==='round'){world.scars.clear();prints.clear();casings.clear();spentBrass.clear();}
 if(['cast','toss','bounce','burst'].includes(e.type))itemSound(e);
 if(e.type==='exposure'){
  camera.updateMatrixWorld();
  const point=new THREE.Vector3(e.x,e.y,e.z).project(camera);
  const dx=point.z>1||!Number.isFinite(point.x)?0:clamp(point.x,-.9,.9);
  const dy=point.z>1||!Number.isFinite(point.y)?0:clamp(point.y,-.82,.82);
  const sheet=$('dazzle');
  sheet.style.setProperty('--flare-x',(50+50*dx)+'%');
  sheet.style.setProperty('--flare-y',(50-50*dy)+'%');
 }
 if(e.type==='swing'){
  tone(292,.15,.03,'triangle',59);
  if(audioCtx?.state==='running'){
   const source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),env=audioCtx.createGain();
   const t=audioCtx.currentTime;
   source.buffer=noiseBuffer;filter.type='bandpass';filter.frequency.setValueAtTime(3180,t);filter.frequency.exponentialRampToValueAtTime(400,t+.15);
   env.gain.setValueAtTime(.001,t);env.gain.exponentialRampToValueAtTime(.44,t+.036);env.gain.exponentialRampToValueAtTime(.001,t+.19);
   source.connect(filter);filter.connect(env);env.connect(master);source.start(t);source.stop(t+.20);
  }
 }
 if(e.type==='spawn'&&e.actor===0){muzzleTimer=recoil=0;injury.reset();kick.reset();prints.clear();depart.clear();wrists.reset();Object.assign(stepMotion,{phase:0,walk:0,run:0,land:-1,reload:0});closeView.reset();otherSwing=true;swayX=swayY=0;drawProgress=1;inspectUntil=inspection=emptyGearUntil=0;stride.reset();yaw=match.player.yaw;pitch=0;ads=false;shooting=false;show('death',false);if(weaponKey!==match.player.slot)makeWeapon(match.player.slot);}
 if(e.type==='shot'&&e.actor){const a=match.actors[e.actor];shotSound(e.weapon,Math.max(.01,dist(a,match.player)),a);if(a.target!==null){const target=match.actors[a.target];if(target){
   const from=botModels.get(a.id).highlight();
   bursts.glint(from,settings.flare==='dim');impact(from,'light');
    if(dist(a,match.player)<29){
     flashAxis.set(target.x-from.x,target.y+1.28-from.y,target.z-from.z).normalize();
     airEffects.vapour(from,flashAxis,1.06);
    }
   tracer(from,new THREE.Vector3(target.x,(target.y||0)+1.2,target.z),0xf6bd79,.045);
  }}}
 if(e.type==='reload'&&e.actor===0){ads=false;inspectUntil=0;stepMotion.reload=0;motionSound('shift',match.player.slot);}
 if(e.type==='hit'){if(e.attacker===0&&e.actor!==e.attacker){hitTime=.14;$('hitmarker').style.color=e.head?'#f9bb78':'#fff';tone(e.head?1300:900,.035,.045);}if(e.actor===0&&e.loss>0){
   injury.hit(e.loss,e.hp,hitBearing(e.dx,e.dz),yaw,e.head);
   rack?.foley.hurt(e.loss,injury.state.direction);
   hudAt=0;
  }}
 if(e.type==='kill'&&e.assists?.includes(0))notice('처치 도움',match.actors[e.actor].name,1.3,'ASSIST',0);
 if(e.type==='kill'){const a=match.actors[e.attacker],victim=match.actors[e.actor],row=document.createElement('div');row.className='kill'+(e.attacker===0?' player':'');row.innerHTML=`<span>${a.name}</span><em>${(WEAPONS[e.weapon]||UTILITIES[e.weapon]||BLADES[e.weapon]).name}${e.head?' ⊕':''}</em><b>${victim.name}</b>`;$('feed').prepend(row);while($('feed').children.length>5)$('feed').lastChild.remove();setTimeout(()=>row.remove(),6000);if(e.attacker===0&&e.actor!==0){tone(500,.15,.12,'sine',950);notice(e.head?'HEADSHOT':'적 처치',match.mode==='tactical'?`${victim.name} · +$300`:`${victim.name} · ${a.streak}연속 처치`,1.5,'CONFIRMED',0);}if(e.actor===0){ads=shooting=false;hudAt=0;}}
 if(e.type==='round'){bursts.clear();airEffects.clear();bounceLight.intensity=0;noticeUntil=0;noticePriority=0;notice(`ROUND ${e.round} · ${e.attackTeam===0?'공격':'방어'}`,e.attackTeam===0?'A 또는 B 구역에서 E를 길게 눌러 설치하세요.':'구역을 방어하고 설치된 폭탄을 해체하세요.',4,e.round===7?'SIDE SWITCH / 공수 교대':'B 키로 무기 구매',2);bombBeepAt=0;}
 if(e.type==='live'){if(shopOpen){shopOpen=false;show('shop',false);capture();}notice('작전 개시',match.attackTeam===0?'폭탄을 운반하고 구역을 확보하세요.':'A · B 구역을 방어하세요.',2,'LIVE',3);tone(440,.2,.1,'sine',660);}
 if(e.type==='plant'){notice('폭탄이 설치되었습니다',`${e.site} 구역 · 40초 후 폭발`,5,'BOMB PLANTED',4);tone(740,.3,.1);}
 if(e.type==='pickup'&&e.actor===0)notice('폭탄을 획득했습니다','A 또는 B 구역으로 이동하세요.',2);
 if(e.type==='drop')notice('폭탄이 떨어졌습니다','공격팀은 폭탄에 다가가 회수할 수 있습니다.',2);
 if(e.type==='roundEnd'){notice(e.team===0?'라운드 승리':'라운드 패배',e.reason,5,`${match.score[0]} — ${match.score[1]}`,5);tone(e.team===0?660:220,.4,.12,'triangle');show('objective',false);}
 if(e.type==='explode'){
  const {x,z}=match.bomb,ground=groundY(match.level,x,z);
  const blast={kind:'frag',x,z,y:ground+.45};
  bursts.emit(blast,ground,settings.flare==='dim');
  burstDebris(blast,ground);changeSurface(blast,1);blastWave(blast);impact(new THREE.Vector3(x,blast.y,z),'burst');
  rack?.foley.blast(0,1,0,audioPlace(blast));
 }
 if(e.type==='core'&&e.team===-1&&match.time>1){
  notice('황금 코어 등장','금색 마름모를 따라가세요 · 최대 3점',2.4,'CORE RUSH',1);
  tone(682,.16,.055,'sine',896);
 }
 if(e.type==='bank'||e.type==='deny')beacons.collect(e,match.time);
 if((e.type==='bank'||e.type==='deny')&&e.actor===0){
  const gain=e.type==='bank';
  notice(gain?'코어 회수  +'+e.value:'아군 코어 방어',gain?'내가 획득한 점수 '+match.player.corePoints:'상대 팀의 득점을 막았습니다',1.6,'CORE RUSH',3);
  tone(gain?623:448,.18,.072,'sine',gain?1104:629);
 }
 if(e.type==='station'){notice('거점 '+match.relay.point.label+' 활성화',match.relay.point.name,2,'RELAY');tone(622,.13,.07);}
 if(e.type==='overtime')notice('연장전','30초 안에 먼저 득점한 팀이 승리합니다',3,'OVERTIME');
 if(e.type==='matchEnd')endScreen();
 }}
function endScreen(){
 fxAudio.clear();
 shopOpen=false;release();
 for(const id of ['shop','pause','scoreboard','hud'])show(id,false);
 world.scars.listen(null);
 recap.storeMatch(match,recorder?.finish());
 recorder=null;
}

function updatePlayer(dt){
 const p=match.player;
 if(!p.alive||match.phase==='ended')return;
 const previousStep=gait.foot;
 stride.tick(p,keys,yaw,dt,surface,match.phase==='live',ads);
 if(gait.justLanded){
  stepMotion.land=match.time;stepAudio(p,gait.phase,Math.min(1,p.move/5),true);
 }else if(gait.foot!==previousStep&&p.move>1.2&&match.time-stepMotion.land>.16){
  stepAudio(p,gait.phase,Math.min(1,p.move/5));
 }
 if(gait.justSlid)skidAudio(p,gait.phase);
 if(shooting&&!p.melee&&WEAPONS[p.slot].auto&&(!gait.sprint||p.move<2))shoot();
}
function updateCamera(dt){
 if(!match)return;
 const p=match.player;
 if(!p.alive&&match.mode==='tactical'){
  const ally=sideline.choose(match);
  if(ally){
   const view=botModels.get(ally.id)?.view.sample(ally,stepAccumulator*60)||ally;
   camera.position.set(view.x,view.y+1.65,view.z);
   camera.rotation.set(-.04,sideline.look(ally,dt,lessMotion.matches||!settings.movement),0,'YXZ');
   camera.fov=76;camera.updateProjectionMatrix();return;
  }
 }
 const body=stride.view(p,stepAccumulator*60);
 const sceneMotion=strideCamera(body,p.alive?settings.movement/100:0,ads);
 const height=body.y+body.stair+1.64-body.crouch*.6+sceneMotion.height;
 camera.position.set(body.x,Math.max(.4,height),body.z);
 const shake=lessMotion.matches?0:settings.movement/100;
 const k=kick.state;
 camera.rotation.set(clamp(pitch+k.pitch,-1.5,1.5),yaw+k.yaw,
  sceneMotion.roll+shake*k.roll*(ads?.48:1),'YXZ');
 const target=ads&&p.alive?(WEAPONS[p.slot].scope||54):settings.fov;
 if(dt)camera.fov=THREE.MathUtils.damp(camera.fov,target,14,dt);
 if(Math.abs(camera.fov-target)<.01)camera.fov=target;
 camera.updateProjectionMatrix();
}
function updateModels(dt){
 const alpha=stepAccumulator*60;
 for(const a of match.actors)if(a.id){
  const model=botModels.get(a.id);
  model.tick(a,dt,renderTime,null,surface.floor,model.view.sample(a,alpha));
  botFootstep(a,model,dt);
 }
 const b=match.bomb;bombModel.visible=!!b&&['dropped','planted'].includes(b.state);if(bombModel.visible){bombModel.position.set(b.x,groundY(match.level,b.x,b.z)+.02,b.z);bombModel.children[1].material.color.setHex(Math.sin(renderTime*9)>0?0xff6848:0x632f23);}
 if(b?.state==='planted'&&match.phase==='live'&&match.time>bombBeepAt){bombBeepAt=match.time+clamp(b.timer/40,.15,1);tone(1450,.07,.09);}
 if(weaponKey!==match.player.slot)makeWeapon(match.player.slot);recoil=kick.state.hand;
 const shotAge=muzzleTimer>0?shotTail-muzzleTimer:-1;muzzleTimer=Math.max(0,muzzleTimer-dt);

 const p=match.player,t=match.time,w=WEAPONS[p.slot],key=p.melee?p.blade:p.slot;
 const refill=p.reloadAt?clamp(1-(p.reloadAt-t)/w.reload,0,1):0;
 const damp=THREE.MathUtils.damp;
 const active=p.alive&&!p.held&&!p.cast;
 const speed=Math.min(1,p.move/5);
 const scale=clamp(Number(settings.movement)/100,0,1.3);
 const hand=wrists.advance(dt,{
  side:(gait.vx*Math.cos(yaw)-gait.vz*Math.sin(yaw))/5.3,
  front:-(gait.vx*Math.sin(yaw)+gait.vz*Math.cos(yaw))/6.6,
  x:swayX/.014,y:swayY/.011,air:p.airborne,up:p.vy,low:gait.crouch,scale
 });
 const jump=hand.height;
 const sample=stride.view(p,alpha);
 stepMotion.phase=sample.phase;
 stepMotion.walk=damp(stepMotion.walk,p.airborne?0:speed*(1-gait.slide)*(1-.45*gait.crouch),15,dt);
 stepMotion.run=damp(stepMotion.run,active&&!ads&&!refill&&gait.sprint&&p.move>5.38&&!p.airborne?1:0,12,dt);
 viewAim=damp(viewAim,ads&&!w.scope&&!refill&&!p.melee?1:0,17,dt);
 drawProgress=Math.max(0,drawProgress-dt/poseDuration(key,'draw'));
 swayX=damp(swayX,0,9,dt);swayY=damp(swayY,0,9,dt);
 if(refill||ads||!active||shooting)inspectUntil=0;
 // Hold the last sample while blending out of an interrupted inspection.
 if(inspectUntil>0)inspectPhase=clamp((t-inspectStarted)/poseDuration(key,'inspect'),0,1);
 const focus=inspectPhase;
 inspection=damp(inspection,t<inspectUntil?1:0,t<inspectUntil?17:19,dt);
 if(active){
  if(refill>0){
   if(stepMotion.reload<.224&&refill>=.224)motionSound('shift',key);
   if(stepMotion.reload<.677&&refill>=.677)motionSound('settle',key);
   if(stepMotion.reload<.846&&refill>=.846)motionSound('finish',key);
  }
  if(t<inspectUntil&&p.melee){
   while(inspectBeat<inspectBeats.length&&focus>=inspectBeats[inspectBeat]){
    motionSound('glint',key,inspectBeat++);
   }
  }
 }
 stepMotion.reload=refill;
 const crossover=depart.advance(dt);
 const opts={time:t,shotAge,shotIndex,dim:settings.flare==='dim',motion:scale,lower:crossover,draw:drawProgress,look:inspection,focus,refill,zoom:viewAim,run:stepMotion.run*scale,
  bob:stepMotion.walk*scale,step:stepMotion.phase,slide:sample.slide*scale,jump,hand,swayX:0,swayY:0,recoil:recoil*(1-.66*viewAim),alternate:otherSwing};
 const hit=injury.state;
 if(hit.age<.4&&!lessMotion.matches&&settings.damageFX!=='quiet'){
  const flinch=hit.shock*scale*Math.exp(-hit.age*10)*Math.sin(hit.age*35)*(1-.8*viewAim);
  opts.swayX-=.037*flinch*hit.direction;
  opts.swayY-=.033*flinch;
 }
 opts.swayX+=.012*kick.state.tilt*(1-viewAim);
 weaponGroup.visible=p.alive&&!p.melee&&!(ads&&w.scope);
 const jolt=scale*tremor*Math.exp(-shock*9);
 opts.jump+=.392*jolt*Math.sin(42*shock);
 opts.swayX+=.012*jolt*Math.sin(61*shock);
 opts.swayY-=.032*jolt*Math.sin(37*shock);
 const stage=streakMeter.sync(key,p.alive?p.streak:0,t);
 modelKit.skins.frame(key,t,inspection*Math.sin(Math.PI*focus)+.44*Math.sin(Math.PI*drawProgress),inspection>.08,stage);
 if(weaponGroup.visible)placeGun(modelKit.equip(p.slot),opts);
 closeView.update(match,t,drawProgress,inspection,opts.bob,opts.swayX,opts.swayY,opts);
 tokens3D.update(match,dt,t,weaponGroup,opts);
 for(const a of match.actors){
  if(!a.alive||a.slot!=='crown'||!a.reloadAt||!spentBrass.has(a.id))continue;
  if(1-(a.reloadAt-t)/WEAPONS.crown.reload>=brassRelease){
   castBrass(a,'crown',spentBrass.get(a.id));
   spentBrass.delete(a.id);
  }
 }
 if(crossover&&!p.held&&!p.cast){
  if(weaponGroup.visible)weaponGroup.position.y-=.235*crossover;
  else if(closeView.root.visible){
   closeView.root.position.y-=.235*crossover;
   closeView.left.position.y-=.235*crossover;
  }
 }
}
// Cache the blueprint. Only moving dots and the player's view cone change during a match.
const radar=$('radar').getContext('2d');
let blueprint,radarLevel,coreRoute=null;
const coreGuide=createCoreGuide();
function drawRadar(){
 const c=radar,W=planWidth,H=planHeight,rx=BOUNDS.x+2,rz=BOUNDS.z+2,sx=planX,sz=planZ;
 if(radarLevel!==match.level){
  radarLevel=match.level;blueprint=drawFloorPlan(radarLevel,match.mode==='tactical');
 }
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H);c.drawImage(blueprint,0,0,W,H);
 // Craters are persistent until the next round. A muted ring marks only
 // a real deformation. Scorches on stairs do not change the map.
 for(const pit of world.scars.pits){
  c.beginPath();c.ellipse(sx(pit.x),sz(pit.z),pit.r*W/(2*rx),pit.r*H/(2*rz),0,0,Math.PI*2);
  c.fillStyle='#0c161e';c.fill();c.strokeStyle='#d6ae7d';c.lineWidth=.9;c.stroke();
 }
 if(match.cache)drawCoreRoute(c,match.player,coreRoute,sx,sz);
 if(match.cache)for(const core of match.cache.items)drawCore(c,sx(core.x),sz(core.z),core.team,core.team===-1?6.2:4.5);
 if(match.relay){
  const r=match.relay;
  for(const point of r.seconds<=7&&!r.overtime&&match.limit>r.seconds?[r.point,r.next]:[r.point]){
   const now=point===r.point,col=now?stationColor(r):'#ffffff';
   const x=sx(point.x),y=sz(point.z);
   c.fillStyle=col+(now?'51':'19');c.strokeStyle=col;c.lineWidth=now?1.7:1;
   c.beginPath();c.ellipse(x,y,RELAY.radius*W/(2*rx),RELAY.radius*H/(2*rz),0,0,Math.PI*2);c.fill();c.stroke();
   c.font='bold 10px Arial';c.textAlign='center';c.fillStyle=col;c.fillText(now?point.label:'NEXT',x,y+3);
  }
 }
 for(const s of match.utility.clouds){
  c.beginPath();c.arc(sx(s.x),sz(s.z),s.radius*W/(2*rx),0,Math.PI*2);
  c.fillStyle='rgba(180,222,218,'+.45*s.weight+')';c.fill();
 }
 for(const a of match.actors){
  if(!a.alive)continue;
  const friendly=match.mode!=='dm'&&a.team===0;
  const subject=match.actors[sideline.focus]||match.player;
  if(a.id&&!friendly&&(match.time-a.lastSeen>1||dist(a,subject)>35||subject.dazzle>.19||
      throughMist(match.utility.clouds,{x:a.x,z:a.z,y:a.y+1.2},camera.position)))continue;
  const watched=a===subject;
  const color=watched?'#fff8d6':friendly?'#6bceff':'#ff7652';
  c.save();c.translate(sx(a.x),sz(a.z));c.rotate(watched?-camera.rotation.y:-a.yaw);
  if(watched){
   const cone=c.createRadialGradient(0,0,2,0,0,36);
   cone.addColorStop(0,'#ffe4a785');cone.addColorStop(1,'#ffe4a700');
   c.fillStyle=cone;c.beginPath();c.moveTo(0,0);c.arc(0,0,36,-2.39,-.75);c.fill();
   c.beginPath();c.moveTo(0,-7.7);c.lineTo(5.7,5.9);c.lineTo(0,3.45);c.lineTo(-5.7,5.9);c.closePath();
  }else{c.beginPath();c.arc(0,0,3.7,0,Math.PI*2);}
  c.strokeStyle='#0f1922';c.lineWidth=1.75;c.stroke();c.fillStyle=color;c.fill();
  if(!watched&&friendly){c.fillRect(-1,-6,2,2);}
  c.restore();
 }
 const b=match.bomb;
 if(b&&['planted','dropped'].includes(b.state)){
  c.fillStyle='#ffe689';c.fillRect(sx(b.x)-4,sz(b.z)-4,8,8);
  c.strokeStyle='#432d15';c.strokeRect(sx(b.x)-4,sz(b.z)-4,8,8);
 }
}
function teamDisplay(){
 const tactical=match.mode!=='dm';
 show('teamBlue',tactical);show('teamGold',tactical);
 if(!tactical)return;
 for(const team of [0,1]){
  const count=match.actors.filter(a=>a.team===team&&a.alive).length;
  const el=$(team?'teamGold':'teamBlue');
  if(el.dataset.count===String(count))continue;
  el.dataset.count=String(count);
  el.setAttribute('aria-label',(team?'상대팀 ':'아군 ')+count+'명 생존');
  el.innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i<count?'alive':'out')+'"></i>').join('');
 }
}
function drawScoreboard(){
 $('metric').textContent=match.cache?'코어 점수':match.relay?'거점 체류':match.mode==='dm'?'피해량':'도움';
 const all=[...match.actors].sort((a,b)=>(match.mode!=='dm'?a.team-b.team:0)||(match.cache?b.corePoints-a.corePoints:match.relay?b.stationTime-a.stationTime:0)||b.kills-a.kills||a.deaths-b.deaths);$('scoreRows').innerHTML=all.map(a=>`<tr class="${a.id===0?'you ':''}${!a.alive?'dead':''}"><td>${a.name}<small>${a.id===0?'PLAYER':match.mode==='dm'?'CPU':a.team===0?'ALLY / CPU':'ENEMY / CPU'}</small></td><td>${a.kills}</td><td>${a.deaths}</td><td>${(a.kills/Math.max(1,a.deaths)).toFixed(2)}</td><td>${match.cache?a.corePoints+'점':match.relay?Math.round(a.stationTime)+'초':match.mode==='dm'?a.damageDone:a.assists}</td></tr>`).join('');}
function clock(t){const seconds=Math.ceil(Math.max(0,t));return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
function updateHUD(){teamDisplay();
 if(match.cache){
  coreRoute=coreGuide.update(match);
  coreHUD(match,$,yaw,coreRoute);
 }else station.hud(match);
 const p=match.player,w=WEAPONS[p.slot],ammo=p.ammo[p.slot];$('health').textContent=Math.ceil(p.health);$('healthBar').style.width=p.health+'%';$('armor').textContent=Math.ceil(p.armor);$('mag').textContent=ammo.mag;$('reserve').textContent=ammo.reserve;$('weaponName').textContent=w.name+' / '+w.label;$('money').textContent=match.mode==='tactical'?'$'+Math.floor(p.money).toLocaleString():p.kills+' KILLS · '+p.deaths+' DEATHS';$('modeLabel').textContent=match.cache?(match.cache.overtime?'OVERTIME':'CORE RUSH'):match.relay?(match.relay.overtime?'OVERTIME':'RELAY 5 v 5'):match.mode==='dm'?'DEATHMATCH':match.phase==='buy'?'BUY PHASE':match.bomb?.state==='planted'?'BOMB PLANTED':'TACTICAL 5 v 5';$('scoreLeft').textContent=match.mode==='dm'?p.kills:match.score[0];$('scoreRight').textContent=match.mode==='dm'?Math.max(...match.actors.slice(1).map(a=>a.kills)):match.score[1];$('clock').textContent=clock(match.mode!=='tactical'?match.limit:match.bomb?.state==='planted'?match.bomb.timer:match.phaseTime);$('roundLabel').textContent=match.cache?'FIRST TO '+CACHE.goal:match.relay?'FIRST TO 100':match.mode==='dm'?'FIRST TO 20':`ROUND ${match.round} · ${match.attackTeam===0?'ATTACK':'DEFEND'}`;$('buyHint').style.display=match.mode==='tactical'?'flex':'none';$('location').textContent=locationName(match.level,match.actors[sideline.focus]||p);show('reloadLabel',!!p.reloadAt);
 if(p.reloadAt)$('reloadFill').style.transform='scaleX('+clamp(1-(p.reloadAt-match.time)/w.reload,0,1)+')';$('scope').classList.toggle('nival',p.slot==='nival');
 if(w.scope)$('scopeLabel').textContent=w.name+'　/　'+Math.round(100*Math.tan(settings.fov*Math.PI/360)/Math.tan(w.scope*Math.PI/360))/100+'×';
 $('scope').style.display=ads&&w.scope&&p.alive?'block':'none';$('crosshair').style.display=ads&&w.scope||inspection>.34||!p.alive?'none':'block';$('crosshair').style.setProperty('--gap',(4+p.move*.78+recoil*11)+'px');
 let hint='',active=false,progress=0,title='';
 if(p.alive&&match.mode==='tactical'){
  const b=match.bomb;if(match.phase==='buy')hint='B · 무기 구매 | '+(match.attackTeam===0?'공격팀 · 당신이 폭탄을 운반합니다':'방어팀 · A와 B를 사수하세요');
  else if(match.phase==='live'){
   if(b.state==='carried'&&b.carrier===0){const atSite=match.level.sites.find(s=>dist(p,s)<4.7);hint=atSite?`E를 길게 눌러 ${atSite.name} 구역에 설치 (3초)`:'폭탄 운반 중 · A 또는 B 구역으로 이동';if(p.action>0){active=true;progress=p.action/3;title='폭탄 설치 중';}}
   if(b.state==='dropped'&&p.team===match.attackTeam)hint='떨어진 폭탄을 회수하세요 · 미니맵 노란 사각형';
   if(b.state==='planted'){hint=p.team===match.attackTeam?'폭탄을 지키세요':match.nearObjective(p)?'E를 길게 눌러 해체 (6초)':'폭탄을 찾아 해체하세요';if(b.defuser===0&&b.progress>0){active=true;progress=b.progress/6;title='폭탄 해체 중';}}
  }
 }
 if(p.alive&&match.time<p.invulnerable&&match.phase==='live')hint='재출격 보호 · 공격하거나 던지면 보호가 해제됩니다';
 gearUI(p);
 if(p.held&&p.alive)hint=match.phase==='buy'?'준비 시간 종료 후 투척 가능':'좌클릭으로 던지기　·　우클릭으로 취소';
 if(p.alive&&match.time<emptyGearUntil)hint=emptyGearName+'을 모두 사용했어요';
 $('hint').textContent=hint;show('objective',active);$('objectiveTitle').textContent=title;$('objectiveProgress').style.width=(progress*100)+'%';
 if(!p.alive)sideline.paint(match);
 if(match.time>=noticeUntil)show('notification',false);if(shopOpen){$('shopTimer').textContent='구매 종료까지 '+Math.ceil(match.phaseTime)+'초';}drawRadar();if(!$('scoreboard').classList.contains('hidden'))drawScoreboard();
}
let layoutDirty=false,studioFrame=false,graphicsLost=false,restoreTimer;
const waitForGPU=$('graphicsWait');
waitForGPU.oncancel=e=>e.preventDefault();
$('graphicsRetry').onclick=()=>location.reload();
$('game').addEventListener('webglcontextlost',e=>{
 e.preventDefault();
 if(graphicsLost)return;
 graphicsLost=true;stepAccumulator=0;
 if(started&&match?.phase!=='ended'){
  if(shopOpen){shopOpen=false;show('shop',false);}
  pauseGame();
 }
 if(review.active)review.suspend();
 release();fxAudio.clear();
 $('graphicsWarning').hidden=$('graphicsRetry').hidden=true;
 waitForGPU.showModal();
 restoreTimer=setTimeout(()=>{
  if(graphicsLost)$('graphicsWarning').hidden=$('graphicsRetry').hidden=false;
 },10000);
});
$('game').addEventListener('webglcontextrestored',()=>{
 if(!graphicsLost)return;
 // The renderer has reinitialised its state. Reapply the viewport and
 // quality on the next paint, without replaying missed input or elapsed time.
 clearTimeout(restoreTimer);lastFrame=performance.now();graphicsLost=false;
 layoutDirty=true;renderer.shadowMap.needsUpdate=true;
 waitForGPU.close();
});
function animate(now){
 requestAnimationFrame(animate);
 if(graphicsLost){lastFrame=now;return;}
 if(review.active){
  const resized=layoutDirty;
  if(resized)syncLayout();
  if(!document.hidden){
   renderer.info.reset();
   review.render(Math.max(0,now-lastFrame)/1000,resized);
  }
  lastFrame=now;return;
 }
 if(!layoutDirty&&tour.still){lastFrame=now;return;}
 if(document.hidden||!layoutDirty&&!tour.active&&!practice.active&&(!course.active||course.paused)&&(!started||paused||settingsOpen||match?.phase==='ended')&&now-lastFrame<1000/30)return;
 if(layoutDirty)syncLayout();
 const elapsed=Math.max(0,now-lastFrame)/1000,dt=Math.min(elapsed,.1);lastFrame=now;if(!started||!paused)renderTime+=dt;renderer.info.reset();monitor(now);
 if(tour.active){tour.render(dt,world);return;}
 if(course.active){course.render(elapsed,renderTime);return;}
 if(practice.active){studioFrame=true;practice.render(elapsed);return;}
 if(observer.active){observer.render(dt);return;}
 if(armory.active){studioFrame=true;armory.render(renderTime);return;}
 if(studioFrame){studioFrame=false;renderer.shadowMap.needsUpdate=renderer.shadowMap.enabled;}
 prepareMatch();
 if(started&&match){
  // A pointer event between frames can end a match. Drain the final
  // events even if the loop no longer owes a simulation tick.
  if(match.phase==='ended'&&match.events.length)handleEvents();
  if(!paused&&!settingsOpen&&match.phase!=='ended'){
  stepAccumulator+=dt;
  let count=0;
  while(match.phase!=='ended'&&stepAccumulator>=1/60-1e-8&&count++<6){
   for(const a of match.actors)if(a.id)botModels.get(a.id).view.remember(a);
   kick.tick(1/60);
   if(!shopOpen)updatePlayer(1/60);
   match.update(1/60,{interact:keys.has('KeyE')&&!shopOpen&&match.player.move<.8});
   handleEvents();recorder?.capture();stepAccumulator-=1/60;
  }
  updateModels(dt);updateParticles(dt);prints.update(dt);hitTime=Math.max(0,hitTime-dt);injury.tick(dt,match.player.health);
 }else stepAccumulator=0;
 updateCamera(dt);if(!paused&&!settingsOpen)rack?.stage.view(camera.position,camera.rotation.y);$('hitmarker').style.opacity=hitTime>0?'1':'0';injury.paint(yaw+kick.state.yaw,match.player.health,match.time,!settings.movement,settings.damageFX);if(now>hudAt){hudAt=now+80;updateHUD();}

 station.render(match,yaw);
  beacons.render(match.cache?.items,match.time,surface.floor,lessMotion.matches||!settings.movement);
 const scale=settings.quality==='auto'?adaptive.sample(elapsed,!paused&&!shopOpen&&!settingsOpen&&match.phase==='live'):1;
 const following=botModels.get(sideline.focus)?.g,visible=following?.visible;
 if(following)following.visible=false;
 try{world.render(camera,renderTime,match.utility.clouds,scale,botModels,visibleWave(camera));}
 finally{if(following)following.visible=visible;}
 renderer.clearDepth();
 if(match.player.alive){
  shadeViewModel(dt);
  const reach=burstLight.position.distanceTo(camera.position);
  const power=burstLight.intensity*Math.max(0,1-reach/7.2)**2;
  bounceLight.intensity=Math.min(2.61,power*.157);
  if(power>.003){
   bounceLight.position.copy(burstLight.position).sub(camera.position)
    .applyQuaternion(invLight).normalize().multiplyScalar(.96);
   bounceLight.position.y+=.14;
  }
  const look=currentLevel.id;
  modelKit.reflectedLight((look==='akari'?.59:look==='alpine'?1.18:.88)*(.32+.46*skyCoverage+.22*sunCoverage),
   look==='solara'?.93:look==='orbit'?.16:look==='akari'?.23:.48,yaw);
  renderer.render(viewScene,viewCamera);
  modelKit.reflectedLight();
 }
 }else{
  menuTime+=dt;
  const [x,y,z,a,b,c,fov]=currentLevel.preview,t=menuTime*.18;
  camera.fov=fov;camera.position.set(x+Math.sin(t)*.52,y+.085*Math.sin(t*.71),z+.32*Math.cos(t));
  camera.lookAt(a+.52*Math.sin(t*.65),b,c);camera.updateProjectionMatrix();
  station.render(null);world.render(camera,renderTime);
 }
}
addEventListener('resize',()=>{layoutDirty=true;});
function syncLayout(){
 renderer.setSize(innerWidth,innerHeight);applyQuality();
 camera.aspect=innerWidth/innerHeight;viewCamera.aspect=camera.aspect;
 camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();layoutDirty=false;
}
show('loading',false);show('menu');
function openLink(){
 // A same-tab link can change only the fragment. Respect a match, a timed
 // practice session or an active lap already in progress.
 if(started||settingsOpen||practice.active||observer.active||recap.active||course.active||review.active)return;
 const link=location.hash.slice(1),map=link.replace(/^(?:run|tour)-/,'');
 if(tour.active)tour.close();
 const arena=mapList.includes(map);
 if(armory.active)$('armBack').click();
 if(arena)selectMap(map);
 if(link==='tour'||link.startsWith('tour-')&&arena){startTour();return;}
 if(link==='run'||link.startsWith('run-')&&arena){station.render(null);course.open(currentLevel,world);return;}
 if(link==='replay'){review.open();return;}
 if(link==='audio')openSettings('menu');
 if(['motion','effects','hands','fire','casings','gloves','sound','studio'].includes(link))armory.showcase(link);
 if(link==='crew')armory.portrait();
 if(link==='cache')document.querySelector('[data-mode="cache"]').click();
 if(link==='relay')document.querySelector('[data-mode="relay"]').click();
 if(link==='cpu')$('openLab').click();
 if(link==='range'||link==='practice')$('openRange').click();
 if(['armory','skins','blades'].includes(link))$('openArmory').click();
 if(link==='awaken')armory.awaken();
 if(link==='blades')$('armBlades').click();
}
openLink();
window.addEventListener('hashchange',openLink);
requestAnimationFrame(animate);
// Read-only diagnostics for local QA; no gameplay controls are exposed.
window.breachDiagnostics=()=>({ready:true,graphicsLost,review:review.snapshot(),watching:sideline.focus,renderScale:adaptive.scale,gloves:modelKit.textiles.style,course:course.snapshot(),tour:tour.snapshot(),awakening:{trial:armory.trial,preview:armory.level,match:streakMeter.level},practice:practice.snapshot(),skinFX:modelKit.skins.effects(),dyes:Object.fromEntries([...Object.keys(WEAPONS),'edge'].map(k=>[k,modelKit.skins.dye(k)])),skins:Object.fromEntries([...Object.keys(WEAPONS),'edge'].map(key=>[key,modelKit.skins.get(key)])),gear:match?.player.melee?match.player.blade:match?.player.slot,blade:armory.blade,lastSwing:match?.player.swungAt,
 airborneEffects:airEffects.count(),spatial:rack?.stage.stats(),scars:world.scars.snapshot(),feedback:{loss:injury.state.loss,critical:injury.state.critical>0,arcs:injury.state.marks.filter(m=>m.age<.86).length,chain:kick.state.chain,rise:kick.state.pitch,drift:kick.state.yaw},
 motion:{eye:camera.position.toArray(),speed:gait.speed,sliding:gait.sliding,crouch:gait.crouch,height:match?.player.y,airborne:match?.player.airborne,phase:gait.phase,handSide:settings.handSide,focus:inspection,reload:stepMotion.reload,draw:drawProgress,alternate:otherSwing,preview:armory.preview,casings:armory.active?armory.casingCount:casings.count},
 utility:match?{held:match.player.held,stock:{...match.player.pack},casting:match.player.cast?.kind,
  flying:match.utility.flying.length,clouds:match.utility.clouds.length,dazzle:match.player.dazzle}:null,armory:armory.active,observation:observer.snapshot(),map:currentLevel.id,resources:{...renderer.info.memory},cores:match?.cache?.items.length,mode:tour.active?'tour':course.active?'run':match?.mode||'lobby',phase:match?.phase,round:match?.round,bomb:match?.bomb?{state:match.bomb.state,timer:match.bomb.timer}:null,actors:match?.actors.map(a=>({id:a.id,alive:a.alive,x:a.x,z:a.z,kills:a.kills,health:a.health})),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
