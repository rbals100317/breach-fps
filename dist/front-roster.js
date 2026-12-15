// One layout shared by simulation, scene selection and scoreboard.
// Members of a squad are contiguous, and each team occupies one whole range.
export const FRONT_ROSTER=Object.freeze({
  teamSize:64,total:128,unit:4,
  letters:Object.freeze(Array.from('ABCDEFGHIJKLMNOP')),
  // Lane is the initial front. Squads can still reassign as flags change.
  lanes:Object.freeze([-1,-1,0,0,1,1,-1,1,0,0,-1,1,0,1,-1,0]),
  rides:Object.freeze(['scout','carrier','vector','scout','vector','scout','medic','medic','carrier','medic'])
});
export function frontRanking(game,team){
  return game.actors.slice(team*FRONT_ROSTER.teamSize,(team+1)*FRONT_ROSTER.teamSize)
    .sort((a,b)=>b.points-a.points||a.id-b.id);
}
