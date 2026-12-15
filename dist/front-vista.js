import {saltRandom} from './saltwind.js';
import {coastNoise,coastFace} from './front-coast.js';

// The slope and cloud layers cost one downsampled bake on map creation.
// Sample the actual triangular height field, so the colour follows a bend
// even after a terrain tile switches resolution.
export function saltRelief(map,g,make){
  const w=400,h=300,c=make(w,h),ctx=c.getContext('2d');
  const out=ctx.createImageData(w,h),p=out.data;
  const field=coastNoise(512,384,1672,64,1,.61);
  const heights=new Float32Array((w+2)*(h+2));
  for(let j=0,k=0;j<h+2;j++)for(let i=0;i<w+2;i++)
    heights[k++]=map.height(Math.min(800,Math.max(-800,i*4-802)),Math.min(600,Math.max(-600,j*4-602)));
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const a=(j+1)*(w+2)+i+1,x=i*4-798;
    const dx=heights[a+1]-heights[a-1],dz=heights[a+w+2]-heights[a-w-2];
    const slope=Math.max(-1,Math.min(1,(-dx*.56-dz*.78)*.27));
    const cloud=Math.max(0,Math.min(1,(field[i+j*512]-.086)*2.25));
    const alpine=Math.min(1,Math.max(0,(heights[a]-27)/32));
    const light=134+32*slope-23*cloud;
    p[k]=light+5*slope-10*cloud+alpine*6;p[k+1]=light+.4*alpine;
    p[k+2]=light-11*slope+13*cloud+alpine*18;
    p[k+3]=Math.abs(x)<50?88:236;
  }
  ctx.putImageData(out,0,0);
  g.save();g.globalCompositeOperation='overlay';g.drawImage(c,-800,-600,1600,1200);g.restore();
}

// Reuse two translucent leaf stamps over the whole forest.
export function saltCanopies(map,g,make){
  const rnd=saltRandom(641);
  const stamps=[0,1].map(broad=>{
    const canvas=make(96,64),ctx=canvas.getContext('2d');
    const spot=(x,y,w,h,c)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
    };
    spot(10,32,10,13,'#0c182d49');
    spot(43,32,41,broad?24:15,'#0a252e24');
    ctx.fillStyle='#0f1f2b5b';ctx.fillRect(7,30,59,4);
    for(let i=0;i<62;i++){
      const t=rnd(),x=25+t*62;
      const r=broad?Math.sin(.22+2.7*t)*23:21*(1-t);
      const y=32+r*(rnd()*2-1);
      spot(x,y,5.5,2+rnd()*5,'#111d2c24');
    }
    return canvas;
  });
  g.save();g.globalAlpha=.91;
  for(const t of map.trees){
    const h=t.h;
    g.save();g.translate(t.x,t.z);g.rotate(-2.193);
    g.drawImage(stamps[+(t.tone>.67)],-.083*h,-.341*h,1.119*h,.682*h);
    g.restore();
  }
  g.restore();
}

// Independent scenic batches beyond the two ends of the channel. These
// are never inserted into the playable ground, collision or route graph.
export function saltOffshore(Mesh){
  const result=[];
  for(const s of [-1,1]){
    const m=new Mesh(),rnd=saltRandom(491+s);
    const fog=0x6d969c,cliff=0x67776e,teal=0x234253;
    m.setOrigin(0,0,s*600,s<0?Math.PI:0);
    const point=(a,b,h)=>m.pos(a,h,b);
    const deck=[-50,50];
    for(const i of [-1,1]){
      let x=50;
      for(let j=0;j<17;j++){
        const end=x+11+rnd()*29,y=j===0?8:11+rnd()*28;
        const next=8+rnd()*18,z=19*j;
        const a=point(i*x,z,-.2),b=point(i*end,z+19,-.2),c=point(i*(x+22),z,y),d=point(i*(end+23),z+19,next);
        m.tri(a,b,c,cliff,.69+rnd()*.26);m.tri(b,c,d,cliff,.83+rnd()*.34);
        m.tri(c,d,point(i*(end+104),Math.max(0,z-57),-5),0x546952);
        if(j===0)m.tri(a,c,point(i*50,0,8),cliff);
        m.quad(a,b,point(0,z+19,0),point(0,z,0),fog,.82+rnd()*.2);
        x=end;
      }
      deck[(i+1)/2]=i*x;
    }
    m.quad(point(-50,0,.12),point(50,0,.12),point(deck[1],323,.12),point(deck[0],323,.12),0x397685);
    for(let j=0;j<27;j++){
      const v=13+rnd()*247,u=(rnd()-.5)*(.96*v+75),r=1+rnd()*8;
      m.tri(point(u,v,.157),point(u+r,v+.3,.157),point(u+r*.53,v+.49,.157),0x91b3ae);
    }
    // Signal tower and gallery on a dark basalt islet.
    m.cone(-51,0,64,23,11,8,0x4b595c,9);
    m.cone(-51,8,64,9,7,2,0x485c52,9);
    for(let k=0;k<4;k++)m.cone(-51,10+6*k,64,5-k*.46,4.54-k*.46,6,k%2?0xf4ead4:0xbc5037,9,false);
    m.cone(-51,34,64,3.2,4.9,1.82,teal,10);
    m.cone(-51,35.82,64,2.73,2.73,4.2,0xffcf81,9);
    m.cone(-51,40,64,3.65,.19,3.2,0xb64429,9);
    m.beam([-51,42,64],[-51,47,64],.24,teal);
    result.push(m.pack());
    // Research vessel with a flared bow, enclosed bridge and two service
    // cranes. Hull station profiles are shared by port and starboard.
    const v=new Mesh(),hull=s<0?0xc15837:0x336274;
    v.setOrigin(s*11,.14,s*679,s*.29);
    const rings=[[-33,5],[-27,7],[15,7],[26,5],[35,.1]];
    for(const side of [-1,1])for(let j=1;j<rings.length;j++){
      const A=rings[j-1],B=rings[j];
      const sidePoint=([x,r],y)=>v.pos(x+(x>22?(y-6)*.71:0),y,side*(r-(6-y)*.13));
      for(const [a,b,c] of [[0,1.1,0x723d34],[1.1,5.35,hull],[5.35,6,0xf8e8bd]]){
        v.quad(sidePoint(A,a),sidePoint(A,b),sidePoint(B,b),sidePoint(B,a),c,side===1?1:.8);
      }
      v.quad(sidePoint(A,6),sidePoint(B,6),v.pos(B[0],6,0),v.pos(A[0],6,0),0x577079);
    }
    v.box(-32.95,3,0,.14,6,9.97,hull);
    v.box(10,9,0,14,6,11,0xe9e4d3);
    v.box(10,13.21,0,15.6,2.42,13.2,teal);v.box(10,14.7,0,16.6,.62,14.3,0xffffff);
    for(const a of [-1,1])for(let i=0;i<6;i++)v.box(3.1+i*2.81,13.2,a*6.63,.21,2.6,.18,0xf5f4db);
    v.cone(9,15,0,.66,.34,10,teal,5);
    for(let k=0;k<3;k++)v.beam([5+k,19+k*2,0],[13-k,19+k*2,0],.2,teal);
    for(let k=0;k<3;k++)v.box(-25+9*k,7.6,0,8.5,3.2,10,[0xd79031,0xc15837,teal][k]);
    for(const x of [-28,-8]){
      v.box(x,10,3,1.58,8,1.58,0xe5ad4b);
      v.beam([x,14,3],[x+11,19,3],.63,0xf0b447);
      v.beam([x+11,19,3],[x+11,12,3],.066,teal);
    }
    result.push(v.pack());
  }
  return result;
}

export function saltAprons(map,g){
  g.save();
  for(const b of map.blocks){
    if(b.type!=='hall'&&b.type!=='silo'&&b.type!=='mast')continue;
    const w=b.w+4,d=b.d+3,u=b.x-w*.5,v=b.z-d*.5;
    g.fillStyle='#302c2039';g.fillRect(u-.8,v-.8,w+1.6,d+1.6);
    g.fillStyle=b.area<0?'#99927e':'#797e79';g.fillRect(u,v,w,d);
    g.fillStyle='#3c434556';g.fillRect(u+.7,v+.8,w-1.4,d-1.6);
    for(let x=.6;x<w;x+=3.6)g.fillRect(u+x,v,.14,d);
    if(b.type!=='hall')continue;
    for(const side of [-1,1]){
      g.save();g.translate(b.x,b.z+side*d*.5);g.scale(1,side);
      const W=w*.305;
      g.fillStyle='#746f64c0';g.fillRect(-W,-1,W*2,4.9);
      for(const s of [-1,1]){
        g.fillStyle='#edc169';g.fillRect(s*(W-.42),-1,.23,4.6);
        g.fillStyle='#f1e1b0';g.fillRect(s*(W-.42),3.6,-s*1.41,.26);
        g.fillStyle='#101a223a';g.fillRect(s*1.1,-1,.39,4.6);
      }
      g.restore();
    }
  }
  g.restore();
}

// Seed only street furniture in the verge, skipping cross streets,
// structures and bridge water. Shadows and geometry use the same points.
export function saltStreets(map){
  if(map.streetArt)return map.streetArt;
  const lights=[];
  for(const r of map.roads){
    const length=1/Math.sqrt(r.k),dx=r.dx/length,dz=r.dz/length;
    for(let k=0;k<(length-29)/48;k++){
      const p=29+k*48,dir=k%2?1:-1,a=dir*(r.width*.5+1.08);
      const x=r.x+dx*p-dz*a,z=r.z+dz*p+dx*a;
      if(Math.abs(x)<70||map.roadDistance(x,z)<.91||map.solid(x,z,.55)||map.rules.zones.some(q=>Math.hypot(q.x-x,q.z-z)<22))continue;
      const yaw=Math.atan2(dz,dx)+(dir===1?Math.PI:0);
      lights.push({x,z,y:map.height(x,z),yaw,tall:k%3!==1});
    }
  }
  return map.streetArt=lights;
}
export function saltLightPrint(map,g){
  g.save();g.lineCap='round';g.setLineDash([]);
  for(const {x,z,yaw,tall} of saltStreets(map)){
    const l=tall?8.7:1.13;
    g.strokeStyle='#06172b67';g.lineWidth=tall?.48:.74;
    g.beginPath();g.moveTo(x,z);g.lineTo(x-.56*l,z-.78*l);
    if(tall)g.lineTo(x-.56*l-2.7*Math.sin(yaw),z-.78*l+2.7*Math.cos(yaw));
    g.stroke();
  }
  for(const x of [-35,35])for(const z of [-39.25,39.25]){
    g.strokeStyle='#0819315c';g.lineWidth=2.15;
    g.beginPath();g.moveTo(x,z);g.lineTo(x-22.4,z-31.2);g.stroke();
  }
  g.restore();
}
export function saltLampposts(map,tiles,Mesh){
  const dark=0x283b45,light=0xb6c1bd;
  const at=(x,z)=>{
    const tile=tiles[Math.floor((x+800)*.01)+16*Math.floor((z+600)*.01)];
    return tile.street??=new Mesh();
  };
  for(const {x,z,y,yaw,tall} of saltStreets(map)){
    const m=at(x,z);m.setOrigin(x,y,z,yaw);
    m.box(0,.43,0,.32,1.43,.34,dark);
    m.box(0,1,0,.335,.17,.36,0xffb845);
    if(!tall){m.box(0,1.173,0,.33,.16,.34,0xffedd6);continue;}
    (m.lamps??=[]).push([...m.pos(0,8.41,2.53),19]);
    m.beam([0,.95,0],[0,7.82,0],.11,0x58636b);
    m.beam([0,7.82,0],[0,8.65,2.51],.093,light);
    m.beam([0,7.06,0],[0,8.328,1.58],.053,dark);
    m.box(0,8.63,2.53,.62,.24,1.46,dark,true);
    m.quad(m.pos(-.272,8.496,1.97),m.pos(.272,8.496,1.97),m.pos(.272,8.496,3.12),m.pos(-.272,8.496,3.12),0xfff4c7);
    m.box(0,4.01,.02,.218,.54,.23,0xefa538);
  }
  for(const sign of [-1,1])for(const x of [147,444,654]){
    const X=x*sign,m=at(X,0),base=map.height(X,0)+8.6;
    m.setOrigin(X,base,0,sign*Math.PI*.5);
    for(const s of [-1,1]){
      const u=s*10.2,l=base-map.height(X,u*sign);
      m.box(u,-l*.5,0,.45,l+1,.58,0x536568);
      m.box(u,1,0,.596,.29,.7,0xecac4c);
      m.box(u,-l+.41,0,.73,1.44,.82,dark);
      m.beam([u,-2,0],[u*.765,0,0],.147,light);
    }
    for(const h of [0,.93])m.beam([-10.4,h,0],[10.4,h,0],.143,light);
    for(let i=-10;i<10;i++)m.beam([i,i%2?.92:0,0],[i+1,i%2?0:.92,0],.066,dark);
    for(const s of [-1,1]){
      m.setOrigin(X,base-1.06,0,sign*s*Math.PI*.5);
      m.box(0,1.8,.27,7.62,3.77,.28,dark,true);
      coastFace(m,s===1&&x!==654?23:s===sign?22:21,7.47,3.69,.426,1);
      for(const k of [-1,1]){
        m.box(k*2.37,3.81,.67,1.41,.14,.69,light);
        m.box(k*2.37,3.71,.82,1.33,.07,.32,0xffedbf,true);
      }
    }
  }
  for(const tile of tiles)if(tile.street)tile.street=tile.street.pack();
}

