import * as THREE from './vendor/three.module.js';
import {Match,WEAPONS,SOLIDS,SITES,clamp,dist} from './core.js';

const $=id=>document.getElementById(id),show=(id,on=true)=>$(id).classList.toggle('hidden',!on);
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'});}catch(e){show('loading',false);show('error');$('errorText').textContent='WebGL을 사용할 수 없습니다. 브라우저의 하드웨어 가속을 켜고 Chrome 또는 Edge에서 다시 열어 주세요.';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.autoClear=false;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb5d4df);scene.fog=new THREE.Fog(0xb5d4df,65,210);
const camera=new THREE.PerspectiveCamera(78,innerWidth/innerHeight,.07,300);camera.rotation.order='YXZ';
const viewScene=new THREE.Scene(),viewCamera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,.015,5);viewScene.add(new THREE.HemisphereLight(0xe6faff,0x747a72,2.5));const viewLight=new THREE.DirectionalLight(0xfff0d5,2.5);viewLight.position.set(-2,3,1);viewScene.add(viewLight);
scene.add(new THREE.HemisphereLight(0xdceef6,0x6e7d76,2.25));const sun=new THREE.DirectionalLight(0xffeccd,3.0);sun.position.set(-38,64,32);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=65;sun.shadow.camera.bottom=-55;sun.shadow.camera.near=5;sun.shadow.camera.far=150;sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;scene.add(sun);scene.add(sun.target);
const materials=new Map(),boxGeo=new THREE.BoxGeometry(1,1,1);
function mat(color,roughness=.8,metalness=.05){const key=[color,roughness,metalness].join();if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));return materials.get(key);}
function box(parent,x,y,z,w,h,d,color,shadow=true){const mesh=new THREE.Mesh(boxGeo,typeof color==='number'?mat(color):color);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function cyl(parent,x,y,z,r,h,color,segments=10){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),typeof color==='number'?mat(color):color);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function label(text,width=512,height=256,bg='#233e47',fg='#d9eeec',fontSize=110){const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${fontSize}px Arial`;ctx.fillText(text,width/2,height/2);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.8});}
function panel(text,x,y,z,w,h,rotation=0,bg,fg,fontSize){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),label(text,512,256,bg,fg,fontSize));m.position.set(x,y,z);m.rotation.y=rotation;scene.add(m);return m;}
const solidsMeshes=[];
function makeWorld(){
 const groundCanvas=document.createElement('canvas');groundCanvas.width=groundCanvas.height=256;const ctx=groundCanvas.getContext('2d');ctx.fillStyle='#718184';ctx.fillRect(0,0,256,256);let seed=19;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<8000;i++){const v=110+rnd()*55;ctx.fillStyle=`rgba(${v},${v+7},${v+8},.2)`;ctx.fillRect(rnd()*256,rnd()*256,1+rnd()*2,1+rnd()*2);}ctx.strokeStyle='#4e626760';ctx.lineWidth=1;ctx.strokeRect(.5,.5,255,255);const tex=new THREE.CanvasTexture(groundCanvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(12,15);const floor=box(scene,0,-.25,0,58,.5,70,new THREE.MeshStandardMaterial({map:tex,roughness:.96}));floor.castShadow=false;solidsMeshes.push(floor);
 const water=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),mat(0x508b9f,.32,.18));water.rotation.x=-Math.PI/2;water.position.y=-2.3;scene.add(water);
 box(scene,0,-1,0,66,1.5,80,0x788e90);box(scene,0,-.1,40,66,.2,10,0x8d9c9a);
 for(const b of SOLIDS){const m=box(scene,b.x,b.h/2,b.z,b.w,b.h,b.d,b.color||(b.type==='building'?0xb9c8c5:b.type==='crate'?0x8a7b63:0x788f94));solidsMeshes.push(m);
  if(b.type==='wall'){box(scene,b.x,b.h,b.z,b.w+.15,.18,b.d+.15,0x38565d);continue;}
  if(b.type==='building'){
   box(scene,b.x,.55,b.z,b.w+.06,1.1,b.d+.06,0x385760);box(scene,b.x,b.h+.08,b.z,b.w+.5,.18,b.d+.5,0x2b4953);
   const side=b.x<0?1:-1;for(let j=-6;j<=6;j+=4){box(scene,b.x+side*(b.w/2+.03),3.5,b.z+j,.08,1.5,2.6,0x3f6778);box(scene,b.x+side*(b.w/2+.09),3.5,b.z+j,.05,1.6,.07,0xadc6c6);}
   for(const sign of [-1,1]){box(scene,b.x,2,b.z+sign*(b.d/2+.03),4,3,.08,0x536f77);for(let j=0;j<10;j++)box(scene,b.x,.6+j*.28,b.z+sign*(b.d/2+.09),4,.035,.025,0x7b9398,false);box(scene,b.x,4.05,b.z+sign*(b.d/2+.8),5,.1,1.8,0x405d63);}
   box(scene,b.x-2,b.h+.55,b.z-2,2,1,2,0x819a9f);box(scene,b.x+2,b.h+.3,b.z+4,2.5,.5,3,0x7d959b);
   const pipe=cyl(scene,b.x-side*(b.w/2+.12),3,b.z+3,.12,6,0x788f91);pipe.castShadow=false;
   panel(b.x<0?'TERMINAL 01':'FREIGHT / 02',b.x,4.9,b.z+b.d/2+.06,6,1,0,'#c3d1cc','#344e55',48);
  }else if(b.type==='container'){
   box(scene,b.x,b.h,b.z,b.w+.06,.1,b.d+.06,0x263d46);
   for(let j=-b.d/2+.25;j<b.d/2;j+=.5)for(const s of [-1,1])box(scene,b.x+s*(b.w/2+.035),b.h/2,b.z+j,.07,b.h-.1,.07,b.color,false);
   for(const s of [-1,1]){box(scene,b.x,b.h/2,b.z+s*(b.d/2+.03),.045,b.h-.15,.07,0xbed0c9,false);box(scene,b.x-.9,b.h/2,b.z+s*(b.d/2+.04),.055,b.h-.3,.06,0xa4b8b6,false);box(scene,b.x+.9,b.h/2,b.z+s*(b.d/2+.04),.055,b.h-.3,.06,0xa4b8b6,false);}
   panel('BRK / LOGISTICS',b.x,b.h*.66,b.z+b.d/2+.06,b.w*.8,.46,0,'#263d46','#d1e0da',48);
  }else{
   for(const y of [.1,b.h-.1])box(scene,b.x,y,b.z,b.w+.05,.15,b.d+.05,0x4a5350,false);
   for(const x of [-b.w*.34,b.w*.34])box(scene,b.x+x,b.h/2,b.z,.13,b.h+.05,b.d+.08,0x575e56,false);
   panel('CARGO',b.x,b.h*.6,b.z+b.d/2+.06,1.3,.5,0,'#8a7b63','#e0d3ae',80);
  }
 }
 for(const s of SITES){const color=s.name==='A'?0xe5ac6e:0x75c4c1;const ring=new THREE.Mesh(new THREE.RingGeometry(4.5,4.65,64),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.65}));ring.rotation.x=-Math.PI/2;ring.position.set(s.x,.018,s.z);scene.add(ring);const tile=new THREE.Mesh(new THREE.PlaneGeometry(3.1,3.1),label(s.name,256,256,s.name==='A'?'#b77d46':'#3d8e94','#e5e9d8',180));tile.rotation.x=-Math.PI/2;tile.position.set(s.x,.022,s.z);scene.add(tile);panel(`${s.name} / SECTOR`,s.x,3.5,-33.94,5,1.5,0,'#314b54',s.name==='A'?'#edbd7e':'#9ee0d6',75);}
 for(let z=-30;z<34;z+=4){box(scene,-4,.012,z,.08,.02,1.7,0xc7bd88,false);box(scene,4,.012,z,.08,.02,1.7,0xc7bd88,false);}
 for(const x of [-25,25])for(const z of [-26,24]){const post=cyl(scene,x,4.5,z,.08,9,0x3c515b);post.castShadow=false;box(scene,x+(x<0?1:-1)*.5,9,z,1.2,.09,.12,0x3c515b);box(scene,x+(x<0?1:-1),8.95,z,.6,.08,.35,0xd6d7c0);}
 // Distant port equipment keeps the arena readable while establishing scale.
 for(const [x,z] of [[42,-31],[-43,-25],[48,20]]){box(scene,x,13,z,1.4,26,1.4,0xb4a589);box(scene,x,25,z,2,1.5,27,0xb4a589);box(scene,x,26,z-8,3,2.5,3,0x6a838a);for(let j=0;j<7;j++)box(scene,x,23,z-12+j*4,1.5,.15,.15,0x607781);box(scene,x,13,z-12,.08,22,.08,0x425b66);}
 for(let i=0;i<14;i++){const x=-70+i*11,z=-65-rnd()*20,h=8+rnd()*18;box(scene,x,h/2-2,z,7,h,9,[0x819eaa,0x7d98a6,0x91a9b0][i%3],false);}
 for(let i=0;i<9;i++)box(scene,-50+i*12,-.9,53,8,.1,.04,0x7eb0c3,false);
 for(let i=0;i<3;i++){const group=new THREE.Group();group.position.set(-40+i*45,52+i*4,-95);for(let k=0;k<4;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),mat(0xe6eef0));m.scale.set(14,2.5,5);m.position.set(k*9,Math.sin(k)*1.2,0);group.add(m);}scene.add(group);}
}
makeWorld();

const botModels=new Map(),hitMeshes=[],effects=[];let weaponGroup=null,weaponKey=null,muzzle=null,muzzleTimer=0,recoil=0,hitTime=0,hurtTime=0,noticeUntil=0,noticePriority=0,footstepAt=0,bombBeepAt=0;
const bombModel=new THREE.Group();box(bombModel,0,.13,0,.45,.24,.3,0x353c37);box(bombModel,0,.26,0,.2,.03,.14,new THREE.MeshBasicMaterial({color:0xe97053}));scene.add(bombModel);bombModel.visible=false;
function makeBot(a){const g=new THREE.Group();scene.add(g);const suit=a.team===0?0x3a666f:0x9c7257;const dark=0x23333c;const meshes=[];const add=(m,head=false)=>{m.userData={actor:a.id,head};meshes.push(m);hitMeshes.push(m);return m;};
 const torso=add(box(g,0,1.08,0,.57,.62,.32,suit));add(box(g,0,1.12,-.18,.48,.43,.1,dark));for(const x of [-.16,0,.16])box(g,x,1.02,-.25,.11,.16,.08,0x53676a,false);
 const head=add(new THREE.Mesh(new THREE.SphereGeometry(.19,12,8),mat(0x5a6c6c)),true);head.scale.set(1,1.15,1);head.position.y=1.66;g.add(head);add(box(g,0,1.65,-.165,.29,.09,.07,0x14252c),true);add(box(g,0,1.51,-.07,.26,.14,.23,0x263b42),true);
 const limbs=[];for(const x of [-.16,.16]){const leg=new THREE.Group();leg.position.set(x,.77,0);g.add(leg);add(box(leg,0,-.25,0,.22,.5,.25,suit));add(box(leg,0,-.58,-.055,.24,.24,.34,dark));limbs.push(leg);}
 for(const x of [-.38,.38]){const arm=new THREE.Group();arm.position.set(x,1.29,0);g.add(arm);arm.rotation.x=-.7;add(box(arm,0,-.21,0,.18,.45,.2,suit));add(box(arm,0,-.43,0,.17,.13,.18,dark));}
 box(g,.2,1.22,-.38,.1,.14,.53,0x172b34);const barrel=cyl(g,.2,1.23,-.72,.025,.22,0x2b3940);barrel.rotation.x=Math.PI/2;
 const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.1),new THREE.MeshBasicMaterial({color:0x90f0d4}));marker.position.y=2.14;g.add(marker);marker.visible=match?.mode==='tactical'&&a.team===0;
 botModels.set(a.id,{g,limbs,meshes,marker});return g;
}
function clearBots(){for(const b of botModels.values()){scene.remove(b.g);b.g.traverse(m=>{if(m.geometry&&m.geometry!==boxGeo)m.geometry.dispose();});}botModels.clear();hitMeshes.length=0;}
function makeWeapon(key){if(weaponGroup){viewScene.remove(weaponGroup);weaponGroup.traverse(o=>{if(o.geometry&&o.geometry!==boxGeo)o.geometry.dispose();});}weaponKey=key;const g=new THREE.Group();weaponGroup=g;viewScene.add(g);const steel=mat(0x26333a,.36,.75),body=mat(key==='sniper'?0x67786c:key==='smg'?0x587377:0x425b61,.55,.55),black=mat(0x18262d,.65,.25),glove=mat(0x4e5c59,.86),skin=mat(0xbda78c,.9);const short=key==='pistol';
 if(short){box(g,0,0,-.22,.09,.1,.3,steel);box(g,0,-.1,-.12,.08,.18,.11,black);box(g,0,.06,-.32,.025,.035,.03,black);box(g,0,.06,-.1,.06,.025,.025,black);}
 else{box(g,0,0,-.25,.13,.15,.4,body);box(g,0,-.03,.02,.11,.12,.23,black);box(g,0,-.08,.14,.13,.23,.08,black);box(g,0,-.12,-.1,.085,.18,.1,black).rotation.x=-.25;box(g,0,-.15,-.3,.09,.22,.13,steel).rotation.x=.15;box(g,0,-.01,-.51,.1,.12,key==='sniper'?.46:.3,body);
  for(let i=0;i<8;i++)box(g,0,.08,-.12-i*.045,.14,.018,.018,black,false);
  for(const x of [-.055,.055])for(let i=0;i<5;i++)box(g,x,.015,-.44-i*.04,.015,.035,.022,black,false);
  const barrel=cyl(g,0,.01,key==='sniper'?-.88:-.75,.025,key==='sniper'?.33:.23,steel);barrel.rotation.x=Math.PI/2;const tip=cyl(g,0,.01,key==='sniper'?-1.06:-.89,.035,.09,black);tip.rotation.x=Math.PI/2;
  if(key==='sniper'){const scope=cyl(g,0,.18,-.3,.068,.38,black,16);scope.rotation.x=Math.PI/2;box(g,0,.1,-.25,.07,.1,.07,steel);const glass=cyl(g,0,.18,-.5,.055,.006,mat(0x549ea0,.1,.5),16);glass.rotation.x=Math.PI/2;}else{box(g,0,.12,-.19,.07,.08,.04,black);box(g,0,.12,-.19,.035,.035,.045,mat(0x72c4bd,.2,.2));box(g,0,.11,-.59,.02,.075,.03,black);}
 }
 const arm1=box(g,.03,-.23,.07,.14,.14,.4,skin);arm1.rotation.x=-.3;box(g,0,-.13,-.1,.13,.14,.15,glove);if(!short){const left=box(g,-.12,-.15,-.22,.13,.13,.5,skin);left.rotation.y=-.45;box(g,-.05,-.09,-.46,.16,.12,.15,glove);}
 const flashMat=new THREE.MeshBasicMaterial({color:0xffdd88,transparent:true,opacity:.9,depthWrite:false});muzzle=new THREE.Mesh(new THREE.ConeGeometry(.09,.28,7),flashMat);muzzle.rotation.x=-Math.PI/2;muzzle.position.set(0,.01,short?-.45:key==='sniper'?-1.18:-1.01);g.add(muzzle);muzzle.visible=false;
}

let audioCtx=null,master=null,noiseBuffer=null,volume=.6;
function audioStart(){if(!audioCtx){audioCtx=new (window.AudioContext||window.webkitAudioContext)();master=audioCtx.createGain();master.gain.value=volume;master.connect(audioCtx.destination);noiseBuffer=audioCtx.createBuffer(1,audioCtx.sampleRate*.3,audioCtx.sampleRate);const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/d.length*8);}audioCtx.resume();}
function tone(freq,duration=.1,gain=.1,type='sine',end=freq){if(!audioCtx||audioCtx.state!=='running')return;const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(1,end),t+duration);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(master);o.start();o.stop(t+duration);}
function shotSound(key,distance=0){if(!audioCtx||audioCtx.state!=='running')return;const gain=distance?clamp(1-distance/65,.05,.55):1,t=audioCtx.currentTime,source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),g=audioCtx.createGain();source.buffer=noiseBuffer;filter.type='lowpass';filter.frequency.value=key==='sniper'?2200:key==='smg'?3800:2800;g.gain.value=(key==='sniper'?.65:.4)*gain;source.connect(filter);filter.connect(g);g.connect(master);source.start();tone(key==='sniper'?95:155,.12,.23*gain,'triangle',38);}

let match=null,mode='dm',paused=false,shopOpen=false,settingsOpen=false,settingsBack='menu',started=false,locked=false,dragLook=false,ads=false,yaw=0,pitch=0,velocity={x:0,z:0},crouch=0,matchConfig=null;
let keys=new Set(),shooting=false,mousePressed=false,stepAccumulator=0,lastFrame=performance.now(),renderTime=0,hudAt=0;
let settings={sensitivity:1,volume:.6,quality:'high'};
try{settings={...settings,...JSON.parse(localStorage.getItem('breach-settings')||'{}')};}catch{}
$('sensitivity').value=settings.sensitivity;$('volume').value=settings.volume;$('quality').value=settings.quality;volume=settings.volume;$('sensValue').textContent=Number(settings.sensitivity).toFixed(2);$('volumeValue').textContent=Math.round(volume*100)+'%';
function applyQuality(){const high=$('quality').value==='high';renderer.shadowMap.enabled=high;renderer.setPixelRatio(Math.min(devicePixelRatio,high?1.6:1));scene.traverse(o=>{if(o.material)o.material.needsUpdate=true;});}
applyQuality();
function saveSettings(){settings={sensitivity:Number($('sensitivity').value),volume:Number($('volume').value),quality:$('quality').value};volume=settings.volume;if(master)master.gain.value=volume;try{localStorage.setItem('breach-settings',JSON.stringify(settings));}catch{}}
function notice(title,sub='',duration=3,labelText='FIELD REPORT',priority=1){if(match&&match.time<noticeUntil&&priority<noticePriority)return;$('noticeTitle').textContent=title;$('noticeSub').textContent=sub;$('noticeLabel').textContent=labelText;show('notification');noticeUntil=(match?.time||0)+duration;noticePriority=priority;}
function resetInputs(){keys.clear();shooting=false;mousePressed=false;ads=false;velocity.x=velocity.z=0;}
function capture(){audioStart();try{const p=$('game').requestPointerLock();p?.catch(()=>{dragLook=true;notice('마우스를 누른 채 시점을 조작하세요','이 브라우저에서는 마우스 고정이 제한됩니다.',5);});}catch{dragLook=true;}}
function release(){if(document.pointerLockElement)document.exitPointerLock();resetInputs();}
function startGame(){matchConfig={mode,difficulty:$('difficulty').value,weapon:$('loadout').value};match=new Match(matchConfig);started=true;paused=false;shopOpen=false;settingsOpen=false;clearBots();for(const a of match.actors)if(a.id)makeBot(a);yaw=match.player.yaw;pitch=0;recoil=0;crouch=0;makeWeapon(match.player.slot);for(const id of ['menu','results','pause','shop','settings','death','scoreboard'])show(id,false);show('hud');$('feed').innerHTML='';resetInputs();capture();handleEvents();if(mode==='dm')notice('사냥이 시작됩니다','20킬을 먼저 달성하세요. 사망 시 3초 후 재출격합니다.',4,'DEATHMATCH');}
function lobby(){started=false;paused=false;shopOpen=false;match=null;release();clearBots();bombModel.visible=false;for(const id of ['hud','results','pause','shop','settings','scoreboard'])show(id,false);show('menu');updateRecord();}
function pauseGame(){if(!started||match.phase==='ended'||shopOpen||settingsOpen)return;paused=true;release();show('pause');show('scoreboard',false);}
function resume(){paused=false;show('pause',false);capture();}
function toggleShop(open){if(open&&(!match||match.mode!=='tactical'||match.phase!=='buy')){if(match)notice('구매 시간이 아닙니다','다음 라운드 준비 시간에 B를 누르세요.',2);return;}shopOpen=open;show('shop',open);if(open){release();drawShop();}else if(started&&!paused&&!settingsOpen)capture();}
function drawShop(){const p=match.player;$('shopMoney').textContent='$'+Math.floor(p.money).toLocaleString();$('shopTimer').textContent='구매 종료까지 '+Math.ceil(match.phaseTime)+'초';$('shopItems').innerHTML=['smg','ar','sniper','armor'].map(key=>{const w=WEAPONS[key],armor=key==='armor',price=armor?650:w.price;return `<button class="shop-item" data-buy="${key}" ${p.money<price||(armor&&p.armor===100)?'disabled':''}><svg class="weapon-icon" viewBox="0 0 100 35" aria-hidden="true"><path d="${armor?'M30 3 17 8 15 28 50 34 85 28 83 8 70 3 64 12 36 12Z':'M3 9h14l7 5h33v-4h6v4h31v4H63v5H45l-2 11H32l3-11H24l-5 9h-8l4-12H3Z'}"/></svg><div><b>${armor?'KEVLAR':w.name}</b><small>${armor?'방어구 100 회복':w.label+' · '+w.mag+'발 / 탄창'}</small></div><strong>$${price.toLocaleString()}</strong></button>`;}).join('');for(const btn of $('shopItems').querySelectorAll('button'))btn.onclick=()=>{if(match.buy(btn.dataset.buy)){tone(650,.08,.09);makeWeapon(p.slot);drawShop();$('shopMessage').textContent=(WEAPONS[btn.dataset.buy]?.name||'방어구')+' 구매 완료';}};}
function openSettings(back){settingsBack=back;settingsOpen=true;show('settings');if(started){paused=true;release();show('pause',false);}}
function closeSettings(){settingsOpen=false;show('settings',false);if(settingsBack==='pause')show('pause');}
function updateRecord(){try{const r=JSON.parse(localStorage.getItem('breach-record')||'null');$('record').textContent=r?`BEST ${r.kills} KILLS / ${r.matches} MATCHES`:'LOCAL RECORD / READY';}catch{}}
updateRecord();
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{mode=btn.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>{const selected=b===btn;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});});
$('deploy').onclick=startGame;$('again').onclick=startGame;$('resultLobby').onclick=lobby;$('resume').onclick=resume;$('quit').onclick=lobby;$('settingsBtn').onclick=()=>openSettings('menu');$('pauseSettings').onclick=()=>openSettings('pause');$('closeSettings').onclick=closeSettings;$('closeShop').onclick=()=>toggleShop(false);$('shopDone').onclick=()=>toggleShop(false);
for(const id of ['sensitivity','volume','quality'])$(id).oninput=()=>{saveSettings();$('sensValue').textContent=settings.sensitivity.toFixed(2);$('volumeValue').textContent=Math.round(volume*100)+'%';if(id==='quality')applyQuality();};
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===$('game');if(!locked&&started&&!paused&&!shopOpen&&!settingsOpen&&match.phase!=='ended')pauseGame();});
document.addEventListener('pointerlockerror',()=>{dragLook=true;});
document.addEventListener('contextmenu',e=>{if(started)e.preventDefault();});
document.addEventListener('keydown',e=>{if(!started){if(e.code==='Escape'&&settingsOpen)closeSettings();return;}if(['Space','Tab','KeyW','KeyA','KeyS','KeyD','ControlLeft','ShiftLeft'].includes(e.code))e.preventDefault();if(e.code==='Escape'){if(settingsOpen)closeSettings();else if(shopOpen)toggleShop(false);else if(paused)resume();else pauseGame();return;}if(e.code==='KeyB'&&!e.repeat&&!paused&&!settingsOpen){toggleShop(!shopOpen);return;}if(paused||shopOpen||settingsOpen||match.phase==='ended')return;keys.add(e.code);if(e.code==='KeyR')match.reload();if(e.code==='Digit1'){match.selectWeapon(match.player.primary);makeWeapon(match.player.slot);ads=false;}if(e.code==='Digit2'){match.selectWeapon('pistol');makeWeapon('pistol');ads=false;}if(e.code==='Tab')show('scoreboard');});
document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Tab')show('scoreboard',false);});
document.addEventListener('mousemove',e=>{if(!started||paused||shopOpen||settingsOpen||match.phase==='ended'||!match.player.alive)return;if(!locked&&!(dragLook&&mousePressed))return;const sens=settings.sensitivity*.002*(ads&&match.player.slot==='sniper'?.33:ads?.65:1);yaw-=e.movementX*sens;pitch=clamp(pitch-e.movementY*sens,-1.5,1.5);});
document.addEventListener('mousedown',e=>{if(!started||paused||shopOpen||settingsOpen||match.phase==='ended')return;if(e.button===0){if(!locked&&!dragLook){capture();return;}shooting=true;mousePressed=true;shoot();}if(e.button===2)ads=!ads;});
document.addEventListener('mouseup',e=>{if(e.button===0){shooting=false;mousePressed=false;}});
window.addEventListener('blur',()=>{if(started)pauseGame();resetInputs();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)pauseGame();});
const ray=new THREE.Raycaster(),vec=new THREE.Vector3();
function tracer(start,end,color=0xffde96,ttl=.07){if(effects.length>55)return;const geometry=new THREE.BufferGeometry().setFromPoints([start,end]);const m=new THREE.Line(geometry,new THREE.LineBasicMaterial({color,transparent:true,opacity:.75}));scene.add(m);effects.push({m,life:ttl,ttl});}
function impact(p,head=false){if(effects.length>55)return;const m=new THREE.Mesh(new THREE.SphereGeometry(.035,5,4),new THREE.MeshBasicMaterial({color:head?0xffcc74:0xb9f5ed}));m.position.copy(p);scene.add(m);effects.push({m,life:.16,ttl:.16});}
function shoot(){if(!match||paused||shopOpen||settingsOpen||!match.player.alive)return;const p=match.player,w=WEAPONS[p.slot];if(!match.fire(p))return;
 updateCamera(0);const spread=w.spread*(ads?.35:1)*(p.move>2?3:1)*(crouch>.5?.6:1)+(p.slot==='sniper'&&!ads?.045:0);ray.setFromCamera({x:(Math.random()-.5)*spread,y:(Math.random()-.5)*spread},camera);
 const targets=hitMeshes.filter(m=>match.actors[m.userData.actor]?.alive);scene.updateMatrixWorld(true);const hits=ray.intersectObjects([...solidsMeshes,...targets],false);const hit=hits[0];const end=hit?hit.point:ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(85));tracer(ray.ray.origin.clone().add(new THREE.Vector3(.15,-.13,0).applyQuaternion(camera.quaternion)),end);
 if(hit){if(hit.object.userData.actor!==undefined){const target=match.actors[hit.object.userData.actor],head=hit.object.userData.head;match.damage(target,w.damage*(head?w.head:1),p,head);}impact(end,hit.object.userData.head);}
 pitch=clamp(pitch+w.kick*(ads?.65:1),-1.5,1.5);yaw+=(Math.random()-.5)*w.kick*.45;recoil=1;muzzleTimer=.055;
}

function handleEvents(){for(const e of match.events.splice(0)){
 if(e.type==='spawn'&&e.actor===0){yaw=match.player.yaw;pitch=0;velocity.x=velocity.z=0;show('death',false);if(weaponKey!==match.player.slot)makeWeapon(match.player.slot);}
 if(e.type==='shot'){const a=match.actors[e.actor];shotSound(e.weapon,e.actor?dist(a,match.player):0);if(e.actor&&a.target!==null){const target=match.actors[a.target];if(target)tracer(new THREE.Vector3(a.x,1.35,a.z),new THREE.Vector3(target.x,(target.y||0)+1.2,target.z),0xf6bd79,.045);}}
 if(e.type==='reload'&&e.actor===0){tone(190,.08,.1,'square',90);setTimeout(()=>tone(300,.07,.04,'square',160),250);}
 if(e.type==='hit'){if(e.attacker===0){hitTime=.14;$('hitmarker').style.color=e.head?'#f9bb78':'#fff';tone(e.head?1300:900,.035,.045);}if(e.actor===0){hurtTime=.35;tone(65,.15,.15,'triangle');}}
 if(e.type==='kill'){const a=match.actors[e.attacker],victim=match.actors[e.actor],row=document.createElement('div');row.className='kill'+(e.attacker===0?' player':'');row.innerHTML=`<span>${a.name}</span><em>${WEAPONS[e.weapon].name}${e.head?' ⊕':''}</em><b>${victim.name}</b>`;$('feed').prepend(row);while($('feed').children.length>5)$('feed').lastChild.remove();setTimeout(()=>row.remove(),6000);if(e.attacker===0){tone(500,.15,.12,'sine',950);notice(e.head?'HEADSHOT':'적 처치',`${victim.name} · +$300`,1.5,'CONFIRMED',0);}if(e.actor===0){ads=false;show('death');$('death').innerHTML=match.mode==='dm'?'재출격 대기<small>잠시 후 전장으로 복귀합니다</small>':'전투 불능<small>아군의 전투를 관전합니다 · 다음 라운드에 복귀</small>';}}
 if(e.type==='round'){notice(`ROUND ${e.round} · ${e.attackTeam===0?'공격':'방어'}`,e.attackTeam===0?'A 또는 B 구역에서 E를 길게 눌러 설치하세요.':'구역을 방어하고 설치된 폭탄을 해체하세요.',10,e.round===7?'SIDE SWITCH / 공수 교대':'B 키로 무기 구매',2);bombBeepAt=0;}
 if(e.type==='live'){if(shopOpen){shopOpen=false;show('shop',false);capture();}notice('작전 개시',match.attackTeam===0?'폭탄을 운반하고 구역을 확보하세요.':'A · B 구역을 방어하세요.',2,'LIVE',3);tone(440,.2,.1,'sine',660);}
 if(e.type==='plant'){notice('폭탄이 설치되었습니다',`${e.site} 구역 · 40초 후 폭발`,5,'BOMB PLANTED',4);tone(740,.3,.1);}
 if(e.type==='pickup'&&e.actor===0)notice('폭탄을 획득했습니다','A 또는 B 구역으로 이동하세요.',2);
 if(e.type==='drop')notice('폭탄이 떨어졌습니다','공격팀은 폭탄에 다가가 회수할 수 있습니다.',2);
 if(e.type==='roundEnd'){notice(e.team===0?'라운드 승리':'라운드 패배',e.reason,5,`${match.score[0]} — ${match.score[1]}`,5);tone(e.team===0?660:220,.4,.12,'triangle');show('objective',false);}
 if(e.type==='explode'){tone(45,.8,.5,'sawtooth',18);hurtTime=.5;}
 if(e.type==='matchEnd')endScreen();
 }}
function endScreen(){shopOpen=false;release();for(const id of ['shop','pause','scoreboard'])show(id,false);show('results');const p=match.player,win=match.result===0;$('resultTitle').textContent=win?'VICTORY':'MATCH COMPLETE';$('resultEyebrow').textContent=match.mode==='dm'?'DEATHMATCH / BREAKWATER':'TACTICAL / BREAKWATER';$('resultSub').textContent=match.mode==='dm'?`${match.actors[match.result].name} 승리 · ${match.actors[match.result].kills}킬`:`${match.score[0]} : ${match.score[1]} · ${win?'우리 팀 승리':'상대 팀 승리'}`;$('resultKills').textContent=p.kills;$('resultDeaths').textContent=p.deaths;$('resultKD').textContent=(p.kills/Math.max(1,p.deaths)).toFixed(2);try{const prev=JSON.parse(localStorage.getItem('breach-record')||'{}');localStorage.setItem('breach-record',JSON.stringify({kills:Math.max(prev.kills||0,p.kills),matches:(prev.matches||0)+1}));}catch{}}

function updatePlayer(dt){const p=match.player;if(!p.alive||match.phase==='ended')return;const movingAllowed=match.phase==='live';crouch=THREE.MathUtils.damp(crouch,keys.has('ControlLeft')||keys.has('KeyC')?1:0,12,dt);p.crouch=crouch;const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),norm=Math.max(1,Math.hypot(forward,strafe));const sprint=keys.has('ShiftLeft')&&!ads&&forward>0;const speed=crouch>.5?2.3:ads?3.3:sprint?7.1:5.1;const vx=(-Math.sin(yaw)*forward+Math.cos(yaw)*strafe)/norm*speed,vz=(-Math.cos(yaw)*forward-Math.sin(yaw)*strafe)/norm*speed;
 velocity.x=THREE.MathUtils.damp(velocity.x,movingAllowed?vx:0,15,dt);velocity.z=THREE.MathUtils.damp(velocity.z,movingAllowed?vz:0,15,dt);p.move=Math.hypot(velocity.x,velocity.z);p.yaw=yaw;
 if(movingAllowed){movePlayer(dt);if(keys.has('Space')&&p.y<=.001&&crouch<.2){p.vy=6.1;keys.delete('Space');}p.vy-=17*dt;p.y=Math.max(0,p.y+p.vy*dt);if(p.y===0)p.vy=0;}
 if(shooting&&WEAPONS[p.slot].auto&&(!sprint||p.move<2))shoot();
 if(p.move>2&&p.y<.01&&match.time>footstepAt){footstepAt=match.time+(sprint?.28:.4);tone(70,.06,.025,'triangle',30);}
}
// Shared collision keeps the first-person camera and CPU movement consistent.
import {moveActor} from './core.js';
function movePlayer(dt){moveActor(match.player,velocity.x*dt,velocity.z*dt);}
function updateCamera(dt){if(!match)return;let p=match.player;if(!p.alive&&match.mode==='tactical'){const ally=match.actors.find(a=>a.alive&&a.team===0);if(ally){camera.position.set(ally.x,2.7,ally.z+1);camera.rotation.set(-.22,ally.yaw,0,'YXZ');return;}}const bob=p.alive&&p.move>1&&p.y===0?Math.sin(renderTime*12)*.026*Math.min(p.move/5,1):0;camera.position.set(p.x,Math.max(.4,(p.y||0)+1.64-crouch*.6)+bob,p.z);camera.rotation.set(pitch,yaw,Math.sin(renderTime*6)*.003*p.move/5,'YXZ');const targetFov=ads?(p.slot==='sniper'?24:58):78;camera.fov=dt?THREE.MathUtils.damp(camera.fov,targetFov,14,dt):camera.fov;camera.updateProjectionMatrix();}
function updateModels(dt){for(const a of match.actors){if(!a.id)continue;const b=botModels.get(a.id);b.g.visible=a.alive;if(!a.alive)continue;b.g.position.set(a.x,a.y||0,a.z);b.g.rotation.y=a.yaw;for(let i=0;i<b.limbs.length;i++)b.limbs[i].rotation.x=Math.sin(renderTime*10+i*Math.PI+a.id)*.45*clamp(a.move/3,0,1);b.marker.visible=match.mode==='tactical'&&a.team===0;}
 const b=match.bomb;bombModel.visible=!!b&&['dropped','planted'].includes(b.state);if(bombModel.visible){bombModel.position.set(b.x,.02,b.z);bombModel.children[1].material.color.setHex(Math.sin(renderTime*9)>0?0xff6848:0x632f23);}
 if(b?.state==='planted'&&match.phase==='live'&&match.time>bombBeepAt){bombBeepAt=match.time+clamp(b.timer/40,.15,1);tone(1450,.07,.09);}
 if(weaponKey!==match.player.slot)makeWeapon(match.player.slot);recoil=THREE.MathUtils.damp(recoil,0,15,dt);muzzleTimer-=dt;muzzle.visible=muzzleTimer>0;muzzle.rotation.z=renderTime*37;
 const p=match.player,reloading=p.reloadAt>0;const reloadProgress=reloading?1-(p.reloadAt-match.time)/WEAPONS[p.slot].reload:0;const swing=reloading?Math.sin(reloadProgress*Math.PI):0;const aim=ads&&p.slot!=='sniper';weaponGroup.position.set(aim?.035:.26,-.28-swing*.25+Math.sin(renderTime*9)*.007*p.move/5,-.32+recoil*.07);weaponGroup.rotation.set(recoil*.09-swing*.35,aim?-.015:-.035,Math.sin(renderTime*6)*.008*p.move/5-swing*.45);weaponGroup.visible=p.alive&&!(ads&&p.slot==='sniper');
}
const radar=$('radar').getContext('2d');
function drawRadar(){const c=radar,W=200,H=220;const sx=x=>(x+30)/60*W,sz=z=>(z+36)/72*H;c.clearRect(0,0,W,H);c.fillStyle='#20363e';c.fillRect(0,0,W,H);c.fillStyle='#6b848b';for(const b of SOLIDS)c.fillRect(sx(b.x-b.w/2),sz(b.z-b.d/2),b.w/60*W,b.d/72*H);c.font='bold 16px Arial';c.textAlign='center';for(const s of SITES){c.fillStyle=s.name==='A'?'#eab57e':'#90dbd4';c.fillText(s.name,sx(s.x),sz(s.z)+5);}for(const a of match.actors){if(!a.alive)continue;const friendly=match.mode==='tactical'&&a.team===0;if(a.id&&!friendly&&(match.time-a.lastSeen>1||dist(a,match.player)>35))continue;c.fillStyle=a.id===0?'#edffff':friendly?'#80e1d0':'#ec9b72';c.beginPath();c.arc(sx(a.x),sz(a.z),a.id===0?4:3,0,Math.PI*2);c.fill();if(a.id===0){c.strokeStyle='#ecffff';c.beginPath();c.moveTo(sx(a.x),sz(a.z));c.lineTo(sx(a.x-Math.sin(yaw)*3),sz(a.z-Math.cos(yaw)*3));c.stroke();}}const b=match.bomb;if(b&&['planted','dropped'].includes(b.state)){c.fillStyle='#ffdf8f';c.fillRect(sx(b.x)-4,sz(b.z)-4,8,8);}}
function drawScoreboard(){const all=[...match.actors].sort((a,b)=>(match.mode==='tactical'?a.team-b.team:0)||b.kills-a.kills||a.deaths-b.deaths);$('scoreRows').innerHTML=all.map(a=>`<tr class="${a.id===0?'you ':''}${!a.alive?'dead':''}"><td>${a.name}<small>${a.id===0?'PLAYER':match.mode==='dm'?'CPU':a.team===0?'ALLY / CPU':'ENEMY / CPU'}</small></td><td>${a.kills}</td><td>${a.deaths}</td><td>${(a.kills/Math.max(1,a.deaths)).toFixed(2)}</td></tr>`).join('');}
function clock(t){const seconds=Math.ceil(Math.max(0,t));return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
function updateHUD(){const p=match.player,w=WEAPONS[p.slot],ammo=p.ammo[p.slot];$('health').textContent=Math.ceil(p.health);$('healthBar').style.width=p.health+'%';$('armor').textContent=Math.ceil(p.armor);$('mag').textContent=ammo.mag;$('reserve').textContent=ammo.reserve;$('weaponName').textContent=w.name+' / '+w.label;$('money').textContent=match.mode==='tactical'?'$'+Math.floor(p.money).toLocaleString():p.kills+' KILLS · '+p.deaths+' DEATHS';$('modeLabel').textContent=match.mode==='dm'?'DEATHMATCH':match.phase==='buy'?'BUY PHASE':match.bomb?.state==='planted'?'BOMB PLANTED':'TACTICAL 5 v 5';$('scoreLeft').textContent=match.mode==='dm'?p.kills:match.score[0];$('scoreRight').textContent=match.mode==='dm'?Math.max(...match.actors.slice(1).map(a=>a.kills)):match.score[1];$('clock').textContent=clock(match.mode==='dm'?match.limit:match.bomb?.state==='planted'?match.bomb.timer:match.phaseTime);$('roundLabel').textContent=match.mode==='dm'?'FIRST TO 20':`ROUND ${match.round} · ${match.attackTeam===0?'ATTACK':'DEFEND'}`;$('buyHint').style.display=match.mode==='tactical'?'flex':'none';$('location').textContent='방파제 / '+(p.z>18?'남측 진입로':p.z<-22?'북측 하역장':p.x<-16?'A 구역':p.x>16?'B 구역':'중앙 통로');show('reloadLabel',!!p.reloadAt);$('scope').style.display=ads&&p.slot==='sniper'&&p.alive?'block':'none';$('crosshair').style.display=ads&&p.slot==='sniper'||!p.alive?'none':'block';$('crosshair').style.setProperty('--gap',(7+p.move*1.2+recoil*14)+'px');
 let hint='',active=false,progress=0,title='';
 if(p.alive&&match.mode==='tactical'){
  const b=match.bomb;if(match.phase==='buy')hint='B · 무기 구매 | '+(match.attackTeam===0?'공격팀 · 당신이 폭탄을 운반합니다':'방어팀 · A와 B를 사수하세요');
  else if(match.phase==='live'){
   if(b.state==='carried'&&b.carrier===0){const atSite=SITES.find(s=>dist(p,s)<4.7);hint=atSite?`E를 길게 눌러 ${atSite.name} 구역에 설치 (3초)`:'폭탄 운반 중 · A 또는 B 구역으로 이동';if(p.action>0){active=true;progress=p.action/3;title='폭탄 설치 중';}}
   if(b.state==='dropped'&&p.team===match.attackTeam)hint='떨어진 폭탄을 회수하세요 · 미니맵 노란 사각형';
   if(b.state==='planted'){hint=p.team===match.attackTeam?'폭탄을 지키세요':dist(p,b)<2.7?'E를 길게 눌러 해체 (6초)':'폭탄을 찾아 해체하세요';if(b.defuser===0&&b.progress>0){active=true;progress=b.progress/6;title='폭탄 해체 중';}}
  }
 }
 if(p.alive&&match.time<p.invulnerable&&match.phase==='live')hint='재출격 보호 · 사격하면 보호가 해제됩니다';
 $('hint').textContent=hint;show('objective',active);$('objectiveTitle').textContent=title;$('objectiveProgress').style.width=(progress*100)+'%';
 if(!p.alive&&match.mode==='dm')$('death').innerHTML=`재출격 ${Math.max(0,Math.ceil(p.respawnAt-match.time))}<small>다음 교전에서 역전하세요</small>`;
 if(match.time>=noticeUntil)show('notification',false);if(shopOpen){$('shopTimer').textContent='구매 종료까지 '+Math.ceil(match.phaseTime)+'초';}drawRadar();if(!$('scoreboard').classList.contains('hidden'))drawScoreboard();
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-lastFrame)/1000,.05);lastFrame=now;renderTime+=dt;renderer.clear();
 if(started&&match){if(!paused&&!settingsOpen&&match.phase!=='ended'){
  stepAccumulator+=dt;let count=0;while(stepAccumulator>=1/60&&count++<4){if(!shopOpen)updatePlayer(1/60);match.update(1/60,{interact:keys.has('KeyE')&&!shopOpen&&match.player.move<.8});handleEvents();stepAccumulator-=1/60;}
  updateModels(dt);hitTime=Math.max(0,hitTime-dt);hurtTime=Math.max(0,hurtTime-dt);
 }else stepAccumulator=0;
 updateCamera(dt);$('hitmarker').style.opacity=hitTime>0?'1':'0';$('hurt').style.opacity=String(hurtTime*1.4);if(now>hudAt){hudAt=now+80;updateHUD();}
 renderer.render(scene,camera);renderer.clearDepth();if(match.player.alive)renderer.render(viewScene,viewCamera);
 }else{const t=renderTime*.028;camera.position.set(44+Math.sin(t)*3,25+Math.cos(t)*1.5,45+Math.cos(t)*3);camera.lookAt(0,0,-3);camera.fov=53;camera.updateProjectionMatrix();renderer.render(scene,camera);}
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;e.m.material.opacity=Math.max(0,e.life/e.ttl);if(e.life<=0){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose();effects.splice(i,1);}}
}
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;viewCamera.aspect=camera.aspect;camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();});
show('loading',false);show('menu');requestAnimationFrame(animate);
// Read-only diagnostics for local QA; no gameplay controls are exposed.
window.breachDiagnostics=()=>({ready:true,mode:match?.mode||'lobby',phase:match?.phase,round:match?.round,bomb:match?.bomb?{state:match.bomb.state,timer:match.bomb.timer}:null,actors:match?.actors.map(a=>({id:a.id,alive:a.alive,x:a.x,z:a.z,kills:a.kills,health:a.health})),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,errors:0});
