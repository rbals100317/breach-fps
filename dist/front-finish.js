// Finish the world in one full-screen triangle. Depth is sampled before the
// independent first-person scene and DOM HUD are composited.
export function useFrontFinish(options,scale){
  return options.fx!=='off'&&options.quality!=='low'&&(options.quality!=='auto'||scale>=.84);
}

// Trace only tagged, level surfaces. Auto drops reflections first.
export function frontReflectionSteps(options,scale){
  if(!useFrontFinish(options,scale)||options.reflections==='off'||scale<.84)return 0;
  if(options.quality==='ultra')return 16;
  if(options.quality==='high')return 11;
  return scale>=.97?7:0;
}
export class FrontFinish{
  constructor(T){
    this.T=T;this.active=false;this.linear={value:false};
  }
  setup(w,h){
    const T=this.T;
    const target=new T.WebGLRenderTarget(w,h,{
      colorSpace:T.SRGBColorSpace,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
      generateMipmaps:false,depthBuffer:true,stencilBuffer:false
    });
    target.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
    target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const uniforms=this.uniforms={
      shock:{value:new T.Vector4()},waveGain:{value:0},
      image:{value:target.texture},depthMap:{value:target.depthTexture},
      up:{value:new T.Vector3()},march:{value:0},pixel:{value:new T.Vector2()},optics:{value:new T.Vector3()},sunset:{value:0},strength:{value:1}
    };
    const shader=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,uniforms,
      vertexShader:`
        varying vec2 screenUV;
        void main(){screenUV=.5+.5*position.xy;gl_Position=vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec2 screenUV;
        uniform sampler2D image,depthMap;
        uniform vec2 pixel;
        uniform vec3 optics,up;
        uniform int march;
        uniform vec4 shock;
        uniform float sunset,strength,waveGain;
        float distanceAt(vec2 p){
          float u=texture2D(depthMap,p).r;
          return optics.x*optics.y/(optics.y+(optics.x-optics.y)*u);
        }
        float luma(vec3 v){return dot(v,vec3(.25,.65,.1));}
        float aperture(vec2 p,vec2 stepUV,float ray,float span){
          // Sample opposing slopes together. A tilted, flat surface cancels
          // itself. Reject depth discontinuities beyond the local radius.
          vec2 delta=ray-vec2(distanceAt(p+stepUV),distanceAt(p-stepUV));
          vec2 close=1.-smoothstep(vec2(span*1.3),vec2(span*4.),abs(delta));
          vec2 slope=clamp(delta/span,-1.,1.)*close;
          return max(0.,slope.x+slope.y-.083);
        }
        // Reconstruct view-space positions and reject large depth jumps.
        vec3 reflectedScene(vec2 p,float z,vec3 base,float level){
          vec3 start=vec3((p-.5)/(pixel*optics.z),-1.)*z;
          vec3 ray=reflect(normalize(start),up);
          if(ray.y<-.34||dot(ray,up)<.025)return base;
          float gap=max(.117,z*.036);
          float travel=gap,previous=0.;
          for(int i=0;i<16;i++){
            if(i>=march||travel>92.)break;
            vec3 point=start+ray*travel;
            if(point.z>-.14)break;
            vec2 uv=.5+point.xy*(pixel*optics.z)/(-point.z);
            vec2 edge=min(uv,1.-uv);
            if(min(edge.x,edge.y)<.002)break;
            float behind=-point.z-distanceAt(uv);
            if(behind>=0.){
              float nearStep=previous,farStep=travel;
              for(int j=0;j<3;j++){
                float at=(nearStep+farStep)*.5;
                vec3 hit=start+ray*at;
                vec2 q=.5+hit.xy*(pixel*optics.z)/(-hit.z);
                if(-hit.z>distanceAt(q))farStep=at;else nearStep=at;
              }
              vec3 hit=start+ray*farStep;
              vec2 q=.5+hit.xy*(pixel*optics.z)/(-hit.z);
              float gapZ=abs(-hit.z-distanceAt(q));
              float fit=1.-smoothstep(.10+gap*.12,.41+gap*.45,gapZ);
              float fade=smoothstep(.008,.073,min(edge.x,edge.y))*(1.-smoothstep(36.,86.,travel));
              vec4 sampleColor=texture2D(image,q);
              return mix(base,sampleColor.rgb,fit*fade*level*step(.5,sampleColor.a)*smoothstep(.06,.33,travel));
            }
            previous=travel;gap*=1.38;travel+=gap;
          }
          return base;
        }
        void main(){
          vec2 p=screenUV;
          vec4 mid=texture2D(image,p);
          if(mid.a<.01){gl_FragColor=vec4(0.);return;}
          vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
          vec4 l=texture2D(image,p-dx),r=texture2D(image,p+dx);
          vec4 b=texture2D(image,p-dy),t=texture2D(image,p+dy);
          // Alpha zero is sky. World alpha in [.5,1] is a material tag.
          float reflectivity=2.*(1.-mid.a);
          mid.a=1.;
          l.a=step(.01,l.a);r.a=step(.01,r.a);b.a=step(.01,b.a);t.a=step(.01,t.a);
          vec4 around=(l+r+b+t)*.25;
          float m=luma(mid.rgb);
          float left=luma(l.rgb),right=luma(r.rgb),above=luma(t.rgb),below=luma(b.rgb);
          float lo=min(m,min(min(left,right),min(above,below)));
          float hi=max(m,max(max(left,right),max(above,below)));
          float edge=smoothstep(.035,.165,(hi-lo)/(.28+hi));
          // Resolve along the line, keeping thin objects such as cables legible.
          vec2 axis=vec2(below-above,right-left);
          axis*=inversesqrt(max(.0001,dot(axis,axis)));
          vec2 delta=pixel*axis*.92;
          vec4 corners=.5*(texture2D(image,p-delta)+texture2D(image,p+delta));
          corners.a=around.a;
          vec4 color=mix(mid,corners,edge*.49);
          color=mix(color,around,edge*.117);
          vec3 scene=color.rgb/max(.01,color.a);
          vec3 detail=mid.rgb-around.rgb;
          scene+=clamp(detail,-.019,.019)*.49*(1.-edge);
          float z=distanceAt(p);
          if(march>0&&reflectivity>.054&&z<96.){
            scene=reflectedScene(p,z,scene,reflectivity*(1.-smoothstep(51.,96.,z)));
          }
          if(z<108.){
            float span=clamp(.39*optics.z/z,2.,16.);
            float radius=span*z/optics.z;
            float occlusion=aperture(p,dx*span,z,radius)+aperture(p,dy*span,z,radius);
            occlusion+=aperture(p,(dx+dy)*span*.32,z,radius*.45);
            occlusion+=aperture(p,(dx-dy)*span*.32,z,radius*.45);
            occlusion*=1.-smoothstep(54.,108.,z);
            scene*=1.-vec3(.133,.127,.109)*min(2.4,occlusion)*strength;
          }
          // Refract only the annulus behind a visible blast, in the existing
          // finish pass. Never displace the weapon, HUD, or nearer scenery.
          if(waveGain>0. && z>shock.z-.55){
            vec2 radial=(p-shock.xy)/pixel;
            float d=length(radial);
            float radius=(1.+10.*(1.-(1.-shock.w)*(1.-shock.w)))*optics.z/shock.z;
            float width=max(2.2,radius*.135);
            float u=(d-radius)/width;
            if(abs(u)<1. && d>1.){
              float k=(1.-u*u)*waveGain;
              vec2 q=p+pixel*(radial/d)*(clamp(width*.38,1.,6.)*(1.-2.*u*u)*k);
              vec4 other=texture2D(image,q);
              if(other.a>.45 && distanceAt(q)>shock.z-.55){
                scene=mix(scene,other.rgb,.61*k);
                scene+=vec3(.072,.041,.016)*k*max(0.,1.-abs(u)*2.);
              }
            }
          }
          // A restrained highlight shoulder and local bloom. No prior frame
          // or temporal averaging: a quick pan leaves no trails.
          vec3 glint=max(around.rgb-.58,vec3(0.));
          scene+=glint*glint*.39;
          scene=sqrt(max(vec3(.0),scene));
          float y=luma(scene);
          scene=mix(vec3(y),scene,1.104);
          scene=(scene-.415)*1.078+.415;
          scene+=vec3(-.012,.009,.028)*(1.-smoothstep(.075,.47,y));
          scene+=vec3(.026,.011,-.008)*smoothstep(.41,.91,y);
          scene+=vec3(.011,.004,.016)*sunset;
          vec2 edgeUV=p-.5;
          scene*=1.015-.169*dot(edgeUV,edgeUV);
          gl_FragColor=vec4(clamp(scene,0.,1.)*color.a,color.a);
        }
      `
    });
    const surface=new T.Mesh(geom,shader);
    surface.frustumCulled=false;
    this.scene=new T.Scene();this.scene.add(surface);
    this.camera=new T.Camera();this.target=target;
  }
  begin(renderer,width,height,eye,settings,scale,blasts){
    this.active=useFrontFinish(settings,scale);
    this.linear.value=this.active;
    if(!this.active)return;
    if(!this.target)this.setup(width,height);
    if(width!==this.target.width||height!==this.target.height)this.target.setSize(width,height);
    const u=this.uniforms;
    const wave=blasts?.wave;
    u.waveGain.value=0;
    if(wave){
      const t=wave.age/.74;
      u.shock.value.set(wave.pt.x/blasts.width,1-wave.pt.y/blasts.height,wave.pt.d,t);
      u.waveGain.value=blasts.amplitude*(1-t)*(wave.f.large||wave.f.type==='wreck'?1:.76);
    }
    u.pixel.value.set(1/width,1/height);
    u.optics.value.set(eye.near,eye.far,height*.5*eye.projectionMatrix.elements[5]);
    u.march.value=frontReflectionSteps(settings,scale);
    u.up.value.set(0,Math.cos(eye.rotation.x),-Math.sin(eye.rotation.x));
    u.sunset.value=settings.light==='sunset'?1:0;
    u.strength.value=settings.quality==='ultra'?1.12:1;
    renderer.setRenderTarget(this.target);
  }
  resolve(renderer){
    if(!this.active)return;
    renderer.setRenderTarget(null);renderer.clear();renderer.render(this.scene,this.camera);
  }
}
