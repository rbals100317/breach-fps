import {LEVELS,groundY} from './maps.js';
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const ARENA={minX:-28,maxX:28,minZ:-34,maxZ:34};
export const SITES=LEVELS.port.sites,SOLIDS=LEVELS.port.solids,DM_SPAWNS=LEVELS.port.spawns;
// Game balance and presentation data. Times are in simulation seconds.
export const WEAPONS={
 ar:{name:'AR-4',label:'돌격소총',damage:31,head:3.1,rate:.115,mag:30,reserve:120,reload:2.1,spread:.007,kick:.015,price:2700,auto:true,color:'#c0aa78',finish:'황동 · 흑연',tag:'안정적인 연속 사격',audio:[1,156,2800,.42]},
 smg:{name:'VECTOR-9',label:'기관단총',damage:22,head:2.8,rate:.078,mag:32,reserve:160,reload:1.65,spread:.011,kick:.010,price:1600,auto:true,color:'#89b9b1',finish:'산화 청동',tag:'가벼운 조작감',audio:[1.18,189,3800,.34]},
 swift:{name:'SWIFT-42',label:'기관단총',damage:18,head:2.75,rate:.066,mag:42,reserve:168,reload:1.92,spread:.013,kick:.012,price:1950,auto:true,color:'#e59356',finish:'앰버 · 슬레이트',tag:'빠른 연사와 넉넉한 탄창',audio:[1.48,229,4400,.305]},
 sniper:{name:'SPECTRE',label:'저격소총',damage:108,head:3,rate:1.15,mag:5,reserve:25,reload:2.8,spread:.002,kick:.055,price:4500,auto:false,color:'#a9bd86',finish:'포레스트 그린',tag:'고배율 단발',scope:24,audio:[.71,95,2260,.68]},
 nival:{name:'NIVAL-8',label:'반자동 저격총',damage:68,head:2.46,rate:.43,mag:8,reserve:48,reload:2.39,spread:.003,kick:.036,price:3750,auto:false,color:'#adc6dc',finish:'빙하 위장',tag:'넓은 조준 시야와 빠른 후속 사격',scope:35,audio:[.93,123,3160,.57]},
 forge:{name:'FORGE-72',label:'경기관총',damage:29,head:2.8,rate:.101,mag:72,reserve:216,reload:3.65,spread:.0098,kick:.019,price:3400,auto:true,color:'#cca65a',finish:'카키 · 황색 도장',tag:'장시간 연사와 긴 재장전',audio:[.82,102,2450,.54]},
 pistol:{name:'P12',label:'권총',damage:26,head:3.2,rate:.24,mag:12,reserve:72,reload:1.35,spread:.009,kick:.017,price:0,auto:false,color:'#acc2ce',finish:'새틴 실버',tag:'기본 보조무기',side:true,audio:[1.35,196,3480,.37]},
 crown:{name:'CROWN-6',label:'리볼버',damage:61,head:2.65,rate:.48,mag:6,reserve:36,reload:2.35,spread:.007,kick:.048,price:800,auto:false,color:'#d39c75',finish:'검푸른 강철 · 호두나무',tag:'한 발이 강한 6연발 보조무기',side:true,audio:[.86,136,3520,.61]}
};
export const PRIMARY=Object.keys(WEAPONS).filter(k=>!WEAPONS[k].side);
export const SIDEARMS=Object.keys(WEAPONS).filter(k=>WEAPONS[k].side);

export const DIFFICULTIES={easy:{reaction:.65,accuracy:.39,damage:.65,speed:3.1},normal:{reaction:.4,accuracy:.59,damage:.83,speed:3.6},hard:{reaction:.22,accuracy:.79,damage:1,speed:4.1}};
export function pointBlocked(x,z,r=.42,level=LEVELS.port){return level.solids.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r);}
export function lineBlocked(a,b,level=LEVELS.port){
 const dx=b.x-a.x,dz=b.z-a.z,dy=(b.y??1.35)-(a.y??1.35);
 return level.occluders.some(o=>{let lo=0,hi=1;const ay=a.y??1.35;for(const [s,v,min,max] of [[a.x,dx,o.x-o.w/2,o.x+o.w/2],[a.z,dz,o.z-o.d/2,o.z+o.d/2],[ay,dy,o.bottom||0,o.h]]){if(Math.abs(v)<1e-8){if(s<min||s>max)return false;}else{let t1=(min-s)/v,t2=(max-s)/v;if(t1>t2)[t1,t2]=[t2,t1];lo=Math.max(lo,t1);hi=Math.min(hi,t2);if(lo>hi)return false;}}return hi>0&&lo<1;});
}
export function moveActor(a,dx,dz,level=LEVELS.port){
 const r=.36;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));
 for(let n=0;n<steps;n++)for(const axis of ['x','z']){
  a[axis]+=(axis==='x'?dx:dz)/steps;
  for(const b of level.solids){const px=b.x-b.w/2-r,qx=b.x+b.w/2+r,pz=b.z-b.d/2-r,qz=b.z+b.d/2+r;if(a.x>px&&a.x<qx&&a.z>pz&&a.z<qz){a[axis]=axis==='x'?(dx>0?px:qx):(dz>0?pz:qz);}}
 }
 a.x=clamp(a.x,-27.6,27.6);a.z=clamp(a.z,-33.6,33.6);
}
// Bounded grid. Cache reverse routes to shared destinations for the CPU squads.
export class NavGrid {
 constructor(level=LEVELS.port){
  this.level=level;
  this.nodes=[]; this.pass=new Int32Array(55*67).fill(-1); this.routes=new Map();
  for(let z=-33;z<=33;z++) for(let x=-27;x<=27;x++){
   if(pointBlocked(x,z,.58,level)) continue;
   this.pass[(z+33)*55+x+27]=this.nodes.length;
   this.nodes.push({x,z,edges:[]});
  }
  for(const n of this.nodes){
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    if(!(dx||dz))continue;
    const idx=this.index(n.x+dx,n.z+dz);
    if(idx<0||dx&&dz&&(this.index(n.x+dx,n.z)<0||this.index(n.x,n.z+dz)<0)) continue;
    n.edges.push(idx);
   }
  }
 }
 index(x,z){return x< -27||x>27||z< -33||z>33?-1:this.pass[(z+33)*55+x+27];}
 nearest(p){
  const exact=this.index(Math.round(p.x),Math.round(p.z));
  if(exact>=0)return exact;
  let best=-1,d=Infinity;
  for(let i=0;i<this.nodes.length;i++){
    const n=this.nodes[i],t=(n.x-p.x)**2+(n.z-p.z)**2;
    if(t<d){best=i;d=t;}
  }
  return best;
 }
 field(goal){
  if(this.routes.has(goal))return this.routes.get(goal);
  const next=new Int32Array(this.nodes.length).fill(-1);
  const queue=[goal];next[goal]=goal;
  for(let i=0;i<queue.length;i++){
   for(const j of this.nodes[queue[i]].edges)if(next[j]<0){next[j]=queue[i];queue.push(j);}
  }
  if(this.routes.size>=36)this.routes.delete(this.routes.keys().next().value);
  this.routes.set(goal,next);
  return next;
 }
 path(a,b){
  const start=this.nearest(a),goal=this.nearest(b),next=this.field(goal);
  if(next[start]<0)return [];
  const out=[];
  let n=start;
  do{
   n=next[n];
   const {x,z}=this.nodes[n];
   out.push({x,z});
  }while(n!==goal);
  if(!pointBlocked(b.x,b.z,.4,this.level)&&dist(out.at(-1),b)>.15)
   out.push({x:b.x,z:b.z});
  return out;
 }
}
const names=['YOU','ECHO','NOVA','FLINT','SAGE','VIPER','GHOST','ONYX','KITE','ROOK'];
export class Match{
 constructor({mode='dm',difficulty='normal',weapon='ar',sidearm='pistol',map='port',rng=Math.random}={}){
  if(!PRIMARY.includes(weapon))weapon='ar';
  if(!SIDEARMS.includes(sidearm))sidearm='pistol';
  this.mode=mode;this.difficulty=difficulty;this.cfg=DIFFICULTIES[difficulty];this.rng=rng;this.level=LEVELS[map]||LEVELS.port;this.nav=new NavGrid(this.level);this.time=0;this.events=[];this.score=[0,0];this.round=0;this.attackTeam=0;this.roundSite=0;this.result=null;this.bomb=null;this.phase='live';this.phaseTime=0;this.limit=300;this.fragLimit=20;this.actors=[];
  for(let i=0;i<(mode==='dm'?8:10);i++)this.actors.push({id:i,name:names[i],team:mode==='dm'?i:(i<5?0:1),kills:0,deaths:0,money:4000,primary:weapon,slot:weapon,sidearm,health:100,armor:0,alive:true,x:0,y:0,z:0,vy:0,yaw:0,fireAt:0,reloadAt:0,invulnerable:0,respawnAt:0,seenFor:0,target:null,thinkAt:0,path:[],goal:null,action:0,lastSeen:-99,ammo:{},move:0});
  if(mode==='tactical')this.newRound();else this.actors.forEach(a=>this.spawn(a));
 }
 get player(){return this.actors[0];}
 emit(type,data={}){this.events.push({type,...data});}
 spawn(a){
  let p;
  if(this.mode==='dm'){
   const options=this.level.spawns.map(s=>({...s,safety:Math.min(...this.actors.filter(b=>b!==a&&b.alive).map(b=>dist(b,s)),90)+this.rng()*3}));options.sort((a,b)=>b.safety-a.safety);p=options[0];
  }else{const attacking=a.team===this.attackTeam,index=a.id%5;p={x:(index-2)*2.2,z:attacking?29:-29};}
  Object.assign(a,{x:p.x,y:groundY(this.level,p.x,p.z),z:p.z,vy:0,airborne:false,yaw:p.yaw??(a.team!==this.attackTeam?Math.PI:0),health:100,alive:true,armor:this.mode==='dm'?100:a.armor,invulnerable:this.time+(this.mode==='dm'?2:0),reloadAt:0,fireAt:0,target:null,lastSeen:-99,seenFor:0,path:[],goal:null,action:0,routed:false,routeKey:null,thinkAt:this.time+this.rng()*.3});
  if(this.mode==='dm'){
   if(a.id){
    const cycle=['ar','swift','nival','smg','forge','sniper','crown','ar'];
    const pick=cycle[(a.id-1+a.deaths)%cycle.length];
    a.sidearm=pick==='crown'?'crown':'pistol';a.primary=pick;
   }
   a.slot=a.primary;
  }
  a.ammo={};for(const [key,w] of Object.entries(WEAPONS))a.ammo[key]={mag:w.mag,reserve:w.reserve};
  this.emit('spawn',{actor:a.id});
 }
 newRound(){
  this.round++;this.attackTeam=this.round<=6?0:1;this.roundSite=this.rng()<.5?0:1;this.phase='buy';this.phaseTime=12;this.bomb={state:'carried',carrier:this.actors.find(a=>a.team===this.attackTeam).id,x:0,z:0,timer:40,progress:0,defuser:null};
  this.actors.forEach(a=>{
   if(!a.alive){a.primary='pistol';a.sidearm='pistol';a.slot='pistol';a.armor=0;}
   if(a.id){
    a.primary=['ar','smg','swift','forge','ar','nival','ar','sniper','smg'][(a.id+this.round-2)%9];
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
   p.slot=item;p.reloadAt=0;p.ammo[item]={mag:w.mag,reserve:w.reserve};
  }
  this.emit('purchase',{item});return true;
 }
 selectWeapon(key){
  const p=this.player;
  if(!p.alive||key!==p.primary&&key!==p.sidearm||key===p.slot)return false;
  p.slot=key;p.reloadAt=0;return true;
 }
 reload(a=this.player){const w=WEAPONS[a.slot],ammo=a.ammo[a.slot];if(!a.alive||a.reloadAt||ammo.mag===w.mag||!ammo.reserve)return false;a.reloadAt=this.time+w.reload;this.emit('reload',{actor:a.id});return true;}
 fire(a=this.player){if(!a.alive||this.phase!=='live'||a.reloadAt||this.time<a.fireAt)return false;const w=WEAPONS[a.slot],ammo=a.ammo[a.slot];if(!ammo.mag){this.reload(a);return false;}ammo.mag--;a.fireAt=this.time+w.rate;a.invulnerable=0;a.lastSeen=this.time;this.emit('shot',{actor:a.id,weapon:a.slot});return true;}
 damage(target,amount,attacker,head=false){if(!target.alive||this.time<target.invulnerable||this.phase!=='live')return false;if(this.mode==='tactical'&&target.team===attacker.team)return false;const absorbed=Math.min(target.armor,amount*.38);target.armor-=absorbed;target.health=Math.max(0,target.health-(amount-absorbed));this.emit('hit',{actor:target.id,attacker:attacker.id,head});if(target.health<=0){target.alive=false;target.deaths++;target.respawnAt=this.time+3;attacker.kills++;attacker.money=clamp(attacker.money+300,0,16000);this.emit('kill',{actor:target.id,attacker:attacker.id,head,weapon:attacker.slot});if(this.mode==='tactical'&&this.bomb.state==='carried'&&this.bomb.carrier===target.id){Object.assign(this.bomb,{state:'dropped',carrier:null,x:target.x,z:target.z,progress:0});this.emit('drop');}if(this.mode==='dm'&&attacker.kills>=this.fragLimit)this.endMatch(attacker.id);}return true;}
 endMatch(winner){this.phase='ended';this.result=winner;this.emit('matchEnd',{winner});}
 endRound(team,reason){if(this.phase==='roundEnd'||this.phase==='ended')return;this.score[team]++;this.phase='roundEnd';this.phaseTime=5;this.actors.forEach(a=>a.money=clamp(a.money+(a.team===team?3000:2100),0,16000));this.emit('roundEnd',{team,reason});}
 nearObjective(a,radius=2.7){
  const b=this.bomb;
  return !!b&&dist(a,b)<radius&&!lineBlocked({x:a.x,y:a.y+1,z:a.z},{x:b.x,y:groundY(this.level,b.x,b.z)+.2,z:b.z},this.level);
 }
 interact(a,active,dt){
  if(this.mode!=='tactical'||this.phase!=='live'||!a.alive)return;
  const b=this.bomb;
  if(b.state==='dropped'&&a.team===this.attackTeam&&this.nearObjective(a,1.8)){b.state='carried';b.carrier=a.id;this.emit('pickup',{actor:a.id});}
  if(b.state==='carried'&&b.carrier===a.id){const site=this.level.sites.find(s=>dist(a,s)<4.7);if(active&&site){a.action+=dt;if(a.action>=3){Object.assign(b,{state:'planted',carrier:null,x:a.x,z:a.z,timer:40,site:site.name,progress:0});a.money+=300;a.action=0;this.emit('plant',{actor:a.id,site:site.name});}}else a.action=0;}
  else if(b.state==='planted'&&a.team!==this.attackTeam){if(active&&this.nearObjective(a)&&(b.defuser===null||b.defuser===a.id)){b.defuser=a.id;b.progress+=dt;if(b.progress>=6){b.state='defused';this.endRound(a.team,'폭탄 해체');}}else if(b.defuser===a.id){b.defuser=null;b.progress=0;}}
 }
 update(dt,{interact=false}={}){
  if(this.phase==='ended')return;this.time+=dt;
  for(const a of this.actors){if(a.reloadAt&&this.time>=a.reloadAt){const w=WEAPONS[a.slot],ammo=a.ammo[a.slot],n=Math.min(w.mag-ammo.mag,ammo.reserve);ammo.mag+=n;ammo.reserve-=n;a.reloadAt=0;}if(!a.alive&&this.mode==='dm'&&this.time>=a.respawnAt)this.spawn(a);}
  if(this.phase==='buy'||this.phase==='roundEnd'){this.phaseTime-=dt;if(this.phaseTime<=0){if(this.phase==='buy'){this.phase='live';this.phaseTime=105;this.emit('live');}else if(Math.max(...this.score)>=7)this.endMatch(this.score[0]>this.score[1]?0:1);else this.newRound();}return;}
  if(this.mode==='dm'){this.limit-=dt;if(this.limit<=0){this.endMatch([...this.actors].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths)[0].id);return;}}
  this.interact(this.player,interact,dt);
  this.updateBots(dt);
  if(this.mode==='tactical'&&this.phase==='live'){
   const b=this.bomb;this.phaseTime-=dt;
   if(b.state==='planted'){b.timer-=dt;if(b.defuser!==null&&!this.actors[b.defuser].alive){b.defuser=null;b.progress=0;}if(b.timer<=0){b.state='exploded';this.emit('explode');this.endRound(this.attackTeam,'폭탄 폭발');return;}}
   const atk=this.actors.some(a=>a.alive&&a.team===this.attackTeam),def=this.actors.some(a=>a.alive&&a.team!==this.attackTeam);
   if(!def)this.endRound(this.attackTeam,'상대 팀 전멸');else if(!atk&&b.state!=='planted')this.endRound(1-this.attackTeam,'상대 팀 전멸');else if(this.phaseTime<=0&&b.state!=='planted')this.endRound(1-this.attackTeam,'구역 방어 성공');
  }
 }
 updateBots(dt){for(const a of this.actors){if(a.id===0||!a.alive||this.phase!=='live')continue;
  if(this.time>=a.thinkAt){a.thinkAt=this.time+.16+this.rng()*.08;const enemies=this.actors.filter(b=>b.alive&&b.id!==a.id&&(this.mode==='dm'||b.team!==a.team));const visible=enemies.filter(b=>dist(a,b)<48&&!lineBlocked({x:a.x,z:a.z,y:a.y+1.45},{x:b.x,z:b.z,y:(b.y||0)+1.2-(b.crouch||0)*.55},this.level)).sort((b,c)=>dist(a,b)-dist(a,c));const target=visible[0]||null;if(a.target!==target?.id){a.seenFor=0;a.target=target?.id??null;}
   const carrier=this.bomb?.carrier===a.id;
   const rejoin=this.bomb?.state==='planted'&&a.team!==this.attackTeam;
   const recover=this.bomb?.state==='dropped'&&a.team===this.attackTeam;
   a.priority=carrier||rejoin||recover;
   if(target&&!a.priority){a.goal={x:target.x,z:target.z};}
   else if(this.mode==='tactical'){
    const b=this.bomb,attacking=a.team===this.attackTeam;
    if(b.state==='planted')a.goal={x:b.x+(attacking?(a.id%2?4:-4):0),z:b.z+(attacking?5:0)};
    else if(b.state==='dropped'&&attacking)a.goal={x:b.x,z:b.z};
    else if(attacking){const s=this.level.sites[this.roundSite];const lane=Math.sign(s.x);
     if(a.z>20&&!a.routed&&a.id%5!==2){
       const entry=lane*(a.id%2?23:17);
       a.goal={x:entry,z:26};
       if(dist(a,a.goal)<2)a.routed=true;
     }else a.goal={x:s.x+(a.id%3-1)*1.5,z:s.z+(carrier?0:2)};
    }
    else {const site=this.level.sites[a.id%2];a.goal={x:site.x+(a.id%3-1)*2,z:site.z+(this.phaseTime<55?8:3)};}
   }else if(!a.goal||dist(a,a.goal)<2||this.time>(a.wanderUntil||0)){a.goal={...this.level.spawns[Math.floor(this.rng()*this.level.spawns.length)]};a.wanderUntil=this.time+8;}
   if(a.goal&&(!target||a.priority)){
    const key=a.goal.x+','+a.goal.z;
    if(key!==a.routeKey||this.time>(a.repathAt||0)){
     a.path=this.nav.path(a,a.goal);a.routeKey=key;a.repathAt=this.time+2;
    }
   }
  }
  const target=a.target!==null?this.actors[a.target]:null;let moving=false;
  const engaged=target?.alive&&!lineBlocked({x:a.x,y:a.y+1.45,z:a.z},{x:target.x,z:target.z,y:(target.y||0)+1.2-(target.crouch||0)*.55},this.level);
  const acting=a.action>0||this.bomb?.defuser===a.id;
  if(engaged&&!acting){
   a.seenFor+=dt;const d=dist(a,target);a.yaw=Math.atan2(-(target.x-a.x),-(target.z-a.z));
   if(a.seenFor>this.cfg.reaction){if(this.fire(a)){const chance=this.cfg.accuracy*clamp(1.2-d/100,.55,1)*(target.move>3?.8:1);if(this.rng()<chance){const head=this.rng()<.11;this.damage(target,WEAPONS[a.slot].damage*this.cfg.damage*(head?2:1),a,head);}}}
   if(!a.priority){a.routeKey=null;
   if(d>9){const angle=Math.atan2(target.z-a.z,target.x-a.x)+Math.sin(this.time*1.8+a.id)*.6;moveActor(a,Math.cos(angle)*this.cfg.speed*.4*dt,Math.sin(angle)*this.cfg.speed*.4*dt,this.level);moving=true;}
   else{const sign=Math.sin(this.time*1.2+a.id)>0?1:-1;moveActor(a,Math.cos(a.yaw)*sign*dt*.9,-Math.sin(a.yaw)*sign*dt*.9,this.level);moving=true;}}
  }else a.seenFor=0;
  if((!engaged||a.priority)&&!acting){
   while(a.path.length&&dist(a,a.path[0])<.24)a.path.shift();
   const p=a.path[0];if(p){const d=dist(a,p);if(d>.1){const speed=this.cfg.speed*dt;const dx=(p.x-a.x)/d*Math.min(d,speed),dz=(p.z-a.z)/d*Math.min(d,speed);moveActor(a,dx,dz,this.level);if(!engaged)a.yaw=Math.atan2(-dx,-dz);moving=true;}}
  }
  a.y=groundY(this.level,a.x,a.z);
  a.move=moving?this.cfg.speed:0;
  if(!a.ammo[a.slot].mag&&!a.ammo[a.slot].reserve&&a.slot!==a.sidearm){
   a.slot=a.sidearm;a.reloadAt=0;
  }
  if(!a.ammo[a.slot].mag)this.reload(a);
  if(this.mode==='tactical'){
   const b=this.bomb;const act=(b.state==='carried'&&b.carrier===a.id&&this.level.sites.some(s=>dist(a,s)<4.7))||(b.state==='planted'&&a.team!==this.attackTeam&&this.nearObjective(a));
   // Commit to the objective even while enemies are nearby; other teammates cover.
   this.interact(a,act,dt);
  }
 }}
}
