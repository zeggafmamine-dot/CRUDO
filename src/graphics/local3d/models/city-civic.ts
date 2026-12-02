import type * as THREE from "three/webgpu";
import {realMap} from "../../../construction/real-map.js";
import {box,cylinder} from "./primitives.ts";
import {plot,facade,house,gable,slab,glass,brick,asphalt,trim} from "./city-common.ts";
import {stone,cream,slate,red,green,dark,columns,stair,car,tree,cross} from "./city-urban-common.ts";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
export function civic(g:THREE.Group,kind:CityKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,kind==="university"||kind==="church"?"#899471":asphalt);
 switch(kind){
 case "hospital":
  facade(g,38,19,4,0,-10,cream,"modern");
  for(const x of [-20,20])facade(g,13,16,2,x,7,stone,"classic");
  box(g,12,3.6,7,0,2.1,7,glass);slab(g,16,8,4.2,0,9,cream);box(g,5,.95,.2,0,4.4,13.1,red);cross(g,0,4.4,13.23,.7);
  if(realMap.id!=="newyork")for(const x of [-8,8]){car(g,x,17,cream,6);box(g,1.5,.15,1.7,x,2.29,17,red);}break;
 case "fire_station":
  box(g,22,6,14,0,3.3,-3,brick);gable(g,22.4,14.4,6.3,1.8,0,-3,slate);
  for(const x of [-6.5,0,6.5]){box(g,5.4,4,.2,x,2.3,4.1,dark);box(g,5.1,.22,.23,x,3.3,4.23,cream);}
  box(g,4,13,4,9,6.8,-7,stone);gable(g,4.4,4.4,13.3,1.6,9,-7,slate);
  car(g,-5,8,red,5);car(g,5,8,red,5);break;
 case "police_station":
  facade(g,21,14,2,0,-3,stone,"classic");columns(g,6,5.3,3.2,4);box(g,7,.55,.2,0,4,6,slate);
  for(const x of [-6,6])car(g,x,8,slate);break;
 case "post_office":
  facade(g,21,15,2,0,-2,brick,"classic");box(g,7,2.9,1.4,0,1.8,6,glass);slab(g,9,3,3.4,0,6,stone);
  for(const x of [-9,9])box(g,.9,1.5,.9,x,1.1,7,red);car(g,7,8,cream,5);break;
 case "library":
  facade(g,25,17,2,0,-3,stone,"classic",3.9);columns(g,18,6.5,6.2,6);gable(g,20,2.5,6.8,2,0,6.5,stone);stair(g,16,0,9);break;
 case "university":
  house(g,44,18,3,0,-14,brick,slate,3.5);
  for(const x of [-23,23])house(g,13,29,2,x,3,stone,slate,2.5);
  slab(g,30,17,.29,0,7,"#b8ab92");for(const x of [-13,13])for(const z of [0,14])tree(g,x,z);
  cylinder(g,2.8,2.8,.5,0,.5,7,stone,24);cylinder(g,2.45,2.45,.12,0,.82,7,"#648c98",24);cylinder(g,.3,.5,1.8,0,1.35,7,stone,12);break;
 case "museum":
  facade(g,34,21,2,0,-2,stone,"classic",4);columns(g,24,10.2,6.6,8);gable(g,26,3,7.15,2.5,0,10.2,stone);stair(g,24,0,13);
  box(g,12,1.8,10,0,9.3,-2,glass);gable(g,12,10,10.2,1.7,0,-2,glass);break;
 case "church":
  box(g,15,9,25,0,4.8,-2,stone);gable(g,15.7,25.7,9.3,5,0,-2,slate);
  cylinder(g,6.5,6.5,7,0,3.8,-12,stone,16);cylinder(g,0,6.7,4,0,9.3,-12,slate,16);
  for(const x of [-7.58,7.58])for(const z of [-9,-3,3,9])box(g,.16,3.8,1.6,x,5,z,glass);
  box(g,6,17,6,0,8.8,11,stone);for(const x of [-1.4,1.4])box(g,1.1,2.6,.18,x,14,14.1,dark);
  cylinder(g,0,4.5,7,0,20.8,11,slate,4);box(g,.14,1.6,.14,0,25.1,11,stone);box(g,.9,.13,.14,0,25.3,11,stone);
  box(g,2.7,4.5,.2,0,2.6,14.1,dark);break;
 case "theatre":
  facade(g,30,18,2,0,1,stone,"classic",3.8);box(g,22,13,10,0,6.8,-8,brick);
  slab(g,18,4,4,0,12,red);for(const x of [-6,-2,2,6])box(g,2.3,3.1,.18,x,1.9,10.1,glass);columns(g,14,12.7,3.2,5);break;
 default:throw Error("Unknown civic model "+kind);
 }
}
