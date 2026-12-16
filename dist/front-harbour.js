import {saltRandom} from './saltwind.js';

// Last two cells of the art sheet are coastal concrete and a steel service
// bay. Their UVs have a three-pixel gutter for the distant mip levels.
export function saltQuayAtlas(c){
  const rnd=saltRandom(34411);
  for(let id=0;id<2;id++){
    c.save();c.translate(1536+256*id,1792);c.beginPath();c.rect(0,0,256,256);c.clip();
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const grad=c.createLinearGradient(0,0,0,256);
    for(const [t,color] of [[0,'#87857a'],[.17,'#b8b7ad'],[.51,'#999b8e'],[.83,'#626c65'],[.93,'#344e46'],[1,'#192e34']])grad.addColorStop(t,color);
    rect(0,0,256,256,grad);
    for(let x=0;x<=256;x+=64){
      rect(x,0,2,256,'#424c4d');rect(x+2,0,1,256,'#e8ddbb74');
      for(let y=0;y<256;y+=32){
        rect(x,y,64,1.5,'#424b4b74');
        rect(x,y+1.5,64,1,'#f1e5ca90');
        for(const k of [6,55])rect(x+k,y+6,2,2,'#273338aa');
      }
    }
    for(let i=0;i<156;i++){
      const x=rnd()*256;
      rect(x,9+rnd()*47,rnd()*5,rnd()*166,'#553e2816');
      rect(x,249,rnd()*7,-rnd()*63,'#152e3234');
    }
    rect(0,0,256,14,'#3f4e55');rect(0,13,256,4,'#f7ead6');
    rect(0,17,256,7,'#18282c66');
    if(!id){
      for(const x of [14,206]){
        rect(x,25,32,159,'#111d257f');rect(x+2,24,21,156,'#212a2f');
        for(let i=0;i<15;i++)rect(x+2,25+i*10,21,2.4,'#515654');
        rect(x+5,24,8,156,'#3955624d');
        for(let i=0;i<4;i++)rect(x+3,28+7*i,19,3,'#ecc469');
      }
      c.fillStyle='#eee5caaa';c.font='900 27px sans-serif';c.fillText('S W',80,92);
      rect(57,108,113,3,'#e4e4d7a1');
      for(let y=42;y<205;y+=13)rect(181,y,y%2?9:16,2.5,'#cbc9af');
    }else{
      rect(15,23,228,197,'#27333c');rect(22,29,209,179,'#59636a');
      for(let j=0;j<14;j++){
        rect(24,31+12*j,203,7,'#354853');
        rect(24,30+12*j,203,2,'#95a4a2');
      }
      for(const x of [35,216]){
        rect(x,21,7,201,'#26353b');rect(x+2,23,3,195,'#95abae');
      }
      rect(4,209,247,17,'#edb046');
      for(let i=0;i<14;i++)for(let j=0;j<16;j++)rect(i*19-j*.44,210+j,9,1.1,'#24363a');
    }
    for(let i=0;i<3800;i++)rect(rnd()*256,rnd()*256,1+rnd(),.8+rnd(),i%2?'#16223529':'#fbeed926');
    c.restore();
  }
}
export function saltQuayFace(m,panel,left,bottom,right,top,z,brightness=1){
  const u=1539+panel*256;
  m.prints??=[];
  m.prints.push({first:m.xyz.length/3,u:u/2048,v:1795/2048,R:(u+250)/2048,B:2045/2048});
  m.quad(m.pos(left,bottom,z),m.pos(right,bottom,z),m.pos(right,top,z),m.pos(left,top,z),0xffffff,brightness);
}

function saltTug(m,colour){
  const deck=0x3c525b,rust=0xaf4f35,ivory=0xe2e5db,rim=0xe6bc66;
  const ring=(x,y,z)=>[[-.98,-.64],[-.88,-1],[.59,-1],[.94,-.57],[1.08,0],[.94,.57],[.59,1],[-.88,1],[-.98,.64]]
    .map(([u,v])=>m.pos(x*u,y+Math.max(0,u-.61)*.72,z*v));
  const base=ring(7.41,.011,2.76),line=ring(7.91,.55,2.984),top=ring(8.19,1.976,3.194);
  for(let i=0;i<9;i++){
    const j=(i+1)%9;
    m.quad(base[i],base[j],line[j],line[i],rust);
    m.quad(line[i],line[j],top[j],top[i],colour,.77+.17*Math.cos(i));
    m.tri(m.pos(0,2,0),top[i],top[j],deck,1.11);
  }
  m.box(.13,2.55,0,6.57,1.196,4.31,ivory);
  m.box(.52,3.304,0,5.49,.495,3.98,colour);
  m.box(1.2,4.123,0,4.17,1.29,3.84,0x223944);
  m.box(1.2,4.834,0,4.76,.241,4.46,ivory,true);
  m.box(-1.895,4.56,0,1.27,2.39,1.92,colour);
  m.box(-1.895,5.79,0,1.37,.37,2.02,0x26363b);
  m.box(.38,6.47,0,.136,3.18,.135,ivory);
  m.box(.38,7.16,0,.13,.114,2.31,ivory);
  m.box(.38,8.23,0,.18,.312,.174,0xffb636);
  for(const s of [-1,1]){
    m.box(.98,4.314,s*1.931,3.673,.29,.043,0x5c8393);
    for(let i=-1;i<3;i++)m.box(i*.998+.734,4.166,s*1.946,.106,1.277,.088,ivory);
    m.box(-.13,2.611,s*2.218,4.976,.115,.051,deck);
    m.box(-.714,2.622,s*2.798,11.755,.09,.077,rim);
    for(let i=0;i<8;i++)m.beam([-6.43+i*1.64,2,s*2.79],[-6.43+i*1.64,2.61,s*2.79],.041,ivory);
    for(const x of [-5.26,-2.723,0,2.72]){
      m.cone(x,.865,s*3.16,.347,.346,.913,0x19292c,6);
      m.cone(x,1.54,s*3.16,.365,.365,.11,0x788381,6,false);
    }
    m.box(3.292,4.17,s*.849,.031,.904,1.435,0x527786);
    m.box(3.333,4.446,s*.849,.033,.18,1.427,0xaccace);
    m.box(5.69,2.3,s*.649,.98,.376,.943,ivory);
  }
  m.box(-5.246,2.491,0,2.689,.999,3.09,0x536b73);
  m.box(-5.246,3.021,0,2.765,.158,3.164,rim);
}

// Render-only additions stay on the non-traversable water. A tile owns
// its own section of sea wall, so frustum culling works along the channel.
export function saltQuays(t,Mesh){
  if(Math.abs(t.x)!==50)return;
  const m=new Mesh(),s=Math.sign(t.x);
  m.setOrigin(s*49.96,0,t.z,s*Math.PI*.5);
  for(let i=0;i<5;i++){
    const x=i*20-50;
    saltQuayFace(m,0,x,-.05,x+20,8,0,s===1?.86:1);
    m.box(x,3.74,.145,.54,8.26,.47,0x647074);
    m.box(x,7.913,.099,.91,.289,.58,0xb1b8ad);
  }
  const z=t.z;
  const harbour=s===1?[-350,-150,150,350]:[-450,-150,150,450];
  if(harbour.includes(z)){
    m.setOrigin(42*s,0,z+s*11,z>0?1.55:-1.59);
    saltTug(m,z<0?0x337688:0xc16131);
  }
  return m.pack();
}

export function saltBeacon(m,side){
  const grey=0x384f58;
  m.box(0,.37,0,.31,.741,.315,grey);
  m.box(0,3.94,0,.127,7.78,.125,grey);
  m.beam([0,7.72,0],[0,8.24,-side*1.842],.097,grey);
  m.box(0,8.237,-side*1.93,.383,.154,1.245,0x495d66,true);
  m.box(0,8.142,-side*1.93,.327,.041,1.181,0xffeca2,true);
}

// Timed service vessels only enter the two closed water strips. Their long
// elliptical course never meets a bridge, pier or player collision surface.
export function saltTraffic(m,t,cam,software,visible){
  const ivory=0xe5e7d9,dark=0x1c3944,metal=0x475e66;
  for(const side of [-1,1]){
    const a=t*.083+(side>0?.45:3.22);
    const x=Math.cos(a)*16,z=side*149+Math.sin(a)*75;
    const yaw=Math.atan2(75*Math.cos(a),-16*Math.sin(a));
    const r=(x-cam.x)**2+(z-cam.z)**2;
    if(r>(software?390:690)**2||!visible({x,z},19))continue;
    const near=r<(software?126:245)**2;
    m.setOrigin(x,.32+Math.sin(t*1.67)*.118,z,yaw,.018*Math.cos(t*1.9),.028*Math.sin(t*1.4));
    const color=side>0?0xf69138:0x2ca7ab;
    for(const s of [-1,1]){
      const point=(X,Y,d)=>m.pos(X,Y,s*2.71+d);
      for(const k of [-1,1]){
        m.quad(point(-9,-.34,k*.61),point(10,-.34,k*.71),point(11,1.62,k*1.08),point(-9.5,1.62,k*1.08),dark);
        m.tri(point(10,-.34,k*.71),point(12,1.71,0),point(11,1.62,k*1.08),color);
        m.quad(point(-9.5,1.62,k*1.08),point(11,1.62,k*1.08),point(11,1.91,k*1.08),point(-9.5,1.91,k*1.08),color);
      }
      m.quad(point(-9,-.32,-.62),point(-9,-.32,.62),point(-9.5,1.62,1.08),point(-9.5,1.62,-1.08),metal);
      m.box(0,1.92,s*2.71,21.91,.27,2.2,ivory);
    }
    m.box(.11,2.02,0,19.64,.51,7.57,ivory);
    m.box(-.39,2.551,0,16.5,.722,6.66,ivory);
    m.box(-.34,3.45,0,16.39,1.19,6.43,0x244356);
    m.box(-.61,4.17,0,17.65,.319,6.91,color);
    m.box(4.48,4.96,0,4.75,1.31,5.93,0x405f6c);
    m.box(4.54,5.743,0,5.4,.334,6.38,ivory);
    if(near){
      m.cone(2.875,5.919,0,.281,.074,3.14,metal,6);
      m.box(2.88,7.285,0,.17,.099,2.21,ivory);
      m.box(2.88,9.073,0,.23,.212,.212,0xffbe59);
      for(const s of [-1,1]){
        m.box(4.841,5.1,2.99*s,3.641,.281,.124,0x94b9bf);
        m.box(6.912,5.069,1.426*s,.107,.502,2.58,0x87b3bb);
        m.box(-.302,3.554,3.23*s,15.973,.381,.079,0x568691);
        for(let j=0;j<11;j++)m.box(-8.11+j*1.559,3.436,3.294*s,.144,1.218,.154,ivory);
        m.beam([-9.484,3.19,3.74*s],[10.413,3.19,3.74*s],.071,metal);
        m.beam([-9.484,2.76,3.74*s],[10.413,2.76,3.74*s],.046,metal);
        for(let j=0;j<11;j++)m.beam([-9.48+j*1.98,2.21,3.743*s],[-9.48+j*1.98,3.23,3.743*s],.054,metal);
        for(let j=0;j<4;j++)m.box(-1.575-j*1.819,4.665,s*2.44,1.448,.644,.883,0xf1a142,true);
        m.box(2.749,5.94,s*2.562,.442,.196,.341,s>0?0xff5341:0x93ffba);
      }
    }
    // Separate origin keeps foam flat as the hull pitches and rolls.
    m.setOrigin(x,.157,z,yaw);
    for(const s of [-1,1])for(let j=0;j<(near?17:6);j++){
      const k=(j/(near?17:6)+t*.214)%1;
      const u=-8.357-24*k,v=(2.41+5.21*k+Math.sin(42*k)*.54)*s;
      m.tri(m.pos(u,0,v),m.pos(u-2.75,.011,v+.37*s),m.pos(u-1.33,0,v+1.37*s),j%2?0xa1c2ba:0xd5e1ce);
    }
  }
  m.setOrigin(0,0,0);
}

const windStations=[[.008,0,.58,.55],[.094,.05,.63,.49],[.195,.56,1.46,.39],
  [.53,.28,.99,.29],[.83,-.012,.61,.19],[.886,-.045,.53,.16],
  [.927,-.076,.486,.13],[.985,-.143,.39,.094],[1,-.26,.19,.05]];
const windHub=[[-.42,1.26,0xd7d1b7],[-.22,1.45,0x50606a],[.51,1.42,0xede9d9],
  [1.24,.98,0xfff9e7],[1.57,.4,0x4d9da6],[1.66,0,0x284955]];

// The long-distance silhouette and the near working surfaces share a
// swept leading edge. Rotate only the blades and cap, never the tower.
export function saltRotor(m,t,b,near){
  const angle=t*.69+b.x*2,r=b.h*.57;
  for(let i=0;i<3;i++){
    const a=angle+i*2*Math.PI/3,u=Math.cos(a),v=Math.sin(a);
    const p=(s,w,x=0)=>m.pos(x,s*r*u-w*v,s*r*v+w*u);
    if(!near){
      m.quad(p(0,-.63),p(.89,-.49),p(.89,.35),p(.17,1.57),0xf8f4e0);
      m.quad(p(.89,-.49),p(1,-.49),p(1,.12),p(.89,.35),0xeb6a3c);
      continue;
    }
    // Rounded leading ridge, shallow trailing bevel and a swept painted tip.
    let prev;
    const shades=[.95+.17*v,.92-.16*v,.74,.64];
    for(const [s,offset,half,depth] of windStations){
      const x=s*.38;
      const band=s<=.094?0x637984:s>.886?0xe96736:s>.83?0xe6ab55:0xfaf5dc;
      const row=[p(s,offset-half,x),p(s,offset-half*.36,x+depth),p(s,offset+half,x+.014),p(s,offset-half*.2,x-depth)];
      if(prev)for(let k=0;k<4;k++){
        const j=(k+1)%4;
        m.quad(prev[k],prev[j],row[j],row[k],band,shades[k]);
      }
      prev=row;
    }
    m.quad(...prev,0xdb572b);
  }
  if(!near){m.box(.24,0,0,1.67,2.52,2.52,0xe5e4d4,true);return;}
  // Elliptic hub with a darker inset rim. Roll the facets with the rotor.
  let prev;
  for(const [x,r,color] of windHub){
    const ring=[];
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+angle;
      ring.push(m.pos(x,r*Math.cos(a),r*Math.sin(a)));
    }
    if(prev)for(let i=0;i<12;i++){
      const j=(i+1)%12,L=.85+.22*Math.cos(angle+(i+.5)*Math.PI/6);
      if(r)m.quad(prev[i],prev[j],ring[j],ring[i],color,L);
      else m.tri(prev[i],prev[j],ring[i],color,L);
    }
    prev=ring;
  }
}

export function saltWindWorks(m,b){
  const h=b.h,slate=0x334952,trim=0x7f9092,ochre=0xeaa746;
  m.cone(0,-.88,0,2.63,2.49,1.12,0x666968,20);
  m.cone(0,.18,0,2.5,2.5,.19,slate,20);
  m.cone(0,.37,0,2.49,2.45,.14,ochre,20);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    m.cone(2.433*Math.cos(a),.36,2.433*Math.sin(a),.071,.067,.23,slate,5);
  }
  for(const sign of [-1,1]){
    m.box(.68*sign,1.8,2.415,.1,3.05,.14,0x849192);
    m.beam([.68*sign,2.62,2.46],[.68*sign,3.44,2.69],.051,slate);
    m.box(.72*sign,.538,2.56,.11,.42,.68,ochre);
    m.box(0,h-.61,1.691*sign,4.67,.47,.065,0x44979a);
    m.box(-1.18,h+.46,1.712*sign,1.89,1.18,.07,slate);
    for(let i=-2;i<=2;i++)m.box(-1.19,h+.47+i*.207,1.78*sign,1.81,.085,.109,trim);
    m.box(.93,h+.32,1.72*sign,.82,.74,.075,0xe9ac4e);
    m.box(0,h+1.55,1.653*sign,4.97,.178,.126,trim);
  }
  for(let j=0;j<3;j++)m.box(0,.19+j*.18,2.94-j*.21,1.42,.16,.31,j===2?trim:slate);
  m.box(0,3.44,2.56,1.28,.085,.18,0xffec96,true);
  m.cone(0,h-2.01,0,1.25,1.26,.53,slate,12,false);
  m.box(-.97,h+1.63,0,1.9,.19,1.35,slate);
  for(let i=-2;i<=2;i++)m.box(-.95+i*.35,h+1.78,0,.14,.13,1.13,trim);
  m.cone(-1.72,h+1.66,1,.093,.068,1.66,slate,6);
  m.box(-1.72,h+3.26,1,.97,.085,.095,ochre);
}

export function saltSurvey(m,b,fine){
  const chalk=0xe9e3d0,oxide=0xd35d37,rail=0x344a55;
  m.box(0,2.5,0,8,7,8,0x91928b);
  m.box(0,5.96,0,8.15,.23,8.15,rail,true);
  // Four tapered open trusses keep the lake and sky visible through the
  // frame. At a distance the paired braces reduce to one diagonal each.
  const at=(i,j)=>{
    const r=2.47-i*.286;
    return [j===0||j===3?-r:r,6+i*3,j<2?-r:r];
  };
  for(let i=0;i<7;i++){
    const paint=i%2?chalk:oxide;
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      const a=at(i,j),b=at(i,k),c=at(i+1,k),d=at(i+1,j);
      m.beam(a,d,fine?.16:.245,paint);
      m.beam(c,d,.128,paint);
      m.beam(i%2?b:a,i%2?d:c,.108,paint);
      if(fine)m.beam(i%2?a:b,i%2?c:d,.077,paint);
    }
  }
  m.box(0,27,0,1.32,.33,1.32,rail,true);
  m.cone(0,27.16,0,.32,.27,.69,0xf95024,7);
  m.box(0,19,0,7.7,.45,3.9,rail,true);
  for(const s of [-1,1]){
    m.beam([s*.96,16,0],[s*3.41,18.91,0],.12,rail);
    m.box(s*3.24,20.92,0,.66,4.12,.82,chalk,true);
    if(!fine)continue;
    m.box(s*3.24,20.94,.45,.46,3.72,.1,0x607577);
    m.box(s*3.24,22.61,0,.71,.26,.89,oxide);
    m.beam([-3.72,20.25,s*1.84],[3.72,20.25,s*1.84],.055,0xdea753);
    for(const x of [-3.72,0,3.72])m.beam([x,19.19,s*1.84],[x,20.25,s*1.84],.05,0xd5b97b);
  }
  if(!fine)return;
  for(let i=0;i<4;i++){
    m.setOrigin(b.x,b.y,b.z,i*Math.PI*.5);
    saltQuayFace(m,i%2,-3.76,-.52,3.76,5.86,4.014,[1,.84,.74,.88][i]);
    m.box(-3.86,2.93,4.019,.21,5.98,.2,rail);
    m.box(0,5.24,4.04,7.78,.18,.13,oxide);
    m.box(0,.63,4.06,7.82,.23,.22,rail);
    m.box(0,4.69,4.16,1.92,.16,.35,rail,true);
    m.box(0,4.58,4.18,1.67,.08,.18,0xffdfa1);
  }
  m.setOrigin(b.x,b.y,b.z);
  for(const j of [-1,1])m.beam([j*.35,6,-2.39],[j*.35,19,-1.25],.07,rail);
  for(let i=0;i<26;i++){
    const y=6.26+i*.5,z=-2.39+(y-6)*1.14/13;
    m.beam([-.36,y,z],[.36,y,z],.043,0xe5bd6e);
  }
}
