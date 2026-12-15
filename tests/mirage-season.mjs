import {Mirage} from '../dist/mirage.js';
import {FrontMatch} from '../dist/front-match.js';
import assert from 'node:assert/strict';
const defend=process.argv[2]==='defend';
const min=Number(process.argv[3]||120);
const max=min+Number(process.argv[4]||4);
let wins=0,verified=0;
const map=new Mirage(defend);
for(let seed=min;seed<max;seed++){
const g=new FrontMatch(map,{auto:true,seed});let b=0;
let cars=g.cars;
const fleet=[0,1].map(t=>[cars.filter(c=>c.team===t&&c.driver).length,cars.filter(c=>c.team===t).length]);
assert.equal(cars.filter(c=>map.blocked(c.x,c.z,c.r)).length,0);
assert.equal(fleet[g.siege.attack][1],36);
assert.equal(fleet[g.siege.defend][1],24);
while(!g.finished&&g.time<721){g.step();if(g.tick%90===0){
for(const a of g.actors){
  if(a.alive&&(!Number.isFinite(a.x+a.y+a.z)||map.blocked(a.x,a.z,a.car?.r??.48)))b++;
  if(a.alive)verified++;
}
for(const c of g.cars){
  if(c.fixed)assert.ok(c.x===c.home.x&&c.z===c.home.z);
  assert.ok(!c.driver||c.riders.includes(c.driver));
  assert.ok(!c.retired||(!c.driver&&!c.hp));
}
if(seed===min&&g.tick%1800===0)console.log(g.time,g.siege.open.map(i=>g.zones[i].count.join('/')+':'+g.zones[i].progress.toFixed(2)),g.stats.wrecks,g.stats.downs,g.stats.batteries,g.tickets);
}}
assert.ok(g.finished);assert.equal(b,0);
assert.ok(g.stats.batteries>0);assert.ok(g.stats.wrecks>0);
if(g.winner===g.siege.attack)wins++;
console.log('end',seed,g.siege.history.map(o=>o.id+':'+o.at.toFixed()),'ATK',g.winner===g.siege.attack,'time',g.time,'power',g.tickets,'blocked',b,'craters',g.stats.craters);
}
console.log('Mirage /',defend?'defend':'attack','seeds',min,max-1,'attack wins',wins,'defense wins',max-min-wins,'checks',verified);
