import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../dist/core.js';
import {bestMoments} from '../dist/moments.js';
import {makeRecorder,openReplay} from '../dist/rewind.js';
import {readTape,writeTape,replayCRC,replayFileLimit} from '../dist/tape-file.js';

function testTape(mode='dm'){
 const m=new Match({mode,map:'solara',rng:()=>.37});
 const r=makeRecorder(m);
 for(let n=0;n<120;n++){
  m.update(1/60);
  for(const e of m.events)r.event(e);
  m.events.length=0;
  r.capture();
 }
 return r.finish(913);
}
for(const mode of ['cache','dm','tactical','relay'])test(mode+' | portable replay round trip keeps binary snapshots and event order',()=>{
 const original=testTape(mode),bytes=writeTape(original),next=readTape(bytes);
 assert.equal(replayCRC(Uint8Array.from([49,50,51,52,53,54,55,56,57])),0xcbf43926);
 assert.ok(next);
 assert.deepEqual(next.frames,original.frames);
 assert.deepEqual(next.events,JSON.parse(JSON.stringify(original.events)));
 assert.deepEqual(next.names,original.names);
 assert.equal(next.stamp,913);
 assert.equal(next.duration,120);
 const a=openReplay(original),b=openReplay(next);
 for(const t of [120,0,8.5,62])assert.deepEqual(b.seek(t),a.seek(t));
});
test('A truncated, oversized or damaged recording is never opened',()=>{
 const data=writeTape(testTape());
 for(const malformed of [null,new ArrayBuffer(12),data.slice(0,-2),new ArrayBuffer(replayFileLimit+1),data.slice(0,23)]){
  assert.equal(readTape(malformed),null);
 }
 for(const at of [0,6,8,12,16,20,24,25,70,data.byteLength-1]){
  const copy=data.slice(0);
  new Uint8Array(copy)[at]^=1;
  assert.equal(readTape(copy),null);
 }
 assert.ok(readTape(data));
});
test('An intact checksum does not bypass entity, header or text validation',()=>{
 const t=testTape('relay');
 t.names[0]='<i>YOU</i>';
 assert.equal(readTape(writeTape(t)),null);
 t.names[0]='YOU';
 t.frames[14]=101;
 assert.equal(readTape(writeTape(t)),null);
 t.frames[14]=100;t.frames[10]=0;
 assert.equal(readTape(writeTape(t)),null);
 t.frames[10]=32768;
 const data=writeTape(t),bytes=new Uint8Array(data);
 bytes[24]=255;
 new DataView(data).setUint32(16,replayCRC(bytes.subarray(24)),true);
 assert.equal(readTape(data),null);
});
test('Highlights collapse a sequence of actions and keep five distinct windows in time order',()=>{
 const events=Array.from({length:9},(_,i)=>({kind:'kill',b:i===2?0:1,a:4,t:600*i+200}));
 events.splice(3,0,{kind:'kill',b:0,a:2,t:1560});
 const t={duration:5040,names:['YOU','ECHO','NOVA','KITE','ONYX'],events};
 const output=bestMoments(t);
 assert.equal(output.length,5);
 for(const [i,c] of output.entries()){
  assert.ok(c.from>=0&&c.from<=c.event.t&&c.event.t<=c.to&&c.to<=t.duration);
  if(i)assert.ok(output[i-1].to<c.from);
 }
 assert.equal(bestMoments(t,1)[0].event.t,1560);
 assert.equal(bestMoments(t,1)[0].focus,0);
 assert.equal(bestMoments({...t,events:[]}).length,0);
});
test('A highlight cannot straddle the round reset, follow an invalid actor or exceed the record',()=>{
 const events=[
  {kind:'kill',b:1,a:2,t:1170},{kind:'round',t:1200},
  {kind:'bank',a:0,value:3,t:1210},{kind:'deny',a:-1,t:1215},
  {kind:'kill',a:0,b:0,t:1231},{kind:'matchEnd',t:1245}
 ];
 const clips=bestMoments({duration:1245,names:['YOU','ECHO','SAGE'],events});
 assert.equal(clips.length,2);assert.equal(clips[0].to,1199);
 assert.equal(clips[1].from,1200);assert.equal(clips[1].to,1245);assert.equal(clips[1].focus,0);
});
