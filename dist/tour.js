// Travel along short camera rails in the actual arena. The clock for each
// cut also drives the world, so pausing holds moving scenery in place.
export const railSeconds=6.4;
// [label, start time, start eye and focus, end eye and focus, lens angle]
export const scenicRails={
 orbit:[
  ['궤도 광장',4,[-5.9,3.5,13.7, .4,4.68,-2],[2.75,2.38,11.3, -.46,4.53,-1],61],
  ['동쪽 관측 터널',12,[21.4,1.68,-3, 3,2.24,-3],[9.6,1.33,-3, 0,2.39,-3],71],
  ['북쪽 태양광 단지',18,[-4.74,8.9,-17.71, 12,9.12,-25],[2.72,10.23,-15.62, 12,8.51,-23],55],
  ['극광 관측소',25,[16.5,14.1,23.6, -3.28,5.72,1],[-3.45,18,23.6, 1,3.3,-4.2],60]
 ],
 alpine:[
  ['곤돌라 승강장',1,[-7.6,2.51,15.57, .35,6.49,-2],[-3.93,4.77,14.63, 1.69,5.45,-1.1],61],
  ['설원 광장',7,[-17.58,1.3,11.6,-12.8,1.77,3.7],[-11.7,1.62,10.6,-13.7,1.91,3.8],55],
  ['케이블카 노선',1,[-8.4,13.3,15.71,-10,13.83,1.34],[-2.2,13.6,14.5,-1,12.9,1.84],47],
  ['설산 마을',16,[18,18,29.31, -2,5,-5],[32,21,16.4, -2.12,4.05,-4],62]
 ],
 akari:[
  ['등불 거리',0,[-3.94,1.62,16,-1.59,3.81,-6],[1.22,2.74,13.37,-2.3,3.41,-6.1],60],
  ['빗속의 야시장',9,[1.76,.9,-1.53, 4.47,2,-9],[5.44,1.64,-2.45,2.2,2.06,-8.8],64],
  ['심야 전철',27,[-3,6.09,-9.5,-3,11.82,-24],[4.7,7.07,-8.3,3.8,11.06,-23],53],
  ['전철 지하도',17,[21,1.83,-5.2, 1.7,1.55,-5.2],[10.2,1.28,-5.2, -4.5,2.24,-5.2],67]
 ],
 solara:[
  ['노을 축제',.3,[-5.17,3.8,12.4,1.25,3.6,-5.5],[1.77,2.72,10.77,-1.63,3.7,-6.41],64],
  ['분수 광장',7,[3.7,1.33,5.47,-1.7,1.86,1.63],[-2.83,1.94,6.3,.55,1.8,1.6],56],
  ['도예 회랑',14,[-40.2,1.7,20.6,-14,1.9,20.6],[-28.3,1.71,20.6,-10,2.27,20.6],68],
  ['구시가지 종탑',18,[3.4,9.14,-.81,-4.1,9.98,-16.1],[-5.12,10.87,-4.52,-4.1,10.2,-16.67],55]
 ],
 port:[
  ['하역 터미널',0,[7.16,3.4,19.51,-3.46,5.37,-7.33],[2.07,4.59,18.21,-2.22,5.18,-9.8],59],
  ['갠트리 크레인',10,[-10.55,7.82,10.2,.75,8.4,-3.7],[-5.8,9.2,11,-.65,8.66,-4.7],47],
  ['서쪽 정비동',15,[-20.4,1.24,-5.4,3.4,1.95,-5.4],[-9.73,1.58,-5.4,5,2.3,-5.4],66],
  ['화물 부두',21,[32.41,18,21.61,-5,2.4,-2],[18.3,21,32.33,-4.4,4.54,-3.2],61]
 ]
};
export function scenicPose(id,index,u,out=[]){
 const [,start,a,b,fov]=scenicRails[id][index];
 u=Math.min(1,Math.max(0,u));
 const t=u-.26*Math.sin(2*Math.PI*u)/(2*Math.PI);
 for(let j=0;j<6;j++)out[j]=u===1?b[j]:a[j]+(b[j]-a[j])*t;
 out[6]=fov;out[7]=start+u*railSeconds;
 return out;
}

export function createMapTour({$,show,camera,settings,level,cycleMap,startRun}){
 const view=[],buttons=[...$('tourCuts').children];
 let active=false,paused=false,shot=0,time=0,bar,dirty=true;
 function select(i,t=0){
  const map=level(),rails=scenicRails[map.id];
  shot=(i+rails.length)%rails.length;
  time=t;dirty=true;
  $('tourMap').textContent=map.title;
  $('tourTitle').textContent=rails[shot][0];
  $('tourIndex').textContent='0'+(shot+1)+' / 0'+rails.length;
  buttons.forEach((btn,j)=>{
   btn.title=rails[j][0];
   btn.setAttribute('aria-label',(j+1)+' · '+btn.title);
   btn.setAttribute('aria-current',String(j===shot));
   btn.firstElementChild.style.transform='scaleX('+(j<shot?1:0)+')';
  });
  bar=buttons[shot].firstElementChild;
 }
 function pause(on){
  paused=on;
  const control=$('tourPause');
  control.setAttribute('aria-label',on?'재생':'일시 정지');
  control.title=control.getAttribute('aria-label')+' (Space)';
  control.classList.toggle('stopped',on);
 }
 function open(){
  active=true;
  document.activeElement?.blur();
  show('menu',false);show('tour');
  pause(settings.movement===0||window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  select(0);
 }
 function close(){
  active=false;
  show('tour',false);show('menu');
  $('mapTour').focus({preventScroll:true});
 }
 function nextMap(i){
  cycleMap(i);select(0);
 }
 buttons.forEach((btn,i)=>btn.onclick=()=>select(i));
 $('tourPrev').onclick=()=>select(shot-1);
 $('tourNext').onclick=()=>select(shot+1);
 $('tourPause').onclick=()=>pause(!paused);
 $('tourBack').onclick=close;
 $('tourSwitch').onclick=()=>nextMap(1);
 $('tourRun').onclick=()=>{close();startRun();};
 function keydown(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  switch(e.code){
   case 'Escape': close();break;
   case 'Space': if(!e.repeat)pause(!paused);break;
   case 'ArrowLeft': if(!e.repeat)select(shot-1);break;
   case 'ArrowRight': if(!e.repeat)select(shot+1);break;
   case 'ArrowUp': if(!e.repeat)nextMap(-1);break;
   case 'ArrowDown': if(!e.repeat)nextMap(1);break;
   default:return;
  }
  e.preventDefault();
 }
 function render(dt,world){
  if(!paused)time+=dt;
  if(time>=railSeconds)select(shot+1,time-railSeconds);
  const t=time/railSeconds;
  scenicPose(level().id,shot,t,view);
  camera.position.set(view[0],view[1],view[2]);
  camera.lookAt(view[3],view[4],view[5]);
  // Protect the centre of the composition on a tall display.
  const lens=Math.min(94,view[6]+Math.max(0,1.3-camera.aspect)*38);
  if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix();}
  bar.style.transform='scaleX('+t+')';
  world.render(camera,view[7]);dirty=false;
 }
 // A paused scene only needs another draw after a cut or viewport change.
 return {get active(){return active;},get still(){return active&&paused&&!dirty;},open,close,keydown,render,
  snapshot:()=>active?{shot,time,paused}:null};
}
