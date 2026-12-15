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
  const num=(n,value,min,max)=>Number.isFinite(+n)?clamp(+n,min,max):value;
  const settings={
    quality:levels.includes(saved.quality)?saved.quality:'auto',
    light:['sunset','cloud'].includes(saved.light)?saved.light:'day',
    fov:num(classic.fov,75,55,105),left:classic.handSide==='left',
    sensitivity:num(saved.sensitivity??classic.sensitivity,1,.15,3),
    volume:num(saved.volume??classic.volume,.6,0,1),
    stepVolume:num(classic.stepVolume,.85,0,1),shotVolume:num(classic.shotVolume,1,0,1),
    spatial:classic.spatial||'headphones',dim:classic.flare!=='full',
    forceCPU:query.get('render')==='cpu'
  };
  const view={
    overview:true,left:settings.left,board:false,map:false,fly:0,orbit:0,tilt:0,feed:[],
    fov:settings.fov,dim:settings.dim,ads:false,scale:1,fps:0,stats:saved.stats??(classic.stats==='on'),
    motion:reduce.matches?0:num(classic.movement,100,0,120)/100
  };
  const field=['ashfall','saltwind'].includes(query.get('map'))?query.get('map'):saved.field;
  const map=field==='saltwind'?new Saltwind():new Ashfall();
  root.dataset.field=map.rules.id;
  root.setAttribute('aria-label',map.rules.name+' 대형 점령전');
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
      save(b.dataset.battle);location.assign(next.href);
    };
  }
  for(const b of el('frontSites').querySelectorAll('button'))b.lastChild.textContent=map.rules.zones[+b.dataset.site].name;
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
    useSoftware();view.last=null;draw(.03);
  });
  makeView();
  const keys=new Set();
  let spawn=[0,1,2].includes(saved.spawn)?saved.spawn:1;
  let ride=Object.hasOwn(FRONT.rides,saved.ride)||saved.ride==='foot'?saved.ride:map.trench?'foot':'scout';
  let game=new FrontMatch(map,{spawn,ride});
  let state='intro',fire=false,tap=false,aim=false,drag=false;
  const motion=new SaltMotion(),cadence=new SaltCadence();
  let now=0,acc=0,lastDraw=0,dropLock=false,lastLook=0;
  const playing=()=>state==='play';
  const locked=()=>document.pointerLockElement===screen;
  function save(selectedField=map.rules.id){
    try{localStorage.setItem('breach-front-1',JSON.stringify({spawn,ride,field:selectedField,weapon:primary.value,gadget:gadget.value,
      side:side.value,difficulty:difficulty.value,volume:settings.volume,
      sensitivity:settings.sensitivity,quality:settings.quality,light:settings.light,stats:view.stats}));}catch{}
  }
  const desk=saltDesk(el,()=>({
    site:game.zones[spawn],ride,vehicle:FRONT.rides[ride],level:difficulty.value,
    gear:[primary.value,side.value,'pack','mine','orb','arc',gadget.value],
    spec:gearText(primary.value),sideSpec:gearText(side.value),
    labels:[FRONT_ARMS[primary.value].name,FRONT_ARMS[side.value].name,'의료 가방','지뢰','충격 수류탄','아크 런처',gadget.value==='c4'?'C4':'다이너마이트'],
    summary:el('frontPerk').textContent
  }),(...args)=>graphics.portrait(...args),(...args)=>graphics.finish(...args));
  function select(){
    for(const b of el('frontSites').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.site)===spawn));
    for(const b of el('frontFleet').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ride===ride));
    const v=FRONT.rides[ride];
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
  gadget.onchange=()=>{desk.update();desk.inspect(6);save();};
  if(['easy','normal','hard'].includes(saved.difficulty))difficulty.value=saved.difficulty;
  el('frontSites').querySelectorAll('button').forEach(b=>b.onclick=()=>{spawn=Number(b.dataset.site);select();save();});
  el('frontFleet').querySelectorAll('button').forEach(b=>b.onclick=()=>{ride=b.dataset.ride;select();save();});
  const tour=saltTour(el,view,()=>game,
    ()=>{state='tour';intro.hidden=true;},
    ()=>{state='intro';intro.hidden=false;warm();},
    ()=>{lastDraw=0;});
  chart.onclick=e=>{
    const b=chart.getBoundingClientRect(),i=hud.startAt((e.clientX-b.left)*chart.width/b.width,(e.clientY-b.top)*chart.height/b.height);
    if(i!==null&&i<3){spawn=i;select();save();}
    else if(i!==null&&i>=3)tour.open(i);
  };
  select();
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
      if(items.length||graphics.gpu&&rig<6)schedule(one);
    }
    schedule(one);
  }
  [primary,side].forEach((item,i)=>item.onchange=()=>{
    desk.update();desk.inspect(i);save();warm();
  });
  difficulty.onchange=()=>{desk.update();save();};
  desk.values(settings,view);
  desk.meter.onchange=()=>{view.stats=desk.meter.value==='on';save();};
  const lighting=el('frLight');
  lighting.value=settings.light;
  lighting.onchange=()=>{
    settings.light=lighting.value;graphics.setLight(settings.light);
    lastDraw=0;save();
  };
  quality.value=settings.quality;
  quality.onchange=()=>{settings.quality=quality.value;adaptive.reset();save();};
  const vol=el('frontVol'),sense=el('frontSense');
  vol.value=settings.volume;sense.value=settings.sensitivity;
  vol.oninput=()=>{settings.volume=+vol.value;desk.values(settings,view);audio.volume(settings.volume);save();};
  sense.oninput=()=>{settings.sensitivity=+sense.value;desk.values(settings,view);save();};
  root.querySelector('[data-fr-full]').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}
    catch{el('frontBackend').textContent='브라우저의 전체 화면 기능을 사용해 주세요.';}
  };

  function resetInput(){
    keys.clear();fire=tap=aim=drag=view.board=view.ads=false;
    if(game?.player)game.player.queued=false;
  }
  function cameraReset(){
    view.orbit=view.tilt=0;view.last=null;
  }
  function cursor(){
    const free=playing()&&game.player.alive&&!view.map&&!locked();
    screen.classList.toggle('fr-locked',locked());
    screen.classList.toggle('fr-aim',free);
    el('frontHint').hidden=!free;
    el('frontHint').textContent='V  마우스 고정    ·    드래그 또는 방향키로 시점 이동';
  }
  function release(){
    if(locked()){dropLock=true;document.exitPointerLock();}
    cursor();
  }
  function capture(){
    if(!playing()||view.map||!game.player.alive||locked())return;
    try{screen.requestPointerLock?.()?.catch(()=>cursor());}catch{cursor();}
    cursor();
  }
  document.addEventListener('pointerlockchange',()=>{
    if(locked()&&(!playing()||view.map||!game.player.alive)){release();return;}
    if(!locked()&&!dropLock&&playing()&&!view.map&&game.player.alive)pause();
    dropLock=false;cursor();
  });
  document.addEventListener('pointerlockerror',cursor);
  function showDialog(kind){
    state=kind;resetInput();release();audio.pause();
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
      score.textContent='TIDE  '+Math.ceil(game.tickets[0])+'  /  '+Math.ceil(game.tickets[1])+'  EMBER';
      for(const [title,value] of [['처치',p.kills],['탈락',p.deaths],['점령',p.captures],['치료',Math.round(p.healing)],['차량 파괴',p.vehicles],['점수',Math.round(p.points)]]){
        const row=document.createElement('span'),v=document.createElement('b');row.textContent=title;v.textContent=value;
        row.append(v);list.append(row);
      }
      notes.className='fr-rank';
      notes.textContent='아군 '+rank+'위 / 32명　·　'+Math.floor(sec/60)+'분 '+sec%60+'초　·　아군 거점 '+game.control[0]+'곳　·　전체 붕괴 '+game.stats.collapsed+'건　·　구조 '+p.rescues+'회　·　격전지 '+game.surge.wins.join(' 대 ');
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
    priorScreen=state;state='loadout';view.map=false;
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
    state='intro';intro.hidden=false;modal.hidden=true;desk.dialog(false);desk.choose(0);
    view.overview=true;view.fly=0;view.map=false;view.feed.length=0;
    game=new FrontMatch(map,{spawn,ride});resetInput();release();cameraReset();select();
    lastDraw=0;warm();el('frontPlay').focus({preventScroll:true});
  }
  function resume(){
    state='play';intro.hidden=true;modal.hidden=true;desk.dialog(false);view.overview=false;
    document.activeElement?.blur();now=performance.now();acc=0;cadence.reset();motion.reset(game);view.work=view.world=0;
    audio.start(primary.value);capture();cursor();
  }
  function start(){
    save();
    game=new FrontMatch(map,{seed:Math.floor(Math.random()*4294967296),spawn,ride,weapon:primary.value,side:side.value,gadget:gadget.value,difficulty:difficulty.value});
    resetInput();cameraReset();view.map=false;view.feed.length=0;
    adaptive.reset();view.scale=1;
    resume();
    game.note('M  전술 지도    ·    B  로드아웃 변경',3);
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
    if(e.metaKey||e.altKey)return;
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
    if(!e.repeat&&code==='KeyB'&&(playing()||state==='pause')){e.preventDefault();openLocker();return;}
    if(!playing()){
      if(!e.repeat&&code==='Escape'&&(state==='guide'||state==='pause'))resumeButton();
      else if(!e.repeat&&state==='intro'&&code==='Escape'&&desk.page)desk.choose(0,true);
      else if(!e.repeat&&state==='pause'&&code==='KeyP')resume();
      else if(!e.repeat&&state==='intro'&&code==='Enter'&&!['A','SELECT','BUTTON'].includes(e.target.tagName))start();
      return;
    }
    if(['Tab','Space','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ControlLeft','ControlRight'].includes(code))e.preventDefault();
    if(e.repeat)return;
    if(code==='Escape'||code==='KeyP'){
      if(view.map)strategy(false);else pause();
      return;
    }
    if(code==='Tab'){lastDraw=0;view.board=true;fire=aim=tap=false;return;}
    if(code==='KeyI'){view.stats=!view.stats;desk.values(settings,view);save();return;}
    if(code==='KeyM'&&p.alive){strategy(!view.map);return;}
    if(!p.alive||view.map){
      if(!p.alive&&code==='Digit8')game.toggleSquadSpawn();
      else if(/^Digit[0-7]$/.test(code))pick(+code.slice(-1)-1);
      return;
    }
    if(code==='KeyV'){if(locked())release();else capture();return;}
    if(code==='KeyE'){game.toggleRide();cameraReset();fire=tap=aim=false;}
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
    if(e.code==='Tab')view.board=false;
  });
  function look(dx,dy){
    const p=game.player;
    if(p.car){
      view.orbit+=dx;view.tilt=clamp(view.tilt-dy,-.58,.41);lastLook=game.time;
    }else{
      p.yaw+=dx;p.pitch=clamp(p.pitch-dy,-1.34,1.34);
    }
  }
  document.addEventListener('mousemove',e=>{
    if(!playing()||view.map||view.board||!game.player.alive||!locked()&&!drag)return;
    const speed=.0021*settings.sensitivity*(view.ads?(game.player.car?34:FRONT_ARMS[game.player.slot].scope||48)/settings.fov:1);
    look(e.movementX*speed,e.movementY*speed);
  });
  screen.oncontextmenu=e=>e.preventDefault();
  screen.addEventListener('mousedown',e=>{
    if(!playing()||view.board)return;
    e.preventDefault();
    if(view.map||!game.player.alive){if(e.button===0)pick(hud.select(e.clientX,e.clientY));return;}
    drag=true;
    if(e.button===0)fire=tap=true;
    if(e.button===2)aim=true;
    if(e.button===1)capture();
  });
  document.addEventListener('mouseup',e=>{
    if(e.button===0)fire=false;
    if(e.button===2)aim=false;
    drag=fire||aim;
  });
  screen.addEventListener('wheel',e=>{
    if(!playing()||view.map||!game.player.alive)return;
    e.preventDefault();game.change(game.player.slot===game.loadout?game.sidearm:game.loadout);
  },{passive:false});
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  function feed(label,team){
    view.feed.unshift({label,color:team===0?'#77f3ec':team===1?'#ff9972':'#ffd16a',time:game.time});
    if(view.feed.length>4)view.feed.length=4;
  }
  function nextStep(){
    const p=game.player,alive=p.alive,car=p.car;
    const k=code=>keys.has(code)?1:0;
    view.ads=aim&&!p.launcher&&!p.reload&&alive&&!view.map;
    const v=FRONT.step*(view.ads?1.08:2.17);
    if(!view.map&&alive){
      const rx=k('ArrowRight')-k('ArrowLeft'),ry=k('ArrowDown')-k('ArrowUp');
      if(rx||ry)look(v*rx,v*ry);
      if(car&&car.type==='medic'&&!aim&&!fire&&game.time>lastLook+1.4&&Math.abs(car.speed)>2){
        view.orbit=Math.atan2(Math.sin(view.orbit),Math.cos(view.orbit))*.9;
        view.tilt*=.9;
      }
    }
    game.step({
      forward:k('KeyW')-k('KeyS'),right:k('KeyD')-k('KeyA'),
      fast:k('ShiftLeft')||k('ShiftRight'),jump:k('Space'),
      crouch:k('KeyC')||k('ControlLeft')||k('ControlRight'),
      aid:k('KeyH'),ads:view.ads,fire:fire||tap,tap,orbit:view.orbit,tilt:view.tilt
    });
    if(car&&p.car===car&&view.ads)view.orbit=car.turret-car.yaw;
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
    const scene=render?motion.sample(game,acc/FRONT.step,FRONT.step):game;
    const cam=state==='tour'?saltTourCamera(scene,view):saltCamera(scene,view,dt);
    view.poses=scene.actors;
    if(!view.board&&!view.map&&game.player.alive)graphics.render(scene,cam,view,w,h);
    const afterWorld=view.stats?performance.now():0;
    hud.paint(game,cam,view,graphics,w,h);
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
      if(settings.quality==='auto')view.scale=adaptive.sample(dt,!view.map&&!view.board&&game.player.alive);
      else view.scale=1;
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
    primary:view.overview?primary.value:game.loadout,side:view.overview?side.value:game.sidearm,gadget:view.overview?gadget.value:game.gadget,
    hull:game.player.car?.yaw,turret:game.player.car?.turret,
    slot:game.player.slot,ammo:game.player.kit[game.player.slot]?.mag,activeCharges:game.chargesOnMap.length,
    ads:view.ads,carHP:game.player.car?.hp,heat:game.player.car?.heat,shells:game.shells.length,light:settings.light,studio:desk.studio.open,tour:view.tour,panel:desk.page,renderer:graphics.gpu?'webgl2':'software',
    fps:view.fps,p95:view.p95,cpuMs:view.work,worldMs:view.world,metrics:{...graphics.metrics},renderScale:view.scale,frames:graphics.frames,seconds:game.time,
    actors:game.actors.length,bots:game.actors.filter(a=>a.bot).length,
    fleet:game.cars.length,ride:game.player.car?.type||'foot',points:Math.round(game.player.points),
    tickets:game.tickets.slice(),control:game.control.slice(),effects:game.fx.length,
    launcher:game.player.launcher,bolts:game.bolts.length,surge:game.surge.id,surgeWins:game.surge.wins.slice(),rescues:game.player.rescues,
    squadSpawn:game.squadSpawn,command:game.command,spawnId:game.spawnId,map:view.map,scoreboard:view.board,
    damaged:map.modified.size,grenades:game.player.grenades,charges:game.player.charges,boxes:game.boxes.length,mines:game.mines.length,stats:{...game.stats}
  });
  document.title='BREACH 7.2 — '+map.rules.title+' / FRONTLINE 64';
  el('game').classList.add('hidden');el('loading').classList.add('hidden');
  root.hidden=false;
  // A shared showroom link never changes the saved outfit or starts a match.
  const panel=['map','vehicles','gear','crew','settings'].indexOf(query.get('tab'));
  if(panel>0)desk.choose(panel);
  if(panel===2){
    const code=query.get('item');
    if(code==='arc')desk.inspect(5);
    else if(code==='mine')desk.inspect(3);
    else if(code==='c4'||code==='dynamite'){gadget.value=code;desk.update();desk.inspect(6);}
    else if(Object.hasOwn(FRONT_SERIES,code)){
      const isSide=!!FRONT_SERIES[code].side;
      (isSide?side:primary).value=code;desk.update();desk.inspect(isSide?1:0);
    }
  }
  now=performance.now();draw(.03);lastDraw=now;
  requestAnimationFrame(frame);warm();
}
