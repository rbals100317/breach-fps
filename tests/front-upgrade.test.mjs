import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {Saltwind,saltRandom} from '../dist/saltwind.js';
import {SaltMesh,SaltStream,saltTiles} from '../dist/front-art.js';
import {SaltCast,saltOperator,saltFar} from '../dist/front-cast.js';
import {CREW_CARDS} from '../dist/regalia.js';
import {modelFactory} from '../dist/actors.js';
import {SaltShade,SaltContact} from '../dist/front-shadows.js';
import {saltArcCore,saltOrbCase} from '../dist/front-relics.js';
import {SaltRaster} from '../dist/front-software.js';
import {SaltDeck} from '../dist/front-sight.js';
import {saltDesk} from '../dist/front-desk.js';

function surface(width,height,bytes){
  return {width,height,getContext:()=>({
    getImageData:(x,y,w,h)=>({data:bytes.slice(4*y*width,4*(y+h)*width)}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(im){this.presented=im.data.slice();}
  })};
}

test('Accelerated and JS scans agree on colour, foliage masks, fog, grain, resize and reciprocal depth',()=>{
  const rnd=saltRandom(191),noise=n=>Uint8ClampedArray.from({length:n*4},()=>rnd()*255);
  const ground=surface(160,120,noise(160*120)),sheet=surface(64,2048,noise(64*2048));
  const a=new SaltRaster(surface(),ground,sheet),b=new SaltRaster(surface(),ground,sheet);
  assert.ok(a.acceleration);
  b.acceleration=null;
  const cam={x:0,y:0,z:0,yaw:0,pitch:0,fov:1.1};
  const source=a.tex.slice(),atlas=a.atlas.slice();
  for(const [w,h,light] of [[133,87,'day'],[246,153,'sunset'],[127,90,'cloud'],[133,87,'day']]){
    for(const raster of [a,b]){
      raster.setLight(light,ground,sheet);
      if(light==='day'){
        assert.deepEqual(raster.tex,source);assert.deepEqual(raster.atlas,atlas);
      }else{
        assert.notDeepEqual(raster.tex,source);
        for(let i=0;i<atlas.length;i+=7)assert.equal(raster.atlas[i]>>>24,atlas[i]>>>24);
      }
    }
    a.begin(w,h,cam);b.begin(w,h,cam);
    assert.ok(a.scan);assert.ok(!b.scan);
    for(let j=0;j<96;j++){
      const d=j%5===0?115:1+rnd()*28;
      const pos=()=>d*(rnd()*2-1);
      const batch={xyz:new Float32Array([j%7?d:-.6,pos(),pos(),d*1.46,pos(),pos(),d*.42,pos(),pos()]),
        rgb:new Uint8Array([211,j,213]),ground:j%4===0};
      if(j%4>1){
        const k=j%4===3?1618:6;
        batch.uv=new Uint16Array([6,k,58,k+100,59,k+240]);
      }
      a.draw(batch);b.draw(batch);
      if(j===3||j===21||j===95){
        a.finish();b.finish();
        assert.deepEqual(a.depth,b.depth);assert.deepEqual(a.ctx.presented,b.ctx.presented);
        assert.ok(a.pixels.some(x=>x!==0));
      }
    }
    a.remember();a.begin(w,h,cam,false,true);assert.deepEqual(a.pixels,b.pixels);
  }
  a.begin(1200,800,cam);assert.equal(a.scan,null);
  a.begin(12,14,cam);assert.ok(a.scan&&a.pixels.every(v=>!v));
});

test('A fracture updates a single shadow stamp and restores exactly on restart',()=>{
  const map=new Saltwind(),shade=new SaltShade(map),before=shade.data.slice();
  assert.ok(new Set(before).size>32);
  const b=map.blocks.find(x=>x.type==='hall');
  map.breakAt(b,b.x,b.z);assert.ok(shade.sync(map));assert.equal(shade.redrawn,1);
  assert.notDeepEqual(shade.data,before);
  map.restore();shade.sync(map);assert.deepEqual(shade.data,before);
});

test('Seascape, street furniture and collectible silhouettes stay finite and out of the route graph',()=>{
  const map=new Saltwind(),count=map.blocks.length;
  const {tiles,bridge}=saltTiles(map);
  assert.equal(bridge.sea.length,4);
  for(const b of bridge.sea){
    assert.ok(b.xyz.every(Number.isFinite));
    for(let j=2;j<b.xyz.length;j+=3)assert.ok(Math.abs(b.xyz[j])>=599.99);
  }
  assert.equal(map.blocks.length,count);
  assert.ok(tiles.filter(t=>t.street).length>30);
  assert.ok(map.streetArt.every(q=>map.roadDistance(q.x,q.z)>=.91&&!map.solid(q.x,q.z,.55)));
  for(const emit of [saltArcCore,saltOrbCase]){
    const pair=[false,true].map(detail=>{
      const m=new SaltMesh();emit(m,detail);
      const b=m.pack();assert.ok(b.xyz.every(Number.isFinite));
      return b.xyz.length/9;
    });
    assert.ok(pair[1]>pair[0]*2&&pair[1]<2400);
  }
});

test('A rotating roster never leaves a full set of 128 articulated rigs in the scene',()=>{
  const scene=new T.Scene(),sight={check:()=>1};
  const map={height:()=>0,clear:()=>true};
  const cast=new SaltCast(scene,map,()=>({bot(id,ally){return {g:new T.Group(),ally,style:id%3,tick(a){this.g.visible=a.alive;}};}}));
  const game={time:1,actors:Array.from({length:128},(_,id)=>({id,team:id>>6,yaw:0,y:0,z:0,jump:0,alive:true}))};
  const view={x:0,z:0,y:1};
  for(let i=0;i<128;i++){
    for(const a of game.actors)a.x=6+((a.id-i+128)%128);
    game.time+=1/30;
    const ids=cast.draw(game,view,sight,'ultra',1);
    assert.equal(ids.size,6);assert.equal(scene.children.length,6);assert.ok(cast.slots.size<=12);
    for(const id of ids){
      const rig=cast.slots.get(id);
      assert.equal(rig.ally,id<64);assert.equal(rig.style,id%3);
    }
  }
});

test('The full cast bends knees while keeping head proportions and planted boots',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}})})})};
  try{
    const kit=modelFactory(T);
    for(const [i,card] of CREW_CARDS.entries()){
      const rig=kit.bot(card.id,i<3,[]),root=rig.g;
      const p={alive:true,x:2,y:0,z:0,move:0,yaw:0,lastSeen:-1,slot:card.slot};
      const pos=node=>node.getWorldPosition(new T.Vector3());
      rig.tick(p,1/30,1);const head=root.getObjectByName('Head'),tall=pos(head).y;
      p.crouch=true;
      for(let j=0;j<16;j++)rig.tick(p,1/30,1+j/30);
      assert.ok(tall-pos(head).y>.38);
      assert.equal(root.scale.y,1);
      for(const hip of root.children.slice(1,3)){
        assert.ok(Math.abs(pos(hip.getObjectByName('Boot')).y-.098)<.005);
        assert.ok(pos(hip.children[0]).z<-.19);
      }
    }
  }finally{globalThis.document=previous;}
});

test('The lightweight silhouettes share team colours and retain all three outfits',()=>{
  for(let team=0;team<=1;team++){
    const sets=new Set();
    for(let id=0;id<3;id++){
      const a={id,team,x:0,y:0,z:0,jump:0,yaw:.48,move:3,step:.59,crouch:true};
      const near=new SaltStream(),far=new SaltStream();
      saltOperator(near,a,true);saltFar(far,a);
      const data=near.pack();
      assert.ok(data.xyz.every(Number.isFinite));assert.ok(near.count>far.count*4&&near.count<900);
      sets.add(near.count);
    }
    assert.equal(sets.size,3);
  }
});

test('The team window changes framing, appearance and angle independently of deployment',()=>{
  const previous=[globalThis.Option,globalThis.requestAnimationFrame],draws=[],nodes={};
  const el=id=>nodes[id]??={dataset:{},add(){},focus(){},setAttribute(k,v){this[k]=v;},getContext(){return {clearRect(){}};}};
  globalThis.Option=class{};globalThis.requestAnimationFrame=fn=>fn();
  const gear=['ar','pistol','pack','pulse','orb','arc'];
  try{
    const desk=saltDesk(el,()=>({gear,labels:gear,ride:'foot'}),(...p)=>{draws.push(p);},()=>({}));
    desk.choose(3);
    for(let i=0;i<6;i++){
      el('frMember'+i).onclick();assert.equal(draws.at(-1)[0],'bust'+i);
      assert.equal(el('frShowcase').dataset.team,i<3?'tide':'ember');
    }
    el('frWorn').onclick();el('frAngle').onclick();
    assert.deepEqual(draws.at(-1),['unit5',true,false]);
    desk.choose(2);el('frInspect4').onclick();assert.equal(draws.at(-1)[0],'orb');
    el('frInspect5').onclick();assert.equal(draws.at(-1)[0],'arc');
    el('frQuick3').onclick();assert.equal(desk.page,4);
    assert.equal(el('frShowcase').hidden,true);
    assert.equal(gear[0],'ar');
  }finally{[globalThis.Option,globalThis.requestAnimationFrame]=previous;}
});

test('Indexed scenery shares corners without merging colour or UV seams across edits',()=>{
  const deck=new SaltDeck(T,new T.MeshBasicMaterial(),19,true);
  const quad=(c,u)=>({
    xyz:Float32Array.from([0,0,0, 1,0,0, 1,1,0, 0,0,0, 1,1,0, 0,1,0]),
    rgb:Uint8Array.from([92,141,172, c,141,172]),
    uv:Uint16Array.from([0,0, 512,0, 512,512, u,0, 512,512, 0,512])
  });
  const one=quad(92,0),two=quad(92,16),three=quad(99,0);
  function check(scene,n){
    deck.sync(scene);const {used,uploads,reindexes}=deck;
    assert.equal(deck.resident,n);
    assert.equal(deck.mesh.geometry.drawRange.count,6*scene.length);
    let at=0;
    for(const q of scene)for(let k=0;k<6;k++){
      const index=deck.index.array[at++];
      assert.ok(index<used);
      const tri=k-k%3;
      assert.deepEqual(deck.pos.array.slice(index*3,index*3+3),q.xyz.slice(k*3,k*3+3));
      assert.deepEqual(deck.ink.array.slice(index*3,index*3+3),q.rgb.slice(tri,tri+3));
      assert.deepEqual(deck.uv.array.slice(index*2,index*2+2),q.uv?.slice(k*2,k*2+2)??new Uint16Array(2));
    }
    deck.sync(scene);
    assert.deepEqual([deck.used,deck.uploads,deck.reindexes],[used,uploads,reindexes]);
  }
  check([one,two,three],15);check([two,one],9);
  check([two,one,three,{...one,uv:null}],19);check([],0);check([one],4);
});

test('Screen-block rejection preserves exposed edges, empty pixels and masked vegetation',()=>{
  const sheet=surface(64,2048,new Uint8ClampedArray(64*2048*4).fill(255));
  const fast=new SaltRaster(surface(),null,sheet),ref=new SaltRaster(surface(),null,sheet);
  ref.hidden=()=>false;
  const wall=(x,y,z,w,col)=>{
    const xyz=Float32Array.from([x,y-w,z-w,x,y+w,z+w,x,y+w,z-w,x,y-w,z-w,x,y-w,z+w,x,y+w,z+w]);
    return {xyz,rgb:Uint8Array.from([col,60,25,col,60,25]),range:x*x,bounds:{x,y,z,w:0,d:w,h:w}};
  };
  for(const dest of [fast,ref])for(let i=0;i<dest.atlas.length;i+=2)dest.atlas[i]=0;
  const masked=wall(10,0,0,5,200);
  masked.uv=Uint16Array.from([1,1640,60,1680,1,1680,1,1640,60,1640,60,1680]);
  const walls=[masked,wall(15,-1,0,4,160),wall(153,-8,0,6,221),wall(209,51,-9,42,181),wall(255,0,0,233,75)];
  let savings=0;
  for(const [w,h,yaw] of [[139,91,0],[243,157,.12],[320,187,-.23]]){
    for(const dest of [fast,ref]){
      dest.begin(w,h,{x:0,y:0,z:0,yaw,pitch:.09,fov:1.2});
      dest.scenery(walls,[]);
    }
    assert.deepEqual(fast.pixels,ref.pixels);
    assert.deepEqual(fast.depth,ref.depth);
    savings+=fast.rejected;
  }
  assert.ok(savings>=3);
});

test('The contact map follows feet, jumps, vehicle motion and sun angle, then parks on reduced detail',()=>{
  const contact=new SaltContact(),cam={x:0,z:0,yaw:0};
  const a={id:0,alive:true,x:6,z:0,jump:0,move:3,step:1,yaw:0};
  const car={type:'medic',hp:110,h:2.42,x:4,z:12,yaw:.3};
  const game={actors:[a],cars:[car],tick:1};
  assert.ok(contact.update(game,cam,'high',1,0));
  const original=contact.data.slice();
  assert.ok(original.some(v=>v>100)&&original.some(v=>v>0&&v<60));
  assert.equal(contact.update(game,cam,'high',1,0),false);
  assert.ok(contact.update(game,cam,'high',1,1));assert.notDeepEqual(contact.data,original);
  const sunset=contact.data.slice();
  a.jump=1;car.x+=2;game.tick++;
  assert.ok(contact.update(game,cam,'high',1,1));assert.notDeepEqual(contact.data,sunset);
  assert.equal(contact.update(game,cam,'low',1,1),false);assert.ok(!contact.on);
  a.alive=false;car.hp=0;
  assert.ok(contact.update(game,cam,'high',1,1));assert.ok(contact.data.every(v=>v===0));
  assert.equal(contact.update(game,cam,'auto',.71,1),false);assert.ok(!contact.on);
});

test('The opaque software view keeps the sky behind silhouettes and discards it on resize',()=>{
  const cam={x:0,y:0,z:0,yaw:0,pitch:0,fov:1.3};
  const a=new SaltRaster(surface(),surface(8,6,new Uint8ClampedArray(192)),
    surface(8,8,new Uint8ClampedArray(256)),true);
  const b=new SaltRaster(surface());
  const face={xyz:Float32Array.of(5,0,2,5,2,-1,5,-2,-1),rgb:Uint8Array.of(233,48,18)};
  const pixels=Uint32Array.from({length:62*31},(_,i)=>0xff000000|(5763*i&0xffffff));
  const pano={width:62,height:31,pixels};
  a.panorama(pano,62,31,0,0,62,1);
  for(const r of [a,b]){
    r.begin(62,31,cam);
    r.draw(face);r.finish();
  }
  assert.ok(b.pixels.includes(0)&&b.pixels.some(c=>c!==0));
  assert.deepEqual(a.depth,b.depth);
  assert.deepEqual(a.pixels,b.pixels.map((c,i)=>c||pixels[i]));
  const cached=a.pixels.slice();a.remember();a.pixels.fill(0);
  a.begin(62,31,cam,false,true);assert.deepEqual(a.pixels,cached);
  a.begin(62,31,cam,true);a.finish();assert.ok(a.pixels.every(v=>v===0));
  a.begin(73,33,cam);assert.ok(a.pixels.every(v=>v===0));
  a.begin(62,31,cam);a.finish();assert.deepEqual(a.pixels,pixels);
  a.panorama(pano,62,31,-2,0,62,1);
  a.begin(62,31,cam);a.finish();assert.equal(a.pixels[60],pixels[0]);
  assert.equal(a.pixels[61],pixels[1]);assert.equal(a.pixels[62],pixels[64]);
  a.panorama(pano,62,31,-1.5,0,62,1);
  a.begin(62,31,cam);a.finish();
  for(const shift of [0,8,16]){
    assert.equal((a.pixels[60]>>>shift)&255,(((pixels[61]>>>shift)&255)+((pixels[0]>>>shift)&255))>>1);
  }
});
