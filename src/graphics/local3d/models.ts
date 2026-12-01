import * as THREE from "three/webgpu";
import type {Entity,Point} from "../../construction/sandbox.ts";
import {footprint,heightAt,routePoints} from "../../construction/terrain.ts";
const steel="#495155",gold="#c79b42",dark="#25292b",silver="#b7b9b3";
function mat(color:string,metalness=.35){return new THREE.MeshStandardMaterial({color,metalness,roughness:.72});}
function box(root:THREE.Group,w:number,h:number,d:number,x:number,y:number,z:number,color:string){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);root.add(m);return m;
}
function cylinder(root:THREE.Group,a:number,b:number,h:number,x:number,y:number,z:number,color:string,n=24){
 const m=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),mat(color));m.position.set(x,y,z);root.add(m);return m;
}
function beam(root:THREE.Group,a:THREE.Vector3,b:THREE.Vector3,r:number,color:string){
 const d=b.clone().sub(a);if(d.lengthSq()<1e-8)return;
 const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),mat(color));
 m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());root.add(m);
}
function well(root:THREE.Group){
 box(root,7,.35,7,0,.175,0,steel);
 const bottom=[[-2.5,-2.5],[2.5,-2.5],[2.5,2.5],[-2.5,2.5]];
 const top=bottom.map(([x,z])=>[x*.22,z*.22]);
 for(let i=0;i<4;i++){
  const [x,z]=bottom[i],[tx,tz]=top[i];
  beam(root,new THREE.Vector3(x,.4,z),new THREE.Vector3(tx,12,tz),.17,gold);
  for(let j=0;j<3;j++){
   const h=.4+j*3.86,h2=h+3.86;
   const v=(k:number,t:number)=>new THREE.Vector3(bottom[k][0]+(top[k][0]-bottom[k][0])*t,h+(t-j/3)*11.58,bottom[k][1]+(top[k][1]-bottom[k][1])*t);
   const p=v(i,j/3),q=v((i+1)%4,j/3),a=v(i,(j+1)/3),b=v((i+1)%4,(j+1)/3);a.y=h2;b.y=h2;
   beam(root,p,q,.11,steel);beam(root,p,b,.09,gold);beam(root,q,a,.09,gold);
  }
 }
 box(root,2,.4,2,0,12,0,gold);cylinder(root,.3,.3,2,0,1,0,silver);box(root,2.4,.7,1.5,2,.7,0,dark);
}
function tank(root:THREE.Group){
 cylinder(root,5.5,5.5,.4,0,.2,0,steel);
 cylinder(root,4.7,4.7,6,0,3.4,0,silver,32);
 cylinder(root,0.3,4.8,1.1,0,6.95,0,steel,32);
 for(const y of [.65,2.5,4.5,6.3])cylinder(root,4.83,4.83,.12,0,y,0,steel,32);
 box(root,.2,6,.25,4.8,3.2,-.55,gold);box(root,.2,6,.25,4.8,3.2,.55,gold);
 for(let y=.6;y<6.4;y+=.6)box(root,.18,.12,1.2,4.8,y,0,gold);
 cylinder(root,.3,.3,.6,0,7.8,0,gold);
}
function pipe(root:THREE.Group,from:Point,to:Point){
 const points=routePoints(from,to).map(p=>new THREE.Vector3(p.x,p.y,p.z));
 const path=new THREE.CurvePath<THREE.Vector3>();
 for(let i=1;i<points.length;i++)path.add(new THREE.LineCurve3(points[i-1],points[i]));
 const tube=new THREE.Mesh(new THREE.TubeGeometry(path,Math.max(1,points.length*2),.37,8,false),mat(dark));root.add(tube);
 const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/12));
 const supports=new THREE.InstancedMesh(new THREE.BoxGeometry(.85,.65,.85),mat(steel),n+1);
 const matrix=new THREE.Matrix4();
 for(let i=0;i<=n;i++){const t=i/n,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t;matrix.makeTranslation(x,heightAt(x,z)+.32,z);supports.setMatrixAt(i,matrix);}supports.instanceMatrix.needsUpdate=true;root.add(supports);
 for(const p of [points[0],points[points.length-1]])cylinder(root,.57,.57,.24,p.x,p.y,p.z,gold,16);
}
export function model(entity:Entity):THREE.Group{
 const root=new THREE.Group();
 if(entity.kind==="pipeline")pipe(root,entity.from,entity.to);
 else{
  const {x,z}=entity.at,r=entity.kind==="well"?4:6,f=footprint(x,z,r);
  if(entity.kind==="well")well(root);else tank(root);
  root.position.set(x,f.max+.06,z);
  if(f.range>.10){const h=f.range+.25;if(entity.kind==="well")box(root,7.2,h,7.2,0,-h/2,0,"#706a5a");else cylinder(root,5.5,5.5,h,0,-h/2,0,"#706a5a");}
 }
 root.userData.id=entity.id;return root;
}
export function disposeObject(root:THREE.Object3D){root.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)m.geometry.dispose();if(m.material)for(const a of Array.isArray(m.material)?m.material:[m.material])a.dispose();});}
