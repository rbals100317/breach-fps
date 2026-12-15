// Original Saltwind district finishes. Each projection stays on its own
// rectangular face. The same texels feed both 3D renderers.
export const COAST_W=2048,COAST_H=1536;
const coastStyles=[
  ['WINDWORKS','A','#d3d3c5','#276966','#f3b739'],
  ['NORTH RIDGE','B','#cfd5cf','#325a72','#e19251'],
  ['HARBOUR','C','#bdc6bd','#b24827','#f8bb44'],
  ['STRAIT','D','#acbabd','#406775','#eb9839'],
  ['GRIDWORKS','E','#c5bda8','#4a6461','#e9bd59'],
  ['DRY DOCK','F','#b4bfc1','#33616f','#de6734'],
  ['REFINERY','G','#c8bfaa','#934b32','#f0bf47'],
  ['SALTWIND','H','#c5c4b8','#596869','#ead08a']
];
export function coastAtlas(make){
  const image=make(COAST_W,COAST_H),c=image.getContext('2d',{willReadFrequently:true});
  let seed=10190;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rect=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h);};
  const shade=(x,y,w,h,a,b)=>{
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,a);g.addColorStop(1,b);rect(x,y,w,h,g);
  };
  const label=(text,x,y,size,t,max=495)=>{
    c.font='900 '+size+'px Arial, sans-serif';c.fillStyle=t;c.textAlign='left';
    c.fillText(text,x,y,max);
  };
  const stripes=(x,y,w,h)=>{
    rect(x,y,w,h,'#e6a943');
    for(let j=0;j<w-9;j+=16){
      c.beginPath();c.moveTo(x+j,y+h);c.lineTo(x+j+5,y);c.lineTo(x+j+11,y);c.lineTo(x+j+6,y+h);
      c.fillStyle='#29323a';c.fill();
    }
  };
  const windowRow=(u,v,w,h,n)=>{
    rect(u-5,v-4,w+10,h+11,'#253948');
    shade(u,v,w,h,'#8cacb6','#39576b');
    for(let j=0;j<n;j++){
      const X=u+j*w/n;
      const warm=rand()<.14;
      if(warm)shade(X,v,w/n,h,'#d6aa6d','#62483b');
      else rect(X,v,w/n,h,rand()<.55?'#162d455b':'#ebf4e319');
      rect(X,v+h*.6,w/n,h*.4,'#18253473');
      rect(X,v,2,h,'#172a38');
      rect(X+2,v,1,h,'#f2f3ed90');
      rect(X+5,v+h*.7,w/n*.38,h*.3,'#14273950');
      if(warm)rect(X+5,v+7,w/n-10,2,'#fff8c6');
    }
    rect(u-2,v+h*.35,w+4,3,'#293740');
    rect(u-7,v+h+4,w+14,3,'#e4e3de');
    shade(u-6,v+h+7,w+12,9,'#1a222d64','#14222c00');
  };
  const vent=(x,y,w,h)=>{
    rect(x+3,y+3,w,h,'#15252d5c');rect(x,y,w,h,'#263441');
    for(let j=2;j<h;j+=4)rect(x+2,y+j,w-4,1.8,'#869493');
  };
  for(let i=0;i<24;i++){
    c.save();c.translate(i%4*512,(i>>2)*256);
    c.beginPath();c.rect(0,0,512,256);c.clip();
    const zone=i%8,[name,code,wall,accent,tag]=coastStyles[zone];
    if(i<16){
      const dock=zone===2||zone===5;
      rect(0,0,512,256,wall);
      const step=dock?8:zone===1?62:42;
      for(let j=0;j<512;j+=step){
        rect(j,0,step*.46,256,rand()<.5?'#1b252b09':'#ffffff0d');
        rect(j,0,1.6,250,'#172b3439');rect(j+1.6,0,1.4,250,'#fffbe751');
      }
      for(let y=50;y<244;y+=47){
        rect(0,y,512,1,'#151f2838');
        for(let j=0;j<512;j+=42)rect(j+4,y+3,2,2,'#15202a4a');
      }
      rect(0,197,512,59,accent);rect(0,191,512,4,accent);
      rect(0,235,512,21,'#354348');
      rect(0,0,512,42,accent);rect(0,41,512,4,tag);
      shade(0,44,512,32,'#10233673','#182a3d00');
      label(name,27,31,20,'#faf7e8',228);
      label('SW    /    0'+(zone+1),380,29,13,'#eae9df');
      rect(341,17,23,3,tag);rect(351,22,13,3,tag);
      if(i<8){
        rect(137,83,238,173,'#20303a');
        shade(144,87,224,169,'#394d57','#758180');
        for(let y=90;y<249;y+=8){
          rect(144,y,224,1.4,'#26343c');rect(144,y+2,224,1.1,'#c5cbbe');
        }
        for(const u of [133,368]){
          rect(u,82,11,174,'#23313b');rect(u+2,86,3,164,'#b7b7a8');
          stripes(u,208,11,13);stripes(u,226,11,13);
        }
        windowRow(159,128,194,20,5);
        windowRow(31,79,76,43,3);
        rect(408,131,59,122,'#283a41');rect(412,136,50,114,'#546266');
        rect(419,145,36,28,'#1e3744');rect(417,191,8,3,tag);
        rect(411,118,54,6,'#ffefb0');
        label(code,45,185,51,accent);vent(39,211,58,20);
        rect(393,85,94,19,accent);label('ACCESS',406,99,12,'#ffefca',67);
        stripes(144,242,224,7);
      }else{
        windowRow(34,74,444,56,dock?13:9);
        if(zone===1||zone===4||zone===7)windowRow(34,151,235,29,6);
        else{
          rect(29,142,169,54,accent);
          label(name,41,175,18,'#fff2d7',144);
          for(let j=0;j<3;j++)rect(38+9*j,148,5,4,tag);
        }
        for(let j=0;j<3;j++)vent(344+45*j,153,38,25);
        label(code+'   /   0'+(zone+1),37,224,19,'#f0ead8');
        for(const y of [206,220]){rect(181,y,290,5,'#1729326f');rect(181,y,290,2,'#a6b2ae');}
      }
      for(const x of [14,489]){
        rect(x,45,9,206,'#1829365f');rect(x,44,3,197,'#939993');
        rect(x+3,44,2,197,'#e3e1cc');
        for(const y of [69,112,171,219])rect(x-2,y,9,3,'#283a42');
      }
      shade(0,3,512,24,'#14222e8c','#1e283500');
    }else if(i>=21){
      const west=i===21,east=i===22;
      rect(0,0,512,256,'#ced4c5');rect(9,9,494,238,'#123b46');
      rect(16,16,480,54,'#235668');
      label('SALTWIND     /     STRAIT',35,52,27,'#e0ece5');
      rect(21,84,106,131,west?'#439394':east?'#c86c3b':'#dcb057');
      label(west?'A':east?'G':'D',35,189,109,'#ffffff');
      label(west?'WINDWORKS':east?'REFINERY':'VIADUCT',148,151,46,'#ffffff',331);
      label(west?'WEST BANK':east?'EAST BANK':'CENTRAL LINK',150,194,28,'#b8d7cf');
      rect(22,227,467,5,'#dca644');
    }else{
      const paint=['#227782','#a13c2a','#db8626','#41536a','#537461','#9a5b38','#2e504e','#4f6173'][zone];
      rect(0,0,512,256,paint);
      for(let j=11;j<504;j+=21){
        rect(j,15,12,224,'#19263359');rect(j,14,2,226,'#ffead553');
        rect(j+10,16,3,221,'#151f2d4d');
      }
      for(const y of [6,237]){rect(2,y,508,10,'#1929349c');rect(2,y,508,2,'#ffe9ceaf');}
      rect(43,54,204,68,'#1826313b');
      label('S W',56,105,54,'#f3ebcf');
      label('FREIGHT',166,99,14,'#faf5e7');
      label('SWCU  21'+(i*59),326,57,16,'#f5edd5');
      stripes(327,70,120,11);rect(349,131,65,41,'#efd697');label('24',364,160,24,'#15212d');
      for(const x of [9,488]){rect(x,10,14,234,'#15273869');rect(x+2,12,3,234,'#f7e4b25c');}
    }
    for(let j=0;j<125;j++){
      const x=rand()*512;
      rect(x,rand()<.46?38:185,1+rand()*4,4+rand()**2*48,'#312a230c');
    }
    shade(0,184,512,72,'#202a3200','#1a263298');
    c.restore();
  }
  const im=c.getImageData(0,0,image.width,image.height),v=im.data;
  for(let i=0;i<v.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=(seed>>>28)-7;
    v[i]+=n;v[i+1]+=n;v[i+2]+=n;
  }
  c.putImageData(im,0,0);
  return image;
}

export function coastFace(m,i,w,h,z,light){
  const u=(i%4*512+5)/COAST_W,v=((i>>2)*256+5)/COAST_H;
  const R=u+502/COAST_W,B=v+246/COAST_H;
  const a=m.pos(-w/2,-.03,z),b=m.pos(w/2,-.03,z),c=m.pos(w/2,h,z),d=m.pos(-w/2,h,z);
  m.prints??=[];
  m.prints.push({first:m.xyz.length/3,u,v,R,B});
  m.quad(a,b,c,d,0xffffff,light);
}

export function coastHall(m,b,fine,paint){
  const {x,y,z,w,h,d}=b,site=b.area<0?7:b.area;
  const steel=0x354652,trim=0xd9d7c3;
  const metal=[0x26736b,0x355e79,0x984731,0x3e6d7a,0x496360,0x306073,0x995437,0x56636c][site];
  const dock=site===2||site===5||site===6;
  m.box(0,-1.44,0,w,3.07,d,0x505b60);
  for(let j=0;j<4;j++){
    const W=j%2?d:w,Z=(j%2?w:d)/2;
    m.setOrigin(x,y,z,j*Math.PI*.5);
    coastFace(m,site+(j%2?8:0),W,h,Z+.012,[1,.92,.74,.8][j]);
    if(!fine)continue;
    // Thin folded edges, roller-door hoods, recessed awnings and drains.
    const quad=(x0,x1,y0,y1,v,c)=>{
      m.quad(m.pos(x0,y0,v),m.pos(x1,y0,v),m.pos(x1,y1,v),m.pos(x0,y1,v),c);
    };
    const roof=(u,v,from,to,H,tone)=>{
      m.quad(m.pos(u,H,from),m.pos(v,H,from),m.pos(v,H,to),m.pos(u,H,to),tone);
    };
    const side=W*.47;
    for(const s of [-1,1]){
      m.beam([s*side,.12,Z+.105],[s*side,h-.14,Z+.105],.075,s>0?steel:0x788280);
      m.box(s*side,.39,Z+.04,.28,.78,.26,0x485660);
    }
    if(j%2){
      const y=h*.746;
      roof(-W*.47,W*.47,Z,Z+.54,y,metal);
      quad(-W*.47,W*.47,y-.1,y,Z+.54,0x253442);
      roof(-W*.45,W*.45,Z,Z+.22,h*.435,trim);
      for(let k=-1;k<=1;k++)m.beam([W*k*.32,y-.26,Z],[W*k*.32,y,Z+.52],.041,steel);
      if(site===4||site===6){
        m.beam([-side,.86,Z+.31],[side,.86,Z+.31],.131,0xcca456);
        m.beam([-side,1.18,Z+.31],[side,1.18,Z+.31],.098,0x8d9fa2);
      }
    }else{
      const Y=h*.704;
      const length=dock?1.57:1.11;
      roof(-W*.28,W*.28,Z,Z+length,Y,steel);
      quad(-W*.28,W*.28,Y-.14,Y,Z+length,metal);
      quad(-W*.249,W*.249,Y-.099,Y-.049,Z+length+.006,trim);
      for(const k of [-1,1]){
        m.beam([W*k*.234,Y-.61,Z+.08],[W*k*.234,Y-.05,Z+length],.054,steel);
        m.box(W*k*.201,Y+.1,Z+.09,.59,.15,.17,0xffdf94);
      }
      if(!dock){
        m.box(W*.36,h*.54,Z+.18,W*.18,.14,.61,metal,true);
        m.box(W*.361,h*.51,Z+.09,.65,.12,.27,0xfff4dc);
      }
    }
  }
  m.setOrigin(x,y,z);
  m.box(0,h+.04,0,w+.41,.29,d+.41,steel,true);
  m.box(0,h+.24,0,w+.28,.16,d+.28,metal);
  m.box(0,h+.34,0,w-.52,.08,d-.52,0x848b87);
  if(!fine)return;
  if(dock&&!b.landmark){
    const r=Math.min(h*.24,1.36);
    for(const s of [-1,1]){
      const v=d*.512*s;
      m.quad(m.pos(-w*.516,h+.31,v),m.pos(w*.516,h+.31,v),m.pos(w*.516,h+.31+r,0),m.pos(-w*.516,h+.31+r,0),s===1?0x8e9c9f:0x586778);
      for(const dir of [-1,1]){
        m.tri(m.pos(w*.516*dir,h+.31,v),m.pos(w*.516*dir,h+.31,0),m.pos(w*.516*dir,h+.31+r,0),metal);
      }
      for(let n=-3;n<=3;n++)m.beam([w*n*.14,h+.31,v],[w*n*.14,h+.31+r,0],.044,steel);
    }
  }else if(!b.landmark){
    const X=-w*.19,Z=d*.18;
    m.box(X,h+.91,Z,3.1,1.12,2.36,0xa9b3af);
    m.box(X,h+1.51,Z,3.24,.16,2.51,steel);
    for(const s of [-1,1]){
      m.cone(X+s*.74,h+1.59,Z,.62,.61,.12,0x49555a,9);
      m.box(X,h+.9,Z+s*1.19,2.55,.65,.096,0x43535a);
    }
    m.beam([X,h+.53,Z],[w*.44,h+.53,Z],.124,0xdbdbca);
    if(site===0&&b.paint%2===0){
      for(let i=-1;i<2;i++)m.box(w*.19,h+.56,i*2.21,w*.32,.15,2.02,0x314753);
    }
  }
}

// Tileable octave noise. Integer lattice sizes let the panorama close at the
// seam and keep the ground material continuous across streaming boundaries.
export function coastNoise(w,h,seed,step=128,weight=1,decay=.55){
  const data=new Float32Array(w*h);
  for(let cell=step;cell>=1;cell>>=1){
    const n=w/cell,m=h/cell,grid=new Float32Array(n*m);
    for(let i=0;i<grid.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      grid[i]=(seed/4294967296-.5)*weight;
    }
    const ease=new Float32Array(cell);
    for(let i=0;i<cell;i++){const t=i/cell;ease[i]=t*t*(3-2*t);}
    for(let y=0;y<h;y++){
      const r=(y/cell|0)*n,next=r+n<grid.length?r+n:0,fy=ease[y&(cell-1)];
      let a=grid[r]*(1-fy)+grid[next]*fy,o=y*w;
      for(let k=0;k<n;k++){
        const j=k+1===n?0:k+1,b=grid[r+j]*(1-fy)+grid[next+j]*fy;
        for(let i=0;i<cell;i++)data[o++]+=a+(b-a)*ease[i];
        a=b;
      }
    }
    weight*=decay;
  }
  return data;
}

export function coastField(make){
  const w=1024,h=768,layer=make(w,h),g=layer.getContext('2d');
  const img=g.createImageData(w,h),data=img.data,base=coastNoise(w,h,19703,64,1,.64);
  for(let i=0,k=0;i<base.length;i++,k+=4){
    const n=base[i],green=Math.max(0,Math.min(1,n*1.9+.48));
    data[k]=164-green*76+24*n;data[k+1]=154-green*38+17*n;data[k+2]=97-green*27+15*n;data[k+3]=255;
  }
  g.putImageData(img,0,0);return layer;
}

export function coastSky(make){
  const w=4096,h=896,canvas=make(w,h),ctx=canvas.getContext('2d');
  const clamp=v=>Math.max(0,Math.min(1,v));
  const far=ctx.createLinearGradient(0,0,0,h*.8);
  for(const [at,c] of [[0,'#214b72'],[.31,'#3f79a5'],[.66,'#7faec6'],[.86,'#c4d6db'],[1,'#f4dec1']])far.addColorStop(at,c);
  ctx.fillStyle=far;ctx.fillRect(0,0,w,h);
  const field=coastNoise(2048,512,64128,128,1,.62),light=make(2048,384),g=light.getContext('2d');
  const cloud=g.createImageData(2048,384),d=cloud.data;
  for(let y=0,o=0;y<384;y++)for(let x=0;x<2048;x++,o+=4){
    const i=x+2048*y;
    const cover=clamp((field[i]-.012+.066*Math.sin(y*.062))*3.1);
    const rim=clamp(.54+2.7*(field[i]-field[((x+9)&2047)+(y+14)*2048]));
    const warm=clamp(1-Math.abs(x-214)/445)*clamp(y/250);
    const value=162+60*rim+23*cover;
    d[o]=value+12*warm;d[o+1]=value+6;d[o+2]=value+14-warm*24;
    d[o+3]=cover*clamp((384-y)*.018)*clamp(y*.012)*212;
  }
  g.putImageData(cloud,0,0);ctx.drawImage(light,0,28,w,657);
  for(const x of [430,w+430]){
    const glow=ctx.createRadialGradient(x,457,0,x,457,653);
    glow.addColorStop(0,'#ffffec');glow.addColorStop(.023,'#ffffed');
    glow.addColorStop(.03,'#fffbdde8');glow.addColorStop(.1,'#ffebc681');
    glow.addColorStop(.46,'#ffdda835');glow.addColorStop(1,'#ffdeba00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  }
  const cliffs=ctx.createImageData(w,388),pixels=cliffs.data;
  const noise=coastNoise(w,256,4457,128,1,.58);
  for(let j=0;j<4;j++){
    const line=new Float32Array(w),src=j*50*w;
    for(let x=0;x<w;x++){
      const t=x*Math.PI*2/w;
      line[x]=109+42*j+37*Math.sin(5*t+j*7)+12*Math.sin(19*t-j*5)+
        76*noise[src+x]+5*Math.abs(Math.sin(67*t+.3*j))+4*noise[src+((x*8)&4095)];
    }
    const base=[[155,175,187],[121,149,168],[90,122,141],[61,96,114]][j];
    for(let x=0;x<w;x++){
      const y0=Math.max(0,line[x]|0);
      for(let y=y0;y<388;y++){
        const at=(x+y*w)*4,k=y-y0;
        const q=(x+(k*.46|0))&4095,sl=(line[(q+5)&4095]-line[(q-4)&4095])*.101;
        const grain=noise[(q+41*j)&4095 | (((y+j*31)&255)<<12)];
        const edge=clamp(.45+sl*.66+grain);
        const snow=j<2?clamp((110+j*22-y+grain*38)*.077)*clamp(.26+edge-.017*k):0;
        const tint=(edge-.5)*20+28*snow+20*grain+Math.min(38,k*.39);
        const mist=clamp(.14+.53*clamp((y-96)/132)+grain*.09);
        pixels[at]=(base[0]+tint+18*snow)*(1-mist)+198*mist;
        pixels[at+1]=(base[1]+tint+11*snow)*(1-mist)+213*mist;
        pixels[at+2]=(base[2]+tint*.96)*(1-mist)+222*mist;pixels[at+3]=255;
      }
    }
  }
  const ranges=make(w,388);ranges.getContext('2d').putImageData(cliffs,0,0);
  ctx.drawImage(ranges,0,h-388);
  // Make the panorama immutable before the first pan. Canvas recorders can
  // otherwise replay both sky layers and the radial glows on every scroll.
  ctx.putImageData(ctx.getImageData(0,0,w,h),0,0);
  return canvas;
}
// Lane paint hugs each 10 m terrain cell and its diagonal. Emitting it
// independently keeps small lettering and edge lines crisp at road level.
export function coastLanes(map,tiles,Mesh){
  for(const r of map.roads){
    const len=1/Math.sqrt(r.k),dx=r.dx/len,dz=r.dz/len;
    const mark=(offset,half,paint,dashed)=>{
      const x=r.x+dz*offset,z=r.z-dx*offset;
      const point=(at,s)=>{
        const u=x+at*dx+dz*s,v=z+at*dz-dx*s;
        return [u,map.height(u,v)+.034,v];
      };
      const times=[0,len];
      for(const [a,b] of [[x,dx],[z,dz],[x+z,dx+dz]]){
        if(Math.abs(b)<.000001)continue;
        for(let i=Math.floor(Math.min(a,a+len*b)/10)+1;i*10<Math.max(a,a+len*b);i++){
          const t=(i*10-a)/b;
          if(t>0&&t<len)times.push(t);
        }
      }
      if(dashed)for(let i=0;i<len;i+=9)times.push(i,Math.min(len,i+4));
      times.sort((a,b)=>a-b);
      for(let i=1;i<times.length;i++){
        const from=times[i-1],to=times[i],mid=(from+to)*.5;
        if(to-from<.005||dashed&&mid%9>4)continue;
        const u=x+mid*dx,v=z+mid*dz;
        if(r.width<19&&(mid<10||len-mid<10||Math.abs(v)<10))continue;
        const tile=tiles[Math.min(15,Math.max(0,Math.floor((u+800)*.01)))+16*Math.min(11,Math.max(0,Math.floor((v+600)*.01)))];
        const mesh=tile.paint??=new Mesh();
        mesh.quad(point(from,-half),point(from,half),point(to,half),point(to,-half),paint);
      }
    };
    mark(0,.106,0xf1c982,true);
    for(const s of [-1,1])mark(s*(r.width/2-.8),.085,0xdedfd4,false);
  }
  for(const tile of tiles)if(tile.paint)tile.paint=tile.paint.pack();
}

export function coastPine(m,x,z,h,r,tone){
  const angle=x*.821+z*1.27;
  m.cone(0,-.7,0,.245,.12,h*.56,0x584532,5,false);
  for(let j=0;j<4;j++){
    const y=h*(.16+j*.176),width=r*(1.06-j*.174);
    const high=m.pos(.09*j,y+h*(.398-j*.033),-.04*j);
    const color=(tone>.56?[0x204238,0x305442,0x3f6244,0x55724b]:[0x193835,0x234b40,0x315c4d,0x41705b])[j];
    let start;
    for(let k=0;k<=10;k++){
      const i=k%10,a=i*Math.PI*.2+angle+j*2.1;
      const size=width*(.88+.156*Math.cos(3*a)+(i%2?-.21:.135));
      const point=m.pos(size*Math.cos(a),y+h*(i%2?.069:-.037)+.187*Math.sin(x+i*4),size*Math.sin(a));
      if(k)m.tri(start,point,high,color,.94+.26*Math.cos(a-1.21)+(k%2?-.11:0));
      start=point;
    }
  }
}

export function coastRock(m,b){
  const {w,d,h,x,z}=b,phase=x+z;
  const ring=(i,r,y)=>{
    const a=i*Math.PI*.25,scale=r*(.932+.086*Math.sin(a*3+phase));
    return m.pos(w*(Math.cos(a)*scale+.053*y),h*(y+.066*Math.cos(a*2+phase)),d*(Math.sin(a)*scale-.06*y));
  };
  let A=ring(0,.56,-.52),B=ring(0,.498,.61),C=ring(0,.305,.925);
  const top=m.pos(w*.135,h,d*.057);
  for(let j=1;j<=8;j++){
    const a=ring(j,.56,-.52),q=ring(j,.498,.61),p=ring(j,.305,.925);
    const k=.77+.26*Math.sin(j*.785);
    m.quad(A,B,q,a,0x636660,k);
    m.tri(B,C,p,0x828477,k);m.tri(B,p,q,0x73756b,k);
    m.tri(C,p,top,0x969184,k*.63+.38);
    A=a;B=q;C=p;
  }
}

// Channels store aggregate, smooth relief and independent periodic wavelets.
// One mipmapped sample serves both the hardscape and the structural material.
export function coastMaterial(T){
  const n=256,bytes=new Uint8ClampedArray(n*n*4);
  const rough=coastNoise(n,n,8174,16,1,.775),swell=coastNoise(n,n,1281,64,1,.562);
  for(let i=0;i<n*n;i++){
    const j=i*4;
    bytes[j]=128+124*rough[i]+68*rough[(i*773)&65535];
    bytes[j+1]=128+169*swell[i];
    bytes[j+2]=128+156*(rough[(i+1)&65535]-rough[i])+72*rough[i];
    bytes[j+3]=255;
  }
  const tex=new T.DataTexture(new Uint8Array(bytes.buffer),n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=tex.needsUpdate=true;
  return tex;
}
