import {saltRandom,SALT} from './saltwind.js';
import {coastNoise} from './front-coast.js';

// The asphalt, concrete and tree contact shadows are painted once. The scene
// shader and the software sampler then layer close-range aggregate over them.
export function saltYards(g){
  const rand=saltRandom(81105);
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  for(const p of [...SALT.zones,...SALT.bases]){
    g.save();g.translate(p.x,p.z);
    const pad=g.createRadialGradient(0,0,24,0,0,69);
    for(const [a,c] of [[0,'#766e5d'],[.69,'#938371'],[1,'#a8895c00']])pad.addColorStop(a,c);
    rect(-70,-70,140,140,pad);
    const dock=p.id===2||p.id===5;
    for(let i=-6;i<=5;i++)for(let j=-6;j<=5;j++){
      const x=i*8,z=j*8;
      if(Math.abs(i)+Math.abs(j)>10||Math.abs(p.x+x)<50&&Math.abs(p.z+z)>39)continue;
      rect(x,z,8,8,'#524f4c');
      const v=Math.floor(131+rand()*25),t=dock?v-4:v+8;
      rect(x+.13,z+.15,7.82,7.83,'rgb('+t+','+v+','+(v-(dock?0:12))+')');
      rect(x+.15,z+.15,7.73,.19,'#e6e5d980');
      if(rand()<.26)rect(x+.34,z+1.1,3+rand()*4,2+rand()*4,'#2734371a');
    }
    for(const s of [-1,1]){
      for(let j=-3;j<=3;j++){
        rect(14*j-2,38*s,4,.23,'#e3bd79');
        rect(14*j-2,38*s,.26,3*s,'#ebdebd');
        rect(14*j+2,38*s,.26,3*s,'#ebdebd');
      }
      for(let i=0;i<18;i++){
        const x=(rand()-.5)*90,z=s*(17+rand()*28);
        g.fillStyle='#252e321a';g.beginPath();g.ellipse(x,z,1.8+rand()*3,rand()*2,rand()*6,0,7);g.fill();
      }
    }
    g.restore();
  }
}
export function saltAsphalt(g,map){
  const rand=saltRandom(28371);
  function strip(x,z,w,h,c){g.fillStyle=c;g.fillRect(x,z,w,h);}
  for(const r of map.roads){
    g.save();g.translate(r.x,r.z);g.rotate(Math.atan2(r.dz,r.dx));
    const a=r.width*.5,l=1/Math.sqrt(r.k);
    const base=g.createLinearGradient(0,-a,0,a);
    for(const [t,col] of [[0,'#66655e'],[.065,'#494a48'],[.27,'#4e5354'],[.502,'#565959'],[.736,'#4c5255'],[.942,'#494e4e'],[1,'#747064']])base.addColorStop(t,col);
    strip(0,-a,l,2*a,base);
    for(let x=0;x<l;x+=9+rand()*16){
      const w=3+rand()*6,v=(rand()-.5)*a*.83;
      strip(x,v-w*.5,2.4+rand()*11,w,rand()<.5?'#d3c6ad10':'#1f293122');
      strip(x,v-w*.5,.21,w,'#22252559');
      if(rand()<.46){
        let z=rand()*a-a*.5;
        g.strokeStyle='#141c216b';g.lineWidth=.15;g.beginPath();g.moveTo(x,z);
        for(let k=1;k<13;k++){z+=(rand()-.5)*1.19;g.lineTo(x+.412*k,z);}
        g.stroke();
      }
    }
    for(const s of [-1,1]){
      const z=s*(a-.37);
      strip(0,z,l,.42,'#e4ded234');
      for(const lane of [.28,.55]){
        strip(0,s*a*lane-.51,l,1.03,'#080f2017');
        strip(0,s*a*lane-.19,l,.32,'#090e1416');
      }
      for(let x=1;x<l-6;x+=5+rand()*11){
        strip(x,z-s*.6,3+rand()*7,.29,'#222d3066');
        strip(x,z-s*.8,2+rand()*4,.29,'#c3b8943d');
        if(rand()<.44){
          strip(x,z+s*.976,1.72,.533,'#393d3c');
          for(let i=0;i<5;i++)strip(x+i*.328,z+s*.976,.14,.533,'#889088');
        }
      }
      for(let x=0;x<l;x+=1.42+rand()*4.83){
        const y=z+s*(1+rand()*1.91);
        strip(x,y,rand()*4.58,.237+rand()*1.07,rand()<.65?'#7a67453b':'#f3dda847');
      }
      // Shallow turns and shadows left on the centre lanes.
      for(let x=22;x<l-10;x+=38+rand()*74){
        const t=rand()*3;
        g.lineWidth=.29;g.strokeStyle='#1d22244a';g.beginPath();
        for(const side of [-1,1]){
          const u=a*s*.412+side*.88;
          g.moveTo(x-13,u);g.quadraticCurveTo(x-3,u,x+1,u+s*t);
        }
        g.stroke();
        if(x<l-27){
          const u=a*s*.57;
          strip(x,u,4.5,.67,'#d6d1bfae');
          g.beginPath();g.moveTo(x+(s>0?7:-2.5),u+.34);g.lineTo(x+(s>0?4:0),u-.85);g.lineTo(x+(s>0?4:0),u+1.5);g.fill();
        }
      }
    }
    g.restore();
  }
}
export function saltSea(g){
  const rnd=saltRandom(5294);
  const grad=g.createLinearGradient(-50,0,50,0);
  for(const [k,col] of [[0,'#639f98'],[.09,'#256d73'],[.3,'#204b64'],[.56,'#1d4d64'],[.89,'#25717c'],[1,'#76aba2']])grad.addColorStop(k,col);
  g.fillStyle=grad;g.fillRect(-50,-600,100,1200);
  const water=coastNoise(256,512,39960,32,1,.634);
  for(let i=0;i<4800;i++){
    const x=rnd()*98-49,z=rnd()*1200-600;
    const n=water[((2*x+112)|0)+((Math.floor(z*1.33)&511)<<8)];
    g.fillStyle=n>.34?'#d5e8de90':n>.025?'#9fcfd454':'#132b4647';
    g.fillRect(x,z,.64+rnd()*3.73,.18+rnd()*.38);
    if(i%2===0){
      const edge=(i%4?-1:1)*(49-rnd()**2*3.6);
      g.fillStyle='#e4fcdf73';g.fillRect(edge,z,.27+rnd()*.52,rnd()*3.84);
    }
  }
}
export function saltWeather(g,make){
  // Mix a seamless grain sheet in canvas space. No round trip through a
  // CPU-side 7.68 million pixel copy of the completed world is required.
  const layer=make(512,512),ctx=layer.getContext('2d');
  const im=ctx.createImageData(512,512),p=im.data;
  const small=coastNoise(512,512,14533,32,1,.79),land=coastNoise(512,512,1277,128,1,.65);
  let seed=77383;
  for(let i=0,j=0;i<small.length;i++,j+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const tone=128+small[i]*19+((seed>>>26)-31)*.235;
    p[j]=tone+small[i]*3;p[j+1]=tone;p[j+2]=tone;p[j+3]=255;
  }
  ctx.putImageData(im,0,0);
  g.save();g.resetTransform();g.globalCompositeOperation='overlay';
  g.fillStyle=g.createPattern(layer,'repeat');g.fillRect(0,0,g.canvas.width,g.canvas.height);
  for(let i=0,j=0;i<land.length;i++,j+=4){
    p[j]=p[j+1]=p[j+2]=128+land[i]*22;
  }
  ctx.putImageData(im,0,0);
  g.scale(2.625,2.875);
  g.fillStyle=g.createPattern(layer,'repeat');g.fillRect(0,0,g.canvas.width/2.625,g.canvas.height/2.875);
  g.restore();
}
// Continuous grain for the CPU fallback. 64 KB, charge it only on nearby
// terrain pixels. World coordinates stay stable while panning and in ADS.
export function saltGrain(){
  const p=coastNoise(256,256,6125,16,1,.81);
  const ink=new Int8Array(65536);
  for(let k=0;k<65536;k++)ink[k]=p[k]*13+p[(k*8657)&65535]*12;
  return ink;
}
