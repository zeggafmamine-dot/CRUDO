import {GRID,HALF,footprint} from "./terrain.ts";
export {GRID,HALF};
export type Point={x:number;z:number};
export type Building={id:string;kind:"well"|"storage";at:Point};
export type Pipe={id:string;kind:"pipeline";from:Point;to:Point};
export type Entity=Building|Pipe;
export type Tool="well"|"storage"|"pipeline"|"erase"|"navigate";
export const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
export function snap(p:Point):Point{return {x:Math.round(p.x/GRID)*GRID,z:Math.round(p.z/GRID)*GRID};}
export function inside(p:Point,margin=0):boolean{return Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=HALF-margin&&Math.abs(p.z)<=HALF-margin;}
export function radius(kind:Building["kind"]):number{return kind==="well"?4:6;}
export function canPlace(entities:Entity[],kind:Building["kind"],at:Point):boolean{
 return inside(at,radius(kind))&&footprint(at.x,at.z,radius(kind)).range<=2.4&&!entities.some(e=>e.kind!=="pipeline"&&Math.hypot(e.at.x-at.x,e.at.z-at.z)<radius(e.kind)+radius(kind));
}
export function canPipe(entities:Entity[],from:Point,to:Point):boolean{
 return inside(from)&&inside(to)&&!same(from,to)&&!entities.some(e=>e.kind==="pipeline"&&((same(e.from,from)&&same(e.to,to))||(same(e.from,to)&&same(e.to,from))));
}
export function counts(entities:Entity[]){return {well:entities.filter(e=>e.kind==="well").length,storage:entities.filter(e=>e.kind==="storage").length,pipeline:entities.filter(e=>e.kind==="pipeline").length};}
export function endpoint(entities:Entity[],p:Point):Point{
 const nearest=entities.filter((e):e is Building=>e.kind!=="pipeline").map(e=>({e,d:Math.hypot(e.at.x-p.x,e.at.z-p.z)})).sort((a,b)=>a.d-b.d)[0];
 return nearest&&nearest.d<=radius(nearest.e.kind)?{...nearest.e.at}:snap(p);
}
