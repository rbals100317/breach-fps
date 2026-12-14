// Cosmetic feedback only. This module reads an existing streak and never
// changes the score, round state, equipment stats or saved choices.
import {PRINTS} from './inlays.js';

export const STEPS=['기본','점화','공명','각성'];
export const STAGE_NUMBERS=['','I','II','III'];
export const MATCH_STEPS=[1,2,3],COURT_STEPS=[1,3,5];
export function stageFor(streak,practice=false){
 const marks=practice?COURT_STEPS:MATCH_STEPS;
 return Number.isFinite(streak)?Number(streak>=marks[0])+Number(streak>=marks[1])+Number(streak>=marks[2]):0;
}
const symbols={
 dawn:'<circle r="8"/><circle r="4" fill="currentColor"/><path d="M0-19L2-11H-2ZM0 19L2 11H-2ZM-19 0L-11 2V-2ZM19 0L11 2V-2Z" fill="currentColor"/><path d="M-12-12L-8-8M8 8L12 12M-12 12L-8 8M8-8L12-12"/>',
 tide:'<circle r="4" cy="-2" fill="currentColor"/><path d="M-16 6Q-10-3-1 4T16 2M-15 11Q-8 4 0 10T15 8M-13-1Q-8-12 3-14Q12-14 15-6Q8-9 7-5"/>',
 grid:'<path d="M-17 8L-10-8H-4L-11 8ZM-6 8L1-8H7L0 8ZM5 8L12-8H18L11 8Z" fill="currentColor" stroke-width=".5"/>',
 aurora:'<ellipse rx="19" ry="6" transform="rotate(-29)"/><circle r="12" opacity=".6"/><path d="M0-16L3-3L12 0L3 3L0 16L-3 3L-12 0L-3-3Z" fill="currentColor"/>',
 jade:'<path d="M0-17L14 0L0 17L-14 0ZM0-11L7 0L0 11L-7 0Z"/><path d="M0-9V9L6 0Z" fill="currentColor"/>',
 ghost:'<path d="M0-17V17M-15-8L15 8M15-8L-15 8M-5-13L0-8L5-13M-5 13L0 8L5 13M-14-3L-8-4L-9-10M14-3L8-4L9-10M-14 3L-8 4L-9 10M14 3L8 4L9 10"/><circle r="4" fill="currentColor"/>'
};
export function skinSigil(id,level){
 const ticks=[];
 for(let i=0;i<3;i++){
  const a=i*120;
  ticks.push('<path transform="rotate('+a+')" opacity="'+(level>i?1:.19)+'" d="M-16.5-13A21 21 0 0 1 16.5-13" stroke-width="2.8"/>');
 }
 return '<svg viewBox="-26 -26 52 52" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><circle r="24" fill="#08111c" stroke-opacity=".42"/>'+ticks.join('')+'<g transform="scale(.85)">'+(symbols[id]||'')+'</g></svg>';
}
const chimes={
 dawn:[57,64,69,'triangle'],tide:[62,69,76,'sine'],grid:[55,62,67,'triangle'],
 aurora:[63,70,77,'sine'],jade:[60,64,72,'sine'],ghost:[66,73,78,'sine']
};
export function ringChime(context,master,id,stage){
 const notes=chimes[id];
 if(!notes||!Number.isInteger(stage)||stage<1||stage>3||!context||!master)return;
 // Schedule on the audio clock so notes are equally spaced even on slow frames.
 for(let i=0;i<stage;i++){
  const hz=440*2**((notes[i]-69)/12),at=context.currentTime+i*.069;
  const end=at+(id==='grid'?.19:.39);
  const voice=context.createOscillator(),env=context.createGain();
  voice.type=notes[3];voice.frequency.setValueAtTime(hz,at);
  voice.frequency.exponentialRampToValueAtTime(hz*(id==='tide'?1.025:id==='grid'?.965:1.003),end);
  env.gain.setValueAtTime(.0001,at);
  env.gain.exponentialRampToValueAtTime(.052,at+.012);
  env.gain.exponentialRampToValueAtTime(.0001,end);
  voice.connect(env);env.connect(master);voice.start(at);voice.stop(end+.02);
 }
}

// Keep the two clocks independent. Re-entering a mode, resuming it or
// changing models while charged must never play a promotion a second time.
export function stageMeter(node,skins,sound,practice=false){
 let stage=0,born=-10,showing=false;
 function hide(){node.hidden=true;showing=false;}
 function reset(){stage=0;born=-10;hide();}
 function sync(key,streak,time){
  const next=stageFor(streak,practice),promoted=next>stage;
  if(next!==stage)hide();
  stage=next;
  if(promoted){
   const skin=PRINTS.find(p=>p.id===skins.get(key)),dye=skin?.dyes[skins.dye(key)];
   if(dye){
    born=time;showing=true;
    node.style.setProperty('--flare',dye.colors[3]);
    node.innerHTML=skinSigil(skin.id,stage)+'<span>'+skin.label+'　·　'+(practice?'연습':'경기')+'<b>'+STEPS[stage]+'　'+STAGE_NUMBERS[stage]+'</b></span>';
    node.hidden=false;
    sound(skin.id,stage);
   }
  }
  if(showing){
   const elapsed=time-born;
   if(elapsed>1.45||elapsed<0)hide();
   else{
    const enter=skins.effects()?Math.max(0,1-elapsed/.22)**3:0;
    node.style.opacity=String(Math.min(1,(1.45-elapsed)*3.6));
    node.style.transform='translate(-50%,'+Math.round(9*enter)+'px) scale('+(1+.11*enter)+')';
   }
  }
  return stage;
 }
 reset();
 return {sync,reset,get level(){return stage;}};
}
