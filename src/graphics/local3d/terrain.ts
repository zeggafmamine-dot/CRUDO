import * as THREE from "three/webgpu";
import {realMap} from "../../construction/real-map.js";
import {HALF,GRID,TILE,vertexHeight,surface,smooth,noise} from "../../construction/terrain.ts";
// Public CC0 preview of 3DTexel's Small Rock Grass (Lucas Anton Gomez).
// Use luminance detail only, preserving the existing biome vertex colours.
const groundPreview="https://3dtexel.com/wp-content/uploads/2025/02/Grass-Rocky-Ground_Diffuse.webp";
function groundTexture(onReady:()=>void){
 const size=256,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=2*Math.PI*x/size,b=2*Math.PI*y/size;
  const grain=.45*Math.sin(17*a+2*Math.sin(9*b))+.28*Math.cos(23*b+3*Math.sin(8*a))+.15*Math.sin(37*a+29*b);
  const v=Math.round(229+20*grain);
  const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
 }
 const t=new THREE.DataTexture(data,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
 let disposed=false; t.addEventListener("dispose",()=>{disposed=true;});
 const apply=(img:HTMLImageElement)=>{
  if(disposed)return false;
  try{
   const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
   const ctx=canvas.getContext("2d");if(!ctx)return false;
   ctx.drawImage(img,0,0,size,size);
   const pixels=ctx.getImageData(0,0,size,size).data;
   let average=0;for(let i=0;i<pixels.length;i+=4)average+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
   average/=size*size;
   for(let i=0;i<pixels.length;i+=4){const lum=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];const v=Math.round(Math.max(145,Math.min(255,232+(lum-average)*1.15)));data[i]=data[i+1]=data[i+2]=v;}
   t.needsUpdate=true;onReady();return true;
  }catch{return false;}
 };
 const load=(url:string,fallback?:()=>void)=>{if(disposed)return;const img=new Image();img.crossOrigin="anonymous";img.onload=()=>{if(!apply(img)&&!disposed)fallback?.();};img.onerror=()=>{if(!disposed)fallback?.();};img.src=url;};
 const desert=realMap.id==="permian";
 const mountain=realMap.id==="santapaula";
 const file=mountain?"rock-lichen.webp":desert?"desert-cracked-soil.webp":"grass-rocky-ground.webp";
 const preview=mountain?"https://3dtexel.com/wp-content/uploads/2025/03/T_Rock_Lichen_10_Jpeg_BaseColor.webp":desert?"https://3dtexel.com/wp-content/uploads/2025/02/Desert_Cracked_Soil_1K_BaseColor.webp":groundPreview;
 load(new URL("textures/3dtexel/"+file,document.baseURI).href,()=>load(preview,(desert||mountain)?()=>load(new URL("textures/3dtexel/grass-rocky-ground.webp",document.baseURI).href,()=>load(groundPreview)):undefined));
 return t;
}
// Fixed visual resolution: geometry is created once, never changed by zoom or pan.
export const TERRAIN_STEP=8;
export function createTerrain(onReady:()=>void=()=>{}){
 const group=new THREE.Group(),grid=new THREE.Group(),tiles:THREE.Mesh[]=[];
 const desert=realMap.id==="permian";
 const mountain=realMap.id==="santapaula";
 const green=new THREE.Color(mountain?"#69745b":desert?"#b69b6b":"#47683c"),meadow=new THREE.Color(mountain?"#969b72":desert?"#d1b785":"#839658"),dry=new THREE.Color(mountain?"#b3a68a":desert?"#c6aa78":"#a6a073"),earth=new THREE.Color(mountain?"#9d876f":desert?"#a77b51":"#947c60"),rock=new THREE.Color(mountain?"#77746c":desert?"#927d66":"#777a73"),peak=new THREE.Color(mountain?"#b8b2a7":desert?"#ccb69a":"#b5b4aa");
 const color=new THREE.Color(),normal=new THREE.Vector3();
 const texture=groundTexture(onReady);
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:texture});
 const gridMaterial=new THREE.LineBasicMaterial({color:"#4c4a36",transparent:true,opacity:.43,depthWrite:false});
 function build(x0:number,z0:number,step:number){
  const n=TILE/step,pos:number[]=[],colors:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[],lines:number[]=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=x0+i*step,z=z0+j*step,y=vertexHeight(x,z),s=surface(x,z);
   pos.push(x,y,z);uv.push(x/28,z/28);
   normal.set(-s.dx,1,-s.dz).normalize();normals.push(normal.x,normal.y,normal.z);
   const variation=.30*s.moisture+.24*s.detail+.10*noise(x/12,z/12);
   color.copy(green).lerp(meadow,smooth(-.46,.38,variation));
   color.lerp(dry,smooth(.05,.52,-s.moisture+.14*s.detail)*.62);
   color.lerp(earth,smooth(.17,.48,s.slope)*.8);
   color.lerp(rock,Math.max(smooth(.33,.9,s.slope),smooth(mountain?180:104,mountain?380:195,y)*.75));
   color.lerp(peak,smooth(mountain?330:175,mountain?520:245,y)*.65);
   color.multiplyScalar(.94+.13*s.detail);
   colors.push(color.r,color.g,color.b);
   if(i<n&&j<n){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;indices.push(a,c,b,b,c,d);}
   const line=(xx:number,zz:number)=>lines.push(x,y+.10,z,xx,vertexHeight(xx,zz)+.10,zz);
   if(i<n&&(j<n||z0+TILE===HALF))line(x+step,z);
   if(j<n&&(i<n||x0+TILE===HALF))line(x,z+step);
  }
  const g=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(pos,3)).setAttribute("normal",new THREE.Float32BufferAttribute(normals,3)).setAttribute("color",new THREE.Float32BufferAttribute(colors,3)).setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();g.computeBoundingBox();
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
  material.dispose();gridMaterial.dispose();texture.dispose();
 }
 grid.visible=false;return {group,grid,tiles,refine,release};
}
