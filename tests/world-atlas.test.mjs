import test from "node:test";
import assert from "node:assert/strict";
import {atlasUV,planarUV} from "../src/graphics/world-atlas.ts";
test("global raster matches the existing equirectangular map exactly",()=>{
 assert.deepEqual(atlasUV(0,0),[0,1]);assert.deepEqual(atlasUV(1600,800),[1,0]);
 assert.deepEqual(atlasUV(800,400),[.5,.5]);
 assert.deepEqual(planarUV([0,0,0,1600,-800,1,800,-400,.5]),[0,1,1,0,.5,.5]);
});
