import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {modelFactory} from '../dist/actors.js';
import {previewStride} from '../dist/hands.js';
import {placeGun,poseDuration} from '../dist/motion.js';
import {WEAPONS} from '../dist/core.js';
import {BLADE_KEYS} from '../dist/blades.js';
import {GEAR_KEYS} from '../dist/utility.js';

const original=globalThis.document;
globalThis.document={createElement:()=>({getContext:()=>({
 createRadialGradient:()=>({addColorStop(){}}),fillText(){},fillRect(){}
})})};
const kit=modelFactory(T);
for(const key of Object.keys(WEAPONS))kit.equip(key);
if(original)globalThis.document=original;else delete globalThis.document;

const pos=o=>o.getWorldPosition(new T.Vector3());
const joint=(hand,i)=>hand.getObjectByName('Right distal '+i);
function checkHand(parent,sign){
 const palm=parent.getObjectByName('Right glove');
 const cuff=parent.children.find(o=>o.name==='Cuff');
 const thumb=palm.getObjectByName('Thumb tip').parent;
 const index=pos(joint(palm,0).parent.parent),little=pos(joint(palm,3).parent.parent);
 const mid=index.clone().lerp(little,.5);
 const across=index.clone().sub(little).normalize();
 const along=mid.clone().sub(pos(cuff)).normalize();
 // The cuff-to-knuckle axis and finger order determine which way the
 // back of the glove must face. Check against the actual sewn chevron.
 const mesh=palm.getObjectByName('Dorsal panel');
 const {position,color}=mesh.geometry.attributes;
 const badge=new T.Vector3(),point=new T.Vector3();
 let count=0;
 for(let i=0;i<position.count;i++){
  if(color.getX(i)<.55)continue;
  badge.add(point.fromBufferAttribute(position,i));count++;
 }
 assert.ok(count>0);
 mesh.localToWorld(badge.divideScalar(count));
 const dorsal=badge.sub(mid).dot(along.cross(across).normalize());
 assert.ok(dorsal*sign>.014,'dorsal patch is on the wrong side');
 assert.ok(pos(thumb).sub(mid).dot(across)>.016,'thumb must be on the index side');
 const wrist=palm.worldToLocal(pos(cuff));
 assert.ok(wrist.y>.055&&wrist.y<.09&&Math.abs(wrist.x)<.03,'sleeve separated from wrist');
 for(let j=0;j<4;j++){
  const end=joint(palm,j),middle=end.parent,base=middle.parent;
  const lengths=[pos(base).distanceTo(pos(middle)),pos(middle).distanceTo(pos(end))];
  assert.ok(lengths[0]>.031&&lengths[0]<.047&&lengths[1]>.020&&lengths[1]<.033);
  assert.ok(end.matrixWorld.determinant()*sign>.999);
 }
}

test('the back of the right glove and the thumb stay on the correct sides throughout all close-up clips',()=>{
 const scene=new T.Group(),view=kit.bladeView(scene);
 const player={alive:true,melee:true,swungAt:-5};
 for(const blade of BLADE_KEYS)for(const sign of [1,-1]){
  scene.scale.x=sign;player.blade=blade;
  const sample=f=>{
   const time=f*poseDuration(blade,'inspect');
   view.update({time,player},time,0,1,0,0,0,{focus:f});scene.updateMatrixWorld(true);
   checkHand(view.root,sign);
   return Array.from({length:4},(_,i)=>pos(joint(view.hand,i)));
  };
  const paused=sample(.28);
  for(let i=0;i<=60;i++)sample(i/60);
  assert.deepEqual(sample(.28),paused);
  const local=paused.map(p=>view.hand.worldToLocal(p.clone()));
  assert.ok(local[0].x>local[1].x&&local[1].x>local[2].x&&local[2].x>local[3].x);
  assert.ok(view.hand.getObjectByName('Thumb tip').position.length()>.038);
 }
});

test('CINDER wrist stays aligned with the sleeve through every clip, on both hands',()=>{
 const scene=new T.Group(),view=kit.bladeView(scene),cuff=view.root.getObjectByName('Cuff');
 const player={alive:true,melee:true,blade:'edge',swungAt:-5};
 const along=node=>new T.Vector3(0,1,0).transformDirection(node.matrixWorld);
 const radians=T.MathUtils.degToRad;
 for(const sign of [1,-1])for(const action of ['idle','draw','walk','inspect','swing','alternate','interrupt']){
  scene.scale.x=sign;
  const swinging=['swing','alternate','interrupt'].includes(action);
  const length=action==='idle'?1:poseDuration('edge',swinging?'swing':action);
  const count=Math.ceil(length*120);
  player.swungAt=swinging?0:-5;
  let previous;
  for(let i=0;i<=count;i++){
   const phase=i/count,time=phase*length;
   const opts=action==='walk'?previewStride(time):action==='interrupt'?
    {...previewStride(1.7+time),focus:.64}:{focus:phase,alternate:action==='alternate'};
   const look=action==='inspect'?1:action==='interrupt'?Math.exp(-19*time):0;
   view.update({player,time},time,action==='draw'?1-phase:0,look,opts.bob||0,0,0,opts);
   scene.updateMatrixWorld(true);
   const palm=along(view.hand),forearm=along(cuff);
   const knuckles=pos(joint(view.hand,1).parent.parent);
   const axis=pos(cuff).sub(knuckles).normalize();
   const where=action+' at '+phase;
   assert.ok(palm.angleTo(forearm)<radians(18),where+' / bent wrist');
   assert.ok(axis.angleTo(forearm)<radians(24),where+' / knuckle to cuff');
   const orientation=view.root.quaternion.clone().multiply(cuff.quaternion);
   if(previous)assert.ok(orientation.angleTo(previous)<radians(7),where+' / frame jump');
   previous=orientation;
  }
 }
});

test('all seven gallery models separate thumb and index and keep the fingers curled across the palm',()=>{
 const parent=new T.Group();
 for(const key in WEAPONS){
  const model=kit.equip(key),palm=model.g.getObjectByName('Right glove');
  parent.add(model.g);
  for(const sign of [1,-1]){
   parent.scale.x=sign;
   for(const phase of [0,.11,.33,.59,.82,1]){
    for(const frame of [{refill:phase},{look:1,focus:phase}]){
     placeGun(model,{...frame,time:phase*2});parent.updateMatrixWorld(true);checkHand(model.g,sign);
     const index=palm.worldToLocal(pos(joint(palm,0)));
     const thumb=palm.worldToLocal(pos(palm.getObjectByName('Thumb tip')));
     assert.ok(index.z>.021&&thumb.z<-.006&&index.distanceTo(thumb)>.09,key);
     for(let i=1;i<4;i++){
      const p=palm.worldToLocal(pos(joint(palm,i)));
      // Distance measured from each finger's own base. The pinky
      // starts farther back and has a shorter first segment.
      const base=joint(palm,i).parent.parent.position;
      assert.ok(p.z<-.02&&p.z>-.04&&p.y<base.y-.004,key+' / '+i);
     }
    }
   }
  }
  parent.remove(model.g);
 }
});

test('each carried item keeps its wrist connected and opens all four fingers on release, on either side',()=>{
 const parent=new T.Group(),items=kit.utilityArt(new T.Scene(),parent);
 const root=parent.children[0],palm=root.getObjectByName('Right glove');
 for(const kind of GEAR_KEYS)for(const sign of [1,-1]){
  parent.scale.x=sign;
  const player={alive:true,held:kind};
  const sample=time=>{
   items.update({time,player,utility:{flying:[]}},1,time,new T.Group());
   parent.updateMatrixWorld(true);assert.ok(root.visible);checkHand(root,sign);
   return Array.from({length:4},(_,j)=>palm.worldToLocal(pos(joint(palm,j))).z);
  };
  const held=sample(0);
  player.held=null;player.cast={kind,start:0,released:true};
  const open=sample(.24);
  for(const [j,height] of open.entries()){
   const middle=joint(palm,j).parent;
   const reach=middle.position.length()+joint(palm,j).position.length();
   assert.ok(height-held[j]>.4*reach,kind+' / '+j);
  }
  items.clear();assert.ok(!root.visible);
 }
});
