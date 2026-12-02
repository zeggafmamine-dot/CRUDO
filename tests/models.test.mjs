import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three/webgpu";
import {model,ModelLibrary,setSignal,disposeObject} from "../src/graphics/local3d/models.ts";
import {buildingSpec} from "../src/construction/buildings.ts";

test("all twenty industrial building variants have valid geometry and independent signals",()=>{
 for(const kind of ["well","storage"])for(let level=1;level<=10;level++){
  const root=model({id:kind+level,kind,at:{x:0,z:0},level});
  try{
   assert.equal(root.userData.id,kind+level);assert.equal(root.userData.level,level);
   const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),spec=buildingSpec(kind,level);
   assert.ok([size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0));
   assert.ok(size.x>=spec.width-1&&size.z>=spec.depth-1);
   const lamps=new Map();root.traverse(o=>{if(o.userData.signalLamp)lamps.set(o.userData.signalLamp,o);});
   assert.equal(lamps.size,3);
   for(const [state,color] of [["red",0xff3434],["yellow",0xffd12c],["green",0x35ef66]]){
    assert.equal(setSignal(root,state),true);assert.equal(setSignal(root,state),false);
    for(const [name,lamp] of lamps)assert.equal(lamp.material.color.getHex(),name===state?color:0x242726);
   }
  }finally{disposeObject(root);}
 }
});

test("all five pipe variants retain instanced tubes and joints",()=>{
 for(let level=1;level<=5;level++){
  const root=model({id:"pipe"+level,kind:"pipeline",from:{x:-40,z:0},to:{x:40,z:0},level});
  try{
   assert.equal(root.userData.id,"pipe"+level);
   const instances=[];root.traverse(o=>{if(o.isInstancedMesh)instances.push(o);});
   assert.ok(instances.length>=2);assert.ok(instances.every(o=>o.count>0));
   const bounds=new THREE.Box3().setFromObject(root);
   assert.ok(Number.isFinite(bounds.min.x)&&Number.isFinite(bounds.max.y)&&bounds.max.x-bounds.min.x>=80);
  }finally{disposeObject(root);}
 }
});

function resourcesOf(root){
 const geometries=new Set(),materials=new Set(),lamps=new Map(),instances=[];
 root.traverse(o=>{
  if(o.geometry)geometries.add(o.geometry);
  if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
  if(o.userData.signalLamp)lamps.set(o.userData.signalLamp,o);
  if(o.isInstancedMesh)instances.push(o);
 });
 return {geometries,materials,lamps,instances};
}
test("cached building geometry is shared, but lamps and transforms remain independent",()=>{
 const library=new ModelLibrary();
 const a=library.model({id:"a",kind:"well",at:{x:0,z:0},level:8});
 const b=library.model({id:"b",kind:"well",at:{x:80,z:0},level:8});
 const standalone=model({id:"ref",kind:"well",at:{x:0,z:0},level:8});
 const ar=resourcesOf(a),br=resourcesOf(b);
 assert.equal(library.templateCount,1);assert.equal(a.userData.id,"a");assert.equal(b.userData.id,"b");
 const boxA=new THREE.Box3().setFromObject(a),boxRef=new THREE.Box3().setFromObject(standalone);
 assert.ok(boxA.min.distanceTo(boxRef.min)<1e-5&&boxA.max.distanceTo(boxRef.max)<1e-5);
 assert.ok([...ar.geometries].some(g=>br.geometries.has(g)));
 const sharedGeometry=[...ar.geometries].find(g=>br.geometries.has(g));let freed=0;
 sharedGeometry.addEventListener("dispose",()=>freed++);
 setSignal(a,"red");setSignal(b,"green");
 assert.equal(ar.lamps.get("red").material.color.getHex(),0xff3434);
 assert.equal(br.lamps.get("red").material.color.getHex(),0x242726);
 assert.notEqual(ar.lamps.get("red").material,br.lamps.get("red").material);
 disposeObject(a);assert.equal(freed,0);
 setSignal(b,"yellow");assert.equal(br.lamps.get("yellow").material.color.getHex(),0xffd12c);
 disposeObject(b);disposeObject(standalone);assert.equal(freed,0);
 library.dispose();library.dispose();assert.equal(freed,1);
});
test("pipeline cache shares fixed geometry and material but releases instance buffers separately",()=>{
 const library=new ModelLibrary();
 const make=(id,z)=>library.model({id,kind:"pipeline",from:{x:-40,z},to:{x:40,z},level:3,junctions:[{x:0,z},{x:20,z}]});
 const a=make("a",0),b=make("b",60),ar=resourcesOf(a),br=resourcesOf(b);
 assert.equal(ar.instances.length,br.instances.length);
 assert.ok(ar.instances.length>=4&&ar.instances.length<=5);
 for(let i=0;i<ar.instances.length;i++){
  assert.equal(ar.instances[i].geometry,br.instances[i].geometry);
  assert.equal(ar.instances[i].material,br.instances[i].material);
  assert.notEqual(ar.instances[i].instanceMatrix,br.instances[i].instanceMatrix);
 }
 let geoFreed=0,instanceFreed=0;ar.instances[0].geometry.addEventListener("dispose",()=>geoFreed++);
 ar.instances[0].addEventListener("dispose",()=>instanceFreed++);
 disposeObject(a);assert.equal(instanceFreed,1);assert.equal(geoFreed,0);
 disposeObject(b);library.dispose();assert.equal(geoFreed,1);
});
test("all cached building variants preserve standalone bounds",()=>{
 const library=new ModelLibrary();
 for(const kind of ["well","storage"])for(let level=1;level<=10;level++){
  const e={id:kind+level,kind,at:{x:0,z:0},level};
  const a=model(e),b=library.model(e);
  const x=new THREE.Box3().setFromObject(a),y=new THREE.Box3().setFromObject(b);
  assert.ok(x.min.distanceTo(y.min)<1e-5&&x.max.distanceTo(y.max)<1e-5,kind+level);
  disposeObject(a);disposeObject(b);
 }
 assert.equal(library.templateCount,20);library.dispose();
});
