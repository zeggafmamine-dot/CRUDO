import * as THREE from "three/webgpu";
import {attribute,texture,uv,vec2,normalMap} from "three/tsl";
import {TERRAIN_LAYERS,type TerrainLayer} from "./terrain-palette.ts";
import type {SandboxMapId} from "../../construction/real-map.js";

const SIZE=1024, FALLBACK=128;
const clamp=(v:number)=>Math.max(0,Math.min(255,Math.round(v)));
// Periodic height field gives all three layers usable local color and relief even offline.
function fallback(layer:TerrainLayer,normal:boolean){
 const small=document.createElement("canvas");small.width=small.height=FALLBACK;
 const ctx=small.getContext("2d");if(!ctx)throw Error("Canvas 2D unavailable");
 const image=ctx.createImageData(FALLBACK,FALLBACK),p=image.data;
 const h=(x:number,y:number)=>{
  const a=2*Math.PI*x/FALLBACK,b=2*Math.PI*y/FALLBACK;
  return .34*Math.sin(9*a+2*Math.cos(7*b))+.23*Math.cos(13*b+2*Math.sin(5*a))+.17*Math.sin(19*a+23*b)+.13*Math.cos(31*a-27*b)+.08*Math.sin(47*a+43*b);
 };
 for(let y=0;y<FALLBACK;y++)for(let x=0;x<FALLBACK;x++){
  const i=(y*FALLBACK+x)*4;
  if(normal){
   const dx=(h(x+1,y)-h(x-1,y))*layer.relief*.6,dy=(h(x,y+1)-h(x,y-1))*layer.relief*.6;
   const length=Math.hypot(dx,dy,1);
   p[i]=clamp(127.5-127.5*dx/length);p[i+1]=clamp(127.5+127.5*dy/length);p[i+2]=clamp(127.5+127.5/length);
  }else{
   const v=1+h(x,y)*.42;p[i]=clamp(layer.color[0]*v);p[i+1]=clamp(layer.color[1]*v);p[i+2]=clamp(layer.color[2]*v);
  }
  p[i+3]=255;
 }
 ctx.putImageData(image,0,0);
 return small;
}
function layerTexture(layer:TerrainLayer,isNormal:boolean,onLoaded:()=>void){
 const canvas=document.createElement("canvas");canvas.width=canvas.height=SIZE;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas 2D unavailable");
 ctx.drawImage(fallback(layer,isNormal),0,0,SIZE,SIZE);
 const t=new THREE.CanvasTexture(canvas);
 t.colorSpace=isNormal?THREE.NoColorSpace:THREE.SRGBColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;
 let disposed=false;const img=new Image();
 t.addEventListener("dispose",()=>{disposed=true;img.onload=img.onerror=null;});
 img.onload=()=>{
  if(disposed||img.width<512||img.height<512)return;
  ctx.drawImage(img,0,0,SIZE,SIZE);t.needsUpdate=true;onLoaded();
 };
 img.onerror=()=>{}; // Offline/procedural fallback is already initialized.
 img.src=new URL("textures/polyhaven/"+layer.asset+"_"+(isNormal?"nor_gl":"diff")+".jpg",document.baseURI).href;
 return t;
}
/** TSL node material supported by WebGPURenderer on both its GPU backends. */
export function createGroundMaterial(id:SandboxMapId,onReady:()=>void=()=>{}){
 const layers=TERRAIN_LAYERS[id];let loaded=0;
 const ready=()=>{loaded++;onReady();};
 const albedo=layers.map(layer=>layerTexture(layer,false,ready));
 const normals=layers.map(layer=>layerTexture(layer,true,ready));
 const material=new THREE.MeshStandardNodeMaterial({roughness:1,metalness:0,vertexColors:true});
 // UVs store world metres; each seamless material has a different physical repeat scale.
 const w=attribute("terrainBlend","vec3"),u=uv();
 const a=texture(albedo[0],u.div(layers[0].tileMetres)).rgb.mul(w.x);
 const b=texture(albedo[1],u.div(layers[1].tileMetres)).rgb.mul(w.y);
 const c=texture(albedo[2],u.div(layers[2].tileMetres)).rgb.mul(w.z);
 material.colorNode=a.add(b).add(c);
 const n0=texture(normals[0],u.div(layers[0].tileMetres)).rgb.mul(w.x);
 const n1=texture(normals[1],u.div(layers[1].tileMetres)).rgb.mul(w.y);
 const n2=texture(normals[2],u.div(layers[2].tileMetres)).rgb.mul(w.z);
 material.normalNode=normalMap(n0.add(n1).add(n2),vec2(.72,.72));
 return {material,get loaded(){return loaded;},dispose(){material.dispose();for(const t of [...albedo,...normals])t.dispose();}};
}
