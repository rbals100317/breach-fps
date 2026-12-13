// Metres in x/z. Only solid footprints participate in navigation, occlusion and collision.
function level(id,title,ko,district,weather,preview,sites,spawns,footprints) {
  const solids=[[-29,0,2,70],[29,0,2,70],[0,-35,60,2],[0,35,60,2]]
    .map(([x,z,w,d])=>({x,z,w,d,h:id==='akari'?4.6:2.85,type:'wall'}));
  for (const [x,z,w,d,h,type='building',color] of footprints)
    solids.push({x,z,w,d,h,type,color});
  return {id,title,ko,district,weather,preview,solids,
    sites:sites.map(([x,z],i)=>({x,z,name:i?'B':'A'})),
    spawns:spawns.map(([x,z,fx=0,fz=0])=>({x,z,yaw:Math.atan2(x-fx,z-fz)}))};
}

export const LEVELS={
  alpine:level('alpine','ALPINE','알파인','케이블카 기지','눈 · 08시 25분',
    [-5.65,3.25,15.3,1.5,4.55,-4.25,62],
    [[-19,-15],[18,-13]],
    [[-23,27,-20,6],[22,28,18,9],[1,31,6,8],[-23,-28,-19,-11],[24,-28,22,-12],[-2,-29,3,-12],[-18,2,-19,-18],[23,0,16,13],[0,-4,2,12],[13,2,-1,7],[-8,11,1,-2],[6,-13,-1,3]],
    [
      [0,-2,18,9,8.55],[-13,-16,6,9,5.6],[12,-21,9,6,5.4],
      [-14,17,9,8,6.8],[13,12,8,10,5.8],[23,6,6,6,4.6],[-23,7,7,5,5.2],
      [-22,-21,7,4,4.1],[23,-18,5,4.2,5.35],[3,-22,4,5,5.1],
      [-4,21,7,3.7,1.56,'snowpack'],[10,24,4.5,3,1.61,'snowpack'],
      [1.6,9.6,3.35,4.35,2.46,'cabin'],[-13,4.2,4.8,2.4,1.59,'snowpack'],
      [-12,-6.7,3.7,4,2.46,'cabin'],[15,-6,5,3,1.67,'snowpack'],
      [1,-13.1,4.8,3.3,1.7,'snowpack'],[-6.4,-18.6,3,5,1.54,'snowpack'],
      [-12,-25,6,3.4,1.7,'snowpack'],[20,18,3.2,4,2.46,'cabin'],
      [21,-25,5.7,3.35,1.54,'snowpack'],[-24,19.8,5,3.5,1.64,'snowpack']
    ]),

  akari:level('akari','AKARI','아카리','야시장','비 · 21시 40분',
    [-2.2,2.15,15.7,-1.5,3.35,-5.8,62],
    [[-19,-12],[18,-17]],
    [[-24,28,-12,24],[23,28,16,16],[-2,30,6,15],[-24,-27,-20,-11],[23,-28,19,-15],[4,-30,3,-8],[-23,2,-22,-13],[24,0,9,7],[-2,-6,5,4],[12,3,23,6],[-12,13,-18,9],[4,12,-3,0]],
    [
      [-12,3,12,10,9.4],[-11,-8,10,6,6.5],[-13,-20,8,6,8.6],
      [12,-5,12,10,11],[13,12,12,9,7.6],[12,-23,8,6,5.7],
      [-16,20,8,6,5.9],[-25,15,5,8,4.6],[25,-11,5,7,6],
      [-2,22,7,3,2.55,'kiosk'],[6,-15,5,3,2.55,'kiosk'],
      [-2,2,3.2,2.7,1.52,'parcel'],[2.8,-8,2.4,4,2.12,'parcel'],
      [-22,-6,3.5,2.7,2.35,'kiosk'],[-22,-19,3.5,2.4,1.78,'parcel'],
      [22,18,3.2,4,2.42,'kiosk'],[21,3.7,4,2.6,1.67,'parcel'],
      [-6,-23,3,3,1.7,'parcel'],[9,23,4,2.6,1.63,'parcel'],
      [-7,14,2.4,3.5,1.48,'parcel'],[-25,6,3,2.8,1.52,'parcel']
    ]),
  solara:level('solara','SOLARA','솔라라','구시가지','노을 · 18시 15분',
    [-3.9,3.2,11.7,1.4,2.6,-7,63],
    [[-19,-17],[20,-10]],
    [[-23,26,-22,10],[25,26,22,14],[1,31,0,10],[-24,-28,-17,-9],[22,-29,7,-22],[-1,-29,-16,-12],[-25,0,-22,-16],[22,4,13,0],[0,-6,5,-20],[11,-14,19,-11],[-10,10,-22,15],[8,18,0,9]],
    [
      [-10,-2,8,16,6.5],[-20,6,8,7,4.7],[-12,18,11,7,7.7],
      [12,6,9,11,7.9],[17,19,6,7,5],[10,-19,11,5,5.9],
      [23,-21,8,7,7.7],[-18,-24,7,4,4.8],[-4,-16,5,6,8.8],
      [17,-5,4,4,4.4],[-25,-10,5,7,5.3],[24,13,5,5,7.4],
      [0,2,4.1,4.1,1.16,'well'],[0,2,1.69,1.69,1.72,'bowl'],[-17,-5,2.7,4,1.75,'stone'],
      [-10,-15,3,3,1.72,'stone'],[3,20,3.2,4.3,1.55,'stone'],
      [5,-7,3.5,2.6,1.7,'stone'],[16,-14,3,2.5,1.6,'stone'],
      [-20,19,3,4,1.54,'stone'],[24,-2,3.2,3.2,1.65,'stone'],
      [-6,25,3,3,1.78,'stone'],[10,24,2.5,3.5,1.6,'stone'],
      [0,-23,3,3,1.7,'stone'],[-24,-22,3,3,1.5,'stone']
    ]),
  port:level('port','BREAKWATER','방파제','화물 터미널','맑음 · 10시 20분',
    [5.3,4.3,19.5,-5.5,3.5,-9.8,59],
    [[-20,-16],[20,-16]],
    [[-23,28,-24,8],[23,28,23,12],[0,28,6,13],[-23,-28,-28,-8],[23,-28,4,-16],[0,-28,0,-10],[-22,1,-19,-15],[22,-8,18,-22],[0,0,-5,14],[-12,13,-5,19],[10,-13,19,-17]],
    [
      [-12,-2,10,18,6.2],[12,2,10,18,6.2],
      [-20,9,4,8,2.7,'container',0x297d91],[20,12,4,8,2.7,'container',0xd35430],
      [-20,-22,8,3,2.74,'container',0xe1a23a],[20,-22,8,3,2.74,'container',0x39749c],
      [0,-11,3.5,4,2.2,'crate'],[0,11,3.5,4,2.2,'crate'],
      [-10,22,5,3,1.7,'crate'],[10,24,5,3,1.7,'crate'],
      [-9,-25,4,3,1.7,'crate'],[9,-26,4,3,1.7,'crate'],
      [-25,-3,2,3,1.45,'crate'],[25,0,2,3,1.45,'crate'],
      [-24,19,7,3,2.7,'container',0xc95030],[24,21,6,3,2.7,'container',0x458d95],
      [12,17,6.8,3,2.65,'container',0x226696],[-11,-17,5.5,3,2.63,'container',0xc85232],
      [-4,1,2.4,4,1.7,'crate'],[4,-3,2,3,1.5,'crate']
    ])
};

export function locationName(map,p){
  const site=map.sites.find(s=>Math.hypot(p.x-s.x,p.z-s.z)<6);
  if(site)return map.ko+'  /  '+site.name+' 구역';
  const hall=map.galleries.find(({open:b})=>Math.abs(p.x-b.x)<b.w/2+.25&&Math.abs(p.z-b.z)<b.d/2+.25);
  if(hall)return map.ko+'  /  '+hall.name;
  const flight=map.stairs.find(t=>p.x*t.dir>28-t.width&&p.z>t.minZ&&p.z<t.maxZ);
  if(flight)return map.ko+'  /  '+flight.name;
  const areas={
    alpine:['주차장','산악 전망대','서쪽 산장','정비소','설원 광장'],
    port:['남쪽 하역장','통관소','서쪽 부두','동쪽 부두','하역 통로'],
    akari:['남쪽 역전','전철 고가','등불 골목','게임 거리','중앙 교차로'],
    solara:['시장 입구','시계탑','서쪽 회랑','푸른 골목','분수 광장']
  };
  return map.ko+'  /  '+areas[map.id][p.z>21?0:p.z<-22?1:p.x<-14?2:p.x>14?3:4];
}

// All stair flights have three open approaches. Width and reach vary by district.
// Each step is solid for rays, but climbable along any side for players and bots.
const terraces={
 alpine:[[-1,-18.62,2.87,5.9,9,'서쪽 설원'],[1,-15.6,2.66,5.9,9,'동쪽 전망대']],
 solara:[[-1,-4.2,15.1,3.05,6,'서쪽 회랑'],[1,-17.2,-3.92,5.56,8,'동쪽 테라스']],
 akari:[[1,-7.1,2.0,5.39,7,'동쪽 역 계단'],[1,-32,-19.8,6.12,8,'북쪽 옥상길'],[-1,-31,-21,5.84,7,'서쪽 역 계단']],
 port:[[-1,-19.84,-5.15,5.74,8,'서쪽 하역대'],[1,-19.92,-1.94,5.72,8,'동쪽 하역대']]
};
// A covered crossing is carved out of the original façade. Only the two wings
// stop movement. The overhead storey blocks elevated sight lines and game rays.
const galleryPlan={
 solara:[[-10,-2,'x',-.75,3.9,'아치 회랑'],[12,6,'x',5.5,3.6,'직물 시장']],
 akari:[[-12,3,'x',3,3.85,'등불 상가'],[12,-5,'x',-5.2,3.85,'전철 지하도']],
 port:[[-12,-2,'x',-5.4,4.4,'서쪽 정비동'],[12,2,'x',5.7,4.4,'동쪽 정비동']],
 alpine:[[0,-2,'z',0,5.5,'곤돌라 승강장'],[-14,17,'z',-14,3.4,'장비 대여소']]
};
function carve(map,[x,z,axis,mid,gap,name]){
 const at=map.solids.findIndex(b=>b.x===x&&b.z===z&&b.type==='building');
 const main=map.solids[at],alongX=axis==='x',cross=alongX?'z':'x',width=alongX?'d':'w';
 const min=main[cross]-main[width]/2,max=main[cross]+main[width]/2;
 const open={...main,[cross]:mid,[width]:gap,type:'lintel',bottom:map.id==='alpine'?4.1:3.66};
 const wings=[-1,1].map(side=>{
  const left=side===-1?min:mid+gap/2,right=side===1?max:mid-gap/2;
  return {...main,[cross]:(left+right)/2,[width]:right-left,type:'wing'};
 });
 map.solids.splice(at,1,...wings);
 return {main,open,wings,name,axis,alongX,mid,gap};
}

for(const map of Object.values(LEVELS)){
 map.galleries=galleryPlan[map.id].map(spec=>carve(map,spec));
 map.stairs=terraces[map.id].map(([dir,minZ,maxZ,width,n,name])=>{
  const rise=.135,run=.325;
  const steps=Array.from({length:n},(_,j)=>{
   const w=width-run*j;
   return {type:'step',x:dir*(28-w/2),z:(maxZ+minZ)/2,w,d:maxZ-minZ-2*run*j,h:rise*(j+1)};
  });
  return {name,dir,width,minZ,maxZ,steps,run,rise};
 });
 map.occluders=map.solids.concat(map.galleries.map(g=>g.open),...map.stairs.map(t=>t.steps));
}
export function groundY(level,x,z){
 for(const t of level.stairs){
  const depth=Math.min(t.width-(28-t.dir*x),z-t.minZ,t.maxZ-z);
  if(depth>=0)return t.rise*Math.min(t.steps.length,1+Math.floor(depth/t.run));
 }
 return 0;
}
