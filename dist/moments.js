// A short edit list into the original recording. Windows never overlap
// or cross round resets. Keep score changes and scenery in the same clock.
export function bestMoments(tape,limit=5){
 const candidates=[],recent=[],picks=[];
 let start=0,important=-1;
 function award(rank){
  if(important>=0)candidates[important].rank+=rank;
 }
 for(const e of tape.events){
  if(e.kind==='round'){
   for(let i=candidates.length-1;i>=0&&candidates[i].to>=e.t;i--)
    candidates[i].to=e.t-1;
   recent.length=0;important=-1;start=e.t;continue;
  }
  if(e.kind==='roundEnd'){award(2);continue;}
  if(e.kind==='matchEnd'){award(4);continue;}
  let focus=e.a,rank=0;
  switch(e.kind){
   case 'kill':
    if(e.b===e.a)continue;
    rank=e.head?5:4;focus=e.b;break;
   case 'bank':rank=e.value>1?7:4;break;
   case 'plant':rank=5;break;
   case 'deny':rank=2;break;
   default:continue;
  }
  if(focus<0||focus>=tape.names.length)continue;
  while(recent.length&&recent[0].t<e.t-285)recent.shift();
  let from=Math.max(start,e.t-258);
  for(let j=recent.length-1;j>=0;j--){
   const previous=recent[j];
   if(previous.focus!==focus)continue;
   if(previous.kind==='kill'&&e.kind==='kill')rank+=5;
   else rank+=previous.kind==='deny'?1:2;
   from=Math.max(start,Math.min(from,previous.t-72));
  }
  if(!focus)rank+=6;
  if(e.kind==='kill'&&!e.a)rank+=1;
  recent.push({t:e.t,focus,kind:e.kind});
  important=candidates.length;
  candidates.push({event:e,from,to:Math.min(tape.duration,e.t+114),focus,rank});
  // The latest play matters most when several actions are part of a run.
 }
 candidates.sort((a,b)=>b.rank-a.rank||b.event.t-a.event.t);
 for(const c of candidates){
  if(picks.length>=limit)break;
  if(c.from>=c.to||picks.some(p=>c.to>=p.from&&p.to>=c.from))continue;
  picks.push(c);
 }
 return picks.sort((a,b)=>a.from-b.from);
}

// Each manual marker includes four seconds of context and two seconds
// afterwards. Merge overlapping windows for the same viewpoint and split
// at a camera switch. Never borrow a frame from a different round.
export function markedMoments(tape){
 const list=[];
 let start=0,last=null;
 for(const e of tape.events){
  if(e.kind==='round'){
   if(last)last.to=Math.min(last.to,Math.max(last.event.t,e.t-1));
   start=e.t;last=null;
  }
  if(e.kind!=='bookmark')continue;
  const next={event:e,from:Math.max(start,e.t-240),to:Math.min(tape.duration,e.t+120),focus:e.a,marks:1};
  if(last&&last.to>=next.from){
   if(last.focus===next.focus){
    last.to=next.to;last.marks++;last.latest=e.t;
    continue;
   }
   const split=Math.max(last.latest??last.event.t,Math.min(last.to,Math.floor(((last.latest??last.event.t)+e.t)*.5)));
   last.to=split;next.from=Math.min(e.t,split+1);
  }
  list.push(next);last=next;
 }
 return list;
}
