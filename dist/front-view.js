import {SaltShade} from './front-shadows.js';
import {SaltCast} from './front-cast.js';
import * as THREE from './vendor/three.module.js';
import {modelFactory} from './actors.js';
import {placeGun} from './motion.js';
import {WEAPONS} from './core.js';
import {SaltStream,saltCanvas,saltSurface,saltSky,saltGround,saltTiles,saltMoving} from './front-art.js';
import {coastAtlas,coastMaterial} from './front-coast.js';
import {SaltDeck,saltScenery} from './front-sight.js';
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

function saltGL(canvas,context,ground,sheet,map,getKit,shadows){
  const T=THREE,renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  renderer.autoClear=false;renderer.setClearColor(0x000000,0);
  const world=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.1,1900);
  const key=new T.DirectionalLight(0xfff3da,3.1);
  key.position.set(.56,1,.78);world.add(key,new T.HemisphereLight(0xe1efff,0xb6b2a5,1.91));
  const cast=new SaltCast(world,map,getKit);
  const hands=new T.Scene(),close=new T.PerspectiveCamera(58,1,.015,5);
  const sun=new T.DirectionalLight(0xfff4de,2.94);
  sun.position.set(-.4,1,.22);hands.add(sun,new T.HemisphereLight(0xcce5fa,0xa5aa8a,2.2));
  const texture=new T.CanvasTexture(ground),atlas=new T.CanvasTexture(sheet);
  atlas.flipY=false;atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.flipY=false;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const grit=coastMaterial(T),clock={value:0};
  const shade=new T.DataTexture(shadows.data,1600,1200,T.RedFormat);
  shade.magFilter=shade.minFilter=T.LinearFilter;shade.needsUpdate=true;
  const makeMat=road=>new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{land:{value:texture},facades:{value:atlas},clock,grit:{value:grit},shade:{value:shade},groundPass:{value:road}},
    vertexShader:`
      attribute vec3 ink;
      varying vec2 facade;
      varying vec3 tone;
      varying vec3 where;
      varying float depth;
      void main(){
        facade=uv/vec2(2048.,1536.);
        tone=ink;
        where=position;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 facade;
      varying vec3 tone;
      varying vec3 where;
      varying float depth;
      uniform sampler2D land,facades,grit,shade;
      uniform float clock;
      uniform bool groundPass;
      void main(){
        vec3 c=tone;
        bool tide=where.y<.5&&abs(where.x)<=50.;
        if(groundPass||tide){
          vec2 field=where.xz/vec2(1600.,1200.)+.5;
          c*=texture2D(land,field).rgb;
          c*=1.-(1.-texture2D(shade,field).r)*vec3(1.,.95,.76);
          if(tide){
            if(!groundPass)c=vec3(.125,.319,.363);
            vec2 p=where.xz;
            vec2 flow=vec2(clock*.114,clock*.067);
            vec3 sea=texture2D(grit,p*vec2(.023,.16)+flow*.18).rgb;
            vec3 wind=texture2D(grit,p.yx*vec2(.047,.32)-flow*.24).rgb;
            vec3 n=normalize(vec3((sea.r-wind.g)*.23,1.,(sea.b+wind.r-1.)*.31));
            vec3 v=normalize(cameraPosition-where);
            float reflection=pow(1.-clamp(dot(n,v),0.,1.),3.);
            float shimmer=max(0.,dot(reflect(-v,n),normalize(vec3(.61,.58,.52))));
            c=mix(c*vec3(.7,.96,1.),vec3(.68,.84,.88),.16+.58*reflection);
            c+=.13*(sea.r+wind.b-1.)+vec3(1.,.92,.75)*pow(shimmer,112.)*.66;
            c+=.21*smoothstep(46.5,50.,abs(where.x)+1.7*sea.g);
          }else if(depth<155.){
            vec3 g=texture2D(grit,where.xz*.157).rgb-.5;
            float k=1.-smoothstep(22.,155.,depth);
            c+=k*(.14*g.r+.078*g.g);
            c*=1.+.129*(texture2D(grit,where.xz*.027).g-.5)*k;
          }
        }else{
          if(facade.x>0.)c*=texture2D(facades,facade).rgb;
          if(depth<80.){
            vec3 p=where*.23;
            float fine=1.-smoothstep(14.,80.,depth);
            vec3 detail=texture2D(grit,p.xz+vec2(.31,1.)*p.y).rgb-.5;
            c+=.074*fine*detail.r;
            // Cool glass and dark lacquer pick up a glancing sky reflection.
            float glass=smoothstep(.035,.145,c.b-c.r);
            vec3 n=normalize(cross(dFdx(where),dFdy(where)));
            vec3 v=normalize(cameraPosition-where);
            float edge=1.-clamp(abs(dot(n,v)),0.,1.);
            c+=glass*fine*(.084+.21*edge*edge)*vec3(.66,.86,1.);
          }
        }
        float fog=1.-exp(-depth*depth*.00000343);
        gl_FragColor=vec4(mix(c,vec3(.698,.796,.824),fog),1.);
      }`
  });
  const plain=makeMat(false),terrain=makeMat(true);
  const land=new SaltDeck(T,terrain,122000),staticSet=new SaltDeck(T,plain,288000,true);
  // Draw opaque scenery before the shaded ground, allowing early depth tests.
  land.mesh.renderOrder=3;staticSet.mesh.renderOrder=1;
  world.add(staticSet.mesh,land.mesh);
  let current=null,buffer=null;
  function moving(batch){
    const count=batch.xyz.length/3;
    if(!buffer||buffer.geometry.attributes.position.array.buffer!==batch.xyz.buffer){
      if(buffer){world.remove(buffer);buffer.geometry.dispose();}
      const geom=new T.BufferGeometry();
      const pos=new T.BufferAttribute(new Float32Array(batch.xyz.buffer),3);
      const ink=new T.BufferAttribute(new Uint8Array(pos.array.length),3,true);
      geom.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
      geom.setAttribute('ink',ink.setUsage(T.DynamicDrawUsage));
      buffer=new T.Mesh(geom,plain);buffer.frustumCulled=false;
      buffer.matrixAutoUpdate=false;buffer.renderOrder=2;world.add(buffer);
    }
    const {position,ink}=buffer.geometry.attributes,dst=ink.array,src=batch.rgb;
    for(let i=0,j=0;i<count;i+=3){
      dst[j]=dst[j+3]=dst[j+6]=src[i];dst[j+1]=dst[j+4]=dst[j+7]=src[i+1];
      dst[j+2]=dst[j+5]=dst[j+8]=src[i+2];j+=9;
    }
    for(const b of [position,ink]){
      b.clearUpdateRanges();
      if(count){b.addUpdateRange(0,count*3);b.needsUpdate=true;}
    }
    buffer.geometry.setDrawRange(0,count);
    buffer.visible=count>0;
  }
  return {
    cast,
    render(width,height,cam,batches,dynamic,model,settings,time){
      clock.value=time;
      if(shadows.sync(map))shade.needsUpdate=true;
      if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
      eye.aspect=close.aspect=width/height;eye.fov=cam.fov*180/Math.PI;
      eye.rotation.set(cam.pitch,-cam.yaw-Math.PI/2,0,'YXZ');eye.position.set(cam.x,cam.y,cam.z);
      eye.updateProjectionMatrix();close.updateProjectionMatrix();
      staticSet.sync(batches.props);land.sync(batches.terrain);moving(dynamic);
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
  const sheet=coastAtlas(saltCanvas);
  let kit=null;
  const raster=context?null:new SaltRaster(canvas,texture,sheet);
  const shadows=new SaltShade(map,raster);
  const gpu=context?saltGL(canvas,context,texture,sheet,map,()=>kit??=modelFactory(THREE),shadows):null;
  const {tiles,bridge}=saltTiles(map),stream=new SaltStream();
  saltGround(map,tiles);
  const batches=saltScenery(map,tiles,bridge,!gpu),metrics={staticDraws:0,triangles:0,reused:0};
  // The deployment screen can prime a rig while idle. Fallback snapshots
  // are keyed by loadout and zoom and are never rebuilt per frame.
  const shots=new Map();
  let snapshot=null,camera=null,frame=0;
  let skyYaw,skyPitch,skyFov;
  const pose={};
  let hasBackdrop=false;
  function panorama(cam,w,h){
    if(back.width===w&&back.height===h&&cam.yaw===skyYaw&&cam.pitch===skyPitch&&cam.fov===skyFov)return;
    skyYaw=cam.yaw;skyPitch=cam.pitch;skyFov=cam.fov;
    if(back.width!==w||back.height!==h){back.width=w;back.height=h;}
    skyc.fillStyle='#9cb8be';skyc.fillRect(0,0,w,h);
    const f=h*.5/Math.tan(cam.fov*.5),q=f*2*Math.PI/sky.width;
    const y=h*.5+Math.tan(cam.pitch)*f-sky.height*.78*q;
    let x=Math.round(w*.5-cam.yaw*f);
    const width=Math.round(sky.width*q);
    x=(x%width+width)%width-width;
    skyc.fillStyle='#214b72';skyc.fillRect(0,0,w,Math.max(0,y+1));
    while(x<w){
      const l=Math.max(0,x),r=Math.min(w,x+width),t=Math.max(0,y),b=Math.min(h,y+sky.height*q);
      if(l<r&&t<b)skyc.drawImage(sky,(l-x)*sky.width/width,(t-y)/q,(r-l)*sky.width/width,(b-t)/q,l,t,r-l,b-t);
      x+=width;
    }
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
    const detail=quality==='auto'&&view.scale<.81?'low':quality;
    const limit=gpu?(quality==='low'?900000:quality==='ultra'?4500000:2300000):cam.overview?720000:quality==='low'?190000:quality==='ultra'?570000:350000;
    const scale=Math.min(gpu?Math.min(devicePixelRatio,1.45):1,Math.sqrt(limit/(w*h)))*(view.scale||1);
    const rw=Math.max(1,Math.round(w*scale)),rh=Math.max(1,Math.round(h*scale));
    if(!view.board&&!view.map)panorama(cam,rw,rh);
    // Reuse depth as well as colour. Moving geometry still goes through
    // depth testing, so a stationary player cannot see through a wall.
    const same=!gpu&&pose.x===cam.x&&pose.y===cam.y&&pose.z===cam.z&&pose.pitch===cam.pitch&&
      pose.yaw===cam.yaw&&pose.fov===cam.fov&&pose.rw===rw&&pose.rh===rh&&pose.aspect===cam.aspect&&
      pose.revision===map.revision&&pose.quality===detail;
    if(!same){
      hasBackdrop=false;
      if(!gpu)Object.assign(pose,cam,{rw,rh,revision:map.revision,quality:detail});
      batches.select(cam,detail);
    }
    metrics.staticDraws=gpu?Number(!!batches.terrain.length)+Number(!!batches.props.length):batches.terrain.length+batches.props.length;
    metrics.triangles=0;
    for(const b of batches.terrain)metrics.triangles+=b.xyz.length/9;
    for(const b of batches.props)metrics.triangles+=b.xyz.length/9;
    const cast=gpu?.cast.draw(game,cam,batches.sight,quality,view.scale);
    metrics.actors=cast?.size||0;metrics.width=rw;metrics.height=rh;
    const dynamic=saltMoving(game,cam,!gpu,stream,cast,batches.sight),p=game.player,time=game.time;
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
    if(gpu)gpu.render(rw,rh,cam,batches,dynamic,model,settings,game.animationTime??time);
    else{
      shadows.sync(map);
      raster.begin(rw,rh,cam,false,hasBackdrop);
      if(!hasBackdrop){
        for(const b of batches.props)raster.draw(b,batches.sight);
        for(const b of batches.terrain)raster.draw(b,batches.sight);
        if(same){raster.remember();hasBackdrop=true;}
      }else metrics.reused++;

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
    const sw=h*16/9,sh=h+9;
    ctx.drawImage(snapshot.out,(w-sw)*.5+dx+snapshot.x*sw,dy+h*.35*reload+snapshot.y*sh,snapshot.w*sw,snapshot.h*sh);
    ctx.restore();
  }
  return {render,overlay,prime,primeActor:i=>gpu?.cast.prime(i),metrics,get camera(){return camera;},get gpu(){return !!gpu;},get frames(){return frame;}};
}

