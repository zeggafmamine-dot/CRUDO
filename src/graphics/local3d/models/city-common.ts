import * as THREE from "three/webgpu";
import {realMap} from "../../../construction/real-map.js";
import {box,mat} from "./primitives.ts";
export const glass="#416777",trim="#ddd0b6",asphalt="#555b5d",brick="#a86248";
export function plot(g:THREE.Group,w:number,d:number,c="#8a9270"){box(g,w,.24,d,0,.12,0,c);}
export function slab(g:THREE.Group,w:number,d:number,y:number,x=0,z=0,c=trim){box(g,w,.34,d,x,y,z,c);}
export function gable(g:THREE.Group,w:number,d:number,base:number,rise:number,x:number,z:number,c:string){
 const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,rise);shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});geo.translate(0,0,-d/2);
 const m=new THREE.Mesh(geo,mat(c,.08));m.position.set(x,base,z);g.add(m);
}
export function facade(g:THREE.Group,w:number,d:number,floors:number,x:number,z:number,wall:string,style:"classic"|"modern"|"brick"="classic",floorH=3.1){
 const h=floors*floorH;box(g,w,h,d,x,.3+h/2,z,wall);
 slab(g,w+.35,d+.35,h+.46,x,z,style==="modern"?"#dce4e3":"#7b7165");
 const cols=Math.max(2,Math.floor(w/3.5)),sides=Math.max(2,Math.floor(d/3.8));
 for(let f=0;f<floors;f++){const y=1.95+f*floorH;
  for(let i=0;i<cols;i++){const xx=x+(i-(cols-1)/2)*w/cols;for(const zz of [z-d/2-.055,z+d/2+.055]){box(g,style==="modern"?1.8:1.35,1.55,.13,xx,y,zz,glass);if(style==="modern"&&f>0&&(i+f)%2===0){box(g,2.1,.19,.85,xx,y-.94,zz+(zz>z?.38:-.38),trim);box(g,2.05,.48,.12,xx,y-.65,zz+(zz>z?.78:-.78),glass);}}}
  for(let i=0;i<sides;i++){const zz=z+(i-(sides-1)/2)*d/sides;for(const xx of [x-w/2-.06,x+w/2+.06])box(g,.14,1.55,1.25,xx,y,zz,glass);}
  if(style!=="modern"&&f>0)slab(g,w+.15,d+.15,f*floorH+.3,x,z,trim);
 }
 box(g,1.6,2.25,.25,x,1.35,z+d/2+.12,"#4d514f");return h+.55;
}
export function house(g:THREE.Group,w:number,d:number,floors:number,x:number,z:number,wall:string,roof:string,rise=2){
 const h=facade(g,w,d,floors,x,z,wall,"classic",2.9);
 gable(g,w+.45,d+.45,h,rise,x,z,roof);box(g,.75,2,.75,x+w*.25,h+rise*.6,z-d*.22,brick);
}
export function truck(g:THREE.Group,x:number,z:number,c="#bdb7aa"){
 if(realMap.id==="newyork")return;
 box(g,2.6,1.6,5.5,x,1.35,z,c);box(g,2.6,1.9,1.9,x,1.45,z+3.1,"#e5d6b7");box(g,2.1,.75,.1,x,1.95,z+4.08,glass);
 for(const xx of [x-1.22,x+1.22])for(const zz of [z-1.9,z+2.7])box(g,.45,.8,.85,xx,.48,zz,"#25292b");
}
