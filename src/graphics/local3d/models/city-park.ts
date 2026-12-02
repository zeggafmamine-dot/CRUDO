import type * as THREE from "three/webgpu";
import {box,cylinder} from "./primitives.ts";
import {plot} from "./city-common.ts";
import {tree} from "./city-urban-common.ts";
/** A modest formal park with tree-lined paths and a central fountain. */
export function urbanPark(g:THREE.Group){
 plot(g,68,56,"#718b55");
 box(g,64,.10,4,0,.29,0,"#c4b695");box(g,4,.10,52,0,.30,0,"#c4b695");
 for(const x of [-29,29])box(g,2,.10,50,x,.29,0,"#b7aa8d");
 for(const z of [-24,24])box(g,58,.10,2,0,.29,z,"#b7aa8d");
 for(const x of [-23,-14,14,23])for(const z of [-18,18])tree(g,x,z);
 for(const x of [-23,23])for(const z of [-9,9])tree(g,x,z);
 for(const x of [-10,10])for(const z of [-4,4]){
  box(g,3,.28,.8,x,.8,z,"#936741");
  box(g,3,.65,.16,x,1.08,z+(z>0?.36:-.36),"#936741");
  for(const dx of [-1.1,1.1])box(g,.2,.6,.5,x+dx,.51,z,"#525751");
 }
 cylinder(g,5.6,5.6,.6,0,.54,0,"#d1c5ae",24);
 cylinder(g,5.1,5.1,.10,0,.89,0,"#6a9da9",24);
 cylinder(g,.65,.9,2,0,1.8,0,"#d1c5ae",12);
 cylinder(g,1.7,.6,.3,0,2.9,0,"#d1c5ae",18);
}
