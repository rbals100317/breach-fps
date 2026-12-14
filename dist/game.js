import {fxCeiling,soundRack} from './sound.js';
import {stageMeter,ringChime} from './awakening.js';
import {shotTail,createLightTrails} from './flair.js';
import {createCasings,projectBrass,brassRelease} from './casings.js';
import {createRecap} from './record.js';
import {RELAY} from './relay.js';
import {stationDisplay,stationColor} from './station.js';
import {handDynamics,handExit} from './hands.js';
import {placeGun,poseDuration} from './motion.js';
import {createBursts} from './effects.js';
import {BLADES} from './blades.js';
import {UTILITIES,GEAR_KEYS,throughMist,smokeCloud} from './utility.js';
import {createObserver} from './observer.js';
import {createPractice} from './range.js';
import {createArmory,iconFor} from './armory.js';
import * as THREE from './vendor/three.module.js';
import {Match,WEAPONS,PRIMARY,SIDEARMS,clamp,dist,moveActor} from './core.js';
import {LEVELS,locationName,groundY,BOUNDS} from './maps.js';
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
const bursts=createBursts(THREE,scene,burstLight);
const trails=createLightTrails(THREE,scene);
const brassPoint=new THREE.Vector3(),spentBrass=new Map();
const casings=createCasings(THREE,scene,96);
const tracer=trails.trace;
let tremor=0,shock=1;
function blastWave(event){
 const amount=clamp(1-dist(event,match.player)/13,0,1);
 if(amount<tremor*Math.exp(-shock*9))return;
 tremor=amount;shock=0;
}
const station=stationDisplay(THREE,scene,$);
const viewScene=new THREE.Scene(),viewCamera=new THREE.PerspectiveCamera(58,camera.aspect,.015,5);
const viewLight=new THREE.DirectionalLight(0xfff3d7,3.25),viewAmbient=new THREE.HemisphereLight(0xe1efff,0xbbaf9e,2.07);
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
const fxAudio={start:audioStart,shot:shotSound,clear:()=>rack?.clear()};
const armory=createArmory(THREE,renderer,modelKit,$,show,stageEffect,skinChime,key=>practice.open(key),fxAudio);
const observer=createObserver($,show,()=>({map:currentLevel.id,mode,difficulty:$('difficulty').value}));
const mapList=['alpine','solara','akari','port'];
let currentLevel=LEVELS.alpine,world,solidsMeshes=[],menuTime=0,viewAim=0,drawProgress=0,swayX=0,swayY=0;
try{currentLevel=LEVELS[localStorage.getItem('breach-map')]||LEVELS.alpine;}catch{}
// The collection borrows the loaded map, light rig and particle pool.
// Nothing is spawned in Match. Seeking reconstructs a single instant.
const sampleCamera=new THREE.PerspectiveCamera(36,1,.055,265);
const exhibition=[];
function stageEffect(kind,time,aspect){
 const [x,z]={alpine:[-4,7],port:[-6,9],akari:[0,7],solara:[0,7]}[currentLevel.id];
 const ground=groundY(currentLevel,x,z);
 const age=time-.32,smoke=kind==='smoke';
 const distance=smoke?8.35:6.2;
 const cam=sampleCamera;
 cam.aspect=aspect;
 cam.fov=Math.max(smoke?46:kind==='frag'?41:34,2*Math.atan(.62/aspect)*180/Math.PI);
 cam.position.set(x,ground+(smoke?1.76:1.08),z+distance);
 cam.lookAt(x,ground+(smoke?1.74:kind==='frag'?1.36:1.24),z);
 cam.updateProjectionMatrix();
 const event={kind,x,y:ground+.24,z};
 if(!exhibition.length){
  for(const id of [1,2]){
   const g=modelKit.bot(id,id===2,[]);
   g.g.traverse(part=>{part.castShadow=false;});exhibition.push(g);
  }
 }
 for(const [i,bot] of exhibition.entries()){
  const side=i?1:-1,bx=x+side*2.32,bz=z-.6;
  bot.g.rotation.y=Math.PI+.47*side;
  bot.tick({alive:true,x:bx,y:groundY(currentLevel,bx,bz),z:bz,yaw:Math.PI+.47*side,move:0},1,time);
  scene.add(bot.g);
 }
 bursts.clear();
 if(age>=0){bursts.emit(event,ground,settings.flare==='dim');bursts.update(age);}
 try{
  world.render(cam,time,smoke&&age>=0&&age<10.5?[smokeCloud(event,age)]:[]);
 }finally{
  for(const bot of exhibition)scene.remove(bot.g);
  bursts.clear();
 }
}

function selectMap(id){
 if(started||!mapList.includes(id))return;
 if(!world||id!==currentLevel.id){
  world?.dispose();currentLevel=LEVELS[id];menuTime=0;
  world=createEnvironment(THREE,scene,currentLevel,renderer);
  solidsMeshes=world.solidsMeshes;applyQuality();
  viewLight.color.setHex(id==='akari'?0xbed3fc:id==='alpine'?0xe9f3ff:id==='port'?0xf8f7ee:0xffe4bd);
  rimLight.color.setHex(id==='akari'?0xff9d77:0xcbe1ff);
  viewLight.intensity=id==='akari'?1.94:2.77;
  try{localStorage.setItem('breach-map',id)}catch{}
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
const botModels=new Map(),hitMeshes=[];let weaponGroup=null,weaponKey=null,shotIndex=0,muzzleTimer=0,recoil=0,hitTime=0,hurtTime=0,noticeUntil=0,noticePriority=0,bombBeepAt=0;
const bombModel=new THREE.Group();box(bombModel,0,.13,0,.45,.24,.3,0x353c37);box(bombModel,0,.26,0,.2,.03,.14,new THREE.MeshBasicMaterial({color:0xe97053}));scene.add(bombModel);bombModel.visible=false;

function makeBot(a){
 const model=modelKit.bot(a.id,match.mode!=='dm'&&a.team===0,hitMeshes);
 model.g.traverse(m=>{if(m.material?.isMeshLambertMaterial)m.castShadow=settings.quality==='ultra';});
 scene.add(model.g);botModels.set(a.id,model);model.tick(a,1,0);
}
function clearBots(){
 casings.clear();spentBrass.clear();
 depart.clear();tokens3D.clear();emptyGearUntil=0;
 for(const b of botModels.values())scene.remove(b.g);
 botModels.clear();hitMeshes.length=0;
 trails.clear();tremor=0;shock=1;particles.length=0;sparks.visible=false;bursts.clear();
}
function makeWeapon(key){
 if(weaponGroup)viewRig.remove(weaponGroup);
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
  rack=soundRack(audioCtx,master);
  rack.mix(settings.shotVolume);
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
function stepAudio(phase,pace,landing=false){
 if(audioCtx?.state!=='running'||!noiseBuffer)return;
 const id=currentLevel.id,wet=id==='akari',snow=id==='alpine';
 const when=audioCtx.currentTime,fall=landing?1.7:1;
 const gain=(.075+.095*pace)*fall;
 const src=audioCtx.createBufferSource(),pan=audioCtx.createStereoPanner();
 const filter=audioCtx.createBiquadFilter(),env=audioCtx.createGain();
 src.buffer=noiseBuffer;
 src.playbackRate.value=(snow?.58:wet?.8:.95)+.06*Math.sin(phase*4.3);
 filter.type='bandpass';filter.Q.value=.67;
 filter.frequency.setValueAtTime(wet?2460:snow?1580:id==='solara'?960:715,when);
 filter.frequency.exponentialRampToValueAtTime(wet?710:206,when+.089);
 env.gain.setValueAtTime(.001,when);
 env.gain.exponentialRampToValueAtTime(gain,when+.007);
 env.gain.exponentialRampToValueAtTime(.001,when+(wet?.151:.125));
 pan.pan.value=landing?0:Math.sin(phase)*.28;
 src.connect(filter);filter.connect(env);env.connect(pan);pan.connect(master);
 src.start(when);src.stop(when+.165);
 tone(landing?109:78,.085*fall,.035*fall,'triangle',37);
}
function shotSound(key,distance=0){
 if(!distance&&audioCtx&&audioCtx.state!=='running')audioStart(key);
 rack?.shot(key,distance);
}

let match=null,mode='dm',paused=false,shopOpen=false,settingsOpen=false,settingsBack='menu',started=false,locked=false,dragLook=false,ads=false,yaw=0,pitch=0,velocity={x:0,z:0},crouch=0,matchConfig=null;
let inspectUntil=0,inspection=0,stairEase=0,inspectStarted=-10,inspectBeat=0,otherSwing=false,inspectPhase=0;
const wrists=handDynamics(),depart=handExit(THREE,viewRig);
const stepMotion={phase:0,walk:0,run:0,inAir:false,land:-1,reload:0};
let keys=new Set(),shooting=false,mousePressed=false,stepAccumulator=0,lastFrame=performance.now(),renderTime=0,hudAt=0;
let settings={handSide:'right',movement:100,sensitivity:1,volume:.6,shotVolume:1,quality:'high',fov:75,modelSize:100,stats:'off',flare:'dim'};
try{settings={...settings,...JSON.parse(localStorage.getItem('breach-settings')||'{}')};}catch{}
delete settings.brassVolume;
const fields=['sensitivity','volume','shotVolume','quality','fov','modelSize','stats','flare','movement','handSide'];
for(const id of fields)$(id).value=settings[id];
function setDisplay(){
 viewRig.scale.x=settings.handSide==='left'?-1:1;
 for(const key of ['volume','shotVolume'])settings[key]=Number($(key).value);
 volume=settings.volume;
 rack?.mix(settings.shotVolume);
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
function applyQuality(){
 const q=$('quality').value;
 const maxPixels=q==='low'?1450000:q==='ultra'?8294400:3200000;
 const ratio=Math.sqrt(maxPixels/(innerWidth*innerHeight));
 renderer.setPixelRatio(Math.min(ratio,q==='low'?.84:Math.min(devicePixelRatio,q==='ultra'?2:1.35)));
 world.configure(q);
 for(const b of botModels.values())b.g.traverse(m=>{if(m.material?.isMeshLambertMaterial)m.castShadow=q==='ultra';});
}
setDisplay();
selectMap(currentLevel.id);
const practice=createPractice(THREE,renderer,modelKit,$,show,settings,fxAudio,tone,skinChime);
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
 $('fps').textContent=Math.round(frameCount*1000/(now-frameStart))+' FPS   /   '+renderer.domElement.width+' × '+renderer.domElement.height;
 frameCount=0;frameStart=now;
}

function notice(title,sub='',duration=3,labelText='FIELD REPORT',priority=1){if(match&&match.time<noticeUntil&&priority<noticePriority)return;$('noticeTitle').textContent=title;$('noticeSub').textContent=sub;$('noticeLabel').textContent=labelText;show('notification');noticeUntil=(match?.time||0)+duration;noticePriority=priority;}
function resetInputs(){
 keys.clear();
 if(!paused||!started){inspectUntil=0;inspection=0;}
 shooting=false;mousePressed=false;ads=false;velocity.x=velocity.z=0;
}
function capture(){audioStart(match?.player.slot);try{const p=$('game').requestPointerLock();p?.catch(()=>{if(!match||!started)return;dragLook=true;notice('마우스를 움직여 시점을 조작하세요','이 브라우저에서는 마우스 고정이 제한됩니다.',5);});}catch{dragLook=true;}}
function release(){if(document.pointerLockElement)document.exitPointerLock();resetInputs();}
function startGame(){streakMeter.reset();document.activeElement?.blur();matchConfig={mode,map:currentLevel.id,difficulty:$('difficulty').value,weapon:$('loadout').value,sidearm:$('sidearm').value,blade:armory.blade};match=new Match(matchConfig);showBladeSlot(match.player.blade);started=true;paused=false;stepAccumulator=0;noticeUntil=0;noticePriority=0;hitTime=0;hurtTime=0;ads=false;dragLook=false;camera.fov=settings.fov;hudAt=0;shopOpen=false;settingsOpen=false;clearBots();for(const a of match.actors)if(a.id)makeBot(a);yaw=match.player.yaw;pitch=0;stairEase=0;recoil=0;crouch=0;makeWeapon(match.player.slot);for(const id of ['menu','results','pause','shop','settings','death','scoreboard'])show(id,false);show('hud');$('feed').innerHTML='';resetInputs();capture();handleEvents();radarLevel=null;station.hud(match);
 if(mode==='relay')notice('5 대 5  ·  거점전','거점을 단독 점유하세요 · 초당 1점 · 100점 선승',3,'RELAY');
 if(mode==='dm')notice(currentLevel.ko+'  ·  개인전','먼저 20킬을 달성하세요',2,'DEATHMATCH');}
function lobby(){fxAudio.clear();streakMeter.reset();closeView.reset();started=false;paused=false;shopOpen=false;match=null;release();clearBots();bombModel.visible=false;for(const id of ['hud','results','pause','shop','settings','scoreboard'])show(id,false);show('menu');recap.update();}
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
function openSettings(back){settingsBack=back;settingsOpen=true;show('settings');if(started){paused=true;release();show('pause',false);}}
function closeSettings(){settingsOpen=false;show('settings',false);if(settingsBack==='pause')show('pause');}
const recap=createRecap($,show,clock);
recap.update();
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{mode=btn.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>{const selected=b===btn;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});});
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
 muzzleTimer=0;viewAim=0;recoil=0;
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
function itemSound(e){
 if(e.type==='cast'&&e.actor===0){tone(193,.12,.044,'triangle',376);return;}
 if(e.type==='toss'&&e.actor===0){tone(296,.15,.052,'triangle',57);return;}
 if(!['bounce','burst'].includes(e.type))return;
 const gain=Math.max(0,1-dist(e,match.player)/38);
 if(e.type==='bounce'){if(gain)tone(357,.07,.046*gain,'triangle',114);return;}
 bursts.emit(e,groundY(match.level,e.x,e.z),settings.flare==='dim');
 if(!gain)return;
 if(e.kind==='frag'){
  blastWave(e);
  tone(126,.48,.31*gain,'triangle',27);tone(71,.57,.24*gain,'sine',22);
 }else if(e.kind==='flash')tone(597,.28,.07*gain,'sine',366);
 else tone(194,.3,.085*gain,'triangle',39);
 if(!audioCtx||audioCtx.state!=='running')return;
 const noise=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),amp=audioCtx.createGain();
 noise.buffer=noiseBuffer;
 noise.playbackRate.value=e.kind==='smoke'?.16:e.kind==='frag'?.42:.91;
 filter.type=e.kind==='smoke'?'highpass':'lowpass';filter.frequency.value=e.kind==='frag'?1440:1950;
 amp.gain.value=(e.kind==='frag'?.61:.19)*gain;
 noise.connect(filter);filter.connect(amp);amp.connect(master);noise.start();
}

document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===$('game');if(!locked&&started&&!paused&&!shopOpen&&!settingsOpen&&match.phase!=='ended')pauseGame();});
document.addEventListener('pointerlockerror',()=>{dragLook=true;});
document.addEventListener('contextmenu',e=>{if(started)e.preventDefault();});
document.addEventListener('keydown',e=>{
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
  if(e.code==='ArrowRight')cycleMap(1);
  if(e.code==='ArrowLeft')cycleMap(-1);
  if(e.code==='Enter'&&e.target.tagName!=='BUTTON')startGame();
 }
 return;}if(['Space','Tab','KeyW','KeyA','KeyS','KeyD','ControlLeft','ShiftLeft'].includes(e.code))e.preventDefault();if(e.code==='Escape'){if(settingsOpen)closeSettings();else if(shopOpen)toggleShop(false);else if(paused)resume();else pauseGame();return;}if(e.code==='KeyB'&&!e.repeat&&!paused&&!settingsOpen){toggleShop(!shopOpen);return;}if(paused||shopOpen||settingsOpen||match.phase==='ended')return;keys.add(e.code);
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
   recoil=emptyGearUntil=0;ads=shooting=mousePressed=false;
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
 if(!started||paused||shopOpen||settingsOpen||match.phase==='ended'||!match.player.alive)return;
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
// Reusable particle pool for dust, flying grit, flashes and round-end effects.
const particleMax=240,particles=[],sparkGeometry=new THREE.BufferGeometry();
const sparkPositions=new THREE.BufferAttribute(new Float32Array(particleMax*3),3).setUsage(THREE.DynamicDrawUsage);
const sparkColors=new THREE.BufferAttribute(new Float32Array(particleMax*3),3).setUsage(THREE.DynamicDrawUsage);
const sparkSizes=new THREE.BufferAttribute(new Float32Array(particleMax),1).setUsage(THREE.DynamicDrawUsage);
sparkGeometry.setAttribute('position',sparkPositions);sparkGeometry.setAttribute('tint',sparkColors);sparkGeometry.setAttribute('radius',sparkSizes);
const sparkMat=new THREE.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{scale:{value:innerHeight}},
 vertexShader:'attribute vec3 tint;attribute float radius;varying vec3 colour;uniform float scale;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(radius*scale/-p.z,.75,124.);gl_Position=projectionMatrix*p;colour=tint;}',
 fragmentShader:'varying vec3 colour;void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(colour,1.-smoothstep(.07,.25,dot(p,p)));\n#include <colorspace_fragment>\n}'
});
const sparks=new THREE.Points(sparkGeometry,sparkMat);sparks.frustumCulled=false;sparks.visible=false;scene.add(sparks);
function impact(p,type='dust',direction){
 const big=type==='burst',lit=type==='light'||big;
 const count=big?74:lit?6:18;
 for(let i=0;i<count&&particles.length<particleMax;i++){
  const v=new THREE.Vector3(Math.random()-.5,Math.random()-.36,Math.random()-.5).normalize();
  if(direction&&v.dot(direction)>0)v.reflect(direction);
  v.multiplyScalar((.3+Math.random())*(big?7:lit?.52:1.48));
  const color=new THREE.Color(lit?(i%3?0xffbb50:0xffedbd):i%4?0xb1a18b:0x494438);
  particles.push({p:p.clone(),v,color,t:0,life:big?.42+Math.random()*.45:lit?.064:.15+Math.random()*.18,r:(.6+Math.random())*(big?.32:lit?.098:.025)});
 }
}
function updateParticles(dt){
 casings.advance(dt,match.level);
 bursts.update(dt);trails.step(dt);shock=Math.min(1,shock+dt);
 renderer.getDrawingBufferSize(trails.size);
 sparkMat.uniforms.scale.value=innerHeight*renderer.getPixelRatio();
 let n=0;
 for(let j=particles.length-1;j>=0;j--){
  const a=particles[j];a.t+=dt;
  if(a.t>=a.life){particles.splice(j,1);continue;}
  a.p.addScaledVector(a.v,dt);a.v.y-=dt*5.4;
  if(a.p.y<.015){a.p.y=.015;a.v.y=Math.abs(a.v.y)*.35;}
  const t=1-a.t/a.life;
  sparkPositions.setXYZ(n,a.p.x,a.p.y,a.p.z);
  sparkColors.setXYZ(n,a.color.r,a.color.g,a.color.b);
  sparkSizes.setX(n,a.r*Math.sqrt(t));n++;
 }
 sparkGeometry.setDrawRange(0,n);sparks.visible=n>0;
 if(n)sparkPositions.needsUpdate=sparkColors.needsUpdate=sparkSizes.needsUpdate=true;
}
function shoot(){if(!match||paused||shopOpen||settingsOpen||!match.player.alive)return;const p=match.player,w=WEAPONS[p.slot];if(!match.fire(p))return;
 // Play the local attack on the accepted input, before the frame's scene work.
 shotSound(p.slot);inspectUntil=0;
 updateCamera(0);camera.updateMatrixWorld();const spread=w.spread*(ads?.35:1)*(p.move>2?3:1)*(crouch>.5?.6:1)+(w.scope&&!ads?.045:0);ray.setFromCamera({x:(Math.random()-.5)*spread,y:(Math.random()-.5)*spread},camera);
 const targets=hitMeshes.filter(m=>match.actors[m.userData.actor]?.alive);scene.updateMatrixWorld(true);const hits=ray.intersectObjects([...solidsMeshes,...targets],false);const hit=hits[0];const end=hit?hit.point:ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(85));tracer(ray.ray.origin.clone().add(new THREE.Vector3(.15,-.13,0).applyQuaternion(camera.quaternion)),end);
 if(hit){if(hit.object.userData.actor!==undefined){const target=match.actors[hit.object.userData.actor],head=hit.object.userData.head;match.damage(target,w.damage*(head?w.head:1),p,head);}if(hit.object.userData.actor===undefined)impact(end,'dust',ray.ray.direction);}
 pitch=clamp(pitch+w.kick*(ads?.65:1),-1.5,1.5);yaw+=(Math.random()-.5)*w.kick*.45;recoil=clamp(.49+w.kick*24,.65,1.7);muzzleTimer=shotTail;shotIndex++;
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
 if(e.type==='shot'){
  if(e.weapon==='crown')spentBrass.set(e.actor,Math.min(WEAPONS.crown.mag,(spentBrass.get(e.actor)||0)+1));
  else castBrass(match.actors[e.actor],e.weapon,1);
 }
 if(e.type==='spawn')spentBrass.delete(e.actor);
 if(e.type==='round'){casings.clear();spentBrass.clear();}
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
 if(e.type==='spawn'&&e.actor===0){muzzleTimer=recoil=0;depart.clear();wrists.reset();Object.assign(stepMotion,{phase:0,walk:0,run:0,inAir:false,land:-1,reload:0});closeView.reset();otherSwing=true;swayX=swayY=0;drawProgress=1;inspectUntil=inspection=emptyGearUntil=0;crouch=0;yaw=match.player.yaw;pitch=0;stairEase=0;ads=false;shooting=false;velocity.x=velocity.z=0;show('death',false);if(weaponKey!==match.player.slot)makeWeapon(match.player.slot);}
 if(e.type==='shot'&&e.actor){const a=match.actors[e.actor];shotSound(e.weapon,Math.max(.01,dist(a,match.player)));if(a.target!==null){const target=match.actors[a.target];if(target){
   const from=botModels.get(a.id).highlight();
   bursts.glint(from,settings.flare==='dim');impact(from,'light');
   tracer(from,new THREE.Vector3(target.x,(target.y||0)+1.2,target.z),0xf6bd79,.045);
  }}}
 if(e.type==='reload'&&e.actor===0){ads=false;inspectUntil=0;stepMotion.reload=0;motionSound('shift',match.player.slot);}
 if(e.type==='hit'){if(e.attacker===0&&e.actor!==e.attacker){hitTime=.14;$('hitmarker').style.color=e.head?'#f9bb78':'#fff';tone(e.head?1300:900,.035,.045);}if(e.actor===0){hurtTime=.35;tone(65,.15,.15,'triangle');}}
 if(e.type==='kill'&&e.assists?.includes(0))notice('처치 도움',match.actors[e.actor].name,1.3,'ASSIST',0);
 if(e.type==='kill'){const a=match.actors[e.attacker],victim=match.actors[e.actor],row=document.createElement('div');row.className='kill'+(e.attacker===0?' player':'');row.innerHTML=`<span>${a.name}</span><em>${(WEAPONS[e.weapon]||UTILITIES[e.weapon]||BLADES[e.weapon]).name}${e.head?' ⊕':''}</em><b>${victim.name}</b>`;$('feed').prepend(row);while($('feed').children.length>5)$('feed').lastChild.remove();setTimeout(()=>row.remove(),6000);if(e.attacker===0&&e.actor!==0){tone(500,.15,.12,'sine',950);notice(e.head?'HEADSHOT':'적 처치',match.mode==='tactical'?`${victim.name} · +$300`:`${victim.name} · ${a.streak}연속 처치`,1.5,'CONFIRMED',0);}if(e.actor===0){ads=false;show('death');$('death').innerHTML=match.mode!=='tactical'?'재출격 대기<small>잠시 후 전장으로 복귀합니다</small>':'전투 불능<small>아군의 전투를 관전합니다 · 다음 라운드에 복귀</small>';}}
 if(e.type==='round'){bursts.clear();noticeUntil=0;noticePriority=0;notice(`ROUND ${e.round} · ${e.attackTeam===0?'공격':'방어'}`,e.attackTeam===0?'A 또는 B 구역에서 E를 길게 눌러 설치하세요.':'구역을 방어하고 설치된 폭탄을 해체하세요.',4,e.round===7?'SIDE SWITCH / 공수 교대':'B 키로 무기 구매',2);bombBeepAt=0;}
 if(e.type==='live'){if(shopOpen){shopOpen=false;show('shop',false);capture();}notice('작전 개시',match.attackTeam===0?'폭탄을 운반하고 구역을 확보하세요.':'A · B 구역을 방어하세요.',2,'LIVE',3);tone(440,.2,.1,'sine',660);}
 if(e.type==='plant'){notice('폭탄이 설치되었습니다',`${e.site} 구역 · 40초 후 폭발`,5,'BOMB PLANTED',4);tone(740,.3,.1);}
 if(e.type==='pickup'&&e.actor===0)notice('폭탄을 획득했습니다','A 또는 B 구역으로 이동하세요.',2);
 if(e.type==='drop')notice('폭탄이 떨어졌습니다','공격팀은 폭탄에 다가가 회수할 수 있습니다.',2);
 if(e.type==='roundEnd'){notice(e.team===0?'라운드 승리':'라운드 패배',e.reason,5,`${match.score[0]} — ${match.score[1]}`,5);tone(e.team===0?660:220,.4,.12,'triangle');show('objective',false);}
 if(e.type==='explode'){
  const {x,z}=match.bomb,ground=groundY(match.level,x,z);
  const blast={kind:'frag',x,z,y:ground+.45};
  bursts.emit(blast,ground,settings.flare==='dim');
  blastWave(blast);impact(new THREE.Vector3(x,blast.y,z),'burst');
  tone(45,.8,.5,'sawtooth',18);hurtTime=.5;
 }
 if(e.type==='station'){notice('거점 '+match.relay.point.label+' 활성화',match.relay.point.name,2,'RELAY');tone(622,.13,.07);}
 if(e.type==='overtime')notice('연장전','30초 안에 먼저 득점한 팀이 승리합니다',3,'OVERTIME');
 if(e.type==='matchEnd')endScreen();
 }}
function endScreen(){
 shopOpen=false;release();
 for(const id of ['shop','pause','scoreboard','hud'])show(id,false);
 recap.storeMatch(match);
}

function updatePlayer(dt){const p=match.player;if(!p.alive||match.phase==='ended')return;const movingAllowed=match.phase==='live';crouch=THREE.MathUtils.damp(crouch,keys.has('ControlLeft')||keys.has('KeyC')?1:0,12,dt);p.crouch=crouch;const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),norm=Math.max(1,Math.hypot(forward,strafe));const sprint=keys.has('ShiftLeft')&&!ads&&forward>0;const speed=crouch>.5?2.3:ads?3.3:sprint?7.1:5.1;const vx=(-Math.sin(yaw)*forward+Math.cos(yaw)*strafe)/norm*speed,vz=(-Math.cos(yaw)*forward-Math.sin(yaw)*strafe)/norm*speed;
 velocity.x=THREE.MathUtils.damp(velocity.x,movingAllowed?vx:0,15,dt);velocity.z=THREE.MathUtils.damp(velocity.z,movingAllowed?vz:0,15,dt);p.move=Math.hypot(velocity.x,velocity.z);p.yaw=yaw;
 if(movingAllowed){
  const previous=p.y;
  movePlayer(dt);
  const floor=groundY(match.level,p.x,p.z);
  if(keys.has('Space')&&!p.airborne&&crouch<.2){p.vy=6.1;p.airborne=true;keys.delete('Space');}
  if(p.airborne){
   p.vy-=17*dt;p.y+=p.vy*dt;
   if(p.y<=floor){p.y=floor;p.vy=0;p.airborne=false;}
  }else{
   p.y=floor;stairEase=clamp(stairEase+previous-p.y,-.17,.17);
  }
  stairEase=THREE.MathUtils.damp(stairEase,0,23,dt);
 }
 if(shooting&&!p.melee&&WEAPONS[p.slot].auto&&(!sprint||p.move<2))shoot();

}
// Shared collision keeps the first-person camera and CPU movement consistent.
function movePlayer(dt){moveActor(match.player,velocity.x*dt,velocity.z*dt,match.level);}
function updateCamera(dt){if(!match)return;let p=match.player;if(!p.alive&&match.mode==='tactical'){const ally=match.actors.find(a=>a.alive&&a.team===0);if(ally){camera.position.set(ally.x,ally.y+2.04,ally.z);camera.rotation.set(-.079,ally.yaw,0,'YXZ');camera.fov=76;camera.updateProjectionMatrix();return;}}const bob=p.alive&&p.move>1&&!p.airborne?Math.sin(stepMotion.phase*2)*settings.movement*.00022*Math.min(p.move/5,1):0;camera.position.set(p.x,Math.max(.4,(p.y||0)+stairEase+1.64-crouch*.6)+bob,p.z);camera.rotation.set(pitch,yaw,Math.sin(stepMotion.phase)*settings.movement*.00003*stepMotion.walk,'YXZ');const targetFov=ads&&p.alive?(WEAPONS[p.slot].scope||54):settings.fov;camera.fov=dt?THREE.MathUtils.damp(camera.fov,targetFov,14,dt):camera.fov;camera.updateProjectionMatrix();}
function updateModels(dt){
 const dir=yaw-.77;viewLight.position.set(Math.sin(dir)*2,3,Math.cos(dir)*2);
 for(const a of match.actors)if(a.id)botModels.get(a.id).tick(a,dt,renderTime);
 const b=match.bomb;bombModel.visible=!!b&&['dropped','planted'].includes(b.state);if(bombModel.visible){bombModel.position.set(b.x,groundY(match.level,b.x,b.z)+.02,b.z);bombModel.children[1].material.color.setHex(Math.sin(renderTime*9)>0?0xff6848:0x632f23);}
 if(b?.state==='planted'&&match.phase==='live'&&match.time>bombBeepAt){bombBeepAt=match.time+clamp(b.timer/40,.15,1);tone(1450,.07,.09);}
 if(weaponKey!==match.player.slot)makeWeapon(match.player.slot);recoil=THREE.MathUtils.damp(recoil,0,15,dt);
 const shotAge=muzzleTimer>0?shotTail-muzzleTimer:-1;muzzleTimer=Math.max(0,muzzleTimer-dt);

 const p=match.player,t=match.time,w=WEAPONS[p.slot],key=p.melee?p.blade:p.slot;
 const refill=p.reloadAt?clamp(1-(p.reloadAt-t)/w.reload,0,1):0;
 const damp=THREE.MathUtils.damp;
 const active=p.alive&&!p.held&&!p.cast;
 const speed=Math.min(1,p.move/5);
 if(p.airborne)stepMotion.inAir=true;
 else if(stepMotion.inAir){stepMotion.inAir=false;stepMotion.land=t;if(p.alive)stepAudio(0,speed,true);}
 const scale=clamp(Number(settings.movement)/100,0,1.3);
 const hand=wrists.advance(dt,{
  side:(velocity.x*Math.cos(yaw)-velocity.z*Math.sin(yaw))/5.3,
  front:-(velocity.x*Math.sin(yaw)+velocity.z*Math.cos(yaw))/6.6,
  x:swayX/.014,y:swayY/.011,air:p.airborne,up:p.vy,low:crouch,scale
 });
 const jump=hand.height;
 const strideBefore=Math.floor(stepMotion.phase/Math.PI+.5);
 stepMotion.phase+=dt*(3.46+Math.min(7.3,p.move)*.89);
 if(p.alive&&!p.airborne&&p.move>2&&t-stepMotion.land>.16&&
    Math.floor(stepMotion.phase/Math.PI+.5)!==strideBefore)stepAudio(stepMotion.phase,speed);
 stepMotion.walk=damp(stepMotion.walk,p.airborne?0:speed,12,dt);
 stepMotion.run=damp(stepMotion.run,active&&!ads&&!refill&&p.move>5.45?1:0,10,dt);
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
  bob:stepMotion.walk*scale,step:stepMotion.phase,jump,hand,swayX:0,swayY:0,recoil,alternate:otherSwing};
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
let blueprint,radarLevel;
function drawRadar(){
 const c=radar,W=200,H=220,rx=BOUNDS.x+2,rz=BOUNDS.z+2,sx=x=>(x+rx)/(2*rx)*W,sz=z=>(z+rz)/(2*rz)*H;
 if(radarLevel!==match.level){
  radarLevel=match.level;blueprint=document.createElement('canvas');blueprint.width=400;blueprint.height=440;
  const d=blueprint.getContext('2d');d.scale(2,2);
  d.fillStyle='#15202bea';d.fillRect(0,0,W,H);
  d.fillStyle='#415058';d.fillRect(sx(-BOUNDS.x),sz(-BOUNDS.z),sx(BOUNDS.x)-sx(-BOUNDS.x),sz(BOUNDS.z)-sz(-BOUNDS.z));
  d.lineWidth=.6;
  for(const t of radarLevel.stairs){
   for(const step of t.steps){
    d.strokeStyle='#dec790b3';d.strokeRect(sx(step.x-step.w/2),sz(step.z-step.d/2),step.w/(2*rx)*W,step.d/(2*rz)*H);
   }
  }
  for(const b of radarLevel.solids){
   const wall=b.type==='wall',large=b.type==='building'||b.type==='wing'||wall;
   d.fillStyle=large?'#192632':'#263443';
   d.strokeStyle=wall?'#a7becc':'#9baab2';
   const x=sx(b.x-b.w/2),y=sz(b.z-b.d/2),w=b.w/(2*rx)*W,h=b.d/(2*rz)*H;
   d.fillRect(x,y,w,h);d.strokeRect(x,y,w,h);
   if(!large){
    d.strokeStyle='#8ba8bd66';d.beginPath();d.moveTo(x,y);d.lineTo(x+w,y+h);d.moveTo(x+w,y);d.lineTo(x,y+h);d.stroke();
   }
  }
  for(const {open:b} of radarLevel.galleries){
   d.fillStyle='#91cccc4d';d.fillRect(sx(b.x-b.w/2),sz(b.z-b.d/2),b.w/(2*rx)*W,b.d/(2*rz)*H);
  }
  d.font='bold 16px Arial';d.textAlign='center';
  if(!match.relay)for(const s of radarLevel.sites){
   const x=sx(s.x),y=sz(s.z),color=s.name==='A'?'#ffbd66':'#80dfef';
   d.fillStyle=color+'32';d.strokeStyle=color;d.lineWidth=1;
   d.beginPath();d.ellipse(x,y,4.7*W/(2*rx),4.7*H/(2*rz),0,0,Math.PI*2);d.fill();d.stroke();
   d.fillStyle=color;d.fillText(s.name,x,y+5);
  }
 }
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H);c.drawImage(blueprint,0,0,W,H);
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
  if(a.id&&!friendly&&(match.time-a.lastSeen>1||dist(a,match.player)>35||match.player.dazzle>.19||
      throughMist(match.utility.clouds,{x:a.x,z:a.z,y:a.y+1.2},camera.position)))continue;
  const color=a.id===0?'#fff8d6':friendly?'#6bceff':'#ff7652';
  c.save();c.translate(sx(a.x),sz(a.z));c.rotate(a.id?-a.yaw:-yaw);
  if(!a.id){
   const cone=c.createRadialGradient(0,0,2,0,0,36);
   cone.addColorStop(0,'#ffe4a785');cone.addColorStop(1,'#ffe4a700');
   c.fillStyle=cone;c.beginPath();c.moveTo(0,0);c.arc(0,0,36,-2.39,-.75);c.fill();
   c.beginPath();c.moveTo(0,-7.7);c.lineTo(5.7,5.9);c.lineTo(0,3.45);c.lineTo(-5.7,5.9);c.closePath();
  }else{c.beginPath();c.arc(0,0,3.7,0,Math.PI*2);}
  c.strokeStyle='#0f1922';c.lineWidth=1.75;c.stroke();c.fillStyle=color;c.fill();
  if(a.id&&friendly){c.fillRect(-1,-6,2,2);}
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
 $('metric').textContent=match.relay?'거점 체류':match.mode==='dm'?'피해량':'도움';
 const all=[...match.actors].sort((a,b)=>(match.mode!=='dm'?a.team-b.team:0)||(match.relay?b.stationTime-a.stationTime:0)||b.kills-a.kills||a.deaths-b.deaths);$('scoreRows').innerHTML=all.map(a=>`<tr class="${a.id===0?'you ':''}${!a.alive?'dead':''}"><td>${a.name}<small>${a.id===0?'PLAYER':match.mode==='dm'?'CPU':a.team===0?'ALLY / CPU':'ENEMY / CPU'}</small></td><td>${a.kills}</td><td>${a.deaths}</td><td>${(a.kills/Math.max(1,a.deaths)).toFixed(2)}</td><td>${match.relay?Math.round(a.stationTime)+'초':match.mode==='dm'?a.damageDone:a.assists}</td></tr>`).join('');}
function clock(t){const seconds=Math.ceil(Math.max(0,t));return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
function updateHUD(){teamDisplay();station.hud(match);const p=match.player,w=WEAPONS[p.slot],ammo=p.ammo[p.slot];$('health').textContent=Math.ceil(p.health);$('healthBar').style.width=p.health+'%';$('armor').textContent=Math.ceil(p.armor);$('mag').textContent=ammo.mag;$('reserve').textContent=ammo.reserve;$('weaponName').textContent=w.name+' / '+w.label;$('money').textContent=match.mode==='tactical'?'$'+Math.floor(p.money).toLocaleString():p.kills+' KILLS · '+p.deaths+' DEATHS';$('modeLabel').textContent=match.relay?(match.relay.overtime?'OVERTIME':'RELAY 5 v 5'):match.mode==='dm'?'DEATHMATCH':match.phase==='buy'?'BUY PHASE':match.bomb?.state==='planted'?'BOMB PLANTED':'TACTICAL 5 v 5';$('scoreLeft').textContent=match.mode==='dm'?p.kills:match.score[0];$('scoreRight').textContent=match.mode==='dm'?Math.max(...match.actors.slice(1).map(a=>a.kills)):match.score[1];$('clock').textContent=clock(match.mode!=='tactical'?match.limit:match.bomb?.state==='planted'?match.bomb.timer:match.phaseTime);$('roundLabel').textContent=match.relay?'FIRST TO 100':match.mode==='dm'?'FIRST TO 20':`ROUND ${match.round} · ${match.attackTeam===0?'ATTACK':'DEFEND'}`;$('buyHint').style.display=match.mode==='tactical'?'flex':'none';$('location').textContent=locationName(match.level,p);show('reloadLabel',!!p.reloadAt);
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
 if(!p.alive&&match.mode!=='tactical')$('death').innerHTML=`재출격 ${Math.max(0,Math.ceil(p.respawnAt-match.time))}<small>다음 교전에서 역전하세요</small>`;
 if(match.time>=noticeUntil)show('notification',false);if(shopOpen){$('shopTimer').textContent='구매 종료까지 '+Math.ceil(match.phaseTime)+'초';}drawRadar();if(!$('scoreboard').classList.contains('hidden'))drawScoreboard();
}
let layoutDirty=false,studioFrame=false;
function animate(now){
 requestAnimationFrame(animate);
 if(document.hidden||!layoutDirty&&!practice.active&&(!started||paused||settingsOpen||match?.phase==='ended')&&now-lastFrame<1000/30)return;
 if(layoutDirty)syncLayout();
 const elapsed=Math.max(0,now-lastFrame)/1000,dt=Math.min(elapsed,.1);lastFrame=now;if(!started||!paused)renderTime+=dt;renderer.info.reset();monitor(now);
 if(practice.active){studioFrame=true;practice.render(elapsed);return;}
 if(observer.active){observer.render(dt);return;}
 if(armory.active){studioFrame=true;armory.render(renderTime);return;}
 if(studioFrame){studioFrame=false;renderer.shadowMap.needsUpdate=renderer.shadowMap.enabled;}
 if(started&&match){if(!paused&&!settingsOpen&&match.phase!=='ended'){
  stepAccumulator+=dt;let count=0;while(stepAccumulator>=1/60&&count++<6){if(!shopOpen)updatePlayer(1/60);match.update(1/60,{interact:keys.has('KeyE')&&!shopOpen&&match.player.move<.8});handleEvents();stepAccumulator-=1/60;}
  updateModels(dt);updateParticles(dt);hitTime=Math.max(0,hitTime-dt);hurtTime=Math.max(0,hurtTime-dt);
 }else stepAccumulator=0;
 updateCamera(dt);$('hitmarker').style.opacity=hitTime>0?'1':'0';$('hurt').style.opacity=String(hurtTime*1.4);if(now>hudAt){hudAt=now+80;updateHUD();}

 station.render(match,yaw);
 world.render(camera,renderTime,match.utility.clouds);renderer.clearDepth();
 if(match.player.alive)renderer.render(viewScene,viewCamera);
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
if(['#motion','#effects','#hands','#fire','#casings','#gloves'].includes(location.hash))armory.showcase(location.hash.slice(1));
if(location.hash==='#crew')armory.portrait();
if(location.hash==='#relay')document.querySelector('[data-mode="relay"]').click();
if(location.hash==='#cpu')$('openLab').click();
if(location.hash==='#range'||location.hash==='#practice')$('openRange').click();
if(['#armory','#skins','#blades'].includes(location.hash))$('openArmory').click();
if(location.hash==='#sound')armory.showcase('sound');
if(location.hash==='#awaken')armory.awaken();
if(location.hash==='#blades')$('armBlades').click();
requestAnimationFrame(animate);
// Read-only diagnostics for local QA; no gameplay controls are exposed.
window.breachDiagnostics=()=>({ready:true,awakening:{trial:armory.trial,preview:armory.level,match:streakMeter.level},practice:practice.snapshot(),skinFX:modelKit.skins.effects(),dyes:Object.fromEntries([...Object.keys(WEAPONS),'edge'].map(k=>[k,modelKit.skins.dye(k)])),skins:Object.fromEntries([...Object.keys(WEAPONS),'edge'].map(key=>[key,modelKit.skins.get(key)])),gear:match?.player.melee?match.player.blade:match?.player.slot,blade:armory.blade,lastSwing:match?.player.swungAt,
 motion:{handSide:settings.handSide,focus:inspection,reload:stepMotion.reload,draw:drawProgress,alternate:otherSwing,preview:armory.preview,casings:armory.active?armory.casingCount:casings.count},
 utility:match?{held:match.player.held,stock:{...match.player.pack},casting:match.player.cast?.kind,
  flying:match.utility.flying.length,clouds:match.utility.clouds.length,dazzle:match.player.dazzle}:null,armory:armory.active,observation:observer.snapshot(),map:currentLevel.id,resources:{...renderer.info.memory},mode:match?.mode||'lobby',phase:match?.phase,round:match?.round,bomb:match?.bomb?{state:match.bomb.state,timer:match.bomb.timer}:null,actors:match?.actors.map(a=>({id:a.id,alive:a.alive,x:a.x,z:a.z,kills:a.kills,health:a.health})),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
