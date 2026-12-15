// Only the current life contributes to the summary. Opponents' activity
// after the player goes out must not change the numbers on the card.
export function lifeReport(){
 const stats={sent:0,taken:0,hits:0,impacts:0,opponent:-1};
 function reset(){stats.sent=stats.taken=stats.hits=stats.impacts=0;stats.opponent=-1;}
 function apply(e){
  if(e.type==='spawn'&&e.actor===0){reset();return;}
  if(stats.opponent!==-1)return;
  if(e.type==='kill'&&e.actor===0){stats.opponent=e.attacker;return;}
  if(e.type!=='hit'||!e.loss)return;
  if(!e.actor){stats.taken+=e.loss;stats.impacts++;}
  else if(!e.attacker){stats.sent+=e.loss;stats.hits++;}
 }
 return {stats,reset,apply};
}
export function nextSpectator(m,id,step=0){
 if(!m||m.mode!=='tactical'||m.player.alive)return null;
 const team=m.player.team,actors=m.actors,n=actors.length;
 if(!step&&actors[id]?.alive&&actors[id].team===team)return actors[id];
 for(let j=1;j<=n;j++){
  const a=actors[(id+(step<0?-j:j)+n)%n];
  if(a.alive&&a.team===team)return a;
 }
 return null;
}
export function createSideline($){
 const report=lifeReport(),hud=$('hud'),card=$('death');
 let focus=0,angle=0,cut=true;
 function reset(){
  report.reset();focus=0;cut=true;card.classList.add('hidden');hud.classList.remove('out-of-play');
 }
 function event(e,m){
  if(e.type==='spawn'&&!e.actor){reset();return;}
  report.apply(e);
  if(e.type==='kill'&&!e.actor){
   const s=report.stats;
   hud.classList.add('out-of-play');card.classList.remove('hidden');
   $('fallName').textContent=e.attacker===0?'자기 피해':m.actors[s.opponent].name+'에게 탈락';
   $('fallSent').textContent=s.sent+' · '+s.hits+'회';
   $('fallTaken').textContent=s.taken+' · '+s.impacts+'회';
   $('fallTeam').hidden=m.mode!=='tactical';
   focus=0;cut=true;paint(m);
  }
 }
 function choose(m,dir=0){
  const ally=nextSpectator(m,focus,dir);
  if(ally&&ally.id!==focus){focus=ally.id;cut=true;}
  if(!ally)focus=0;
  return ally;
 }
 function paint(m){
  if(m.player.alive)return;
  const ally=choose(m);
  if(m.mode==='tactical'){
   $('fallTimer').textContent=ally?'아군 관전':'다음 라운드 대기';
   $('fallTeam').textContent=ally?ally.name+'　'+ally.health+' HP　·　← → 또는 좌우 클릭으로 전환':'생존한 아군이 없습니다';
  }else{
   const left=Math.max(0,m.player.respawnAt-m.time);
   $('fallTimer').textContent='재출격 '+left.toFixed(1)+'초';
   $('fallMeter').style.transform='scaleX('+Math.min(1,left/3)+')';
  }
  $('fallMeter').hidden=m.mode==='tactical';
 }
 function look(a,dt,calm){
  const delta=a.yaw-angle;
  if(cut||calm)angle=a.yaw;
  else angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-Math.max(0,dt)*15));
  cut=false;return angle;
 }
 return {reset,event,choose,paint,look,get focus(){return focus;}};
}
