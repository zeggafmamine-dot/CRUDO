import * as THREE from "three/webgpu";
import {realMap} from "../../construction/real-map.js";
import {HALF,GRID,TILE,vertexHeight,surface,noise} from "../../construction/terrain.ts";
import {terrainWeights} from "./terrain-palette.ts";
import {createGroundMaterial} from "./terrain-material.ts";
import {createExterior} from "./terrain-exterior.ts";
// Fixed visual resolution: geometry is created once, never changed by zoom or pan.
export const TERRAIN_STEP=8;
export function createTerrain(onReady:()=>void=()=>{}){
 const group=new THREE.Group(),grid=new THREE.Group(),tiles:THREE.Mesh[]=[];
 const mapId=realMap.id,normal=new THREE.Vector3();
 const ground=createGroundMaterial(mapId,onReady),material=ground.material;
 const gridMaterial=new THREE.LineBasicMaterial({color:"#4c4a36",transparent:true,opacity:.43,depthWrite:false});
 function build(x0:number,z0:number,step:number){
  const n=TILE/step,pos:number[]=[],colors:number[]=[],normals:number[]=[],uv:number[]=[],weights:number[]=[],indices:number[]=[],lines:number[]=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=x0+i*step,z=z0+j*step,y=vertexHeight(x,z),s=surface(x,z);
   pos.push(x,y,z);uv.push(x,z);
   normal.set(-s.dx,1,-s.dz).normalize();normals.push(normal.x,normal.y,normal.z);
   weights.push(...terrainWeights(mapId,y,s.slope,s.moisture,s.detail));
   // Continuous large-scale variation hides repetitive tiling across the entire map.
   const tint=.84+.14*(s.moisture+1)/2+.11*s.detail+.035*noise(x/80,z/80);
   colors.push(tint,tint,tint);
   if(i<n&&j<n){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;indices.push(a,c,b,b,c,d);}
   const line=(xx:number,zz:number)=>lines.push(x,y+.10,z,xx,vertexHeight(xx,zz)+.10,zz);
   if(i<n&&(j<n||z0+TILE===HALF))line(x+step,z);
   if(j<n&&(i<n||x0+TILE===HALF))line(x,z+step);
  }
  const g=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(pos,3)).setAttribute("normal",new THREE.Float32BufferAttribute(normals,3)).setAttribute("color",new THREE.Float32BufferAttribute(colors,3)).setAttribute("uv",new THREE.Float32BufferAttribute(uv,2)).setAttribute("terrainBlend",new THREE.Float32BufferAttribute(weights,3));g.setIndex(indices);g.computeBoundingSphere();g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,material);
  const lg=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(lines,3));lg.computeBoundingSphere();
  const linesMesh=new THREE.LineSegments(lg,gridMaterial);
  return {mesh,lines:linesMesh};
 }
 const regions:{x:number;z:number;mesh:THREE.Mesh;lines:THREE.LineSegments}[]=[];
 for(let z=-HALF;z<HALF;z+=TILE)for(let x=-HALF;x<HALF;x+=TILE){
  const tile=build(x,z,TERRAIN_STEP);
  regions.push({x,z,...tile});group.add(tile.mesh);grid.add(tile.lines);tiles.push(tile.mesh);
 }
 const exterior=createExterior(material);group.add(exterior.group);
 function refine(x:number,z:number){
  if(realMap.height)return null;
  const t=regions.find(t=>x>=t.x&&x<=t.x+TILE&&z>=t.z&&z<=t.z+TILE);
  if(!t)return null;
  // Only for a construction click, never during camera movement.
  const detailed=build(t.x,t.z,GRID);
  detailed.lines.geometry.dispose();
  return detailed.mesh;
 }
 function release(){
  for(const t of regions){t.mesh.geometry.dispose();t.lines.geometry.dispose();}
  exterior.release();ground.dispose();gridMaterial.dispose();
 }
 grid.visible=false;return {group,grid,tiles,refine,release,exteriorMeshes:exterior.group.children.length,get loadedTextures(){return ground.loaded;}};
}
