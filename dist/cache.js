import {groundY} from './maps.js';

// Open plazas chosen from navigation distances to both return pools.
// The closest legal routes differ by under 1 unit at all 15 locations.
export const cacheSpots={
 alpine:[[0,2],[-21,1],[14,-1]],
 akari:[[3,0],[-25,2],[24,-1]],
 solara:[[5,1],[-24,-2],[20,0]],
 orbit:[[-5,0],[-21,-1],[21,1]],
 port:[[0,0],[-20,2],[21,1]]
};
// Team colour identifies the team that dropped the core. -1 is public.
export const CACHE=Object.freeze({goal:25,duration:300,extra:30,period:34,life:18,bonusLife:26,radius:1.46,capacity:64});
export function makeCache(level,draw=.5){
 // Team identity and score colours stay fixed. Randomize only the starting
 // half, then keep each team on its assigned half for all returns.
 return {home:draw<.5?-1:1,stations:cacheSpots[level.id].map(([x,z])=>({x,z})),items:[],serial:0,cycle:0,next:0,overtime:false};
}
export function coreColor(team){return team<0?'#ffd06a':team?'#ff9467':'#68e8f3';}
function placeCore(m,point,team){
 const state=m.cache;
 if(state.items.length===CACHE.capacity){
  const i=state.items.findIndex(c=>c.team>=0);
  if(i<0)return;
  const [old]=state.items.splice(i,1);m.emit('expire',{id:old.id});
 }
 const core={x:point.x,z:point.z,team,id:++state.serial,at:m.time,
  until:m.time+(team<0?CACHE.bonusLife:CACHE.life)};
 state.items.push(core);m.emit('core',{...core});return core;
}
export function dropCore(m,victim){return placeCore(m,victim,victim.team);}
export function bonusCore(m){
 const state=m.cache,point=state.stations[state.cycle%state.stations.length];
 state.cycle++;state.next=m.time+CACHE.period;
 return placeCore(m,point,-1);
}
export function advanceCache(m,dt,blocked){
 const state=m.cache;
 if(!state||m.phase!=='live')return;
 const items=state.items;
 // Resolve the closest eligible player once. Two equally close opponents
 // contest the item until one moves. Walls and closed corners block pickup.
 for(let i=0;i<items.length;){
  const c=items[i];
  if(m.time>=c.until){items.splice(i,1);m.emit('expire',{id:c.id});continue;}
  let actor=null,near=CACHE.radius**2,tied=false;
  const h=groundY(m.level,c.x,c.z);
  for(const p of m.actors){
   if(!p.alive||m.time<p.invulnerable||Math.abs(p.y-h)>1.35)continue;
   const d=(p.x-c.x)**2+(p.z-c.z)**2;
   if(d>near+1e-8||blocked({x:p.x,y:p.y+.63,z:p.z},{x:c.x,y:h+.63,z:c.z},m.level))continue;
   if(actor&&Math.abs(d-near)<=1e-8){
    if(actor.team!==p.team)tied=true;
    continue;
   }
   actor=p;near=d;tied=false;
  }
  if(!actor||tied){i++;continue;}
  items.splice(i,1);
  const team=actor.team;
  const value=c.team===team?0:Math.min(CACHE.goal-m.score[team],c.team<0?3:1);
  if(value){
   m.score[team]+=value;actor.corePoints+=value;m.trackScore();
  }else actor.denials++;
  m.emit(value?'bank':'deny',{actor:actor.id,id:c.id,x:c.x,z:c.z,team,value});
  if(value&&(m.score[team]===CACHE.goal||state.overtime)){m.endMatch(team);return;}
 }
 m.limit=Math.max(0,m.limit-dt);
 if(m.limit<=1e-8){
  if(m.score[0]!==m.score[1]){m.endMatch(Number(m.score[1]>m.score[0]));return;}
  if(state.overtime){m.endMatch(-1);return;}
  state.overtime=true;m.limit=CACHE.extra;m.emit('overtime');
  if(!items.some(c=>c.team<0))bonusCore(m);
 }else if(!state.overtime&&m.time+1e-8>=state.next)bonusCore(m);
}

// Choose a public objective using distance, remaining time and duplicate
// assignments. Each CPU keeps its current destination unless a better one
// appears. A stationary core never requires a new path every frame.
export function cacheGoal({m,bot,board}){
 let best=Infinity,answer;
 for(const c of m.cache.items){
  const d=Math.hypot(c.x-bot.x,c.z-bot.z),ttl=c.until-m.time;
  if(ttl*m.cfg.speed+1.5<d)continue;
  const key='core/'+c.id;
  let cost=d+(c.team===bot.team?3:c.team<0?-6:0)-(bot.routeKey===key?3.5:0);
  for(const [id,point] of board.destinations){
   if(id!==bot.id&&Math.hypot(point.x-c.x,point.z-c.z)<.8)cost+=c.team<0?7:13;
  }
  if(cost<best){best=cost;answer={key,point:c,locked:true};}
 }
 return answer;
}
