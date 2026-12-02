import * as THREE from "three/webgpu";
import {isBuilding,snap,type Entity,type Point} from "../../construction/sandbox.ts";
import {snapToNetwork} from "../../construction/pipes.ts";
import {hitBuilding} from "../../construction/operations.ts";
import type {createTerrain} from "./terrain.ts";

/** Raycasting adapter; never mutates the industrial simulation. */
export class SandboxPicking {
 private readonly ray=new THREE.Raycaster();
 private readonly pointer=new THREE.Vector2();
 constructor(private readonly canvas:HTMLCanvasElement,private readonly camera:THREE.PerspectiveCamera,private readonly terrain:ReturnType<typeof createTerrain>,private readonly objects:THREE.Group){}
 private aim(event:PointerEvent){
  const b=this.canvas.getBoundingClientRect();
  this.pointer.set((event.clientX-b.left)/b.width*2-1,-(event.clientY-b.top)/b.height*2+1);
  this.ray.setFromCamera(this.pointer,this.camera);
 }
 point(event:PointerEvent,exact=false):Point|null{
  this.aim(event);
  const hit=this.ray.intersectObjects(this.terrain.tiles,false)[0];if(!hit)return null;let v=hit.point;
  if(exact){const mesh=this.terrain.refine(v.x,v.z);if(mesh){mesh.updateMatrixWorld(true);const precise=this.ray.intersectObject(mesh,false)[0];if(precise)v=precise.point;if(!this.terrain.tiles.includes(mesh))mesh.geometry.dispose();}}
  return {x:v.x,z:v.z};
 }
 private hits(){return this.ray.intersectObjects(this.objects.children,true);}
 private id(object:THREE.Object3D|undefined):string|undefined{
  let o=object;while(o&&!o.userData.id)o=o.parent??undefined;
  return o?.userData.id;
 }
 firstId():string|undefined{return this.id(this.hits()[0]?.object);}
 networkPoint(entities:Entity[],p:Point,precise=false):Point{
  const b=hitBuilding(entities,p);if(b)return {...b.at};
  const hits=precise?this.hits():[];
  for(const hit of hits){
   const id=this.id(hit.object),e=entities.find(e=>e.id===id);if(e&&isBuilding(e))return {...e.at};
   if(e?.kind==="pipeline"){const q=snapToNetwork([e],{x:hit.point.x,z:hit.point.z},3);if(q)return q;}
  }
  return snapToNetwork(entities,p)??snap(p);
 }
 inspect(event:PointerEvent,entities:Entity[]):Entity|undefined{
  const p=this.point(event),ground=p?hitBuilding(entities,p):undefined;
  this.aim(event);
  const hits=this.hits();
  let picked:Entity|undefined=ground,pipe:Entity|undefined;
  if(!picked)for(const hit of hits){
   const id=this.id(hit.object),e=entities.find(e=>e.id===id);if(!e)continue;
   if(e.kind!=="pipeline"){picked=e;break;}pipe??=e;
  }
  return picked??pipe;
 }
}
