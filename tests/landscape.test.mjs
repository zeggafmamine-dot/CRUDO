import test from "node:test";
import assert from "node:assert/strict";
import {HALF,vertexHeight} from "../src/construction/terrain.ts";
import {realMap,LANDSCAPE_HALF,elevationExtent,SANDBOX_MAPS} from "../src/construction/real-map.js";
import {LANDSCAPE_BANDS,cellPerimeter,exteriorHeight,requiredCameraLift,CAMERA_MAX_POLAR,bandAt,cameraGroundCeiling} from "../src/graphics/local3d/landscape.ts";
test("exterior rings are fixed and share all fine boundary vertices",()=>{
 assert.equal(LANDSCAPE_BANDS[0].inner,HALF);assert.equal(LANDSCAPE_BANDS[1].outer,LANDSCAPE_HALF);
 for(const band of LANDSCAPE_BANDS){
  const p=cellPerimeter(band.inner,0,band);
  const edge=p.filter(q=>q.x===band.inner).map(q=>q.z);
  assert.deepEqual(edge,Array.from({length:band.step/band.innerStep+1},(_,i)=>i*band.innerStep));
  assert.equal(bandAt(band.inner+1,0),band);
 }
});
test("outer relief matches the core boundary with and without geographic data",()=>{
 const old={...realMap};try{
  for(const id of Object.keys(SANDBOX_MAPS)){
   realMap.id=id;realMap.height=null;realMap.surroundings=null;
   assert.equal(exteriorHeight(HALF,0),vertexHeight(HALF,0));assert.ok(Number.isFinite(exteriorHeight(5000,1000)));
   realMap.height=(x,z)=>x*.02+z*.01;realMap.surroundings=(x,z)=>x*.03+z*.02+5;
   assert.equal(exteriorHeight(HALF,0),vertexHeight(HALF,0));
   assert.ok(Math.abs(exteriorHeight(HALF+.001,0)-vertexHeight(HALF,0))<.001);
   assert.ok(Number.isFinite(cameraGroundCeiling(4000,2000)));
   const e=elevationExtent(id,LANDSCAPE_HALF,12);assert.equal(e.zoom,12);assert.ok(e.x1>=e.x0&&e.y1>=e.y0);
  }
 }finally{Object.assign(realMap,old);}
});
test("camera tilt and collision protection preserve minimum clearance",()=>{
 assert.ok(Math.abs(CAMERA_MAX_POLAR*180/Math.PI-70)<1e-10);
 assert.equal(requiredCameraLift(20,0,0,0),0);
 assert.equal(requiredCameraLift(3,10,0,0),15);
 assert.equal(requiredCameraLift(100,0,-12,0),12);
});
