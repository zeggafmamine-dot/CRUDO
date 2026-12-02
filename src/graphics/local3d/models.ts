import * as THREE from "three/webgpu";
import {buildingFootprint,type Building,type Entity} from "../../construction/sandbox.ts";
import {buildingSpec,normalizeLevel} from "../../construction/buildings.ts";
import {box} from "./models/primitives.ts";
import {well} from "./models/wells.ts";
import {storage} from "./models/storage.ts";
import {pipe} from "./models/pipelines.ts";
import {batch} from "./models/resources.ts";
import {addSignal} from "./models/signals.ts";
export {disposeObject} from "./models/resources.ts";
export {setSignal} from "./models/signals.ts";
export function model(entity:Entity,buildings:Building[]=[]):THREE.Group{
 const root=new THREE.Group();
 if(entity.kind==="pipeline")pipe(root,entity,buildings);
 else{
  const {x,z}=entity.at,level=normalizeLevel(entity.level),s=buildingSpec(entity.kind,level),f=buildingFootprint(entity.at,entity.kind,level);
  if(entity.kind==="well")well(root,level,s);else storage(root,level,s);
  if(f.range>.10){const h=f.range+.25;box(root,s.width-.35,h,s.depth-.35,0,-h/2,0,"#706a5a");}
  batch(root);addSignal(root,s);root.position.set(x,f.max+.06,z);
  root.userData.level=level;
 }
 root.userData.id=entity.id;return root;
}
