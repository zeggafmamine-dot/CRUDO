import {canPlace,snap,type Entity,type Building,type Point} from "./sandbox.ts";
import {buildingSpec,type CityKind} from "./buildings.ts";
import type {Road} from "./roads.ts";

/** Fictional, early urban layout. Actual terrain, invented streets and civic locations. */
export const CITY_X=[-480,-288,-96,96,288,480] as const;
export const CITY_Z=[-384,-288,-192,-96,0,96,192,288,384] as const;
const CIVIC_BUILDINGS:readonly CityKind[]=["town_hall","school","fire_station","hospital","police_station","library","post_office","bank","market_hall","university","school","fire_station"];
export function newYorkLayout():Entity[]{
 const entities:Entity[]=[];
 // Build the complete street grid first, then reserve building plots in its blocks.
 for(const x of CITY_X)entities.push({id:"ny-ns-"+x,kind:"road",roadType:"dirt_path",from:{x,z:CITY_Z[0]},to:{x,z:CITY_Z[CITY_Z.length-1]}} satisfies Road);
 for(const z of CITY_Z)entities.push({id:"ny-ew-"+z,kind:"road",roadType:"dirt_path",from:{x:CITY_X[0],z},to:{x:CITY_X[CITY_X.length-1],z}} satisfies Road);
 const lots:{x:number;z:number;minX:number;maxX:number;minZ:number;maxZ:number}[]=[];
 for(let i=0;i<CITY_X.length-1;i++)for(let j=0;j<CITY_Z.length-1;j++){
  const minX=CITY_X[i],maxX=CITY_X[i+1],minZ=CITY_Z[j],maxZ=CITY_Z[j+1];
  lots.push({x:(minX+maxX)/2,z:(minZ+maxZ)/2,minX,maxX,minZ,maxZ});
 }
 lots.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)||a.x-b.x||a.z-b.z);
 const used=new Set<number>();
 for(let i=0;i<CIVIC_BUILDINGS.length;i++){
  const kind=CIVIC_BUILDINGS[i],spec=buildingSpec(kind);
  // Try near the street, then neighbouring positions; don't flatten the real DEM.
  let found:Point|null=null,chosen=-1;
  for(let j=0;j<lots.length&&!found;j++){
   if(used.has(j))continue;const l=lots[j];
   for(const z of [l.maxZ-spec.depth/2-8,l.z,l.minZ+spec.depth/2+8]){
    for(const x of [l.x,l.x-32,l.x+32]){
     const p=snap({x,z});
     if(p.x-spec.width/2<l.minX+5||p.x+spec.width/2>l.maxX-5||p.z-spec.depth/2<l.minZ+5||p.z+spec.depth/2>l.maxZ-5)continue;
     if(canPlace(entities,kind,p,1)){found=p;chosen=j;break;}
    }
    if(found)break;
   }
  }
  if(found){used.add(chosen);const b:Building={id:"ny-civic-"+i,kind,at:found,level:1,running:true,stock:0};entities.push(b);}
 }
 return entities;
}
