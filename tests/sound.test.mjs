import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS} from '../dist/core.js';
import {renderReport,FX_RATE,soundRack,fxCeiling} from '../dist/sound.js';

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

test('All three takes open at a matched level without muting the initial attack',()=>{
 for(const key of Object.keys(WEAPONS)){
  const levels=[0,1,2].map(n=>{
   const pair=renderReport(key,n);
   return [.012,.045].map(end=>10*Math.log10(pair.reduce((e,d)=>e+rms(d,0,end)**2,0)/2));
  });
  for(const ms of [0,1]){
   const values=levels.map(l=>l[ms]);
   assert.ok(Math.max(...values)-Math.min(...values)<.13,key+' '+values);
   assert.ok(Math.min(...values)>-14);
  }
 }
});

function fakeContext(){
 const starts=[],stops=[],fades=[];
 const node=()=>({connect:n=>n,disconnect(){}});
 const gain=()=>({...node(),gain:{value:1,setTargetAtTime:(target,time)=>fades.push([target,time])}});
 const context={
  currentTime:2,sampleRate:48000,createGain:gain,createWaveShaper:node,
  createBuffer:(channels,n,rate)=>{
   const data=Array.from({length:channels},()=>new Float32Array(n));
   return {channels,rate,data,getChannelData:i=>data[i]};
  },
  createBufferSource:()=>({...node(),playbackRate:{value:1},start(time=0){starts.push({time,buf:this.buffer,source:this});},stop(time){stops.push({time,source:this});}}),
  createBiquadFilter:()=>({...node(),frequency:{},Q:{}})
 };
 return {context,starts,stops,fades};
}

test('Cold output starts with silence and a full-level first report, before the first physical contact',()=>{
 const {context,starts}=fakeContext(),rack=soundRack(context,context.createGain());
 rack.prime();rack.prime();rack.shot('ar');
 assert.equal(starts.length,2);
 assert.ok(starts[0].buf.data[0].every(n=>n===0));
 assert.ok(starts[1].time>context.currentTime);
 assert.equal(starts[1].buf.channels,2);
 assert.deepEqual(starts[1].buf.data,renderReport('ar',0));
 assert.equal(typeof rack.foley.brass,'function');
});

test('A new player shot fades the previous local tail only. CPU shots do not change its take or level',()=>{
 const {context,starts,stops,fades}=fakeContext(),rack=soundRack(context,context.createGain());
 rack.shot('ar');rack.shot('ar',4);rack.shot('ar',14);assert.equal(stops.length,0);
 context.currentTime+=.11;
 rack.shot('ar');assert.equal(stops.length,1);
 assert.equal(stops[0].source,starts[0].source);
 assert.deepEqual(fades,[[0,context.currentTime]]);
 assert.deepEqual(starts.at(-1).buf.data,renderReport('ar',1));
 rack.shot('ar'); // Simulated catch-up tick on a slow frame.
 assert.ok(starts.at(-1).time-context.currentTime>.04);
 const old=starts[0].source;old.onended();
 context.currentTime=3;rack.shot('ar');
 assert.strictEqual(stops.at(-1).source,starts[4].source);
});

test('Master and shot mute suppress reports, polyphony is bounded and clear cancels pending audio',()=>{
 const {context,starts,stops}=fakeContext(),master=context.createGain();
 const rack=soundRack(context,master);
 rack.mix(0);rack.shot('ar');rack.shot('ar',10);assert.equal(starts.length,0);
 rack.mix(1);master.gain.value=0;rack.shot('ar');assert.equal(starts.length,0);
 master.gain.value=.6;
 for(let n=0;n<100;n++)rack.shot('ar',12);
 assert.ok(starts.length-stops.length<=40);
 assert.equal(new Set(starts.map(s=>s.buf)).size,3);
 rack.clear();
 assert.equal(stops.length,starts.length);
 assert.ok(stops.every(s=>s.time<2.02));
});

test('Shared output preserves silence and small signals, limits peaks symmetrically',()=>{
 const {context}=fakeContext();
 const curve=fxCeiling(context).curve;
 assert.equal(curve[2048],0);
 assert.equal(curve[3072],.5);
 assert.ok(curve.every((v,i)=>Math.abs(v)<.94&&v===-curve[curve.length-i-1]&&(i===0||v>=curve[i-1])));
});
