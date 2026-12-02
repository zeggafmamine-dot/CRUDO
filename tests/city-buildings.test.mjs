import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three/webgpu";
import {CITY_KINDS,buildingSpec} from "../src/construction/buildings.ts";
import {ModelLibrary,disposeObject} from "../src/graphics/local3d/models.ts";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
import {realMap} from "../src/construction/real-map.js";
import {pipeBlocked} from "../src/construction/pipes.ts";
test("42 city models fit their footprints and share templates",()=>{
 assert.equal(CITY_KINDS.length,42);const library=new ModelLibrary();
 try{for(const kind of CITY_KINDS){
  const entity={id:kind,kind,at:{x:0,z:0},level:10};
  const a=library.model(entity),b=library.model({...entity,id:kind+"2"});
  const s=buildingSpec(kind,10),size=new THREE.Box3().setFromObject(a).getSize(new THREE.Vector3());
  assert.equal(a.userData.level,1);assert.ok(size.y>0&&Number.isFinite(size.y),kind);
  assert.ok(size.x<=s.width+.01&&size.z<=s.depth+.01,kind+" exceeds footprint: "+size.toArray());
  let lamp=false;a.traverse(o=>{if(o.userData.signalLamp)lamp=true;});assert.equal(lamp,false);
  disposeObject(a);disposeObject(b);
 }assert.equal(library.templateCount,42);}finally{library.dispose();}
});
test("city buildings occupy land but have no oil or upgrade mechanics",async()=>{
 const old=realMap.height;realMap.height=()=>0;
 try{const sim=new IndustrialSimulation();
  const e=sim.build("refinery",{x:0,z:0},10);assert.ok(e);assert.equal(e.level,1);
  assert.equal(sim.build("cottage",{x:0,z:0}),null);assert.equal(sim.canUpgrade(e.id),false);
  assert.equal(sim.upgrade(e.id),null);assert.equal(sim.toggle(e.id),null);assert.equal(sim.reading(e.id),null);
  assert.ok(pipeBlocked(sim.entities,{x:0,z:0},{x:100,z:0}));
  assert.equal((await sim.connect({x:0,z:0},{x:100,z:0})).status,"invalid");
  assert.ok(sim.build("cottage",{x:100,z:0}));assert.equal(sim.undoLast().removed.kind,"cottage");
  assert.equal(IndustrialSimulation.restore(sim.snapshot()).entities[0].kind,"refinery");
 }finally{realMap.height=old;}
});
