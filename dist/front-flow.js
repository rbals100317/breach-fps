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
    let score=Math.hypot(dx,dz)*.25+i*1.4+Math.abs(map.height(x,z)-a.y)*1.2;
    if(score>=best)continue;
    let clear=true;
    const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/1.3);
    for(let j=1;j<steps;j++)if(map.blocked(a.x+dx*j/steps,a.z+dz*j/steps,.56)){clear=false;break;}
    if(!clear)continue;
    for(const b of game.cars)if(b.hp>0&&Math.abs(x-b.x)<4&&Math.abs(z-b.z)<4)score+=20;
    for(const b of game.actors)if(b!==a&&b.alive&&!b.car&&b.team===a.team){
      const u=b.way||b;
      if(Math.abs(x-u.x)<2.9&&Math.abs(z-u.z)<2.9)score+=10;
    }
    if(score<best){best=score;chosen={x,z,arrival:p.id,period};}
    if(best<3.3)break;
  }
  return chosen||map.route(a,p.id,.68);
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
