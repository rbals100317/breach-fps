import {gloveStyles} from './textiles.js';
import {STEPS,COURT_STEPS,MATCH_STEPS,skinSigil} from './awakening.js';
import {PRINTS} from './skins.js';
import {castStudio} from './crew.js';
import {createCasings} from './casings.js';
import {pulsePreview,previewShots} from './flair.js';
import {previewStride} from './hands.js';
import {poseDuration,placeGun,frameMonitor} from './motion.js';
import {BLADES,BLADE_KEYS} from './blades.js';
import {UTILITIES,GEAR_KEYS} from './utility.js';
import {PRIMARY,SIDEARMS,WEAPONS,clamp} from './core.js';

// Hand-drawn, small-format interface silhouettes. The turntable shares the full
// game meshes and materials and never adds another WebGL context.
export function iconFor(key){
 const paths={
  ar:'M2 12H18L25 14H32V10H37V13H65V10H68V15H96V18H72V20H48Q48 26 51 32L44 34Q41 28 41 21H32L29 31H24L26 21H17L2 26Z',
  swift:'M8 17H25V12H33V6H41V12H62L73 15H86V21H57Q58 27 62 32L56 34Q52 29 51 22H40L37 32H31L33 22H25V20H12V26H8ZM35 9V12H39V9Z',
  sniper:'M1 13H31V10H25V5H32V6H40V3H45V6H51V5H59V11H50V10H41V13H66V15H96V18H68V20H45L46 28H39L38 21H28L26 30H21L23 21L1 25Z',
  nival:'M1 14H26V10H31V6H38V4H43V6H54V10H48V13H70V15H88V13H99V19H88V18H69V20H46V27H39V21H28L26 30H21L23 21H14L1 26Z',
  forge:'M1 13H25V10H29V6H35V11H52L55 7H60V13H72V10H76V14H96V19H74V22H54V33H42V22H31L29 31H23L25 21H16L1 26Z',
  pistol:'M25 7H30V5H36V7H71V5H74V15H59L56 21H42L39 32H26L30 16H25ZM44 16L43 19H54L55 16Z',
  crown:'M21 6L28 9L34 6H51V8H73V5H78V15H54L49 19H45V22H35L29 33H18L24 19L26 12ZM37 18V20H43V18Z',
  edge:'M3 13 7 11H38V8H43L45 11H54L59 13H79L98 17 81 22H45L42 26H38V23H6L3 20ZM50 15V17H80L84 15Z',
  armor:'M30 3 17 8 15 28 50 34 85 28 83 8 70 3 64 12 36 12Z'
 };
 return '<svg class="weapon-icon" viewBox="0 0 100 35" aria-hidden="true"><path fill-rule="evenodd" d="'+paths[key]+'"/></svg>';
}

export function createArmory(T,renderer,kit,$,show,stageEffect,chime,tryRange,fx){
 const guns=[...PRIMARY,...SIDEARMS];
 const info={
  frag:{finish:'적갈색 · 오렌지',tag:'범위 안에서 체력이 줄어듭니다. 벽에 가려진 캐릭터는 영향을 받지 않아요.'},
  flash:{finish:'아이보리 · 라이트 골드',tag:'잠시 시야를 가립니다. 설정에서 섬광 화면의 밝기를 바꿀 수 있어요.'},
  smoke:{finish:'청록색 · 민트',tag:'연기 구름이 퍼집니다. CPU도 연막 너머의 캐릭터를 볼 수 없어요.'}
 };
 const blade=BLADE_KEYS[0];
 let keys=guns,lastGun,lastItem='frag';
 const node=$('turntable'),list=$('collection'),ui=$('armory');
 const crew=castStudio(T,kit,$,list,pick);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(27,1,.01,48),pivot=new T.Group();
 const lamp=(hex,l,x,y,z)=>{const light=new T.DirectionalLight(hex,l);light.position.set(x,y,z);scene.add(light);return light;};
 const hemi=new T.HemisphereLight(0xeef6ff,0x656772,1.77);
 scene.add(pivot,hemi);
 const lights=[lamp(0xffe4bf,2.77,-3,5,2),lamp(0xcfedff,3.05,1,3,-2),lamp(0xbedaef,1.04,2,1,3)];
 const rigs=[
  [[0xffefd6,3.8,-3.4,4.3,2.7],[0xc7e3ff,4.4,.3,2.65,-3.2],[0xe7f4ff,1.63,2,.8,4.8],[0xd7edff,0x756253,1.69],[1.29,.48,-.09]],
  [[0xffe0ae,4.82,4.6,3.1,2.4],[0xffdb9c,2.9,.6,.67,-1.2],[0xc2dcff,1.36,-3,.6,1],[0xf2f7ff,0xb59d80,2.33],[1.43,.87,1.08]],
  [[0x98c8f4,1.61,-3,3,1.3],[0xfe9564,4.9,2,1,-2],[0x96c1ff,.57,.8,1,3],[0xaddbff,0x51444d,1.04],[.77,.015,-1.61]],
  [[0xffe4bf,2.77,-3,5,2],[0xcfedff,3.05,1,3,-2],[0xbedaef,1.04,2,1,3],[0xeef6ff,0x656772,1.77],[1,.49,0]]
 ];
 // Only the inspection copy casts a close-up shadow. Leave the map
 // shadow update pending across a visit to the standalone studio scene.
 const keyLamp=lights[0],localShadow=keyLamp.shadow;
 scene.add(keyLamp.target);
 localShadow.mapSize.set(1024,1024);
 localShadow.bias=-.00011;localShadow.radius=1.6;
 const lightOffset=new T.Vector3();
 let lastPose='';
 let lightMode=0,priorRig=-1,panX=0,panY=0,translating=false;
 function studioLights(){
  const mode=WEAPONS[selected]?(ui.classList.contains('expanded')&&!preview?lightMode:0):3;
  if(mode!==priorRig){
   priorRig=mode;
   const rig=rigs[mode];
   for(const [i,light] of lights.entries()){
    const [hex,power,x,y,z]=rig[i];light.color.setHex(hex);light.intensity=power;light.position.set(x,y,z);
   }
   const [sky,ground,power]=rig[3];
   hemi.color.setHex(sky);hemi.groundColor.setHex(ground);hemi.intensity=power;
  }
  const shadowed=mode!==3&&!preview&&renderer.shadowMap.enabled;
  keyLamp.castShadow=shadowed;
  if(shadowed){
   const frame=rigs[mode][0],span=Math.max(model.size.y,model.size.z)*.587;
   keyLamp.target.position.copy(pivot.position);
   lightOffset.set(frame[2],frame[3],frame[4]);
   keyLamp.position.copy(pivot.position).add(lightOffset);
   const depth=lightOffset.length();
   Object.assign(localShadow.camera,{left:-span,right:span,bottom:-span,top:span,near:depth-span*1.8,far:depth+span*1.8});
   localShadow.camera.updateProjectionMatrix();
   localShadow.normalBias=span*.0021;
   const key=selected+'/'+mode+'/'+tilt+'/'+wrap.rotation.y.toFixed(4)+'/'+panX+'/'+panY+'/'+zoom;
   if(lastPose!==key)renderer.shadowMap.needsUpdate=true;
   lastPose=key;
  }else{
   keyLamp.position.fromArray(rigs[mode][0],2);
   keyLamp.target.position.set(0,0,0);lastPose='';
  }
  kit.reflectedLight(...rigs[mode][4]);
 }
 const sky=makeStudioSky(T,scene);
 const wrap=new T.Group();pivot.add(wrap);
 const cards=new Map(),center=new T.Vector3();
 let active=false,selected,model,yaw,tilt,zoom,drag=null,lastPos,rotateIdle=true;
 const back=document.createElement('canvas');back.width=1200;back.height=800;
 const ctx=back.getContext('2d'),texture=new T.CanvasTexture(back);texture.colorSpace=T.SRGBColorSpace;
 const base=new T.Color(0x101820);scene.background=texture;
 let studioTint,backdrop=-1;
 function background(tint=null){
  const set=ui.classList.contains('model-study')?lightMode:-1;
  if(tint===studioTint&&backdrop===set)return;
  backdrop=set;
  studioTint=tint;
  const grad=ctx.createRadialGradient(634,300,40,610,380,700);
  const tones=set===1?['#8b8778','#464a4b','#1a2127']:set===2?['#263646','#14212b','#080e14']:['#465461','#23303c','#101820'];
  grad.addColorStop(0,tones[0]);grad.addColorStop(.68,tones[1]);grad.addColorStop(1,tones[2]);
  ctx.fillStyle=grad;ctx.fillRect(0,0,1200,800);
  if(tint){
   const glow=ctx.createRadialGradient(618,356,0,610,356,664);
   glow.addColorStop(0,tint+'54');glow.addColorStop(.69,tint+'08');glow.addColorStop(1,'#070d184d');
   ctx.fillStyle=glow;ctx.fillRect(0,0,1200,800);
   ctx.save();ctx.translate(610,373);ctx.scale(.98,1.4);
   ctx.strokeStyle=tint+'2b';ctx.lineWidth=1;
   for(const radius of [205,213,348]){
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
   }
   for(let i=0;i<72;i++){
    ctx.rotate(Math.PI/36);ctx.fillStyle=tint+(i%6?'25':'68');ctx.fillRect(213,0,i%6?5:14,1.5);
   }
   ctx.restore();
  }
  if(set>=0){
   const wash=ctx.createLinearGradient(70,0,935,675);
   wash.addColorStop(0,'#080b0f92');wash.addColorStop(.39,set===2?'#759de022':'#edeaea0c');
   wash.addColorStop(1,set===2?'#842e140f':'#03070e32');
   ctx.fillStyle=wash;ctx.fillRect(0,0,1200,800);
  }
  ctx.strokeStyle=set<0?'#a6cce10b':'#a6cce106';ctx.lineWidth=1;
  for(let i=-28;i<=28;i++){
   ctx.beginPath();ctx.moveTo(600+i*46,0);ctx.lineTo(600+i*46,800);ctx.stroke();
   if(i>0){ctx.beginPath();ctx.moveTo(0,i*46);ctx.lineTo(1200,i*46);ctx.stroke();}
  }
  const sh=ctx.createRadialGradient(0,0,0,0,0,1);
  sh.addColorStop(0,'#05080ea0');sh.addColorStop(.68,'#05080e36');sh.addColorStop(1,'#05080e00');
  ctx.save();ctx.translate(605,696);ctx.scale(527,51);ctx.fillStyle=sh;ctx.fillRect(-1,-1,2,2);ctx.restore();
  texture.needsUpdate=true;
 }
 background();
 function save(){
  try{localStorage.setItem('breach-kit',JSON.stringify([$('loadout').value,$('sidearm').value,blade]));}catch{}
 }
 let prefs;
 try{prefs=JSON.parse(localStorage.getItem('breach-kit')||'null');}catch{}
 for(const [i,slot,options] of [[0,'loadout',PRIMARY],[1,'sidearm',SIDEARMS]]){
  const sel=$(slot);
  for(const key of options)sel.add(new Option(WEAPONS[key].name,key));
  if(options.includes(prefs?.[i]))sel.value=prefs[i];
  sel.addEventListener('change',save);
 }
 // Replace a retired slot after restoring the player's other selections.
 if(Array.isArray(prefs)&&(!PRIMARY.includes(prefs[0])||prefs[2]!==blade))save();
 // Render the exact first-person rig into the existing studio viewport.
 // The preview has its own clock; seeking never touches the live match.
 let preview=null,closeRig,lastSwing=false;
 const take=new T.Group();scene.add(take);
 const brass=createCasings(T,take,6);
 const listen=$('armListen');
 let listening;
 function silence(){
  clearTimeout(listening);listen.classList.remove('sounding');fx.clear();
 }
 listen.onclick=()=>{
  if(!WEAPONS[selected])return;
  stop();enlarge(false);
  fx.start(selected);fx.shot(selected);
  listen.classList.add('sounding');
  listening=setTimeout(()=>listen.classList.remove('sounding'),selected==='sniper'?1480:1250);
 };
 const monitor=new T.PerspectiveCamera(54,1,.015,5);
 const mock={time:0,player:{alive:true,melee:true,blade:null,swungAt:-5}};
 const wardrobe=$('gloveRack');
 function refreshGloves(){
  $('gloveName').textContent=kit.textiles.name;
  for(const button of wardrobe.querySelectorAll('button')){
   button.setAttribute('aria-pressed',String(button.dataset.glove===kit.textiles.style));
  }
 }
 const swatch=c=>'#'+c.toString(16).padStart(6,'0');
 for(const style of gloveStyles){
  const b=document.createElement('button');
  b.dataset.glove=style.id;b.title=style.name+' 장갑 적용';b.setAttribute('aria-label',b.title);
  for(const key of ['carbon','panel','ink'])b.style.setProperty('--'+key,swatch(style[key]));
  b.onclick=e=>{kit.textiles.choose(style.id);refreshGloves();if(e.detail)b.blur();};
  wardrobe.appendChild(b);
 }
 refreshGloves();
 $('tryGloves').onclick=()=>{
  play('inspect');seek(preview.duration*(BLADES[selected]?.28:.418));pause(true);
 };
 const expandModel=$('showModel'),lightStudy=$('lightStudy');
 function modelControls(){
  const visible=!preview&&!!WEAPONS[selected],full=visible&&ui.classList.contains('expanded');
  ui.classList.toggle('model-study',full);
  expandModel.hidden=!visible;expandModel.setAttribute('aria-pressed',String(full));
  expandModel.querySelector('span').textContent=full?'축소':'모델 확대';
  lightStudy.hidden=$('panHelp').hidden=$('finishTitle').hidden=!full;
  if(full){
   $('finishName').textContent=WEAPONS[selected].name;
   $('finishSub').textContent=WEAPONS[selected].label+'　·　'+$('armFinish').textContent;
  }
 }
 expandModel.onclick=()=>enlarge(!ui.classList.contains('expanded'));
 for(const button of lightStudy.children)button.onclick=()=>{
  lightMode=Number(button.dataset.lit);
  for(const b of lightStudy.children)b.setAttribute('aria-pressed',String(b===button));
 };
 function enlarge(on){
  ui.classList.toggle('expanded',on);modelControls();
  if(!on){panX=panY=0;zoom=Math.min(zoom||1,1.86);}
  $('clipNav').hidden=!on||keys.length<2;
  $('armExpand').textContent=on?'축소':'확대';
  $('armExpand').setAttribute('aria-pressed',String(on));
 }
 $('armExpand').onclick=()=>enlarge(!ui.classList.contains('expanded'));
 function stop(){
  silence();
  if(!preview)return;
  if(preview.action==='effect')fx.resetStageFloor?.();
  brass.clear();
  if(preview.model){preview.model.pulse(-1);take.remove(preview.model.g);}
  closeRig?.reset();preview=null;pivot.visible=true;
  wardrobe.hidden=true;$('tryGloves').hidden=!WEAPONS[selected]&&!BLADES[selected];
  for(const id of ['armDraw','armInspect','armAction','armWalk','armFire'])$(id).setAttribute('aria-pressed','false');
  $('armFx').textContent='효과 미리보기';
  ui.classList.remove('effect-view');
  $('armReset').textContent='시점 초기화';$('studioHint').hidden=false;$('timeline').hidden=true;
 }
 function pause(on){
  if(!preview)return;
  if(!on&&preview.action==='effect'&&preview.elapsed>=preview.duration)preview.elapsed=0;
  if(on)silence();
  if(!on&&preview.paused&&preview.hasSound){
   preview.audible=true;fx.start(selected);
  }
  preview.paused=on;
  $('armPause').textContent=on?'▶':'Ⅱ';
  $('armPause').setAttribute('aria-label',on?'재생':'일시정지');
 }
 function play(action,user=true){
  if(keys===crew.keys)return;
  const item=UTILITIES[selected];
  if(item)action='effect';
  stop();
  const knife=!!BLADES[selected];
  const model=knife||item?null:kit.equip(selected);
  if(model){model.g.visible=true;model.flash.visible=false;take.add(model.g);}
  else if(knife){closeRig??=kit.bladeView(take);mock.player.blade=selected;}
  if(action==='swing')lastSwing=!lastSwing;
  const duration=item?{frag:3.54,flash:1.38,smoke:11}[selected]:poseDuration(selected,action);
  const hasSound=action==='effect'&&selected==='frag'||action==='fire'||action==='walk'||action==='reload'&&selected==='crown';
  preview={action,elapsed:0,last:null,model,duration,hasSound,audible:hasSound&&user};modelControls();
  if(preview.audible)fx.start(selected);
  if(model)brass.prepare(model,action,duration,time=>placeGun(model,action==='fire'?
   {time,...pulsePreview(time,true)}:{time,refill:time/duration}));
  pivot.visible=false;
  ui.classList.toggle('effect-view',!!item);
  wardrobe.hidden=!!item;$('tryGloves').hidden=true;
  if(item)$('armFx').textContent='다시 재생';
  else $(action==='fire'?'armFire':action==='walk'?'armWalk':action==='inspect'?'armInspect':action==='draw'?'armDraw':'armAction').setAttribute('aria-pressed','true');
  $('armReset').textContent='3D 모델';
  $('studioHint').hidden=true;$('timeline').hidden=false;
  $('armSeek').value=0;pause(false);
 }
 function stage(t){
  const p=preview,dt=p.last===null?0:Math.max(0,t-p.last);
  p.last=t;
  const before=p.elapsed;
  if(!p.paused)p.elapsed+=dt*Number($('armSpeed').value);
  if(p.audible&&p.elapsed>before){
   const crossed=t=>before<t&&t<=p.elapsed;
   const pan=take.scale.x*.57;
   if(p.action==='effect'&&crossed(.32))fx.blast();
   if(p.action==='fire'){
    for(const cue of previewShots){
     if(crossed(cue))fx.shot(selected);
     if(selected!=='crown'&&crossed(cue+.69))fx.brass('deck',WEAPONS[selected].side||selected==='swift'?.041:.049,1,5,pan);
     if(selected!=='crown'&&crossed(cue+.972))fx.brass('deck',.049,2,2,pan);
    }
   }else if(p.action==='walk'){
    for(const [i,cue] of [.18,.6,.92,1.25,2.16,2.59,3,3.41,3.79,3.96].entries()){
     if(crossed(cue))fx.step('deck',i%2?-1.57:1.57,i<2?.62:1,i===4?'land':i===9?'slide':'walk');
    }
   }else if(p.action==='reload'){
    for(const cue of [1.3,1.37,1.44,1.58])if(crossed(cue))fx.brass('deck',.049,1,4,pan);
   }
  }
  if(p.action==='effect'&&p.elapsed>=p.duration&&!p.paused){
   p.elapsed=p.duration;pause(true);
  }
  if(p.elapsed>p.duration+.55){
   // Repeat the visual reference silently unless the user replays it.
   p.elapsed=0;p.audible=false;
   if(p.action==='swing')lastSwing=!lastSwing;
   closeRig?.reset();
  }
  const ratio=Math.min(1,p.elapsed/p.duration);
  const draw=p.action==='draw'?1-ratio:0,inspect=p.action==='inspect'?1:0;
  $('armSeek').value=Math.round(1000*ratio);
  if(ui.classList.contains('expanded')){
   const beat=p.elapsed;
   const caption=p.action==='walk'?(beat<.57?'걷기':beat<1.44?'달리기':beat<2.16?'점프':beat<2.38?'착지':beat<3.43?'방향 전환':beat<3.96?'달리기':beat<4.69?'슬라이드':'멈추기'):
    ({fire:'사격',inspect:'자세히 보기',draw:'꺼내기',swing:'공격',reload:'재장전',effect:'효과'})[p.action];
   const text=$('armTitle').textContent+'  /  '+caption;
   if($('armBeat').textContent!==text)$('armBeat').textContent=text;
  }
  $('armSeconds').textContent=Math.min(p.elapsed,p.duration).toFixed(2)+'s';
  if(p.action==='effect'){
   stageEffect(selected,p.elapsed,cam.aspect,p.audible&&p.elapsed>before?before:null);
   return null;
  }
  const charge=p.action==='inspect'?Math.sin(ratio*Math.PI):p.action==='draw'?Math.sin(draw*Math.PI):
   p.action==='swing'?Math.sin(ratio*Math.PI):0;
  kit.skins.frame(selected,p.elapsed,charge,!!inspect,level);
  const walk=p.action==='walk'?previewStride(p.elapsed):null;
  if(p.model){
   const glint=p.action==='fire'?pulsePreview(p.elapsed,$('flare').value==='dim'):null;
   placeGun(p.model,{...glint,...walk,time:p.elapsed,look:inspect,focus:ratio,draw,refill:p.action==='reload'?ratio:0});
   brass.seek(p.elapsed);
  }else{
   mock.time=p.elapsed;mock.player.swungAt=p.action==='swing'?0:-5;
   closeRig.update(mock,p.elapsed,draw,inspect,walk?.bob||0,0,0,{...walk,focus:ratio,alternate:lastSwing});
  }
  take.scale.x=$('handSide').value==='left'?-1:1;
  frameMonitor(monitor,selected,p.action,cam.aspect);
  monitor.position.x*=take.scale.x;
  return monitor;
 }
 $('armFire').onclick=()=>play('fire');
 $('armWalk').onclick=()=>play('walk');
 $('armDraw').onclick=()=>play('draw');
 $('armInspect').onclick=()=>play('inspect');
 $('armFx').onclick=()=>play('effect');
 $('armAction').onclick=()=>play(BLADES[selected]?'swing':'reload');
 $('armPause').onclick=()=>pause(!preview?.paused);
 $('armSeek').oninput=e=>{
  if(!preview)return;
  seek(preview.duration*Number(e.target.value)/1000);
 };
 function seek(to){
  pause(true);
  preview.elapsed=to;
  closeRig?.reset();
 }
 function reset(){
  stop();enlarge(false);panX=panY=0;
  if(keys===crew.keys){
   yaw=Math.PI+.61;tilt=.02;zoom=1;drag=null;rotateIdle=true;
   crew.reset();return;
  }
  yaw=BLADES[selected]?-.255:UTILITIES[selected]?-.34:Math.PI/2-.32;
  tilt=BLADES[selected]?.29:UTILITIES[selected]?.28:.205;zoom=1;drag=null;rotateIdle=true;
 }
 const rack=$('skinList'),skinButtons=new Map();
 const dyeButtons=[...$('skinDyes').children];
 let level=0,trial=false;
 const stages=[...$('stagePanel').querySelectorAll('[data-stage]')];
 function stageUI(){
  const id=kit.skins.get(selected),stock=id==='stock',edge=selected===blade;
  $('startTrial').hidden=false;
  $('startTrial').textContent=trial?'취소':stock?'✦　각성 스킨 체험':'스킨 체험';
  $('startTrial').title=trial?'체험을 끝내고 저장된 스킨으로 복귀':'저장한 스킨을 바꾸지 않고 체험합니다';
  $('stageStrip').hidden=stock;
  $('stageAction').hidden=!trial&&(stock||edge);
  $('stageAction').textContent=trial?'이 장비에 저장':'연습장으로　↗';
  $('stageAction').title=trial?'현재 스킨과 색상을 이 장비에 저장합니다':'현재 장비를 고른 상태로 연습장에 입장합니다';
  $('stageSeal').innerHTML=skinSigil(id,level);
  $('stageName').textContent=(trial?'스킨 체험':'각성 미리보기')+'　·　'+STEPS[level];
  $('stageRule').textContent=level?'경기 '+MATCH_STEPS[level-1]+'연속 처치'+(edge?'':'　/　연습 '+COURT_STEPS[level-1]+'연속 성공'):'단계를 선택해 비교하세요';
  for(const b of stages){
   const n=Number(b.dataset.stage);
   b.setAttribute('aria-pressed',String(n===level));
   b.title=n?STEPS[n]+' 효과와 소리 미리보기':'기본 스킨 효과로 비교';
  }
  $('skinAll').textContent=trial?'전체에 저장':'전체에 적용';
 }
 function trySkin(){
  trial=true;level=3;
  const saved=kit.skins.get(selected);
  kit.skins.preview(selected,saved==='stock'?'aurora':saved,kit.skins.dye(selected));
  syncSkin();
 }
 function endTrial(){kit.skins.cancelTrial();trial=false;}
 $('startTrial').onclick=()=>{if(trial){endTrial();level=0;syncSkin();}else trySkin();};
 stages.forEach(b=>b.onclick=()=>{
  level=Number(b.dataset.stage);stageUI();
  if(level)chime(kit.skins.get(selected),level);
 });
 $('stageAction').onclick=()=>{
  if(trial){
   const id=kit.skins.get(selected),v=kit.skins.dye(selected);
   if(kit.skins.choose(selected,id,false,v)){trial=false;syncSkin();$('stageName').textContent='저장 완료 ✓';}
  }else if(WEAPONS[selected]){const key=selected;close();tryRange(key);}
 };
 function syncSkin(){
  const current=PRINTS.find(s=>s.id===kit.skins.get(selected));
  const entry=WEAPONS[selected]||BLADES[selected],v=kit.skins.dye(selected),dye=current.dyes[v];
  const light=dye?.colors[3],fx=kit.skins.effects();
  ui.style.setProperty('--finish',light||entry.color);
  background(light);sky.tint(dye,fx);
  $('skinName').textContent=current.label;
  $('armFinish').textContent=dye?current.finish+'　/　'+dye.name:entry.finish;
  stageUI();
  $('skinDyes').hidden=$('skinFX').hidden=!dye;
  $('skinFX').setAttribute('aria-pressed',String(fx));
  $('skinFX').textContent=fx?'빛 효과 켬':'빛 효과 끔';
  for(const [id,b] of skinButtons){
   const active=id===current.id;
   b.setAttribute('aria-pressed',String(active));
   const variant=active?v:0;
   if(b.firstChild&&b.dataset.variant!==String(variant)){
    b.dataset.variant=String(variant);kit.skins.swatch(b.firstChild,id,variant);
   }
  }
  if(dye)dyeButtons.forEach((b,i)=>{
   const {name,colors:[ink,base,metal,glow]}=current.dyes[i];
   b.textContent=name;b.title=name;
   b.style.setProperty('--swatch','linear-gradient(117deg,'+ink+' 0% 28%,'+base+' 28% 58%,'+metal+' 58% 79%,'+glow+' 79%)');
   b.setAttribute('aria-pressed',String(v===i));
  });
  for(const btn of list.children){
   const key=btn.dataset.gear,finish=PRINTS.find(p=>p.id===kit.skins.get(key));
   const paint=finish?.dyes[kit.skins.dye(key)];
   btn.style.setProperty('--owned',paint?.colors[3]||'transparent');
  }
 }
 function selectSkin(id,all=false,v){
  if(trial&&!all){
   if(!kit.skins.preview(selected,id,v??(kit.skins.get(selected)===id?kit.skins.dye(selected):0)))return;
  }else{
   if(!kit.skins.choose(selected,id,all,v))return;
   trial=false;
  }
  syncSkin();
  if(all)$('skinAll').textContent='전체 적용 ✓';
 }
 dyeButtons.forEach((b,i)=>b.onclick=()=>selectSkin(kit.skins.get(selected),false,i));
 $('skinFX').onclick=()=>{kit.skins.effects(!kit.skins.effects());syncSkin();};
 function skinPanel(showPanel){
  $('skinRack').hidden=$('stagePanel').hidden=!showPanel;
  if(!showPanel){background();return;}
  if(!skinButtons.size)for(const {id,label} of PRINTS){
   const b=document.createElement('button');
   b.type='button';b.dataset.skin=id;b.title=label;b.setAttribute('aria-label',label+' 스킨');
   if(id!=='stock'){
    const swatch=document.createElement('canvas');swatch.width=128;swatch.height=72;
    b.append(swatch);
   }
   b.onclick=()=>selectSkin(id);rack.append(b);skinButtons.set(id,b);
  }
  syncSkin();
 }
 $('skinAll').onclick=()=>selectSkin(kit.skins.get(selected),true);
 function pick(key){
  stop();
  const item=UTILITIES[key],knife=BLADES[key],character=crew.keys.includes(key);
  if(trial&&key!==selected){
   kit.skins.cancelTrial();
   if(item||character){trial=false;level=0;}
   else{
    const saved=kit.skins.get(key);
    kit.skins.preview(key,saved==='stock'?'aurora':saved,kit.skins.dye(key));
   }
  }
  const comparing=character&&keys===crew.keys&&selected!==key;
  $('armCrew').setAttribute('aria-pressed',String(character));
  ui.classList.toggle('cast',character);
  $('crewControls').hidden=!character;
  $('studioHint').hidden=character;
  list.setAttribute('aria-label',character?'대원 목록':'장비 목록');
  keys=character?crew.keys:item?GEAR_KEYS:knife?BLADE_KEYS:guns;
  if(item)lastItem=key;else if(!knife&&!character)lastGun=key;
  $('clipNav').hidden=keys.length<2||!ui.classList.contains('expanded');
  $('compareHint').hidden=$('changeHint').hidden=keys.length<2;
  $('armWeapons').setAttribute('aria-pressed',String(keys===guns));
  $('armItems').setAttribute('aria-pressed',String(!!item));
  $('armBlades').setAttribute('aria-pressed',String(!!knife));
  $('armClips').hidden=character||!!item;
  $('tryGloves').hidden=character||!!item||!!preview;
  listen.hidden=$('armFire').hidden=!WEAPONS[key];
  $('armFx').hidden=!item;
  $('armAction').textContent=knife?'공격':'재장전';
  $('armAction').title=knife?'공격 모션':'재장전 모션 (R)';
  list.classList.toggle('blades',!!knife);
  list.classList.toggle('items',!!item);
  for(const b of list.children){
   b.hidden=!keys.includes(b.dataset.gear);
   b.setAttribute('aria-pressed',String(b.dataset.gear===key));
   b.classList.toggle('equipped',[$('loadout').value,$('sidearm').value,blade].includes(b.dataset.gear));
  }
  if(character){
   selected=key;modelControls();skinPanel(false);model=crew.card(key,comparing);wrap.clear();wrap.add(model.clone);
   if(!comparing)reset();
   return;
  }
  if(!cards.has(key)){
   const clone=(item?kit.token(key):knife?kit.blade(key):kit.equip(key).display).clone();
   if(WEAPONS[key])clone.traverse(part=>{
    if(part.isMesh&&part.geometry.hasAttribute('finishCode')){
     part.receiveShadow=part.castShadow=true;
    }
   });
   if(!item)kit.skins.mirror(key,clone);
   clone.getObjectByName('Inset')?.position.set(0,0,0);
   const bounds=new T.Box3().setFromObject(clone);
   bounds.getCenter(center);clone.position.copy(center).negate();
   cards.set(key,{clone,size:bounds.getSize(new T.Vector3())});
  }
  wrap.clear();selected=key;model=cards.get(key);wrap.add(model.clone);reset();
  const w=item||knife||WEAPONS[key],slot=item?'투척 장비':knife?'근접 무기':w.side?'보조무기':'주무기';
  ui.style.setProperty('--finish',w.color);skinPanel(!item);
  $('armClass').textContent=slot+'　/　'+(item?w.name:w.label);
  $('armTitle').textContent=item?w.code:w.name;
  $('armTag').textContent=item?info[key].tag:w.tag;
  if(item)$('armFinish').textContent=info[key].finish;
  $('armTotal').textContent=' / 0'+keys.length;
  $('armCount').textContent='0'+(keys.indexOf(key)+1);
  const rows=knife?[['전환','V'],['꺼내기','6'],['공격','좌클릭'],['살펴보기','F']]:item?[['선택',w.key+' 키'],['보유량','1개'],['던지기','좌클릭'],['취소','우클릭']]:[['탄창',w.mag+'발'],['예비탄',w.reserve+'발'],['재장전',w.reload.toFixed(2)+'초'],['구매가',w.price?'$'+w.price.toLocaleString():'기본']];
  $('armData').innerHTML=rows.map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('');
  $('armEquip').disabled=!!item||!!knife;
  $('armEquip').textContent=item?'기본 지급　✓':knife?'기본 장착　✓':$(w.side?'sidearm':'loadout').value===key?'장착 중　✓':slot+' 장착';

 }
 // Keep time and playback state when changing the model mid-comparison.
 // Effect events share a start time. Poses of different lengths share a phase.
 function compare(key){
  const previous=preview,wide=ui.classList.contains('expanded');
  const alternate=lastSwing;
  const before={yaw,tilt,zoom,panX,panY,rotateIdle};
  pick(key);
  if(!previous&&wide&&WEAPONS[key]){
   ({yaw,tilt,zoom,panX,panY,rotateIdle}=before);enlarge(true);
  }
  if(previous){
   play(previous.action,previous.audible);
   lastSwing=alternate;
   preview.elapsed=previous.action==='effect'?Math.min(previous.elapsed,preview.duration):
    Math.min(1,previous.elapsed/previous.duration)*preview.duration;
   if(previous.paused)pause(true);
   enlarge(wide);
  }
  list.querySelector('[aria-pressed="true"]').scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function cycle(delta){
  if(keys.length<2)return;
  compare(keys[(keys.indexOf(selected)+delta+keys.length)%keys.length]);
 }
 $('clipPrev').onclick=()=>cycle(-1);
 $('clipNext').onclick=()=>cycle(1);
 for(const key of [...guns,...BLADE_KEYS,...GEAR_KEYS]){
  const b=document.createElement('button'),item=UTILITIES[key],w=item||BLADES[key]||WEAPONS[key];
  b.dataset.gear=key;
  if(item){
   const logo=$('pack-'+key).querySelector('svg').cloneNode(true);
   b.innerHTML='<span><b>'+w.code+'</b><small>'+w.name+'</small></span><kbd>'+w.key+'</kbd>';
   b.prepend(logo);b.style.setProperty('--item',w.color);
  }else b.innerHTML=iconFor(key)+'<span><b>'+w.name+'</b><small>'+w.label+'</small></span><i>✓</i>';
  b.onclick=()=>preview?.paused&&keys.includes(key)&&selected!==key?compare(key):pick(key);
  list.appendChild(b);
 }
 function open(){
  level=0;active=true;show('menu',false);show('armory');pick($('loadout').value);
  $('armBack').focus({preventScroll:true});
 }
 function close(){
  stop();endTrial();level=0;
  enlarge(false);active=false;drag=null;show('armory',false);show('menu');$('openArmory').focus({preventScroll:true});
 }
 $('openArmory').onclick=open;$('armBack').onclick=close;
 $('armReset').onclick=resetView;
 $('armWeapons').onclick=()=>pick(lastGun||$('loadout').value);
 $('armBlades').onclick=()=>pick(blade);
 $('armItems').onclick=()=>pick(lastItem);
 $('armCrew').onclick=()=>pick(crew.current);
 $('armEquip').onclick=()=>{
  if(keys===crew.keys){crew.magnify();return;}
  if(!WEAPONS[selected])return;
  $(WEAPONS[selected].side?'sidearm':'loadout').value=selected;
  save();pick(selected);
 };
 node.oncontextmenu=e=>{if(ui.classList.contains('model-study'))e.preventDefault();};
 node.onpointerdown=e=>{
  translating=ui.classList.contains('model-study')&&(e.button===2||e.button===0&&e.shiftKey);
  if((e.button!==0&&!translating)||preview||e.target.closest('#stagePanel, #gloveRack, button, #lightStudy'))return;
  node.setPointerCapture(e.pointerId);drag=e.pointerId;lastPos=[e.clientX,e.clientY];rotateIdle=false;
 };
 node.onpointermove=e=>{
  if(e.pointerId!==drag)return;
  if(translating){
   panX=clamp(panX+2*(e.clientX-lastPos[0])/node.clientWidth,-2.8,2.8);
   panY=clamp(panY-2*(e.clientY-lastPos[1])/node.clientHeight,-2.8,2.8);
   lastPos=[e.clientX,e.clientY];return;
  }
  yaw+=(e.clientX-lastPos[0])*.009;
  tilt=clamp(tilt+(e.clientY-lastPos[1])*.009,-1.5,1.5);
  lastPos=[e.clientX,e.clientY];
 };
 node.onlostpointercapture=()=>{drag=null;};
 node.onwheel=e=>{
  e.preventDefault();if(preview)return;
  const full=ui.classList.contains('model-study'),before=zoom;
  zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.68,full?4.2:1.86);
  if(full){
   const b=node.getBoundingClientRect(),x=(e.clientX-b.left)*2/b.width-1,y=1-(e.clientY-b.top)*2/b.height;
   panX=clamp(x+(panX-x)*zoom/before,-2.8,2.8);panY=clamp(y+(panY-y)*zoom/before,-2.8,2.8);
  }
 };
 function resetView(){
  const full=ui.classList.contains('model-study');reset();if(full)enlarge(true);
 }
 node.ondblclick=e=>{if(!e.target.closest('button'))resetView();};
 function keyboard(e){
  if(e.code==='Escape'){if(ui.classList.contains('expanded'))enlarge(false);else close();return;}
  if(e.code==='Space'&&(e.target===listen||wardrobe.contains(e.target)||e.target===$('tryGloves')||$('skinRack').contains(e.target)||$('stagePanel').contains(e.target)))return;
  if(keys===crew.keys)crew.keyboard(e);
  if(!e.repeat&&e.code==='KeyZ'&&(preview||WEAPONS[selected]))enlarge(!ui.classList.contains('expanded'));
  if(preview&&(e.code==='Period'||e.code==='Comma')){
   e.preventDefault();
   seek(clamp(preview.elapsed+(e.code==='Comma'?-1:1)/60,0,preview.duration));return;
  }
  if(e.target===$('armSpeed')&&e.code.startsWith('Arrow'))return;
  if(!e.repeat&&e.code==='KeyW'&&!UTILITIES[selected])play('walk');
  if(!e.repeat&&e.code==='KeyF')play('inspect');
  if(!e.repeat&&e.code==='KeyT'&&WEAPONS[selected])play('fire');
  if(!e.repeat&&e.code==='KeyR'&&WEAPONS[selected])play('reload');
  if(preview&&e.code==='Space'){e.preventDefault();if(!e.repeat)pause(!preview.paused);return;}
  if(e.target===$('armSeek')&&!e.shiftKey&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))return;
  if(['KeyV','Digit6'].includes(e.code))pick(blade);
  if(['Digit3','Digit4','Digit5'].includes(e.code))pick(GEAR_KEYS[Number(e.code.at(-1))-3]);
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   e.preventDefault();
   cycle(e.code==='ArrowLeft'?-1:1);
  }
 }
 function render(t){
  const rect=node.getBoundingClientRect(),w=rect.width,h=rect.height;
  if(w<=1||h<=1)return;
  cam.aspect=w/h;cam.updateProjectionMatrix();
  const {size}=model;
  const extent=BLADES[selected]?Math.max((size.y+size.z*.32)*1.21,size.x*1.21/cam.aspect):
   Math.max((size.y+size.x*.2)*1.38,size.z*1.228/cam.aspect);
  const full=ui.classList.contains('model-study');
  if(backdrop!==(full?lightMode:-1))background(studioTint);
  const safety=full?Math.max(.2,.57*Math.abs(Math.cos(yaw))+.10):.68;
  const distance=Math.max(size.z*safety,extent/(2*zoom*Math.tan(cam.fov*Math.PI/360)));
  cam.position.set(0,0,distance);
  const plane=distance*Math.tan(cam.fov*Math.PI/360);
  pivot.position.set(full?panX*plane*cam.aspect:0,full?panY*plane:0,0);
  pivot.rotation.set(tilt,0,BLADES[selected]?.078:-.033);
  wrap.rotation.y=yaw+(rotateIdle?.08*Math.sin(t*.83):0);
  if(keys===crew.keys)crew.draw(t,cam,pivot,wrap,yaw,tilt,zoom,rotateIdle);
  renderer.setClearColor(base);renderer.clear();
  renderer.setViewport(rect.left,innerHeight-rect.bottom,w,h);
  // The map's depth and reflection passes clear their targets. Constrain
  // their final canvas clear as well as the draw to the studio rectangle.
  renderer.setScissor(rect.left,innerHeight-rect.bottom,w,h);
  renderer.setScissorTest(true);
  try{
   sky.frame(t,cam.aspect,!preview&&(WEAPONS[selected]||BLADES[selected])?level:0,$('quality').value==='low');
   if(!preview)kit.skins.frame(selected,t,0,false,level);
   const lens=preview?stage(t):cam;
   if(lens){
    const lastMapPass=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=false;
    try{studioLights();renderer.render(scene,lens);}
    finally{renderer.shadowMap.needsUpdate=lastMapPass;}
   }
  }finally{
   kit.reflectedLight();renderer.setScissorTest(false);
   renderer.setViewport(0,0,innerWidth,innerHeight);
  }
 }
 function showcase(mode){
  // Use the same timeline and camera as the normal inspection. The
  // saved hand preference and the selected match loadout stay intact.
  if(mode==='studio'){open();enlarge(true);return;}
  if(mode==='sound'){
   open();pick('sniper');listen.focus({preventScroll:true});return;
  }
  if(mode==='gloves'){
   open();pick(blade);play('inspect');
   preview.elapsed=preview.duration*.28;
   $('armSpeed').value='0.25';enlarge(true);pause(true);return;
  }
  if(mode==='casings'){
   open();pick('ar');play('fire',false);
   preview.elapsed=.301;$('armSpeed').value='0.25';enlarge(true);pause(true);return;
  }
  if(mode==='fire'){
   open();pick('ar');play('fire',false);
   preview.elapsed=.212;$('armSpeed').value='0.5';enlarge(true);return;
  }
  const effects=mode==='effects',hands=mode==='hands';
  open();pick(effects?'frag':blade);play(effects?'effect':hands?'walk':'inspect',false);
  if(hands){preview.elapsed=.78;$('armSpeed').value='0.5';enlarge(true);}
  if(effects){preview.elapsed=.584;pause(true);}
 }
 function portrait(){
  open();pick(crew.current);crew.magnify();
 }
 return {showcase,portrait,awaken(){open();trySkin();},get trial(){return trial;},get level(){return level;},get selected(){return selected},get active(){return active},get preview(){return preview?.action||null},get casingCount(){return brass.count},get blade(){return blade},keyboard,render};
}

// A pair of narrow, segmented trails and a field of floating prisms.
// Prebuild the vertices once. Only time, colour and draw range change.
function makeStudioSky(T,scene){
 const geometry=new T.BufferGeometry(),vertices=[],indices=[];
 function segment(a,b){
  const i=vertices.length/3;
  vertices.push(a,-1,b,a,1,b);
  if(a>0)indices.push(i-2,i,i-1,i-1,i,i+1);
 }
 for(let i=0;i<108;i++){
  const j=vertices.length/3;
  vertices.push(-1,-1,i+1,1,-1,i+1,-1,1,i+1,1,1,i+1);
  indices.push(j,j+1,j+2,j+2,j+1,j+3);
 }
 for(let k=0;k<2;k++)for(let i=0;i<=128;i++)segment(i/128,-k);
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);
 const u={clock:{value:0},ratio:{value:1},aura:{value:new T.Color()},facet:{value:new T.Color()},power:{value:0}};
 const material=new T.ShaderMaterial({
  uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   uniform float clock,ratio,power;
   varying vec2 uvLocal;
   varying vec3 shine;
   void main(){
    float id=position.z;
    vec2 center;
    uvLocal=position.xy;
    if(id>0.){
     float seed=fract(id*.61803399),speed=.017+.045*fract(id*.433);
     float life=fract(clock*speed+fract(id*.7131));
     float vivid=pow(fract(id*.371),4.);
     float pulse=sin(3.14159*life)*(.78+.22*cos(clock*(1.32+seed)+id))*(.26+power*.16);
     center=vec2(seed*1.96-.98+.033*sin(clock*.53+id),2.08*life-1.04);
     center+=position.xy*vec2(1./ratio,1.)*(.011+.064*vivid)*(.73+pulse*.45);
     shine=vec3(1.,fract(id*.229),pulse);
    }else{
     float a=position.x*6.2831853;
     float turn=.14*sin(clock*.47+id)+.32+id*.69;
     vec2 v=vec2((.78+.083*id)*cos(a),(.50-.11*id)*sin(a));
     center=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*v;
     center+=.078*position.y*vec2(cos(a)/ratio,sin(a));
     float tail=fract(position.x-clock*.085+id*.39);
     shine=vec3(0.,.5+.49*sin(a*2.+clock),.16+.71*pow(tail,4.));
    }
    gl_Position=vec4(center,.99999,1.);
   }`,
  fragmentShader:`
   uniform vec3 aura,facet;
   varying vec2 uvLocal;
   varying vec3 shine;
   void main(){
    vec3 tint=mix(aura,facet,shine.y);
    float light;
    if(shine.x>.5){
     vec2 a=abs(uvLocal);
     float ray=min(a.x,a.y)*11.+max(a.x,a.y);
     float crossLight=1.-smoothstep(.04,1.,ray);
     light=crossLight+.7*exp(-length(a)*5.);
     tint+=vec3(.74)*crossLight;
    }else{
     float d=abs(uvLocal.y);
     light=.86*exp(-22.*d)+.25*exp(-3.8*d)+.24*exp(-37.*abs(uvLocal.y-.32));
    }
    gl_FragColor=vec4(tint,light*shine.z);
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Mesh(geometry,material);mesh.name='Awakening sky';
 mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=-5;scene.add(mesh);
 let enabled=false;
 return {
  tint(dye,fx){
   enabled=!!(dye&&fx);
   if(enabled){u.aura.value.set(dye.colors[3]);u.facet.value.set(dye.colors[2]);}
  },
  frame(time,ratio,level,lite){
   mesh.visible=enabled&&level>0;
   if(!mesh.visible)return;
   u.clock.value=time;u.ratio.value=ratio;u.power.value=level;
   const stars=lite?24+level*8:level===1?54:108;
   geometry.setDrawRange(0,6*(stars+(lite?0:(level-1)*128)));
  }
 };
}
