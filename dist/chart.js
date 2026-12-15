import {openReplay} from './rewind.js';

// The timeline points into the exact simulation clock. Older results
// without recordings keep their static chart.
export function chartTick(localX,width,duration){
 if(!(width>0))return 0;
 const f=(localX/width*582-12)/558;
 return Math.round(Math.max(0,Math.min(1,f))*duration);
}
export function scorePicker($,formatTime,review){
 const graph=$('progression'),spot=$('timelineSpot'),hint=$('recordHint');
 let data=null,reader=null,row=null,tick=0;
 function paint(value){
  if(!data)return;
  tick=Math.max(0,Math.min(data.duration,Math.round(value)));
  const x=12+558*tick/Math.max(1,data.duration);
  const high=Math.max(1,...row.score),score=reader.scoreAt(tick);
  const label=formatTime(Math.floor(tick/60))+'　'+score.join(' – ');
  spot.setAttribute('transform','translate('+x+' 0)');
  $('timelineBlue').setAttribute('cy',120-score[0]*103/high);
  $('timelineOrange').setAttribute('cy',120-score[1]*103/high);
  $('timelineInfo').setAttribute('transform','translate('+Math.max(1-x,Math.min(439-x,-71))+' 0)');
  $('timelineText').textContent=label;spot.setAttribute('visibility','visible');
  graph.setAttribute('aria-valuenow',String(tick));
  graph.setAttribute('aria-valuetext',label);
 }
 function hide(){spot.setAttribute('visibility','hidden');}
 function message(saved){
  if(!data||saved!==row)return;
  hint.hidden=false;
  hint.textContent=row.temporary?
    '이번 탭에서만 다시 볼 수 있어요. 보관하려면 다시보기에서 저장하세요.':
    '그래프를 클릭하면 그 순간으로 이동합니다. 방향키로 고르고 Enter로 열 수도 있습니다.';
 }
 function attach(summary,source){
  row=summary;data=source;reader=source?openReplay(source):null;tick=0;
  hide();hint.hidden=true;graph.classList.toggle('selectable',!!data);
  graph.setAttribute('role',data?'slider':'img');
  if(data){
   graph.setAttribute('tabindex','0');graph.setAttribute('aria-valuemin','0');
   graph.setAttribute('aria-valuemax',String(data.duration));
   graph.setAttribute('aria-valuenow','0');
   graph.setAttribute('aria-valuetext',formatTime(0)+'　0 – 0');
   message(summary);
  }else for(const key of ['tabindex','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])graph.removeAttribute(key);
 }
 function scrub(e){
  if(!data)return;
  const rect=graph.getBoundingClientRect();
  paint(chartTick(e.clientX-rect.left,rect.width,data.duration));
 }
 graph.onpointermove=scrub;
 graph.onfocus=()=>paint(tick);graph.onblur=graph.onpointerleave=hide;
 graph.onclick=e=>{
  if(!data)return;
  if(Number.isFinite(e.clientX)&&e.detail!==0)scrub(e);
  review.open(data,tick);
 };
 graph.onkeydown=e=>{
  if(!data)return;
  const step=e.shiftKey?60:300;
  switch(e.code){
   case 'Home':paint(0);break;
   case 'End':paint(data.duration);break;
   case 'ArrowRight':case 'ArrowUp':paint(tick+step);break;
   case 'ArrowLeft':case 'ArrowDown':paint(tick-step);break;
   case 'Space':case 'Enter':if(!e.repeat)review.open(data,tick);break;
   default:return;
  }
  e.preventDefault();e.stopPropagation();
 };
 return {attach,message};
}