import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three/webgpu";
import {model,setSignal,disposeObject} from "../src/graphics/local3d/models.ts";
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
