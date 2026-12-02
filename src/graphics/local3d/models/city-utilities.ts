import type * as THREE from "three/webgpu";
import {box,cylinder,beam,v} from "./primitives.ts";
import {plot,facade,gable,glass,brick,asphalt} from "./city-common.ts";
import {stone,cream,slate,red,metal,dark,bracedTower} from "./city-urban-common.ts";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
export function utilities(g:THREE.Group,kind:CityKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,asphalt);
 switch(kind){
 case "textile_mill":
  for(let i=0;i<4;i++){const x=-20+i*12;box(g,11.5,7,28,x,3.8,-4,brick);gable(g,12,28.5,7.3,3.5,x,-4,slate);box(g,1.8,2,.15,x,8.1,10.3,glass);for(const z of [-15,-8,-1,6])box(g,.14,2.8,3,x-5.8,4,z,glass);}
  facade(g,11,14,2,23,-6,stone,"brick");cylinder(g,1.25,2,27,24,13.8,11,brick,16);cylinder(g,1.5,1.5,.8,24,27.7,11,stone,16);break;
 case "power_station":
  box(g,29,10,24,-11,5.3,-5,brick);gable(g,30,25,10.3,4,-11,-5,slate);
  for(const x of [9,20]){cylinder(g,1.35,2.1,28,x,14.3,-13,brick,16);cylinder(g,1.5,1.5,.9,x,28.5,-13,stone,16);cylinder(g,3.5,3.5,6,x,3.3,-3,metal,16);}
  for(const x of [5,17,26]){box(g,5,2.8,4,x,1.7,11,metal);for(const dx of [-1.4,0,1.4]){cylinder(g,.2,.26,2,x+dx,3.7,11,dark,8);for(let j=0;j<4;j++)cylinder(g,.42,.42,.12,x+dx,3.05+j*.4,11,cream,8);}}
  for(const x of [-25,29])box(g,.4,8,.4,x,4.3,17,metal);beam(g,v(-25,8.3,17),v(29,8.3,17),.10,dark);break;
 case "waterworks":
  facade(g,17,15,2,-15,-9,stone,"classic");
  for(const x of [4,18])for(const z of [-9,9]){cylinder(g,6,6,2.2,x,1.4,z,stone,24);cylinder(g,5.6,5.6,.10,x,2.55,z,"#538396",24);box(g,10.5,.25,.9,x,2.8,z,metal);cylinder(g,.4,.4,1.1,x,3,z,metal,12);}
  for(const z of [-9,9])beam(g,v(-6,.9,z),v(18,.9,z),.32,metal);break;
 case "water_tower":
  bracedTower(g,4.5,15,metal);cylinder(g,6.7,6.7,5.5,0,18,0,metal,24);cylinder(g,0,6.8,2.5,0,22,0,slate,24);cylinder(g,5.7,6.7,1.3,0,14.7,0,slate,24);
  for(const x of [-.65,.65])box(g,.12,15,.12,x,7.8,5,metal);for(let y=1;y<15;y+=.65)box(g,1.3,.10,.13,0,y,5,metal);break;
 default:throw Error("Unknown utility model "+kind);
 }
}
