import {createPlayGuard} from './play-guard.js';
import {cameraKick} from './feedback.js';
import {createCasings,projectBrass} from './casings.js';
import {stageMeter} from './awakening.js';
import {practiceRound,practiceRecords,EXERCISES} from './practice.js';
import {createCourt,COURT} from './court.js';
import {PRINTS} from './skins.js';
import {WEAPONS,clamp} from './core.js';
import {placeGun} from './motion.js';
import {createStride,courtSurface,strideCamera} from './stride.js';
import {handDynamics} from './hands.js';

export function createPractice(T,renderer,kit,$,show,settings,fx,tone,chime){
 const meter=stageMeter($('rangeStage'),kit.skins,chime,true);
 const ui=$('practice'),field=$('rangePlay'),reticle=$('rangeReticle');
 const pointer=new T.Vector2(),beam=new T.Vector3(),held=new Set();
 const foreground=new T.Scene(),rig=new T.Group(),cam=new T.PerspectiveCamera(58,1,.015,5);
 // The arcade uses a taller coordinate system than a match. Keep the
 // projected origin and let the same casing pool land on the actual floor.
 const spent=new T.Group(),origin=new T.Vector3(),flat={stairs:[],solids:[]};
 spent.position.y=COURT.floor;
 const casings=createCasings(T,spent,36);
 function eject(){
  const key=equipment.key,lens=court.lens;
  if(key==='crown')return;
  projectBrass(origin,equipment,cam,lens);
  const scale=spent.scale.x;
  origin.sub(lens.position).addScaledVector(lens.position,1/scale);
  origin.y-=COURT.floor/scale;
  casings.emit(key,origin,lens.quaternion,rig.scale.x,true);
 }
 const keyLight=new T.DirectionalLight(0xffe7cb,3.3),rim=new T.DirectionalLight(0x88dfff,2);
 keyLight.position.set(-1,3,1);rim.position.set(.7,1,-2.1);
 foreground.add(new T.HemisphereLight(0xdff5ff,0x9eb2c1,2),keyLight,rim,rig);
 let storage;try{storage=globalThis.localStorage;}catch{}
 const records=practiceRecords(storage);
 const guard=createPlayGuard();
 let screen='closed',mode='still',round,court,equipment,chosen,side;
 let yaw=0,pitch=0,x=0,z=0,width=6.6,height=2.44,age=-1,clock=0,count=0,burst=0;
 let mouseLook=false,wasLocked=false,previewClock=0,progress=0,lastCue=-1;
 const state=()=>round.state;
 const stride=createStride(),surface=courtSurface(),wrists=handDynamics(),gait=stride.frame;
 const runner={},kick=cameraKick();
 let stepTime=0,hand=null,run=0,walk=0;
 function centerView(){
  kick.reset();stride.reset();wrists.reset();run=walk=stepTime=0;hand=null;
  Object.assign(runner,{x:0,y:0,z:0,yaw:0,vy:0,airborne:false,move:0,crouch:0});
  yaw=pitch=x=z=0;
 }
 const label=()=>EXERCISES.find(m=>m.id===mode);
 const duration=()=>Number($('rangeTime').value);
 const format=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
 const print=n=>n.toLocaleString('ko-KR');
 const locked=()=>document.pointerLockElement===field;
 const buttons=[...ui.querySelectorAll('[data-drill]')];
 const fields=['rangeTime','rangeControl','rangeGear'];
 for(const [key,w] of Object.entries(WEAPONS))$('rangeGear').add(new Option(w.name,key));
 if(matchMedia('(pointer:coarse)').matches)$('rangeControl').value='cursor';
 function info(){
  const timed=duration()>0,best=records.best(mode,duration());
  $('rangeBest').textContent=timed?(best?print(best):'—'):'자유 연습';
  $('drillHint').textContent=label().help;
  $('rangeTips').textContent=($('rangeControl').value==='look'?'마우스로 시점 회전　·　좌클릭으로 표적 선택':'표적을 직접 클릭하거나 탭하세요')+
   '　　/　　WASD 이동　　1 · 2 장비 전환　　R 다시 시작　　ESC 일시정지';
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.drill)));
 }
 function chooseMode(){
  round=practiceRound({mode,duration:duration()});previewClock=0;info();
 }
 buttons.forEach(b=>b.onclick=()=>{mode=b.dataset.drill;chooseMode();});
 for(const id of fields)$(id).onchange=chooseMode;
 function change(key){
  kick.reset();
  equipment?.g.removeFromParent();
  equipment=kit.equip(key);equipment.g.visible=true;
  equipment.pulse(-1);rig.add(equipment.g);age=-1;progress=0;
  rig.scale.x=settings.handSide==='left'?-1:1;
  const skin=PRINTS.find(p=>p.id===kit.skins.get(key)),dye=skin.dyes[kit.skins.dye(key)];
  const printName=skin.label+(dye?' · '+dye.name:'');
  $('rangeLoad').textContent=WEAPONS[key].name+'　/　'+printName+'　·　∞';
 }
 function release(){
  held.clear();stride.interrupt();wasLocked=false;
  if(locked())document.exitPointerLock();
 }
 function panel(which){
  screen=which;guard.set(which==='play'||which==='paused',which==='play');
  const play=which==='play',ready=which==='setup';
  ui.classList.toggle('running',play);
  $('rangeDeck').hidden=!ready;
  $('rangeLive').hidden=field.hidden=!play;
  $('rangeShade').hidden=ready||play;
  $('rangeExit').innerHTML=play?'일시정지　<kbd>ESC</kbd>':ready?'로비로 돌아가기　<kbd>ESC</kbd>':'로비로 돌아가기';
  if(!play)release();
 }
 function setup(){
  casings.clear();fx.clear();meter.reset();panel('setup');chooseMode();court.clear();centerView();
  $('rangeGo').focus({preventScroll:true});
 }
 function open(key){
  if(screen!=='closed')return;
  if(!court){court=createCourt(T,settings);court.room.add(spent);}
  $('rangeGear').value=WEAPONS[key]?key:$('loadout').value;show('menu',false);show('practice');setup();
 }
 function close(){
  casings.clear();fx.clear();guard.set(false);screen='closed';release();equipment?.g.removeFromParent();equipment=null;court.clear();
  show('practice',false);show('menu');$('openRange').focus({preventScroll:true});
 }
 function mark(px,py){
  pointer.set(2*px/innerWidth-1,1-2*py/innerHeight);
  reticle.style.left=px+'px';reticle.style.top=py+'px';
 }
 function guide(){
  $('rangeTip').textContent=label().label+'　/　'+(mouseLook?'시점 회전  ·  Shift 달리기  ·  C 슬라이드':'커서 클릭')+'　·　R 재시작　·　ESC 일시정지';
 }
 function moveToPlay(){
  fx.start(equipment.key);panel('play');field.focus({preventScroll:true});held.clear();
  mark(innerWidth/2,innerHeight/2);
  mouseLook=false;wasLocked=false;
  if($('rangeControl').value==='look'&&field.requestPointerLock){
   if(locked()){mouseLook=true;wasLocked=true;}
   else try{field.requestPointerLock()?.catch(()=>{});}catch{}
  }
  guide();hud();
 }
 function begin(){
  casings.clear();fx.clear();meter.reset();chosen=$('rangeGear').value;
  side=WEAPONS[chosen].side?$('loadout').value:$('sidearm').value;
  round=practiceRound({mode,duration:duration()});
  centerView();clock=burst=0;count=1.5;lastCue=-1;
  court.clear();change(chosen);moveToPlay();
  $('rangeCount').textContent='3';$('rangePop').textContent='';
 }
 function results(paused){
  const s=state(),newRecord=!paused&&records.record(s);
  panel(paused?'paused':'result');
  $('recapTitle').textContent=paused?'일시정지':'연습 완료';
  $('recapMode').textContent=label().label+'　/　'+(s.duration?s.duration+'초':'무제한');
  $('recapScore').textContent=print(s.score);
  $('rangePB').textContent=newRecord?'최고 기록 갱신':s.duration?'최고 '+print(records.best(mode,s.duration)):format(Math.floor(s.elapsed));
  const cells=[['성공 / 시도',s.hits+' / '+s.shots],['정확도',round.accuracy+'%'],['최대 연속',s.maxCombo],
   mode==='pulse'?['시간 초과',s.expired]:['경과 시간',format(Math.floor(s.elapsed))]];
  $('rangeBreakdown').innerHTML=cells.map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('');
  $('rangeResume').hidden=!paused;$('rangeEnd').hidden=!paused;
  $('rangeRetry').classList.toggle('main',!paused);
  $(paused?'rangeResume':'rangeRetry').focus({preventScroll:true});
 }
 function pause(){
  if(screen!=='play')return;
  fx.clear();round.pause();results(true);
 }
 function resume(){
  if(screen!=='paused')return;
  if(!count)round.start();
  moveToPlay();
 }
 // Score, timer and streak rarely change on the same frame.
 const lastHUD={};
 function hud(){
  const s=state(),seconds=s.duration?Math.ceil(s.timeToGo):Math.floor(s.elapsed);
  if(s.score!==lastHUD.score){lastHUD.score=s.score;$('rangeScore').textContent=print(s.score);}
  if(seconds!==lastHUD.seconds){lastHUD.seconds=seconds;$('rangeClock').textContent=format(seconds);}
  const accuracy=round.accuracy;
  if(accuracy!==lastHUD.accuracy){lastHUD.accuracy=accuracy;$('rangeAccuracy').textContent=accuracy+'%';}
  if(s.combo!==lastHUD.combo){lastHUD.combo=s.combo;$('rangeCombo').textContent='×'+s.combo;}
  const ratio=s.duration?s.timeToGo/s.duration:1;
  if(ratio!==lastHUD.ratio){lastHUD.ratio=ratio;$('rangeBar').style.transform='scaleX('+ratio+')';}
 }
 function hit(){
  if(screen!=='play'||count>0||state().phase!=='live')return;
  const lens=court.lens;
  beam.set(pointer.x,pointer.y,.5).unproject(lens).sub(lens.position);
  const k=(COURT.z-lens.position.z)/beam.z;
  const result=round.tap(lens.position.x+beam.x*k,lens.position.y+beam.y*k-COURT.eye,width,height);
  age=0;burst=.38;
  fx.shot(equipment.key,0,null,'hall');eject();
  const bump=kick.fire(equipment.key,false,gait.crouch);
  if(mouseLook){
   yaw=clamp(yaw+bump.yaw,-.99,.99);pitch=clamp(pitch+bump.pitch,-.54,.54);
  }
  if(result){
   court.feedback(result,state().combo);
   tone(650+Math.min(12,state().combo)*39,.11,.087,'sine',790+state().combo%10*38);
   $('rangePop').textContent='+'+result.points;$('rangePop').style.color='#ffdd85';
  }else{
   tone(135,.054,.036,'sine',88);$('rangePop').textContent='×';$('rangePop').style.color='#ff9e88';
  }
  hud();
 }
 function escape(){
  if(screen==='play')pause();
  else if(screen==='setup')close();
  else setup();
 }
 $('openRange').onclick=()=>open();
 $('rangeExit').onclick=()=>screen==='play'?pause():close();
 $('rangeGo').onclick=$('rangeRetry').onclick=begin;
 $('rangeEnd').onclick=()=>{round.finish();results(false);};
 $('rangeResume').onclick=resume;$('rangeOptions').onclick=setup;
 document.addEventListener('pointerlockchange',()=>{
  if(locked()){
   if(screen!=='play'){document.exitPointerLock();return;}
   mouseLook=wasLocked=true;mark(innerWidth/2,innerHeight/2);guide();
  }else if(wasLocked){mouseLook=wasLocked=false;pause();}
 });
 document.addEventListener('mousemove',e=>{
  if(screen!=='play')return;
  if(!mouseLook){mark(e.clientX,e.clientY);return;}
  const sensitivity=settings.sensitivity*.002;
  yaw=clamp(yaw-e.movementX*sensitivity,-.99,.99);
  pitch=clamp(pitch-e.movementY*sensitivity,-.54,.54);
  court.lens.rotation.set(pitch+kick.state.pitch,yaw+kick.state.yaw,0,'YXZ');court.lens.updateMatrixWorld();
 });
 field.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  if(!mouseLook)mark(e.clientX,e.clientY);
  hit();
 };
 window.addEventListener('blur',pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 document.addEventListener('keyup',e=>held.delete(e.code));
 function keyboard(e){
  if(e.code==='Escape'){e.preventDefault();if(!e.repeat)escape();return;}
  if(e.target?.tagName==='SELECT')return;
  if(e.code==='Enter'&&e.target?.tagName!=='BUTTON'&&!e.repeat){
   if(screen==='paused')resume();else if(screen!=='play')begin();
   return;
  }
  if(screen!=='play')return;
  if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','KeyC','Space'].includes(e.code)){
   e.preventDefault();held.add(e.code);
   if(!e.repeat&&mouseLook)stride.press(e.code);
  }
  if(e.repeat)return;
  if(e.code==='KeyR')begin();
  if(e.code==='Digit1')change(WEAPONS[chosen].side?side:chosen);
  if(e.code==='Digit2')change(WEAPONS[chosen].side?chosen:side);
 }
 function render(delta){
  const s=state(),lens=court.lens,dt=Math.min(.1,delta),ready=screen==='setup',playing=screen==='play';
  const aspect=innerWidth/innerHeight;
  if(ready){
   previewClock+=dt;
   if(mode==='drift')s.targets.forEach((t,i)=>{t.x=(i%2?-.85:.85)*Math.sin(i*1.7+.54+previewClock*(.94+.15*i));});
  }
  if(playing){
   if(count>0){
    const remaining=count-delta;
    count=Math.max(0,remaining);
    const n=Math.ceil(count*2);
    if(n!==lastCue){lastCue=n;tone(n?412:822,.094,.048);$('rangeCount').textContent=n?String(n):'';}
    if(!count){round.start();round.tick(-remaining);}
   }else round.tick(delta);
   clock+=dt;progress=Math.min(1,progress+dt*3.8);
   stepTime+=dt;
   while(stepTime>=1/60-1e-8){
    const turn=mouseLook?yaw:0;
    kick.tick(1/60);
    const prevFoot=gait.foot;
    stride.tick(runner,held,turn,1/60,surface);
    if(gait.justSlid)fx.step('hall',gait.phase,1,'slide');
    else if(gait.justLanded||prevFoot!==gait.foot&&gait.speed>1.2)
     fx.step('hall',gait.phase,Math.min(1,gait.speed/5),gait.justLanded?'land':'walk',gait.crouch);
    const weight=settings.movement/100;
    hand=wrists.advance(1/60,{front:-(gait.vx*Math.sin(turn)+gait.vz*Math.cos(turn))/6.6,
     side:(gait.vx*Math.cos(turn)-gait.vz*Math.sin(turn))/5.3,air:runner.airborne,
     up:runner.vy,low:gait.crouch,scale:weight});
    walk=T.MathUtils.damp(walk,runner.airborne?0:Math.min(1,gait.speed/5)*(1-gait.slide)*(1-.45*gait.crouch),15,1/60);
    run=T.MathUtils.damp(run,gait.sprint&&gait.speed>5.38&&!runner.airborne?1:0,12,1/60);
    stepTime-=1/60;
   }
   x=runner.x;z=runner.z;
   if(age>=0)age+=dt;
   burst=Math.max(0,burst-dt);
   $('rangePop').style.opacity=String(Math.min(1,burst*6));
   $('rangePop').style.transform='translateY('+(-26*(1-burst/.38))+'px)';
   hud();
   if(s.phase==='finished'){results(false);tone(874,.28,.067,'sine',1268);}
  }
  lens.fov=ready?65:settings.fov;
  lens.aspect=aspect;
  const half=Math.tan(lens.fov*Math.PI/360)*COURT.depth;
  width=Math.min(6.55,Math.max(2.45,half*aspect*.7));
  height=2.43;
  const cursor=!mouseLook&&!ready;
  const body=stride.view(runner,mouseLook&&playing?stepTime*60:1);
  const view=strideCamera(body,settings.movement/100);
  const eye=COURT.eye+body.y-.6*body.crouch+view.height;
  lens.position.set(body.x,ready?1.81:cursor?COURT.eye-.88:eye,body.z+COURT.z+COURT.depth);
  lens.rotation.set(cursor?0:pitch+kick.state.pitch,cursor?0:yaw+kick.state.yaw,mouseLook?view.roll:0,'YXZ');
  if(cursor){
   // Frame the clickable field above the hands and below the score clock.
   const clearance=Math.max((width+Math.abs(x)+.77)/aspect,(height+.88+.6)/.68);
   lens.fov=Math.max(lens.fov,Math.atan(clearance/(COURT.depth+z))*360/Math.PI);
  }
  lens.updateProjectionMatrix();
  if(playing){
   spent.scale.setScalar((lens.position.y-COURT.floor)/1.65);
   casings.advance(dt,flat,(at,size,hit,speed)=>{
     const dx=at.x-lens.position.x/spent.scale.x,dz=at.z-lens.position.z/spent.scale.x;
     const d=Math.hypot(dx,dz);
     fx.brass('hall',size,hit,speed,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(.6,d),d);
    });
  }
  court.draw(renderer,s,width,height,playing?dt:0,cursor);
  if(ready||!equipment)return;
  cam.fov=2*Math.atan(Math.tan(29*Math.PI/180)*100/settings.modelSize)*180/Math.PI;
  cam.aspect=aspect;cam.updateProjectionMatrix();
  rig.position.y=mouseLook?0:-.094;
  const stage=meter.sync(equipment.key,s.combo,s.elapsed);
  kit.skins.frame(equipment.key,clock,burst/.38,false,stage);
  placeGun(equipment,{time:clock,recoil:kick.state.hand,swayX:.012*kick.state.tilt,shotAge:age,shotIndex:s.shots,dim:settings.flare==='dim',draw:1-progress,
   hand,step:body.phase,jump:hand?.height||0,slide:body.slide*settings.movement/100,
   bob:walk*settings.movement/100,run:run*settings.movement/100,motion:settings.movement/100});
  renderer.clearDepth();renderer.render(foreground,cam);
  if(cursor)court.drawTargets(renderer);
 }
 function snapshot(){
  if(screen==='closed')return null;
  const s=state(),lens=court.lens;
  return {screen,sliding:gait.sliding,airborne:runner.airborne,speed:gait.speed,stage:meter.level,casings:casings.count,phase:s.phase,mode,duration:s.duration,remaining:s.timeToGo,control:mouseLook?'look':'cursor',
   score:s.score,shots:s.shots,hits:s.hits,streak:s.combo,elapsed:s.elapsed,best:records.best(mode,s.duration),
   gear:screen==='setup'?$('rangeGear').value:equipment.key,
   targets:s.targets.map(t=>{
    const p=new T.Vector3(t.x*width,COURT.eye+t.y*height,COURT.z).project(lens);
    return [Math.round((p.x+1)*innerWidth/2),Math.round((1-p.y)*innerHeight/2)];
   })};
 }
 return {open,get playing(){return screen==='play';},get active(){return screen!=='closed'},keyboard,render,snapshot};
}
