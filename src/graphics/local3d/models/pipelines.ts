import * as THREE from "three/webgpu";
import type {Building,Pipe} from "../../../construction/sandbox.ts";
import {pipePath,pipeNodes} from "../../../construction/pipes.ts";
import {pipeSpec} from "../../../construction/flow.ts";
import {heightAt} from "../../../construction/terrain.ts";
import {mat,dark,steel,gold} from "./primitives.ts";
import type {ModelResources} from "./resources.ts";
export function pipe(root:THREE.Group,p:Pipe,buildings:Building[],resources?:ModelResources){
 const geometry=(key:string,create:()=>THREE.BufferGeometry)=>resources?resources.geometry(key,create):create();
 const paint=(color:string)=>resources?resources.material(color):mat(color);
 const r=pipeSpec(p.level).radius,clearance=Math.max(.95,r+.45);
 const points=pipePath(p,clearance,buildings).map(p=>new THREE.Vector3(p.x,p.y,p.z));
 if(points.length<2)return;
 // Instanced cylinders and joints follow the exact path without costly CurvePath
 // sampling or a separate draw call for every support/riser on long pipelines.
 const segs=points.slice(1).map((b,i)=>({a:points[i],b})).filter(s=>s.a.distanceToSquared(s.b)>1e-9);
 const material=paint(dark),tubes=new THREE.InstancedMesh(geometry("pipe:tube:"+r,()=>new THREE.CylinderGeometry(r,r,1,10)),material,segs.length);
 const joints=new THREE.InstancedMesh(geometry("pipe:joint:"+r,()=>new THREE.SphereGeometry(r,10,8)),material,points.length);
 const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(),position=new THREE.Vector3(),direction=new THREE.Vector3();
 for(let i=0;i<segs.length;i++){const {a,b}=segs[i];direction.copy(b).sub(a);const length=direction.length();rotation.setFromUnitVectors(up,direction.normalize());position.copy(a).add(b).multiplyScalar(.5);scale.set(1,length,1);tubes.setMatrixAt(i,matrix.compose(position,rotation,scale));}
 for(let i=0;i<points.length;i++)joints.setMatrixAt(i,matrix.makeTranslation(points[i].x,points[i].y,points[i].z));
 tubes.instanceMatrix.needsUpdate=true;joints.instanceMatrix.needsUpdate=true;tubes.computeBoundingSphere();joints.computeBoundingSphere();root.add(tubes,joints);
 const supports=points.filter((q,i)=>i%6===0&&!(p.bridges??[]).some(b=>Math.hypot(q.x-b.at.x,q.z-b.at.z)<b.halfWidth-.5)).map(q=>({q,ground:heightAt(q.x,q.z)})).filter(({q,ground})=>q.y-r-ground>.05);
 if(supports.length){const posts=new THREE.InstancedMesh(geometry("pipe:post:"+r,()=>new THREE.BoxGeometry(Math.max(.7,r*2),1,Math.max(.7,r*2))),paint(steel),supports.length);
 for(let i=0;i<supports.length;i++){const {q,ground}=supports[i],h=q.y-r-ground;position.set(q.x,ground+h/2,q.z);scale.set(1,h,1);rotation.identity();posts.setMatrixAt(i,matrix.compose(position,rotation,scale));}posts.instanceMatrix.needsUpdate=true;posts.computeBoundingSphere();root.add(posts);}
 // End flanges and intermediate connectors retain their original dimensions and materials.
 // Each family now draws in one call instead of one call per connector.
 const flangeMaterial=paint(gold);
 const ends=new THREE.InstancedMesh(geometry("pipe:flange:"+r,()=>new THREE.CylinderGeometry(r+.2,r+.2,.24,16)),flangeMaterial,2);
 for(const [i,q] of [points[0],points[points.length-1]].entries())ends.setMatrixAt(i,matrix.makeTranslation(q.x,q.y,q.z));
 ends.instanceMatrix.needsUpdate=true;ends.computeBoundingSphere();root.add(ends);
 const nodes=pipeNodes(p).slice(1,-1);
 if(nodes.length){
  const connectors=new THREE.InstancedMesh(geometry("pipe:connector:"+r,()=>new THREE.CylinderGeometry(r+.28,r+.28,.5,12)),flangeMaterial,nodes.length);
  for(const [i,q] of nodes.entries())connectors.setMatrixAt(i,matrix.makeTranslation(q.x,heightAt(q.x,q.z)+clearance,q.z));
  connectors.instanceMatrix.needsUpdate=true;connectors.computeBoundingSphere();root.add(connectors);
 }
}
