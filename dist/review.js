import {LEVELS,locationName,groundY} from './maps.js';
import {Match} from './core.js';
import {writeTape,readTape,replayFileLimit} from './tape-file.js';
import {makeRecorder,openReplay,selectReplayEvents,eventEnd} from './rewind.js';
import {bestMoments,markedMoments} from './moments.js';
import {terrainRelief} from './terrain.js';
import {createReplayAtlas,replayTint} from './atlas.js';

const reviewModes={cache:'코어 회수전',dm:'데스매치',relay:'거점전',tactical:'폭파전'};
const reviewLabels={round:'라운드 시작',live:'준비 종료',roundEnd:'라운드 종료',matchEnd:'경기 종료',
 plant:'설치 완료',pickup:'회수',drop:'운반 중단',station:'거점 이동',overtime:'연장전',
 frag:'폭발',flash:'섬광',smoke:'연막',pit:'지면 파손',glass:'유리 파손',crack:'유리 균열',explode:'거점 폭발'};

export function reviewTime(tick,precise=false){
 const tenths=Math.max(0,Math.floor(tick/6+1e-8));
 return String(Math.floor(tenths/600)).padStart(2,'0')+':'+
  String(Math.floor(tenths/10)%60).padStart(2,'0')+(precise?'.'+tenths%10:'');
}
export function describeEvent(e,names){
 switch(e.kind){
  case 'bookmark':return '내 표시 '+e.value+'  ·  '+names[e.a];
  case 'core':return '황금 코어 등장';
  case 'bank':return names[e.a]+' 회수　+'+e.value;
  case 'deny':return names[e.a]+' 방어';
  case 'kill': return names[e.b]+' → '+names[e.a]+(e.head?' · 헤드샷':'');
  case 'hit': return names[e.b]+' → '+names[e.a]+'  −'+e.value;
  case 'round':return e.value+'라운드 시작';
  case 'roundEnd':return e.value?'라운드 패배':'라운드 승리';
  case 'station':return '거점 0'+(e.value+1)+' 활성화';
  default:return reviewLabels[e.kind]||'';
 }
}
// A short deterministic CPU match, independent of career stats. Build it
// in small slices so the back button and progress indicator stay responsive.
export function previewRecorder(map){
 let seed=map==='akari'?18863:18861;
 const sim=new Match({map,mode:'relay',spectator:true,rng:()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 const record=makeRecorder(sim),soil=terrainRelief(map),steps=24*60;
 let ticks=0,tape=null;
 function slice(batch=45){
  const end=Math.min(steps,ticks+batch);
  while(ticks<end){
   sim.update(1/60);ticks++;
   for(const e of sim.events){
    record.event(e);
    if(e.type==='burst'&&e.kind==='frag'&&e.y<1.46&&!groundY(sim.level,e.x,e.z)&&soil.dig(e.x,e.z))
     record.terrain('pit',e);
   }
   sim.events.length=0;record.capture();
  }
  if(ticks===steps)tape??=record.finish(0);
  return tape;
 }
 return {slice,get progress(){return ticks/steps;}};
}

export function inspectionEvents(tape){
 return tape.events.filter(e=>e.t>0&&(e.kind==='pit'||e.kind==='glass'||e.kind==='crack'));
}
export function nearestChange(list,t){
 if(!list.length)return -1;
 const i=eventEnd(list,t);
 if(i===0)return 0;
 return i===list.length||t-list[i-1].t<=list[i].t-t?i-1:i;
}

export function createReview({$,stage,level,reduce}){
 const dialog=$('review'),list=$('rvList'),players=$('rvPlayers'),select=$('rvTarget');
 const seek=$('rvSeek'),filter=$('rvFilter'),rate=$('rvRate'),play=$('rvPlay'),canvas=$('rvAtlas');
 const marks=$('rvMarks'),p=marks.getContext('2d'),drag=$('rvOrbit');
 let tape=null,reader,atlas,focus=0,at=0,playing=false,heat=0,active=false,dirty=false;
 let events=[],rows=[],cursor=-1,source,demo=null,alternate=false,manual=0,lastUI=-1,pointer=null;
 let pendingFile=0,infoTimer=0;
 const best=$('rvBest'),pinned=$('rvPinned'),guide=$('rvGuide');
 function showGuide(){
  if(!active||guide.open)return;
  setPlay(false);pointer=null;
  guide.showModal();$('rvHideKeys').focus();
 }
 function hideGuide(){
  if(!guide.open)return;
  guide.close();$('rvShowKeys').focus({preventScroll:true});
 }
 $('rvShowKeys').onclick=showGuide;$('rvHideKeys').onclick=hideGuide;
 guide.oncancel=e=>{e.preventDefault();hideGuide();};
 let autoCuts=[],manualCuts=[],group=best;
 let clips=[],clip=-1,sites=[],site=-1,priorFilter='all';
 const inspect=$('rvInspect'),before=$('rvBefore'),after=$('rvAfter');
 const fileInput=$('rvFile'),fileAlert=$('rvAlert');
 function announce(message){
  clearTimeout(infoTimer);fileAlert.textContent=message;fileAlert.hidden=false;
  infoTimer=setTimeout(()=>{fileAlert.hidden=true;},4200);
 }
 $('rvSave').onclick=()=>{
  if(!tape)return;
  try{
   const payload=writeTape(tape),link=document.createElement('a');
   const url=URL.createObjectURL(new Blob([payload],{type:'application/octet-stream'}));
   link.download='BREACH-'+tape.map+'-'+tape.mode+'-'+(tape.stamp||'demo')+'.breach';
   link.href=url;document.body.append(link);
   try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
   announce('경기 파일 저장 요청　·　'+Math.ceil(payload.byteLength/1024)+' KB');
  }catch{announce('경기 파일을 만들지 못했습니다.');}
 };
 $('rvImport').onclick=()=>{
  pendingFile++;setPlay(false);fileInput.value='';fileInput.click();
 };
 fileInput.onchange=async()=>{
  const f=fileInput.files?.[0],ticket=++pendingFile;
  if(!f||!active)return;
  if(!f.size||f.size>replayFileLimit){announce('16 MB 이하의 .breach 파일을 선택하세요.');return;}
  let next;
  try{next=readTape(await f.arrayBuffer());}catch{next=null;}
  if(ticket!==pendingFile||!active)return;
  if(!next){announce('손상되었거나 지원하지 않는 경기 파일입니다.');return;}
  switchView(false);demo=null;at=0;alternate=false;
  $('reviewType').textContent='파일 다시보기';init(next);setPlay(false);
  announce('경기를 열었습니다. 전적에는 추가되지 않습니다.');
 };
 function label(e){return describeEvent(e,tape.names);}
 function setPlay(value){
  playing=!!value;
  const ended=tape&&at>=(clip>=0?clips[clips.length-1].to:tape.duration);
  play.textContent=playing?'일시정지':ended?'다시 재생':'재생';
  play.setAttribute('aria-label',play.textContent+' (Space)');
 }
 function toggle(){
  if(!tape)return;
  if(!playing&&clip>=0&&at>=clips[clips.length-1].to){goClip(0,true);return;}
  if(!playing&&at>=tape.duration)at=0;
  setPlay(!playing);dirty=true;
 }
 function move(tick,pause=true){
  if(!tape)return;
  if(clip>=0)endClips();
  at=Math.max(0,Math.min(tape.duration,tick));dirty=true;lastUI=-1;
  if(pause)setPlay(false);
 }
 function target(i){
  if(!tape||i<0||i>=rows.length)return;
  if(site>=0)switchView(true);
  focus=i;select.value=String(i);
  rows.forEach((row,n)=>row.node.setAttribute('aria-pressed',String(n===i)));
  if(clip<0&&filter.value==='focus')filterEvents();
  dirty=true;lastUI=-1;
 }
 function updateTracks(){
  const width=marks.width,H=marks.height;
  p.clearRect(0,0,width,H);
  if(clip>=0)for(const c of clips){
   const scale=width/Math.max(1,tape.duration);
   p.fillStyle='#fac76b66';p.fillRect(c.from*scale,0,(c.to-c.from)*scale,H);
  }
  for(const e of events){
   if(e.kind==='bookmark'){
    const x=Math.round((width-6)*e.t/Math.max(1,tape.duration));
    p.fillStyle='#cbabff';p.fillRect(x,0,6,H);p.fillRect(x-3,0,12,6);
    continue;
   }
   p.fillStyle=e.kind==='kill'?e.b===0?'#7cfce1':e.a===0?'#ff9578':'#829ca8':
    e.kind==='hit'?'#f9a479':'#ffd16f';
   const h=e.kind==='hit'?10:e.kind==='kill'?22:31;
   p.fillRect(Math.round((width-3)*e.t/Math.max(1,tape.duration)),H-h,3,h);
  }
 }
 function filterEvents(){
  if(!tape)return;
  events=site>=0?sites:clip>=0?clips.map(c=>c.event):selectReplayEvents(tape,filter.value,focus);
  $('rvCount').textContent=events.length+'개';
  $('rvPrevious').disabled=$('rvNext').disabled=!events.length;
  list.replaceChildren();list.scrollTop=0;
  if(!events.length){
   const note=document.createElement('p');note.textContent='해당하는 장면이 없습니다.';list.append(note);
  }else{
   const entries=document.createDocumentFragment();
   for(const [index,e] of events.entries()){
    const line=document.createElement('button');
    line.dataset.index=String(index);
    const time=document.createElement('time'),desc=document.createElement('span');
    time.textContent=reviewTime(e.t);desc.textContent=label(e);line.append(time,desc);
    if(e.kind==='bookmark')line.style.setProperty('--tag','#cfb6ff');
    if(e.kind==='hit'||e.kind==='kill')line.style.setProperty('--tag',replayTint(tape.mode,e.b));
    entries.append(line);
   }
   list.append(entries);
  }
  cursor=-2;manual=0;dirty=true;lastUI=-1;updateTracks();
 }
 function goClip(index,run){
  if(!tape||!clips.length)return;
  if(site>=0)switchView(true);
  const fresh=clip<0;
  clip=Math.min(clips.length-1,Math.max(0,index));
  const c=clips[clip];at=c.from;target(c.focus);dirty=true;lastUI=-1;
  if(fresh){
   group.setAttribute('aria-pressed','true');filter.disabled=true;
   filterEvents();
  }
  group.querySelector('span').textContent='전체 경기　'+(clip+1)+' / '+clips.length;
  group.title='전체 경기로 돌아가기 ('+(group===pinned?'J':'H')+')';
  group.setAttribute('aria-label',group.title);
  setPlay(run);
 }
 function endClips(){
  if(clip<0)return;
  clip=-1;filter.disabled=false;
  group.setAttribute('aria-pressed','false');
  group.querySelector('span').textContent=group===pinned?'내 표시':'하이라이트';
  group.title=group===pinned?'표시한 장면 연속 재생 (J)':'하이라이트 연속 재생 (H)';
  group.setAttribute('aria-label',group.title);
  group=best;clips=autoCuts;
  filterEvents();setPlay(playing);
 }
 function highlights(marked=false){
  if(!tape)return;
  const button=marked?pinned:best,items=marked?manualCuts:autoCuts;
  if(!items.length){
   if(marked)announce('경기 중 J를 누르면 원하는 장면을 표시할 수 있습니다.');
   return;
  }
  const leave=clip>=0&&button===group;
  endClips();
  if(leave)return;
  group=button;clips=items;goClip(0,true);
 }
 best.onclick=()=>highlights();
 pinned.onclick=()=>highlights(true);
 list.onclick=e=>{
  const btn=e.target.closest('button[data-index]');
  if(btn){
   manual=0;
   if(site>=0)openSite(Number(btn.dataset.index));
    else if(clip>=0)goClip(Number(btn.dataset.index),true);
   else{
    const entry=events[+btn.dataset.index];
    if(entry.kind==='bookmark')target(entry.a);
    move(entry.t);
   }
  }
 };
 list.onwheel=list.onpointerdown=()=>{manual=performance.now()+3200;};
 function jump(n){
  if(!events.length||!tape)return;
  if(site>=0){openSite((site+n+sites.length)%sites.length);return;}
  if(clip>=0){goClip((clip+n+clips.length)%clips.length,playing);return;}
  const id=n<0?eventEnd(events,at-.001)-1:eventEnd(events,at);
  move(events[id]?.t??(n<0?0:tape.duration));
 }
 function lockView(){
  if(!stage.active||site>=0)return;
  stage.toggleLock();$('rvLock').setAttribute('aria-pressed',String(stage.locked));dirty=true;
 }
 function openSite(index){
  if(!tape||!sites[index])return;
  endClips();
  if(site!==index)switchView(true,index);
  move(sites[index].t);
 }
 function toggleSite(){
  if(!tape)return;
  if(site>=0)switchView(true);
  else if(sites.length)openSite(nearestChange(sites,at));
  else announce('이 경기에는 지면이나 유리가 파손된 기록이 없습니다.');
 }
 function compare(earlier){
  if(site>=0)move(sites[site].t-(earlier?1:0));
 }
 function switchView(on,index=-1){
  if(on&&!tape)return;
  const was=site>=0;
  if(on){
   stage.start(tape,reader);
   if(index>=0&&!stage.inspect(sites[index])){
    index=-1;announce('현재 전장에서 이 유리창의 위치를 찾지 못했습니다.');
   }else if(was&&index<0)stage.inspect(null);
  }else stage.stop();
  site=index;
  const detailed=index>=0;
  if(was!==detailed){
   if(detailed)priorFilter=filter.value;
   filter.value=detailed?'inspect':priorFilter;
   filter.disabled=detailed||clip>=0;filterEvents();
  }
  dialog.classList.toggle('cinematic',on);
  dialog.classList.toggle('comparing',detailed);
  $('rvScene').setAttribute('aria-pressed',String(on&&!detailed));
  $('rvMap').setAttribute('aria-pressed',String(!on));
  inspect.setAttribute('aria-pressed',String(detailed));
  $('rvCompare').hidden=!detailed;
  $('rvHeat').hidden=on;$('rvLock').hidden=!on||detailed;
  $('rvReset').hidden=drag.hidden=!on;
  $('rvLock').setAttribute('aria-pressed',String(on&&!detailed&&stage.locked));
  $('rvHelp').textContent=detailed?'B 직전 · 직후　드래그 회전':on?'드래그 회전　휠 거리 조절':'Space 재생　← → 5초 이동';
  dirty=true;lastUI=-1;pointer=null;
 }
 function init(record){
  endClips();
  tape=record;reader=openReplay(tape);$('rvSave').disabled=false;
  sites=inspectionEvents(tape);inspect.hidden=!sites.length;
  group=best;clips=autoCuts=bestMoments(tape);best.disabled=!clips.length;
  manualCuts=markedMoments(tape);pinned.hidden=!manualCuts.length;
  const map=LEVELS[tape.map];
  atlas=createReplayAtlas(canvas,tape,map,reader);
  seek.max=String(tape.duration);seek.value='0';
  $('rvDuration').textContent=' / '+reviewTime(tape.duration);
  $('reviewTitle').textContent=map.ko+'　/　'+reviewModes[tape.mode];
  $('rvKey').textContent=tape.mode==='dm'?'왼쪽은 내 점수 · 오른쪽은 상대 최고점':'민트색은 아군 · 주황색은 상대 팀';
  players.replaceChildren();select.replaceChildren();
  rows=tape.names.map((name,i)=>{
   const node=document.createElement('button'),id=document.createElement('span');
   const title=document.createElement('b'),hp=document.createElement('strong'),fill=document.createElement('i');
   id.textContent=String(i+1).padStart(2,'0');title.textContent=name;
   node.style.setProperty('--team',replayTint(tape.mode,i));node.append(id,title,hp,fill);
   node.onclick=()=>target(i);players.append(node);
   select.add(new Option(name,String(i)));
   return {node,hp,fill};
  });
  filter.value='all';rate.value='1';setHeat(0);
  $('rvLoad').hidden=true;dialog.removeAttribute('aria-busy');
  filterEvents();target(0);setPlay(!guide.open&&!reduce());dirty=true;
 }
 function open(record=null,startTick=null){
  if(active)return;
  active=true;at=0;lastUI=-1;alternate=!record;source=document.activeElement;
  $('reviewType').textContent=alternate?'CPU 데모':'경기 다시보기';
  dialog.showModal();$('rvClose').focus();
  if(record){
   init(record);
   if(startTick!==null)move(startTick);
  }else{
   dialog.setAttribute('aria-busy','true');
   $('rvLoad').hidden=false;$('rvProgress').value=0;
   $('reviewTitle').textContent=level().ko+'　/　거점전';
   $('rvBlue').textContent=$('rvOrange').textContent='0';$('rvPhase').textContent='DEMO';
   demo=previewRecorder(level().id);
  }
 }
 function close(){
  if(!active)return;
  if(guide.open)guide.close();
  pendingFile++;clearTimeout(infoTimer);fileAlert.hidden=true;
  $('rvSave').disabled=true;fileInput.value='';
  active=false;endClips();clips=autoCuts=manualCuts=[];best.disabled=pinned.hidden=true;setPlay(false);switchView(false);
  dialog.close();players.replaceChildren();select.replaceChildren();list.replaceChildren();
  $('rvLoad').hidden=true;dialog.removeAttribute('aria-busy');
  marks.getContext('2d').clearRect(0,0,marks.width,marks.height);
  canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  demo=tape=reader=atlas=null;events=[];rows=[];sites=[];inspect.hidden=true;
  source?.focus?.({preventScroll:true});source=null;
 }
 function refresh(s){
  const actor=s.actors[focus],r=s.relay,b=s.bomb;
  $('rvBlue').textContent=s.score[0];$('rvOrange').textContent=s.score[1];
  $('rvPhase').textContent=s.phase==='ended'?'경기 종료':r?'거점 '+r.point.label:
   tape.mode==='cache'?'회수전':b?'R'+s.round+' · '+(s.phase==='buy'?'준비':s.phase==='roundEnd'?'종료':b.state==='planted'?'설치됨':'진행 중'):'개인전';
  if(site>=0){
   const e=sites[site];
   before.setAttribute('aria-pressed',String(at===e.t-1));
   after.setAttribute('aria-pressed',String(at===e.t));
   $('rvFocus').textContent=(site+1)+' / '+sites.length+'　'+label(e);
   $('rvLocation').textContent=locationName(LEVELS[tape.map],e)+'　·　지형만 표시';
  }else{
   $('rvFocus').textContent=actor.name+'  ·  '+(actor.alive?actor.health+' HP':'OUT');
   $('rvLocation').textContent=locationName(LEVELS[tape.map],actor);
  }
  for(const [i,a] of s.actors.entries()){
   const row=rows[i],v=a.alive?String(a.health):'OUT';
   if(row.hp.textContent===v)continue;
   row.hp.textContent=v;row.fill.style.transform='scaleX('+a.health/100+')';
   row.node.classList.toggle('out',!a.alive);
  }
  const index=site>=0?site:clip>=0?clip:eventEnd(events,at)-1;
  if(index!==cursor){
   list.children[cursor]?.classList.remove('current');cursor=index;
   const btn=list.children[index];
   $('rvStatus').textContent=events[index]?label(events[index]):alternate?'CPU 시범 경기 · 전적에 반영되지 않음':'사건을 선택해 원하는 순간으로 이동하세요';
   if(btn){
    btn.classList.add('current');
    if(performance.now()>=manual){
     const y=btn.offsetTop;
     if(y<list.scrollTop||y+btn.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=Math.max(0,y-list.clientHeight*.32);
    }
   }
  }
 }
 function render(dt,resized=false){
  if(demo){
   const result=demo.slice();
   $('rvProgress').value=demo.progress;
   if(!result)return;
   demo=null;init(result);
  }
  if(!tape||!dirty&&!playing&&!resized)return;
  if(playing){
   at=Math.min(tape.duration,at+60*Math.min(.15,dt)*Number(rate.value));
   if(clip>=0&&at>=clips[clip].to){
    if(clip+1<clips.length)goClip(clip+1,true);
    else{at=clips[clip].to;setPlay(false);}
   }else if(at>=tape.duration)setPlay(false);
  }
  const s=reader.seek(at);
  if(stage.active)stage.draw(s,focus,playing?dt:0);
  else atlas.draw(s,focus,heat);
  seek.value=String(Math.round(at));
  seek.style.setProperty('--progress',100*at/Math.max(1,tape.duration)+'%');
  $('rvNow').textContent=reviewTime(at,true);
  if(lastUI<0||Math.abs(lastUI-at)>=3||!playing||clip<0&&eventEnd(events,at)!==cursor+1){
   refresh(s);lastUI=at;seek.setAttribute('aria-valuetext',reviewTime(at,true));
  }
  dirty=false;
 }
 function keydown(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Slash'||e.key==='?'){
   e.preventDefault();
   if(!e.repeat)(guide.open?hideGuide():showGuide());
   return;
  }
  if(guide.open){
   if(e.code==='Escape'){e.preventDefault();hideGuide();}
   return;
  }
  if(e.code==='Escape'){e.preventDefault();close();return;}
  if(!tape||e.target.tagName==='SELECT')return;
  switch(e.code){
   case 'Space':if(!e.repeat)toggle();break;
   case 'ArrowLeft':move(at-(e.shiftKey?1:300));break;
   case 'ArrowRight':move(at+(e.shiftKey?1:300));break;
   case 'Home':move(0);break;
   case 'End':move(tape.duration);break;
   case 'Comma':jump(-1);break;
   case 'Period':jump(1);break;
   case 'KeyM':if(!e.repeat)switchView(!stage.active);break;
   case 'KeyH':if(!e.repeat)highlights();break;
   case 'KeyJ':if(!e.repeat)highlights(true);break;
   case 'KeyC':if(!e.repeat)lockView();break;
   case 'KeyV':if(!e.repeat)toggleSite();break;
   case 'KeyB':if(site<0)return;if(!e.repeat)compare(at>=sites[site].t);break;
   default:if(/^Digit[0-9]$/.test(e.code))target((Number(e.code.slice(-1))+9)%10);else return;
  }
  e.preventDefault();
 }
 select.onchange=()=>target(Number(select.value));filter.onchange=filterEvents;
 $('rvPrevious').onclick=()=>jump(-1);$('rvNext').onclick=()=>jump(1);
 $('rvScene').onclick=()=>switchView(true);$('rvMap').onclick=()=>switchView(false);
 function setHeat(value){
  heat=value;dirty=true;
  const button=$('rvHeat');
  button.setAttribute('aria-pressed',String(heat!==0));
  button.textContent=['피격 분포','전체 피격','개인 피격'][heat];
  button.title=['현재까지 모든 대원의 피격 위치 표시','선택한 대원의 피격 위치만 표시','피격 분포 끄기'][heat];
  button.setAttribute('aria-label',button.textContent+' · '+button.title);
 }
 $('rvHeat').onclick=()=>setHeat((heat+1)%3);
 $('rvClose').onclick=close;dialog.oncancel=e=>{e.preventDefault();close();};
 play.onclick=toggle;seek.oninput=()=>move(+seek.value);
 canvas.onclick=e=>{if(tape)target(atlas.pick(e,at));};
 drag.onpointerdown=e=>{
  if(pointer||!stage.active)return;
  drag.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,id:e.pointerId};
 };
 drag.onpointermove=e=>{
  if(pointer?.id!==e.pointerId)return;
  stage.rotate(e.clientX-pointer.x,e.clientY-pointer.y);dirty=true;
  pointer.x=e.clientX;pointer.y=e.clientY;
 };
 drag.onlostpointercapture=drag.onpointercancel=drag.onpointerup=()=>{pointer=null;};
 drag.onwheel=e=>{e.preventDefault();stage.zoom(e.deltaY);dirty=true;};
 inspect.onclick=toggleSite;
 before.onclick=()=>compare(true);after.onclick=()=>compare(false);
 $('rvLock').onclick=lockView;
 $('rvReset').onclick=drag.ondblclick=()=>{stage.reset();dirty=true;};
 document.addEventListener('visibilitychange',()=>{if(active&&document.hidden)setPlay(false);});
 return {get active(){return active;},open,close,render,keydown,suspend:()=>setPlay(false),
  snapshot:()=>active?{guide:!!guide.open,demo:alternate,loading:!!demo,tick:at,duration:tape?.duration,playing,
   focus,clip,clips:clips.length,marked:group===pinned,bookmarks:manualCuts.length,site,sites:sites.length,locked:site<0&&stage.active&&stage.locked,view:site>=0?'inspect':stage.active?'3d':'map',events:events.length,heat:!!heat,heatTarget:heat===2?focus:-1}:null};
}
