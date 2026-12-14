import {crestSeat} from './crests.js';

// A single animated mesh per active design. Author the arcs and facets in
// the medallion's plane, then place them on the two faces of the model.
export function haloGeometry(T,key,id,min,span){
 const {center,y,z,r,lift}=crestSeat(key,min,span),edge=key==='edge';
 const pos=[],local=[],band=[],tau=Math.PI*2;
 function tri(a,b,c,level,tone,speed){
  for(const side of [-1,1])for(const [u,v,h] of [a,b,c]){
   const along=center+u*r,up=y+v*r,out=(z+r*h+(side<0?lift:0))*side;
   if(edge)pos.push(along,up,out);else pos.push(out,up,along);
   local.push(u*r,v*r,side);
   band.push(level,tone,speed);
  }
 }
 function arc(level,start,length,rad,width,speed,tone=1,elliptic=1,slope=0){
  const n=Math.max(3,Math.ceil(10*length));
  const point=(a,k)=>[k*Math.cos(a),k*(elliptic*Math.sin(a)+slope*Math.cos(a)),.47+.047*level];
  for(let j=0;j<n;j++){
   const t=start+length*j/n,w=start+length*(j+1)/n;
   const a=point(t,rad),b=point(w,rad),c=point(w,rad+width),d=point(t,rad+width);
   tri(a,b,c,level,tone,speed);tri(a,c,d,level,tone,speed);
  }
 }
 function crystal(level,angle,rad,len,width,speed,tilt=0){
  const p=(u,v,h)=>[(rad+u)*Math.cos(angle)-v*Math.sin(angle),(rad+u)*Math.sin(angle)+v*Math.cos(angle),.565+h];
  const A=p(-len*.49,0,0),B=p(0,width,.05),C=p(len*.51,tilt,0),D=p(0,-width,.05),P=p(len*.04,tilt*.25,.19);
  tri(A,B,P,level,0,speed);tri(B,C,P,level,1,speed);
  tri(C,D,P,level,2,speed);tri(D,A,P,level,3,speed);
 }
 // The first stage lights the rim, the second adds the motion signature,
 // and the third opens a larger crown with an independent direction of travel.
 const n=id==='grid'?6:id==='jade'?4:3;
 for(let j=0;j<n;j++){
  arc(1,tau*j/n+.09,tau/n-.18,1.015,.068,.52);
  arc(1,tau*j/n+.08,tau/n-.17,1.115,.022,.52,0);
 }
 if(id==='dawn'){
  for(let i=0;i<12;i++){
   const a=i*tau/12;
   crystal(2,a,1.33,.35,.095,-.28);
   crystal(3,a+.13,1.57,i%3===0?.94:.55,.106,.19,.12);
  }
  arc(3,0,tau,1.51,.034,.2,0);
 }else if(id==='tide'){
  for(let i=0;i<3;i++){
   const a=i*tau/3;
   arc(2,a,1.81,1.39,.108,-.68,1,.83,.21);
   arc(2,a+.21,1.47,1.54,.046,-.68,0,.83,.21);
   arc(3,a+.2,1.36,1.79,.07,.74,1,.96,-.19);
   crystal(3,a,1.68,.32,.165,.74,.02);
  }
 }else if(id==='grid'){
  for(let i=0;i<16;i++){
   const a=i*tau/16;
   arc(2,a,.23,1.27,.146,-.58,i%4?1:0);
   if(!(i%2))crystal(3,a,1.61,.35,.143,.64,.33);
  }
 }else if(id==='aurora'){
  arc(2,0,tau,2.17,.047,.36,1,.57,.17);
  arc(3,0,tau,2.32,.038,-.34,0,.56,-.15);
  for(let j=0;j<4;j++)crystal(3,j*tau/4,1.6,j%2?.47:.83,.117,-.56);
  for(let i=0;i<3;i++)crystal(2,i*tau/3,1.46,.27,.118,.88);
 }else if(id==='jade'){
  for(let j=0;j<8;j++){
   crystal(2,j*tau/8,1.43,.68,.21,.23);
   if(j%2===0)crystal(3,(j+.5)*tau/8,1.72,.89,.199,-.34);
  }
  for(let i=0;i<4;i++)arc(3,i*tau/4,.97,1.83,.037,-.34,0);
 }else{
  for(let j=0;j<6;j++){
   const t=j*tau/6;
   crystal(2,t,1.51,.92,.107,-.22);
   crystal(3,t+.2,1.47,.54,.096,-.22,.35);
   crystal(3,t-.2,1.47,.54,.096,-.22,-.35);
   arc(3,t+.19,.46,1.75,.047,.38);
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,values] of [['position',pos],['haloOffset',local],['haloBand',band]])g.setAttribute(name,new T.Float32BufferAttribute(values,3));
 g.computeBoundingSphere();g.boundingSphere.radius+=r*.9;
 return g;
}
export function haloMaterial(T,edge,uniforms){
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
  attribute vec3 haloOffset,haloBand;
  uniform float coatTime,coatStage,coatMotion;
  varying vec3 rayTint;
  void main(){
   float level=haloBand.x;
   if(level>coatStage+.01){gl_Position=vec4(2.,2.,2.,1.);rayTint=vec3(0.);return;}
   float angle=haloBand.z*coatTime;
   float a=cos(angle),b=sin(angle);
   float breathing=1.+.044*coatMotion*sin(coatTime*2.03+level);
   vec2 tip=mat2(a,b,-b,a)*haloOffset.xy*breathing;
   vec3 p=position;
   p.${edge?'xy':'zy'}+=tip-haloOffset.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   rayTint=vec3(haloBand.y,atan(tip.y,tip.x+.0000001),level);
  }`,fragmentShader:`
   uniform vec3 coatMetal,coatGlow,coatBase;
   uniform float coatTime,coatMotion,coatCharge;
   varying vec3 rayTint;
   void main(){
    float glitter=.5+.5*sin(rayTint.y*3.+coatTime*2.6+rayTint.z);
    float power=mix(.58,glitter,coatMotion);
    vec3 col=coatMetal*(.51+.59*power);
    if(rayTint.x>.5)col=coatGlow*(.95+power*.75+coatCharge*.4)+vec3(.11*power);
    if(rayTint.x>1.5)col=mix(coatGlow,vec3(1.),.48+.42*power);
    if(rayTint.x>2.5)col=mix(coatBase,coatMetal,.28)*.82;
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
}
