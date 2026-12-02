import type * as THREE from "three/webgpu";
import {box,cylinder,beam,v} from "./primitives.ts";
import {plot,gable,facade,glass,brick,asphalt,slab,truck} from "./city-common.ts";
import {FACTORY_CHIMNEYS,type FactoryKind} from "../../../construction/factories.ts";
import {CITY_BUILDINGS} from "../../../construction/city-buildings.ts";
const roof="#596365",metal="#9ca5a5",stone="#c3b39b",dark="#41494b";
export function factory(g:THREE.Group,kind:FactoryKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,asphalt);
 for(const c of FACTORY_CHIMNEYS[kind]??[]){
  cylinder(g,c.radius,c.radius*1.6,c.y-.9,c.x,(c.y-.9)/2+.3,c.z,brick,16);
  cylinder(g,c.radius*1.12,c.radius*1.12,.6,c.x,c.y-.3,c.z,dark,16);
 }
 switch(kind){
 case "steelworks":
  facade(g,37,29,2,-14,-7,brick,"brick",4.4);gable(g,37.5,29.5,9.5,4,-14,-7,roof);
  cylinder(g,3.8,5.7,13,16,6.8,5,metal,20);cylinder(g,3,3.8,4,16,15.2,5,dark,16);
  beam(g,v(16,12,5),v(-1,9,5),.65,metal);
  for(const x of [-25,-12,1])box(g,9,2,6,x,1.3,17,"#7b6250");truck(g,26,17);break;
 case "brickworks":
  for(const x of [-17,0]){box(g,14,5,23,x,2.8,-6,brick);gable(g,14.4,23.4,5.3,2,x,-6,roof);box(g,5,3.4,.2,x,2.1,5.6,dark);}
  for(const x of [-23,-12,-1,10,21])for(const z of [11,17])box(g,7,1.8,4,x,1.2,z,"#b57855");break;
 case "machine_factory":
  for(const x of [-16,2]){facade(g,16,25,2,x,-5,"#b9b3a5","modern",3.9);gable(g,16.4,25.4,8.35,2.8,x,-5,roof);}
  for(const x of [-23,23])box(g,.7,9,.7,x,4.8,12,metal);
  box(g,48,.85,.85,0,9.2,12,"#c79b42");box(g,3,1.1,2.2,4,8.3,12,metal);
  beam(g,v(4,8,12),v(4,3,12),.12,dark);truck(g,-12,14);break;
 case "food_factory":
  facade(g,23,23,2,-9,-4,stone,"classic",3.8);gable(g,23.5,23.5,8.15,2,-9,-4,roof);
  for(const x of [9,18]){cylinder(g,3.6,3.6,10,x,5.3,6,metal,18);cylinder(g,0,3.7,2,x,11.3,6,roof,18);}
  truck(g,-12,12,"#d6c6a9");break;
 case "sawmill":
  box(g,31,5.8,24,-10,3.2,-4,"#9d8264");gable(g,31.5,24.5,6.1,3,-10,-4,roof);
  box(g,9,4.3,.22,-10,2.45,8.1,dark);
  for(const x of [13,22])for(let i=0;i<4;i++){const log=cylinder(g,.65,.65,12,x+(i%2)*1.5,.95+Math.floor(i/2)*1.2,9,"#866442",10);log.rotation.x=Math.PI/2;}
  truck(g,-19,15,"#8b9b77");break;
 }
}
