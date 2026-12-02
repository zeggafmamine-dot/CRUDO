import type * as THREE from "three/webgpu";
import {realMap} from "../../../construction/real-map.js";
import {box,cylinder,beam,v} from "./primitives.ts";
import {glass,trim} from "./city-common.ts";
export const stone="#d4c6ab",slate="#59646a",cream="#e2d6be",dark="#343b3e",red="#a34e43",green="#788f70",metal="#9ca9aa";
export function columns(g:THREE.Group,w:number,z:number,h:number,n:number){
 for(let i=0;i<n;i++)cylinder(g,.38,.48,h,(i-(n-1)/2)*w/(n-1),.3+h/2,z,stone,10);
 box(g,w+2,.45,2.4,0,h+.5,z,trim);
}
export function storefront(g:THREE.Group,w:number,x:number,z:number,c:string){
 box(g,w-1,2.2,.15,x,1.55,z,glass);box(g,w-1,.55,.28,x,3,z,c);
 for(let i=0;i<5;i++)box(g,(w-1)/5,.18,1.4,x+(i-2)*(w-1)/5,2.8,z+.65,i%2?cream:c);
}
export function car(g:THREE.Group,x:number,z:number,c:string,length=4.5){
 if(realMap.id==="newyork")return;
 box(g,1.9,1.05,length,x,.92,z,c);box(g,1.65,.8,length*.52,x,1.75,z,glass);box(g,1.7,.16,length*.48,x,2.18,z,c);
 for(const xx of [x-.94,x+.94])for(const zz of [z-length*.32,z+length*.32])box(g,.32,.6,.65,xx,.58,zz,dark);
}
export function bus(g:THREE.Group,x:number,z:number,c:string,length=10){
 if(realMap.id==="newyork")return;
 box(g,2.6,2.65,length,x,1.88,z,c);box(g,2.65,.3,length,x,3.3,z,cream);
 for(const side of [-1,1])for(let i=0;i<Math.floor(length/1.6);i++)box(g,.09,1,1.25,x+side*1.31,2.4,z-length/2+1+i*1.6,glass);
 box(g,2.2,1.1,.12,x,2.4,z+length/2+.03,glass);
 for(const xx of [x-1.28,x+1.28])for(const zz of [z-length*.32,z+length*.32])box(g,.35,.85,.85,xx,.63,zz,dark);
}
export function tree(g:THREE.Group,x:number,z:number){
 cylinder(g,.25,.32,2.6,x,1.55,z,"#705b43",7);
 cylinder(g,0,1.7,3.8,x,3.8,z,green,9);
}
export function rails(g:THREE.Group,x:number,z:number,length:number){
 for(const dx of [-.85,.85])box(g,.14,.18,length,x+dx,.46,z,metal);
 for(let i=0;i<Math.floor(length/1.5);i++)box(g,2.7,.13,.28,x,.32,z-length/2+.75+i*1.5,"#655445");
}
export function stair(g:THREE.Group,w:number,x:number,z:number){for(let i=0;i<3;i++)box(g,w,.16*(i+1),1.8-i*.45,x,.31+.08*i,z-i*.22,stone);}
export function cross(g:THREE.Group,x:number,y:number,z:number,size:number){
 box(g,size*.22,size,.14,x,y,z,cream);box(g,size,size*.22,.14,x,y,z,cream);
}
export function bracedTower(g:THREE.Group,r:number,h:number,c:string){
 for(const x of [-r,r])for(const z of [-r,r])box(g,.48,h,.48,x,.3+h/2,z,c);
 for(const z of [-r,r]){beam(g,v(-r,.6,z),v(r,h*.52,z),.14,c);beam(g,v(r,.6,z),v(-r,h*.52,z),.14,c);beam(g,v(-r,h*.52,z),v(r,h,z),.14,c);beam(g,v(r,h*.52,z),v(-r,h,z),.14,c);}
 for(const x of [-r,r]){beam(g,v(x,.6,-r),v(x,h*.52,r),.14,c);beam(g,v(x,.6,r),v(x,h*.52,-r),.14,c);beam(g,v(x,h*.52,-r),v(x,h,r),.14,c);beam(g,v(x,h*.52,r),v(x,h,-r),.14,c);}
}
