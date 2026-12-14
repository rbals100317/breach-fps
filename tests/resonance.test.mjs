import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {LEVELS} from '../dist/maps.js';
import {acousticPoint,createAcousticStage,roomAt,roomImpulse} from '../dist/acoustic.js';
import {renderContact} from '../dist/foley.js';
import {createBursts} from '../dist/effects.js';
import {createAftermath} from '../dist/aftermath.js';
import {bevelLibrary} from '../dist/sculpt.js';

const ear={x:0,y:1.6,z:0};
const hall={type:'hall',amount:.9};
const event={kind:'frag',x:2,y:.3,z:1};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b);

test('room classification uses live gallery ceilings, alley walls and terrain',()=>{
 for(const level of Object.values(LEVELS)){
  const roof=level.occluders.find(b=>b.bottom>1.7&&b.bottom<5);
  assert.equal(roomAt(level,roof.x,1.6,roof.z).type,'hall');
 }
 const open={occluders:[]},wall={x:-2,z:1,w:1,d:5,h:3};
 assert.equal(roomAt(open,0,1,0).type,'open');
 const lane=roomAt({occluders:[wall]},0,1,0);
 assert.equal(lane.type,'lane');close(lane.near,1.5);
 assert.ok(lane.amount>roomAt(open,0,1,0).amount);
 assert.ok(roomAt({...open,id:'alpine'},0,1,0).amount<roomAt({...open,id:'orbit'},0,1,0).amount);
});
test('camera yaw, rear position, depth and occlusion affect the audible event',()=>{
 const world=(x,z,yaw=0,covered=false,local=false)=>acousticPoint({x,y:ear.y,z},ear,yaw,hall,covered,local);
 const right=world(3,-4),left=world(-3,-4);
 close(right.pan,-left.pan);close(right.front,.8);close(right.distance,5);
 close(world(3,-4,Math.PI).pan,left.pan);
 close(world(3,4).front,-right.front);
 assert.ok(right.delay<world(6,-8).delay&&right.delay>0);
 assert.ok(world(3,-4,0,true).cutoff<right.cutoff/5);
 assert.equal(world(3,-4,0,true,true).delay,0);
 assert.ok(world(0,999).delay<=.158);
});
test('three deterministic room responses preserve the dry onset and channel decorrelation',()=>{
 let last=0;
 for(const kind of ['open','lane','hall']){
  const [l,r]=roomImpulse(kind,24000);
  assert.ok(l.length>last);last=l.length;
  assert.deepEqual(roomImpulse(kind,24000)[0],l);
  assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.01));
  for(const a of [l,r]){
   close(a.reduce((s,x)=>s+x*x,0),1);
   assert.ok(a.subarray(0,1100).every(x=>x===0));
   assert.equal(Math.abs(a.at(-1)),0);
  }
 }
});
function mockAudio(){
 const panners=[],stereo=[],filters=[],convolvers=[];
 const param=()=>({value:0,setTargetAtTime(v){this.value=v;}});
 function node(add={}){
  return {targets:[],connect(out){this.targets.push(out);},disconnect(){this.targets.length=0;},...add};
 }
 const keep=(list,n)=>{list.push(n);return n;};
 const ctx={sampleRate:16000,currentTime:0,createGain:()=>node({gain:param()}),
  createBiquadFilter:()=>keep(filters,node({frequency:param(),Q:param()})),
  createPanner:()=>keep(panners,node({positionX:param(),positionY:param(),positionZ:param()})),
  createStereoPanner:()=>keep(stereo,node({pan:param()})),
  createConvolver:()=>keep(convolvers,node()),
  createBuffer:(channels,length)=>({getChannelData:()=>new Float32Array(length)})};
 const stage=createAcousticStage(ctx,node());
 stage.view(ear,0);
 const start=(kind='shot',point={x:4,y:3,z:-4})=>stage.route(node(),node(),acousticPoint(point,ear,0,hall),kind,1);
 return {stage,panners,stereo,filters,convolvers,start,ctx};
}
test('only ten simultaneous HRTF voices, one bus per room and a safe stereo fallback',()=>{
 const {stage,start,panners,stereo,filters,convolvers}=mockAudio();
 const ends=Array.from({length:13},()=>start());
 assert.equal(panners.length,10);assert.equal(stereo.length,3);
 assert.equal(convolvers.length,1);assert.equal(filters[0].targets.length,2);
 const first=panners[0];assert.equal(first.panningModel,'HRTF');
 const x=first.positionX.value,y=first.positionY.value;
 assert.ok(x>0&&y>0&&first.positionZ.value<0);
 const cutoff=filters[0].frequency.value;
 stage.view(ear,Math.PI);close(first.positionX.value,-x);close(first.positionY.value,y);
 assert.ok(filters[0].frequency.value<cutoff&&stereo[0].pan.value<0);
 ends.forEach(end=>{end();end();});assert.equal(stage.stats().voices,0);
 const stop=start('brass');assert.equal(stage.stats().hrtf,0);stop();
 stage.mode('stereo');const end=start();assert.equal(stage.stats().hrtf,0);end();
 stage.clear();assert.equal(stage.stats().rooms,0);
});
test('delayed cleanup of a stopped scene cannot consume a new scene voice',()=>{
 const {stage,start,ctx,stereo}=mockAudio();
 const old=start();stage.clear();const recent=start();old();
 assert.equal(stage.stats().hrtf,1);recent();assert.equal(stage.stats().hrtf,0);
 delete ctx.createPanner;delete ctx.createConvolver;
 stage.clear();const end=start();assert.equal(stereo.length,1);end();
});
test('surface contacts have distinct bounded samples with varied takes',()=>{
 const shapes=new Set();
 for(const key of ['stone','wood','metal','glass','powder']){
  const a=renderContact(key),b=renderContact(key,1);
  assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  assert.ok(a.some((x,i)=>Math.abs(x-b[i])>.01));
  shapes.add(a.subarray(0,24).join(','));
 }
 assert.equal(shapes.size,5);
});
test('air effects are bounded, rewindable, stable while paused and cheaper on low',()=>{
 const scene=new T.Scene(),fx=createAftermath(T,scene);
 const fog=scene.getObjectByName('Suspended dust'),chips=scene.getObjectByName('Surface chips');
 const state=()=>[...fog.geometry.attributes.centerSize.array.slice(0,4*fog.geometry.instanceCount),
   ...chips.instanceMatrix.array.slice(0,16*chips.count)];
 assert.equal(fx.count(),0);
 fx.blast(event,0,'stone',false);fx.update(.28,()=>0);
 const full=fx.count(),saved=state();assert.ok(full>40&&saved.every(Number.isFinite));
 fx.update(0,()=>0);assert.deepEqual(state(),saved);
 fx.clear();fx.blast(event,0,'stone',false);fx.update(.14);fx.update(.14);
 assert.deepEqual(state(),saved);
 fx.update(4);assert.equal(fx.count(),0);assert.ok(!fog.visible&&!chips.visible);
 fx.quality('low');fx.blast(event,0,'stone',false);fx.update(.28);assert.ok(fx.count()<full);
 for(let i=0;i<90;i++)fx.blast(event,0,'stone',false);
 fx.update(.042);assert.equal(fx.count(),240);
 fx.clear();assert.equal(fx.count(),0);
});
test('landing foley fires once per featured chip at both quality levels',()=>{
 for(const quality of ['high','low']){
  const fx=createAftermath(T,new T.Scene()),hits=[];
  fx.quality(quality);fx.blast(event,0,'metal',true);
  for(let i=1;i<=210;i++){
   const hear=(surface,x,y,z,size,t)=>{
    assert.ok([x,y,z,size,t].every(Number.isFinite));
    assert.ok(t<=i/60+1e-5&&t>=(i-1)/60-1e-5);
    assert.equal(surface,'metal');hits.push(t);
   };
   fx.update(1/60,()=>0,hear);fx.update(0,()=>0,hear);
  }
  assert.equal(hits.length,3);assert.equal(new Set(hits).size,3);
 }
});

test('powder, wet steps and hard contacts still render with no audio context',()=>{
 const scene=new T.Scene(),fx=createAftermath(T,scene),pos={...event,yaw:.5};
 fx.step(pos,'stone',1,1,false);fx.update(.04);assert.equal(fx.count(),0);
 for(const k of ['rain','powder']){
  fx.step(pos,k,-1,1,false);fx.update(.04);assert.ok(fx.count()>0);fx.clear();
 }
 for(const k of ['stone','metal','wood','glass','powder']){
  fx.strike(pos,new T.Vector3(0,1,0),k,true);fx.update(.04);
  assert.ok(fx.count()>0);fx.update(4);assert.equal(fx.count(),0);
 }
});
test('the refractive wave follows the newest blast and expires before the smoke',()=>{
 const fx=createBursts(T,new T.Scene());
 assert.equal(fx.wave(),null);
 fx.emit({...event,kind:'flash'});fx.update(.05);assert.equal(fx.wave(),null);
 fx.emit(event);fx.update(.17);close(fx.wave().age,.17);
 fx.emit({...event,x:11});fx.update(.01);assert.equal(fx.wave().x,11);
 fx.update(.83);assert.equal(fx.wave(),null);
 fx.emit(event);fx.clear();assert.equal(fx.wave(),null);
});
test('chamfers retain the panel extents, outward normals and shared shape buffers',()=>{
 const shape=bevelLibrary(T);
 for(const dims of [[.3,.08,.114],[.084,.005,.15],[.023,.025,.03]]){
  const geo=shape(...dims);assert.equal(geo,shape(...dims));
  geo.computeBoundingBox();const {min,max}=geo.boundingBox;
  assert.deepEqual(min.toArray(),[-.5,-.5,-.5]);assert.deepEqual(max.toArray(),[.5,.5,.5]);
  assert.equal(geo.index.count,132);
  const {position,normal}=geo.attributes;
  for(let i=0;i<position.count;i++){
   const n=new T.Vector3().fromBufferAttribute(normal,i);
   close(n.length(),1);assert.ok(n.dot(new T.Vector3().fromBufferAttribute(position,i))>0);
  }
 }
});