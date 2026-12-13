import {LEVELS} from './maps.js';

const matchNames={dm:'데스매치',relay:'거점전',tactical:'폭파전'};
const resultNames=['승리','패배','무승부'];
const tierNames={easy:'쉬움',normal:'보통',hard:'어려움'};
export function summarizeMatch(m,stamp=Date.now()){
 const p=m.player;
 const result=m.result===0?0:m.result===-1?2:1;
 const stats=[p.kills,p.deaths,p.assists,p.headshots,p.best,p.damageDone,Math.round(p.stationTime)];
 return {stamp,map:m.level.id,mode:m.mode,level:m.difficulty,result,stats,
  seconds:Math.max(1,Math.round(m.time)),score:[...m.standings()],
  winner:m.mode==='dm'?m.actors[m.result].name:'',
  points:m.timeline.map(([t,a,b])=>[Math.round(t*10)/10,a,b])};
}
export function readRecaps(storage){
 try{
  const rows=JSON.parse(storage.getItem('breach-recaps')||'[]');
  return rows.filter(x=>x&&Object.hasOwn(LEVELS,x.map)&&Object.hasOwn(matchNames,x.mode)&&
   Array.isArray(x.stats)&&x.stats.length===7&&x.stats.every(Number.isFinite)&&
   Number.isFinite(x.seconds)&&x.seconds>0&&Number.isFinite(x.stamp)&&
   Array.isArray(x.score)&&x.score.length===2&&x.score.every(Number.isFinite)&&
   Array.isArray(x.points)&&x.points.length&&x.points.length<400&&
   x.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))).slice(0,12);
 }catch{return [];}
}
export function scoreSeries(row,team){
 const high=Math.max(...row.score,1);
 const at=t=>Math.min(570,12+558*t/row.seconds).toFixed(2);
 const y=q=>(120-q*103/high).toFixed(2);
 let d='M12 120';
 for(const item of row.points)d+=' H'+at(item[0])+' V'+y(item[team+1]);
 return d+' H570';
}
export function createRecap($,show,formatTime){
 const date=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 let rows=[];
 try{rows=readRecaps(localStorage);}catch{}
 const title=row=>LEVELS[row.map].ko+'  /  '+matchNames[row.mode];
 function draw(row){
  const [kills,deaths,assists,headshots,best,total,duration]=row.stats;
  const dm=row.mode==='dm',relay=row.mode==='relay';
  $('resultEyebrow').textContent=title(row)+'　·　'+tierNames[row.level]+'　/　'+formatTime(row.seconds);
  $('resultTitle').textContent=['VICTORY','DEFEAT','DRAW'][row.result];
  $('resultTitle').dataset.result=row.result;
  $('resultSub').textContent=dm?row.winner+' 승리　·　'+Math.max(...row.score)+'킬':
   row.score.join('  –  ')+'　·　'+['우리 팀 승리','상대 팀 승리','무승부'][row.result];
  $('resultKills').textContent=kills;$('resultDeaths').textContent=deaths;
  $('resultKD').textContent=(kills/Math.max(1,deaths)).toFixed(2);
  $('resultBest').textContent=best;
  $('resultExtraLabel').textContent=relay?'거점 체류':dm?'헤드샷':'도움';
  $('resultExtra').textContent=relay?duration+'초':dm?headshots:assists;
  $('resultMore').textContent='피해량 '+total.toLocaleString('ko-KR')+
   (dm?'':'　·　헤드샷 '+headshots)+(relay?'　·　도움 '+assists:'');
  $('resultTeam').textContent=(dm?'나 ':'우리 팀 ')+row.score[0];
  $('resultRival').textContent=(dm?'상대 최고 ':'상대 팀 ')+row.score[1];
  $('axisHalf').textContent=formatTime(Math.round(row.seconds/2));
  $('axisEnd').textContent=formatTime(row.seconds);
  for(let i=0;i<2;i++)$('line'+i).setAttribute('d',scoreSeries(row,i));
  $('progression').setAttribute('aria-label','점수 변화 · '+$('resultTeam').textContent+' · '+$('resultRival').textContent);
 }
 function present(row,history){
  $('results').classList.toggle('history',history);
  $('again').hidden=history;
  $('resultLobby').textContent=history?'닫기　ESC':'로비로 돌아가기';
  $('savedGames').hidden=!history;
  draw(row);show('results');
 }
 function storeMatch(match){
  const row=summarizeMatch(match);
  rows=[row,...rows].slice(0,12);
  try{
   localStorage.setItem('breach-recaps',JSON.stringify(rows));
   const prev=JSON.parse(localStorage.getItem('breach-record')||'{}');
   localStorage.setItem('breach-record',JSON.stringify({kills:Math.max(prev.kills||0,row.stats[0]),matches:(prev.matches||0)+1}));
  }catch{}
  present(row,false);
 }
 function browse(){
  if(!rows.length)return;
  const list=$('savedGames');
  list.replaceChildren();
  rows.forEach((row,index)=>{
   const el=document.createElement('option');
   el.textContent=date.format(row.stamp)+'　·　'+title(row)+'　·　'+resultNames[row.result];
   el.value=index;list.append(el);
  });
  list.onchange=()=>draw(rows[Number(list.value)]);
  present(rows[0],true);list.focus();
 }
 $('record').onclick=browse;
 function update(){
  let r;
  try{r=JSON.parse(localStorage.getItem('breach-record')||'null');}catch{}
  $('record').textContent=rows.length?'전적 보기　'+(r?.matches||rows.length)+'경기  ›':r?'최고 '+r.kills+'킬  ·  '+r.matches+'경기':'첫 경기 대기 중';
  $('record').disabled=!rows.length;
  $('record').title=rows.length?'최근 12경기 · 최고 '+(r?.kills??0)+'킬':'경기를 끝내면 기록이 여기에 저장됩니다';
 }
 function close(){show('results',false);$('record').focus();}
 return {get active(){return !$('results').classList.contains('hidden');},update,close,storeMatch};
}
