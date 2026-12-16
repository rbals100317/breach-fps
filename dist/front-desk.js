import {CREW_CARDS} from './regalia.js';
import {PRINTS} from './skins.js';
import {gloveStyles} from './textiles.js';
// Separate view state from the match so selecting a window cannot spawn a
// unit, consume equipment, or reset the simulation.
export function saltTabs(el,prefix,panelIds,onchange=()=>{}){
  const buttons=panelIds.map((_,i)=>el(prefix+i));
  const panels=panelIds.map(id=>el(id));
  function show(index,focus=false){
    for(let i=0;i<buttons.length;i++){
      const active=i===index;
      buttons[i].setAttribute('aria-selected',String(active));
      buttons[i].tabIndex=active?0:-1;panels[i].hidden=!active;
    }
    if(focus)buttons[index].focus({preventScroll:true});
    onchange(index);
  }
  buttons.forEach((button,i)=>{
    button.onclick=()=>show(i);
    button.onkeydown=e=>{
      const n=buttons.length;
      const j={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(!Number.isInteger(j))return;
      e.preventDefault();show(j,true);
    };
  });
  return show;
}

export function saltDesk(el,read,draw,finish){
  let active=0,slot=0,reverse=false,pending=0,preview=null;
  // Links may change the model on display, never the deployment controls.
  const shown=()=>preview?.code??read().gear[slot];
  const equip=el('frEquipShared');
  equip.onclick=()=>preview?.apply();
  const canvas=el('frModel'),showcase=el('frShowcase'),config=el('frConfig');
  let worn=false,member=0,zoom=true;
  const print=el('frPrint'),glove=el('frGlove'),wear=el('frWorn');
  for(const family of PRINTS){
    if(!family.dyes.length)print.add(new Option(family.label,family.id+'-0'));
    family.dyes.forEach((dye,i)=>print.add(new Option(family.label+' · '+dye.name,family.id+'-'+i)));
  }
  for(const item of gloveStyles)glove.add(new Option(item.name,item.id));
  print.onchange=()=>{
    const [family,v]=print.value.split('-');
    finish(shown(),family,Number(v));display();
  };
  glove.onchange=()=>{
    finish(shown(),null,0,glove.value);
    worn=true;display();
  };
  wear.onclick=()=>{if(active===3)zoom=!zoom;else worn=!worn;display();};
  const cards=CREW_CARDS.map((_,i)=>el('frMember'+i));
  cards.forEach((button,i)=>button.onclick=()=>{member=i;display();});
  const crewCode=()=>(zoom?'bust':'unit')+member;
  const stage=el('frStage');
  const icons=[0,1,2,3,4,5,6].map(i=>el('frInspect'+i));
  const sub=saltTabs(el,'frSub',['frKeys','frRules','frMenuSettings']);
  function display(){
    const id=++pending;
    const crew=active===3,profile=CREW_CARDS[member];
    showcase.hidden=active!==1&&active!==2&&!crew;
    if(showcase.hidden)return;
    const {ride,vehicle,gear,labels,summary}=read(),fleet=active===1;
    equip.hidden=!preview;
    el('frSpec').hidden=!!preview;
    const name=crew?profile.label+'  /  '+profile.name:fleet?vehicle?.name||'도보':preview?.label??labels[slot];
    const code=crew?crewCode():fleet?ride:preview?.code??gear[slot];
    const selectable=active===2&&slot<2,showWrist=(selectable||code==='arc')&&worn;
    el('frFinishes').hidden=!selectable;
    wear.hidden=!selectable&&!crew&&code!=='arc';
    el('frExtra').hidden=selectable;
    el('frAngle').hidden=showWrist;
    wear.textContent=crew?(zoom?'전신 보기':'상반신 보기'):showWrist?'모형 보기':'착용 보기';
    wear.setAttribute('aria-pressed',String(crew?zoom:showWrist));
    showcase.dataset.team=crew?(member<3?'tide':'ember'):'';
    if(crew)cards.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===member)));
    showcase.dataset.view=showWrist?'worn':'studio';
    if(selectable){
      const data=finish(code);
      print.value=data.print;glove.value=data.glove;
    }
    el('frCaption').textContent=name;
    el('frPart').textContent=preview?'공유 장비 미리보기':crew?(member<3?'TIDE   /   아군':'EMBER   /   적군'):fleet?'TIDE   /   '+(vehicle?'GARAGE':'OPERATOR'):'TIDE   /   EQUIPMENT';
    el('frSpec').textContent=crew?profile.gear:fleet?summary:[read().spec||'주무기',read().sideSpec||'보조무기','주변 아군 치료','적 보병 · 차량 피해','충격파','X 장착 · 좌클릭 발사',code==='c4'?'T 배치 · T 폭발':'T 사용 · 2.5초 뒤 폭발'][slot];
    el('frAngle').textContent=reverse?'처음 각도 보기':'반대편 보기';
    canvas.setAttribute('aria-label',name+(showWrist?' 착용 모습':reverse?' 반대편':' 미리보기'));
    for(let i=0;i<icons.length;i++)icons[i].setAttribute('aria-pressed',String(slot===i));
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // Give the menu a paint before the first uncached model is built.
    const side=reverse;
    requestAnimationFrame(()=>{
      if(pending!==id||el('frontIntro').hidden)return;
      const image=draw(code,side,showWrist);
      if(!image)return;
      canvas.width=1024;canvas.height=566;
      const scale=Math.min(1024/image.width,566/image.height);
      ctx.drawImage(image,(1024-image.width*scale)/2,(566-image.height*scale)*(showWrist?1:.5),image.width*scale,image.height*scale);
    });
  }
  const choose=saltTabs(el,'frNav',['frDeploy','frDrive','frGear','frCrew','frTuning'],index=>{
    if(index!==active)preview=null;
    active=index;reverse=false;stage.scrollTop=0;display();
  });
  [0,1,2,4].forEach((j,i)=>el('frQuick'+i).onclick=()=>choose(j,true));
  icons.forEach((b,i)=>b.onclick=()=>inspect(i));
  function inspect(i,item=null){
    preview=active===2&&item&&item.code!==read().gear[i]?item:null;
    slot=i;reverse=worn=false;display();
  }
  el('frAngle').onclick=()=>{reverse=!reverse;display();};
  const subtitles=['풍력 발전기와 낮은 창고 사이의 평지','북쪽 능선과 해협이 보이는 언덕','컨테이너와 부두를 잇는 해안 도로'];
  function update(){
    const {site,vehicle,labels,level}=read();
    el('frSite').textContent=site.code+'　'+site.name;
    el('frRide').textContent=vehicle?.name||'도보';
    el('frLoad').textContent=labels[0]+'  /  '+labels[1];
    el('frLevel').textContent=({easy:'쉬움',normal:'보통',hard:'어려움'})[level]||'보통';
    el('frSector').textContent=site.code+' 구역';
    el('frTerrain').textContent=site.hint||subtitles[site.id];
    if(labels[6])el('frInspect6').textContent='T　/　'+labels[6];
    reverse=false;display();
  }
  const studio=saltTurntable(el,draw,()=>{
    const {ride,vehicle,gear,labels}=read();
    if(active===3)return {code:crewCode(),name:CREW_CARDS[member].label,reverse};
    return active===1?{code:ride,name:vehicle?.name||'도보',reverse}:
      {code:preview?.code??gear[slot],name:preview?.label??labels[slot],reverse};
  });
  const meter=el('frMeter');
  function values(settings,view){
    el('frVolume').textContent=Math.round(settings.volume*100)+'%';
    el('frSensitivity').textContent=settings.sensitivity.toFixed(2);
    meter.value=view.stats?'on':'off';
  }
  function dialog(open){
    el('frontIntro').inert=open;
    el(open?'frMenuSettings':'frHost').append(config);
    if(open)sub(0);
  }
  return {choose,update,inspect,values,dialog,meter,studio,get page(){return active;}};
}

// One viewpoint per animation frame, composed from the original 3D mesh.
// A fast drag replaces the pending view, never queues every intermediate one.
export function saltTurntable(el,draw,current){
  const modal=el('frStudio'),canvas=el('frSpin'),exit=el('frStudioExit'),launch=el('frExpand');
  const ctx=canvas.getContext('2d'),focus=[exit,...['Left','Right','Up','Down','Out','In','Pan','Reset'].map(k=>el('frSpin'+k))];
  let selection=null,turn=0,tilt=0,drag=null,queued=false;
  let zoom=1,offsetX=0,offsetY=0,pan=false;
  function framing(x,y){
    // Leave at least one complete side of the stage in the viewport.
    const max=(zoom-1)*.5;
    offsetX=Math.max(-max,Math.min(max,x));
    offsetY=Math.max(-max,Math.min(max,y));
  }
  function panMode(enabled){
    pan=enabled&&zoom>1;
    el('frSpinPan').setAttribute('aria-pressed',String(pan));
    el('frSpinPan').setAttribute('aria-disabled',String(zoom===1));
    canvas.setAttribute('data-pan',String(pan));
  }
  function magnify(step,x=0,y=0){
    if(!selection)return;
    const previous=zoom;
    zoom=Math.max(1,Math.min(3,zoom+step*.25));
    if(previous===zoom)return;
    framing(x+(offsetX-x)*zoom/previous,y+(offsetY-y)*zoom/previous);
    panMode(pan);
    update(turn,tilt,true);
  }
  function update(yaw,height,force=false){
    const angle=(yaw%24+24)%24,elevation=Math.max(-2,Math.min(3,height));
    if(!force&&turn===angle&&tilt===elevation)return;
    turn=angle;tilt=elevation;
    if(queued)return;
    queued=true;
    requestAnimationFrame(()=>{
      queued=false;
      if(!selection)return;
      const {code,name,reverse}=selection;
      if(drag)drag.draft=true;
      const image=zoom===1?draw(code,reverse,false,turn,tilt,!!drag):
        draw(code,reverse,false,turn,tilt,!!drag,{zoom,x:offsetX,y:offsetY});
      if(!image)return;
      ctx.clearRect(0,0,1024,566);
      const h=image.height*1024/image.width;
      ctx.drawImage(image,0,(566-h)*.5,1024,h);
      el('frDegrees').textContent=turn*15+'°';
      el('frMagnification').textContent=Math.round(zoom*100)+'%';
      canvas.setAttribute('aria-label',name+' · 회전 '+turn*15+'° · 높이 '+tilt+' · '+Math.round(zoom*100)+'%');
    });
  }
  function reset(){zoom=1;framing(0,0);panMode(false);update(0,0,true);}
  launch.onclick=()=>{
    selection=current();turn=-1;
    el('frontIntro').inert=true;modal.hidden=false;
    el('frStudioName').textContent=selection.name;
    ctx.clearRect(0,0,1024,566);
    exit.focus({preventScroll:true});reset();
  };
  function close(){
    selection=drag=null;modal.hidden=true;
    el('frontIntro').inert=false;launch.focus({preventScroll:true});
  }
  exit.onclick=close;
  modal.onclick=e=>{if(e.target===modal)close();};
  canvas.onpointerdown=e=>{
    if(e.button!==0||!selection)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,turn,tilt,pan:zoom>1&&(pan||e.shiftKey),offsetX,offsetY,width:Math.max(300,canvas.getBoundingClientRect().width)};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(drag.pan){
      framing(drag.offsetX+(e.clientX-drag.x)/drag.width,drag.offsetY+(e.clientY-drag.y)*1024/(drag.width*566));
      update(turn,tilt,true);return;
    }
    update(drag.turn+Math.round((e.clientX-drag.x)*24/drag.width),
      drag.tilt+Math.round((e.clientY-drag.y)*10/drag.width));
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const moved=drag.draft;
    drag=null;
    if(moved&&selection)update(turn,tilt,true);
  };
  canvas.onwheel=e=>{
    if(!selection||!e.deltaY||e.ctrlKey||e.metaKey||drag)return;
    e.preventDefault();
    const r=canvas.getBoundingClientRect();
    magnify(e.deltaY<0?1:-1,(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5);
  };
  canvas.ondblclick=reset;
  el('frSpinIn').onclick=()=>magnify(1);
  el('frSpinOut').onclick=()=>magnify(-1);
  el('frSpinPan').onclick=()=>panMode(!pan);
  const commands={Equal:()=>magnify(1),Minus:()=>magnify(-1),NumpadAdd:()=>magnify(1),NumpadSubtract:()=>magnify(-1),
    ArrowLeft:()=>update(turn-1,tilt),ArrowRight:()=>update(turn+1,tilt),
    ArrowUp:()=>update(turn,tilt+1),ArrowDown:()=>update(turn,tilt-1),Home:reset,Escape:close};
  for(const dir of ['Left','Right','Up','Down'])el('frSpin'+dir).onclick=commands['Arrow'+dir];
  el('frSpinReset').onclick=reset;
  function key(e){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Tab'){
      e.preventDefault();
      const i=focus.indexOf(document.activeElement);
      focus[(i+focus.length+(e.shiftKey?-1:1))%focus.length].focus({preventScroll:true});
    }else if(Object.hasOwn(commands,e.code)){
      e.preventDefault();commands[e.code]();
    }
  }
  return {get open(){return !!selection;},key,close};
}
