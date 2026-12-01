import * as THREE from "three/webgpu";
import {HALF,GRID,TILE,vertexHeight,surface,smooth,noise} from "../../construction/terrain.ts";
// Original monochrome seamless microtexture; no downloaded textures or models.
function groundTexture(){
 const size=128,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=2*Math.PI*x/size,b=2*Math.PI*y/size;
  const grain=.45*Math.sin(17*a+2*Math.sin(9*b))+.28*Math.cos(23*b+3*Math.sin(8*a))+.15*Math.sin(37*a+29*b);
  const v=Math.round(229+20*grain);
  const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
 }
 const t=new THREE.DataTexture(data,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
export function createTerrain(){
 const group=new THREE.Group(),grid=new THREE.Group(),tiles:THREE.Mesh[]=[];
 const green=new THREE.Color("#47683c"),meadow=new THREE.Color("#839658"),dry=new THREE.Color("#a6a073"),earth=new THREE.Color("#947c60"),rock=new THREE.Color("#777a73"),peak=new THREE.Color("#b5b4aa");
 const color=new THREE.Color(),normal=new THREE.Vector3();
 const texture=groundTexture();
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:texture});
 const gridMaterial=new THREE.LineBasicMaterial({color:"#4c4a36",transparent:true,opacity:.43,depthWrite:false});
 for(let z0=-HALF;z0<HALF;z0+=TILE)for(let x0=-HALF;x0<HALF;x0+=TILE){
  const n=TILE/GRID,pos:number[]=[],colors:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[],lines:number[]=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=x0+i*GRID,z=z0+j*GRID,y=vertexHeight(x,z),s=surface(x,z);
   pos.push(x,y,z);uv.push(x/28,z/28);
   normal.set(-s.dx,1,-s.dz).normalize();normals.push(normal.x,normal.y,normal.z);
   const variation=.30*s.moisture+.24*s.detail+.10*noise(x/12,z/12);
   color.copy(green).lerp(meadow,smooth(-.46,.38,variation));
   color.lerp(dry,smooth(.05,.52,-s.moisture+.14*s.detail)*.62);
   color.lerp(earth,smooth(.17,.48,s.slope)*.8);
   color.lerp(rock,Math.max(smooth(.33,.9,s.slope),smooth(104,195,y)*.75));
   color.lerp(peak,smooth(175,245,y)*.65);
   color.multiplyScalar(.94+.13*s.detail);
   colors.push(color.r,color.g,color.b);
   if(i<n&&j<n){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;indices.push(a,c,b,b,c,d);}
   const line=(xx:number,zz:number)=>lines.push(x,y+.10,z,xx,vertexHeight(xx,zz)+.10,zz);
   if(i<n&&(j<n||z0+TILE===HALF))line(x+GRID,z);
   if(j<n&&(i<n||x0+TILE===HALF))line(x,z+GRID);
  }
  const g=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(pos,3)).setAttribute("normal",new THREE.Float32BufferAttribute(normals,3)).setAttribute("color",new THREE.Float32BufferAttribute(colors,3)).setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,material);group.add(mesh);tiles.push(mesh);
  const lg=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(lines,3));lg.computeBoundingSphere();
  grid.add(new THREE.LineSegments(lg,gridMaterial));
 }
 grid.visible=false;return {group,grid,tiles,texture};
}
