// ORBIT / Offshore infrared observatory. All moving scenery lives above or
// outside navigable space. The upper sky is rendered in one background pass.
export const orbitSky=`
  float east=dot(v.xz,vec2(-.87,-.49))*.5+.5;
  vec3 base=mix(vec3(.21,.39,.61),horizon,east);
  sky=mix(base,mix(vec3(.098,.23,.45),vec3(.26,.20,.43),east),smoothstep(.0,.19,h));
  sky=mix(sky,topColor,smoothstep(.08,.76,h));
  sky+=vec3(.76,.32,.113)*pow(max(0.,dot(v,normalize(vec3(-.87,.095,-.49)))),23.);
  vec2 coord=v.xz/max(.25,h+.23);
  vec2 drift=coord*vec2(.13,.43)+vec2(time*.0017,0.);
  float fog=dot(vec3(texture2D(noiseMap,drift).r,texture2D(noiseMap,drift*2.).r,texture2D(noiseMap,drift*4.).r),vec3(.56,.28,.16));
  sky+=smoothstep(.49,.65,fog)*(.5+.5*east)*vec3(.255,.147,.204)*(1.-smoothstep(.07,.32,h));
  vec2 cell=v.xz/(h+.52)*116.;
  vec2 u=fract(cell)-.5;
  float r=texture2D(noiseMap,(floor(cell)+.5)/512.).g;
  sky+=vec3(.97,.98,1.)*smoothstep(.79,.91,r)*(1.-smoothstep(.04,.195,length(u)))*smoothstep(.15,.6,h);
  float lat=v.x*2.9+v.z*.9;
  float wave=.36+.08*sin(2.3*lat+.05*time)+.1*sin(lat-.02*time+1.5)+.026*cos(lat*4.);
  float dh=h-wave+.066*(fog-.5);
  float veil=(.16+.84*smoothstep(.29,.65,texture2D(noiseMap,vec2(.36*lat+time*.004,h*.063)).r));
  sky+=mix(vec3(.023,.64,.45),vec3(.143,.129,.57),smoothstep(-.03,.225,dh))*
    veil*smoothstep(-.046,.011,dh)*exp(-abs(dh)*8.)*(.26+.66*smoothstep(-.83,.1,-v.z));
  vec3 moon=normalize(vec3(.556,.474,-1.));
  float radius=length(v-moon);
  float disk=1.-smoothstep(.057,.059,radius);
  float terminator=smoothstep(.058,.065,length(v-normalize(moon+vec3(.026,.026,.023))));
  sky+=vec3(.45,.58,.92)*exp(-13.*radius)*.86;
  sky=mix(sky,mix(vec3(.12,.205,.414),vec3(1.38,1.28,1.2),terminator),disk);
`;

export function paintOrbitSign(c,name,bg,fg){
 const [code,caption]=name.split('/');
 c.fillStyle=c.strokeStyle=fg;
 if(code==='ORBIT'){
  c.beginPath();c.lineWidth=6;c.arc(48,62,27,0,2*Math.PI);c.stroke();
  c.beginPath();c.lineWidth=3;c.ellipse(48,62,43,11,-.61,0,Math.PI*2);c.stroke();
  c.beginPath();c.arc(23,84,4.5,0,Math.PI*2);c.fill();
  c.textAlign='left';c.font='900 47px Arial';c.fillText('ORBIT',96,56,146);
  c.font='700 13px Arial';c.fillText('OBSERVATORY   /   05',96,90,146);
  return;
 }
 c.font='900 98px Arial';c.textAlign='center';c.fillText(code,49,68,82);
 c.fillRect(100,27,2,74);c.textAlign='left';c.font='800 24px Arial';
 c.fillText(caption||'STATION',114,50,134);
 c.fillRect(114,73,80,3);
 for(let j=0;j<4;j++)c.fillRect(114+j*5,83,2,7);
 c.font='bold 10px Arial';c.fillText('O R B I T   /   0 5',141,87,91);
}

export function paintOrbitDeck(c,rect,level){
 const tau=Math.PI*2;
 rect(0,0,108,108,'#566277');
 for(let i=-14;i<14;i++)for(let j=-14;j<14;j++){
  const x=i*4+2,z=j*4+2;
  rect(x,z,3.96,3.96,(j*377+i*41)%5?'#8794a4':'#8797ac');
  rect(x,z+1.93,3.93,.04,'#becbd7');
  for(const s of [-1,1]){
   rect(x+s*1.77,z+1.76,.19,.054,'#546277');
   rect(x+s*1.77,z-1.76,.19,.054,'#546277');
  }
 }
 function path(color,line,w){
  c.beginPath();c.strokeStyle=color;c.lineWidth=w;
  for(const [x,z] of line)c.lineTo(x,z);c.stroke();
 }
 for(const side of [-1,1]){
  const accent=side<0?'#ff996e':'#68e0e8';
  // The two continuous wayfinding tracks lead from the docks to the A/B courts.
  const tie=[[side*3,51],[side*3,46],[side*10,39],[side*10,31],[side*15,26],[side*21,26],[side*25,22],[side*25,-10],[side*21,-14],[side*21,-16],[side*25,-20],[side*25,-30],[side*19,-36],[side*19,-42],[side*12,-49],[side*12,-51]];
  c.lineJoin='round';path('#526078',tie,.49);path(accent,tie,.23);
  for(const z of [-46,46]){
   c.save();c.translate(side*9,z);c.rotate(z>0?0:Math.PI);
   c.fillStyle='#e9f2f6';c.textAlign='center';c.font='800 1.32px Arial';
   c.fillText(z>0?'S  /  05':'N  /  01',0,.4,4.8);c.restore();
  }
  for(const s of [-1,1]){
   const z=29*s,x=side*2.73;
   for(let k=-6;k<=6;k++){
    rect(x,z+k*.93,.28,.66,'#eae1c6');
    rect(42*side,s*43+k*.92,.94,.13,'#cdd0cb');
   }
  }
  for(const z of [-37,-12,12,37]){
   for(let n=0;n<15;n++)rect(39.7*side,z+n*.28,1.9,.087,'#49576d');
   rect(38.72*side,z+1.95,.09,4.2,accent);
  }
 }
 c.save();c.translate(0,0);
 for(const r of [4.66,5.33,7.25]){
  c.beginPath();c.strokeStyle='#e2eef5';c.lineWidth=r===5.33?.1:.05;c.arc(0,0,r,0,tau);c.stroke();
 }
 for(let j=0;j<72;j++){
  c.rotate(tau/72);rect(0,5.02,j%6?.052:.135,j%6?.187:.51,'#e4f4fa');
  if(!(j%6))rect(0,6.97,.078,.35,'#e4f4fa');
 }
 c.restore();
 for(const {x,z,w,d,type} of level.solids){
  if(type!=='pod'&&type!=='beacon')continue;
  c.save();c.translate(x,z);c.lineWidth=.09;c.strokeStyle='#f6d78f';
  c.strokeRect(-w/2-.27,-d/2-.27,w+.54,d+.54);c.restore();
 }
}

export function buildOrbit({T,root,level,geo,styles,put,block,beam,badge,glow,faces,random}){
 const pi=Math.PI,tau=2*pi,{sin,cos}=Math;
 const slab=0xdce3e8,cream=0xfef4dc,iron=0x35445d,rubber=0x19283e,glass=0x254360,
       cyan=0x50eeff,amber=0xffb878,red=0xed6746,teal=0x06879c,white=0xdeffff;
 const west=['#9f4128','#fff2d6'],east=['#095277','#bafaff'],logo=['#152d44','#e6f8ff'];
 const deck=(x,y,z,r,h,c,t='metal')=>put('drum',x,y,z,r,h,r,c,t);
 const ring=(x,y,z,r,thick,c,t='metal',rot=0)=>put('rim',x,y,z,r,thick,r,c,t,rot);
 const spot=(x,y,z,r,c)=>{put('orb',x,y,z,r,r,r,c,'unlit');glow(x,y,z,r*4,c,.72);};
 // A unit ring with independent tube height, for trim and tracking rails.
 geo.rim=new T.TorusGeometry(.5,.012,5,48);
 geo.rim.rotateX(-pi/2);geo.rim.scale(1,32,1);geo.rim.computeVertexNormals();
 const dishProfile=[];
 for(let k=0;k<8;k++){const u=k/7;dishProfile.push(new T.Vector2(u*.5,.214*u*u));}
 dishProfile.push(new T.Vector2(.503,.195),new T.Vector2(.396,.097),new T.Vector2(.23,.016),new T.Vector2(0,-.052));
 geo.dish=new T.LatheGeometry(dishProfile.reverse(),32);
 const dome=new T.IcosahedronGeometry(.5,2);
 geo.geodesic=dome;
 function antenna(x,h,z,R,heading){
  const axis=new T.Quaternion().setFromEuler(new T.Euler(.73,heading,0,'YXZ'));
  const center=new T.Vector3(x,h+R*.46+.6,z);
  const at=(u,v,w)=>new T.Vector3(u*R,v*R,w*R).applyQuaternion(axis).add(center).toArray();
  deck(x,h+.16,z,R*.62,.34,iron);ring(x,h+.33,z,R*.57,.085,cyan,'unlit');
  deck(x,h+.46,z,R*.36,.42,slab);
  for(const s of [-1,1]){
   const toe=[x+s*R*.126*cos(heading),h+.53,z-s*R*.126*sin(heading)];
   beam(toe,at(s*.143,-.014,0),.148*R,iron,'fine','box',R*.084);
   beam(toe,at(0,-.032,0),.06*R,teal);
  }
  put('dish',...at(0,0,0),R,R,R,cream,'metal',axis);
  ring(...at(0,.215,0),R,R*.034,iron,'fine',axis);
  ring(...at(0,.243,0),R*.98,R*.008,white,'unlit',axis);
  for(let i=0;i<12;i++){
   const a=i*tau/12,u=cos(a),v=sin(a);
   beam(at(.495*u,.19,.495*v),at(.17*u,-.038,.17*v),.018*R,iron,'fine','rod');
   if(i%3===0)beam(at(.45*u,.17,.45*v),at(0,.51,0),.012*R,iron,'fine','rod');
  }
  put('rod',...at(0,.513,0),R*.082,R*.16,R*.082,red,'fine',axis);
  spot(...at(0,.602,0),R*.046,amber);
 }
 function observatory(x,h,z,r){
  deck(x,h+.31,z,r,.69,iron);deck(x,h+.77,z,r*.97,.27,cream);
  deck(x,h+.972,z,r*.96,.135,teal);ring(x,h+.96,z,r*.99,.105,cyan,'unlit');
  put('geodesic',x,h+.817,z,r,r*.87,r,slab,'metal');
  for(let s=-1;s<=1;s+=2){
   for(let j=0;j<11;j++){
    const t=j*pi/11;
    const pos=a=>[x+s*r*.093,h+.817+sin(a)*r*.421,z+cos(a)*r*.492];
    beam(pos(t),pos(t+pi/11),r*.032,iron,'fine','box',r*.052);
    if(s>0)beam(pos(t).map((a,i)=>i?a:x),pos(t+pi/11).map((a,i)=>i?a:x),r*.17,glass,'glass','box',r*.037);
   }
  }
  spot(x,h+.865+r*.43,z,.17,red);
 }
 function mast(x,h,z,L){
  deck(x,h+.4,z,1.2,.8,iron);
  for(let i=0;i<3;i++){
   const a=i*tau/3,end=[x,h+L,z],start=[x+.44*cos(a),h+.68,z+.44*sin(a)];
   beam(start,end,.117,slab,'fine','rod');
   if(i<2)put('rod',x,h+L*(.36+.23*i),z,1.22,.24,1.22,i?iron:red,'fine');
  }
  beam([x,h+.26,z],[x,h+L+1.8,z],.084,iron,'fine','rod');spot(x,h+L+1.8,z,.21,red);
 }

 // A two-story colour ribbon joins the windows across the open tunnel.
 function facade(b,base=0,gallery=null){
  const {x,z,w,d,h}=b,W=x<0||x===0&&z<0,trim=W?red:teal,lamp=W?amber:cyan;
  const skin=W?cream:slab,sign=W?west:east;
  const band=h-base;
  block(x,base+band/2,z,w,band,d,iron);
  block(x,h-.19,z,w+.34,.38,d+.34,skin);
  block(x,h-.452,z,w+.22,.087,d+.22,trim);
  block(x,h-1.22,z,w+.018,1.28,d+.018,glass,'glass');
  block(x,h-2.03,z,w+.11,.28,d+.11,skin);
  const court=z<-9&&z>-27;
  const id=court?(W?'A/SPECTRUM':'B/SIGNAL'):Math.abs(x)>25?(W?'W/LAB  03':'E/DISH  02'):(W?'W/RESEARCH':'E/SIGNAL');
  faces(b,({part,at,text,j,span})=>{
   const front=gallery?!!(j%2)===gallery.alongX:span>=Math.min(7.5,Math.max(w,d));
   const bays=Math.max(2,Math.round(span/2.7));
   // Independently breakable bays inside the structural mullions.
   for(let i=0;i<bays;i++){
    const width=(span-.14)/bays,u=(i+.5-bays/2)*width;
    if(Math.abs(u)<1.46&&span>4.5)continue;
    part(u,h-1.22,.017,width-.13,1.14,.024,glass,'glass');
   }
   for(let i=0;i<=bays;i++)part((i/bays-.5)*(span-.14),h-1.22,.044,.125,1.4,.117,iron,'fine');
   part(0,h-.592,.093,span-.28,.06,.073,lamp,'unlit');
   part(0,h-1.86,.063,span,.131,.092,iron,'fine');
   part(0,h-1.792,.091,span-.12,.028,.155,slab,'fine');
   part(0,h-.661,.054,span-.12,.045,.082,iron,'fine');
   for(let k=1;k<bays;k++){
    const u=(k/bays-.5)*(span-.14);
    part(u,h-1.755,.115,.136,.081,.031,trim,'fine');
   }
   for(const side of [-1,1]){
    const u=side*(span*.5-.42);
    part(u,h-1.27,.13,.55,1.78,.23,skin);
    part(u,h-1.26,.254,.063,1.05,.026,trim,'fine');
   }
   if(gallery&&!front)return;
   const face=!!(j%2);
   if((W&&face)||(!W&&!face)){
    const height=h-2.25-Math.max(base,2.37);
    if(height>.24){
     part(0,h-2.317,.112,span+.19,.15,.324,iron,'fine');
     part(0,h-2.381,.29,span*.85,.042,.05,lamp,'unlit');
    }
    const offset=span/2-.705;
    for(const s of [-1,1]){
     part(s*offset,h-.21,.284,.85,.43,.34,iron,'fine');
     part(s*offset,h-.25,.485,.49,.13,.087,lamp,'unlit');
    }
   }
   if(front&&span>5){
    const title=gallery?'ORBIT':id;
    part(0,h-1.24,.14,3.15,1.18,.198,rubber,'fine');
    text(0,h-1.24,.248,3.04,1.08,title,...(title==='ORBIT'?logo:sign),'orbit');
   }else if(span>4.5)text(0,h-1.22,.132,2.72,.91,'ORBIT',...logo,'orbit');
  });
 }
 function baseFloor(b,stop,pier=false){
  const {x,z,w,d}=b,W=x<0,trim=W?red:teal,light=W?amber:cyan;
  const H=stop-.71;
  const site=b.z<-10&&b.z>-25&&!pier;
  block(x,stop/2,z,w,stop,d,rubber);
  block(x,.27,z,w+.064,.54,d+.064,iron);
  faces(b,({span,part,j,text,at})=>{
   const count=Math.max(1,Math.round(span/2.37)),len=(span-.16)/count;
   const door=!pier&&span>5.1&&(j===0||j===2),outside=j%2?x*(j===1?-1:1)>0:z*(j===0?-1:1)>0;
   for(let i=0;i<count;i++){
    const u=(i+.5-count*.5)*len;
    if(door&&i===Math.floor(count/2)){
     part(u,1.64,.03,len-.07,2.31,.07,iron);
     part(u,1.65,.092,len*.67,.38,.038,glass,'glass');
     part(u,2.858,.07,len,.062,.07,light,'unlit');
     part(u,1.58,.08,.046,2.21,.018,rubber,'fine');
     part(u,1.22,.083,len*.84,.062,.029,cream,'fine');
     if(len>1.95)text(u,2.28,.099,1.1,.32,'SERVICE','#202f45','#bcd7e0','flat');
    }else{
     const colored=(i===0&&j%2===1)||(i===count-1&&j%2===0);
     part(u,.566+H/2,.045,len-.035,H,.105,colored?trim:slab);
     if(colored&&len>1.6&&outside)text(u,1.96,.103,1.47,1.22,site?(W?'A':'B'):W?'03':'02','#10243500','#ebf5fe','flat');
     else if(!pier&&len>1.53&&!colored&&!(j%2&&u<0&&span>5.5)){
      part(u,1.83,.117,len-.34,1.19,.066,iron);
      part(u,1.83,.157,len-.48,1.04,.026,glass,'glass');
      part(u,2.409,.16,len-.4,.026,.05,light,'unlit');
      part(u,1.21,.135,len-.28,.065,.14,iron);
     }else if(i===1&&len>1.55){
      for(let k=0;k<4;k++)part(u,.83+k*.082,.106,len*.63,.041,.028,iron,'fine');
     }
    }
   }
   if(!pier&&span>4.45){
    const u=span*.5-.386;
    part(u,1.723,.161,.152,2.463,.146,iron,'fine');
    part(u,2.16,.259,.061,1.02,.034,light,'unlit');
    if(j%2===1&&span>5.5){
     const strip=-span*.19;
     part(strip,1.61,.13,1.34,1.22,.078,rubber,'fine');
     text(strip,1.71,.174,1.18,.807,W?'IR  /  3':'UV  /  2','#233854','#adf7f2','poster');
     part(strip,1.146,.184,1.01,.055,.04,light,'unlit');
    }
   }
   part(0,.51,.083,span,.091,.063,trim,'fine');
   part(0,stop-.066,.06,span,.145,.134,rubber,'fine');
  });
 }
 // Roof fins borrow the station palette. Spacing keeps a clear edge against the sky.
 function fins(b){
  const {x,z,w,d,h}=b,side=Math.sign(x),a=side*.41;
  for(const s of [-1,1]){
   const X=x+s*w*.31;
   beam([X,h,z],[X,h+1.21,z],.146,iron);
   block(X,h+1.035,z,w*.514,.14,d*.77,iron,'fine',[a,0,0]);
   for(let j=-2;j<=2;j++){
    const u=j*d*.145;
    block(X,h+1.153-u*sin(a),z+u*cos(a),w*.496,.077,d*.132,0x28567f,'glass',[a,0,0]);
    block(X,h+1.197-u*sin(a),z+u*cos(a),.036,.028,d*.134,slab,'fine',[a,0,0]);
   }
  }
 }
 function gallery(g){
  const {main:b, wings,open,alongX}=g,{x,z,h,w,d}=b,H=open.bottom;
  for(const wing of wings)baseFloor(wing,H,true);
  const middle=b;
  // Only the lintel crosses the walkable middle. The roof above is continuous.
  facade(middle,H,g);
  const half=(alongX?w:d)/2,span=g.gap,yaw=alongX?pi/2:0;
  const putCross=(u,y,v,W,H,D,c,t='fine')=>block(open.x+u*cos(yaw)+v*sin(yaw),y,open.z-u*sin(yaw)+v*cos(yaw),W,H,D,c,t,yaw);
  const lamp=x<0||x===0&&z<0?amber:cyan;
  for(let i=-2;i<=2;i++){
   putCross(0,H-.046,i*half*.39,span,.089,.16,iron);
   putCross(0,H-.098,i*half*.39,span*.59,.022,.116,white,'unlit');
   for(const s of [-1,1])putCross((span/2-.072)*s,H*.5,i*half*.39,.103,H,.15,iron);
  }
  for(const s of [-1,1]){
   putCross(s*(span/2-.117),.226,0,.034,.081,half*2,lamp,'unlit');
   putCross(s*(span/2-.117),H-.22,0,.05,.096,half*2,lamp,'unlit');
   const a=s>0?yaw:yaw+pi;
   const side=sign=>[open.x+(half+.136)*sin(a)+sign*cos(a),open.z+(half+.136)*cos(a)-sign*sin(a)];
   const [X,Z]=side(0);
   const label=x===0?(z>0?'S/DOCK':'N/ARRAY'):x<0?(x<-26?'A/SPECTRUM':'A/WEST LAB'):(x>26?'B/RECEIVER':'B/EAST LAB');
   badge(X,H+.474,Z,2.85,.86,a,label,...(x===0?logo:x<0?west:east),'orbit');
   for(const k of [-1,1]){
    const [X,Z]=side((span/2+.157)*k);
    block(X,1.84,Z,.221,3.66,.143,rubber,'fine',a);
    block(X+.09*sin(a),1.98,Z+.09*cos(a),.095,2.58,.048,lamp,'unlit',a);
    glow(X+.16*sin(a),2.91,Z+.16*cos(a),1.1,lamp,.39);
   }
  }
  if(x===0)observatory(x,h,z,7.38);
  else if(Math.abs(x)>26)antenna(x,h,z,8.85,x<0?1.63:-1.63);
  else if(x<0)observatory(x,h,z-1.75,8.75);
  else antenna(x,h,z-1,7.2,-1.04);
 }
 function pod(b){
  const {x,h,z,w,d,type}=b,large=type==='beacon',trim=x<0?red:teal,light=x<0?amber:cyan;
  put('bevel',x,h/2,z,w,h,d,iron);
  put('bevel',x,h*.54,z,w+.013,h*.71,d+.013,large?trim:slab);
  block(x,h-.094,z,w-.18,.184,d-.18,large?cream:iron);
  faces(b,({part,span,text})=>{
   part(0,h*.54,.021,span-.21,.132,.048,rubber,'fine');
   for(const i of [-1,1]){
    const u=(span/2-.284)*i;
    part(u,h*.499,.039,.138,h*.94,.104,iron,'fine');
    part(u,h*.68,.095,.084,h*.28,.026,large?white:trim,'unlit');
    part(u,.206,.098,.093,.107,.025,light,'unlit');
   }
   if(span>2.45)text(0,h*.735,.028,1.17,.41,large?'ORBIT':'05   /   OBS',...(large?logo:x<0?west:east),large?'orbit':'flat');
   if(large)part(0,h*.54,.049,span*.412,.045,.017,light,'unlit');
  });
 }
 function border(b){
  const {x,z,w,h,d}=b;
  const span=Math.max(w,d),n=Math.round(span/4);
  const yaw=w>d?(z>0?pi:0):(x>0?-pi/2:pi/2);
  const wall=(u,y,out,W,H,D,c,t='fine')=>block(x+u*cos(yaw)+out*sin(yaw),y,z-u*sin(yaw)+out*cos(yaw),W,H,D,c,t,yaw);
  wall(0,h*.48,0,span,h*.96,2,iron);
  wall(0,h-.076,0,span,.152,2.02,slab);
  wall(0,h-.261,.976,span,.091,.092,cyan,'unlit');
  for(let i=0;i<n;i++){
   const u=(i+.5)*span/n-span/2;
   wall(u,h*.45,.965,span/n-.065,.8,.13,i%5===0?teal:slab,'metal');
   if(i%4===0){
    wall(u,h+.211,-.229,.372,.456,.474,iron);
    wall(u,h+.426,-.229,.29,.167,.39,amber,'unlit');
   }
  }
 }
 for(const b of level.solids){
  const {x,z,w,d,h,type}=b;
  if(type==='wall')border(b);
  else if(type==='building'){
   const H=h-2.21;baseFloor(b,H);facade(b,H);
   if(Math.abs(x)>=28&&Math.abs(z)>25&&x*z>0)observatory(x,h,z,Math.min(w,d)*.96);
   else if((Math.abs(x)>=30&&Math.abs(z)<29)||x===12)fins(b);
   else if(h>=8)antenna(x,h,z,6.8,x<0?.92:2.51);
   else{
    const W=Math.min(3.9,w*.68);
    block(x,h+.458,z,W,.91,d*.49,iron,'fine');
    block(x,h+.89,z,W+.12,.111,d*.51,slab,'fine');
    for(let k=1;k<5;k++)block(x,h+.19*k,z,W+.028,.065,d*.497,rubber,'fine');
    if((Math.abs(x)+Math.abs(z))%3===0||x===-10)mast(x+.29*w,h,z+.314*d,5.2);
   }
  }else if(type==='pod'||type==='beacon')pod(b);
 }
 for(const g of level.galleries)gallery(g);
 // A shallow ring of islands sits behind the deck. Thin luminous reflections
 // come from the surface shader, with no additional reflection render target.
 const ocean=new T.Mesh(new T.RingGeometry(41,158,96),new T.ShaderMaterial({
  uniforms:{t:{value:0}},side:T.DoubleSide,
  vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   uniform float t;varying vec2 v;
   void main(){
    vec2 off=v-vec2(cameraPosition.x,-cameraPosition.z);
    float d=length(off);
    float a=sin(v.x*1.41+v.y*3.1+t*.37)+sin(v.y*8.3+v.x*.17+t);
    float b=sin(v.x*2.11+sin(v.y+t*.12)+t*.22);
    float glint=max(0.,dot(normalize(off),vec2(-.87,.49)));
    vec3 sea=mix(vec3(.037,.2,.35),vec3(.31,.365,.517),smoothstep(1.,85.,d));
    sea+=vec3(.94,.475,.28)*pow(glint,21.)*(.32+.35*a);
    sea+=vec3(.17,.26,.32)*smoothstep(1.49,2.73,a+b);
    gl_FragColor=vec4(sea,1.);
    #include <colorspace_fragment>
   }`
 }));
 ocean.rotation.x=-pi/2;ocean.position.y=-2.8;root.add(ocean);
 for(let i=0;i<37;i++){
  const a=i*tau/37,r=98+random()*33,H=5+random()*18;
  const x=r*cos(a),z=r*sin(a);
  put('bush',x,-11,z,37+random()*29,15+H,35+random()*24,0x41547b,'far');
  if(i%3===1){
   block(x,H*.17,z,6.5,3+H*.52,6.5,0x68819b,'far');
   block(x,H*.48,z,7.54,2.8,7.54,0xeacbb7,'far');
   mast(x,H*.48+1.4,z,9+5*random());
  }
 }
 for(let n=0;n<8;n++){
  const a=n*tau/8,x=cos(a)*74,z=sin(a)*84;
  block(x,1,z,15,7.8,14,iron,'far');block(x,4.64,z,16,1.2,15,slab,'far');
  if(n%2===0)antenna(x,5.16,z,17.6,pi/3-a);
  else observatory(x,5.21,z,12.8);
 }

 // A tracking cradle sits inside the exact same base footprint as the map.
 const core=level.solids.find(b=>b.type==='orrery');
 const {w,h,d}=core;
 put('bevel',0,h/2,0,w,h,d,iron);
 block(0,.183,0,w+.04,.215,d+.04,teal,'fine');
 block(0,h-.195,0,w+.05,.112,d+.05,cyan,'unlit');
 faces(core,({span,part,text,at})=>{
  for(const k of [-1,1]){
   part(k*2.22,1,.095,.69,1.94,.225,slab);
   part(k*2.22,.87,.213,.28,.56,.038,rubber,'fine');
   part(k*2.22,.868,.238,.188,.31,.021,cyan,'unlit');
   glow(...at(k*2.22,.9,.32),1.13,cyan,.38);
  }
  part(0,1.065,.031,3.64,1.24,.094,rubber);
  text(0,1.045,.084,2.73,1.042,'ORBIT',...logo,'orbit');
 });
 deck(0,h+.068,0,5.33,.162,rubber);
 for(const r of [2,3.8,4.93])ring(0,h+.16,0,r,.092,r===3.8?teal:cyan,'unlit');
 for(let i=0;i<24;i++){
  const a=i*tau/24;
  block(2.22*sin(a),h+.196,2.22*cos(a),.092,.114,.29,i%3?slab:amber,i%3?'fine':'unlit',a);
 }
 const center=new T.Group();center.position.y=h+3.34;root.add(center);
 const shell=new T.Group();center.add(shell);
 // A luminous celestial globe with an analytic day/night rim and latitude
 // grid. Only three hoops and the sphere need a new transform each frame.
 const sphere=new T.Mesh(new T.SphereGeometry(1.757,48,32),new T.ShaderMaterial({
  vertexShader:`
   varying vec3 n;varying vec3 v;varying vec3 p;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    v=-view.xyz;n=normalMatrix*normal;p=normal;
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   varying vec3 n;varying vec3 v;varying vec3 p;
   void main(){
    vec3 pos=normalize(p);
    float x=atan(pos.x,pos.z)*3.819719;
    float y=asin(clamp(pos.y,-1.,1.))*3.819719;
    vec2 grid=abs(fract(vec2(x,y)+.5)-.5);
    grid=grid/max(fwidth(vec2(x,y)),vec2(.001));
    float stripe=1.-smoothstep(.04,1.15,min(grid.x,grid.y));
    float rim=1.-max(0.,dot(normalize(n),normalize(v)));
    float land=sin(pos.x*10.4+sin(pos.z*13.))+sin(pos.z*6.1+pos.x*1.8)+cos(pos.y*14.5+pos.z*3.7);
    float plate=smoothstep(.19,.24,land);
    float lines=.7+.3*sin(y*62.831);
    vec3 ink=mix(vec3(.024,.088,.29),vec3(.018,.54,.77)*lines,plate);
    ink+=vec3(.12,.81,1.)*(.49*stripe+pow(rim,2.)*1.89);
    ink+=vec3(.175,.32,.57)*max(0.,pos.y);
    gl_FragColor=vec4(ink,1.);
    #include <colorspace_fragment>
   }`
 }));
 shell.add(sphere);shell.rotation.z=-.34;
 const hoops=[];
 for(const [radius,angle,tilt,color] of [[2.09,.54,.26,0xb4feff],[2.47,.93,-.51,0xffb26e],[2.91,-.79,.67,0x61fff7]]){
  const r=new T.Group();r.rotation.set(angle,0,tilt,'YXZ');center.add(r);hoops.push(r);
  const hoop=new T.Mesh(new T.TorusGeometry(radius,.031,5,96),new T.MeshBasicMaterial({color}));
  r.add(hoop);
  const bead=new T.Mesh(geo.orb,hoop.material);bead.scale.setScalar(.333);bead.position.set(radius,0,0);hoop.add(bead);
 }
 glow(0,h+.37,0,5.9,cyan,.58);glow(0,h+3.34,0,10.41,cyan,.16);
 return t=>{
  ocean.material.uniforms.t.value=t;
  sphere.rotation.y=-.159*t;
  center.position.y=h+3.34+.111*sin(t*.82);
  for(let j=0;j<hoops.length;j++){
   const r=hoops[j];
   r.rotation.y=.304*sin(t*.41+j)+j*.325;
   r.children[0].rotation.z=(j===1?-1:1)*(.42-.088*j)*t+j*2.15;
  }
 };
}
