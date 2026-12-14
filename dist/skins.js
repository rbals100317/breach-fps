// Local-space fabric prints for the player's collection. A finish only changes
// materials. Collection copies and first-person models share the same material.
export const PRINTS=[
 ['stock','기본','#d8e1e7'],['dawn','잔광','#ff9260','노을 · 산등성이'],['tide','청해','#73d5ff','물결 · 붉은 해'],
 ['grid','레드라인','#ff6353','체커기 · 05'],['aurora','오로라','#c09aff','극광 · 별빛'],
 ['jade','비취','#62efc8','옥빛 결정 · 금맥'],['ghost','백야','#f7d743','설원 · 노란 띠']
].map(([id,label,tint,finish])=>({id,label,tint,finish}));
const printKey='breach-skins-v1';
export function skinSelections(keys,storage){
 const allowed=new Set(keys),known=new Set(PRINTS.map(row=>row.id));
 const choices=new Map();
 try{
  const data=JSON.parse(storage.getItem(printKey));
  for(const key of keys)if(known.has(data?.[key]))choices.set(key,data[key]);
 }catch{}
 const get=key=>choices.get(key)||'stock';
 function set(key,id,all=false){
  if(!allowed.has(key)||!known.has(id))return false;
  for(const k of all?keys:[key])choices.set(k,id);
  try{storage.setItem(printKey,JSON.stringify(Object.fromEntries(choices)));}catch{}
  return true;
 }
 return {get,set};
}

// All artwork is procedural and seeded, including the detail on the tiny
// swatches. The same six sheets are reused by every size of model.
function printSheet(id){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=512;
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 let seed=9271;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const fill=(color,x=0,y=0,a=w,b=h)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
 function gradient(colors,x=0,y=0,X=0,Y=h){
  const g=c.createLinearGradient(x,y,X,Y);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
 }
 const path=(pts,color,stroke=0)=>{
  c.beginPath();pts.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));
  if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke();}
  else{c.closePath();c.fillStyle=color;c.fill();}
 };
 const disc=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();};
 const slash=(x,d,col,s=280)=>path([[x,0],[x+d,0],[x+d-s,h],[x-s,h]],col);
 if(id==='dawn'){
  fill(gradient(['#511459','#f53964','#ff7630','#ffbc6a','#32215b']));
  for(const x of [316,951,1396]){
   const y=190+rand()*43,r=x===951?147:87;
   disc(x,y,r,'#fff0ab');
   for(let j=0;j<7;j++)fill('#ff5c46',x-r,y+j*14,r*2,2+j);
  }
  for(let k=0;k<4;k++){
   const p=[[0,h]];
   for(let x=0;x<=w+12;x+=12)p.push([x,235+43*k+37*Math.sin(x*.013+2*k)+51*Math.cos(x*.024+k)+rand()*23]);
   p.push([w,h]);path(p,['#ed4159','#b42960','#5b1d52','#201831'][k]);
  }
  for(let i=0;i<32;i++){
   const x=rand()*w,y=70+rand()*200;
   path([[x-18,y-5],[x,y+1],[x+9,y-9],[x,y+6]],'#431d39');
  }
  for(const x of [250,686,1270,1490]){slash(x,16,'#321e36');slash(x+22,5,'#fff1aa');}
 }
 if(id==='tide'){
  fill('#0a2246');
  for(let j=-2;j<=13;j++)for(let i=-1;i<14;i++){
   const x=i*132+(j%2)*66,y=j*44+56;
   disc(x,y,79,'#081b3d');
   for(let r=75;r>11;r-=12){
    c.strokeStyle=r>62?'#fff6d3':r>35?'#73e9ef':'#1588c2';c.lineWidth=r>62?5:4;
    c.beginPath();c.arc(x,y,r,Math.PI,2*Math.PI);c.stroke();
   }
  }
  for(const x of [332,958,1370]){
   disc(x,217,92,'#f8e9be');disc(x,217,80,'#ef453c');
   for(let j=0;j<3;j++)fill('#ffebb8',x-124+j*23,215+j*16,131+j*17,6);
  }
  for(const x of [192,677,1198]){slash(x,38,'#0d2645',-128);slash(x+10,4,'#efd495',-128);}
 }
 if(id==='grid'){
  fill('#f1ede2');
  slash(0,650,'#e42328',-278);slash(100,190,'#161f28',-278);
  slash(704,88,'#fc542f',-278);slash(807,18,'#242330',-278);
  slash(1130,620,'#e92622',-278);slash(1194,85,'#141b24',-278);
  for(let j=0;j<15;j++)for(let i=0;i<6;i++)if((i+j)%2===0)fill('#f6ecdf',216+i*38+j*20,j*38,38,38);
  for(let i=0;i<5;i++)fill(i===1?'#ffcf33':'#171c26',0,100+i*19,w,7);
  c.save();c.translate(990,289);c.transform(1,0,-.24,1,0,0);c.font='1000 153px Arial';c.fillStyle='#152233';c.fillText('05',-100,0);c.restore();
  for(let i=0;i<9;i++)slash(500+i*32,12,'#fff3da',213);
 }
 if(id==='aurora'){
  fill(gradient(['#151537','#512094','#2e1a73','#121a42'],0,0,w,h));
  for(let j=0;j<4;j++){
   for(let i=0;i<28;i++){
    const line=[];
    for(let x=-10;x<w+13;x+=6)line.push([x,38+j*139+3*i+86*Math.sin(x*.009+j*.53+i*.022)+51*Math.cos(x*.013-j*.71)]);
    path(line,i<2?'#b7f7fe':gradient(j%2?['#ff7bba','#8846ff','#4aeffe','#bf43ee']:['#70e9ff','#ff48ce','#6758ee','#4afcdc'],0,0,w,0),i%6===0?3:1.6);
   }
  }
  for(let i=0;i<850;i++){
   const x=w*rand(),y=h*rand(),r=rand();
   if(r>.965)path([[x,y-15],[x+3,y-3],[x+13,y],[x+3,y+3],[x,y+15],[x-3,y+3],[x-13,y],[x-3,y-3]],'#f4fffe');
   else disc(x,y,rand()*2.7,'#cfeaff');
  }
 }
 if(id==='jade'){
  fill('#12443f');
  const cells=Array.from({length:8},(_,j)=>Array.from({length:16},(_,i)=>[i*116-104+rand()*70,j*101-82+rand()*56]));
  const colors=['#003139','#0ba083','#007c6c','#56e7b9','#a4f9d8','#01574e','#0a1e31'];
  for(let j=1;j<8;j++)for(let i=1;i<16;i++){
   const a=cells[j-1][i-1],b=cells[j-1][i],d=cells[j][i-1],e=cells[j][i];
   for(const tri of [[a,b,d],[b,e,d]])path(tri,colors[Math.floor(rand()*colors.length)]);
   if(rand()>.55)path([a,d,b],'#ffe598',4);
  }
  for(let i=0;i<4;i++){slash(i*491-55,62,'#092a31',-197);slash(i*491-48,6,'#ffcd60',-197);}
 }
 if(id==='ghost'){
  fill('#ecf1f3');
  for(let i=0;i<325;i++){
   const x=Math.floor(rand()*51)*31,y=Math.floor(rand()*18)*30;
   fill(['#dce4ef','#a6b4bf','#6e8492','#2c3844'][i%4],x,y,(1+Math.floor(rand()*3))*31,30);
  }
  for(const x of [70,567,1210,1580]){
   slash(x,121,'#182128');slash(x+10,77,'#f8cc28');
   for(let j=0;j<5;j++)slash(x+128+j*25,9,'#26343d');
  }
  for(let x=0;x<w;x+=29)fill('#fafafa',x,257,18,6);
 }
 return canvas;
}
export function createSkinRack(T,keys){
 let store;try{store=globalThis.localStorage;}catch{}
 const prefs=skinSelections(keys,store),sheets=new Map(),maps=new Map(),bindings=new Map();
 function sheet(id){
  if(!sheets.has(id))sheets.set(id,printSheet(id));
  return sheets.get(id);
 }
 function texture(id){
  if(!maps.has(id)){
   const t=new T.CanvasTexture(sheet(id));t.colorSpace=T.SRGBColorSpace;
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;maps.set(id,t);
  }
  return maps.get(id);
 }
 function bind(key,display){
  if(bindings.has(key))return;
  const close=key==='edge',bounds=new T.Box3().setFromObject(display,true);
  const min=close?bounds.min.x:bounds.min.z,span=(close?bounds.max.x:bounds.max.z)-min;
  const pieces=new Set();
  display.traverse(m=>{
   if(m.isMesh&&(close||m.material.userData.field))pieces.add(m.material);
  });
  const sampler={value:null},transform={value:new T.Vector2(min,1/span)};
  for(const mat of pieces){
   const compile=mat.onBeforeCompile,cacheId=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>cacheId+(sampler.value?close?'-skin-x':'-skin-z':'');
   mat.onBeforeCompile=function(shader,...args){
    compile.call(this,shader,...args);
    if(!sampler.value)return;
    shader.uniforms.printMap=sampler;shader.uniforms.printST=transform;
    shader.vertexShader='varying vec3 printPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nprintPos=position;');
    shader.fragmentShader='varying vec3 printPos; uniform sampler2D printMap; uniform vec2 printST;\n'+
     shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 wrapUV=vec2((printPos.${close?'x':'z'}-printST.x)*printST.y,
        .55+(printPos.y+printPos.${close?'z':'x'}*.65)*printST.y*2.85);
      vec3 pigment=texture2D(printMap,wrapUV).rgb;
      float undercoat=dot(diffuseColor.rgb,vec3(.26,.61,.13));
      float bodyMask=smoothstep(.005,.041,undercoat);
      diffuseColor.rgb=mix(diffuseColor.rgb,pigment*(.68+.47*bodyMask),${close?'.94':'.22+.75*bodyMask'});
     `);
   };
  }
  bindings.set(key,id=>{
   const was=!!sampler.value;
   sampler.value=id==='stock'?null:texture(id);
   if(was!==!!sampler.value)for(const m of pieces)m.needsUpdate=true;
  });
  bindings.get(key)(prefs.get(key));
 }
 function choose(key,id,all=false){
  if(!prefs.set(key,id,all))return false;
  for(const [k,apply] of bindings)if(all||k===key)apply(id);
  return true;
 }
 return {bind,choose,get:prefs.get,sheet};
}
