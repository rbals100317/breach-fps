import {locationName} from './maps.js';

// Each station is a completely open disc on the floor. The same definition
// drives scoring, actor goals, the hologram, the radar and the CPU viewer.
const stationLayout={
 orbit:[[0,9],[-23,3],[23,-3]],
 alpine:[[-5.5,8],[-22,-1],[22,-2]],
 solara:[[-1,-4.5],[-23,-2],[22,5]],
 port:[[2,3.5],[-22.5,-9.5],[22.5,-6.5]],
 akari:[[0,8.5],[-23,0],[23,-2.5]]
};
export const RELAY={radius:4,period:45,goal:100,duration:300,extra:30};
export function makeRelay(level){
 const stations=stationLayout[level.id].map(([x,z],id)=>({
  x,z,id,label:'0'+(id+1),name:locationName(level,{x,z}).split('/').at(-1).trim()
 }));
 return {stations,serial:0,point:stations[0],next:stations[1],seconds:RELAY.period,
  counts:[0,0],owner:-1,contested:false,credit:[0,0],overtime:false};
}
export function onStation(point,actor){
 return actor.alive&&(actor.x-point.x)**2+(actor.z-point.z)**2<=RELAY.radius**2;
}
function moveStation(m){
 const r=m.relay;
 r.serial++;r.point=r.next;r.next=r.stations[(r.serial+1)%r.stations.length];
 r.seconds=RELAY.period;
 r.counts.fill(0);r.owner=-1;r.contested=false;
 m.emit('station',{id:r.point.id});
}
export function advanceRelay(m,dt){
 const r=m.relay;
 // Resolve exact second boundaries even if a test crosses several ticks.
 while(dt>1e-9&&m.phase==='live'){
  const step=Math.min(dt,r.seconds,m.limit);
  r.counts.fill(0);
  for(const a of m.actors){
   if(!onStation(r.point,a)||m.time<a.invulnerable)continue;
   r.counts[a.team]++;a.stationTime+=step;
  }
  r.contested=r.counts[0]>0&&r.counts[1]>0;
  const owner=r.contested?-1:r.counts[0]?0:r.counts[1]?1:-1;
  if(r.owner!==owner)m.emit('control',{owner});
  r.owner=owner;
  if(owner!==-1){
   r.credit[owner]+=step;
   const points=Math.floor(r.credit[owner]+1e-8);
   if(points){
    r.credit[owner]=Math.max(0,r.credit[owner]-points);
    m.score[owner]=Math.min(RELAY.goal,m.score[owner]+points);
    if(m.score[owner]>=RELAY.goal||r.overtime){m.endMatch(owner);return;}
   }
  }
  dt-=step;m.limit=Math.max(0,m.limit-step);r.seconds=Math.max(0,r.seconds-step);
  if(m.limit<=1e-8){
   if(m.score[0]!==m.score[1]){m.endMatch(m.score[0]>m.score[1]?0:1);return;}
   if(r.overtime){m.endMatch(-1);return;}
   r.overtime=true;m.limit=r.seconds=RELAY.extra;r.credit.fill(0);
   m.emit('overtime');return;
  }
  if(r.seconds<1e-8)moveStation(m);
 }
}

// Prefer a spread of safe return slots in the team's half. Arenas already
// validate every spawn against their walkable mesh.
export function relayReturn(m,a,goal=m.relay.point,minDepth=13){
 const side=(a.team?-1:1)*(m.cache?.home??1);
 let best=-Infinity,pick;
 for(const p of m.level.spawns){
  if(p.z*side<minDepth)continue;
  let gap=99,party=99;
  for(const b of m.actors)if(b.alive&&b!==a&&b.lifeId){
   const d=Math.hypot(p.x-b.x,p.z-b.z);
   if(b.team===a.team)party=Math.min(party,d);else gap=Math.min(gap,d);
  }
  const score=Math.min(17,gap)*2.8+Math.min(6,party)-Math.hypot(goal.x-p.x,goal.z-p.z)*.73+
   m.rng()*4-(Math.min(gap,party)<1.6?150:0);
  if(score>best){best=score;pick=p;}
 }
 return {...pick,yaw:Math.atan2(pick.x-goal.x,pick.z-goal.z)};
}

