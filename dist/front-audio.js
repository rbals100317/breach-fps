import {acousticPoint} from './acoustic.js';
import {FRONT_SERIES} from './front-kit.js';
import {fxCeiling,soundRack} from './sound.js';

// The shared spatial mixer faces -Z at zero. FRONTLINE faces +X.
// Use nearby scenery for the room response and the actual listener angle.
export function frontAudioClip(map,at,listener,heading,local=false){
  const source={x:at.x,y:at.y+(at.jump||0)+(at.car?1.7:at.crouch?1:1.36),z:at.z};
  let nearest=12,sides=0;
  for(const b of map.near(source.x,source.z)){
    if(source.y>b.y+b.h)continue;
    const d=Math.max(Math.abs(b.x-source.x)-b.w*.5,Math.abs(b.z-source.z)-b.d*.5);
    if(d<8){sides++;nearest=Math.min(nearest,Math.max(0,d));}
  }
  const room={type:sides>1||nearest<3?'lane':'open',amount:.31+.58/(1+nearest*.48)};
  const blocked=!local&&!map.clear(listener.x,listener.y,listener.z,source.x,source.y,source.z);
  return acousticPoint(source,listener,-Math.PI*.5-heading,room,blocked,local);
}
export function frontPass(f,p,heading){
  const x=f.u-f.x,y=f.h-f.y,z=f.v-f.z,l=x*x+y*y+z*z;
  if(l<36)return null;
  const t=((p.x-f.x)*x+(p.y-f.y)*y+(p.z-f.z)*z)/l;
  if(t<=.05||t>=.98)return null;
  const dx=f.x+x*t-p.x,dy=f.y+y*t-p.y,dz=f.z+z*t-p.z;
  const d=dx*dx+dy*dy+dz*dz;
  if(d>12.25)return null;
  return {volume:.078*(1-Math.sqrt(d)/3.5),pan:Math.max(-1,Math.min(1,(dz*Math.cos(heading)-dx*Math.sin(heading))*.94)),at:t*f.life};
}
// One motor loop per local driver. Distant convoys share the regular
// positional effects budget and never allocate their own looping audio.
export function frontAudio(settings){
  let ctx,master,rack,motor,purr,hum,beat=0,lastHurt=-100;
  let airBuffer,lastPass=-1,nextFoot=0;
  const walking=new Float32Array(128),passes=new Set();
  function air(pass){
    if(!airBuffer){
      airBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.132),ctx.sampleRate);
      const data=airBuffer.getChannelData(0);
      let seed=25,a=0,b=0;
      for(let i=0;i<data.length;i++){
        const k=i/data.length;
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        a+=(seed/2147483648-1-a)*(.57-.39*k);b+=(a-b)*.13;
        data[i]=(a-b)*Math.sin(Math.PI*Math.sqrt(k))*1.55;
      }
    }
    const source=ctx.createBufferSource(),amp=ctx.createGain(),pan=ctx.createStereoPanner?.();
    source.buffer=airBuffer;source.connect(amp);
    const start=ctx.currentTime+pass.at;
    amp.gain.value=pass.volume*settings.shotVolume;
    if(pan){
      pan.pan.setValueAtTime(pass.pan*.27,start);
      pan.pan.linearRampToValueAtTime(pass.pan,start+.112);
      amp.connect(pan);pan.connect(master);
    }else amp.connect(master);
    passes.add(source);
    source.onended=()=>{passes.delete(source);source.disconnect();amp.disconnect();pan?.disconnect();};
    source.start(start);
  }
  function start(weapon){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    if(!ctx){
      try{ctx=new Context({latencyHint:'interactive'});}catch{return;}
      master=ctx.createGain();master.gain.value=settings.volume;
      master.connect(fxCeiling(ctx)).connect(ctx.destination);
      rack=soundRack(ctx,master);rack.stage.mode(settings.spatial);
      rack.mix(settings.shotVolume);rack.foley.mix(settings.stepVolume,0);
      rack.warm(FRONT_SERIES[weapon]?.rig||weapon);
      motor=ctx.createGain();motor.gain.value=0;motor.connect(master);
      purr=ctx.createOscillator();purr.type='triangle';purr.connect(motor);purr.start();
      hum=ctx.createOscillator();hum.type='sine';hum.connect(motor);hum.start();
    }
    if(ctx.state!=='running'){rack.prime();ctx.resume().catch(()=>{});}
    beat=0;lastHurt=-100;lastPass=-1;nextFoot=0;walking.fill(0);
  }
  function tone(f,to,d,level,delay=0,shape='sine'){
    if(!ctx||!settings.volume)return;
    const t=ctx.currentTime+delay,voice=ctx.createOscillator(),amp=ctx.createGain();
    voice.type=shape;voice.frequency.setValueAtTime(f,t);
    voice.frequency.exponentialRampToValueAtTime(to,t+d);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(level,t+.012);
    amp.gain.exponentialRampToValueAtTime(.0001,t+d);
    voice.connect(amp);amp.connect(master);voice.start(t);voice.stop(t+d+.005);
    voice.onended=()=>{voice.disconnect();amp.disconnect();};
  }
  function update(game){
    if(!rack||!settings.volume)return;
    const p=game.player,c=p.car,t=ctx.currentTime;
    const heading=c?.turret??p.yaw;
    const listener={x:p.x,y:p.y+p.jump+(c?1.75:p.crouch?1.1:1.59),z:p.z};
    rack.stage.view(listener,-Math.PI*.5-heading);
    if(game.time>=lastPass+.155&&p.alive&&settings.shotVolume>0){
      for(const f of game.fx){
        if(f.type!=='line'||f.start!==game.time||f.team===p.team)continue;
        const pass=frontPass(f,listener,heading);
        if(pass){lastPass=game.time;air(pass);break;}
      }
    }
    if(!c&&p.alive&&game.time>=nextFoot&&settings.stepVolume>0){
      nextFoot=game.time+.087;
      let near=null,best=16*16;
      for(const b of game.actors){
        if(b===p||!b.alive||b.car||b.jump||b.move<1.4||walking[b.id]>game.time)continue;
        const d=(b.x-p.x)**2+(b.z-p.z)**2;
        if(d<best){near=b;best=d;}
      }
      if(near){
        const clip=frontAudioClip(game.map,near,listener,heading);
        rack.foley.remoteStep(game.map.roadDistance(near.x,near.z)<0?'stone':'powder',clip.pan,clip.distance,clip.blocked,clip);
        walking[near.id]=game.time+.43-Math.min(10,near.move)*.016;
      }
    }
    const ratio=c?.top>0?Math.abs(c.speed)/c.top:0;
    motor.gain.setTargetAtTime(c?.fixed?.008:c?.037+.031*ratio:0,t,.095);
    if(c){
      const base=c.type==='vector'?38:c.type==='scout'?65:48;
      purr.frequency.setTargetAtTime(base*(1+ratio*1.42),t,.075);
      hum.frequency.setTargetAtTime(base*(1.52+ratio*2.16),t,.065);
    }else if(p.alive&&!p.jump&&p.move>1&&game.time>beat){
      const road=game.map.roadDistance(p.x,p.z)<0;
      rack.foley.step(road?'stone':'powder',p.step,Math.min(1,p.move/10),'walk',p.crouch?1:0);
      beat=game.time+Math.max(.22,.46-.021*p.move);
    }
    if(p.hurt>lastHurt){lastHurt=p.hurt;rack.foley.hurt(c?8:19,0);}
    let far=0;
    for(const {kind,who,other,value} of game.events){
      const at=kind==='wreck'||kind==='fall'||kind==='burst'?other:who;
      const d=game.distance(p,at);
      const pan=Math.sin(Math.atan2(at.z-p.z,at.x-p.x)-heading);
      if(kind==='shot'){
        if(who===p){
          rack.shot(FRONT_SERIES[p.slot]?.rig||p.slot,0,0,'open',0,false,frontAudioClip(game.map,p,listener,heading,true));
          if(FRONT_SERIES[p.slot])tone(p.slot==='briar'?121:255,53,.24,p.slot==='briar'?.21:.061,0,'triangle');
        }
        else if(d<135&&far++<3){
          const clip=frontAudioClip(game.map,who,listener,heading);
          rack.shot(FRONT_SERIES[who.slot]?.rig||who.slot,Math.max(2,d),0,'open',pan,clip.blocked,clip);
        }
      }else if(kind==='cannon'&&d<230){
        const a=.84/(1+d*.022);rack.foley.blast(pan,a);
        tone(136,26,.63,a*.34,0,'triangle');
      }else if(kind==='mounted'&&d<148&&far++<4){
        const clip=frontAudioClip(game.map,who,listener,heading,who===p);
        rack.shot('forge',Math.max(1,d),0,'open',pan,clip.blocked,clip);
      }else if(kind==='bump'&&d<56){
        tone(109,31,.26,.16/(1+d*.05),0,'triangle');
      }else if(kind==='fall'&&d<155){
        const level=(value===2?.67:.43)/(1+d*.028);
        rack.foley.blast(pan,level,t+.092);rack.foley.glass(pan,level*.69,t+.27);
        tone(85,26,.91,level*.24,.1,'triangle');tone(116,52,.52,level*.13,.39,'triangle');
      }else if((kind==='wreck'||kind==='burst')&&d<205){
        const level=.96/(1+d*.022);
        rack.foley.blast(pan,level);tone(109,33,.65,level*.28,0,'triangle');
      }else if(kind==='arc'&&d<98){
        const level=.105/(1+.06*d);
        tone(1180,94,.35,level,0,'triangle');tone(210,610,.19,level*.7);
      }else if(kind==='surge'||kind==='secured'){
        const high=kind==='surge'?612:value===0?856:314;
        tone(358,high,.22,.054,0,'triangle');tone(high,high,.18,.034,.16);
      }else if(kind==='rescue'&&(who===p||other===p)){
        tone(472,665,.2,.05);tone(665,950,.24,.04,.12);
      }else if(kind==='zone'&&value>=0){
        tone(value?424:568,value?216:854,.3,.045);
      }else if(who===p){
        if(kind==='pack'||kind==='spawn'){tone(530,670,.16,.045);tone(740,965,.21,.042,.095);}
        if(kind==='mine')tone(970,305,.28,.07);
        if(kind==='down'){tone(430,790,.14,.08);tone(790,890,.16,.06,.07);}
        if(kind==='equip'){
          tone(132,83,.11,.087,0,'triangle');tone(237,p.launcher?681:95,.15,.05,.086,'triangle');
        }
        if(kind==='reload'||kind==='exit'||kind==='board')tone(205,76,.13,.1,0,'triangle');
        if(kind==='end'){tone(392,392,.4,.12);tone(value===0?588:294,value===0?784:196,.8,.12,.19);}
      }
    }
  }
  return {
    start,update,
    pause(){if(ctx){motor.gain.setTargetAtTime(0,ctx.currentTime,.035);rack.clear();for(const s of passes)s.stop();passes.clear();}},
    volume(v){if(ctx)master.gain.setTargetAtTime(v,ctx.currentTime,.02);}
  };
}
