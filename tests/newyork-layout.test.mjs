import test from "node:test";
import assert from "node:assert/strict";
import {realMap,SANDBOX_MAPS,elevationExtent} from "../src/construction/real-map.js";
import {newYorkLayout} from "../src/construction/newyork-layout.ts";
import {canPlace,isBuilding} from "../src/construction/sandbox.ts";
import {planRoadNetwork} from "../src/construction/road-network.ts";
import {TERRAIN_LAYERS} from "../src/graphics/local3d/terrain-palette.ts";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
import {planUrbanActivity} from "../src/construction/urban-activity.ts";
test("Queens DEM extent, varied neighbourhoods and hundreds of editable urban plots",()=>{
 const old={...realMap};try{
  realMap.id="newyork";realMap.height=null;realMap.surroundings=null;
  assert.equal(SANDBOX_MAPS.newyork.title,"Nueva York · Queens");
  const e=elevationExtent("newyork");assert.equal(e.zoom,14);assert.ok(e.x0<=e.x1&&e.y0<=e.y1);
  assert.equal(TERRAIN_LAYERS.newyork.length,3);
  const city=newYorkLayout(),roads=city.filter(e=>e.kind==="road"),buildings=city.filter(isBuilding);
  console.log("New York procedural city:",roads.length,"roads,",buildings.length,"buildings");
  assert.ok(roads.length>=35);assert.ok(roads.every(r=>r.roadType==="dirt_path"));
  assert.ok(roads.some(r=>r.from.x!==r.to.x&&r.from.z!==r.to.z));assert.ok(planRoadNetwork(roads).junctions.length>=35);
  assert.ok(buildings.length>=550&&buildings.length<=700, "building count "+buildings.length);
  assert.ok(new Set(buildings.map(b=>b.kind)).size>=20);
  for(const kind of ["town_hall","school","fire_station","urban_park","cottage","shops","steelworks","brickworks","machine_factory","food_factory","sawmill"])assert.ok(buildings.some(b=>b.kind===kind),kind);
  assert.ok(buildings.filter(b=>b.kind==="urban_park").length>=3);
  assert.equal(buildings.filter(b=>b.kind==="town_hall").length,1);
  for(const [kind,distance] of [["school",420],["fire_station",600],["police_station",500]]){const services=buildings.filter(b=>b.kind===kind);assert.ok(services.length>=2,kind);for(let i=0;i<services.length;i++)for(let j=i+1;j<services.length;j++)assert.ok(Math.hypot(services[i].at.x-services[j].at.x,services[i].at.z-services[j].at.z)>=distance,kind);}
  const activity=planUrbanActivity(city);console.log("New York activity:",activity.population,"residents,",activity.pedestrians.length,"pedestrians,",activity.cars.length,"cars");assert.ok(activity.pedestrians.length>=500);assert.equal(activity.cars.length,0);assert.ok(new Set(activity.pedestrians.map(p=>p.road.id)).size>=30);
  assert.equal(city[0].kind,"road");assert.deepEqual(newYorkLayout(),city);
  for(const b of buildings)assert.ok(canPlace(city.filter(e=>e.id!==b.id),b.kind,b.at,1),b.id);
  const sim=new IndustrialSimulation(city);assert.equal(sim.undoLast().removed.id,buildings.at(-1).id);assert.equal(sim.entities.length,city.length-1);
 }finally{Object.assign(realMap,old);}
});
