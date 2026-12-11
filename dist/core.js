export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const ARENA={minX:-28,maxX:28,minZ:-34,maxZ:34};
export const SITES=[{x:-20,z:-16,name:'A'},{x:20,z:-16,name:'B'}];
// Every solid is shared by navigation, movement, visibility and rendering.
export const SOLIDS=[
 {x:-29,z:0,w:2,d:70,h:5,type:'wall'},{x:29,z:0,w:2,d:70,h:5,type:'wall'},
 {x:0,z:-35,w:60,d:2,h:5,type:'wall'},{x:0,z:35,w:60,d:2,h:5,type:'wall'},
 {x:-12,z:-2,w:10,d:18,h:6.2,type:'building'},
 {x:12,z:2,w:10,d:18,h:6.2,type:'building'},
 {x:-20,z:9,w:4,d:8,h:2.6,type:'container',color:0x406e7b},
 {x:20,z:12,w:4,d:8,h:2.6,type:'container',color:0x9b6546},
 {x:-20,z:-20,w:5,d:3,h:2.5,type:'container',color:0xc38b50},
 {x:20,z:-20,w:5,d:3,h:2.5,type:'container',color:0x4f7c82},
 {x:0,z:-11,w:3.5,d:4,h:2.2,type:'crate'},
 {x:0,z:11,w:3.5,d:4,h:2.2,type:'crate'},
 {x:-10,z:22,w:5,d:3,h:1.7,type:'crate'},
 {x:10,z:24,w:5,d:3,h:1.7,type:'crate'},
 {x:-9,z:-25,w:4,d:3,h:1.7,type:'crate'},
 {x:9,z:-26,w:4,d:3,h:1.7,type:'crate'},
 {x:-25,z:-3,w:2,d:3,h:1.3,type:'crate'},
 {x:25,z:0,w:2,d:3,h:1.3,type:'crate'}
];
export const DM_SPAWNS=[{x:-23,z:28},{x:23,z:28},{x:0,z:28},{x:-23,z:-28},{x:23,z:-28},{x:0,z:-28},{x:-22,z:1},{x:22,z:-8},{x:0,z:0}];
export const WEAPONS={
 ar:{name:'AR-4',label:'돌격소총',damage:31,head:3.1,rate:.115,mag:30,reserve:120,reload:2.1,spread:.007,kick:.015,price:2700,auto:true,color:'#78d5d1'},
 smg:{name:'VECTOR-9',label:'기관단총',damage:22,head:2.8,rate:.078,mag:32,reserve:160,reload:1.65,spread:.011,kick:.010,price:1600,auto:true,color:'#8cbcee'},
 sniper:{name:'SPECTRE',label:'저격소총',damage:108,head:3,rate:1.15,mag:5,reserve:25,reload:2.8,spread:.002,kick:.055,price:4500,auto:false,color:'#e9b374'},
 pistol:{name:'P12',label:'권총',damage:26,head:3.2,rate:.24,mag:12,reserve:72,reload:1.35,spread:.009,kick:.017,price:0,auto:false,color:'#b8c2cb'}
};
export const DIFFICULTIES={easy:{reaction:.65,accuracy:.39,damage:.65,speed:3.1},normal:{reaction:.4,accuracy:.59,damage:.83,speed:3.6},hard:{reaction:.22,accuracy:.79,damage:1,speed:4.1}};
export function pointBlocked(x,z,r=.42){return SOLIDS.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r);}
export function lineBlocked(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,dy=(b.y??1.35)-(a.y??1.35);
 return SOLIDS.some(o=>{let lo=0,hi=1;const ay=a.y??1.35;for(const [s,v,min,max] of [[a.x,dx,o.x-o.w/2,o.x+o.w/2],[a.z,dz,o.z-o.d/2,o.z+o.d/2],[ay,dy,0,o.h]]){if(Math.abs(v)<1e-8){if(s<min||s>max)return false;}else{let t1=(min-s)/v,t2=(max-s)/v;if(t1>t2)[t1,t2]=[t2,t1];lo=Math.max(lo,t1);hi=Math.min(hi,t2);if(lo>hi)return false;}}return hi>0&&lo<1;});
}
export function moveActor(a,dx,dz){
 const r=.36,feet=a.y||0;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));
 for(let n=0;n<steps;n++)for(const axis of ['x','z']){
  a[axis]+=(axis==='x'?dx:dz)/steps;
  for(const b of SOLIDS){if(feet>=b.h-.02)continue;const px=b.x-b.w/2-r,qx=b.x+b.w/2+r,pz=b.z-b.d/2-r,qz=b.z+b.d/2+r;if(a.x>px&&a.x<qx&&a.z>pz&&a.z<qz){a[axis]=axis==='x'?(dx>0?px:qx):(dz>0?pz:qz);}}
 }
 a.x=clamp(a.x,-27.6,27.6);a.z=clamp(a.z,-33.6,33.6);
}
export class NavGrid{
 constructor(){this.step=2;this.w=27;this.h=33;this.nodes=[];for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++)this.nodes.push({x:-26+i*2,z:-32+j*2,ok:!pointBlocked(-26+i*2,-32+j*2,.65)});}
 nearest(p){let best=-1,d=Infinity;this.nodes.forEach((n,i)=>{const t=(n.x-p.x)**2+(n.z-p.z)**2;if(n.ok&&t<d){best=i;d=t;}});return best;}
 path(a,b){const start=this.nearest(a),goal=this.nearest(b);if(start<0||goal<0)return[];if(start===goal)return[{x:this.nodes[goal].x,z:this.nodes[goal].z}];const g=new Float32Array(this.nodes.length).fill(Infinity),prev=new Int32Array(this.nodes.length).fill(-1),open=new Set([start]);g[start]=0;let limit=0;while(open.size&&limit++<1100){let cur=-1,best=Infinity;for(const i of open){const score=g[i]+dist(this.nodes[i],this.nodes[goal]);if(score<best){cur=i;best=score;}}if(cur===goal){const out=[];for(let c=goal;c!==start;c=prev[c])out.unshift({x:this.nodes[c].x,z:this.nodes[c].z});return out;}open.delete(cur);const x=cur%this.w,z=Math.floor(cur/this.w);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const xx=x+dx,zz=z+dz;if(xx<0||xx>=this.w||zz<0||zz>=this.h)continue;const ni=zz*this.w+xx;if(!this.nodes[ni].ok)continue;if(dx&&dz&&(!this.nodes[z*this.w+xx].ok||!this.nodes[zz*this.w+x].ok))continue;const cost=g[cur]+Math.hypot(dx,dz)*2;if(cost<g[ni]){g[ni]=cost;prev[ni]=cur;open.add(ni);}}}return[];}
}
const names=['YOU','ECHO','NOVA','FLINT','SAGE','VIPER','GHOST','ONYX','KITE','ROOK'];
export class Match{
 constructor({mode='dm',difficulty='normal',weapon='ar',rng=Math.random}={}){
  this.mode=mode;this.difficulty=difficulty;this.cfg=DIFFICULTIES[difficulty];this.rng=rng;this.nav=new NavGrid();this.time=0;this.events=[];this.score=[0,0];this.round=0;this.attackTeam=0;this.roundSite=0;this.result=null;this.bomb=null;this.phase='live';this.phaseTime=0;this.limit=300;this.fragLimit=20;this.actors=[];
  for(let i=0;i<(mode==='dm'?8:10);i++)this.actors.push({id:i,name:names[i],team:mode==='dm'?i:(i<5?0:1),kills:0,deaths:0,money:4000,primary:weapon,slot:weapon,health:100,armor:0,alive:true,x:0,y:0,z:0,vy:0,yaw:0,fireAt:0,reloadAt:0,invulnerable:0,respawnAt:0,seenFor:0,target:null,thinkAt:0,path:[],goal:null,action:0,lastSeen:-99,ammo:{},move:0});
  if(mode==='tactical')this.newRound();else this.actors.forEach(a=>this.spawn(a));
 }
 get player(){return this.actors[0];}
 emit(type,data={}){this.events.push({type,...data});}
 spawn(a){
  let p;
  if(this.mode==='dm'){
   const options=DM_SPAWNS.map(s=>({...s,safety:Math.min(...this.actors.filter(b=>b!==a&&b.alive).map(b=>dist(b,s)),90)+this.rng()*3}));options.sort((a,b)=>b.safety-a.safety);p=options[0];
  }else{const attacking=a.team===this.attackTeam,index=a.id%5;p={x:(index-2)*2.2,z:attacking?29:-29};}
  Object.assign(a,{x:p.x,y:0,z:p.z,vy:0,yaw:this.mode==='tactical'&&a.team!==this.attackTeam?Math.PI:0,health:100,alive:true,armor:this.mode==='dm'?100:a.armor,invulnerable:this.time+(this.mode==='dm'?2:0),reloadAt:0,fireAt:0,target:null,seenFor:0,path:[],goal:null,action:0,thinkAt:this.time+this.rng()*.3});
  if(this.mode==='dm'){a.primary=this.player?.primary||'ar';a.slot=a.primary;}
  a.ammo={};for(const [key,w] of Object.entries(WEAPONS))a.ammo[key]={mag:w.mag,reserve:w.reserve};
  this.emit('spawn',{actor:a.id});
 }
 newRound(){
  this.round++;this.attackTeam=this.round<=6?0:1;this.roundSite=this.rng()<.5?0:1;this.phase='buy';this.phaseTime=12;this.bomb={state:'carried',carrier:this.actors.find(a=>a.team===this.attackTeam).id,x:0,z:0,timer:40,progress:0,defuser:null};
  this.actors.forEach(a=>{if(!a.alive){a.primary='pistol';a.slot='pistol';a.armor=0;}if(a.id){a.primary='ar';a.slot='ar';a.armor=100;}this.spawn(a);});
  this.emit('round',{round:this.round,attackTeam:this.attackTeam});
 }
 buy(item){const p=this.player;if(this.mode!=='tactical'||this.phase!=='buy'||!p.alive)return false;const price=item==='armor'?650:WEAPONS[item]?.price;if(price===undefined||p.money<price)return false;if(item==='armor'&&p.armor===100)return false;p.money-=price;if(item==='armor')p.armor=100;else{p.primary=item;p.slot=item;p.reloadAt=0;p.ammo[item]={mag:WEAPONS[item].mag,reserve:WEAPONS[item].reserve};}this.emit('purchase',{item});return true;}
 selectWeapon(key){const p=this.player;if(key!==p.primary&&key!=='pistol')return;p.slot=key;p.reloadAt=0;}
 reload(a=this.player){const w=WEAPONS[a.slot],ammo=a.ammo[a.slot];if(!a.alive||a.reloadAt||ammo.mag===w.mag||!ammo.reserve)return false;a.reloadAt=this.time+w.reload;this.emit('reload',{actor:a.id});return true;}
 fire(a=this.player){if(!a.alive||this.phase!=='live'||a.reloadAt||this.time<a.fireAt)return false;const w=WEAPONS[a.slot],ammo=a.ammo[a.slot];if(!ammo.mag){this.reload(a);return false;}ammo.mag--;a.fireAt=this.time+w.rate;a.invulnerable=0;a.lastSeen=this.time;this.emit('shot',{actor:a.id,weapon:a.slot});return true;}
 damage(target,amount,attacker,head=false){if(!target.alive||this.time<target.invulnerable||this.phase!=='live')return false;if(this.mode==='tactical'&&target.team===attacker.team)return false;const absorbed=Math.min(target.armor,amount*.38);target.armor-=absorbed;target.health=Math.max(0,target.health-(amount-absorbed));this.emit('hit',{actor:target.id,attacker:attacker.id,head});if(target.health<=0){target.alive=false;target.deaths++;target.respawnAt=this.time+3;attacker.kills++;attacker.money=clamp(attacker.money+300,0,16000);this.emit('kill',{actor:target.id,attacker:attacker.id,head,weapon:attacker.slot});if(this.mode==='tactical'&&this.bomb.state==='carried'&&this.bomb.carrier===target.id){Object.assign(this.bomb,{state:'dropped',carrier:null,x:target.x,z:target.z,progress:0});this.emit('drop');}if(this.mode==='dm'&&attacker.kills>=this.fragLimit)this.endMatch(attacker.id);}return true;}
 endMatch(winner){this.phase='ended';this.result=winner;this.emit('matchEnd',{winner});}
 endRound(team,reason){if(this.phase==='roundEnd'||this.phase==='ended')return;this.score[team]++;this.phase='roundEnd';this.phaseTime=5;this.actors.forEach(a=>a.money=clamp(a.money+(a.team===team?3000:2100),0,16000));this.emit('roundEnd',{team,reason});}
 interact(a,active,dt){
  if(this.mode!=='tactical'||this.phase!=='live'||!a.alive)return;
  const b=this.bomb;
  if(b.state==='dropped'&&a.team===this.attackTeam&&dist(a,b)<1.8){b.state='carried';b.carrier=a.id;this.emit('pickup',{actor:a.id});}
  if(b.state==='carried'&&b.carrier===a.id){const site=SITES.find(s=>dist(a,s)<4.7);if(active&&site){a.action+=dt;if(a.action>=3){Object.assign(b,{state:'planted',carrier:null,x:a.x,z:a.z,timer:40,site:site.name,progress:0});a.money+=300;a.action=0;this.emit('plant',{actor:a.id,site:site.name});}}else a.action=0;}
  else if(b.state==='planted'&&a.team!==this.attackTeam){if(active&&dist(a,b)<2.7&&(b.defuser===null||b.defuser===a.id)){b.defuser=a.id;b.progress+=dt;if(b.progress>=6){b.state='defused';this.endRound(a.team,'폭탄 해체');}}else if(b.defuser===a.id){b.defuser=null;b.progress=0;}}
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
  if(this.time>=a.thinkAt){a.thinkAt=this.time+.16+this.rng()*.08;const enemies=this.actors.filter(b=>b.alive&&b.id!==a.id&&(this.mode==='dm'||b.team!==a.team));const visible=enemies.filter(b=>dist(a,b)<48&&!lineBlocked({x:a.x,z:a.z,y:1.45},{x:b.x,z:b.z,y:(b.y||0)+1.2})).sort((b,c)=>dist(a,b)-dist(a,c));const target=visible[0]||null;if(a.target!==target?.id){a.seenFor=0;a.target=target?.id??null;}
   if(target){a.goal={x:target.x,z:target.z};a.lastSeen=this.time;}
   else if(this.mode==='tactical'){
    const b=this.bomb,attacking=a.team===this.attackTeam;
    if(b.state==='planted')a.goal={x:b.x+(attacking?(a.id%2?4:-4):0),z:b.z+(attacking?5:0)};
    else if(b.state==='dropped'&&attacking)a.goal={x:b.x,z:b.z};
    else if(attacking){const s=SITES[this.roundSite];a.goal=a.z>18&&Math.abs(a.x-s.x)>3?{x:s.x,z:22}:{x:s.x+(a.id%3-1)*1.5,z:s.z+2};}
    else {const site=SITES[a.id%2];a.goal={x:site.x+(a.id%3-1)*2,z:site.z+(this.phaseTime<55?8:3)};}
   }else if(!a.goal||dist(a,a.goal)<2||this.time>(a.wanderUntil||0)){a.goal={...DM_SPAWNS[Math.floor(this.rng()*DM_SPAWNS.length)]};a.wanderUntil=this.time+8;}
   if(!target&&a.goal&&(!a.path.length||this.time>(a.repathAt||0))){a.path=this.nav.path(a,a.goal);a.repathAt=this.time+1.2+this.rng()*.8;}
  }
  const target=a.target!==null?this.actors[a.target]:null;let moving=false;
  if(target?.alive&&!lineBlocked(a,{x:target.x,z:target.z,y:(target.y||0)+1.2})){
   a.seenFor+=dt;const d=dist(a,target);a.yaw=Math.atan2(-(target.x-a.x),-(target.z-a.z));
   if(a.seenFor>this.cfg.reaction){if(this.fire(a)){const chance=this.cfg.accuracy*clamp(1.2-d/100,.55,1)*(target.move>3?.8:1);if(this.rng()<chance){const head=this.rng()<.11;this.damage(target,WEAPONS[a.slot].damage*this.cfg.damage*(head?2:1),a,head);}}}
   if(d>9){const angle=Math.atan2(target.z-a.z,target.x-a.x)+Math.sin(this.time*1.8+a.id)*.6;moveActor(a,Math.cos(angle)*this.cfg.speed*.4*dt,Math.sin(angle)*this.cfg.speed*.4*dt);moving=true;}
   else{const sign=Math.sin(this.time*1.2+a.id)>0?1:-1;moveActor(a,Math.cos(a.yaw)*sign*dt*.9,-Math.sin(a.yaw)*sign*dt*.9);moving=true;}
  }else{
   a.seenFor=0;
   while(a.path.length&&dist(a,a.path[0])<.55)a.path.shift();
   const p=a.path[0];if(p){const d=dist(a,p);if(d>.1){const speed=this.cfg.speed*dt;const dx=(p.x-a.x)/d*Math.min(d,speed),dz=(p.z-a.z)/d*Math.min(d,speed);moveActor(a,dx,dz);a.yaw=Math.atan2(-dx,-dz);moving=true;}}
  }
  a.move=moving?this.cfg.speed:0;
  if(!a.ammo[a.slot].mag)this.reload(a);
  if(this.mode==='tactical'){
   const b=this.bomb;const act=(b.state==='carried'&&b.carrier===a.id&&SITES.some(s=>dist(a,s)<4.7))||(b.state==='planted'&&a.team!==this.attackTeam&&dist(a,b)<2.7);
   // Commit to the objective even while enemies are nearby; other teammates cover.
   this.interact(a,act,dt);
  }
 }}
}
