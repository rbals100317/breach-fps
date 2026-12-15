import {FRONT_SERIES} from './front-kit.js';
import {fxCeiling,soundRack} from './sound.js';

// One motor loop per local driver. Distant convoys share the regular
// positional effects budget and never allocate their own looping audio.
export function frontAudio(settings){
  let ctx,master,rack,motor,purr,hum,beat=0,lastHurt=-100;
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
    beat=0;lastHurt=-100;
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
      const pan=Math.sin(Math.atan2(at.z-p.z,at.x-p.x)-p.yaw);
      if(kind==='shot'){
        if(who===p){
          rack.shot(FRONT_SERIES[p.slot]?.rig||p.slot);
          if(FRONT_SERIES[p.slot])tone(p.slot==='briar'?121:255,53,.24,p.slot==='briar'?.21:.061,0,'triangle');
        }
        else if(d<135&&far++<3)rack.shot(FRONT_SERIES[who.slot]?.rig||who.slot,Math.max(2,d),0,'open',pan);
      }else if(kind==='cannon'&&d<230){
        const a=.84/(1+d*.022);rack.foley.blast(pan,a);
        tone(136,26,.63,a*.34,0,'triangle');
      }else if(kind==='mounted'&&d<148&&far++<4){
        rack.shot('forge',Math.max(1,d),0,'open',pan);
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
    pause(){if(ctx){motor.gain.setTargetAtTime(0,ctx.currentTime,.035);rack.clear();}},
    volume(v){if(ctx)master.gain.setTargetAtTime(v,ctx.currentTime,.02);}
  };
}
