import {WEAPONS,PRIMARY,SIDEARMS} from './core.js';

// FRONTLINE-only inventory. Rig names select existing BREACH hand animation
// sets. Classic shops, AI prices and replay IDs keep the old seven keys.
export const FRONT_SERIES={
  lark:{rig:'swift',name:'LARK-17',label:'점사 카빈',tag:'3연속 점사',color:'#e1b968',mag:27,reserve:135,rate:.33,reload:1.84,damage:36,auto:false,burst:3},
  briar:{rig:'ar',name:'BRIAR-5',label:'산탄총',tag:'근거리 산탄',color:'#d78152',mag:5,reserve:35,rate:.76,reload:2.39,damage:21,auto:false,scatter:true},
  morrow:{rig:'sniper',name:'MORROW',label:'장거리 소총',tag:'고배율 단발',color:'#e5c093',mag:7,reserve:35,rate:1.23,reload:3.1,damage:120,auto:false,scope:19},
  bastion:{rig:'forge',name:'BASTION-96',label:'지원 기관총',tag:'대용량 연사',color:'#b5c79c',mag:96,reserve:288,rate:.126,reload:3.98,damage:34,auto:true},
  flint:{rig:'pistol',name:'FLINT-9',label:'자동권총',tag:'연속 사격',color:'#d9ae5c',mag:18,reserve:90,rate:.096,reload:1.66,damage:20,auto:true,side:true}
};
export const FRONT_ARMS={...WEAPONS,...FRONT_SERIES};
export const FRONT_MAIN=[...PRIMARY,...Object.keys(FRONT_SERIES).filter(k=>!FRONT_SERIES[k].side)];
export const FRONT_SIDE=[...SIDEARMS,'flint'];

// A shared hand skeleton carries five new silhouettes. The geometry below
// is baked once into each edition's surface and its own selectable finish.
export function frontEdition(code,art,pipe,rivet){
  const {shell,box,link,oval}=art,brass=0xb4904c,carbon=0x20272b,wood=0x81462b;
  const stripe=(y,z,w,h,d,col)=>shell(0,y,z,w,h,d,.004,col);
  const disc=(y,z,r,width,fill)=>{
    link([-width/2,y,z],[width/2,y,z],r*2,r*2,fill);
    for(const s of [-1,1]){
      const x=width*.5*s;
      link([x,y,z],[x+.007*s,y,z],r*1.74,r*1.74,carbon);
      link([x+.008*s,y,z],[x+.011*s,y,z],r*.72,r*.72,brass);
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7;
        box(x+.007*s,y+r*.65*Math.cos(a),z+r*.65*Math.sin(a),.009,r*.32,.01,fill,[a,0,0]);
      }
    }
  };
  if(code==='lark'){
    disc(-.119,-.289,.097,.142,0x6b5441);
    stripe(.003,-.457,.093,.085,.214,0x74452d);
    for(let j=0;j<8;j++)stripe(.006,-.383-.023*j,.098,.09,.009,j%3===0?brass:carbon);
    for(const s of [-1,1]){
      shell(s*.048,.022,-.227,.017,.061,.205,.005,0x986239);
      for(let i=0;i<3;i++)box(s*.059,.023,-.157-.016*i,.004,.033,.006,brass,[.37,0,0]);
    }
  }else if(code==='briar'){
    for(const s of [-1,1]){
      pipe(.009,-.625,.38,.03,carbon,s*.032);
      for(const z of [-.79,-.701,-.624])pipe(.009,z,.014,.032,brass,s*.032);
      pipe(.009,-.817,.008,.026,0x0e1418,s*.032);
      shell(.047*s,-.011,.012,.019,.092,.306,.008,wood);
    }
    stripe(-.047,-.567,.116,.071,.21,wood);
    for(let j=0;j<14;j++)stripe(-.048,-.486-j*.013,.119,.073,.005,j%4?0x523121:0xa76739);
    stripe(.052,-.618,.016,.01,.381,brass);
  }else if(code==='morrow'){
    stripe(-.025,-.638,.08,.076,.564,0x7e4b2b);
    for(const s of [-1,1]){
      shell(s*.04,-.024,.036,.016,.102,.312,.006,wood);
      for(let i=0;i<5;i++)box(s*.049,-.055+i*.014,.04,.003,.005,.264,i%2?0xa96837:0x58382a);
      for(let j=0;j<9;j++)rivet(.044*s,-.031,-.418-j*.052,.004);
    }
    for(const z of [-.918,-.73,-.545])stripe(-.015,z,.089,.098,.02,brass);
    for(let i=0;i<6;i++)pipe(.008,-.945-i*.013,.011,.028,i%2?0x715f45:0x948263);
    link([.038,.024,-.213],[.099,-.004,-.171],.018,.018,brass);
    oval(.102,-.005,-.17,.028,.028,.028,wood);
  }else if(code==='bastion'){
    disc(-.149,-.315,.144,.216,0x586147);
    for(let i=0;i<17;i++)pipe(.012,-.589-i*.021,.012,.057,i%5?0x485751:brass);
    for(const s of [-1,1]){
      shell(.061*s,.02,-.231,.024,.079,.226,.007,0x616a4f);
      for(let j=0;j<8;j++)box(.074*s,.016,-.161-j*.021,.006,.042,.012,carbon);
    }
    stripe(.07,-.456,.1,.028,.218,brass);
  }else{
    stripe(.018,-.292,.085,.068,.252,0x4c6874);
    stripe(.053,-.296,.054,.011,.236,0xdbac6c);
    stripe(-.189,-.178,.07,.098,.096,carbon);
    stripe(-.235,-.178,.079,.025,.106,brass);
    for(const s of [-1,1]){
      for(let j=0;j<10;j++)box(s*.044,.019,-.19-j*.01,.005,.05,.004,j%3?carbon:brass,[.19,0,0]);
      rivet(s*.044,.02,-.391,.006);
    }
  }
}

export function frontGadget(m,key,team,lit,near=true){
  const trim=team?0xff6b47:0x58f5df,black=0x212a32;
  const ink=lit?0xff963f:trim;
  if(key==='mine'){
    m.cone(0,0,0,.51,.46,.12,black,10);
    m.cone(0,.12,0,.46,.34,.08,0x726549,10);
    m.cone(0,.195,0,.31,.28,.04,ink,10);
    m.cone(0,.235,0,.265,.23,.041,black,10);
    if(near)for(let i=0;i<8;i++){
      const a=i*Math.PI*.25;
      m.box(.37*Math.cos(a),.185,.37*Math.sin(a),.059,.066,.059,0xffca68);
    }
  }else{
    const quick=key==='dynamite';
    m.box(0,.145,0,.69,.29,.42,quick?0xaa4836:0x465751,true);
    m.box(0,.296,0,.61,.053,.36,black,true);
    m.box(0,.334,0,.37,.044,.21,ink,true);
    for(const s of [-1,1])m.box(.244*s,.16,0,.063,.33,.441,quick?0xe1ad53:0x7b8b83,true);
    if(near)for(let i=0;i<4;i++)m.box(.092*i-.14,.36,0,.034,.015,.15,black,true);
  }
}
