import {frontWeather,frontPlumes} from './front-weather.js';
import {frontRanking} from './front-roster.js';
import {SURGE,surgePatient,surgeRally} from './front-surge.js';
import {saltFireCloud} from './front-bursts.js';
import {SALT} from './saltwind.js';
import {SALT_CRASH} from './front-structures.js';
import {FRONT} from './front-match.js';
import {frontImpact,FRONT_MOUNTS} from './front-drive.js';
import {FRONT_ARMS} from './front-kit.js';
import {saltProject} from './front-view.js';
import {saltCanvas} from './front-art.js';

// Map and crosshair share the same projection as the world camera. The full
// chart is also the deployment picker and squad command surface.
export function saltHUD(map,canvas,chart,smokeLayer=null){
  const cyan='#69efe5',orange='#ff8155',gold='#ffd16a',white='#f2fbfc',muted='#b3c8d2',ink='#091924',panel='#081925ce';
  const team=t=>t===0?cyan:t===1?orange:gold;
  const board=saltCanvas(1600,1200);
  const front=canvas.getContext('2d'),fire=saltFireCloud(saltCanvas,saltProject);
  let g=board.getContext('2d'),w=1600,h=1200;
  let activeMap=null,radarBounds=null;
  const plumes=frontPlumes(saltCanvas,saltProject);
  const textCache=new Map();
  // Bound the label cache. Scores and timers update in the separate top strip.
  const labels=new Set([...Object.values(FRONT_ARMS).map(a=>a.name),'아크 브레이커','아크 런처','보조무기','100 HP','구급차','장갑 수송차','벡터 전차','지뢰',
    '1 / 5 명','2 / 5 명','3 / 5 명','4 / 5 명','5 / 5 명','1 / 3 명','2 / 3 명','3 / 3 명','/ 120','/ 90',
    'X   구조물','X   구조물 손상','E  하차      Shift  가속      Space  제동','좌클릭 주포    우클릭 확대    X 아크    E 하차','준비', 'TIDE','EMBER','보급','Q 지뢰','F 의료','G 충격','X 아크','주무기','보조무기',
    '출격 보호','보급 구역','1 / 2 명','2 / 2 명','R','100 HP','185 HP','정찰 버기',
    '64 vs 64    ·    0 처치   0 점령','거점 7곳   /   M으로 분대 집결지 선택','M   전술 지도','A','B','C','D','E','F','G','N','+',
    'TAB   점수판     /     ESC   메뉴','TIDE    /    A 분대','km/h','620 m','345 m','1  /  2',
    'E  하차      Shift  가속      Space  제동','E  승차     Q  지뢰     F  의료 가방']);
  const font=(size,bold)=>bold+' '+size+'px Arial,"Noto Sans CJK KR","Malgun Gothic",sans-serif';
  function rect(x,y,b,d,color){g.fillStyle=color;g.fillRect(x,y,b,d);}
  function line(x,y,u,v,color,width=1){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  function text(value,x,y,size,color=white,align='center',bold=700,max=1400){
    if(g===front&&size>=9&&(labels.has(value)||Number.isInteger(value)&&value>=0&&value<=50&&size<34)){
      const key=value+':'+color+':'+size+':'+bold;
      let tile=textCache.get(key);
      if(!tile&&textCache.size<166){
        g.font=font(size,bold);
        const sw=Math.ceil(g.measureText(value).width)+6;
        tile=saltCanvas(sw,Math.ceil(size*1.8));
        const c=tile.getContext('2d');c.textAlign='center';c.textBaseline='middle';
        c.fillStyle=color;c.font=font(size,bold);c.fillText(value,sw/2,tile.height/2);
        textCache.set(key,tile);
      }
      if(tile&&tile.width<max+7){
        g.drawImage(tile,Math.round(x-(align==='left'?3:align==='right'?tile.width-3:tile.width/2)),Math.round(y-tile.height/2));
        return;
      }
    }
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
    g.font=font(size,bold);
    g.fillText(String(value),x,y,max);
  }
  function ring(x,y,r,color,width=0,start=0,end=Math.PI*2){
    g.beginPath();g.arc(x,y,r,start,end);
    if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke();}
    else {g.fillStyle=color;g.fill();}
  }
  function diamond(x,y,r,color){
    g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fillStyle=color;g.fill();
  }
  const chevrons=new Map();
  function chevron(x,y,color){
    if(!chevrons.has(color)){
      const c=saltCanvas(14,9),pen=c.getContext('2d');
      pen.beginPath();pen.moveTo(2,2);pen.lineTo(7,5.6);pen.lineTo(12,2);
      pen.strokeStyle='#091a24a0';pen.lineWidth=4;pen.stroke();
      pen.strokeStyle=color;pen.lineWidth=2.4;pen.stroke();
      chevrons.set(color,c);
    }
    g.drawImage(chevrons.get(color),Math.round(x)-7,Math.round(y)-6);
  }
  function heading(x,y,r,yaw,color){
    g.save();g.translate(x,y);g.rotate(yaw);
    g.beginPath();g.moveTo(r,0);g.lineTo(-r*.75,-r*.69);g.lineTo(-r*.33,0);g.lineTo(-r*.75,r*.69);g.closePath();
    g.strokeStyle=ink;g.lineWidth=Math.max(1,r*.32);g.stroke();g.fillStyle=color;g.fill();g.restore();
  }
  function mark(x,y,r,p,selected=false){
    const color=team(p.owner);
    if(selected)ring(x,y,r+4,white,1.8);
    diamond(x,y,r+2,ink);diamond(x,y,r,color);
    text(p.code,x,y+.7,r*.97,ink,'center',900);
    if(p.busy)ring(x,y,r+3,gold,2);
  }
  function timer(t){
    const s=Math.max(0,Math.ceil(t));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  }
  const plateSizes=new Map();
  function plate(x,y,content,color=white,size=13){
    g.font='700 '+size+'px Arial,"Noto Sans CJK KR","Malgun Gothic",sans-serif';
    const key=size+' '+content;
    let span=plateSizes.get(key);
    if(!span){span=g.measureText(content).width+28;if(plateSizes.size<128)plateSizes.set(key,span);}
    const width=Math.min(w-30,span);
    rect(x-width/2,y-15,width,30,panel);text(content,x,y,size,color,'center',700,width-12);
  }
  // Bake the hillshade and fine contour lines only once.
  const relief=saltCanvas(400,300),raster=relief.getContext('2d');
  const image=raster.createImageData(400,300),pixels=image.data;
  let at=0;
  for(let z=0;z<1200;z+=4)for(let x=0;x<1600;x+=4){
    const y=map.height(x-800,z-600);
    const slope=map.height(x-795,z-595)-y;
    const shade=Math.max(0,Math.min(49,9+y*.31+slope*4+(y%6<.43?9:0)))|0;
    pixels[at++]=(map.desert?76:24)+shade;pixels[at++]=(map.desert?57:46)+shade;pixels[at++]=(map.desert?40:54)+shade;pixels[at++]=255;
  }
  raster.putImageData(image,0,0);
  g.imageSmoothingEnabled=false;g.drawImage(relief,0,0,1600,1200);g.imageSmoothingEnabled=true;
  for(const t of map.trees)ring(t.x+800,t.z+600,t.h*.43,'#153f3b9e');
  if(!map.trench&&!map.desert)rect(750,0,100,1200,'#195a70');
  else if(map.trench)for(const r of map.cuts){
    line(r.x+800,r.z+600,r.u+800,r.v+600,'#110e0bd4',10);
    line(r.x+800,r.z+600,r.u+800,r.v+600,'#e0ad6f',5);
  }
  for(const z of map.rules.bridges)rect(747,600+z-(z?13:40),106,z?26:80,'#7d9399');
  for(const r of map.roads){
    line(r.x+800,r.z+600,r.u+800,r.v+600,'#0a202ddd',r.width+2);
    line(r.x+800,r.z+600,r.u+800,r.v+600,'#758c91',r.width*.72);
  }
  for(const b of map.blocks)rect(800+b.x-b.w/2,600+b.z-b.d/2,b.w,b.d,b.type==='rock'?'#32464a':'#b4b3a0');
  for(let x=0;x<1600;x+=100)line(x,0,x,1200,'#c0deed26',1);
  for(let z=0;z<1200;z+=100)line(0,z,1600,z,'#c0deed26',1);
  // Flatten the many small terrain paths once. A separate half-scale
  // surface keeps the per-frame radar cheap on software canvas backends.
  const radar=saltCanvas(800,600),radarPen=radar.getContext('2d');
  radarPen.drawImage(board,0,0,800,600);
  radarPen.putImageData(radarPen.getImageData(0,0,800,600),0,0);
  let route=null,marker=null;
  function path(game){
    const p=game.player,focus=game.focus;
    if(!route||route.revision!==map.revision||p!==route.actor||focus.id!==route.id||p.car!==route.car||Math.abs(p.x-route.x)+Math.abs(p.z-route.z)>8){
      const points=map.trail(p,focus.id,p.car?.r||.68);
      route={revision:map.revision,actor:p,x:p.x,z:p.z,car:p.car,id:focus.id,points};
    }
    return route.points;
  }
  function layout(game,box,mode,site=-1){
    const small=mode==='mini',brief=mode==='brief',p=game.player;
    const {x,y,width,height}=box;
    const scale=small?width/(p.car?620:345):width/1600;
    const oX=x+width/2-(small?p.x*scale:0),oZ=y+height/2-(small?p.z*scale:0);
    const X=a=>oX+scale*a.x,Z=a=>oZ+scale*a.z;
    const fontScale=brief?(map.desert?1.47:map.trench?1.63:2):small?.66:Math.min(1.23,width/600+.15),r=15*fontScale;
    g.save();g.beginPath();g.rect(x,y,width,height);g.clip();
    rect(x,y,width,height,ink);
    // Crop before scaling so the minimap never resamples the whole valley.
    const src=small?radar:board,k=(small?.5:1)/scale;
    g.drawImage(src,src.width/2+(x-oX)*k,src.height/2+(y-oZ)*k,width*k,height*k,x,y,width,height);
    for(const b of map.modified){
      const sw=Math.max(3,b.w*scale),sh=Math.max(3,b.d*scale);
      rect(X(b)-sw/2,Z(b)-sh/2,sw,sh,'#493b38');
      for(const part of b.parts)rect(X(part)-part.w*scale/2,Z(part)-part.d*scale/2,part.w*scale,part.d*scale,'#c1b9a3');
      if(!b.parts.length)line(X(b)-sw/2,Z(b)-sh/2,X(b)+sw/2,Z(b)+sh/2,'#e1955e',1.1);
    }
    for(const b of map.rules.bases){
      rect(X(b)-6*fontScale,Z(b)-6*fontScale,12*fontScale,12*fontScale,b.x<0?cyan:orange);
      if(!small)text('HQ',X(b),Z(b)+16*fontScale,9*fontScale,white);
    }
    for(const a of game.zones)ring(X(a),Z(a),map.rules.radius*scale,team(a.owner)+'25');
    const inside=a=>!small||(Math.abs(a.x-p.x)*scale<width*.52&&Math.abs(a.z-p.z)*scale<height*.54);
    if(!brief){
      if(p.alive){
        g.save();g.setLineDash([5,4]);g.strokeStyle=gold;g.lineWidth=small?1.85:2.4;
        g.beginPath();g.moveTo(X(p),Z(p));for(const q of path(game))g.lineTo(X(q),Z(q));g.stroke();g.restore();
      }
      for(const d of game.depots){
        if((d.id<0?d.team:game.zones[d.id].owner)!==0)continue;
        rect(X(d)-4,Z(d)-4,8,8,'#4ccf90');text('+',X(d),Z(d),9,ink);
      }
      for(const b of game.boxes)if(!b.team)text('+',X(b),Z(b),15,'#94ffb7');
      for(const q of game.chargesOnMap)if(inside(q))ring(X(q),Z(q),5,gold,2);
      for(const mine of game.mines)if(!mine.team||game.distance(mine,p)<25)ring(X(mine),Z(mine),3.2,team(mine.team),1.45);
      for(const c of game.cars){
        if(!inside(c)||c.hp<=0||c.team&&game.distance(c,p)>98)continue;
        g.save();g.translate(X(c),Z(c));g.rotate(c.yaw);
        if(c.fixed)ring(0,0,6.5,team(c.team),1.7);
        rect(-5,-3.3,10,6.6,ink);rect(-4,-2.3,8,4.6,c.driver?team(c.team):'#b7dbdc');
        g.restore();
      }
      for(const a of game.actors){
        if(!a.alive&&!a.team&&!a.revived&&a.respawn>game.time&&inside(a)){
          ring(X(a),Z(a),5,ink);text('+',X(a),Z(a),12,'#a7ff98');
        }
        if(!inside(a)||a.car||a===p||!a.alive||a.team&&(game.distance(a,p)>85||!game.visible(p,a)))continue;
        ring(X(a),Z(a),a.team?2.1:a.squad===0?3.1:1.9,a.team?orange:a.squad===0?'#b4ff87':cyan);
      }
    }
    for(const z of game.zones){
      if(!inside(z))continue;
      const selected=brief?z.id===site:!p.alive?z.id===game.spawnId:z.id===game.command;
      if(z.unlocked){
        ring(X(z),Z(z),r+7,gold,2);
        if(!small&&(!brief||z.id===3))text(game.siege.attack?'수비':'공격',X(z),Z(z)-r-16,12,gold);
      }else if(!brief&&game.surge.id===z.id){
        ring(X(z),Z(z),r+7,gold,2);
        if(!small)text('격전지',X(z),Z(z)-r-16,12,gold);
      }
      mark(X(z),Z(z),r,z,selected);
      if(!small){
        const label=brief?z.name:(z.id+1)+'  '+z.name;
        const extent=(z.name.length*6+18)*fontScale;
        const above=(map.desert||map.trench)&&z.z<0;
        const cy=Z(z)+(above?-1:1)*(r+15.5*fontScale);
        rect(X(z)-extent,cy-9*fontScale,extent*2,18*fontScale,'#091724df');
        text(label,X(z),cy,11*fontScale,selected?gold:white);
      }
    }
    if(!brief){
      ring(X(p),Z(p),11,'#ffffff5a',1.5);
      heading(X(p),Z(p),9,p.car?.yaw??p.yaw,white);
    }
    text('N',x+width-14*fontScale,y+15*fontScale,13*fontScale,white);
    line(x+width-14*fontScale,y+24*fontScale,x+width-14*fontScale,y+33*fontScale,white,1.7);
    g.restore();
  }
  function preview(game,site){
    g=chart.getContext('2d');
    layout(game,{x:0,y:0,width:chart.width,height:chart.height},'brief',site);g=front;
  }
  function locate(x,y,box){
    if(!box)return null;
    let best=box.width*.075,id=null;
    for(const z of map.rules.zones){
      const d=Math.hypot(x-box.x-box.width*(z.x+800)/1600,y-box.y-box.height*(z.z+600)/1200);
      if(d<best){best=d;id=z.id;}
    }
    return id;
  }
  // A small native-resolution tile for the timer, tickets and seven
  // objectives. Repaint on a change to any displayed value, including
  // contested rings, a new squad order or a fractional ticket bar.
  const band=saltCanvas(442,88);
  const strip=band.getContext('2d');
  let ticketKey='';
  function top(game,size){
    let flags=0;
    for(const z of game.zones)flags=flags*8+z.owner+1+(z.busy?4:0);
    const key=[Math.ceil(game.remaining),...game.tickets,...game.control,game.command,flags].join('|');
    if(key!==ticketKey){
      ticketKey=key;
      strip.clearRect(0,0,442,88);
      g=strip;g.save();g.translate(221,1);
      standings(game);g.restore();g=front;
    }
    g.drawImage(band,Math.round(w*.5-221*size),17-size,442*size,88*size);
  }
  function standings(game){
    const lw=164;
    for(let i=0;i<2;i++){
      const origin=i?55:-55-lw,color=team(i);
      rect(origin,0,lw,41,panel);rect(origin,39,lw,3,'#445565');
      const bar=lw*game.tickets[i]/FRONT.tickets;
      rect(origin+(i?0:lw-bar),39,bar,3,color);
      text(game.siege?.defend===i?game.control[i]+'/4':Math.ceil(game.tickets[i]),origin+(i?32:lw-32),20,26,color);
      text(FRONT.team[i],origin+(i?lw-35:35),16,12,white);
      text(game.siege?game.siege.attack===i?'공격 전력':'수비 거점':'거점 '+game.control[i],origin+(i?lw-35:35),29,10,muted);
    }
    rect(-52,0,104,42,'#081520f5');text(timer(game.remaining),0,21,22);
    for(const z of game.zones)mark((z.id-3)*37,66,14,z,game.command===z.id||!!z.unlocked);
  }
  function localZone(game){
    const p=game.player;
    return game.zones.find(z=>game.distance(p,z)<map.rules.radius);
  }
  const unitLabels=[],unitPlaced=[];
  function pointers(game,cam,view){
    const p=game.player,target=game.focus,zone=localZone(game);
    const used=[];
    for(const z of view.minimal?[target]:[target,...game.zones.filter(q=>q!==target)]){
      const at=saltProject(cam,w,h,z,17),d=game.distance(p,z);
      if(z===zone||!at||Math.abs(at.x-w*.5)<145&&at.y<151||d>465&&z!==target||at.x<27||at.x>w-27||at.y<65||at.y>.79*h)continue;
      if(used.some(pt=>Math.abs(pt.x-at.x)<93&&Math.abs(pt.y-at.y)<52))continue;
      if(Math.abs(at.x-w*.5)<50&&Math.abs(at.y-h*.5)<51)at.y=h*.5-65;
      mark(at.x,at.y,z===target?15:12,z,z===target);
      rect(at.x-24,at.y+18,48,16,panel);
      text(Math.round(d)+'m',at.x,at.y+26,11);
      used.push(at);
    }
    const labels=unitLabels,placed=unitPlaced;
    labels.length=placed.length=0;
    for(const a of game.actors){
      if(!a.alive&&!a.team&&!a.revived&&!p.car&&game.distance(a,p)<30&&a.respawn>game.time){
        const pt=saltProject(cam,w,h,a,1.39);
        if(pt&&pt.y>95&&pt.y<h-85&&pt.x>22&&pt.x<w-22){
          ring(pt.x,pt.y,11,panel);text('+',pt.x,pt.y,17,'#aaff98');
          ring(pt.x,pt.y,11,'#aaff98',2,-Math.PI/2,Math.PI*2*(a.respawn-game.time)/FRONT.respawn-Math.PI/2);
        }
      }
      if(!a.alive||a===p||p.car&&a.car===p.car||a.car&&a.car.driver!==a||game.distance(a,p)>145)continue;
      if(view.minimal&&!a.team&&a.squad!==0)continue;
      const pt=saltProject(cam,w,h,view.poses?.[a.id]||a,a.car?a.car.h+.68:2.23+a.jump-(a.crouch?.4:0));
      if(!pt||pt.x<6||pt.x>w-6||pt.y<60||pt.y>h-12)continue;
      if(a.team&&(game.distance(a,p)>88||!game.visible(p,a)))continue;
      pt.unit=a;pt.priority=pt.d+(a.team?0:!a.squad?-120:a.car?-25:47);
      labels.push(pt);
    }
    // Keep squad mates and nearby opponents legible when columns converge.
    labels.sort((a,b)=>a.priority-b.priority);
    for(const pt of labels){
      const a=pt.unit,x=pt.x,y=pt.y;
      const dx=a.team?11:!a.squad||a.car?18:24,dy=a.team?9:14;
      if(placed.some(u=>Math.abs(u.x-x)<dx&&Math.abs(u.y-y)<dy))continue;
      if(used.some(u=>Math.abs(u.x-x)<25&&y>u.y-20&&y<u.y+37))continue;
      placed.push(pt);
      const color=a.team?orange:a.squad?cyan:'#afff85';
      chevron(x,y,color);
      if(a.car||!a.squad&&!a.team&&pt.d<44){
        const k=a.car?a.car.hp/a.car.max:a.health*.01;
        rect(x-12,y-9,24,3,ink);rect(x-12,y-9,24*k,3,color);
      }
    }
    for(const q of game.chargesOnMap){
      const pt=saltProject(cam,w,h,q,1.02);
      if(pt&&pt.d<170&&pt.y>88&&pt.y<h-58)plate(pt.x,pt.y,q.kind==='c4'?'C4':Math.max(0,q.until-game.time).toFixed(1)+' s',gold,11);
    }
    for(const item of [...game.depots,...game.boxes,...game.mines]){
      const d=game.distance(item,p);
      if(d>47||item.life&&item.team===1&&d>17||d<1.1)continue;
      const depot=item.id!==undefined;
      if(depot&&(item.id<0?item.team:game.zones[item.id].owner)!==0)continue;
      const pt=saltProject(cam,w,h,item,depot?3.54:1.9);
      if(!pt||pt.d<1.6||pt.d>50||pt.y<96||pt.y>h-90)continue;
      const isMine=item.owner&&item.hp===undefined;
      const color=isMine?team(item.team):'#8ef9b1';
      if(isMine)ring(pt.x,pt.y,8,color,1.9);
      else {rect(pt.x-9,pt.y-9,18,18,panel);text('+',pt.x,pt.y,17,color);}
      if(depot&&d<22)text('보급',pt.x,pt.y-18,11,white);
    }
    if(p.car?.type==='vector'){
      const target=game.arcTarget(p,p.yaw+view.orbit,p.car?view.tilt:p.pitch);
      if(target){
        const pt=saltProject(cam,w,h,target,target.h*.57);
        if(pt&&pt.x>40&&pt.x<w-40&&pt.y>70&&pt.y<h-70){
          const r=Math.min(72,Math.max(16,pt.f*target.r*1.23));
          const ready=(p.car||p).arcAt<=game.time&&(p.car||p.charges);
          const color=ready?'#7eeeff':muted;
          for(const u of [-1,1])for(const v of [-1,1]){
            const x=pt.x+r*u,y=pt.y+r*.65*v;
            line(x,y,x-9*u,y,color,2);line(x,y,x,y-9*v,color,2);
          }
          rect(pt.x-47,pt.y+r*.65+5,94,19,panel);
          text('X   '+target.name,pt.x,pt.y+r*.65+14,12,color);
        }
      }
      if(!target){
        const yaw=p.yaw+view.orbit,pitch=p.car?view.tilt:p.pitch;
        if(!marker||marker.game!==game||game.time-marker.time>.09||marker.revision!==map.revision||
          Math.abs(marker.yaw-yaw)+Math.abs(marker.pitch-pitch)>.035){
          marker={game,revision:map.revision,time:game.time,yaw,pitch,pt:map.surface(p,yaw,pitch,FRONT.arc.reach)};
        }
        const block=marker.pt.block;
        if(block&&block.type!=='rock'&&game.distance(marker.pt,p)<85){
          const label=map.blocks[block.index].parts?'구조물 손상':'구조물';
          const x=w/2,y=h/2+43;
          rect(x-53,y-10,106,20,panel);
          text('X   '+label,x,y,11,(p.car||p).arcAt>game.time?muted:'#95f8ff');
        }
      }
    }
    if(zone&&(game.siege?zone.unlocked||zone.owner!==0:zone.owner!==0||zone.busy||zone.bar>-.999)){
      const label=game.siege?zone.unlocked?'아군 '+zone.count[0]+'   적 '+zone.count[1]:'다음 방어선':zone.count[0]&&zone.count[1]?'교전 중':zone.owner===1?'중립화 중':'점령 중';
      const y=Math.min(h*.5-62,Math.max(h*.24,h<555||w<900?134:172));
      rect(w*.5-112,y-20,224,44,panel);
      text(zone.code+'   '+zone.name+'   /   '+label,w*.5,y-3,14);
      rect(w*.5-94,y+13,188,4,'#657582');
      if(game.siege)rect(w*.5-94,y+13,188*zone.progress,4,team(game.siege.attack));
      else rect(w*.5-94,y+13,188*Math.abs(zone.bar),4,zone.bar>0?orange:cyan);
    }
  }
  function guide(game,cam,small){
    const p=game.player,z=game.focus;
    const turnAt=path(game).find(b=>game.distance(b,p)>(p.car?32:14))||z;
    const bearing=Math.atan2(turnAt.z-p.z,turnAt.x-p.x)-cam.yaw;
    const turn=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    const x=w/2,y=small?91:119;
    const s=game.surge;
    if(game.siege){
      const s=game.siege;
      const active=s.open.map(i=>game.zones[i]);
      const label=game.command>=0?z.code+' 집결':(s.attack?'수비':'공격')+'   '+Math.min(3,s.stage+1)+' / 3';
      const width=active.length===2?268:228;
      const left=x-width/2;
      rect(left,y-14,width,29,'#081825e3');
      heading(left+15,y,7,turn-Math.PI/2,gold);
      text(label,left+30,y,12,gold,'left',800);
      for(let i=0;i<active.length;i++){
        const zone=active[i],u=left+106+i*81;
        const tag=zone.code+(active.length===1?'  '+zone.name:'')+'  '+Math.floor(zone.progress*100)+'%';
        text(tag,u,y,12,white,'left',800,active.length===2?74:119);
        rect(u,y+12,active.length===2?72:116,2,'#607581');
        rect(u,y+12,zone.progress*(active.length===2?72:116),2,team(s.attack));
      }
    }else if(s.id>=0){
      const sector=game.zones[s.id],active=s.side>=0;
      const hue=active?team(s.side):gold;
      const message=active?FRONT.team[s.side]+'  '+Math.floor(s.progress)+' / '+SURGE.hold+'초':sector.busy?'교전 중':'점령 후 12초 방어';
      const width=small?214:296,left=x-width/2;
      rect(left,y-14,width,30,'#071826e6');rect(left,y-14,3,30,gold);
      if(!small)heading(left+18,y,7,turn-Math.PI/2,gold);
      text((game.command>=0?z.code+' 집결  ·  ':'')+sector.code+' 격전지',left+(small?9:33),y,small?11:13,gold,'left',700,small?69:103);
      text(message,left+width-48,y,small?10:12,hue,'right',700,small?83:109);
      text(timer(s.until-game.time),left+width-8,y,small?10:12,white,'right');
      rect(left,y+14,width,2,'#425667');
      if(active)rect(left,y+14,width*s.progress/SURGE.hold,2,hue);
    }else if(!small){
      rect(x-113,y-14,226,28,'#081825c9');
      heading(x-94,y,7,turn-Math.PI/2,gold);
      text((game.command!==-1?'집결  ':'')+z.code+'   '+z.name+'     '+Math.round(game.distance(z,p))+' m',x+7,y,13,white,'center',700,186);
    }
    const slow=(p.car||p).slowed>game.time;
    const warnings=[];
    if(slow)warnings.push('차량 탈출');
    if(p.atDepot)warnings.push('보급 구역');
    if(game.time-p.healed<.42)warnings.push('치료 중 +');
    if(p.shield>game.time)warnings.push('출격 보호');
    if(warnings.length){
      const x=small?w*.5:26,y=small?h*.67:91;
      if(small)plate(x,y,warnings.join('   ·   '),cyan,11);
      else{
        const count=warnings.length,width=count*69+11;
        rect(x,y-12,width,25,panel);rect(x,y-12,2,25,cyan);
        for(let i=0;i<count;i++)text(warnings[i],x+37+i*69,y,11,cyan);
      }
    }
    if(game.alertUntil>game.time)plate(w*.5,p.car?Math.max(184,h*.341):h*.732,game.alert,gold,13);
    if(Math.abs(p.x)>774||Math.abs(p.z)>574)plate(w*.5,h*.365,'작전 구역 경계   ·   안쪽으로 이동하세요',orange);
  }
  function status(game,small,view){
    const p=game.player,c=p.car,scale=small?.78:1;
    const margin=small?13:26,low=h-margin;
    const width=Math.min(small?151:202,w*.224),height=width*.76;
    radarBounds={x:margin,y:low-height-29,width,height};
    if(!view.minimal&&!small&&h>=660){
      const y=radarBounds.y-57,bw=(width-12)/3;
      rect(margin-2,y,width+4,50,'#071a25df');
      for(let i=1;i<4;i++){
        const b=game.actors[i],x=margin+4+(bw+2)*(i-1);
        const tone=b.alive?(b.health<36?'#ffb56a':'#baf583'):muted;
        const value=b.alive?b.car?b.car.hp/b.car.max:b.health*.01:0;
        text(b.name,x+3,y+11,11,tone,'left');
        if(b.alive&&b.car)text(b.car.fixed?'고정':'탑승',x+bw-4,y+11,10,cyan,'right');
        const distance=b.alive?(b.car&&b.car===c?'동승':Math.round(game.distance(p,b))+' m'):Math.ceil(Math.max(0,b.respawn-game.time))+'초';
        text(distance,x+3,y+29,11,b.alive?white:gold,'left');
        rect(x+3,y+40,bw-8,3,'#4e5d65');
        rect(x+3,y+40,(bw-8)*value,3,tone);
      }
    }
    rect(margin-2,radarBounds.y-2,width+4,height+33,panel);
    layout(game,radarBounds,'mini');
    text('M   전술 지도',margin+9,low-13,small?10:12,white,'left');
    text(c?'620 m':'345 m',margin+width-7,low-13,10,muted,'right');
    g.save();g.translate(w-margin,low);g.scale(scale,scale);
    const wide=w>620?243:182;
    rect(-wide,-112,wide,112,panel);rect(-wide,-112,3,112,cyan);
    if(c){
      text(c.name,-wide+17,-91,14,white,'left');
      text(c.riders.length+' / '+c.seats+' 명',-15,-91,12,muted,'right');
      if(c.fixed){
        text('고정식',-wide+17,-56,20,gold,'left');
        text('E   하차',-15,-55,14,white,'right');
      }else{
      text(Math.round(Math.abs(c.speed)*3.6),-wide+17,-56,33,white,'left');
      const breachSpeed=Math.abs(c.speed)*3.6;
      text('km/h',-wide+85,-51,12,breachSpeed>=SALT_CRASH.chip?gold:muted,'left');
      if(wide>200&&breachSpeed>=SALT_CRASH.chip)text(breachSpeed>=SALT_CRASH.collapse?'붕괴':'파손',-69,-53,12,gold,'left');
      text(c.speed<0?'R':c.speed>0?'D':'N',-16,-55,20,gold,'right');
      const mid=-wide*.5;
      rect(mid-36,-37,72,2,'#8097a4');rect(mid-1,-39,2,6,white);
      rect(mid+(c.steer||0)*34-2,-39,4,6,cyan);
      }
    }else if(p.launcher){
      const delay=Math.max(p.arcAt,p.raised+SURGE.draw)-game.time;
      const state=!p.charges?'보급 필요':delay>0?delay.toFixed(1)+' s':'준비';
      text('아크 런처',-wide+17,-92,15,cyan,'left');
      text(p.charges,-wide+17,-55,36,p.charges?white:orange,'left');
      text('/ '+FRONT.arc.charges,-wide+49,-52,19,muted,'left');
      text(state,-15,-55,13,p.charges?cyan:gold,'right');
      for(let i=0;i<3;i++)rect(-63+i*17,-94,13,5,i<p.charges?cyan:'#48606d');
    }else{
      const ammo=p.kit[p.slot];
      text(FRONT_ARMS[p.slot].name,-wide+17,-92,14,muted,'left');
      if(wide>200){
        const status=p.slideLeft>0?'슬라이딩':p.jump?'점프':p.crouch?'앉기':p.running?'질주':'';
        if(status)text(status,-15,-92,12,p.slideLeft?gold:cyan,'right');
      }
      text(ammo.mag,-wide+17,-55,36,ammo.mag<5?gold:white,'left');
      text('/ '+ammo.stock,-wide+70,-52,19,muted,'left');
      if(w>620)text(p.slot===game.loadout?'주무기':'보조무기',-15,-55,11,gold,'right');
    }
    const fraction=c?c.hp/c.max:p.health/100;
    rect(-wide+17,-24,wide-105,6,'#4e626c');rect(-wide+17,-24,(wide-105)*fraction,6,fraction<.35?orange:cyan);
    text(c?Math.ceil(c.hp)+' HP':Math.ceil(p.health)+' HP',-15,-21,14,fraction<.35?orange:cyan,'right');
    if(!c&&view.minimal){
      const remaining=p.special[p.gadget],active=p.gadget==='c4'&&game.chargesOnMap.some(q=>q.owner===p&&q.kind==='c4');
      const slots=[['Q',p.mines],['F',p.pack],['G',p.grenades],['X',p.charges],['T',active?'●':remaining]];
      rect(-wide,-141,wide,25,panel);
      for(let i=0;i<5;i++){
        const [key,n]=slots[i],x=-wide+(i+.5)*wide/5;
        text(key+' '+n,x,-128,11,n?i===4&&active?orange:cyan:muted);
      }
    }else if(!c){
      const delay=p.arcAt-game.time;
      const slots=[
        ['Q','지뢰',p.mines,p.dropAt-game.time],
        ['F','의료',p.pack,p.medicAt-game.time],
        ['G','충격',p.grenades,p.throwAt-game.time],
        ['X','아크',p.charges,delay]
      ];
      const c4=p.gadget==='c4',out=c4&&game.chargesOnMap.some(q=>q.owner===p&&q.kind==='c4');
      rect(-wide,-201,wide,29,panel);
      text('T   '+(c4?'C4':'다이너마이트'),-wide+12,-186,12,gold,'left');
      text(out?'폭발':p.special[p.gadget]+'개',-12,-186,12,out?orange:cyan,'right');
      const gap=3,cell=(wide-3*gap)*.25;
      for(let i=0;i<slots.length;i++){
        const [key,name,amount,wait]=slots[i],x=-wide+i*(cell+gap);
        const ink=wait>0||!amount?muted:i%2?cyan:gold;
        rect(x,-168,cell,51,p.launcher&&i===3?'#166073e8':panel);
        text(key+' '+name,x+cell*.5,-154,11,muted);
        text(wait>0?Math.ceil(wait)+'s':amount,x+cell*.5,-132,16,ink);
        rect(x,-119,cell,2,ink);
      }
    }else{
      const weapon=FRONT_MOUNTS[c.type],wait=Math.max(0,c.mainAt-game.time);
      const hot=c.overheat>game.time,auto=!!weapon.heat,ink=hot?orange:wait>.15?gold:cyan;
      rect(-wide,-158,wide,41,panel);
      text('LMB   '+(c.fixed?'대차량 아크':weapon.name),-wide+14,-141,12,white,'left');
      text(hot?'냉각 '+wait.toFixed(1):auto?'열 '+Math.round(100*c.heat)+'%':wait?wait.toFixed(1)+' s':'준비',-14,-141,12,ink,'right');
      rect(-wide+14,-126,wide-28,3,'#445768');
      rect(-wide+14,-126,(wide-28)*(auto?c.heat:Math.max(0,1-wait/weapon.rate)),3,auto&&c.heat>.76?orange:ink);
      if(c.type==='vector'){
        const delay=c.arcAt-game.time,color=delay>0?muted:cyan;
        rect(-wide,-193,wide,30,panel);
        text('X   보조 아크',-wide+14,-178,12,color,'left');
        text(delay>0?delay.toFixed(1)+' s':'준비',-14,-178,12,color,'right');
      }
    }
    if(!view.minimal){
      rect(-wide,-226,wide,21,panel);
      text('B    로드아웃 변경',-wide*.5,-215,11,muted);
    }
    g.restore();
    if(w>727){
      let line1=c?'E  하차      Shift  가속      Space  제동':'E  승차     Q  지뢰     F  의료 가방';
      if(c)line1='좌클릭 '+FRONT_MOUNTS[c.type].name+'   우클릭 확대   Z 정면   E 하차';
      const nearest=c?null:game.nearby(p);
      if(nearest)line1='E  '+nearest.name+' 탑승';
      if(c?.fixed)line1='고정 포대    좌클릭 아크 포    우클릭 확대    E 하차';
      else if(c?.type==='vector')line1='좌클릭 주포   우클릭 확대   X 아크   Z 정면   E 하차';
      // Give new players the movement keys first, then the nearby action.
      if(!view.minimal&&game.time<3.5&&!c?.fixed){
        if(c)line1='WASD  운전    Shift  가속    Space  제동    E  하차';
        else line1='WASD  이동    Shift  '+(view.autoRun?'걷기':view.runToggle?'달리기 전환':'길게 달리기')+(nearest?'    E  탑승':'    Space  점프');
      }
      if(p.launcher)line1='좌클릭   발사      X   장비 넣기';
      if(nearest||!view.minimal&&game.time<7||p.launcher)plate(w/2,h-(small?34:45),line1,nearest||p.launcher?cyan:white,small?11:13);
    }
    if(view.minimal)return;
    if(!small){
      rect(23,21,180,50,panel);text('TIDE    /    A 분대',35,37,13,cyan,'left');
      text('64 vs 64    ·    '+p.kills+' 처치   '+p.captures+' 점령',35,56,12,white,'left');
      if(game.time<9){rect(w-202,17,185,28,panel);text('TAB   점수판     /     ESC   메뉴',w-26,31,12,white,'right');}
    }
    let n=0;
    for(const msg of view.feed){
      if(game.time-msg.time>5||small&&n>=2)continue;
      const y=(small?115:game.time<9?65:32)+n*26;
      const wid=small?142:178;
      rect(w-margin-wid,y-11,wid,23,'#0a1928cf');rect(w-margin-3,y-11,3,23,msg.color);
      text(msg.label,w-margin-10,y,small?10:12,msg.color,'right',700,wid-16);n++;
    }
  }
  let aimFrame,aimGame,aimPoint;
  function crosshair(game,view,cam){
    const p=game.player,x=w/2;
    let y=h/2;
    if(p.car&&p.car.type!=='medic'&&!view.ads){
      // The third person lens sits above the vehicle. Project the actual
      // contact point, including near obstructions, instead of guessing.
      if(aimFrame!==game.tick||aimGame!==game){
        aimGame=game;aimFrame=game.tick;
        aimPoint=frontImpact(game,p.car,p.car.turret,Math.tan(p.car.tilt),FRONT_MOUNTS[p.car.type].range);
      }
      const hit=saltProject(cam,w,h,aimPoint);
      if(hit)y=Math.max(12,Math.min(h-12,hit.y));
    }
    const down=p.patient||surgePatient(game,p);
    if(down&&!p.reload){
      const label=p.patient?'구조 중   '+Math.ceil(p.aid/SURGE.aid*100)+'%':'H 길게   ·   '+down.name+' 구조';
      plate(x,y+64,label,'#bcff9c',13);
      if(p.aid>0){
        rect(x-56,y+79,112,4,ink);rect(x-56,y+79,112*p.aid/SURGE.aid,4,'#bcff9c');
      }
    }
    if(p.launcher){
      const wait=Math.max(p.arcAt,p.raised+SURGE.draw)-game.time;
      const color=p.charges?(wait>0?muted:cyan):orange;
      const k=Math.max(0,1-(game.time-p.blast)/.32)*view.motion;
      const r=15+7*k;
      ring(x,y,2.8,ink);ring(x,y,1.6,white);
      for(let i=0;i<3;i++){
        const a=-Math.PI/2+i*2*Math.PI/3+.12,b=a+2*Math.PI/3-.24;
        ring(x,y,r,ink,3.7,a,b);
        ring(x,y,r,i<p.charges?color:'#70828a',1.9,a,b);
      }
      if(wait>0&&p.charges)ring(x,y,r+5,cyan,1.7,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-Math.min(1,wait/FRONT.arc.recovery)));
      if(k>.1){ring(x,y,r+12*(1-k),'rgba(133,247,255,'+k*.48+')',2.2);}
    }else if(!p.car&&view.ads&&FRONT_ARMS[p.slot].scope){
      const r=Math.min(w,h)*.434;g.beginPath();g.rect(0,0,w,h);g.arc(x,y,r,0,Math.PI*2,true);
      g.fillStyle='#050b11f7';g.fill('evenodd');line(x-r,y,x+r,y,'#172a32',1.4);line(x,y-r,x,y+r,'#172a32',1.4);ring(x,y,2,orange);
    }else if(!p.car){
      const kick=Math.max(0,1-(game.time-p.fire)*7);
      const gap=view.ads?4:7+Math.min(p.move,7)*.6+kick*5;
      for(let i=0;i<4;i++){
        const dx=Math.cos(i*Math.PI/2),dy=Math.sin(i*Math.PI/2);
        line(x+dx*gap,y+dy*gap,x+dx*(gap+6),y+dy*(gap+6),ink,3.3);
        line(x+dx*gap,y+dy*gap,x+dx*(gap+6),y+dy*(gap+6),white,1.65);
      }
      ring(x,y,1.6,cyan);
    }
    if(p.car&&p.car.type!=='medic'){
      const c=p.car,wait=c.mainAt-game.time,waiting=wait>.14;
      const hot=c.overheat>game.time,auto=!!FRONT_MOUNTS[c.type].heat;
      const tone=hot?orange:waiting?gold:cyan;
      ring(x,y,16,'#001720cc',3.7);ring(x,y,16,'#cdfff6cc',1.4);ring(x,y,2.2,tone);
      for(const s of [-1,1]){
        line(x+9*s,y,x+24*s,y,ink,3.5);line(x+9*s,y,x+24*s,y,tone,1.5);
        line(x,y+9*s,x,y+21*s,ink,3.5);line(x,y+9*s,x,y+21*s,tone,1.5);
      }
      if(c.type==='vector'&&waiting)ring(x,y,21,gold,2.2,-Math.PI/2,-Math.PI/2+6.283*(1-wait/FRONT_MOUNTS.vector.rate));
      if(view.ads){
        const r=Math.max(50,Math.min(86,h*.098));
        for(const s of [-1,1]){
          const a=x+s*r;
          line(a,y-6,a,y+6,ink,3);line(a,y-6,a,y+6,tone,1.4);
          line(a,y,a+s*22,y,ink,3);line(a,y,a+s*22,y,tone,1.4);
        }
        if(auto){
          for(let i=0;i<10;i++){
            const u=x-39+i*8;
            rect(u-1,y+37,8,5,ink);
            rect(u,y+38,6,3,i*.1<c.heat?(i>=7?orange:cyan):'#53666b');
          }
        }
        if(waiting)plate(x,y+(auto?60:43),(hot?'냉각  ':'주포  ')+wait.toFixed(1)+' s',tone,12);
      }
    }
    if(game.time-p.hit<.18)for(const d of [-1,1])for(const s of [-1,1])line(x+6*d,y+6*s,x+12*d,y+12*s,orange,2.8);
    if(p.reload){
      const left=Math.max(0,p.reload-game.time),progress=1-Math.min(1,left/FRONT_ARMS[p.slot].reload);
      const start=Math.PI*.18,arc=Math.PI*.64;
      ring(x,y,26,ink,4,start,start+arc);
      ring(x,y,26,cyan,2,start,start+arc*progress);
      if(!view.minimal)plate(x,y+66,'재장전    '+left.toFixed(1)+'s',cyan,12);
    }
    const age=game.time-p.hurt;
    if(age<.85){
      const a=p.bearing-cam.yaw-Math.PI*.5;
      g.globalAlpha=1-age/.85;ring(x,y,88,'#f3503b',6,a-.31,a+.31);g.globalAlpha=1;
    }
    if(p.health<31){
      const v=g.createRadialGradient(x,y,h*.28,x,y,Math.max(w,h)*.58);
      v.addColorStop(0,'#b51f1200');v.addColorStop(1,'#b51f1266');rect(0,0,w,h,v);
    }
  }
  function strategy(game,death){
    rect(0,0,w,h,'#071320d9');
    const width=Math.max(1,Math.min(w*.9,(h-168)*4/3,1120));
    const box=activeMap={x:(w-width)/2,y:(h-width*.75)*.5,width,height:width*.75};
    if(width<80)return;
    rect(box.x-2,box.y-2,width+4,box.height+4,'#617683');
    layout(game,box,'map');
    const link=death?surgeRally(game):null;
    const option=game.squadSpawn&&link;
    const title=death?'재출격까지 '+Math.ceil(game.player.respawn-game.time)+'초   /   '+
      (option?link.mate.name+' 합류':game.spawnPoint().name):'전술 지도   /   A 분대';
    if(link){
      const x=box.x+box.width*(.5+link.x/1600),y=box.y+box.height*(.5+link.z/1200);
      ring(x,y,13,option?gold:'#a5ff99',2);ring(x,y,8,ink);text('8',x,y,12,option?gold:'#a5ff99');
    }
    text(title,w/2,box.y-44,21,white);
    text(death?'B  로드아웃    ·    1 – 7  아군 거점    ·    0  본부    ·    8  분대 합류'+(game.squadSpawn?' 선택됨':'')+(link?'  /  '+link.mate.name:'  /  안전한 대원 대기'):'거점 클릭 또는 1 – 7로 분대 집결   ·   다시 선택하면 해제',w/2,box.y-17,13,cyan,'center',700,w*.94);
    text('◆ 아군 거점      + 보급·구조      ○ 지뢰      ▪ 차량'+(game.surge.id>=0?'      ○ '+game.zones[game.surge.id].code+' 격전지':''),w/2,box.y+box.height+24,13,muted,'center',700,w*.96);
    if(death&&!game.player.revived){
      const helper=game.actors.find(a=>a.patient===game.player);
      plate(w*.5,box.y+box.height+58,helper?helper.name+' 구조 중   '+Math.ceil(helper.aid/SURGE.aid*100)+'%':'아군 구조 대기 중','#a5ff99',13);
    }
    if(!death)plate(w*.5,box.y+box.height+58,'M   /   Esc    전장 복귀',gold,14);
  }
  function scores(game,page=0){
    rect(0,0,w,h,'#041018ee');
    const size=Math.min(1.42,w/1190,h/656);
    const offset=page*32;
    g.save();g.translate(w*.5,h*.5);g.scale(size,size);
    text('FRONTLINE   /   '+map.rules.title,-566,-291,19,white,'left',900);
    text(timer(game.remaining),0,-291,24,white);
    text('64  VS  64     ·     '+(offset+1)+' – '+(offset+32)+'위',566,-291,16,gold,'right');
    let mine;
    for(const side of [0,1]){
      const x=side?12:-568,tint=team(side),list=frontRanking(game,side);
      if(!side)mine=list.indexOf(game.player)+1;
      const live=list.reduce((n,a)=>n+Number(a.alive),0);
      rect(x,-259,556,39,side?'#532e23':'#0e3f46');rect(x,-260,556,2,tint);
      text(FRONT.team[side]+'   '+(game.siege?.defend===side?game.control[side]+'/4':Math.ceil(game.tickets[side])),x+14,-240,22,tint,'left',900);
      text('거점  '+game.control[side]+'    '+(game.siege?game.siege.attack===side?'공격':'수비':'격전지  '+game.surge.wins[side])+'     생존  '+live+' / 64',x+543,-239,14,white,'right');
      for(let i=0;i<2;i++){
        const X=x+i*280;
        for(const [label,dx] of [['#',17],['대원',36],['처치',102],['탈락',139],['점령',174],['구조',207],['점수',251]])
          text(label,X+dx,-200,12,muted,dx===36?'left':'center');
        for(let j=0;j<16;j++){
          const pos=offset+i*16+j,a=list[pos],y=j*26-174;
          const self=a===game.player,mate=!side&&!a.squad;
          rect(X,y-12,276,24,self?'#e7c069':mate?'#205158':j%2?'#142938':'#10232f');
          if(mate&&!self)rect(X,y-12,3,24,cyan);
          text(pos+1,X+17,y,12,self?ink:muted);
          text((a.alive?'':'× ')+a.name,X+36,y,14,self?ink:a.alive?tint:muted,'left',800,60);
          const col=self?ink:a.alive?white:muted;
          text(a.kills,X+102,y,13,col);text(a.deaths,X+139,y,13,col);
          text(a.captures,X+174,y,13,col);text(a.rescues,X+207,y,13,col);
          text(Math.round(a.points),X+251,y,14,col);
        }
      }
    }
    text('내 순위  '+mine+' / 64      '+Math.round(game.player.points)+' 점',-565,277,15,gold,'left');
    for(const i of [0,1]){
      rect(i*88-85,261,82,32,page===i?gold:'#254251');
      text(i?'33 – 64':'1 – 32',i*88-44,277,14,page===i?ink:white);
    }
    text('휠 또는 ← →   페이지 이동      TAB   닫기',565,277,14,white,'right');
    g.restore();
  }
  // World geometry handles occlusion. The glow is only composited for
  // bursts visible from the camera and is attenuated for reduced motion.
  // Scale only the transparent cloud layer. Edges, sparks, flying panels,
  // character models, terrain and UI stay at their own native resolution.
  // The browser can composite this low-resolution transparent layer directly.
  // Keep the full-size HUD separate so particles never soften its labels.
  const haze=smokeLayer||saltCanvas(1,1),veil=haze.getContext('2d');
  function showHaze(on){
    if(smokeLayer&&Boolean(smokeLayer.hidden)===on)smokeLayer.hidden=!on;
  }
  const lightTiles=[];
  function radiance(ion){
    const n=Number(ion);
    if(lightTiles[n])return lightTiles[n];
    const c=lightTiles[n]=saltCanvas(192,192),p=c.getContext('2d');
    const grad=p.createRadialGradient(96,96,0,96,96,96);
    grad.addColorStop(0,ion?'#bcfeff':'#fff6a3');
    grad.addColorStop(.4,ion?'#51bdf2a5':'#ff803a9d');
    grad.addColorStop(1,'#ff621000');
    p.fillStyle=grad;p.fillRect(0,0,192,192);
    return c;
  }
  function arcGlow(game,cam,view){
    const age=(game.animationTime??game.time)-game.player.blast;
    if(age>.18&&!game.bolts.length)return;
    g.save();g.globalCompositeOperation='lighter';
    const gain=view.motion?(view.dim?.58:.87):.25;
    if(game.player.launcher&&age>=0&&age<.18){
      const k=(1-age/.18)**2,r=h*(.067+.054*k);
      const x=w/2+(view.left?-1:1)*h*.08,y=h*.607;
      g.globalAlpha=gain*k;
      g.drawImage(radiance(true),x-r,y-r,2*r,2*r);
    }
    for(const q of game.bolts){
      const pt=saltProject(cam,w,h,q);
      if(!pt||pt.d>185||pt.x<0||pt.x>w||pt.y<0||pt.y>h||!map.clear(cam.x,cam.y,cam.z,q.x,q.y,q.z))continue;
      const r=Math.min(h*.095,Math.max(7,pt.f*.86));
      g.globalAlpha=gain;
      g.drawImage(radiance(true),pt.x-r,pt.y-r,2*r,2*r);
      if(q.owner.id===game.player.id&&age>=0&&age<.23&&game.player.launcher){
        const f=Math.min(1,age/.23);
        const x=w/2+(view.left?-1:1)*h*.08,y=h*.607;
        g.globalAlpha=gain*(1-f);
        line(x+(pt.x-x)*f,y+(pt.y-y)*f,pt.x,pt.y,'#4de5ff',3.4);
        line(x+(pt.x-x)*f,y+(pt.y-y)*f,pt.x,pt.y,'#e1fffe',1.3);
      }
    }
    g.restore();
  }
  function bloom(game,cam,view,graphics){
    const bursts=graphics.blasts.visible;
    const calm=view.effects==='calm'||view.motion===0;
    const low=view.quality==='low'||view.scale<.85;
    if(!bursts.length){showHaze(false);return;}
    const budget=graphics.gpu?(low?140000:view.effects==='cinema'?448000:360000):(bursts.length>5||view.scale<.9?53800:82000);
    const pixelBudget=!graphics.gpu&&view.scale<.85?42000:budget;
    const scale=Math.min(1,Math.sqrt(pixelBudget/(w*h)));
    const sw=Math.ceil(w*scale),sh=Math.ceil(h*scale);
    if(haze.width!==sw||haze.height!==sh){haze.width=sw;haze.height=sh;}
    veil.setTransform(sw/w,0,0,sh/h,0,0);
    veil.clearRect(0,0,w,h);
    let smoke=false;
    for(const {f,pt,age} of bursts){
      if(f.type!=='ion'&&fire(veil,game,cam,view,w,h,f,age,g,bursts.length,pt))smoke=true;
    }
    if(smokeLayer)showHaze(smoke);
    else if(smoke)g.drawImage(haze,0,0,w,h);
    let lit=false;
    for(const {f,pt:a,age} of bursts){
      if(f.type==='fall'||age>.68||a.d>180)continue;
      const r=Math.max(13,Math.min(h*.62,a.f*(f.type!=='ion'?11:6)));
      if(!lit){
        lit=true;g.save();g.globalCompositeOperation='lighter';
      }
      g.globalAlpha=(1-age/.68)**2*(calm?.10:view.dim?.48:.78);
      g.drawImage(radiance(f.type==='ion'),a.x-r,a.y-r,r*2,r*2);
    }
    if(lit)g.restore();
  }
  function paint(game,cam,view,graphics,width,height,scene=game){
    w=width;h=height;g=front;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    g.clearRect(0,0,w,h);activeMap=null;
    if(view.overview||view.board||view.map||!game.player.alive)showHaze(false);
    if(view.overview)return;
    if(view.board){scores(game,view.scorePage);return;}
    if(view.map||!game.player.alive){strategy(game,!game.player.alive);return;}
    const small=w<900||h<555;
    plumes(g,scene,cam,view,w,h);
    bloom(scene,cam,view,graphics);
    frontWeather(g,scene,cam,view,w,h);
    graphics.overlay(g,game,view,w,h);arcGlow(scene,cam,view);
    pointers(game,cam,view);crosshair(game,view,cam);
    top(game,Math.min(1,w/480,small?.74:1));
    guide(game,cam,small);status(game,small,view);
    if(view.stats&&graphics.metrics){
      const m=graphics.metrics,x=small?10:23,y=small?15:111;
      rect(x,y,180,60,panel);
      text(view.fps+' FPS   ·   P95 '+(view.p95||0).toFixed(1)+' ms',x+10,y+13,12,gold,'left',700,161);
      text((graphics.gpu?'WebGL 2':'CPU')+'   '+m.width+' × '+m.height,x+10,y+30,11,muted,'left');
      text('처리 '+(view.work||0).toFixed(1)+' ms  ·  3D '+(view.world||0).toFixed(1)+' ms',
        x+10,y+46,11,cyan,'left',700,161);
    }
  }
  return {preview,paint,primeSmoke:fire.prime,select:(x,y)=>locate(x,y,activeMap),
    startAt:(x,y)=>locate(x,y,{x:0,y:0,width:chart.width,height:chart.height})};
}
