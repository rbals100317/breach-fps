// Deterministic, headless Frontline matches. Timings exclude rendering and
// checks. Run with npm run simulate-front -- 4 7 for seeds 7 through 10.
import assert from 'node:assert/strict';
import {Ashfall} from '../dist/ashfall.js';
import {Saltwind} from '../dist/saltwind.js';
import {FrontMatch,FRONT} from '../dist/front-match.js';

const rounds=Number(process.argv[2]??4),seed=Number(process.argv[3]??7);
assert.ok(Number.isSafeInteger(rounds)&&rounds>0&&Number.isSafeInteger(seed));
const map=process.argv[4]==='ashfall'?new Ashfall():new Saltwind();
const results=[];
let samples=0;
for(let i=0;i<rounds;i++){
  const game=new FrontMatch(map,{seed:seed+i,auto:true});
  assert.equal(game.actors.length,128);
  for(const team of [0,1])assert.equal(game.actors.filter(a=>a.bot&&a.team===team).length,64);
  const timings=[];
  assert.equal(map.modified.size,0);
  while(!game.finished){
    const start=performance.now();
    game.step();
    timings.push(performance.now()-start);
    game.events.length=0;
    if(game.tick%30===0||game.finished){
      assert.ok(game.tick<=Math.ceil(FRONT.seconds/FRONT.step));
      for(const a of game.actors){
        if(!a.alive)continue;
        assert.ok(Number.isFinite(a.x+a.y+a.z+a.health+a.yaw));
        assert.ok(!map.blocked(a.x,a.z,a.car?.r??.44),'Stuck actor '+a.id+' in seed '+(seed+i)+' at '+game.time);
        samples++;
      }
      for(const c of game.cars){
        assert.ok(!map.blocked(c.x,c.z,c.r)&&Number.isFinite(c.speed+c.odometer));
        assert.equal(c.driver,c.riders[0]??null);
        assert.ok(c.riders.length<=c.seats);
      }
      assert.ok(game.fx.length<=112);
    }
  }
  const {caps,arrivals,wrecks,sections,collapsed,crashes}=game.stats;
  timings.sort((a,b)=>a-b);
  const ms=q=>+timings[Math.floor(timings.length*q)].toFixed(3);
  results.push({seed:seed+i,seconds:Math.ceil(game.time),winner:FRONT.team[game.winner]??'DRAW',
    downs:game.stats.downs,rescues:game.stats.rescues,caps,arrivals,wrecks,sections,collapsed,crashes,medianMs:ms(.5),p95Ms:ms(.95)});
}
console.table(results);
console.log('Validated',samples,'live player positions across',rounds,'matches');
