import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../dist/core.js';
import {makeRecorder} from '../dist/rewind.js';
import {createHeatLayer} from '../dist/atlas.js';
import {scorePicker,chartTick} from '../dist/chart.js';
import {makeReplayArchive} from '../dist/archive.js';
import {summarizeMatch,readRecaps} from '../dist/record.js';

function finished(){
 const m=new Match({mode:'dm',map:'alpine',rng:()=>.47});
 const r=makeRecorder(m);m.fragLimit=1;m.time=12;
 m.damage(m.actors[1],500,m.player);
 for(const e of m.events)r.event(e);
 const tape=r.finish(123);return {row:{...summarizeMatch(m,123),hasReplay:true},tape};
}
test('Graph plot ignores padding and clamps near both ends at different widths',()=>{
 for(const scale of [.3,1,2.5]){
  for(const [x,t] of [[0,0],[12,0],[291,1200],[570,2400],[582,2400]]){
   assert.equal(chartTick(x*scale,582*scale,2400),t);
  }
 }
 assert.equal(chartTick(11,0,1200),0);
});
test('A chart click opens the exact paused time, keyboard access works, old scores remain static',()=>{
 const {row,tape}=finished(),nodes={};
 const $=name=>nodes[name]??={
  attrs:{},classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=String(v);},
  removeAttribute(k){delete this.attrs[k];},getBoundingClientRect(){return {left:10,width:582};}
 };
 let jumped;
 const probe=scorePicker($,String,{open:(data,t)=>{assert.equal(data,tape);jumped=t;}});
 probe.attach(row,tape);
 const g=$('progression'),key=(code,shiftKey=false)=>g.onkeydown({code,shiftKey,stopPropagation(){},preventDefault(){}});
 g.onclick({clientX:301,detail:1});assert.equal(jumped,360);
 key('End');key('Enter');assert.equal(jumped,720);
 assert.ok($('timelineText').textContent.includes('1 – 0'));
 key('ArrowLeft',true);key('Space');assert.equal(jumped,660);
 key('Home');key('ArrowRight');key('Enter');assert.equal(jumped,300);
 row.temporary=true;probe.message(row);assert.ok($('recordHint').textContent.includes('저장'));
 probe.attach(row,null);g.onclick({clientX:580});key('Enter');
 assert.equal(jumped,300);assert.equal(g.attrs.role,'img');assert.ok($('recordHint').hidden);
 const prev={...row};delete prev.hasReplay;
 assert.equal(readRecaps({getItem:()=>JSON.stringify([prev])}).length,1);
});

// Minimal IndexedDB test double that commits writes only after key lookup.
function shelf(){
 const data=new Map();
 const factory=()=>({open(){
  const req={};
  req.result={close(){},transaction(name,mode){
   assert.equal(name,'matches');
   const later=value=>{
    const operation={result:value};
    Promise.resolve().then(()=>{operation.onsuccess();tx.oncomplete();});
    return operation;
   };
   const table={
    put(t){assert.equal(mode,'readwrite');data.set(t.stamp,t);},
    delete(t){data.delete(t);},
    get(k){return later(data.get(k));},
    getAllKeys(){return later([...data.keys()].sort((a,b)=>a-b));}
   };
   const tx={objectStore:()=>table};return tx;
  }};
  Promise.resolve().then(()=>req.onsuccess());return req;
 }});
 return {factory,data};
}
test('Only 12 completed matches remain across a reload. Unrelated and invalid entries are ignored',async()=>{
 const {factory,data}=shelf(),{tape,row}=finished(),archive=makeReplayArchive(factory);
 for(let i=1;i<=17;i++)assert.equal(await archive.save({...tape,stamp:i}),true);
 assert.deepEqual([...data.keys()],Array.from({length:12},(_,i)=>i+6));
 const reopened=makeReplayArchive(factory);
 assert.equal(await reopened.find({...row,stamp:5}),null);
 assert.equal((await reopened.find({...row,stamp:6})).stamp,6);
 assert.equal(await reopened.find({...row,stamp:6,mode:'tactical'}),null);
 assert.equal(await reopened.find({...row,stamp:7,hasReplay:false}),null);
 data.set(13,{...tape,stamp:13,frames:new Uint16Array(6)});
 assert.equal(await reopened.find({...row,stamp:13}),null);
});
test('Database write failure keeps only the most recent in-memory replay accessible',async()=>{
 const db=makeReplayArchive(()=>({open(){
  const req={};Promise.resolve().then(()=>req.onerror());return req;
 }}));
 const {tape,row}=finished();assert.equal(await db.save(tape),null);
 assert.equal(await db.find(row),tape);
 const newer={...tape,stamp:124};await db.save(newer);
 assert.equal(await db.find(row),null);assert.equal(await db.find({...row,stamp:124}),newer);
});

test('Heat map samples only the past, shares one brush, and reuses three checkpoints across players',()=>{
 const events=Array.from({length:2000},(_,i)=>({kind:'hit',a:i%10,t:i+1,x:i%40-20,z:i%50-25,value:20+i%60}));
 let gradients=0,draws=0;
 const canvases=[];
 function canvas(){
  const sheet={count:0};
  const ctx={
   createRadialGradient(){gradients++;return {addColorStop(){}};},
   fillRect(){sheet.brush=true;},
   clearRect(){sheet.count=0;},
   drawImage(source){
    if(source.brush){sheet.count++;draws++;}
    else sheet.count=source.count;
   }
  };
  sheet.getContext=()=>ctx;canvases.push(sheet);return sheet;
 }
 const paint=createHeatLayer(events,canvas);
 assert.equal(paint(2000).count,2000);
 assert.equal(gradients,1);assert.equal(canvases.length,5);
 const before=draws;assert.equal(paint(1782).count,1782);
 assert.equal(draws-before,282);assert.equal(paint(0).count,0);
 for(const id of [1,7,3,-1,1,-1])for(const tick of [2000,100,820,200,1950,1620,431,0,1800,1200]){
  const count=events.filter(e=>e.t<=tick&&(id<0||e.a===id)).length;
  assert.equal(paint(tick,id).count,count);
 }
 assert.equal(canvases.length,5);assert.equal(gradients,1);
});
