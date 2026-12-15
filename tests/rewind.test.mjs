import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {LEVELS} from '../dist/maps.js';
import {Match} from '../dist/core.js';
import {makeRecorder,openReplay,validReplay,selectReplayEvents,eventEnd} from '../dist/rewind.js';
import {readTape,writeTape} from '../dist/tape-file.js';
import {makeReplayArchive} from '../dist/archive.js';
import {createScars,surfaceIndex} from '../dist/scars.js';
import {reviewTime,previewRecorder,describeEvent,inspectionEvents,nearestChange} from '../dist/review.js';
import {bestMoments,markedMoments} from '../dist/moments.js';
import {createBursts} from '../dist/effects.js';
import {boomLength,followYaw,followDistance,inspectionSite,inspectionPose} from '../dist/cinema.js';

const frame=(m,r)=>{
 for(const e of m.events)r.event(e);
 m.events.length=0;
 r.capture();
};
function fixture(mode='dm'){
 const m=new Match({mode,map:'orbit',rng:()=>.67}),r=makeRecorder(m);
 frame(m,r);
 return {m,r};
}
test('Replay retains final input and a per-player damage ledger without mutating the match',()=>{
 const {m,r}=fixture();m.time=4;
 const other=m.actors[1];other.armor=0;m.fragLimit=1;
 m.damage(other,20,m.player);m.damage(other,100,m.player);
 assert.equal(m.phase,'ended');
 frame(m,r);
 const tape=r.finish(1234),play=openReplay(tape);
 assert.equal(tape.events.at(-1).kind,'matchEnd');
 assert.deepEqual(selectReplayEvents(tape,'focus',0).map(e=>e.kind),['hit','hit','kill']);
 assert.equal(selectReplayEvents(tape,'focus',2).length,0);
 const snap=play.seek(239);
 assert.equal(snap.actors[1].alive,true);assert.equal(snap.actors[1].health,100);
 assert.deepEqual(snap.score,[0,0]);
 const end=play.seek(240);
 assert.deepEqual(end.score,[1,0]);assert.equal(end.actors[1].health,0);
 assert.equal(end.phase,'ended');assert.equal(m.player.kills,1);
 assert.equal(eventEnd(tape.events,240),4);assert.equal(eventEnd(tape.events,239.999),0);
 assert.equal(describeEvent(tape.events[0],tape.names),'YOU → ECHO  −20');
 assert.equal(reviewTime(3603,true),'01:00.0');
});
test('Scoring between snapshots is exact even when a relay point emits no event',()=>{
 const {m,r}=fixture('relay');
 m.time=7/60;m.score[0]=1;m.trackScore();r.capture();
 m.time=12/60;r.capture();
 const reader=openReplay(r.finish());
 assert.equal(reader.seek(6.999).score[0],0);
 assert.equal(reader.seek(7).score[0],1);
 assert.equal(reader.seek(2).score[0],0);
});
test('A contested area with no owner updates exactly, even before the next sample',()=>{
 const {m,r}=fixture('relay');
 m.time=1/60;m.relay.contested=true;r.capture();
 m.time=2/60;m.relay.contested=false;r.capture();
 const reader=openReplay(r.finish());
 assert.equal(reader.seek(1).relay.contested,true);
 assert.equal(reader.seek(0).relay.contested,false);
 assert.equal(reader.seek(2).relay.contested,false);
});
test('Yaw uses shortest arc, positions use simulation time, respawn never crosses the map',()=>{
 const {m,r}=fixture();
 m.player.x=-1;m.player.yaw=3.13;r.capture(true);
 m.time=.1;m.player.x=1;m.player.yaw=-3.13;r.capture();
 m.time=.2;m.player.x=34;m.player.lifeId++;r.capture();
 m.time=1800;r.capture();
 const tape=r.finish(),p=openReplay(tape);
 assert.ok(Math.abs(p.sample(3,0).yaw-Math.PI)<.01);
 assert.ok(Math.abs(p.sample(3,0).x)<.002);
 assert.equal(p.sample(11.99,0).x,1);assert.equal(p.sample(12,0).x,34);
 assert.equal(p.seek(1e6).tick,108000);
 assert.equal(p.seek(-99).tick,0);
});
test('Irregular samples preserve clouds, round resets, order and exact pit / window states',()=>{
 const {m,r}=fixture('tactical');
 m.time=12;m.phase='live';m.emit('live');frame(m,r);
 m.time=13;r.event({type:'burst',kind:'smoke',x:0,z:2,actor:7});
 r.terrain('pit',{x:2,z:4});r.terrain('crack',{x:0,z:.04,id:0,u:.53,v:.4});r.capture();
 m.time=15;r.terrain('glass',{x:0,z:.04,id:0,u:.61,v:.65});r.capture();
 m.time=22;m.newRound();frame(m,r);
 const tape=r.finish();const reader=openReplay(tape);
 assert.equal(reader.seek(14*60).clouds.length,1);
 assert.equal(reader.seek(14*60).terrain.length,2);
 assert.equal(reader.seek(15*60).terrain.length,3);
 assert.equal(reader.seek(22*60).terrain.length,0);
 assert.equal(reader.seek(22*60).clouds.length,0);
 assert.equal(reader.seek(13*60-1).terrain.length,0);
 const root=new T.Group(),index=surfaceIndex(),floor=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshLambertMaterial());
 index.register(0,1,0,1,1,.08,0,'glass');
 const scars=createScars(T,root,LEVELS.orbit,floor,index);
 let count=0;scars.listen(()=>count++);
 scars.restore(reader.seek(15*60).terrain);
 assert.equal(scars.snapshot().shattered,1);
 assert.ok(scars.height(2,4)<0);
 scars.restore(reader.seek(14*60).terrain);
 assert.equal(scars.snapshot().shattered,0);assert.equal(scars.snapshot().damaged,1);
 assert.equal(scars.snapshot().fragments,0);
 scars.restore(reader.seek(22*60).terrain);
 assert.equal(scars.height(2,4),0);assert.equal(scars.snapshot().damaged,0);
 assert.equal(count,0);
 scars.blast({x:1,z:2,y:.2});assert.equal(count,2);
});
test('Invalid, outdated or mismatched local replays cannot activate a saved game',()=>{
 const {m,r}=fixture();m.time=1;
 const a=r.finish(123);
 assert.ok(validReplay(a));
 assert.equal(validReplay({...a,version:99}),false);
 assert.equal(validReplay(a,{stamp:122,mode:a.mode,map:a.map}),false);
 assert.equal(validReplay({...a,frames:a.frames.slice(1)}),false);
 assert.equal(validReplay({...a,events:[{kind:'hit',t:99,a:-1,b:99}]}),false);
 assert.equal(validReplay({...a,map:'__proto__'}),false);
 assert.equal(validReplay(null),false);
});
test('A wall stops the replay camera but high overhead geometry permits passage below it',()=>{
 const a={x:0,z:0,y:0},level={occluders:[{x:0,z:2,w:4,d:.5,h:8,bottom:3.6}]};
 assert.equal(boomLength(level,a,0,0,1,5),5);
 level.occluders[0].bottom=0;
 const len=boomLength(level,a,0,0,1,5);assert.ok(len>1&&len<1.75);
 assert.equal(boomLength(level,a,0,0,-1,5),5);
 assert.equal(boomLength(level,a,1,0,0,5),5);
});
for(const id of Object.keys(LEVELS))test(id+' | sample reel is a real, isolated CPU sequence and supports arbitrary seeks',()=>{
 const run=previewRecorder(id);
 let tape;
 for(let i=0;i<32;i++)tape=run.slice();
 assert.ok(validReplay(tape));assert.equal(run.progress,1);
 assert.ok(tape.events.some(e=>e.kind==='kill'));
 assert.ok(tape.events.some(e=>e.kind==='hit'));
 const changes=inspectionEvents(tape);
 assert.ok(changes.some(e=>e.kind==='pit'));
 for(const e of changes){
  const site=inspectionSite(LEVELS[id],e,null);
  assert.ok(site);
  const pos=inspectionPose(LEVELS[id],site,site.angle,site.tilt,site.range);
  assert.ok(pos.distance>=1.3);
 }
 assert.equal(tape.duration,1440);assert.equal(tape.stamp,0);
 assert.ok(tape.frames.byteLength<150000);
 const reader=openReplay(tape);
 for(const tick of [0,1440,1003,30,689,112,1202,51]){
  const state=reader.seek(tick);
  assert.equal(state.tick,tick);assert.equal(state.actors.length,10);
  for(const a of state.actors)assert.ok(Number.isFinite(a.x+a.y+a.z+a.yaw));
 }
});
test('Storage denial retains the latest tape in memory and never rejects the results screen',async()=>{
 const {m,r}=fixture();m.time=2;
 const tape=r.finish(18);
 const db=makeReplayArchive(()=>{throw Error('unavailable');});
 assert.equal(await db.save(tape),null);
 assert.equal(await db.find({stamp:18,map:tape.map,mode:tape.mode,hasReplay:true}),tape);
 assert.equal(await db.find({stamp:7,hasReplay:true}),null);
});

test('Decals survive a file round-trip and clear on holes, broken windows and round changes',()=>{
 const {m,r}=fixture('tactical'),root=new T.Group(),idx=surfaceIndex();
 const floor=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshLambertMaterial());
 idx.register(0,1,0,1,1,.08,0,'glass');
 const scars=createScars(T,root,LEVELS.orbit,floor,idx);
 scars.listen(r.terrain);
 const strike=(p,n)=>scars.strike({object:floor,point:new T.Vector3(...p),face:{normal:new T.Vector3(...n)}},new T.Vector3(...n).negate());
 m.time=12;m.phase='live';m.emit('live');frame(m,r);
 m.time=13;strike([2,0,4],[0,1,0]);strike([4,0,2],[0,1,0]);frame(m,r);
 assert.equal(scars.snapshot().marks,2);
 m.time=14;scars.blast({x:2,z:4,y:.1});frame(m,r);
 assert.equal(scars.snapshot().marks,1);
 m.time=16;strike([0,1,0],[0,0,1]);frame(m,r);
 assert.equal(scars.snapshot().marks,2);
 m.time=17;strike([0,1,0],[0,0,1]);frame(m,r);
 assert.equal(scars.snapshot().marks,1);
 m.time=22;m.newRound();frame(m,r);
 const copy=readTape(writeTape(r.finish(42)));assert.ok(copy);
 const changes=inspectionEvents(copy);
 assert.deepEqual(changes.map(e=>e.kind),['pit','crack','glass']);
 assert.equal(scars.paneAt(changes[1]).y,1);
 assert.equal(scars.paneAt({...changes[1],x:2}),null);
 const reader=openReplay(copy);
 let fired=0;scars.listen(()=>fired++);
 for(const [time,count] of [[13,2],[17,1],[14,1],[16,2],[22,0],[12,0],[16,2]]){
  const s=reader.seek(time*60);scars.restore(s.terrain);scars.repaint(s.marks);
  assert.equal(scars.snapshot().marks,count);
  assert.equal(scars.snapshot().shattered,Number(time===17));
  const mesh=root.children.find(o=>o.geometry?.attributes?.damage&&o.instanceMatrix?.count===256);
  const transforms=mesh.instanceMatrix.array;
  let visible=0;
  for(let i=0;i<mesh.count;i++)if(transforms[i*16+15])visible++;
  assert.equal(visible,count);
 }
 assert.equal(fired,0);
 assert.ok(!selectReplayEvents(copy,'all',0).some(e=>e.kind==='wipe'||e.kind==='print'));
});
test('At most the most recent 256 live marks are visible even across repeated slot reuse',()=>{
 const {m,r}=fixture('dm');
 for(let id=0;id<770;id++){
  m.time=(1+id)/60;
  r.terrain('print',{id,x:id%20,y:.1,z:.2,nx:0,ny:1,nz:0,size:.15,metal:false,terrain:true});
 }
 r.terrain('wipe',{id:1,x:0,z:0});
 const t=r.finish(),s=openReplay(t);
 assert.equal(s.seek(770).marks.length,255);
 assert.equal(s.seek(770).marks.at(-1).id,768);
 assert.equal(s.seek(769).marks.length,256);
 assert.equal(s.seek(3).marks.length,3);
 assert.equal(s.seek(0).marks.length,0);
 const invalid=t.events.map((e,i)=>i===3?{...e,nz:5}:e);
 assert.equal(validReplay({...t,events:invalid}),false);
});

test('Backward seeks reconstruct the same burst buffers and an elevated cloud at its recorded height',()=>{
 const {m,r}=fixture();m.time=1;
 for(const kind of ['frag','smoke','flash'])r.event({type:'burst',kind,x:1,y:2.75,z:4,actor:1});
 m.time=4;const tape=readTape(writeTape(r.finish(197))),viewer=openReplay(tape);
 const root=new T.Scene(),fx=createBursts(T,root,new T.PointLight());
 const read=(t,reduce=false)=>{
  const s=viewer.seek(t);
  fx.seek(tape.events,s.eventIndex,t,()=>2,true,reduce);
  return root.children.map(({geometry:g})=>Array.from(g.attributes.origin.array.slice(0,g.instanceCount*3)));
 };
 assert.ok(viewer.seek(90).clouds[0].y>=2.75);
 const reference=read(66);
 assert.ok(reference.some(v=>v.length>0));assert.equal(fx.wave().y,2.75);
 assert.ok(read(220).every(v=>!v.length));
 assert.ok(read(50).every(v=>!v.length));
 assert.deepEqual(read(66),reference);
 assert.ok(read(66,true).every(v=>!v.length));
 assert.equal(fx.wave(),null);fx.clear();
});
test('Reversible glass fragments are stable after a long seek and respect motion settings',()=>{
 const root=new T.Group(),index=surfaceIndex(),floor=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshLambertMaterial());
 index.register(0,1,0,1,1,.08,0,'glass');
 const scars=createScars(T,root,LEVELS.orbit,floor,index);
 const pane={x:0,z:.04,id:0,u:.41,v:.78};
 const events=[{...pane,t:120,kind:'crack'},{...pane,t:144,kind:'glass'}];
 const debris=root.children.find(o=>o.instanceMatrix?.count===216);
 function read(t,still=false){
  scars.replayGlass(events,t,still);
  const a=Array.from(debris.instanceMatrix.array.slice(0,16*debris.count));
  assert.ok(a.every(Number.isFinite));
  for(let i=13;i<a.length;i+=16)assert.ok(a[i]>=.0119);
  return a;
 }
 const start=read(150);
 assert.ok(start.length>=34*16);assert.ok(read(126).length>0);
 assert.equal(read(115).length,0);assert.equal(read(285).length,0);
 assert.deepEqual(read(150),start);
 assert.equal(read(150,true).length,0);assert.deepEqual(read(150),start);
});
test('Heading follows the short arc across the signed angle boundary and rejects rotation noise',()=>{
 const a={id:3,lifeId:0,alive:true,yaw:Math.PI};
 const reader={sample(t,id,out){
  assert.equal(id,3);
  return Object.assign(out,a,{yaw:t<30?Math.PI-.15:t>30?-Math.PI+.15:Math.PI});
 }};
 assert.ok(Math.abs(followYaw(reader,30,a)-Math.PI)<1e-9);
 const jerk={sample(t,id,out){return Object.assign(out,a,{yaw:0});}};
 const shot={...a,yaw:1.2};
 assert.ok(Math.abs(followYaw(jerk,30,shot)-.3)<1e-9);
 assert.equal(followYaw(reader,30,{...shot,alive:false}),shot.yaw);
});

test('A new life cannot inherit the previous camera heading',()=>{
 const a={id:2,lifeId:1,alive:true,yaw:.7};
 const reader={sample(t,id,out){
  return Object.assign(out,a,t<60?{lifeId:0,yaw:-1.5}:{alive:false,yaw:2});
 }};
 assert.ok(Math.abs(followYaw(reader,60,a)-a.yaw)<1e-9);
});

test('Replay camera retracts at once, expands smoothly and samples only the current life',()=>{
 const level={occluders:[{x:0,z:1.2,w:.7,d:.5,h:4}]};
 const near={id:0,lifeId:3,alive:true,x:0,y:0,z:0},open={...near,x:2};
 const reader={sample(t,id,out){return Object.assign(out,t<=60?near:open);}};
 const distance=(actor,t)=>followDistance(level,reader,t,actor,0,0,1,4);
 const limit=boomLength(level,near,0,0,1,4);
 assert.ok(limit>0&&limit<1);
 assert.equal(distance(near,66),limit);
 assert.equal(distance(open,63),limit+1);
 assert.equal(distance(open,66),limit+2);
 assert.equal(distance(open,69),limit+3);
 assert.equal(distance(open,72),4);
 assert.equal(distance({...open,lifeId:4},63),4);
 assert.equal(distance(open,63),limit+1);
});

test('Comparison ignores effects and maps ties and simultaneous events consistently',()=>{
 const events=[{t:0,kind:'pit'},{t:35,kind:'print'},{t:36,kind:'frag'},{t:36,kind:'pit'},
  {t:66,kind:'glass'},{t:66,kind:'glass'},{t:98,kind:'crack'}];
 const list=inspectionEvents({events});
 assert.equal(list.length,4);assert.equal(nearestChange([],0),-1);
 assert.equal(nearestChange(list,0),0);assert.equal(nearestChange(list,51),0);
 assert.equal(nearestChange(list,52),1);assert.equal(nearestChange(list,66),2);
 assert.equal(nearestChange(list,90),3);assert.equal(nearestChange(list,120),3);
});

test('An inspection avoids the wall behind the camera and aims at a fixed terrain position',()=>{
 const map={occluders:[{x:0,z:1,h:6,w:4,d:.5}]},hit={kind:'pit',x:0,z:0};
 const site=inspectionSite(map,hit);
 assert.ok(site.angle!==0);
 const view=inspectionPose(map,site,site.angle,site.tilt,site.range);
 assert.ok(view.distance>=4.49);assert.ok(view.y>2);
 const blocked=inspectionPose(map,site,0,.1,site.range);
 assert.ok(blocked.distance<.7);
 assert.deepEqual(inspectionPose(map,site,site.angle,site.tilt,site.range),view);
});

test('Glass inspection uses the registered façade plane with the original orientation',()=>{
 const map={occluders:[{x:0,z:0,h:6,w:4,d:2}]},e={kind:'crack',x:0,z:1};
 assert.equal(inspectionSite(map,e,null),null);
 const pane={x:0,y:1.6,z:1,nx:0,nz:1,w:1.3,h:2};
 const site=inspectionSite(map,e,pane);
 const eye=inspectionPose(map,site,site.angle,site.tilt,site.range);
 assert.equal(site.angle,0);assert.equal(eye.distance,2.9);assert.ok(eye.z>3);
});

test('Manual markers retain time and subject after a portable round-trip and have separate filters',()=>{
 const {m,r}=fixture();m.time=2;
 assert.equal(r.markMoment(),1);
 assert.equal(r.markMoment(),0);m.time=2.9;assert.equal(r.markMoment(),0);
 m.time=6;assert.equal(r.markMoment(2),2);
 m.time=14;assert.equal(r.markMoment(4),3);
 m.time=18;const tape=readTape(writeTape(r.finish(400)));
 assert.ok(tape);
 const markers=selectReplayEvents(tape,'bookmarks',0);
 assert.deepEqual(markers.map(e=>[e.t,e.a,e.value]),[[120,0,1],[360,2,2],[840,4,3]]);
 assert.equal(selectReplayEvents(tape,'scene',0).length,0);
 assert.equal(selectReplayEvents(tape,'focus',2).length,1);
 assert.equal(selectReplayEvents(tape,'goal',0).filter(e=>e.kind==='bookmark').length,0);
 assert.equal(describeEvent(markers[0],tape.names),'내 표시 1  ·  '+tape.names[0]);
 const windows=markedMoments(tape);
 assert.deepEqual(windows.map(c=>[c.from,c.to,c.focus]),[[0,240,0],[241,480,2],[600,960,4]]);
 assert.equal(bestMoments(tape).length,0);
 assert.equal(validReplay({...tape,events:[{...markers[0],a:-1}]}),false);
 assert.equal(validReplay({...tape,events:[{...markers[0],value:2}]}),false);
});

test('Bookmarks merge overlapping views, stop at a round reset, and never exceed the cap',()=>{
 const {m,r}=fixture();
 for(let i=0;i<24;i++){
  m.time=i+1;assert.equal(r.markMoment(),i+1);
 }
 m.time=27;assert.equal(r.markMoment(),-1);
 const tape=r.finish(44);
 const merged=markedMoments(tape);
 assert.equal(merged.length,1);assert.equal(merged[0].marks,24);
 assert.equal(merged[0].to,26*60);
 const events=[{kind:'bookmark',a:1,t:150},{kind:'round',t:200},{kind:'bookmark',a:1,t:210}];
 assert.deepEqual(markedMoments({duration:260,events}).map(e=>[e.from,e.to]),[[0,199],[200,260]]);
});

test('A bookmark on a simulation step does not duplicate snapshots or change the score or events',()=>{
 const {m,r}=fixture();
 m.time=1;r.capture(true);r.markMoment(0);r.capture(true);
 m.time=3;const tape=r.finish();
 assert.equal(tape.frames.length,3*(10+8*7));
 assert.deepEqual(openReplay(tape).seek(60).score,[0,0]);
 assert.equal(m.events.length,0);
});
