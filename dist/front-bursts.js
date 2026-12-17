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
// A broken edge and a bent, tapered profile make fragments readable
// against the sky. The two rotations are local to the original contact.
function saltShard(m,x,y,z,r,i,t,color,hot){
  const a=i*2.39996+t*(5+i%5),b=i*1.49-t*(7+i%7);
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const pos=(u,v,w)=>{
    const p=u*ca-v*sa,q=u*sa+v*ca;
    return m.pos(x+r*p,y+r*(q*cb-w*sb),z+r*(q*sb+w*cb));
  };
  const l=pos(-1.5,-.34,.19),k=pos(-.28,-.86,-.04),tip=pos(1.18,.07,-.25);
  const edge=pos(.52,.55,.33),crown=pos(-.44,.22,.77),base=pos(.17,.13,-.47);
  m.tri(l,k,crown,color,1.15);m.tri(k,tip,crown,hot?0xff983e:color,1.37);
  m.tri(tip,edge,crown,color,1.03);m.tri(edge,l,crown,color,.69);
  m.tri(l,base,k,color,.63);m.tri(k,base,tip,color,.74);
  m.tri(tip,base,edge,color,.98);m.tri(edge,base,l,color,.77);
}
export function saltBurst(m,f,age,near,soft){
  const calm=m.effects==='calm',fine=near&&!soft&&!calm;
  const n=fine?28:near?15:9;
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
    for(let j=0;j<(fine?27:near?13:6);j++){
      const a=saltPlume[j],d=(.5+8.4*(1-(1-p)**3))*(.64+a.offset*.5);
      const h=4*p*(1-p)*(5.6+5*a.offset);
      const s=(1-p)*(.165+a.offset*.25);
      const x=a.cos*d,z=a.sin*d,ink=j%3?0x594b3d:0x9a7f5c;
      saltShard(m,x,h,z,s,j,age,ink,fine&&age<.54&&j%3===0);
    }
  }
  // The dark body collapses to a fading patch within the lifetime budget.
  if(f.type==='wreck'){
  const shrink=Math.min(1,(1-k)*4);
  m.cone(0,.035,0,3.9*shrink,3.8*shrink,.06,0x373932,8);
  m.box(0,.31*shrink,0,4.1*shrink,.58*shrink,2.02*shrink,0x282c2e);
  m.box(-.38,.67*shrink,0,2.44*shrink,.46*shrink,1.75*shrink,0x3f4140);
  }
  if(age<.74&&!calm){
    const u=age/.74;
    saltRing(m,1+10*(1-(1-u)**2),.26+.28*u,.55*(1-u),u<.42?0xffdd8c:0xbd9972,mid*3);
  }
  for(let i=0;i<n;i++){
    const a=saltPlume[(i+(f.seed||0))%32];
    const d=a.speed*age*1.55,h=.96+a.rise*age*1.34-9.6*age*age;
    if(h<0||age>1.6)continue;
    const x=d*a.cos,z=d*a.sin,r=(1-age*.57)*(.08+a.offset*.13);
    if(i%3===1)saltShard(m,x,h,z,r,i,age,0x4f4135,age<.32&&!calm);
    else m.beam([x,h,z],[x*.91,h+.07-.06*(a.rise-17.2*age),z*.91],r*.51,age<.52?0xffeb86:0xff8132);
  }
  // Late embers pick up the crosswind as they cool. They use the same
  // depth buffer as the scenery and no persistent particle objects.
  if(!fine||age<.26||age>2.65)return;
  const count=m.effects==='cinema'?23:13;
  for(let i=0;i<count;i++){
    const a=saltPlume[(i*13+(f.seed||0))&31],t=age-.26-a.offset*.46;
    if(t<0)continue;
    const fade=Math.max(0,1-t/(.94+a.offset*1.24))*Math.min(1,(f.life-age)*4);
    if(fade<=0)continue;
    const r=1+a.speed*.32+t*.68,x=a.cos*r+t*1.21,z=a.sin*r+t*.45;
    const y=.66+t*(2.54+.56*a.rise)-1.6*t*t,hot=!!(i%3);
    m.beam([x,y,z],[x-.026-.057*a.offset,y-.13*fade,z+.028*a.cos],.033*fade,hot?0xff9629:0xffcd66);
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
  fire.prime=texture;
  return fire;
  function fire(g,game,cam,view,w,h,f,age,sparks=g,load=1,visible=null){
    if(age>=4.8)return;
    const at=visible||project(cam,w,h,f,1.86),map=game.map;
    if(!visible&&(!at||at.d>435||at.x< -h||at.x>w+h||at.y< -h||at.y>h*2||
       !map.clear(cam.x,cam.y,cam.z,f.x,f.y+1.86,f.z)))return;
    const calm=view.effects==='calm'||view.motion===0;
    const sm=at.d>116||view.quality==='low'||view.scale<.9||load>3;
    const rich=!sm&&view.effects==='cinema',large=f.large||f.type==='wreck';
    const wind=map.desert?(view.light==='cloud'?3.25:1.34):view.light==='cloud'?1.73:.86;
    // A single camera basis for the entire plume. Reuse scratch points in
    // the stamp and streak loops to avoid allocations during chain reactions.
    const co=Math.cos(cam.yaw),si=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
    const focal=h*.5/Math.tan(cam.fov*.5),q={},prev={};
    const place=(out,x,y,z)=>{
      x+=f.x-cam.x;y+=f.y-cam.y;z+=f.z-cam.z;
      const depth=x*co+z*si,d=depth*cp+y*sp;
      if(d<=1.05)return false;
      out.f=focal/d;out.x=w*.5+(z*co-x*si)*out.f;out.y=h*.5-(y*cp-depth*sp)*out.f;
      return true;
    };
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
      if(!place(q,x,y,z))return;
      const size=Math.min(h*.46,r*q.f);
      if(q.x+size<0||q.x-size>w||q.y+size<0||q.y-size>h)return;
      const cosine=Math.cos(rotation),sine=Math.sin(rotation);
      used+=4*size*size*sw*sh;
      g.globalAlpha=Math.min(1,alpha*(.73+.27/budget)*(calm&&kind<2?.48:1));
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
      stamp(i%5===3?3:2,a.cos*d+t*wind,y,a.sin*d+t*.49,
        (.8+Math.min(3.1,2*t)+1.52*a.offset),i*4+t*.64*a.sin,k*(.99-t*.155));
    }
    // Stagger separate hot cores and soot tails. Motion is sampled from the
    // event, so subsequent frames agree even at different refresh rates.
    if(!sm&&!calm&&age<1.42){
      const count=(rich?6:4)+(large?2:0);
      for(let j=0;j<count;j++){
        const a=saltPlume[((f.seed||0)+j*11)&31],t=age-.125*a.offset;
        if(t<=0)continue;
        const k=t/1.42,fade=(1-k)*(1-k),size=large?1.26:1;
        for(let i=2;i>=0;i--){
          const u=Math.max(0,t-.044*i),d=(1-Math.exp(-4.9*u))*(1.74+.29*a.speed)*size;
          const y=.75+size*(a.rise*.66*u-2.4*u*u);
          if(y<.12)continue;
          const r=(.47+.59*i+.8*k)*size;
          stamp(i?2:1,a.cos*d+wind*u*.64,y,a.sin*d,r,j+u*(i+1),fade*(i?.57:.92));
        }
      }
    }
    if(age<1.09){
      for(let i=0;i<amount(17,9);i++){
        const a=saltPlume[i],t=age-.18*a.offset;
        if(t<0)continue;
        const d=(1-Math.exp(-7*t))*(1.2+a.speed*.34);
        stamp(3,a.cos*d,.36+t*.49,a.sin*d,1.4+t*2.8,i*3,.6*(1-t));
      }
    }
    if(age<1.94)for(let pass=0;pass<(calm?1:2);pass++){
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
    if(age<1.33&&!calm){
      sparks.save();
      sparks.globalCompositeOperation='lighter';
      sparks.lineCap='round';
      for(let j=0;j<amount(32,12);j++){
        const a=saltPlume[j],t=age-a.offset*.081;
        if(t<=0)continue;
        const dx=a.cos*(6+a.speed),dz=a.sin*(6+a.speed),v=a.rise+2;
        const u=Math.max(0,t-.074),y=.8+v*t-8.9*t*t;
        if(y<0||!place(q,dx*t,y,dz*t)||!place(prev,dx*u,.8+v*u-8.9*u*u,dz*u))continue;
        sparks.globalAlpha=Math.max(0,Math.min(1,1.26-t))*(view.dim?.76:1);
        sparks.strokeStyle=j%2?'#ffbc47':'#ff8135';sparks.lineWidth=Math.max(1,Math.min(4,.079*q.f));
        sparks.beginPath();sparks.moveTo(prev.x,prev.y);sparks.lineTo(q.x,q.y);sparks.stroke();
        if(rich&&j%2===0){
          const r=Math.max(1.5,Math.min(4,.115*q.f));
          sparks.fillStyle='#fff6c9';sparks.fillRect(q.x-r*.5,q.y-r*.5,r,r);
        }
      }
      sparks.restore();
    }
    return drew;
  };
}

// Project once for the translucent pass, depth refraction and reflected
// light on the foreground. A busy scene cannot enqueue an unbounded number
// of canvas layers. The simulation and depth-tested fragments are separate.
export class FrontBlastFrame {
  constructor(){
    this.pool=[];this.sorted=[];this.visible=[];
    this.wave=null;this.energy=0;this.rays=0;
  }
  select(game,cam,w,h,view,gpu,project){
    const now=game.animationTime??game.time;
    const list=this.sorted,draw=this.visible;
    draw.length=list.length=0;
    this.wave=null;this.energy=this.rays=0;
    if(cam.overview)return;
    const low=view.quality==='low'||view.scale<.84;
    const calm=view.effects==='calm'||view.motion===0;
    const cinema=view.effects==='cinema';
    const limit=low?4:!gpu?6:cinema?14:10;
    this.width=w;this.height=h;this.amplitude=cinema?1:.68;
    for(const f of game.fx){
      const kind=f.type;
      if(kind!=='burst'&&kind!=='wreck'&&kind!=='fall'&&kind!=='ion')continue;
      const age=now-f.start;
      if(age<0||age>=f.life||age>=4.8||kind==='ion'&&age>=.68)continue;
      const dx=f.x-cam.x,dz=f.z-cam.z;
      if(dx*dx+dz*dz>450*450)continue;
      const lift=kind==='ion'?1.33:1.86;
      const pt=project(cam,w,h,f,lift);
      if(!pt||pt.d>435)continue;
      const r=Math.min(h,pt.f*(kind==='fall'?24:16));
      if(pt.x< -r||pt.x>w+r||pt.y< -r||pt.y>h+r)continue;
      const item=this.pool[list.length]??={};
      item.f=f;item.pt=pt;item.age=age;item.lift=lift;
      item.score=(f.large||kind==='wreck'?1.38:1)/((pt.d+12)*(1+age*1.84));
      list.push(item);
    }
    list.sort((a,b)=>b.score-a.score);
    for(const item of list){
      if(draw.length>=limit||this.rays>=limit*2)break;
      const {f,pt,age,lift}=item;
      this.rays++;
      if(!game.map.clear(cam.x,cam.y,cam.z,f.x,f.y+lift,f.z))continue;
      draw.push(item);
      if(f.type==='fall'||f.type==='ion'||pt.d>=95||age>=.68||calm)continue;
      if(!this.wave&&pt.d>3&&gpu&&!low)this.wave=item;
      const power=(1-age/.68)**2*Math.max(0,1-pt.d/46)*(view.dim?.48:.84);
      this.energy=Math.max(this.energy,power);
    }
    // Draw the nearest clouds last. The same ordered set is read by the HUD.
    draw.sort((a,b)=>b.pt.d-a.pt.d);
  }
}
