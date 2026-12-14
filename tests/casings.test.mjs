import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createCasings,brassRelease,projectBrass} from '../dist/casings.js';
import {Match,PRIMARY,WEAPONS} from '../dist/core.js';
import {previewShots} from '../dist/flair.js';

const plain={stairs:[],solids:[]};
const matrix=(mesh,i=0)=>{
 const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m;
};
const position=mesh=>new T.Vector3().setFromMatrixPosition(matrix(mesh));

test('All modes, old preferences, purchases and CPU rotations use the current roster',()=>{
 assert.deepEqual(PRIMARY,['ar','swift','sniper','nival','forge']);
 for(const mode of ['dm','tactical','relay']){
  const m=new Match({mode,weapon:'smg',sidearm:'crown',blade:'veil',rng:()=>.58});
  assert.equal(m.player.slot,'ar');
  assert.equal(m.player.sidearm,'crown');assert.equal(m.player.blade,'edge');
  assert.equal(m.buy('smg'),false);
  for(let i=0;i<10;i++){
   for(const a of m.actors){
    assert.ok(WEAPONS[a.slot]&&a.ammo[a.slot]);
    assert.ok(!('smg' in a.ammo));
    if(a.cpu&&mode!=='tactical'){a.deaths++;m.spawn(a);}
   }
   if(mode==='tactical')m.newRound();
  }
 }
});

test('The studio can rewind, pause, switch, and sample every brass cue',()=>{
 const parent=new T.Group(),fx=createCasings(T,parent,6),mesh=parent.children[0];
 const g=new T.Group();
 for(const key in WEAPONS){
  const wheel=key==='crown',duration=WEAPONS[key].reload,model={g,key};
  const place=t=>g.position.set(.1+t*.07,-.18,-.4);
  fx.prepare(model,'fire',1.7,place);
  fx.seek(.01);assert.equal(fx.count,0);
  fx.seek(previewShots[0]+.114);assert.equal(fx.count,wheel?0:1);
  if(!wheel){
   const saved=matrix(mesh);
   fx.seek(.76);assert.equal(fx.count,2);
   fx.seek(previewShots[0]+.114);assert.deepEqual(matrix(mesh),saved);
   fx.seek(previewShots[0]+.114);assert.deepEqual(matrix(mesh),saved);
  }
  fx.prepare(model,'reload',duration,place);
  fx.seek(duration*brassRelease-.001);assert.equal(fx.count,0);
  fx.seek(duration*brassRelease+.1);assert.equal(fx.count,wheel?6:0);
  if(wheel)assert.ok(!matrix(mesh,1).equals(matrix(mesh,2)));
  fx.seek(duration);assert.ok(!mesh.visible);
  fx.clear();fx.seek(.295);assert.equal(fx.count,0);
 }
});

test('Casing anchors keep the same projected position across zoom, FOV and hand changes',()=>{
 const g=new T.Group(),parent=new T.Group();parent.add(g);
 const view=new T.PerspectiveCamera(53,16/9,.015,5);
 const camera=new T.PerspectiveCamera(82,16/9,.055,265);
 camera.position.set(7,1.3,-3);camera.rotation.set(.28,.55,0);camera.updateMatrixWorld();
 for(const key in WEAPONS){
  g.position.set(.19,-.18,-.41);
  parent.scale.x=1;
  const anchor=projectBrass(new T.Vector3(),{g,key},view,camera).project(camera);
  assert.ok(anchor.x>0&&anchor.x<1&&Math.abs(anchor.y)<1);
  parent.scale.x=-1;camera.fov=54;camera.updateProjectionMatrix();
  const left=projectBrass(new T.Vector3(),{g,key},view,camera).project(camera);
  assert.ok(Math.abs(left.x+anchor.x)<1e-6&&Math.abs(left.y-anchor.y)<1e-6);
  camera.fov=82;camera.updateProjectionMatrix();
 }
});

test('Brass spins, reports only physical contacts, settles and expires',()=>{
 const scene=new T.Scene(),pings=[];
 const fx=createCasings(T,scene,4),mesh=scene.children[0];
 const contact=(point,size,hit,speed,own,floor)=>pings.push({hit,speed,own,y:point.y,floor});
 fx.emit('ar',new T.Vector3(0,1.3,0),null,1,true);
 fx.advance(.01,plain);
 const first=matrix(mesh);let prev=position(mesh),down=false,bounce=false;
 fx.advance(.02,plain);assert.notEqual(matrix(mesh).elements[0],first.elements[0]);
 for(let i=0;i<152;i++){
  fx.advance(1/90,plain,contact);
  const p=position(mesh);
  assert.ok(p.y>0&&p.x>0);
  if(down&&p.y>prev.y+.0001)bounce=true;
  if(p.y<prev.y)down=true;
  prev=p;
 }
 assert.ok(bounce&&prev.y<.013);
 assert.deepEqual(pings.map(s=>s.hit),[1,2,3]);
 assert.ok(pings.every(s=>s.own&&s.floor===0&&s.y<.013));
 assert.ok(pings[0].speed>pings[1].speed&&pings[1].speed>pings[2].speed);
 fx.advance(.32,plain,contact);assert.deepEqual(prev,position(mesh));
 fx.advance(5,plain,contact);assert.equal(fx.count,0);assert.equal(mesh.visible,false);assert.equal(pings.length,3);
});

test('Mirrored bursts and sustained fire keep one bounded instance buffer',()=>{
 const root=new T.Group(),fx=createCasings(T,root,96);
 const mesh=root.children[0],buffer=mesh.instanceMatrix,origin=new T.Vector3(0,1,0);
 fx.emit('swift',origin,null,-1,true);
 fx.advance(.1,plain);assert.ok(position(mesh).x<0);
 fx.clear();assert.ok(!mesh.visible);
 for(let i=0;i<1200;i++)fx.emit('swift',origin,null,1,false);
 fx.advance(.05,plain);
 assert.equal(fx.count,96);assert.equal(root.children.length,1);
 assert.ok(mesh.instanceMatrix===buffer&&buffer.array.every(Number.isFinite));
 fx.advance(4,plain);assert.equal(fx.count,0);
});
