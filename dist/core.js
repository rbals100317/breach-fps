import {CACHE,makeCache,advanceCache,dropCore,bonusCore} from './cache.js';
import {RELAY,makeRelay,advanceRelay,relayReturn} from './relay.js';
import {BLADE_KEYS,SWING_TIME} from './blades.js';
import {UtilitySystem,provision} from './utility.js';
import {NavMesh} from './navigation.js';
import {BotDirector} from './ai.js';
import {LEVELS,groundY,BOUNDS} from './maps.js';
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const ARENA={minX:-BOUNDS.x,maxX:BOUNDS.x,minZ:-BOUNDS.z,maxZ:BOUNDS.z};
export const SITES=LEVELS.port.sites,SOLIDS=LEVELS.port.solids,DM_SPAWNS=LEVELS.port.spawns;
// Game balance and presentation data. Times are in simulation seconds.
// At 60 Hz, 5.8 rounded each cooldown up to a whole tick. Use the
// intervals players actually experienced as the baseline for a 5% increase.
const shotInterval=ticks=>ticks/(60*1.05);
export const WEAPONS={
 ar:{name:'AR-4',label:'돌격소총',damage:31,head:3.1,rate:shotInterval(7),mag:30,reserve:120,reload:2.1,spread:.007,kick:.015,price:2700,auto:true,color:'#c0aa78',finish:'황동 · 흑연',tag:'안정적인 연속 사격',audio:[1,156,2800,.42]},
 swift:{name:'SWIFT-42',label:'기관단총',damage:18,head:2.75,rate:shotInterval(4),mag:42,reserve:168,reload:1.92,spread:.013,kick:.012,price:1950,auto:true,color:'#e59356',finish:'앰버 · 슬레이트',tag:'빠른 연사와 넉넉한 탄창',audio:[1.48,229,4400,.305]},
 sniper:{name:'SPECTRE',label:'저격소총',damage:108,head:3,rate:shotInterval(69),mag:5,reserve:25,reload:2.8,spread:.002,kick:.055,price:4500,auto:false,color:'#a9bd86',finish:'포레스트 그린',tag:'고배율 단발',scope:24,audio:[.71,95,2260,.68]},
 nival:{name:'NIVAL-8',label:'반자동 저격총',damage:68,head:2.46,rate:shotInterval(26),mag:8,reserve:48,reload:2.39,spread:.003,kick:.036,price:3750,auto:false,color:'#adc6dc',finish:'빙하 위장',tag:'넓은 조준 시야와 빠른 후속 사격',scope:35,audio:[.93,123,3160,.57]},
 forge:{name:'FORGE-72',label:'경기관총',damage:29,head:2.8,rate:shotInterval(7),mag:72,reserve:216,reload:3.65,spread:.0098,kick:.019,price:3400,auto:true,color:'#cca65a',finish:'카키 · 황색 도장',tag:'장시간 연사와 긴 재장전',audio:[.82,102,2450,.54]},
 pistol:{name:'P12',label:'권총',damage:26,head:3.2,rate:shotInterval(15),mag:12,reserve:72,reload:1.35,spread:.009,kick:.017,price:0,auto:false,color:'#acc2ce',finish:'새틴 실버',tag:'기본 보조무기',side:true,audio:[1.35,196,3480,.37]},
 crown:{name:'CROWN-6',label:'리볼버',damage:61,head:2.65,rate:shotInterval(29),mag:6,reserve:36,reload:2.35,spread:.007,kick:.048,price:800,auto:false,color:'#d39c75',finish:'검푸른 강철 · 호두나무',tag:'한 발이 강한 6연발 보조무기',side:true,audio:[.86,136,3520,.61]}
};
export const PRIMARY=Object.keys(WEAPONS).filter(k=>!WEAPONS[k].side);
export const SIDEARMS=Object.keys(WEAPONS).filter(k=>WEAPONS[k].side);

export const DIFFICULTIES={easy:{reaction:.65,accuracy:.39,damage:.65,speed:3.1},normal:{reaction:.4,accuracy:.59,damage:.83,speed:3.6},hard:{reaction:.22,accuracy:.79,damage:1,speed:4.1}};
export function pointBlocked(x,z,r=.42,level=LEVELS.port){return level.solids.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r);}
export function lineBlocked(a,b,level=LEVELS.port){
 // Intersect a segment with the closed level boxes, without building
 // temporary arrays for each axis of every box on every simulation tick.
 const ax=a.x,az=a.z,ay=a.y??1.35;
 const dx=b.x-ax,dz=b.z-az,dy=(b.y??1.35)-ay;
 const flatX=Math.abs(dx)<1e-8,flatY=Math.abs(dy)<1e-8,flatZ=Math.abs(dz)<1e-8;
 const minX=Math.min(ax,b.x),maxX=Math.max(ax,b.x),minZ=Math.min(az,b.z),maxZ=Math.max(az,b.z);
 const list=level.occluders;
 for(let i=0;i<list.length;i++){
  const o=list[i],x1=o.x-o.w*.5,x2=o.x+o.w*.5;
  if(maxX<x1||minX>x2)continue;
  const z1=o.z-o.d*.5,z2=o.z+o.d*.5;
  if(maxZ<z1||minZ>z2)continue;
  const bottom=o.bottom||0;
  if(flatY&&(ay<bottom||ay>o.h))continue;
  let lo=0,hi=1;
  if(flatX){if(ax<x1||ax>x2)continue;}
  else{
   lo=Math.max(lo,((dx>0?x1:x2)-ax)/dx);
   hi=Math.min(hi,((dx>0?x2:x1)-ax)/dx);
  }
  if(flatZ){if(az<z1||az>z2)continue;}
  else{
   lo=Math.max(lo,((dz>0?z1:z2)-az)/dz);
   hi=Math.min(hi,((dz>0?z2:z1)-az)/dz);
  }
  if(lo>hi)continue;
  if(!flatY){
   lo=Math.max(lo,((dy>0?bottom:o.h)-ay)/dy);
   hi=Math.min(hi,((dy>0?o.h:bottom)-ay)/dy);
  }
  if(lo<=hi&&hi>0&&lo<1)return true;
 }
 return false;
}

export function moveActor(a,dx,dz,level=LEVELS.port){
 const r=.36;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));
 for(let n=0;n<steps;n++)for(const axis of ['x','z']){
  a[axis]+=(axis==='x'?dx:dz)/steps;
  for(const b of level.solids){const px=b.x-b.w/2-r,qx=b.x+b.w/2+r,pz=b.z-b.d/2-r,qz=b.z+b.d/2+r;if(a.x>px&&a.x<qx&&a.z>pz&&a.z<qz){a[axis]=axis==='x'?(dx>0?px:qx):(dz>0?pz:qz);}}
 }
 a.x=clamp(a.x,ARENA.minX+.4,ARENA.maxX-.4);a.z=clamp(a.z,ARENA.minZ+.4,ARENA.maxZ-.4);
}
// Keep the public 2.x constructor for older clients. Routing uses polygon portals.
export const NavGrid=NavMesh;
const names=['YOU','ECHO','NOVA','FLINT','SAGE','VIPER','GHOST','ONYX','KITE','ROOK'];
export class Match{
 constructor({mode='dm',difficulty='normal',weapon='ar',sidearm='pistol',blade='edge',map='port',rng=Math.random,spectator=false}={}){
  if(!BLADE_KEYS.includes(blade))blade='edge';
  if(!PRIMARY.includes(weapon))weapon='ar';
  if(!SIDEARMS.includes(sidearm))sidearm='pistol';
  if(!['dm','tactical','relay','cache'].includes(mode))mode='dm';
  if(!Object.hasOwn(DIFFICULTIES,difficulty))difficulty='normal';
  this.timeline=[[0,0,0]];
  this.mode=mode;this.difficulty=difficulty;this.cfg=DIFFICULTIES[difficulty];this.rng=rng;this.level=LEVELS[map]||LEVELS.port;this.nav=new NavMesh(this.level);this.bots=new BotDirector(this,{lineBlocked,moveActor,weapons:WEAPONS});this.time=0;this.events=[];this.utility=new UtilitySystem(this,lineBlocked);this.score=[0,0];this.round=0;this.attackTeam=0;this.roundSite=0;this.result=null;this.bomb=null;this.phase='live';this.phaseTime=0;this.limit=300;this.fragLimit=20;this.actors=[];
  this.relay=mode==='relay'?makeRelay(this.level):null;
  if(this.relay)this.limit=RELAY.duration;
  this.cache=mode==='cache'?makeCache(this.level,this.rng()):null;
  if(this.cache){this.limit=CACHE.duration;bonusCore(this);}
  for(let i=0;i<(mode==='dm'?8:10);i++)this.actors.push({id:i,cpu:i>0||spectator,name:i===0&&spectator?'ATLAS':names[i],team:mode==='dm'?i:(i<5?0:1),kills:0,deaths:0,assists:0,streak:0,best:0,headshots:0,damageDone:0,stationTime:0,corePoints:0,denials:0,contributors:new Map(),money:4000,primary:weapon,slot:weapon,sidearm,blade,health:100,armor:0,alive:true,x:0,y:0,z:0,vy:0,yaw:0,fireAt:0,reloadAt:0,invulnerable:0,respawnAt:0,seenFor:0,target:null,thinkAt:0,path:[],goal:null,action:0,lastSeen:-99,ammo:{},move:0});
  if(mode==='tactical')this.newRound();else this.actors.forEach(a=>this.spawn(a));
 }
 get player(){return this.actors[0];}
 emit(type,data={}){this.events.push({type,...data});}
 spawn(a){
  a.contributors.clear();a.move=0;a.crouch=0;
  provision(a);a.melee=false;a.swungAt=-10;
  let p;
  if(this.mode==='dm'){
   const options=this.level.spawns.map(s=>({...s,safety:Math.min(...this.actors.filter(b=>b!==a&&b.alive).map(b=>dist(b,s)),90)+this.rng()*3}));options.sort((a,b)=>b.safety-a.safety);p=options[0];
  }else if(this.relay)p=relayReturn(this,a);
  else if(this.cache)p=relayReturn(this,a,this.cache.stations[(this.cache.cycle-1)%3],21);
  else{const attacking=a.team===this.attackTeam,index=a.id%5;p={x:(index-2)*2.2,z:attacking?BOUNDS.spawnZ:-BOUNDS.spawnZ};}
  Object.assign(a,{x:p.x,y:groundY(this.level,p.x,p.z),z:p.z,vy:0,airborne:false,yaw:p.yaw??(a.team!==this.attackTeam?Math.PI:0),health:100,alive:true,armor:this.mode==='tactical'?a.armor:100,invulnerable:this.time+(this.mode==='tactical'?0:2),reloadAt:0,fireAt:0,lastShotSlot:null,target:null,lastSeen:-99,seenFor:0,path:[],goal:null,action:0,routeKey:null,thinkAt:this.time+this.rng()*.3});
  if(this.mode!=='tactical'){
   if(a.cpu){
    const cycle=['ar','swift','nival','forge','sniper','crown','ar'];
    const pick=cycle[(a.id+cycle.length-1+a.deaths)%cycle.length];
    a.sidearm=pick==='crown'?'crown':'pistol';a.primary=pick;
   }
   a.slot=a.primary;
  }
  a.ammo={};for(const [key,w] of Object.entries(WEAPONS))a.ammo[key]={mag:w.mag,reserve:w.reserve};
  if(a.cpu)this.bots.reset(a);
  this.emit('spawn',{actor:a.id});
 }
 newRound(){
  this.bots.resetRound();this.utility.clear();
  this.round++;this.attackTeam=this.round<=6?0:1;this.roundSite=this.rng()<.5?0:1;this.phase='buy';this.phaseTime=12;this.bomb={state:'carried',carrier:this.actors.find(a=>a.team===this.attackTeam).id,x:0,z:0,timer:40,progress:0,defuser:null};
  this.actors.forEach(a=>{
   if(!a.alive){a.primary='pistol';a.sidearm='pistol';a.slot='pistol';a.armor=0;}
   if(a.cpu){
    const cycle=['ar','swift','forge','ar','nival','ar','sniper','swift'];
    a.primary=cycle[(a.id+this.round+7)%cycle.length];
    a.sidearm=a.id%3?'pistol':'crown';a.armor=100;
   }
   a.slot=a.primary;
   this.spawn(a);
  });
  this.emit('round',{round:this.round,attackTeam:this.attackTeam});
 }
 buy(item){
  const p=this.player,w=WEAPONS[item];
  if(this.mode!=='tactical'||this.phase!=='buy'||!p.alive)return false;
  const price=item==='armor'?650:w?.price;
  if(price===undefined||p.money<price)return false;
  if(item==='armor'&&p.armor===100)return false;
  p.money-=price;
  if(item==='armor')p.armor=100;
  else{
   if(w.side){
    if(p.primary===p.sidearm)p.primary=item;
    p.sidearm=item;
   }else p.primary=item;
   p.held=null;p.melee=false;p.slot=item;p.reloadAt=0;p.ammo[item]={mag:w.mag,reserve:w.reserve};
  }
  this.emit('purchase',{item});return true;
 }
 selectWeapon(key){
  const p=this.player;
  if(!p.alive||p.cast||key!==p.primary&&key!==p.sidearm||key===p.slot&&!p.held&&!p.melee)return false;
  p.held=null;p.melee=false;
  p.slot=key;p.lastShotSlot=null;p.reloadAt=0;return true;
 }
 selectBlade(){
  const p=this.player;
  if(!p.alive||p.cast||(p.melee&&!p.held)||!['live','buy'].includes(this.phase))return false;
  p.held=null;p.melee=true;p.reloadAt=0;
  return true;
 }
 swing(pitch=0,yaw=this.player.yaw){
  const p=this.player;
  if(!p.alive||!p.melee||p.held||p.cast||p.action||this.bomb?.defuser===p.id||
    this.phase!=='live'||this.time<p.fireAt||!Number.isFinite(pitch)||!Number.isFinite(yaw))return false;
  p.swungAt=this.time;p.lastShotSlot=null;p.fireAt=this.time+SWING_TIME;p.invulnerable=0;p.lastSeen=this.time;
  this.emit('swing',{actor:p.id,weapon:p.blade});
  const eye={x:p.x,y:p.y+1.57-(p.crouch||0)*.6,z:p.z};
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  // A single forgiving crosshair query against the character volumes. Use
  // the arena's occluders and ignore model scale and decorative geometry.
  let best=null,nearest=Infinity;
  for(const a of this.actors){
   if(a===p||!a.alive||a.team===p.team)continue;
   const x=a.x-p.x,z=a.z-p.z,depth=x*dx+z*dz;
   if(depth<=0||Math.abs(x*dz-z*dx)>.38+depth*.295)continue;
   const y=clamp(eye.y+depth*Math.tan(pitch),a.y+.23,a.y+1.72-(a.crouch||0)*.6);
   const d=Math.hypot(x,z,y-eye.y);
   if(d>2.18||d>=nearest||Math.abs(Math.atan2(y-eye.y,depth)-pitch)>.36)continue;
   if(lineBlocked(eye,{x:a.x,y,z:a.z},this.level))continue;
   best=a;nearest=d;
  }
  if(best)this.damage(best,60,p,false,p.blade);
  return true;
 }
 reload(a=this.player){const w=WEAPONS[a.slot],ammo=a.ammo[a.slot];if(!a.alive||a.melee||a.held||a.cast||a.reloadAt||ammo.mag===w.mag||!ammo.reserve)return false;a.reloadAt=this.time+w.reload;this.emit('reload',{actor:a.id});return true;}
 fire(a=this.player){
  if(!a.alive||a.melee||a.held||a.cast||this.phase!=='live'||a.reloadAt||this.time+1e-9<a.fireAt)return false;
  const w=WEAPONS[a.slot],ammo=a.ammo[a.slot];
  if(!ammo.mag){this.reload(a);return false;}
  // Preserve only the fractional tick from the previous interval. Idle
  // time cannot accumulate extra shots, even after a long frame or reload.
  const carry=a.lastShotSlot===a.slot&&this.time-a.fireAt<1/60-1e-9;
  a.fireAt=(carry?a.fireAt:this.time)+w.rate;
  a.lastShotSlot=a.slot;ammo.mag--;a.invulnerable=0;a.lastSeen=this.time;
  this.emit('shot',{actor:a.id,weapon:a.slot});return true;
 }
 damage(target,amount,attacker,head=false,source=attacker.slot,origin=attacker){
  if(!target.alive||this.time<target.invulnerable||this.phase!=='live')return false;
  if(target!==attacker&&target.team===attacker.team)return false;
  const absorbed=Math.min(target.armor,amount*.38),loss=Math.min(target.health,Math.max(0,Math.round(amount-absorbed)));
  target.armor-=absorbed;target.health-=loss;
  if(target!==attacker){
   attacker.damageDone+=loss;
   if(loss>0)target.contributors.set(attacker.id,this.time);
  }
  this.emit('hit',{actor:target.id,attacker:attacker.id,head,loss,
   dx:origin.x-target.x,dz:origin.z-target.z,hp:target.health});
  if(target.health>0)return true;
  target.alive=false;target.held=target.cast=null;target.dazzle=0;target.deaths++;
  target.respawnAt=this.time+3;target.streak=0;
  const assists=[];
  if(target!==attacker){
   attacker.kills++;attacker.streak++;
   if(head)attacker.headshots++;
   attacker.best=Math.max(attacker.best,attacker.streak);
   attacker.money=clamp(attacker.money+300,0,16000);
   if(this.mode!=='dm')for(const [id,when] of target.contributors){
    if(id!==attacker.id&&this.actors[id].team===attacker.team&&this.time-when<=6){
     this.actors[id].assists++;assists.push(id);
    }
   }
  }
  this.emit('kill',{actor:target.id,attacker:attacker.id,head,weapon:source,assists});
  if(this.cache&&target!==attacker)dropCore(this,target);
  if(this.mode==='tactical'&&this.bomb.state==='carried'&&this.bomb.carrier===target.id){
   Object.assign(this.bomb,{state:'dropped',carrier:null,x:target.x,z:target.z,progress:0});
   this.emit('drop');
  }
  if(this.mode==='dm'){
   this.trackScore();
   if(attacker.kills>=this.fragLimit)this.endMatch(attacker.id);
  }
  return true;
 }
 standings(){
  if(this.mode!=='dm')return this.score;
  let rival=0;
  for(const a of this.actors)if(a.id)rival=Math.max(rival,a.kills);
  return [this.player.kills,rival];
 }
 trackScore(){
  const [blue,orange]=this.standings(),prev=this.timeline.at(-1);
  if(prev[1]!==blue||prev[2]!==orange)this.timeline.push([this.time,blue,orange]);
 }

 endMatch(winner){if(this.phase==='ended')return;this.trackScore();this.phase='ended';this.utility.clear();this.result=winner;this.emit('matchEnd',{winner});}
 endRound(team,reason){if(this.phase==='roundEnd'||this.phase==='ended')return;this.score[team]++;this.trackScore();this.phase='roundEnd';this.utility.clear();this.phaseTime=5;this.actors.forEach(a=>a.money=clamp(a.money+(a.team===team?3000:2100),0,16000));this.emit('roundEnd',{team,reason});}
 nearObjective(a,radius=2.7){
  const b=this.bomb;
  return !!b&&dist(a,b)<radius&&!lineBlocked({x:a.x,y:a.y+1,z:a.z},{x:b.x,y:groundY(this.level,b.x,b.z)+.2,z:b.z},this.level);
 }
 interact(a,active,dt){
  if(this.mode!=='tactical'||this.phase!=='live'||!a.alive)return;
  if(a.held||a.cast)active=false;
  const b=this.bomb;
  if(b.state==='dropped'&&a.team===this.attackTeam&&this.nearObjective(a,1.8)){b.state='carried';b.carrier=a.id;this.emit('pickup',{actor:a.id});}
  if(b.state==='carried'&&b.carrier===a.id){const site=this.level.sites.find(s=>dist(a,s)<4.7);if(active&&site){a.action+=dt;if(a.action>=3){Object.assign(b,{state:'planted',carrier:null,x:a.x,z:a.z,timer:40,site:site.name,progress:0});a.money+=300;a.action=0;this.emit('plant',{actor:a.id,site:site.name});}}else a.action=0;}
  else if(b.state==='planted'&&a.team!==this.attackTeam){if(active&&this.nearObjective(a)&&(b.defuser===null||b.defuser===a.id)){b.defuser=a.id;b.progress+=dt;if(b.progress>=6){b.state='defused';this.endRound(a.team,'폭탄 해체');}}else if(b.defuser===a.id){b.defuser=null;b.progress=0;}}
 }
 update(dt,{interact=false}={}){
  if(this.phase==='ended')return;this.time+=dt;
  for(const a of this.actors){if(a.reloadAt&&this.time>=a.reloadAt){const w=WEAPONS[a.slot],ammo=a.ammo[a.slot],n=Math.min(w.mag-ammo.mag,ammo.reserve);ammo.mag+=n;ammo.reserve-=n;a.reloadAt=0;}if(!a.alive&&this.mode!=='tactical'&&this.time>=a.respawnAt)this.spawn(a);}
  if(this.phase==='buy'||this.phase==='roundEnd'){this.phaseTime-=dt;if(this.phaseTime<=0){if(this.phase==='buy'){this.phase='live';this.phaseTime=105;this.emit('live');}else if(Math.max(...this.score)>=7)this.endMatch(this.score[0]>this.score[1]?0:1);else this.newRound();}return;}
  if(this.mode==='dm'){this.limit-=dt;if(this.limit<=0){this.endMatch([...this.actors].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths)[0].id);return;}}
  this.utility.tick(dt);
  if(this.phase!=='live')return;
  if(!this.player.cpu)this.interact(this.player,interact,dt);
  this.updateBots(dt);
  if(this.cache&&this.phase==='live')advanceCache(this,dt,lineBlocked);
  if(this.relay&&this.phase==='live'){
   advanceRelay(this,dt);this.trackScore();
  }
  if(this.mode==='tactical'&&this.phase==='live'){
   const b=this.bomb;this.phaseTime-=dt;
   if(b.state==='planted'){b.timer-=dt;if(b.defuser!==null&&!this.actors[b.defuser].alive){b.defuser=null;b.progress=0;}if(b.timer<=0){b.state='exploded';this.emit('explode');this.endRound(this.attackTeam,'폭탄 폭발');return;}}
   const atk=this.actors.some(a=>a.alive&&a.team===this.attackTeam),def=this.actors.some(a=>a.alive&&a.team!==this.attackTeam);
   if(!def)this.endRound(this.attackTeam,'상대 팀 전멸');else if(!atk&&b.state!=='planted')this.endRound(1-this.attackTeam,'상대 팀 전멸');else if(this.phaseTime<=0&&b.state!=='planted')this.endRound(1-this.attackTeam,'구역 방어 성공');
  }
 }
 updateBots(dt){this.bots.frame(dt);}
}
