import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {WEAPONS} from '../dist/core.js';
import {createCasings} from '../dist/casings.js';
import {renderReport,renderClink,FX_RATE,soundRack,fxCeiling} from '../dist/sound.js';

function rms(signal,start,end,low=false){
 const from=Math.floor(start*FX_RATE),to=Math.floor(end*FX_RATE);
 let y=0,total=0;
 for(let i=from;i<to;i++){
  const x=signal[i]||0;
  y+=.028*(x-y);
  total+=(low?y:x)**2;
 }
 return Math.sqrt(total/(to-from));
}

test('All seven reports have a clean transient, stereo decay, silence at both ends and distinct variations',()=>{
 const unique=new Set();
 for(const key of Object.keys(WEAPONS)){
  const [left,right]=renderReport(key);
  assert.equal(left.length,right.length);
  assert.ok(left.length>FX_RATE*.3&&left.length<FX_RATE*1.6);
  for(const data of [left,right]){
   assert.ok(data.every(v=>Math.abs(v)<.97));
   assert.equal(Math.abs(data[0]),0);
   assert.equal(Math.abs(data.at(-1)),0);
   assert.ok(rms(data,0,.03)>.19,key);
   assert.ok(rms(data,.18,.27)<rms(data,0,.03)*.55);
  }
  assert.deepEqual(left.slice(0,200),right.slice(0,200));
  assert.notDeepEqual(left.slice(1500,3000),right.slice(1500,3000));
  assert.notDeepEqual(left.slice(0,300),renderReport(key,1)[0].slice(0,300));
  unique.add(left[193]);
 }
 assert.equal(unique.size,7);
});

test('SPECTRE and NIVAL have more bass, longer stereo returns and stronger attacks than the AR mix',()=>{
 for(let i=0;i<3;i++){
  const [a,n,s]=['ar','nival','sniper'].map(key=>renderReport(key,i)[0]);
  assert.ok(s.length>n.length&&n.length>a.length);
  for(const low of [true,false]){
   const weight=d=>rms(d,0,.12,low);
   assert.ok(weight(s)>weight(n)&&weight(n)>weight(a)*(low?1.7:1.4));
  }
  assert.ok(rms(s,.24,.44)>rms(n,.24,.44)*1.6);
  assert.ok(rms(n,.24,.44)>rms(a,.24,.44)*2);
 }
});

test('Metal samples change in tone and fade out while short impacts remain audible',()=>{
 const samples=Array.from({length:5},(_,i)=>renderClink(i));
 assert.equal(new Set(samples.map(a=>a[143])).size,5);
 for(const data of samples){
  assert.ok(data.every(v=>Math.abs(v)<.85));
  assert.ok(rms(data,0,.02)>.12&&rms(data,.15,.2)<.008);
 }
});

test('The listen button and studio use the same three contacts, timing and handedness as the floor',()=>{
 const calls=[],fx=createCasings(T,new T.Group(),8,(...args)=>calls.push(args));
 const flat={solids:[],stairs:[]};
 fx.sample('crown',1);assert.equal(calls.length,0);
 fx.sample('sniper',-1);
 const sample=calls.splice(0);
 assert.deepEqual(sample.map(c=>c[1]),[1,2,3]);
 assert.ok(sample.every(c=>c[3]===-1&&c[4]>.45&&c[4]<1.5));
 const times=[];
 fx.emit('sniper',new T.Vector3(0,1.43,0),null,-1,true);
 for(let frame=1;frame<=180;frame++){
  fx.advance(1/120,flat);
  if(calls.length>times.length)times.push(frame/120);
 }
 assert.equal(times.length,3);
 assert.ok(times.every((t,i)=>Math.abs(t-sample[i][4])<.04));
 calls.length=0;fx.clear();
 fx.emit('ar',new T.Vector3(0,1,0),null,1,false);
 for(let i=0;i<20;i++)fx.advance(.1,flat);
 assert.equal(calls.length,0);
 fx.prepare({key:'ar',g:new T.Group()},'fire',1.7,()=>{});
 fx.seek(.82);fx.seek(.5);fx.hear(.4,.4,1);assert.equal(calls.length,0);
 fx.hear(.4,1.24,1);assert.ok(calls.length>=1);
 const n=calls.length;fx.hear(1.24,0,1);assert.equal(calls.length,n);
 fx.hear(.4,1.24,1);assert.equal(calls.length,2*n);
});

function fakeContext(){
 const starts=[],stops=[],pans=[];
 const node=()=>({connect:n=>n,disconnect(){}});
 const gain=()=>({...node(),gain:{value:1,setTargetAtTime(){}}});
 const context={
  currentTime:2,createGain:gain,createWaveShaper:node,
  createBuffer:(channels,n,rate)=>{assert.equal(rate,FX_RATE);return {channels,getChannelData:()=>new Float32Array(n)};},
  createBufferSource:()=>({...node(),playbackRate:{},start(time){starts.push({time,buf:this.buffer});},stop(time){stops.push(time);}}),
  createStereoPanner:()=>{const pan={};pans.push(pan);return {...node(),pan};},
  createBiquadFilter:()=>({...node(),frequency:{},Q:{}})
 };
 return {context,starts,stops,pans};
}

test('Mix controls isolate the two buses, respect global mute, cap simultaneous voices and stop queued audio',()=>{
 const {context,starts,stops,pans}=fakeContext(),master=context.createGain();
 const rack=soundRack(context,master);
 const metal=()=>rack.clink(.049,1,6,-1,.69);
 rack.mix(0,1);rack.shot('ar');metal();
 assert.equal(starts.length,1);assert.equal(starts[0].time,2.69);
 assert.equal(starts[0].buf.channels,1);assert.ok(pans[0].value<0);
 rack.mix(1,0);rack.shot('ar');metal();
 assert.equal(starts.length,2);assert.equal(starts[1].buf.channels,2);
 master.gain.value=0;rack.shot('ar');metal();assert.equal(starts.length,2);
 master.gain.value=.6;rack.mix(1,1);
 for(let n=0;n<100;n++)rack.shot('ar',12);
 assert.ok(starts.length-stops.length<=40);
 assert.equal(new Set(starts.map(s=>s.buf)).size,4);
 rack.clear();
 assert.equal(stops.length,starts.length);
 assert.ok(stops.every(t=>t<2.02));
});

test('Shared output preserves silence and small signals, limits peaks symmetrically',()=>{
 const {context}=fakeContext();
 const curve=fxCeiling(context).curve;
 assert.equal(curve[2048],0);
 assert.equal(curve[3072],.5);
 assert.ok(curve.every((v,i)=>Math.abs(v)<.94&&v===-curve[curve.length-i-1]&&(i===0||v>=curve[i-1])));
});
