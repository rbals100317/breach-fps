import {assertAttached} from './contact.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {modelFactory} from '../dist/actors.js';
import {Match,PRIMARY,SIDEARMS,WEAPONS} from '../dist/core.js';

test('five primary and two sidearm slots support every starting combination',()=>{
 assert.equal(PRIMARY.length,5);assert.equal(SIDEARMS.length,2);
 for(const weapon of PRIMARY)for(const sidearm of SIDEARMS){
  const m=new Match({weapon,sidearm,rng:()=>.52});const a=m.player;
  assert.equal(a.slot,weapon);assert.equal(a.sidearm,sidearm);
  assert.equal(m.selectWeapon(weapon),false);
  assert.ok(m.selectWeapon(sidearm));assert.equal(a.slot,sidearm);
  assert.equal(m.selectWeapon('invalid'),false);
  assert.ok(m.selectWeapon(weapon));assert.equal(a.slot,weapon);
  assert.ok(m.selectWeapon(sidearm));m.spawn(a);
  assert.equal(a.slot,weapon);assert.equal(a.sidearm,sidearm);
 }
});
test('invalid starting slots are normalized',()=>{
 const m=new Match({weapon:'crown',sidearm:'nival'});
 assert.equal(m.player.primary,'ar');assert.equal(m.player.sidearm,'pistol');
});
for(const [key,w] of Object.entries(WEAPONS)){
 test(key+' | independent timing, reserve and reload state',()=>{
  const m=new Match(w.side?{sidearm:key}:{weapon:key});m.updateBots=()=>{};
  if(w.side)m.selectWeapon(key);
  const a=m.player,ammo=a.ammo[key];
  assert.ok(m.fire());assert.equal(m.fire(),false);m.update(w.rate+.001);
  assert.ok(m.fire());assert.equal(ammo.mag,w.mag-2);
  assert.ok(m.reload());m.update(w.reload-.01);assert.equal(m.fire(),false);
  m.update(.02);assert.equal(ammo.mag,w.mag);assert.equal(ammo.reserve,w.reserve-2);
  assert.ok(m.fire());assert.ok(m.reload());assert.ok(m.selectWeapon(w.side?a.primary:a.sidearm));
  assert.equal(a.reloadAt,0);assert.equal(ammo.mag,w.mag-1);
 });
}
test('purchasing a new sidearm preserves the primary and a surviving loadout',()=>{
 const m=new Match({mode:'tactical',weapon:'swift',rng:()=>.56});const a=m.player;
 assert.ok(m.buy('crown'));assert.equal(a.primary,'swift');assert.equal(a.slot,'crown');
 assert.equal(m.buy('forge'),false);assert.equal(a.money,3200);
 assert.ok(m.buy('ar'));assert.equal(a.sidearm,'crown');m.newRound();assert.equal(a.primary,'ar');
 assert.equal(a.sidearm,'crown');a.alive=false;m.newRound();assert.equal(a.slot,'pistol');
 a.money=4600;assert.ok(m.buy('crown'));assert.equal(a.primary,'crown');
 assert.ok(m.buy('nival'));assert.equal(a.slot,'nival');assert.ok(m.selectWeapon('crown'));
});
test('all display meshes have finite geometry, valid shader attributes and a reusable model cache',()=>{
 // Offscreen text stamps are mocked here. The browser render suite tests the canvas art.
 const before=globalThis.document;
 globalThis.document={createElement(){return {getContext(){return {
  createRadialGradient(){return {addColorStop(){}};},fillRect(){},fillText(){}
 };}};}};
 try{
  const kit=modelFactory(T,assertAttached);
  const unique=new Set();
  for(const key of Object.keys(WEAPONS)){
   const cached=kit.equip(key);assert.equal(cached,kit.equip(key));
   const {display,flash}=cached;
   const {geometry:g,material}=display.children[0];
   assert.equal(flash.visible,false);assert.ok(display.children.length>=3);
   assert.ok(material.userData.field.isData3DTexture);
   assert.ok(g.index.count>8000);assert.ok(g.boundingSphere.radius>0);
   for(const label of ['color','normal','boxPosition','boxExtents','finishCode']){
    assert.equal(g.attributes[label].count,g.attributes.position.count);
    assert.ok(g.attributes[label].array.every(Number.isFinite));
   }
   unique.add(g.uuid);
  }
  assert.equal(unique.size,7);
 }finally{if(before)globalThis.document=before;else delete globalThis.document;}
});


test('5.9 sustains a small rate increase for every slot at the actual 60 Hz match clock',()=>{
 const ticks58={ar:7,swift:4,sniper:69,nival:26,forge:7,pistol:15,crown:29};
 for(const [key,w] of Object.entries(WEAPONS)){
  const m=new Match(w.side?{sidearm:key}:{weapon:key});m.updateBots=()=>{};
  if(w.side)m.selectWeapon(key);
  const times=[];
  for(let i=0;i<600&&times.length<w.mag;i++){
   if(m.fire()){
    times.push(i);
    assert.equal(m.fire(),false);
   }
   m.update(1/60);
  }
  assert.equal(times.length,w.mag);
  const speed=ticks58[key]*(times.length-1)/times.at(-1);
  assert.ok(speed>1.035&&speed<1.06,key+' '+speed);
  for(let n=1;n<times.length;n++){
   const d=times[n]-n*w.rate*60;
   assert.ok(d>=-1e-7&&d<1,key+' lost fractional timing');
  }
  assert.equal(m.events.filter(e=>e.type==='shot').length,w.mag);
 }
});

test('A long pause or a slot change cannot bank an extra shot',()=>{
 const m=new Match({weapon:'ar'});m.updateBots=()=>{};
 assert.ok(m.fire());m.update(3);assert.ok(m.fire());
 assert.equal(m.player.fireAt,3+WEAPONS.ar.rate);
 assert.ok(m.selectWeapon('pistol'));assert.equal(m.fire(),false);
 m.update(WEAPONS.ar.rate+.012);assert.ok(m.fire());
 assert.equal(m.player.fireAt,m.time+WEAPONS.pistol.rate);
 assert.equal(m.fire(),false);
});
