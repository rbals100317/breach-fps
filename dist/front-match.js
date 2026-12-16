import {frontStride,frontStrideReset,frontSteering} from './front-control.js';
import {mirageInit,mirageFleet,mirageDeploy,mirageGoal,mirageReserve,mirageCapture} from './mirage-siege.js';
import {FRONT_ROSTER} from './front-roster.js';
import {SURGE,SURGE_AI,surgeStart,surgeTick,surgeLaunch,surgeFly,surgeAid,surgeRally} from './front-surge.js';
import {SALT_CRASH} from './front-structures.js';
import {SALT,saltRandom} from './saltwind.js';
import {FRONT_ARMS,FRONT_MAIN,FRONT_SIDE} from './front-kit.js';
import {frontLoad,frontReserve,frontSplit,frontArrival,frontDetour} from './front-flow.js';
import {frontDig} from './front-earth.js';
import {frontBurst,frontOrdnance,frontFire,frontDriverBot,frontCrash,frontCharge} from './front-drive.js';

// All timers use the fixed simulation clock. The visual layer only reads state.
export const FRONT={
  step:1/30,tickets:900,seconds:720,respawn:6,
  rides:{
    scout:{name:'정찰 버기',hp:540,speed:35,seats:2,r:1.65,h:1.83,perk:'경기관총 · 고속 질주'},
    carrier:{name:'장갑 수송차',hp:1240,speed:23,seats:5,r:2.28,h:2.62,perk:'중기관총 · 재보급'},
    medic:{name:'구급차',hp:825,speed:27,seats:3,r:2.04,h:2.55,perk:'긴급 구호 · 자동 치료'},
    vector:{name:'벡터 전차',hp:1840,speed:19,seats:3,r:2.37,h:2.79,perk:'주포 · 보조 아크'}
  },
  arc:{charges:3,reach:176,recovery:2.7,cycle:3.4},
  team:['TIDE','EMBER'],squads:FRONT_ROSTER.letters,teamSize:FRONT_ROSTER.teamSize
};
export class FrontMatch {
  constructor(map,{seed=563,spawn=1,ride='scout',weapon='ar',side='pistol',gadget='c4',difficulty='normal',auto=false}={}){
    this.map=map;map.restore();this.random=saltRandom(seed);
    this.time=0;this.tick=0;this.auto=auto;this.winner=null;this.tickets=[FRONT.tickets,FRONT.tickets];
    this.ai=SURGE_AI[difficulty]||SURGE_AI.normal;
    this.squadSpawn=false;this.surge=surgeStart();this.bolts=[];
    this.zones=map.rules.zones.map(p=>{
      const owner=p.id===3?-1:p.id<3?0:1;
      return {...p,y:map.height(p.x,p.z),owner,bar:owner<0?0:owner?1:-1,count:[0,0],busy:false};
    });
    this.shells=[];this.chargesOnMap=[];this.fx=[];this.orbs=[];this.events=[];this.mines=[];this.boxes=[];this.depots=[];
    this.control=[3,3];this.command=-1;this.orderUntil=0;this.alert='';this.alertUntil=0;
    this.stats={rescues:0,caps:0,downs:0,rides:0,arrivals:0,devices:0,detonations:0,craters:0,c4:0,dynamite:0,cannons:0,mounted:0,rams:0,impacts:0,runovers:0,arcs:0,wrecks:0,throws:0,sections:0,collapsed:0,crashes:0,packs:0,healing:0};
    this.ride=ride;this.spawnId=spawn;
    if(map.desert)mirageInit(this);
    this.loadout=FRONT_MAIN.includes(weapon)?weapon:'ar';
    this.sidearm=FRONT_SIDE.includes(side)?side:'pistol';
    this.gadget=gadget==='dynamite'?gadget:'c4';
    const {teamSize,unit,lanes}=FRONT_ROSTER;
    this.actors=Array.from({length:FRONT_ROSTER.total},(_,id)=>{
      const team=Math.floor(id/teamSize),squad=Math.floor((id%teamSize)/unit),bot=id!==0||auto;
      return {id,bot,team,squad,name:bot?FRONT.squads[squad]+'-'+(id%unit+1):'YOU',
        kills:0,deaths:0,rescues:0,vehicles:0,contacts:0,captures:0,healing:0,points:0,car:null,target:null,alive:false,
        slot:bot?'ar':weapon,goal:-1,orderAt:0,focusUntil:0,role:id%unit,respawn:0};
    });
    this.player=this.actors[0];this.cars=[];
    for(const p of [...this.zones,...this.map.rules.bases]){
      const point=this.point(p,3,11,12);
      this.depots.push({...point,id:p.id??-1,team:p.id===undefined?(p.x<0?0:1):-1});
    }
    if(this.siege){
      mirageFleet(this,FRONT.rides);mirageDeploy(this,auto);
      this.events.length=0;return;
    }
    for(let team=0;team<2;team++){
      const dir=team?-1:1;
      for(let j=0;j<3;j++){
        const zone=this.zones[team?[6,4,5][j]:j];
        for(const [i,type] of ['scout','carrier','medic','vector'].entries()){
          const x=zone.x-dir*(12+12*Math.floor(i/2)),z=zone.z+dir*(i%2?-4:4);
          const car={id:this.cars.length,team,type,base:zone.id,home:{x,z},riders:[],
            hp:0,yaw:team?Math.PI:0,speed:0,wait:0,driver:null,...FRONT.rides[type]};
          car.top=FRONT.rides[type].speed;car.max=FRONT.rides[type].hp;
          this.cars.push(car);this.resetCar(car);
        }
      }
    }
    // Give the player's selected vehicle a clear lane out of the depot.
    if(!auto&&FRONT.rides[ride]){
      const pick=this.cars.find(c=>!c.team&&c.type===ride&&c.base===spawn);
      const lead=this.cars.find(c=>!c.team&&c.type==='scout'&&c.base===spawn);
      if(pick&&lead&&pick!==lead){
        [pick.home,lead.home]=[lead.home,pick.home];
        for(const c of [pick,lead]){c.x=c.home.x;c.z=c.home.z;c.y=map.height(c.x,c.z);}
      }
    }
    for(const a of this.actors){
      const i=lanes[a.squad]<0?1:lanes[a.squad]>0?2:0;
      const z=this.zones[a.team?[6,4,5][i]:i];
      this.spawn(a,!auto&&!a.team&&!a.squad?this.spawnPoint():z,true);
    }
    const p=this.player;
    if(!auto&&!FRONT.rides[ride]){
      const d=this.cars.find(c=>c.base===this.spawnId&&!c.team);
      if(d){p.x=d.x+1.2;p.z=d.z+4.55;p.y=map.height(p.x,p.z);d.savedUntil=10;}
      if(map.trench&&spawn===1){
        p.x=-197;p.z=-152;p.y=map.height(p.x,p.z);p.yaw=0;
      }
    }
    if(!auto&&FRONT.rides[ride]){
      const c=this.cars.find(v=>!v.team&&v.type===ride&&v.base===this.spawnId);
      if(c)this.board(p,c);
    }
    for(let team=0;team<2;team++){
      const fleet=this.cars.filter(c=>c.team===team&&!c.savedUntil);
      for(let k=0;k<FRONT.squads.length;k++){
        const first=team*teamSize+k*unit,squad=this.actors.slice(first,first+unit);
        let c=squad[0].car;
        if(!c){
          const ride=FRONT_ROSTER.rides[k],base=squad[0].home;
          if(!squad[0].bot||!ride)continue;
          c=fleet.find(v=>v.base===base&&!v.driver&&v.type===ride)||
            fleet.find(v=>v.base===base&&!v.driver);
          if(c)this.board(squad[0],c);
        }
        if(c)for(const bot of squad.slice(1))this.board(bot,c);
      }
    }
    this.events.length=0;
  }
  get remaining(){return Math.max(0,FRONT.seconds-this.time);}
  get finished(){return this.winner!==null;}
  get focus(){
    if(this.command>=0&&this.orderUntil>this.time)return this.zones[this.command];
    if(this.siege){
      let target=this.zones[this.siege.open[0]??6];
      for(const id of this.siege.open){
        const z=this.zones[id];
        if(this.distance(z,this.player)<this.distance(target,this.player))target=z;
      }
      return target;
    }
    if(this.surge.id>=0)return this.zones[this.surge.id];
    const p=this.player;
    let best=Infinity,target=this.zones[3];
    for(const z of this.zones){
      if(z.owner===p.team&&!z.busy)continue;
      const d=Math.hypot(p.x-z.x,p.z-z.z);
      if(d<best){target=z;best=d;}
    }
    return target;
  }
  point(around,r=2,lo=5,hi=24){
    for(let i=0;i<48;i++){
      const t=this.random()*Math.PI*2,d=lo+this.random()*(hi-lo);
      const x=around.x+d*Math.cos(t),z=around.z+d*Math.sin(t);
      if(!this.map.blocked(x,z,r))return {x,z,y:this.map.height(x,z)};
    }
    return {x:around.x,z:around.z,y:this.map.height(around.x,around.z)};
  }
  emit(kind,who,other=null,value=0){
    if(this.events.length<120)this.events.push({kind,who,other,value,time:this.time});
  }
  effect(type,origin,life,extra={}){
    // Keep bursts visible even in a busy sector. Retire the cheapest
    // tracer or dust mote first. No effect lives beyond the match.
    if(this.fx.length>=112){
      const i=this.fx.findIndex(f=>f.type==='line'||f.type==='dust'||f.type==='hit');
      if(i<0&&['line','dust','hit'].includes(type))return;
      this.fx.splice(Math.max(0,i),1);
    }
    this.fx.push({type,x:origin.x,y:origin.y,z:origin.z,team:origin.team,start:this.time,life,...extra});
  }
  note(text,duration=2){
    this.alert=text;this.alertUntil=this.time+duration;
  }
  distance(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
  order(id){
    if(this.finished||!this.zones[id])return;
    this.command=this.command===id?-1:id;this.orderUntil=this.time+75;
    this.note(this.command===-1?'분대 지시 해제':'A 분대 집결  ·  '+this.zones[id].code+'  '+this.zones[id].name);
    for(const a of this.actors.slice(1,4))a.orderAt=0;
  }
  pickSpawn(id){
    if(this.player.alive||this.finished)return false;
    const zone=this.zones[id];
    if(id!==-1&&(!zone||zone.owner!==0||zone.busy))return false;
    this.squadSpawn=false;this.spawnId=id;return true;
  }
  toggleSquadSpawn(){
    if(this.player.alive||this.finished||this.player.bot)return false;
    this.squadSpawn=!this.squadSpawn;
    return true;
  }
  redeploy(a){
    if(a.bot&&this.siege&&mirageReserve(this,a))return;
    if(a.bot&&this.siege?.defend===a.team&&a.role<2){
      const post=this.zones[this.assign(a)];
      const pt={x:post.x+this.map.dir*77,z:post.z};
      if(!this.map.blocked(pt.x,pt.z,2)){
        this.spawn(a,pt);return;
      }
    }
    if(a.bot){this.spawn(a,this.safeSite(a,this.zones[this.assign(a)]));return;}
    const chosen=this.squadSpawn,spot=chosen?surgeRally(this):null;
    this.squadSpawn=false;
    if(spot){
      this.spawn(a,this.spawnPoint(),false,spot);
      this.note(spot.mate.name+' 근처에서 분대 합류',1.7);
    }else{
      this.spawn(a,this.spawnPoint());
      if(chosen)this.note('분대 합류 불가   ·   '+this.spawnPoint().name+' 출격',1.9);
    }
  }
  spawnPoint(){
    const sel=this.zones[this.spawnId];
    return sel&&sel.owner===0&&!sel.busy?sel:this.map.rules.bases[0];
  }
  spawn(a,site,first=false,rally=null){
    if(!a.bot)frontStrideReset(a);
    let pt=rally?{x:rally.x,y:rally.y,z:rally.z}:this.point(site,1.1,4,first?20:23);
    // Distribute reinforcements around occupied depots. Never displace a
    // confirmed squad rally, which already checked vehicle and foot clearance.
    if(!rally)for(let k=0;k<12;k++){
      if(!this.cars.some(c=>c.hp>0&&(pt.x-c.x)**2+(pt.z-c.z)**2<(c.r+1.2)**2)&&
         !this.actors.some(b=>b!==a&&b.alive&&!b.car&&(pt.x-b.x)**2+(pt.z-b.z)**2<2.56))break;
      pt=this.point(site,1.1,5,24);
    }
    const yaw=rally?rally.mate.yaw:a.team?Math.PI:0;
    Object.assign(a,pt,{yaw,pitch:0,alive:true,health:100,car:null,home:site.id??-1,shield:this.time+(first?2:3.2),
      launcher:false,raised:-10,blast:-10,queued:false,revived:false,patient:null,aid:0,
      reactAt:0,threat:null,respawn:0,cool:0,reload:0,move:0,step:0,vy:0,jump:0,crouch:false,hit:-100,hurt:-100,fire:-100,
      slowed:0,target:null,goal:-1,orderAt:0,way:null,navAt:0,stall:0,detours:0,pack:2,mines:2,grenades:2,gadget:this.gadget,special:{c4:1,dynamite:2},specialAt:0,burst:0,ramAt:0,throwAt:0,charges:FRONT.arc.charges,arcAt:this.time+(a.bot?4:0),dropAt:0,
      medicAt:0,refill:0,atDepot:false,healed:-100,inCarUntil:0,slot:a.bot?'ar':this.loadout,kit:{},locker:{}});
    for(const w of [a.slot,this.sidearm])a.kit[w]=a.locker[w]={mag:FRONT_ARMS[w].mag,stock:FRONT_ARMS[w].reserve};
    if(!first){
      // Keep spare vehicles in use after the opening convoy. A returning
      // driver may choose a team motor pool instead of the closest flag.
      if(a.bot&&a.role<2&&this.random()<.85){
        const pool=this.cars.filter(c=>c.team===a.team&&!c.driver&&c.hp>0&&(!c.fixed||this.siege?.open.includes(c.base))&&
          this.time-c.left>4&&c.savedUntil<=this.time&&this.distance(c,this.player)>25&&
          (this.distance(c,this.map.rules.bases[a.team])<55||this.zones.some(z=>z.owner===a.team&&!z.busy&&this.distance(c,z)<48)));
        if(pool.length)this.board(a,pool[Math.floor(this.random()*pool.length)]);
      }
      if(!a.bot&&!rally&&this.ride!=='foot'){
        const c=this.cars.find(v=>!v.team&&(v.model||v.type)===this.ride&&v.hp>0&&!v.driver&&this.distance(site,v)<51);
        if(c)this.board(a,c);
      }
      this.emit('spawn',a);
      if(!a.bot)this.note((site.code||'HQ')+'  ·  재출격',1.6);
    }
  }
  resetCar(c){
    let at=c.home;
    if(c.retired)return;
    if(!c.fixed&&(this.zones[c.base].owner!==c.team||this.zones[c.base].busy||
       this.cars.some(v=>v!==c&&v.hp>0&&this.distance(at,v)<6)))
      at=this.point(this.map.rules.bases[c.team],3,8,40);
    c.x=at.x;c.z=at.z;c.y=this.map.height(c.x,c.z);c.hp=c.max;c.driver=null;c.riders.length=0;
    c.steer=0;c.speed=0;c.yaw=c.team?Math.PI:0;c.wait=0;c.crashAt=0;c.slowed=0;c.left=this.time;c.hurt=-100;c.arcAt=0;c.savedUntil=0;c.odometer=0;
    c.turret=c.yaw;c.tilt=-.015;c.flash=-50;c.heat=0;c.overheat=0;c.mainAt=0;c.bumpAt=0;
  }
  nearby(a){
    let found=null,d=6.5;
    for(const c of this.cars){
      if(c.team!==a.team||c.hp<=0||c.driver&&(!c.driver.bot||Math.abs(c.speed)>3))continue;
      const r=this.distance(a,c);
      if(r<d&&this.map.clear(a.x,a.y+1.5,a.z,c.x,c.y+1.5,c.z)){found=c;d=r;}
    }
    return found;
  }
  board(a,c){
    if(!c||a.car||!a.alive||c.hp<=0||a.team!==c.team||c.riders.length>=c.seats)return false;
    if(!a.bot)frontStrideReset(a);
    if(!c.driver){c.steer=0;c.driver=a;}
    a.launcher=a.queued=a.crouch=false;a.patient=null;a.aid=0;
    a.burst=0;c.riders.push(a);a.car=c;a.jump=a.vy=a.reload=0;a.yaw=c.yaw;a.pitch=0;
    a.inCarUntil=this.time+3;a.way=null;a.navAt=0;a.stall=0;
    this.syncCrew(c);this.emit('board',a,c);this.stats.rides++;
    return true;
  }
  exit(a){
    const c=a.car;if(!c)return;
    const seat=c.riders.indexOf(a);
    c.riders.splice(seat,1);a.car=null;
    const leaving=c.driver===a;
    if(leaving){c.driver=null;c.steer=0;c.speed=0;c.left=this.time;}
    let pt=null;
    const free=(x,z)=>!this.map.blocked(x,z,.67)&&
      !this.actors.some(b=>b!==a&&b.alive&&!b.car&&Math.hypot(b.x-x,b.z-z)<1.45)&&
      !this.cars.some(v=>v!==c&&v.hp&&Math.hypot(v.x-x,v.z-z)<v.r+.8);
    for(const sign of [1,-1]){
      const x=c.x-Math.sin(c.yaw)*(c.r+.95)*sign,z=c.z+Math.cos(c.yaw)*(c.r+.95)*sign;
      if(free(x,z)){pt={x,z,y:this.map.height(x,z)};break;}
    }
    for(let i=0;!pt&&i<28;i++){
      const q=this.point(c,.75,c.r+1.25,c.r+4);if(free(q.x,q.z))pt=q;
    }
    Object.assign(a,pt||this.point(c,.75,c.r+1,c.r+4));
    a.yaw=c.yaw;a.pitch=0;a.inCarUntil=this.time+5;
    a.navAt=0;a.orderAt=0;a.way=null;a.move=0;
    if(leaving)while(c.riders.length)this.exit(c.riders[c.riders.length-1]);
    this.emit('exit',a,c);
  }
  toggleRide(){
    const p=this.player;if(!p.alive||this.finished)return;
    if(p.car){p.car.savedUntil=this.time+9;this.exit(p);this.note('하차 완료',1);return;}
    const c=this.nearby(p);
    if(c){
      if(c.driver)this.exit(c.driver);
      if(this.board(p,c)){this.note(c.name+'  ·  '+c.perk);return;}
    }
    this.note('가까운 아군 차량이 없습니다');
  }
  syncCrew(c){
    for(const a of c.riders){
      a.x=c.x;a.y=c.y;a.z=c.z;a.move=Math.abs(c.speed);
      if(a.bot)a.yaw=c.yaw;
    }
  }
  toggleLauncher(){
    const p=this.player;
    if(this.finished||!p.alive||p.car||p.bot)return false;
    p.burst=0;p.launcher=!p.launcher;p.queued=false;p.reload=0;p.cool=this.time+.23;
    p.raised=this.time;p.patient=null;p.aid=0;
    this.emit('equip',p);
    return true;
  }
  changeLoadout(main,side,gadget){
    if(this.finished||!FRONT_MAIN.includes(main)||!FRONT_SIDE.includes(side)||!['c4','dynamite'].includes(gadget))return false;
    const p=this.player,prior=p.slot===this.sidearm,switched=this.loadout!==main||this.sidearm!==side;
    this.loadout=main;this.sidearm=side;this.gadget=p.gadget=gadget;
    // Preserve spent magazines across changes, even when returning to an
    // earlier choice. Keep the active inventory small and refill at depots.
    if(switched){
      p.kit={};
      for(const w of [main,side]){
        const cfg=FRONT_ARMS[w];
        p.kit[w]=p.locker[w]??={mag:cfg.mag,stock:cfg.reserve};
      }
      p.slot=prior?side:main;p.reload=p.burst=0;p.launcher=p.queued=false;
      p.cool=Math.max(p.cool,this.time+.28);p.fire=-100;
    }
    this.note('로드아웃 변경   ·   '+FRONT_ARMS[main].name+' / '+FRONT_ARMS[side].name);
    return true;
  }
  special(){return frontCharge(this);}
  change(key){
    const a=this.player;
    if(!a.alive||a.car||!a.kit[key]||(!a.launcher&&a.slot===key)||this.finished)return;
    a.burst=0;a.launcher=a.queued=false;a.slot=key;a.reload=0;a.cool=this.time+.23;
  }
  fill(a){
    if(!a.alive||a.car||a.launcher||a.reload||this.finished)return;
    const k=a.kit[a.slot],w=FRONT_ARMS[a.slot];
    if(k.mag<w.mag&&k.stock){a.burst=0;a.reload=this.time+w.reload;this.emit('reload',a);}
  }
  use(a,type){
    if(!a.alive||this.finished)return false;
    if(a.car||a.jump>.05){
      if(!a.bot)this.note(a.car?'하차 후 사용할 수 있습니다':'착지 후 사용할 수 있습니다',1.2);
      return false;
    }
    if(type==='pack'){
      if(!a.pack||this.time<a.medicAt){
        if(!a.bot)this.note(a.pack?'의료 가방 준비 중':'아군 보급소에서 가방을 보충하세요');return false;
      }
      a.pack--;a.medicAt=this.time+4;
      const box={x:a.x,y:a.y,z:a.z,team:a.team,owner:a,life:24,hp:220};
      this.boxes.push(box);this.stats.packs++;this.emit('pack',a,box);
      if(!a.bot)this.note('의료 가방  ·  주변 아군 회복 중');
      return true;
    }
    if(type!=='mine')return false;
    if(!a.mines||this.time<a.dropAt){
      if(!a.bot)this.note(a.mines?'지뢰 준비 중':'아군 보급소에서 지뢰를 보충하세요');return false;
    }
    if(this.mines.some(m=>this.distance(m,a)<4)){
      if(!a.bot)this.note('주변에 이미 지뢰가 있습니다');return false;
    }
    a.mines--;a.dropAt=this.time+5;
    this.mines.push({x:a.x,y:a.y,z:a.z,team:a.team,owner:a,life:84,ready:this.time+.78});
    this.stats.devices++;this.emit('mine',a);if(!a.bot)this.note('지뢰 설치 완료');
    return true;
  }
  heal(a,amount,owner){
    const d=Math.min(amount,100-a.health);
    if(d<=0||!a.alive)return 0;
    a.health+=d;a.healed=this.time;
    if(owner&&owner!==a){owner.healing+=d;owner.points+=d*.45;this.stats.healing+=d;}
    return d;
  }
  support(dt){
    for(const m of this.mines){
      m.life-=dt;
      if(m.life<=0||this.time<m.ready)continue;
      for(const a of this.actors){
        if(!a.alive||m.team===a.team||a.shield>this.time||a.car&&a.car.driver!==a)continue;
        if(Math.abs(a.x-m.x)>4||this.distance(m,a)>(a.car?a.car.r+1.03:1.63)||a.jump>.6)continue;
        if(!this.map.clear(m.x,m.y+.75,m.z,a.x,a.y+.85,a.z))continue;
        m.life=0;this.stats.detonations++;
        frontBurst(this,m.owner,m,'mine',a.car||a);
        break;
      }
    }
    for(const b of this.boxes){
      b.life-=dt;
      for(const a of this.actors){
        if(!a.alive||a.team!==b.team||a.health>=100||b.hp<=0||b.life<=0||Math.abs(a.x-b.x)>10||this.distance(a,b)>10)continue;
        if(!this.map.clear(a.x,a.y+1,a.z,b.x,b.y+.55,b.z))continue;
        b.hp-=this.heal(a,Math.min(18*dt,b.hp),b.owner);
      }
    }
    if(this.mines.length)this.mines=this.mines.filter(m=>m.life>0);
    if(this.boxes.length)this.boxes=this.boxes.filter(b=>b.life>0&&b.hp>0);
    for(const a of this.actors){
      if(!a.alive)continue;
      let reload=false;
      for(const d of this.depots){
        if((d.id<0?d.team:this.zones[d.id].owner)!==a.team||Math.abs(d.x-a.x)>10||this.distance(d,a)>10)continue;
        reload=true;
        if(a.car)a.car.hp=Math.min(a.car.max,a.car.hp+dt*12/a.car.riders.length);
        if(this.time-a.hurt>2)this.heal(a,dt*12);
      }
      for(const c of this.cars){
        if(!c.driver||c.team!==a.team||c.type==='scout'||Math.abs(c.x-a.x)>16||this.distance(a,c)>16)continue;
        if(c.type==='medic')this.heal(a,dt*8,c.driver);
        if(c.type==='carrier')reload=true;
      }
      a.atDepot=reload;
      if(reload&&a.refill<=this.time){
        a.refill=this.time+12;a.pack=2;a.mines=2;a.special.c4=1;a.special.dynamite=2;a.charges=FRONT.arc.charges;a.grenades=2;
        for(const key of Object.keys(a.locker))a.locker[key].stock=FRONT_ARMS[key].reserve;
      }
    }
  }
  fracture(block,x,z,who,reason,full=false){
    if(this.finished||!block)return false;
    // Preserve the pieces present at this instant. A follow-up collapse
    // must not put a roof back over an already opened passage.
    const remnants=this.map.blocks[block.index]?.parts;
    const state=this.map.breakAt(block,x,z,full);
    if(!state)return false;
    const origin={x:state.x,y:state.y,z:state.z};
    if(!state.full&&(block.type==='hall'||block.type==='cargo')){
      const axis=state.w>=state.d?'x':'z',width=axis==='x'?'w':'d';
      const left=this.map.blocks[state.id].parts;
      state[width]-=left.reduce((sum,v)=>sum+v[width],0);
      const center=state[axis];
      origin[axis]=center-left.reduce((sum,v)=>sum+(v[axis]-center)*v[width],0)/state[width];
    }
    if(remnants?.length===1)state.h=remnants[0].h;
    const first=this.map.blocks[state.id].parts[0];
    const base=first?.type==='stump'?first.h:0;
    this.effect('fall',origin,state.full?3.8:2.45,{...state,...origin,shape:block.type,
      remnants,base,seed:state.id,team:who.team});
    this.emit('fall',who,origin,state.full?2:1);
    if(state.full)this.stats.collapsed++;else this.stats.sections++;
    if(reason==='drive')this.stats.crashes++;
    if(who===this.player)this.note(state.full?'건물 붕괴   /   통로 개방':'일부 파손   /   구조물 손상',1.3);
    return true;
  }
  // An impact sphere follows an authored arc between two game coordinates.
  // Construction of the visual curve is independent of the effect radius.
  toss(a=this.player){
    if(!a.alive||this.finished)return false;
    if(a.car||!a.grenades||a.throwAt>this.time){
      if(!a.bot)this.note(a.car?'하차 후 사용할 수 있습니다':a.grenades?'충격 수류탄 준비 중':'보급소에서 충격 수류탄을 보충하세요');
      return false;
    }
    let end=this.map.surface(a,a.yaw,a.pitch,34);
    // Keep incidental arena changes concentrated around contested flags.
    if(a.bot&&!end.block&&this.zones[a.goal]?.busy){
      const block=this.map.near(a.x,a.z).find(b=>b.type!=='rock'&&this.distance(a,b)<29);
      if(block)end=this.map.surface(a,Math.atan2(block.z-a.z,block.x-a.x),0,34);
    }
    a.grenades--;a.throwAt=this.time+2.5;a.shield=0;
    const orb={owner:a,x:a.x,y:a.y+a.jump+1.38,z:a.z,start:this.time,end,duration:.52};
    this.orbs.push(orb);this.emit('toss',a);this.stats.throws++;return true;
  }
  land(orb){
    const {owner:a,end:e}=orb;
    const origin={x:e.x,y:e.y,z:e.z,team:a.team};
    this.effect('burst',origin,1.91,{seed:a.id});
    this.emit('burst',a,origin);
    // Resolve contact against current geometry. An earlier impact may have
    // already cleared this piece, in which case we never hit it twice.
    let nearest=null,gap=5.4;
    for(const b of this.map.near(e.x,e.z)){
      if(b.type==='rock')continue;
      const x=Math.max(0,Math.abs(e.x-b.x)-b.w/2),z=Math.max(0,Math.abs(e.z-b.z)-b.d/2);
      const d=Math.hypot(x,z,Math.max(0,e.y-b.y-b.h));
      if(d<gap){gap=d;nearest=b;}
    }
    if(nearest){
      const x=Math.max(nearest.x-nearest.w/2,Math.min(nearest.x+nearest.w/2,e.x));
      const z=Math.max(nearest.z-nearest.d/2,Math.min(nearest.z+nearest.d/2,e.z));
      this.fracture(nearest,x,z,a,'sphere');
    }
    for(const target of this.actors){
      if(!target.alive||target.team===a.team||target.car&&target.car.driver!==target)continue;
      const d=Math.hypot(target.x-e.x,target.z-e.z,target.y+1-e.y);
      if(d>=7||!this.map.clear(e.x,e.y+.48,e.z,target.x,target.y+1,target.z))continue;
      this.hurt(target,Math.round(78*(1-d/7)),a);
    }
    frontDig(this,origin,'orb');
  }
  // Only the Vector interface and simulated crew use selection.
  arcTarget(a=this.player,yaw=a.yaw,pitch=a.pitch){
    if(!a.alive||this.finished||!a.car&&!a.bot||a.car&&a.car.type!=='vector')return null;
    const mounted=!!a.car,range=a.bot?(mounted?99:80):FRONT.arc.reach;
    const co=Math.cos(yaw),si=Math.sin(yaw),eye=a.y+a.jump+(mounted?2.85:a.crouch?1.12:1.65);
    let best=null,score=Infinity;
    for(const c of this.cars){
      if(c.team===a.team||c.hp<=0||a.bot&&!c.driver||c.driver?.shield>this.time)continue;
      const dx=c.x-a.x,dz=c.z-a.z,d2=dx*dx+dz*dz;
      if(d2>range*range)continue;
      const front=co*dx+si*dz,side=co*dz-si*dx;
      const d=Math.sqrt(d2),h=c.y+c.h*.56;
      const error=Math.abs(side)/(d||1);
      if(!a.bot&&(front<=0||Math.abs(side)>c.r+front*(mounted?.26:.14)||
        Math.abs(Math.atan2(h-eye,d)-pitch)>(mounted?.44:.155)+c.h/(d+1)))continue;
      const value=a.bot?d:d*.002+error+(c.driver?0:.19);
      if(value>=score||!this.map.clear(a.x,eye,a.z,c.x,h,c.z))continue;
      best=c;score=value;
    }
    return best;
  }
  arc(a=this.player,yaw=a.yaw,pitch=a.pitch){
    if(!a.alive||this.finished)return false;
    const c=a.car;
    const fail=msg=>{if(!a.bot)this.note(msg,1.25);return false;};
    if(c&&c.type!=='vector')return fail('E로 하차 후 X로 아크 런처 장착');
    if(!c&&!a.charges)return fail('아군 보급소에서 아크를 충전하세요');
    if((c||a).arcAt>this.time)return fail('아크 충전 중');
    if(!c){
      if(!a.bot)return surgeLaunch(this,a,yaw,pitch,FRONT.arc);
      // Signal a CPU cast before it leaves. Sample a direction only once,
      // then resolve against the very same moving world as a local cast.
      if(a.reload||a.launcher)return false;
      const mark=this.arcTarget(a);
      if(!mark)return false;
      a.launcher=true;a.raised=this.time;a.move=0;
      a.yaw=Math.atan2(mark.z-a.z,mark.x-a.x);
      a.pitch=Math.atan2(mark.y+mark.h*.56-a.y-(a.crouch?1.12:1.65),this.distance(mark,a));
      return true;
    }
    const target=this.arcTarget(a,yaw,pitch);
    const impact=(target||a.bot)?null:this.map.surface(a,yaw,pitch,FRONT.arc.reach);
    if(!target&&(!impact?.block||impact.block.type==='rock'))return fail('화면 중앙에 차량이나 건물이 없습니다');
    c.arcAt=this.time+(a.bot?8+this.random()*4:FRONT.arc.cycle);
    a.shield=0;a.hit=this.time;a.contacts++;
    this.stats.arcs++;
    const from={x:a.x,y:a.y+a.jump+2.8,z:a.z,team:a.team};
    if(!target){
      this.effect('arc',from,.33,{u:impact.x,h:impact.y,v:impact.z});
      this.effect('ion',impact,.87);
      this.emit('arc',a,impact);frontDig(this,impact,'arc');
      return this.fracture(impact.block,impact.x,impact.z,a,'arc');
    }
    this.effect('arc',from,.33,{u:target.x,h:target.y+1.2,v:target.z});
    this.effect('ion',target,.87);
    this.emit('arc',a,target);
    frontDig(this,target,'arc');this.drain(target,a.bot?182:325,a);
    if(!a.bot&&target.hp>0)this.note('아크 적중   /   '+target.name+'   '+Math.ceil(target.hp)+' HP',1.35);
    return true;
  }
  drain(c,damage,source,self=false){
    if(!c||c.hp<=0||(!self&&source.team===c.team)||c.driver?.shield>this.time||this.finished)return;
    c.hp=Math.max(0,c.hp-damage);c.hurt=this.time;
    for(const p of c.riders){p.hurt=this.time;p.bearing=Math.atan2(source.z-p.z,source.x-p.x);}
    if(c.hp>0)return;
    frontDig(this,c,'wreck');this.effect('wreck',c,4.8,{yaw:c.yaw,seed:c.id});
    this.emit('wreck',source,c);this.stats.wrecks++;
    const crew=[...c.riders];
    if(c.driver)this.exit(c.driver);
    c.wait=this.time+21;
    if(!self){source.points+=65;source.vehicles++;}
    if(source===this.player&&!self)this.note(c.name+' 파괴   +65');
    for(const b of crew){
      b.slowed=this.time+1.7;this.hurt(b,45,source);
      if(b===this.player&&b.alive)this.note('차량 파괴   /   자동 하차');
    }
  }
  hurt(target,damage,source){
    if(!target?.alive||target.team===source.team||target.shield>this.time||this.finished)return;
    if(target.car){this.drain(target.car,damage*(target.car.type==='vector'?.32:.72),source);return;}
    target.threat=source;target.hurt=this.time;target.bearing=Math.atan2(source.z-target.z,source.x-target.x);
    target.health=Math.max(0,target.health-damage);
    if(target.health>0)return;
    target.alive=target.launcher=target.queued=false;
    target.burst=target.reload=target.aid=0;target.patient=null;target.respawn=this.time+FRONT.respawn;target.deaths++;source.kills++;source.points+=100;
    this.stats.downs++;if(target.team!==this.siege?.defend)this.tickets[target.team]=Math.max(0,this.tickets[target.team]-1);
    this.emit('down',source,target);
    if(target===this.player){
      this.squadSpawn=false;
      const best=this.safeSite(target,this.focus);
      this.spawnId=best.id??-1;
    }
  }
  visible(a,b){
    return this.map.clear(a.x,a.y+a.jump+(a.crouch?1.12:1.65),a.z,
      b.x,b.y+b.jump+(b.car?b.car.h*.54:b.crouch?.81:1.27),b.z);
  }
  shoot(a,ads=false){
    if(!a.alive||a.car||a.launcher||a.reload||a.cool>this.time||this.finished)return;
    const k=a.kit[a.slot],w=FRONT_ARMS[a.slot];
    if(!k.mag){a.burst=0;this.fill(a);return;}
    k.mag--;a.fire=this.time;a.cool=this.time+(a.bot?this.ai.interval+this.random()*this.ai.jitter:w.rate);a.shield=0;
    if(w.burst){
      a.burst=Math.min(k.mag,a.burst?a.burst-1:w.burst-1);
      if(a.burst)a.cool=this.time+.064;
    }
    if(w.scatter){this.scatter(a,ads);if(!k.mag)this.fill(a);return;}
    const eye=a.y+(a.crouch?1.12:1.65)+a.jump;
    let b=null,hit=false,range=w.scope?625:392;
    const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw);
    if(a.bot){
      b=a.target;
      if(b?.alive&&this.visible(a,b)){
        range=this.distance(a,b);
        const acc=(b.car?this.ai.driver:this.ai.accuracy)*(b.bot?1:this.ai.player)*Math.max(.28,1-range/190);
        hit=this.random()<acc;
      }
    }else{
      for(const e of this.actors){
        if(!e.alive||e.team===a.team||e.car&&e.car.driver!==e)continue;
        const x=e.x-a.x,z=e.z-a.z,d=x*ca+z*sa;
        if(d<=0||d>=range)continue;
        const radius=e.car?.85*e.car.r:.5;
        if(Math.abs(z*ca-x*sa)>radius+d*(ads?.001:.0022))continue;
        const y=eye+Math.tan(a.pitch)*d-e.y-e.jump;
        if(y<-.04||y>(e.car?e.car.h:e.crouch?1.35:1.91))continue;
        if(!this.map.clear(a.x,eye,a.z,e.x,e.y+e.jump+y,e.z))continue;
        b=e;range=d;hit=true;
      }
    }
    const beam={x:a.x,y:eye-.15,z:a.z,team:a.team};
    this.effect('line',beam,.105,{u:hit?b.x:a.x+ca*range,v:hit?b.z:a.z+sa*range,h:hit?b.y+b.jump+1:eye+Math.tan(a.pitch)*range});
    this.emit('shot',a);
    if(hit&&b?.alive&&b.shield<=this.time){
      if(!a.bot)a.hit=this.time;
      this.hurt(b,a.bot?this.ai.power:w.damage,a);
      this.effect('hit',{x:b.x,y:b.y+1,z:b.z,team:b.team},.21);
    }
    if(!k.mag)this.fill(a);
  }

  scatter(a,ads){
    const eye=a.y+a.jump+(a.crouch?1.12:1.65),w=FRONT_ARMS[a.slot];
    const counts=new Map();
    for(let i=0;i<9;i++){
      const angle=i*2.4,width=(ads?.023:.048)*Math.sqrt(i/8);
      const yaw=a.yaw+width*Math.cos(angle),pitch=a.pitch+width*Math.sin(angle);
      const ca=Math.cos(yaw),sa=Math.sin(yaw);
      let hit=null,range=66;
      for(const b of this.actors){
        if(!b.alive||b.team===a.team||b.car&&b.car.driver!==b)continue;
        const x=b.x-a.x,z=b.z-a.z,d=x*ca+z*sa;
        if(d<=0||d>=range||Math.abs(z*ca-x*sa)>(b.car?b.car.r:.52))continue;
        const y=eye+Math.tan(pitch)*d;
        if(y<b.y+b.jump||y>b.y+b.jump+(b.car?b.car.h:b.crouch?1.36:1.91)||
            !this.map.clear(a.x,eye,a.z,b.x,y,b.z))continue;
        range=d;hit=b;
      }
      if(hit)counts.set(hit,(counts.get(hit)||0)+w.damage);
      this.effect('line',{x:a.x,y:eye-.1,z:a.z,team:a.team},.091,
        {u:a.x+ca*range,h:eye+Math.tan(pitch)*range,v:a.z+sa*range});
    }
    for(const [b,n] of counts)if(b.shield<=this.time){
      a.hit=this.time;this.hurt(b,n,a);this.effect('hit',{x:b.x,y:b.y+1,z:b.z},.22);
    }
    this.emit('shot',a);
  }
  safeSite(a,goal){
    let best=this.map.rules.bases[a.team],score=Infinity;
    for(const z of this.zones){
      if(z.owner!==a.team||z.busy)continue;
      const d=this.distance(z,goal);
      if(d<score){best=z;score=d;}
    }
    return best;
  }
  assign(a){
    if(a.team===0&&a.squad===0&&this.command!==-1&&this.orderUntil>this.time)return this.command;
    if(this.siege)return frontSplit(this,a,mirageGoal(this,a));
    if(this.surge.id>=0&&(a.squad===2||a.squad===3))return this.surge.id;
    const lane=FRONT_ROSTER.lanes[a.squad],load=frontLoad(this).lane;
    let score=-Infinity,id=3;
    for(const z of this.zones){
      if(z.owner===a.team&&!z.busy)continue;
      const r=this.distance(a,z);
      const value=(Math.sign(z.z)===lane?470:0)+(z.busy?115:0)+(z.owner===a.team?140:0)
        -r*.72-z.count[a.team]*5+(a.goal===z.id?85:0)+this.random()*50
        -Math.max(0,load[7*a.team+z.id]-12)*9+Math.min(110,z.count[1-a.team]*9);
      if(value>score){score=value;id=z.id;}
    }
    return id;
  }
  steer(a,dt,throttle,turn,boost,brake=false){
    if(a.car?.fixed)return 0;
    const c=a.car;
    if(!c||c.driver!==a)return;
    const slow=c.slowed>this.time;
    const previous=c.speed;
    const limit=c.top*(slow?.28:1)*(boost?1.2:1);
    const desired=brake?0:throttle*(throttle<0?.47:1)*limit;
    const accel=brake?45:throttle===0?11:desired*c.speed<0?29:boost?17:13;
    c.speed+=Math.max(-accel*dt,Math.min(accel*dt,desired-c.speed));
    const steering=(c.speed<-.8?-1:1)*dt*(a.bot?turn*3.7:frontSteering(c,turn,dt));
    c.yaw+=steering;a.yaw=c.yaw;
    const d=c.speed*dt;
    const dx=Math.cos(c.yaw)*d,dz=Math.sin(c.yaw)*d;
    if(Math.abs(c.speed)*3.6>=SALT_CRASH.chip&&this.time>=c.crashAt){
      const x=c.x+dx,z=c.z+dz,block=this.map.solid(x,z,c.r);
      if(block){
        const normal=Math.abs(c.x-block.x)>=block.w/2+c.r?Math.abs(dx):Math.abs(dz);
        if(normal>=Math.abs(d)*.45&&this.fracture(block,x,z,a,'drive',Math.abs(c.speed)*3.6>=SALT_CRASH.collapse)){
          c.speed*=.31;c.crashAt=this.time+1.15;
        }
      }
    }
    const floor=c.y;
    const moved=this.map.move(c,dx,dz,c.r);
    if(moved>.04&&Math.abs(c.y-floor)>.2)c.speed*=Math.max(.79,1-.1*Math.abs(c.y-floor));
    if((moved<Math.abs(d)*.36||c.crashAt===this.time+1.15)&&Math.abs(previous)>10&&c.bumpAt<=this.time){
      c.bumpAt=this.time+.94;this.stats.impacts++;
      this.drain(c,Math.round((Math.abs(previous)-8)*3.4),a,true);
      this.emit('bump',a,c);
      if(!c.hp)return moved;
    }
    if(moved<Math.abs(d)*.35)c.speed*=.34;
    c.odometer=(c.odometer||0)+moved*Math.sign(d);
    this.syncCrew(c);
    if(moved>.04&&Math.abs(c.speed)>7&&(this.tick+c.id)%4===0&&this.map.roadDistance(c.x,c.z)>0)
      this.effect('dust',c,.74);
    return moved;
  }
  human(a,dt,input){
    const x=input.forward||0,z=input.right||0;
    if(a.car){
      const c=a.car,heading=c.yaw;
      this.steer(a,dt,x,z,input.fast,input.jump);
      if(!a.car)return;
      // Zoom holds the view in world space while the driver steers.
      c.turret=(input.ads||input.independent?heading:c.yaw)+(input.orbit||0);c.tilt=(input.tilt||0)-.015;
      if(input.fire||input.tap)frontFire(this,a,c.turret,c.tilt);
      return;
    }
    a.yaw=input.yaw??a.yaw;a.pitch=input.pitch??a.pitch;
    frontStride(this.map,a,input,dt,this.time);
    if(surgeAid(this,a,input.aid&&!input.fire&&!input.fast&&!input.jump,dt,FRONT.tickets)){a.queued=false;return;}
    if(a.launcher){
      if(input.tap)a.queued=true;
      if(a.queued&&this.time+1e-6>=a.raised+SURGE.draw){a.queued=false;this.arc(a);}
    }else if(a.burst||input.tap||input.fire&&FRONT_ARMS[a.slot].auto)this.shoot(a,input.ads);
  }
  scan(a){
    const prior=a.target,vision=(a.car?.fixed?257:this.siege&&a.car?.type==='vector'?194:this.ai.vision)**2;
    a.target=null;
    let d=vision;
    for(let i=a.team?0:FRONT.teamSize,stop=i+FRONT.teamSize;i<stop;i++){
      const b=this.actors[i];
      if(!b.alive||b.shield>this.time||b.car&&b.car.driver!==b)continue;
      const dx=a.x-b.x,dz=a.z-b.z,r=dx*dx+dz*dz;
      if(r>vision)continue;
      const rank=r*(a.car?.fixed&&b.car ? .3 : 1)*(b===a.threat&&this.time-a.hurt<1.8?.54:b===prior?.78:1);
      if(rank>=d||!this.visible(a,b))continue;
      d=rank;a.target=b;
    }
    if(a.target&&prior!==a.target)a.reactAt=this.time+this.ai.react+(a.id%4)*.018;
  }
  bot(a,dt){
    if(a.car&&a.car.driver!==a)return;
    if(a.orderAt<=this.time){
      const last=a.goal;
      a.goal=this.assign(a);frontReserve(this,a);a.orderAt=this.time+2.2+this.random()*2.7;
      if(a.goal!==last){a.way=null;a.navAt=0;}
    }
    const aim=this.zones[a.goal],near=this.distance(a,aim);
    if(a.launcher){
      const age=this.time-a.raised;
      if(age<.4)return;
      if(a.blast<a.raised){
        surgeLaunch(this,a,a.yaw,a.pitch,FRONT.arc);
        a.arcAt=this.time+8+this.random()*4;
      }
      if(age<.72)return;
      a.launcher=false;
    }
    if(a.car)frontDriverBot(this,a);
    if(a.car?.fixed)return;
    if(!a.car&&(a.id+this.tick)%this.ai.scan===0)this.scan(a);
    if(!a.car&&a.role===1&&(a.patient||(this.tick+a.id)%9===0)){
      const safe=!a.target?.alive||this.distance(a,a.target)>55;
      if(surgeAid(this,a,safe&&this.time-a.hurt>1.1,dt,FRONT.tickets)){
        a.crouch=true;a.move=0;return;
      }
    }
    if((a.car?.type==='vector'||(!a.car&&a.role===3))&&
       (a.id+this.tick)%23===0&&(a.car||a).arcAt<=this.time&&this.arc(a)&&!a.car)return;
    if(a.car){
      const c=a.car;
      if(c.type==='vector'&&near<22&&c.hp>=55&&aim.owner!==a.team){this.steer(a,dt,0,0,false,true);return;}
      if(near<22||c.hp<55||a.stall>2.6||(c.type!=='vector'&&a.role===0&&a.id%8===0&&this.time>=a.inCarUntil&&
          this.actors.some(b=>b.car&&b.car.driver===b&&b.team!==a.team&&this.distance(a,b)<63))){

        this.stats.arrivals+=near<22?1:0;
        this.exit(a);a.stall=0;return;
      }
      if(!a.way||this.time>=a.navAt||this.distance(a,a.way)<5){
        a.way=this.map.route(a,a.goal,c.r);a.navAt=this.time+.23;
      }
      const yaw=Math.atan2(a.way.z-a.z,a.way.x-a.x)-c.yaw;
      const diff=Math.atan2(Math.sin(yaw),Math.cos(yaw));
      const lane=(a.id%5-2)*.035;
      const moved=this.steer(a,dt,Math.abs(diff)>1.04?0:Math.max(.22,1-Math.abs(diff)),Math.max(-1,Math.min(1,(diff+lane)*3.6)),false,Math.abs(diff)>1.04);
      a.stall=moved<.03?a.stall+dt:0;
      return;
    }
    if((this.tick+a.id)%15===0){
      if(a.role===1&&a.grenades===2&&near<38&&a.target?.alive&&
         this.time>=a.throwAt&&this.distance(a,a.target)>16&&this.random()<.038)this.toss(a);
      if(a.health<66&&a.pack&&!this.boxes.some(b=>b.team===a.team&&this.distance(a,b)<8))
        this.use(a,'pack');
      if(a.role===2&&near<30&&a.mines&&this.random()<.28)this.use(a,'mine');
      if(near>86&&a.inCarUntil<this.time){
        const c=this.cars.find(v=>v.team===a.team&&v.hp>0&&this.distance(a,v)<11&&
          (!v.driver&&(!v.savedUntil||v.savedUntil<this.time)||v.driver===this.player&&v.riders.length<v.seats&&Math.abs(v.speed)<6));
        if(c&&this.board(a,c))return;
      }
    }
    const fighting=a.target?.alive&&a.target.shield<=this.time&&
      (!a.target.car||a.target.car.driver===a.target)&&this.distance(a,a.target)<this.ai.vision+2;
    a.crouch=!!fighting&&near<19&&(a.health<60||a.role===1);
    if(fighting){
      const b=a.target,r=this.distance(a,b);
      a.yaw=Math.atan2(b.z-a.z,b.x-a.x);
      a.pitch=Math.atan2(b.y-a.y-.4,r);
      if(a.cool<=this.time&&a.reactAt<=this.time){
        if(!a.kit.ar.stock&&!a.kit.ar.mag)a.kit.ar.stock=60;
        this.shoot(a);
      }
    }
    // Offset the last few metres so troops don't stack on one flag.
    if(!a.way||a.navAt<=this.time||a.way.arrival===undefined&&this.distance(a,a.way)<1.5){
      if(near<21){
        const epoch=Math.floor((this.time+a.squad*.31)/8);
        if(a.way?.arrival!==a.goal||a.way.period!==epoch||this.map.blocked(a.way.x,a.way.z,.54))
          a.way=frontArrival(this,a,aim);
      }else a.way=this.map.route(a,a.goal,.68);
      a.navAt=this.time+(a.way.arrival===undefined ? .34 : .82+.035*a.role);
    }
    const angle=Math.atan2(a.way.z-a.z,a.way.x-a.x);
    if(!fighting)a.yaw=angle;
    const close=near<21&&a.way.arrival===a.goal&&this.distance(a,a.way)<1.35;
    const speed=(close?0:fighting?a.crouch?3.3:5.5:8.5+.24*(a.id%7))*(a.slowed>this.time?.4:1);
    const stride=speed*dt,wiggle=fighting?(near<30?.98:.46)*Math.sin(a.id+this.time*2.6):.078*((a.id%5)-2);
    const moved=this.map.move(a,Math.cos(angle+wiggle)*stride,Math.sin(angle+wiggle)*stride);
    a.stall=moved<.02&&speed>0?a.stall+dt:0;
    if(a.stall>.39){
      a.way=frontDetour(this.map,a,angle);
      a.navAt=this.time+.64;a.stall=0;
    }
    a.move=moved/dt;a.step+=moved*1.75;
  }
  // Separate nearby silhouettes and give meeting convoys room to pass.
  // Passengers share their vehicle's position until an exit is requested.
  separate(){
    const {actors,cars,map}=this;
    for(let i=0;i<cars.length;i++){
      const c=cars[i];if(c.hp<=0)continue;
      for(let j=i+1;j<cars.length;j++){
        const b=cars[j],dx=b.x-c.x,dz=b.z-c.z;
        if(b.hp<=0||Math.abs(dx)>6||Math.abs(dz)>6)continue;
        const gap=(b.r+c.r)*.88,d=Math.hypot(dx,dz);
        if(d>=gap)continue;
        const push=(gap-d)*.55;
        const x=d?dx/d:0,z=d?dz/d:1;
        frontCrash(this,c,b,x,z);if(!c.hp)break;if(!b.hp)continue;
        if(!c.fixed)map.move(c,-x*push,-z*push,c.r);
        if(!b.fixed)map.move(b,x*push,z*push,b.r);
        this.syncCrew(c);this.syncCrew(b);
      }
    }
    for(let i=0;i<actors.length;i++){
      const a=actors[i];
      if(a.car||!a.alive)continue;
      for(const c of cars){
        const x=a.x-c.x;if(Math.abs(x)>4||c.hp<=0)continue;
        const z=a.z-c.z;if(Math.abs(z)>4)continue;
        const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw);
        const f=x*cos+z*sin,s=z*cos-x*sin,w=c.r+.98,l=.59*c.r+.59;
        if(Math.abs(f)<w&&Math.abs(s)<l){
          if(c.driver&&a.team!==c.team&&a.shield<=this.time&&a.ramAt<=this.time&&
              c.speed*f>0&&Math.abs(c.speed)>6.4&&Math.abs(f)>w*.58&&a.jump<.74){
            a.ramAt=this.time+.9;
            this.hurt(a,Math.round((Math.abs(c.speed)-4)*7.5),c.driver);
            c.driver.hit=this.time;this.stats.runovers++;this.emit('bump',c.driver,c);
            if(!a.alive)break;
          }
          const side=w-Math.abs(f)>l-Math.abs(s);
          const dx=side?0:Math.sign(f||1)*(w-Math.abs(f));
          const dz=side?Math.sign(s||1)*(l-Math.abs(s)):0;
          map.move(a,cos*dx-sin*dz,cos*dz+sin*dx);
        }
      }
      for(let j=i+1;j<actors.length;j++){
        const b=actors[j],dx=a.x-b.x;
        if(Math.abs(dx)>.94||b.car||!b.alive)continue;
        const dz=a.z-b.z;if(Math.abs(dz)>.94)continue;
        const d=Math.hypot(dx,dz);
        if(d<.94){
          const k=(.94-d)*(a.bot?.5:1),x=d?k*dx/d:k,z=d?k*dz/d:0;
          if(a.bot)map.move(a,x,z);
          map.move(b,-x,-z);
        }
      }
    }
  }
  capture(dt){
    if(this.siege)return mirageCapture(this,dt);
    let blue=0,red=0;
    for(const z of this.zones){
      const count=z.count;
      count[0]=count[1]=0;
      for(const a of this.actors){
        if(a.alive&&Math.abs(z.x-a.x)<this.map.rules.radius&&this.distance(a,z)<this.map.rules.radius)count[a.team]++;
      }
      z.busy=z.owner<0?!!(count[0]&&count[1]):count[1-z.owner]>0;
      const prev=z.owner;
      if(!count[0]||!count[1]){
        const side=count[0]?-1:count[1]?1:prev<0?0:prev?1:-1;
        const rate=count[0]+count[1]?(.09+.045*Math.min(4,count[0]+count[1])):.053;
        if(side)z.bar=Math.max(-1,Math.min(1,z.bar+side*rate*dt));
        else z.bar-=Math.sign(z.bar)*Math.min(Math.abs(z.bar),rate*dt);
        if(z.bar<=-1)z.owner=0;
        else if(z.bar>=1)z.owner=1;
        else if((prev===0&&z.bar>=0)||(prev===1&&z.bar<=0))z.owner=-1;
      }
      if(z.owner!==prev){
        if(z.owner>=0){
          this.stats.caps++;
          for(const a of this.actors)if(a.alive&&a.team===z.owner&&this.distance(a,z)<this.map.rules.radius){
            a.captures++;a.points+=160;
          }
        }
        this.emit('zone',z,null,z.owner);
      }
      if(z.owner===0)blue++;else if(z.owner===1)red++;
    }
    this.control=[blue,red];
    if(blue!==red){
      const t=blue>red?1:0;
      this.tickets[t]=Math.max(0,this.tickets[t]-dt*(.44+.34*Math.abs(blue-red)));
    }
  }
  step(input={}){
    if(this.finished)return;
    const dt=FRONT.step;
    this.time=++this.tick*dt;
    if(this.command>=0&&this.time>=this.orderUntil){
      this.command=-1;
      for(const a of this.actors.slice(1,4))a.orderAt=0;
    }
    for(const c of this.cars){
      if(c.heat&&this.time-c.flash>.2)c.heat=Math.max(0,c.heat-dt*(c.overheat>this.time?.52:.31));
      if((c.hp<=0&&this.time>=c.wait)||(!c.driver&&c.hp>0&&this.time-c.left>38&&
        this.distance(c,c.home)>32&&this.distance(this.player,c)>35&&c.savedUntil<this.time))this.resetCar(c);
    }
    for(let n=0;n<this.actors.length;n++){
      const a=this.actors[(n+this.tick)%this.actors.length];
      if(!a.alive){
        if(this.time>=a.respawn){
          this.redeploy(a);
        }
        continue;
      }
      if(a.reload&&a.reload<=this.time){
        const k=a.kit[a.slot],delta=Math.min(FRONT_ARMS[a.slot].mag-k.mag,k.stock);
        a.reload=0;k.stock-=delta;k.mag+=delta;
      }
      if(a.bot)this.bot(a,dt);
      else this.human(a,dt,input);
    }
    this.separate();
    if(this.bolts.length)surgeFly(this,dt);
    for(let i=this.orbs.length-1;i>=0;i--){
      const orb=this.orbs[i];
      if(this.time-orb.start>=orb.duration){
        this.orbs.splice(i,1);this.land(orb);
      }
    }
    if(this.chargesOnMap.length||this.shells.length)frontOrdnance(this,dt);
    this.map.advanceRoutes();
    if(this.tick%3===0){
      this.support(dt*3);this.capture(dt*3);
      if(!this.siege)surgeTick(this,dt*3,this.map.rules.radius);
    }
    let live=0;
    for(const f of this.fx)if(this.time-f.start<f.life)this.fx[live++]=f;
    this.fx.length=live;
    if(!this.siege&&(this.tickets[0]<=0||this.tickets[1]<=0||this.remaining<=0)){
      const d=Math.ceil(this.tickets[0])-Math.ceil(this.tickets[1]);
      this.winner=d===0?-1:d>0?0:1;
      this.emit('end',this.player,null,this.winner);
    }
  }
}

