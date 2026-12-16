import test from 'node:test';
import assert from 'node:assert/strict';
import {Ashfall,ASH} from '../dist/ashfall.js';
import {Saltwind} from '../dist/saltwind.js';
import {FRONT,FrontMatch} from '../dist/front-match.js';
import {FRONT_ARMS,FRONT_MAIN,FRONT_SIDE,FRONT_SERIES} from '../dist/front-kit.js';
import {WEAPONS} from '../dist/core.js';
import {LEVELS} from '../dist/maps.js';
import {SaltMesh,saltGround,saltTiles} from '../dist/front-art.js';
import {FRONT_PITS,frontDig,frontGroundEdit} from '../dist/front-earth.js';
import {frontFire,frontOrdnance,frontBurst,frontSeat,frontImpact} from '../dist/front-drive.js';
import {terrainRelief} from '../dist/terrain.js';

const ash=new Ashfall(),salt=new Saltwind();
const match=(opts={},map=ash)=>new FrontMatch(map,{seed:7,ride:'foot',...opts});
const at=(map,x,z)=>({x,z,y:map.height(x,z)});
const place=(g,a,x,z)=>Object.assign(a,at(g.map,x,z),{shield:0,yaw:0,pitch:0});
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' vs '+b);

test('both HQs and all flags route to every Ashfall flag at tank clearance',()=>{
  assert.equal(ASH.zones.length,7);
  for(const from of [...ASH.bases,...ASH.zones])for(const goal of ASH.zones){
    let a=from;
    for(const b of ash.trail(from,goal.id,FRONT.rides.vector.r)){
      const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)));
      for(let i=0;i<=n;i++)assert.ok(!ash.blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,2.37));
      a=b;
    }
    assert.equal(a,goal);
  }
});
test('trench spawn is below the parapet and crossings are continuous',()=>{
  const g=match(),p=g.player;
  assert.equal(g.zones[3].name,'무인지대');assert.equal(p.home,1);
  assert.ok(ash.cuts.length>=100&&ash.pits.length>=300);
  assert.ok(ash.height(p.x,p.z-5)-p.y>2);
  assert.ok(!ash.clear(p.x,p.y+1.4,p.z,p.x,p.y+1.4,p.z-8));
  assert.ok(ash.clear(p.x,p.y+1.4,p.z,p.x+10,p.y+1.4,p.z));
  for(let x=-655;x<655;x+=2)assert.ok(Math.abs(ash.height(x+2,0)-ash.height(x,0))<.7);
  for(const spawn of [0,1,2])for(const ride of ['foot',...Object.keys(FRONT.rides)]){
    const a=match({spawn,ride}).player;
    assert.equal(a.car?.type||'foot',ride);
    assert.ok(!ash.blocked(a.x,a.z,a.car?.r||.44));close(a.y,ash.height(a.x,a.z));
  }
});
test('wood, posts, supports and UVs stay in their tile and disappear with the floor',()=>{
  const g=match(),p=g.player,{tiles}=saltTiles(ash);
  let detailed=0,near=null;
  for(const t of tiles)if(t.boards){
    const batch=t.boards(true),v=batch.xyz;
    detailed+=v.length;
    if(v.length)assert.equal(batch.uv.length,v.length/3*2);
    for(let i=0;i<v.length;i+=3){
      if(!(Math.abs(v[i]-t.x)<57&&Math.abs(v[i+2]-t.z)<57&&Math.abs(v[i+1])<160))
        assert.fail('trench timber transformed outside its tile');
    }
    if(Math.abs(t.x-p.x)<50&&Math.abs(t.z-p.z)<50)near=t;
  }
  assert.ok(detailed>100000&&near);
  const before=near.boards(true).xyz.length;
  frontDig(g,{...p},'c4');assert.ok(near.boards(true).xyz.length<before);
  ash.restore();assert.equal(near.boards(true).xyz.length,before);
});
for(const map of [ash,salt]){
  test(map.rules.id+' keeps persistent blast geometry watertight at four tile corners and restores clean batches',()=>{
    const g=match({},map),x=-300,z=0,spot=at(map,x,z);
    const {tiles}=saltTiles(map);
    const active=tiles.filter(t=>Math.abs(x-t.x)===50&&Math.abs(z-t.z)===50);
    assert.equal(active.length,4);
    saltGround(map,map.trench?active:tiles);
    const before=active.map(t=>t.land);
    const home=place(g,g.player,x,z);
    assert.ok(frontDig(g,spot,'c4'));
    assert.ok(map.height(x,z)<spot.y-2.7);close(home.y,map.height(x,z));
    assert.ok(map.earth.cells.size<=16);assert.ok(map.earth.sample(x+9,z)>0);
    assert.equal(map.earth.sample(x+19,z),0);
    for(const t of active){
      frontGroundEdit(map,t,SaltMesh);assert.notEqual(t.land,t.cleanLand);
      for(const geo of [t.land,t.horizon]){
        let corner=false;
        for(let i=0;i<geo.xyz.length;i+=3){
          const a=geo.xyz[i],b=geo.xyz[i+1],c=geo.xyz[i+2];
          if(a===x&&c===z)corner=true;
          if(!Number.isFinite(a+b+c))assert.fail('non-finite ground mesh');
          if(Math.abs(a-x)<10&&Math.abs(c-z)<10)close(b,map.height(a,c));
        }
        assert.ok(corner);
      }
      const cached=t.land;frontGroundEdit(map,t,SaltMesh);assert.equal(t.land,cached);
    }
    frontDig(g,at(map,x,z),'c4');assert.ok(map.earth.sample(x,z)<-4);
    assert.ok(map.earth.sample(x,z)>=Math.fround(-4.8));
    map.restore();assert.equal(map.earth.count,0);close(map.height(x,z),spot.y);
    for(const [i,t] of active.entries()){
      frontGroundEdit(map,t,SaltMesh);assert.equal(t.land,before[i]);assert.equal(t.rubble,null);
    }
  });
  test(map.rules.id+' resolves each blast profile, bounds the depth and clears on a rematch',()=>{
    const g=match({},map);
    for(const name of Object.keys(FRONT_PITS)){
      const origin=at(map,-360,0);
      assert.ok(frontDig(g,origin,name));assert.ok(map.height(origin.x,origin.z)<origin.y-1.1);
      map.restore();
    }
    assert.equal(frontDig(g,{x:-360,z:0,y:300},'arc'),false);
    assert.equal(frontDig(g,at(map,850,0),'wreck'),false);
    if(!map.trench){
      assert.equal(frontDig(g,at(map,0,143),'c4'),false);
      assert.equal(frontDig(g,at(map,0,0),'c4'),false);assert.equal(map.earth.sample(0,0),0);
      assert.ok(frontDig(g,at(map,32,0),'c4'));assert.ok(map.earth.sample(32,0)>=-.9);
    }
    match({},map);assert.equal(map.earth.cells.size,0);
  });
}
test('classic ground types have a bowl, a raised edge and a deeper second impact',()=>{
  for(const level of Object.keys(LEVELS)){
    const f=terrainRelief(level);
    assert.ok(f.dig(3,7));const low=f.sample(3,7);
    assert.ok(low<-.45);assert.ok(f.sample(3+f.pits[0].r*.75,7)>.025);
    assert.equal(f.sample(7,7),0);assert.ok(f.dig(3,7));assert.ok(f.sample(3,7)<low);
  }
});
test('new loadouts stay exclusive, retain spent inventory and apply in a vehicle or on respawn',()=>{
  assert.equal(Object.keys(FRONT_SERIES).length,5);
  for(const [id,w] of Object.entries(FRONT_SERIES)){
    assert.ok(!Object.hasOwn(WEAPONS,id));
    assert.equal(FRONT_MAIN.includes(id),!w.side);assert.equal(FRONT_SIDE.includes(id),!!w.side);
  }
  const g=match({weapon:'lark',side:'flint'}),p=g.player;
  const input={forward:0,right:0,tap:true};
  g.step(input);for(let i=0;i<12;i++)g.step();
  assert.equal(p.kit.lark.mag,24);assert.equal(p.burst,0);
  p.kit.lark.stock=3;g.fill(p);assert.ok(p.reload);
  assert.ok(g.changeLoadout('briar','pistol','dynamite'));assert.equal(p.reload,0);
  assert.deepEqual(Object.keys(p.kit),['briar','pistol']);assert.equal(p.gadget,'dynamite');
  assert.equal(g.changeLoadout('flint','flint','c4'),false);assert.equal(p.slot,'briar');
  assert.ok(g.changeLoadout('lark','flint','c4'));assert.deepEqual(p.kit.lark,{mag:24,stock:3});
  g.change('flint');assert.ok(g.changeLoadout('morrow','pistol','dynamite'));assert.equal(p.slot,'pistol');
  g.hurt(Object.assign(p,{shield:0}),100,g.actors[FRONT.teamSize]);assert.equal(p.alive,false);
  assert.ok(g.changeLoadout('bastion','flint','c4'));g.redeploy(p);
  assert.ok(p.alive);assert.equal(p.slot,'bastion');assert.equal(p.kit.bastion.mag,96);
  const driver=match({ride:'carrier'});assert.ok(driver.changeLoadout('morrow','flint','dynamite'));
  assert.equal(driver.player.car.type,'carrier');driver.exit(driver.player);
  assert.equal(driver.player.slot,'morrow');assert.equal(driver.player.gadget,'dynamite');
});
test('scatter uses one round, and changing type cancels unfinished bursts',()=>{
  const g=match({weapon:'briar'}),p=g.player;
  g.shoot(p);assert.equal(p.kit.briar.mag,FRONT_ARMS.briar.mag-1);
  assert.equal(g.fx.filter(e=>e.type==='line').length,9);
  g.changeLoadout('lark','flint','dynamite');g.time=1;g.shoot(p);
  assert.equal(p.burst,2);g.change('flint');assert.equal(p.burst,0);
  g.tick=30;for(let i=0;i<15;i++)g.step({fire:true});
  assert.ok(p.kit.flint.mag<18);
});
test('C4 waits for a second input, dynamite uses game time and switching choices cannot refill either',()=>{
  const g=match(),p=g.player;assert.ok(g.special());const a=g.chargesOnMap[0];
  assert.equal(a.kind,'c4');assert.equal(p.special.c4,0);
  g.time=40;frontOrdnance(g,.03);assert.equal(g.stats.craters,0);
  assert.ok(g.special());frontOrdnance(g,.03);assert.equal(g.stats.c4,1);assert.equal(g.chargesOnMap.length,0);
  assert.ok(g.map.height(a.x,a.z)<a.y-2);assert.equal(g.special(),false);
  g.changeLoadout('briar','pistol','dynamite');assert.ok(g.special());
  g.time=42;frontOrdnance(g,.03);assert.equal(g.stats.dynamite,0);
  g.time=43;frontOrdnance(g,.03);assert.equal(g.stats.dynamite,1);assert.equal(g.stats.craters,2);
  g.changeLoadout('ar','pistol','c4');assert.equal(g.special(),false);assert.equal(p.special.dynamite,1);
});
test('heavy bursts change both structural collision and the floor, with no friendly damage',()=>{
  const g=match(),p=g.player,b=ash.blocks.find(b=>b.type==='hall');
  const center=at(ash,b.x,b.z);place(g,p,b.x,b.z-b.d/2-.8);
  const h=p.health;frontBurst(g,p,center,'c4');
  assert.ok(b.parts);assert.equal(p.health,h);assert.ok(ash.earth.sample(b.x,b.z)<-2);
});
test('tank has a moving primary projectile, separate secondary cooldown and a visible terrain impact',()=>{
  const g=match({ride:'vector'}),p=g.player,c=p.car;g.time=6;
  place(g,c,-347,0);g.syncCrew(c);
  assert.equal(c.max,1840);assert.ok(frontFire(g,p,0,-.14));
  assert.equal(frontFire(g,p,0,-.14),false);assert.equal(c.arcAt,0);
  assert.equal(g.shells.length,1);assert.equal(g.stats.craters,0);
  for(let i=0;i<12;i++)frontOrdnance(g,1/30);
  assert.equal(g.shells.length,0);assert.equal(g.stats.cannons,1);assert.equal(g.stats.craters,1);
});
test('mounted fire uses the driver, hits the closest opposing car and cools after sustained fire',()=>{
  for(const ride of ['carrier','scout']){
    const g=match({ride}),p=g.player,c=p.car,v=g.cars.find(q=>q.team&&q.driver);
    g.time=6;place(g,c,-330,0);place(g,v,-298,0);g.syncCrew(c);g.syncCrew(v);
    const pitch=Math.atan2(v.y+1.3-frontSeat(c),32);
    assert.equal(frontImpact(g,c,0,Math.tan(pitch),80).car,v);
    const passenger=g.actors.find(a=>a.car&&a.car.driver!==a);
    assert.ok(passenger);assert.equal(frontFire(g,passenger,0,0),false);
    assert.ok(frontFire(g,p,0,pitch));assert.ok(v.hp<v.max);
    for(let i=0;i<30&&c.overheat===0;i++){g.time+=.15;frontFire(g,p,0,.4);}
    assert.ok(c.overheat>g.time);assert.equal(frontFire(g,p,0,pitch),false);
    g.tick=Math.ceil(g.time*30);for(let i=0;i<85;i++)g.step();
    assert.ok(c.heat<.1);assert.ok(c.mainAt<=g.time);
  }
});
test('zoom cancels hull rotation without disabling steering or touch-up input',()=>{
  const g=match({ride:'vector'}),p=g.player,c=p.car,initial=c.yaw;
  g.human(p,FRONT.step,{forward:1,right:1,ads:true,orbit:.3,tilt:.1,fire:true});
  assert.notEqual(c.yaw,initial);close(c.turret,initial+.3);close(g.shells[0].yaw,c.turret);
  g.human(p,FRONT.step,{forward:1,right:1,ads:false,orbit:.2,tilt:0});
  close(c.turret,c.yaw+.2);
});
test('medical vehicle helps allies and has a recovery period',()=>{
  const g=match({ride:'medic'}),p=g.player,q=g.actors.find(a=>!a.team&&a!==p&&!a.car);
  place(g,q,p.x+4,p.z);q.health=30;
  assert.ok(frontFire(g,p,0,0));assert.ok(q.health>30);assert.equal(frontFire(g,p,0,0),false);
});
test('opposing cars lose health once on contact, slow down and cannot farm the collision',()=>{
  const g=match({ride:'vector'}),c=g.player.car,v=g.cars.find(q=>q.team&&q.driver);
  g.time=7;place(g,c,-347,0);place(g,v,-343.9,0);c.speed=18;v.speed=0;g.syncCrew(c);g.syncCrew(v);
  g.separate();assert.ok(c.hp<c.max&&v.hp<v.max);assert.ok(c.speed<10);assert.equal(g.stats.rams,1);
  const hp=v.hp;v.x=c.x+3;c.speed=18;g.separate();assert.equal(v.hp,hp);
});
test('vehicle contacts require opposing teams and closing speed',()=>{
  const g=match({ride:'scout'}),c=g.player.car;
  const enemy=g.actors.find(e=>e.team&&!e.car),ally=g.actors.find(e=>!e.team&&!e.car&&e!==g.player);
  g.time=6;place(g,c,-347,0);g.syncCrew(c);
  for(const [q,speed] of [[ally,17],[enemy,3],[enemy,-15],[enemy,13]]){
    place(g,q,c.x+2,c.z);c.speed=speed;g.separate();
    if(q===ally||speed!==13)assert.equal(q.health,100);
  }
  assert.ok(enemy.health<100);assert.equal(g.stats.runovers,1);
});
