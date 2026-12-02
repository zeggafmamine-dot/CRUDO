import * as THREE from "three/webgpu";
import {buildingFootprint,type Building,type Entity} from "../../construction/sandbox.ts";
import {buildingSpec,buildingLevel,isOilBuilding} from "../../construction/buildings.ts";
import {box} from "./models/primitives.ts";
import {well} from "./models/wells.ts";
import {storage} from "./models/storage.ts";
import {cityBuilding} from "./models/city.ts";
import {pipe} from "./models/pipelines.ts";
import {roadModel} from "./models/roads.ts";
import {batch,ModelResources} from "./models/resources.ts";
import {addSignal} from "./models/signals.ts";
export {disposeObject} from "./models/resources.ts";
export {setSignal} from "./models/signals.ts";
export function model(entity:Entity,buildings:Building[]=[]):THREE.Group{
 const root=new THREE.Group();
 if(entity.kind==="pipeline")pipe(root,entity,buildings);
 else if(entity.kind==="road")roadModel(root,entity);
 else{
  const {x,z}=entity.at,level=buildingLevel(entity.kind,entity.level),s=buildingSpec(entity.kind,level),f=buildingFootprint(entity.at,entity.kind,level);
  if(entity.kind==="well")well(root,level,s);else if(entity.kind==="storage")storage(root,level,s);else cityBuilding(root,entity.kind);
  if(f.range>.10){const h=f.range+.25;box(root,s.width-.35,h,s.depth-.35,0,-h/2,0,"#706a5a");}
  batch(root);if(isOilBuilding(entity.kind))addSignal(root,s);root.position.set(x,f.max+.06,z);
  root.userData.level=level;
 }
 root.userData.id=entity.id;return root;
}

/** Bounded, scene-owned cache: 20 oil-building templates plus fixed city models and fixed pipe level resources.
 * Mutable lamp materials, transforms, terrain foundations and instance buffers stay independent.
 * Dispose live models before disposing the library.
 */
export class ModelLibrary {
 private readonly resources=new ModelResources();
 private readonly templates=new Map<string,THREE.Group>();
 private closed=false;
 get templateCount(){return this.templates.size;}
 model(entity:Entity,buildings:Building[]=[]):THREE.Group{
  if(this.closed)throw Error("Model library is disposed");
  let root:THREE.Group;
  if(entity.kind==="pipeline"){
   root=new THREE.Group();pipe(root,entity,buildings,this.resources);
  }else if(entity.kind==="road"){root=new THREE.Group();roadModel(root,entity);
  }else{
   const level=buildingLevel(entity.kind,entity.level),s=buildingSpec(entity.kind,level),key=entity.kind+":"+level;
   let template=this.templates.get(key);
   if(!template){
    template=new THREE.Group();
    if(entity.kind==="well")well(template,level,s);else if(entity.kind==="storage")storage(template,level,s);else cityBuilding(template,entity.kind);
    batch(template);if(isOilBuilding(entity.kind))addSignal(template,s);this.resources.adopt(template);this.templates.set(key,template);
   }
   root=template.clone(true);
   // Three.js shares mesh resources on clone. Each lamp must retain its own mutable color.
   root.traverse(o=>{
    if(o.userData.signalLamp){const lamp=o as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;lamp.material=lamp.material.clone();}
   });
   const {x,z}=entity.at,f=buildingFootprint(entity.at,entity.kind,level);
   if(f.range>.10){
    const h=f.range+.25,foundation=new THREE.Mesh(this.resources.geometry("foundation:unit",()=>new THREE.BoxGeometry(1,1,1)),this.resources.material("#706a5a"));
    foundation.scale.set(s.width-.35,h,s.depth-.35);foundation.position.y=-h/2;root.add(foundation);
   }
   root.position.set(x,f.max+.06,z);root.userData.level=level;
  }
  root.userData.id=entity.id;return root;
 }
 dispose(){if(this.closed)return;this.closed=true;this.templates.clear();this.resources.dispose();}
}
