import * as THREE from "three/webgpu";
export const steel="#495155",gold="#c79b42",dark="#25292b",silver="#b7b9b3";
export function mat(color:string,metalness=.35){return new THREE.MeshStandardMaterial({color,metalness,roughness:.72});}
export function box(root:THREE.Group,w:number,h:number,d:number,x:number,y:number,z:number,color:string){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);root.add(m);return m;
}
export function cylinder(root:THREE.Group,a:number,b:number,h:number,x:number,y:number,z:number,color:string,n=24){
 const m=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),mat(color));m.position.set(x,y,z);root.add(m);return m;
}
export function beam(root:THREE.Group,a:THREE.Vector3,b:THREE.Vector3,r:number,color:string){
 const d=b.clone().sub(a);if(d.lengthSq()<1e-8)return;
 const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),mat(color));
 m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());root.add(m);
}
export const red="#984f37",concrete="#77736a",blue="#617b85";
export const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
export function local(root:THREE.Group,x:number,z:number){const g=new THREE.Group();g.position.set(x,.35,z);root.add(g);return g;}
