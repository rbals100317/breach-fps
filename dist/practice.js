// A standalone arcade round. No world simulation, combat state or match record.
export const EXERCISES=[
 {id:'still',label:'고정',count:5,help:'다섯 표적을 자유롭게 선택하세요. 맞힌 표적은 다른 칸에 나타납니다.'},
 {id:'drift',label:'이동',count:4,help:'각기 다른 속도로 이동하는 표적을 따라가 보세요.'},
 {id:'pulse',label:'반응',count:1,help:'바깥 고리가 닫히기 전에 밝은 표적을 맞히세요. 놓치면 연속 기록이 끊깁니다.'}
];
export const PRACTICE_TIMES=[30,60,0];
export const targetRadius=.49;
export function practiceRound({mode='still',duration=30,random=Math.random}={}){
 const exercise=EXERCISES.find(m=>m.id===mode)||EXERCISES[0];
 const limit=PRACTICE_TIMES.includes(duration)?duration:30;
 const state={mode:exercise.id,duration:limit,phase:'ready',elapsed:0,score:0,shots:0,hits:0,expired:0,
  combo:0,maxCombo:0,targets:[],timeToGo:limit};
 const startCells={still:[0,8,12,16,24],drift:[1,9,15,23],pulse:[12]};
 const choose=(t,first=false)=>{
  // Sampling a finite free set also works when randomness is deterministic.
  const available=[];
  for(let i=0;i<25;i++){
   if(state.targets.some(p=>p.cell===i))continue;
   if(t.cell!=null&&Math.abs(i%5-t.cell%5)+Math.abs(Math.floor(i/5)-Math.floor(t.cell/5))<2)continue;
   available.push(i);
  }
  t.cell=first?startCells[state.mode][t.id]:available[Math.floor(random()*available.length)];
  t.born=state.elapsed;t.life=Math.max(.83,1.55-Math.min(18,state.combo)*.04);
  t.x=(t.cell%5-2)/2;t.y=(2-Math.floor(t.cell/5))/2;
  t.remaining=1;
 };
 for(let i=0;i<exercise.count;i++){
  const t={id:i};choose(t,true);state.targets.push(t);
 }
 // A drifting disk stays within its lane. The motion is a function of absolute
 // simulation time, making it independent of refresh rate or pauses.
 function position(t){
  if(exercise.id==='drift'){
   const sign=t.id%2?-1:1;
   t.x=.85*Math.sin((t.id*1.7+.54)+(t.offset||0)+state.elapsed*(.94+.15*t.id))*sign;
   t.y=.84-.56*t.id;
  }
  if(exercise.id==='pulse')t.remaining=Math.max(0,1-(state.elapsed-t.born)/t.life);
 }
 state.targets.forEach(position);
 function finish(){state.phase='finished';}
 function tick(dt){
  if(state.phase!=='live'||!(dt>0)||!Number.isFinite(dt))return;
  state.elapsed+=dt;
  if(limit){
   state.elapsed=Math.min(limit,state.elapsed);
   state.timeToGo=Math.max(0,limit-state.elapsed);
  }
  for(const t of state.targets){
   if(exercise.id==='pulse'&&state.elapsed>=t.born+t.life-1e-8){
    const next=t.born+t.life;
    state.expired++;state.combo=0;choose(t);t.born=next;
    if(state.elapsed-t.born>=t.life){
     const more=Math.floor((state.elapsed-t.born)/t.life);
     state.expired+=more;t.born+=more*t.life;
    }
   }
   position(t);
  }
  if(limit&&state.timeToGo<=0)finish();
 }
 function tap(x,y,halfWidth,halfHeight){
  if(state.phase!=='live')return null;
  state.shots++;
  const t=state.targets.find(t=>Math.hypot(t.x*halfWidth-x,t.y*halfHeight-y)<=targetRadius);
  if(!t){state.combo=0;return null;}
  const points=100+Math.min(10,state.combo)*10;
  const result={x:t.x*halfWidth,y:t.y*halfHeight,points};
  state.score+=points;state.hits++;state.combo++;state.maxCombo=Math.max(state.combo,state.maxCombo);
  if(exercise.id==='drift'){
   // Resume from the opposite half of the lane without a duplicate at zero.
   t.born=state.elapsed;
   t.offset=(t.offset||0)+Math.PI;
   if(Math.abs(t.x)<.34)t.offset+=Math.PI*.5;
   position(t);
  }else choose(t);
  return result;
 }
 return {state,tick,tap,finish,start(){if(state.phase==='ready'||state.phase==='paused')state.phase='live';},
  pause(){if(state.phase==='live')state.phase='paused';},
  get accuracy(){return state.shots?Math.round(100*state.hits/state.shots):0;}};
}

export function practiceRecords(storage){
 const key='breach-practice-v1';
 let data={};try{const saved=JSON.parse(storage.getItem(key));if(saved&&typeof saved==='object'&&!Array.isArray(saved))data=saved;}catch{}
 const id=(mode,duration)=>mode+'-'+duration;
 function best(mode,duration){
  const value=data[id(mode,duration)];
  return Number.isSafeInteger(value)&&value>0?value:0;
 }
 function record(s){
  if(s.phase!=='finished'||!s.duration||s.timeToGo>0||s.score<=best(s.mode,s.duration))return false;
  data[id(s.mode,s.duration)]=s.score;
  try{storage.setItem(key,JSON.stringify(data));}catch{}
  return true;
 }
 return {best,record};
}
