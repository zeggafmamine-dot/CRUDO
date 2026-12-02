import type {Building,Entity,Point} from "./sandbox.ts";
import {inside,snap} from "./sandbox.ts";
import {intersectsBuilding,project,canonical} from "./pipes.ts";
export const ROAD_SPECS={
 dirt_path:{name:"Camino de tierra",width:4,color:"#ad9268",edge:"#8d785a",rank:0},
 road:{name:"Carretera asfaltada",width:8,color:"#464b4e",edge:"#777b77",rank:1},
 avenue:{name:"Avenida urbana",width:16,color:"#3d4448",edge:"#b6b3a5",rank:2}
} as const;
export type RoadKind=keyof typeof ROAD_SPECS;
export type Road={id:string;kind:"road";roadType:RoadKind;from:Point;to:Point};
export function isRoadTool(tool:string):tool is RoadKind{return Object.hasOwn(ROAD_SPECS,tool);}
export function roadLength(road:Pick<Road,"from"|"to">){return Math.hypot(road.to.x-road.from.x,road.to.z-road.from.z);}
export function roadBlocksBuilding(road:Road,building:Building,level=building.level){return intersectsBuilding(road.from,road.to,building,level,ROAD_SPECS[road.roadType].width/2);}
export function roadPoint(entities:Entity[],point:Point){
 let best:Point|null=null,d=4;
 for(const e of entities){if(e.kind!=="road")continue;const q=project(point,e.from,e.to);if(q.distance<=d){d=q.distance;best=canonical(q.at);}}
 return best??snap(point);
}
function overlapsRoute(from:Point,to:Point,road:Road){
 const dx=to.x-from.x,dz=to.z-from.z,len=dx*dx+dz*dz;
 const cross=(p:Point)=>dx*(p.z-from.z)-dz*(p.x-from.x);
 if(Math.abs(cross(road.from))>1e-4||Math.abs(cross(road.to))>1e-4)return false;
 const t=(p:Point)=>((p.x-from.x)*dx+(p.z-from.z)*dz)/len;
 const a=t(road.from),b=t(road.to);return Math.min(1,Math.max(a,b))-Math.max(0,Math.min(a,b))>1e-6;
}
export function canRoad(entities:Entity[],roadType:RoadKind,from:Point,to:Point){
 const margin=ROAD_SPECS[roadType].width/2;
 if(!inside(from,margin)||!inside(to,margin)||roadLength({from,to})<4-1e-6)return false;
 const candidate:Road={id:"candidate",kind:"road",roadType,from,to};
 return !entities.some(e=>e.kind==="road"?overlapsRoute(from,to,e):e.kind==="pipeline"?false:roadBlocksBuilding(candidate,e));
}
