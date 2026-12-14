// Studio and match use the same fabric uniforms. Presets switch without
// recreating a hand, compiling a program or resetting an animation.
export const gloveStyles=[
 {id:'charcoal',name:'차콜',carbon:0x1f2830,panel:0x46555e,ink:0xe7ac53},
 {id:'polar',name:'폴라',carbon:0x123347,panel:0xd2e4ea,ink:0x1bdbe3},
 {id:'ember',name:'엠버',carbon:0x2b1d25,panel:0xb73428,ink:0xffbf61},
 {id:'iris',name:'아이리스',carbon:0x241b45,panel:0x6b4abc,ink:0x85ffe0},
 {id:'grove',name:'그로브',carbon:0x1a332f,panel:0x5a8163,ink:0xf1db84}
];
export function createTextiles(T){
 const uniforms={dyeKind:{value:0},dyeBase:{value:new T.Color()},dyePanel:{value:new T.Color()},dyeInk:{value:new T.Color()}};
 let current;
 function choose(id,save=true){
  const i=gloveStyles.findIndex(item=>item.id===id);
  if(i<0)return false;
  const item=gloveStyles[i];
  uniforms.dyeKind.value=i;uniforms.dyeBase.value.setHex(item.carbon);
  uniforms.dyePanel.value.setHex(item.panel);uniforms.dyeInk.value.setHex(item.ink);
  current=item;
  if(save)try{localStorage.setItem('breach-textile',id);}catch{}
  return true;
 }
 let key;
 try{key=localStorage.getItem('breach-textile');}catch{}
 if(!choose(key,false))choose('charcoal',false);
 function bind(shader,cuff=false){
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader='uniform vec3 dyeBase,dyePanel,dyeInk;uniform float dyeKind;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float stitchMask=0.;
    if(dyeKind>.5){
     vec3 src=diffuseColor.rgb;
     float luminance=dot(src,vec3(.2126,.7152,.0722));
     float hard=smoothstep(.018,.064,luminance);
     float logo=smoothstep(.045,.21,src.r-src.b);
     float bind=smoothstep(.087,.326,luminance);
     vec2 f=${cuff?'vec2(atan(texPos.x,texPos.z+.00001)*.051,texPos.y*.425)':'vec2(texPos.x-.83*texPos.z,texPos.y+texPos.x*.22)'};
     float nearView=1.-smoothstep(.00063,.0024,length(fwidth(f)));
     vec2 p=f*vec2(26.,24.);
     float printMask=0.;
     if(dyeKind<1.5){
      // Snow weave, offset chevrons and a thin teal racing seam.
      float seam=fract(p.y*.61+abs(fract(p.x*.37)-.5)*.7);
      printMask=.16*step(.68,seam);
      stitchMask=.87*step(.932,seam);
     }else if(dyeKind<2.5){
      float stripe=fract((p.x+p.y*.58)*.48);
      printMask=.35*step(.55,stripe);
      stitchMask=.91*(step(.794,stripe)-step(.879,stripe));
     }else if(dyeKind<3.5){
      float curl=sin(p.x*2.47+.577*sin(p.y*2.89))+.8*sin(p.y*2.1)+.42*cos(p.x*3.3-p.y*2.781);
      printMask=.29+.235*sin(curl*2.9);
      stitchMask=.76*(1.-smoothstep(.031,.142,abs(curl-.61)));
     }else{
      vec2 cell=floor(vec2(p.x+p.y*.35,p.y)*4.51);
      float fleck=fract(sin(dot(cell,vec2(64.287,32.485)))*4314.);
      printMask=.39*step(.52,fleck)+.3*step(.79,fleck);
      stitchMask=.66*step(.944,fleck);
     }
     vec3 shell=mix(dyeBase,dyePanel,hard*(1.-printMask*nearView));
     shell*=clamp(.47+13.*luminance,.59,1.22);
     stitchMask=clamp(stitchMask*hard*nearView+logo,0.,1.);
     diffuseColor.rgb=mix(mix(shell,mix(dyePanel,vec3(.86),.31),bind),dyeInk,stitchMask);
    }
   `)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=dyeInk*(.21*stitchMask);
    #include <opaque_fragment>
   `);
 }
 return {choose,bind,get style(){return current.id;},get name(){return current.name;}};
}
