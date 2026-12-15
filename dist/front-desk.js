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
  let active=0,slot=0,reverse=false,pending=0;
  const canvas=el('frModel'),showcase=el('frShowcase'),config=el('frConfig');
  let worn=false;
  const print=el('frPrint'),glove=el('frGlove'),wear=el('frWorn');
  for(const family of PRINTS){
    if(!family.dyes.length)print.add(new Option(family.label,family.id+'-0'));
    family.dyes.forEach((dye,i)=>print.add(new Option(family.label+' · '+dye.name,family.id+'-'+i)));
  }
  for(const item of gloveStyles)glove.add(new Option(item.name,item.id));
  print.onchange=()=>{
    const [family,v]=print.value.split('-');
    finish(read().gear[slot],family,Number(v));display();
  };
  glove.onchange=()=>{
    finish(read().gear[slot],null,0,glove.value);
    worn=true;display();
  };
  wear.onclick=()=>{worn=!worn;display();};
  const stage=el('frStage');
  const icons=[0,1,2,3].map(i=>el('frInspect'+i));
  const sub=saltTabs(el,'frSub',['frKeys','frRules','frMenuSettings']);
  function display(){
    const id=++pending;
    showcase.hidden=active!==1&&active!==2;
    if(showcase.hidden)return;
    const {ride,vehicle,gear,labels,summary}=read(),fleet=active===1;
    const name=fleet?vehicle?.name||'도보':labels[slot];
    const code=fleet?ride:gear[slot];
    const selectable=!fleet&&slot<2,showWrist=selectable&&worn;
    el('frFinishes').hidden=wear.hidden=!selectable;
    el('frExtra').hidden=selectable;
    el('frAngle').hidden=showWrist;
    wear.textContent=showWrist?'모형 보기':'착용 보기';
    wear.setAttribute('aria-pressed',String(showWrist));
    showcase.dataset.view=showWrist?'worn':'studio';
    if(selectable){
      const data=finish(code);
      print.value=data.print;glove.value=data.glove;
    }
    el('frCaption').textContent=name;
    el('frPart').textContent=fleet?'TIDE   /   '+(vehicle?'GARAGE':'OPERATOR'):'TIDE   /   EQUIPMENT';
    el('frSpec').textContent=fleet?summary:['주무기','보조무기','주변 아군 치료','이동 둔화'][slot];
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
  const choose=saltTabs(el,'frNav',['frDeploy','frDrive','frGear','frTuning'],index=>{
    active=index;reverse=false;stage.scrollTop=0;display();
  });
  for(let i=0;i<4;i++){
    el('frQuick'+i).onclick=()=>choose(i,true);
    icons[i].onclick=()=>inspect(i);
  }
  function inspect(i){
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
    el('frTerrain').textContent=subtitles[site.id];
    reverse=false;display();
  }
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
  return {choose,update,inspect,values,dialog,meter,get page(){return active;}};
}
