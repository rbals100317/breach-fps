import {cacheGoal} from './cache.js';
import {throughMist,GEAR_KEYS} from './utility.js';
import {weightedPick} from './navigation.js';
import {groundY,BOUNDS} from './maps.js';

const flatDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const vec2=p=>({x:p.x,z:p.z});
const bounded=(n,min,max)=>Math.max(min,Math.min(n,max));
const OK=1,FAIL=0,RUNNING=2;

// Reactive tree. A running child is reconsidered from the root each decision
// tick, so a changed objective can interrupt a long walk immediately.
export const sequence=(...nodes)=>ctx=>{
 for(const n of nodes){const state=n(ctx);if(state!==OK)return state;}
 return OK;
};
export const selector=(...nodes)=>ctx=>{
 for(const n of nodes){const state=n(ctx);if(state!==FAIL)return state;}
 return FAIL;
};
const when=predicate=>ctx=>predicate(ctx)?OK:FAIL;
const run=(intent,fn)=>ctx=>{
 const result=fn(ctx);
 if(!result)return FAIL;
 ctx.bot.intent=intent;ctx.bot.priority=!!result.priority;
 ctx.ai.setDestination(ctx.bot,result);
 return result.arrived?OK:RUNNING;
};

export class Blackboard {
 constructor(team){
  this.team=team;this.contacts=new Map();this.destinations=new Map();
  this.traffic=new Map();this.assigned=null;this.status='';this.nextRefresh=0;
 }
 observe(actor,now,source){
  this.contacts.set(actor.id,{id:actor.id,x:actor.x,z:actor.z,time:now,source});
 }
 refresh(match){
  const objective=match.bomb;
  const r=match.relay;
  const status=r?'relay/'+r.serial+'/'+(r.seconds<=7&&!r.overtime&&match.limit>r.seconds):
   objective?objective.state+'/'+objective.carrier+'/'+objective.defuser:'dm';
  if(status===this.status&&match.time<this.nextRefresh&&
   (this.assigned===null||match.actors[this.assigned]?.alive))return;
  this.status=status;this.nextRefresh=match.time+.31;
  for(const [id,info] of this.contacts){
   if(match.time-info.time>3.45||!match.actors[id]?.alive)this.contacts.delete(id);
  }
  for(const id of this.destinations.keys())if(!match.actors[id].alive)this.destinations.delete(id);
  this.traffic.clear();
  const group=match.actors.filter(a=>a.cpu&&a.alive&&a.team===this.team);
  for(const bot of group)if(bot.path.length){
   for(const edge of bot.corridor)this.traffic.set(edge,(this.traffic.get(edge)||0)+1);
  }
  // Reserve an interaction for one actor. If it leaves the game, another
  // actor inherits the reservation on this same frame.
  const needed=objective&&(objective.state==='planted'&&this.team!==match.attackTeam||
    objective.state==='dropped'&&this.team===match.attackTeam);
  if(!needed){this.assigned=null;return;}
  if(objective.defuser!=null&&match.actors[objective.defuser]?.alive){
   this.assigned=objective.defuser;return;
  }
  if(!group.some(a=>a.id===this.assigned)){
   let best=Infinity;this.assigned=null;
   for(const bot of group){
    const d=match.nav.plan(bot,objective,{locked:true}).length;
    if(d<best){best=d;this.assigned=bot.id;}
   }
  }
 }
}

// A tiny Utility AI. Candidate evaluation is spatial and time-dependent.
// Inertia prevents two similarly rated points from causing oscillation.
export function utilityScore({distance,novelty,focus,neighbors,inertia,urgency}){
 return 1.1*novelty+focus+inertia+.65*urgency-.92*neighbors-
        Math.abs(distance-12)*.041-Math.max(0,distance-38)*.073;
}

function makeTree(){
 return selector(
  sequence(when(c=>c.acting),run('interact',()=>({arrived:true,priority:true}))),
  sequence(when(c=>c.carrier),run('deliver',c=>({point:c.m.level.sites[c.m.roundSite],key:'site'+c.m.roundSite,priority:true}))),
  sequence(when(c=>c.assigned),run('recover',c=>({point:c.m.bomb,key:c.m.bomb.state,priority:true,locked:true}))),
  sequence(when(c=>!!c.m.relay),run('relay',c=>c.ai.station(c))),
  sequence(when(c=>!!c.m.cache),run('collect',cacheGoal)),
  sequence(when(c=>c.visible),run('engage',c=>c.ai.encounter(c))),
  sequence(when(c=>c.m.bomb?.state==='planted'),run('support',c=>c.ai.position(c,'support'))),
  sequence(when(c=>!!c.bot.transit),run('zone',c=>c.ai.transit(c))),
  sequence(when(c=>c.board.contacts.size>0),run('investigate',c=>c.ai.investigate(c))),
  sequence(when(c=>c.m.mode==='tactical'),run('zone',c=>c.ai.position(c,'zone'))),
  run('explore',c=>c.ai.position(c,'explore'))
 );
}

export class BotDirector {
 constructor(match,{lineBlocked,moveActor,weapons}){
  this.match=match;this.blocked=lineBlocked;this.moveActor=moveActor;this.weapons=weapons;
  this.boards=new Map();this.tree=makeTree();
  this.stats={decisions:0,avoidance:0,stalls:0,recovered:0,reroutes:0,passes:0,maxRecovery:0};
  const {level,nav}=match;
  this.points=[...level.spawns,...level.sites,
   ...level.galleries.map(g=>g.open),
   ...level.stairs.map(s=>s.steps.at(-1))].map((p,i)=>({...nav.project(p),id:i}));
 }
 resetRound(){this.boards.clear();}
 reset(bot){
  const m=this.match;
  if(!this.boards.has(bot.team))this.boards.set(bot.team,new Blackboard(bot.team));
  const board=this.boards.get(bot.team);
  board.destinations.delete(bot.id);
  Object.assign(bot,{
   board,priority:false,intent:'idle',corridor:[],velocityX:0,velocityZ:0,
   wishX:0,wishZ:0,lockedGoal:false,plannedAt:-1,decisionUntil:0,interest:null,
   history:new Map(),unseen:new Map(),escapeUntil:0,nextPass:0,stalls:0,probe:null,nextCheck:0,recoveryOrigin:null,
   behaviorVersion:'',thinkAt:m.time+.018*bot.id,seenFor:0,replan:false,
   focusAt:-Infinity,lastGoal:null,transit:null
  });
  // One rotating seat per team may visit a new passage on its first trip.
  // Actual contacts, objective assignment and the planted state take priority.
  if(m.mode==='tactical'&&bot.id%5===1+m.round%4){
   const halls=m.level.galleries.slice(2);
   const index=(m.round+bot.team+1)%halls.length,door=halls[index]?.open;
   const site=m.level.sites[bot.team===m.attackTeam?m.roundSite:bot.id%2];
   if(door&&flatDistance(bot,door)+flatDistance(door,site)<flatDistance(bot,site)+45){
    bot.transit={point:m.nav.project(door),key:'passage'+index,limit:m.time+m.phaseTime+flatDistance(bot,door)/m.cfg.speed+6};
   }
  }
 }
 transit({bot,m}){
  const detour=bot.transit;
  if(flatDistance(bot,detour.point)<1.3||m.time>detour.limit||m.bomb?.state!=='carried'){
   bot.transit=null;return null;
  }
  return detour;
 }
 canSee(bot,b){
  if(!b?.alive||bot.dazzle>.19||flatDistance(bot,b)>48)return false;
  const eye={x:bot.x,z:bot.z,y:bot.y+1.45},seen={x:b.x,z:b.z,y:(b.y||0)+1.2-(b.crouch||0)*.55};
  return !throughMist(this.match.utility.clouds,eye,seen)&&!this.blocked(eye,seen,this.match.level);
 }
 // Only a visible contact can trigger an item animation. A shared cooldown
 // bounds effects in crowded team games and leaves room for an objective.
 tryItem(bot,d){
  const m=this.match;
  if(bot.utilityAt>m.time||bot.cast||bot.reloadAt||bot.fireAt>m.time||d<8||d>21||bot.invulnerable>m.time)return;
  if(m.bomb?.carrier===bot.id||bot.board.assigned===bot.id||m.time<(bot.board.itemUntil||0))return;
  bot.utilityAt=m.time+4.1;
  if(m.rng()>(m.mode==='dm'?.22:.32))return;
  const pool=GEAR_KEYS.filter(k=>bot.pack[k]&&(k!=='smoke'||m.utility.clouds.length<2));
  if(!pool.length)return;
  const kind=pool[Math.floor(m.rng()*pool.length)];
  if(m.utility.select(bot,kind)){
   if(m.utility.use(bot,(m.rng()-.42)*.19,bot.yaw+(m.rng()-.5)*.31)){
    bot.board.itemUntil=m.time+3.7;
    bot.utilityAt=m.time+12;
    bot.seenFor=0;
   }else m.utility.select(bot,null);
  }
 }
 think(bot){
  const m=this.match,board=bot.board,b=m.bomb;
  bot.thinkAt=m.time+.154+m.rng()*.073;
  this.stats.decisions++;
  let visible=null,best=Infinity;
  for(const other of m.actors){
   if(other===bot||other.team===bot.team||!this.canSee(bot,other))continue;
   board.observe(other,m.time,bot.id);
   const cost=flatDistance(bot,other)*(bot.target===other.id?.82:1);
   if(cost<best){visible=other;best=cost;}
  }
  if(bot.target!==(visible?.id??null)){bot.target=visible?.id??null;bot.seenFor=0;}
  if(b?.state!=='carried'||visible&&flatDistance(bot,visible)<10)bot.transit=null;
  const carrier=b?.state==='carried'&&b.carrier===bot.id;
  const assigned=board.assigned===bot.id;
  const acting=bot.action>0||b?.defuser===bot.id;
  this.tree({bot,board,m,visible,carrier,assigned,acting,ai:this});
 }
 encounter({bot,visible,m}){
  // Nearby encounters use continuous local steering. More distant encounters
  // select a point on the mesh and keep following the same movement code.
  if(flatDistance(bot,visible)<10.4)return {arrived:true};
  const p=m.nav.project(visible);
  return {point:p,key:'follow'+visible.id,locked:true,moving:true};
 }
 investigate({bot,m,board}){
  let last=null,value=-Infinity;
  for(const p of board.contacts.values()){
   const age=m.time-p.time,d=flatDistance(p,bot);
   if(age>3.45||bot.unseen.get(p.id)>=p.time)continue;
   if(d<1.4){bot.unseen.set(p.id,p.time);continue;}
   const score=3*(1-age/3.45)-d*.073+(p.source===bot.id?.5:0);
   if(score>value){value=score;last=p;}
  }
  if(!last)return null;
  return {point:last,key:'memory'+last.id,moving:true};
 }
 // Two rotating seats can leave early. Remaining players spread out
 // across the open part of the current disc. Keep goals stable by serial.
 station({bot,m}){
  const r=m.relay;
  const index=(bot.id+r.serial*2)%5;
  const early=!r.overtime&&m.limit>r.seconds&&r.seconds<=6.8-index*1.7&&index<2;
  const node=early?r.next:r.point,serial=r.serial+Number(early);
  const key='relay/'+serial;
  if(bot.routeKey===key&&bot.goal)return {point:bot.goal,key};
  const slot=(bot.id+serial*2)%5;
  const angle=slot*Math.PI*.4+Math.PI*(.2*bot.team+serial*.26);
  const radius=slot===2?1.66:2.78;
  return {point:{x:node.x+radius*Math.cos(angle),z:node.z+radius*Math.sin(angle)},key};
 }
 position({bot,m,board},mode){
  const defending=bot.team!==m.attackTeam;
  const siteIndex=defending?bot.id%2:m.roundSite;
  const focus=mode==='support'?m.bomb:mode==='zone'?m.level.sites[siteIndex]:null;
  const role=mode+(focus?':'+Math.round(focus.x)+'/'+Math.round(focus.z):'');
  let point=bot.interest;
  if(point&&flatDistance(bot,point)<1.16){
   bot.history.set(point.id,m.time);
   if(m.time>=bot.focusAt){
    bot.focusAt=m.time+(focus?1.12:.24);
    bot.decisionUntil=Math.min(bot.decisionUntil,bot.focusAt);
   }
  }
  if(!point||role!==bot.lastGoal||m.time>=bot.decisionUntil){
   const pool=[];
   const add=(p,id,bonus)=>{
    const distance=flatDistance(bot,p);
    let neighbors=0;
    for(const [owner,other] of board.destinations)if(owner!==bot.id)neighbors+=Math.max(0,1-flatDistance(p,other)/6);
    const age=m.time-(bot.history.get(id)??-100);
    const score=utilityScore({
     distance,novelty:Math.min(1,age/11),neighbors,
     focus:bonus+(focus?3.4-Math.min(8,flatDistance(focus,p)*.295):0),
     inertia:point?.id===id&&distance>2?.32:0,
     urgency:focus&&distance>5?.34:0
    })-(distance<2.1?1.5:0);
    pool.push({id,x:p.x,z:p.z,score});
   };
   if(focus){
    for(let i=0;i<8;i++){
     const angle=i*Math.PI*.25,r=mode==='support'?5.7:4.61;
     const p=m.nav.project({x:focus.x+Math.cos(angle)*r,z:focus.z+Math.sin(angle)*r});
     add(p,role+'-'+i,1.12);
    }
   }
   for(const candidate of this.points)add(candidate,candidate.id,0);
   pool.sort((a,b)=>b.score-a.score);
   point=weightedPick(pool.slice(0,5),p=>Math.exp(2.34*(p.score-pool[0].score)),m.rng);
   const eta=flatDistance(bot,point)/m.cfg.speed;
   bot.interest=point;bot.lastGoal=role;bot.decisionUntil=m.time+Math.max(4,eta*1.46+2.1);bot.focusAt=-Infinity;
  }
  return {point,key:role+'/'+point.id};
 }
 setDestination(bot,{point,key,arrived,locked,moving}){
  const m=this.match;
  if(arrived||!point){
   bot.path=[];bot.corridor=[];bot.goal=null;bot.routeKey=null;bot.probe=null;
   bot.board.destinations.delete(bot.id);return;
  }
  const change=bot.routeKey!==key;
  const displaced=moving&&bot.goal&&flatDistance(bot.goal,point)>1.83&&m.time>bot.plannedAt+.36;
  if(!change&&!displaced&&!bot.replan&&
    (bot.path.length||flatDistance(bot,point)<.92||m.time<bot.plannedAt+.72))return;
  if(change){bot.probe=null;bot.stalls=0;bot.escapeUntil=0;}
  bot.routeKey=key;bot.goal=vec2(point);bot.lockedGoal=!!locked;
  bot.board.destinations.set(bot.id,bot.goal);
  this.repath(bot,bot.replan);
 }
 repath(bot,detour=false){
  if(!bot.goal)return;
  const m=this.match;
  const avoid=detour?bot.corridor.slice(0,4).map(id=>[id,12]):undefined;
  const plan=m.nav.plan(bot,bot.goal,{rng:m.rng,traffic:bot.board.traffic,locked:bot.lockedGoal,avoid});
  bot.routeOrigin=vec2(bot);bot.path=plan.path;bot.corridor=plan.edges;bot.plannedAt=m.time;bot.replan=false;
  bot.probe=null;
  if(detour)this.stats.reroutes++;
  for(const e of plan.edges)bot.board.traffic.set(e,(bot.board.traffic.get(e)||0)+1);
 }
 desired(bot,acting){
  const m=this.match,T=m.time;
  bot.wishX=bot.wishZ=0;
  if(acting)return;
  if(bot.replan&&T>=bot.escapeUntil)this.repath(bot,true);
  if(T<bot.escapeUntil){
   bot.wishX=bot.escapeX;bot.wishZ=bot.escapeZ;
   return;
  }
  const target=bot.target===null?null:m.actors[bot.target];
  if(bot.intent==='engage'&&target?.alive&&bot.engaged&&flatDistance(bot,target)<10.7){
   const sign=(Math.sin(T*1.34+bot.id)>0?1:-1);
   bot.wishX=Math.cos(bot.yaw)*sign*1.17;
   bot.wishZ=-Math.sin(bot.yaw)*sign*1.17;return;
  }
  while(bot.path.length&&flatDistance(bot,bot.path[0])<.16)bot.path.shift();
  if(!bot.path.length)return;
  if(T>=bot.nextCheck){
   bot.nextCheck=T+.23;
   if(!m.nav.clear(bot,bot.path[0],.37)&&T-bot.plannedAt>1.06)this.repath(bot,true);
  }
  const next=bot.path[0];if(!next)return;
  const d=flatDistance(bot,next);
  if(d<1e-6)return;
  const speed=Math.min(m.cfg.speed*(bot.intent==='engage'?.5:1),d*11);
  bot.wishX=(next.x-bot.x)/d*speed;bot.wishZ=(next.z-bot.z)/d*speed;
 }

 // Predict nearest approach for each nearby pair before integrating either actor.
 // Symmetric peers pass on their own right. Stationary players, actors using
 // an objective, and the current reservation holder get more space.
 avoid(bot,dt){
  const m=this.match;
  let vx=bot.wishX,vz=bot.wishZ,crowded=false;
  for(const other of m.actors){
   if(other===bot||!other.alive)continue;
   let dx=other.x-bot.x,dz=other.z-bot.z;
   const sq=dx*dx+dz*dz;
   if(sq>11.56)continue;
   const d=Math.sqrt(sq)||.0001;
   if(sq<1e-8){dx=bot.id>other.id?d:-d;dz=0;}
   const rx=bot.wishX-(other.wishX||0),rz=bot.wishZ-(other.wishZ||0);
   const t=bounded((dx*rx+dz*rz)/(rx*rx+rz*rz+.001),0,.56);
   const closest=Math.hypot(dx-rx*t,dz-rz*t);
   const weight=!other.cpu||other.acting||other.priority&&!bot.priority?1:bot.priority&&!other.priority?.3:.67;
   if(d<.99){
    const push=(.99-d)*6.8*weight;
    vx-=dx/d*push;vz-=dz/d*push;this.stats.avoidance++;
   }
   if(t>.01&&closest<1.08){
    crowded=true;
    const offset=(1.08-closest)*weight*(1-t)*3.77;
    const side=dx*rz-dz*rx;
    const dir=Math.abs(side)<.18?1:Math.sign(side);
    vx+=(-dz*dir-.29*dx)/d*offset;
    vz+=(dx*dir-.29*dz)/d*offset;
    this.stats.avoidance++;
   }
  }
  // Near a wall, yielding to one peer can send the original steering vector
  // into a corner. Compare legal headings in the same time horizon and keep
  // clear of both the obstacle and the predicted positions of nearby peers.
  if(crowded&&bot.path.length&&m.time>=bot.escapeUntil){
   const speed=Math.hypot(bot.wishX,bot.wishZ);
   const clips=(x,z)=>{
    const end={x:bot.x+x*.39,z:bot.z+z*.39};
    return Math.abs(end.x)>BOUNDS.x-.36||Math.abs(end.z)>BOUNDS.z-.36||!m.nav.clear(bot,end,.358);
   };
   if(speed>.3&&(clips(vx,vz)||Math.hypot(vx,vz)<speed*.42)){
    const desired=Math.atan2(bot.wishZ,bot.wishX),s=Math.max(speed,m.cfg.speed*.78);
    let top=-Infinity,bestX=0,bestZ=0;
    for(const bias of [0,.52,-.52,1.05,-1.05,1.56,-1.56,2.1,-2.1]){
     const x=Math.cos(desired+bias)*s,z=Math.sin(desired+bias)*s;
     if(clips(x,z))continue;
     let score=1.32*Math.cos(bias)+.1*(x*bot.velocityX+z*bot.velocityZ);
     for(const other of m.actors){
      if(!other.alive||other===bot)continue;
      const dx=other.x-bot.x,dz=other.z-bot.z;
      if(dx*dx+dz*dz>11.56)continue;
      const rx=x-(other.wishX||0),rz=z-(other.wishZ||0);
      const t=bounded((dx*rx+dz*rz)/(rx*rx+rz*rz+.001),.065,.46);
      score-=9.5*Math.max(0,.97-Math.hypot(dx-rx*t,dz-rz*t));
     }
     if(score>top){top=score;bestX=x;bestZ=z;}
    }
    if(top>-Infinity){vx=bestX;vz=bestZ;}
   }
  }

  const scale=Math.min(1,m.cfg.speed/(Math.hypot(vx,vz)||1));
  const blend=1-Math.exp(-dt*19);
  bot.velocityX+=(vx*scale-bot.velocityX)*blend;
  bot.velocityZ+=(vz*scale-bot.velocityZ)*blend;
 }
 // A stationary actor can occupy a portal that is valid on the static
 // navmesh. Try two short arcs around it, then rejoin a clear segment of
 // the existing path. The normal collision and speed limits still apply.
 passWaitingPeer(bot,waypoint){
  const m=this.match;
  let peer,nearest=1.54;
  for(const o of m.actors){
   if(!o.alive||o===bot||Math.abs(o.wishX)+Math.abs(o.wishZ)>.22)continue;
   const dx=o.x-bot.x,dz=o.z-bot.z;
   if(dx*(waypoint.x-bot.x)+dz*(waypoint.z-bot.z)<=0)continue;
   const gap=Math.hypot(dx,dz);
   if(gap<nearest){peer=o;nearest=gap;}
  }
  if(!peer)return false;
  const start=Math.atan2(bot.z-peer.z,bot.x-peer.x);
  let best=null,cost=Infinity;
  const clear=(a,b)=>{
   if(Math.abs(b.x)>BOUNDS.x-.4||Math.abs(b.z)>BOUNDS.z-.4||!m.nav.clear(a,b,.359))return false;
   const x=b.x-a.x,z=b.z-a.z,den=x*x+z*z;
   if(den<.01)return false;
   for(const o of m.actors){
    if(!o.alive||o===bot||Math.abs(o.wishX)+Math.abs(o.wishZ)>.22)continue;
    const dx=o.x-a.x,dz=o.z-a.z,t=bounded((dx*x+dz*z)/den,0,1);
    if(Math.hypot(dx-t*x,dz-t*z)<Math.min(.89,Math.hypot(dx,dz)-.001))return false;
   }
   return true;
  };
  const end=Math.min(bot.path.length,3);
  for(const side of [1,-1]){
   let p=bot,length=0;
   const via=[];
   for(let i=1;i<=4;i++){
    const a=start+side*i*.71;
    const q={x:peer.x+1.12*Math.cos(a),z:peer.z+1.12*Math.sin(a)};
    if(!clear(p,q))break;
    via.push(q);length+=flatDistance(p,q);p=q;
    for(let j=0;j<end;j++){
     const join=bot.path[j];
     if(flatDistance(join,peer)<.94||!clear(q,join))continue;
     let score=length+flatDistance(q,join)+.05*i;
     for(let k=j+1;k<end;k++)score+=flatDistance(bot.path[k-1],bot.path[k]);
     if(score<cost){cost=score;best={via:via.slice(),j};}
    }
   }
  }
  if(!best)return false;
  bot.path.splice(0,best.j,...best.via);
  bot.probe=null;bot.nextPass=m.time+1.35;this.stats.passes++;
  return true;
 }
 // Check displacement AND reduction in distance to the next waypoint. Deliberate
 // stops and interactions are excluded. Recovery always goes through collision.
 checkProgress(bot){
  const m=this.match,p=bot.path[0];
  const previous=bot.recoveryOrigin;
  if(previous&&(flatDistance(bot,previous)>.85||bot.acting||!p&&bot.goal&&flatDistance(bot,bot.goal)<.36)){
   this.stats.recovered++;
   this.stats.maxRecovery=Math.max(this.stats.maxRecovery,m.time-previous.when);
   bot.recoveryOrigin=null;
  }
  if(!p||bot.acting||bot.escapeUntil>m.time||bot.engaged&&!bot.priority){
   bot.probe=null;return;
  }
  const d=flatDistance(bot,p);
  if(!bot.probe||bot.probe.waypoint!==p){
   bot.probe={...vec2(bot),time:m.time,d,waypoint:p};return;
  }
  const probe=bot.probe;
  if(!probe.tried&&m.time>=bot.nextPass&&m.time-probe.time>.34&&probe.d-d<.255){
   probe.tried=true;
   if(this.passWaitingPeer(bot,p))return;
  }
  if(m.time-probe.time<.84)return;
  bot.probe=null;
  if(probe.d-d>.245&&flatDistance(bot,probe)>.266){
   bot.stalls=0;
   return;
  }
  this.stats.stalls++;bot.stalls++;bot.recoveryOrigin={...vec2(bot),when:m.time};
  const angle=Math.atan2(p.z-bot.z,p.x-bot.x);
  const dir=(bot.id+bot.stalls)%2?1:-1;
  let bestScore=-Infinity,chosen=angle+Math.PI;
  for(const offset of [1.27,-1.27,2.3,-2.3,Math.PI]){
   const a=angle+offset*dir,point={x:bot.x+Math.cos(a)*.84,z:bot.z+Math.sin(a)*.84};
   if(Math.abs(point.x)>BOUNDS.x-.42||Math.abs(point.z)>BOUNDS.z-.42||!m.nav.clear(bot,point,.359))continue;
   const score=Math.min(1.46,...m.actors.filter(o=>o.alive&&o!==bot).map(o=>flatDistance(o,point)))+.12*Math.cos(offset);
   if(score>bestScore){bestScore=score;chosen=a;}
  }
  bot.escapeX=Math.cos(chosen)*2.43;bot.escapeZ=Math.sin(chosen)*2.43;bot.escapeUntil=m.time+.34;
  bot.replan=true;bot.thinkAt=bot.escapeUntil;
  if(bot.stalls>=2&&!bot.priority){
   bot.interest=null;bot.decisionUntil=0;bot.routeKey=null;
  }
 }
 // Project remaining small overlaps out of the movement step. This is a
 // bounded correction, not a position reset. A wall or a stationary user can
 // take one share of a correction away, so the other agent must yield more.
 separate(dt){
  const m=this.match,actors=m.actors,spacing=.72;
  // Two opposing runners can close the gap by twice the top speed. Allow
  // enough bounded projection steps for this, plus two for crowded corners.
  const rate=2.25,budget=Math.ceil(2*m.cfg.speed/rate)+2;
  for(let pass=0;pass<budget;pass++){
   let any=false;
   for(let i=0;i<actors.length;i++){
    const a=actors[i];if(!a.alive)continue;
    for(let j=i+1;j<actors.length;j++){
     const b=actors[j];if(!b.alive)continue;
     const dx=b.x-a.x,dz=b.z-a.z,sq=dx*dx+dz*dz;
     if(sq>=spacing*spacing-.0001)continue;
     const d=Math.sqrt(sq),movA=a.cpu&&!a.acting,movB=b.cpu&&!b.acting;
     if(!movA&&!movB)continue;
     any=true;
     const factor=Math.min(spacing-d,dt*rate)/(movA+movB);
     const x=d?dx*factor/d:factor,z=d?dz*factor/d:0;
     if(movA)this.moveActor(a,-x,-z,m.level);
     if(movB)this.moveActor(b,x,z,m.level);
    }
   }
   if(!any)break;
  }
 }

 frame(dt){
  const m=this.match;
  for(const board of this.boards.values())board.refresh(m);
  for(const bot of m.actors){
   if(!bot.cpu||!bot.alive)continue;
   if(bot.behaviorVersion!==bot.board.status||bot.thinkAt<=m.time||
      bot.board.assigned===bot.id&&bot.intent!=='recover'&&!bot.acting){
    bot.behaviorVersion=bot.board.status;this.think(bot);
   }
   const other=bot.target===null?null:m.actors[bot.target];
   bot.engaged=this.canSee(bot,other);
   bot.acting=bot.action>0||m.bomb?.defuser===bot.id;
   if(bot.engaged&&!bot.acting){
    bot.seenFor+=dt;
    const d=flatDistance(bot,other);
    bot.yaw=Math.atan2(bot.x-other.x,bot.z-other.z);
    if(bot.seenFor>m.cfg.reaction)this.tryItem(bot,d);
    if(bot.seenFor>m.cfg.reaction&&m.fire(bot)){
     const chance=m.cfg.accuracy*bounded(1.2-d/100,.55,1)*(other.move>3?.8:1);
     if(m.rng()<chance){
      const head=m.rng()<.11;
      m.damage(other,this.weapons[bot.slot].damage*m.cfg.damage*(head?2:1),bot,head);
      if(m.phase!=='live')return;
     }
    }
   }else bot.seenFor=0;
   this.desired(bot,bot.acting);
  }
  for(const bot of m.actors){
   if(!bot.cpu||!bot.alive)continue;
   if(bot.acting)bot.velocityX=bot.velocityZ=0;
   else this.avoid(bot,dt);
  }
  for(const bot of m.actors){
   if(!bot.cpu||!bot.alive||m.phase!=='live')continue;
   bot.prevX=bot.x;bot.prevZ=bot.z;
   this.moveActor(bot,bot.velocityX*dt,bot.velocityZ*dt,m.level);
  }
  this.separate(dt);
  for(const bot of m.actors){
   if(!bot.cpu||!bot.alive||m.phase!=='live')continue;
   const x=bot.prevX,z=bot.prevZ;
   bot.move=Math.hypot(bot.x-x,bot.z-z)/Math.max(dt,.0001);
   if(!bot.engaged&&bot.move>.09){
    const turn=Math.atan2(x-bot.x,z-bot.z)-bot.yaw;
    bot.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-15*dt));
   }
   bot.y=groundY(m.level,bot.x,bot.z);
   this.checkProgress(bot);
   const ammo=bot.ammo[bot.slot];
   if(!ammo.mag&&!ammo.reserve&&bot.slot!==bot.sidearm){
    bot.slot=bot.sidearm;bot.reloadAt=0;
   }
   if(!bot.ammo[bot.slot].mag)m.reload(bot);
   if(m.mode==='tactical'){
    const b=m.bomb;
    const act=(b.state==='carried'&&b.carrier===bot.id&&m.level.sites.some(s=>flatDistance(bot,s)<4.7))||
      (b.state==='planted'&&bot.team!==m.attackTeam&&m.nearObjective(bot));
    m.interact(bot,act,dt);
   }
  }
 }
}
