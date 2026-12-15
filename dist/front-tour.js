// The tour uses the match scene and its actual landmarks. No second
// renderer, baked map screenshots or changes to the active match.
export function saltTourCamera(game,view){
  const i=view.tour;
  const z=game.zones[i],building=game.map.blocks.find(b=>b.landmark&&b.area===i);
  const a=game.map.trench?z:building||z,bridge=i===3;
  const defaults=[-.36,2.53,-2.41,.658,.725,-.72,.49];
  const altitude=game.map.trench?23:[27,19,29,31,28,27,28][i],length=(game.map.trench?52:[78,51,66,116,63,64,63][i])*view.distance;
  const yaw=defaults[i]+view.turn+(view.motion&&!view.touched ? .117*Math.sin(view.fly*.192) : 0);
  const x=a.x-Math.cos(yaw)*length,r=a.z-Math.sin(yaw)*length;
  const focus=game.map.height(a.x,a.z)+(game.map.trench?3:[9,6,14.6,15,13,14,15][i]);
  const y=Math.max(bridge?15:12,game.map.height(x,r)+7,
    game.map.height(a.x,a.z)+altitude*view.distance+view.lift);
  return {x,y,z:r,yaw,pitch:Math.atan2(focus-y,length),fov:1.01,overview:true};
}

export function saltTour(el,view,match,onOpen,onClose,redraw){
  const panel=el('frontTour'),buttons=Array.from({length:7},(_,i)=>el('frZone'+i));
  let drag=null;
  view.tour=-1;
  function go(i,focus=false){
    view.tour=(i+7)%7;
    const target=match().zones[view.tour];
    view.turn=view.lift=view.fly=0;view.distance=1;view.touched=false;view.last=null;
    el('frTourName').textContent=target.name;
    el('frTourCode').textContent=match().map.rules.title+'   /   '+target.code;
    el('frTourTeam').textContent=['TIDE','EMBER'][target.owner]||'중립';
    el('frTourTeam').dataset.side=String(target.owner);
    buttons.forEach((b,id)=>{
      b.setAttribute('aria-pressed',String(id===view.tour));
      b.setAttribute('aria-label',match().zones[id].code+' '+match().zones[id].name);
    });
    if(focus)buttons[view.tour].focus({preventScroll:true});
    redraw();
  }
  function open(i=3){
    panel.hidden=false;onOpen();go(i,true);
  }
  function close(){
    panel.hidden=true;view.tour=-1;view.fly=0;view.last=null;drag=null;
    onClose();el('frFlyover').focus({preventScroll:true});redraw();
  }
  function zoom(delta){
    view.touched=true;
    view.distance=Math.max(.58,Math.min(1.57,view.distance+delta));redraw();
  }
  function key(e){
    if(e.code==='Escape'){e.preventDefault();close();return;}
    if(['ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault();go(view.tour+(e.code==='ArrowLeft'?-1:1),true);
    }else if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      e.preventDefault();zoom(e.code==='ArrowUp'?-.1:.1);
    }else if(/^Digit[1-7]$/.test(e.code))go(Number(e.code.slice(-1))-1,true);
  }
  const stage=el('frOrbit');
  stage.onpointerdown=e=>{
    if(e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,turn:view.turn,lift:view.lift,id:e.pointerId};
    if(!view.touched&&view.motion)drag.turn+=.117*Math.sin(view.fly*.192);
    view.turn=drag.turn;view.touched=true;
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    view.turn=drag.turn+(e.clientX-drag.x)*.0057;
    view.lift=Math.max(-13,Math.min(43,drag.lift+(e.clientY-drag.y)*.134));
    redraw();
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=()=>{drag=null;};
  stage.onwheel=e=>{e.preventDefault();zoom(Math.sign(e.deltaY)*.109);};
  for(let i=0;i<7;i++)buttons[i].onclick=()=>go(i);
  el('frFlyover').onclick=()=>open();
  el('frTourBack').onclick=close;
  el('frZoomIn').onclick=()=>zoom(-.12);
  el('frZoomOut').onclick=()=>zoom(.12);
  el('frRecenter').onclick=()=>go(view.tour);
  return {open,close,key};
}
