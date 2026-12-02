import test from "node:test";
import assert from "node:assert/strict";
import {snap,canPlace,canPipe,endpoint,counts} from "../src/construction/sandbox.ts";
test("sandbox placement grid, bounds and overlap",()=>{assert.deepEqual(snap({x:5,z:-5}),{x:4,z:-4});const e=[{id:"a",kind:"well",at:{x:0,z:0}}];assert.equal(canPlace(e,"storage",{x:4,z:0}),false);assert.equal(canPlace(e,"storage",{x:16,z:0}),true);assert.equal(canPlace(e,"well",{x:1536,z:0}),false);assert.deepEqual(endpoint(e,{x:2,z:1}),{x:0,z:0});});
test("sandbox pipes reject zero length and reversed duplicates",()=>{const a={x:0,z:0},b={x:16,z:0};assert.equal(canPipe([],a,a),false);assert.equal(canPipe([],a,b),true);const e=[{id:"p",kind:"pipeline",from:a,to:b}];assert.equal(canPipe(e,b,a),false);assert.deepEqual(counts(e),{well:0,storage:0,pipeline:1});});
import {HALF,GRID,heightAt,vertexHeight,footprint,routePoints,noise,surface} from "../src/construction/terrain.ts";
test("expanded terrain is deterministic, varied and buildable in the valley",()=>{assert.equal(HALF,1536);assert.equal(GRID,4);assert.ok(Math.abs(heightAt(0,0))<5);assert.ok(footprint(0,0,6).range<1);let hi=-Infinity,lo=Infinity;for(let x=-1000;x<=1000;x+=80)for(let z=-1000;z<=1000;z+=80){const y=vertexHeight(x,z);assert.equal(y,vertexHeight(x,z));assert.equal(y,heightAt(x,z));hi=Math.max(hi,y);lo=Math.min(lo,y);}assert.ok(hi-lo>100);assert.ok(Number.isFinite(surface(1024,1024).slope));assert.equal(noise(3.2,4.7),noise(3.2,4.7));});
test("pipe route follows surface with positive clearance",()=>{const r=routePoints({x:-300,z:-204},{x:0,z:0});assert.ok(r.length>100);for(const p of r)assert.ok(Math.abs(p.y-heightAt(p.x,p.z)-.95)<1e-8);});

test("reduced map boundaries and tile count",()=>{assert.equal(HALF*2,3072);assert.ok(canPlace([],"well",{x:0,z:1200}));assert.equal(canPlace([],"well",{x:0,z:1536}),false);for(const [x,z] of [[-1536,-1536],[1536,1536],[0,1200]])assert.ok(Number.isFinite(heightAt(x,z)));});

import {realMap,SANDBOX_MAPS} from "../src/construction/real-map.js";
test("Santa Paula fallback is distinct, mountainous and finite",()=>{
 const old=realMap.id;
 try{
  assert.equal(Object.keys(SANDBOX_MAPS).length,5);
  realMap.id="santapaula";
  let min=Infinity,max=-Infinity;
  for(let x=-1440;x<=1440;x+=80)for(let z=-1440;z<=1440;z+=80){const y=vertexHeight(x,z);assert.ok(Number.isFinite(y));min=Math.min(min,y);max=Math.max(max,y);}
  assert.ok(max-min>300);assert.ok(footprint(0,0,6).range<1);
 }finally{realMap.id=old;}
});

import {BUILDINGS,buildingSpec} from "../src/construction/buildings.ts";
test("twenty building levels have distinct names and growing footprints",()=>{
 for(const kind of ["well","storage"]){const list=BUILDINGS[kind];assert.equal(list.length,10);assert.equal(new Set(list.map(s=>s.name)).size,10);for(let i=1;i<10;i++){assert.ok(list[i].width*list[i].depth>list[i-1].width*list[i-1].depth);}assert.equal(buildingSpec(kind,0),list[0]);assert.equal(buildingSpec(kind,100),list[9]);}
 const e=[{id:"large",kind:"storage",level:10,at:{x:0,z:0}}];assert.equal(canPlace(e,"well",{x:24,z:0},1),false);assert.equal(canPlace([],"storage",{x:1520,z:0},10),false);assert.deepEqual(endpoint(e,{x:30,z:10}),{x:0,z:0});
});

import {hitBuilding,createBuilding,canUpgradeBuilding,upgradeBuilding,toggleBuilding,drainStorage,normalizePipeLevel} from "../src/construction/operations.ts";
test("building actions work without a renderer and preserve connections",()=>{
 const entities=[];let serial=0;const nextId=()=>"test-"+(++serial);
 const well=createBuilding(entities,"well",{x:1,z:1},1,nextId);
 assert.ok(well);assert.deepEqual(well.at,{x:0,z:0});entities.push(well);
 assert.equal(createBuilding(entities,"storage",{x:0,z:0},1,nextId),null);
 assert.equal(serial,1);assert.equal(hitBuilding(entities,{x:4.4,z:0}),well);
 const pipe={id:"p",kind:"pipeline",from:well.at,to:{x:40,z:0},level:1};entities.push(pipe);
 assert.equal(canUpgradeBuilding(entities,well),true);
 assert.deepEqual(upgradeBuilding(entities,well),[pipe]);assert.equal(well.level,2);
 assert.equal(toggleBuilding(well),false);assert.equal(toggleBuilding(well),true);
 assert.equal(drainStorage(well),null);
 well.level=10;assert.equal(upgradeBuilding(entities,well),null);
 const tank={id:"t",kind:"storage",at:{x:40,z:0},stock:145};assert.equal(drainStorage(tank),145);assert.equal(tank.stock,0);
 assert.equal(normalizePipeLevel(12),5);assert.equal(normalizePipeLevel(-1),1);
});
test("upgrade refuses insufficient space without changing the level",()=>{
 const a={id:"a",kind:"well",at:{x:0,z:0},level:1},b={id:"b",kind:"well",at:{x:8,z:0},level:1};
 assert.equal(canUpgradeBuilding([a,b],a),false);assert.equal(upgradeBuilding([a,b],a),null);assert.equal(a.level,1);
});

import {elevationExtent} from "../src/construction/real-map.js";
test("Balakhani has its own deterministic fallback and valid geographic tile extent",()=>{
 const old=realMap.id;try{
  realMap.id="baku";
  const heights=[[-1000,-1000],[0,0],[1000,1000],[1000,-1000]].map(([x,z])=>vertexHeight(x,z));
  assert.ok(heights.every(Number.isFinite));assert.deepEqual(heights,[[-1000,-1000],[0,0],[1000,1000],[1000,-1000]].map(([x,z])=>vertexHeight(x,z)));
  assert.ok(Math.max(...heights)-Math.min(...heights)>10);
  const e=elevationExtent("baku");assert.equal(e.zoom,14);assert.ok(e.x0<=e.x1&&e.y0<=e.y1);
  assert.ok(e.x0>=0&&e.x1<2**e.zoom&&e.y0>=0&&e.y1<2**e.zoom);
 }finally{realMap.id=old;}
});
