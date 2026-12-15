// A single 4×4 atlas, shared by all environments. Three variants for
// each material and one wide stain for elevated floors. No image requests.
const inkCache=new WeakMap();
const stampWidth=96;
export const markKinds=['stone','metal','wood','powder','glass'];
export function imprintCell(type,serial,size){
 if(size>1)return 15;
 const index=Math.max(0,markKinds.indexOf(type));
 return 3*index+(serial%3);
}

export function imprintPixels(width=stampWidth){
 const span=4*width,pixels=new Uint8ClampedArray(4*span*span);
 const {sin,cos,sqrt,abs,max,min,floor,atan2}=Math;
 const unit=x=>max(0,min(1,x)),fade=x=>{x=unit(x);return x*x*(3-2*x);};
 const random=n=>{const a=sin(n*183.773+24.821)*42317.527;return a-floor(a);};
 for(let cell=0;cell<16;cell++){
  const kind=floor(cell/3),phase=cell*17.27+5;
  const x0=width*(cell%4),y0=width*floor(cell/4);
  const spokes=Array.from({length:24},(_,k)=>random(k+phase));
  let state=cell*7147+93;
  const grain=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for(let j=0;j<width;j++)for(let i=0;i<width;i++){
   const x=2*(i+.5)/width-1,y=2*(j+.5)/width-1;
   const r=sqrt(x*x+y*y);
   if(r>=.93)continue;
   const edge=fade((.9-r)*9),a=atan2(y,x),dust=grain(),jitter=grain()-.5;
   const grit=.94*jitter+.56*(grain()-.5)+.12*sin(19*x+phase+2*cos(21*y));
   const flute=sin(7*a+phase)*.038+cos(5*a+phase)*.042+cos(13*a+1.4*phase)*.018;
   const shaded=(y*.77-x*.62)/max(.01,r),k=(a/Math.PI*.5+.5)*23.999;
   const slice=spokes[floor(k)],gap=abs(k-floor(k)-.5);
   let R=0,G=0,B=0,opacity=0;
   if(kind===0){
    // Fractured aggregate. Alternating bright and dark facets shade the lip.
    const d=r+flute+.062*grit+.095*(slice-.5);
    const pit=fade((.31-d)*18),lip=fade((.18-abs(d-.375))*12);
    const fragment=fade((.5+slice*.15-d)*26)*fade((d-.24)*15);
    const fleck=unit((dust-.86)*9)*unit(grit+.41);
    const v=96+33*grit+fragment*(117*slice-44)-lip*shaded*68+fleck*65;
    R=v+12;G=v+5;B=v-2;
    const deep=16+17*dust+49*r*r;
    R+=(deep-R)*pit;G+=(deep-G)*pit;B+=(deep+1-B)*pit;
    opacity=max(fade((.61-d)*6),.77*fleck,fade((.87-r)*2)*.52);
   }else if(kind===1){
    // Brushed edge, irregular paint chips and fine radial scratches.
    const d=r+.59*flute+.023*grit;
    const wall=fade((.106-abs(d-.251))*18),hole=fade((.203-d)*24);
    const line=fade((.024-abs(d-.287))*44);
    const scratch=fade((.06-gap-.02*sin(r*24))*21)*fade((.75*slice-d)*12);
    const light=118-115*shaded+65*line+44*grit;
    const v=(48+28*dust)*(1-wall)+light*wall+104*scratch;
    R=v-5;G=v+5;B=v+14;
    R+=(8-R)*hole;G+=(11-G)*hole;B+=(16-B)*hole;
    opacity=max(fade((.42-d-.10*slice)*13),.87*scratch,.65*fade((.75-r)*2));
   }else if(kind===2){
    // Fibre bundles peel away along a common grain.
    const off=x+.007*sin(14*y+phase)+(.05*spokes[4]-.022)*y;
    const strip=abs(sin(76*off+phase+1.52*sin(15*off+phase))+.26*sin(133*off));
    const f=spokes[floor((off+1.1)*10)%24];
    const d=sqrt(off*off*1.55+y*y*(.35+f*.73))+.55*flute+.034*grit;
    const torn=fade((.32-abs(off))*7)*fade((.37+strip*.29+f*.24-abs(y))*17);
    const fibre=unit(torn*(1.4-strip*.72)+.27*grit);
    const core=fade((.23-d-.059*strip)*15);
    const v=46*strip+40*grit+28*fibre*shaded+f*31;
    R=135+v;G=86+.93*v;B=42+.71*v;
    R+=(28-R)*core;G+=(14-G)*core;B+=(9-B)*core;
    opacity=max(fade((.48-d)*8),fibre,.37*fade((.78-r)*5));
   }else if(kind===3){
    const d=r+.42*flute+.047*grit;
    const core=fade((.55-d)*3.8),rim=fade((.22-abs(d-.47))*6);
    const v=165-60*core+47*rim+22*grit-62*shaded*fade((.38-abs(d-.31))*4);
    R=v;G=v+19;B=v+34;
    opacity=max(fade((.8-d)*3.7),unit((dust-.91)*11));
   }else if(kind===4){
    const d=r+.48*flute+.044*grit;
    const path=fade((.071-gap+.031*sin(35*r+phase))*22)*fade((.37+.51*slice-r)*7);
    const core=fade((.215-d)*19),chips=fade((.145-abs(d-.24))*13);
    const v=183*(1-core)+38*grit+44*path+32*shaded*chips;
    R=v;G=v+25;B=v+42;
    opacity=max(core,.82*chips,.88*path);
   }else{
    const d=r+flute+.12*grit;
    const spoke=fade((.11-gap)*13)*slice;
    R=28+dust*14;G=22+grit*8;B=20+grit*7;
    opacity=max(.86*fade((.79-d)*1.94),spoke*.5);
   }
   const p=((y0+j)*span+x0+i)*4;
   pixels[p]=R;pixels[p+1]=G;pixels[p+2]=B;pixels[p+3]=255*unit(opacity)*edge;
  }
 }
 return new Uint8Array(pixels.buffer);
}

export function imprintTexture(T){
 let atlas=inkCache.get(T);
 if(atlas)return atlas;
 atlas=new T.DataTexture(imprintPixels(),4*stampWidth,4*stampWidth,T.RGBAFormat,T.UnsignedByteType);
 atlas.name='BREACH · surface imprints';
 atlas.generateMipmaps=true;atlas.colorSpace=T.SRGBColorSpace;
 atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter;
 atlas.needsUpdate=true;inkCache.set(T,atlas);
 return atlas;
}
