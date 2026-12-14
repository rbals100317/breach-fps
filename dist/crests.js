// Raised ornaments, drawn in a small local coordinate system on each side.
// The same tessellated artwork is shared by the collection and first-person view.
const seats={
 //    u,    y,     depth,   scale, horizontal stretch
 ar:    [.614,-.006,.0355,.034,1.13],
 swift: [.564,-.003,.0350,.032,.93],
 sniper:[.649,-.005,.0375,.035,1.18],
 nival: [.653,-.004,.0350,.034,1.21],
 forge: [.626,-.004,.0430,.038,1.16],
 pistol:[.58,-.006,.0228,.023,.81],
 crown: [.581,-.009,.035,.029,.73],
 edge:  [.506,.000,.007,.0155,.95]
};
export function crestSeat(key,minimum,span){
 const [u,y,z,r,stretch]=seats[key];
 return {center:minimum+u*span,y,z,r,stretch,lift:key==='ar'||key==='sniper'?.017:0};
}
export function crestGeometry(T,key,id,minimum,span){
 const {center,y,z,r,stretch,lift}=crestSeat(key,minimum,span),isEdge=key==='edge';
 const pos=[],role=[],axis=[],tau=2*Math.PI;
 // Local roles are ink, enamel, polished trim, light, crystal and pale metal.
 function face(p,q,s,tone){
  for(const side of [-1,1]){
   // Both panels read in the same longitudinal direction. Keep winding
   // consistent so the faceted highlights roll across a mirrored side.
   const cross=(q[0]-p[0])*(s[1]-p[1])-(q[1]-p[1])*(s[0]-p[0]);
   const flip=(cross<0)!==(isEdge?side<0:side>0);
   for(const [a,b,c] of flip?[p,s,q]:[p,q,s]){
    const along=center+a*r,level=y+b*r;
    // A raised detail on the left face overlaps the medallion on these two
    // meshes. Seat the centre above it, taper the outer tips back to the
    // enamel and keep the bottom vertices anchored to the original surface.
    const taper=Math.max(0,Math.min(1,(6.25-Math.abs(a))/3.25));
    const depth=side*(z+c*r+(c<=-.2||side>0?0:lift*taper));
    if(isEdge)pos.push(along,level,depth);else pos.push(depth,level,along);
    role.push(tone);axis.push(a,b);
   }
  }
 }
 function quad(a,b,c,d,tone){face(a,b,c,tone);face(a,c,d,tone);}
 // Convex bevels. A dark inset edge separates the enamel from the raised rim.
 function panel(points,h,tone,bevel=.055,edge=2){
  const n=points.length;
  let x=0,y=0;
  for(const p of points){x+=p[0]/n;y+=p[1]/n;}
  const top=points.map(([a,b])=>[a+(x-a)*bevel,b+(y-b)*bevel,h]);
  for(let j=0;j<n;j++){
   const k=(j+1)%n,A=points[j],B=points[k];
   const e=[...A,h-.055],f=[...B,h-.055];
   quad([...A,-.20],[...B,-.20],f,e,0);
   quad(e,f,top[k],top[j],edge);
   face(top[j],top[k],[x,y,h],tone);
  }
 }
 function ring(a,b,h,tone,start=0,end=tau,aspect=1,slant=0,x=0,y=0){
  const count=Math.max(4,Math.round((end-start)*7));
  const p=(t,r,k)=>[x+r*Math.cos(t),y+r*(aspect*Math.sin(t)+slant*Math.cos(t)),k];
  for(let i=0;i<count;i++){
   const t=start+(end-start)*i/count,m=start+(end-start)*(i+1)/count;
   quad(p(t,a,h),p(m,a,h),p(m,b,h),p(t,b,h),tone);
   quad(p(t,a,h),p(m,a,h),p(m,a-.023,h-.04),p(t,a-.023,h-.04),0);
   quad(p(t,b,h),p(m,b,h),p(m,b+.03,h-.05),p(t,b+.03,h-.05),tone===3?2:5);
  }
 }
 function gem(n,radius,h,ratio=1,x=0,y=0,angle=0){
  const pt=(i,r,c)=>[x+r*Math.cos(i*tau/n+angle),y+r*ratio*Math.sin(i*tau/n+angle),c];
  for(let j=0;j<n;j++){
   const a=pt(j,radius,h),b=pt(j+1,radius,h),cap=pt(j+.5,radius*.62,h+.102);
   face(a,b,cap,4);face(a,cap,pt(j-.5,radius*.62,h+.102),4);
   face(cap,pt(j-.5,radius*.62,h+.102),[x,y,h+.14],3);
  }
 }
 function disc(n,r,h,tone,ratio=1,start=0){
  panel(Array.from({length:n},(_,i)=>[r*Math.cos(tau*i/n+start),r*ratio*Math.sin(tau*i/n+start)]),h,tone,.092);
 }
 function sweep(points,width,h,tone){
  for(let j=1;j<points.length;j++){
   const [a,b]=points[j-1],[c,d]=points[j],s=(j-1)/(points.length-1),t=j/(points.length-1);
   const l=width*(1-s),r=width*(1-t);
   quad([a,b+l,h],[c,d+r,h],[c,d-r,h],[a,b-l,h],tone);
  }
 }
 function wing(side,points,h,tone,bevel,edge){
  const k=isEdge&&side===-1?.36:stretch;
  panel(points.map(([a,b])=>[a*side*k,b]),h,tone,bevel,edge);
 }
 for(const side of [-1,1]){
  if(id==='dawn'){
   for(let j=0;j<3;j++){
    const k=.39-j*.39;
    wing(side,[[.23,k+.19],[1.12,k+.26],[5.7-j*1.16,k+.54-j*.12],[2.03,k-.07],[.65,k-.19]],.066+j*.03,j===1?2:1,.12,2);
    wing(side,[[1.1,k+.03],[3.64-j*.94,k+.205-j*.03],[1.58,k-.06]],.135+j*.03,3,.08,2);
   }
  }
  if(id==='tide'){
   for(let j=0;j<3;j++){
    const line=[];
    for(let i=0;i<=24;i++){
     const t=i/24;
     line.push([side*(.24+(5.4-j*.51)*t)*stretch,.116-j*.22+side*(.49-.19*j)*Math.sin(t*5.68+.25)+.067*t]);
    }
    sweep(line,.27-j*.043,.07+j*.044,j===0?2:j===1?1:5);
    sweep(line,.122-j*.022,.08+j*.044,j===1?3:1);
   }
   gem(7,.122,.18,1,side*2.36,.26*side);
  }
  if(id==='grid'){
   wing(side,[[.34,.53],[4.64,.53],[5.08,.07],[4.1,-.39],[1.23,-.39]],.075,0,.066,5);
   wing(side,[[.54,.54],[4.89,.54],[4.46,.30],[1.17,.30]],.129,1);
   for(let j=0;j<6;j++){
    const s=1.23+j*.48;
    wing(side,[[s,.126],[s+.31,.126],[s+.56,-.276],[s+.23,-.276]],.135,j<4?3:2,.20,1);
   }
  }
  if(id==='aurora'){
   wing(side,[[.06,.27],[4.87,.38],[2.41,.04],[.94,-.12]],.085,2);
   wing(side,[[.81,.05],[3.08,-.22],[4.4,-.7],[1.58,-.32]],.105,1,.13);
   for(let i=0;i<3;i++)gem(4,.18-.042*i,.146,1.45,side*(1.53+i*.93),.44*side-.018*i);
  }
  if(id==='jade'){
   for(let j=0;j<4;j++){
    const x=.26+j*.86,y=(j%2?-.28:.21);
    wing(side,[[x,-.39],[x+.61,.18+y],[x+2.44,.69+y],[x+1.21,-.14]],.176-.038*j,1,.154);
    wing(side,[[x+.36,-.26],[x+1.66,.27+y*.78],[x+.83,-.18]],.201-.038*j,3,.11,2);
   }
  }
  if(id==='ghost'){
   for(let j=0;j<3;j++){
    const x=.5+j*1.49;
    wing(side,[[x,-.42],[x+.53,.45],[x+1.94,.45],[x+1.21,-.42]],.082-j*.026,1,.13,5);
    wing(side,[[x+.06,-.44],[x+.58,.28],[x+.72,.28],[x+.28,-.44]],.124-j*.026,3,.09,0);
   }
   wing(side,[[.48,.67],[1.77,.76],[3.98,.59],[1.2,.51]],.16,2);
  }
 }
 if(id==='dawn'){
  disc(20,.92,.162,0);
  for(let i=0;i<12;i++){
   const t=tau*i/12,len=i%3===0?1.35:1.08;
   panel([[.68,t-.128],[len,t],[.68,t+.128]].map(([r,a])=>[r*Math.cos(a),r*Math.sin(a)]),.206,2);
  }
  ring(.56,.69,.247,2);ring(.39,.445,.274,3);gem(12,.343,.28);
 }else if(id==='tide'){
  disc(32,.8,.17,0);ring(.61,.82,.222,5,.23,4.93);
  ring(.77,.85,.226,3,4.98,6.48);ring(.43,.56,.248,2,2.63,8);
  gem(16,.395,.227);gem(7,.14,.23,1,.53,.48);
 }else if(id==='grid'){
  disc(6,1.19,.175,2,.74);disc(6,1.034,.225,0,.73);
  for(let j=-1;j<2;j++){
   const x=j*.375;
   panel([[x-.32,-.401],[x-.085,.401],[x+.33,.401],[x+.083,-.401]],.282,j===1?1:3,.136,2);
  }
 }else if(id==='aurora'){
  disc(32,.88,.154,0);ring(.743,.811,.213,2);
  ring(1.65,1.774,.238,3,-.1,6,.274,.269);
  for(let j=0;j<4;j++){
   const t=j*tau/4;
   panel([[.28,-.156],[1.27,0],[.28,.156]].map(([a,b])=>[a*Math.cos(t)-b*Math.sin(t),b*Math.cos(t)+a*Math.sin(t)]),.281,5,.23);
  }
  gem(8,.406,.292);
 }else if(id==='jade'){
  disc(4,1.34,.204,2,.94);disc(4,1.13,.241,0,.93);
  disc(4,.90,.254,3,.92);gem(4,.764,.27,.90);
 }else{
  disc(6,1.055,.185,0,1,Math.PI/6);disc(6,.914,.218,2,1,Math.PI/6);
  disc(6,.741,.243,0,1,Math.PI/6);
  for(let j=0;j<6;j++){
   const t=tau*j/6;
   panel([[.22,-.085],[1.22,0],[.22,.085]].map(([a,b])=>[a*Math.cos(t)-b*Math.sin(t),b*Math.cos(t)+a*Math.sin(t)]),.272,5,.1,3);
  }
  gem(6,.319,.291,1,0,0,Math.PI/6);
 }
 const g=new T.BufferGeometry();
 for(const [name,data,n] of [['position',pos,3],['crestRole',role,1],['crestPlane',axis,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}
