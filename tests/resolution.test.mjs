import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveResolution} from '../dist/resolution.js';
function simulate(mode,rate,seconds,play=true){
 for(let i=0;i<rate*seconds;i++)mode.sample(1/rate,play);
 return mode.scale;
}
test('World resolution ignores pauses, background tabs, isolated slow frames and initial load',()=>{
 const mode=adaptiveResolution();
 simulate(mode,20,1);
 for(let i=0;i<14;i++){simulate(mode,60,1.28);mode.sample(.08,true);}
 assert.equal(mode.scale,1);
 simulate(mode,15,20,false);assert.equal(mode.scale,1);
 for(let i=0;i<30;i++)mode.sample(.31,true);
 assert.equal(mode.scale,1);
});
test('Sustained overload changes one tier at a time and recovery requires headroom',()=>{
 const mode=adaptiveResolution();
 assert.equal(simulate(mode,30,2.5),.9);
 assert.equal(simulate(mode,30,25),.7);
 assert.equal(simulate(mode,60,3),.7);
 assert.equal(simulate(mode,55,8),.7);
 assert.equal(simulate(mode,120,6),.8);
 assert.equal(simulate(mode,60,20),1);
 simulate(mode,49,5);assert.ok(mode.scale<1);
 mode.reset();assert.equal(mode.scale,1);
});
test('Temporary stutters and alternating fast and slow frames cannot force constant resizing',()=>{
 const mode=adaptiveResolution();let changes=0,last=mode.scale;
 for(let i=0;i<1200;i++){
  const scale=mode.sample(i%3?1/72:1/45,true);
  if(scale!==last)changes++;
  last=scale;
 }
 assert.ok(changes<=3);
});
