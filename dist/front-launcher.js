// SALTWIND · Arc. The gallery and first-person views share the same shell.
// Build once per renderer. Local forward is +X, local up is +Y.
export function saltLauncher(m,worn=false){
  const graphite=0x26323c,black=0x151e28,slate=0x475963,edge=0x829299;
  const orange=0xe18b36,clay=0xa85626,ivory=0xe4ddc4,glow=0x73fbff,glass=0x21898f;
  const box=(x,y,z,w,h,d,c)=>m.box(x,y,z,w,h,d,c,true);
  function lathe(profile,segments=28,cy=0,cz=0){
    let prev;
    for(const [x,r,c] of profile){
      const row=[];
      for(let i=0;i<segments;i++){
        const t=(i+.5)*2*Math.PI/segments;
        row.push(m.pos(x,cy+r*Math.cos(t),cz+r*Math.sin(t)));
      }
      if(prev)for(let i=0;i<segments;i++){
        const j=(i+1)%segments;
        m.quad(prev[i],prev[j],row[j],row[i],c,.86+Math.cos((i+1)*2*Math.PI/segments)*.16);
      }
      prev=row;
    }
  }
  function band(x,r,w,c,lip=edge){
    const b=Math.min(.005,w*.19),lo=x-w/2,hi=x+w/2;
    lathe([[lo,r-.023],[lo,r-b,graphite],[lo+b,r,lip],[hi-b,r,c],[hi,r-b,slate],[hi,r-.023,black]]);
  }
  lathe([[-.26,0],[-.26,.084,black],[-.24,.117,slate],[-.21,.123,graphite],
    [.08,.118,slate],[.12,.113,graphite],[.56,.109,graphite],[.65,.097,slate],[1.08,.097,clay],
    [1.11,.116,black],[1.18,.117,slate],[1.22,.135,graphite],[1.25,.135,slate],[1.255,.128,edge],
    [1.255,.102,black],[1.24,.096,glass],[1.22,.096,glow],[1.18,.083,black],
    [1.17,.077,slate],[1.17,.059,glow],[1.17,.031,glass],[1.17,0,0xc2ffff]]);
  for(const x of [-.213,-.185,-.157,-.129,-.101])band(x,.134,.023,black,slate);
  band(-.063,.128,.029,orange);
  band(.007,.133,.087,graphite,slate);
  band(.082,.128,.033,glass);band(.086,.129,.009,glow);
  band(.122,.138,.038,black);band(.153,.126,.015,edge);
  band(.277,.119,.218,0x4c625f);
  band(.401,.127,.025,orange);band(.429,.127,.015,ivory);
  band(.495,.125,.096,black);
  for(let i=0;i<4;i++)band(.463+i*.021,.128,.008,slate);
  band(.562,.124,.028,edge);band(.607,.112,.049,glass);
  for(const x of [.592,.618])band(x,.115,.008,glow);
  band(.658,.122,.043,black);band(.789,.11,.208,orange);
  band(.842,.112,.03,ivory);band(.867,.112,.009,ivory);
  band(.94,.114,.08,slate);band(1.031,.11,.076,graphite);
  for(const x of [.993,1.023,1.053])band(x,.114,.009,x===1.023?glow:glass);
  band(1.099,.126,.043,black);band(1.147,.123,.031,orange);
  band(1.191,.13,.028,0x3e515b);
  for(const s of [-1,1]){
    box(.272,.007,s*.116,.209,.082,.026,black);
    box(.272,.008,s*.131,.19,.068,.009,slate);
    box(.276,.008,s*.137,.131,.045,.006,graphite);
    for(let i=0;i<6;i++)box(.225+i*.021,.008,s*.142,.01,.028,.005,i<3?glow:0x5f838e);
    for(const x of [.19,.354])for(const y of [-.012,.028])box(x,y,s*.139,.011,.011,.008,edge);
    box(.78,.002,.108*s,.162,.054,.014,clay);
    for(let i=0;i<7;i++)box(.717+.021*i,.002,.116*s,.013,.04,.004,black);
    box(.32,-.118,.058*s,.35,.046,.034,slate);
    box(.316,-.14,.058*s,.333,.009,.03,edge);
    box(.188,.113,.056*s,.079,.022,.019,0x283941);
  }
  // Raised battery indicator and wrap-around ceramic guards.
  box(.267,.117,0,.224,.027,.099,graphite);
  box(.268,.142,-.006,.183,.042,.089,slate);
  box(.295,.166,-.006,.115,.009,.07,black);
  for(let j=0;j<5;j++)box(.253+.021*j,.171,-.006,.01,.005,.05,edge);
  box(.173,.143,-.005,.012,.034,.074,black);
  for(const z of [-.026,-.005,.016])box(.166,.143,z,.004,.021,.014,glow);
  box(.364,.142,-.006,.016,.043,.09,orange);
  box(.944,.107,0,.15,.022,.066,graphite);
  box(.944,.122,0,.084,.014,.022,ivory);
  box(.186,-.208,0,.078,.19,.07,black);
  box(.183,-.217,0,.09,.129,.081,graphite);
  box(.183,-.282,0,.098,.018,.088,slate);
  box(.636,-.108,0,.204,.035,.083,graphite);
  box(.63,-.16,0,.118,.095,.083,black);
  box(-.019,-.134,0,.292,.064,.183,black);
  box(-.034,-.169,0,.241,.023,.162,0x364952);
  if(!worn)return;
  // Segmented, tapered sleeves. End rings are shared by adjacent panels.
  function sleeve(points,n){
    let prev;
    for(const [x,y,z,r,c] of points){
      const row=[];
      for(let i=0;i<n;i++){
        const t=2*Math.PI*i/n;
        row.push(m.pos(x,y+Math.cos(t)*r,z+Math.sin(t)*r*.86));
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        m.quad(prev[i],prev[j],row[j],row[i],c,.85+.16*Math.cos((i+.5)*2*Math.PI/n));
      }
      prev=row;
    }
  }
  const cloth=0x445752,fiber=0x5a6b5c,pad=0x343f43;
  sleeve([[-.13,-.48,-.56,.139],[.15,-.356,-.421,.125,cloth],[.25,-.307,-.351,.12,fiber],
    [.277,-.29,-.322,.131,cloth],[.308,-.278,-.299,.098,0x344441],[.339,-.263,-.274,.115,fiber],
    [.394,-.239,-.235,.096,cloth],[.42,-.228,-.217,.109,pad],[.451,-.218,-.196,.096,black],
    [.464,-.212,-.186,.095,slate],[.476,-.205,-.175,.097,orange],[.51,-.191,-.147,.082,graphite],
    [.544,-.177,-.129,.071,black],[.602,-.15,-.094,.083,pad],[.674,-.146,-.063,.069,graphite],
    [.707,-.14,-.047,.026,black],[.709,-.14,-.047,0,pad]],14);
  for(let j=0;j<4;j++){
    const x=.56+.036*j;
    box(x,-.153,-.075,.033,.107,.077,black);
    box(x,-.144,-.112,.029,.058,.018,pad);
    box(x,-.195,-.023,.033,.045,.089,graphite);
    box(x,-.175,.021,.032,.062,.032,pad);
  }
  sleeve([[.527,-.134,-.134,.019],[.562,-.098,-.122,.035,pad],
    [.609,-.073,-.113,.031,graphite],[.648,-.055,-.105,.023,pad],[.661,-.056,-.101,0,black]],10);
  sleeve([[-.18,-.48,.36,.126],[.015,-.31,.169,.122,cloth],[.063,-.275,.12,.09,fiber],
    [.084,-.263,.101,.094,black],[.115,-.236,.086,.083,pad],[.186,-.215,.062,.077,graphite],
    [.23,-.221,.041,.047,black],[.243,-.221,.041,0,pad]],12);
  for(let j=0;j<4;j++)box(.206,-.166-j*.03,-.029,.09,.028,.059,j%2?pad:graphite);
}

export function saltArcPose(g,p,t,motion){
  const rise=p?Math.max(0,1-(t-p.raised)/.33)**2:0;
  const kick=p&&t>=p.blast?Math.max(0,1-(t-p.blast)/.34)**3*motion:0;
  const walk=p?Math.min(1,p.move/7)*motion:0,step=p?.step||0;
  g.rotation.set(.036+kick*.086-rise*.23,1.676-.06*rise,.024+Math.sin(step)*walk*.012-.33*rise,'YXZ');
  g.position.set(.273+Math.sin(step)*walk*.009+rise*.107,-.235+.006*Math.sin(step*2)*walk-.29*rise+.018*kick,-.42+.058*kick);
}
