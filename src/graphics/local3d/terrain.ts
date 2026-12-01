import * as THREE from "three/webgpu";
import {HALF,GRID,TILE,vertexHeight} from "../../construction/terrain.ts";
export function createTerrain(){
 const group=new THREE.Group(),grid=new THREE.Group(),tiles:THREE.Mesh[]=[];
 const green=new THREE.Color("#71874c"),grass=new THREE.Color("#9b9d65"),earth=new THREE.Color("#a29371"),rock=new THREE.Color("#777a74"),peak=new THREE.Color("#d3c9b2");
 const color=new THREE.Color();
 for(let z0=-HALF;z0<HALF;z0+=TILE)for(let x0=-HALF;x0<HALF;x0+=TILE){
  const n=TILE/GRID,pos:number[]=[],colors:number[]=[],indices:number[]=[],lines:number[]=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=x0+i*GRID,z=z0+j*GRID,y=vertexHeight(x,z);
   pos.push(x,y,z);
   const variation=.12*Math.sin(x/17)*Math.cos(z/23)+.1*Math.sin((x-z)/43);
   color.copy(green).lerp(grass,Math.max(0,Math.min(1,.4+variation+y/120)));
   if(y>25)color.lerp(earth,Math.min(1,(y-25)/35));
   if(y>58)color.lerp(rock,Math.min(1,(y-58)/35));
   if(y>90)color.lerp(peak,Math.min(.8,(y-90)/35));
   colors.push(color.r,color.g,color.b);
   if(i<n&&j<n){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;indices.push(a,c,b,b,c,d);}
   const line=(xx:number,zz:number)=>lines.push(x,y+.10,z,xx,vertexHeight(xx,zz)+.10,zz);
   if(i<n&&(j<n||z0+TILE===HALF))line(x+GRID,z);
   if(j<n&&(i<n||x0+TILE===HALF))line(x,z+GRID);
  }
  const g=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(pos,3)).setAttribute("color",new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  // Shared analytic normal at tile boundaries avoids lighting seams.
  const normals=g.getAttribute("normal");
  for(let k=0;k<pos.length/3;k++){const x=pos[k*3],z=pos[k*3+2],dx=(vertexHeight(x+1,z)-vertexHeight(x-1,z))/2,dz=(vertexHeight(x,z+1)-vertexHeight(x,z-1))/2;const normal=new THREE.Vector3(-dx,1,-dz).normalize();normals.setXYZ(k,normal.x,normal.y,normal.z);}
  g.computeBoundingSphere();g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));group.add(mesh);tiles.push(mesh);
  const lg=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(lines,3));lg.computeBoundingSphere();
  grid.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:"#4c4a36",transparent:true,opacity:.46,depthWrite:false})));
 }
 grid.visible=false;return {group,grid,tiles};
}
