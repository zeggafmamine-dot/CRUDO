import * as THREE from "three/webgpu";
import {box} from "./primitives.ts";
import {plot,house,facade,slab,trim,brick,glass} from "./city-common.ts";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
export function residential(g:THREE.Group,kind:CityKind){
 const s=CITY_BUILDINGS[kind];plot(g,s.width,s.depth,kind.startsWith("flats")||kind.startsWith("tower")?"#aaa69a":"#7f926b");
 switch(kind){
 case "cottage":house(g,8,7,1,0,-1,"#e1d6b9","#7c503e");break;
 case "bungalow":facade(g,11,8,1,0,-1,"#e7d8b9","modern");slab(g,12,2,2.9,0,4);for(const x of [-4,4])box(g,.28,2.7,.28,x,1.5,4,trim);break;
 case "brick_house":house(g,8,11,2,0,-1,brick,"#514b4c",2.4);break;
 case "villa":house(g,12,10,2,0,-2,"#e8d8bc","#8e5e47",2.6);house(g,5,7,1,-7,0,"#e8d8bc","#8e5e47");house(g,5,7,1,7,0,"#e8d8bc","#8e5e47");slab(g,4,4,.3,0,6);break;
 case "duplex":for(const x of [-4.6,4.6])house(g,8.8,11,2,x,-1,x<0?"#d8c6a9":"#c89d7d","#6c5350");break;
 case "rowhouses":for(let i=0;i<4;i++)house(g,6.6,11,2,-10.5+i*7,-1,["#bd7f65","#d8c6a9","#a9654e","#d6ad83"][i],["#574f4d","#835e49","#514b4c","#815745"][i],2.1);break;
 case "flats3":facade(g,19,15,3,0,-1,"#d9c6a4","classic");slab(g,19.5,15.5,10,0,-1);break;
 case "flats4":facade(g,19,19,4,0,-1,brick,"brick");break;
 case "flats5":facade(g,23,15,5,0,-1,"#e0e0d5","modern");break;
 case "flats6":facade(g,12,22,6,-8,0,"#d5c6b0","modern");facade(g,16,10,6,6,-6,"#d5c6b0","modern");break;
 case "tower8":facade(g,15,15,8,0,0,"#c0c6c3","modern");box(g,4,1.5,5,0,25.9,0,"#838889");break;
 case "tower12":facade(g,19,19,2,0,0,"#a4aaa9","modern");{const upper=new THREE.Group();facade(upper,15,15,10,0,0,"#d4d7cf","modern");upper.position.y=6.2;g.add(upper);}box(g,4,2,4,0,38.5,0,glass);break;
 default:throw Error("Unknown residential model "+kind);
 }
}
