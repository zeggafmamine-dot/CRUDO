import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three/webgpu";
import {DAYLIGHT,createDaylight} from "../src/graphics/local3d/daylight.ts";
test("clear sky reaches full blue immediately above the horizon while distant terrain fades",()=>{
 const scene=new THREE.Scene(),atmosphere=createDaylight(scene);
 try{
  assert.ok(DAYLIGHT.horizonStart<0);
  assert.ok(Math.asin(DAYLIGHT.horizonEnd)*180/Math.PI<1);
  assert.ok(DAYLIGHT.fogNear>=5200);
  assert.ok(DAYLIGHT.fogFar<9000);
  assert.equal(scene.fog.near,DAYLIGHT.fogNear);
  assert.equal(scene.fog.far,DAYLIGHT.fogFar);
  assert.equal(scene.fog.color.getHexString(),DAYLIGHT.horizon.slice(1));
  assert.equal(scene.background.getHexString(),scene.fog.color.getHexString());
  assert.equal(scene.backgroundNode.isNode,true);
  assert.notEqual(DAYLIGHT.horizon,DAYLIGHT.sky);
 }finally{atmosphere.dispose();}
 assert.equal(scene.backgroundNode,null);
 assert.equal(scene.children.length,0);
});
