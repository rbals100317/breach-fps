// The first request in a tick rebuilds reservations. They are derived
// state, kept outside the save graph. Later changes update counts in place.
const frontAssignments=new WeakMap();
export function frontLoad(game){
  let flow=frontAssignments.get(game);
  if(!flow){
    flow={tick:-1,lane:new Uint8Array(14),member:new Int8Array(128)};
    frontAssignments.set(game,flow);
  }
  if(flow.tick!==game.tick){
    flow.tick=game.tick;
    flow.lane.fill(0);flow.member.fill(-1);
    for(const b of game.actors)if(b.alive&&b.goal>=0){
      flow.member[b.id]=b.goal;
      flow.lane[7*b.team+b.goal]++;
    }
  }
  return flow;
}
export function frontReserve(game,a){
  const {lane,member}=frontLoad(game),old=member[a.id];
  if(old===a.goal)return;
  if(old>=0)lane[a.team*7+old]--;
  if(a.goal>=0)lane[a.team*7+a.goal]++;
  member[a.id]=a.goal;
}
// Four squads keep both lanes active while others respond to pressure.
export function frontSplit(game,a,id){
  const {open,defend}=game.siege;
  if(open.length!==2||!open.includes(id)||a.squad<4)return id;
  const counts=frontLoad(game).lane;
  function score(i){
    const p=game.zones[i],need=p.count[1-a.team]-p.count[a.team];
    return need*4.8-counts[a.team*7+i]*2.15-Math.min(750,game.distance(a,p))*.039
      +(a.goal===i?14:0)+(i===id?6:0)+(a.team===defend?p.progress*19:0);
  }
  const other=open[0]===id?open[1]:open[0];
  return score(other)>score(id)?other:id;
}
// An edit can cross a segment even when neither end is in the changed
// patch. Retire just those reservations; keep orders and other squads.
export function frontRefreshWays(game,x,z,radius){
  for(const a of game.actors){
    if(!a.alive||!a.bot||!a.way||a.car&&a.car.driver!==a)continue;
    const dx=a.way.x-a.x,dz=a.way.z-a.z,u=x-a.x,v=z-a.z;
    const t=Math.max(0,Math.min(1,(u*dx+v*dz)/Math.max(.001,dx*dx+dz*dz)));
    const gap=radius+(a.car?.r??.68);
    if((u-t*dx)**2+(v-t*dz)**2>gap*gap)continue;
    a.way=null;a.navAt=0;a.stall=0;
  }
}

// Keep the global flow fields. Only evaluate the next few metres around
// an edited tile. All alternatives advance along the intended route, so a
// deep bowl cannot trap an agent in an endless series of sideways steps.
export function frontGroundWay(map,a,way,r){
  const earth=map.earth;
  if(!earth?.count||!way)return way;
  const ux=way.x-a.x,uz=way.z-a.z,len=Math.hypot(ux,uz);
  if(len<4)return way;
  const reach=Math.min(12,len),dx=ux/len,dz=uz/len;
  const X=a.x+dx*reach,Z=a.z+dz*reach;
  const i=(a.x+800)/100|0,j=(a.z+600)/100|0;
  const k=(X+800)/100|0,l=(Z+600)/100|0;
  const tiles=earth.tiles;
  if(!(tiles[i+16*j]||tiles[k+16*j]||tiles[i+16*l]||tiles[k+16*l]))return way;
  const n=Math.ceil(reach),base=earth.sample(a.x,a.z);
  function cost(vx,vz,check){
    let previous=base,total=0;
    for(let step=1;step<=n;step++){
      const x=a.x+vx*step/n,z=a.z+vz*step/n;
      if(check&&map.blocked(x,z,r))return Infinity;
      const h=earth.sample(x,z);
      total+=Math.max(0,Math.abs(h-previous)-.22)*2+Math.max(0,-h-.55)*.38;
      previous=h;
    }
    return total;
  }
  let best=cost(dx*reach,dz*reach,false),choice=way;
  if(best<1.2)return way;
  const side=a.id%2?1:-1;
  for(const slope of [.42,-.42,.88,-.88]){
    const run=reach/Math.sqrt(1+slope*slope),offset=side*slope*run;
    const vx=dx*run-dz*offset,vz=dz*run+dx*offset;
    const score=cost(vx,vz,true)+.6+(reach-run)*.61;
    if(score<best){
      best=score;choice={x:a.x+vx,z:a.z+vz};
    }
  }
  return choice;
}

// Inspect a few local candidates only after reaching the flag. Check the
// connecting segment as well as the ground underneath each destination.
export function frontArrival(game,a,p){
  const {map}=game;
  const period=Math.floor((game.time+a.squad*.31)/8);
  const phase=a.squad*2.39996+a.role*1.570796+period*.51+a.team*1.08;
  let best=Infinity,chosen=null;
  for(let i=0;i<6;i++){
    const angle=phase+i*2.39996,r=6+((a.id*7+i*5)%13);
    const x=p.x+Math.cos(angle)*r,z=p.z+Math.sin(angle)*r;
    const dx=x-a.x,dz=z-a.z;
    if(map.blocked(x,z,1.05))continue;
    if(map.earth?.count&&map.earth.sample(x,z)<-.55)continue;
    let score=Math.hypot(dx,dz)*.25+i*1.4+Math.abs(map.height(x,z)-a.y)*1.2;
    if(score>=best)continue;
    let clear=true;
    const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/1.3);
    for(let j=1;j<steps;j++){
      const u=a.x+dx*j/steps,v=a.z+dz*j/steps;
      if(map.blocked(u,v,.56)){clear=false;break;}
      if(map.earth?.count)score+=Math.max(0,-map.earth.sample(u,v)-.6);
      if(score>=best){clear=false;break;}
    }
    if(!clear)continue;
    for(const b of game.cars)if(b.hp>0&&Math.abs(x-b.x)<4&&Math.abs(z-b.z)<4)score+=20;
    for(const b of game.actors)if(b!==a&&b.alive&&!b.car&&b.team===a.team){
      const u=b.way||b;
      if(Math.abs(x-u.x)<2.9&&Math.abs(z-u.z)<2.9)score+=10;
    }
    if(score<best){best=score;chosen={x,z,arrival:p.id,period};}
    if(best<3.3)break;
  }
  return chosen||frontGroundWay(map,a,map.route(a,p.id,.68),.68);
}
export function frontDetour(map,a,angle){
  const handed=(a.id+(a.detours||0))%2?1:-1;
  a.detours=(a.detours||0)+1;
  for(const turn of [1.03,-1.03,1.68,-1.68,2.44,-2.44,Math.PI]){
    const dx=Math.cos(angle+turn*handed),dz=Math.sin(angle+turn*handed);
    if(map.blocked(a.x+dx,a.z+dz,.57)||map.blocked(a.x+2*dx,a.z+2*dz,.62)
      ||map.blocked(a.x+3.2*dx,a.z+3.2*dz,.63))continue;
    return {x:a.x+3.2*dx,z:a.z+3.2*dz};
  }
  return null;
}
