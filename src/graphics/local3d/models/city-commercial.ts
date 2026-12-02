import type * as THREE from "three/webgpu";
import {box,cylinder,beam,v} from "./primitives.ts";
import {plot,facade,slab,house,gable,truck,trim,brick,glass,asphalt} from "./city-common.ts";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
const stone="#d4c8ad",roof="#60696a",metal="#9ca5a5",red="#a34c3b";
function portico(g:THREE.Group,w:number,z:number,h:number,n:number){
 for(let i=0;i<n;i++)cylinder(g,.47,.59,h,(i-(n-1)/2)*w/(n-1),h/2+.4,z,stone,12);
 slab(g,w+2,3,h+.5,0,z,trim);gable(g,w+2,2.8,h+.65,1.9,0,z,stone);
}
export function commercial(g:THREE.Group,kind:CityKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,asphalt);
 switch(kind){
 case "logistics_land":
  for(const x of [-14,14]){box(g,24,7,23,x,3.8,-7,metal);gable(g,24.5,23.5,7.3,2,x,-7,roof);for(let i=0;i<4;i++)box(g,4,3.4,.22,x-8+i*5.3,2,4.65,"#343e42");}
  slab(g,52,5,.3,0,8,"#a7a5a0");for(let i=0;i<4;i++)truck(g,-20+i*13,14,i%2?stone:"#77919a");break;
 case "logistics_water":
  box(g,69,.15,18,0,.28,-13,"#437e95");box(g,69,.35,22,0,.35,9,"#b3aea2");
  for(const x of [-23,0,23]){for(const dx of [-3,3])box(g,.75,12,.75,x+dx,6.5,1,red);box(g,7,1,1,x,12.5,1,red);beam(g,v(x,12.5,1),v(x,16,-14),.36,red);beam(g,v(x,16,-14),v(x,4,-14),.10,"#454b50");}
  for(let i=0;i<5;i++){box(g,8,2.6,2.6,-25+i*12,1.65,14,i%2?red:"#6b8994");if(i%2===0)box(g,8,2.6,2.6,-25+i*12,4.25,14,"#d5a555");}break;
 case "headquarters":
  facade(g,22,17,5,0,-2,"#bdc9c7","modern");box(g,8,3.4,4,0,1.95,8,glass);slab(g,10,5,3.8,0,9,stone);break;
 case "refinery":
  for(let i=0;i<4;i++){const x=-24+i*12,h=14+i*4;cylinder(g,2,2,h,x,h/2+.4,-12,metal,16);for(let y=3;y<h;y+=4)cylinder(g,2.4,2.4,.32,x,y,-12,roof,16);cylinder(g,.7,.7,2,x,h+1.4,-12,roof,12);}
  for(const x of [-24,-8,8,24]){cylinder(g,5,5,5.5,x,3.0,13,"#d2d3cb",24);cylinder(g,0,5,.9,x,6.2,13,metal,24);beam(g,v(x,2,8),v(x,2,-10),.28,red);}
  box(g,12,6,11,30,3.3,-13,brick);cylinder(g,1.15,1.55,23,31,11.8,-12,brick,12);cylinder(g,1.18,1.18,2,31,21,-12,stone,12);beam(g,v(-24,2.5,7),v(24,2.5,7),.45,metal);break;
 case "gas_station":
  box(g,13,3.8,7,6,2.2,-7,stone);box(g,10,1.8,.15,6,2,-3.45,glass);
  for(const x of [-10,2]){for(const z of [-1,6])box(g,.38,4.5,.38,x,2.5,z,metal);box(g,1.3,1.9,.8,x,1.25,2.3,red);box(g,.85,.58,.08,x,1.67,2.75,glass);}
  box(g,22,.55,10,-4,4.85,2.5,stone);box(g,22,.32,.28,-4,4.65,7.6,red);break;
 case "bank":facade(g,18,13,2,0,-2,stone,"classic");portico(g,12,6.1,5.3,4);break;
 case "central_bank":facade(g,36,23,3,0,-3,stone,"classic",3.9);portico(g,28,10.5,9.3,8);for(let i=0;i<3;i++)slab(g,32-i*2,5-i,.4+i*.26,0,14-i*.4,trim);break;
 case "town_hall":
  house(g,28,17,2,0,-4,stone,"#82634c",3);box(g,7,15,7,0,7.8,3,stone);gable(g,7.5,7.5,15.4,3,0,3,"#82634c");
  {const clock=cylinder(g,1.6,1.6,.18,0,12,6.58,"#eee2c2",32);clock.rotation.x=Math.PI/2;box(g,.12,1.1,.12,0,12.4,6.72,"#343638");box(g,.8,.12,.12,.35,12,6.72,"#343638");}break;
 case "school":
  facade(g,36,13,2,0,-9,brick,"classic");for(const x of [-12,12])box(g,6,.12,9,x,.33,9,"#7b9270");box(g,16,.12,10,0,.33,9,"#ba8b64");
  for(const x of [-6,6]){box(g,.18,2.7,.18,x,1.65,9,"#e2d6c1");box(g,.18,1.25,1.5,x,2.55,9,"#e2d6c1");}break;
 default:throw Error("Unknown commercial model "+kind);
 }
}
