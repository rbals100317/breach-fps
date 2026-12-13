import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,WEAPONS} from '../dist/core.js';
import {LEVELS,BOUNDS,groundY} from '../dist/maps.js';
import {GEAR_KEYS,UTILITIES,throughMist,smokeCloud} from '../dist/utility.js';

const ticks=(m,n)=>{for(let i=0;i<n;i++)m.update(1/60);};
function game(mode='dm',map='port'){
 const m=new Match({mode,map,rng:()=>.39});
 m.updateBots=()=>{};
 m.phase='live';m.phaseTime=99;
 for(const a of m.actors)Object.assign(a,{x:-39,z:-31,invulnerable:0,armor:0,y:0,alive:a.id===0||a.id===5});
 Object.assign(m.player,{x:6,z:20,yaw:0});
 m.events.length=0;
 return m;
}
const item=(m,kind,x,y,z)=>({kind,x,y,z,owner:0,lifeId:m.player.lifeId});

for(const kind of GEAR_KEYS){
 test(kind+' | cancellation, locking, delayed release, no auto-fire or double use',()=>{
  const m=game(),p=m.player,u=m.utility;
  assert.equal(u.select(p,'unknown'),false);
  assert.ok(u.select(p,kind));
  assert.equal(m.fire(),false);
  assert.ok(u.select(p,null));assert.equal(p.pack[kind],1);
  assert.ok(u.select(p,kind));assert.ok(m.selectWeapon(p.slot));assert.equal(p.held,null);
  p.ammo[p.slot].mag--;assert.ok(m.reload());assert.ok(u.select(p,kind));assert.equal(p.reloadAt,0);
  assert.ok(!m.reload());assert.ok(u.use(p));
  assert.equal(p.pack[kind],0);assert.equal(p.held,null);assert.ok(!m.selectWeapon('pistol'));
  assert.ok(!u.use(p));assert.ok(!u.select(p,'smoke'));assert.ok(!m.fire());
  ticks(m,8);assert.equal(u.flying.length,0);
  ticks(m,4);assert.equal(u.flying.length,1);
  ticks(m,30);assert.ok(!p.cast);assert.ok(!u.select(p,kind));
  assert.equal(p.ammo[p.slot].mag,WEAPONS[p.slot].mag-1);
  ticks(m,Math.ceil(60*UTILITIES[kind].delay));
  assert.equal(u.flying.length,0);
  assert.equal(m.events.filter(e=>e.type==='burst'&&e.kind===kind).length,1);
  assert.ok(m.fire());
  m.spawn(p);
  assert.ok(GEAR_KEYS.every(k=>p.pack[k]===1));assert.equal(p.dazzle,0);
 });
}
test('buy, intermission, death before release and new round never leak item state',()=>{
 const m=game('tactical'),u=m.utility,p=m.player;
 m.phase='buy';assert.ok(u.select(p,'frag'));assert.ok(!u.use(p));
 assert.equal(p.pack.frag,1);
 m.phase='live';assert.ok(u.use(p));
 ticks(m,3);m.damage(p,500,m.actors[5]);ticks(m,18);assert.equal(u.flying.length,0);
 u.clouds.push(smokeCloud({x:4,y:1,z:2},1));
 m.newRound();assert.ok(p.alive);assert.equal(p.cast,null);assert.equal(p.pack.frag,1);
 assert.equal(u.clouds.length,0);
 m.phase='live';m.phaseTime=105;assert.ok(u.select(p,'smoke'));assert.ok(u.use(p));
 ticks(m,12);assert.equal(u.flying.length,1);
 p.dazzle=1.1;
 m.endRound(1,'test');assert.equal(u.flying.length,0);
 assert.equal(p.dazzle,0);assert.equal(p.cast,null);
 assert.ok(!u.select(p,'flash'));
});
test('frag | distance, solid occlusion, respawn shield, friendly immunity and credit',()=>{
 const m=game('tactical'),p=m.player;
 const [friend,center,edge,hidden,safe]=[1,5,6,7,8].map(id=>m.actors[id]);
 // Cargo occupies x[-1.75,1.75] and z[9,13].
 for(const a of [friend,center,edge,hidden,safe])Object.assign(a,{alive:true,x:0,z:13.51});
 hidden.z=8.8;edge.z=17.13;safe.invulnerable=2;
 m.utility.burst(item(m,'frag',0,.5,13.45));
 assert.equal(center.health,0);assert.equal(p.kills,1);assert.equal(p.money,4300);
 assert.ok(edge.health>0&&edge.health<100);
 for(const a of [hidden,safe,friend])assert.equal(a.health,100);
 assert.equal(m.events.find(e=>e.type==='kill').weapon,'frag');
});
test('frag | self-exit is scored as a death without a reward, last point resolves once',()=>{
 const m=game(),p=m.player;
 m.utility.burst(item(m,'frag',p.x,.7,p.z));
 assert.equal(p.deaths,1);assert.equal(p.kills,0);assert.equal(p.money,4000);
 ticks(m,182);assert.ok(p.alive);p.kills=m.fragLimit-1;
 const target=m.actors[5];
 m.utility.burst(item(m,'frag',target.x,1,target.z));
 assert.equal(m.phase,'ended');assert.equal(m.result,0);
 assert.equal(m.events.filter(e=>e.type==='matchEnd').length,1);
});
test('flash | orientation, walls, cloud attenuation and temporary loss of CPU sight',()=>{
 const m=game(),bot=m.actors[5],away=m.actors[6],hidden=m.actors[7],p=m.player;
 Object.assign(bot,{x:0,z:16,yaw:0});Object.assign(away,{alive:true,x:0,z:16,yaw:Math.PI});
 Object.assign(hidden,{alive:true,x:0,z:8.1});
 const burst=item(m,'flash',0,1,13.46);
 assert.ok(m.bots.canSee(bot,p));
 m.utility.burst(burst);
 assert.ok(bot.dazzle>away.dazzle&&away.dazzle>0);
 assert.equal(hidden.dazzle,0);
 assert.ok(!m.bots.canSee(bot,p));
 ticks(m,151);assert.equal(bot.dazzle,0);assert.ok(m.bots.canSee(bot,p));
 m.utility.clouds.push(smokeCloud({x:0,y:.12,z:14.7},1));
 m.utility.burst(burst);assert.equal(bot.dazzle,0);
});
test('smoke | grows and fades, interrupts real bot sightings, works from inside and above',()=>{
 const m=game(),bot=m.actors[5],p=m.player,u=m.utility;
 Object.assign(bot,{x:6,z:7});
 m.bots.think(bot);assert.equal(bot.target,p.id);
 u.burst(item(m,'smoke',6,.12,14));
 assert.equal(u.clouds.length,1);assert.ok(m.bots.canSee(bot,p));
 ticks(m,60);const c=u.clouds[0];assert.equal(c.weight,1);
 assert.ok(!m.bots.canSee(bot,p));m.bots.think(bot);assert.equal(bot.target,null);
 assert.ok(throughMist(u.clouds,c,p));
 assert.ok(!throughMist(u.clouds,{...p,y:9},{...bot,y:9}));
 assert.ok(!throughMist(u.clouds,{...p,x:17},{...bot,x:17}));
 ticks(m,510);assert.ok(c.weight<1&&c.weight>0);
 ticks(m,61);assert.equal(u.clouds.length,0);assert.ok(m.bots.canSee(bot,p));
});
for(const level of Object.values(LEVELS)){
 test(level.id+' | items respect walls, lintels, stairs and bounds at every tick',()=>{
  const m=game('dm',level.id),p=m.player,u=m.utility;
  const step=level.stairs[0].steps.at(-1);
  const cases=[
   {x:0,z:BOUNDS.z-.41,yaw:Math.PI,angle:.66},
   {x:step.x,z:step.z,yaw:-step.x>0?Math.PI/2:-Math.PI/2,angle:-1.35},
   ...level.galleries.map(({open:o,alongX})=>({x:o.x,z:o.z,yaw:alongX?Math.PI*.5:0,angle:1.42})),
   ...level.spawns.map((s,i)=>({...s,angle:(i%5-2)*.24}))
  ];
  for(const {x,z,yaw,angle} of cases){
   m.spawn(p);m.events.length=0;
   Object.assign(p,{x,z,y:groundY(level,x,z),yaw,invulnerable:0});
   assert.ok(u.select(p,'smoke'));assert.ok(u.use(p,angle));
   let steps=0;
   for(let i=0;i<103;i++){
    m.update(1/60);
    const obj=u.flying[0];if(!obj)continue;
    steps++;
    assert.ok(Number.isFinite(obj.x+obj.y+obj.z));
    assert.ok(obj.y>=.1079&&Math.abs(obj.x)<BOUNDS.x&&Math.abs(obj.z)<BOUNDS.z);
    for(const b of level.occluders){
     assert.ok(obj.y>=b.h+.1079||obj.y<=(b.bottom||0)-.1079||
       Math.abs(obj.x-b.x)>=b.w/2+.1079||Math.abs(obj.z-b.z)>=b.d/2+.1079,
       'token inside '+JSON.stringify({b,obj}));
    }
   }
   assert.ok(steps>60);
   assert.ok(m.events.some(e=>e.type==='burst'));
   if(angle>1.4)assert.ok(m.events.some(e=>e.type==='bounce'));
   u.clear();
  }
 });
}
test('CPU-controlled characters use all three arena items, respect stock and break line of sight',()=>{
 const m=game(),bot=m.actors[5];
 m.rng=()=>0;bot.yaw=0;bot.board.assigned=null;
 for(const kind of GEAR_KEYS){
  m.bots.tryItem(bot,13);assert.equal(bot.cast?.kind,kind);
  assert.equal(bot.pack[kind],0);
  ticks(m,800);
 }
 assert.equal(m.events.filter(e=>e.type==='toss').length,3);
});
