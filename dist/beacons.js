import {CACHE,coreColor} from './cache.js';

export function drawCore(ctx,x,y,team,size){
 const ink=coreColor(team);
 ctx.save();ctx.translate(x,y);ctx.scale(size,size);
 ctx.beginPath();
 if(team===0)ctx.rect(-.75,-.75,1.5,1.5);
 else{ctx.moveTo(0,-1.16);ctx.lineTo(.94,0);ctx.lineTo(0,1.16);ctx.lineTo(-.94,0);ctx.closePath();}
 ctx.strokeStyle='#071019';ctx.lineWidth=.55;ctx.stroke();ctx.fillStyle=ink;ctx.fill();
 if(team<0){
  ctx.beginPath();ctx.arc(0,0,.42,0,Math.PI*2);ctx.fillStyle='#6d3905';ctx.fill();
 }else if(team===0){
  ctx.fillStyle='#08233a';ctx.fillRect(-.48,-.12,.96,.24);ctx.fillRect(-.12,-.48,.24,.96);
 }
 ctx.restore();
}
export function nearestCore(m){
 const p=m.player;
 let closest=null,score=Infinity;
 for(const c of m.cache.items){
  const d=Math.hypot(p.x-c.x,p.z-c.z);
  const k=d+(c.team<0?-8:c.team===p.team?7:0);
  if(k<score){closest=c;score=k;}
 }
 return closest;
}
const coreDistance=(p,c)=>Math.hypot(p.x-c.x,p.z-c.z);
const guidanceCost=(p,c,previous)=>coreDistance(p,c)+(c.team<0?-8:c.team===p.team?7:0)-(c===previous?2.8:0);

// Give the HUD the next walkable corner, even if the crystal lies behind
// a wall. At most four candidates are evaluated per refresh. A stable
// target and a clear lead segment reuse the existing route between updates.
export function createCoreGuide(){
 let enabled=true,selected=null,life=-1,route=[],refresh=-1,cycle=-1;
 function clear(){
  selected=null;route=[];life=-1;cycle=-1;refresh=-1;
 }
 function update(m){
  if(!m.cache||!m.player.alive){clear();return null;}
  const p=m.player,g=m.cache;
  if(!enabled||!g.items.length){clear();return null;}
  if(life!==p.lifeId||!g.items.includes(selected)){clear();life=p.lifeId;}
  const blocked=route.length&&!m.nav.clear(p,route[0],.36);
  if(!selected||blocked||cycle!==g.cycle||m.time>=refresh){
   const ranked=g.items.map(c=>({c,score:guidanceCost(p,c,selected)})).sort((a,b)=>a.score-b.score);
   let best=Infinity,choice=null,path=[];
   for(let i=0;i<Math.min(ranked.length,4);i++){
    const {score,c}=ranked[i];if(score>best+.25)break;
    const result=m.nav.plan(p,c);
    if(!result.path.length)continue;
    let distance=0,last=p;
    for(const q of result.path){distance+=coreDistance(q,last);last=q;}
    const cost=score+distance-coreDistance(p,c);
    if(cost<best){best=cost;choice=c;path=result.path;}
   }
   selected=choice;route=path;cycle=g.cycle;refresh=m.time+.33;
  }
  if(!selected||!route.length)return null;
  while(route.length>1&&m.nav.clear(p,route[1]))route.shift();
  let distance=0,last=p;
  for(const q of route){distance+=coreDistance(last,q);last=q;}
  return {core:selected,path:route,waypoint:route[0],distance};
 }
 return {clear,update,toggle(){clear();enabled=!enabled;return enabled;},get enabled(){return enabled;}};
}
export function drawCoreRoute(c,p,guide,sx,sz){
 if(!guide)return;
 c.save();c.beginPath();c.moveTo(sx(p.x),sz(p.z));c.lineCap='round';c.lineJoin='round';
 for(const v of guide.path)c.lineTo(sx(v.x),sz(v.z));
 c.strokeStyle='#02121ee0';c.lineWidth=3.8;c.stroke();
 c.strokeStyle='#fffcde';c.setLineDash([3.2,3.3]);c.lineWidth=1.65;c.stroke();
 c.setLineDash([]);c.beginPath();c.arc(sx(guide.core.x),sz(guide.core.z),9,0,Math.PI*2);
 c.lineWidth=1.3;c.stroke();c.restore();
}
export function coreHUD(m,$,yaw,guide){
 const state=m.cache,ui=$('zone'),p=m.player,c=guide?.core||nearestCore(m);
 const last=!c&&(state.overtime||state.next>=m.time+m.limit);
 const next=guide?.waypoint||c;
 ui.hidden=false;ui.style.setProperty('--zone',c?coreColor(c.team):'#ffcf73');
 $('stationName').textContent=!c?(state.overtime?'연장전':last?'남은 시간':'다음 황금 코어'):c.team<0?'황금 코어　+'+Math.min(3,CACHE.goal-m.score[0]):c.team===p.team?'아군 코어 방어':'상대 코어　+1';
 const seconds=last?m.limit:Math.max(0,(c?c.until:state.next)-m.time);
 $('stationTime').textContent=Math.ceil(Math.min(m.limit,seconds))+'초';
 const arrow=$('direction');
 arrow.hidden=!c||!p.alive||coreDistance(p,c)<.45;
 if(c){
  const angle=yaw-Math.atan2(p.x-next.x,p.z-next.z);
  arrow.style.transform='rotate('+angle+'rad)';
 }
 const shield=Math.max(0,p.invulnerable-m.time);
 const label=shield>0?'보호 중 '+shield.toFixed(1)+'초':guide?'경로 끄기 M':'경로 켜기 M';
 $('stationWhere').textContent=c&&p.alive?Math.ceil(guide?.distance??coreDistance(p,c))+' m　·　'+label:
   '회수 '+p.corePoints+'점　방어 '+p.denials+'회';
 $('zoneMeter').style.transform='scaleX('+Math.min(1,seconds/(c?(c.until-c.at):last?CACHE.extra:CACHE.period))+')';
}

export function createBeacons(T,scene){
 const node=new T.Group(),pose=new T.Object3D(),ink=new T.Color();
 const collected=[],pale=new T.Color(0xfff1c8);
 function collect(e,time){
  if(collected.length>=CACHE.capacity)collected.shift();
  collected.push({x:e.x,z:e.z,team:e.team,value:e.value,id:e.id,t:Math.round(time*60)});
 }
 const batch=(shape,options={})=>{
  const mesh=new T.InstancedMesh(shape,new T.MeshBasicMaterial(options),CACHE.capacity);
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  node.add(mesh);return mesh;
 };
 const crystal=batch(new T.OctahedronGeometry(1));
 const lattice=batch(new T.OctahedronGeometry(1),{wireframe:true,transparent:true,opacity:.8,depthWrite:false});
 const rim=batch(new T.RingGeometry(.86,1,40),{side:T.DoubleSide,transparent:true,opacity:.84,depthWrite:false});
 const beam=batch(new T.CylinderGeometry(.35,.68,1,16,1,true),
  {side:T.DoubleSide,transparent:true,opacity:.15,depthWrite:false,blending:T.AdditiveBlending});
 node.visible=false;scene.add(node);
 function stamp(mesh,i,x,y,z,w,h,d,rx,ry,rz){
  pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(w,h,d);pose.updateMatrix();
  mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,ink);
 }
 function render(items,time,floor,still=false,history=null){
  if(!items){collected.length=0;node.visible=false;return;}
  const tick=time*60;
  while(collected.length&&tick-collected[0].t>=30)collected.shift();
  const echoes=history||collected;
  const n=Math.min(items.length+(still?0:echoes.length),CACHE.capacity);
  node.visible=n>0;if(!node.visible)return;
  for(let i=0;i<n;i++){
   // A collected token travels up into a narrow column and dissolves.
   // Echoes share the same four draws and never displace a live token.
   const ghost=i>=items.length,c=ghost?echoes[i-items.length]:items[i];
   const gold=ghost?c.value>1:c.team<0,base=floor(c.x,c.z);
   const u=ghost?Math.max(0,Math.min(1,(tick-c.t)/30)):0,fade=Math.max(.001,1-u*u);
   const owner=gold?-1:ghost&&c.value?1-c.team:c.team;
   const phase=still?0:time*2.35+c.id*.743,spin=still?.34:time*1.6+c.id;
   const size=(gold?.395:.283)*fade,mid=base+(gold?1.05:.86)+.087*Math.sin(phase)+u*(2.1-u);
   const r=(gold?.94:.57)*(1+1.4*u)*Math.min(1,fade*3);
   ink.set(coreColor(owner));
   if(ghost)ink.lerp(pale,.6*u);
   const lean=owner===0?Math.PI/4:0;
   stamp(crystal,i,c.x,mid,c.z,size*.82,size*(owner===0?1:1.23),size*.82,0,spin+u*2.6,lean);
   const outer=size*(1.26+u*.54);
   stamp(lattice,i,c.x,mid,c.z,outer,size*(owner===0?1.28:1.54),outer,0,-spin-u*2.6,lean);
   stamp(rim,i,c.x,base+.047,c.z,r,r,r,-Math.PI*.5,0,0);
   const length=(gold?2.9:1.31)+u*.89;
   stamp(beam,i,c.x,base+length*.5,c.z,r*.57*fade,length,r*.57*fade,0,0,0);
  }
  for(const mesh of node.children){
   mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  }
 }
 return {render,collect};
}
