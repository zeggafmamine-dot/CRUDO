import test from "node:test";
import assert from "node:assert/strict";
import {terrainWeights,TERRAIN_LAYERS} from "../src/graphics/local3d/terrain-palette.ts";
test("terrain layers are normalized, map-specific and slope-sensitive",()=>{
 for(const id of Object.keys(TERRAIN_LAYERS)){
  assert.equal(TERRAIN_LAYERS[id].length,3);
  assert.equal(new Set(TERRAIN_LAYERS[id].map(x=>x.asset)).size,3);
  for(const height of [-200,0,120,400])for(const slope of [0,.15,.4,.8,2])for(const moisture of [-1,0,1]){
   const w=terrainWeights(id,height,slope,moisture,.3);
   assert.ok(w.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
   assert.ok(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-12);
  }
  assert.equal(terrainWeights(id,0,1,0,0)[2],1);
  assert.ok(terrainWeights(id,0,0,0,0)[2]<.01);
 }
 assert.notEqual(TERRAIN_LAYERS.oilcreek[0].asset,TERRAIN_LAYERS.permian[0].asset);
 assert.notEqual(TERRAIN_LAYERS.oilcreek[0].asset,TERRAIN_LAYERS.santapaula[0].asset);
 assert.ok(terrainWeights("oilcreek",0,0,1,0)[0]>terrainWeights("oilcreek",0,0,-1,0)[0]);
});
