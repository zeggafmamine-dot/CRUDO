import {canPlace,snap,type Entity,type Building,type Point} from "./sandbox.ts";
import {buildingSpec,type CityKind} from "./buildings.ts";
import {planRoadPlacement,roadLength,type Road} from "./roads.ts";
import {project} from "./pipes.ts";

/** A fictional city, with distinct districts and varied block sizes.
 * Actual elevation is never flattened to match a street plan. */
const ROW_Z=[-840,-688,-536,-376,-232,-72,88,232,392,536,688,840] as const;
const ROW_X:readonly (readonly number[])[]=[
 [-448,-256,-48,160,368],
 [-480,-288,-96,80,256,448],
 [-480,-288,-96,80,256,448],
 [-640,-480,-224,80,352,640],
 [-640,-400,-128,80,256,480,640],
 [-640,-480,-224,80,352,640],
 [-640,-400,-128,80,256,480,640],
 [-640,-480,-224,80,352,640],
 [-480,-288,-96,80,256,448],
 [-480,-288,-96,80,256,448],
 [-448,-256,-48,160,368]
];
type Lot={id:number;minX:number;maxX:number;minZ:number;maxZ:number;x:number;z:number};
const pt=(x:number,z:number):Point=>({x,z});
const LOW:readonly CityKind[]=["cottage","bungalow","brick_house","duplex","rowhouses","villa","brick_house","duplex","cottage"];
const MID:readonly CityKind[]=["rowhouses","flats3","brick_house","flats4","duplex","shops","flats5","flats3"];
const CENTRE:readonly CityKind[]=["flats4","flats5","office_block","shops","flats6","hotel","rowhouses","flats3","tower8","flats5","flats4","tower12"];
const CIVIC:readonly [CityKind,number,number][]=[
 ["town_hall",0,0],["school",-350,-580],["fire_station",420,-420],["hospital",400,-260],["police_station",-220,40],
 ["library",120,-140],["post_office",-120,220],["bank",220,40],["market_hall",-360,200],["university",160,-420],
 ["school",360,540],["fire_station",-460,560],["church",-320,-80],["museum",200,80],["theatre",-100,-200],
 ["train_station",-480,450],["police_station",370,490],["school",-280,650],["library",350,-630],["post_office",300,630],["hotel",200,-80],["textile_mill",500,440],["water_tower",-500,-400],
 ["steelworks",430,460],["brickworks",530,280],["machine_factory",340,400],["food_factory",-380,440],["sawmill",-520,320],["power_station",530,120]
];
const PARKS=[pt(-340,-410),pt(210,-150),pt(-340,150),pt(420,420)];
export const MAX_BUILDINGS=700;
const SERVICE_DISTANCE:Partial<Record<CityKind,number>>={town_hall:Infinity,school:420,fire_station:600,police_station:500,hospital:850,library:450,post_office:400,church:350,university:Infinity,museum:Infinity,theatre:450,train_station:Infinity,water_tower:450};
function random(seed:number){let n=seed|0;return ()=>{n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296;};}
function near(a:Point,b:Point){return Math.hypot(a.x-b.x,a.z-b.z);}
export function newYorkLayout():Entity[]{
 const entities:Entity[]=[],lots:Lot[]=[],roads:Road[]=[];
 let roadId=0,buildingId=0;
 const addRoad=(from:Point,to:Point)=>{
  const roadType="dirt_path";const plan=planRoadPlacement(entities,roadType,from,to);if(plan.status!=="ready")return;
  const r:Road={id:"ny-street-"+(++roadId),kind:"road",roadType,from:plan.from,to:plan.to};
  roads.push(r);entities.push(r);
 };
 // Stagger the north-south streets at district boundaries; main axes
 // are continuous, side streets form T-junctions rather than a universal grid.
 for(let i=0;i<ROW_Z.length;i++){
  const adjacent=[...(ROW_X[i-1]??[]),...(ROW_X[i]??[])];
  addRoad(pt(Math.min(...adjacent),ROW_Z[i]),pt(Math.max(...adjacent),ROW_Z[i]));
 }
 const vertical=new Map<number,[number,number][]>();
 for(let i=0;i<ROW_X.length;i++){
  const xs=ROW_X[i],z0=ROW_Z[i],z1=ROW_Z[i+1];
  for(const x of xs){const spans=vertical.get(x)??[];const last=spans.at(-1);if(last&&last[1]===z0)last[1]=z1;else spans.push([z0,z1]);vertical.set(x,spans);}
  for(let j=0;j<xs.length-1;j++)lots.push({id:lots.length,minX:xs[j],maxX:xs[j+1],minZ:z0,maxZ:z1,x:(xs[j]+xs[j+1])/2,z:(z0+z1)/2});
 }
 for(const [x,spans] of vertical)for(const [a,b] of spans)addRoad(pt(x,a),pt(x,b));
 // Irregular outer streets, with bends and diagonal approaches.
 const perimeter=[
  [pt(-480,-536),pt(-640,-376)], [pt(-640,-376),pt(-840,-252)], [pt(-840,-252),pt(-920,-40)],
  [pt(-920,-40),pt(-864,180)],[pt(-864,180),pt(-640,232)],[pt(-640,392),pt(-480,536)],
  [pt(-640,-72),pt(-920,-40)],[pt(-640,88),pt(-864,180)],
  [pt(448,-536),pt(640,-376)],[pt(640,-376),pt(836,-232)],[pt(836,-232),pt(920,24)],
  [pt(920,24),pt(848,272)],[pt(848,272),pt(640,392)],[pt(640,392),pt(448,536)],
  [pt(640,-72),pt(920,24)],[pt(640,232),pt(848,272)]
 ] as const;
 for(const [from,to] of perimeter)addRoad(from,to);
 const parkLots=new Set<number>(),serviceLots=new Set<number>();
 const servicePositions=new Map<CityKind,Point[]>();
 function place(kind:CityKind,point:Point,lot?:Lot):boolean{
  if(buildingId>=MAX_BUILDINGS)return false;
  const p=snap(point),spec=buildingSpec(kind),minimum=SERVICE_DISTANCE[kind];
  if(minimum!==undefined&&(servicePositions.get(kind)??[]).some(other=>near(p,other)<minimum))return false;
  if(lot&&(p.x-spec.width/2<lot.minX+6||p.x+spec.width/2>lot.maxX-6||p.z-spec.depth/2<lot.minZ+6||p.z+spec.depth/2>lot.maxZ-6))return false;
  if(!canPlace(entities,kind,p,1))return false;
  const b:Building={id:"ny-building-"+(++buildingId),kind,at:p,level:1,running:true,stock:0};entities.push(b);if(minimum!==undefined){const positions=servicePositions.get(kind)??[];positions.push(p);servicePositions.set(kind,positions);}return true;
 }
 function tryLot(kind:CityKind,lot:Lot){
  const s=buildingSpec(kind);
  for(const z of [lot.maxZ-s.depth/2-12,lot.minZ+s.depth/2+12,lot.z,lot.z-20,lot.z+20])
   for(const x of [lot.x,lot.x-40,lot.x+40,lot.minX+s.width/2+12,lot.maxX-s.width/2-12])
    if(place(kind,pt(x,z),lot))return true;
  return false;
 }
 // Public gardens reserve whole blocks, so there is breathing space between dense areas.
 for(const target of PARKS){
  const ordered=lots.slice().sort((a,b)=>near(a,target)-near(b,target)||a.id-b.id);
  for(const lot of ordered){if(parkLots.has(lot.id)||serviceLots.has(lot.id))continue;
   if(place("urban_park",lot,lot)||tryLot("urban_park",lot)){parkLots.add(lot.id);break;}
  }
 }
 // Public buildings and services are allocated before ordinary housing.
 for(const [kind,x,z] of CIVIC){
  for(const lot of lots.slice().sort((a,b)=>near(a,pt(x,z))-near(b,pt(x,z))||a.id-b.id)){
   if(!parkLots.has(lot.id)&&!serviceLots.has(lot.id)&&tryLot(kind,lot)){serviceLots.add(lot.id);break;}
  }
 }
 // Frontage lots: irregular plot widths, staggered building setbacks, mixed heights.
 // Two passes visit every neighbourhood before allocating the remaining budget.
 const rng=random(0x4e595443);
 const queues:{lot:Lot;kind:CityKind;p:Point}[][]=[];
 for(const lot of lots){
  if(parkLots.has(lot.id)||serviceLots.has(lot.id))continue;
  const radius=Math.hypot(lot.x,lot.z),palette=radius<310?CENTRE:radius<525?MID:LOW;
  const queue:{lot:Lot;kind:CityKind;p:Point}[]=[];
  for(const side of [-1,1]){
   let x=lot.minX+10+Math.floor(rng()*3)*4;
   while(x<lot.maxX-18){
    const kind=palette[Math.floor(rng()*palette.length)],s=buildingSpec(kind);
    const center=x+s.width/2,offset=8+Math.floor(rng()*3)*4;
    if(x+s.width>lot.maxX-9)break;
    const z=side<0?lot.minZ+s.depth/2+offset:lot.maxZ-s.depth/2-offset;
    queue.push({lot,kind,p:pt(center,z)});
    x+=s.width+6+Math.floor(rng()*3)*4;
   }
  }
  queues.push(queue);
 }
 for(let i=0;i<Math.max(0,...queues.map(q=>q.length))&&buildingId<MAX_BUILDINGS-30;i++){
  for(const queue of queues){const item=queue[i];if(!item)continue;
   if(!place(item.kind,item.p,item.lot)){
    // Smaller houses fill difficult terrain without changing the DEM.
    place("brick_house",item.p,item.lot)||place("cottage",item.p,item.lot);
   }
   if(buildingId>=MAX_BUILDINGS-30)break;
  }
 }
 // Side-street housing fills the long edges of large blocks, leaving parks intact.
 for(const lot of lots){if(parkLots.has(lot.id)||serviceLots.has(lot.id))continue;
  for(const side of [-1,1])for(let z=lot.minZ+44;z<lot.maxZ-40&&buildingId<MAX_BUILDINGS-30;z+=26){
   const kind:CityKind=rng()<.5?"brick_house":"duplex",s=buildingSpec(kind),x=side<0?lot.minX+s.width/2+12:lot.maxX-s.width/2-12;
   place(kind,pt(x,z),lot)||place("cottage",pt(x,z),lot);
  }
 }
 // Fill smaller residential plots around the remaining courtyard edges.
 for(const lot of lots){if(parkLots.has(lot.id)||serviceLots.has(lot.id))continue;
  for(const z of [lot.z-24,lot.z+24])for(let x=lot.minX+24;x<lot.maxX-20&&buildingId<MAX_BUILDINGS-30;x+=24){
   const kind:CityKind=rng()<.45?"cottage":"brick_house";place(kind,pt(x,z),lot);
  }
 }
 // Suburban houses line the irregular outer roads. They remain axis-aligned
 // to the construction grid and are never placed through a road or other plot.
 const outer=roads.filter(r=>Math.max(Math.abs(r.from.x),Math.abs(r.to.x))>=830);
 for(const r of outer){
  const length=roadLength(r),dx=(r.to.x-r.from.x)/length,dz=(r.to.z-r.from.z)/length;
  for(let u=28;u<length-24&&buildingId<MAX_BUILDINGS;u+=28){
   const kind=LOW[Math.floor(rng()*LOW.length)],s=buildingSpec(kind);
   const p={x:r.from.x+dx*u,z:r.from.z+dz*u};
   const distance=2+Math.abs(dz)*s.width/2+Math.abs(dx)*s.depth/2+8;
   for(const sign of [-1,1]){
    const q={x:p.x-dz*distance*sign,z:p.z+dx*distance*sign};
    if(Math.abs(q.x)<675)continue;
    if(project(q,r.from,r.to).distance<distance-1)continue;
    if(place(kind,q))break;
   }
  }
 }
 return entities;
}
