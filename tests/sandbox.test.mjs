import test from "node:test";
import assert from "node:assert/strict";
import {snap,canPlace,canPipe,endpoint,counts} from "../src/construction/sandbox.ts";
test("sandbox placement grid, bounds and overlap",()=>{assert.deepEqual(snap({x:5,z:-5}),{x:4,z:-4});const e=[{id:"a",kind:"well",at:{x:0,z:0}}];assert.equal(canPlace(e,"storage",{x:4,z:0}),false);assert.equal(canPlace(e,"storage",{x:16,z:0}),true);assert.equal(canPlace(e,"well",{x:512,z:0}),false);assert.deepEqual(endpoint(e,{x:2,z:1}),{x:0,z:0});});
test("sandbox pipes reject zero length and reversed duplicates",()=>{const a={x:0,z:0},b={x:16,z:0};assert.equal(canPipe([],a,a),false);assert.equal(canPipe([],a,b),true);const e=[{id:"p",kind:"pipeline",from:a,to:b}];assert.equal(canPipe(e,b,a),false);assert.deepEqual(counts(e),{well:0,storage:0,pipeline:1});});
import {HALF,GRID,heightAt,vertexHeight,footprint,routePoints} from "../src/construction/terrain.ts";
test("expanded terrain has flat central valley and elevated hills",()=>{assert.equal(HALF,512);assert.equal(GRID,4);assert.equal(heightAt(0,0),0);assert.ok(heightAt(-284,-204)>90);assert.equal(heightAt(-284,-204),vertexHeight(-284,-204));assert.ok(footprint(0,0,6).range<.1);});
test("pipe route follows surface with positive clearance",()=>{const r=routePoints({x:-300,z:-204},{x:0,z:0});assert.ok(r.length>100);for(const p of r)assert.ok(Math.abs(p.y-heightAt(p.x,p.z)-.95)<1e-8);});
