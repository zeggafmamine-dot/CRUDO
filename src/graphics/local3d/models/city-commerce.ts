import type * as THREE from "three/webgpu";
import {box} from "./primitives.ts";
import {plot,facade,gable,slab,glass,brick,asphalt,trim} from "./city-common.ts";
import {stone,cream,slate,red,green,storefront,car,tree} from "./city-urban-common.ts";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
export function commerce(g:THREE.Group,kind:CityKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,asphalt);
 switch(kind){
 case "market_hall":
  for(const x of [-8,8]){box(g,14.5,5.6,20,x,3.1,-3,brick);gable(g,15,20.5,5.9,3.3,x,-3,slate);for(const z of [-9,-3,3])box(g,.13,2.2,2.5,x+(x<0?-7.3:7.3),3.6,z,glass);box(g,9,4,.2,x,2.3,7.1,glass);}
  for(let i=0;i<5;i++){const x=-14+i*7,c=i%2?green:red;box(g,3.5,1.2,2.5,x,.9,11,stone);for(const dx of [-1.6,1.6])box(g,.15,2.8,.15,x+dx,1.7,11,slate);box(g,4,.22,3.5,x,3.15,11,c);}break;
 case "shops":
  for(let i=0;i<4;i++){const x=-13.5+9*i;facade(g,8.5,12,2+(i%2),x,-2,[cream,brick,"#bdc4ad","#c0a08c"][i],"classic");storefront(g,8,x,4.2,[red,green,slate,"#b08a4d"][i]);}break;
 case "hotel":
  facade(g,27,19,5,0,-3,cream,"classic");box(g,10,3.1,3,0,1.9,8,glass);slab(g,13,5,3.6,0,9,red);for(const x of [-5,5])box(g,.35,3.3,.35,x,1.95,11,trim);
  for(const x of [-13,13])tree(g,x,8);car(g,0,12,slate);break;
 case "office_block":
  facade(g,24,20,8,0,-2,"#a4b9bb","modern");box(g,8,2,7,0,26, -3,slate);box(g,.16,4,.16,2,29,-3,slate);slab(g,10,4,3.4,0,10,cream);break;
 default:throw Error("Unknown commerce model "+kind);
 }
}
