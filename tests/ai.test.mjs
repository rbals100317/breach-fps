import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,locationName} from '../dist/maps.js';
import {Match,dist,lineBlocked,pointBlocked} from '../dist/core.js';
import {NavMesh,weightedPick,funnel} from '../dist/navigation.js';
import {utilityScore,sequence,selector} from '../dist/ai.js';

function seeded(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}
const point=(x,z)=>({x,z});
test('funnel removes redundant portals and keeps a corner in a bent corridor',()=>{
 const straight=[1,2,3,4].map(x=>({left:point(x,1),right:point(x,-1)}));
 assert.deepEqual(funnel(point(0,0),point(5,0),straight),[point(5,0)]);
 const bent=[{left:point(1,1),right:point(1,-1)},{left:point(1,1),right:point(2,1)}];
 assert.deepEqual(funnel(point(0,0),point(1.5,4),bent),[point(1,1),point(1.5,4)]);
});
test('weighted selection considers positive scores and is reproducible',()=>{
 const draw=v=>weightedPick(['A','B','C'],(_,i)=>[1,0,3][i],()=>v);
 assert.deepEqual([0,.24,.25,.9].map(draw),['A','A','C','C']);
 assert.equal(weightedPick([],()=>1,Math.random),null);
});
test('higher utility for unvisited, unoccupied locations at equal range',()=>{
 const candidate={distance:12,novelty:1,focus:0,neighbors:0,inertia:0,urgency:0};
 assert.ok(utilityScore(candidate)>utilityScore({...candidate,neighbors:2}));
 assert.ok(utilityScore(candidate)>utilityScore({...candidate,novelty:0}));
});
test('reactive behavior tree preempts a running low-priority branch',()=>{
 const log=[];
 const tree=selector(sequence(ctx=>ctx.reserved?1:0,()=>{log.push('objective');return 2;}),()=>{log.push('travel');return 2;});
 tree({reserved:false});tree({reserved:true});assert.deepEqual(log,['travel','objective']);
});
for(const level of Object.values(LEVELS)){
 const {id}=level;
 test(id+' | navmesh portals and funnel paths stay in eroded free space',()=>{
  const nav=new NavMesh(level);
  assert.ok(nav.portals.length>20&&nav.nodes.length<400);
  for(const cell of nav.nodes){
   assert.ok(cell.x1>cell.x0&&cell.z1>cell.z0);
   for(const {id,to,left,right} of cell.edges){
    const twin=nav.nodes[to].edges.find(e=>e.id===id&&e.to===cell.id);
    assert.ok(twin&&twin.right===left&&twin.left===right);
   }
   for(const other of nav.nodes){
    const route=nav.path(cell,other);
    assert.ok(route.length>0);
    let prev=cell;
    for(const p of route){
     assert.ok(nav.clear(prev,p,nav.radius-.002),'segment crosses a wall');
     prev=p;
    }
    assert.ok(dist(other,prev)<.001);
   }
  }
 });
 test(id+' | weighted alternatives remain valid and multiple routes can be selected',()=>{
  const nav=new NavMesh(level);let changed=0;
  for(const from of level.spawns)for(const to of level.sites){
   const choices=new Set();
   for(const roll of [0,.95,.999999]){
    const route=nav.plan(from,to,{rng:()=>roll});
    choices.add(JSON.stringify(route.path));
    let p=from;
    for(const q of route.path){assert.ok(nav.clear(p,q,.5));p=q;}
   }
   if(choices.size>1)changed++;
  }
  assert.ok(changed>=4);
 });
 for(const hall of level.galleries){
  const {open,alongX}=hall;
  const local=(u,v=0)=>point(open.x+(alongX?u:v),open.z+(alongX?v:u));
  const reach=(alongX?open.w:open.d)/2-.57;
  test(id+' | '+hall.name+' | walk at ground height, block overhead rays',()=>{
   const a=local(-reach),b=local(reach);
   assert.ok(locationName(level,open).includes(hall.name));
   assert.equal(lineBlocked(a,b,level),false);
   assert.equal(lineBlocked({...a,y:open.bottom+.15},{...b,y:open.bottom+.15},level),true);
   for(let i=0;i<=40;i++){
    const p=local(-reach+i*reach/20);assert.ok(!pointBlocked(p.x,p.z,.4,level));
   }
  });
  test(id+' | '+hall.name+' | four agents pass in opposite directions',()=>{
   const m=new Match({mode:'tactical',map:id,rng:seeded(115)});m.phase='live';m.phaseTime=99;
   const c=m.bots,bots=m.actors.slice(1,5);
   m.actors.forEach(a=>a.alive=bots.includes(a));
   bots.forEach((a,i)=>{
    const s=i%2?-1:1;
    Object.assign(a,local(s*(reach-(i>=2?1.5:0))));
    c.setDestination(a,{point:local(-s*reach,i>=2?.61:-.61),key:'cross'+i});
   });
   c.think=()=>{}; // isolate steering from the objective selector
   let min=Infinity;
   for(let i=0;i<360;i++){
    m.time+=1/60;c.frame(1/60);
    for(const a of bots){
     assert.ok(!pointBlocked(a.x,a.z,.35,m.level));
     for(const b of bots)if(a!==b)min=Math.min(min,dist(a,b));
    }
   }
   assert.ok(min>=.72,'overlap at '+min);
   assert.ok(c.stats.avoidance>0);
   for(const bot of bots)assert.ok(dist(bot,bot.goal)<.45);
  });
 }
}
// Replays of two corner cases seen during a season simulation. Freeze the
// person occupying the portal and let the same steering code resolve it.
for(const [map,start,peer,turn,end] of [
 ['solara',[19.67,-1.97],[19.64,-2.69],[19.62,-2.38],[19.82,-11.04]],
 ['alpine',[-13.71,-10.28],[-14.74,-10.17],[-16.62,-10.88],[-21.42,-14.64]]
]){
 for(const difficulty of ['easy','normal','hard'])test(map+' '+difficulty+' | walk around an occupied corner and rejoin the path',()=>{
  const m=new Match({mode:'dm',map,difficulty,rng:seeded(1703)}),c=m.bots;
  const [waiting,bot]=m.actors;
  m.actors.forEach(a=>a.alive=a===waiting||a===bot);
  Object.assign(bot,point(...start),{target:null,engaged:false});
  Object.assign(waiting,point(...peer));
  bot.path=[point(...turn),point(...end)];bot.goal=point(...end);c.think=()=>{};
  for(let i=0;i<290;i++){
   const prior=point(bot.x,bot.z);
   m.time+=1/60;c.frame(1/60);
   assert.ok(!pointBlocked(bot.x,bot.z,.35,m.level));
   assert.ok(dist(bot,prior)<=(m.cfg.speed+2.25)/60+.001);
   assert.ok(dist(waiting,bot)>.709);
  }
  // Faster runners already have enough momentum to clear the first
  // corner in Alpine. Require the arc in both original failing cases.
  if(map==='solara'||difficulty==='easy')assert.equal(c.stats.passes,1);
  assert.equal(c.stats.stalls,0);
  assert.ok(dist(bot,bot.goal)<.35);
  assert.deepEqual(point(waiting.x,waiting.z),point(...peer));
 });
}
test('stuck detection replans after a forced stop, without teleporting',()=>{
 const m=new Match({mode:'dm',map:'alpine',rng:seeded(86)});
 const bot=m.actors[1],c=m.bots;
 m.actors.forEach(a=>a.alive=a===bot);
 Object.assign(bot,point(0,2));const goal=point(0,-6);
 c.think=()=>{};c.setDestination(bot,{key:'test',point:goal});
 const move=c.moveActor;c.moveActor=()=>{};
 for(let i=0;i<58;i++){m.time+=1/60;c.frame(1/60);}
 assert.equal(c.stats.stalls,1);assert.equal(bot.z,2);
 c.moveActor=move;
 for(let i=0;i<330;i++){
  const prev=point(bot.x,bot.z);m.time+=1/60;c.frame(1/60);
  assert.ok(dist(bot,prev)<=m.cfg.speed/60+.001);
 }
 assert.ok(c.stats.reroutes>=1&&c.stats.recovered>=1);
 assert.ok(dist(bot,goal)<.36);
});
test('team memory expires and free-for-all actors have private boards',()=>{
 const m=new Match({mode:'tactical',map:'akari',rng:seeded(6)});
 const [a,b,c]=[m.actors[1],m.actors[2],m.actors[5]];
 assert.equal(a.board,b.board);assert.notEqual(a.board,c.board);
 a.board.observe(c,0,a.id);
 const oldX=c.x;c.x+=1;
 assert.equal(b.board.contacts.get(c.id).x,oldX);
 m.time=4;b.board.refresh(m);assert.equal(b.board.contacts.size,0);
 m.newRound();assert.equal(a.board.contacts.size,0);
 const dm=new Match({mode:'dm',rng:seeded(7)});
 assert.equal(new Set(dm.actors.slice(1).map(a=>a.board)).size,7);
});
test('only one objective reservation, another bot takes over on death',()=>{
 const m=new Match({mode:'tactical',map:'solara',rng:seeded(13)});
 m.phase='live';m.phaseTime=80;
 Object.assign(m.bomb,{carrier:null,state:'planted',x:-19,z:-17,timer:40});
 m.bots.frame(1/60);
 const squad=m.actors.slice(5),board=squad[0].board,first=board.assigned;
 assert.ok(first>=5);assert.equal(squad.filter(a=>a.intent==='recover').length,1);
 m.actors[first].alive=false;m.time+=1/60;m.bots.frame(1/60);
 assert.notEqual(board.assigned,first);assert.equal(m.actors[board.assigned].intent,'recover');
});


for(const mode of ['dm','tactical'])test(mode+' | spectator match runs the full CPU roster and terminates',()=>{
 const m=new Match({mode,map:'akari',spectator:true,rng:seeded(154)});
 assert.ok(m.actors.every(a=>a.cpu&&a.board));
 assert.equal(m.actors.length,mode==='dm'?8:10);
 for(let tick=0;tick<60*2000&&m.phase!=='ended';tick++){
  m.update(1/60);m.events.length=0;
  if(tick%120===0)for(const a of m.actors)if(a.alive)assert.equal(pointBlocked(a.x,a.z,.35,m.level),false);
 }
 assert.equal(m.phase,'ended');
 assert.ok(m.bots.stats.decisions>100);
 if(mode==='tactical')assert.equal(Math.max(...m.score),7);
 else assert.ok(m.actors[m.result].kills>0);
});


test('an actor can navigate the occupied Akari corner on all difficulty levels',()=>{
 for(const difficulty of ['easy','normal','hard']){
  const m=new Match({mode:'tactical',map:'akari',difficulty,rng:seeded(11)});
  m.phase='live';m.actors.slice(2).forEach(a=>a.alive=false);
  const c=m.bots,bot=m.actors[1],user=m.player;
  Object.assign(user,point(-16.84,-5));Object.assign(bot,point(-16.54,-4.24));
  c.think=()=>{};
  c.setDestination(bot,{point:point(-17.74,-13.2),key:'occupied-corner'});
  for(let i=0;i<6*60;i++){
   m.time+=1/60;c.frame(1/60);
   assert.ok(dist(bot,user)>.70);
   assert.ok(!pointBlocked(bot.x,bot.z,.35,m.level));
  }
  assert.ok(dist(bot,bot.goal)<.43);
  assert.deepEqual([user.x,user.z],[-16.84,-5]);
 }
});
test('when actors meet, movement corrections stop at walls and leave the player in place',()=>{
 const m=new Match({mode:'tactical',map:'port',rng:seeded(1)});
 const p=m.player,b=m.actors[1],other=m.actors[2];
 m.actors.slice(3).forEach(a=>a.alive=false);
 Object.assign(p,point(0,27));Object.assign(b,point(.15,27));Object.assign(other,point(.42,27));
 for(let i=0;i<35;i++)m.bots.separate(1/60);
 assert.deepEqual(point(p.x,p.z),point(0,27));
 assert.ok(dist(p,b)>.715&&dist(b,other)>.715);
});


test('fast opposing agents do not clip at the Akari lane or the Solara gallery',()=>{
 // Replay the two historical regressions with the same clocks and seeds
 // used by the standalone simulation. Check all pairs throughout the replay.
 for(const [map,seed,frames] of [['akari',47527,6150],['solara',46808,18120]]){
  const m=new Match({map,mode:'tactical',difficulty:'hard',spectator:true,rng:seeded(seed)});
  for(let f=0;f<frames&&m.phase!=='ended';f++){
   m.update(1/60);m.events.length=0;
   if(m.phase!=='live')continue;
   for(const a of m.actors)if(a.alive)for(let j=0;j<a.id;j++){
    const b=m.actors[j];
    if(b.alive)assert.ok(dist(a,b)>=.68,map+' overlap, frame '+f);
   }
  }
 }
});
