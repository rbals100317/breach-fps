import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {modelFactory} from '../dist/actors.js';
import {patinaAtlas,surfaceCode} from '../dist/patina.js';
import {reliefForms} from '../dist/relief.js';
import {WEAPONS} from '../dist/core.js';

test('microtexture channels are repeatable, tileable, mip-filtered and shared by all seven models',()=>{
 const atlas=patinaAtlas(T);
 assert.equal(atlas,patinaAtlas(T));
 assert.equal(atlas.wrapS,T.RepeatWrapping);assert.equal(atlas.wrapT,T.RepeatWrapping);
 assert.equal(atlas.minFilter,T.LinearMipmapLinearFilter);
 assert.equal(atlas.generateMipmaps,true);
 const {width,height,data}=atlas.image;
 assert.equal(data.length,width*height*4);
 assert.deepEqual(data,patinaAtlas({...T}).image.data);
 const bright=[0,0,0,0];
 for(let i=0;i<data.length;i++)bright[i%4]+=Number(data[i]>128);
 for(const c of [0,1,3])assert.ok(bright[c]>width*height*.25&&bright[c]<width*height*.8);
 assert.ok(bright[2]>0&&bright[2]<width*height*.025);
});

test('metallic, ceramic, rubber, wood, polished, textured and recessed surfaces use independent IDs',()=>{
 const ids=[0x44494f,0x754530,0x98aabc,0x202328,0xb97a4a,0x75818b,0x282f32,0x101316];
 assert.deepEqual(ids.map(surfaceCode),[0,1,2,3,4,5,6,7]);
});

test('profiled trim is watertight and shared between mirrored instances',()=>{
 const art={insert(g){this.g=g;}},forms=reliefForms(T);
 for(const teeth of [0,22,32,40,48]){
  forms.curvedBand(art,0,0,0,1,1,0,teeth);
  const mesh=art.g;
  assert.ok(mesh.attributes.normal.array.every(Number.isFinite));
  const a=mesh.index.array,edges=new Map();
  for(let i=0;i<a.length;i+=3)for(let j=0;j<3;j++){
   const p=a[i+j],q=a[i+(j+1)%3],key=p<q?p+'-'+q:q+'-'+p;
   edges.set(key,(edges.get(key)||0)+1);
  }
  for(const uses of edges.values())assert.equal(uses,2);
  forms.curvedBand(art,1,0,0,.1,.5,0xff0000,teeth);assert.equal(art.g,mesh);
 }
});

test('the seven display bodies share coating textures with their first person counterparts',()=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}
 })})};
 try{
  const kit=modelFactory(T);
  for(const id of Object.keys(WEAPONS)){
   const model=kit.equip(id),display=model.display,studio=display.clone();
   const body=display.children.find(m=>m.geometry?.hasAttribute('finishCode'));
   assert.ok(body&&body.material.isMeshStandardMaterial);
   assert.equal(body.material,studio.children.find(m=>m.geometry===body.geometry).material);
   let triangles=0,draws=0;
   display.traverse(m=>{
    if(m.isMesh&&m.visible){
     triangles+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;draws++;
    }
   });
   assert.ok(draws<=7&&triangles<50000,id+' / '+triangles);
   const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
   body.material.onBeforeCompile(shader);
   assert.equal(shader.uniforms.patinaSheet.value,patinaAtlas(T));
   assert.equal(shader.uniforms.contactMap.value,body.material.userData.field);
   assert.equal(shader.fragmentShader.split('float finishIs(').length,2);
   kit.reflectedLight(.7,.6,Math.PI/2);
   const color=shader.uniforms.roomKey.value;
   assert.equal(color.x,.7);assert.ok(Math.abs(color.z-1)<1e-6);
   kit.reflectedLight();assert.ok(color.equals(new T.Vector4(1,.49,0,1)));
  }
 }finally{globalThis.document=old;}
});
