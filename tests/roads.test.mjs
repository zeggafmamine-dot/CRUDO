import test from "node:test";
import assert from "node:assert/strict";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
import {ROAD_SPECS,roadPoint} from "../src/construction/roads.ts";
import {realMap} from "../src/construction/real-map.js";
import {roadGeometry} from "../src/graphics/local3d/models/roads.ts";
test("road types, intersections, collisions, undo and restoration",()=>{
 const old=realMap.height;realMap.height=()=>0;
 try{const sim=new IndustrialSimulation();
  const a=sim.buildRoad("road",{x:-80,z:0},{x:80,z:0});assert.ok(a);
  assert.equal(ROAD_SPECS[a.roadType].width,8);assert.equal(sim.buildRoad("road",{x:-40,z:0},{x:100,z:0}),null);
  assert.deepEqual(roadPoint(sim.entities,{x:20,z:2}),{x:20,z:0});
  assert.ok(sim.buildRoad("avenue",{x:0,z:-80},{x:0,z:80}));
  assert.equal(sim.build("cottage",{x:40,z:4}),null);
  assert.ok(sim.build("cottage",{x:40,z:24}));
  assert.equal(sim.buildRoad("dirt_path",{x:20,z:24},{x:60,z:24}),null);
  assert.equal(sim.buildRoad("avenue",{x:1532,z:0},{x:1532,z:100}),null);
  assert.equal(sim.reading(a.id),null);assert.equal(sim.canUpgrade(a.id),false);
  assert.equal(sim.undoLast().removed.kind,"cottage");assert.equal(sim.undoLast().removed.roadType,"avenue");
  assert.deepEqual(IndustrialSimulation.restore(sim.snapshot()).entities,[a]);
 }finally{realMap.height=old;}
});
test("road ribbons fit exact terrain triangles and have upward faces",()=>{
 const old=realMap.height;realMap.height=(x,z)=>x*.02+z*.01;
 try{for(const roadType of Object.keys(ROAD_SPECS)){
  const road={id:roadType,kind:"road",roadType,from:{x:-32,z:-16},to:{x:40,z:24}},g=roadGeometry(road),p=g.getAttribute("position"),n=g.getAttribute("normal");
  assert.ok(p.count>0&&p.count%3===0);for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=p.getY(i);assert.ok(Math.abs(y-(x*.02+z*.01))<.4);assert.ok(n.getY(i)>.9);}
  g.dispose();
 }}finally{realMap.height=old;}
});
