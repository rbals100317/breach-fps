import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SALT,Saltwind} from '../dist/saltwind.js';
import {SURGE,surgeRally,surgeFly,surgeTick,surgePatient,surgeAid} from '../dist/front-surge.js';
import {FRONT,FrontMatch} from '../dist/front-match.js';
import {saltLauncher,saltArcPose} from '../dist/front-launcher.js';
import {SaltMesh,SaltStream,saltMoving,saltGround,saltTiles} from '../dist/front-art.js';
import {saltCamera,saltProject} from '../dist/front-view.js';
import {saltFall} from '../dist/front-ruins.js';
import {SaltRaster} from '../dist/front-software.js';
import {BOUNDS} from '../dist/maps.js';

const map=new Saltwind(),world=opts=>new FrontMatch(map,{seed:9,ride:'foot',...opts});
const step=(m,n,input={})=>{for(let i=0;i<n;i++){m.step(input);m.events.length=0;}};
const spawnAt=(a,x,z)=>{
  Object.assign(a,{x,z,y:map.height(x,z),shield:0});
  return a;
};
function check(m){
  const all=new Set();
  for(const c of m.cars){
    assert.ok(c.riders.length<=c.seats);
    assert.equal(c.driver,c.riders[0]??null);
    assert.ok(c.hp>=0&&c.hp<=c.max);
    assert.ok(!map.blocked(c.x,c.z,c.r));
    for(const a of c.riders){
      assert.ok(!all.has(a)&&a.alive);
      assert.equal(a.car,c);assert.equal(a.team,c.team);
      assert.equal(a.x,c.x);assert.equal(a.z,c.z);
      all.add(a);
    }
  }
  for(const a of m.actors){
    assert.ok(Number.isFinite(a.x+a.y+a.z+a.yaw+a.health+a.points));
    assert.equal(!!a.car,all.has(a));
    assert.ok(!map.blocked(a.x,a.z,.44));
    assert.ok(a.health<=100&&a.health>=0);
    assert.equal(a.alive,a.health>0);
  }
}
test('Saltwind is over 200 original footprints and has three usable crossings',()=>{
  assert.ok(SALT.x*SALT.z>200*BOUNDS.x*BOUNDS.z);
  for(const z of SALT.bridges)for(let x=-58;x<=58;x++)assert.ok(!map.blocked(x,z,2.4));
  assert.ok(map.blocked(0,185));assert.ok(map.blocked(0,-185));
  assert.ok(map.blocked(800,0));assert.ok(map.blocked(0,-600));
  const a={x:-55,z:146};for(let i=0;i<40;i++)map.move(a,1,0,2.37);
  assert.ok(a.x<=-52.37);
});
test('every HQ and flag can route to all seven destinations at full vehicle clearance',()=>{
  for(const origin of [...SALT.bases,...SALT.zones])for(const target of SALT.zones){
    const trail=map.trail(origin,target.id,2.37);
    assert.equal(trail.at(-1),target);
    let prev=origin;
    for(const next of trail){
      const count=Math.max(1,Math.ceil(Math.hypot(next.x-prev.x,next.z-prev.z)));
      for(let i=0;i<=count;i++){
        const f=i/count;
        assert.equal(map.blocked(prev.x+(next.x-prev.x)*f,prev.z+(next.z-prev.z)*f,2.37),false);
      }
      prev=next;
    }
  }
});
test('128 distinct actors including one local player, 32 squads, 24 vehicles and 9 supply stations',()=>{
  const m=world();check(m);
  assert.equal(m.actors.filter(a=>!a.bot).length,1);
  assert.equal(m.actors.length,128);
  assert.equal(new Set(m.actors.map(a=>a.id)).size,128);
  for(const team of [0,1]){
    const members=m.actors.filter(a=>a.team===team);
    assert.equal(members.length,64);
    for(let s=0;s<16;s++)assert.equal(members.filter(a=>a.squad===s).length,4);
    for(const type of Object.keys(FRONT.rides))assert.equal(m.cars.filter(c=>c.team===team&&c.type===type).length,3);
  }
  assert.equal(m.depots.length,9);
  assert.deepEqual(m.control,[3,3]);
  assert.equal(m.zones[3].owner,-1);
});
for(const ride of ['foot',...Object.keys(FRONT.rides)])test('launch and drive from A, B and C / '+ride,()=>{
  for(const spawn of [0,1,2]){
    const m=world({spawn,ride}),p=m.player,x=p.x;
    assert.equal(p.car?.type||'foot',ride);
    if(ride==='foot')assert.equal(m.nearby(p)?.type,'scout');
    step(m,150,{forward:1,fast:true});check(m);
    assert.ok(p.x-x>(ride==='foot'?47:82));
    if(ride==='foot'){assert.ok(p.x-x<58);continue;}
    const c=p.car;
    step(m,45,{jump:true});assert.equal(c.speed,0);
    m.toggleRide();assert.equal(p.car,null);assert.equal(c.riders.length,0);check(m);
    m.toggleRide();assert.equal(p.car,c);check(m);
  }
});
test('squad command expires on the match clock and explicitly toggles off',()=>{
  const m=world();
  m.order(5);assert.equal(m.focus,m.zones[5]);
  for(const a of m.actors.slice(1,4))assert.equal(m.assign(a),5);
  m.order(5);assert.equal(m.command,-1);
  m.order(6);m.tick=75*30-1;m.step();
  assert.equal(m.command,-1);
});
test('contested flags freeze, uncontested flags transfer, tickets drain only on the losing side',()=>{
  const m=world(),p=spawnAt(m.player,0,0),z=m.zones[3];
  const b=m.actors.find(a=>a.team&&!a.car);
  spawnAt(b,1,0);m.capture(3);assert.ok(z.busy);assert.equal(z.bar,0);
  spawnAt(b,92,0);m.capture(8);assert.equal(z.owner,0);assert.equal(p.captures,1);
  assert.ok(m.tickets[1]<FRONT.tickets);assert.equal(m.tickets[0],FRONT.tickets);
  spawnAt(p,-95,0);spawnAt(b,0,0);m.capture(8);assert.equal(z.owner,-1);
  m.capture(8);assert.equal(z.owner,1);assert.equal(b.captures,1);
});
test('respawn is timed and losing a chosen flag falls back to HQ',()=>{
  const m=world(),p=m.player,b=m.actors[FRONT.teamSize+1];p.shield=0;
  m.hurt(p,120,b);assert.equal(p.alive,false);assert.equal(m.tickets[0],FRONT.tickets-1);
  assert.equal(m.pickSpawn(4),false);assert.equal(m.pickSpawn(2),true);
  m.zones[2].busy=true;assert.equal(m.spawnPoint(),SALT.bases[0]);
  assert.equal(m.pickSpawn(-1),true);
  step(m,179);assert.ok(!p.alive);step(m,1);assert.ok(p.alive&&p.shield>m.time);
  assert.ok(m.distance(p,SALT.bases[0])<=24);
  m.hurt(p,110,b);assert.equal(p.health,100);
});
test('squad redeploy follows a safe member, checks again at spawn and falls back to the chosen flag',()=>{
  for(const blocked of [false,true]){
    const m=world(),p=m.player,b=m.actors[1],enemy=m.actors.find(a=>a.team&&!a.car);
    m.time=7;p.shield=0;
    assert.equal(m.toggleSquadSpawn(),false);m.hurt(p,110,enemy);
    assert.ok(m.pickSpawn(2));assert.ok(m.toggleSquadSpawn());
    for(let j=2;j<=3;j++)m.actors[j].hurt=m.time;
    spawnAt(b,-20,0);b.fire=m.time-1;
    assert.equal(surgeRally(m),null);b.fire=-10;
    const spot=surgeRally(m);assert.equal(spot.mate,b);
    assert.deepEqual(surgeRally(m),spot);assert.equal(m.squadSpawn,true);
    if(blocked){spawnAt(enemy,-15,0);assert.equal(surgeRally(m),null);}
    m.redeploy(p);
    assert.ok(p.alive);assert.equal(m.squadSpawn,false);
    if(blocked)assert.ok(m.distance(p,m.zones[2])<24);
    else{assert.ok(m.distance(b,p)<3);assert.equal(p.car,null);}
    assert.ok(!map.blocked(p.x,p.z,.44));
  }
});
test('medical pack respects both teams, charge count, cover and expiration',()=>{
  const m=world(),p=spawnAt(m.player,-14,0);
  const mate=spawnAt(m.actors.find(a=>a.team===0&&a.bot&&!a.car),-17,1);
  const foe=spawnAt(m.actors.find(a=>a.team===1&&!a.car),-15,-1);
  p.health=mate.health=foe.health=40;
  assert.ok(m.use(p,'pack'));assert.ok(!m.use(p,'pack'));assert.equal(p.pack,1);
  m.support(1);
  assert.equal(mate.health,58);assert.equal(p.health,58);assert.equal(foe.health,40);
  assert.equal(p.healing,18);assert.ok(p.points>0);
  m.support(25);assert.equal(m.boxes.length,0);
  m.time=10;spawnAt(p,21,14.5);spawnAt(mate,21,21.5);
  assert.ok(m.use(p,'pack'));m.support(1);
  assert.equal(mate.health,58);
});
test('station ownership governs stocks, repairs and recharge interval',()=>{
  const m=world({ride:'scout'}),p=m.player,c=p.car,d=m.depots[3];
  spawnAt(c,d.x,d.z);m.syncCrew(c);c.hp=50;p.charges=p.pack=p.mines=0;
  m.support(1);assert.equal(c.hp,50);assert.equal(p.charges,0);
  m.zones[3].owner=0;m.support(1);
  assert.equal(c.hp,62);assert.equal(p.charges,3);assert.equal(p.pack,2);assert.equal(p.mines,2);
  p.mines=0;m.support(.1);assert.equal(p.mines,0);
  m.time=12;m.support(.1);assert.equal(p.mines,2);
});
test('ambulance heals nearby allies and carrier refills an empty inventory',()=>{
  for(const ride of ['medic','carrier']){
    const m=world({ride}),p=m.player,c=p.car,friend=m.actors.find(a=>!a.team&&!a.car&&a.bot);
    spawnAt(c,-24,0);m.syncCrew(c);spawnAt(friend,-26,0);
    friend.health=60;friend.mines=0;m.support(1);
    if(ride==='medic'){assert.equal(friend.health,68);assert.equal(p.healing,8);}
    else{assert.equal(friend.mines,2);assert.equal(friend.health,60);}
  }
});
test('mine arms, respects teams and spawn protection, then damages infantry or vehicles once',()=>{
  const m=world(),p=spawnAt(m.player,-17,0),bot=m.actors.find(a=>a.team&&!a.car);
  assert.ok(m.use(p,'mine'));spawnAt(bot,-16,0);m.support(.1);assert.equal(m.mines.length,1);
  bot.shield=2;m.time=1;m.support(.1);assert.equal(m.mines.length,1);
  m.time=3;m.support(.1);assert.equal(m.mines.length,0);assert.equal(bot.alive,false);
  assert.equal(p.health,100);assert.equal(m.stats.detonations,1);
  spawnAt(p,-61,0);m.time=8;assert.ok(m.use(p,'mine'));
  const c=m.cars.find(c=>c.team&&c.driver);spawnAt(c,-60,0);m.syncCrew(c);c.speed=15;
  const hp=c.hp;m.time=9;m.support(.1);m.support(.1);
  assert.equal(c.hp,hp-526);assert.equal(m.stats.detonations,2);assert.equal(m.mines.length,0);
  p.mines=1;m.time=15;assert.ok(m.use(p,'mine'));m.support(85);assert.equal(m.mines.length,0);
  assert.equal(m.stats.detonations,2);
});
function finishFlight(m){
  for(let i=0;i<65&&m.bolts.length;i++)surgeFly(m,FRONT.step);
  assert.equal(m.bolts.length,0);
}
test('on-foot arc is held, spends energy on misses and hits only the current unobstructed position',()=>{
  const m=world(),p=spawnAt(m.player,-23,0);
  spawnAt(m.actors.find(a=>a.team&&!a.car),-17,0);
  assert.equal(m.arc(),false);assert.equal(p.charges,3);
  const c=m.cars.find(c=>c.team&&c.type==='vector'&&c.driver);
  spawnAt(c,11,0);m.syncCrew(c);
  assert.ok(m.toggleLauncher());assert.equal(m.arc(),false);
  m.time=4;
  const initial=c.hp;
  assert.equal(m.arcTarget(),null);assert.ok(m.arc());assert.equal(p.charges,2);
  assert.equal(m.arc(),false);assert.equal(p.charges,2);
  assert.equal(c.hp,initial);assert.equal(m.bolts.length,1);
  finishFlight(m);assert.equal(c.hp,initial-235);
  m.time=8;assert.ok(m.arc());spawnAt(c,-33,0);m.syncCrew(c);finishFlight(m);
  assert.equal(c.hp,initial-235);assert.equal(p.contacts,1);
  m.time=12;spawnAt(p,2,18);spawnAt(c,39,18);m.syncCrew(c);
  const hp=c.hp;
  assert.equal(m.arcTarget(),null);assert.ok(m.arc());assert.equal(p.charges,0);
  finishFlight(m);assert.equal(c.hp,hp);assert.equal(m.stats.sections,1);
  assert.ok(m.fx.some(f=>f.type==='fall'));
  m.time=16;assert.equal(m.arc(),false);
});
test('on-foot energy stops at protected or friendly vehicles and one tap during draw fires once',()=>{
  const m=world(),p=spawnAt(m.player,-23,0),c=m.cars.find(c=>c.team&&c.driver);
  spawnAt(c,11,0);m.syncCrew(c);c.driver.shield=9;
  const initial=c.hp,ammo=p.kit[p.slot].mag;
  p.reload=9;assert.ok(m.toggleLauncher());assert.equal(p.reload,0);
  m.human(p,FRONT.step,{tap:true,fire:true});assert.equal(m.bolts.length,0);
  m.time=.3;m.human(p,FRONT.step,{});assert.equal(m.bolts.length,1);
  finishFlight(m);assert.equal(c.hp,initial);assert.equal(p.contacts,0);
  m.time=10;m.human(p,FRONT.step,{fire:true});assert.equal(m.bolts.length,0);
  const ally=m.cars.find(c=>!c.team&&!c.driver);
  spawnAt(ally,-6,0);assert.ok(m.arc());finishFlight(m);
  assert.equal(ally.hp,ally.max);assert.equal(c.hp,initial);assert.equal(p.contacts,0);
  assert.equal(p.kit[p.slot].mag,ammo);m.change(p.slot);assert.equal(p.launcher,false);
  m.toggleLauncher();m.board(p,ally);assert.equal(p.launcher,false);
});
test('CPU energy telegraphs, commits to a direction and cannot follow a departing vehicle',()=>{
  const m=world(),a=spawnAt(m.actors[3],-23,0);
  const c=m.cars.find(c=>c.team&&c.driver&&c.type==='vector');
  m.time=5;spawnAt(c,11,0);m.syncCrew(c);
  const health=c.hp;assert.ok(m.arc(a));
  assert.equal(a.launcher,true);assert.equal(m.bolts.length,0);
  spawnAt(c,-43,0);m.syncCrew(c);m.time=5.43;m.bot(a,FRONT.step);
  assert.equal(m.bolts.length,1);assert.equal(a.charges,2);
  finishFlight(m);assert.equal(c.hp,health);
  m.time=5.82;m.bot(a,FRONT.step);assert.equal(a.launcher,false);
});
test('Arc gallery and held models stay in budget, colored, finite and animated without new geometry',()=>{
  let size=0;
  for(const held of [false,true]){
    const shell=new SaltMesh();saltLauncher(shell,held);
    const {xyz,rgb}=shell.pack();
    assert.ok(xyz.every(Number.isFinite));assert.equal(rgb.length*3,xyz.length);
    assert.ok(xyz.length>size&&xyz.length/9<14000);size=xyz.length;
    assert.ok(new Set(rgb).size>80);
  }
  const vec=()=>({set(x,y,z){this.x=x;this.y=y;this.z=z;}});
  const rig={rotation:vec(),position:vec()},p=world().player;
  p.raised=0;p.blast=2;
  saltArcPose(rig,p,0,1);const raised=rig.position.y;
  saltArcPose(rig,p,1,1);const idle=rig.position.z;assert.ok(rig.position.y>raised);
  saltArcPose(rig,p,2,1);assert.ok(rig.position.z>idle);
  saltArcPose(rig,p,2,0);assert.equal(rig.position.z,idle);
});
test('vector recharge, wreck, occupant exit, effect expiry and fleet return',()=>{
  const m=world({ride:'vector'}),p=m.player,c=m.cars.find(c=>c.team&&c.type==='vector'&&c.driver);
  spawnAt(p.car,-25,0);spawnAt(c,19,0);m.syncCrew(p.car);m.syncCrew(c);
  const former=c.riders.slice();
  m.time=4;assert.equal(m.arc(),true);assert.equal(m.arc(),false);
  assert.equal(p.charges,3);m.time=8;assert.ok(m.arc());assert.equal(p.vehicles,0);
  assert.equal(c.hp,c.max-650);assert.ok(c.hp>0);
  m.drain(c,c.hp,p);assert.equal(p.vehicles,1);
  assert.equal(c.hp,0);assert.equal(c.riders.length,0);assert.ok(former.every(a=>a.car===null&&a.health===55));
  assert.ok(m.fx.some(f=>f.type==='wreck'));assert.ok(m.fx.some(f=>f.type==='ion'));
  m.tick=29*30-1;m.step();assert.equal(c.hp,c.max);assert.ok(!m.fx.some(f=>f.type==='wreck'));check(m);
});
test('hot sector rotates, respects commands and requires twelve uninterrupted seconds',()=>{
  const m=world(),s=m.surge,z=m.zones[3],p=m.player;
  m.time=SURGE.first-.1;surgeTick(m,.1,SALT.radius);assert.equal(s.id,-1);
  m.time=SURGE.first;surgeTick(m,.1,SALT.radius);assert.equal(s.id,3);
  assert.equal(m.focus,z);m.order(5);assert.equal(m.focus.id,5);assert.equal(m.assign(m.actors[1]),5);
  assert.equal(m.assign(m.actors[8]),3);assert.equal(m.assign(m.actors[FRONT.teamSize+8]),3);
  Object.assign(z,{owner:0,busy:false,count:[1,0]});spawnAt(p,z.x,z.z);
  surgeTick(m,10,SALT.radius);assert.equal(s.progress,10);
  z.busy=true;surgeTick(m,.1,SALT.radius);assert.equal(s.progress,0);
  z.busy=false;surgeTick(m,11.9,SALT.radius);assert.equal(m.tickets[1],FRONT.tickets);
  surgeTick(m,.1,SALT.radius);assert.equal(m.tickets[1],FRONT.tickets-SURGE.bonus);assert.equal(p.points,120);
  assert.equal(s.id,-1);assert.deepEqual(s.wins,[1,0]);
  m.time=s.until;surgeTick(m,.1,SALT.radius);assert.ok(s.id>=0&&s.id!==3);
  m.time=s.until;surgeTick(m,.1,SALT.radius);assert.equal(s.id,-1);
  assert.equal(m.tickets[1],FRONT.tickets-SURGE.bonus);
});
test('rescue is interruptible, refunds one ticket, keeps inventory and cannot be chained',()=>{
  const m=world(),p=spawnAt(m.player,-23,0),b=spawnAt(m.actors[1],-21,0);
  const enemy=m.actors[FRONT.teamSize];m.time=5;b.charges=1;
  m.hurt(b,100,enemy);assert.equal(m.tickets[0],FRONT.tickets-1);assert.equal(surgePatient(m,p),b);
  assert.equal(surgePatient(m,enemy),null);m.human(p,.6,{aid:true});
  m.human(p,.1,{});assert.equal(p.aid,0);assert.equal(p.patient,null);
  for(let i=0;i<38;i++)m.human(p,FRONT.step,{aid:true});
  assert.equal(b.alive,false);m.human(p,FRONT.step,{aid:true});
  assert.equal(b.alive,true);assert.equal(b.health,55);assert.equal(b.charges,1);
  assert.equal(p.rescues,1);assert.equal(p.points,90);assert.equal(m.tickets[0],FRONT.tickets);
  m.hurt(b,120,enemy);assert.equal(b.alive,true);
  m.time=7;m.hurt(b,120,enemy);assert.equal(surgePatient(m,p),null);
  m.spawn(b,m.zones[0]);assert.equal(b.revived,false);
});
test('rescue requires a clear path and an unexpired respawn clock',()=>{
  const m=world(),p=spawnAt(m.player,-23,0),b=spawnAt(m.actors[1],-21,0);
  m.time=3;m.hurt(b,100,m.actors[FRONT.teamSize]);
  m.map=Object.create(map);m.map.clear=()=>false;
  assert.equal(surgePatient(m,p),null);m.map=map;
  surgeAid(m,p,true,.5,FRONT.tickets);assert.equal(p.patient,b);
  m.time=b.respawn;assert.equal(surgeAid(m,p,true,1,FRONT.tickets),false);assert.equal(p.patient,null);
});
test('Frontline CPU profiles accelerate default combat without acquiring protected or hidden actors',()=>{
  const m=world(),p=spawnAt(m.player,-23,0),a=spawnAt(m.actors.find(a=>a.team&&!a.car),-3,0);
  assert.ok(m.ai.interval+m.ai.jitter/2<.2);assert.ok(m.ai.accuracy>=.4);
  p.shield=6;m.scan(a);assert.notEqual(a.target,p);
  m.time=8;m.scan(a);assert.equal(a.target,p);assert.ok(a.reactAt>m.time);
  m.map=Object.create(map);m.map.clear=()=>false;m.scan(a);assert.equal(a.target,null);
  assert.ok(world({difficulty:'easy'}).ai.accuracy<m.ai.accuracy);
  assert.ok(world({difficulty:'hard'}).ai.accuracy>m.ai.accuracy);
});
test('effects memory cap protects bursts during busy frames',()=>{
  const m=world();m.effect('wreck',m.cars[0],4.8);
  for(let i=0;i<250;i++)m.effect('dust',m.cars[i%24],.55);
  assert.ok(m.fx.length<=112);assert.ok(m.fx.some(f=>f.type==='wreck'));
  step(m,160);
  assert.ok(!m.fx.some(f=>f.type==='wreck'));
});
test('a match ends on zero tickets, time, or a tie and cannot keep ticking',()=>{
  for(const [left,right,result] of [[0,10,1],[FRONT.tickets,0,0],[20,20,-1],[25,19,0]]){
    const m=world();
    m.tickets=[left,right];if(left&&right)m.tick=FRONT.seconds*30-1;
    m.step();assert.equal(m.winner,result);
    const t=m.tick;m.step({forward:1});assert.equal(m.tick,t);
  }
});

const sampleHall=()=>map.blocks.find(b=>b.type==='hall'&&b.area===0&&b.w===13&&b.z<0);
function faceHall(m){
  const b=sampleHall(),p=m.player;
  spawnAt(p,b.x,b.z+24);p.yaw=-Math.PI/2;p.pitch=.06;
  return b;
}
test('a delayed impact opens a passable central bay and a second hit removes surviving sections',()=>{
  const m=world(),b=faceHall(m),p=m.player;
  const pass=()=>map.clear(b.x,b.y+1,b.z+6,b.x,b.y+1,b.z-6);
  assert.equal(pass(),false);assert.ok(m.toss());assert.equal(m.toss(),false);
  assert.equal(p.grenades,1);step(m,15);assert.equal(map.modified.size,0);
  step(m,1);assert.equal(m.orbs.length,0);assert.equal(b.parts.length,2);
  assert.equal(pass(),true);assert.equal(map.blocked(b.x,b.z,2.37),false);
  assert.ok(map.blocked(b.x-5,b.z));
  assert.ok(m.fx.some(f=>f.type==='fall'&&!f.full));
  assert.ok(m.fx.some(f=>f.type==='burst'));
  p.yaw+=.2;m.toggleLauncher();step(m,9);assert.ok(m.arc());finishFlight(m);assert.deepEqual(b.parts,[]);
  assert.equal(map.blocked(b.x-5,b.z),false);
  assert.equal(m.stats.sections,1);assert.equal(m.stats.collapsed,1);
  assert.ok(m.fx.some(f=>f.type==='fall'&&f.full));
  const car={x:b.x,z:b.z+8};
  for(let i=0;i<16;i++)map.move(car,0,-1,2.37);
  assert.equal(car.z,b.z-8);
});
for(const [kmh,expect] of [[55,'intact'],[74,'partial'],[116,'gone']]){
  test('game vehicle collision at '+kmh+' km/h gives '+expect,()=>{
    const m=world({ride:'scout'}),p=m.player,c=p.car,b=sampleHall();
    spawnAt(c,b.x,b.z+b.d/2+c.r+.04);
    c.yaw=-Math.PI/2;c.speed=kmh/3.6;m.syncCrew(c);
    m.steer(p,1/30,1,0,false);
    assert.equal(b.parts===undefined?'intact':b.parts.length?'partial':'gone',expect);
    assert.equal(m.stats.crashes,expect==='intact'?0:1);
    assert.ok(!map.blocked(c.x,c.z,c.r));
    assert.equal(m.map.solid(c.x,c.z,c.r),null);
  });
}
test('all structural categories persist until reset while rocks, shoreline and crossings stay fixed',()=>{
  const m=world();
  for(const type of ['hall','cargo','silo','mast','turbine','wall']){
    const b=map.blocks.find(v=>v.type===type);
    assert.ok(m.fracture(b,b.x,b.z,m.player,'arc'));
    if(type!=='wall'){
      assert.ok(b.parts.length);
      assert.equal(map.breakAt(b,b.x,b.z),null);
      const rest=b.parts[0];assert.ok(map.breakAt(rest,rest.x,rest.z).full);
    }
    assert.ok(!map.solid(b.x,b.z));
  }
  const rock=map.blocks.find(b=>b.type==='rock');
  assert.equal(map.breakAt(rock,rock.x,rock.z,true),null);
  assert.equal(map.modified.size,6);assert.ok(map.blocked(0,188));assert.ok(!map.blocked(0,0));
  const next=world();assert.equal(next.map.modified.size,0);
  assert.ok(map.blocked(sampleHall().x,sampleHall().z));
});
test('only local route edges change and a rematch restores routes without another Dijkstra build',()=>{
  const m=world(),b=sampleHall(),node=map.nodeAt(b);
  const ids=map.nodes,revision=map.tileVersions.slice();
  assert.ok(map.flows.every(flow=>flow[node]===-1));
  m.fracture(b,b.x,b.z,m.player,'drive',true);
  let ticks=0;
  while(map.queue.length&&ticks++<120)map.advanceRoutes();
  assert.equal(map.queue.length,0);
  assert.ok(map.flows.every(flow=>flow[node]>=0));
  assert.equal(map.tileVersions.filter((v,i)=>v!==revision[i]).length,1);
  map.restore();assert.equal(map.nodes,ids);assert.ok(map.flows.every(flow=>flow[node]===-1));
  for(const [i,flow] of map.flows.entries())assert.deepEqual(flow,map.routingBase.flows[i]);
});
test('repeated destruction never duplicates edges, leaves stale solids or changes fixed scenery',()=>{
  world();const b=map.blocks.filter(b=>b.type!=='rock');
  for(const item of b)assert.ok(map.breakAt(item,item.x,item.z,true));
  assert.equal(map.modified.size,b.length);
  let count=0;while(map.queue.length&&count++<6000)map.advanceRoutes();
  assert.equal(map.queue.length,0);
  for(const q of map.cells)for(const block of q)assert.equal(block.type,'rock');
  for(const e of map.edges){
    const seen=new Set();
    for(let i=0;i<e.length;i+=2){assert.ok(!seen.has(e[i]));seen.add(e[i]);}
  }
  map.restore();assert.ok(map.cells.every((v,i)=>v===map.originalCells[i]));
});
test('render stream reuses storage and keeps finite normals, moving vertices and indices across a collapse',()=>{
  const m=world(),b=faceHall(m),stream=new SaltStream();
  const camera={x:b.x,y:22,z:b.z+29,pitch:0,yaw:-Math.PI/2,fov:1.12,aspect:16/9};
  const {tiles}=saltTiles(map),tile=tiles.find(t=>t.blocks.includes(b));
  const orig=tile.make(true);
  const ground=saltGround(map);
  saltGround(map,tiles);
  assert.equal(tiles.reduce((n,t)=>n+t.land.xyz.length,0),ground.xyz.length);
  m.toss();step(m,16);
  const changed=tile.make(true);
  assert.notEqual(changed.xyz.length,orig.xyz.length);
  const a=saltMoving(m,camera,false,stream);
  assert.ok(a.xyz.length>100&&a.xyz.every(Number.isFinite));
  assert.equal(a.xyz.length,a.rgb.length*3);
  const other=saltMoving(m,camera,true,stream);
  assert.equal(a.xyz.buffer,other.xyz.buffer);
  assert.ok(other.xyz.every(Number.isFinite));
  map.restore();assert.deepEqual(tile.make(true),orig);
});
test('a second collapse only animates the surviving bays and never redraws the old roof',()=>{
  const m=world(),b=faceHall(m);
  m.fracture(b,b.x,b.z,m.player,'arc');
  const previous=b.parts,first=m.fx.at(-1);
  assert.equal(previous.length,2);
  assert.ok(Math.abs(first.w+(previous[0].w+previous[1].w)-b.w)<1e-6);
  assert.equal(first.x,b.x);
  m.fracture(previous[0],previous[0].x,b.z,m.player,'arc');
  const f=m.fx.at(-1);
  assert.ok(f.full);assert.equal(f.remnants,previous);
  const stream=new SaltStream();
  saltFall(stream,f,0,true);
  const xyz=stream.pack().xyz;
  assert.ok(xyz.length>0);
  for(let i=0;i<xyz.length;i+=3)assert.ok(Math.abs(xyz[i]-b.x)>first.w*.45);
});
test('wind, mast and silo tops fall once and leave the correct low base for a second impact',()=>{
  const m=world(),stream=new SaltStream();
  for(const type of ['mast','turbine','silo']){
    const b=map.blocks.find(v=>v.type===type);
    m.fracture(b,b.x,b.z,m.player,'arc');
    const f=m.fx.at(-1),base=b.parts[0];
    assert.equal(f.shape,type);assert.equal(f.base,base.h);
    for(const t of [0,.05,.28,.75,1.07,1.82,2]){
      stream.count=0;saltFall(stream,f,t,true);
      const xyz=stream.pack().xyz;
      assert.ok(xyz.every(Number.isFinite));
      if(t===2)assert.equal(xyz.length,0);
      if(t<1)assert.ok(xyz.length>0);
    }
    m.fracture(base,b.x,b.z,m.player,'arc');
    assert.equal(m.fx.at(-1).shape,'stump');
    assert.equal(m.fx.at(-1).h,base.h);
  }
});
test('camera and minimap headings agree in all directions, including a moving vehicle',()=>{
  const m=world({ride:'vector'}),v={orbit:0,tilt:0,motion:1,ads:false,fov:75};
  for(const yaw of [0,-Math.PI/2,Math.PI/2,Math.PI]){
    m.player.car.yaw=yaw;
    const c=saltCamera(m,v,1/30);
    const test=saltProject(c,800,600,{x:c.x+12*Math.cos(yaw),z:c.z+12*Math.sin(yaw),y:c.y+12*Math.tan(c.pitch)});
    assert.ok(Math.abs(test.x-400)<.0001&&Math.abs(test.y-300)<.0001);
  }
});
test('software raster clips near-plane triangles, depth tests opaque surfaces and reuses buffers',()=>{
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
  const r=new SaltRaster({getContext:()=>ctx});
  const eye={x:0,y:0,z:0,pitch:0,yaw:0,fov:1.1};
  r.begin(48,48,eye);const base=r.depth;
  const draw=(x,color)=>r.draw({xyz:[x,-1,-1,x,-1,1,x,1,0],rgb:color});
  draw(2,[248,30,30]);const center=r.pixels[24*48+24];
  assert.ok(center!==0);draw(3,[1,174,1]);assert.equal(r.pixels[24*48+24],center);
  r.begin(48,48,eye);assert.equal(base,r.depth);assert.ok(r.depth.every(d=>d===0));
  r.draw({xyz:[-1,0,-1,2,-1,0,2,1,1],rgb:[45,233,54]});
  assert.ok(r.depth.every(Number.isFinite));assert.ok(r.depth.some(d=>d>0));r.finish();
});
test('full CPU match ends with functioning supply, transport, control point and arc activity',()=>{
  const m=world({auto:true});
  while(!m.finished&&m.tick<=FRONT.seconds*30){
    m.step();m.events.length=0;
    if(m.tick%300===0)check(m);
  }
  assert.ok(m.finished&&m.tick<=FRONT.seconds*30);
  assert.ok(m.stats.rides>64&&m.stats.arrivals>0);
  assert.ok(m.stats.downs>0&&m.stats.caps>0);
  assert.ok(m.stats.detonations>0&&m.stats.healing>0&&m.stats.throws>0);
  assert.ok(m.stats.arcs>0&&m.stats.wrecks>0);
  assert.ok(m.stats.sections+m.stats.collapsed>0);
  assert.ok(m.tickets.every(v=>v>=0));check(m);
});
test('classic and Frontline share a navigation entry in the offline and hosted builds',()=>{
  for(const file of ['index.html','BREACH.html']){
    const html=fs.readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
    assert.match(html,/id="frontGate" href="\?mode=frontline"/);
    assert.match(html,/id="frontPlay"/);
    if(file==='BREACH.html'){
      assert.match(html,/class FrontMatch/);assert.match(html,/function openFront/);
      assert.doesNotMatch(html,/import\(['"]\.\//);
    }
  }
});
