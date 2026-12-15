import {drawCore} from './beacons.js';
import {BOUNDS} from './maps.js';
import {terrainRelief} from './terrain.js';
import {planX,planZ,planWidth,planHeight} from './cartography.js';
import {RELAY} from './relay.js';
import {stationColor} from './station.js';
import {eventEnd} from './rewind.js';

const atlasScale=5;
const atlasW=planWidth*atlasScale,atlasH=planHeight*atlasScale;
const ax=x=>planX(x)*atlasScale,az=z=>planZ(z)*atlasScale;
const aw=w=>w*atlasW/(2*BOUNDS.x+4),ah=h=>h*atlasH/(2*BOUNDS.z+4);
const slate='#08141e',mint='#66f6de',clay='#ff946f',brass='#ffcf74';
export function replayTint(mode,id){
 return id===0?'#fff2c4':mode!=='dm'&&id<5?mint:clay;
}
function atlasCircle(g,x,y,r,fill,stroke,width=2){
 g.beginPath();g.arc(x,y,r,0,Math.PI*2);
 if(fill){g.fillStyle=fill;g.fill();}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function atlasSheet(){
 const out=document.createElement('canvas');
 out.width=atlasW;out.height=atlasH;return out;
}
function atlasBase(level,mode){
 const sheet=atlasSheet(),p=sheet.getContext('2d');
 p.fillStyle='#122634';
 p.fillRect(ax(-BOUNDS.x),az(-BOUNDS.z),aw(2*BOUNDS.x),ah(2*BOUNDS.z));
 for(let i=-50;i<=50;i+=5){
  p.strokeStyle=i%20?'#a8d5eb0e':'#a8d5eb1a';p.lineWidth=1.5;
  p.beginPath();p.moveTo(ax(i),az(-52));p.lineTo(ax(i),az(52));
  if(Math.abs(i)<=40){p.moveTo(ax(-44),az(i));p.lineTo(ax(44),az(i));}
  p.stroke();
 }
 for(const t of level.stairs)for(const b of t.steps){
  p.strokeStyle='#dcaf7357';p.strokeRect(ax(b.x-b.w/2),az(b.z-b.d/2),aw(b.w),ah(b.d));
 }
 for(const {open:b} of level.galleries){
  const u=ax(b.x-b.w/2),v=az(b.z-b.d/2);
  p.fillStyle='#47666d6e';p.fillRect(u,v,aw(b.w),ah(b.d));
  p.setLineDash([6,6]);p.lineWidth=1.5;p.strokeStyle='#99baba';
  p.strokeRect(u,v,aw(b.w),ah(b.d));p.setLineDash([]);
 }
 for(const b of level.solids){
  const x=ax(b.x-b.w/2),y=az(b.z-b.d/2),w=aw(b.w),h=ah(b.d);
  const high=['building','wing','wall'].includes(b.type);
  p.fillStyle='#06121cca';p.fillRect(x+4,y+6,w,h);
  p.fillStyle=high?'#304653':'#243746';p.fillRect(x,y,w,h);
  p.strokeStyle=high?'#728c98':'#537082';p.lineWidth=1.7;p.strokeRect(x,y,w,h);
  if(high){
   p.fillStyle='#8baaaf65';p.fillRect(x,y,w,3);
   if(w>40&&h>40){
    p.strokeStyle='#c7e7fa20';p.strokeRect(x+7,y+7,w-14,h-14);
   }
  }else{
   p.beginPath();p.moveTo(x,y);p.lineTo(x+w,y+h);p.moveTo(x+w,y);p.lineTo(x,y+h);
   p.strokeStyle='#8ba9b74c';p.stroke();
  }
 }
 p.textAlign='center';p.font='bold 35px Arial';
 if(mode==='tactical')for(const site of level.sites){
  const x=ax(site.x),y=az(site.z);
  atlasCircle(p,x,y,aw(4.7),brass+'29',brass);
  p.fillStyle=brass;p.fillText(site.name,x,y+12);
 }
 return sheet;
}

// Heat is a soft overlay. A quarter-sized surface plus up to three
// checkpoints bounds work on random backward seeks in long matches.
export function createHeatLayer(events,make=()=>document.createElement('canvas')){
 const hits=events.filter(e=>e.kind==='hit'),stride=4;
 function sheet(width=atlasW/stride,height=atlasH/stride){
  const c=make();c.width=width;c.height=height;return c;
 }
 const brush=sheet(64,64),ink=brush.getContext('2d');
 const gradient=ink.createRadialGradient(32,32,.7,32,32,32);
 gradient.addColorStop(0,'#ffe389d9');gradient.addColorStop(.38,'#fa753e94');gradient.addColorStop(1,'#e53e5200');
 ink.fillStyle=gradient;ink.fillRect(0,0,64,64);
 const map=sheet(),paint=map.getContext('2d'),saved=[];
 let target=null,painted=0,track=[],step=1;
 return function layer(tick,id=-1){
  if(target!==id){
   target=id;track=id<0?hits:hits.filter(e=>e.a===id);
   step=Math.max(64,Math.ceil(track.length/4));painted=0;
   for(const entry of saved)entry.at=0;
   paint.clearRect(0,0,map.width,map.height);
  }
  const end=eventEnd(track,tick);
  if(end<painted){painted=0;paint.clearRect(0,0,map.width,map.height);}
  for(let i=saved.length-1;i>=0;i--){
   const snap=saved[i];
   if(snap.at<=painted||snap.at>end)continue;
   paint.clearRect(0,0,map.width,map.height);paint.drawImage(snap.canvas,0,0);
   painted=snap.at;break;
  }
  while(painted<end){
   const e=track[painted++],x=ax(e.x)/stride,y=az(e.z)/stride;
   const r=(32+Math.min(1,Math.max(0,e.value/60))*25)/stride;
   paint.drawImage(brush,x-r,y-r,r*2,r*2);
   if(painted%step||painted>=track.length)continue;
   const n=painted/step-1,snap=saved[n]??={canvas:sheet(),at:0};
   if(snap.at===painted)continue;
   const g=snap.canvas.getContext('2d');
   g.clearRect(0,0,map.width,map.height);g.drawImage(map,0,0);snap.at=painted;
  }
  return map;
 };
}
export function createReplayAtlas(canvas,tape,level,reader){
 const p=canvas.getContext('2d'),base=atlasBase(level,tape.mode);
 const mark=atlasSheet(),m=mark.getContext('2d');
 canvas.width=atlasW;canvas.height=atlasH;
 let heat=null;
 const last={},actor={},temp={};
 let terrain;
 function surfaces(events){
  if(events===terrain)return;
  terrain=events;m.clearRect(0,0,atlasW,atlasH);
  const soil=terrainRelief(level.id);
  for(const e of events){
   if(e.kind==='pit'){soil.dig(e.x,e.z);continue;}
   const x=ax(e.x),y=az(e.z);
   m.save();m.translate(x,y);m.rotate(.7854);
   m.fillStyle=e.kind==='glass'?'#86e2fc':'#89adc4';m.fillRect(-6,-6,12,12);m.restore();
  }
  for(const pit of soil.pits){
   const x=ax(pit.x),y=az(pit.z),r=aw(pit.r);
   atlasCircle(m,x,y,r,'#030a14ce','#daae81',2);
   atlasCircle(m,x,y,r*.68,'#564433','#9a7e60',1.5);
   atlasCircle(m,x,y,r*.4,slate);
  }
 }
 function draw(s,focus,heatmap){
  p.clearRect(0,0,atlasW,atlasH);p.drawImage(base,0,0);
  surfaces(s.terrain);p.drawImage(mark,0,0);
  if(heatmap){
   heat??=createHeatLayer(tape.events);
   p.drawImage(heat(s.tick,heatmap===2?focus:-1),0,0,atlasW,atlasH);
  }
  p.lineCap='round';p.textAlign='center';
  for(const c of s.cores)drawCore(p,ax(c.x),az(c.z),c.team,c.team<0?23:14);
  if(s.relay){
   const color=stationColor(s.relay),st=s.relay.point,x=ax(st.x),y=az(st.z);
   atlasCircle(p,x,y,aw(RELAY.radius),color+'36',color,4);
   p.font='bold 24px Arial';p.fillStyle=color;p.fillText(st.label,x,y+8);
  }
  if(s.bomb&&['carried','dropped','planted'].includes(s.bomb.state)){
   const x=ax(s.bomb.x),y=az(s.bomb.z);
   p.strokeStyle=brass;p.lineWidth=5;p.strokeRect(x-22,y-22,44,44);
  }
  for(const cloud of s.clouds)atlasCircle(p,ax(cloud.x),az(cloud.z),aw(cloud.radius),'rgba(200,222,227,'+.4*cloud.weight+')','#b6dde46b');
  const selected=s.actors[focus];let connected=false;
  p.beginPath();
  for(let i=0;i<=30;i++){
   const q=reader.sample(s.tick-(30-i)*6,focus,last);
   if(!q.alive||q.lifeId!==selected.lifeId){connected=false;continue;}
   if(!connected)p.moveTo(ax(q.x),az(q.z));else p.lineTo(ax(q.x),az(q.z));
   connected=true;
  }
  p.strokeStyle='#ffe8b0aa';p.lineWidth=5;p.stroke();
  for(let i=s.eventIndex-1;i>=0;i--){
   const e=tape.events[i],age=s.tick-e.t;
   if(age>75||e.kind==='round')break;
   const x=ax(e.x),y=az(e.z);
   if(e.kind==='hit'&&age<=17){
    const a=reader.sample(e.t,e.b,actor);p.globalAlpha=1-age/18;
    p.beginPath();p.moveTo(ax(a.x),az(a.z));p.lineTo(x,y);
    p.strokeStyle=brass;p.lineWidth=3;p.stroke();
   }else if(e.kind==='kill'){
    p.globalAlpha=Math.min(1,1.5-age/52);
    p.beginPath();p.moveTo(x-12,y-12);p.lineTo(x+12,y+12);
    p.moveTo(x+12,y-12);p.lineTo(x-12,y+12);
    p.strokeStyle='#fff';p.lineWidth=5;p.stroke();
   }else if(e.kind==='frag'||e.kind==='explode'||e.kind==='flash'){
    p.globalAlpha=1-age/76;atlasCircle(p,x,y,13+age*.65,brass+'32',brass,4);
   }
   p.globalAlpha=1;
  }
  const drawActor=a=>{
   if(!a.alive&&a.id!==focus)return;
   const x=ax(a.x),y=az(a.z),c=replayTint(tape.mode,a.id),active=a.id===focus;
   p.save();p.translate(x,y);
   if(active)atlasCircle(p,0,0,28,'#11263473',brass,3);
   if(a.alive){
    p.save();p.rotate(-a.yaw);
    if(active){
     const cone=p.createRadialGradient(0,0,10,0,0,148);
     cone.addColorStop(0,'#ffd37c65');cone.addColorStop(1,'#ffd37c00');
     p.fillStyle=cone;p.beginPath();p.moveTo(0,0);p.arc(0,0,148,-2.2,-.94);p.fill();
    }
    p.beginPath();p.moveTo(-7,-15);p.lineTo(0,-26);p.lineTo(7,-15);p.fillStyle=c;p.fill();
    p.restore();
    atlasCircle(p,0,0,active?19:16,c,slate,3.5);
    p.fillStyle=slate;p.font='bold 21px Arial';p.fillText(String(a.id+1),0,7);
   }
   if(active){
    const label=a.name+(a.alive?'  '+a.health:'  OUT');
    p.font='bold 23px Arial';const w=p.measureText(label).width+28;
    const dx=Math.min(atlasW-x-w/2-4,Math.max(-x+w/2+4,0)),dy=y<84?57:-51;
    p.fillStyle='#071521f2';p.fillRect(dx-w/2,dy-18,w,36);
    p.fillStyle=brass;p.fillText(label,dx,dy+8);
   }
   p.restore();
  };
  for(const a of s.actors)if(a.id!==focus)drawActor(a);
  drawActor(selected);
 }
 function pick(e,tick){
  const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*atlasW/rect.width,y=(e.clientY-rect.top)*atlasH/rect.height;
  let id=-1,best=42;
  for(let i=0;i<tape.names.length;i++){
   const a=reader.sample(tick,i,temp),d=Math.hypot(x-ax(a.x),y-az(a.z));
   if(a.alive&&d<best){best=d;id=i;}
  }
  return id;
 }
 return {draw,pick};
}
