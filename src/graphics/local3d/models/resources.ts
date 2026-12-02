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
export function disposeObject(root:THREE.Object3D){root.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)m.geometry.dispose();if(m.material)for(const a of Array.isArray(m.material)?m.material:[m.material])a.dispose();});}
