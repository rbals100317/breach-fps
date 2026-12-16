import {FRONT_MOUNTS} from './front-drive.js';
// Render-only samples. Never feed a smoothed transform into collision,
// visibility, squad orders or damage. Mouse look stays current on every frame.
export class SaltMotion {
  reset(game){
    this.game=game;
    this.frame=Object.create(game);
    this.frame.cars=game.cars.map(c=>Object.create(c));
    this.frame.actors=game.actors.map(a=>Object.create(a));
    this.flights=new WeakMap();
    this.frame.shells=[];this.frame.bolts=[];
    this.frame.player=this.frame.actors[game.player.id];
    this.entries=[];
    const pair=(item,pose,isCar)=>this.entries.push({item,pose,isCar});
    for(const c of game.cars)pair(c,this.frame.cars[c.id],true);
    for(const a of game.actors)pair(a,this.frame.actors[a.id],false);
    this.tick=-2;
  }
  capture(game){
    if(this.game!==game)this.reset(game);
    for(const r of this.entries){
      const s=r.item;
      r.x=s.x;r.y=s.y;r.z=s.z;r.yaw=s.yaw;
      r.step=r.isCar?s.odometer:s.step;
      if(r.isCar){r.steer=s.steer||0;r.speed=s.speed;}
      r.jump=s.jump;r.car=s.car;r.alive=r.isCar?s.hp>0:s.alive;
    }
    for(const q of game.bolts)this.flight(q).previous=q.travel;
    for(const q of game.shells)this.flight(q).previous=FRONT_MOUNTS.vector.range-q.remaining;
    this.tick=game.tick;
  }
  // Identity follows each live effect even as earlier entries are removed.
  // A newly emitted effect begins at zero distance. Never extrapolate after
  // impact or write an interpolated coordinate back into the simulation.
  flight(q){
    let pose=this.flights.get(q);
    if(!pose){
      pose=Object.create(q);pose.previous=0;this.flights.set(q,pose);
    }
    return pose;
  }
  sample(game,alpha,step){
    if(this.game!==game||this.tick+1!==game.tick||game.finished)return game;
    const prev=1-Math.max(0,Math.min(1,alpha));
    const f=this.frame;
    for(const r of this.entries){
      const a=r.item,p=r.pose,dx=r.x-a.x,dy=r.y-a.y,dz=r.z-a.z;
      const blend=r.alive&&(r.isCar?a.hp>0:a.alive&&r.car===a.car)&&dx*dx+dy*dy+dz*dz<9?prev:0;
      p.x=blend?a.x+blend*dx:a.x;p.y=blend?a.y+blend*dy:a.y;p.z=blend?a.z+blend*dz:a.z;
      const turn=r.yaw-a.yaw;
      p.yaw=blend&&a!==game.player&&a!==game.player.car?a.yaw+blend*Math.atan2(Math.sin(turn),Math.cos(turn)):a.yaw;
      if(r.isCar){
        p.odometer=blend?a.odometer+(r.step-a.odometer)*blend:a.odometer;
        // Smooth steering knuckles, body roll and aerial between ticks.
        // Player yaw and control input continue to use the current tick.
        const steer=a.steer||0;
        p.steer=steer+(r.steer-steer)*blend;
        p.speed=blend?a.speed+(r.speed-a.speed)*blend:a.speed;
      }else{
        p.car=a.car?f.cars[a.car.id]:null;
        p.jump=blend?a.jump+(r.jump-a.jump)*blend:a.jump;
        p.step=blend?a.step+(r.step-a.step)*blend:a.step;
      }
    }
    f.shells.length=game.shells.length;f.bolts.length=game.bolts.length;
    for(let i=0;i<game.shells.length;i++){
      const q=game.shells[i],p=f.shells[i]=this.flight(q);
      const travel=FRONT_MOUNTS.vector.range-q.remaining,back=(travel-p.previous)*prev;
      p.travel=travel-back;
      p.x=q.x-Math.cos(q.yaw)*back;p.y=q.y-q.slope*back;p.z=q.z-Math.sin(q.yaw)*back;
    }
    for(let i=0;i<game.bolts.length;i++){
      const q=game.bolts[i],p=f.bolts[i]=this.flight(q),back=(q.travel-p.previous)*prev;
      p.travel=q.travel-back;
      p.x=q.x-q.dx*back;p.y=q.y-q.dy*back;p.z=q.z-q.dz*back;
    }
    f.animationTime=game.time-step*prev;
    return f;
  }
}

// A short, fixed sample window measures displayed intervals rather than
// counting requestAnimationFrame callbacks when a tactical overlay is open.
export class SaltCadence {
  constructor(){this.values=new Float32Array(300);this.reset();}
  reset(){
    this.last=this.span=this.count=this.fps=this.p95=0;
  }
  draw(stamp){
    const dt=stamp-this.last;
    if(this.last&&dt>0){
      this.span+=dt;
      this.values[this.count++]=dt;
      if(this.span>=900||this.count===this.values.length){
        this.fps=Math.round(1000*this.count/this.span);
        this.values.subarray(0,this.count).sort();
        this.p95=Math.round(10*this.values[Math.ceil(.95*this.count)-1])*.1;
        this.span=this.count=0;
      }
    }
    this.last=stamp;
  }
}

// A sporadic long interval (tab restore, shader compilation) is ignored.
// If presentation stays slow, the normal controller's outlier filter would
// otherwise discard every single sample and never reach its first low tier.
export class SaltBudget {
  constructor(control){this.control=control;this.reset();}
  reset(){
    this.control.reset();this.heavy=0;this.relief=0;this.previous=0;
  }
  // The performance preset starts with a smaller pixel budget. Allow
  // relief on sustained overload, but keep at least 80% linear resolution.
  worldScale(dt,active,quality){
    if(quality!=='low'&&quality!=='auto')return 1;
    const value=this.sample(dt,active);
    return quality==='low'?Math.max(.8,value):value;
  }
  sample(dt,active){
    if(!active||dt<=0){
      this.heavy=0;this.relief=0;
      return Math.min(this.control.sample(dt,false),this.previous||1);
    }
    if(dt>.09){
      this.heavy++;this.relief=0;
      if(this.heavy>=4)this.previous=.7;
    }else{
      this.heavy=0;
      if(this.previous){
        if(dt<=.037)this.relief+=dt;
        else this.relief=0;
        if(this.relief>=3.5){
          this.relief=0;
          this.previous=this.previous>=.9?0:+(this.previous+.1).toFixed(1);
        }
      }
    }
    const sample=this.heavy>=3?Math.min(dt,.105):dt;
    return Math.min(this.control.sample(sample,true),this.previous||1);
  }
}
