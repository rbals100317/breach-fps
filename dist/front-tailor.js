import {CAST_COLORS} from './regalia.js';

// The three patterns are cut in joint space. Only the close-up rig and
// dressing room use these surfaces. No extra scene nodes or draw calls.
const tailorCoal=0x17222c,tailorSeam=0x45535b,tailorBuckles=0x95a2a3;
const stitchPath=(panel,path,d,color)=>{
  for(let i=1;i<path.length;i++)panel.link(path[i-1],path[i],d,d,color);
};
function stormMantle(body,hood,ally,v){
  const {accent,pack,trim,band,vest}=CAST_COLORS[+!ally];
  const {sin,cos,abs,PI}=Math,open=v===0;
  // A rippled cowl with alternating heavy and fine pleats. The hem
  // drapes over the arms on the sides but lifts clear of the chest.
  function cape(u,t){
    const a=2*PI*u,s=sin(a),c=cos(a),back=Math.max(0,-c),front=Math.max(0,c);
    const pleat=sin(14*a+.9*cos(5*a)+1.4*t)+.64*sin(9*a-.84*t);
    const tuck=.011*t*pleat+.005*sin(4*a+11*t);
    const edge=(open?.068:.084)+back*(open?.071:.18)+s*s*(open?-.016:.009);
    const width=.13+(.19+.029*s*s)*Math.sin(1.48*t)+tuck;
    const depth=.147+(.085+.135*back)*Math.sin(1.47*t)+tuck;
    const y=.57-.026*front-t*(edge+.036*front)-.029*t*t+.007*pleat*t+.007*sin(3*a+9*t);
    const square=q=>Math.sign(q)*Math.abs(q)**.735;
    return [square(s)*width,y,-.038-square(c)*depth,.91+.19*pleat+.14*cos(t*13+2*c)];
  }
  body.drape(56,9,cape,ally?(open?0x4c6972:0x476777):(open?0xab8254:0x86614a));
  const edge=(u,t)=>{
    const [x,y,z,shade]=cape(u,.92+t*.08);
    return [x*1.013,y+.0015,z*1.014,.86*shade+.09];
  };
  body.drape(56,1,edge,open?vest:accent);
  body.drape(56,1,(u,t)=>{
    const [x,y,z]=cape(1-u,1);return [x*(1-.05*t),y-.006*t,z*(1-.052*t),.65];
  },trim);
  // Narrow piping follows the cloth itself around the neck and shoulders.
  for(const s of [-1,1]){
    for(let i=0;i<2;i++){
      body.drape(2,12,(u,t)=>{
        const a=s*(.143+.044*t+.021*Math.sin(t*3)+.011*i);
        const [x,y,z,shade]=cape(a+u*(i?.003:.008),t);
        return [x*1.013,y+.002,z*1.017,shade];
      },i?trim:vest);
    }
    for(let i=0;i<11;i++){
      const a=s*(.019+.013*i);
      body.drape(1,1,(u,t)=>{
        const [x,y,z]=cape(a+.005*u,.867+.017*t);
        return [x*1.012,y+.004,z*1.016];
      },trim);
    }
  }
  // Following the pleats keeps the two-tone service stripe sewn on the back.
  for(const s of [-1,1]){
    const x0=s===1?.5:.355;
    for(const j of [0,1])body.drape(12,2,(u,t)=>{
      const [x,y,z,shade]=cape(x0+u*.145,.668+j*.106+t*(j?.028:.079)-.192*(s===1?u:1-u));
      return [x*1.017,y+.003,z*1.021,shade];
    },j?trim:band);
  }
  // A soft hood with a deliberately uneven front edge and a folded liner.
  if(!open){
    function crown(u,t){
      const a=.43+u*(2*PI-.86),s=sin(a),c=cos(a),crown=sin(Math.min(1,t*2.35)*PI/2);
      const rib=sin(11*a+2.7*t)+.51*cos(6*a-2*t);
      const w=.052+.079*crown+.011*t+.009*rib*t;
      const d=.076+.064*crown+.014*t+.005*rim(a,t);
      const y=.302-.48*(t*t*.52+.28*t)+.058*t*c+.007*rib*t;
      return [s*w,y,.001-.008*t-c*d,.91+.11*rib-.08*t];
    }
    function rim(a,t){return sin(13*a+4*t)+.4*sin(11*t);}
    hood.drape(39,10,crown,pack);
    for(const k of [-1,1]){
      hood.drape(2,12,(u,t)=>{
        const [x,y,z]=crown(k<0?1-.017+.017*u:.017*u,t);
        return [x*1.013,y+.002,z*1.035,.85+.15*u];
      },trim);
      const path=[[.067*k,.165,-.147],[.074*k,.116,-.151],[.086*k,.068,-.157],[.09*k,.007,-.151],[.086*k,-.05,-.147]];
      stitchPath(hood,path,.006,accent);
      hood.box(k*.089,.057,-.159,.022,.024,.011,tailorCoal,[.07,-.15*k,0]);
      hood.box(k*.09,.056,-.166,.013,.005,.006,band);
    }
    // Raised brim, sweeping down either side of the eye line.
    hood.drape(24,5,(u,t)=>{
      const x=2*u-1;
      return [x*(.085+.018*t),.256-.085*t-.017*x*x-.01*t*x*x,
        -.1-.069*t+.035*x*x-.017*sin(t*PI)+.002*sin(x*22),1.01-.18*t+.12*cos(x*14+t)];
    },pack);
    hood.drape(24,1,(u,t)=>{
      const x=2*u-1;
      return [.103*x,.171-.027*x*x-.009*t,-.17+.035*x*x+.002*sin(x*22)+.007*t,1-.42*t];
    },vest);
  }
  for(const k of [-1,1]){
    body.link([k*.137,.5,-.229],[k*.051,.454,-.266],.018,.021,vest);
    body.link([k*.116,.49,-.246],[k*.056,.457,-.274],.006,.006,trim);
    body.box(k*.036,.448,-.267,.054,.037,.019,tailorCoal,[-.3,0,k*.31]);
    body.box(k*.036,.45,-.278,.035,.01,.006,band,[-.3,0,k*.31]);
  }
}
function newCoronet(h,ally,v){
  const {accent,trim,band,pack,vest,edge}=CAST_COLORS[+!ally];
  const dark=tailorCoal;
  if(v===2){
    // Widen the brow into a continuous segmented overhang over the glass.
    const curve=(u,t)=>{
      const x=2*u-1,taper=Math.abs(x)**3,top=.215+.012*Math.cos(x*3);
      return [x*(.129+.009*t),top-(.056-.018*taper)*t-.007*taper,
        -.151-.035*t+.071*taper+.007*x*x,.82+.18*Math.cos(4*x)-.16*t];
    };
    h.drape(24,4,curve,vest);
    h.drape(24,1,(u,t)=>{
      const [x,y,z]=curve(u,1);
      return [x,y-.006*t,z+.032*t,1-.49*t];
    },accent);
    h.contour([[.245,0,.013,.222,.265,.91],[.27,0,.019,.212,.244],
      [.298,0,.023,.174,.198,1.1],[.313,0,.023,.11,.129,.95],[.317,0,.019,.037,.071,.86]],pack,20,.75);
    for(const s of [-1,1]){
      // Raised spine and cheek plates differentiate the two helmets.
      stitchPath(h,[[s*.048,.262,-.104],[s*.036,.307,-.049],[s*.042,.316,.025],[s*.052,.30,.095],[s*.063,.256,.132]],.012,trim);
      h.shell(.094*s,.065,-.113,.047,.085,.043,.012,pack,[.17,-s*.59,-s*.28]);
      for(let j=0;j<3;j++)h.box(s*(.087+j*.006),.051+.013*j,-.141+.004*j,.025,.006,.007,j===0?band:dark,[0,-s*.49,-s*.2]);
      h.link([s*.014,.193,-.184],[s*(ally?.068:.044),ally?.207:.179,ally?-.171:-.182],.009,.008,band);
      if(!ally)h.link([s*.067,.209,-.164],[s*.028,.19,-.18],.008,.009,edge);
      h.box(s*.103,.217,-.113,.034,.049,.043,dark,[0,-s*.6,-s*.15]);
      for(let j=0;j<3;j++)h.box(s*.113,.2+.013*j,-.132,.028,.005,.009,accent,[0,-s*.7,-s*.12]);
    }
  }else if(v===0){
    // A second pair of folded wraparound goggles sitting above the peak.
    for(const s of [-1,1]){
      const angle=[-.31,-s*.34,s*.04];
      h.shell(.055*s,.218,-.122,.096,.06,.034,.014,dark,angle);
      h.shell(.056*s,.223,-.141,.083,.045,.009,.011,pack,angle);
      h.link([s*.02,.226,-.159],[s*.083,.232,-.14],.01,.006,accent);
      h.link([s*.028,.232,-.156],[s*.049,.235,-.151],.005,.004,edge);
      stitchPath(h,[[s*.094,.213,-.114],[s*.125,.221,-.055],[s*.128,.216,.041],[s*.095,.207,.105],[s*.033,.209,.144],[0,.209,.145]],.022,vest);
      h.box(s*.128,.215,-.043,.017,.041,.035,trim,[0,-.17*s,0]);
      h.box(s*.138,.215,-.041,.006,.019,.025,vest);
    }
    h.box(0,.224,-.149,.035,.025,.023,dark);
    h.box(0,.225,-.163,.015,.008,.006,band);
  }
  if(v!==1){
    for(const s of [-1,1]){
      const x=.14*s;
      h.sweep([x,.111,.019],[.167*s,.111,.019],[[0,.087,.082,.6],[.51,.091,.077],[.91,.083,.075],[1,.064,.062,.77]],vest,12);
      h.sweep([.165*s,.111,.019],[.173*s,.111,.019],[[0,.06,.06],[1,.051,.051]],trim,10);
      h.sweep([.171*s,.111,.019],[.177*s,.111,.019],[[0,.043,.043],[1,.04,.04]],dark,10);
      for(let i=-1;i<=1;i++)h.box(.178*s,.111+.01*i,.019,.003,.004,.022, i?accent:band,[0,0,0]);
      stitchPath(h,[[.15*s,.078,-.01],[.139*s,.051,-.052],[.123*s,.025,-.054],[.113*s,.005,-.033],[.109*s,-.013,.019],[.089*s,-.028,.051]],.007,dark);
    }
  }
}
export function tailorWrist(art,side,radius,section){
  const charcoal=0x17232b,panel=0x40525c,hem=0x88a49f,amber=0xde913c,cyan=0x5bcfcf;
  const {contour,drape,link,box}=art;
  // A split gauntlet sweeps around the outside of the forearm. Its
  // asymmetry preserves clearance for the watch during wrist rotation.
  const cloth=(u,t,lift=0)=>{
    const a=2*u-1,theta=(a*(1.106-.24*t*t))+.09*side;
    const wave=.0019*Math.sin(16*t-.83*a)+.0013*Math.sin(23*t+2.6*a);
    const y=.181+t*.097+.011*a*a-.016*t*a*a+.008*side*a;
    return [.515*radius*Math.sin(theta)+.001*side,y,
      (.487*radius+wave)*Math.cos(theta)+.003+lift,.86+.18*Math.cos(17*t)+.06*a];
  };
  contour([section(.174,.892,.83,.68),section(.186,.964,.882),
   section(.222,.969,.899,1,.021),section(.244,.933,.87,.82,.039),
   section(.271,.969,.926,1,.022),section(.284,.948,.888,.66)],charcoal,24,.93);
  drape(24,12,cloth,panel);
  for(const s of [-1,1]){
    for(const i of [0,1]){
      drape(1,12,(u,t)=>cloth((s>0?.948:.03)+u*.019-s*.032*i,t,.0011),i?charcoal:hem);
    }
    for(let j=0;j<7;j++){
      const u=s>0?.861:.137;
      link(cloth(u,.086+.126*j,.0014).slice(0,3),cloth(u,.154+.126*j,.0014).slice(0,3),.0014,.0013,hem);
    }
  }
  // Recesses between the individual pads expose the darker lining.
  for(let i=0;i<4;i++){
    const height=.188+i*.022;
    drape(14,3,(u,t)=>{
      const a=(u-.5)*2;
      const [x,y,z]=cloth(.176+.647*u,(height+.017*t-.181)/.097,.0023);
      return [x,y+.005*a*a,z+.0022*Math.sin(Math.PI*t),.76+.4*Math.sin(Math.PI*t)];
    },i===0?0x4f706f:charcoal);
  }
  for(const s of [-1,1]){
    const pos=(u,t)=>cloth(.51+.238*s*u,t,.0067).slice(0,3);
    link(pos(0,.176),pos(1,.123),.0035,.0035,side<0?cyan:amber);
    link(pos(0,.364),pos(.8,.324),.002,.002,hem);
    for(let j=0;j<3;j++){
      box(.014*s,.24+.006*j,.059,.002,.003,.0015,j===2?amber:hem,[0,.28*s,0]);
    }
  }
  if(side<0){
    // Chamfered watch lugs, two buttons, a secondary dial and enamel markers.
    const d=radius*.402+.016;
    for(let i=-1;i<=1;i+=2){
      box(.023*i,.091,d-.004,.003,.028,.004,0x697980);
      box(.0245*i,.091,d-.001,.002,.013,.002,hem);
      for(let j=-1;j<=1;j+=2){
        box(.019*i,.091+.031*j,d-.009,.009,.012,.007,0x3e4950);
        box(.019*i,.091+.031*j,d-.005,.005,.006,.003,0xaabeba);
      }
    }
    for(let i=0;i<6;i++)box(.029,.086+i*.0022,d-.005,.004,.001,.005,amber);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      box(.019*Math.sin(a),.091+.021*Math.cos(a),d+.0003,.0009,i%2?.0017:.003,.0013,i%4?hem:amber,[0,0,-a]);
    }
    link([0,.091,d+.001],[.006,.105,d+.001],.0011,.0011,0xff983d);
    box(0,.091,d+.0021,.003,.003,.0013,0xe5dcba);
  }
}
export function tailorFront(body,h,ally,v){
  const {accent,pack,trim,band,edge,vest}=CAST_COLORS[+!ally];
  const dark=tailorCoal;
  if(v!==2)stormMantle(body,h,ally,v);
  newCoronet(h,ally,v);
  tailorInsignia(body,h,ally,v);
  tailorOptics(body,h,ally,v);
  // Match the outer contours used by saltOperator. Everything is baked
  // into its parent joint, including the contrasting edges on the back.
  if(v===2){
    if(ally){
      // NOVA carries a pair of vertically strapped rescue rolls.
      for(const side of [-1,1]){
        const x=side*.211;
        body.sweep([x,.172,.232],[x,.533,.232],[[0,.094,.097],[.12,.122,.124],[.91,.122,.124],[1,.082,.088]],pack,8);
        for(const y of [.237,.443])body.box(x,y,.234,.128,.028,.134,band);
      }
    }else{
      // KITE has a single, offset survey pack with a raised loop.
      body.box(-.182,.355,.236,.169,.342,.164,pack,[0,0,.08]);
      body.box(-.19,.429,.239,.177,.039,.174,band);
      stitchPath(body,[[-.25,.498,.249],[-.249,.593,.249],[-.145,.593,.249],[-.145,.5,.249]],.024,trim);
    }
  }else if(v===1){
    // ECHO's two short folds and ONYX's one long shoulder drape.
    for(const side of ally?[-1,1]:[1]){
      const length=ally?.182:.314;
      const fold=(u,t)=>{
        if(side>0)u=1-u;
        return [side*(.215+.133*u+.034*t),.502-length*t-.077*u,.066+.132*t+.034*Math.sin(9*u),.83+.14*Math.sin(9*u)];
      };
      body.drape(9,4,fold,pack);
      body.drape(9,1,(u,t)=>{
        const p=fold(u,.88+.085*t);p[2]+=.004;return p;
      },band);
    }
  }else{
    // FLINT wears a long peak. GHOST has a turned-up neck guard.
    if(ally){
      h.box(0,.186,-.203,.226,.017,.126,vest,[.12,0,0]);
      h.box(0,.193,-.265,.22,.009,.009,band);
    }else for(const side of [-1,1]){
      body.box(side*.153,.56,.012,.049,.177,.202,pack,[.19,0,-side*.21]);
      body.box(side*.165,.62,.027,.053,.021,.201,trim,[.19,0,-side*.21]);
    }
  }
  // A wide utility belt with webbing, keeper loops and folding pouches.
  body.contour([[-.011,0,.002,.435,.352,.55],[.002,0,.004,.448,.355,.88],[.04,0,.005,.451,.349],[.052,0,.005,.424,.337,.71]],vest,16,.68);
  body.shell(0,.021,-.177,.102,.056,.018,.009,tailorBuckles);
  body.shell(0,.022,-.19,.079,.04,.011,.006,dark);
  for(const s of [-1,1]){
    body.box(.017*s,.022,-.197,.01,.024,.004,band,[0,0,-.55]);
    body.box(.064*s,.021,-.172,.019,.066,.024,trim);
    body.contour([[-.064,.152*s,-.106,.084,.093,.65],[.014,.141*s,-.12,.115,.118,.98,.054],[.063,.138*s,-.123,.111,.109,.81],[.101,.14*s,-.124,.092,.093]],pack,9,.48);
    body.box(.145*s,.061,-.183,.088,.061,.022,vest,[.1,-s*.2,0]);
    body.box(.15*s,.035,-.196,.024,.073,.012,accent,[.08,-s*.2,0]);
    body.box(.151*s,.021,-.203,.017,.017,.006,trim);
    // Folded quilt panels on either side of the chest identifier.
    body.box(.076*s,.408,-.231,.059,.009,.009,accent);
    for(let i=0;i<5;i++){
      body.box(s*(.012+.016*i),.397,-.245,.009,.005,.004,trim);
      body.box(s*(.012+.016*i),.342,-.245,.009,.005,.004,dark);
    }
    body.shell(.176*s,.243,-.175,.056,.106,.066,.012,pack,[.04,-s*.39,s*.19]);
    for(let j=0;j<3;j++)body.box(s*.181,.21+.027*j,-.209,.059,.013,.017,j===1?accent:dark,[.12,-s*.4,s*.19]);
    if(v===2){
      body.contour([[.401,.205*s,-.031,.179,.201,.61],[.456,.2*s,-.03,.208,.218],
        [.507,.177*s,-.044,.156,.198,1.08],[.539,.155*s,-.046,.072,.135,.78]],pack,13,.67);
      body.link([s*.22,.484,-.135],[s*.133,.522,-.134],.024,.018,accent);
      body.link([s*.219,.476,-.145],[s*.161,.5,-.147],.007,.007,edge);
      body.sweep([s*.092,.479,.173],[s*.17,.46,.197],[[0,.121,.113,.52],[.85,.119,.113],[1,.105,.1]],vest,10);
      // Two offset folded thermal blankets on top of the pack.
      for(let j=0;j<3;j++)body.box(s*.194,.232+j*.033,.288,.053,.017,.02,trim);
      body.box(s*.051,.44,.266,.023,.082,.038,dark,[.22,0,0]);
    }
  }
  if(v===2){
    body.sweep([-.14,.47,.216],[.14,.47,.216],[[0,.077,.081,.63],[.05,.11,.11],[.17,.102,.103,.75],[.37,.127,.123,1,.057],[.63,.127,.12,1,.064],[.85,.103,.098,.78],[.95,.11,.108],[1,.079,.087,.73]],trim,12);
    for(const s of [-1,1])body.sweep([.079*s,.47,.216],[.099*s,.47,.216],[[0,.125,.129],[1,.12,.121]],dark,10);
  }else if(v===0){
    // Sloping messenger strap, satchel piping, corner guards and fasteners.
    stitchPath(body,[[-.192,.081,.288],[-.182,.041,.262],[.072,.053,.265],[.089,.094,.282]],.012,trim);
    body.box(.047,.14,.302,.034,.127,.028,accent);
    body.box(.047,.121,.32,.045,.037,.014,tailorBuckles);
    body.box(.047,.12,.33,.028,.021,.01,dark);
    for(let j=0;j<5;j++)body.box(-.107+j*.034,.237+j*.023,.278-j*.004,.009,.033,.014,trim,[0,0,.58]);
  }
}
export function tailorArm(body,a,shoulder,elbow,wrist,s,ally,v){
  const {accent,band,edge,pack,trim,vest}=CAST_COLORS[+!ally],dark=tailorCoal;
  // A floating cap on the joint with a raised team pip. Keep the wide
  // coloured band legible at distance and expose a second cuff on flexion.
  const tall=v===2;
  const w=tall?.226:.207;
  body.sweep(shoulder,elbow,[[-.23,.079,.089,.51],[-.165,w*.77,w*.72],[-.065,w,w*.95,1.19],[.075,w*1.022,w],[.157,w,.94*w,.88],[.173,.199,.186,.61]],tall?vest:pack,14,.7);
  body.sweep(shoulder,elbow,[[.128,w*1.028,w*.99],[.156,w*1.015,w*.963]],tall?trim:accent,14,.7);
  const x=s*(s>0?.326:.322),y=.417,z=-.023;
  body.box(x,y,z,.023,.07,.092,dark,[.18,0,.22*s]);
  for(let i=0;i<=v;i++)body.box(x+.013*s,y,z-.017*v+.031*i,.006,.043,.012,i===1?edge:band,[.49,0,.22*s]);
  for(let i=0;i<2;i++){
    const t=.415+.211*i;
    body.sweep(shoulder,elbow,[[t,.183-i*.012,.169-i*.011,.6],[t+.027,.194-i*.016,.182-i*.013,1.15,.026],[t+.067,.185-i*.016,.17-i*.011,.83,.032]],i?pack:vest,10);
  }
  a.sweep(elbow,wrist,[[.016,.138,.139,.52],[.09,.175,.174],[.23,.18,.174,1.08,.039],[.26,.169,.164,.61,.038],[.32,.17,.168,1.16,.043],[.385,.157,.15,.83,.048]],pack,11);
  for(const t of [.283,.695])a.sweep(elbow,wrist,[[t,.19-t*.059,.191-t*.058],[t+.035,.19-t*.059,.191-t*.058]],t>.5?accent:trim,10);
  const [p,q,r]=wrist;
  for(let j=0;j<4;j++){
    const h=q+.055-.004*Math.abs(j-1),d=r-.073+.026*j;
    a.box(p+s*.025,h,d,.044,.032,.024,vest,[.19,0,s*.14]);
    a.box(p+s*.025,h+.016,d-.003,.029,.006,.019,j===0?accent:tailorSeam,[.19,0,s*.14]);
  }
}
export function tailorLeg(a,s,ally,v,part){
  const {trim,pack,band,accent,vest}=CAST_COLORS[+!ally];
  const dark=tailorCoal;
  if(part==='thigh'){
    a.contour([[-.305,.03*s,-.028,.208,.242,.55],[-.273,.024*s,-.031,.217,.253,1.1,.051,.011],[-.258,.024*s,-.03,.208,.247,.75,.054,.009]],pack,11);
    for(let j=0;j<=1;j++){
      a.box(.185*s,-.187,-.055+.065*j,.012,.14,.025,vest,[.07,0,s*.044]);
      a.box(.191*s,-.21,-.055+.065*j,.008,.036,.034,trim,[.07,0,s*.044]);
      a.box(.197*s,-.21,-.055+.065*j,.007,.021,.018,dark);
    }
    a.box(.14*s,-.19,-.103,.04,.057,.015,accent);
  }else if(part==='shin'){
    a.contour([[-.263,.017*s,.044,.166,.197,.71],[-.225,.02*s,.034,.188,.207,1,.05],[-.163,.015*s,.034,.181,.215,1,.077],[-.123,.014*s,.027,.194,.204,.65]],pack,11,.74);
    a.shell(.008*s,-.188,-.064,.119,.158,.035,.02,vest,[.12,0,.027*s]);
    for(let j=0;j<3;j++)a.box(.008*s,-.16-j*.027,-.085,.087,.008,.008,j===0?trim:dark,[0,0,.081*s]);
    for(const k of [-1,1]){
      a.box(.048*k,.048,-.139,.012,.019,.01,accent);
      a.box(.049*k,-.045,-.141,.013,.012,.009,trim);
    }
    for(let i=0;i<=v;i++)a.box((i-v*.5)*.021,.001,-.15,.011,.033,.006,band,[0,0,-.36]);
  }else{
    a.contour([[-.047,0,-.14,.155,.153,.78],[-.023,0,-.14,.171,.171],[.002,0,-.129,.15,.131,1.09],[.018,0,-.123,.092,.057,.61]],vest,10,.63);
    for(let j=0;j<4;j++){
      const y=.092-.021*j,z=-.092-.008*j;
      const k=j%2?1:-1;
      a.link([k*.042,y,z],[-k*.043,y-.019,z-.009],.006,.006,trim);
      a.box(k*.042,y,z,.014,.013,.01,dark);
    }
    a.box(0,.057,.087,.052,.11,.023,pack);
    a.box(0,.069,.101,.038,.019,.008,accent);
  }
}

// Raised enamel ID, collar piping, and integrated audio harness.
// All details remain in the shared body and head meshes.
function tailorInsignia(body,h,ally,v){
  const {accent,trim,band,edge,vest}=CAST_COLORS[+!ally];
  const ink=0x12232f,glint=ally?0xdcfbff:0xffe9c6;
  body.shell(0,.371,-.245,.143,.057,.009,.005,ink);
  const mark=(u,y,x,b,tone,size=.004)=>body.link([u,y,-.252],[x,b,-.252],size,size,tone);
  for(let j=0;j<3;j++){
    const x=(j-1)*.039;
    if(ally){
      mark(x-.014,.376,x,.365,j===v?glint:accent);
      mark(x,.365,x+.014,.376,j===v?glint:accent);
    }else{
      mark(x-.010,.36,x+.006,.382,j===v?glint:accent,.005);
      mark(x-.001,.36,x+.015,.382,j===v?edge:trim);
    }
  }
  for(const s of [-1,1]){
    const hem=[[.062*s,.453,-.183],[.113*s,.465,-.171],[.157*s,.45,-.16],[.186*s,.404,-.152],[.19*s,.363,-.147]];
    stitchPath(body,hem,.012,ink);
    stitchPath(body,hem.map(([x,y,z])=>[x,y+.003,z-.006]),.004,trim);
    if(v===1){
      stitchPath(h,[[s*.117,.165,-.137],[s*.13,.207,-.105],[s*.109,.255,-.065],[s*.083,.284,.006]],.004,accent);
      continue;
    }
    const badge=[s*.178,.111,.019];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,b=a+.88;
      h.link([badge[0],badge[1]+.031*Math.sin(a),badge[2]+.031*Math.cos(a)],
        [badge[0],badge[1]+.031*Math.sin(b),badge[2]+.031*Math.cos(b)],.004,.004,i<2?edge:accent);
    }
  }
  const s=ally?-1:1;
  const lead=[[s*.151,.09,-.021],[s*.155,.063,-.075],[s*.127,.048,-.142],[s*.078,.038,-.176],[s*.05,.045,-.186]];
  stitchPath(h,lead,.011,ink);
  stitchPath(h,lead.map(([x,y,z])=>[x,y+.004,z-.004]),.003,trim);
  h.shell(.047*s,.044,-.187,.047,.028,.024,.008,vest,[0,-s*.21,0]);
  for(let i=0;i<5;i++)h.box((.033+.007*i)*s,.044,-.201,.003,.015,.004,i===0?band:ink);
}

// All six models keep the same skeleton and draw calls. Visor highlights
// hug the curved surface, while the hooded pair keep their eyes unobstructed.
function tailorOptics(body,h,ally,v){
  const {accent,band,edge,vest}=CAST_COLORS[+!ally];
  const black=0x101c26,glass=ally?0x418a9f:0xa66835;
  if(v!==1){
    for(const side of [-1,1]){
      const lens=(u,t)=>{
        const x=.009+u*.092,y=.114+.039*t+.003*Math.sin(3.15*u);
        const z=-.106-.06*Math.pow(1-(x/.111)**2,.43)+.002*(1-t);
        return [side*x,y,z,.42+.66*t+.11*Math.cos(u*6)];
      };
      h.drape(12,4,lens,glass);
      h.drape(12,1,(u,t)=>{
        const [x,y,z]=lens(u,.54+.066*t+.09*u);
        return [x,y,z-.0008,.56+.43*Math.cos(2.42*u)];
      },ally?0xbbe7e8:0xffd497);
      for(let i=0;i<3;i++){
        const a=lens(.21+i*.133,.17),b=lens(.226+i*.133,.28);
        h.link(a.slice(0,3),b.slice(0,3),.0017,.0014,i===0?edge:band);
      }
    }
  }else{
    // Woven border and opposing seam tape follow the fold at each temple.
    for(const s of [-1,1]){
      const fold=(u,t)=>[s*(.091+.032*u+.006*t),.201-.161*u+.008*t,-.133+.036*u-.007*t,.81+.16*Math.cos(19*u)];
      h.drape(10,2,fold,vest);
      for(let i=0;i<6;i++){
        const pt=fold(.076+.151*i,.84);
        h.box(pt[0],pt[1],pt[2]-.002,.006,.009,.004,i===1?band:edge,[0,-s*.17,s*.28]);
      }
    }
  }
  // Torso-mounted recorder with a chamfered cover and a recessed lens.
  const x=(ally?1:-1)*.102,y=.376;
  body.shell(x,y,-.22,.075,.082,.042,.009,black);
  body.box(x,y,-.242,.064,.068,.009,vest);
  body.sweep([x,y+.006,-.245],[x,y+.006,-.26],[[0,.049,.049],[.75,.046,.046],[1,.04,.04]],black,12);
  body.sweep([x,y+.006,-.259],[x,y+.006,-.262],[[0,.033,.033],[1,.031,.031]],glass,10);
  body.box(x-.006,y+.012,-.263,.009,.005,.002,0xd2ebe6,[0,0,.43]);
  for(let j=0;j<3;j++)body.box(x-.019+j*.019,y-.023,-.248,.011,.005,.003,j===v?accent:black);
}
