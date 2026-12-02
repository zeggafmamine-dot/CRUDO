import * as THREE from "three/webgpu";
import {realMap} from "../../construction/real-map.js";
import {fbm,noise} from "../../construction/terrain.ts";
import {LANDSCAPE_BANDS,exteriorHeight,cellPerimeter,type LandscapeBand} from "./landscape.ts";
import {terrainWeights} from "./terrain-palette.ts";

/** Eight fixed meshes surrounding the playable terrain; no picking, grid or dynamic LOD. */
export function createExterior(material:THREE.Material){
 const group=new THREE.Group(),id=realMap.id,heights=new Map<string,number>();
 const height=(x:number,z:number)=>{const key=x+":"+z;let y=heights.get(key);if(y===undefined){y=exteriorHeight(x,z);heights.set(key,y);}return y;};
 function strip(x0:number,z0:number,x1:number,z1:number,band:LandscapeBand){
  const pos:number[]=[],normals:number[]=[],uv:number[]=[],colors:number[]=[],weights:number[]=[],indices:number[]=[],vertices=new Map<string,number>();
  function vertex(x:number,z:number){
   const key=x+":"+z,existing=vertices.get(key);if(existing!==undefined)return existing;
   const i=pos.length/3,y=height(x,z);vertices.set(key,i);pos.push(x,y,z);uv.push(x,z);
   // Use the same derivative spacing as the core at its seam.
   const spacing=Math.max(Math.abs(x),Math.abs(z))<=band.inner?4:Math.min(16,band.step/2);
   const dx=(height(x+spacing,z)-height(x-spacing,z))/(2*spacing),dz=(height(x,z+spacing)-height(x,z-spacing))/(2*spacing);
   const length=Math.hypot(dx,1,dz);normals.push(-dx/length,1/length,-dz/length);
   const moisture=fbm(x,z,170,3,0x43525544+151),detail=fbm(x,z,34,3,0x43525544+181);
   weights.push(...terrainWeights(id,y,Math.hypot(dx,dz),moisture,detail));
   const tint=.84+.14*(moisture+1)/2+.11*detail+.035*noise(x/80,z/80);colors.push(tint,tint,tint);
   return i;
  }
  for(let z=z0;z<z1;z+=band.step)for(let x=x0;x<x1;x+=band.step){
   const perimeter=cellPerimeter(x,z,band),ids=perimeter.map(p=>vertex(p.x,p.z));
   if(ids.length===4)indices.push(ids[0],ids[1],ids[3],ids[3],ids[1],ids[2]);
   else{const center=vertex(x+band.step/2,z+band.step/2);for(let i=0;i<ids.length;i++)indices.push(center,ids[i],ids[(i+1)%ids.length]);}
  }
  const g=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(pos,3)).setAttribute("normal",new THREE.Float32BufferAttribute(normals,3)).setAttribute("uv",new THREE.Float32BufferAttribute(uv,2)).setAttribute("color",new THREE.Float32BufferAttribute(colors,3)).setAttribute("terrainBlend",new THREE.Float32BufferAttribute(weights,3));
  g.setIndex(indices);g.computeBoundingSphere();g.computeBoundingBox();const mesh=new THREE.Mesh(g,material);mesh.userData.decorativeTerrain=true;group.add(mesh);
 }
 for(const band of LANDSCAPE_BANDS){const h=band.inner,o=band.outer;
  strip(-o,-o,o,-h,band);strip(-o,h,o,o,band);strip(-o,-h,-h,h,band);strip(h,-h,o,h,band);
 }
 return {group,release(){for(const m of group.children)(m as THREE.Mesh).geometry.dispose();group.clear();}};
}
