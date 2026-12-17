import {frontStreakTime} from './front-trace.js';
import {acousticPoint} from './acoustic.js';
import {FRONT_SERIES} from './front-kit.js';
import {fxCeiling,soundRack} from './sound.js';

// The shared spatial mixer faces -Z at zero. FRONTLINE faces +X.
// Use nearby scenery for the room response and the actual listener angle.
export function frontAudioClip(map,at,listener,heading,local=false,lift=null){
  const source={x:at.x,y:at.y+(lift??((at.jump||0)+(at.car?1.7:at.crouch?1:1.36))),z:at.z};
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
export function frontPass(f,p,heading,map){
  const x=f.u-f.x,y=f.h-f.y,z=f.v-f.z,l=x*x+y*y+z*z;
  if(l<36)return null;
  const t=((p.x-f.x)*x+(p.y-f.y)*y+(p.z-f.z)*z)/l;
  if(t<=.05||t>=.98)return null;
  const dx=f.x+x*t-p.x,dy=f.y+y*t-p.y,dz=f.z+z*t-p.z;
  const d=dx*dx+dy*dy+dz*dz;
  if(d>=12.25||map&&!map.clear(p.x,p.y,p.z,p.x+dx,p.y+dy,p.z+dz))return null;
  return {volume:.078*(1-Math.sqrt(d)/3.5),pan:Math.max(-1,Math.min(1,(dz*Math.cos(heading)-dx*Math.sin(heading))*.94)),at:frontStreakTime(t,f.life)};
}
export function frontFootMaterial(map,a,light){
  if(!map.desert&&light==='cloud')return 'rain';
  if(map.rules?.water&&Math.abs(a.x)<map.rules.water&&!map.wet(a.x,a.z))return 'deck';
  return map.roadDistance(a.x,a.z)<0?'stone':'powder';
}
// Two reusable voices serve the whole convoy. Integer harmonics join
// across a one-second loop without repeated buffer creation or a seam.
function frontTrafficAudio(ctx,master){
  const slots=[],selected=[null,null];
  let loop;
  function make(){
    if(!loop){
      loop=ctx.createBuffer(1,24000,24000);
      const pcm=loop.getChannelData(0);
      for(let i=0;i<pcm.length;i++){
        const a=i*2*Math.PI/pcm.length,phase=56*a+.16*Math.sin(3*a);
        const body=.53*Math.sin(phase)+.24*Math.sin(2*phase)+.13*Math.sin(5*phase);
        pcm[i]=body*(.85+.15*Math.sin(14*a))+.067*Math.sin(11*phase+Math.sin(23*a));
      }
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    const pan=ctx.createStereoPanner?.();
    gain.gain.value=0;filter.type='lowpass';filter.Q.value=-2;
    source.buffer=loop;source.loop=true;source.connect(filter);filter.connect(gain);
    if(pan){gain.connect(pan);pan.connect(master);}else gain.connect(master);
    source.start(0,slots.length*.37);
    return {source,gain,filter,pan,car:null};
  }
  function quiet(slot){
    if(slot.car)slot.gain.gain.setTargetAtTime(0,ctx.currentTime,.04);
    slot.car=null;
  }
  function update(game,listener,heading){
    let first=54*54,second=first;
    selected[0]=selected[1]=null;
    for(const c of game.cars){
      if(!c.driver||c.fixed||c===game.player.car||c.hp<=0||Math.abs(c.speed)<2.5)continue;
      const d=(c.x-listener.x)**2+(c.z-listener.z)**2;
      if(d>=54*54)continue;
      // Prefer retained emitters at almost equal distances.
      const retained=slots[0]?.car===c||slots[1]?.car===c;
      const score=d*(retained?.78:1);
      if(score<first){
        second=first;selected[1]=selected[0];first=score;selected[0]=c;
      }else if(score<second){second=score;selected[1]=c;}
    }
    for(const slot of slots)if(!selected.includes(slot.car))quiet(slot);
    const t=ctx.currentTime;
    for(const c of selected){
      if(!c)break;
      let slot=slots.find(s=>s.car===c)||slots.find(s=>!s.car);
      if(!slot){slot=make();slots.push(slot);}
      const clip=frontAudioClip(game.map,c,listener,heading,false,1.2);
      const speed=Math.min(1.2,Math.abs(c.speed)/Math.max(1,c.top));
      const approach=slot.car===c&&game.time>slot.time?
        Math.max(-.09,Math.min(.09,(slot.distance-clip.distance)/((game.time-slot.time)*340))):0;
      const pitch=c.type==='vector'?.71:c.type==='scout'?1.19:.91;
      const level=(.042+.045*speed)*(1-clip.distance/54)**2*(clip.blocked?.29:1)*(game.player.car?.57:1);
      slot.source.playbackRate.setTargetAtTime(pitch*(1+speed*.82+approach),t,.065);
      slot.pan?.pan.setTargetAtTime(clip.pan*.91,t,.033);
      slot.filter.frequency.setTargetAtTime((clip.blocked?235:1200+490*speed)*(clip.front<0?.72:1),t,.055);
      slot.gain.gain.setTargetAtTime(clip.distance>=54?0:level,t,.056);
      slot.car=c;slot.distance=clip.distance;slot.time=game.time;
    }
  }
  return {update,pause(){for(const slot of slots)quiet(slot);}};
}
// Filtered stereo beds for the valley, coast and desert. Overlap the head
// and tail, so both the samples and the filter slopes join at the seam.
export function frontWindBed(kind,channel,rate=16000){
  let seed=79423+channel*5183;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
  const span=rate*5,overlap=Math.floor(rate*.2);
  const data=new Float32Array(span+overlap);
  const rain=kind==='rain',sand=kind==='sand',coast=kind==='coast';
  const rateA=rain?.42:sand?.14:coast?.077:.043;
  let low=0,base=0,body=0,drip=0;
  for(let i=0;i<data.length;i++){
    const n=rand();
    body+=rateA*(n-body);low+=.041*(body-low);base+=.009*(low-base);
    const phase=2*Math.PI*i/span;
    const gust=.68+.18*Math.sin(phase*2+.87*channel)+.11*Math.sin(phase*5-.48*channel);
    let v=2.7*(low-base)+(body-low)*(sand?.72:coast?.62:.33);
    if(rain){
      if(rand()>.994)drip=.6+.35*rand();
      drip*=.975;
      v=.68*v+(n-body)*(.19+drip*.4);
    }else if(sand)v+=(n-body)*.043*gust;
    data[i]=Math.max(-1,Math.min(1,v*gust));
  }
  for(let i=0;i<overlap;i++){
    const k=.5-.5*Math.cos(Math.PI*i/overlap);
    data[i]=data[i]*k+data[i+span]*(1-k);
  }
  return data.subarray(0,span);
}

function frontWeatherBus(ctx,master){
  let profile,bed,loop,volume;
  function stop(){
    if(!loop)return;
    const source=loop,level=volume;
    loop=volume=null;
    level.gain.setTargetAtTime(0,ctx.currentTime,.012);
    source.onended=()=>{source.disconnect();level.disconnect();};
    source.stop(ctx.currentTime+.066);
  }
  function update(game,settings){
    const {map,player:p}=game;
    if(!settings.ambience||!settings.volume){stop();return;}
    const kind=settings.light==='cloud'?(map.desert?'sand':'rain'):map.rules?.water?'coast':'wind';
    if(profile!==kind){
      stop();profile=kind;bed=ctx.createBuffer(2,80000,16000);
      for(let i=0;i<2;i++)bed.getChannelData(i).set(frontWindBed(kind,i));
    }
    if(!loop){
      loop=ctx.createBufferSource();volume=ctx.createGain();volume.gain.value=0;
      loop.buffer=bed;loop.loop=true;loop.connect(volume);volume.connect(master);
      loop.start(ctx.currentTime,game.time%5);
    }
    const storm=kind==='rain'||kind==='sand';
    const pace=p.car?Math.min(1,Math.abs(p.car.speed||0)/26):Math.min(.42,p.move/26);
    const level=(storm?.129:.079)*settings.ambience*(p.car?.74:1)*(1+pace*.57);
    volume.gain.setTargetAtTime(level,ctx.currentTime,.16);
    loop.playbackRate.setTargetAtTime(.92+.09*pace+.038*Math.sin(game.time*.293),ctx.currentTime,.26);
  }
  return {update,stop};
}

export function frontAudio(settings,offline=null){
  let ctx,master,rack,motor,purr,hum,traffic,beat=0,lastHurt=-100;
  let airBuffer,lastPass=-1,nextFoot=0,weather,nextBed=0,lastHeading=0,nextTraffic=0,lastEcho=-1;
  let sliding=false;
  const tones=new Set();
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
    if(!ctx){
      if(offline)ctx=offline;
      else{
        const Context=window.AudioContext||window.webkitAudioContext;
        if(!Context)return;
        try{ctx=new Context({latencyHint:'interactive'});}catch{return;}
      }
      master=ctx.createGain();master.gain.value=settings.volume;
      master.connect(fxCeiling(ctx)).connect(ctx.destination);
      rack=soundRack(ctx,master);
      if(!offline)rack.warm(FRONT_SERIES[weapon]?.rig||weapon);
      traffic=frontTrafficAudio(ctx,master);weather=frontWeatherBus(ctx,master);
      motor=ctx.createGain();motor.gain.value=0;motor.connect(master);
      purr=ctx.createOscillator();purr.type='triangle';purr.connect(motor);purr.start();
      hum=ctx.createOscillator();hum.type='sine';hum.connect(motor);hum.start();
    }
    // The pause menu can change the mix while this graph stays alive.
    rack.stage.mode(settings.spatial);
    rack.mix(settings.shotVolume);rack.foley.mix(settings.stepVolume,0);
    if(!offline&&ctx.state!=='running'){rack.prime();ctx.resume().catch(()=>{});}
    nextTraffic=nextBed=0;lastEcho=-1;beat=0;lastHurt=-100;lastPass=-1;nextFoot=0;walking.fill(0);sliding=false;
  }
  function tone(f,to,d,level,delay=0,shape='sine',clip=null){
    if(!ctx||!settings.volume||level<=0||clip&&!clip.local&&tones.size>=18)return;
    const t=ctx.currentTime+delay+(clip?.delay||0),voice=ctx.createOscillator(),amp=ctx.createGain();
    voice.type=shape;voice.frequency.setValueAtTime(f,t);
    voice.frequency.exponentialRampToValueAtTime(to,t+d);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(level,t+.012);
    amp.gain.exponentialRampToValueAtTime(.0001,t+d);
    voice.connect(amp);
    const release=clip&&rack.stage.route(amp,master,clip,'action',1);
    if(!release)amp.connect(master);
    const finish=(cancel=false)=>{
      if(!tones.delete(finish))return;
      if(cancel)voice.stop(ctx.currentTime);
      release?.();voice.disconnect();amp.disconnect();
    };
    tones.add(finish);voice.onended=()=>finish();
    voice.start(t);voice.stop(t+d+.005);
  }
  function update(game){
    if(!rack||!settings.volume)return;
    const p=game.player,c=p.car,t=ctx.currentTime;
    const heading=c?.turret??p.yaw;
    const listener={x:p.x,y:p.y+p.jump+(c?1.75:p.crouch?1.1:1.59),z:p.z};
    rack.stage.view(listener,-Math.PI*.5-heading);
    // AudioParams interpolate smoothly between these spatial samples. A fast
    // turn still updates immediately, while regular travel uses fewer rays.
    if(game.cars&&(game.time>=nextTraffic||Math.abs(heading-lastHeading)>.15)){
      traffic.update(game,listener,heading);nextTraffic=game.time+.085;lastHeading=heading;
    }
    if(game.time>=nextBed){weather.update(game,settings);nextBed=game.time+.18;}
    const blastMix=settings.blastVolume??1;
    if(game.time>=lastPass+.155&&p.alive&&settings.shotVolume>0){
      for(const f of game.fx){
        if(f.type!=='line'||f.start!==game.time||f.team===p.team)continue;
        const pass=frontPass(f,listener,heading,game.map);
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
        const clip=frontAudioClip(game.map,near,listener,heading,false,.16);
        rack.foley.remoteStep(frontFootMaterial(game.map,near,settings.light),clip.pan,clip.distance,clip.blocked,clip);
        walking[near.id]=game.time+.43-Math.min(10,near.move)*.016;
      }
    }
    const ratio=c?.top>0?Math.abs(c.speed)/c.top:0;
    motor.gain.setTargetAtTime(c?.fixed?.008:c?.037+.031*ratio:0,t,.095);
    if(c){
      const base=c.type==='vector'?38:c.type==='scout'?65:48;
      purr.frequency.setTargetAtTime(base*(1+ratio*1.42),t,.075);
      hum.frequency.setTargetAtTime(base*(1.52+ratio*2.16),t,.065);
    }
    const slide=!c&&p.alive&&p.slideLeft>0;
    if(!c&&p.alive&&!p.jump&&settings.stepVolume>0){
      const action=p.justLanded===game.time?'land':slide&&!sliding?'slide':
        !slide&&p.move>1&&game.time>beat?'walk':null;
      if(action){
        const clip=frontAudioClip(game.map,p,listener,heading,true,.16);
        rack.foley.step(frontFootMaterial(game.map,p,settings.light),p.step,Math.min(1,p.move/10),
          action,action==='walk'&&p.crouch?1:0,0,clip);
        beat=game.time+(action==='land'?.23:action==='slide'?.53:Math.max(.22,.46-.021*p.move));
      }
    }
    sliding=slide;
    if(p.hurt>lastHurt&&game.time-p.hurt<.08){lastHurt=p.hurt;rack.foley.hurt(c?8:19,0);}
    let far=0,actions=0;
    for(const {kind,who,other,value} of game.events){
      const vehicle=kind==='bump'||kind==='board'||kind==='exit';
      const at=vehicle||kind==='wreck'||kind==='fall'||kind==='burst'?other||who:who;
      const d=game.distance(p,at);
      const pan=Math.sin(Math.atan2(at.z-p.z,at.x-p.x)-heading);
      if(kind==='shot'){
        if(who===p){
          rack.shot(FRONT_SERIES[p.slot]?.rig||p.slot,0,0,'open',0,false,frontAudioClip(game.map,p,listener,heading,true));
          if(FRONT_SERIES[p.slot])tone(p.slot==='briar'?121:255,53,.24,(p.slot==='briar'?.21:.061)*settings.shotVolume,0,'triangle');
        }
        else if(d<135&&far++<3){
          const clip=frontAudioClip(game.map,who,listener,heading);
          rack.shot(FRONT_SERIES[who.slot]?.rig||who.slot,Math.max(2,d),0,'open',pan,clip.blocked,clip);
        }
      }else if(kind==='cannon'&&d<230){
        const clip=frontAudioClip(game.map,at,listener,heading,who===p);
        const a=.84/(1+d*.022)*settings.shotVolume*(clip.blocked?.5:1);
        rack.foley.blast(pan,a,t,clip);
        tone(136,26,.63,a*.34,0,'triangle',clip);
      }else if(kind==='mounted'&&d<148&&(who===p||far++<4)){
        const clip=frontAudioClip(game.map,who,listener,heading,who===p);
        rack.shot('forge',who===p?0:Math.max(1,d),0,'open',pan,clip.blocked,clip);
      }else if(kind==='bump'&&d<56){
        const clip=frontAudioClip(game.map,at,listener,heading,at===c,.85);
        const force=(clip.blocked?.42:1)/(1+d*.05);
        rack.foley.contact('metal',.57*force,clip);
        tone(109,31,.26,.16*force,0,'triangle',clip);
      }else if(kind==='fall'&&d<155&&blastMix>0){
        const clip=frontAudioClip(game.map,at,listener,heading,false,1);
        const level=blastMix*(value===2?.67:.43)*(clip.blocked?.54:1)/(1+d*.028);
        rack.foley.blast(pan,level,t+.092,clip);rack.foley.glass(pan,level*.69,t+.27,clip);
        tone(85,26,.91,level*.24,.1,'triangle',clip);tone(116,52,.52,level*.13,.39,'triangle',clip);
      }else if((kind==='wreck'||kind==='burst')&&d<205&&blastMix>0){
        const clip=frontAudioClip(game.map,at,listener,heading,false,kind==='wreck'?1:.42);
        const wreck=kind==='wreck',level=blastMix*.96*(clip.blocked?.52:1)/(1+d*.022);
        rack.foley.blast(pan,level,t,clip);
        tone(wreck?92:109,wreck?28:33,wreck?.88:.65,level*.28,0,'triangle',clip);
        // One late reflection at most per group. Use the original position
        // and mixer propagation delay, even when the vehicle has despawned.
        if(d<76&&game.time-lastEcho>.21){
          lastEcho=game.time;
          const lag=clip.room.type==='lane'?.104:game.map.desert?.32:.235;
          if(wreck)rack.foley.contact('metal',level*.63,clip,t+.142);
          tone(67,32,.54,level*(clip.blocked?.06:.119),lag,'sine',clip);
        }
      }else if(kind==='arc'&&d<98){
        const clip=frontAudioClip(game.map,who,listener,heading,who===p);
        const level=.105*settings.shotVolume*(clip.blocked?.47:1)/(1+.06*d);
        tone(1180,94,.35,level,0,'triangle',clip);tone(210,610,.19,level*.7,0,'sine',clip);
      }else if(kind==='toss'||kind==='board'||kind==='exit'||kind==='reload'||kind==='pack'||kind==='mine'){
        const local=who===p,door=kind==='board'||kind==='exit';
        if(!local&&(d>(door?34:18)||actions++>=3))continue;
        const clip=frontAudioClip(game.map,at,listener,heading,local,door?1.15:null);
        const gain=local?1:(clip.blocked?.24:.68)/(1+.11*d);
        if(kind==='toss'){
          tone(345,820,.105,.062*gain,0,'triangle',clip);
          tone(780,172,.16,.042*gain,.055,'sine',clip);
        }else if(kind==='pack'){
          tone(530,670,.16,.045*gain,0,'sine',clip);tone(740,965,.21,.042*gain,.095,'sine',clip);
        }else if(kind==='mine')tone(970,305,.28,.07*gain,0,'sine',clip);
        else{
          if(door)rack.foley.contact('metal',.39*gain,clip,t+.042);
          tone(kind==='exit'?76:205,kind==='exit'?205:76,.13,.1*gain,0,'triangle',clip);
        }
      }else if(kind==='surge'||kind==='secured'){
        const high=kind==='surge'?612:value===0?856:314;
        tone(358,high,.22,.054,0,'triangle');tone(high,high,.18,.034,.16);
      }else if(kind==='rescue'&&(who===p||other===p)){
        tone(472,665,.2,.05);tone(665,950,.24,.04,.12);
      }else if(kind==='zone'&&value>=0){
        tone(value?424:568,value?216:854,.3,.045);
      }else if(who===p){
        if(kind==='spawn'){tone(530,670,.16,.045);tone(740,965,.21,.042,.095);}
        if(kind==='down'){tone(430,790,.14,.08);tone(790,890,.16,.06,.07);}
        if(kind==='equip'){
          tone(132,83,.11,.087,0,'triangle');tone(237,p.launcher?681:95,.15,.05,.086,'triangle');
        }
        if(kind==='end'){tone(392,392,.4,.12);tone(value===0?588:294,value===0?784:196,.8,.12,.19);}
      }
    }
  }
  return {
    start,update,
    pause(){
      if(!ctx)return;
      motor.gain.setTargetAtTime(0,ctx.currentTime,.035);
      for(const finish of tones)finish(true);
      traffic.pause();weather.stop();rack.clear();
      for(const s of passes)s.stop();
      passes.clear();
    },
    volume(v){
      if(!ctx)return;
      if(!v){traffic.pause();weather.stop();}
      master.gain.setTargetAtTime(v,ctx.currentTime,.02);
    }
  };
}
