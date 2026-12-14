// Each colourway has a foundation, enamel, trim and light. The artwork below
// stores the three independent paint masks in RGB so variants share one map.
function family(id,label,finish,options){
 const dyes=options.map(line=>{
  const [name,...rgb]=line.split(' ');
  return {name,colors:rgb.map(hex=>'#'+hex)};
 });
 return {id,label,finish,dyes,tint:dyes[0]?.colors[3]||'#d8e1e7'};
}
export const PRINTS=[
 family('stock','기본','',[]),
 family('dawn','잔광','태양을 감싼 금속 날개',[
  '일식 220f21 b62236 fbd578 ff793e','백금 182439 f6efe2 c79a50 66ddff','여명 2e173c 753369 ffba9a ff90d8']),
 family('tide','청해','진주를 따라 흐르는 물결',[
  '심해 061b38 096ec1 e3f4ff 28f5ec','산호 371231 ee5d7b ffe6ae ffb077','해무 092f3a 75e2c8 e2fefe 6eb4ff']),
 family('grid','레드라인','점등되는 레이싱 스트라이프',[
  '랩타임 11141d e21c39 f1f3ef ff4231','고전압 0d1526 ffaf13 d9dce7 b6ff38','야간 12102c 573afa f4f1ff ff46c4']),
 family('aurora','오로라','별빛이 회전하는 궤도',[
  '성운 130d30 7024bf f6abff 63edff','유성 100e2a 144fa5 e2e5ff 9d96ff','신성 2c0d36 c31f80 fff2b2 ff9e79']),
 family('jade','비취','보석 조각 사이로 번지는 빛',[
  '청옥 092828 068768 edbd61 3dffb6','자수정 251634 732b9b f5b7aa e89aff','흑요석 121729 323e58 ffce7a ff7442']),
 family('ghost','백야','빙정에 새겨진 빛의 회로',[
  '서리 192842 f3faff 849cc4 2ccaff','황혼 352338 ffd7d1 b06575 ff3768','극야 0b0e22 384464 c4cfed bd81ff'])
];
export function inlaySheet(id){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=512;
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const trim='#00ff00',shadow='#110000',base='#ff0000',ink='#010000',light='#0000ff',haze='#540051';
 let seed=6725;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function path(pts,color,line=0){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke();}
  else{c.closePath();c.fillStyle=color;c.fill();}
 }
 function rect(x,y,a,b,col){c.fillStyle=col;c.fillRect(x,y,a,b);}
 function dot(x,y,r,col,line=0){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(line){c.strokeStyle=col;c.lineWidth=line;c.stroke();}else{c.fillStyle=col;c.fill();}
 }
 function band(x,d,color,skew=240){path([[x,0],[x+d,0],[x+d-skew,h],[x-skew,h]],color);}
 function wave(fn,color,line=0){path(Array.from({length:259},(_,i)=>[(i-1)*6,fn((i-1)*6)]),color,line);}
 function ramp(stops,x=0,y=0,a=0,b=h){
  const g=c.createLinearGradient(x,y,a,b);stops.forEach((p,i)=>g.addColorStop(i/(stops.length-1),p));return g;
 }
 rect(0,0,w,h,ramp([ink,base,'#500000',ink]));
 if(id==='dawn'){
  rect(0,0,w,h,ramp([shadow,base,'#640000',base,shadow]));
  for(let j=0;j<32;j++)path([[928,246],[j*100-816,j%2?0:512],[j*100-761,j%2?0:512]],'#ff000053');
  for(const x of [28,716,1234]){
   band(x,189,ink,-180);band(x+14,12,trim,-180);band(x+38,6,trim,-180);
   band(x+153,32,trim,-180);band(x+156,7,light,-180);
  }
  for(let j=0;j<4;j++){
   const arc=x=>122+j*96+Math.sin(x*.006+j*.46)*46+Math.cos(x*.016)*16;
   wave(arc,ink,20);wave(arc,trim,7);wave(x=>arc(x)+13,light,3);
  }
  // Small starbursts keep the sculpted sun in the centre dominant.
  for(const x of [379,648,1260,1419]){
   const y=248+50*Math.cos(x*.019);
   path([[x-65,y],[x,y-48],[x+65,y],[x,y+48]],ink);
   path([[x-61,y],[x,y-43],[x+61,y],[x,y+43],[x-61,y]],trim,4);
   path([[x-40,y],[x-7,y-7],[x,y-34],[x+7,y-7],[x+40,y],[x+7,y+7],[x,y+34],[x-7,y+7]],trim);
   dot(x,y,8,light);
  }
 }
 if(id==='tide'){
  rect(0,0,w,h,ramp([base,shadow,'#190011','#ca0013',ink]));
  for(let i=0;i<102;i++)dot(rand()*w,rand()*h,rand()*6,rand()<.72?haze:light);
  for(let j=0;j<5;j++){
   const flow=x=>42+j*109+58*Math.sin(x*.008+j*.63)+18*Math.sin(x*.013+j*.82);
   wave(flow,shadow,67);
   for(let i=0;i<6;i++)wave(x=>flow(x)+i*(6+4*Math.cos(x*.022+j)),i===0?trim:i===1?base:i===2?light:i===5?trim:'#6f0047',i?3:10);
  }
  for(let j=0;j<5;j++){
   const x=120+j*327,y=j%2?303:207;
   for(let k=0;k<4;k++){
    const spiral=Array.from({length:96},(_,i)=>{
     const t=i*.073,r=10+1.21*i+k*9;
     return [x+r*Math.cos(t),y+r*.56*Math.sin(t)];
    });
    path(spiral,k===0?trim:k===3?light:base,6-k);
   }
   dot(x,y,11,light);
  }
 }
 if(id==='grid'){
  rect(0,0,w,h,ink);
  for(let i=0;i<80;i++)band(i*22,8,shadow,260);
  for(const x of [-72,569,1214]){
   band(x,361,base,-163);band(x+18,25,trim,-163);band(x+76,6,ink,-163);
   band(x+321,74,trim,-163);band(x+345,18,light,-163);band(x+409,23,base,-163);
   for(let j=0;j<16;j++)for(let k=0;k<5;k++)if((k+j)%2)rect(x+460+k*26+j*8,j*32,26,32,'#00bb00');
  }
  for(let j=0;j<3;j++){
   const p=[[0,167+j*28],[438,167+j*28],[598,279+j*28],[1080,279+j*28],[1240,167+j*28],[w,167+j*28]];
   path(p,ink,25);path(p,j===0?trim:light,j?5:14);
  }
  for(let i=0;i<4;i++){
   const x=320+i*366;
   c.save();c.translate(x,303);c.transform(1,0,-.3,1,0,0);
   c.font='italic 1000 93px Arial';c.fillStyle=ink;c.fillText('06',-45,1);
   c.fillStyle=trim;c.fillText('06',-50,-6);c.restore();
  }
 }
 if(id==='aurora'){
  rect(0,0,w,h,ink);
  for(let j=0;j<34;j++){
   const x=rand()*w,y=rand()*h,r=70+rand()*204,g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,j%3?'#f00000ad':'#790057a0');g.addColorStop(1,'#04000000');
   rect(x-r,y-r,r*2,r*2,g);
  }
  for(let j=0;j<4;j++){
   const arc=x=>j*130+44+97*Math.sin(x*.006+j*.6)+21*Math.cos(x*.019-j*.42);
   for(let i=0;i<16;i++)wave(x=>arc(x)+i*(2+1.8*Math.cos(x*.011)),i===0?trim:i===2?light:'#a400356e',i===2?3:1.65);
  }
  for(let i=0;i<1200;i++){
   const x=rand()*w,y=rand()*h,r=rand();
   if(r>.969)path([[x-13,y],[x-3,y-3],[x,y-22],[x+3,y-3],[x+13,y],[x+3,y+3],[x,y+22],[x-3,y+3]],i%2?trim:light);
   else dot(x,y,r*2.3,rand()>.68?trim:light);
  }
  for(const x of [285,740,1440]){
   band(x,61,shadow,-133);band(x+5,7,trim,-133);band(x+49,7,trim,-133);
  }
 }
 if(id==='jade'){
  rect(0,0,w,h,ink);
  for(let j=-1;j<8;j++)for(let i=-1;i<12;i++){
   const x=i*155+(j%2)*77.5,y=j*92,leaf=[[x-76,y],[x,y-89],[x+76,y],[x,y+89]];
   for(let k=0;k<4;k++)path([leaf[k],leaf[(k+1)%4],[x+21,y-14]],ramp([shadow,k%2?base:'#6d0000'],x-40,y-56,x+66,y+50));
   path([leaf[0],leaf[3],leaf[2]],trim,5);
   path([[x-57,y+1],[x,y+69],[x+57,y+1]],ink,8);
   if((j+i)%3===0)path([[x-42,y+9],[x,y+55],[x+42,y+9]],light,6);
  }
  for(const x of [112,637,1228]){
   band(x,56,ink,125);band(x+7,6,trim,125);band(x+34,18,trim,125);
   for(let i=0;i<15;i++)rect(x+16-i*8.3,i*34,10,17,light);
  }
 }
 if(id==='ghost'){
  rect(0,0,w,h,base);
  for(let i=0;i<62;i++){
   const x=rand()*w,y=rand()*h;
   path([[x,y],[x+215,y-63],[x+138,y+4]],i%2?'#75000032':'#00000021');
  }
  for(const x of [-55,451,1008,1470]){
   band(x,115,ink,-230);band(x+122,19,trim,-230);band(x+51,8,light,-230);
   for(let j=0;j<8;j++)rect(x+9+j*29,j*62,71,14,trim);
  }
  for(const y of [151,315]){
   for(let j=0;j<3;j++){
    const pathY=y+16*j;
    const p=[[0,pathY],[284,pathY],[356,pathY-63],[667,pathY-63],[733,pathY],[945,pathY],[1035,pathY+46],[1267,pathY+46],[1351,pathY],[w,pathY]];
    path(p,ink,j===1?16:5);if(j===1)path(p,light,7);
   }
   for(let i=0;i<7;i++)dot(140+i*215,y+29,8,ink);
  }
 }
 return canvas;
}

// The thumbnails sample the same mask and palette as the 3D surfaces.
export function paintSwatch(canvas,source,colors){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.drawImage(source,130,51,800,410,0,0,w,h);
 const img=c.getImageData(0,0,w,h),p=img.data;
 const rgb=colors.map(hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)));
 for(let i=0;i<p.length;i+=4){
  const a=p[i]/255,b=p[i+1]/255,g=p[i+2]/255;
  for(let j=0;j<3;j++)p[i+j]=rgb[0][j]*(1-a-b-g)+rgb[1][j]*a+rgb[2][j]*b+rgb[3][j]*g;
 }
 c.putImageData(img,0,0);
}
