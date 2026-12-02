import * as THREE from "three/webgpu";
import type {BuildingSpec} from "../../../construction/buildings.ts";
import {steel,gold,dark,silver,red,concrete,box,cylinder,beam,v,local} from "./primitives.ts";
function tank(root:THREE.Group,r:number,h:number,ladder=true){
 cylinder(root,r+.25,r+.25,.32,0,.16,0,steel,24);
 cylinder(root,r,r,h,0,.32+h/2,0,silver,24);
 cylinder(root,.32,r+.06,.65,0,.32+h+.325,0,steel,24);
 for(const y of [.5,h*.48,h-.05])cylinder(root,r+.07,r+.07,.11,0,.32+y,0,steel,24);
 if(ladder){for(const z of [-.42,.42])box(root,.12,h,.12,r+.12,.32+h/2,z,gold);
 for(let y=.5;y<h;y+=.65)box(root,.12,.09,.9,r+.12,.32+y,0,gold);}
 cylinder(root,.22,.22,.45,0,h+1.1,0,gold,12);
}
export function storage(root:THREE.Group,level:number,s:BuildingSpec){
 box(root,s.width-.4,.35,s.depth-.4,0,.175,0,concrete);
 const layouts:Record<number,number[][]>={
 1:[[0,0,4.7,6]],2:[[0,0,6.1,9]],3:[[-5.7,0,4.5,6],[5.7,0,4.5,6]],
 4:[[-7,-3,4.3,6],[7,-3,4.3,6],[0,4.6,3.9,5.4]],
 5:[[-9,-4,5.4,8],[9,-4,5.4,8],[0,5.6,5.2,9]],
 6:[[-9,-7,6,10],[9,-7,6,10],[-9,7,5.2,8],[9,7,5.2,8]],
 7:[[-12,-7,6.5,11],[0,-7,4.8,8],[12,-7,6.5,11],[-8,8,6,10],[8,8,6,10]],
 8:[[-15,-9,6.7,12],[0,-9,6.7,12],[15,-9,6.7,12],[-15,9,5.6,9],[0,9,5.6,9],[15,9,5.6,9]],
 9:[[-21,-10,6.8,12],[-7,-10,6.3,11],[7,-10,6.3,11],[21,-10,6.8,12],[-21,10,6,10],[-7,10,5.8,10],[7,10,5.8,10],[21,10,6,10]],
 10:[[-27,-12,6.8,15],[-13.5,-12,6.2,13],[0,-12,6.2,13],[13.5,-12,6.2,13],[27,-12,6.8,15],[-27,12,6.5,12],[-13.5,12,6,11],[0,12,6,11],[13.5,12,6,11],[27,12,6.5,12]]
 };
 const layout=layouts[level]!;
 for(const [x,z,r,h] of layout){tank(local(root,x,z),r,h);if(level>1){const side=z<0?1:-1;beam(root,v(x,.95,z+side*r),v(x,.95,z+side*(r+1)),.18,red);}}
 if(level>1){
 const lo=-s.width/2+1.2,hi=s.width/2-1.2;
 if(level<=5){const z=s.depth/2-1.2;beam(root,v(lo,.8,z),v(hi,.8,z),.22,dark);
 for(const [x,tz,r] of layout)beam(root,v(x,.8,tz+r),v(x,.8,z),.18,steel);}
 else{beam(root,v(lo,.8,0),v(hi,.8,0),.25,dark);for(const [x,z,r] of layout){beam(root,v(x,.8,z-Math.sign(z)*r),v(x,.8,0),.18,steel);cylinder(root,.32,.32,.25,x,.99,0,red,12);}}
 }
}
