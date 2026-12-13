import {RELAY,onStation} from './relay.js';

export function stationColor(r){
 return r.contested?'#ffe378':r.owner===0?'#6affef':r.owner===1?'#ff9362':'#cfe5ff';
}

// Ground projection and a fading curtain share one geometry and one draw.
export function stationDisplay(T,scene,$){
 const group=new T.Group();
 const pos=[],uv=[],index=[];
 for(let i=0;i<=128;i++){
  const a=i*Math.PI/64,x=Math.sin(a),z=Math.cos(a);
  for(const [radius,y,k] of [[RELAY.radius-.41,.026,0],[RELAY.radius,.026,1],[RELAY.radius,.68,2]]){
   pos.push(x*radius,y,z*radius);uv.push(i/128,k);
  }
  if(i<128)for(let j=0;j<2;j++){
   const id=i*3+j;index.push(id,id+1,id+3,id+3,id+1,id+4);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
 const mat=new T.ShaderMaterial({
  uniforms:{t:{value:0},tint:{value:new T.Color()},pulse:{value:0}},
  transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  vertexShader:`varying vec2 p;
   void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 p;
   uniform vec3 tint;
   uniform float t,pulse;
   void main(){
    float sector=fract(p.x*32.);
    float edge=smoothstep(.02,.06,sector)*(1.-smoothstep(.91,.97,sector));
    float sweep=pow(.5+.5*cos(p.x*12.56637-t*2.3),9.);
    float h=p.y-1.;
    float a=h<0. ? (.86*smoothstep(.63,.73,p.y)+.4*edge*smoothstep(.10,.14,p.y)) :
     pow(1.-h,2.6)*(.21+.16*sweep+.58*(1.-smoothstep(.016,.051,abs(sector-.5))));
    gl_FragColor=vec4(tint*(1.23+sweep),clamp(a*(.82+.18*edge+.19*pulse),0.,1.));
    #include <colorspace_fragment>
   }`
 });
 group.add(new T.Mesh(geo,mat));group.visible=false;
 const ui=$('zone'),arrow=$('direction');
 function render(match,yaw){
  const r=match?.relay;
  if(!r){group.visible=false;return;}
  if(!group.parent)scene.add(group);
  group.visible=true;
  group.position.set(r.point.x,0,r.point.z);
  mat.uniforms.tint.value.set(stationColor(r));
  mat.uniforms.t.value=match.time;
  mat.uniforms.pulse.value=r.contested||r.seconds<7?.5+.5*Math.cos(match.time*6):0;
  const actor=match.player;
  const angle=yaw-Math.atan2(actor.x-r.point.x,actor.z-r.point.z);
  arrow.style.transform='rotate('+angle+'rad)';
 }
 function hud(m){
  const r=m.relay;
  ui.hidden=!r;
  if(!r)return;
  const a=m.player,here=onStation(r.point,a);
  const d=Math.round(Math.hypot(a.x-r.point.x,a.z-r.point.z));
  const next=r.seconds<=7&&!r.overtime&&m.limit>r.seconds;
  ui.style.setProperty('--zone',stationColor(r));
  const status=r.contested?'경합 중':r.owner===0?'아군 점유':r.owner===1?'상대 점유':'중립';
  $('stationName').textContent='거점 '+r.point.label+'　'+status;
  $('stationTime').textContent=Math.ceil(Math.min(r.seconds,m.limit))+'초';
  $('stationWhere').textContent=next?'다음  '+r.next.label+'  '+r.next.name:here?r.point.name+' · 거점 안':r.point.name+' · '+d+' m';
  arrow.hidden=here||next;
  $('zoneMeter').style.transform='scaleX('+r.seconds/(r.overtime?RELAY.extra:RELAY.period)+')';
 }
 return {hud,render};
}

