import * as THREE from "three/webgpu";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
// Merge static building parts by material to avoid hundreds of draw calls at high levels.
export function batch(root:THREE.Group){
 root.updateMatrixWorld(true);
 const groups=new Map<string,THREE.Mesh[]>();
 root.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshStandardMaterial){const key=o.material.color.getHexString()+":"+o.material.metalness+":"+o.material.roughness;const a=groups.get(key)??[];a.push(o);groups.set(key,a);}});
 for(const meshes of groups.values()){
  if(meshes.length<2)continue;
  const copies=meshes.map(m=>{const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);return g;});
  const merged=mergeGeometries(copies);for(const g of copies)g.dispose();if(!merged)continue;
  const material=meshes[0].material as THREE.MeshStandardMaterial;
  for(const m of meshes){m.removeFromParent();m.geometry.dispose();if(m.material!==material)(m.material as THREE.Material).dispose();}
  merged.computeBoundingSphere();root.add(new THREE.Mesh(merged,material));
 }
}
// Shared resources belong to a scene library, not to an individual mesh.
const shared=new WeakSet<THREE.BufferGeometry|THREE.Material>();
export class ModelResources {
 private geometries=new Map<string,THREE.BufferGeometry>();
 private materials=new Map<string,THREE.MeshStandardMaterial>();
 private owned=new Set<THREE.BufferGeometry|THREE.Material>();
 private own<T extends THREE.BufferGeometry|THREE.Material>(resource:T):T{
  this.owned.add(resource);shared.add(resource);return resource;
 }
 geometry(key:string,create:()=>THREE.BufferGeometry){
  let g=this.geometries.get(key);if(!g){g=this.own(create());this.geometries.set(key,g);}return g;
 }
 material(color:string,metalness=.35){
  const key=color+":"+metalness;
  let m=this.materials.get(key);if(!m){m=this.own(new THREE.MeshStandardMaterial({color,metalness,roughness:.72}));this.materials.set(key,m);}return m;
 }
 adopt(root:THREE.Object3D){
  root.traverse(o=>{const m=o as THREE.Mesh;
   if(m.geometry)this.own(m.geometry);
   if(m.material)for(const a of Array.isArray(m.material)?m.material:[m.material])this.own(a);
  });
 }
 dispose(){
  for(const resource of this.owned){shared.delete(resource);resource.dispose();}
  this.owned.clear();this.geometries.clear();this.materials.clear();
 }
}
/** Releases private GPU buffers without destroying resources shared by live models. */
export function disposeObject(root:THREE.Object3D){
 const released=new Set<THREE.BufferGeometry|THREE.Material>();
 const release=(r:THREE.BufferGeometry|THREE.Material)=>{if(!shared.has(r)&&!released.has(r)){released.add(r);r.dispose();}};
 root.traverse(o=>{
  if(o instanceof THREE.InstancedMesh)o.dispose();
  const m=o as THREE.Mesh;
  if(m.geometry)release(m.geometry);
  if(m.material)for(const a of Array.isArray(m.material)?m.material:[m.material])release(a);
 });
}
