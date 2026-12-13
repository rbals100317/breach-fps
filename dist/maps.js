export const BOUNDS=Object.freeze({x:44,z:52,spawnZ:46});
// Playfield in x/z. Only solid footprints participate in navigation, occlusion and collision.
function level(id,title,ko,district,weather,preview,sites,spawns,footprints) {
  const {x:X,z:Z}=BOUNDS;
  const solids=[[-X-1,0,2,2*Z+2],[X+1,0,2,2*Z+2],[0,-Z-1,2*X+4,2],[0,Z+1,2*X+4,2]]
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
    [[-23,27,-19.4,15.5],[22,28,18,9],[1,31,6,8],[-23,-28,-12.4,-22.5],[24,-28,22,-12],[-2,-29,3,-12],[-18,2,-19,-18],[23,0,12,4],[0,-4,2,12],[13,2,-1,7],[-8,11,1,-2],[6,-13,-1,3]],
    [
      [0,-2,18,9,8.55],[-13,-16,6,9,5.6],[12,-21,9,6,5.4],
      [-14,17,9,8,6.8],[13,12,8,10,5.8],[23,6,6,6,4.6],[-23,7,7,5,5.2],
      [-22,-21,7,4,4.1],[23,-18,5,4.2,5.35],[3,-22,4,5,5.1],
      [-4,21,7,3.7,1.56,'snowpack'],[10,24,4.5,3,1.61,'snowpack'],
      [1.6,9.6,3.35,4.35,2.46,'cabin'],[-13,4.2,4.8,2.4,2.51,'snowcat'],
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
      [-2,2,3.2,2.7,1.52,'parcel'],[2.8,-8,2.4,4,2.12,'vend'],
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
      [-10,-15,3,3,1.72,'stone'],[3,20,3.2,4.3,1.55,'market'],
      [5,-7,3.5,2.6,1.7,'market'],[16,-14,3,2.5,1.6,'stone'],
      [-20,19,3,4,1.54,'stone'],[24,-2,3.2,3.2,1.65,'stone'],
      [-6,25,3,3,1.78,'stone'],[10,24,2.5,3.5,1.6,'stone'],
      [0,-23,3,3,1.7,'stone'],[-24,-22,3,3,1.5,'stone']
    ]),
  port:level('port','BREAKWATER','방파제','화물 터미널','맑음 · 10시 20분',
    [5.3,4.3,19.5,-5.5,3.5,-9.8,59],
    [[-20,-16],[20,-16]],
    [[-23,28,-24,8],[23,28,18,17],[0,28,6,13],[-23,-28,-28,-8],[23,-28,4,-16],[0,-28,0,-10],[-22,1,-19,-15],[22,-8,18,-22],[0,0,-5,14],[-12,13,-5,19],[10,-13,19,-17]],
    [
      [-12,-2,10,18,6.2],[12,2,10,18,6.2],
      [-20,9,4,8,2.7,'container',0x297d91],[20,12,4,8,2.7,'container',0xd35430],
      [-20,-22,8,3,2.74,'container',0xe1a23a],[20,-22,8,3,2.74,'container',0x39749c],
      [0,-11,3.5,4,2.2,'crate'],[0,11,3.5,4,2.2,'crate'],
      [-10,22,5,3,1.7,'crate'],[10,24,5,3,2.39,'van'],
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
  const flight=map.stairs.find(t=>p.x*t.dir>BOUNDS.x-t.width&&p.z>t.minZ&&p.z<t.maxZ);
  if(flight)return map.ko+'  /  '+flight.name;
  if(Math.abs(p.x)>27||Math.abs(p.z)>33){
    return map.ko+'  /  '+outerDistricts[map.id].names[Math.abs(p.z)-6>Math.abs(p.x)?(p.z>0?0:1):(p.x<0?2:3)];
  }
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

// Distinct outer blocks and their shortcuts. The original central districts
// keep their scale, so doors, actors and viewing heights still agree.
const outerDistricts={
 alpine:{
  names:['로프웨이 터미널','산악 구조대','빙하 관측소','스노 파크'],
  halls:[[-32,-8,8,17,7.4,'x',-9,4.4,'빙하 연구동','GLACIER LAB'],[17,37,17,8,6.5,'z',16,4.6,'남쪽 탑승장','SUD   /   03']],
  blocks:[
   [-33,16,8,11,5.8],[32,-30,9,12,7.2],[32,9,8,14,6.7],[-28,-36,12,8,5.9],
   [-13,37,8,10,5.3],[9,-38,10,7,6.1],[-11,-43,6,6,6.3,'spire'],[33,35,6,6,6.3,'spire'],
   [-34,34,4.8,2.4,2.51,'snowcat'],[25,-43,4.8,2.4,2.51,'snowcat'],
   [1,37,5,4,2.46,'cabin'],[-2,-36,4,4.5,2.46,'cabin'],[-33,-23,4,4.2,2.46,'cabin'],
   [32,-9,4,4.5,2.46,'cabin'],[-38,6,4,4.2,2.46,'cabin'],
   [32,23,8,4,1.71,'snowpack'],[-25,42,7,4,1.61,'snowpack'],[-14,-33,5,4,1.56,'snowpack'],
   [9,47,5,3,1.63,'snowpack'],[-39,44,4,3,1.68,'snowpack'],[39,-42,4,6,1.62,'snowpack'],
   [21,-33,6,3.2,1.62,'snowpack'],[-29,27,5,3,1.6,'snowpack'],[28,45,5,3,1.7,'snowpack']
  ],
  points:[[-40,-9,-24,-9],[16,46,16,27],[-39,27,-25,26],[39,18,21,13],[-16,-48,-26,-32],[17,-42,18,-16],[40,-21,28,-7],[-5,44,-8.3,32.5]]
 },
 akari:{
  names:['남쪽 환승 광장','북부 순환선','서점 거리','극장 거리'],
  halls:[[32,17,10,15,10.6,'x',16,4.2,'극장 아케이드','銀 幕 劇 場'],[-16,-38,16,9,8.8,'z',-15.5,4.5,'북부 환승로','北 口 駅']],
  blocks:[
   [-32,-10,8,14,8.4],[-33,6,7,7,6.2],[33,-21,8,11,7.1],[-31,34,13,8,9.4],
   [-12,40,10,10,6.9],[13,36,10,8,7.7],[33,39,9,10,6.5],[9,-40,9,9,10.8],
   [-33,-36,5.6,5.6,8.6,'spire'],[32,-2,5.6,5.6,8.6,'spire'],
   [-2,-37,5,3,2.39,'van'],[22,42,5,3,2.39,'van'],
   [2,37,5,3,2.65,'kiosk'],[-37,21,5,4,2.7,'kiosk'],[24,-36,7,4,2.72,'kiosk'],
   [36,-36,4,5,2.51,'kiosk'],[-28,-46,4,3,2.55,'kiosk'],
   [34,6,2.4,4,2.12,'vend'],[-30,23,2.4,4,2.12,'vend'],[16,-32,2.4,4,2.12,'vend'],
   [-24,43,4.2,3,1.73,'parcel'],[27,30,3.5,3,1.55,'parcel'],[-30,-24,4,3,1.75,'parcel'],
   [20,-45,4,3,1.66,'parcel'],[-37,44,3.4,3,1.62,'parcel'],[9,46,4,3,1.66,'parcel']
  ],
  points:[[40,16,22,16],[-15.5,-48,-15,-22],[-40,13,-24,11],[40,-29,26,-29],[-30,-31,-10,-21],[24,-41,7,-35],[21,36,15,26],[-19,46,-21,25]]
 },
 solara:{
  names:['수로 광장','북쪽 과수원','도예 거리','오렌지 정원'],
  halls:[[-31,20,10,14,8.4,'x',20.6,3.75,'도예 회랑','CERAMICA'],[33,-13,8,16,7.33,'x',-12,3.7,'오렌지 회랑','ARANCIA']],
  blocks:[
   [32,11,8,11,6.1],[-33,-19,7,11,7.5],[-29,-38,12,7,6.4],[17,-38,11,9,7.1],
   [-13,37,12,9,7.8],[10,41,8,10,6.5],[28,34,11,7,7.6],[-10,-39,7,9,7.4],
   [33,-36,6,6,8.5,'spire'],[-32,39,6,6,8.5,'spire'],
   [-34,-3,5,6,4.8],[1,-36,4.4,3.5,1.63,'market'],[-1,37,3.5,4.3,1.65,'market'],
   [-34,6,4.5,3.8,1.78,'market'],[32,23,3.5,4,1.62,'market'],[31,-2,4,3,1.64,'market'],
   [-21,-45,4,3,1.61,'stone'],[-24,34,3,3,1.71,'stone'],[23,45,4,4,1.53,'stone'],
   [-39,-31,4,4,1.72,'stone'],[-27,-30,4.2,3,1.7,'stone'],[-38,30,5,3,1.6,'stone'],
   [33,-27,6,3,1.66,'stone'],[6,-43,3,3,1.59,'stone'],[36,44,5,3.2,1.71,'stone']
  ],
  points:[[-39,20.6,-15,20.6],[40,-12,21,-12],[40,28,20,24],[-41,-16,-28,-4],[-19,-36,-22,-21],[26,-44,23,-20],[18,41,16,22],[-26,44,-19,30]]
 },
 port:{
  names:['자유 무역 지대','북부 화물역','컨테이너 야드','선적장'],
  halls:[[-33,-9,9,17,6.6,'x',-8,4.6,'세관 검사장','CUSTOMS  03'],[15,-38,16,9,7.2,'z',15,4.5,'화물역 통로','RAIL   /   04']],
  blocks:[
   [-14,39,6,6,7.7,'spire'],[33,9,6,6,7.7,'spire'],[-31,10,4,13,2.74,'container',0x457890],
   [31,-20,4,12,2.74,'container',0xad5238],[35,-34,11,4,2.7,'container',0x3c7272],
   [-28,-37,12,4,2.7,'container',0xe69b42],[-32,-26,11,4,2.7,'container',0xb05332],
   [29,30,4,12,2.74,'container',0x2d647b],[-29,34,4,11,2.7,'container',0x40878e],
   [-21,33,4,8,2.7,'container',0xb95338],[-11,-35,4,10,2.73,'container',0x48798d],
   [16,34,12,4,2.73,'container',0xc05830],[-1,37,9,4,2.73,'container',0x2c706d],
   [33,-4,4,9,2.7,'container',0xd1993c],[21,43,10,4,2.7,'container',0x4c7888],
   [32,19,5,3,2.39,'van'],[-32,21,5,3,2.39,'van'],[-25,44,5,3,2.39,'van'],
   [0,-39,5,3,2.39,'van'],[38,40,6,4,1.86,'crate'],[7,45,3,4,1.91,'crate'],
   [-37,36,4,5,2.12,'crate'],[-18,-43,5,3.5,1.72,'crate'],[26.5,-36,3,4,1.85,'crate'],
   [-26,1.6,3.2,2.9,1.54,'crate'],[36,-42,4,3,1.64,'crate'],[-35,-45,4,5,1.76,'crate']
  ],
  points:[[-41,-8,-22,-8],[15,-48,15,-26],[39,-10,25,-12],[-39,23,-24,26],[25,-43,23,-31],[-30,-31,-13,-30],[26,38,22,27],[-6,44,-10,33]]
 }
};


for(const map of Object.values(LEVELS)){
 const {blocks,points,halls}=outerDistricts[map.id];
 for(const [x,z,w,d,h,type='building',color] of blocks)map.solids.push({x,z,w,d,h,type,color});
 map.spawns.push(...points.map(([x,z,fx,fz])=>({x,z,yaw:Math.atan2(x-fx,z-fz)})));
 map.galleries=galleryPlan[map.id].map(spec=>carve(map,spec));
 for(const [x,z,w,d,h,axis,mid,gap,name,sign] of halls){
  map.solids.push({x,z,w,d,h,type:'building'});
  map.galleries.push({...carve(map,[x,z,axis,mid,gap,name]),sign});
 }
 terraces[map.id].push([-1,-50,-39,3.7,7,'북서 전망대'],[1,26,36,3.5,7,'남동 전망대']);
 map.stairs=terraces[map.id].map(([dir,minZ,maxZ,width,n,name])=>{
  const rise=.135,run=.325;
  const steps=Array.from({length:n},(_,j)=>{
   const w=width-run*j;
   return {type:'step',x:dir*(BOUNDS.x-w/2),z:(maxZ+minZ)/2,w,d:maxZ-minZ-2*run*j,h:rise*(j+1)};
  });
  return {name,dir,width,minZ,maxZ,steps,run,rise};
 });
 map.occluders=map.solids.concat(map.galleries.map(g=>g.open),...map.stairs.map(t=>t.steps));
}
export function groundY(level,x,z){
 for(const t of level.stairs){
  const depth=Math.min(t.width-(BOUNDS.x-t.dir*x),z-t.minZ,t.maxZ-z);
  if(depth>=0)return t.rise*Math.min(t.steps.length,1+Math.floor(depth/t.run));
 }
 return 0;
}
