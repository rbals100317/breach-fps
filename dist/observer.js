import {drawCore} from './beacons.js';
import {RELAY} from './relay.js';
import {UTILITIES} from './utility.js';
import {Match} from './core.js';
import {LEVELS,locationName,BOUNDS} from './maps.js';

// A separate, CPU-only simulation. It shares the rules and 60 Hz clock with a
// regular game. It never reads from a live player's session or writes records.
export function createObserver($,show,current){
 const canvas=$('paths'),ctx=canvas.getContext('2d');
 const status={collect:'코어 회수',relay:'거점 이동 · 점유',idle:'준비',explore:'자유 이동',interact:'목표 수행',support:'목표 주변 이동',
  deliver:'구역으로 이동',engage:'교전 중',zone:'담당 구역 이동',investigate:'마지막 목격 지점 확인',recover:'목표 회수'};
 const sky='#78dce4',gold='#ffc256',coral='#f09271',white='#e5efef';
 let game=null,index=0,running=false,acc=0,scale,ox,oy,refresh=0;
 for(const map of Object.values(LEVELS))$('labMap').add(new Option(map.ko,map.id));
 function choose(id){
  index=id;refresh=0;
  for(const b of $('labRoster').children)b.setAttribute('aria-pressed',String(Number(b.dataset.runner)===id));
 }
 function control(){
  $('labPlay').textContent=game?.phase==='ended'?'새 경기':running?'일시정지':'계속 보기';
  $('labStatus').textContent=game?.phase==='ended'?'경기 종료':running?'●  LIVE':'Ⅱ  일시정지';
 }
 function init(){
  const config=current();
  game=new Match({mode:$('labMode').value,map:$('labMap').value,spectator:true,difficulty:config.difficulty});
  running=true;acc=0;
  // Open on the first live round to show actual decisions straight away.
  while(game.phase==='buy')game.update(1/60);
  for(let i=0;i<24;i++)game.update(1/60);
  game.events.length=0;
  const menu=$('labRoster');menu.replaceChildren();
  menu.style.setProperty('--across',game.mode==='dm'?4:5);
  for(const actor of game.actors){
   const b=document.createElement('button');
   b.textContent=actor.name;b.dataset.runner=actor.id;
   b.style.setProperty('--clan',game.mode==='dm'?'#c3cfd9':actor.team?coral:sky);
   b.onclick=()=>choose(actor.id);menu.append(b);
  }
  choose(0);control();
  $('labHeading').textContent=game.level.title;
  $('cellTotal').textContent=game.nav.nodes.length+'개';
 }
 function close(){
  game=null;show('lab',false);show('menu');$('openLab').focus({preventScroll:true});
 }
 $('openLab').onclick=()=>{
  const {map,mode}=current();
  $('labMap').value=map;$('labMode').value=mode;$('labSpeed').value='1';
  show('menu',false);show('lab');$('labBack').focus({preventScroll:true});init();
 };
 $('labBack').onclick=close;
 $('labMap').onchange=$('labMode').onchange=$('labReset').onclick=init;
 $('labPlay').onclick=()=>{if(game.phase==='ended')init();else{running=!running;control();}};
 canvas.onclick=e=>{
  if(!game||!scale)return;
  const r=canvas.getBoundingClientRect();
  let best=3.3,winner;
  for(const b of game.actors)if(b.alive){
   const d=Math.hypot((e.clientX-r.left-ox)/scale-b.x,(e.clientY-r.top-oy)/scale-b.z);
   if(d<best){winner=b;best=d;}
  }
  if(winner)choose(winner.id);
 };
 function keyboard(e){
  if(e.code==='Escape')close();
  if(['SELECT','BUTTON'].includes(e.target.tagName))return;
  if(e.code==='Space'&&!e.repeat){e.preventDefault();$('labPlay').click();}
 }
 function info(bot){
  const m=game,l=m.level;
  const time=m.mode!=='tactical'?m.limit:m.bomb?.state==='planted'?m.bomb.timer:m.phaseTime;
  const minutes=Math.floor(Math.max(0,time)/60);
  $('labTime').textContent=[minutes,Math.floor(Math.max(0,time))%60].map(v=>String(v).padStart(2,'0')).join(':')+
    (m.cache?'　'+m.score.join(' – ')+'　코어 '+m.cache.items.length+'개':m.relay?'　'+m.score.join(' – ')+'　거점 '+m.relay.point.label+' · '+Math.ceil(m.relay.seconds)+'초':m.mode==='tactical'?'　R'+m.round+'　'+m.score.join(' – '):'　'+Math.max(...m.actors.map(a=>a.kills))+' / 20');
  for(const a of m.actors)$('labRoster').children[a.id].classList.toggle('out',!a.alive);
  $('labName').textContent=bot.name;
  const waiting={buy:'준비 시간',roundEnd:'라운드 종료',ended:'경기 종료'}[m.phase];
  const intent=waiting||(!bot.alive?'재출격 대기':bot.escapeUntil>m.time?'막힌 길 벗어나는 중':
   bot.intent==='recover'&&m.bomb?.state==='planted'?'목표로 이동':status[bot.intent]);
  $('labIntent').textContent=intent;
  const location=p=>locationName(l,p).split(' / ').pop().trim();
  const to=bot.goal&&bot.path.length&&bot.alive&&!waiting?'　→　'+location(bot.goal):'';
  $('labObjective').textContent=location(bot)+to;
  const live=bot.alive&&m.phase==='live';
  $('portalsCrossed').textContent=!live||!bot.goal?'대기':bot.corridor.length?bot.corridor.length+'개 연결선':'직선 이동';
  $('pointsLeft').textContent=live&&bot.path.length?'남은 지점 '+bot.path.length+'개':'대기';
 }
 const screen=p=>[ox+p.x*scale,oy+p.z*scale];
 function poly(points,color,line=1,fill=false,dash=[]){
  ctx.beginPath();for(const p of points)ctx.lineTo(...screen(p));
  ctx.setLineDash(dash);ctx.lineWidth=line;
  if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill();}
  else{ctx.strokeStyle=color;ctx.stroke();}
  ctx.setLineDash([]);
 }
 function disk(p,r,color,stroke=false){
  ctx.beginPath();ctx.arc(...screen(p),r,0,Math.PI*2);
  if(stroke){ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();}
  else{ctx.fillStyle=color;ctx.fill();}
 }
 function rectangle(x,z,w,d,fill,stroke){
  const xy=screen({x,z});
  if(fill){ctx.fillStyle=fill;ctx.fillRect(...xy,w*scale,d*scale);}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.strokeRect(...xy,w*scale,d*scale);}
 }
 const centered=(b,fill,stroke)=>rectangle(b.x-b.w/2,b.z-b.d/2,b.w,b.d,fill,stroke);
 function tag(text,p,color,dy=0,size=11){
  const [x,y]=screen(p);ctx.font='bold '+size+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.strokeStyle='#101b26';ctx.lineWidth=3;ctx.strokeText(text,x,y+dy);
  ctx.fillStyle=color;ctx.fillText(text,x,y+dy);
 }
 function draw(bot){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  ctx.lineJoin='round';ctx.lineCap='round';
  scale=Math.min((w-25)/(2*BOUNDS.x+4),(h-17)/(2*BOUNDS.z+4));ox=w*.5;oy=h*.5;
  const level=game.level;
  rectangle(-BOUNDS.x,-BOUNDS.z,2*BOUNDS.x,2*BOUNDS.z,'#1c303e','#516673');
  for(const b of level.solids)if(b.type!=='wall')centered(b,'#0b151f','#455868');
  for(const hall of level.galleries)centered(hall.open,'#3c6571aa','#78adbd64');
  for(const s of level.stairs)for(const step of s.steps)centered(step,'#080a0c0a','#80999957');
  if($('labMesh').checked)for(const c of game.nav.nodes){
   rectangle(c.x0,c.z0,c.x1-c.x0,c.z1-c.z0,'#65c9e013','#79bfcd48');
  }
  if(game.relay){
   const r=game.relay,c=r.owner===0?sky:r.owner===1?coral:gold;
   disk(r.point,scale*RELAY.radius,c+'38');disk(r.point,scale*RELAY.radius,c,true);
   tag(r.point.label,r.point,c,0,15);
   if(r.seconds<=7&&!r.overtime&&game.limit>r.seconds)tag('NEXT',r.next,white,0,11);
  }else if(game.cache){
   for(const c of game.cache.items)drawCore(ctx,ox+c.x*scale,oy+c.z*scale,c.team,c.team<0?8:5);
  }else if(game.mode==='tactical')for(const s of level.sites){
   const c=s.name==='A'?coral:sky;
   disk(s,scale*4.62,c+'18');disk(s,scale*4.62,c+'91',true);tag(s.name,s,c,0,16);
  }
  for(const cloud of game.utility.clouds){
   disk(cloud,cloud.radius*scale,'#a0d6d354');disk(cloud,cloud.radius*scale,'#a0d6d377',true);
  }
  for(const item of game.utility.flying){
   disk(item,5,'#111d28');disk(item,3.7,UTILITIES[item.kind].color);
  }
  if(bot.alive&&game.phase==='live'){
   if($('labRoute').checked&&bot.corridor.length){
    const path=[bot.routeOrigin];
    for(const k of bot.corridor){
     const {left:a,right:b}=game.nav.portals[k];
     poly([a,b],sky+'ab',2);
     path.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
    }
    path.push(game.nav.project(bot.goal));poly(path,sky,1.9,false,[4,4]);
   }
   if($('labFunnel').checked&&bot.path.length){
    const points=[bot,...bot.path];
    poly(points,'#16232a',5);poly(points,gold,2.35);
    for(const p of bot.path){disk(p,3.4,'#0d161c');disk(p,2.2,gold);}
    disk(points.at(-1),7.5,gold,true);
   }
  }
  const b=game.bomb;
  if(b&&['dropped','planted'].includes(b.state))disk(b,8,'#ff7d61',true);
  for(const a of game.actors)if(a.alive){
   const focus=a===bot,r=focus?6:4.2,color=focus?gold:game.mode==='dm'?white:a.team?coral:sky;
   ctx.save();ctx.translate(...screen(a));ctx.rotate(-a.yaw);
   ctx.beginPath();ctx.moveTo(0,-r-6);ctx.lineTo(-3,-r);ctx.lineTo(3,-r);ctx.fillStyle=color;ctx.fill();ctx.restore();
   disk(a,r+1.75,'#090d15');disk(a,r,color);
   if(a.dazzle>.19)disk(a,r+3.5,'#fff0ba',true);
   if(focus){disk(a,r+4.5,color,true);tag(a.name,a,white,19);}
   if(b?.carrier===a.id)disk(a,r+7.5,'#f1b180',true);
  }
 }
 function render(dt){
  if(!game)return;
  if(running){
   acc+=Math.min(.1,dt)*Number($('labSpeed').value);
   while(acc>=1/60&&game.phase!=='ended'){game.update(1/60);acc-=1/60;}
   game.events.length=0;
   if(game.phase==='ended'){running=false;control();}
  }
  const selected=game.actors[index];draw(selected);refresh-=dt;
  if(refresh<=0){info(selected);refresh=.12;}
 }
 return {get active(){return !!game;},render,keyboard,
  snapshot:()=>game?{map:game.level.id,bot:index,time:game.time,running,phase:game.phase}:null};
}
