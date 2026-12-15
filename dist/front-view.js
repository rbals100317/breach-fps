import * as THREE from './vendor/three.module.js';
import {modelFactory} from './actors.js';
import {placeGun} from './motion.js';
import {WEAPONS} from './core.js';
import {SaltStream,saltSurface,saltSky,saltGround,saltTiles,saltMoving} from './front-art.js';
import {SaltRaster,saltSnapshot} from './front-software.js';

export function saltCamera(game,view,dt){
  const p=game.player,c=p.car,t=game.time;
  let cam;
  if(view.overview){
    const a=view.fly*.042;
    cam={x:-136+Math.sin(a)*23,y:66+Math.sin(a*.51)*11,z:-122+Math.sin(a*.76)*27,
      yaw:.54+Math.sin(a*.72)*.11,pitch:-.235,fov:1.04,overview:true};
  }else if(c){
    const yaw=c.yaw+view.orbit,pitch=-.24+view.tilt;
    const len=c.type==='scout'?8.15:10.6,co=Math.cos(yaw),si=Math.sin(yaw);
    let x=c.x,z=c.z,y=c.y+c.h+.9;
    for(let i=1;i<=16;i++){
      const dist=len*i/16,u=c.x-co*dist,v=c.z-si*dist;
      const h=Math.max(c.y+c.h+.83-Math.sin(pitch)*dist,game.map.height(u,v)+1.5);
      if(!game.map.clear(c.x,c.y+c.h+.48,c.z,u,h,v))break;
      x=u;y=h;z=v;
    }
    cam={x,y,z,yaw,pitch,fov:1.14+.1*Math.min(1,Math.abs(c.speed)*.03)};
  }else{
    const kick=Math.max(0,1-(t-p.fire)/.18);
    cam={x:p.x,z:p.z,y:p.y+p.jump+(p.crouch?1.12:1.65)+Math.sin(p.step*2)*Math.min(.025,p.move*.003)*view.motion,
      yaw:p.yaw,pitch:p.pitch+kick*.006*view.motion,fov:(view.ads?(WEAPONS[p.slot].scope||48):view.fov)*Math.PI/180};
  }
  if(!p.alive&&!view.overview){cam.y+=4;cam.pitch=-.35;}
  if(view.last&&view.last.kind===!!c&&view.last.overview===cam.overview){
    const smooth=1-Math.exp(-16*dt);
    cam.fov=view.last.fov+(cam.fov-view.last.fov)*smooth;
  }
  if(view.motion&&!view.overview){
    let power=0;
    for(const f of game.fx){
      if(f.type!=='wreck'&&f.type!=='fall'&&f.type!=='burst'||t-f.start>.64)continue;
      const level=(1-(t-f.start)/.64)**2*Math.max(0,1-game.distance(f,p)/55);
      power=Math.max(level,power);
    }
    const v=power*view.motion;
    cam.pitch+=v*.017*Math.sin(t*73);
    cam.yaw+=v*.009*Math.cos(t*101);
    cam.y+=v*.059*Math.sin(t*84);
  }
  cam.kind=!!c;view.last=cam;
  return cam;
}
export function saltProject(cam,w,h,at,lift=0){
  const x=at.x-cam.x,y=at.y+lift-cam.y,z=at.z-cam.z,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw);
  const depth=x*c+z*s,pan=z*c-x*s,cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
  const d=depth*cp+y*sp;if(d<=.2)return null;
  const f=h*.5/Math.tan(cam.fov*.5)/d;
  return {x:w*.5+pan*f,y:h*.5-(y*cp-depth*sp)*f,d,f};
}

function saltGL(canvas,context,ground){
  const T=THREE,renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  renderer.autoClear=false;renderer.setClearColor(0x000000,0);
  const world=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.1,1900);
  const hands=new T.Scene(),close=new T.PerspectiveCamera(58,1,.015,5);
  const sun=new T.DirectionalLight(0xfff4de,2.94);
  sun.position.set(-.4,1,.22);hands.add(sun,new T.HemisphereLight(0xcce5fa,0xa5aa8a,2.2));
  const texture=new T.CanvasTexture(ground);
  texture.flipY=false;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const makeMat=road=>new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{land:{value:texture}},
    vertexShader:`
      attribute vec3 ink;
      varying vec3 tone;
      varying vec3 where;
      varying float depth;
      void main(){
        tone=ink;
        where=position;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tone;
      varying vec3 where;
      varying float depth;
      uniform sampler2D land;
      float grain(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main(){
        vec3 c=tone;
        ${road?'c*=texture2D(land,where.xz/vec2(1600.,1200.)+.5).rgb;':''}
        c+=(grain(floor((where.xz+where.y*vec2(.52,1.))*38.))-.5)*.055*(1.-smoothstep(5.,28.,depth));
        float fog=1.-exp(-depth*depth*.00000343);
        gl_FragColor=vec4(mix(c,vec3(.698,.796,.824),fog),1.);
      }`
  });
  const plain=makeMat(false),terrain=makeMat(true);
  let current=null,buffer=null;
  function bind(batch,dynamic=false){
    if(batch.model)return batch.model;
    const count=batch.xyz.length/3;
    if(dynamic&&buffer&&buffer.geometry.attributes.position.count<count){
      world.remove(buffer);buffer.geometry.dispose();buffer=null;
    }
    const geom=dynamic&&buffer?buffer.geometry:new T.BufferGeometry();
    if(!geom.attributes.position){
      const size=dynamic?Math.max(65536,count*2):count;
      const xyz=new T.BufferAttribute(dynamic?new Float32Array(size*3):batch.xyz,3);
      const colors=new T.BufferAttribute(new Uint8Array(size*3),3,true);
      if(dynamic){xyz.setUsage(T.DynamicDrawUsage);colors.setUsage(T.DynamicDrawUsage);}
      geom.setAttribute('position',xyz);geom.setAttribute('ink',colors);
    }
    if(dynamic){
      const position=geom.attributes.position;position.array.set(batch.xyz);
      position.clearUpdateRanges();position.addUpdateRange(0,batch.xyz.length);position.needsUpdate=true;
    }
    const ink=geom.attributes.ink;
    for(let i=0,j=0;i<count;i+=3){
      const a=batch.rgb[i],b=batch.rgb[i+1],c=batch.rgb[i+2];
      for(let k=0;k<3;k++){ink.array[j++]=a;ink.array[j++]=b;ink.array[j++]=c;}
    }
    ink.clearUpdateRanges();ink.addUpdateRange(0,count*3);ink.needsUpdate=true;
    geom.setDrawRange(0,count);
    if(dynamic&&buffer)return buffer;
    const mesh=new T.Mesh(geom,batch.ground?terrain:plain);
    mesh.frustumCulled=!dynamic;
    world.add(mesh);
    if(dynamic)buffer=mesh;else batch.model=mesh;
    return mesh;
  }
  return {
    drop(batch){if(batch?.model){world.remove(batch.model);batch.model.geometry.dispose();batch.model=null;}},
    render(width,height,cam,batches,moving,model,settings){
      if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
      eye.aspect=close.aspect=width/height;eye.fov=cam.fov*180/Math.PI;
      eye.rotation.set(cam.pitch,-cam.yaw-Math.PI/2,0,'YXZ');eye.position.set(cam.x,cam.y,cam.z);
      eye.updateProjectionMatrix();close.updateProjectionMatrix();
      for(const b of world.children)b.visible=false;
      for(const b of batches)bind(b).visible=true;
      bind(moving,true).visible=true;
      renderer.clear();renderer.render(world,eye);
      if(model){
        if(current!==model){
          if(current)hands.remove(current.g);
          hands.add(model.g);current=model;
        }
        hands.scale.x=settings.left?-1:1;
        renderer.clearDepth();renderer.render(hands,close);
      }
    }
  };
}

export function saltView(map,canvas,back,settings){
  const context=settings.forceCPU?null:canvas.getContext('webgl2',{antialias:false,alpha:true,powerPreference:'high-performance'});
  const texture=saltSurface(map),sky=saltSky(),skyc=back.getContext('2d');
  const gpu=context?saltGL(canvas,context,texture):null;
  const raster=gpu?null:new SaltRaster(canvas,texture);
  const {tiles,bridge}=saltTiles(map),ground=saltGround(map,gpu?null:tiles),stream=new SaltStream();
  // The deployment screen can prime a rig while idle. Fallback snapshots
  // are keyed by loadout and zoom and are never rebuilt per frame.
  let kit=null;
  const batches=[];
  const shots=new Map();
  let snapshot=null,camera=null,frame=0;
  function panorama(cam,w,h){
    if(back.width!==w||back.height!==h){back.width=w;back.height=h;}
    skyc.fillStyle='#9cb8be';skyc.fillRect(0,0,w,h);
    const f=h*.5/Math.tan(cam.fov*.5),q=f/978;
    const y=h*.5+Math.tan(cam.pitch)*f-1000*q;
    let x=w*.5-cam.yaw*f;
    const width=sky.width*q;
    x=(x%width+width)%width-width;
    skyc.fillStyle='#266390';skyc.fillRect(0,0,w,Math.max(0,y+1));
    while(x<w){skyc.drawImage(sky,x,y,width,sky.height*q);x+=width;}
  }
  function prime(slot,zoom=0){
    if(!WEAPONS[slot]||zoom&&WEAPONS[slot].scope)return;
    const key=slot+zoom;
    if(shots.has(key))return;
    kit??=modelFactory(THREE);
    const model=kit.equip(slot);
    if(gpu)return;
    kit.skins.frame(slot,0,0,false,0);
    placeGun(model,{time:0,shotAge:-1,shotIndex:0,dim:true,motion:0,bob:0,step:0,
      run:0,jump:0,refill:0,zoom,look:0,focus:0,draw:0,swayX:0,swayY:0,recoil:0});
    if(shots.size>=4)shots.delete(shots.keys().next().value);
    shots.set(key,saltSnapshot(THREE,model,1280,720));
  }
  function render(game,cam,view,w,h){
    frame++;camera=cam;cam.aspect=w/h;
    const quality=settings.quality;
    const limit=gpu?(quality==='low'?900000:quality==='ultra'?4500000:2300000):cam.overview?720000:quality==='low'?190000:quality==='ultra'?570000:350000;
    const scale=Math.min(gpu?Math.min(devicePixelRatio,1.45):1,Math.sqrt(limit/(w*h)))*(view.scale||1);
    const rw=Math.max(1,Math.round(w*scale)),rh=Math.max(1,Math.round(h*scale));
    if(!view.board&&!view.map)panorama(cam,rw,rh);
    batches.length=0;
    if(ground)batches.push(ground);
    batches.push(bridge);
    const cos=Math.cos(cam.yaw),sin=Math.sin(cam.yaw);
    const frustum=Math.tan(cam.fov*.5)*w/h;
    for(const t of tiles){
      if(t.version!==map.tileVersions[t.index]){
        gpu?.drop(t.coarse);gpu?.drop(t.fine);t.fine=null;
        t.coarse=t.make(false);t.version=map.tileVersions[t.index];
      }
      const x=t.x-cam.x,z=t.z-cam.z,d=Math.hypot(x,z),f=cos*x+sin*z;
      if(t.fine&&d>395){gpu?.drop(t.fine);t.fine=null;}
      const side=Math.abs(cos*z-sin*x);
      const horizontal=Math.max(0,f)*frustum;
      if(t.land&&f>=-121&&side<=horizontal+100*(1+frustum)+Math.abs(cam.pitch)*d) batches.push(t.land);
      if(d>(gpu?1100:860)||f< -118||side>horizontal+115*(1+frustum)+Math.abs(cam.pitch)*d*.86)continue;
      const near=d<(gpu?(quality==='low'?180:305):154);
      if(near&&!t.fine)t.fine=t.make(true);
      const mesh=near?t.fine:t.coarse;
      if(mesh.xyz.length)batches.push(mesh);
    }
    const dynamic=saltMoving(game,cam,!gpu,stream),p=game.player,time=game.time;
    let model=null;snapshot=null;
    if(!cam.overview&&!p.car&&p.alive&&!(view.ads&&WEAPONS[p.slot].scope)){
      const zoom=view.ads&&!p.reload?1:0;
      if(!gpu){
        prime(p.slot,zoom);
        snapshot=shots.get(p.slot+zoom);
      }else{
        const age=time-p.fire;
        kit??=modelFactory(THREE);model=kit.equip(p.slot);
        const opts={time,shotAge:age<.18?age:-1,shotIndex:Math.floor(time*10),motion:view.motion,
          dim:settings.dim,bob:Math.min(1,p.move*.18)*view.motion,step:p.step,run:p.move>8?1:0,
          jump:p.jump*.25,refill:p.reload?1-(p.reload-time)/WEAPONS[p.slot].reload:0,
          zoom,look:0,focus:0,draw:0,swayX:0,swayY:0,recoil:Math.max(0,1-age/.15)};
        kit.skins.frame(p.slot,time,0,false,0);placeGun(model,opts);
      }
    }
    if(gpu)gpu.render(rw,rh,cam,batches,dynamic,model,settings);
    else{
      raster.begin(rw,rh,cam);
      for(const b of batches)raster.draw(b);
      raster.draw(dynamic);raster.finish();
    }
  }
  function overlay(ctx,game,view,w,h){
    if(!snapshot)return;
    const p=game.player,k=Math.min(1,p.move/6)*view.motion,t=game.time;
    const dx=Math.sin(p.step)*k*4,dy=Math.sin(p.step*2)*k*2+Math.max(0,1-(t-p.fire)*7)*-8;
    const reload=p.reload?Math.sin(Math.PI*(p.reload-t)/WEAPONS[p.slot].reload):0;
    ctx.save();
    if(settings.left){ctx.translate(w,0);ctx.scale(-1,1);}
    ctx.drawImage(snapshot,(w-h*16/9)*.5+dx,dy+h*.35*reload,h*16/9,h+9);
    ctx.restore();
  }
  return {render,overlay,prime,get camera(){return camera;},get gpu(){return !!gpu;},get frames(){return frame;}};
}

