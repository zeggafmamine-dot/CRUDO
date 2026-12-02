import test from "node:test";
import assert from "node:assert/strict";
import {realMap,SANDBOX_MAPS,elevationExtent} from "../src/construction/real-map.js";
import {newYorkLayout} from "../src/construction/newyork-layout.ts";
import {canPlace,isBuilding} from "../src/construction/sandbox.ts";
import {planRoadNetwork} from "../src/construction/road-network.ts";
import {TERRAIN_LAYERS} from "../src/graphics/local3d/terrain-palette.ts";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
test("Queens DEM extent, textured terrain and fictional editable grid",()=>{
 const old={...realMap};try{
  realMap.id="newyork";realMap.height=null;realMap.surroundings=null;
  assert.equal(SANDBOX_MAPS.newyork.title,"Nueva York · Queens");
  const e=elevationExtent("newyork");assert.equal(e.zoom,14);assert.ok(e.x0<=e.x1&&e.y0<=e.y1);
  assert.equal(TERRAIN_LAYERS.newyork.length,3);
  const city=newYorkLayout(),roads=city.filter(e=>e.kind==="road"),buildings=city.filter(isBuilding);
  assert.equal(roads.length,15);assert.ok(roads.every(r=>r.roadType==="dirt_path"));assert.equal(planRoadNetwork(roads).junctions.length,54);
  assert.equal(buildings.length,12);assert.ok(buildings.some(b=>b.kind==="town_hall")&&buildings.some(b=>b.kind==="school")&&buildings.some(b=>b.kind==="fire_station"));
  assert.equal(city[0].kind,"road");assert.deepEqual(newYorkLayout(),city);
  for(const b of buildings)assert.ok(canPlace(city.filter(e=>e.id!==b.id),b.kind,b.at,1),b.id);
  const sim=new IndustrialSimulation(city);assert.equal(sim.undoLast().removed.id,buildings.at(-1).id);assert.equal(sim.entities.length,26);
 }finally{Object.assign(realMap,old);}
});
