// Mirage has different launch lists for each team. The chassis is the existing
// game control scheme. The model key preserves each vehicle's appearance.
export const MIRAGE_RIDES={
  atlas:{name:'아틀라스 중전차',chassis:'vector',hp:2570,speed:15,seats:3,r:2.39,h:2.91,perk:'중장갑 · 강화 주포',force:1.23},
  orca:{name:'오르카 8륜차',chassis:'carrier',hp:1610,speed:26,seats:6,r:2.38,h:2.72,perk:'8륜 장갑 · 분대 보급'},
  dart:{name:'다트 경장갑차',chassis:'scout',hp:765,speed:32,seats:2,r:1.85,h:1.89,perk:'경장갑 · 속사포'},
  haven:{name:'헤이븐 구난차',chassis:'medic',hp:1180,speed:24,seats:4,r:2.24,h:2.64,perk:'광역 치료 · 구난 장갑'},
  spire:{name:'스파이어 포대',chassis:'vector',hp:1780,speed:0,seats:1,r:2.39,h:2.93,perk:'고정식 · 대차량 아크',fixed:true,force:1.78}
};
const convoy=['atlas','vector','orca','carrier','dart','medic','vector','atlas','orca','scout','haven','vector'];
const patrol=['dart','carrier','medic','scout'];
export const mirageList=defending=>defending?['spire',...patrol,'foot']:['atlas','orca','vector','carrier','dart','scout','haven','medic','foot'];
const sectors=[[3],[4,5],[6],[]];
export function mirageInit(g){
  const {attack}=g.map,defend=1-attack;
  g.siege={attack,defend,stage:0,open:[3],captured:0,history:[],start:0};
  for(const z of g.zones){
    z.owner=z.id<3?attack:defend;z.bar=z.owner?1:-1;
    z.progress=0;z.unlocked=z.id===3;
  }
  if(!g.map.starts.includes(g.spawnId))g.spawnId=g.map.starts[0];
  g.control[attack]=3;g.control[defend]=4;
}
export function mirageFleet(g,rides){
  const {attack,defend}=g.siege;
  function add(team,id,x,z,key){
    const zone=g.zones[id],spec=MIRAGE_RIDES[key]||rides[key],type=spec.chassis||key;
    const home={x:zone.x+g.map.dir*x,z:zone.z+z};
    const c={id:g.cars.length,base:id,home,model:key,type,team,driver:null,riders:[],wait:0,hp:0,...spec,top:spec.speed,max:spec.hp};
    g.cars.push(c);g.resetCar(c);
  }
  for(let i=0;i<3;i++){
    for(let j=0;j<convoy.length;j++)add(attack,i,-8-12*Math.floor(j/4),[-8,8,-24,24][j%4],convoy[j]);
    for(let j=0;j<patrol.length;j++)add(defend,i+3,12,[-8,8,-24,24][j],patrol[j]);
  }
  for(let i=3;i<=6;i++)for(const [x,z] of [[-18,-26],[-18,26],[24,19]])add(defend,i,x,z,'spire');
}
export function mirageDeploy(g,auto){
  const {attack,defend}=g.siege;
  const site=a=>g.zones[a.team===attack?a.squad%3:[3,3,3,4,5,6,3,3][a.squad%8]];
  for(const a of g.actors)g.spawn(a,!auto&&!a.team&&!a.squad?g.spawnPoint():site(a),true);
  if(!auto&&g.ride!=='foot'){
    const picked=g.cars.find(c=>c.team===0&&c.base===g.spawnId&&c.model===g.ride);
    if(picked)g.board(g.player,picked);
  }
  // Assign drivers before passengers. Reserve one complete infantry group
  // per staging sector, and use the remaining seats for squad mates.
  for(let team=0;team<2;team++){
    const actors=g.actors.filter(a=>a.bot&&a.team===team);
    const pool=g.cars.filter(c=>c.team===team);
    const take=(c,seat)=>actors.find(a=>!a.car&&a.home===c.base&&a.role===seat)||
      actors.find(a=>!a.car&&a.home===c.base)||actors.find(a=>!a.car&&a.role===seat)||actors.find(a=>!a.car);
    for(const c of pool){
      if(c.driver)continue;
      if(team===attack&&convoy.indexOf(c.model)>=9&&c.type!=='vector')continue;
      if(team===defend&&!c.fixed&&c.type!=='carrier')continue;
      const a=take(c,0);if(a)g.board(a,c);
    }
    for(const c of pool){
      if(!c.driver||c.fixed)continue;
      const n=c.type==='carrier'?3:c.type==='vector'?2:1;
      while(c.riders.length<n){
        const a=take(c,2);if(!a||!g.board(a,c))break;
      }
    }
  }
}

export function mirageGoal(g,a){
  const {open,stage,defend}=g.siege;
  if(a.team===defend){
    if(stage===0&&a.squad>=12)return 4+(a.squad%2);
    if(stage===1&&a.squad>=14)return 6;
  }
  return open[(a.squad+a.team)%open.length]??6;
}
export function mirageReserve(g,a){
  const s=g.siege;
  if(a.team!==s.defend)return false;
  const c=g.cars.find(c=>c.fixed&&!c.driver&&c.hp>0&&c.savedUntil<=g.time&&s.open.includes(c.base)&&g.distance(g.player,c)>10);
  if(!c)return false;
  g.spawn(a,g.zones[c.base],true);
  return g.board(a,c);
}

function mirageFall(g,z){
  const s=g.siege;
  z.owner=s.attack;z.bar=z.owner?1:-1;z.unlocked=false;z.busy=false;
  g.control[s.attack]++;g.control[s.defend]--;s.captured++;g.stats.caps++;
  g.tickets[s.defend]=g.control[s.defend]*225;
  for(const a of g.actors){
    if(a.alive&&a.team===s.attack&&g.distance(a,z)<g.map.rules.radius){
      a.points+=200;a.captures++;
    }
    a.orderAt=0;a.navAt=0;a.way=null;
  }
  // Lost batteries are retired in place. Never respawn one at the new HQ.
  for(const c of g.cars)if(c.fixed&&c.base===z.id){
    if(c.driver)g.exit(c.driver);
    c.hp=0;c.retired=true;c.wait=Infinity;
  }
  s.history.push({id:z.id,at:g.time});s.open=s.open.filter(i=>i!==z.id);
  if(!s.open.length){
    s.stage++;s.start=g.time;s.open=[...sectors[s.stage]];
    for(const id of s.open)g.zones[id].unlocked=true;
  }
  g.command=-1;
  g.emit('zone',z,null,z.owner);
  if(s.attack===0)g.spawnId=z.id;
  else if(g.spawnId===z.id)g.spawnId=s.open[0]??-1;
  g.note(z.code+(s.attack?' 방어선 돌파당함':' 거점 확보')+(s.open.length?'    /    '+s.open.map(i=>g.zones[i].code).join(' + ')+(s.attack?' 수비':' 공격'):''),3);
}
export function mirageCapture(g,dt){
  const s=g.siege;
  for(const z of g.zones){
    const count=z.count,r=g.map.rules.radius;
    count[0]=count[1]=0;
    for(const a of g.actors)if(a.alive&&Math.abs(a.x-z.x)<r&&g.distance(z,a)<r)count[a.team]++;
    z.busy=count[1-z.owner]>0;
    if(!z.unlocked)continue;
    const push=count[s.attack],hold=count[s.defend];
    const diff=push-hold;
    if(diff>0)z.progress=Math.min(1,z.progress+dt*(.0054+.00086*Math.min(10,diff)));
    else if(!push||diff<0)z.progress=Math.max(0,z.progress-dt*(push?.004:.009));
    z.bar=(s.defend?1:-1)*(1-2*z.progress);
    if(z.progress>=1)mirageFall(g,z);
  }
  g.tickets[s.defend]=g.control[s.defend]*225;
  // A fixed clock doubles as the defender's last line of resistance.
  if(s.stage===3||g.tickets[s.attack]<=0||g.remaining<=0){
    g.winner=s.stage===3?s.attack:s.defend;
    g.emit('end',g.player,null,g.winner);
  }
}
