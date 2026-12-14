import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {LEVELS} from '../dist/maps.js';
import {modelFactory} from '../dist/actors.js';
import {WEAPONS} from '../dist/core.js';
import {actorEnvelope,createSceneryCuller,createCrowdCuller} from '../dist/visibility.js';

function setup(){
 const root=new T.Group(),culler=createSceneryCuller(T);
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),720);
 const m=new T.Object3D(),color=new T.Color(),boxes=new Map();
 for(let i=0;i<mesh.count;i++){
  m.position.set(i%30*3-44,i%13-4,Math.floor(i/30)*4-46);
  m.scale.set(i%27===0?41:1.3,i%5+1,.93);
  m.rotation.set(.1*i,.54*i,0);
  m.updateMatrix();
  mesh.setMatrixAt(i,m.matrix);
  mesh.setColorAt(i,color.setRGB(i,0,0));
  boxes.set(i,new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5)).applyMatrix4(m.matrix));
 }
 root.add(mesh);mesh.receiveShadow=mesh.castShadow=true;mesh.computeBoundingSphere();
 culler.register(mesh);
 return {root,mesh,packed:root.children[1],boxes,culler};
}
function camera(yaw,y,pitch){
 const camera=new T.PerspectiveCamera(70,1.78,.055,210);
 camera.position.set(4,y,9);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
 return camera;
}
const plane=c=>new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
test('Culling never drops visible geometry, including long rotated spans and reflections',()=>{
 const {culler,boxes,packed}=setup(),tint=new T.Color(),matrix=new T.Matrix4();
 for(let i=0;i<19;i++){
  const angle=i*.348,c=camera(angle,1.64,.65*Math.cos(angle)),r=camera(angle,-1.64,-c.rotation.x);
  for(const reflection of [null,r]){
   culler.update(c,reflection,false);
   const ids=new Set();
   for(let j=0;j<packed.count;j++){
    packed.getColorAt(j,tint);packed.getMatrixAt(j,matrix);
    ids.add(tint.r);
    const p=boxes.get(tint.r).getCenter(new T.Vector3());
    assert.ok(p.distanceTo(new T.Vector3().setFromMatrixPosition(matrix))<1e-5);
   }
   const view=plane(c),mirror=reflection&&plane(reflection);
   for(const [id,b] of boxes)if(view.intersectsBox(b)||mirror?.intersectsBox(b))assert.ok(ids.has(id));
   assert.equal(ids.size,packed.count);
  }
 }
});

test('Static views recycle instance buffers, with the complete stream visible for shadow updates',()=>{
 const {mesh,culler,root,packed}=setup(),c=camera(.1,1.7,0);
 assert.equal(root.children.length,2);
 culler.update(c,null,false);
 assert.ok(!mesh.visible&&packed.visible);
 assert.ok(packed.count>0&&packed.count<mesh.count*.75);
 const stamp=packed.instanceMatrix.version,load=packed.count;
 assert.equal(packed.instanceMatrix.updateRanges[0].count,load*16);
 assert.equal(packed.instanceColor.updateRanges[0].count,load*3);
 culler.update(c,null,true);
 assert.ok(mesh.visible&&!packed.visible);assert.equal(mesh.count,720);
 for(let i=0;i<12;i++)culler.update(c,null,false);
 assert.equal(packed.instanceMatrix.version,stamp);
 assert.equal(packed.count,load);assert.ok(!mesh.visible&&packed.visible);
 const away=camera(0,103,1.51);culler.update(away,null,false);
 assert.ok(!mesh.visible&&!packed.visible);
 culler.update(c,null,false);assert.equal(packed.count,load);
});

test('opaque façades can hide a whole rig but never just its centre or a visible doorway',()=>{
 const wall={x:0,z:10,w:8,d:2,h:5,type:'building'};
 const eye={x:0,y:1.6,z:0};
 const c=createCrowdCuller({solids:[wall]});
 const behind={x:0,y:0,z:20};
 assert.ok(c.obscured(eye,behind));
 assert.ok(!c.obscured(eye,{...behind,z:8}));
 assert.ok(!c.obscured(eye,{...behind,x:7}));
 assert.ok(!c.obscured({...eye,y:12},behind));
 assert.ok(!createCrowdCuller({solids:[{...wall,type:'wall'}]}).obscured(eye,behind));
 const rigs=[behind,behind,{...behind,z:3}].map((position,i)=>({g:{position,visible:i!==1}}));
 c.mask(eye,rigs);
 assert.deepEqual(rigs.map(m=>m.g.visible),[false,false,true]);
 c.restore();
 assert.deepEqual(rigs.map(m=>m.g.visible),[true,false,true]);
 for(const map of Object.values(LEVELS)){
  const culler=createCrowdCuller(map);
  for(const {open,alongX} of map.galleries){
   const dx=alongX?open.w/2+1:0,dz=alongX?0:open.d/2+1;
   assert.ok(!culler.obscured({x:open.x+dx,y:1.6,z:open.z+dz},{x:open.x-dx,y:0,z:open.z-dz}));
  }
 }
});

test('every rejected volume has all eight corners behind an opaque block',()=>{
 const ray=new T.Ray(),point=new T.Vector3(),end=new T.Vector3();
 const {radius:r,top,bottom}=actorEnvelope;
 let seed=1957,rejected=0;
 function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
 for(const map of Object.values(LEVELS)){
  const c=createCrowdCuller(map);
  const blocks=map.solids.filter(b=>['wing','building','container','kiosk'].includes(b.type))
   .map(b=>new T.Box3(new T.Vector3(b.x-b.w/2,0,b.z-b.d/2),new T.Vector3(b.x+b.w/2,b.h,b.z+b.d/2)));
  for(let i=0;i<1500;i++){
   const eye=ray.origin.set(rand()*86-43,.7+rand()*5,rand()*102-51);
   const p={x:rand()*86-43,y:rand()*2,z:rand()*102-51};
   if(!c.obscured(eye,p))continue;
   rejected++;
   for(let j=0;j<8;j++){
    end.set(p.x+(j&1?r:-r),p.y+(j&2?top:bottom),p.z+(j&4?r:-r));
    ray.direction.subVectors(end,eye).normalize();
    const length=eye.distanceToSquared(end);
    assert.ok(blocks.some(b=>ray.intersectBox(b,point)&&eye.distanceToSquared(point)<length));
   }
  }
 }
 assert.ok(rejected>1000);
});

test('all six moving character rigs fit the envelope, including the extremities',()=>{
 const before=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},
  createRadialGradient:()=>({addColorStop(){}})})})};
 try{
  const kit=modelFactory(T),bounds=new T.Box3();
  const {radius:r,top,bottom}=actorEnvelope;
  const limit=new T.Box3(new T.Vector3(-r,bottom,-r),new T.Vector3(r,top,r));
  for(let i=0;i<6;i++){
   const rig=kit.bot(i,i>=3,[]);
   for(const slot of Object.keys(WEAPONS))for(let f=0;f<24;f++){
    const a={x:0,z:0,y:0,yaw:Math.PI*f/12,alive:true,move:5,slot,reloadAt:f<13?1:0};
    if(f>=15)a.cast={released:f>=20};
    rig.tick(a,.07,f*.07,{phase:f*.79,speed:1,forward:Math.cos(f*.31),across:Math.sin(f*.31)});
    bounds.setFromObject(rig.g,true);
    assert.ok(limit.containsBox(bounds),i+' / '+slot+' / '+f+' '+JSON.stringify(bounds));
   }
  }
 }finally{globalThis.document=before;}
});
