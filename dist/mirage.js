import {Saltwind,saltRandom} from './saltwind.js';

// MIRAGE 91 / an original desert concession. The home side is always TIDE.
// Mirror the game world for the other role, including height and road data,
// so the HUD, first-person view and command map keep one coordinate system.
export const MIRAGE={
  id:'mirage',title:'MIRAGE 91',name:'미라지 91',x:800,z:600,grid:10,trace:4,radius:41,bridges:[],
  bases:[{x:-670,z:0,name:'서부 본부',code:'HQ'},{x:670,z:0,name:'동부 본부',code:'HQ'}],
  zones:[
    [-515,0,'기갑 집결지'],[-367,-158,'북부 활주로'],[-367,158,'보급 기지'],
    [-132,0,'검문 관문'],[142,-158,'가스 터미널'],[142,158,'구시가지'],[423,0,'송유 관제소']
  ].map(([x,z,name],id)=>({id,x,z,name,hint:['고속도로와 연결된 대규모 집결지','관제탑과 모래 언덕 사이의 활주로','정비고와 컨테이너가 있는 남쪽 기지','고정 포대가 있는 첫 번째 방어선','저장 탱크 사이를 지나는 북쪽 도로','야자수와 낮은 건물이 늘어선 시가지','관제탑이 내려다보는 마지막 거점'][id],code:'ABCDEFG'[id]}))
};

export class Mirage extends Saltwind{
  constructor(defend=false){
    const dir=defend?-1:1;
    super({...MIRAGE,zones:MIRAGE.zones.map(z=>({...z,x:z.x*dir}))});
    this.desert=true;this.attack=+defend;this.dir=dir;
    this.starts=defend?[3,4,5]:[0,1,2];
    const rand=saltRandom(910713),{zones,bases}=this.rules;
    const road=(x,z,u,v,width=16)=>{
      x*=dir;u*=dir;
      const dx=u-x,dz=v-z;
      this.roads.push({x,z,u,v,width,dx,dz,k:1/(dx*dx+dz*dz)});
    };
    // The divided highway, parallel cross streets, airport and the old city.
    road(-800,0,800,0,27);
    road(-719,-224,-217,-224,39);
    road(-409,-224,-409,-153,12);road(-305,-224,-305,-153,12);
    for(const s of [-1,1]){
      const end=158*s;
      road(-635,0,-367,end);road(-515,0,-367,end,21);
      road(-367,end,-132,0,20);road(-132,0,142,end,22);
      road(-489,end,502,end);road(142,end,423,0,22);
      road(502,end,650,0);road(-132,0,-132,s*312);road(423,0,423,s*316);
      road(-132,s*312,423,s*316,12);road(142,s*316,142,0,19);
      road(-367,end,-132,s*312,12);
    }
    // The road cut and staging pads share height samples with the ground.
    // Dunes outside the objective corridors rise in several overlapping ridges.
    this.heights=new Float32Array(161*121);
    const reserve=[...zones,...bases];
    const ease=x=>{const a=Math.max(0,Math.min(1,x));return a*a*(3-2*a);};
    for(let i=0;i<=160;i++)for(let j=0;j<=120;j++){
      const X=-800+10*i,x=dir*X,z=-600+10*j;
      const d=reserve.reduce((r,p)=>Math.min(r,Math.hypot(p.x-X,p.z-z)),Infinity);
      const e=this.roadDistance(X,z),fade=ease((d-43)/39)*ease((e-3)/35);
      const fold=.5+.5*Math.cos(.048*x+.028*z+1.78*Math.sin(z*.023));
      const waves=Math.sin(x*.013+z*.008)+Math.cos(.021*z-.014*x);
      const hill=4+2.25*Math.sin(x*.013)+2.1*Math.cos(z*.014);
      const ridge=(4.6+12*ease((Math.abs(z)-185)/222))*fold*fold+2.3*waves;
      this.heights[j*161+i]=hill+fade*ridge;
    }
    const place=(x,z,w,d,h,type,area,style='',force=false)=>{
      x*=dir;
      if(Math.abs(x)+w/2>786||Math.abs(z)+d/2>588)return;
      const r=Math.hypot(w,d)/2;
      if(!force&&(this.roadDistance(x,z)<r+2||reserve.some(p=>Math.hypot(p.x-x,p.z-z)<r+51)))return;
      if(this.near(x,z).some(p=>Math.abs(p.x-x)<(w+p.w)/2+1.6&&Math.abs(p.z-z)<(d+p.d)/2+1.6))return;
      const b={x,z,w,d,h,type,area,style,y:this.height(x,z),index:this.blocks.length,paint:Math.floor(rand()*5)};
      this.blocks.push(b);
      for(let j=this.col(z-36-d/2,600);j<=this.col(z+36+d/2,600);j++)
        for(let i=this.col(x-36-w/2,800);i<=this.col(x+36+w/2,800);i++)
          if(i>=0&&i<52&&j>=0&&j<40)this.cells[i+52*j].push(b);
      return b;
    };
    // Wide gaps around each landmark match the navigable collision volumes.
    for(const [id,x,z,w,d,h,type,style] of [
      [0,-505,-65,29,19,8,'hall','hangar'],[1,-359,-190,10,10,23,'silo','tower'],
      [2,-339,198,29,16,9,'hall','hangar'],[3,-101,49,13,16,13,'hall','gate'],
      [4,170,-205,14,14,34,'silo','flare'],[5,173,199,12,12,25,'silo','windtower'],
      [6,439,-49,22,18,17,'hall','control']
    ]){
      const b=place(x,z,w,d,h,type,id,style,true);if(b)b.landmark=true;
    }
    // Sand-coloured blast walls, berms, and concrete barriers, all represented
    // by real solids. Openings stay clear of roads and vehicle spawn pads.
    for(const i of [3,4,5,6]){
      const site=MIRAGE.zones[i];
      for(const s of [-1,1]){
        for(let j=0;j<5;j++){
          const x=site.x-56-Math.floor(j/2)*7,z=site.z+s*(23+j*16);
          if(this.roadDistance(x*dir,z)>7)place(x,z,3.7,11,1.94+(j%2)*1.29,'wall',i,'bund',true);
        }
        for(const d of [0,16,32]){
          const x=site.x+17+d,z=site.z+s*65;
          if(this.roadDistance(x*dir,z)>8)place(x,z,12,2,1.98,'wall',i,'slab',true);
        }
      }
    }
    for(const [id,p] of MIRAGE.zones.entries()){
      const n=id===5?166:78;
      for(let j=0;j<n;j++){
        const x=p.x+rand()*218-109,z=p.z+rand()*212-106,k=rand();
        if(id===5||k<.32)place(x,z,10+rand()*9,9+rand()*9,5+rand()*11,'hall',id,id===5?'old':'office');
        else if(k<.59)place(x,z,10,4.8,3.4,'cargo',id,'freight');
        else if(k<.81&&(id===4||id===6))place(x,z,13,13,10+rand()*9,'silo',id,'tank');
        else place(x,z,9+rand()*5,1.7,1.58+rand()*.79,'wall',id,'slab');
      }
    }
    for(let i=0;i<386;i++){
      const x=rand()*1530-765,z=rand()*1130-565;
      if(Math.abs(z)<290&&Math.abs(x)<514)continue;
      const k=rand(),r=5+rand()*10;
      if(k<.13)place(x,z,11,12,7,'hall',-1,'old');
      else if(k<.21)place(x,z,9,9,18,'silo',-1,'derrick');
      else place(x,z,r,r*.75,2+rand()*7,'rock',-1);
    }
    for(let j=0;j<654;j++){
      const x=dir*(rand()*1560-780),z=rand()*1130-565;
      const palm=Math.hypot(dir*x-142,z-158)<157||Math.hypot(dir*x-423,z)<103;
      if(this.roadDistance(x,z)<2.4||this.blocked(x,z,1.9)||reserve.some(p=>Math.hypot(p.x-x,p.z-z)<44))continue;
      this.trees.push({x,z,h:palm?6+rand()*7:.27+rand()*.84,palm,tone:rand()});
    }
    this.originalCells=this.cells.slice();this.modified=new Set();
    this.tileVersions=new Uint32Array(192);this.revision=0;this.buildRoutes();
  }
  wet(){return false;}
}
