import test from "node:test";
import assert from "node:assert/strict";
import {MIN_DISTANCE,MAX_DISTANCE,wheelGoal,zoomStep} from "../src/graphics/local3d/zoom.ts";
test("wheel direction, normalization and distance bounds",()=>{
 assert.ok(wheelGoal(300,-120,0,800)<300);
 assert.ok(wheelGoal(300,120,0,800)>300);
 assert.equal(wheelGoal(300,3,1,800),wheelGoal(300,48,0,800));
 assert.equal(wheelGoal(MIN_DISTANCE,-120,0,800),MIN_DISTANCE);
 assert.equal(wheelGoal(MAX_DISTANCE,120,0,800),MAX_DISTANCE);
});
test("zoom converges monotonically in both directions, including after a long frame",()=>{
 for(const goal of [18,5400]){
  let d=300;
  for(let i=0;i<500;i++){
   const next=zoomStep(d,goal,i===3?3000:1000/60);
   assert.ok(Math.abs(Math.log(next/d))<=1.7*.03334+.000001);
   assert.ok(goal<300?next<=d&&next>=goal:next>=d&&next<=goal);
   d=next;
  }
  assert.equal(d,goal);
 }
});
