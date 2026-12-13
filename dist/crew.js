// The viewer instantiates the same character rigs and clothing materials
// as the match. No match, navigation data or player loadout is created.
export function castStudio(T,kit,$,list,pick){
 const uniforms=['캡','후드','헬멧'];
 const roster=[
  ['nova',2,'ar'],['echo',1,'smg'],['flint',3,'swift'],
  ['kite',8,'nival'],['onyx',7,'forge'],['ghost',6,'ar']
 ];
 const keys=roster.map(row=>row[0]),cards=new Map();
 let key='echo',last,clock=0,paused=false,moving=false,close=false;
 let focus=0,target=0;
 const body={x:0,y:0,z:0,alive:true,move:0,yaw:0,slot:'ar'};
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
  $('crewHold').setAttribute('aria-pressed',String(paused));
  $('crewHold').textContent=paused?'재생':'일시정지';
  $('armEquip').textContent=close?'전신 보기':'얼굴 확대';
 }
 function reset(){
  close=false;paused=false;moving=false;target=0;last=null;
  controls();
 }
 function magnify(){
  close=!close;target=close?1:0;controls();
 }
 $('crewRun').onclick=()=>{moving=!moving;paused=false;controls();};
 $('crewHold').onclick=()=>{paused=!paused;controls();};
 function card(name){
  key=name;clock=0;reset();focus=0;
  const item=cards.get(key),{id,ally,colour,slot}=item;
  if(!item.rig){
   item.rig=kit.bot(id,ally,[]);
   item.rig.g.getObjectByName('Team marker').visible=false;
   item.clone=new T.Group();item.clone.add(item.rig.g);
   item.size=new T.Vector3(1.28,2.18,1.9);
   item.clone.position.y=-.879;
  }
  body.slot=slot;body.move=0;item.rig.tick(body,1,clock);
  const team=ally?'블루':'오렌지';
  $('armory').style.setProperty('--finish',colour);
  $('armClass').textContent='대원　/　'+team;
  $('armTitle').textContent=name.toUpperCase();
  $('armFinish').textContent=uniforms[id%3]+' · '+(ally?'네이비':'샌드');
  $('armCount').textContent='0'+(1+keys.indexOf(key));$('armTotal').textContent=' / 06';
  $('armTag').textContent='마우스로 돌려 보고 휠로 확대하세요.';
  $('armData').innerHTML=[['← →','대원 변경'],['W','달리기'],['스페이스','재생·정지'],['F','얼굴 확대']]
   .map(([input,label])=>'<div><small>'+input+'</small><strong>'+label+'</strong></div>').join('');
  $('armEquip').disabled=false;
  return item;
 }
 function draw(t,camera,pivot,wrap,yaw,tilt,zoom,idle){
  const dt=last==null?0:Math.min(.1,Math.max(0,t-last));
  last=t;
  const item=cards.get(key);
  if(!paused){
   clock+=dt;
   body.move=moving?4:0;
   item.rig.tick(body,dt,clock);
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
  if(e.repeat||e.target.tagName==='SELECT')return;
  if(e.code==='KeyF')magnify();
  if(e.code==='KeyW')$('crewRun').click();
  if(e.code==='Space'){e.preventDefault();$('crewHold').click();}
 }
 return {keys,card,reset,magnify,draw,keyboard,get current(){return key}};
}
