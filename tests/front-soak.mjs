// Paced full-match soak. Run "node tests/front-soak.mjs 15 73" for a
// fifteen minute sample beginning with seed 73. Logs one line per minute.
// Unlike the accelerated season, this exercises repeated clock catch-up,
// respawn, the two map instances and snapshot recycling over wall time.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {FrontMatch,FRONT} from '../dist/front-match.js';
import {FRONT_FOUNDATION} from '../dist/front-earth.js';
import {FRONT_LIVERIES} from '../dist/front-livery.js';
import {frontRanking} from '../dist/front-roster.js';
import {Ashfall} from '../dist/ashfall.js';
import {Saltwind} from '../dist/saltwind.js';
import {SaltMotion} from '../dist/front-motion.js';
import {Mirage} from '../dist/mirage.js';
import {saltGround,saltTiles,SaltStream,saltMoving} from '../dist/front-art.js';
import {saltScenery} from '../dist/front-sight.js';
import {saltCamera} from '../dist/front-view.js';

const duration=Number(process.argv[2]||15)*60,seed=Number(process.argv[3]||73);
assert.ok(Number.isFinite(duration)&&duration>0&&Number.isSafeInteger(seed));
const start=performance.now(),now=()=>performance.now()-start;
// Optional fourth argument "mirage" alternates the attacking and defending
// map and checks the changing scenery through both detail policies.
const desert=process.argv[4]==='mirage';
const maps=desert?[new Mirage(),new Mirage(true)]:[new Ashfall(),new Saltwind()],motion=new SaltMotion();
const scenes=new Map(),dynamic=new SaltStream();
function checkScene(sample){
  const map=game.map;
  if(!scenes.has(map)){
    const {tiles,bridge}=saltTiles(map);saltGround(map,tiles);
    scenes.set(map,[false,true].map(cpu=>saltScenery(map,tiles,bridge,cpu)));
  }
  const i=totals.cameras++;
  const cam=saltCamera(sample,{overview:false,orbit:.07*Math.sin(i),tilt:0,motion:1,fov:75},FRONT.step);
  cam.aspect=16/9;
  const active=game.zones[game.siege?.open[0]??(i%7)];
  if(i%4<2){
    cam.x=active.x+64*Math.cos(i*.37);cam.z=active.z+64*Math.sin(i*.37);
    cam.y=map.height(cam.x,cam.z)+22;cam.yaw=Math.atan2(active.z-cam.z,active.x-cam.x);
    cam.pitch=-.27;cam.overview=true;
  }
  const scene=scenes.get(map)[i%2];
  const quality=['high','low','ultra'][i%3];
  scene.select(cam,quality);
  assert.ok(scene.terrain.length>0&&scene.props.length>0);
  dynamic.livery=Object.keys(FRONT_LIVERIES)[i%5];
  saltMoving(sample,cam,!!(i%2),dynamic,null,scene.sight,quality);
  assert.ok(dynamic.pack().xyz.every(Number.isFinite));
  totals.maxMoving=Math.max(dynamic.count,totals.maxMoving);
  for(const c of game.cars)if(c.fixed){
    assert.equal(c.x,c.home.x);assert.equal(c.z,c.home.z);
    if(c.retired)assert.ok(!c.driver&&!c.hp);
  }
}
const interval=FRONT.step*1000;
const totals={foundationChecks:0,cameras:0,maxMoving:0,rounds:0,ticks:0,snapshots:0,live:0,down:0,vehicleChecks:0,craters:0,respawns:0,rescues:0,goals:0};
let game,rank,reportAt=60000,frame=0,peakHeap=0,previous,level;
const log=(kind,data)=>console.log(JSON.stringify({kind,seconds:Math.round(now()*.001),...data}));
function launch(){
  const round=totals.rounds;
  level=['normal','hard','easy'][Math.floor(round/2)%3];
  game=new FrontMatch(maps[round%2],{seed:seed+round,auto:true,difficulty:level});
  previous=new Uint8Array(128).fill(1);
  assert.equal(game.map.modified.size,0);assert.equal(game.map.earth.count,0);
  assert.equal(game.actors.length,128);assert.equal(game.cars.length,desert?60:24);
  rank=[...frontRanking(game,0),...frontRanking(game,1)];
  assert.equal(new Set(rank).size,128);
  assert.ok(rank.every((a,i)=>a.bot&&a.id===i&&a.team===(i>=64?1:0)));
  log('round',{map:game.map.rules.id,seed:seed+round,level});
}
function inspect(){
  const sample=motion.sample(game,.45,FRONT.step);
  assert.equal(sample.actors.length,128);
  assert.equal(sample.player,sample.actors[0]);
  assert.ok(game.fx.length<=112&&game.mines.length<384);
  assert.ok(game.tickets.every(x=>Number.isFinite(x)&&x>=0&&x<=FRONT.tickets));
  assert.ok(game.time<=FRONT.seconds+.01);
  for(const a of game.actors){
    const p=sample.actors[a.id];
    assert.equal(p.id,a.id);assert.ok(Number.isFinite(p.x+p.y+p.z+p.yaw+a.health+a.points));
    assert.equal(a.health>0,a.alive);
    if(!a.alive){totals.down++;continue;}
    assert.equal(game.map.blocked(a.x,a.z,a.car?.r??.44),false,
      'actor '+a.id+' in solid at '+game.time);
    if(a.car){assert.ok(a.car.riders.includes(a));assert.equal(a.car.team,a.team);}
    if(a.goal>=0)assert.ok(a.goal<7);
    totals.live++;
  }
  for(const c of game.cars){
    assert.equal(game.map.blocked(c.x,c.z,c.r),false,'car '+c.id+' in solid at '+game.time);
    assert.equal(c.riders[0]??null,c.driver);
    assert.ok(c.riders.length<=c.seats&&c.riders.every(a=>a.car===c&&a.alive));
    assert.ok(Number.isFinite(c.x+c.y+c.z+c.speed+c.yaw+c.turret+c.heat));
    assert.ok(c.hp>=0&&c.hp<=c.max);
    totals.vehicleChecks++;
  }
  // Rotate the boundary sample each second so the full run exercises seams
  // and fractional coordinates around every pad under actual match traffic.
  const map=game.map,angle=totals.snapshots*2.399963229728653;
  const stable=(x,z)=>{
    assert.equal(map.height(x,z),map.baseHeight(x,z),'displaced pad on '+map.rules.id+' at '+x+','+z);
    totals.foundationChecks++;
  };
  for(const [sites,r] of [[game.zones,FRONT_FOUNDATION.zone],[map.rules.bases,FRONT_FOUNDATION.base]]){
    for(const p of sites){
      stable(p.x,p.z);
      stable(p.x+r*Math.cos(angle),p.z+r*Math.sin(angle));
    }
  }
  for(const p of game.depots)stable(p.x,p.z);
  if(totals.snapshots%5===0||game.finished)checkScene(sample);
  totals.snapshots++;
  peakHeap=Math.max(peakHeap,Math.round(process.memoryUsage().heapUsed/1048576));
}
function finish(){
  totals.craters+=game.stats.craters;totals.goals+=game.stats.caps;totals.rescues+=game.stats.rescues;
  log('result',{map:game.map.rules.id,level,elapsed:Math.ceil(game.time),winner:game.winner,craters:game.stats.craters,downs:game.stats.downs,caps:game.stats.caps,rescues:game.stats.rescues});
}
launch();
while(totals.ticks<Math.ceil(duration/FRONT.step)){
  const behind=now()-totals.ticks*interval;
  if(behind<0){await delay(Math.max(1,Math.min(180,Math.round(5*interval-behind))));continue;}
  if(game.finished){totals.rounds++;launch();}
  motion.capture(game);game.step();game.events.length=0;
  for(const a of game.actors){
    if(!previous[a.id]&&a.alive)totals.respawns++;
    previous[a.id]=Number(a.alive);
  }
  if(game.tick%30===0||game.finished)inspect();
  totals.ticks++;
  if(game.finished)finish();
  if(now()>=reportAt){
    log('heartbeat',{...totals,peakHeap,heap:Math.round(process.memoryUsage().heapUsed/1048576)});
    reportAt+=60000;
  }
  if(++frame%300===0)await delay(1);
}
if(!game.finished)finish();else totals.rounds++;
log('complete',{...totals,peakHeap});
