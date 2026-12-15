// Deterministic scene submission audit. No WebGL device, display timing
// or browser frame rate is inferred from the mesh counts.
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {Mirage} from '../dist/mirage.js';
import {Ashfall} from '../dist/ashfall.js';
import {Saltwind} from '../dist/saltwind.js';
import {FrontMatch} from '../dist/front-match.js';
import {saltTiles,saltGround} from '../dist/front-art.js';
import {saltScenery,SaltDeck} from '../dist/front-sight.js';
import {saltCamera} from '../dist/front-view.js';

const map=process.argv[2]==='mirage'?new Mirage():process.argv[2]==='ashfall'?new Ashfall():new Saltwind();
const {tiles,bridge}=saltTiles(map);saltGround(map,tiles);
const game=new FrontMatch(map,{seed:112,spawn:1,ride:'scout'});
const view={overview:false,orbit:0,tilt:0,motion:1,fov:75,scale:1};
const mat=new T.MeshBasicMaterial();
const ground=new SaltDeck(T,mat,122000),props=new SaltDeck(T,mat,288000,true);
const scene=saltScenery(map,tiles,bridge,false);
const stats=[];
function submit(cam){
  scene.select(cam,'high');
  ground.sync(scene.terrain);props.sync(scene.props);
}
for(let i=0;i<240;i++){
  game.step({forward:1,fast:true});game.events.length=0;
  const cam=saltCamera(game,view,1/30);cam.aspect=16/9;
  submit(cam);
  const calls=Number(ground.mesh.visible)+Number(props.mesh.visible);
  const chunks=scene.terrain.length+scene.props.length;
  const triangles=(ground.mesh.geometry.drawRange.count+props.mesh.geometry.drawRange.count)/3;
  const uploads=ground.uploads+props.uploads,reindexes=ground.reindexes+props.reindexes;
  submit(cam);
  assert.equal(ground.uploads+props.uploads,uploads);
  assert.equal(ground.reindexes+props.reindexes,reindexes);
  assert.ok(calls<=2&&triangles>0);
  const vertices=ground.resident+props.resident;
  assert.ok(vertices<triangles*3);
  stats.push({calls,chunks,triangles,vertices});
}
const series=key=>stats.map(x=>x[key]).sort((a,b)=>a-b);
const values=key=>{
  const list=series(key);
  return {min:list[0],median:list[Math.floor(list.length/2)],max:list.at(-1)};
};
console.log(map.rules.id+' · Static WebGL scene only · 240 views · 16:9 · high');
console.table({staticSubmissions:values('calls'),selectedBatches:values('chunks'),submittedTriangles:values('triangles'),uniqueVertices:values('vertices')});
console.log('Redundant uploads on repeated views: 0');
console.log('Terrain rebuilds',ground.rebuilds,'Scenery rebuilds',props.rebuilds);
