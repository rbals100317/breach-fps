import {PRIMARY,SIDEARMS,WEAPONS,clamp} from './core.js';

// Hand-drawn, small-format interface silhouettes. The turntable shares the full
// game meshes and materials and never adds another WebGL context.
export function iconFor(key){
 const paths={
  ar:'M2 11H18L25 14H32V10H38V13H65V10H69V15H96V19H72V21H51L54 31H43L40 22H31L27 30H19L23 21H17L2 26Z',
  smg:'M8 13H27V10H34V8H38V11H66V8H69V12H82V15H91V19H71V22H58L59 29H48L47 23H41L39 31H30L32 23H26V16H12V25H8Z',
  swift:'M8 17H25V12H33V6H41V12H62L73 15H86V21H62L67 29L56 33L49 23H40L36 31H27L30 23H25V20H12V26H8ZM35 9V12H39V9Z',
  sniper:'M1 13H31V10H25V5H32V6H40V3H45V6H51V5H59V11H50V10H41V13H66V15H96V18H68V20H46V27H36V21H28L25 29H18L21 21L1 25Z',
  nival:'M1 14H26V10H31V6H38V4H43V6H54V10H48V13H70V15H88V13H99V19H88V18H69V20H48L49 26H40L39 21H28L25 28H19L21 21H14L1 26Z',
  forge:'M1 13H25V10H29V6H35V11H52L55 7H60V13H72V10H76V14H96V19H74V22H58V32H39V22H31L27 30H19L22 21H16L1 26Z',
  pistol:'M25 7H30V5H36V7H71V5H74V15H59L56 21H42L39 31H24L30 16H25ZM44 16L43 19H54L55 16Z',
  crown:'M21 6L28 9L34 6H51V8H73V5H78V15H54L49 19H45V22H35L29 32H16L24 19L26 12ZM37 18V20H43V18Z',
  armor:'M30 3 17 8 15 28 50 34 85 28 83 8 70 3 64 12 36 12Z'
 };
 return '<svg class="weapon-icon" viewBox="0 0 100 35" aria-hidden="true"><path fill-rule="evenodd" d="'+paths[key]+'"/></svg>';
}

export function createArmory(T,renderer,kit,$,show){
 const keys=[...PRIMARY,...SIDEARMS];
 const node=$('turntable'),list=$('collection'),ui=$('armory');
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(27,1,.01,48),pivot=new T.Group();
 const lamp=(hex,l,x,y,z)=>{const light=new T.DirectionalLight(hex,l);light.position.set(x,y,z);scene.add(light);};
 scene.add(pivot,new T.HemisphereLight(0xeef6ff,0x656772,1.77));
 lamp(0xffe4bf,2.77,-3,5,2);
 lamp(0xcfedff,3.05,1,3,-2);
 lamp(0xbedaef,1.04,2,1,3);
 const wrap=new T.Group();pivot.add(wrap);
 const cards=new Map(),center=new T.Vector3();
 let active=false,selected,model,yaw,tilt,zoom,drag=null,lastPos,rotateIdle=true;
 const back=document.createElement('canvas');back.width=1200;back.height=800;
 const ctx=back.getContext('2d'),texture=new T.CanvasTexture(back);texture.colorSpace=T.SRGBColorSpace;
 const base=new T.Color(0x101820);scene.background=texture;
 function background(){
  const grad=ctx.createRadialGradient(634,300,40,610,380,700);
  grad.addColorStop(0,'#465461');grad.addColorStop(.68,'#23303c');grad.addColorStop(1,'#101820');
  ctx.fillStyle=grad;ctx.fillRect(0,0,1200,800);
  ctx.strokeStyle='#a6cce10b';ctx.lineWidth=1;
  for(let i=-28;i<=28;i++){
   ctx.beginPath();ctx.moveTo(600+i*46,0);ctx.lineTo(600+i*46,800);ctx.stroke();
   if(i>0){ctx.beginPath();ctx.moveTo(0,i*46);ctx.lineTo(1200,i*46);ctx.stroke();}
  }
  const sh=ctx.createRadialGradient(0,0,0,0,0,1);
  sh.addColorStop(0,'#05080ea0');sh.addColorStop(.68,'#05080e36');sh.addColorStop(1,'#05080e00');
  ctx.save();ctx.translate(605,696);ctx.scale(527,51);ctx.fillStyle=sh;ctx.fillRect(-1,-1,2,2);ctx.restore();
  texture.needsUpdate=true;
 }
 background();
 function save(){
  try{localStorage.setItem('breach-kit',JSON.stringify([$('loadout').value,$('sidearm').value]));}catch{}
 }
 let prefs;
 try{prefs=JSON.parse(localStorage.getItem('breach-kit')||'null');}catch{}
 for(const [i,slot,options] of [[0,'loadout',PRIMARY],[1,'sidearm',SIDEARMS]]){
  const sel=$(slot);
  for(const key of options)sel.add(new Option(WEAPONS[key].name,key));
  if(options.includes(prefs?.[i]))sel.value=prefs[i];
  sel.addEventListener('change',save);
 }
 function reset(){
  yaw=Math.PI/2-.32;tilt=.205;zoom=1;drag=null;rotateIdle=true;
 }
 function pick(key){
  if(!cards.has(key)){
   const clone=kit.equip(key).display.clone();
   const bounds=new T.Box3().setFromObject(clone);
   bounds.getCenter(center);clone.position.copy(center).negate();
   cards.set(key,{clone,size:bounds.getSize(new T.Vector3())});
  }
  wrap.clear();selected=key;model=cards.get(key);wrap.add(model.clone);reset();
  const w=WEAPONS[key],slot=w.side?'보조무기':'주무기';
  ui.style.setProperty('--finish',w.color);
  $('armClass').textContent=slot+'　/　'+w.label;
  $('armTitle').textContent=w.name;
  $('armTag').textContent=w.tag;
  $('armFinish').textContent=w.finish;
  $('armCount').textContent='0'+(keys.indexOf(key)+1);
  $('armData').innerHTML=[['탄창',w.mag+'발'],['예비탄',w.reserve+'발'],['재장전',w.reload.toFixed(2)+'초'],['구매가',w.price?'$'+w.price.toLocaleString():'기본']].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('');
  $('armEquip').textContent=$(w.side?'sidearm':'loadout').value===key?'장착 중　✓':slot+' 장착';
  for(const b of list.children){
   b.setAttribute('aria-pressed',String(b.dataset.gear===key));
   b.classList.toggle('equipped',[$('loadout').value,$('sidearm').value].includes(b.dataset.gear));
  }
 }
 for(const key of keys){
  const b=document.createElement('button'),w=WEAPONS[key];
  b.dataset.gear=key;b.innerHTML=iconFor(key)+'<span><b>'+w.name+'</b><small>'+w.label+'</small></span><i>✓</i>';
  b.onclick=()=>pick(key);list.appendChild(b);
 }
 function open(){
  active=true;show('menu',false);show('armory');pick($('loadout').value);
  $('armBack').focus({preventScroll:true});
 }
 function close(){
  active=false;drag=null;show('armory',false);show('menu');$('openArmory').focus({preventScroll:true});
 }
 $('openArmory').onclick=open;$('armBack').onclick=close;
 $('armReset').onclick=reset;
 $('armEquip').onclick=()=>{
  const sel=$(WEAPONS[selected].side?'sidearm':'loadout');sel.value=selected;save();pick(selected);
 };
 node.onpointerdown=e=>{
  if(e.button!==0)return;
  node.setPointerCapture(e.pointerId);drag=e.pointerId;lastPos=[e.clientX,e.clientY];rotateIdle=false;
 };
 node.onpointermove=e=>{
  if(e.pointerId!==drag)return;
  yaw+=(e.clientX-lastPos[0])*.009;
  tilt=clamp(tilt+(e.clientY-lastPos[1])*.009,-1.5,1.5);
  lastPos=[e.clientX,e.clientY];
 };
 node.onlostpointercapture=()=>{drag=null;};
 node.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.68,1.86);};
 node.ondblclick=reset;
 function keyboard(e){
  if(e.code==='Escape')close();
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   e.preventDefault();pick(keys[(keys.indexOf(selected)+(e.code==='ArrowLeft'?-1:1)+keys.length)%keys.length]);
   list.querySelector('[aria-pressed="true"]').scrollIntoView({block:'nearest',inline:'nearest'});
  }
 }
 function render(t){
  const rect=node.getBoundingClientRect(),w=rect.width,h=rect.height;
  if(w<=1||h<=1)return;
  cam.aspect=w/h;cam.updateProjectionMatrix();
  const {size}=model;
  const extent=Math.max((size.y+size.x*.2)*1.38,size.z*1.18/cam.aspect);
  cam.position.set(0,0,Math.max(size.z*.68,extent/(2*zoom*Math.tan(cam.fov*Math.PI/360))));
  pivot.rotation.set(tilt,0,-.033);
  wrap.rotation.y=yaw+(rotateIdle?.08*Math.sin(t*.83):0);
  renderer.setClearColor(base);renderer.clear();
  renderer.setViewport(rect.left,innerHeight-rect.bottom,w,h);
  renderer.render(scene,cam);renderer.setViewport(0,0,innerWidth,innerHeight);
 }
 return {get active(){return active},keyboard,render};
}
