import {FRONT_ROSTER} from './front-roster.js';
import {CAST_COLORS} from './regalia.js';
// Reuse the classic articulated cast within a bounded close-up budget. A
// human in the middle distance becomes part of the shared dynamic stream.
export class SaltCast {
  constructor(world,map,getKit){
    this.world=world;this.map=map;this.getKit=getKit;
    this.floor=(x,z)=>map.height(x,z);
    this.chosen=[];this.list=[];this.slots=new Map();this.active=new Set();
    this.box={x:0,y:0,z:0,w:.88,h:1.24,d:.88};
    this.order=new Float64Array(FRONT_ROSTER.total);
  }
  prime(i){
    if(this.primed?.has(i))return;
    (this.primed??=new Set()).add(i);
    const proxies=[],a=this.getKit().bot(i,i<3,proxies);
    // No raycasting in Frontline. Remove the hidden classic proxies.
    for(const m of proxies)m.removeFromParent();
    a.g.visible=false;this.slots.set(-1-i,a);
  }
  draw(game,cam,sight,quality,scale){
    const {list,box,active,slots,order}=this;
    const low=quality==='low'||scale<.81;
    const budget=low?2:quality==='ultra'?6:4;
    const range=low?19:quality==='ultra'?48:33;
    list.length=0;
    for(const a of game.actors){
      if(!a.alive||a.car||a.launcher||a===game.player)continue;
      box.x=a.x;box.y=a.y+a.jump+1;box.z=a.z;
      const r2=(a.x-cam.x)**2+(box.y-cam.y)**2+(a.z-cam.z)**2;
      if(r2<.45||r2>range*range||sight.check(box)<0)continue;
      order[a.id]=r2*(active.has(a.id)?.8:1);
      list.push(a);
    }
    list.sort((a,b)=>order[a.id]-order[b.id]);
    const chosen=this.chosen;
    chosen.length=0;
    for(const a of list){
      if(chosen.length>=budget)break;
      if(!this.map.clear(cam.x,cam.y,cam.z,a.x,a.y+a.jump+1.47,a.z))continue;
      chosen.push(a);
    }
    // Preserve continuity for actors that stay near the eye. Park one
    // inactive clone per uniform, releasing any further scene references.
    for(const id of active){
      const old=slots.get(id);
      old.g.visible=false;
      if(chosen.includes(old.owner))continue;
      const spare=-1-(id%3+3*old.owner.team);
      slots.delete(id);old.g.removeFromParent();
      old.owner=null;
      if(!slots.has(spare))slots.set(spare,old);
    }
    active.clear();
    for(const a of chosen){
      let rig=slots.get(a.id);
      if(!rig){
        const code=-1-(a.id%3+3*a.team);
        const extras=[];
        rig=slots.get(code)||this.getKit().bot(a.id,!a.team,extras);
        for(const m of extras)m.removeFromParent();
        slots.delete(code);slots.set(a.id,rig);
        this.world.add(rig.g);
        rig.pose={alive:true,lastSeen:-1};
      }
      const p=rig.pose;
      p.x=a.x;p.z=a.z;p.y=a.y+a.jump;p.yaw=-a.yaw-Math.PI*.5;
      p.reloadAt=a.reload;p.move=a.move;p.slot=a.slot;
      const now=game.animationTime??game.time;
      const dt=now-(rig.clock??-1);
      if(dt>.24||dt<0||rig.owner!==a){
        rig.tick({alive:false});rig.g.rotation.y=p.yaw;
      }
      p.crouch=!!a.crouch;
      rig.tick(p,dt>0&&dt<=.24?dt:1/30,now,null,this.floor);
      rig.owner=a;rig.clock=now;active.add(a.id);
    }
    return active;
  }
}

// Tapered sleeves and hinged legs for the lightweight mesh. The axes here
// are local to the actor, so the same gait works in either direction.
function saltSegment(m,x,y,z,X,Y,Z,r,R,color){
  const dx=X-x,dy=Y-y,q=.88/(Math.sqrt(dx*dx+dy*dy)||1);
  const a=dy*q,b=-dx*q;
  const p=m.pos(x+a*r,y+b*r,z),u=m.pos(x,y,z+r),v=m.pos(x-a*r,y-b*r,z),w=m.pos(x,y,z-r);
  const P=m.pos(X+a*R,Y+b*R,Z),U=m.pos(X,Y,Z+R),V=m.pos(X-a*R,Y-b*R,Z),W=m.pos(X,Y,Z-R);
  m.quad(p,u,U,P,color,1.11);m.quad(u,v,V,U,color,.94);
  m.quad(v,w,W,V,color,.72);m.quad(w,p,P,W,color,.84);
  m.quad(P,U,V,W,color,.74);
}

// Ring profiles narrow the sides of the torso, jaw and head. Projected
// normals also cull the hidden half before the software raster stage.
const saltOctagon=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
function castShell(m,x,y,w,d,h,top,shift,c){
  let a,b;
  const rim=[];
  for(let n=0;n<=8;n++){
    const [u,v]=saltOctagon[n&7],P=m.pos(x+w*u,y,d*v),Q=m.pos(x+shift+w*top*u,y+h,d*top*v);
    if(n>0){
      const [U,V]=saltOctagon[n-1],nx=(u+U)*.54,nz=(v+V)*.54;
      if(!m.eye||nx*(m.eyeX-x)+nz*m.eyeZ>-.28||Math.abs(m.eyeY-y)>1.8){
        m.quad(a,P,Q,b,c,.86+.16*(nx*m.cos-nz*m.sin)+.21*(nz*m.cos+nx*m.sin));
      }
    }
    a=P;b=Q;rim.push(Q);
  }
  if(!m.eye||m.eyeY>y+h)for(let i=1;i<7;i++)m.tri(rim[0],rim[i],rim[i+1],c,1.15);
}

export function saltOperator(m,a,fine){
  const variant=a.id%3,style=CAST_COLORS[a.team];
  const {vest,pants,band,trim,edge,pack,lens,accent}=style,cloth=style.suit[variant],gear=0x1b2530;
  const dy=a.crouch?-.407:0,speed=Math.min(1,a.move*.19),phase=Math.sin(a.step);
  const y=dy+.024*Math.sin(a.step*2)*speed,lean=.081*speed-dy*.213;
  const head=lean+.032,h=1.46+y;
  m.setOrigin(a.x,a.y+a.jump,a.z,a.yaw);
  if(fine&&a.jump<.1)m.cone(-.093,.014,-.026,.421,.427,.007,0x353c3d,8);
  if(fine){
    castShell(m,0,.814+y,.154,.235,.195,.86,.018,pants);
    castShell(m,.01,.969+y,.161,.223,.41,1.23,lean,vest);
    castShell(m,lean,1.34+y,.184,.306,.144,.56,.026,cloth);
    castShell(m,head,h,.102,.098,.207,1.41,.012,gear);
    castShell(m,head,1.63+y,.161,.161,.151,.68,-.012,variant===1?pack:cloth);
    m.box(head+.122,1.602+y,0,.074,.083,.234,variant===1?0xb48a6e:lens);
    m.box(head+.16,1.621+y,0,.014,.013,.185,variant===1?gear:edge);
    if(variant===2){
      castShell(m,head,1.651+y,.177,.173,.049,.954,0,gear);
      m.box(head+.165,1.695+y,0,.046,.062,.084,accent);
    }else if(!variant){
      m.box(head+.147,1.652+y,0,.213,.028,.264,pack,true);
      m.box(head+.153,1.693+y,0,.034,.024,.069,band);
    }else{
      castShell(m,lean-.065,1.336+y,.196,.306,.197,.56,.021,pack);
      for(const s of [-1,1])m.beam([lean-.255,1.39+y,0],[lean-.204,1.438+y,s*.166],.016,band);
    }
    castShell(m,lean,1.407+y,.158,.211,.079,.82,.024,pack);
    m.box(head+.12,1.52+y,0,.072,.092,.138,vest);
    m.box(head+.164,1.526+y,0,.026,.023,.092,trim);
    m.beam([lean-.177,1.36+y,-.136],[lean-.236,1.762+y,-.177],.011,gear);
    m.box(lean-.236,1.766+y,-.177,.019,.052,.019,band);
    m.box(lean+.201,1.295+y,0,.084,.19,.309,pack);
    m.box(lean+.247,1.33+y,0,.023,.044,.177,band);
    m.box(.021,.962+y,0,.355,.071,.488,gear);
  }else{
    m.cone(.016,.856+y,0,.231,.292,.562,vest,6);
    m.cone(head,1.414+y,0,.142,.169,.287,gear,5,false);
    m.cone(head,1.662+y,0,.193,.107,.119,cloth,5);
    m.box(head+.147,1.597+y,0,.053,.067,.238,lens);
  }
  for(const s of [-1,1]){
    const stride=phase*speed*s,knee=.092+.157*stride-dy*.493;
    const foot=.32*stride-.045+dy*.31,up=Math.max(0,-Math.cos(a.step)*s)*.19*speed;
    saltSegment(m,0,.906+y,.124*s,knee,.489+dy*.46,.157*s,.156,.124,pants);
    saltSegment(m,knee,.525+dy*.46,.157*s,foot,.121+up,.166*s,.125,.093,pants);
    m.box(foot+.048,.092+up,.166*s,.287,.169,.164,gear);
    const elbow=s===1?.144:.247;
    saltSegment(m,lean,1.39+y,s*.237,elbow,1.116+y,s*.305,.139,.1,cloth);
    saltSegment(m,elbow,1.116+y,s*.305,s===1?.31:.541,1.314+y,s*.084,.116,.076,cloth);
    m.box(lean+.042,1.344+y,s*.339,.177,.077,.059,band);
    if(!fine)continue;
    m.beam([lean+.078,1.39+y,s*.175],[lean+.234,1.193+y,s*.126],.034,accent);
    m.box(lean+.225,1.281+y,s*.157,.049,.05,.055,trim);
    m.box(lean+.038,1.288+y,s*.329,.104,.027,.051,vest);
    m.box(head+.079,1.667+y,s*.139,.064,.044,.033,accent);
    m.beam([head+.115,1.533+y,s*.051],[head+.036,1.595+y,s*.146],.014,trim);
    m.box(knee+.088,.489+dy*.46,.157*s,.086,.162,.144,gear);
    m.box(knee+.133,.495+dy*.46,.157*s,.018,.103,.119,0x52616b);
    m.box(foot+.048,.026+up,.166*s,.295,.046,.17,0x111b22);
    m.box(head,1.612+y,.157*s,.117,.137,.054,gear);
    m.box(head,1.621+y,.186*s,.067,.037,.009,band);
    m.box(.178,1.093+y,s*.087,.136,.142,.15,pack);
    m.box(.246,1.102+y,s*.087,.022,.064,.115,vest);
    m.box(lean+.05,1.384+y,s*.34,.094,.015,.065,trim);
    m.box(.062,1.23+y,s*.247,.237,.039,.052,gear);
    m.box(s===1?.321:.54,1.307+y,s*.088,.141,.112,.119,gear);
    m.box(-.21+lean*.57,1.133+y,s*.174,.127,.203,.095,vest);
  }
  const packY=y+(variant===0?1.135:1.227),rear=-.299+lean*.65;
  m.box(rear+.083,packY,0,.188,variant===0?.292:.392,.356,pack);
  m.box(rear-.017,packY+.098,0,.025,.053,.262,band);
  if(a.launcher){
    // A low-cost silhouette in the moving stream, including the charge tell.
    const bar=(x,l,r,c)=>m.beam([x,1.48+y,.192],[x+l,1.48+y,.192],r,c);
    bar(-.23,1.18,.115,0x354852);
    bar(-.19,.135,.133,gear);bar(.47,.258,.13,0xdf8638);
    bar(.62,.047,.133,0xf0e3c8);bar(.768,.058,.124,0x71faff);
    bar(.863,.129,.139,gear);
    m.box(.293,1.329+y,.13,.092,.16,.092,gear);
    m.box(.968,1.48+y,.192,.065,.146,.146,0x8affff);
    return;
  }
  m.box(.485,1.374+y,.095,.785,.099,.082,gear);
  if(!fine)return;
  m.box(rear-.023,packY-.035,0,.035,.158,.211,vest);
  if(variant===2){
    m.box(rear-.044,packY-.034,0,.013,.037,.131,edge);
    m.box(rear-.046,packY-.034,0,.013,.119,.035,edge);
  }else for(const s of [-1,1])m.beam([rear-.049,packY-.06,0],[rear-.05,packY-.009,.09*s],.013,trim);
  for(const s of [-1,1])m.box(rear-.028,packY,.128*s,.029,.259,.029,gear);
  m.box(.778,1.394+y,.09,.29,.068,.09,0x485560);
  m.box(.479,1.444+y,.093,.167,.054,.058,gear);
  m.box(.462,1.302+y,.095,.091,.139,.076,gear);
}

// The lowest tier still has a separate swing for each knee. The far silhouette
// keeps the shoulder strip and backpack instead of turning into a single box.
export function saltFar(m,a){
  const c=CAST_COLORS[a.team],dy=a.crouch?-.405:0;
  const swing=Math.sin(a.step)*Math.min(1,a.move*.19),lean=.036-.25*dy,cloth=c.suit[a.id%3];
  m.setOrigin(a.x,a.y+a.jump,a.z,a.yaw);
  saltSegment(m,0,.819+dy,0,lean,1.42+dy,0,.227,.332,c.vest);
  m.cone(lean,1.403+dy,0,.125,.181,.304,cloth,5,false);
  m.cone(lean,1.664+dy,0,.19,.104,.123,c.pack,5);
  m.box(lean-.23,1.146+dy,0,.173,.353,.35,c.pack);
  m.box(lean,1.339+dy,0,.357,.084,.668,c.band);
  for(const s of [-1,1]){
    const knee=.073+.144*s*swing-.47*dy;
    const lift=.124*Math.max(0,-s*Math.cos(a.step))*Math.min(1,a.move*.19);
    saltSegment(m,0,.898+dy,.117*s,knee,.48+dy*.46,.143*s,.158,.128,c.pants);
    saltSegment(m,knee,.515+dy*.46,.143*s,.3*swing*s-.046+.28*dy,.033+lift,.158*s,.13,.099,c.pants);
    saltSegment(m,lean,1.376+dy,s*.234,.219,1.128+dy,s*.27,.143,.102,cloth);
  }
}
