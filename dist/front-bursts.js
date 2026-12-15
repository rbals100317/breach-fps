import {saltArcCore} from './front-relics.js';
// Each burst is described by one simulation event. Grain, rings, fragments
// and smoke are sampled from its age, even if a render frame is skipped.
const saltCircle=2*Math.PI;
const saltPlume=Array.from({length:32},(_,i)=>({
  cos:Math.cos(i*2.39996),sin:Math.sin(i*2.39996),offset:(i*7%19)/19,
  rise:3.6+(i*23%29)*.37,speed:1.4+(i*11%23)*.47
}));
function saltRing(m,r,y,width,color,n){
  for(let i=0;i<n;i++){
    const a=i*saltCircle/n,b=(i+1)*saltCircle/n;
    const dx=Math.cos(a),dz=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
    m.quad(m.pos(dx*r,y,dz*r),m.pos(u*r,y,v*r),m.pos(u*(r+width),y,v*(r+width)),m.pos(dx*(r+width),y,dz*(r+width)),color);
  }
}
export function saltBurst(m,f,age,near,soft){
  const fine=near&&!soft,n=fine?28:near?15:9;
  const mid=near?10:5;
  if(f.type==='arc'){
    const k=1-age/f.life;
    m.setOrigin(0,0,0);
    const mix=(a,b,t)=>a+(b-a)*t;
    let prev=[f.x,f.y,f.z];
    for(let i=1;i<=12;i++){
      const t=i/12,amp=Math.sin(Math.PI*t)*k*.8;
      const next=[mix(f.x,f.u,t)+Math.sin(i*78+age*63)*amp,
        mix(f.y,f.h,t)+Math.cos(i*44+age*75)*amp,mix(f.z,f.v,t)+amp*Math.cos(i*14+age*33)];
      m.beam(prev,next,.137*k,i%2?0x57ccff:0x7c9eff);
      prev=next;
    }
    m.beam([f.x,f.y,f.z],[f.u,f.h,f.v],.058*k,0xedffff);
    if(near&&k>.18){
      m.setOrigin(f.u,f.h+.33,f.v);
      saltArcCore(m,false,age);
    }
    return;
  }
  m.setOrigin(f.x,f.y,f.z,f.yaw||0);
  if(f.type==='ion'||f.type==='pulse'){
    const k=age/f.life,r=(1-(1-k)**3)*(f.type==='ion'?4:6);
    saltRing(m,r,.12+.33*k,.48*(1-k),0x45cdff,mid*2);
    saltRing(m,r*.86,1.6*k+.44,.17*(1-k),0xaeffff,mid*2);
    for(let i=0;i<n;i++){
      const a=saltPlume[i],d=r*(.48+a.offset*.67),y=.53+Math.sin(k*3.14)*(a.rise*.19);
      m.beam([a.cos*d,y,a.sin*d],[a.cos*(d+.16),y+(1-k)*.8,a.sin*(d+.16)],.06*(1-k),i%2?0xbdfffb:0x47b7ff);
    }
    return;
  }
  const k=age/f.life;
  if(f.large&&age<1.86){
    const p=age/1.86;
    for(let j=0;j<(soft?13:27);j++){
      const a=saltPlume[j],d=(.5+8.4*(1-(1-p)**3))*(.64+a.offset*.5);
      const h=4*p*(1-p)*(5.6+5*a.offset);
      const s=(1-p)*(.165+a.offset*.25);
      m.box(a.cos*d,h,a.sin*d,s*1.54,s*1.37,s*1.78,j%3?0x54453a:0x987d58,true);
    }
  }
  // The dark body collapses to a fading patch within the lifetime budget.
  if(f.type==='wreck'){
  const shrink=Math.min(1,(1-k)*4);
  m.cone(0,.035,0,3.9*shrink,3.8*shrink,.06,0x373932,8);
  m.box(0,.31*shrink,0,4.1*shrink,.58*shrink,2.02*shrink,0x282c2e);
  m.box(-.38,.67*shrink,0,2.44*shrink,.46*shrink,1.75*shrink,0x3f4140);
  }
  if(age<.74){
    const u=age/.74;
    saltRing(m,1+10*(1-(1-u)**2),.26+.28*u,.55*(1-u),u<.42?0xffdd8c:0xbd9972,mid*3);
  }
  for(let i=0;i<n;i++){
    const a=saltPlume[(i+(f.seed||0))%32];
    const d=a.speed*age*1.55,h=.96+a.rise*age*1.34-9.6*age*age;
    if(h<0||age>1.6)continue;
    const x=d*a.cos,z=d*a.sin,r=(1-age*.57)*(.08+a.offset*.13);
    if(i%3===1)m.box(x,h,z,r*1.7,r*2,r*1.15,0x382f2a,true);
    else m.beam([x,h,z],[x*.91,h+.07-.06*(a.rise-17.2*age),z*.91],r*.61,age<.52?0xffeb86:0xff8132);
  }
}

// Precompute a handful of soft, noisy billboards. The 3D positions are
// projected from the simulation clock and share the map's visibility test.
export function saltFireCloud(canvas,project){
  const sheets=new Map();
  function texture(kind){
    if(sheets.has(kind))return sheets.get(kind);
    const size=128,tile=canvas(size,size),p=tile.getContext('2d');
    const im=p.createImageData(size,size),data=im.data;
    const colors=[
      [[255,255,225],[255,211,65],[255,79,6]],
      [[255,179,53],[244,85,9],[149,46,14]],
      [[55,47,47],[77,69,67],[123,113,105]],
      [[102,92,84],[139,123,107],[169,153,132]]
    ][kind];
    let rng=98379+kind*379;
    const rand=()=>((rng=(1664525*rng+1013904223)>>>0)/4294967296);
    const field=Float32Array.from({length:64*64},rand);
    const ease=x=>x*x*(3-2*x);
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y),u=ease(x-i),v=ease(y-j);
      const pos=i+j*64;
      return (field[pos]*(1-u)+field[pos+1]*u)*(1-v)+(field[pos+64]*(1-u)+field[pos+65]*u)*v;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(x+y*size)*4,dx=(x-63.5)/64,dy=(y-63.5)/64,r=Math.sqrt(dx*dx+dy*dy);
      if(r>1)continue;
      const grain=.51*noise(x/27,y/27)+.27*noise(x/11,y/11)+.155*noise(x/5,y/5)+.065*noise(x/2.4,y/2.4);
      const alpha=Math.max(0,Math.min(1,(.75-r+(grain-.5)*.91)*3.7));
      const tint=Math.max(0,Math.min(1,.4+r*.51+(grain-.5)*.76+(kind>1?-dy*.34:-.24)));
      const a=tint<.5?0:1,f=tint*2-a;
      for(let k=0;k<3;k++)data[i+k]=colors[a][k]*(1-f)+colors[a+1][k]*f;
      data[i+3]=255*alpha*(1-r*r)*(.67+grain*.62);
    }
    p.putImageData(im,0,0);
    sheets.set(kind,tile);return tile;
  }
  return function fire(g,game,cam,view,w,h,f,age,sparks=g,load=1){
    if(age>=4.8)return;
    const at=project(cam,w,h,f,2.05),map=game.map;
    if(!at||at.d>435||at.x< -h||at.x>w+h||at.y< -h||at.y>h*2||
       !map.clear(cam.x,cam.y,cam.z,f.x,f.y+2.3,f.z))return;
    const sm=at.d>116||view.scale<.9||load>3;
    // The fractional cost of each plume falls as multiple translucent
    // layers occupy the same pixels. Keep fresh flashes and flying parts
    // at full rate and thin only the body of overlapping clouds.
    const cpu=g.canvas.width<w*.334;
    const budget=cpu?Math.min(1,3.2/load):Math.min(1,5.75/load);
    const amount=(full,small)=>Math.ceil((sm?small:full)*budget);
    const sw=g.canvas.width/w,sh=g.canvas.height/h;
    let drew=false;
    const limit=cpu?Math.max(24500,224000/Math.max(1,load)):Infinity;
    let used=0;
    const stamp=(kind,x,y,z,r,rotation,alpha)=>{
      if(alpha<=.015||r<=0||kind>1&&used>limit)return;
      const q=project(cam,w,h,{x:f.x+x,y:f.y+y,z:f.z+z});
      if(!q||q.d<1.05)return;
      const size=Math.min(h*.46,r*q.f);
      if(q.x+size<0||q.x-size>w||q.y+size<0||q.y-size>h)return;
      const cosine=Math.cos(rotation),sine=Math.sin(rotation);
      used+=4*size*size*sw*sh;
      g.globalAlpha=Math.min(1,alpha*(.73+.27/budget));
      g.setTransform(cosine*sw,sine*sh,-sine*sw,cosine*sh,q.x*sw,q.y*sh);
      g.drawImage(texture(kind),-size,-size,2*size,2*size);
      drew=true;
    };
    g.save();
    const expire=Math.min(1,(f.life-age)*.97);
    if(f.type==='fall'){
      const speed=f.full?1:.76;
      for(let i=0;i<amount(20,10);i++){
        const a=saltPlume[i],t=age-a.offset*.29;
        if(t<0)continue;
        const d=(1-Math.exp(-t*3))*(2+a.speed*.27)*speed;
        const y=.21+Math.min(7,f.h*.63)*a.offset*Math.max(0,1-t)+1.48*t;
        const radius=(1+Math.min(1,t*2.5)*3.2+a.offset*1.85)*speed;
        stamp(i%4?3:2,a.cos*(d+f.w*.26)+t,y,a.sin*(d+f.d*.31),radius,i+t*1.14,expire*.65*Math.min(1,t*7));
      }
      g.restore();return drew;
    }
    for(let i=0;i<amount(15,8);i++){
      const a=saltPlume[i],t=age-.08-a.offset*.34;
      if(t<0)continue;
      const d=(1-Math.exp(-t*3))*(1.11+2.5*a.offset);
      const y=1.14+t*(1.37+.28*a.rise);
      const k=Math.min(1,t*2.2)*expire;
      stamp(i%5===3?3:2,a.cos*d+t*.98,y,a.sin*d+t*.49,
        (.8+Math.min(3.1,2*t)+1.52*a.offset),i*4+t*.64*a.sin,k*(.99-t*.155));
    }
    if(age<1.09){
      for(let i=0;i<amount(17,9);i++){
        const a=saltPlume[i],t=age-.18*a.offset;
        if(t<0)continue;
        const d=(1-Math.exp(-7*t))*(1.2+a.speed*.34);
        stamp(3,a.cos*d,.36+t*.49,a.sin*d,1.4+t*2.8,i*3,.6*(1-t));
      }
    }
    if(age<1.94)for(let pass=0;pass<2;pass++){
      if(pass)g.globalCompositeOperation='lighter';
      const n=amount(15,9);
      for(let j=0;j<n;j++){
        const a=saltPlume[(j*9)%32],t=age-(pass?.1:.19)*a.offset;
        const span=pass?.58+a.offset*.29:.79+a.offset*.55;
        if(t<0||t>span)continue;
        const k=t/span,u=Math.sin(Math.sqrt(k)*Math.PI);
        const d=(.38+Math.min(.69,k*2))*(.58+a.speed*.26);
        const r=(pass?.88:1.18)*(1.56+a.offset*2.11)*(.36+u*.75);
        const x=d*a.cos,z=d*a.sin,y=.91+(1+.34*a.rise)*(1-Math.exp(-t*2.5));
        stamp(pass?0:1,x,y,z,r,j*7+a.cos*t*2.36,(pass?.87:1)*Math.min(1,(1-k)*1.8));
      }
      if(!pass)continue;
      for(let i=0;i<amount(10,6);i++){
        const a=saltPlume[i],r=(1.13+.44*Math.sin(i*3+age*9))*(1-age/1.94);
        stamp(1,a.cos*1.6,.69+r,a.sin*1.36,r*1.6,age*2+i,.77);
      }
    }
    g.restore();
    if(age<1.33){
      sparks.save();
      sparks.globalCompositeOperation='lighter';
      sparks.lineCap='round';
      for(let j=0;j<amount(32,12);j++){
        const a=saltPlume[j],t=age-a.offset*.081;
        if(t<=0)continue;
        const point=time=>project(cam,w,h,{x:f.x+a.cos*time*(6+a.speed),z:f.z+a.sin*time*(6+a.speed),y:f.y+.8+(a.rise+2)*time-8.9*time*time});
        const p=point(t),q=point(t-.074);
        if(!p||!q||p.d<1)continue;
        sparks.globalAlpha=Math.max(0,Math.min(1,1.26-t));
        sparks.strokeStyle=j%2?'#ffbc47':'#ff8135';sparks.lineWidth=Math.max(1,Math.min(4,.079*p.f));
        sparks.beginPath();sparks.moveTo(p.x,p.y);sparks.lineTo(q.x,q.y);sparks.stroke();
      }
      sparks.restore();
    }
    return drew;
  };
}
