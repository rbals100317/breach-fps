import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {stageFor,stageMeter,ringChime,skinSigil} from '../dist/awakening.js';
import {haloGeometry} from '../dist/halo.js';
import {skinSelections,createSkinRack,PRINTS} from '../dist/skins.js';
import {WEAPONS} from '../dist/core.js';
import {practiceRound} from '../dist/practice.js';

const themes=PRINTS.slice(1),keys=[...Object.keys(WEAPONS),'edge'];
test('two streak schedules share three tiers and never change practice scoring',()=>{
 assert.deepEqual([0,1,2,3,4,5,68].map(n=>stageFor(n)),[0,1,2,3,3,3,3]);
 assert.deepEqual([0,1,2,3,4,5,68].map(n=>stageFor(n,true)),[0,1,1,2,2,3,3]);
 for(const n of [-1,null,NaN,Infinity])assert.equal(stageFor(n),0);
 const game=practiceRound({mode:'pulse',duration:0});game.start();
 for(let i=0;i<5;i++){
  const t=game.state.targets[0];game.tap(t.x*6.55,t.y*2.43,6.55,2.43);
 }
 assert.equal(game.state.score,600);assert.equal(stageFor(game.state.combo,true),3);
 game.tick(2);assert.equal(stageFor(game.state.combo,true),0);assert.equal(game.state.score,600);
});
test('promotions play exactly once, including after pause, expiry, swap or restart',()=>{
 const s=skinSelections(keys);s.set('ar','dawn');s.set('edge','jade');
 const events=[],node={style:{setProperty(){}}},m=stageMeter(node,s,(...a)=>events.push(a),true);
 m.sync('ar',1,1);m.sync('ar',1,1);m.sync('edge',2,2);
 assert.equal(node.hidden,false);
 m.sync('edge',2,3);assert.equal(node.hidden,true);
 m.sync('edge',3,4);m.sync('edge',5,5);m.sync('edge',9,5.2);
 assert.deepEqual(events,[['dawn',1],['jade',2],['jade',3]]);
 m.sync('ar',0,6);assert.equal(node.hidden,true);assert.equal(m.level,0);
 m.sync('ar',1,7);assert.equal(events.length,4);
 m.reset();assert.equal(node.hidden,true);assert.equal(m.level,0);
 m.sync('pistol',5,2);assert.equal(events.length,4);assert.equal(node.hidden,true);
});
test('all eight models use one three-tier halo mesh for each family and keep coordinates finite',()=>{
 const icons=new Set();
 for(const {id} of themes){
  icons.add(skinSigil(id,3));
  for(const key of keys){
   const g=haloGeometry(T,key,id,0,1),a=g.attributes;
   assert.ok(a.position.count<4500);
   assert.equal(a.position.count,a.haloBand.count);assert.equal(a.position.count,a.haloOffset.count);
   const levels=new Set();
   for(let i=0;i<a.position.count;i++)levels.add(a.haloBand.getX(i));
   assert.deepEqual([...levels].sort(),[1,2,3]);
   for(const attr of Object.values(a))assert.ok(attr.array.every(Number.isFinite));
   assert.ok(g.boundingSphere.radius<.28);
   g.dispose();
  }
 }
 assert.equal(icons.size,6);
});
test('a trial cannot change a saved style and mirrors only allocate one halo until the skin changes',()=>{
 const previous=globalThis.document,noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient},{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const rack=createSkinRack(T,keys),source=new T.Group();
  source.add(new T.Mesh(new T.BoxGeometry(.32,.06,.023),new T.MeshBasicMaterial()));
  rack.bind('edge',source);
  const copy=source.clone(),halo=o=>o.getObjectByName('Stage halo');
  rack.mirror('edge',copy);
  rack.choose('edge','dawn',false,2);
  assert.ok(rack.preview('edge','ghost',1));
  assert.equal(rack.get('edge'),'ghost');assert.equal(rack.dye('edge'),1);
  rack.frame('edge',1,0,false,1);
  const g=halo(copy).geometry;assert.equal(halo(source).geometry,g);
  let disposed=0;g.addEventListener('dispose',()=>disposed++);
  for(const tier of [2,3,0,2,3]){
   rack.frame('edge',1.1,0,false,tier);
   assert.equal(halo(source).visible,tier!==0);
   assert.equal(halo(copy).material.uniforms.coatStage.value,tier);
   assert.equal(halo(source).geometry,g);
  }
  rack.effects(false);rack.frame('edge',3,0,false,3);
  assert.equal(halo(copy).material.uniforms.coatTime.value,0);
  rack.cancelTrial();assert.equal(disposed,1);assert.ok(!halo(source));
  assert.equal(rack.get('edge'),'dawn');assert.equal(rack.dye('edge'),2);
  assert.ok(!rack.preview('edge','ghost',4));assert.ok(!rack.preview('bad','ghost'));
  rack.preview('edge','grid',1);rack.choose('edge','grid');rack.cancelTrial();
  assert.equal(rack.get('edge'),'grid');assert.equal(rack.dye('edge'),1);
 }finally{globalThis.document=previous;}
});
test('themed chimes schedule bounded voices on the existing output bus',()=>{
 const bus={},starts=[],stops=[],targets=[];
 const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
 const ctx={currentTime:4,createOscillator:()=>({frequency:param,connect(){},start:t=>starts.push(t),stop:t=>stops.push(t)}),
  createGain:()=>({gain:param,connect:t=>targets.push(t)})};
 for(const {id} of themes)for(const level of [1,2,3])ringChime(ctx,bus,id,level);
 ringChime(ctx,bus,'stock',3);ringChime(ctx,bus,'tide',0);
 assert.equal(starts.length,36);assert.equal(starts.length,stops.length);
 assert.ok(targets.every(t=>t===bus));
 assert.ok(stops.every((t,i)=>t>starts[i]&&t<4.6));
});
