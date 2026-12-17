import {FRONT_LIVERIES} from './front-livery.js';
// Author small fittings once in vehicle space, then submit only facing
// triangles through the existing dynamic stream. No scene nodes per bolt.
const coachCache=new Map();
const upAxis=[0,1,0],longAxis=[1,0,0];
const coachCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const coachUnit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const coachSub=(a,b)=>a.map((v,i)=>v-b[i]);
const coachAdd=(p,u,r,v=upAxis,s=0,n=upAxis,h=0)=>p.map((x,i)=>x+r*u[i]+s*v[i]+h*n[i]);
const coachMetal=0x9ca99e,coachShadow=0x101a20,coachRubber=0x232e32,coachLight=0xd6d2b5,coachAmber=0xe7a352;
function coachBuild(fine){
  const pos=[],inks=[],planes=[],panels=[];
  function tri(a,b,c,ink,light=1){
    const n=coachCross(coachSub(b,a),coachSub(c,a)),length=Math.hypot(...n);
    if(length<.0000001)return;
    const nx=n[0]/length,ny=n[1]/length,nz=n[2]/length;
    pos.push(...a,...b,...c);
    planes.push(nx,ny,nz,a[0]*nx+a[1]*ny+a[2]*nz);
    const shade=light*(.84+.17*ny+.08*nz+.052*nx);
    if(typeof ink==='object'){
      panels.push(inks.length,ink.role,shade);
      ink=ink.stock;
    }
    inks.push((ink>>>16)*shade,((ink>>8)&255)*shade,(ink&255)*shade);
  }
  function quad(a,b,c,d,ink,l){
    tri(a,b,c,ink,l);tri(a,c,d,ink,l);
  }
  function bridge(a,b,color,l){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      quad(a[i],a[j],b[j],b[i],color,l);
    }
  }
  function fill(row,c,l){
    for(let i=1;i<row.length-1;i++)tri(row[0],row[i],row[i+1],c,l);
  }
  function tube(path,r,color,n=6){
    let prev=null,u;
    for(let k=0;k<path.length;k++){
      const p=path[k],t=coachUnit(coachSub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      if(!u)u=coachUnit(coachCross(t,Math.abs(t[1])>.86?longAxis:upAxis));
      const v=coachUnit(coachCross(t,u));
      u=coachUnit(coachCross(v,t));
      const row=[];
      for(let j=0;j<n;j++){
        const a=j*6.28318530718/n;
        row.push(coachAdd(p,u,r*Math.cos(a),v,r*Math.sin(a)));
      }
      if(prev)bridge(prev,row,color,1);
      else fill(row.slice().reverse(),color,.71);
      prev=row;
    }
    fill(prev,color,1.04);
  }
  // Local coordinates on a surface. U × V always points outwards.
  function face(p,u,v){
    const normal=coachCross(u,v);
    function at(x,y,h=0){return coachAdd(p,u,x,v,y,normal,h);}
    function ring(x,y,w,d,h,b){
      const a=w*.5,c=d*.5;
      if(!b)return [at(x-a,y-c,h),at(x+a,y-c,h),at(x+a,y+c,h),at(x-a,y+c,h)];
      const l=Math.min(b,a*.86,c*.86);
      return [at(x-a+l,y-c,h),at(x+a-l,y-c,h),at(x+a,y-c+l,h),at(x+a,y+c-l,h),
        at(x+a-l,y+c,h),at(x-a+l,y+c,h),at(x-a,y+c-l,h),at(x-a,y-c+l,h)];
    }
    function plate(x,y,w,d,z,h,c,b=0,bevel=0){
      const rim=Math.min(bevel,w*.22,d*.22,h*.57);
      if(h>0){
        let row=ring(x,y,w,d,z,b);
        let edge=ring(x,y,w,d,z+h-rim,b);
        bridge(row,edge,c,.82);
        if(rim){
          row=edge;edge=ring(x,y,w-2*rim,d-2*rim,z+h,b?Math.max(b-rim,.004):0);
          bridge(row,edge,c,1.28);
        }
        fill(edge,c,1.04);
      }else fill(ring(x,y,w,d,z,b),c,1);
    }
    function disk(x,y,r,z,c,n=6){
      const row=[];
      for(let i=0;i<n;i++)row.push(at(x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n),z));
      fill(row,c,1);
    }
    function bolt(x,y,z,r=.022){
      if(!fine)return;
      disk(x,y,r*1.35,z,coachShadow);disk(x,y+r*.14,r*.8,z+.003,coachMetal);
    }
    function stripe(x,y,w,h,z,offset,c){
      quad(at(x,y,z),at(x+w,y,z),at(x+offset+w,y+h,z),at(x+offset,y+h,z),c);
    }
    function grip(x,y,w,z,r=.018){
      const w2=w*.5;
      tube([at(x-w2,y,z-.012),at(x-w2+.048,y,z+.058),at(x+w2-.048,y,z+.058),at(x+w2,y,z-.012)],r,coachRubber,5);
      if(fine)for(const d of [-w2,w2])plate(x+d,y,.075,.082,z-.005,.018,coachMetal,.014);
    }
    function grill(x,y,w,h,z,count,ink){
      plate(x,y,w,h,z,.027,coachRubber,.048,.009);
      plate(x,y,w-.066,h-.049,z+.03,0,coachShadow);
      const step=(h-.081)/count;
      for(let i=0;i<count;i++){
        const t=y-h/2+.055+i*step;
        quad(at(x-w/2+.051,t,z+.061),at(x+w/2-.051,t,z+.061),at(x+w/2-.051,t+step*.59,z+.034),at(x-w/2+.051,t+step*.59,z+.034),ink,1.05);
        if(fine)plate(x,t,w-.1,.009,z+.064,0,coachMetal);
      }
      for(const a of [-1,1])for(const b of [-1,1])bolt(x+a*(w*.5-.043),y+b*(h*.5-.041),z+.033,.012);
    }
    const digits=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg'];
    function numerals(x,y,height,number,z,ink){
      const text=String(number),s=height/10;
      let start=x-(text.length-1)*3.95*s;
      for(const k of text){
        for(const letter of digits[+k]){
          const line='abcdefg'.indexOf(letter);
          const isH=line===0||line===3||line===6;
          const ox=[0,2.4,2.4,0,-2.4,-2.4,0][line],oy=[4.5,2.25,-2.25,-4.5,-2.25,2.25,0][line];
          plate(start+ox*s,y+oy*s,(isH?4.7:1.04)*s,(isH?1.06:4.17)*s,z,0,ink);
        }
        start+=s*7.9;
      }
    }
    return {at,plate,disk,bolt,grill,stripe,grip,numerals};
  }
  const top=(x,y,z)=>face([x,y,z],longAxis,[0,0,-1]);
  const flank=(x,y,z,s)=>face([x,y,z],[s,0,0],upAxis);
  const end=(x,y,z,s)=>face([x,y,z],[0,0,-s],upAxis);
  return {top,flank,end,face,tube,quad,fine,
    pack:()=>({panels,coats:new Map(),xyz:new Float32Array(pos),rgb:new Uint8ClampedArray(inks),plane:new Float32Array(planes)})};
}

// A canvas roll is wrinkled across its length with two compressed straps.
// All offsets live on the object, so neither the stitching nor the wear slides.
function coachRoll(b,x,y,z,length,radius,dye,longitudinal=false){
  const n=b.fine?12:8;
  const point=(u,theta,r)=>longitudinal?[x+u*length,y+Math.cos(theta)*r,z+Math.sin(theta)*r]:
    [x+Math.cos(theta)*r,y+Math.sin(theta)*r,z+u*length];
  function row(u,scale){
    const out=[];
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n;
      const r=radius*scale*(1+.042*Math.cos(3*a+u)+.027*Math.sin(5*a+u*16));
      out.push(point(u,a,r));
    }
    return out;
  }
  let last;
  for(const [u,r,col] of [[-.5,.78],[-.468,.99,dye],[-.327,1.02,dye],[-.316,.926,dye],[-.255,.926,coachRubber],[-.243,1,dye],[.064,1.044,dye],[.264,1.02,dye],[.282,.928,dye],[.343,.928,coachRubber],[.354,.99,dye],[.461,1,dye],[.5,.75,dye]]){
    const ring=row(u,r);
    if(last)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      b.quad(last[i],last[j],ring[j],ring[i],col,.96+.077*Math.sin(i*1.6+u*10));
    }
    last=ring;
  }
  for(const s of [-1,1]){
    const f=longitudinal?b.end(x+length*.5*s,y,z,s):b.flank(x,y,z+length*.5*s,s);
    f.disk(0,0,radius*.81,0,coachRubber,n);
    f.disk(0,0,radius*.66,.002,dye,n);
    f.disk(0,0,radius*.34,.006,coachShadow,n);
    f.disk(.019,.007,radius*.27,.008,dye,n);
  }
  const cap=b.top(x,y+.928*radius,z);
  for(const t of [-.283,.312]){
    cap.plate(longitudinal?t*length:0,longitudinal?0:-t*length,.092,.074,0,.017,coachMetal);
    cap.plate(longitudinal?t*length:0,longitudinal?0:-t*length,.058,.043,.018,0,coachRubber);
  }
}

function coachCase(b,x,y,z,w,l,h,col){
  const f=b.top(x,y,z);
  f.plate(0,0,w,l,0,h*.82,col,.063,.029);
  f.plate(0,0,w+.006,l+.006,h*.79,h*.12,coachRubber,.053);
  f.plate(0,0,w+.018,l+.018,h*.89,h*.21,col,.04,.019);
  f.plate(0,0,w*.7,l*.52,h*1.11,0,coachRubber,.037);
  f.plate(0,0,w*.65,l*.44,h*1.11+.002,0,col,.033);
  for(const s of [-1,1]){
    f.plate(s*w*.318,0,.064,l+.035,h*1.095,.019,coachShadow);
    f.plate(s*w*.318,0,.085,.118,h*1.12+.011,.019,coachMetal);
    f.plate(s*w*.318,0,.046,.078,h*1.12+.034,0,coachRubber);
    const side=b.flank(x,y+h/2,z+s*(l/2+.011),s);
    for(const t of [-1,1])side.plate(t*w*.318,0,.064,h*1.21,.002,.013,coachShadow);
    side.grip(0,0,Math.min(w*.45,.297),.009,.013);
  }
}

// Ribbed, recessed lens cells. Bake both the silver rim and the angled
// reflection bands into the existing packet for the CPU preview.
function coachLens(face,x,y,r,z,tone){
  face.disk(x,y,r,z,coachMetal,12);
  face.disk(x,y,r*.88,z+.003,coachShadow,12);
  face.disk(x,y+.015*r,r*.73,z+.006,tone,12);
  face.disk(x,y-.19*r,r*.47,z+.009,0x1e3443,9);
  face.disk(x-.24*r,y+.32*r,r*.22,z+.012,0xe6f7ee,7);
  face.disk(x+.32*r,y-.36*r,r*.085,z+.014,0xa9dbe9,5);
}
function coachCrawler(b,c,rotating){
  const heavy=c.model==='atlas',body={stock:heavy?0xa38d65:c.team?0x924e39:0x455f5b,role:'base'};
  const accent=c.team?0xff844b:0x65d6cd,cloth=heavy?0x787454:0x616d57;
  if(rotating){
    const top=b.top(0,2.687,0),rear=b.end(-1.857,2.33,0,-1);
    // Luggage rack wraps around the tail of the upper deck.
    rear.plate(0,-.17,1.764,.104,0,.463,coachRubber,.021,.015);
    coachRoll(b,-2.066,2.414,0,1.48,.168,cloth);
    for(const y of [2.238,2.536])b.tube([[-1.42,y,-1.05],[-1.987,y,-1.025],[-2.331,y,-.849],[-2.331,y,.849],[-1.987,y,1.025],[-1.42,y,1.05]],.026,coachMetal);
    for(const z of [-.823,-.34,.34,.823]){
      b.tube([[-2.33,2.213,z],[-2.33,2.571,z]],.023,coachRubber);
      rear.plate(z,-.103,.069,.086,.491,0,coachLight);
    }
    rear.plate(0,.066,.529,.239,.498,.03,coachShadow,.035);
    rear.numerals(0,.074,.148,heavy?81:32,.531,coachLight);
    for(const s of [-1,1]){
      const flank=b.flank(-.317,2.36,s*1.147,s);
      for(let i=0;i<3;i++){
        const x=(i-1)*.471;
        flank.plate(x,.033,.464,.42,0,.068,coachShadow,.043);
        flank.plate(x,.049,.444,.382,.063,.092,i===1?body:{stock:heavy?0xc0ad83:0x697972,role:'low'},.049,.019);
        flank.plate(x,-.034,.407,.056,.158,0,accent);
        if(i===1)flank.numerals(x,.094,.141,heavy?81:32,.159,coachLight);
        if(b.fine){
          for(let j of [-1,1])flank.bolt(x+j*.154,.19,.16,.017);
          if(i!==1)flank.grip(x,.094,.273,.157,.012);
        }
      }
      top.plate(.127,s*.571,.456,.345,.013,.043,body,.056,.019);
      top.grip(.139,s*.571,.299,.059,.014);
    }
    top.disk(-.644,-.144,.464,.211,coachShadow,20);
    top.disk(-.644,-.144,.427,.214,body,20);
    for(let i=0;i<10;i++){
      let a=i*Math.PI*.2;
      top.bolt(-.644+.389*Math.cos(a),-.144+.389*Math.sin(a),.219,.021);
    }
    top.plate(-.648,-.147,.447,.295,.212,.05,coachRubber,.049,.013);
    top.plate(-.648,-.147,.384,.23,.265,0,body,.041);
    top.grip(-.648,-.147,.246,.267);
    top.grill(-1.323,.292,.355,.598,.068,7,0x596a64);
    if(b.fine){
      // Offset panoramic head stays with the turning turret.
      const sensor=b.end(.104,2.822,-.6,1);
      sensor.plate(0,0,.385,.224,-.082,.104,coachShadow,.035,.015);
      coachLens(sensor,0,0,.096,.025,heavy?0xc78346:0x57afbf);
      for(const s of [-1,1]){
        sensor.plate(.141*s,0,.043,.143,.024,.023,body,.009);
        sensor.bolt(.141*s,.045,.048,.012);
        const cell=b.end(.783,2.736,s*.482,1);
        cell.plate(0,0,.193,.09,-.014,.021,coachShadow,.016);
        coachLens(cell,0,0,.043,.009,0x81bace);
      }
    }
    return;
  }
  const rear=b.end(-3.006,1.105,0,-1),nose=b.end(3.022,1.33,0,1);
  rear.plate(0,-.215,2.323,.467,-.345,.418,coachRubber,.102,.056);
  rear.plate(0,-.205,1.473,.282,.076,.031,0x485453,.057);
  rear.grill(0,-.206,1.268,.252,.11,4,0x7d8170);
  rear.plate(0,-.483,2.215,.137,-.325,.43,0x404c4d,.031,.026);
  for(const s of [-1,1]){
    const top=b.top(0,1.59,1.371*s),side=b.flank(0,1.289,s*(heavy?2.04:1.946),s);
    top.plate(.189,0,5.531,.777,-.01,.036,body,.081,.013);
    top.grill(-1.187,0,.924,.55,.031,7,0x55605c);
    top.grill(2.218,0,.662,.532,.031,6,0x64726c);
    top.plate(-2.089,0,1.118,.641,0,.105,coachRubber,.054,.03);
    for(const z of [-.295,.295])top.plate(.168,z,1.74,.048,.042,.054,coachMetal);
    for(let i=0;i<6;i++){
      const x=-2.417+i*.95;
      side.plate(x,0,.881,.583,-.028,.051,coachShadow,.061);
      side.plate(x,.002,.833,.534,.025,.057,i%2?body:{stock:heavy?0xb7a079:0x546560,role:'low'},.039,.024);
      side.plate(x,.154,.745,.058,.084,0,accent);
      side.plate(x,-.015,.668,.209,.085,0,0x3e4745,.025);
      if(i===1||i===4)side.numerals(x,-.018,.149,heavy?81:32,.088,coachLight);
      else for(let j=0;j<3;j++)side.stripe(x-.224+j*.161,-.091,.089,.147,.089,.105,coachLight);
      if(b.fine)for(const d of [-1,1]){
        side.bolt(x+.347*d,-.196,.088,.022);
        side.plate(x+.258*d,.255,.126,.069,.09,.028,coachMetal);
      }
    }
    rear.plate(s*1.405,.196,.677,.332,-.067,.169,body,.072,.036);
    rear.plate(s*1.405,.218,.534,.196,.105,.023,coachShadow,.039);
    for(let j=-1;j<2;j++)rear.plate(s*1.405+j*.148,.221,.116,.087,.13,.017,j===1?coachAmber:0xff533b,.011);
    rear.plate(s*1.405,.245,.371,.018,.152,0,0xffcf96);
    rear.grill(s*.778,.063,.77,.247,.037,4,coachMetal);
    rear.plate(s*.931,-.269,.354,.356,.072,.1,body,.05,.024);
    rear.bolt(s*.931,-.283,.175,.064);
    b.tube([[-3.167,.89,s*.97],[-3.294,.835,s*1.065],[-3.303,.664,s*1.045],[-3.297,.641,s*.849],[-3.176,.845,s*.875]],.034,0xb38a51,7);
    nose.plate(s*1.342,.094,.711,.348,.056,.087,coachRubber,.053,.019);
    for(let j=0;j<3;j++){
      const x=s*1.342+(j-1)*.175;
      nose.disk(x,.108,.086,.15,coachMetal,10);
      nose.disk(x,.108,.067,.153,j===2?coachAmber:0xfff1cf,10);
      nose.disk(x-.015,.127,.039,.156,0xfff8ea,8);
    }
    nose.plate(s*1.342,.276,.747,.06,-.074,.243,body,.023,.013);
    for(const x of [-.314,.314])nose.plate(s*1.342+x,.094,.029,.317,.15,.043,coachMetal);
    if(s===1)coachRoll(b,.406,1.794,1.476,1.938,.171,cloth,true);
    else coachCase(b,.316,1.627,-1.441,1.373,.526,.292,0x647066);
  }
  const top=b.top(0,1.684,0);
  top.grill(-2.242,0,.739,1.612,.071,13,0x5d6863);
  top.plate(1.86,0,1.028,1.127,0,.057,body,.128,.033);
  top.plate(1.869,0,.879,.991,.06,.021,coachRubber,.125);
  top.plate(1.871,0,.793,.886,.083,.012,body,.088);
  top.numerals(1.85,0,.458,heavy?81:32,.098,coachLight);
  if(b.fine){
    // Pair of draped braided lines and a central keeper on the rear plate.
    for(const y of [.99,1.058]){
      const path=[];
      for(let i=-5;i<=5;i++){
        const t=i/5;
        path.push([-3.235-.075*(1-t*t),y-.293*(1-t*t),t*.94]);
      }
      b.tube(path,.027,y<1?0x566263:0x818784,5);
    }
    rear.plate(0,-.374,.138,.207,.099,.148,body,.027,.019);
    rear.bolt(0,-.373,.252,.036);
  }
  for(const z of [-1,1])top.grip(1.9,z*.356,.435,.099,.028);
}

function coachWheels(b,c){
  const key=c.model||c.type,aid=c.type==='medic',bug=c.type==='scout';
  const orca=key==='orca',haven=key==='haven',dart=key==='dart';
  const length=orca?5.78:bug?3.98:aid?4.95:5.46;
  const half=length/2,z=bug?1.015:aid?1.17:1.305;
  const radius=bug?.463:.538;
  const body={stock:orca?0xa38b6c:haven?0x969e85:aid?0xb7c7bb:dart?0x49615b:bug?0xbb7631:0x556669,role:'base'};
  const accent=c.team?0xf38556:0x4abbb7;
  const num=({orca:48,haven:17,medic:26,scout:3,dart:57,carrier:64})[key];
  const nose=b.end(half+.123,.835,0,1),tail=b.end(-half-.168,.985,0,-1);
  nose.plate(0,.154,1.003,.39,-.08,.099,body,.054,.014);
  nose.grill(0,.15,.843,.336,.026,5,0x697b7d);
  nose.plate(0,-.183,1.457,.197,-.074,.146,coachRubber,.029,.017);
  nose.plate(0,-.195,.556,.128,.077,0,coachShadow,.019);
  nose.numerals(0,-.199,.091,num,.079,coachLight);
  for(const s of [-1,1]){
    let end=s*z;
    const side=b.flank(0,0,s*(z+.028),s);
    if(b.fine){
      // Double stay, bevelled housing, turn strip and two panes. Both
      // brackets originate inside the cabin edge, following its grade.
      const x=bug?.59:half-.813,y=bug?1.674:1.925,off=z+.274;
      for(const sign of [-1,1]){
        const dy=sign*.128;
        b.tube([[x-.086,y+dy,.766*s*z],[x+.047,y+dy,s*(z+.039)],[x-.058,y+dy*.73,s*off]],.021,coachRubber,6);
      }
      const mirror=b.end(x-.093,y,s*off,-1),cap=b.end(x+.015,y,s*off,1);
      mirror.plate(0,0,.249,.434,-.117,.122,coachRubber,.065,.025);
      cap.plate(0,.004,.217,.379,0,.038,body,.051,.018);
      cap.plate(0,-.027,.198,.043,.042,0,coachAmber,.008);
      mirror.plate(0,.052,.205,.262,.008,0,0x456674,.038);
      mirror.plate(0,.112,.202,.134,.01,0,0x89acb4,.032);
      mirror.plate(0,-.133,.198,.085,.009,0,0x263e49,.026);
      mirror.stripe(-.092,.056,.023,.107,.013,.093,0xd6e7e7);
      mirror.stripe(-.031,-.16,.037,.057,.012,.037,0x7a999c);
    }
    const hx=bug?1.28:1.27;
    const hood=b.top(half-.47,hx,.447*s);
    hood.grill(0,0,bug?.47:.293,.396,.059,5,0x475358);
    if(bug){
      hood.plate(-.178,-s*.309,.144,.082,.021,.027,coachMetal,.02);
      const door=b.flank(-.195,1.09,s*(z+.032),s);
      door.plate(0,0,1.285,.338,0,.053,body,.082,.017);
      door.plate(0,-.052,1.194,.118,.057,0,coachRubber);
      door.numerals(.192,-.052,.095,num,.059,coachLight);
      for(let i=0;i<3;i++)door.stripe(-.413+i*.102,-.101,.075,.097,.06,.062,accent);
      door.grip(-.391,.095,.274,.068,.011);
      const trim=b.flank(-.231,1.52,s*.899,s);
      for(let i of [-1,1]){
        const u=i*.427;
        trim.plate(u,0,.771,.42,0,.027,coachRubber,.083);
        trim.plate(u,0,.692,.357,.028,0,0x243b4a,.068);
        trim.plate(u,.077,.641,.146,.032,0,0x465f69,.051);
        trim.stripe(u-.269,-.079,.053,.155,.037,.197,0x738a8c);
        trim.stripe(u-.183,-.079,.021,.155,.039,.197,0x718387);
      }
    }else{
      const cabin=b.flank(half-1.153,1.743,end*.893,s);
      cabin.plate(0,0,.912,.761,.002,.033,body,.095);
      cabin.plate(0,.078,.796,.529,.036,0,coachShadow,.074);
      cabin.plate(0,.072,.729,.469,.039,0,0x2a4554,.058);
      cabin.plate(0,.181,.679,.191,.043,0,0x5d7884,.042);
      cabin.grip(-.22,-.28,.222,.036,.012);
      // Rear doors and a recessed lower step.
      tail.plate(.47*s,.497,.612,.405,-.048,.079,0x475151,.041,.016);
      tail.plate(.47*s,.49,.539,.343,.033,0,body,.037);
      tail.plate(.47*s,.496,.478,.201,.039,0,0x29393d,.028);
      if(s>0)tail.numerals(.47*s,.483,.14,num,.043,coachLight);
      else for(let j=0;j<3;j++)tail.stripe(-.675+.114*j,.413,.074,.157,.044,.11,accent);
      tail.plate(.464*s,.29,.715,.041,.048,.036,coachMetal);
      tail.grip(.451*s,.744,.286,.018,.022);
      for(const y of [.435,1.23]){
        tail.plate(.903*s,y,.159,.248,0,.052,coachRubber,.031);
        tail.plate(.903*s,y,.081,.217,.056,.031,coachMetal);
        tail.bolt(.903*s,y,.09,.024);
      }
      if(!aid){
        side.plate(-.627*s,1.438,2.966,.318,.146,.068,body,.048,.015);
        side.plate(-.627*s,1.438,2.667,.172,.216,0,coachRubber,.018);
        side.numerals(-.627*s,1.444,.134,num,.221,coachLight);
        for(let i=-1;i<=1;i++)side.stripe(-.627*s-.881+i*.152,1.378,.091,.111,.227,.072,accent);
      }
      // A cargo rack on one side, with hand loops and restrained luggage.
      const rail=s*(z*.631);
      b.tube([[-half+.44,c.h,rail],[-half+.44,c.h+.196,rail],[.374,c.h+.196,rail],[.461,c.h,rail]],.027,coachRubber);
      if(s===1&&!aid)coachRoll(b,-1.082,c.h+.304,rail,1.777,.124,0x7d7859,true);
      if(s===-1&&!aid)coachCase(b,-1.406,c.h+.149,rail,1.166,.429,.227,0x576362);
      if(haven){
        tail.plate(.497*s,1.462,.307,.201,.015,.069,coachRubber,.04);
        tail.disk(.497*s,1.462,.087,.088,coachAmber,9);
      }
    }
    const xs=orca?[-2.11,-.766,.766,2.11]:c.type==='carrier'?[-1.8,0,1.8]:[-length*.336,length*.336];
    for(const wx of xs){
      // Three-sided folded fenders bridge the wheel opening.
      const rim=b.flank(wx,radius,s*(z+.225),s);
      const edge=radius+.094;
      for(let i=0;i<5;i++){
        const a=i*Math.PI/5,t=a+Math.PI/5;
        const at=(theta,r,d)=>rim.at(r*Math.cos(theta),r*Math.sin(theta),d);
        b.quad(at(a,edge,-.157),at(a,edge,.158),at(t,edge,.158),at(t,edge,-.157),body,1);
        b.quad(at(a,edge,.158),at(t,edge,.158),at(t,edge-.065,.176),at(a,edge-.065,.176),coachRubber,1);
        b.quad(at(a,edge-.065,.176),at(t,edge-.065,.176),at(t,edge-.081,.138),at(a,edge-.081,.138),coachMetal,1);
        if(b.fine)rim.bolt(Math.cos((a+t)/2)*(edge*.94-.039),Math.sin((a+t)/2)*(edge*.94-.039),.178,.015);
      }
      if(wx===xs[0]){
        const flap=b.end(wx-radius-.096,.446,s*(z+.162),-1);
        flap.plate(0,0,.441,.531,0,.036,0x22292c,.039);
        flap.plate(0,.182,.399,.055,.039,0,coachMetal);
        for(let i=-1;i<=1;i++)flap.stripe(-.12+i*.096,-.202,.061,.118,.043,.081,0x6a6860);
      }
    }
    nose.plate(s*z*.715,.233,.519,.221,-.08,.133,coachShadow,.052,.022);
    for(let i=0;i<3;i++){
      const ax=s*(z*.715+(i-1)*.142);
      nose.disk(ax,.24,.069,.056,coachMetal,10);
      nose.disk(ax,.24,.056,.061,i===2?coachAmber:0xfff5cc,10);
      nose.disk(ax-.007,.259,.023,.064,0xfffcf4);
    }
    b.tube([[half+.117,.731,s*.673],[half+.265,.598,s*.751],[half+.267,.537,s*.691],[half+.104,.666,s*.611]],.022,coachAmber);
    tail.plate(s*z*.738,-.113,.489,.233,-.041,.083,coachShadow,.033);
    for(let i=-1;i<=1;i++)tail.plate(s*z*.738+.135*i,-.107,.11,.103,.044,.031,i===1?0xf9a842:0xe24327,.017);
    tail.plate(s*z*.738,-.076,.318,.017,.078,0,0xffb799);
  }
  if(bug){
    coachRoll(b,-1.549,1.713,0,1.27,.134,0x727555);
    for(let s of [-1,1])b.tube([[-1.844,1.39,s*.641],[-1.82,1.871,s*.641],[-1.232,1.89,s*.641],[-1.192,1.595,s*.641]],.028,coachRubber);
    if(!dart)coachCase(b,-.39,2.069,.102,.946,.899,.177,0x747967);
    else coachRoll(b,-.989,2.101,0,1.145,.122,0x8e815f);
  }else{
    tail.plate(0,-.371,1.517,.09,.016,.308,coachRubber,.025);
    for(let j=-5;j<=5;j++)tail.plate(j*.122,-.371,.082,.036,.328,0,j%3?coachMetal:coachAmber);
    tail.grip(0,1.36,.41,.035);
  }
}

function coachStation(b,c){
  const top=b.top(0,0,0),stripe=c.team?0xe17944:0x4cb5ad;
  for(let j=0;j<12;j++){
    const a=2*Math.PI*j/12,co=Math.cos(a),si=Math.sin(a);
    const rail=b.face([2.591*co,.209,2.591*si],[si,0,-co],upAxis);
    rail.plate(0,.01,1.132,.304,.008,.072,{stock:0x606966,role:'low'},.056,.027);
    rail.plate(0,.01,.971,.196,.083,0,coachRubber,.024);
    if(j%3){
      for(let i=-2;i<=2;i++)rail.stripe(-.101+i*.148,-.052,.086,.129,.087,.093,coachAmber);
    }else rail.numerals(0,.018,.14,71,.09,coachLight);
    rail.bolt(-.497,0,.091,.034);rail.bolt(.497,0,.091,.034);
    if(b.fine&&j%3===0){
      const pod=b.face([2.324*co,.593,2.324*si],[si,0,-co],upAxis);
      pod.plate(0,0,.513,.216,-.103,.21,coachRubber,.032,.028);
      coachLens(pod,-.115,0,.093,.109,coachAmber);
      coachLens(pod,.115,0,.093,.109,stripe);
      pod.plate(0,.125,.567,.048,-.095,.247,coachMetal,.012);
    }
    top.disk(1.331*co,1.331*si,.109,1.64,stripe,7);
    top.disk(1.331*co,1.331*si,.067,1.651,coachRubber,6);
  }
}

function coachPacket(c,fine,upper){
  // Faction and model are fixed. Per-frame position and rotation never
  // become cache keys, even after a respawn or a vehicle changing hands.
  const key=(c.model||c.type)+'/'+c.team+'/'+fine+'/'+upper;
  if(!coachCache.has(key)){
    const b=coachBuild(fine);
    if(c.fixed)coachStation(b,c);
    else if(c.type==='vector')coachCrawler(b,c,upper);
    else coachWheels(b,c);
    coachCache.set(key,b.pack());
  }
  return coachCache.get(key);
}
// Bake only a small colour buffer per requested finish. The cockpit,
// trim, tyres, safety marks and all geometry stay shared across skins.
function coachColours(pack,coat){
  if(coat===FRONT_LIVERIES.stock)return pack.rgb;
  if(pack.coats.has(coat))return pack.coats.get(coat);
  const rgb=pack.rgb.slice(),p=pack.panels;
  for(let i=0;i<p.length;i+=3){
    const j=p[i],dye=coat[p[i+1]],shade=p[i+2];
    rgb[j]=(dye>>>16)*shade;
    rgb[j+1]=((dye>>8)&255)*shade;
    rgb[j+2]=(dye&255)*shade;
  }
  pack.coats.set(coat,rgb);
  return rgb;
}
function coachStamp(m,pack,coat){
  const {xyz,plane}=pack,hasEye=!!m.eye,rgb=coachColours(pack,coat);
  const ex=m.eyeX,ey=m.eyeY,ez=m.eyeZ;
  const stream=m.count!==undefined;
  if(stream)m.reserve(m.count+xyz.length/9);
  const x=m.ox,y=m.oy,z=m.oz,co=m.cos,si=m.sin,g=m.grade,r=m.roll;
  const dst=m.xyz,ink=m.rgb;
  let p=stream?m.count*9:dst.length,q=p/3;
  for(let i=0,k=0,j=0;i<xyz.length;i+=9,k+=4,j+=3){
    const nx=plane[k],ny=plane[k+1],nz=plane[k+2];
    if(hasEye&&nx*ex+ny*ey+nz*ez<plane[k+3]-.0001)continue;
    for(let o=i;o<i+9;o+=3){
      const u=xyz[o],v=xyz[o+1],w=xyz[o+2];
      dst[p++]=x+u*co-w*si;
      dst[p++]=y+v+u*g+w*r;
      dst[p++]=z+w*co+u*si;
    }
    const a=1+.088*(nx*(co-1)-nz*si)+.094*(nz*(co-1)+nx*si);
    ink[q++]=Math.min(255,rgb[j]*a);
    ink[q++]=Math.min(255,rgb[j+1]*a);
    ink[q++]=Math.min(255,rgb[j+2]*a);
  }
  if(stream)m.count=p/9;
}
// Pack stable texture coordinates for moving paint. Negative U is reserved
// for moving models; the positive facade atlas remains unchanged. Only a
// handful of near, contiguous ranges need uploading each frame.
export function coachPaint(stream,done=false){
  const first=stream.layerStart;
  stream.layerStart=done?-1:stream.count;
  if(stream.count<=first)return;
  const ranges=stream.paintRuns,i=stream.paintCount++;
  const f=ranges[i]??(ranges[i]={});
  f.start=first*3;f.end=stream.count*3;
  f.x=stream.ox;f.y=stream.oy;f.z=stream.oz;f.co=stream.cos;f.si=stream.sin;
  f.grade=stream.grade;f.roll=stream.roll;
}

export function paintVehicleUV(batch,uv){
  const pos=batch.xyz,dst=uv.array;
  const old=uv.coated??[];
  let first=Infinity,last=-1;
  for(let i=0;i<old.length;i+=2){
    const l=old[i],r=old[i+1];
    dst.fill(0,l,r);
    if(l<first)first=l;if(r>last)last=r;
  }
  old.length=0;uv.coated=old;
  for(let i=0;i<batch.paintCount;i++){
    const run=batch.paintRuns[i],{start,end,x,y,z,co,si,grade,roll}=run;
    let j=2*start;
    if(j<first)first=j;if(2*end>last)last=2*end;
    old.push(j,2*end);
    for(let k=3*start;k<3*end;k+=3){
      const dx=pos[k]-x,dz=pos[k+2]-z;
      const u=dx*co+dz*si,w=dz*co-dx*si;
      // Use both orthogonal axes on the horizontal faces as well.
      dst[j++]=-16384+1024*(u+.563*w);
      dst[j++]=-12288+1024*(pos[k+1]-y-u*grade-w*roll+.341*w);
    }
  }
  uv.clearUpdateRanges();
  if(last>first){uv.addUpdateRange(first,last-first);uv.needsUpdate=true;}
}

export function coachFinish(m,c,quality,coat=FRONT_LIVERIES.stock){
  const fine=quality>1;
  coachStamp(m,coachPacket(c,fine,false),coat);
  if(c.type!=='vector'||c.fixed)return;
  const g=m.grade,r=m.roll,heading=c.turret??c.yaw,a=heading-c.yaw;
  const co=Math.cos(a),si=Math.sin(a);
  m.setOrigin(c.x,c.y,c.z,heading,g*co+r*si,r*co-g*si);
  coachStamp(m,coachPacket(c,fine,true),coat);
  m.setOrigin(c.x,c.y,c.z,c.yaw,g,r);
}
