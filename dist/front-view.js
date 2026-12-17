import {FrontBlastFrame} from './front-bursts.js';
import {paintVehicleUV} from './front-coach.js';
import {FrontNight,frontNightShader,frontIlluminant} from './front-night.js';
import {FrontSun,frontSunShader,frontShadowTiles} from './front-sun.js';
import {FrontFinish,useFrontFinish} from './front-finish.js';
import {frontSeat} from './front-drive.js';
import {saltLauncher,saltArcPose} from './front-launcher.js';
import {saltOrbCase} from './front-relics.js';
import {CREW_CARDS} from './regalia.js';
import {saltBake,saltDisplayMesh} from './front-studio.js';
import {saltCases,saltRelay} from './front-outfit.js';
import {FRONT} from './front-match.js';
import {SaltShade,SaltContact} from './front-shadows.js';
import {SaltCast,stitchCloth} from './front-cast.js';
import * as THREE from './vendor/three.module.js';
import {modelFactory} from './actors.js';
import {placeGun} from './motion.js';
import {FRONT_ARMS,FRONT_SERIES,frontEdition,frontGadget} from './front-kit.js';
import {SaltMesh,saltRide,SaltStream,saltCanvas,saltSurface,saltSky,saltGround,saltTiles,saltMoving} from './front-art.js';
import {FrontLights,FrontTreads} from './front-weather.js';
import {mirageAtlas} from './mirage-art.js';
import {MIRAGE_RIDES} from './mirage-siege.js';
import {ashAtlas} from './ash-art.js';
import {coastAtlas,coastMaterial} from './front-coast.js';
import {SaltDeck,saltScenery} from './front-sight.js';
import {SaltRaster,saltSnapshot} from './front-software.js';

// A parked or fixed vehicle otherwise repeats the identical chain of
// collision queries for every display frame. Cache the safe end point only.
// The actual boom still responds to input and extends continuously.
export function frontChaseProbe(map,c,view,yaw,pitch,len){
  const result=view.probe??={};
  if(result.map===map&&result.clear===map.clear&&result.height===map.height&&
    result.revision===map.revision&&result.cx===c.x&&result.cy===c.y&&result.cz===c.z&&
    result.h===c.h&&result.yaw===yaw&&result.pitch===pitch&&result.len===len)return result;
  const co=Math.cos(yaw),si=Math.sin(yaw),rise=-Math.sin(pitch);
  let x=c.x,z=c.z,y=c.y+c.h+.9;
  for(let i=1;i<=16;i++){
    const dist=len*i/16,u=c.x-co*dist,v=c.z-si*dist;
    const h=Math.max(c.y+c.h+.83+rise*dist,map.height(u,v)+1.5);
    if(!map.clear(c.x,c.y+c.h+.48,c.z,u,h,v))break;
    x=u;y=h;z=v;
  }
  return Object.assign(result,{map,clear:map.clear,height:map.height,revision:map.revision,
    cx:c.x,cy:c.y,cz:c.z,h:c.h,yaw,pitch,len,x,y,z,co,si});
}

export function saltCamera(game,view,dt){
  const p=game.player,c=p.car,t=game.time;
  let cam;
  const prior=view.last,matching=prior&&prior.kind===!!c&&!!prior.overview===!!view.overview;
  const ease=(previous,next,rate)=>{
    if(!matching||!Number.isFinite(previous)||Math.abs(previous-next)<.0001)return next;
    return next+(previous-next)*Math.exp(-rate*dt);
  };
  const weight=view.motion??1;
  view.zoom=ease(view.zoom,view.ads?1:0,24);
  view.run=ease(view.run,!c&&p.running&&p.move>7&&!view.ads&&!p.jump?1:0,16);
  view.slide=ease(view.slide,p.slideLeft>0?1:0,22);
  if(view.overview){
    const a=view.fly*.042;
    cam=game.map.desert?{x:game.map.dir*(33+Math.sin(a)*17),z:-224+Math.cos(a)*16,y:39+Math.sin(a*.8)*5,
      yaw:game.map.dir===1?.393+.13*Math.sin(a*.71):Math.PI-.393-.13*Math.sin(a*.71),pitch:-.214,fov:1.056,overview:true}:game.map.trench?{x:-74+Math.sin(a)*10,y:41+Math.cos(a)*3,z:-42+Math.cos(a)*6,
      yaw:.37+.17*Math.sin(a*.6),pitch:-.235,fov:1.07,overview:true}:{x:-136+Math.sin(a)*23,y:66+Math.sin(a*.51)*11,z:-122+Math.sin(a*.76)*27,
      yaw:.54+Math.sin(a*.72)*.11,pitch:-.235,fov:1.04,overview:true};
  }else if(c){
    const yaw=c.yaw+view.orbit,pitch=-.161+view.tilt;
    if(view.ads){
      cam={x:c.x,y:frontSeat(c),z:c.z,yaw,pitch:view.tilt-.015,fov:.545,ads:true};
    }else{
    const velocity=Math.min(1,Math.abs(c.speed)/c.top)||0;
    const len=(c.type==='scout'?8.15:10.6)+velocity*weight*.85;
    let {x,y,z,co,si}=frontChaseProbe(game.map,c,view,yaw,pitch,len);
    // Retract instantly on contact. Let the boom extend progressively once
    // clear so passing a wall does not throw the camera back in one frame.
    const safe=Math.hypot(x-c.x,z-c.z);
    const boom=Math.min(safe,ease(prior?.boom,safe,6.7));
    if(safe>0&&boom<safe){
      x=c.x-co*boom;z=c.z-si*boom;
      const raised=c.y+c.h+.83;
      y=Math.max(game.map.height(x,z)+1.5,raised+(y-raised)*boom/safe);
    }
    cam={x,y,z,yaw,pitch,boom,fov:1.14+.091*velocity*weight};
    }
  }else{
    const kick=Math.max(0,1-(t-p.fire)/.18);
    const height=ease(prior?.height,p.crouch?1.12:1.65,21);
    const ground=Math.max(p.y-.16,Math.min(p.y+.16,ease(prior?.ground,p.y,29)));
    const elapsed=t-(p.justLanded??-10);
    const dip=elapsed>=0&&elapsed<.21?.076*Math.sin(elapsed*14.96)*(1-elapsed/.21):0;
    const bob=p.jump||p.slideLeft?0:Math.sin(p.step*2)*Math.min(.023,p.move*.003)*(1-.82*view.zoom);
    const wide=view.fov+(view.run*4+view.slide*2.5)*weight;
    cam={x:p.x,z:p.z,y:ground+p.jump+height+(bob-dip)*weight,height,ground,
      yaw:p.yaw,pitch:p.pitch+kick*.005*weight,fov:(view.ads?(FRONT_ARMS[p.slot].scope||48):wide)*Math.PI/180};
  }
  if(!p.alive&&!view.overview){cam.y+=4;cam.pitch=-.35;}
  cam.fov=ease(prior?.fov,cam.fov,view.ads?23:18);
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

function saltGL(canvas,context,ground,sheet,map,getKit,shadows,sky){
  const T=THREE,renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  renderer.autoClear=false;renderer.setClearColor(0x000000,0);
  const world=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.1,2400);
  const key=new T.DirectionalLight(0xfff3da,3.1);
  key.position.set(.56,1,.78);world.add(key,new T.HemisphereLight(0xe1efff,0xb6b2a5,1.91));
  const cast=new SaltCast(world,map,getKit),finish=new FrontFinish(T);
  const hands=new T.Scene(),close=new T.PerspectiveCamera(54,1,.015,5);
  const sun=new T.DirectionalLight(0xfff4de,2.94);
  const rim=new T.DirectionalLight(0xaccff4,1.42);
  const skyFill=new T.HemisphereLight(0xdaeeff,0x8d7d6c,1.84);
  const rimBase=rim.color.clone(),ember=new T.Color(0xff813b);
  rim.position.set(.73,.34,-.62);hands.add(sun,rim,skyFill);
  const texture=new T.CanvasTexture(ground),atlas=new T.CanvasTexture(sheet);
  atlas.flipY=false;atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.flipY=false;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  // Quarter-size reflection panorama. It is stable across camera turns
  // and adds no secondary scene or per-frame texture upload.
  const strip=saltCanvas(1024,224);
  strip.getContext('2d').drawImage(sky,0,0,1024,224);
  const horizon=new T.CanvasTexture(strip);
  horizon.flipY=false;horizon.wrapS=T.RepeatWrapping;
  const grit=coastMaterial(T),clock={value:0},mood={value:0};
  const shade=new T.DataTexture(shadows.data,1600,1200,T.RedFormat);
  shade.magFilter=shade.minFilter=T.LinearFilter;shade.needsUpdate=true;
  const foot=new SaltContact(),contact=new T.DataTexture(foot.data,256,256,T.RedFormat);
  contact.magFilter=contact.minFilter=T.LinearFilter;contact.needsUpdate=true;
  const patchBox={value:new T.Vector3()};
  const sunlight=new FrontSun(T,atlas),lamps=new FrontNight(T),night={value:false};
  const lights=new FrontLights(T),emitters={value:lights.slots},atmosphere={value:true};
  const lightDir={value:new T.Vector3()},specularTint={value:new T.Vector3()};
  let illuminant;
  const makeMat=road=>new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{night,lightDir,specularTint,keyDirection:{value:key.position},...lamps.uniforms,...sunlight.uniforms,linearTarget:finish.linear,horizon:{value:horizon},land:{value:texture},facades:{value:atlas},clock,mood,emitters,atmosphere,grit:{value:grit},shade:{value:shade},patchBox,contact:{value:contact},groundPass:{value:road}},
    vertexShader:`
      attribute vec3 ink;
      varying vec2 facade;
      varying vec3 tone;
      varying vec3 where;
      varying float depth;
      void main(){
        facade=uv/vec2(2048.,2048.);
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
      uniform sampler2D land,facades,grit,shade,horizon,contact;
      uniform vec3 patchBox;
      uniform float clock,mood;
      uniform bool linearTarget,groundPass,atmosphere;
      uniform vec4 emitters[4];
      ${frontSunShader}
      ${frontNightShader}
      uniform vec3 lightDir,specularTint,keyDirection;
      vec3 skyMirror(vec3 r){
        vec2 uv=vec2(atan(r.z,r.x)*.159154943,.78-asin(clamp(r.y,-1.,1.))*.72756);
        return texture2D(horizon,vec2(fract(uv.x),clamp(uv.y,0.,.823))).rgb;
      }
      void main(){
        vec3 c=tone;
        float mirror=0.,rainMask=0.;
        vec3 v=normalize(cameraPosition-where);
        vec3 n=normalize(cross(dFdx(where),dFdy(where)));
        float side=max(0.,dot(n,lightDir));
        float edge=1.-clamp(dot(n,v),0.,1.);
        float exposure=sunlight(n,max(0.,dot(n,normalize(keyDirection))));
        float sunward=max(0.,dot(-v,lightDir));
        float glare=sunward*sunward;
        float facing=1.-smoothstep(42.,242.,depth);
        vec2 field=where.xz/vec2(1600.,1200.)+.5;
        bool tide=${map.rules.water?'true':'false'}&&abs(where.y-.12)<.02&&abs(where.x)<=50.;
        if(tide){
          vec2 p=where.xz;
          vec2 flow=vec2(clock*.015,clock*.008);
          vec3 sea=texture2D(grit,p*vec2(.028,.134)+flow*.67).rgb;
          vec3 wind=texture2D(grit,p.yx*vec2(.038,.268)-flow*.91).rgb;
          vec3 swash=texture2D(grit,p*vec2(.0068,.041)+flow*.37).rgb;
          vec3 q=normalize(vec3((sea.r-wind.g)*.193,1.,(sea.b+wind.r-1.)*.224+(swash.g-.5)*.082));
          float wave=clamp(dot(q,v),0.,1.);
          float reflection=.12+.75*pow(1.-wave,3.);
          vec3 r=reflect(-v,q);
          float glint=max(0.,dot(r,lightDir));
          float d=abs(p.x);
          float shoal=smoothstep(32.,50.,d+swash.g*3.);
          vec3 deep=mix(vec3(.049,.223,.305),vec3(.111,.479,.477),shoal);
          vec3 sky=skyMirror(r);
          // Darken the water under each deck and the base of the piers.
          float bank=min(abs(p.y)-40.,abs(abs(p.y)-270.)-13.);
          float occlusion=smoothstep(0.,8.,min(bank,50.-d));
          c=mix(deep+vec3(.04,.088,.08)*(sea.g+wind.b-1.),sky,reflection);
          mirror=(.33+.43*reflection)*(.81+.19*sea.r);
          c*=.62+.38*occlusion;
          // A broken path of light on the strait. The broad lobe survives
          // at distance while the wave normals split the near highlights.
          float sparkle=pow(glint,192.)*1.3+pow(glint,26.)*.127;
          c+=specularTint*sparkle*occlusion*exposure;
          float foam=(1.-smoothstep(.04,2.94,min(bank,50.-d)))*smoothstep(.93,1.63,sea.r+wind.r+.15);
          c+=vec3(.68,.79,.71)*foam;
        }else if(groundPass){
          c*=texture2D(land,field).rgb;
          float cover=texture2D(shade,field).r;
          if(patchBox.z>.5&&depth<59.){
            vec2 at=(where.xz-patchBox.xy)*.015625;
            vec2 margin=min(at,1.-at);
            float opacity=smoothstep(.0,.107,min(margin.x,margin.y));
            cover=min(cover,1.-opacity*texture2D(contact,at).r);
          }
          float contactLight=1.-(1.-cover)*(hasSun?mix(.62,1.,smoothstep(29.,73.,depth)):1.);
          c*=1.-(1.-contactLight)*vec3(1.24,1.08,.83)*(mood>1.5?.53:1.);
          if(depth<242.){
            vec3 rough=texture2D(grit,where.xz*.168).rgb-.5;
            vec3 macro=texture2D(grit,where.xz*.028).rgb-.5;
            vec3 grain=texture2D(grit,where.xz*.624).rgb-.5;
            vec3 bump=normalize(n+vec3(rough.b+grain.b,.0,rough.r+grain.r)*.118);
            float shine=max(0.,dot(reflect(-v,bump),lightDir));
            float turf=smoothstep(.025,.112,c.g-c.b);
            float wetness=${map.desert?'0.':'(1.-turf)*smoothstep(-.14,.32,macro.g)'};
            float stone=.114*rough.r+.051*rough.g+.09*grain.b;
            if(linearTarget&&depth<70.){
              // Fine aggregate follows the surface and fades before pixel
              // frequency. Use the green channel for damp clay vs bare stone.
              float nearDetail=1.-smoothstep(21.,70.,depth);
              vec3 pores=texture2D(grit,where.xz*vec2(1.34,1.27)).rgb-.5;
              float mineral=clamp(1.-3.4*abs(c.r-c.b),0.,1.);
              stone+=nearDetail*(pores.r*.117+pores.b*.122);
              float spec=pow(max(0.,dot(reflect(-v,normalize(bump+pores*.165)),lightDir)),32.);
              c+=specularTint*nearDetail*exposure*(.065*mineral+.026)*spec;
              if(${map.desert?'true':'false'}){
                float sandMask=smoothstep(.073,.213,c.r-c.b);
                float drift=sin(where.x*.55+where.z*.79+macro.r*6.)+rough.r*.64;
                float ripple=sin(where.x*9.+where.z*16.+drift*1.7+4.*macro.g);
                c+=vec3(.054,.046,.026)*ripple*sandMask*nearDetail;
              }
            }
            // Exposed layers displace the original painted road finish.
            // The warm corner tint exists only in disturbed ground.
            float cutSoil=smoothstep(.009,.136,tone.r-tone.b);
            if(cutSoil>0.){
              vec3 clay=${map.desert?'vec3(.495,.343,.218)':'vec3(.348,.261,.185)'};
              float bed=sin(13.4*where.y+2.3*rough.r+macro.g*4.3);
              float vein=.068*bed+.21*grain.r+.23*rough.g+.26*macro.b;
              vec3 layer=clay*(.85+vein+.34*side)*contactLight;
              c=mix(c,layer,min(.98,cutSoil*1.12));
              wetness*=1.-cutSoil*.46;
            }
            float grass=.139*rough.g+.14*macro.r+.12*grain.r;
            c+=facing*mix(vec3(stone),vec3(1.,1.1,.63)*grass,turf);
            c*=1.+.162*macro.g*facing;
            if((mood>1.5||${map.trench?'true':'false'})&&wetness>.075){
              // Dark soaked aggregate between brighter pools. Avoid
              // painting a mirror on banks, grass and exposed crater walls.
              float level=smoothstep(.96,.998,abs(n.y));
              if(mood<1.5)wetness*=.59;
              else rainMask=level*wetness*facing;
              float film=wetness*facing*(.115+.29*edge*edge);
              c*=1.-.21*rainMask;
              c=mix(c*(1.-.06*wetness*facing),skyMirror(reflect(-v,bump)),film);
              if(linearTarget){
                float puddle=smoothstep(.055,.26,macro.g+.061*rough.b+.03*grain.r)*level*wetness*facing;
                vec3 sheen=skyMirror(reflect(-v,normalize(n+vec3(grain.r,.0,grain.b)*.063)));
                c=mix(c*.98,sheen,puddle*(.12+.34*edge)*cover);
                mirror=(puddle*.82+film*.46*level)*(.45+.47*edge)*cover;
              }
            }
            c+=facing*cover*wetness*(specularTint*exposure*pow(shine,76.)*.51+vec3(.087,.133,.168)*pow(edge,3.));
          }
          c*=mix(vec3(.942,.991,1.059),vec3(1.116,1.064,.976),side);
        }else{
          bool cut=facade.y>.75&&(facade.y<.875||facade.x<.75);
          if(facade.x>0.){
            vec4 art=texture2D(facades,facade,-.32);
            if(cut&&art.a<.318)discard;
            c*=art.rgb;
          }
          if(cut){
            c*=.969+.145*side;
            c+=vec3(.145,.118,.033)*glare*glare*c.g;
          }else{
            // Relight the authored colour blocks without extra passes. Use
            // the most face-on pair of coordinates for the brushed surface.
            vec3 a=abs(n);
            vec2 uv=a.y>max(a.x,a.z)?where.xz:(a.x>a.z?where.zy:where.xy);
            bool vehicle=facade.x<0.;
            if(vehicle)uv=facade*2.+vec2(16.,12.);
            vec3 soft=mix(vec3(.858,.927,1.061),vec3(1.08,1.039,.96),smoothstep(.01,.8,side));
            c*=soft;
            if(depth<180.){
              float fine=1.-smoothstep(26.,180.,depth);
              vec3 dirt=texture2D(grit,uv*.141).rgb-.5;
              vec3 flecks=texture2D(grit,uv*.603).rgb-.5;
              float glass=smoothstep(.066,.169,c.b-c.r)*(1.-smoothstep(.39,.78,c.g));
              float stone=smoothstep(.07,.19,c.r)*(1.-glass);
              float ridge=max(0.,dot(reflect(-v,n),lightDir));
              float worn=dirt.r*.092+flecks.r*.081+flecks.b*.047;
              c+=fine*(worn*(.55+.7*stone)+vec3(.038,.023,.01)*dirt.g);
              c+=specularTint*exposure*(.042*pow(ridge,12.)+.195*pow(ridge,94.))*fine;
              if(vehicle){
                // Faded finish on top, darker silt near the ground.
                vec3 marks=texture2D(grit,uv*vec2(.421,.118)).rgb;
                float paint=clamp(1.-glass*1.41,0.,1.)*(1.-smoothstep(.231,.51,abs(c.r-c.g)));
                float band=marks.g+dirt.b*.69+flecks.b*.21;
                float mottling=smoothstep(.495,.537,band)-.52;
                float dust=(1.-smoothstep(.27,1.31,uv.y+marks.r*.29+dirt.g*.51))*paint;
                float seam=smoothstep(.71,.81,marks.b)*smoothstep(.012,.19,flecks.r);
                c*=1.+fine*paint*(mottling*.167+vec3(.076,.056,.029)*dirt.r-.032);
                c=mix(c,vec3(.392,.316,.231)*(.742+marks.r*.49),dust*.54*fine);
                c+=fine*vec3(.219,.2,.17)*seam*paint*(.46+side);
                c+=fine*vec3(.035,.047,.061)*edge*edge*(1.-dust);
                if(linearTarget&&depth<46.){
                  // The grain stays on the panel as reflections slide over it.
                  vec3 coatNormal=normalize(n+vec3(dirt.g,flecks.b,dirt.r)*.048);
                  vec3 ray=reflect(-v,coatNormal);
                  float fresnel=.035+.225*pow(edge,4.);
                  float gloss=(1.-dust)*paint*(1.-smoothstep(20.,46.,depth));
                  vec3 tint=skyMirror(ray);
                  c=mix(c,tint,gloss*fresnel);
                  float hot=pow(max(.0,dot(ray,lightDir)),160.);
                  c+=gloss*exposure*(hot*.36+seam*.056)*specularTint;
                }
              }
              if(glass>.025){
                vec3 reflected=skyMirror(reflect(-v,n));
                float fresnel=glass*fine*(.162+.48*edge*edge);
                c=mix(c,reflected,fresnel);
              }
            }
          }
        }
        if(hasSun){
          vec3 indirect=mood>1.5?vec3(.837,.86,.896):mood>.5?vec3(.52,.595,.77):vec3(.581,.684,.79);
          c*=mix(indirect,vec3(1.045,1.026,1.),exposure);
        }
        if(atmosphere){
          // Moving cloud cover sampled in world space. The offset with
          // altitude carries shadows over walls and down the other side.
          vec2 drift=vec2(clock*.0014,clock*.00053);
          vec2 canopy=(where.xz-where.y*vec2(.51,.47))*.00193;
          float cover=texture2D(grit,canopy+drift).g;
          float shadeBand=smoothstep(.28,.73,cover);
          c*=mix(vec3(.82,.861,.923),vec3(1.052,1.029,1.),shadeBand);
          if(rainMask>.01&&depth<56.){
            vec2 q=where.xz*1.37;
            float id=fract(sin(dot(floor(q),vec2(63.13,47.08)))*7821.133);
            vec2 center=fract(q)-(.26+.48*vec2(id,fract(id*12.03)));
            float age=fract(clock*1.66+id*11.);
            float ring=1.-smoothstep(.0,.045,abs(length(center)-age*.317));
            c+=vec3(.117,.166,.188)*ring*(1.-age)*rainMask*(1.-smoothstep(12.,56.,depth));
          }
        }
        vec3 albedo=c;
        if(night){
          float brightness=dot(c,vec3(.29,.6,.11));
          c=c*vec3(.32,.48,.718)+vec3(.013,.032,.061);
          c=mix(c,vec3(.078,.115,.189)*brightness,.085);
          if(!groundPass){
            float lit=step(.51,fract(sin(dot(floor(where.xz*.121)+floor(where.y*.49),vec2(17.1,71.2)))*14923.7));
            float glazing=smoothstep(.038,.105,albedo.b-albedo.r)*smoothstep(.1,.27,brightness)*(1.-smoothstep(.44,.66,brightness));
            if(facade.x>.0&&facade.y<.749&&abs(n.y)<.2)c=mix(c,vec3(.981,.634,.284)*(.7+brightness*.55),glazing*lit);
            if(facade.x<=0.&&tone.r>.83&&tone.g>.55&&tone.b<.62)c+=vec3(.54,.29,.072);
            if(facade.x<=0.&&tone.g>.63&&tone.b>.58&&tone.r<.53)c+=vec3(.024,.254,.275);
          }
          c=localLight(c,albedo,n);
        }
        if(depth<254.){
          for(int i=0;i<4;i++){
            vec4 emitter=emitters[i];
            if(abs(emitter.w)<.001)continue;
            vec3 ray=emitter.xyz-where;
            float d2=dot(ray,ray);
            if(d2>661.)continue;
            float facingLight=.237+.763*max(0.,dot(n,ray)*inversesqrt(max(.01,d2)));
            float attenuation=max(0.,1.-d2*.00153)/(1.+d2*.044);
            vec3 hue=emitter.w>0.?vec3(1.,.424,.137):vec3(.157,.763,1.);
            c+=hue*(.276+c)*attenuation*facingLight*abs(emitter.w);
          }
        }
        float density=mood>1.5?.00000208:atmosphere?.00000131:.00000188;
        float fog=1.-exp(-max(0.,depth)*.00024-depth*depth*density);
        vec3 air=mix(vec3(.658,.775,.826),vec3(.984,.859,.659),glare*glare*.74);
        if(night){
          air=mix(vec3(.163,.257,.401),vec3(.396,.402,.5),glare*.5);
          fog=1.-exp(-depth*.0007-depth*depth*.00000191);
        }else if(mood>1.5){
          c=c*vec3(.78,.882,.961)+vec3(.02,.02,.043);
          air=vec3(.639,.729,.78);
        }else if(mood>.5){
          c=c*vec3(.89+.30*max(0.,c.r),.756,.66)+vec3(.012,.016,.082);
          c+=vec3(.166,.069,.009)*side*side*exposure;
          air=mix(vec3(.842,.57,.533),vec3(1.,.726,.395),glare);
        }
        if(${map.trench?'true':'false'}){
          float lum=dot(c,vec3(.2126,.7152,.0722));
          c=mix(c,vec3(lum),.13);
          air=mix(air,vec3(.839,.753,.644),.292);
          c+=vec3(.045,.032,.021)*sunward*sunward;
        }
        if(!night&&${map.desert?'true':'false'}){
          vec3 dust=mix(vec3(.915,.773,.581),vec3(.994,.835,.628),glare);
          air=mix(air,dust,mood>1.5?.28:.67);
          float sand=texture2D(grit,where.xz*.0027+vec2(clock*.003,clock*-.0011)).r;
          fog+=smoothstep(45.,329.,depth)*.177*(.29+sand)*(1.-fog);
          c=c*vec3(1.043,.986,.94)+vec3(.031,.025,.016)*sunward;
        }
        c=mix(c,air,fog);
        c+=specularTint*pow(sunward,25.)*(mood<.5?.037:mood>1.5?.007:.092);
        c=max(c,vec3(0.));
        gl_FragColor=linearTarget?vec4(c*c,1.-.5*clamp(mirror,0.,1.)):vec4(c,1.);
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
      geom.setAttribute('uv',new T.BufferAttribute(new Int16Array(pos.count*2),2).setUsage(T.DynamicDrawUsage));
      buffer=new T.Mesh(geom,plain);buffer.frustumCulled=false;
      buffer.matrixAutoUpdate=false;buffer.renderOrder=2;world.add(buffer);
    }
    const {position,ink,uv}=buffer.geometry.attributes,dst=ink.array,src=batch.rgb;
    paintVehicleUV(batch,uv);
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
    cast,finish,sunlight,
    setLight(light,replacement){
      const dusk=light==='sunset',cloud=light==='cloud';
      night.value=light==='moon';
      illuminant=frontIlluminant(light);
      lightDir.value.fromArray(illuminant.ray);
      specularTint.value.fromArray(illuminant.specular);
      key.position.fromArray(illuminant.shadow);
      mood.value=dusk?1:cloud?2:0;
      key.color.set(dusk?0xffb06f:cloud?0xcae0fa:0xfff3da);
      key.intensity=dusk?2.48:cloud?1.9:3.1;
      sun.color.set(dusk?0xffae77:cloud?0xc4d4f8:0xfff4de);
      skyFill.color.set(dusk?0xd5c1ed:cloud?0xbed8ef:0xdaeeff);
      rim.color.set(dusk?0xffb080:cloud?0xacccde:0xaccff4);
      if(night.value){
        key.color.set(0x8dcaff);key.intensity=1.65;sun.color.set(0xa2d5ff);
        skyFill.color.set(0x809cd2);rim.color.set(0x73adf9);
      }
      rimBase.copy(rim.color);
      if(replacement){
        if(illuminant.shadow[0]!==shadows.dx){
          shadows=new SaltShade(map,null,light);
          shade.image.data=shadows.data;shade.needsUpdate=true;
        }
        strip.getContext('2d').drawImage(replacement,0,0,1024,224);
        horizon.needsUpdate=true;
      }
    },
    render(width,height,cam,batches,dynamic,model,settings,time,game,scale,blasts,same){
      clock.value=time;
      atmosphere.value=settings.quality!=='low'&&scale>.765;
      lights.update(game,cam,settings.quality,scale,settings.dim);
      if(night.value)lamps.update(game,cam,batches);
      if(foot.update(game,cam,settings.quality,scale,night.value?3:mood.value))contact.needsUpdate=true;
      patchBox.value.set(foot.x,foot.z,foot.on?1:0);
      if(shadows.sync(map))shade.needsUpdate=true;
      if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
      eye.aspect=close.aspect=width/height;eye.fov=cam.fov*180/Math.PI;
      eye.rotation.set(cam.pitch,-cam.yaw-Math.PI/2,0,'YXZ');eye.position.set(cam.x,cam.y,cam.z);
      eye.updateProjectionMatrix();close.updateProjectionMatrix();
      if(!same){staticSet.sync(batches.props);land.sync(batches.terrain);}
      moving(dynamic);
      sunlight.draw(renderer,cam,map,batches,buffer,dynamic.bodies,settings,useFrontFinish(settings,scale));
      finish.begin(renderer,width,height,eye,settings,scale,blasts);
      renderer.clear();renderer.render(world,eye);
      finish.resolve(renderer);
      if(model){
        if(current!==model){
          if(current)hands.remove(current.g);
          hands.add(model.g);current=model;
        }
        const angle=illuminant.yaw-cam.yaw,sx=Math.sin(angle),sz=Math.cos(angle);
        const patch=shadows.data[Math.floor(600+cam.z)*1600+Math.floor(800+cam.x)]??255;
        const daylight=night.value?.235:(patch<250?.31:1)*(key.intensity/3.1);
        sun.position.set(sx,mood.value===1?.69:1,-sz);sun.intensity=daylight*3.1;
        rim.position.set(-sx,.45,sz);rim.intensity=1.22+daylight*.44+blasts.energy*3.7;
        rim.color.copy(rimBase).lerp(ember,Math.min(1,blasts.energy*2.5));
        skyFill.intensity=1.59+daylight*.48;
        getKit().reflectedLight(.75+daylight*.44,.31+.33*daylight,angle);
        hands.scale.x=settings.left?-1:1;
        renderer.clearDepth();renderer.render(hands,close);
      }
    }
  };
}

export function saltView(map,canvas,back,settings){
  const context=settings.forceCPU?null:canvas.getContext('webgl2',{antialias:false,alpha:true,powerPreference:'high-performance'});
  // Composite CPU sky pixels at the internal size. With an opaque world the
  // browser only has to scale one 3D layer, including on a software display.
  const texture=saltSurface(map),skyc=context?back.getContext('2d',{alpha:false}):null;
  back.hidden=!context;
  let light=settings.light||'day',sky=saltSky(light,!context,map.desert?'dust':map.trench);
  const sheet=map.desert?mirageAtlas(saltCanvas):map.trench?ashAtlas(saltCanvas):coastAtlas(saltCanvas);
  let kit=null;
  const raster=context?null:new SaltRaster(canvas,texture,sheet,true);
  if(raster&&light!=='day')raster.setLight(light,texture,sheet);
  let shadows=new SaltShade(map,raster,light);
  const gpu=context?saltGL(canvas,context,texture,sheet,map,()=>kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition),shadows,sky):null;
  const softFoot=gpu?null:new SaltContact();
  const closeCast=gpu?null:new SaltCast(new THREE.Group(),map,()=>kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition));
  gpu?.setLight(light);
  const blasts=new FrontBlastFrame();
  const {tiles,bridge}=saltTiles(map),stream=new SaltStream(),tracks=new FrontTreads();
  saltGround(map,tiles);
  const batches=saltScenery(map,tiles,bridge,!gpu),metrics={staticDraws:0,triangles:0,reused:0};
  batches.casters=(x,z)=>frontShadowTiles(tiles,bridge,x,z,map);
  batches.eachLamp=visit=>{
    if(bridge.lamps)for(const p of bridge.lamps)visit(...p);
    for(const tile of tiles){
      if(tile.verge?.lamps)for(const p of tile.verge.lamps)visit(...p);
      if(tile.street?.lamps)for(const p of tile.street.lamps)visit(...p);
    }
  };
  // The deployment screen can prime a rig while idle. Fallback snapshots
  // are keyed by loadout and zoom and are never rebuilt per frame.
  const shots=new Map();
  let snapshot=null,camera=null,frame=0;
  let skyYaw,skyPitch,skyFov;
  const pose={};
  let hasBackdrop=false;
  function setLight(mode){
    if(mode===light)return;
    light=mode;sky=saltSky(light,!context,map.desert?'dust':map.trench);
    if(gpu)gpu.setLight(light,sky);
    else{
      raster.setLight(light,texture,sheet);
      shadows=new SaltShade(map,raster,light);
      pose.rw=-1;hasBackdrop=false;
    }
    skyYaw=undefined;
  }
  function panorama(cam,w,h){
    if((raster?raster.w===w&&raster.h===h:back.width===w&&back.height===h)&&cam.yaw===skyYaw&&cam.pitch===skyPitch&&cam.fov===skyFov)return;
    skyYaw=cam.yaw;skyPitch=cam.pitch;skyFov=cam.fov;
    const f=h*.5/Math.tan(cam.fov*.5),q=f*2*Math.PI/sky.width;
    const y=h*.5+Math.tan(cam.pitch)*f-sky.height*.78*q;
    let x=Math.round(w*.5-cam.yaw*f);
    const width=Math.round(sky.width*q);
    x=(x%width+width)%width-width;
    if(raster){raster.panorama(sky,w,h,x,y,width,q);return;}
    if(back.width!==w||back.height!==h){back.width=w;back.height=h;}
    skyc.fillStyle='#9cb8be';skyc.fillRect(0,0,w,h);
    skyc.fillStyle=light==='moon'?'#030a1c':light==='sunset'?'#17234b':light==='cloud'?'#263c50':'#1e4369';skyc.fillRect(0,0,w,Math.max(0,y+1));
    while(x<w){
      const l=Math.max(0,x),r=Math.min(w,x+width),t=Math.max(0,y),b=Math.min(h,y+sky.height*q);
      if(l<r&&t<b)skyc.drawImage(sky,(l-x)*sky.width/width,(t-y)/q,(r-l)*sky.width/width,(b-t)/q,l,t,r-l,b-t);
      x+=width;
    }
  }
  // Only the two most recently inspected angles stay resident. Portraits
  // never modify an actor, vehicle, gameplay camera or the running map.
  const gallery=new Map();
  const look=code=>({glove:kit.textiles.style,paint:kit.skins.surface(code)});
  function finish(code,family,variant,style){
    kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition);
    const key=()=>kit.skins.get(code)+'-'+kit.skins.dye(code);
    if(family&&Object.hasOwn(FRONT_ARMS,code)&&kit.skins.choose(code,family,false,variant)){
      shots.delete(code+'0');shots.delete(code+'1');gallery.clear();
    }
    if(style&&kit.textiles.choose(style)){shots.clear();gallery.clear();}
    return {print:key(),glove:kit.textiles.style};
  }
  const people=new Map();
  function portrait(code,reverse=false,worn=false,turn=0,tilt=0,draft=false,frame=null){
    if(worn&&code==='arc'){prime('arc',0,true);return arcShot.out;}
    if(worn&&Object.hasOwn(FRONT_ARMS,code)){
      prime(code,0,true);
      return shots.get(code+'0').out;
    }
    const key=code+'@'+settings.livery+(reverse?'-':'+')+turn+':'+tilt+(frame?'/'+frame.zoom+'/'+frame.x+'/'+frame.y:'');
    if(gallery.has(key))return gallery.get(key);
    const width=draft?512:1024;
    const height=draft?283:566;
    let art;
    if(Object.hasOwn(FRONT_ARMS,code)){
      kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition);
      const model=kit.equip(code);
      kit.skins.frame(code,0,0,false,0);
      art=saltBake(THREE,model.display,width,draft?251:502,{studio:true,draft,reverse,turn,tilt,frame,...look(code)});
    }else if(code==='foot'||/^(unit|bust)[0-5]$/.test(code)){
      kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition);
      const index=code==='foot'?2:Number(code.at(-1));
      const {id,slot}=CREW_CARDS[index];
      if(!people.has(index)){
        const proxies=[],rig=kit.bot(id,index<3,proxies);
        for(const p of proxies)p.removeFromParent();
        rig.tick({x:0,y:0,z:0,yaw:0,alive:true,slot,lastSeen:-1,move:0},1/30,.25,{speed:.08,phase:1.12},()=>0);
        rig.g.children[3].visible=rig.g.children[4].visible=false;
        people.set(index,rig.g);
      }
      art=saltBake(THREE,people.get(index),width,height,{studio:true,draft,reverse,actor:true,bust:code.startsWith('bust'),turn,tilt,frame});
    }else{
      const prop=new SaltMesh();
      if(code==='pack')saltCases(prop,false,0x5cc8a2,true,0);
      else if(['mine','c4','dynamite'].includes(code))frontGadget(prop,code,0,false);
      else if(code==='orb')saltOrbCase(prop,true);
      else if(code==='arc')saltLauncher(prop);
      else if(Object.hasOwn(FRONT.rides,code)||Object.hasOwn(MIRAGE_RIDES,code)){
        const spec=MIRAGE_RIDES[code]||FRONT.rides[code];
        const c={...spec,x:0,z:0,y:0,yaw:0,type:spec.chassis||code,model:code,team:0,odometer:0,speed:0,arcAt:0,studio:true};
        saltRide(prop,c,true,0,{height:()=>0},true,2,settings.livery);
      }else return null;
      const mesh=saltDisplayMesh(THREE,prop.pack());
      art=saltBake(THREE,mesh,width,height,{studio:true,draft,vehicle:true,reverse,turn,tilt,frame});
      mesh.geometry.dispose();mesh.material.dispose();
    }
    if(draft)return art;
    if(gallery.size>=2)gallery.delete(gallery.keys().next().value);
    gallery.set(key,art);return art;
  }
  let arcRig=null,arcShot=null;
  function prime(slot,zoom=0,poseCard=false){
    if(slot==='arc'){
      if(!arcRig){
        const prop=new SaltMesh();saltLauncher(prop,true);
        arcRig={g:saltDisplayMesh(THREE,prop.pack())};
        const mat=arcRig.g.material;
        mat.side=THREE.DoubleSide;mat.metalness=.26;mat.roughness=.46;
        saltArcPose(arcRig.g,null,0,0);
      }
      if((!gpu||poseCard)&&!arcShot){
        // A rig used in a previous match may still be parented to the
        // mirrored hand scene. The gallery always uses the neutral pose.
        const still={g:arcRig.g.clone()};
        saltArcPose(still.g,null,0,0);
        arcShot=saltSnapshot(THREE,still,1280,720,{});
      }
      return;
    }
    if(!FRONT_ARMS[slot]||zoom&&FRONT_ARMS[slot].scope)return;
    const key=slot+zoom;
    if(shots.has(key))return;
    kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition);
    const model=kit.equip(slot);
    if(gpu&&!poseCard)return;
    kit.skins.frame(slot,0,0,false,0);
    placeGun(model,{time:0,shotAge:-1,shotIndex:0,dim:true,motion:0,bob:0,step:0,
      run:0,jump:0,refill:0,zoom,look:0,focus:0,draw:0,swayX:0,swayY:0,recoil:0});
    if(shots.size>=4)shots.delete(shots.keys().next().value);
    shots.set(key,saltSnapshot(THREE,model,1280,720,look(slot)));
  }
  function render(game,cam,view,w,h){
    frame++;camera=cam;cam.aspect=w/h;
    const quality=settings.quality;
    blasts.select(game,cam,w,h,view,!!gpu,saltProject);
    metrics.plumes=blasts.visible.length;metrics.blastRays=blasts.rays;
    stream.effects=view.effects;
    const detail=quality==='auto'&&view.scale<.81?'low':quality;
    const limit=gpu?(quality==='low'?900000:quality==='ultra'?4500000:2300000):cam.overview?720000:quality==='low'?190000:quality==='ultra'?655000:386000;
    const scale=Math.min(gpu?Math.min(devicePixelRatio,1.45):1,Math.sqrt(limit/(w*h)))*(view.scale||1);
    const rw=Math.max(1,Math.round(w*scale)),rh=Math.max(1,Math.round(h*scale));
    if(!view.board&&!view.map)panorama(cam,rw,rh);
    // A still camera reuses the tile selection and GPU ranges. Software
    // also keeps a clean depth/colour snapshot. Dynamic geometry never
    // enters the snapshot. All map edits and round resets bump revision.
    const same=pose.x===cam.x&&pose.y===cam.y&&pose.z===cam.z&&pose.pitch===cam.pitch&&
      pose.yaw===cam.yaw&&pose.fov===cam.fov&&pose.rw===rw&&pose.rh===rh&&pose.aspect===cam.aspect&&
      pose.revision===map.revision&&pose.quality===detail;
    if(!same){
      hasBackdrop=false;
      Object.assign(pose,cam,{rw,rh,revision:map.revision,quality:detail});
      batches.select(cam,detail);
      metrics.range=batches.range;metrics.staticDraws=gpu?Number(!!batches.terrain.length)+Number(!!batches.props.length):batches.terrain.length+batches.props.length;
      metrics.triangles=0;
      for(const b of batches.terrain)metrics.triangles+=b.xyz.length/9;
      for(const b of batches.props)metrics.triangles+=b.xyz.length/9;
    }else if(gpu)metrics.reused++;
    const cast=(gpu?.cast||closeCast).draw(game,cam,batches.sight,quality,view.scale,!gpu);
    metrics.actors=cast?.size||0;metrics.width=rw;metrics.height=rh;
    stream.softContact=!cam.overview&&detail!=='low'&&(gpu||quality==='high'||quality==='ultra')&&view.scale>=.81;
    if(stream.softContact&&softFoot)softFoot.update(game,cam,quality,view.scale,light==='sunset'?1:light==='cloud'?2:light==='moon'?3:0);
    stream.livery=settings.livery;
    saltMoving(game,cam,!gpu,stream,cast,batches.sight,detail);
    if(closeCast)stitchCloth(closeCast,stream,cam);
    tracks.draw(stream,game,cam,detail==='low');
    const dynamic=stream.pack(),p=game.player,time=game.time;
    dynamic.bodies=stream.bodyCount;
    metrics.moving=dynamic.xyz.length/9;metrics.total=metrics.triangles+metrics.moving;
    let model=null;snapshot=null;
    if(!cam.overview&&!p.car&&p.alive&&p.launcher){
      prime('arc');
      if(gpu){model=arcRig;saltArcPose(model.g,p,time,view.motion);}
      else snapshot=arcShot;
    }else if(!cam.overview&&!p.car&&p.alive&&!(view.ads&&FRONT_ARMS[p.slot].scope)){
      const zoom=view.ads&&!p.reload?1:0;
      if(!gpu){
        prime(p.slot,zoom);
        snapshot=shots.get(p.slot+zoom);
      }else{
        const age=time-p.fire;
        kit??=modelFactory(THREE,null,FRONT_SERIES,frontEdition);model=kit.equip(p.slot);
        const opts={time,shotAge:age<.18?age:-1,shotIndex:Math.floor(time*10),motion:view.motion,
          dim:settings.dim,bob:Math.min(1,p.move*.18)*view.motion,step:p.step,run:view.run||0,slide:view.slide||0,
          jump:p.jump*.25,refill:p.reload?1-(p.reload-time)/FRONT_ARMS[p.slot].reload:0,
          zoom:view.zoom??zoom,look:0,focus:0,draw:0,
          swayX:(view.swayX||0)*view.motion*(1-view.zoom),swayY:(view.swayY||0)*view.motion*(1-view.zoom),recoil:Math.max(0,1-age/.15)};
        kit.skins.frame(p.slot,time,0,false,0);placeGun(model,opts);
      }
    }
    if(gpu){
      gpu.render(rw,rh,cam,batches,dynamic,model,settings,game.animationTime??time,game,view.scale,blasts,same);
      metrics.post=gpu.finish.active;metrics.wave=!!(metrics.post&&blasts.wave);
      metrics.reflections=gpu.finish.active?gpu.finish.uniforms.march.value:0;
      metrics.sun=gpu.sunlight.uniforms.hasSun.value;metrics.bakes=gpu.sunlight.updates;
    }
    else{
      shadows.sync(map);
      raster.begin(rw,rh,cam,false,hasBackdrop);
      // When the camera is moving, draw the foreground first. In
      // particular the player's vehicle hides a patch of detailed road.
      // A stationary camera always snapshots an empty background.
      if(!same)raster.draw(dynamic);
      if(!hasBackdrop){
        raster.scenery(batches.props,batches.terrain,batches.sight);
        metrics.occluded=raster.rejected;metrics.accelerated=!!raster.scan;
        if(same){raster.remember();hasBackdrop=true;}
      }else metrics.reused++;

      if(same)raster.draw(dynamic);
      metrics.contacts=stream.softContact?raster.contacts(softFoot,map):0;
      raster.finish();
    }
  }
  function overlay(ctx,game,view,w,h){
    if(!snapshot)return;
    const p=game.player,k=Math.min(1,p.move/6)*view.motion,t=game.time;
    const raise=p.launcher?Math.max(0,1-(t-p.raised)/.33)**2:0;
    const kick=p.launcher&&t>=p.blast?Math.max(0,1-(t-p.blast)/.34)**3*view.motion:0;
    const dx=Math.sin(p.step)*k*4+h*(raise*.13+kick*.038+(view.swayX||0)*view.motion);
    const dy=h*((view.slide||0)*.063+(view.run||0)*.041+(view.swayY||0))*view.motion+Math.sin(p.step*2)*k*2+(p.launcher?h*(raise*.52-kick*.042):Math.max(0,1-(t-p.fire)*7)*-8);
    const reload=p.reload?Math.sin(Math.PI*(p.reload-t)/FRONT_ARMS[p.slot].reload):0;
    ctx.save();
    if(settings.left){ctx.translate(w,0);ctx.scale(-1,1);}
    const sw=h*16/9,sh=h+9;
    // Avoid filtering an unchanged, high-resolution hand image on every
    // frame. Keep only the last display size used for this pose.
    const iw=Math.max(1,Math.round(snapshot.w*sw)),ih=Math.max(1,Math.round(snapshot.h*sh));
    if(snapshot.scaled?.height!==ih||snapshot.scaled.width!==iw||snapshot.light!==light){
      const dst=snapshot.scaled=saltCanvas(iw,ih),pen=dst.getContext('2d');
      pen.imageSmoothingQuality='high';
      pen.drawImage(snapshot.out,0,0,iw,ih);
      snapshot.light=light;
      if(light!=='day'){
        const ink=pen.getImageData(0,0,iw,ih),p=ink.data,table=raster.curve;
        for(let i=0;i<p.length;i+=4){
          p[i]=table[p[i]];p[i+1]=table[p[i+1]+256];p[i+2]=table[p[i+2]+512];
        }
        pen.putImageData(ink,0,0);
      }
    }
    ctx.drawImage(snapshot.scaled,Math.round((w-sw)*.5+dx+snapshot.x*sw),Math.round(dy+h*.35*reload+snapshot.y*sh));
    ctx.restore();
  }
  return {render,overlay,prime,portrait,finish,setLight,blasts,primeActor:i=>(gpu?.cast||closeCast).prime(i,!gpu),metrics,get camera(){return camera;},get gpu(){return !!gpu;},get frames(){return frame;}};
}

