// Lamps travel with the prepared geometry. A cut-out trench or a departed
// vehicle cannot leave permanent lighting data in the game world.
export class FrontNight{
  constructor(T){
    this.points=Array.from({length:7},()=>new T.Vector4());
    this.beams=Array.from({length:3},()=>new T.Vector4());
    this.axes=Array.from({length:3},()=>new T.Vector2());
    this.pick=new Float64Array(7);this.drivers=[];
    this.uniforms={lamps:{value:this.points},headlights:{value:this.beams},headings:{value:this.axes}};
  }
  update(game,cam,batches){
    const {points,beams,axes,pick,drivers}=this;
    const co=Math.cos(cam.yaw),si=Math.sin(cam.yaw);
    pick.fill(Infinity);drivers.length=0;
    for(const p of points)p.set(0,0,0,0);
    for(const p of beams)p.set(0,0,0,0);
    batches.eachLamp((x,y,z,r)=>{
      const dx=x-cam.x,dz=z-cam.z,d2=dx*dx+dz*dz;
      if(d2>135*135||dx*co+dz*si<-r)return;
      const rank=d2/(r*r);
      let worst=0;
      for(let i=1;i<pick.length;i++)if(pick[i]>pick[worst])worst=i;
      if(rank>=pick[worst])return;
      pick[worst]=rank;points[worst].set(x,y,z,r);
    });
    const distance=c=>c===game.player.car?-1:(c.x-cam.x)**2+(c.z-cam.z)**2;
    for(const c of game.cars){
      if(c.fixed||!c.driver||c.hp<=0||distance(c)>104*104)continue;
      drivers.push(c);
    }
    drivers.sort((a,b)=>distance(a)-distance(b));
    for(let i=0;i<3&&i<drivers.length;i++){
      const c=drivers[i],dx=Math.cos(c.yaw),dz=Math.sin(c.yaw);
      let reach=32;
      for(let k=4;k<32;k+=2){
        const x=c.x+k*dx,z=c.z+k*dz;
        if(game.map.blocked(x,z,.3)||game.map.height(x,z)>c.y+1.83){reach=k+1;break;}
      }
      beams[i].set(c.x,c.y+1.19,c.z,reach);axes[i].set(dx,dz);
    }
  }
}

export const frontNightShader=`
  uniform bool night;
  uniform vec4 lamps[7],headlights[3];
  uniform vec2 headings[3];
  vec3 localLight(vec3 rgb,vec3 surface,vec3 n){
    if(depth>144.)return rgb;
    vec3 outLight=vec3(0.);
    for(int i=0;i<7;i++){
      vec4 lamp=lamps[i];
      if(lamp.w<.01)continue;
      vec3 to=lamp.xyz-where;
      float range2=dot(to,to);
      if(range2>lamp.w*lamp.w)continue;
      float direct=.23+.77*max(0.,dot(to,n)*inversesqrt(.01+range2));
      float dist2=range2/(lamp.w*lamp.w);
      float spill=(1.-dist2)*(1.-dist2)/(.155+dist2);
      float pulse=lamp.w<10.?.99+.046*sin(clock*6.1+lamp.x):1.;
      vec3 hue=lamp.w<10.?vec3(1.,.482,.158):vec3(1.,.73,.372);
      outLight+=hue*direct*spill*.39*pulse;
      if(linearTarget&&groundPass){
        vec3 viewDir=normalize(cameraPosition-where);
        vec3 halfDir=normalize(viewDir+to*inversesqrt(.01+range2));
        float streak=pow(max(0.,dot(halfDir,n)),44.);
        outLight+=hue*(.32*streak)*spill;
      }
    }
    for(int i=0;i<3;i++){
      vec4 bulb=headlights[i];
      if(bulb.w<.01)continue;
      vec3 rel=where-bulb.xyz;
      float along=dot(headings[i],rel.xz);
      if(along<2.1||along>bulb.w)continue;
      float lateral=abs(dot(headings[i],rel.zx*vec2(1.,-1.)));
      float beam=1.-smoothstep(.035,.231,abs(lateral-1.12)/(along+1.5));
      beam*=1.-smoothstep(.039,.204,abs(rel.y+.076*along)/(along+2.));
      beam*=smoothstep(2.1,3.1,along)*(1.-smoothstep(bulb.w*.51,bulb.w,along));
      outLight+=vec3(.943,.91,.751)*beam*1.65/(1.+along*.028);
    }
    // Soft knee when several lamps overlap on the same road.
    outLight=outLight/(1.+outLight*.47);
    return rgb+outLight*(surface+.055)*(1.-smoothstep(90.,144.,depth));
  }
`;

// The panorama, water, window glass and clear coat share one bearing.
// Keep the local shadow frustum steeper than the visible disc to avoid
// stretching its finite footprint across the entire valley.
export function frontIlluminant(light){
  const moon=light==='moon',dusk=light==='sunset',cloud=light==='cloud';
  const x=moon?310:620,y=moon?488:dusk?554:484;
  const rad=2*Math.PI/4096,yaw=x*rad,elevation=(896*.78-y)*rad;
  const dx=Math.cos(yaw),dz=Math.sin(yaw),flat=Math.cos(elevation);
  const reach=dusk?1.45:.96;
  return {x,y,yaw,ray:[dx*flat,Math.sin(elevation),dz*flat],
    shadow:[dx*reach,1,dz*reach],
    specular:moon?[.51,.73,.94]:cloud?[.105,.15,.19]:dusk?[1.,.59,.27]:[1.,.847,.63]};
}

// Paint a seeded sky behind the cloud layer. Its coordinates agree with the
// equirectangular reflection texture as well as the CPU panorama.
export function frontStars(ctx,w,h){
  let seed=29107;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  ctx.save();
  for(let i=0;i<2400;i++){
    const x=random()*w,y=random()*h*.66,size=.55+1.43*random()**5;
    ctx.globalAlpha=(.22+random()*.77)*(1-y/(h*.76));ctx.fillStyle=i%9?'#bedfff':'#ffdbab';
    ctx.fillRect(x,y,size,size);
  }
  ctx.globalAlpha=1;
  const {x,y}=frontIlluminant('moon'),r=17;
  const halo=ctx.createRadialGradient(x,y,r,x,y,166);
  halo.addColorStop(0,'#d6efffb9');halo.addColorStop(.17,'#8cbfff4c');halo.addColorStop(1,'#84b1f400');
  ctx.fillStyle=halo;ctx.fillRect(x-170,y-170,340,340);
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#effaff';ctx.fill();ctx.clip();
  for(let i=0;i<152;i++){
    ctx.fillStyle=i%4?'#91b5d510':'#6a8cb322';ctx.beginPath();
    ctx.arc(x-17+34*random(),y-17+34*random(),.5+3*random(),0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
