import * as THREE from "three/webgpu";
import type {BuildingSpec} from "../../../construction/buildings.ts";
import type {Signal} from "../../../construction/flow.ts";
import {box,dark} from "./primitives.ts";
const lampColors:Record<Signal,number>={red:0xff3434,yellow:0xffd12c,green:0x35ef66};
export function addSignal(root:THREE.Group,s:BuildingSpec){
 const height=new THREE.Box3().setFromObject(root).max.y,scale=Math.max(1,Math.min(2.2,s.width/24));
 const g=new THREE.Group();g.position.set(s.width/2-1.6*scale,height+.6*scale,s.depth/2-1.6*scale);g.scale.setScalar(scale);root.add(g);
 // A small vertical beacon above the installation; no dynamic lights/shadows.
 box(g,1.3,3.8,1.3,0,1.8,0,dark);
 for(const [i,state] of (["red","yellow","green"] as Signal[]).entries()){
  const material=new THREE.MeshBasicMaterial({color:0x252a28});
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.55,10,8),material);lamp.position.set(0,3.1-i*1.25,0);lamp.userData.signalLamp=state;g.add(lamp);
 }
 // Place lamps outside the mast housing on all viewing sides.
 g.children[0].scale.set(.53,1,.53);
}
export function setSignal(root:THREE.Group,state:Signal){
 if(root.userData.signal===state)return false;
 root.userData.signal=state;
 root.traverse(o=>{if(o.userData.signalLamp){const m=o as THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>;const signal=o.userData.signalLamp as Signal;m.material.color.setHex(signal===state?lampColors[signal]:0x242726);}});
 return true;
}
