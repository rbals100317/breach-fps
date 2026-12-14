import assert from 'node:assert/strict';
import test from 'node:test';
import {LEVELS} from '../dist/maps.js';
import {railSeconds,scenicPose,scenicRails} from '../dist/tour.js';

test('the tour offers four labelled, seekable shots of each playable map',()=>{
 assert.deepEqual(Object.keys(scenicRails).sort(),Object.keys(LEVELS).sort());
 for(const [key,rails] of Object.entries(scenicRails)){
  assert.equal(rails.length,4);
  assert.equal(new Set(rails.map(r=>r[0])).size,4);
  for(const [i,[label,start,a,b,lens]] of rails.entries()){
   assert.ok(label);
   assert.deepEqual(scenicPose(key,i,-1),[...a,lens,start]);
   assert.deepEqual(scenicPose(key,i,2),[...b,lens,start+railSeconds]);
  }
 }
});

for(const [id,level] of Object.entries(LEVELS)){
 test(id+' camera paths stay clear of walls, floors and lintels',()=>{
  const output=[];
  for(const i of scenicRails[id].keys())for(let j=0;j<=384;j++){
   const pose=scenicPose(id,i,j/384,output);
   assert.equal(pose,output);
   assert.ok(pose.every(Number.isFinite));
   const [x,y,z,a,b,c]=pose;
   assert.ok(y>.3&&Math.hypot(a-x,b-y,c-z)>1);
   for(const s of level.occluders){
    if(y>s.h+.14||y<(s.bottom??0)-.14)continue;
    if(Math.abs(x-s.x)<s.w/2+.14&&Math.abs(z-s.z)<s.d/2+.14)
     assert.fail(JSON.stringify({id,i,j,x,y,z,s}));
   }
  }
 });
}
