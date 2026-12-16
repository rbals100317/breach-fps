import {frontIlluminant} from './front-night.js';
import {SaltDeck} from './front-sight.js';
import {frontGroundEdit} from './front-earth.js';
import {SaltMesh} from './front-art.js';

// Sun-facing local depth maps. The static neighbourhood ignores the view
// frustum: turning round must not make a building's shadow disappear.
export function frontShadowTiles(tiles,bridge,x,z,map){
  const batches=[];
  const keep=b=>{if(b?.xyz?.length)batches.push(b);};
  keep(bridge);
  for(const t of tiles){
    const dx=t.x-x,dz=t.z-z;
    if(Math.abs(dx)>135||Math.abs(dz)>135)continue;
    // The colour pass defers off-screen edits. The depth pass can still
    // see these tiles and will cache them even when the player turns.
    if(map)frontGroundEdit(map,t,SaltMesh);
    keep(t.land);
    keep(t.fine??=t.make(true));
    if(t.boards)keep(t.trim??=t.boards(true));
    if(t.quay&&Math.abs(t.x)===50)keep(t.dock??=t.quay());
    keep(t.rubble);keep(t.street);
  }
  return batches;
}

// Track the exact 100 m tiles used by frontShadowTiles. Background fights
// outside this footprint must not redraw the static depth map. Vehicle and
// operator silhouettes still render every frame on the separate surface.
export class FrontShadowArea{
  constructor(){
    this.last=new Uint32Array(18);
    this.revision=-1;
  }
  changed(map,x,z){
    const moved=map!==this.map||x!==this.x||z!==this.z;
    if(!moved&&this.revision===map.revision)return false;
    this.x=x;this.z=z;this.revision=map.revision;this.map=map;
    const i0=Math.max(0,Math.ceil((x+750-135)/100)),i1=Math.min(15,Math.floor((x+750+135)/100));
    const j0=Math.max(0,Math.ceil((z+550-135)/100)),j1=Math.min(11,Math.floor((z+550+135)/100));
    let dirty=moved,n=0;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const k=i+16*j,a=map.tileVersions[k],b=map.earth.tiles[k];
      if(this.last[n]!==a||this.last[n+1]!==b)dirty=true;
      this.last[n++]=a;this.last[n++]=b;
    }
    return dirty;
  }
}

export class FrontSun{
  constructor(T,atlas){
    this.T=T;this.atlas=atlas;this.updates=0;this.area=new FrontShadowArea();
    this.uniforms={
      hasSun:{value:false},sunVP:{value:new T.Matrix4()},
      staticDepth:{value:null},mobileDepth:{value:null},penumbra:{value:new T.Vector2()}
    };
  }
  depth(size){
    const T=this.T;
    const target=new T.WebGLRenderTarget(size,size,{generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    const depth=target.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
    depth.compareFunction=T.LessEqualCompare;
    depth.magFilter=depth.minFilter=T.LinearFilter;
    return target;
  }
  setup(){
    const T=this.T;
    this.eye=new T.OrthographicCamera(-58,58,58,-58,.5,282);
    this.stillScene=new T.Scene();this.moveScene=new T.Scene();
    const solid=new T.ShaderMaterial({
      colorWrite:false,side:T.DoubleSide,uniforms:{tiles:{value:this.atlas}},
      vertexShader:`
        varying vec2 pattern;
        void main(){
          pattern=uv/2048.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 pattern;
        uniform sampler2D tiles;
        void main(){
          if(pattern.y>.75&&texture2D(tiles,pattern).a<.318)discard;
          gl_FragColor=vec4(1.);
        }`
    });
    this.deck=new SaltDeck(T,solid,114000,true);
    this.stillScene.add(this.deck.mesh);
    this.mobile=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide}));
    this.mobile.matrixAutoUpdate=false;this.mobile.frustumCulled=false;
    this.moveScene.add(this.mobile);
  }
  draw(renderer,cam,map,batches,source,count,settings,active){
    const u=this.uniforms;
    u.hasSun.value=active;
    if(!active)return;
    if(!this.eye)this.setup();
    const size=settings.quality==='ultra'?1536:1024;
    if(this.size!==size){
      this.size=size;this.still?.dispose();this.rolling?.dispose();
      this.still=this.depth(size);this.rolling=this.depth(size*3/4);
      u.staticDepth.value=this.still.depthTexture;u.mobileDepth.value=this.rolling.depthTexture;
      u.penumbra.value.set(1/size,4/(3*size));this.angle=null;
    }
    const x=16*Math.round(cam.x/16),z=16*Math.round(cam.z/16);
    const angle=settings.light==='sunset'||settings.light==='moon'?settings.light:'day';
    if(this.area.changed(map,x,z)||this.angle!==angle){
      this.angle=angle;
      const y=map.height(x,z)+4,eye=this.eye;
      eye.position.fromArray(frontIlluminant(angle).shadow).normalize().multiplyScalar(142);
      eye.position.x+=x;eye.position.y+=y;eye.position.z+=z;
      eye.lookAt(x,y,z);eye.updateMatrixWorld(true);
      u.sunVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
      this.deck.sync(batches.casters(x,z));
      renderer.setRenderTarget(this.still);renderer.clear();renderer.render(this.stillScene,eye);
      this.updates++;
    }
    // Share the dynamic stream with the colour pass. Restore the draw range
    // before rendering translucent effects or markings on the ground.
    const geometry=source.geometry,full=geometry.drawRange.count;
    this.mobile.geometry=geometry;geometry.setDrawRange(0,Math.min(full,count*3));
    renderer.setRenderTarget(this.rolling);renderer.clear();
    renderer.render(this.moveScene,this.eye);geometry.setDrawRange(0,full);
    renderer.setRenderTarget(null);
  }
}

export const frontSunShader=`
  uniform mat4 sunVP;
  uniform highp sampler2DShadow staticDepth,mobileDepth;
  uniform vec2 penumbra;
  uniform bool hasSun;
  float sunlight(vec3 n,float angle){
    if(!hasSun||depth>82.)return 1.;
    float offset=.042+.088*(1.-angle);
    vec3 p=(sunVP*vec4(where+n*offset,1.)).xyz*.5+.5;
    float edge=max(abs(p.x-.5),abs(p.y-.5));
    if(edge>.495)return 1.;
    float bias=.00011+.00031*(1.-angle);
    p.z-=bias;
    float field=texture(staticDepth,p+vec3(penumbra.x*.57,0.,0.));
    field+=texture(staticDepth,p-vec3(penumbra.x*.57,0.,0.));
    field+=texture(staticDepth,p+vec3(0.,penumbra.x*.57,0.));
    field+=texture(staticDepth,p-vec3(0.,penumbra.x*.57,0.));
    p.z-=bias*.55;
    float vehicle=texture(mobileDepth,p);
    return mix(min(.25*field,vehicle),1.,smoothstep(.32,.49,edge));
  }
`;
