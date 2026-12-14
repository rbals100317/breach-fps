// The viewer instantiates the same character rigs and clothing materials
// as the match. No match, navigation data or player loadout is created.
export function castStudio(T,kit,$,list,pick){
 const uniforms=['캡','후드','헬멧'];
 const roster=[
  ['nova',2,'ar'],['echo',1,'sniper'],['flint',3,'swift'],
  ['kite',8,'nival'],['onyx',7,'forge'],['ghost',6,'ar']
 ];
 const keys=roster.map(row=>row[0]),cards=new Map();
 let key='echo',last,clock=0,paused=false,moving=false,close=false;
 let focus=0,target=0;
 const body={x:0,y:0,z:0,alive:true,move:0,yaw:0,slot:'ar'};
 // Use one animation clock for the turntable. Comparing outfits never
 // advances a live character or jumps to another part of a stride.
 const stride={speed:0,phase:0,across:0,forward:1};
 const directions=[
  ['앞으로',0,1,'KeyW'],['오른쪽',1,0,'KeyD'],['뒤로',0,-1,'KeyS'],['왼쪽',-1,0,'KeyA']
 ];
 let direction=0;
 function steer(which){
  direction=which;moving=true;paused=false;controls();
 }
 function icon(id,colour){
  const hood=id%3===1,cap=id%3===0;
  const hat=hood?'M8 26 12 12 20 6 29 4 38 6 46 13 51 31 47 43 39 46 44 24 36 16 22 16 15 25 20 47 12 42Z':
   cap?'M13 18 14 10 23 5H34L42 10 45 18 51 22 48 24 36 20H15L9 23 6 21Z':
   'M9 26 10 15 17 7 27 4 38 6 45 11 49 26 44 23 40 17H18L13 23Z';
  const lens=hood?'M18 23 26 25 23 27 19 26ZM39 23 32 25 34 27 38 26Z':
   'M16 22 41 22 39 28 34 30 29 28 23 30 18 28Z';
  return '<svg viewBox="0 0 58 58" aria-hidden="true" fill="'+colour+'">'+
   '<path opacity=".17" d="M0 58 3 49 16 43 11 14 22 7H37L45 16 42 43 55 49 58 58Z"/>'+
   '<path d="'+hat+'" opacity=".88"/><path d="'+lens+'"/>'+
   '<path fill="#abbfcb" d="M17 33 28 29 40 33 38 41 30 45 24 43 19 39ZM3 54 7 49 17 45 23 53 16 50ZM54 54 50 49 40 45 34 53 42 50Z"/>'+
   '<path fill="#273542" d="M24 34H34V36H24ZM24 38H34V40H24Z"/></svg>';
 }
 for(const [name,id,slot] of roster){
  const ally=id<5,button=document.createElement('button');
  const colour=ally?'#76e1f8':'#ffae72';
  button.dataset.gear=name;
  button.innerHTML=icon(id,colour)+'<span><b>'+name.toUpperCase()+'</b><small>'+
    (ally?'블루':'오렌지')+' · '+uniforms[id%3]+'</small></span>';
  button.onclick=()=>pick(name);
  button.hidden=true;list.appendChild(button);
  cards.set(name,{id,colour,slot,ally,rig:null});
 }
 function controls(){
  $('crewRun').setAttribute('aria-pressed',String(moving));
  $('crewRun').textContent=moving?'정지 자세':'달리기';
  $('crewDirection').textContent=directions[direction][0]+'  ›';
  $('crewDirection').setAttribute('aria-label','이동 방향 전환 · '+directions[direction][0]);
  $('crewHold').setAttribute('aria-pressed',String(paused));
  $('crewHold').textContent=paused?'재생':'일시정지';
  $('armEquip').textContent=close?'전신 보기':'얼굴 확대';
  $('armData').innerHTML=[['← →','대원 변경'],['W A S D','이동 방향'],['스페이스',$('crewHold').textContent],['F',$('armEquip').textContent]]
   .map(([input,label])=>'<div><small>'+input+'</small><strong>'+label+'</strong></div>').join('');
 }
 function reset(){
  close=false;paused=false;moving=false;target=0;last=null;
  stride.speed=stride.phase=clock=direction=stride.across=0;stride.forward=1;
  controls();
 }
 function magnify(){
  close=!close;target=close?1:0;controls();
 }
 $('crewRun').onclick=()=>{moving=!moving;paused=false;controls();};
 $('crewDirection').onclick=()=>steer((direction+1)%4);
 $('crewHold').onclick=()=>{paused=!paused;controls();};
 function card(name,compare=false){
  key=name;
  if(!compare){reset();focus=0;}
  last=null;
  const item=cards.get(key),{id,ally,colour,slot}=item;
  if(!item.rig){
   item.rig=kit.bot(id,ally,[]);
   item.rig.g.getObjectByName('Team marker').visible=false;
   item.clone=new T.Group();item.clone.add(item.rig.g);
   item.size=new T.Vector3(1.28,2.18,1.9);
   item.clone.position.y=-.879;
  }
  body.slot=slot;item.rig.tick(body,0,clock,stride);
  const team=ally?'블루':'오렌지';
  $('armory').style.setProperty('--finish',colour);
  $('armClass').textContent='대원　/　'+team;
  $('armTitle').textContent=name.toUpperCase();
  $('armFinish').textContent=uniforms[id%3]+' · '+(ally?'네이비':'샌드');
  $('armCount').textContent='0'+(1+keys.indexOf(key));$('armTotal').textContent=' / 06';
  $('armTag').textContent='드래그로 회전 · 대원을 바꿔도 시점 유지';
  $('armEquip').disabled=false;
  return item;
 }
 function draw(t,camera,pivot,wrap,yaw,tilt,zoom,idle){
  const dt=last==null?0:Math.min(.1,Math.max(0,t-last));
  last=t;
  const item=cards.get(key);
  if(!paused){
   clock+=dt;
   stride.speed=T.MathUtils.damp(stride.speed,moving?1:0,15,dt);
   stride.phase+=dt*stride.speed*10.4;
   stride.across=T.MathUtils.damp(stride.across,directions[direction][1],15,dt);
   stride.forward=T.MathUtils.damp(stride.forward,directions[direction][2],15,dt);
   item.rig.tick(body,dt,clock,stride);
  }
  focus=T.MathUtils.damp(focus,target,9,dt);
  const crop=focus*focus*(3-2*focus);
  // Rotate around the chest in full length, and the eyes at close range.
  // The travelling pivot stops a face sliding away on vertical drags.
  const lift=.679*crop+.55*Math.max(0,zoom-1)*(1-crop);
  item.clone.position.y=-.879-lift;
  pivot.rotation.set(tilt,0,0);
  wrap.rotation.y=yaw+(idle?.082*Math.sin(clock*.76):0);
  const distance=(4.54-2.759*crop)/zoom;
  camera.position.set(0,0,Math.max(1.414,1.94/camera.aspect,distance));
 }
 function keyboard(e){
  if(e.code==='Space')e.preventDefault();
  if(e.repeat||e.target.tagName==='SELECT')return;
  if(e.code==='KeyF')magnify();
  const next=directions.findIndex(row=>row[3]===e.code);
  if(next>=0){
   if(direction===next&&moving)$('crewRun').click();
   else steer(next);
  }
  if(e.code==='Space')$('crewHold').click();
 }
 return {keys,card,reset,magnify,draw,keyboard,get current(){return key}};
}
