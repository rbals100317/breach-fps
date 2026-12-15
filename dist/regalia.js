// Common colours for the articulated cast, distance meshes and portraits.
// The blue team uses a split chevron. The warm team has a diagonal stripe.
export const CREW_CARDS=[
  {name:'NOVA',id:2,slot:'ar',label:'노바',gear:'바이저 · 구조 팩'},
  {name:'ECHO',id:1,slot:'sniper',label:'에코',gear:'후드 · 숄더 케이프'},
  {name:'FLINT',id:3,slot:'swift',label:'플린트',gear:'캡 · 메신저 백'},
  {name:'KITE',id:8,slot:'nival',label:'카이트',gear:'바이저 · 탐사 팩'},
  {name:'ONYX',id:7,slot:'forge',label:'오닉스',gear:'후드 · 숄더 케이프'},
  {name:'GHOST',id:6,slot:'ar',label:'고스트',gear:'캡 · 메신저 백'}
];
export const CAST_COLORS=[
  {suit:[0x60778b,0x3c6474,0x324b66],trim:0x90afbd,pants:0x34495d,vest:0x223847,band:0x36dde9,edge:0xb1faff,accent:0x3b899b,pack:0x335369,lens:0x269dc0},
  {suit:[0xab8162,0x927567,0x996248],trim:0xd7b891,pants:0x644d42,vest:0x4b332d,band:0xff713c,edge:0xffd296,accent:0xb55539,pack:0x82503a,lens:0xed8238}
];

// All trims are batched with their parent joint. No new scene nodes or
// materials are needed to draw an operator. Coordinates are in rig space.
export function castRegalia(body,h,ally,variant){
  const {box,contour,sweep,link}=body;
  const {band,edge,trim,accent,vest,pack}=CAST_COLORS[+!ally];
  const ink=0x131f27,carbon=0x25323b,metal=0x6b7d80;
  // A folded collar and staggered draw cords make the shoulders meet
  // the neck at a different depth to the front plate.
  for(const s of [-1,1]){
    sweep([s*.184,.479,-.079],[s*.042,.427,-.191],
      [[0,.051,.056,.67],[.34,.068,.061],[.47,.068,.051,.62],[.61,.059,.048],[1,.041,.032,.66]],pack,8,.7);
    link([s*.146,.492,-.131],[s*.058,.452,-.203],.006,.006,trim);
    box(s*.116,.365,-.232,.032,.064,.014,ink,[0,s*.16,0]);
    for(let i=-1;i<=1;i++)box(s*.117,.365+.016*i,-.241,.021,.006,.005,i===0?band:trim);
    for(let i=0;i<3;i++)box(s*(.033+.027*i),.104,-.251,.014,.008,.008,trim);
    // Articulated outer thigh attachment and shoulder badge.
    const u=s*.213;
    box(u,.068,.068,.079,.119,.117,pack,[.09,0,-.111*s]);
    box(u+s*.032,.082,.068,.027,.039,.122,vest);
    box(u+s*.046,.083,.068,.007,.014,.053,band);
    box(s*.047,.017,-.17,.021,.032,.014,metal);
    h.link([s*.012,.021,-.145],[s*.071,.058,-.139],.006,.004,accent);
    h.box(s*.038,.064,-.149,.043,.009,.007,ink,[0,s*.28,s*.18]);
    for(let j=0;j<3;j++)h.box(s*(.021+j*.013),.064+j*.002,-.153+j*.002,.006,.005,.003,trim,[0,s*.33,s*.18]);
    if(variant===2){
      // Rimmed helmet shell, enamel side panels and rear trim.
      h.contour([[.235,.076*s,.023,.083,.177,.52],[.252,.071*s,.026,.082,.155],[.279,.058*s,.024,.069,.118],[.295,.042*s,.023,.044,.068,.72]],pack,8,.62);
      h.box(s*.142,.202,.029,.012,.029,.068,ink,[0,0,-.24*s]);
      for(let j=0;j<3;j++)h.box(s*.149,.203,.009+j*.018,.006,.018,.009,j===2?edge:band,[.32,0,-.24*s]);
      h.link([s*.059,.29,.037],[s*.027,.301,-.023],.012,.011,trim);
      h.box(s*.042,.188,.158,.072,.018,.008,band,[0,.21*s,0]);
    }else if(!variant){
      h.link([s*.054,.157,-.222],[s*.093,.163,-.192],.004,.006,band);
      h.link([s*.054,.157,-.222],[0,.155,-.234],.005,.006,trim);
      h.link([s*.021,.27,.091],[s*.053,.226,.124],.006,.007,accent);
      h.box(s*.042,.19,.127,.046,.022,.018,carbon,[0,s*.29,0]);
      h.box(s*.042,.191,.137,.03,.012,.004,band,[0,s*.29,0]);
    }else{
      // Hood gussets wrap the ears and flow down into the storm flap.
      h.sweep([s*.077,.244,.085],[s*.123,.019,.062],
        [[0,.046,.086,.8],[.28,.076,.087],[.5,.071,.094,.68],[.66,.073,.116],[1,.104,.146,.49]],pack,9);
      h.link([s*.09,.222,.111],[s*.135,.073,.09],.007,.011,trim);
      h.link([s*.082,.154,-.139],[s*.093,.068,-.14],.004,.006,accent);
    }
  }
  if(variant===2){
    // A medical day pack and an angular survey case share strap positions.
    contour([[.069,0,.217,.232,.116,.52],[.104,0,.24,.331,.139],
      [.349,0,.227,.331,.157],[.421,0,.213,.303,.146],[.452,0,.193,.224,.118,.78]],pack,12,.45);
    box(0,.223,.315,.202,.176,.035,ink);
    box(0,.224,.337,.18,.148,.016,accent);
    if(ally){
      box(0,.224,.349,.12,.033,.01,edge);box(0,.224,.349,.033,.114,.01,edge);
    }else for(const s of [-1,1])box(.029*s,.224,.349,.032,.107,.01,band,[0,0,-.49]);
    for(const s of [-1,1]){
      box(s*.131,.253,.297,.031,.292,.04,carbon);
      box(s*.13,.344,.321,.04,.047,.014,trim);
      box(s*.13,.344,.33,.029,.026,.007,ink);
      box(s*.126,.169,.318,.022,.062,.006,band);
      box(s*.181,.214,.219,.07,.174,.11,vest);
      box(s*.181,.274,.22,.079,.053,.119,trim);
    }
    box(0,.377,.309,.202,.027,.021,band);
    box(0,.427,.271,.202,.022,.026,ink);
  }else if(variant===1){
    contour([[.313,0,.163,.298,.207,.61],[.364,0,.132,.401,.254,.86,.06],
      [.387,0,.126,.427,.256,.72,.05],[.448,0,.067,.475,.32,1,.08],
      [.482,0,.046,.462,.296,.72,.05],[.519,0,.023,.324,.307,1,.04]],pack,18,.71);
    for(const k of [-1,1]){
      link([k*.027,.383,.263],[k*.141,.425,.219],.022,.019,band);
      link([k*.128,.426,.216],[k*.221,.443,.122],.017,.02,band);
      link([k*.05,.412,.245],[k*.142,.449,.194],.01,.009,trim);
      box(k*.131,.255,.239,.049,.126,.062,vest,[0,0,-k*.14]);
    }
  }else{
    contour([[.011,-.066,.194,.253,.088,.68],[.057,-.063,.217,.342,.127],
      [.162,-.054,.223,.351,.142],[.206,-.05,.216,.327,.133,.83]],pack,10,.43);
    box(-.067,.15,.291,.271,.081,.022,vest,[0,0,.071]);
    box(-.062,.162,.305,.232,.015,.01,band,[0,0,.071]);
    box(-.138,.124,.311,.031,.043,.013,metal);
    link([-.142,.192,.28],[.116,.37,.229],.037,.033,ink);
    link([.116,.37,.229],[.163,.484,.093],.037,.033,ink);
    link([-.127,.21,.286],[.093,.356,.24],.009,.01,trim);
  }
}

export function castCuffs(a,k,elbow,wrist,ally,variant){
  const {band,edge,trim,pack}=CAST_COLORS[+!ally];
  const ink=0x17232d;
  a.sweep(elbow,wrist,[[.475,.141,.139,.61],[.495,.148,.145],[.657,.131,.128],[.682,.127,.123,.68]],pack,10,.72);
  a.sweep(elbow,wrist,[[.526,.149,.147],[.568,.146,.145]],trim,10,.72);
  const [u,v,w]=elbow,[x,y,z]=wrist;
  const px=u*.44+x*.56,py=v*.44+y*.56,pz=w*.44+z*.56;
  const rot=[.34,-k*.52,0];
  a.box(px+k*.056,py+.031,pz,.032,.059,.064,ink,rot);
  a.box(px+k*.068,py+.036,pz+.01,.013,.034,.045,band,rot);
  for(let i=0;i<=variant;i++)a.box(px+k*.079,py+.031+(i-1)*.008,pz+.016,.006,.004,.024,edge,rot);
  for(let i=0;i<4;i++)a.box(x+k*.037,y+.041,z-.072+i*.026,.029,.025,.016,i===0?pack:ink,[0,0,.22*k]);
}


// Frontline's weather shell is batched into the existing torso and helmet.
// Keep the radio on one side and a different silhouette on each pack.
export function frontWardrobe(body,head,ally,v){
  const {box,link,contour}=body;
  const {accent,band,edge,trim,vest,pack}=CAST_COLORS[+!ally];
  const dark=0x17232a,slate=0x37454b,reed=ally?0x647f84:0x94765a;
  const seam=ally?0x8d9fa5:0xc1a58a;
  // Layered storm seal, high at the back, folded open under the chin.
  contour([[.377,0,-.033,.311,.302,.77,.023],[.409,0,-.029,.382,.342,.83,.04],
    [.439,0,-.023,.389,.332,1,.027],[.455,0,-.019,.347,.306,.73,.02],
    [.481,0,-.018,.318,.289,.92,.019]],reed,12,.68);
  for(const s of [-1,1]){
    link([s*.151,.486,-.124],[s*.021,.412,-.206],.018,.013,vest);
    link([s*.136,.476,-.15],[s*.038,.43,-.205],.005,.005,trim);
    // Shoulder webbing passes through a double rectangular buckle.
    link([s*.177,.48,-.11],[s*.155,.31,-.216],.041,.041,slate);
    link([s*.171,.453,-.15],[s*.15,.311,-.235],.015,.012,reed);
    box(s*.156,.324,-.233,.063,.056,.024,trim,[0,s*.22,0]);
    box(s*.155,.324,-.248,.047,.036,.012,dark,[0,s*.22,0]);
    box(s*.154,.323,-.254,.031,.01,.006,accent);
    for(let i=0;i<4;i++)box(s*(.182-i*.003),.37+i*.018,-.206+i*.012,.008,.004,.006,seam);
    // Weatherproof cover over each ear, with a tiny cord and enamel snap.
    head.link([s*.141,.08,-.018],[s*.077,.017,-.116],.009,.006,dark);
    head.link([s*.085,.023,-.117],[s*.034,.008,-.15],.008,.008,trim);
    head.box(s*.052,.042,-.146,.042,.045,.032,vest,[0,-s*.48,0]);
    for(let j=0;j<3;j++)head.box(s*.05,.032+j*.011,-.165,.031,.004,.01,j?slate:accent,[0,-s*.48,0]);
    head.link([s*.018,.077,-.166],[s*.082,.083,-.127],.005,.004,reed);
    if(v===2){
      head.box(s*.068,.237,-.121,.036,.05,.028,pack,[-.51,-s*.35,s*.27]);
      head.box(s*.064,.24,-.139,.028,.025,.013,accent,[-.51,-s*.35,s*.27]);
      head.box(s*.062,.245,-.148,.023,.006,.004,edge,[-.51,-s*.35,s*.27]);
      box(s*.194,.234,.219,.066,.17,.119,reed);
      for(const y of [.183,.271])box(s*.196,y,.219,.074,.022,.129,dark);
      box(s*.083,.391,.306,.022,.06,.015,trim);
    }else if(v===1){
      // Cloth edging running over the hood, tied at the shoulder.
      head.link([s*.085,.197,-.124],[s*.069,.262,-.09],.009,.008,trim);
      head.link([s*.069,.262,-.09],[s*.035,.292,-.04],.008,.006,reed);
      link([s*.208,.427,.161],[s*.141,.295,.264],.03,.019,dark);
      box(s*.151,.35,.264,.031,.052,.02,accent);
      for(let i=0;i<4;i++)box(s*(.038+i*.032),.357+i*.014,.273-i*.012,.016,.006,.009,seam);
    }else{
      head.box(s*.07,.219,-.091,.047,.014,.021,accent,[.11,-s*.5,-s*.34]);
      head.link([s*.062,.223,-.074],[s*.043,.266,.004],.008,.008,trim);
      link([s*.099,.233,.288],[s*.103,.046,.287],.021,.021,reed);
      box(s*.105,.131,.306,.033,.033,.016,accent);
    }
  }
  // Off-centre communications module and a long flexible lead.
  box(.174,.38,.17,.078,.166,.077,dark);
  box(.173,.424,.178,.083,.035,.081,reed);
  box(.175,.419,.221,.041,.009,.007,band);
  link([.179,.427,.166],[.187,.652,.182],.011,.007,slate);
  link([.187,.652,.182],[.192,.705,.195],.008,.007,dark);
  box(.192,.704,.195,.011,.02,.011,band);
  head.box(0,.034,-.157,.047,.037,.023,dark,[.21,0,0]);
  head.box(0,.035,-.172,.022,.013,.007,accent);
  for(let t=-1;t<=1;t++)head.box(t*.011,.062,-.167,.006,.014,.006,slate);
}
