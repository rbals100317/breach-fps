import {FRONT_LIVERIES} from './front-livery.js';
import {beginInterruption,interruptionGuard,findInterruption} from './front-recover.js';
import {createPlayGuard,skipPlayShortcut} from './play-guard.js';
import {FrontKeys,frontLookRate,frontDeployments} from './front-control.js';
import {Mirage} from './mirage.js';
import {MIRAGE_RIDES,mirageList} from './mirage-siege.js';
import {frontRanking} from './front-roster.js';
import {saltTour,saltTourCamera} from './front-tour.js';
import {saltDesk} from './front-desk.js';
import {SaltMotion,SaltCadence,SaltBudget} from './front-motion.js';
import {clamp} from './core.js';
import {Ashfall} from './ashfall.js';
import {FRONT_ARMS,FRONT_SERIES,FRONT_MAIN,FRONT_SIDE} from './front-kit.js';
import {Saltwind} from './saltwind.js';
import {FrontMatch,FRONT} from './front-match.js';
import {saltView,saltCamera} from './front-view.js';
import {saltHUD} from './front-hud.js';
import {frontAudio} from './front-audio.js';
import {adaptiveResolution} from './resolution.js';

export function openFront(){
  const playGuard=createPlayGuard(),interruption=interruptionGuard();
  const el=id=>document.getElementById(id);
  const root=el('front'),screen=el('frontHud'),chart=el('frontChart');
  const intro=el('frontIntro'),modal=el('frontModal'),primary=el('frontPrimary'),side=el('frontSide');
  const gadget=el('frontGadget');
  const difficulty=el('frontDifficulty'),quality=el('frontQuality');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const levels=['auto','low','high','ultra'];
  function read(key){try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}}
  const saved=read('breach-front-1'),classic=read('breach-settings');
  const query=new URLSearchParams(location.search);
  const lightParam=query.get('light');
  let sharedLight=['day','sunset','cloud','moon'].includes(lightParam);
  const num=(n,value,min,max)=>Number.isFinite(+n)?clamp(+n,min,max):value;
  const settings={
    effects:['calm','cinema'].includes(saved.effects)?saved.effects:'auto',minimal:saved.minimal===true,
    autoRun:saved.autoRun===true,blastVolume:num(saved.blastVolume,.85,0,1),ambience:num(saved.ambience,.35,0,1),
    livery:Object.hasOwn(FRONT_LIVERIES,saved.livery)?saved.livery:'stock',
    reflections:saved.reflections==='off'?'off':'auto',
    quality:levels.includes(saved.quality)?saved.quality:'auto',
    light:sharedLight?lightParam:['sunset','cloud','moon'].includes(saved.light)?saved.light:'day',
    fov:num(saved.fov??classic.fov,75,55,105),
    zoomSense:num(saved.zoomSense,1,.25,2),driveSense:num(saved.driveSense,1,.25,2),
    motion:num(saved.motion,num(classic.movement,80,0,120)/100,0,1.2),
    invert:saved.invert===true,runToggle:saved.autoRun!==true&&saved.runToggle===true,crouchToggle:saved.crouchToggle===true,
    aimToggle:saved.aimToggle===true,driveMode:saved.driveMode==='free'?'free':'follow',
    fx:saved.fx==='off'?'off':'auto',left:classic.handSide==='left',
    sensitivity:num(saved.sensitivity??classic.sensitivity,1,.15,3),
    volume:num(saved.volume??classic.volume,.6,0,1),
    stepVolume:num(saved.stepVolume??classic.stepVolume,.85,0,1),shotVolume:num(saved.shotVolume??classic.shotVolume,1,0,1),
    spatial:(saved.spatial??classic.spatial)==='stereo'?'stereo':'headphones',dim:classic.flare!=='full',
    forceCPU:query.get('render')==='cpu'
  };
  const view={
    overview:true,left:settings.left,board:false,scorePage:0,map:false,fly:0,orbit:0,tilt:0,feed:[],
    fov:settings.fov,dim:settings.dim,ads:false,scale:1,fps:0,stats:saved.stats??(classic.stats==='on'),
    motion:reduce.matches?0:settings.motion
  };
  const field=['ashfall','saltwind','mirage'].includes(query.get('map'))?query.get('map'):saved.field;
  const role=field==='mirage'?query.get('role'):null;
  const defend=(role==='attack'||role==='defend'?role:saved.mirageRole)==='defend';
  const map=field==='mirage'?new Mirage(defend):field==='saltwind'?new Saltwind():new Ashfall();
  const starts=map.starts||[0,1,2];
  const fleet=map.desert?{...FRONT.rides,...MIRAGE_RIDES}:FRONT.rides;
  const allowed=map.desert?mirageList(defend):[...Object.keys(FRONT.rides),'foot'];
  if(map.desert){
    const bay=el('frontFleet');
    const originals=new Map(Array.from(bay.querySelectorAll('button'),b=>[b.dataset.ride,b]));
    const icons={
      atlas:'M5 24l7-9h14l5-10h30l6 8h18v5H72l15 7-6 12H12zM15 27l4 5h57l4-5zM36 10v6h19v-6z',
      spire:'M3 36l4-9h18l5-10h-7V8h16V3h12v5h10v3h28v5H60v3h-6l6 8h21l4 9zM38 20v7h9v-7z',
      orca:'M3 22l4-15h52l10 10 16 4 5 10H3zm48-11v6h11l-5-6zM11 12v5h30v-5z',
      dart:'M5 29l6-13h12l9-7h8V3h13v5h20v4H56l9 7 21 3v7zm30-16-6 6h27l-6-6z',
      haven:'M8 29V6h47V3h9v5h7l6 10 10 3v8zm19-19v4h-5v5h5v5h5v-5h5v-5h-5v-4zM60 12v6h11l-5-6z'
    };
    const buttons=allowed.map(key=>{
      if(originals.has(key))return originals.get(key);
      const spec=fleet[key],b=originals.get(spec.chassis).cloneNode(true);
      b.dataset.ride=key;b.querySelector('b').textContent=spec.name;
      b.querySelector('small').textContent=spec.fixed?'고정식':spec.seats+'인승';
      const wheels=key==='orca'?[14,34,55,76]:key==='haven'||key==='dart'?[19,72]:[];
      b.querySelector('svg').innerHTML='<path fill-rule="evenodd" d="'+icons[key]+'"/>'+
        wheels.map(x=>'<circle cx="'+x+'" cy="30" r="7"/>').join('');
      return b;
    });
    bay.replaceChildren(...buttons);
    el('frRole').hidden=false;
    for(const b of el('frRole').querySelectorAll('button')){
      b.setAttribute('aria-pressed',String((b.dataset.role==='defend')===defend));
      b.onclick=()=>{
        if((b.dataset.role==='defend')===defend)return;
        const next=new URL(location.href);
        next.searchParams.set('map','mirage');next.searchParams.set('mode','frontline');
        next.searchParams.set('role',b.dataset.role);next.searchParams.delete('tab');next.searchParams.delete('item');next.hash='';
        save('mirage',b.dataset.role);
        location.assign(next.href);
      };
    }
    el('frMapType').textContent=defend?'수비 · 3단계 공방전':'공격 · 3단계 공방전';
    el('frMapCopy').textContent=defend?'차량 12대와 고정 포대 12기로 방어합니다. 12분 동안 G를 지키거나 공격팀 전력을 소진시키세요.':
      '기갑 차량 36대와 함께 D 관문을 돌파하세요. E와 F를 모두 확보한 뒤 12분 안에 G 관제소를 점령하세요.';
    el('frRuleA').textContent='미라지 91은 단계별 공방전입니다. 공격팀은 D → E와 F → G 순서로 거점을 점령합니다. 거점 안에 공격팀이 더 많으면 점령이 진행되며, 수비팀이 더 많으면 진행도가 줄어듭니다. 점령이 끝난 거점은 다시 빼앗기지 않습니다.';
    el('frRuleB').textContent='공격팀 전력은 900입니다. 탈락하면 1씩 줄어듭니다. 전력이 먼저 떨어지거나 12분이 끝날 때 G가 남아 있으면 수비팀이 승리합니다. 수비팀은 E로 고정 포대에 탑승하며, 거점을 잃으면 해당 포대도 사라집니다.';
  }

  root.dataset.field=map.rules.id;
  root.setAttribute('aria-label',map.rules.name+(map.desert?' 공방전':' 대형 점령전'));
  el('frMapName').textContent=map.rules.name;
  el('frMapTitle').textContent=map.rules.title;
  if(map.trench){
    el('frMapType').textContent='1917 참호전';
    el('frMapCopy').textContent='북쪽 참호에서 무인지대까지, 일곱 거점을 두고 겨룹니다. 폭발로 패인 땅과 무너진 건물은 경기 내내 남습니다.';
  }
  el('frontScene').setAttribute('aria-label',map.rules.name+' 3D 전장');
  for(const b of root.querySelectorAll('[data-battle]')){
    b.setAttribute('aria-pressed',String(b.dataset.battle===map.rules.id));
    b.onclick=()=>{
      if(map.rules.id===b.dataset.battle)return;
      const next=new URL(location.href);
      next.searchParams.set('map',b.dataset.battle);next.searchParams.set('mode','frontline');
      next.searchParams.delete('tab');next.searchParams.delete('item');next.hash='';
      next.searchParams.delete('role');
      if(b.dataset.battle==='mirage')next.searchParams.set('role',roleKey);
      save(b.dataset.battle);location.assign(next.href);
    };
  }
  for(const [i,b] of el('frontSites').querySelectorAll('button').entries()){
    const site=map.rules.zones[starts[i]];
    b.dataset.site=site.id;b.querySelector('em').textContent=site.code;b.lastChild.textContent=site.name;
  }
  const hud=saltHUD(map,screen,chart,el('frontHaze')),audio=frontAudio(settings),adaptive=new SaltBudget(adaptiveResolution());
  let scene=el('frontScene'),graphics;
  function makeView(){
    try{graphics=saltView(map,scene,el('frontSky'),settings);}
    catch(error){
      if(settings.forceCPU)throw error;
      useSoftware();return;
    }
    el('frontBackend').textContent=graphics.gpu?'WebGL 2　 /　 PC':'소프트웨어 3D　 /　 PC';
  }
  function useSoftware(){
    const swap=scene.cloneNode(false);scene.replaceWith(swap);scene=swap;
    settings.forceCPU=true;makeView();
  }
  scene.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    if(playing())pause();
    useSoftware();view.last=null;draw(.03);tuneNote();
  });
  makeView();
  const keys=new FrontKeys();
  const roleKey=defend?'defend':'attack',deployments=frontDeployments(saved);
  const slotKey=map.desert?roleKey:map.rules.id,prefs=deployments[slotKey];
  let spawn=starts.includes(prefs.spawn)?prefs.spawn:map.desert?starts[0]:1;
  let ride=allowed.includes(prefs.ride)?prefs.ride:map.desert?allowed[0]:map.trench?'foot':'scout';
  let game=new FrontMatch(map,{spawn,ride});
  let state='intro',fire=false,tap=false,aim=false,drag=0,middle=null;
  const motion=new SaltMotion(),cadence=new SaltCadence();
  let now=0,acc=0,lastDraw=0,dropLock=false,lastLook=0,lastWheel=-1e4;
  const playing=()=>state==='play';
  const locked=()=>document.pointerLockElement===screen;
  function save(selectedField=map.rules.id,selectedRole=roleKey){
    try{localStorage.setItem('breach-front-1',JSON.stringify({...deployments,[slotKey]:{spawn,ride},
      mirageRole:selectedRole,field:selectedField,weapon:primary.value,gadget:gadget.value,
      side:side.value,difficulty:difficulty.value,volume:settings.volume,
      stepVolume:settings.stepVolume,shotVolume:settings.shotVolume,spatial:settings.spatial,
      effects:settings.effects,minimal:settings.minimal,autoRun:settings.autoRun,blastVolume:settings.blastVolume,ambience:settings.ambience,
      fov:settings.fov,zoomSense:settings.zoomSense,driveSense:settings.driveSense,motion:settings.motion,
      invert:settings.invert,runToggle:settings.runToggle,crouchToggle:settings.crouchToggle,
      aimToggle:settings.aimToggle,driveMode:settings.driveMode,fx:settings.fx,reflections:settings.reflections,livery:settings.livery,
      sensitivity:settings.sensitivity,quality:settings.quality,light:sharedLight?saved.light:settings.light,stats:view.stats}));}catch{}
  }
  const desk=saltDesk(el,()=>({
    site:game.zones[spawn],ride,vehicle:fleet[ride],level:difficulty.value,
    gear:[primary.value,side.value,'pack','mine','orb','arc',gadget.value],
    spec:gearText(primary.value),sideSpec:gearText(side.value),
    labels:[FRONT_ARMS[primary.value].name,FRONT_ARMS[side.value].name,'의료 가방','지뢰','충격 수류탄','아크 런처',gadget.value==='c4'?'C4':'다이너마이트'],
    summary:el('frontPerk').textContent
  }),(...args)=>graphics.portrait(...args),(...args)=>graphics.finish(...args));
  const swatches=el('frSwatches');
  const toCss=n=>'#'+n.toString(16).padStart(6,'0');
  for(const [key,scheme] of Object.entries(FRONT_LIVERIES)){
    const button=document.createElement('button');
    button.type='button';button.dataset.scheme=key;
    button.setAttribute('aria-label',scheme.name);button.title=scheme.name;
    for(const k of ['base','low','ink','pin'])button.style.setProperty('--'+k,toCss(scheme[k]));
    button.onclick=()=>{
      settings.livery=key;swatchState();desk.update();save();lastDraw=0;
    };
    swatches.append(button);
  }
  function swatchState(){
    el('frLivery').hidden=!fleet[ride];
    el('frLiveryName').textContent=FRONT_LIVERIES[settings.livery].name;
    for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.scheme===settings.livery));
  }
  function select(){
    swatchState();
    for(const b of el('frontSites').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.site)===spawn));
    for(const b of el('frontFleet').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ride===ride));
    const v=fleet[ride];
    el('frontPerk').textContent=v?v.hp+' HP · '+v.perk:'의료 가방 · 지뢰 · 아크';
    hud.preview(game,spawn);desk.update();
  }
  function setList(node,list,choice){
    for(const special of [true,false]){
      const group=document.createElement('optgroup');
      group.label=special?'FRONTLINE 전용':'공용';
      for(const code of list)if(!!FRONT_SERIES[code]===special)group.append(new Option(FRONT_ARMS[code].name,code));
      node.append(group);
    }
    node.value=list.includes(choice)?choice:list[0];
  }
  function gearText(code){
    const w=FRONT_ARMS[code];return w.tag+' · '+w.mag+'발';
  }
  setList(primary,FRONT_MAIN,FRONT_MAIN.includes(saved.weapon)?saved.weapon:map.trench?'lark':'ar');
  setList(side,FRONT_SIDE,saved.side);
  if(saved.gadget==='dynamite')gadget.value='dynamite';
  function clearSharedItem(){
    if(!query.has('item'))return;
    query.delete('item');
    const next=new URL(location.href);next.searchParams.delete('item');
    try{history.replaceState(history.state,'',next.href);}catch{}
  }
  gadget.onchange=()=>{clearSharedItem();desk.update();desk.inspect(6);save();};
  if(['easy','normal','hard'].includes(saved.difficulty))difficulty.value=saved.difficulty;
  el('frontSites').querySelectorAll('button').forEach(b=>b.onclick=()=>{spawn=Number(b.dataset.site);select();save();});
  el('frontFleet').querySelectorAll('button').forEach(b=>b.onclick=()=>{ride=b.dataset.ride;select();save();});
  const tour=saltTour(el,view,()=>game,
    ()=>{state='tour';intro.hidden=true;},
    ()=>{state='intro';intro.hidden=false;warm();},
    ()=>{lastDraw=0;});
  chart.onclick=e=>{
    const b=chart.getBoundingClientRect(),i=hud.startAt((e.clientX-b.left)*chart.width/b.width,(e.clientY-b.top)*chart.height/b.height);
    if(i!==null&&starts.includes(i)){spawn=i;select();save();}
    else if(i!==null)tour.open(i);
  };
  select();
  // Warm one small noise texture per idle slice, even if the loadout changes.
  let nextCloud=0;
  function warmCloud(){
    if(document.hidden||state!=='intro')return;
    hud.primeSmoke(nextCloud++);
    if(nextCloud<4)queueCloud();
  }
  function queueCloud(){
    if(window.requestIdleCallback)window.requestIdleCallback(warmCloud,{timeout:900});
    else setTimeout(warmCloud,110);
  }
  queueCloud();
  // Only spend idle time on the chosen loadout, never all combinations.
  let warmGeneration=0;
  function warm(){
    const version=++warmGeneration;
    const items=[[primary.value,0],[primary.value,1],[side.value,0],[side.value,1],['arc',0]];
    const schedule=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:500}):setTimeout(fn,75);
    let rig=0;
    function one(){
      if(version!==warmGeneration||state!=='intro'||document.hidden)return;
      if(items.length)graphics.prime(...items.shift());
      else graphics.primeActor(rig++);
      if(items.length||(graphics.gpu||settings.quality!=='low')&&rig<6)schedule(one);
    }
    schedule(one);
  }
  [primary,side].forEach((item,i)=>item.onchange=()=>{
    clearSharedItem();desk.update();desk.inspect(i);save();warm();
  });
  difficulty.onchange=()=>{desk.update();save();};
  desk.values(settings,view);
  desk.meter.onchange=()=>{view.stats=desk.meter.value==='on';save();};
  const lighting=el('frLight');
  lighting.value=settings.light;
  lighting.querySelector('[value="cloud"]').textContent=map.desert?'모래바람':'비 오는 날';
  lighting.onchange=()=>{
    if(sharedLight){
      sharedLight=false;
      const next=new URL(location.href);next.searchParams.delete('light');
      try{history.replaceState(history.state,'',next.href);}catch{}
    }
    settings.light=lighting.value;graphics.setLight(settings.light);
    lastDraw=0;save();
  };
  quality.value=settings.quality;
  quality.onchange=()=>{settings.quality=quality.value;adaptive.reset();view.scale=1;tuneNote();save();};
  const vol=el('frontVol'),sense=el('frontSense');
  vol.value=settings.volume;sense.value=settings.sensitivity;
  vol.oninput=()=>{settings.volume=+vol.value;desk.values(settings,view);audio.volume(settings.volume);save();};
  sense.oninput=()=>{settings.sensitivity=+sense.value;desk.values(settings,view);save();};
  const tunePages=root.querySelectorAll('[data-options]'),tuneButtons=root.querySelectorAll('[data-tune]');
  const descriptions={
    image:'강화 효과는 화염과 불씨를 늘립니다. 충격파 굴절은 WebGL 2 정밀 음영에서 보입니다.',
    audio:'전장과 날씨에 따라 바람과 빗소리가 달라집니다. 변경한 음량은 경기 시작·재개 시 적용됩니다.',
    look:'확대·차량 감도는 기본 감도에 곱해져요.',
    move:'자동 질주 시 W로 뛰고 Shift로 걷습니다. 달리다가 C로 슬라이딩하고, 차량에서는 Z로 정면을 봅니다.'
  };
  let group='image';
  function tuneNote(){
    let note=descriptions[group];
    if(group==='image'){
      if(!graphics.gpu)note='소프트웨어 3D에서는 정밀 음영과 화면 공간 반사를 지원하지 않습니다.';
      else if(settings.quality==='low')note='성능 모드에서는 정밀 음영과 화면 공간 반사가 꺼집니다.';
      else if(settings.fx==='off')note='정밀 음영을 켜면 물과 젖은 노면에 주변 물체를 반사할 수 있습니다.';
      else if(settings.reflections==='off')note='물과 젖은 노면에 하늘만 반사됩니다.';
    }
    el('frTuneNote').textContent=note;
  }
  function tuneTab(key){
    group=key;
    for(const b of tuneButtons)b.setAttribute('aria-pressed',String(b.dataset.tune===key));
    for(const q of tunePages)q.hidden=q.dataset.options!==key;
    tuneNote();
  }
  tuneButtons.forEach((b,i)=>{
    b.onclick=()=>tuneTab(b.dataset.tune);
    b.onkeydown=e=>{
      const n=tuneButtons.length;
      const j={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(!Number.isInteger(j)||e.altKey||e.ctrlKey||e.metaKey)return;
      e.preventDefault();tuneTab(tuneButtons[j].dataset.tune);tuneButtons[j].focus();
    };
  });
  const percent=v=>Math.round(v*100)+'%';
  const slides=[['frStepVolume','stepVolume',percent],['frShotVolume','shotVolume',percent],
    ['frBlastVolume','blastVolume',percent],['frAmbience','ambience',percent],
    ['frZoom','zoomSense',v=>v.toFixed(2)+'×'],['frDriveSense','driveSense',v=>v.toFixed(2)+'×'],
    ['frFov','fov',v=>Math.round(v)+'°'],['frMotion','motion',v=>Math.round(v*100)+'%']];
  const switches=[['frMinimal','minimal'],['frLowMode','crouchToggle'],['frAimMode','aimToggle'],['frInvert','invert']];
  function tuneValues(){
    for(const [id,k,label] of slides){
      el(id).value=settings[k];el(id+'Read').textContent=label(settings[k]);
    }
    for(const [id,k] of switches)el(id).value=settings[k]?'on':'off';
    el('frRunMode').value=settings.autoRun?'auto':settings.runToggle?'on':'off';
    el('frEffects').value=settings.effects;
    view.minimal=settings.minimal;view.autoRun=settings.autoRun;
    view.effects=reduce.matches?'calm':settings.effects;
    settings.dim=view.dim=view.effects==='calm'||classic.flare!=='full';
    el('frSpatial').value=settings.spatial;
    el('frReflections').value=settings.reflections;
    el('frFX').value=settings.fx;el('frDriveMode').value=settings.driveMode;
    view.runToggle=settings.runToggle;view.fov=settings.fov;view.motion=reduce.matches?0:settings.motion;
    if(reduce.matches)el('frMotionRead').textContent='동작 줄이기';
    el('frMotion').disabled=reduce.matches;
    vol.value=settings.volume;sense.value=settings.sensitivity;quality.value=settings.quality;
    desk.values(settings,view);
  }
  function applyTune(){tuneValues();tuneNote();save();lastDraw=0;}
  reduce.addEventListener?.('change',tuneValues);
  for(const [id,k] of slides)el(id).oninput=()=>{settings[k]=+el(id).value;applyTune();};
  for(const [id,k] of switches)el(id).onchange=()=>{settings[k]=el(id).value==='on';applyTune();};
  el('frEffects').onchange=()=>{settings.effects=el('frEffects').value;applyTune();};
  el('frRunMode').onchange=()=>{
    const mode=el('frRunMode').value;
    settings.runToggle=mode==='on';settings.autoRun=mode==='auto';applyTune();
  };
  el('frDriveMode').onchange=()=>{settings.driveMode=el('frDriveMode').value;applyTune();};
  el('frReflections').onchange=()=>{settings.reflections=el('frReflections').value;applyTune();};
  el('frSpatial').onchange=()=>{settings.spatial=el('frSpatial').value;applyTune();};
  el('frFX').onchange=()=>{settings.fx=el('frFX').value;applyTune();};
  el('frDefaults').onclick=()=>{
    if(group==='image'){
      Object.assign(settings,{quality:'auto',fx:'auto',reflections:'auto',effects:'auto',minimal:false});
      adaptive.reset();view.scale=1;view.stats=false;
    }else if(group==='audio'){
      Object.assign(settings,{volume:.6,stepVolume:.85,shotVolume:1,blastVolume:.85,ambience:.35,spatial:'headphones'});
      audio.volume(settings.volume);
    }else if(group==='look')Object.assign(settings,{sensitivity:1,zoomSense:1,driveSense:1,fov:75,invert:false,motion:.8});
    else Object.assign(settings,{autoRun:false,runToggle:false,crouchToggle:false,aimToggle:false,driveMode:'follow'});
    applyTune();
  };
  tuneTab('image');tuneValues();
  root.querySelector('[data-fr-full]').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}
    catch{el('frontBackend').textContent='브라우저의 전체 화면 기능을 사용해 주세요.';}
  };

  function resetInput(){
    keys.clear();fire=tap=aim=view.board=view.ads=false;drag=0;middle=null;
    view.swayX=view.swayY=0;lastWheel=-1e4;
    if(game?.player)game.player.queued=false;
  }
  function cameraReset(){
    view.orbit=view.tilt=0;view.last=null;lastLook=game.time;
  }
  function cursor(){
    const free=playing()&&game.player.alive&&!view.map&&!view.board&&!locked();
    screen.classList.toggle('fr-locked',locked());
    screen.classList.toggle('fr-aim',free);
    el('frontHint').hidden=!free;
    el('frontHint').textContent='V  마우스 고정    ·    휠 버튼 드래그 또는 방향키로 시점 이동';
  }
  function release(){
    if(locked()){dropLock=true;document.exitPointerLock();}
    cursor();
  }
  function capture(){
    if(!playing()||view.map||view.board||!game.player.alive||locked())return;
    try{screen.requestPointerLock?.()?.catch(()=>cursor());}catch{cursor();}
    cursor();
  }
  document.addEventListener('pointerlockchange',()=>{
    middle=null;
    if(locked()&&(!playing()||view.map||!game.player.alive)){release();return;}
    if(!locked()&&!dropLock&&playing()&&!view.map&&game.player.alive)pause();
    dropLock=false;cursor();
  });
  document.addEventListener('pointerlockerror',cursor);
  function showDialog(kind){
    state=kind;playGuard.set(kind==='pause',false);resetInput();release();audio.pause();
    const done=kind==='end',help=kind==='guide';
    el('frontTitle').textContent=done?(game.winner<0?'무승부':game.winner===0?'승리':'패배'):help?'조작법과 경기 규칙':'일시 정지';
    el('frontResult').hidden=!done;el('frontHelp').hidden=done;
    el('frontLeave').hidden=help;el('frPauseLoad').hidden=kind!=='pause';
    el('frontResume').textContent=done?'같은 설정으로 다시 출격':help?'닫기':'계속하기';
    desk.dialog(true);desk.values(settings,view);modal.hidden=false;el('frontResume').focus({preventScroll:true});
    if(done){
      const p=game.player,b=el('frontResult'),sec=Math.ceil(game.time);
      const rank=game.actors.filter(a=>a.team===0&&a.points>p.points).length+1;
      const score=document.createElement('strong'),list=document.createElement('div'),notes=document.createElement('p');
      score.textContent=game.siege?'미라지 91   /   '+(defend?'수비':'공격')+'   ·   돌파 거점 '+game.siege.captured+' / 4':'TIDE  '+Math.ceil(game.tickets[0])+'  /  '+Math.ceil(game.tickets[1])+'  EMBER';
      for(const [title,value] of [['처치',p.kills],['탈락',p.deaths],['점령',p.captures],['치료',Math.round(p.healing)],['차량 파괴',p.vehicles],['점수',Math.round(p.points)]]){
        const row=document.createElement('span'),v=document.createElement('b');row.textContent=title;v.textContent=value;
        row.append(v);list.append(row);
      }
      notes.className='fr-rank';
      notes.textContent='아군 '+rank+'위 / '+FRONT.teamSize+'명　·　'+Math.floor(sec/60)+'분 '+sec%60+'초　·　아군 거점 '+game.control[0]+'곳　·　전체 붕괴 '+game.stats.collapsed+'건　·　구조 '+p.rescues+'회　·　'+(game.siege?'공격 잔여 전력 '+Math.ceil(game.tickets[game.siege.attack]):'격전지 '+game.surge.wins.join(' 대 '));
      b.replaceChildren(score,list,notes);
    }
  }
  const locker=el('frLocker'),picks=['frMainPick','frSidePick','frSpecialPick'].map(el);
  const sources=[primary,side,gadget];
  let priorScreen='play',paintToken=0;
  function previewPick(i){
    const key=picks[i].value,w=FRONT_ARMS[key],token=++paintToken;
    el('frKitName').textContent=w?.name||(key==='c4'?'C4':'다이너마이트');
    el('frKitSpec').textContent=w?gearText(key)+(FRONT_SERIES[key]?'　/　FRONTLINE 전용':''):
      key==='c4'?'T로 배치 · 다시 T로 폭발':'T로 사용 · 2.5초 뒤 폭발';
    const cv=el('frKitArt'),ctx=cv.getContext('2d');
    ctx.clearRect(0,0,cv.width,cv.height);
    requestAnimationFrame(()=>{
      if(token!==paintToken||state!=='loadout')return;
      const img=graphics.portrait(key);
      if(img){
        const s=Math.min(cv.width/img.width,cv.height/img.height);
        ctx.drawImage(img,(cv.width-img.width*s)/2,(cv.height-img.height*s)/2,img.width*s,img.height*s);
      }
    });
  }
  picks.forEach((pick,i)=>{
    for(const c of sources[i].children)pick.append(c.cloneNode(true));
    pick.onfocus=pick.onchange=()=>previewPick(i);
  });
  function openLocker(){
    if(!playing()&&state!=='pause')return;
    priorScreen=state;state='loadout';playGuard.set(true,false);view.map=false;
    resetInput();release();audio.pause();modal.hidden=true;
    const p=game.player;
    el('frLockerInfo').textContent=map.rules.name+'　/　'+(p.alive?p.car?.name||'도보':'재출격 대기')+'　·　경기 일시 정지';
    picks.forEach((pick,i)=>pick.value=sources[i].value);
    locker.hidden=false;locker.scrollTop=0;el('frApply').focus({preventScroll:true});previewPick(0);
  }
  function closeLocker(apply){
    if(state!=='loadout')return;
    if(apply&&game.changeLoadout(...picks.map(n=>n.value))){
      picks.forEach((p,i)=>sources[i].value=p.value);save();desk.update();
    }
    locker.hidden=true;paintToken++;
    if(!apply&&priorScreen==='pause'){showDialog('pause');return;}
    resume();lastDraw=0;
  }
  el('frApply').onclick=()=>closeLocker(true);
  el('frCancel').onclick=()=>closeLocker(false);
  el('frPauseLoad').onclick=openLocker;
  function pause(){if(playing()){view.map=false;showDialog('pause');}}
  function home(){
    interruption.release();playGuard.set(false);
    state='intro';intro.hidden=false;modal.hidden=true;desk.dialog(false);desk.choose(0);
    view.overview=true;view.fly=0;view.map=false;view.feed.length=0;
    game=new FrontMatch(map,{spawn,ride});resetInput();release();cameraReset();select();
    lastDraw=0;warm();el('frontPlay').focus({preventScroll:true});
  }
  function resume(){
    interruption.release();playGuard.set(true);
    state='play';intro.hidden=true;modal.hidden=true;desk.dialog(false);view.overview=false;
    document.activeElement?.blur();now=performance.now();acc=0;cadence.reset();motion.reset(game);view.work=view.world=0;
    audio.start(primary.value);capture();cursor();
  }
  // Page dismissal can still be owned by the browser or operating system.
  // Keep one local return point, scoped to this map and deployment side.
  let recovery=null;
  try{recovery=findInterruption(localStorage,map);}catch{}
  const recoverButton=el('frRecover');
  if(recovery){
    const elapsed=recovery.seconds;
    el('frRecoverTime').textContent=Math.floor(elapsed/60)+'분 '+elapsed%60+'초 진행';
    recoverButton.hidden=false;
    el('frLaunchText').textContent='새 경기';
    el('frLaunchHint').textContent='▶';
    recoverButton.title='이 브라우저에서 중단한 경기로 돌아갑니다';
  }
  function clearRecovery(){
    if(!recovery)return;
    recovery.forget();recovery=null;
    recoverButton.hidden=true;el('frLaunchText').textContent='출격하기';el('frLaunchHint').textContent='ENTER　▶';
  }
  function saveInterrupted(closing){
    if(['play','pause','loadout'].includes(state))interruption.park(game,difficulty.value,view.orbit,view.tilt,closing);
  }
  window.addEventListener('pagehide',event=>{if(!event.persisted)saveInterrupted(true);});
  window.addEventListener('pageshow',()=>{if(!document.hidden)interruption.release();});
  function recover(){
    if(!recovery||state!=='intro')return;
    const checkpoint=recovery.load();
    clearRecovery();
    if(!checkpoint){
      game=new FrontMatch(map,{spawn,ride});cameraReset();select();
      el('frontPerk').textContent='중단된 경기 정보를 읽지 못했습니다. 새 경기를 시작할 수 있어요.';
      return;
    }
    game=checkpoint.game;
    if(starts.includes(game.spawnId))spawn=game.spawnId;
    if(allowed.includes(game.ride))ride=game.ride;
    difficulty.value=checkpoint.level;primary.value=game.loadout;
    side.value=game.sidearm;gadget.value=game.gadget;
    cameraReset();resetInput();view.orbit=checkpoint.orbit;view.tilt=checkpoint.tilt;
    view.map=false;view.feed.length=0;adaptive.reset();view.scale=1;
    save();resume();game.note('중단한 경기에서 이어갑니다',2.8);
  }
  recoverButton.onclick=recover;
  function start(){
    clearRecovery();save();
    game=new FrontMatch(map,{seed:Math.floor(Math.random()*4294967296),spawn,ride,weapon:primary.value,side:side.value,gadget:gadget.value,difficulty:difficulty.value});
    beginInterruption(game);
    resetInput();cameraReset();view.map=false;view.feed.length=0;
    adaptive.reset();view.scale=1;
    resume();
    if(innerWidth<900)game.note('M  전술 지도    ·    B  로드아웃 변경',2.4);
  }
  function resumeButton(){
    if(state==='guide'){state='intro';desk.dialog(false);warm();modal.hidden=true;el('frontGuide').focus();return;}
    if(state==='end')start();else if(state==='pause')resume();
  }
  el('frontGuide').onclick=()=>showDialog('guide');
  el('frontPlay').onclick=start;el('frontLeave').onclick=home;el('frontResume').onclick=resumeButton;
  function strategy(open){
    lastDraw=0;view.map=open;resetInput();if(open)release();else capture();
  }
  function pick(id){
    if(id===null)return;
    if(!game.player.alive)game.pickSpawn(id);
    else if(view.map&&id>=0){game.order(id);strategy(false);}
  }
  document.addEventListener('keydown',e=>{
    const code=e.code,p=game.player;
    if(skipPlayShortcut(e,playing(),()=>game.note(p.car?
      p.car.fixed?'E  하차  ·  Z  시점 복귀':'Shift  가속  ·  Space  제동':
      'C  앉기  ·  달리면서 C  슬라이딩',2)))return;
    if(desk.studio.open){desk.studio.key(e);return;}
    if(state==='tour'){tour.key(e);return;}
    if(state==='loadout'){
      if(e.repeat)return;
      if(code==='Escape'||code==='KeyB'){e.preventDefault();closeLocker(false);}
      if(code==='Tab'){
        const controls=[el('frCancel'),...picks,el('frApply')];
        if(e.shiftKey&&e.target===controls[0]){e.preventDefault();controls.at(-1).focus();}
        else if(!e.shiftKey&&e.target===controls.at(-1)){e.preventDefault();controls[0].focus();}
      }
      return;
    }
    if(e.isComposing)return;
    const editing=e.target.matches?.('input,select,textarea,[contenteditable="true"]');
    if(!playing()&&editing&&code!=='Escape'&&code!=='Tab')return;
    if(!modal.hidden&&code==='Tab'){
      const items=Array.from(modal.querySelectorAll('button,select,input,a[href]')).filter(n=>n.tabIndex>=0&&!n.disabled&&n.getClientRects().length);
      const first=items[0],last=items.at(-1);
      if(first&&e.target===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first).focus();}
      return;
    }
    if(!e.repeat&&code==='KeyB'&&(playing()||state==='pause')){e.preventDefault();openLocker();return;}
    if(!playing()){
      if(!e.repeat&&code==='Escape'&&(state==='guide'||state==='pause'))resumeButton();
      else if(!e.repeat&&state==='intro'&&code==='Escape'&&desk.page)desk.choose(0,true);
      else if(!e.repeat&&state==='pause'&&code==='KeyP')resume();
      else if(!e.repeat&&state==='intro'&&code==='Enter'&&desk.page!==4&&!e.target.closest?.('a,button,select,input,textarea')){if(recovery)recover();else start();}
      return;
    }
    if(['Tab','Space','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(code))e.preventDefault();
    if(e.repeat)return;
    if(code==='Escape'||code==='KeyP'){
      if(view.map)strategy(false);else pause();
      return;
    }
    if(code==='Tab'){
      keys.scoreboard();lastDraw=0;view.board=true;fire=aim=tap=false;drag=0;middle=null;cursor();
      view.scorePage=frontRanking(game,0).indexOf(p)>=FRONT.teamSize/2?1:0;
      return;
    }
    if(view.board){
      if(!view.map&&p.alive&&/^(Key[WASD]|ShiftLeft|ShiftRight)$/.test(code))keys.add(code);
      if(code==='ArrowLeft'||code==='PageUp'||code==='Home'){view.scorePage=0;e.preventDefault();}
      if(code==='ArrowRight'||code==='PageDown'||code==='End'){view.scorePage=1;e.preventDefault();}
      lastDraw=0;return;
    }
    if(code==='KeyJ'&&!view.map&&p.alive){
      settings.minimal=!settings.minimal;applyTune();
      game.note(view.minimal?'화면 정보 간소화   ·   J 복원':'기본 화면 정보',1.45);
      return;
    }
    if(code==='KeyI'){view.stats=!view.stats;desk.values(settings,view);save();return;}
    if(code==='KeyM'&&p.alive){strategy(!view.map);return;}
    if(!p.alive||view.map){
      if(!p.alive&&code==='Digit8')game.toggleSquadSpawn();
      else if(/^Digit[0-7]$/.test(code))pick(+code.slice(-1)-1);
      return;
    }
    if(code==='KeyV'){if(locked())release();else capture();return;}
    if(code==='KeyE'){
      const old=p.car,heading=old?old.yaw+view.orbit:p.yaw;
      game.toggleRide();
      if(old!==p.car){
        cameraReset();resetInput();
        if(old)p.yaw=heading;
        motion.reset(game);
      }
    }
    else if(code==='KeyG')game.toss();
    else if(code==='KeyF')game.use(p,'pack');
    else if(code==='KeyQ')game.use(p,'mine');
    else if(code==='KeyT')game.special();
    else if(code==='KeyZ'&&p.car)cameraReset();
    else if(code==='KeyX'){
      if(p.car)game.arc(p,p.yaw+view.orbit,view.tilt);
      else if(game.toggleLauncher())fire=tap=aim=view.ads=false;
    }
    else if(code==='KeyR')game.fill(p);
    else if(code==='Digit1')game.change(game.loadout);
    else if(code==='Digit2')game.change(game.sidearm);
    keys.add(code);
  });
  document.addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(e.code==='Tab'&&view.board){keys.scoreboard();view.board=false;cursor();}
  });
  function look(dx,dy){
    const p=game.player;
    if(p.car){
      view.orbit+=dx;view.tilt=clamp(view.tilt-dy,-.58,.41);lastLook=game.time;
    }else{
      p.yaw+=dx;p.pitch=clamp(p.pitch-dy,-1.34,1.34);
      view.swayX=clamp((view.swayX||0)-dx*.045,-.013,.013);
      view.swayY=clamp((view.swayY||0)+dy*.045,-.01,.01);
    }
  }
  document.addEventListener('mousemove',e=>{
    if(!playing()||view.map||view.board||!game.player.alive)return;
    if(!locked()){
      // Only buttons pressed on this canvas can start a camera gesture.
      drag&=e.buttons;
      if(!drag){middle=null;return;}
      if(middle&&Math.hypot(e.clientX-middle.x,e.clientY-middle.y)>4)middle=null;
    }
    const p=game.player;
    const speed=frontLookRate(settings,p.car,aim&&!p.reload&&!p.launcher,FRONT_ARMS[p.slot].scope,view.last);
    look(e.movementX*speed,e.movementY*speed*(settings.invert?-1:1));
  });
  screen.oncontextmenu=e=>e.preventDefault();
  screen.addEventListener('mousedown',e=>{
    if(!playing()||view.board)return;
    e.preventDefault();
    if(view.map||!game.player.alive){if(e.button===0)pick(hud.select(e.clientX,e.clientY));return;}
    if(e.button>2)return;
    drag|=[1,4,2][e.button];
    if(e.button===0)fire=tap=true;
    if(e.button===2)aim=settings.aimToggle?!aim:true;
    // Middle click still requests lock. Dragging it gives a look-only
    // fallback on browsers that deny the request, without firing or aiming.
    if(e.button===1&&!locked())middle={x:e.clientX,y:e.clientY};
  });
  document.addEventListener('mouseup',e=>{
    if(e.button===0)fire=false;
    if(e.button===2&&!settings.aimToggle)aim=false;
    drag&=e.buttons;
    if(e.button===1){
      const click=middle&&Math.hypot(e.clientX-middle.x,e.clientY-middle.y)<=4;
      middle=null;if(click)capture();
    }
  });
  screen.addEventListener('wheel',e=>{
    if(playing()&&view.board){
      e.preventDefault();if(e.deltaY)view.scorePage=e.deltaY>0?1:0;
      lastDraw=0;return;
    }
    if(!playing()||view.map||!game.player.alive)return;
    e.preventDefault();
    if(!e.deltaY||game.player.car)return;
    const now=performance.now(),elapsed=now-lastWheel;
    lastWheel=now;
    if(elapsed<112)return;
    game.change(game.player.slot===game.loadout?game.sidearm:game.loadout);
  },{passive:false});
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){pause();saveInterrupted(false);}
    else interruption.release();
  });
  function feed(label,team){
    view.feed.unshift({label,color:team===0?'#77f3ec':team===1?'#ff9972':'#ffd16a',time:game.time});
    if(view.feed.length>4)view.feed.length=4;
  }
  function nextStep(){
    const p=game.player,alive=p.alive,car=p.car;
    const k=code=>keys.has(code)?1:0;
    view.ads=aim&&!p.launcher&&!p.reload&&alive&&!view.map;
    const v=FRONT.step*(view.ads?1.08:2.17);
    if(!view.map&&!view.board&&alive){
      const rx=k('ArrowRight')-k('ArrowLeft'),ry=k('ArrowDown')-k('ArrowUp');
      if(rx||ry)look(v*rx,v*ry);
      if(car&&settings.driveMode==='follow'&&!aim&&!fire&&game.time>lastLook+(car.type==='medic'?1.4:3.5)&&Math.abs(car.speed)>3){
        view.orbit=Math.atan2(Math.sin(view.orbit),Math.cos(view.orbit))*.9;
        view.tilt*=.9;
      }
    }
    const independent=view.ads||settings.driveMode==='free';
    game.step({
      ...keys.read(settings,!!car,view.board),ads:view.ads,independent,fire:fire||tap,tap,orbit:view.orbit,tilt:view.tilt
    });
    if(car&&p.car===car&&independent)view.orbit=car.turret-car.yaw;
    tap=false;
    if(p.alive!==alive||p.car!==car){
      cameraReset();resetInput();view.map=false;lastDraw=0;
      if(!p.alive)release();else if(!alive)capture();
    }
    for(const e of game.events){
      const {kind,who,other,value}=e;
      if(kind==='surge')feed('격전지 개방   /   '+who.code+' '+who.name,-1);
      if(kind==='secured'){
        feed(who.code+' 격전지 확보   /   '+FRONT.team[value],value);
        game.note(FRONT.team[value]+' 돌파   ·   '+FRONT.team[1-value]+' 전력 −18',2.8);
      }
      if(kind==='expired')feed(who.code+' 격전지 종료',-1);
      if(kind==='rescue'&&(who===p||other===p||other.squad===0&&other.team===0))feed(who.name+'   +   '+other.name+' 구조',who.team);
      if(kind==='zone'&&value!==-1)feed(who.code+'   '+who.name+' 점령',value);
      if(kind==='down'&&(who===p||other===p||game.distance(other,p)<90))feed(who.name+'    ›    '+other.name,who.team);
      if(kind==='fall'&&game.distance(other,p)<95)feed(value===2?'구조물 붕괴':'구조물 일부 파손',-1);
      if(kind==='wreck'&&(who===p||game.distance(other,p)<155))feed(who.name+'    ›    '+other.name+' 파괴',who.team);
    }
    audio.update(game);game.events.length=0;
    if(game.finished)showDialog('end');
  }
  function draw(dt,record=false){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const render=playing()&&!view.board&&!view.map&&game.player.alive;
    if(render)view.ads=aim&&!game.player.launcher&&!game.player.reload;
    view.swayX=(view.swayX||0)*Math.exp(-12*dt);view.swayY=(view.swayY||0)*Math.exp(-12*dt);
    const scene=render?motion.sample(game,acc/FRONT.step,FRONT.step):game;
    const cam=state==='tour'?saltTourCamera(scene,view):saltCamera(scene,view,dt);
    view.poses=scene.actors;view.light=settings.light;view.quality=settings.quality;
    if(!view.board&&!view.map&&game.player.alive)graphics.render(scene,cam,view,w,h);
    const afterWorld=view.stats?performance.now():0;
    hud.paint(game,cam,view,graphics,w,h,scene);
    if(view.stats&&render&&record){
      const now=performance.now(),k=view.work ? .2 : 1;
      view.work=(view.work||0)*(1-k)+k*(now-view.began);
      view.world=(view.world||0)*(1-k)+k*(afterWorld-view.drawing);
    }
  }
  function frame(stamp){
    const dt=Math.max(0,(stamp-now)*.001);now=stamp;
    if(playing()){
      if(view.stats)view.began=performance.now();
      // Decouple timing from the renderer and bound catch-up after a stall.
      acc+=Math.min(dt,.24);
      while(acc>=FRONT.step&&playing()){
        if(acc<2*FRONT.step)motion.capture(game);
        nextStep();acc-=FRONT.step;
      }
      view.scale=adaptive.worldScale(dt,!view.map&&!view.board&&game.player.alive,settings.quality);
      // Unchanging 2D overlays do not need the full display refresh rate.
      if(!playing()||!view.board&&!view.map&&game.player.alive||stamp-lastDraw>58){
        cadence.draw(stamp);view.fps=cadence.fps;view.p95=cadence.p95;
        if(view.stats)view.drawing=performance.now();
        draw(dt,true);lastDraw=stamp;
      }
    }else if((state==='intro'||state==='tour')&&(!lastDraw||
             desk.page===0&&view.motion&&(state!=='tour'||!view.touched)&&stamp-lastDraw>(graphics.gpu?65:180))){
      view.fly+=lastDraw?Math.min(.35,(stamp-lastDraw)*.001):0;
      lastDraw=stamp;draw(dt);
    }
    requestAnimationFrame(frame);
  }
  addEventListener('resize',()=>{lastDraw=0;if(!playing())draw(.04);});
  // Read-only status for the same diagnostics surface as classic modes.
  window.breachDiagnostics=()=>({
    ready:true,mode:'frontline',state,field:map.rules.id,
    mix:{volume:settings.volume,shotVolume:settings.shotVolume,stepVolume:settings.stepVolume,spatial:settings.spatial},
    effectMode:view.effects,minimal:view.minimal,autoRun:settings.autoRun,ambience:settings.ambience,blastVolume:settings.blastVolume,
    livery:settings.livery,reflections:settings.reflections,
    primary:view.overview?primary.value:game.loadout,side:view.overview?side.value:game.sidearm,gadget:view.overview?gadget.value:game.gadget,
    hull:game.player.car?.yaw,turret:game.player.car?.turret,
    travel:{x:game.player.x,z:game.player.z,yaw:game.player.yaw,pitch:game.player.pitch,speed:game.player.car?.speed??game.player.move,
      crouch:game.player.crouch,running:!!game.player.running,slide:game.player.slideLeft,jump:game.player.jump,
      orbit:view.orbit,fov:view.last?.fov,shake:view.motion,steer:game.player.car?.steer},
    slot:game.player.slot,ammo:game.player.kit[game.player.slot]?.mag,activeCharges:game.chargesOnMap.length,
    ads:view.ads,carHP:game.player.car?.hp,heat:game.player.car?.heat,shells:game.shells.length,light:settings.light,studio:desk.studio.open,tour:view.tour,panel:desk.page,renderer:graphics.gpu?'webgl2':'software',
    fps:view.fps,p95:view.p95,cpuMs:view.work,worldMs:view.world,metrics:{...graphics.metrics},renderScale:view.scale,frames:graphics.frames,seconds:game.time,
    actors:game.actors.length,bots:game.actors.filter(a=>a.bot).length,
    fleet:game.cars.length,ride:game.player.car?.model||game.player.car?.type||'foot',
    siege:game.siege?{role:roleKey,phase:Math.min(3,game.siege.stage+1),open:[...game.siege.open],taken:game.siege.captured,
      fixed:game.cars.filter(c=>c.fixed&&!c.retired).length}:null,points:Math.round(game.player.points),
    tickets:game.tickets.slice(),control:game.control.slice(),effects:game.fx.length,
    launcher:game.player.launcher,bolts:game.bolts.length,surge:game.surge.id,surgeWins:game.surge.wins.slice(),rescues:game.player.rescues,
    squadSpawn:game.squadSpawn,command:game.command,spawnId:game.spawnId,map:view.map,scoreboard:view.board,scorePage:view.scorePage+1,teamSize:FRONT.teamSize,squads:FRONT.squads.length*2,
    damaged:map.modified.size,grenades:game.player.grenades,charges:game.player.charges,boxes:game.boxes.length,mines:game.mines.length,stats:{...game.stats}
  });
  document.title='BREACH 8.1 — '+map.rules.title+' / FRONTLINE 128';
  el('game').classList.add('hidden');el('loading').classList.add('hidden');
  root.hidden=false;
  // A shared showroom link never changes the saved outfit or starts a match.
  const panel=['map','vehicles','gear','crew','settings'].indexOf(query.get('tab'));
  if(panel>0)desk.choose(panel);
  if(panel===2){
    const code=query.get('item');
    if(code==='arc')desk.inspect(5);
    else if(code==='mine')desk.inspect(3);
    else if(code==='c4'||code==='dynamite'||Object.hasOwn(FRONT_SERIES,code)){
      const item=FRONT_SERIES[code];
      const slot=item?(item.side?1:0):6;
      const field=slot===6?gadget:slot===1?side:primary;
      const label=item?.name??(code==='c4'?'C4':'다이너마이트');
      desk.inspect(slot,{code,label,apply(){
        field.value=code;field.onchange();field.focus({preventScroll:true});
      }});
    }
  }
  now=performance.now();draw(.03);lastDraw=now;
  requestAnimationFrame(frame);warm();
}
