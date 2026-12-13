import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {castStudio} from '../dist/crew.js';
import {modelFactory} from '../dist/actors.js';
import {WEAPONS} from '../dist/core.js';

test('Six operator models remain framed in the gallery and have independent clocks',()=>{
 const before=globalThis.document;
 const nodes=new Map(),list=[];
 const make=()=>({dataset:{},style:{setProperty(){}},setAttribute(k,v){this[k]=v;},
  getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}})})});
 const $=key=>{if(!nodes.has(key))nodes.set(key,make());return nodes.get(key);};
 globalThis.document={createElement:make};
 try{
  const kit=modelFactory(T),pivot=new T.Group(),wrap=new T.Group();pivot.add(wrap);
  const cast=castStudio(T,kit,$,{appendChild(el){list.push(el);}},()=>{});
  const cam=new T.PerspectiveCamera(27,1.8,.01,48);
  const p=new T.Vector3();
  assert.equal(list.length,6);
  for(const name of cast.keys){
   const {rig,clone}=cast.card(name);wrap.clear();wrap.add(clone);
   const draw=t=>{
    cast.draw(t,cam,pivot,wrap,Math.PI+.61,.02,1,true);
    pivot.updateMatrixWorld(true);cam.updateMatrixWorld();
    const head=rig.g.getObjectByName('Head');
    p.set(0,.13,-.04).applyMatrix4(head.matrixWorld).project(cam);
    return head.matrixWorld.toArray();
   };
   draw(0);const standing=draw(.1);
   assert.ok(Math.abs(p.x)<.7&&p.y>.42&&p.y<.88);
   $('crewRun').onclick();assert.notDeepEqual(draw(.2),standing);
   $('crewHold').onclick();const held=draw(.3);assert.deepEqual(draw(.4),held);
   cast.magnify();
   for(let i=5;i<=12;i++)draw(.1*i);
   assert.ok(Math.hypot(p.x,p.y)<.4,name+' portrait should put eyes near the centre');
   assert.equal(rig.g.getObjectByName('Team marker').visible,false);
   for(const slot of Object.keys(WEAPONS)){
    rig.tick({x:0,z:0,alive:true,yaw:0,move:1,slot},1/60,.32);
    let triangles=0;
    rig.g.traverse(o=>{if(o.isMesh&&o.material.visible)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
    assert.ok(triangles<12500,name+' / '+slot+' '+triangles);
   }
  }
 }finally{globalThis.document=before;}
});
