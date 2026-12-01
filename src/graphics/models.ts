import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import type {GLTF} from "three/addons/loaders/GLTFLoader.js";
// Load on demand, from approved locally bundled GLB assets. No remote model URLs.
export class ModelLibrary {
  private readonly loader=new GLTFLoader();
  private readonly cache=new Map<string,Promise<GLTF>>();
  load(path:string):Promise<GLTF>{
    if(!/^assets\/models\/[a-zA-Z0-9_/-]+\.glb$/.test(path)||path.includes(".."))throw new Error("Ruta GLB no permitida");
    let p=this.cache.get(path);
    if(!p){p=this.loader.loadAsync(new URL(path,document.baseURI).href);this.cache.set(path,p);p.catch(()=>this.cache.delete(path));}
    return p;
  }
}
