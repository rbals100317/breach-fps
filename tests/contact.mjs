import * as T from '../dist/vendor/three.module.js';
import assert from 'node:assert/strict';

// Geometry can float even with overlapping bounding boxes. Test the connected
// component of the model using segment/triangle intersections, with a separate
// containment test for a solid lying completely inside another one.
function build(b){
 const pos=b.g.attributes.position,points=[],a=b.g.index?.array||Array.from({length:pos.count},(_,i)=>i);
 for(let i=0;i<pos.count;i++)points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(b.mat));
 const tri=[];
 for(let i=0;i<a.length;i+=3){
  const t=new T.Triangle(points[a[i]],points[a[i+1]],points[a[i+2]]);
  t.bbox=new T.Box3().setFromPoints([t.a,t.b,t.c]);
  tri.push(t);
 }
 Object.assign(b,{tri,points});
}
const v=()=>new T.Vector3(),ray=new T.Ray(),tmp=v(),u=v(),edge=v();
function hits(a,b,c){
 const t=edge.subVectors(b,a);
 ray.set(a,t);
 const p=ray.intersectTriangle(c.a,c.b,c.c,false,tmp);
 return p&&p.distanceToSquared(a)<=t.lengthSq()+1e-10;
}
function edgeHits(t1,t2){
 return hits(t1.a,t1.b,t2)||hits(t1.b,t1.c,t2)||hits(t1.c,t1.a,t2);
}
function overlap(A,B){
 if(!A.intersectsBox(B))return false;
 if(!A.tri)build(A);
 if(!B.tri)build(B);
 for(const t of A.tri)if(t.bbox.intersectsBox(B))for(const b of B.tri)if(t.bbox.intersectsBox(b.bbox)){
  if(edgeHits(t,b)||edgeHits(b,t))return true;
  if(t.closestPointToPoint(b.a,u).distanceToSquared(b.a)<1e-10)return true;
 }
 const buried=(A,B)=>{
  const p=A.points[0];if(!B.containsPoint(p))return false;
  const r=new T.Ray(p,v().set(.91759,.2674,.54953));let count=0;
  for(const b of B.tri)if(r.intersectTriangle(b.a,b.b,b.c,false,tmp))count++;
  return count%2===1;
 };
 return buried(A,B)||buried(B,A);
}
export function assertAttached(key,parts){
 const connected=new Set([0]);
 for(const i of connected)for(let j=0;j<parts.length;j++){
  if(!connected.has(j)&&overlap(parts[i],parts[j]))connected.add(j);
 }
 assert.equal(connected.size,parts.length,key+' has disconnected geometry');
}
