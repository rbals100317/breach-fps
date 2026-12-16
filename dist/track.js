import {createPlayGuard} from './play-guard.js';
import {routeCompass} from './cartography.js';
import {trialClock,trialSectors,traceInterval,gateRadius,createTrial} from './trials.js';
import {groundY,locationName} from './maps.js';
import {strideCamera} from './stride.js';

const trackType={
 run:['통과',0x4fffe1],jump:['점프 · Space',0xffd35f],
 low:['낮게 통과 · C',0x9ae0ff],finish:['결승선',0xffce57]
};

function trackArt(T,scene,kit){
 const root=new T.Group();root.visible=false;scene.add(root);
 const hands=new T.Scene(),light=new T.DirectionalLight(0xffe4b9,2.14);
 light.position.set(-.75,1.6,.84);
 hands.add(light,new T.HemisphereLight(0xdcefff,0xa2b1cf,2.21));
 const pose=kit.runner(hands);
 const handCam=new T.PerspectiveCamera(58,1,.015,5);
 const colour={value:new T.Color()},clock={value:0};
 // A translucent shell gives each gate a physical footprint and an
 // unobstructed centre. The animated stripe travels around the outside.
 const shell=new T.Mesh(new T.CylinderGeometry(gateRadius,gateRadius,1,64,1,true),
  new T.ShaderMaterial({uniforms:{ink:colour,clock},side:T.DoubleSide,transparent:true,depthWrite:false,
   vertexShader:`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
    uniform vec3 ink;uniform float clock;varying vec2 coord;
    void main(){
     float stripe=fract(coord.x*4.-clock*.31);
     float edge=1.-smoothstep(.01,.038,min(coord.y,1.-coord.y));
     float tick=step(.85,fract(coord.x*48.))*step(.89,coord.y);
     float veil=.23*pow(1.-coord.y,2.)+.064;
     float a=clamp(veil+edge*(.55+.42*stripe)+tick*.53,0.,1.);
     gl_FragColor=vec4(ink*(.64+.7*stripe)+vec3(.22*edge),a);
     #include <colorspace_fragment>
    }`
  }));
 shell.renderOrder=4;root.add(shell);
 const flat=new T.MeshBasicMaterial({color:0x54ffe0,transparent:true,opacity:.89,depthWrite:false,side:T.DoubleSide});
 const ring=new T.Mesh(new T.RingGeometry(gateRadius-.123,gateRadius,64),flat);
 ring.rotation.x=-Math.PI/2;root.add(ring);
 const beacon=new T.Mesh(new T.OctahedronGeometry(.224),new T.MeshBasicMaterial({color:0xffffdf}));
 const orbit=new T.Mesh(new T.OctahedronGeometry(.325),new T.MeshBasicMaterial({wireframe:true,color:0x65fff4,transparent:true,opacity:.84}));
 beacon.add(orbit);root.add(beacon);
 const burst=new T.Mesh(new T.RingGeometry(.9,1,48),flat.clone());burst.rotation.x=-Math.PI/2;root.add(burst);
 const route=new T.Group();root.add(route);
 const arrow=new T.BufferGeometry();
 arrow.setAttribute('position',new T.Float32BufferAttribute([
   0,0,-.265,.378,0,.101,.378,0,.249,0,0,-.084,-.378,0,.249,-.378,0,.101],3));
 arrow.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
 const arrows=new T.InstancedMesh(arrow,flat.clone(),28);
 arrows.frustumCulled=false;arrows.material.opacity=.89;route.add(arrows);
 const pen=new T.Object3D(),nextRing=new T.Mesh(new T.RingGeometry(gateRadius-.059,gateRadius,40),flat.clone());
 nextRing.rotation.x=-Math.PI/2;nextRing.material.opacity=.47;root.add(nextRing);
 const echo=new T.Mesh(new T.OctahedronGeometry(.17),new T.MeshBasicMaterial({color:0xffc86a}));
 const steps=32,lineGeometry=new T.BufferGeometry(),path=new T.BufferAttribute(new Float32Array(steps*3),3);
 path.setUsage(T.DynamicDrawUsage);lineGeometry.setAttribute('position',path);
 const trail=new T.Line(lineGeometry,new T.LineBasicMaterial({color:0xffca73,transparent:true,opacity:.79,depthWrite:false}));
 trail.frustumCulled=false;root.add(echo,trail);
 const point=new T.Vector3(),aim=new T.Vector3();
 function mark(s,level){
  const i=s.index,target=s.gates[i],accent=trackType[target.kind][1];
  colour.value.setHex(accent);flat.color.setHex(accent);orbit.material.color.setHex(accent);
  const H=target.kind==='jump'?1.23:target.kind==='low'?.577:.862;
  shell.scale.y=H;shell.position.set(target.x,target.y+H/2+.023,target.z);
  ring.position.set(target.x,target.y+.035,target.z);
  beacon.position.set(target.x,target.y+H+.407,target.z);
  aim.set(target.x,target.y+H+1.31,target.z);
  const next=s.gates[i+1];nextRing.visible=!!next;
  if(next){nextRing.position.set(next.x,next.y+.023,next.z);nextRing.material.color.setHex(trackType[next.kind][1]);}
  let n=0;
  for(let k=i;k<=Math.min(s.gates.length-1,i+1);k++){
   const a=s.gates[k-1],b=s.gates[k],dx=b.x-a.x,dz=b.z-a.z;
   const length=Math.hypot(dx,dz),N=Math.max(2,Math.ceil(length/1.91));
   const c=new T.Color(trackType[b.kind][1]).multiplyScalar(i===k?1:.64);
   for(let j=1;j<N&&n<arrows.instanceMatrix.count;j++){
    const f=j/N,x=a.x+f*dx,z=a.z+f*dz;
    pen.position.set(x,.034+groundY(level,x,z),z);
    pen.rotation.y=Math.atan2(-dx,-dz);pen.scale.setScalar(i===k?1:.72);
    pen.updateMatrix();arrows.setMatrixAt(n,pen.matrix);arrows.setColorAt(n++,c);
   }
  }
  arrows.count=n;arrows.instanceMatrix.needsUpdate=true;
  if(arrows.instanceColor)arrows.instanceColor.needsUpdate=true;
 }
 function pulse(g){
  burst.position.set(g.x,g.y+.053,g.z);
  burst.material.color.setHex(trackType[g.kind][1]);
 }
 function update(s,t,strength,flash,showGhost){
  clock.value=t*strength;
  shell.visible=ring.visible=route.visible=beacon.visible=!s.finished;
  burst.visible=flash>0&&strength>0;
  if(burst.visible){
   burst.scale.setScalar(gateRadius+2.41*(1-flash));burst.material.opacity=flash*.86;
  }
  beacon.rotation.set(.15,t*1.55*strength,.18);
  orbit.rotation.y=-t*2.05*strength;
  beacon.position.y=aim.y-.901+.087*Math.sin(t*3.24)*strength;
  const best=s.previous;
  const progress=s.frames/traceInterval;
  trail.visible=echo.visible=!!(showGhost&&s.running&&best?.trace?.length&&progress<best.trace.length-1);
  if(!trail.visible)return;
  for(let j=0;j<steps;j++){
   const u=Math.max(0,progress-j*.5),a=Math.floor(u),f=u-a;
   const [x,y,z]=best.trace[a],[X,Y,Z]=best.trace[a+1];
   point.set(x+f*(X-x),y+f*(Y-y)+.18+.794*(1-j/steps)**2,z+f*(Z-z));
   if(!j)echo.position.copy(point);
   path.setXYZ(j,point.x,point.y,point.z);
  }
  echo.rotation.y=t*strength*2;path.needsUpdate=true;
 }
 function drawHands(renderer,camera,t,strength,settings,f){
  const modelFov=2*Math.atan(Math.tan(29*Math.PI/180)*100/Number(settings.modelSize));
  handCam.fov=Math.max(modelFov,2*Math.atan(.61/camera.aspect))*180/Math.PI;
  handCam.aspect=camera.aspect;handCam.updateProjectionMatrix();
  pose(f,t,strength);
  renderer.clearDepth();renderer.render(hands,handCam);
 }
 return {root,mark,update,pulse,aim,drawHands};
}

export function createTrack({T,scene,camera,renderer,kit,settings,$,show,adaptive,tone,audioStart,clearAudio,stepAudio,skidAudio,prints}){
 const guard=createPlayGuard();
 let art,trial,level,world,active=false,paused=false,ghost=true,store;
 let yaw=0,pitch=0,flash=0,carry=0,clock=0,locked=false,loose=false,first=true;
 let hudTime=0,splitAge=0;
 const screen=new T.Vector3(),keySet=new Set(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','KeyC',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
 const hud=$('runHUD'),label=$('runHint'),compass=routeCompass($('runCompass'));
 let mapPreference=null,showMap=false;
 function fitMap(){
  showMap=mapPreference??(innerWidth>=860&&innerHeight>=515);
  $('runRoute').hidden=!showMap;
 }
 window.addEventListener('resize',()=>{if(active)fitMap();});
 try{store=localStorage;}catch{}
 const format=n=>String(n).padStart(2,'0');
 function hint(){
  const s=trial.state,g=s.gates[s.index],style=trackType[g.kind];
  label.style.setProperty('--target','#'+style[1].toString(16).padStart(6,'0'));
  $('runTask').textContent=style[0];
  $('runCount').textContent=format(s.splits.length)+' / '+format(s.gates.length-1);
  for(const [i,bar] of [...$('runBars').children].entries())bar.className=i<s.splits.length?'done':i===s.index-1?'next':'';
  label.hidden=s.finished;
 }
 function reset(){
  guard.set(true);prints.clear();trial.restart();const s=trial.state;adaptive.reset();first=true;
  yaw=s.player.yaw;pitch=-.041;
  clock=carry=flash=hudTime=splitAge=0;paused=false;
  $('runDialog').hidden=true;show('runIntro',true);
  $('runBest').textContent=s.best?trialClock(s.best.frames):'--:--.---';
  $('runGhost').hidden=!s.best?.trace.length;
  $('runGhost').textContent=ghost?'G　기록 경로 켬':'G　기록 경로 끔';
  $('runSplit').hidden=true;hint();art.mark(s,level);
 }
 function grab(){
  document.activeElement?.blur();
  audioStart();loose=false;
  try{
   const p=$('game').requestPointerLock();
   p?.catch(()=>{if(active&&!paused)loose=true;});
  }catch{loose=true;}
 }
 function unlock(){
  if(document.pointerLockElement===$('game'))document.exitPointerLock();
  locked=loose=false;trial.interrupt();
 }
 function open(map,env,play=false){
  if(active)return;
  level=map;world=env;art??=trackArt(T,scene,kit);
  trial=createTrial(level,store);active=true;art.root.visible=true;
  camera.fov=Number(settings.fov);camera.updateProjectionMatrix();
  $('runMap').textContent=level.title;fitMap();compass.enter(level);
  $('runBars').replaceChildren(...trial.state.gates.slice(1).map(()=>document.createElement('i')));
  show('menu',false);show('runHUD');reset();
  if(play)grab();else loose=true;
 }
 function leave(){
  if(!active)return;
  guard.set(false);clearAudio();prints.clear();active=false;paused=false;unlock();trial=null;level=null;world=null;art.root.visible=false;
  show('runHUD',false);show('menu');adaptive.reset();
  $('mapRun').focus({preventScroll:true});
 }
 function sectorTimes(s){
  const group=$('runSectors');group.replaceChildren();
  for(const [i,item] of trialSectors(s).entries()){
   const row=document.createElement('div'),name=document.createElement('span');
   const total=document.createElement('b'),delta=document.createElement('em');
   name.textContent='구간 '+(i+1);
   total.textContent=trialClock(item.frames);
   const gap=item.delta;
   if(gap===null)delta.textContent=format(item.from+1)+' – '+format(item.to);
   else{
    delta.textContent=(gap>0?'+':'')+(gap/60).toFixed(2)+' 초';
    delta.className=gap>0?'later':gap<0?'faster':'';
   }
   row.append(name,total,delta);group.append(row);
  }
 }
 function dialog(end){
  const s=trial.state;
  guard.set(!end,false);clearAudio();paused=true;unlock();
  $('runDialog').hidden=false;$('runResume').hidden=end;
  $('runStatus').textContent=(end?'FINISH   /   ':'PAUSED   /   ')+level.title;
  $('runTitle').textContent=end?(s.improved?'최고 기록 갱신':'코스 완주'):'잠시 정지';
  $('runScore').textContent=trialClock(s.frames);
  $('runNote').textContent=end?
    s.improved?(s.saved?'이 브라우저에 새 기록을 저장했어.':'이번 세션에서만 기록을 유지해.'):'최고 기록  '+trialClock(s.best.frames):
    s.splits.length+'개 통과 · 다음 목표 '+trackType[s.gates[s.index].kind][0];
  $('runSectors').hidden=!end;
  if(end){
   sectorTimes(s);
   const prev=s.previous;
   if(prev){
    const gap=(s.frames-prev.frames)/60;
    const delta=(gap>0?'+':'')+gap.toFixed(2)+' 초';
    $('runNote').textContent='이전 최고  '+trialClock(prev.frames)+'   /   '+delta+(s.improved&&!s.saved?' · 저장 불가':'');
   }
  }
  $(end?'runAgain':'runResume').focus({preventScroll:true});
 }
 function pause(){
  if(active&&!paused)dialog(false);
 }
 function resume(){
  if(!active||!paused||trial.state.finished)return;
  guard.set(true);$('runDialog').hidden=true;paused=false;first=true;grab();
 }
 function again(){
  if(!active)return;
  reset();grab();
 }
 $('runResume').onclick=resume;$('runAgain').onclick=again;$('runLeave').onclick=leave;
 function keydown(e){
  if(e.code==='Escape'){
   if(!paused)pause();else if(trial.state.finished)leave();else resume();
   return;
  }
  if(e.code==='KeyR'&&!e.repeat){again();return;}
  if(paused)return;
  if(e.code==='KeyM'&&!e.repeat){mapPreference=!showMap;fitMap();hudTime=0;return;}
  if(e.code==='KeyG'&&!e.repeat){
   ghost=!ghost;
   $('runGhost').textContent=ghost?'G　기록 경로 켬':'G　기록 경로 끔';return;
  }
  if(!keySet.has(e.code))return;
  e.preventDefault();
  if(!locked&&loose&&!trial.state.running&&!e.repeat)grab();
  trial.state.keys.add(e.code);
  if(!e.repeat)trial.press(e.code);
 }
 document.addEventListener('keyup',e=>{if(active)trial.state.keys.delete(e.code);});
 $('game').addEventListener('mousedown',()=>{if(active&&!locked&&!paused)grab();});
 document.addEventListener('mousemove',e=>{
  if(!active||paused||!locked&&!loose)return;
  const gain=settings.sensitivity*.002;
  yaw-=e.movementX*gain;pitch=T.MathUtils.clamp(pitch-e.movementY*gain,-1.44,1.41);
 });
 document.addEventListener('pointerlockchange',()=>{
  if(!active)return;
  const had=locked;locked=document.pointerLockElement===$('game');
  if(had&&!locked)pause();
 });
 document.addEventListener('pointerlockerror',()=>{if(active)loose=true;});
 window.addEventListener('blur',pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

 function checkpoint(index){
  const s=trial.state,n=s.splits.length-1;
  flash=1;splitAge=1.63;art.pulse(s.gates[index]);
  const prior=s.previous?.splits?.[n],delta=s.frames-prior;
  $('runSplit').hidden=false;
  $('runSplit').textContent=prior!=null?(delta>0?'+':'')+(delta/60).toFixed(2)+' 초':format(n+1)+'  /  '+trialClock(s.frames);
  $('runSplit').classList.toggle('behind',delta>0);
  tone(s.finished?646:558,.128,.047,'sine',s.finished?1292:876);
  if(s.finished){
   tone(970,.34,.04,'sine',1540);
   if(s.improved)$('runBest').textContent=trialClock(s.frames);
   dialog(true);
  }else art.mark(s,level);
  hint();
 }
 function update(dt){
  const s=trial.state,keys=s.keys;
  const turn=Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight'));
  const rise=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'));
  yaw+=turn*dt*2.68;pitch=T.MathUtils.clamp(pitch+rise*dt*1.45,-1.44,1.41);
  const wasRunning=s.running;
  clock+=dt;carry+=dt;prints.update(dt);
  flash=Math.max(0,flash-dt*2.51);splitAge=Math.max(0,splitAge-dt);
  for(;carry>=1/60-1e-8&&!paused;carry-=1/60){
   const i=s.index,steps=s.f.foot;
   trial.tick(yaw);
   if(s.f.justLanded)stepAudio(s.player,s.f.phase,Math.min(1,s.f.speed/5),true);
   else if(steps!==s.f.foot&&s.f.speed>1.2)stepAudio(s.player,s.f.phase,Math.min(1,s.f.speed/5));
   if(s.f.justSlid)skidAudio(s.player,s.f.phase);
   if(i!==s.index||s.finished)checkpoint(i);
  }
  if(!wasRunning&&s.running)show('runIntro',false);
  if(!splitAge)$('runSplit').hidden=true;
 }
 function drawHint(s){
  const p=s.player,g=s.gates[s.index];
  const dx=p.x-g.x,dz=p.z-g.z;
  const gap=Math.atan2(dx,dz)-yaw;
  const delta=Math.atan2(Math.sin(gap),Math.cos(gap));
  screen.copy(art.aim).project(camera);
  const side=Math.abs(delta)>1.49||Math.abs(screen.x)>.8;
  const near=s.needAction||Math.hypot(dx,dz)<1.72;
  const rail=Math.max(.26,Math.min(.77,1-234/innerWidth));
  const x=near?0:side?(delta>0?-rail:rail):T.MathUtils.clamp(screen.x,-rail,rail);
  const y=near?.26:side?.44:T.MathUtils.clamp(.5-screen.y*.5,.22,.58);
  // A split time and a nearby gate must never stack on top of one another.
  const belowClock=(splitAge?133:105)/innerHeight;
  const underMap=showMap&&x<-.54?Math.min(.67,(innerHeight*.04+118+Math.min(innerHeight*.23,182))/innerHeight):0;
  label.style.left=(50+x*50)+'%';label.style.top=Math.max(y,belowClock,underMap)*100+'%';
  $('runPointer').textContent=near?'↓':side?(delta>0?'◀':'▶'):'◆';
  $('runDistance').textContent=Math.ceil(Math.hypot(dx,dz))+' m';
 }
 function render(elapsed,t){
  const s=trial.state,p=s.player;
  const dt=first?1/60:Math.max(0,Math.min(elapsed,.25));first=false;
  if(!paused)update(dt);
  const amount=Number(settings.movement)/100;
  const f=trial.view(paused?1:carry*60);
  const bob=strideCamera(f,amount);
  camera.position.set(f.x,f.y+1.64+f.stair+bob.height-.6*f.crouch,f.z);
  camera.rotation.set(pitch,yaw,bob.roll,'YXZ');
  camera.updateMatrixWorld();
  art.update(s,clock,amount,flash,ghost);
  const scale=settings.quality==='auto'?adaptive.sample(elapsed,!paused&&s.running):1;
  world.render(camera,t,undefined,scale);
  art.drawHands(renderer,camera,clock,amount,settings,f);
  if(!paused)drawHint(s);
  if(clock>=hudTime||paused){
   hudTime=clock+.038;
   $('runTime').textContent=trialClock(s.frames);
   $('runSpeed').textContent=f.speed.toFixed(1);
   if(showMap)compass.draw(s,f,yaw);
   $('runDistrict').textContent=locationName(level,p);
   hud.style.setProperty('--run-fill',String(Math.min(1,f.speed/7.1)));
  }
 }
 function snapshot(){
  if(!active)return null;
  const s=trial.state,p=s.player;
  return {map:level.id,paused,gate:s.index,count:s.gates.length-1,frames:s.frames,finished:s.finished,
   best:s.best?.frames,ghost,position:[p.x,p.y,p.z],yaw,sliding:s.f.sliding,air:p.airborne};
 }
 return {get active(){return active;},get paused(){return paused;},open,leave,keydown,render,snapshot};
}
