import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlayGuard,skipPlayShortcut} from '../dist/play-guard.js';
import {FrontKeys} from '../dist/front-control.js';
import {createStride} from '../dist/stride.js';

function setup(keyboard){
  const doc=new EventTarget(),win=new EventTarget();
  win.navigator={keyboard};
  const guard=createPlayGuard(win,doc);
  function close(){
    const e=new Event('beforeunload',{cancelable:true});
    Object.defineProperty(e,'returnValue',{value:false,writable:true});
    win.dispatchEvent(e);
    assert.equal(e.defaultPrevented,e.returnValue);
    return e.defaultPrevented;
  }
  function fullscreen(active){
    doc.fullscreenElement=active?{}:null;
    doc.dispatchEvent(new Event('fullscreenchange'));
  }
  return {guard,doc,win,close,fullscreen};
}
test('Only live, paused and unfinished sessions have unsaved progress',()=>{
  const {close,guard}=setup();
  assert.ok(!close());
  for(let i=0;i<5;i++){
    guard.set(true);guard.set(true);assert.ok(close());
    guard.set(true,false);assert.ok(close());
    guard.set(false);guard.set(false);assert.ok(!close());
  }
});
test('Fullscreen protection is scoped to gameplay and never locks Escape or Tab',async()=>{
  let locks=0,releases=0;
  const {guard,fullscreen,doc,close}=setup({
    lock(list){
      assert.ok(list.includes('KeyW'));assert.ok(!list.includes('Escape')&&!list.includes('Tab'));
      assert.ok(list.length<=8);locks++;return Promise.resolve();
    },unlock(){releases++;}
  });
  guard.set(true);assert.equal(locks,0);
  fullscreen(true);guard.set(true);await Promise.resolve();assert.equal(locks,1);
  guard.set(true,false);assert.equal(releases,1);
  guard.set(true);await Promise.resolve();assert.equal(locks,2);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(releases,2);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));await Promise.resolve();
  assert.equal(locks,3);fullscreen(false);assert.equal(releases,3);
  assert.ok(close());guard.set(false);fullscreen(true);assert.equal(locks,3);
});
test('Unsupported, declined and delayed keyboard requests leave an exit and a close warning',async()=>{
  for(const lock of [undefined,()=>Promise.reject(Error('denied')),()=>{throw Error('disabled')}]){
    let attempts=0;
    const {guard,fullscreen,close}=setup(lock?{lock(){attempts++;return lock()},unlock(){}}:null);
    fullscreen(true);guard.set(true);await Promise.resolve();
    assert.ok(close());guard.set(true,false);guard.set(true);
    assert.equal(attempts,lock?1:0);guard.set(false);assert.ok(!close());
  }
  let resolve,count=0;
  const {guard,fullscreen,close}=setup({lock:()=>new Promise(r=>resolve=r),unlock:()=>count++});
  fullscreen(true);guard.set(true);guard.set(false);resolve();await Promise.resolve();
  assert.ok(count>=1);assert.ok(!close());
});
test('Ctrl and Command shortcuts are not interpreted as movement, game menus or actions',()=>{
  for(const modifier of ['ctrlKey','metaKey']){
    for(const code of ['KeyW','KeyS','KeyA','KeyD','KeyR','KeyT','KeyB','Tab','KeyC']){
      let stopped=0;
      const e={code,[modifier]:true,shiftKey:true,cancelable:true,preventDefault(){stopped++;}};
      assert.ok(skipPlayShortcut(e,false));assert.equal(stopped,0);
      assert.ok(skipPlayShortcut(e,true));assert.equal(stopped,+['KeyW','KeyS','KeyA','KeyD','KeyR','KeyT'].includes(code));
    }
  }
  assert.equal(skipPlayShortcut({code:'KeyW',shiftKey:true},true),false);
  let hints=0;
  for(const repeat of [false,true,true])skipPlayShortcut({code:'ControlRight',repeat},true,()=>hints++);
  assert.equal(hints,1);
});
test('A held W survives a modifier tap. Only C initiates the crouch in all movement engines',()=>{
  for(const code of ['ControlLeft','ControlRight','KeyC']){
    const k=new FrontKeys();k.add('KeyW');k.add('ShiftLeft');k.add(code);
    let intent=k.read({},false);assert.equal(intent.forward,1);assert.equal(intent.crouch,code==='KeyC');
    k.delete(code);assert.equal(k.read({},false).forward,1);
    const stride=createStride(),player={x:0,y:0,z:0,vy:0,airborne:false},keys=new Set(['KeyW','ShiftLeft']);
    const map={move(p,x,z){p.x+=x;p.z+=z;},floor(){return 0;}};
    for(let i=0;i<45;i++)stride.tick(player,keys,0,1/60,map,true,false);
    stride.press(code);keys.add(code);
    stride.tick(player,keys,0,1/60,map,true,false);
    assert.equal(stride.frame.sliding,code==='KeyC');
  }
  const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/C ?\/ ?Ctrl|Ctrl ?\/ ?C/);
});