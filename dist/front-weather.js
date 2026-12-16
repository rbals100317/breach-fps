// Local light samples and weather are render-only. There is no change to
// the clock, visibility rules or the deterministic random stream.
export class FrontLights{
  constructor(T){
    this.slots=Array.from({length:4},()=>new T.Vector4());
    this.rank=new Float64Array(4);
  }
  update(game,cam,quality,scale=1,dim=false){
    const slots=this.slots,rank=this.rank;
    const limit=quality==='low'||scale<.8?1:quality==='ultra'?4:3;
    const t=game.animationTime??game.time,co=Math.cos(cam.yaw),si=Math.sin(cam.yaw);
    for(let i=0;i<4;i++){slots[i].set(0,0,0,0);rank[i]=0;}
    const consider=(q,y,power)=>{
      const dx=q.x-cam.x,dz=q.z-cam.z,d2=dx*dx+dz*dz;
      if(d2>260*260||dx*co+dz*si<-15||!Number.isFinite(q.x+y+q.z+power))return;
      const score=Math.abs(power)/(1+d2*.004);
      if(score<.0015)return;
      let index=0;
      for(let i=1;i<limit;i++)if(rank[i]<rank[index])index=i;
      if(score<=rank[index])return;
      rank[index]=score;slots[index].set(q.x,y,q.z,power*(dim?.52:1));
    };
    for(const f of game.fx){
      const age=t-f.start;
      if(age<0)continue;
      if(f.type==='wreck'&&age<3.6)consider(f,f.y+1.45,(1-age/3.6)*(.66+.095*Math.sin(31*age+f.x)));
      else if(f.type==='burst'&&age<.81)consider(f,f.y+1.9,(f.large?1.49:1.11)*(1-age/.81)**2);
      else if(f.type==='ion'&&age<.51)consider(f,f.y+1.33,-.92*(1-age/.51)**2);
    }
    for(const b of game.bolts)consider(b,b.y,-.384);
    for(const b of game.shells)consider(b,b.y,.206);
    for(const c of game.cars)if(c.hp>0&&c.type==='vector'&&t>=c.flash&&t-c.flash<.19)consider(c,c.y+2.98,.66*(1-(t-c.flash)/.19));
    return slots;
  }
}

const weatherFract=x=>x-Math.floor(x);
const fieldFlakes=Array.from({length:620},(_,i)=>[
  weatherFract((i+2)*.754877666),weatherFract((i+1)*.569840291),weatherFract((i+3)*.328921781),
  weatherFract((i+4)*.1381349)
]);
// A camera-relative, wrapping volume avoids the 'rain stuck to the screen'
// effect during movement and lets the fall direction change with the wind.
export function frontWeather(g,game,cam,view,w,h){
  if(!view.motion||cam.overview)return;
  const desert=game.map.desert,ash=game.map.trench;
  const storm=view.light==='cloud',rain=storm&&!desert;
  if(!storm&&!desert&&!ash)return;
  const low=view.quality==='low'||view.scale<.81;
  const n=rain?low?236:590:storm?low?156:455:low?57:155;
  const t=game.animationTime??game.time,rainSpeed=rain?13:desert?.54:.72;
  const wind=rain?2.1:desert?(storm?7.1:1.95):.669;
  const co=Math.cos(cam.yaw),si=Math.sin(cam.yaw),C=Math.cos(cam.pitch),S=Math.sin(cam.pitch);
  const focal=h/(2*Math.tan(cam.fov*.5)),k=rain?.021:desert?.039:.016;
  g.save();
  for(let j=0;j<2;j++){
    g.strokeStyle=rain?'#cbe6f2':desert?'#ffd8a1':j?'#d9cdb3':'#554c45';
    g.lineWidth=Math.max(.83,h*.0012)*(j?1.12:.7);
    g.globalAlpha=(j?.52:.26)*(rain?.68:storm?.51:.67)*Math.min(1,view.motion);
    g.beginPath();
    for(let i=j;i<n;i+=2){
      const [a,b,c,d]=fieldFlakes[i];
      const u=wind*(.68+d*.55),v=rainSpeed*(.8+a*.33);
      const x=40*weatherFract(a+(t*u-cam.x)/40)-20;
      const y=18*weatherFract(b-(v*t+cam.y)/18)-9;
      const z=40*weatherFract(c+(.42*t-cam.z)/40)-20;
      const ahead=co*x+si*z,side=z*co-x*si,depth=ahead*C+y*S;
      if(depth<2||depth>20||cam.y+y<game.player.y-.23)continue;
      const px=w*.5+side*focal/depth,py=h*.5+(ahead*S-y*C)*focal/depth;
      if(px<0||px>w||py<0||py>h||py>h*.66&&game.player.car)continue;
      const r=Math.min(35,focal/depth*k);
      g.moveTo(px,py);
      g.lineTo(px+(.42*co-u*si)*r,py+(v*C+S*(u*co+.42*si))*r);
    }
    g.stroke();
  }
  g.restore();
}

export function frontPlumes(make,project){
  let cloud,ink;
  return (g,game,cam,view,w,h)=>{
    if(!view.motion||cam.overview||view.quality==='low'||view.scale<.79)return;
    const tint=game.map.desert?'211,170,115':game.map.trench?'140,120,97':'172,163,134';
    if(!cloud||ink!==tint){
      ink=tint;cloud=make(96,96);
      const ctx=cloud.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,47);
      grad.addColorStop(0,'rgba('+tint+',.67)');grad.addColorStop(.47,'rgba('+tint+',.28)');
      grad.addColorStop(1,'rgba('+tint+',0)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
    }
    g.save();let budget=12;
    const anchor={x:0,y:0,z:0};
    for(const c of game.cars){
      const vel=Math.abs(c.speed);
      if(!c.hp||c.fixed||vel<4||c===game.player.car||Math.abs(c.x-cam.x)>131||Math.abs(c.z-cam.z)>131)continue;
      const pt=project(cam,w,h,c,.61);
      if(!pt||pt.d>145||pt.d<5||pt.x<0||pt.x>w||pt.y<0||pt.y>h||
        !game.map.clear(cam.x,cam.y,cam.z,c.x,c.y+1.4,c.z))continue;
      const ox=Math.cos(c.yaw),oz=Math.sin(c.yaw),dir=Math.sign(c.speed);
      for(let i=0;i<4;i++){
        const k=weatherFract((game.animationTime??game.time)*.953+i*.25+c.id*.397),dist=(2.25+Math.min(12,vel*.55)*k)*dir;
        const side=i%2?1.12:-1.12;
        anchor.x=c.x-ox*dist+oz*side+.59*k;
        anchor.z=c.z-oz*dist-ox*side;
        anchor.y=game.map.height(anchor.x,anchor.z)+.277+k*1.6;
        const pixel=project(cam,w,h,anchor);
        if(!pixel||!game.map.clear(cam.x,cam.y,cam.z,anchor.x,anchor.y,anchor.z))continue;
        const r=Math.min(h*.17,pixel.f*(1.66+k*2.81));
        g.globalAlpha=Math.min(.81,vel*.038)*(1-k)*(game.map.desert?1:.74);
        g.drawImage(cloud,pixel.x-r*1.44,pixel.y-r,2.88*r,r*1.96);
      }
      if(!--budget)break;
    }
    g.restore();
  };
}

// Track history is tied to the match, not to the render interpolation wrapper.
// Re-sample four terrain corners when the terrain revision changes, and omit
// marks on steep crater rims. Suppress discontinuities after respawn.
export class FrontTreads{
  constructor(limit=224){
    this.pieces=Array.from({length:limit},()=>({at:-100,corners:Array.from({length:8},()=>[0,0,0])}));
    this.head=0;this.origins=[];
    this.faded=Array.from({length:8},()=>[0,0,0]);
  }
  draw(m,g,cam,low=false){
    const {map,time}=g;
    const hidden=low||cam.overview;
    if(this.match!==g.stats||time<this.time||hidden&&!this.hidden){
      this.match=g.stats;this.origins.length=0;this.head=0;
      for(const q of this.pieces)q.at=-100;
    }
    this.time=time;this.hidden=!!hidden;
    if(hidden)return;
    const t=g.animationTime??time;
    for(const c of g.cars){
      if(c.fixed||!c.driver||c.hp<=0||Math.abs(c.speed)<2.7||
        (c.x-cam.x)**2+(c.z-cam.z)**2>94**2){
        this.origins[c.id]=null;continue;
      }
      const wide=c.type==='vector',w=wide?1.46:c.r*.553;
      const x=c.x-Math.cos(c.yaw)*c.r*.841,z=c.z-Math.sin(c.yaw)*c.r*.841;
      const u=-Math.sin(c.yaw),v=Math.cos(c.yaw);
      const p=this.origins[c.id]??={at:-100};
      const dir=Math.sign(c.speed);
      if(p.driver!==c.driver||p.dir!==dir||t<p.at||p.u*u+p.v*v<.72)p.at=-100;
      const dist=(p.x-x)**2+(p.z-z)**2;
      if(dist<1.07&&t-p.at<.46)continue;
      if(dist>=.185&&dist<21.16&&t-p.at<.48&&Math.abs(c.odometer-p.o)<5){
        const piece=this.pieces[this.head];this.head=(this.head+1)%this.pieces.length;
        piece.x=x;piece.z=z;piece.at=t;piece.revision=-1;
        piece.dark=wide;piece.road=map.roadDistance(x,z)<0;
        const r=wide?.235:.117;
        for(let j=0;j<8;j++){
          const side=j<4?1:-1,band=j%4===0||j%4===3?w-r:w+r;
          const point=piece.corners[j];
          point[0]=(j%4<2?p.x:x)+side*band*(j%4<2?p.u:u);
          point[2]=(j%4<2?p.z:z)+side*band*(j%4<2?p.v:v);
        }
      }
      p.driver=c.driver;p.dir=dir;p.at=t;p.u=u;p.v=v;p.x=x;p.z=z;p.o=c.odometer;
    }
    for(const q of this.pieces){
      const age=t-q.at;
      if(age<0||age>=6.8||(q.x-cam.x)**2+(q.z-cam.z)**2>99**2)continue;
      const a=q.corners;
      if(q.revision!==map.revision){
        q.revision=map.revision;
        let hi=-Infinity,lo=Infinity;
        for(const p of a){
          p[1]=map.height(p[0],p[2])+.034;
          hi=Math.max(hi,p[1]);lo=Math.min(lo,p[1]);
        }
        q.show=hi-lo<.61&&!map.wet(q.x,q.z,.75);
        // Corners can straddle a new depression while the centre drops.
        for(let j=0;q.show&&j<8;j+=4){
          const x=(a[j][0]+a[j+2][0])*.5,z=(a[j][2]+a[j+2][2])*.5;
          q.show=!map.wet(x,z)&&Math.abs(map.height(x,z)+.034-(a[j][1]+a[j+2][1])*.5)<.14;
        }
      }
      if(!q.show)continue;
      const color=q.road?map.desert?0x584c43:0x434444:map.desert?0x977552:map.trench?0x584837:0x685d45;
      const value=(q.dark?.88:.98)+Math.min(1,age/6.8)*.19;
      // The shared opaque stream has no alpha. Narrow each strip around
      // its centreline in the final seconds without altering stored corners.
      const fade=Math.max(0,(age-4.8)*.5);
      const points=fade?this.faded:a;
      if(fade){
        const f=fade*fade*(3-2*fade)*.5;
        for(let j=0;j<8;j++)for(let k=0;k<3;k++)
          points[j][k]=a[j][k]+(a[j^1][k]-a[j][k])*f;
      }
      m.quad(points[0],points[1],points[2],points[3],color,value);
      m.quad(points[4],points[5],points[6],points[7],color,value);
    }
  }
}
