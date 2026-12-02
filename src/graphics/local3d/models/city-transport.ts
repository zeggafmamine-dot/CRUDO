import type * as THREE from "three/webgpu";
import {box,cylinder} from "./primitives.ts";
import {plot,facade,gable,slab,glass,brick,asphalt,trim} from "./city-common.ts";
import {stone,cream,slate,red,dark,metal,bus,rails} from "./city-urban-common.ts";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
export function transport(g:THREE.Group,kind:CityKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,asphalt);
 switch(kind){
 case "train_station":
  facade(g,23,33,2,-23,0,brick,"classic");gable(g,23.5,33.5,6.75,3,-23,0,slate);
  for(const x of [-4,13,28])rails(g,x,0,44);
  for(const x of [4,21]){box(g,6,.45,42,x,.48,0,stone);for(const z of [-16,-8,0,8,16])box(g,.25,4.3,.25,x,2.7,z,metal);box(g,7,.4,39,x,5,0,slate);}
  {const boiler=cylinder(g,1.25,1.25,6.5,-4,2.0,-6,dark,16);boiler.rotation.x=Math.PI/2;box(g,3.2,2.6,3,-4,2.25,-11,dark);box(g,3.4,.35,3.4,-4,3.7,-11,red);cylinder(g,.32,.42,1.5,-4,3.5,-4,dark,10);for(const x of [-5.55,-2.45])for(const z of [-10,-7,-4]){const wheel=cylinder(g,.8,.8,.24,x,.95,z,red,12);wheel.rotation.z=Math.PI/2;}box(g,3.1,3,10,-4,2.15,5,red);for(let z=1;z<=9;z+=2)for(const x of [-5.6,-2.4])box(g,.14,1,1.4,x,2.6,z,glass);}break;
 case "bus_station":
  facade(g,38,10,1,0,-13,stone,"classic");
  for(const x of [-18,-6,6,18]){box(g,8,.16,18,x,.32,4,"#9c9b92");for(const z of [-3,12])box(g,.3,4.5,.3,x-3,2.55,z,metal);box(g,7,.35,17,x-1,4.9,4,slate);bus(g,x,4,x%12===6?red:cream,10);}break;
 case "tram_depot":
  box(g,38,7,21,0,3.8,-5,brick);gable(g,38.5,21.5,7.3,2.8,0,-5,slate);
  for(const x of [-12,0,12]){box(g,6,5,.22,x,2.8,5.6,dark);rails(g,x,9,15);}
  bus(g,0,10,"#a78248",9);box(g,.15,1.4,.15,0,4,10,metal);box(g,1.5,.15,.15,0,4.7,10,metal);
  for(const x of [-16,16])box(g,.3,6,.3,x,3.3,14,metal);box(g,32,.08,.08,0,6.2,14,metal);break;
 default:throw Error("Unknown transport model "+kind);
 }
}
