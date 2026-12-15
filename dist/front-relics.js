// Floating collectibles for Saltwind. Each design uses a lathed ceramic
// shell and a second inlaid colour. The same profiles feed both viewers.
function relicProfile(m,rows,n){
  const a=Math.PI*2/n;
  for(let j=0;j<n;j++){
    const p=a*j,q=p+a;
    const pt=(u,r,y)=>m.pos(Math.cos(u)*r,y,Math.sin(u)*r);
    for(let k=1;k<rows.length;k++){
      const [y,r]=rows[k-1],[Y,R,col,gain=1]=rows[k];
      const l=.83+.19*Math.cos(q-.71)+Math.max(-.17,Math.min(.25,(r-R)*8));
      m.quad(pt(p,r,y),pt(q,r,y),pt(q,R,Y),pt(p,R,Y),col,l*gain);
    }
  }
}

export function saltOrbCase(m,full){
  const steel=0x354c60,edge=0xb9c5c4,amber=0xffba37,dark=0x17202c;
  if(!full){
    relicProfile(m,[[-.165,0],[-.1,.15,steel],[-.046,.175,dark],[.036,.175,amber],[.121,.14,steel],[.167,0,edge]],7);
    return;
  }
  relicProfile(m,[[-.176,0],[-.176,.082,dark],[-.163,.113,edge],[-.145,.123,steel],
    [-.121,.142,steel],[-.103,.154,dark],[-.075,.166,steel],[-.057,.171,amber],
    [-.045,.177,dark],[-.037,.184,edge],[-.029,.186,steel],[.033,.186,amber,1.32],
    [.041,.184,steel],[.048,.182,edge],[.059,.162,dark],[.088,.154,steel],
    [.138,.128,steel],[.147,.111,edge],[.15,.077,dark],[.162,.064,amber],[.166,0,0xfff2ba]],20);
  const point=(i,r,y)=>[Math.cos(i)*r,y,Math.sin(i)*r];
  for(let j=0;j<10;j++){
    const a=j*Math.PI*.2;
    m.beam(point(a,.162,.062),point(a,.131,.136),.009,edge);
    m.beam(point(a,.19,.034),point(a,.19,-.033),.014,dark);
    m.beam(point(a,.16,-.108),point(a,.12,-.157),.014,dark);
    m.beam(point(a+.18,.169,.063),point(a+.43,.169,.063),.006,j%2?dark:amber);
    m.beam(point(a+.26,.194,.012),point(a+.37,.194,-.012),.007,0xfffcdb);
  }
}
export function saltArcCore(m,full=true,t=0){
  const blue=0x39d8fc,pale=0xbeffff,navy=0x172941,iron=0x495e70,silver=0x9eacbb,gold=0xf7a64e;
  // The three iris crescents float separately around a bright prism.
  const P=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  const Q=(a,r,y)=>m.pos(...P(a,r,y));
  const sweep=(a,b,r,R,y,h,c,steps)=>{
    for(let i=0;i<steps;i++){
      const u=a+(b-a)*i/steps,v=a+(b-a)*(i+1)/steps;
      const light=.88+.2*Math.cos(u-.82);
      m.quad(Q(u,R,y),Q(v,R,y),Q(v,R,y+h),Q(u,R,y+h),c,light);
      m.quad(Q(u,r,y+h),Q(v,r,y+h),Q(v,r,y),Q(u,r,y),c,.56);
      m.quad(Q(u,r,y+h),Q(v,r,y+h),Q(v,R,y+h),Q(u,R,y+h),c,1.15);
      m.quad(Q(u,r,y),Q(v,r,y),Q(v,R,y),Q(u,R,y),c,.59);
    }
    for(const k of [a,b])m.quad(Q(k,r,y),Q(k,r,y+h),Q(k,R,y+h),Q(k,R,y),c,.92);
  };
  relicProfile(m,[[-.27,0],[-.217,.113,navy],[-.15,.177,iron],[-.114,.167,blue],[-.094,.115,navy],
    [.106,.115,0x56dafc,1.5],[.158,.081,pale],[.264,0,blue]],full?12:6);
  for(let k=0;k<3;k++){
    const a=k*2.0944+t*5.3,b=a+1.853,n=full?8:3;
    sweep(a,b,.225,.319,-.122,.16,navy,n);
    sweep(a+.14,b-.32,.244,.341,.054,.059,blue,n);
    if(!full)continue;
    sweep(a+.099,b-.17,.253,.339,-.094,.105,iron,n);
    sweep(a+.27,b-.42,.257,.302,.123,.037,silver,n);
    sweep(a+.21,a+.53,.244,.349,-.076,.078,gold,3);
    sweep(a+.66,b-.32,.345,.353,-.059,.02,blue,5);
    sweep(a+.17,b-.21,.239,.284,-.16,.039,silver,n);
    for(let j=0;j<5;j++){
      const p=a+.74+j*.163;
      m.beam(P(p,.262,.167),P(p+.081,.313,.169),.009,navy);
      m.beam(P(p,.348,.018),P(p+.059,.347,.018),.009,pale);
    }
    m.beam(P(a,.231,-.093),P(a-.079,.126,-.198),.024,silver);
    m.beam(P(a+.29,.241,-.161),P(a+.16,.124,-.212),.027,iron);
    m.beam(P(a+.29,.241,-.17),P(a+.16,.124,-.217),.009,blue);
  }
}

export function saltMedTrim(m,scale,team){
  const box=(x,y,z,w,h,d,c)=>m.box(x*scale,y*scale,z*scale,w*scale,h*scale,d*scale,c,true);
  const dark=0x19343a,pale=0xaccec1;
  for(const s of [-1,1]){
    box(.586*s,.47,0,.144,.654,.978,0x296354);
    box(.627*s,.488,0,.11,.628,.989,0x44766b);
    box(.719*s,.426,0,.074,.379,.686,0x275348);
    box(.751*s,.536,0,.056,.129,.671,0x488779);
    box(.783*s,.545,0,.009,.022,.519,pale);
    box(0,.316,.532*s,.477,.015,.013,pale);
    box(0,.656,.532*s,.477,.016,.013,pale);
    for(let k=0;k<8;k++)box(-.209+k*.059,.245,.534*s,.028,.012,.011,k<6?pale:dark);
    for(const v of [-1,1]){
      box(v*.405,.477,s*.54,.106,.076,.026,dark);
      box(v*.405,.477,s*.56,.071,.013,.012,team);
      box(.19*s,.944,.337*v,.156,.027,.072,pale);
    }
  }
  box(0,1.049,.016,.287,.098,.122,0x35534d);
  for(let i=-2;i<=2;i++)box(i*.044,1.054,.016,.017,.102,.126,dark);
}
export function saltPulseTrim(m,color){
  const dark=0x162a38;
  relicProfile(m,[[-.109,0],[-.109,.313,dark],[-.092,.376,0x708188],
    [-.072,.382,dark]],16);
  for(let j=0;j<8;j++){
    const a=Math.PI*.25*j;
    const p=(angle,r,y)=>[Math.cos(angle)*r,y,Math.sin(angle)*r];
    const q=(angle,r,y)=>m.pos(...p(angle,r,y));
    m.quad(q(a+.112,.288,.177),q(a+.674,.288,.177),q(a+.693,.462,.084),q(a+.092,.462,.084),j%2?0x566979:0x819398);
    for(const h of [.308,.346,.384,.422]){
      const y=.171-(h-.308)*.53;
      m.beam(p(a+.207,h,y),p(a+.575,h,y),.008,j%2?dark:color);
    }
    m.beam(p(a+.12,.457,.001),p(a+.66,.457,.001),.017,dark);
    m.beam(p(a,.247,.203),p(a+.39,.246,.202),.014,color);
  }
}
