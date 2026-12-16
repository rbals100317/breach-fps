import {SALT,saltRandom} from './saltwind.js';

// Two rows of 256px cut-outs below the building sheet. Drawn once with a
// seeded brush. The same alpha silhouettes work in both rendering paths.
export function saltNursery(c,autumn=false){
  const tau=2*Math.PI;
  for(let id=0;id<14;id++){
    const random=saltRandom(77953+id*143);
    const fir=id<4,bush=id>=8&&id<12,grass=id>=12;
    const palettes=[
      ['#142f30','#204737','#37664b','#668756','#9aa558'],
      ['#142c2e','#20413d','#326051','#4f816a','#93b391'],
      ['#182c2b','#264235','#40593c','#687a43','#b8b96b'],
      ['#0e2d31','#1b4242','#28544b','#407364','#8aaf8c'],
      ['#243529','#435731','#6f8639','#a6ad49','#d3cc66'],
      ['#37312a','#774734','#ad5e2f','#cf8b37','#efc765'],
      ['#182f2f','#2d4c41','#476749','#769553','#b2bc6a'],
      ['#393d2c','#615b30','#958336','#c3a446','#e6d076']
    ];
    const winter=[
      ['#292e28','#3d4931','#595f3a','#7f8146','#a5a16b'],
      ['#222b27','#354332','#4f5c3a','#777442','#9c995e'],
      ['#302d25','#4c4a31','#77683a','#958448','#b6a575'],
      ['#342d24','#625335','#8c6931','#ab8c49','#c9ab77']
    ];
    const palette=autumn?(fir?winter[id%3]:winter[2+id%2]):palettes[id%8];
    c.save();c.translate((id%8)*256,1536+(id>>3)*256);
    c.beginPath();c.rect(3,3,250,250);c.clip();
    const line=(x,y,X,Y,w,color)=>{
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
    };
    const clump=(x,y,w,h,col)=>{
      c.beginPath();
      for(let k=0;k<14;k++){
        const a=tau*k/14,q=.67+.39*random(),u=x+Math.cos(a)*w*q,v=y+Math.sin(a)*h*q;
        if(k)c.lineTo(u,v);else c.moveTo(u,v);
      }
      c.fillStyle=col;c.closePath();c.fill();
    };
    if(fir){
      const lean=12*random()-6;
      line(128,253,128+lean*.6,125,11,'#433c33');
      line(131,253,130+lean*.6,125,3,'#79684c');
      line(128+lean*.59,144,128+lean,12,4,'#4a4031');
      for(let j=0;j<36;j++){
        const t=j/36,y=187-t*174,x=128+lean*t;
        for(const s of [-1,1]){
          const l=(.67+.34*random())*(111-97*t),dy=(.27+random()*.28)*l;
          line(x,y,x+l*s,y+dy,1.4+random()*2,palette[0]);
          const base=random()>.68?1:0;
          for(let k=0;k<12;k++){
            const t=k*.085,u=x+t*l*s,v=y+t*dy-(1-t)*t*8+(random()-.5)*8;
            const r=5+(1-k/13)*l*.152;
            clump(u,v,r,r*.69,palette[base]);
            const lit=Math.min(4,base+1+(s>0?1:0)+(random()>.76?1:0));
            clump(u+1,v-r*.23,r*.85,r*.38,palette[lit]);
            line(u,v,u+s*r*.9,v+r*(.55+random()),1.5,palette[base+1]);
            if(k%2)line(u+s*2,v,u+s*r,v-r*.87,1.7,palette[lit]);
          }
        }
      }
    }else if(!grass){
      const heights=bush?[247,228,208,189,141]:[253,196,162,101,41];
      const lean=29*random()-14;
      const bark=id===4||id===7?'#aea48a':'#584b3c';
      for(let i=0;i<4;i++){
        const a=128+lean*i*.25,b=128+lean*(i+1)*.25;
        line(a,heights[i],b,heights[i+1],12-i*2,'#473c32');
        line(a+2,heights[i],b+2,heights[i+1],5-i*.9,bark);
      }
      for(let i=0;i<24;i++){
        const a=i*2.39996,r=Math.sqrt((i+1)/24);
        const x=128+83*r*Math.cos(a),y=(bush?157:92)+r*Math.sin(a)*(bush?47:55);
        line(128,heights[1]+random()*12,x,y+10,bush?3:4,bark);
        line(x,y+10,x+(random()-.5)*46,y-28,2,bark);
        clump(x,y,26,25,palette[0]);
      }
      for(let i=0;i<100;i++){
        const a=random()*tau,r=Math.sqrt(random());
        const x=128+89*r*Math.cos(a),y=(bush?162:95)+r*Math.sin(a)*(bush?59:65);
        const index=Math.max(0,Math.min(3,Math.floor(1.19+(x-128)*.007+((bush?155:88)-y)*.018+random())));
        const s=9+random()*23;
        clump(x,y,s,s*.82,palette[index]);
        for(let j=0;j<30;j++){
          const u=x+(random()-.5)*s*2,v=y+(random()-.6)*s*1.84;
          c.fillStyle=palette[Math.min(4,index+(v<y?1:0)+(random()>.84?1:0))];
          c.fillRect(u,v,1+random()*6,1+random()*4);
        }
      }
    }else{
      for(let i=0;i<204;i++){
        const x=32+random()*192,h=(28+random()**2*188)*(1-Math.abs(x-128)*.004);
        const dx=(x-128)*.244+random()*34-13;
        line(x,253,x+dx,252-h,1.4+random()*3,palette[Math.floor(random()*4)]);
        if(i%3===0)line(x+dx,253-h,x+dx*1.2,233-h,2+random()*2,id===13?'#f8d492':palette[4]);
      }
    }
    c.restore();
  }
}

// Each tree has a crossed canopy, a slightly offset sunlit face and a
// trunk at close range. The base follows the slope instead of floating.
export function saltPlant(m,id,x,y,z,h,w,angle,count,brightness=1){
  const u=256*(id%8)+3,v=1536+256*(id>>3)+3;
  m.prints??=[];
  for(let j=0;j<count;j++){
    const a=angle+j*Math.PI/count,dx=Math.cos(a)*w*.5,dz=Math.sin(a)*w*.5;
    const first=m.xyz.length/3;
    m.prints.push({first,u:u/2048,v:v/2048,R:(u+250)/2048,B:(v+250)/2048});
    m.quad(m.pos(x-dx,y,z-dz),m.pos(x+dx,y,z+dz),m.pos(x+dx,y+h,z+dz),m.pos(x-dx,y+h,z-dz),
      0xffffff,brightness*(j===1?.93:1));
  }
}
export function saltGrove(m,x,z,h,r,tone,level){
  const id=tone<.67?Math.floor(tone*5.96):4+Math.floor((tone-.67)*11.99);
  const a=x*.821+z*1.27,deciduous=id>=4;
  const width=deciduous?r*3.66:r*2.39;
  saltPlant(m,id,0,-.148,0,h+.2,width,a,level===true?3:2,.93+.07*Math.sin(x*73));
  if(level!==true)return;
  const rad=Math.min(.234,.031*h);
  m.cone(0,-.54,0,rad,rad*.5,h*.55,deciduous?0x776047:0x4c4135,5,false);
  // Understorey breaks the outline of a plantation without changing routes.
  const n=(tone>.712?2:1);
  for(let k=0;k<n;k++){
    const s=a+k*2,px=r*.67*Math.cos(s),pz=r*.67*Math.sin(s);
    saltPlant(m,8+((id+k)%4),px,-.42,pz,.87+tone*1.51,r*1.41,s,2,.91);
  }
}

// Build only the visible roadside patches. The seeds are in world space,
// independent of view quality, framerate, AI and the fracture state.
export function saltVerge(map,t,Mesh){
  const m=new Mesh(),rand=saltRandom(3617+t.index*71);
  for(let i=0;i<162;i++){
    const x=t.x+rand()*100-50,z=t.z+rand()*100-50;
    if(map.wet(x,z,1)||Math.abs(x)>795||Math.abs(z)>596)continue;
    const road=map.roadDistance(x,z);
    if(road<1.84||(road>9&&rand()<.45)||map.blocked(x,z,1.2))continue;
    if(SALT.zones.some(b=>(b.x-x)**2+(b.z-z)**2<60*60))continue;
    const y=map.height(x,z),a=rand()*6.283;
    m.setOrigin(x,y,z);
    if(i%7===1&&road>4.5){
      saltPlant(m,8+i%4,0,-.32,0,1.4+rand()*.82,1.9+rand()*1.71,a,2);
    }else{
      const count=road<6?4:2;
      for(let j=0;j<count;j++){
        const u=rand()*2-1,v=rand()*2-1;
        saltPlant(m,12+Math.floor(rand()*2),u,map.height(x+u,z+v)-y-.151,v,.39+rand()*.5,.77+rand()*.97,a+j*2.34,1);
      }
    }
  }
  return m.pack();
}
