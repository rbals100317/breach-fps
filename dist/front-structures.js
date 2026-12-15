// Saltwind's buildings are a set of removable game pieces. No new solids
// are ever added in the occupied part of a road or beside a player.
export const SALT_CRASH={chip:65,collapse:108};
export function saltTileIndex(x,z){
  return Math.floor((x+800)/100)+16*Math.floor((z+600)/100);
}
export function saltPieces(b,x,z,all){
  if(all||b.parts||b.type==='wall')return [];
  if(b.type==='mast'||b.type==='silo'||b.type==='turbine'){
    return [{...b,h:Math.min(3.35,b.h*.41),type:'stump'}];
  }
  const long=b.w>=b.d,axis=long?'x':'z',width=long?'w':'d';
  const span=b[width],mid=b[axis],where=long?x:z;
  const gap=Math.min(span*.57,Math.max(5.4,span*.38));
  const cuts=b.type==='hall'?[-span/2,-gap/2,gap/2,span/2]:[-span/2,0,span/2];
  const parts=[];
  let lost=false;
  for(let i=1;i<cuts.length;i++){
    const lo=cuts[i-1],hi=cuts[i];
    if(!lost&&(where<=mid+hi||i===cuts.length-1)){lost=true;continue;}
    parts.push({...b,[axis]:mid+(lo+hi)*.5,[width]:hi-lo,landmark:false});
  }
  return parts;
}

// Only rescan edges in the small neighbourhood around a removed section.
// Clearing space can only *lower* travel cost. Queue those improvements and
// share the result between the human route and every squad.
export function saltOpenRoutes(map,b){
  const {nodes,cost,edges}=map;
  const i0=Math.max(0,Math.floor((b.x-b.w/2+800)/8)-2);
  const i1=Math.min(199,Math.floor((b.x+b.w/2+800)/8)+2);
  const j0=Math.max(0,Math.floor((b.z-b.d/2+600)/8)-2);
  const j1=Math.min(149,Math.floor((b.z+b.d/2+600)/8)+2);
  const seeds=new Set();
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const index=i+j*200,{x,z}=nodes[index];
    if(!cost[index]){
      if(map.blocked(x,z,2.4))continue;
      cost[index]=map.roadDistance(x,z)<-1?1:1.38;
    }
    for(const id of [index-201,index-200,index-199,index-1]){
      if(!cost[id]||Math.abs(nodes[id].x-x)>8)continue;
      const list=edges[index];
      let exists=false;
      for(let k=0;k<list.length;k+=2)if(list[k]===id){exists=true;break;}
      if(exists)continue;
      const dx=nodes[id].x-x,dz=nodes[id].z-z;
      if(map.blocked(x+dx*.25,z+dz*.25,2.4)||map.blocked(x+dx*.5,z+dz*.5,2.4)||map.blocked(x+dx*.75,z+dz*.75,2.4))continue;
      const w=(cost[index]+cost[id])*(dx&&dz?Math.SQRT1_2:.5);
      list.push(id,w);edges[id].push(index,w);seeds.add(index);seeds.add(id);
    }
  }
  for(const id of seeds)for(let goal=0;goal<map.flows.length;goal++)map.queue.push(goal*nodes.length+id);
}
export function saltRelax(map,budget=240){
  const {queue,nodes,edges,costs,flows}=map;
  let head=map.readAt;
  while(head<queue.length&&budget-- > 0){
    const code=queue[head++],goal=Math.floor(code/nodes.length),i=code%nodes.length;
    const links=edges[i],dist=costs[goal];
    for(let j=0;j<links.length;j+=2){
      const to=links[j],v=dist[i]+links[j+1];
      if(v+1e-7>=dist[to])continue;
      dist[to]=v;flows[goal][to]=i;
      queue.push(goal*nodes.length+to);
    }
  }
  if(head===queue.length)queue.length=head=0;
  map.readAt=head;
}
