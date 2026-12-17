import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {FrontKeys,frontLookRate} from '../dist/front-control.js';
import {frontChaseProbe,saltProject} from '../dist/front-view.js';
import {strideLookScale} from '../dist/stride.js';
import {FrontBlastFrame,saltBurst,saltFireCloud} from '../dist/front-bursts.js';
import {SaltStream} from '../dist/front-art.js';
import {frontWindBed} from '../dist/front-audio.js';
import {createBursts} from '../dist/effects.js';

const cam={x:0,y:1.7,z:0,yaw:0,pitch:0,fov:1.2};
const mode={scale:1,quality:'high',effects:'cinema',motion:1};
const event=(x,age=.22,type='burst')=>({x,y:0,z:0,seed:39,type,life:2.4,start:2-age,large:true});
const frame=(fx,clear=()=>true)=>({map:{clear},fx,time:2});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);

test('Auto sprint yields to slow walk, rescue, reverse, overlays, and vehicle boost',()=>{
  const keys=new FrontKeys(),settings={autoRun:true};
  const run=(car=false,board=false)=>keys.read(settings,car,board).fast;
  keys.add('KeyW');assert.ok(run());assert.ok(!run(false,true));assert.ok(run());
  keys.add('ShiftLeft');assert.ok(!run());assert.ok(run(true));
  keys.delete('ShiftLeft');assert.ok(!run(true));
  keys.add('KeyH');assert.ok(!run());keys.delete('KeyH');assert.ok(run());
  keys.delete('KeyW');keys.add('KeyS');assert.ok(!run());
  keys.clear();assert.ok(!run());
});

test('Optic response follows the displayed lens on reversal without lag or a hip-speed penalty',()=>{
  const prefs={sensitivity:1,zoomSense:.75,driveSense:1.2,fov:76};
  for(const car of [false,true]){
    const wide=car?1.14:prefs.fov*Math.PI/180,tight=car?.545:19*Math.PI/180;
    const scale=(fov,zoom=true)=>frontLookRate(prefs,car,zoom,19,{kind:car,fov});
    const hip=frontLookRate(prefs,car,false),aim=frontLookRate(prefs,car,true,19);
    near(scale(wide+.12),hip);near(scale(tight),aim);
    for(let i=1;i<16;i++){
      const fov=wide+(tight-wide)*i/16;
      assert.ok(scale(fov)<hip&&scale(fov)>aim);near(scale(fov),scale(fov,false));
    }
  }
  for(const optic of [undefined,19,31]){
    const tight=optic||54;
    near(strideLookScale(78,76,optic),1);
    near(strideLookScale(tight,76,optic),optic?optic/76:.65);
    assert.ok(strideLookScale((76+tight)/2,76,optic)<1);
    assert.ok(strideLookScale((76+tight)/2,76,optic)>strideLookScale(tight,76,optic));
  }
});

test('A stationary chase camera reuses its probe until a pose or world change',()=>{
  let rays=0,blocked=false;
  const map={revision:0,height:()=>0,clear:()=>{rays++;return !blocked;}};
  const c={x:3,y:0,z:0,h:3},view={};
  const read=(angle=0)=>frontChaseProbe(map,c,view,angle,-.16,10);
  for(let i=0;i<120;i++)near(read().x,-7);
  assert.equal(rays,16);
  blocked=true;map.revision++;near(read().x,c.x);assert.equal(rays,17);
  blocked=false;map.revision++;near(read().x,-7);
  c.x++;near(read().x,-6);near(read(Math.PI/2).z,-10);
  assert.equal(rays,65);
});

test('Crowds of 112 simultaneous explosions have bounded visibility work and retain the closest fire',()=>{
  const fx=Array.from({length:112},(_,i)=>event(120-i));
  const game=frame(fx),f=new FrontBlastFrame();
  for(const [quality,gpu,effects,cap] of [['high',true,'cinema',14],['auto',true,'auto',10],['high',false,'auto',6],['low',true,'cinema',4]]){
    f.select(game,cam,960,540,{...mode,quality,effects},gpu,saltProject);
    assert.equal(f.visible.length,cap);assert.equal(f.rays,cap);
    assert.equal(f.visible.at(-1).f,fx.at(-1));
    assert.equal(!!f.wave,gpu&&quality!=='low');
    assert.equal(f.pool.length,112);
  }
  game.map.clear=()=>false;
  f.select(game,cam,960,540,mode,true,saltProject);
  assert.equal(f.visible.length,0);assert.equal(f.rays,28);assert.equal(f.energy,0);assert.equal(f.wave,null);
});

test('Hidden, expired and future effects cannot leak refraction or light to the HUD',()=>{
  const f=new FrontBlastFrame();
  const game=frame([event(-17),event(41,2.4),event(10,-.1),event(76,.25,'fall'),event(45,.4,'ion'),event(14)]);
  const scan=(v=mode,c=cam)=>f.select(game,c,960,540,v,true,saltProject);
  scan();assert.equal(f.rays,3);assert.equal(f.wave.f.x,14);assert.ok(f.energy>0);
  scan({...mode,effects:'calm'});assert.equal(f.wave,null);assert.equal(f.energy,0);
  scan({...mode,motion:0});assert.equal(f.wave,null);
  scan(mode,{...cam,overview:true});assert.equal(f.rays,0);assert.equal(f.visible.length,0);
  game.map.clear=(x,y,z,u)=>u!==14;scan();assert.equal(f.wave,null);
  assert.equal(f.visible.length,2);
});

test('Visible smoke shares occlusion with the glow and uses at most four reusable textures',()=>{
  const layers=new FrontBlastFrame(),game=frame([event(22)]);
  let rays=0,sheets=0,draws=0;
  game.map.clear=()=>{rays++;return true;};
  const ctx={canvas:{width:700},save(){},restore(){},setTransform(){},drawImage(){draws++;},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},
    beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(){}};
  const fire=saltFireCloud(()=>{sheets++;return {getContext:()=>ctx};},saltProject);
  for(let i=0;i<4;i++)fire.prime(i);
  for(let i=0;i<20;i++){
    game.time=2+i/30;
    layers.select(game,cam,960,540,mode,true,saltProject);
    const {f,age,pt}=layers.visible[0];
    fire(ctx,game,cam,mode,960,540,f,age,ctx,1,pt);
  }
  assert.equal(rays,20);assert.equal(sheets,4);assert.ok(draws>140);
});

test('Flying chips and cooling embers are finite, reproducible, and cheaper on the low tier',()=>{
  const m=new SaltStream(),f=Object.freeze(event(14));
  function sample(t,low=false){
    m.count=0;m.effects='cinema';saltBurst(m,f,t,true,low);
    const data=m.pack();assert.ok(data.xyz.every(Number.isFinite));
    return data.xyz.slice();
  }
  const a=sample(.64);
  assert.ok(a.length>sample(.64,true).length);
  assert.notDeepEqual(a,sample(.72));assert.deepEqual(a,sample(.64));
  assert.ok(sample(1.94).length>0);assert.equal(sample(1.94,true).length,0);
});

test('Wind and rain beds are stereo, zero-centred, repeatable and fit the mixer headroom',()=>{
  const sums=[];
  for(const kind of ['rain','sand','wind','coast']){
    const a=frontWindBed(kind,0),b=frontWindBed(kind,1);
    assert.equal(a.length,80000);assert.deepEqual(a,frontWindBed(kind,0));assert.notDeepEqual(a,b);
    let dc=0,energy=0;
    for(const v of a){assert.ok(Math.abs(v)<=1);dc+=v;energy+=v*v;}
    assert.ok(Math.abs(dc/a.length)<.004);assert.ok(energy>40);
    sums.push(energy);
  }
  assert.equal(new Set(sums).size,4);
});

test('Classic late embers respect quality and repeat identically after seeking a replay',()=>{
  const scene=new T.Scene(),b=createBursts(T,scene);
  const ev=[{t:0,x:1,y:0,z:3,kind:'frag'}],glow=scene.children[1].geometry;
  const sample=t=>{b.seek(ev,1,t,()=>0,true);return glow.attributes.origin.array.slice(0,glow.instanceCount*3);};
  const full=sample(55);
  b.quality('low');assert.ok(sample(55).length<full.length);
  b.quality('high');sample(13);assert.deepEqual(sample(55),full);
  assert.equal(sample(130).length,0);
});
