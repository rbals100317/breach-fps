// Reuse the classic articulated cast within a bounded close-up budget. A
// human in the middle distance becomes part of the shared dynamic stream.
export class SaltCast {
  constructor(world,map,getKit){
    this.world=world;this.map=map;this.getKit=getKit;
    this.floor=(x,z)=>map.height(x,z);
    this.list=[];this.slots=new Map();this.active=new Set();
    this.box={x:0,y:0,z:0,w:.88,h:1.24,d:.88};
    this.order=new Float64Array(64);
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
      if(!a.alive||a.car||a===game.player)continue;
      box.x=a.x;box.y=a.y+a.jump+1;box.z=a.z;
      const r2=(a.x-cam.x)**2+(box.y-cam.y)**2+(a.z-cam.z)**2;
      if(r2<.45||r2>range*range||sight.check(box)<0)continue;
      order[a.id]=r2*(active.has(a.id)?.8:1);
      list.push(a);
    }
    list.sort((a,b)=>order[a.id]-order[b.id]);
    for(const id of active)slots.get(id).g.visible=false;
    active.clear();
    for(const a of list){
      if(active.size>=budget)break;
      if(!this.map.clear(cam.x,cam.y,cam.z,a.x,a.y+a.jump+1.47,a.z))continue;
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
      rig.g.scale.y=a.crouch?.76:1;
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

export function saltOperator(m,a,fine){
  const color=a.team?0xff7641:0x42dce2,vest=a.team?0x774e41:0x354c5c;
  const cloth=a.team?0x55443e:0x384146,gear=0x202b32;
  const dy=a.crouch?-.42:0,speed=Math.min(1,a.move*.19),phase=Math.sin(a.step);
  const y=dy+.035*Math.sin(a.step*2)*speed,lean=.06*speed;
  m.setOrigin(a.x,a.y+a.jump,a.z,a.yaw);
  if(fine&&a.jump<.1)m.cone(0,.014,0,.48,.44,.008,0x3b4142,8);
  m.cone(0,.84+y,0,.24,.319,.59,vest,6);
  m.cone(lean,1.48+y,0,.155,.197,.25,gear,6,false);
  m.cone(lean,1.71+y,0,.222,.145,.138,vest,7);
  m.box(lean+.158,1.666+y,0,.123,.11,.327,0x80a8b2);
  for(const s of [-1,1]){
    const stride=phase*speed*s,knee=.12+.149*stride-dy*.41;
    const foot=.32*stride-.09*.5,up=Math.max(0,-Math.cos(a.step)*s)*.2*speed;
    saltSegment(m,0,.91+y,.147*s,knee,.49+dy*.52,.156*s,.177,.148,cloth);
    saltSegment(m,knee,.53+dy*.52,.156*s,foot,.107+up,.17*s,.14,.115,cloth);
    m.box(foot+.065,.104+up,.17*s,.333,.19,.202,0x151d24);
    const elbow=s===1?.135:.24;
    saltSegment(m,lean,1.41+y,s*.27,elbow,1.14+y,s*.332,.162,.134,vest);
    saltSegment(m,elbow,1.14+y,s*.332,s===1?.3:.548,1.345+y,s*.09,.131,.115,cloth);
    m.box(lean+.046,1.363+y,s*.371,.2,.114,.074,color);
    if(!fine)continue;
    m.box(knee+.081,.496+dy*.52,.156*s,.14,.22,.17,0x5e6667);
    m.box(lean,1.639+y,.197*s,.125,.165,.075,0x19242c);
    m.box(.202,1+y,s*.122,.182,.232,.21,gear);
    m.box(-.244,1.212+y,s*.179,.185,.412,.11,cloth);
    m.box(.048,1.207+y,s*.268,.246,.062,.09,gear);
  }
  m.box(-.27,1.211+y,0,.238,.521,.385,gear);
  m.box(-.397,1.31+y,0,.039,.075,.294,color);
  m.box(.462,1.393+y,.099,.848,.129,.117,0x182430);
  if(fine){
    m.cone(lean,1.718+y,0,.225,.226,.045,gear,8,false);
    m.box(lean+.2,1.749+y,0,.142,.044,.327,gear);
    m.box(-.389,1.167+y,0,.045,.144,.303,0x455055);
    m.box(-.312,1.55+y,.143,.018,.48,.018,gear);
    m.box(.274,1.235+y,0,.075,.09,.12,color);
    m.box(.359,1.496+y,.101,.191,.082,.056,gear);
  }
}
