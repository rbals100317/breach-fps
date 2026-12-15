// CPU-only terrain benchmark. No renderer, GPU upload or frame-rate estimate.
// Run the same file from the root of each checkout for a paired comparison.
import * as T from '../dist/vendor/three.module.js';
import {deformFloor} from '../dist/terrain.js';
import {performance} from 'node:perf_hooks';

const rounds=Number(process.argv[2]||3);
if(!Number.isSafeInteger(rounds)||rounds<1||rounds>30)throw Error('Expected 1–30 repetitions');
function measure(id,repeat,record=null){
 const orbital=id==='orbit',floor=new T.Mesh(new T.PlaneGeometry(orbital?88:108,orbital?104:108,18,18),new T.MeshLambertMaterial());
 const samples=[];let changes=0,sum=0,points=0;
 for(let run=0;run<repeat;run++){
  const surface=deformFloor(T,floor,{id});
  let prev=null;
  for(let i=0;i<36;i++){
   const x=-40+(13.06*i)%80,z=-43+(11.5*i)%86;
   const t=performance.now();
   surface.dig(x,z);
   const ms=performance.now()-t;
   if(prev!==floor.geometry)changes++;
   prev=floor.geometry;
   if(i>=16)samples.push(ms);
   for(let j=0;j<72;j++){
    const r=j*.031,a=j*2.39996;
    const h=surface.height(x+r*Math.cos(a),z+r*Math.sin(a));
    if(!Number.isFinite(h))throw Error('Non-finite floor');
    points++;sum+=h;
    if(record&&run===0)record.push(h);
   }
  }
  surface.reset();
 }
 floor.geometry.dispose();floor.material.dispose();
 samples.sort((a,b)=>a-b);
 const at=p=>Number(samples[Math.floor(samples.length*p)].toFixed(3));
 return {id,rounds:repeat,changes,samples:samples.length,medianMs:at(.5),p90Ms:at(.9),points,heightSum:+sum.toFixed(5)};
}
for(const id of ['alpine','orbit','port'])console.log(JSON.stringify(measure(id,rounds)));
