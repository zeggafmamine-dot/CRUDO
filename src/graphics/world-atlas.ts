import * as THREE from "three/webgpu";
import {WORLD_WIDTH,WORLD_HEIGHT} from "../geography/world.ts";
export const ATLAS_STYLE={ocean:"#253e4b",coast:"#344b50",border:"#4a463c",selection:"#e9bd5c",oil:"#211e19"} as const;
export function atlasUV(x:number,y:number):[number,number]{return [x/WORLD_WIDTH,1-y/WORLD_HEIGHT];}
export function planarUV(vertices:number[]):number[]{
 const uv:number[]=[];for(let i=0;i<vertices.length;i+=3)uv.push(...atlasUV(vertices[i],-vertices[i+1]));return uv;
}
function oceanFallback(){
 const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
 const grad=ctx.createLinearGradient(0,0,0,512);grad.addColorStop(0,"#49606b");grad.addColorStop(.24,"#2d4a59");grad.addColorStop(.55,"#233e4e");grad.addColorStop(.8,"#2c4958");grad.addColorStop(1,"#495f69");ctx.fillStyle=grad;ctx.fillRect(0,0,1024,512);
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
}
async function load(path:string){
 const t=await new THREE.TextureLoader().loadAsync(new URL(path,document.baseURI).href);
 t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
export async function loadAtlas(){
 const [relief,depth]=await Promise.all([load("atlas/gray-earth.jpg").catch(()=>null),load("atlas/ocean-bottom.jpg").catch(()=>null)]);
 const ocean=depth??oceanFallback();return {relief,ocean,geographicOcean:!!depth,dispose(){relief?.dispose();ocean.dispose();}};
}
export function oceanPlane(texture:THREE.Texture){
 const m=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_WIDTH,WORLD_HEIGHT),new THREE.MeshBasicMaterial({map:texture,depthTest:false,depthWrite:false,toneMapped:false}));
 m.position.set(WORLD_WIDTH/2,-WORLD_HEIGHT/2,-1);m.renderOrder=-2;return m;
}
export function graticule(){
 const v:number[]=[];for(let x=WORLD_WIDTH/12;x<WORLD_WIDTH;x+=WORLD_WIDTH/12)v.push(x,0,0,x,-WORLD_HEIGHT,0);
 for(let y=WORLD_HEIGHT/6;y<WORLD_HEIGHT;y+=WORLD_HEIGHT/6)v.push(0,-y,0,WORLD_WIDTH,-y,0);
 const line=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(v,3)),new THREE.LineBasicMaterial({color:"#526c76",depthTest:false,depthWrite:false,toneMapped:false}));
 line.renderOrder=-1;return line;
}
