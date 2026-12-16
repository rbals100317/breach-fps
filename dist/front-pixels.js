// Optional scanline accelerator. No download, worker or generated binary:
// two WebAssembly functions with a fixed, private memory. Its
// inputs are clipped screen-space edges and perspective gradients. All
// doubles, comparisons, packed channels and depth writes mirror SaltRaster.
// The JavaScript path stays available on pages where Wasm is disabled.
const saltSpanParams=[
  'width y lastY tex tw texels color intensity rbBias gBias flags',
  'x0 y0 x1 y1 ab bc ac ia az dz au av tx ty zu zv'
];
const saltSpanLocals=[
  'start end k last sample rb green value index ptr topLeft topRight rowA rowB fx fy',
  'py v long short dx iz tu tv inv X Y'
];

// The same two-lane weights and final truncation as saltBlendTexels.
// Generate the three inlined mixes once, while building the scan module.
function saltPackedMix(a,b,f,out){
  const channel=mask=>`
    local.get ${a} i32.const ${mask} i32.and i32.const 256 local.get ${f} i32.sub i32.mul
    local.get ${b} i32.const ${mask} i32.and local.get ${f} i32.mul i32.add
    i32.const 8 i32.shr_u i32.const ${mask} i32.and`;
  return channel('0xff00ff')+channel('0xff00')+' i32.or local.set '+out;
}
// Flat WAT instruction stream, with named locals, for the scan converter.
// The only address constants are resolved from the layout of its buffer.
const saltSpanSource=`
loop
  local.get y f64.convert_i32_s f64.const 0.5 f64.add local.tee py
  local.get y0 f64.sub local.set v
  local.get x0 local.get v local.get ac f64.mul f64.add local.set long
  local.get py local.get y1 f64.lt
  if
    local.get x0 local.get v local.get ab f64.mul f64.add local.set short
  else
    local.get x1 local.get py local.get y1 f64.sub local.get bc f64.mul f64.add local.set short
  end
  local.get long local.get short f64.min f64.const 0.50001 f64.sub f64.ceil
  f64.const 0 f64.max i32.trunc_sat_f64_s local.set start
  local.get long local.get short f64.max f64.const 0.49999 f64.sub f64.floor
  local.get width i32.const 1 i32.sub f64.convert_i32_s f64.min
  i32.trunc_sat_f64_s local.set end
  local.get start local.get end i32.le_s
  if
    local.get start f64.convert_i32_s f64.const 0.5 f64.add local.get long f64.sub local.set dx
    local.get ia local.get az local.get v f64.mul f64.add local.get dx local.get dz f64.mul f64.add local.set iz
    local.get y local.get width i32.mul local.get start i32.add i32.const 2 i32.shl local.set k
    local.get y local.get width i32.mul local.get end i32.add i32.const 2 i32.shl local.set last
    local.get tex
    if
      local.get au local.get zu local.get v f64.mul f64.add local.get dx local.get tx f64.mul f64.add local.set tu
      local.get av local.get zv local.get v f64.mul f64.add local.get dx local.get ty f64.mul f64.add local.set tv
      loop
        block
          local.get iz local.get k f32.load depth f64.promote_f32 f64.le br_if 0
          f64.const 1 local.get iz f64.div local.set inv
          local.get tv local.get inv f64.mul local.tee Y i32.trunc_sat_f64_s local.get tw i32.mul
          local.get tu local.get inv f64.mul local.tee X i32.trunc_sat_f64_s i32.add local.set index
          local.get index local.get texels i32.lt_u
          if
            local.get tex local.get index i32.const 2 i32.shl i32.add local.tee ptr i32.load 0 local.set sample
            local.get flags i32.const 2 i32.and
            if
              local.get iz f64.const 0.032 f64.gt
              local.get X f64.const 0 f64.ge i32.and local.get Y f64.const 0 f64.ge i32.and
              local.get X local.get tw i32.const 1 i32.sub f64.convert_i32_s f64.lt i32.and
              local.get index local.get tw i32.add i32.const 1 i32.add local.get texels i32.lt_u i32.and
              if
                local.get X f64.const 256 f64.mul i32.trunc_sat_f64_s i32.const 255 i32.and local.set fx
                local.get Y f64.const 256 f64.mul i32.trunc_sat_f64_s i32.const 255 i32.and local.set fy
                local.get ptr i32.load 4 local.set topRight
                ${saltPackedMix('sample','topRight','fx','rowA')}
                local.get ptr local.get tw i32.const 2 i32.shl i32.add local.tee ptr i32.load 0 local.set topLeft
                local.get ptr i32.load 4 local.set topRight
                ${saltPackedMix('topLeft','topRight','fx','rowB')}
                ${saltPackedMix('rowA','rowB','fy','sample')}
              end
            end
          else
            i32.const 0 local.set sample
          end
          local.get flags i32.const 1 i32.and
          if
            local.get sample i32.const 24 i32.shr_u i32.const 113 i32.lt_u br_if 1
          end
          local.get sample i32.const 0xff00ff i32.and local.get intensity i32.mul local.get rbBias i32.add
          i32.const 8 i32.shr_u i32.const 0xff00ff i32.and local.set rb
          local.get sample i32.const 8 i32.shr_u i32.const 255 i32.and local.get intensity i32.mul
          local.get gBias i32.add i32.const 0xff00 i32.and local.set green
          local.get rb local.get green i32.or local.set value
          local.get flags i32.const 2 i32.and
          if
            local.get iz f64.const 0.032 f64.gt
            local.get value i32.const 255 i32.and i32.const 32 i32.sub i32.const 192 i32.lt_u i32.and
            local.get green i32.const 8192 i32.sub i32.const 49152 i32.lt_u i32.and
            local.get rb i32.const 16 i32.shr_u i32.const 32 i32.sub i32.const 192 i32.lt_u i32.and
            if
              local.get X f64.const 23 f64.mul i32.trunc_sat_f64_s i32.const 255 i32.and
              local.get Y f64.const 23 f64.mul i32.trunc_sat_f64_s i32.const 255 i32.and i32.const 8 i32.shl
              i32.or i32.load8_s grain i32.const 65793 i32.mul local.get value i32.add local.set value
            end
          end
          local.get k local.get iz f32.demote_f64 f32.store depth
          local.get k local.get value i32.const -16777216 i32.or i32.store 0
        end
        local.get iz local.get dz f64.add local.set iz
        local.get tu local.get tx f64.add local.set tu
        local.get tv local.get ty f64.add local.set tv
        local.get k i32.const 4 i32.add local.tee k local.get last i32.le_u br_if 0
      end
    else
      loop
        local.get iz local.get k f32.load depth f64.promote_f32 f64.gt
        if
          local.get k local.get iz f32.demote_f64 f32.store depth
          local.get k local.get color i32.store 0
        end
        local.get iz local.get dz f64.add local.set iz
        local.get k i32.const 4 i32.add local.tee k local.get last i32.le_u br_if 0
      end
    end
  end
  local.get y i32.const 1 i32.add local.tee y local.get lastY i32.le_s br_if 0
end
end`;

// Project a contiguous run in the same memory. Rare near-plane crossings
// return a triangle index so the common JS clipper can finish just that
// polygon, preserving submission order. The rasteriser then resumes.
const saltRunParams=[
  'first end flags w h land tw landSize atlas aw atlasSize fogR fogG fogB',
  'cx cy cz sy cyaw sp cp sx slope near f tu tv'
];
const saltRunLocals=[
  'k mask clip tex stride texels ptr vp ground material inside intensity rbBias gBias color red green blue scanFlags top bottom',
  'dx dy dz forward X Y Z ax ay az au av bx by bz bu bv cx1 cy1 cz1 cu cv tmp ia ib ic x0 y0 x1 y1 x2 y2 u v r t area du dv depthStep aStep ab ac bc U V tx ty zu zv haze range'
];

function saltRunSource(){
  const vert=(a,i)=>{
    const [x,y,z,u,v]=a==='c'?['cx1','cy1','cz1','cu','cv']:[a+'x',a+'y',a+'z',a+'u',a+'v'];
    return `
    local.get ptr f32.load ${i*12} f64.promote_f32 local.tee X local.get cx f64.sub local.set dx
    local.get ptr f32.load ${i*12+4} f64.promote_f32 local.get cy f64.sub local.set dy
    local.get ptr f32.load ${i*12+8} f64.promote_f32 local.tee Z local.get cz f64.sub local.set dz
    local.get dx local.get cyaw f64.mul local.get dz local.get sy f64.mul f64.add local.set forward
    local.get dz local.get cyaw f64.mul local.get dx local.get sy f64.mul f64.sub local.set ${x}
    local.get dy local.get cp f64.mul local.get forward local.get sp f64.mul f64.sub local.set ${y}
    local.get forward local.get cp f64.mul local.get dy local.get sp f64.mul f64.add local.set ${z}
    local.get inside i32.eqz
    if
      local.get mask
      local.get ${z} local.get near f64.lt local.tee clip
      local.get ${x} local.get ${z} f64.neg local.get sx f64.mul f64.lt i32.const 1 i32.shl i32.or
      local.get ${x} local.get ${z} local.get sx f64.mul f64.gt i32.const 2 i32.shl i32.or
      local.get ${y} local.get ${z} f64.neg local.get slope f64.mul f64.lt i32.const 3 i32.shl i32.or
      local.get ${y} local.get ${z} local.get slope f64.mul f64.gt i32.const 4 i32.shl i32.or
      i32.and local.set mask
    end
    local.get ground
    if
      local.get X f64.const 800 f64.add local.get tu f64.mul local.set ${u}
      local.get Z f64.const 600 f64.add local.get tv f64.mul local.set ${v}
    else
      local.get tex
      if
        local.get vp i32.load16_u ${i*4} f64.convert_i32_s local.set ${u}
        local.get vp i32.load16_u ${i*4+2} f64.convert_i32_s local.set ${v}
      end
    end`;
  };
  const swap=(a,b)=>{
    const name=(p,c)=>p+c+(p==='c'&&'xyz'.includes(c)?'1':'');
    return `
      local.get ${name(a,'y')} local.get ${name(b,'z')} f64.mul
      local.get ${name(b,'y')} local.get ${name(a,'z')} f64.mul f64.lt
      if
       ${[...'xyzuv'].map(c=>'local.get '+name(a,c)+' local.set tmp local.get '+name(b,c)+' local.set '+name(a,c)+' local.get tmp local.set '+name(b,c)).join('\n')}
      end`;
  };
  const projected=(p,j)=>`
    f64.const 1 local.get ${p==='c'?'cz1':p+'z'} f64.div local.set i${p}
    local.get ${p==='c'?'cx1':p+'x'} local.get f f64.mul local.get i${p} f64.mul
    local.get w f64.convert_i32_s f64.const 0.5 f64.mul f64.add local.set x${j}
    local.get h f64.convert_i32_s f64.const 0.5 f64.mul
    local.get ${p==='c'?'cy1':p+'y'} local.get f f64.mul local.get i${p} f64.mul f64.sub local.set y${j}`;
  const channel=(i,c,target)=>`
    local.get k i32.const 3 i32.mul i32.load8_u rgb${i} i32.load8_u grade${i} local.set ${c}
    local.get ${c} f64.convert_i32_s
    local.get ${target} local.get ${c} i32.sub f64.convert_i32_s local.get haze f64.mul f64.add
    i32.trunc_sat_f64_s i32.const ${8*i} i32.shl local.get color i32.or local.set color`;
  const gradients=(axis,u,v,tx,zu)=>`
    local.get a${axis} local.get ia f64.mul local.set ${u}
    local.get c${axis} local.get ic f64.mul local.get ${u} f64.sub local.set ${v}
    local.get b${axis} local.get ib f64.mul local.get ${u} f64.sub local.get du f64.mul
    local.get ${v} local.get dv f64.mul f64.add local.set ${tx}
    local.get ${v} local.get t f64.div local.set ${zu}`;
  return `
  local.get flags i32.const 1 i32.and local.set ground
  local.get flags i32.const 2 i32.and local.set material
  local.get flags i32.const 4 i32.and local.set inside
  local.get first local.set k
  loop
   block
    local.get k i32.const 36 i32.mul i32.const xyz i32.add local.set ptr
    local.get k i32.const 12 i32.mul i32.const uv i32.add local.set vp
    i32.const 0 local.set tex
    local.get ground
    if
      local.get land local.set tex local.get tw local.set stride local.get landSize local.set texels
    else
      local.get material
      if
        local.get vp i32.load16_u 0
        if
          local.get atlas local.set tex local.get aw local.set stride local.get atlasSize local.set texels
        end
      end
    end
    i32.const 31 local.set mask
    ${vert('a',0)}
    ${vert('b',1)}
    ${vert('c',2)}
    local.get inside i32.eqz
    if
      local.get mask br_if 1
      local.get az local.get near f64.lt local.get bz local.get near f64.lt i32.or local.get clip i32.or
      if local.get k return end
    end
    ${swap('a','b')}
    ${swap('b','c')}
    ${swap('a','b')}
    ${projected('a',0)}
    ${projected('c',2)}
    local.get y0 f64.const 0.5 f64.sub f64.ceil f64.const 0 f64.max i32.trunc_sat_f64_s local.set top
    local.get y2 f64.const 0.5 f64.sub f64.floor local.get h i32.const 1 i32.sub f64.convert_i32_s f64.min i32.trunc_sat_f64_s local.set bottom
    local.get bottom local.get top i32.lt_s br_if 0
    ${projected('b',1)}
    local.get x0 local.get x1 f64.min local.get x2 f64.min f64.const 0.5 f64.add f64.floor
    local.get x0 local.get x1 f64.max local.get x2 f64.max f64.const 0.5 f64.add f64.floor f64.eq br_if 0
    local.get x1 local.get x0 f64.sub local.set u
    local.get y1 local.get y0 f64.sub local.set v
    local.get x2 local.get x0 f64.sub local.set r
    local.get y2 local.get y0 f64.sub local.set t
    local.get u local.get t f64.mul local.get r local.get v f64.mul f64.sub local.tee area f64.abs
    f64.const 0.00001 f64.const 0.42 local.get ground select f64.lt br_if 0
    local.get t local.get area f64.div local.set du
    local.get v f64.neg local.get area f64.div local.set dv
    local.get ib local.get ia f64.sub local.get du f64.mul
    local.get ic local.get ia f64.sub local.get dv f64.mul f64.add local.set depthStep
    local.get u local.get v f64.div f64.const 0 local.get v f64.const 0 f64.ne select local.set ab
    local.get r local.get t f64.div local.set ac
    local.get x2 local.get x1 f64.sub local.get y2 local.get y1 f64.sub f64.div
    f64.const 0 local.get y1 local.get y2 f64.ne select local.set bc
    local.get ic local.get ia f64.sub local.get t f64.div local.set aStep
    i32.const 0 local.set scanFlags
    local.get tex
    if
      ${gradients('u','U','tmp','tx','zu')}
      ${gradients('v','V','tmp','ty','zv')}
      local.get ground
      if
        local.get az local.get bz f64.min local.get cz1 f64.min f64.const 31 f64.lt
        i32.const 1 i32.shl local.set scanFlags
      else
        local.get av f64.const 1536 f64.ge local.set scanFlags
      end
    end
    local.get az local.get bz f64.add local.get cz1 f64.add f64.const 2268 f64.div local.set range
    f64.const 1 local.get range f64.neg local.get range f64.mul call 0 f64.sub local.set haze
    i32.const -16777216 local.set color
    local.get tex
    if
      local.get k i32.const 3 i32.mul i32.load8_u rgb0 f64.convert_i32_s
      f64.const 1 local.get haze f64.sub f64.mul f64.const 255 f64.div f64.const 256 f64.mul
      f64.const 0.5 f64.add f64.const 255 f64.min i32.trunc_sat_f64_s local.set intensity
      local.get fogB f64.convert_i32_s f64.const 256 f64.mul local.get haze f64.mul i32.trunc_sat_f64_s i32.const 16 i32.shl
      local.get fogR f64.convert_i32_s f64.const 256 f64.mul local.get haze f64.mul i32.trunc_sat_f64_s i32.add local.set rbBias
      local.get fogG f64.convert_i32_s f64.const 256 f64.mul local.get haze f64.mul i32.trunc_sat_f64_s local.set gBias
    else
      ${channel(0,'red','fogR')}
      ${channel(1,'green','fogG')}
      ${channel(2,'blue','fogB')}
    end
    local.get w local.get top local.get bottom local.get tex local.get stride local.get texels
    local.get color local.get intensity local.get rbBias local.get gBias local.get scanFlags
    local.get x0 local.get y0 local.get x1 local.get y1 local.get ab local.get bc local.get ac
    local.get ia local.get aStep local.get depthStep local.get U local.get V
    local.get tx local.get ty local.get zu local.get zv call 1
   end
   local.get k i32.const 1 i32.add local.tee k local.get end i32.lt_u br_if 0
  end
  local.get end
  end`;
}

// The emitter handles only the above fixed program. It never accepts
// external input. Offsets are byte offsets and memory cannot grow.
const spanCapacity=768*1024,runCapacity=32768;
const spanStart=8*spanCapacity+65536;
const runUV=spanStart+runCapacity*36,runRGB=runUV+runCapacity*12;
const toneStart=runRGB+runCapacity*3;
const spanOffsets={grade0:toneStart,grade1:toneStart+256,grade2:toneStart+512,depth:4*spanCapacity,grain:8*spanCapacity,xyz:spanStart,uv:runUV,rgb0:runRGB,rgb1:runRGB+1,rgb2:runRGB+2};
function saltCompileScan(pages){
  const operations={
    return:15,call:16,select:27,'i32.eqz':69,'i32.lt_s':72,
    'i32.load16_u':47,'i32.load8_u':45,'f64.neg':154,'f64.abs':153,
    'f64.eq':97,'f64.ne':98,'f64.ge':102,
    block:2,loop:3,if:4,else:5,end:11,br_if:13,
    'local.get':32,'local.set':33,'local.tee':34,
    'i32.load':40,'f32.load':42,'i32.load8_s':44,'i32.store':54,'f32.store':56,
    'i32.const':65,'f64.const':68,'i32.lt_u':73,'i32.le_s':76,'i32.le_u':77,
    'f64.lt':99,'f64.gt':100,'f64.le':101,'i32.add':106,'i32.sub':107,'i32.mul':108,
    'i32.and':113,'i32.or':114,'i32.shl':116,'i32.shr_u':118,
    'f64.ceil':155,'f64.floor':156,'f64.add':160,'f64.sub':161,'f64.mul':162,
    'f64.div':163,'f64.min':164,'f64.max':165,'f32.demote_f64':182,
    'f64.convert_i32_s':183,'f64.promote_f32':187,'i32.trunc_sat_f64_s':252
  };
  const unsigned=n=>n<128?[n]:[128|n&127,...unsigned(n>>>7)];
  const signed=n=>n>=-64&&n<=63?[n&127]:[128|n&127,...signed(n>>7)];
  const section=(id,b)=>[id,...unsigned(b.length),...b];
  const split=s=>s.split(' ');
  function emit(params,locals,source){
    const [p,d,i,f]=[...params,...locals].map(split);
    const names=[...p,...d,...i,...f];
    const types=[...p.map(()=>127),...d.map(()=>124)];
    const body=[2,i.length,127,f.length,124];
    const words=source.trim().split(/\s+/),bytes=new Uint8Array(8),view=new DataView(bytes.buffer);
    for(let j=0;j<words.length;j++){
      const op=operations[words[j]];
      if(op===undefined)throw new Error('Unknown raster instruction '+words[j]);
      body.push(op);
      if(op<=4)body.push(64);
      else if(op===13||op===16)body.push(Number(words[++j]));
      else if(op>=32&&op<=34)body.push(names.indexOf(words[++j]));
      else if(op>=40&&op<=56){
        const arg=words[++j];
        body.push(op===44||op===45?0:op===47?1:2,...unsigned(spanOffsets[arg]??Number(arg)));
      }
      else if(op===65){
        const arg=words[++j];body.push(...signed(spanOffsets[arg]??Number(arg)));
      }
      else if(op===68){view.setFloat64(0,Number(words[++j]),true);body.push(...bytes);}
      else if(op===252)body.push(2);
    }
    return {signature:[96,types.length,...types],code:[...unsigned(body.length),...body]};
  }
  const a=emit(saltSpanParams,saltSpanLocals,saltSpanSource);
  const b=emit(saltRunParams,saltRunLocals,saltRunSource());
  return new WebAssembly.Module(Uint8Array.from([
    0,97,115,109,1,0,0,0,
    ...section(1,[3,96,1,124,1,124,...a.signature,0,...b.signature,1,127]),
    ...section(2,[1,1,109,3,101,120,112,0,0]),
    ...section(3,[2,1,2]),
    ...section(5,[1,1,...unsigned(pages),...unsigned(pages)]),
    ...section(7,[3,4,115,99,97,110,0,1,3,109,101,109,2,0,3,114,117,110,0,2]),
    ...section(10,[2,...a.code,...b.code])
  ]));
}

export function saltScanBuffer(raster){
  if(!raster.tex||!raster.atlas||typeof WebAssembly==='undefined')return null;
  try{
    const terrain=toneStart+768,facades=terrain+raster.tex.byteLength;
    const pages=Math.ceil((facades+raster.atlas.byteLength)/65536);
    const {mem,scan,run}=new WebAssembly.Instance(saltCompileScan(pages),{m:{exp:Math.exp}}).exports;
    const buffer=mem.buffer;
    const transfer=(v,at)=>{
      const out=new v.constructor(buffer,at,v.length);out.set(v);return out;
    };
    // The shadow system edits this same ground view on a fracture.
    raster.curve=transfer(raster.curve,toneStart);
    raster.tex=transfer(raster.tex,terrain);
    raster.atlas=transfer(raster.atlas,facades);
    raster.grain=transfer(raster.grain,spanOffsets.grain);
    return {scan,run,buffer,capacity:spanCapacity,depth:spanOffsets.depth,
      xyz:new Float32Array(buffer,spanStart,runCapacity*9),rgb:new Uint8Array(buffer,runRGB,runCapacity*3),uv:new Uint16Array(buffer,runUV,runCapacity*6)};
  }catch{
    // CSP and WebViews can reject Wasm. Use the ordinary JS path.
    return null;
  }
}
