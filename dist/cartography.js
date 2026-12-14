import {BOUNDS} from './maps.js';

// One map projection for the match and the parkour route. The floor plan is
// baked on map load, so dynamic layers only copy the canvas and add markers.
const planWidth=200,planHeight=220;
const planX=x=>(.5+x/(2*BOUNDS.x+4))*planWidth;
const planZ=z=>(.5+z/(2*BOUNDS.z+4))*planHeight;
export function drawFloorPlan(level,sites=false){
 const W=planWidth,H=planHeight,rx=BOUNDS.x+2,rz=BOUNDS.z+2,sx=planX,sz=planZ;
 const blueprint=document.createElement('canvas');blueprint.width=400;blueprint.height=440;
 const d=blueprint.getContext('2d');d.scale(2,2);
 d.fillStyle='#15202bea';d.fillRect(0,0,W,H);
 d.fillStyle='#415058';d.fillRect(sx(-BOUNDS.x),sz(-BOUNDS.z),sx(BOUNDS.x)-sx(-BOUNDS.x),sz(BOUNDS.z)-sz(-BOUNDS.z));
 d.lineWidth=.6;
 for(const t of level.stairs){
  for(const step of t.steps){
   d.strokeStyle='#dec790b3';d.strokeRect(sx(step.x-step.w/2),sz(step.z-step.d/2),step.w/(2*rx)*W,step.d/(2*rz)*H);
  }
 }
 for(const b of level.solids){
  const wall=b.type==='wall',large=b.type==='building'||b.type==='wing'||wall;
  d.fillStyle=large?'#192632':'#263443';
  d.strokeStyle=wall?'#a7becc':'#9baab2';
  const x=sx(b.x-b.w/2),y=sz(b.z-b.d/2),w=b.w/(2*rx)*W,h=b.d/(2*rz)*H;
  d.fillRect(x,y,w,h);d.strokeRect(x,y,w,h);
  if(!large){
   d.strokeStyle='#8ba8bd66';d.beginPath();d.moveTo(x,y);d.lineTo(x+w,y+h);d.moveTo(x+w,y);d.lineTo(x,y+h);d.stroke();
  }
 }
 for(const {open:b} of level.galleries){
  d.fillStyle='#91cccc4d';d.fillRect(sx(b.x-b.w/2),sz(b.z-b.d/2),b.w/(2*rx)*W,b.d/(2*rz)*H);
 }
 d.font='bold 16px Arial';d.textAlign='center';
 if(sites)for(const s of level.sites){
  const x=sx(s.x),y=sz(s.z),color=s.name==='A'?'#ffbd66':'#80dfef';
  d.fillStyle=color+'32';d.strokeStyle=color;d.lineWidth=1;
  d.beginPath();d.ellipse(x,y,4.7*W/(2*rx),4.7*H/(2*rz),0,0,Math.PI*2);d.fill();d.stroke();
  d.fillStyle=color;d.fillText(s.name,x,y+5);
 }
 return blueprint;
}

export function routeCompass(canvas){
 const c=canvas.getContext('2d'),W=planWidth,H=planHeight;
 let base,index,under,oldX,oldZ,oldYaw;
 function enter(level){
  base=drawFloorPlan(level);
  under??=document.createElement('canvas');under.width=canvas.width;under.height=canvas.height;
  index=-1;
 }
 function paint(s){
  index=s.index;
  const b=under.getContext('2d');
  b.setTransform(2,0,0,2,0,0);b.clearRect(0,0,W,H);b.drawImage(base,0,0,W,H);
  b.fillStyle='#040e1d64';b.fillRect(0,0,W,H);
  const route=s.gates;
  b.lineCap=b.lineJoin='round';
  for(let i=1;i<route.length;i++){
   const prev=route[i-1],next=route[i];
   b.beginPath();b.moveTo(planX(prev.x),planZ(prev.z));b.lineTo(planX(next.x),planZ(next.z));
   b.lineWidth=i===index?5:3;b.strokeStyle='#09141f';b.stroke();
   b.lineWidth=i===index?3.5:1.75;
   b.strokeStyle=i<index?'#418e8c':i===index?'#61ffe2':'#cbe3f9cb';b.stroke();
  }
  for(const [i,g] of route.entries()){
   const x=planX(g.x),z=planZ(g.z),active=i===index;
   b.fillStyle=active?'#64ffe3':i<index?'#428989':g.kind==='run'?'#deedff':'#ffd47e';
   b.strokeStyle='#091b29';b.lineWidth=1.28;
   b.beginPath();b.arc(x,z,active?4.5:2.77,0,Math.PI*2);b.fill();b.stroke();
   if(active){
    b.strokeStyle='#6affdf';b.lineWidth=1.25;b.beginPath();b.arc(x,z,8,0,Math.PI*2);b.stroke();
   }
   if(g.kind==='finish'){
    b.fillStyle='#ffcc68';b.fillRect(x-1,z-16,1.8,14);b.fillRect(x,z-16,10,6);
    b.fillStyle='#061526';b.fillRect(x+1,z-16,3,3);b.fillRect(x+4,z-13,3,3);b.fillRect(x+7,z-16,3,3);
   }
  }
 }
 function draw(s,body,yaw){
  if(index!==s.index)paint(s);
  else if(oldX===body.x&&oldZ===body.z&&oldYaw===yaw)return;
  oldX=body.x;oldZ=body.z;oldYaw=yaw;
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H);c.drawImage(under,0,0,W,H);
  c.translate(planX(oldX),planZ(oldZ));c.rotate(-yaw);
  c.fillStyle='#fff';c.strokeStyle='#062938';c.lineWidth=1.8;
  c.beginPath();c.moveTo(0,-10);c.lineTo(6,6);c.lineTo(0,3);c.lineTo(-6,6);c.closePath();c.fill();c.stroke();
 }
 return {enter,draw};
}
export {planX,planZ,planWidth,planHeight};
