import test from "node:test";
import assert from "node:assert/strict";
import {planUrbanActivity,travellerPosition,MAX_PEDESTRIANS,MAX_CARS,housingCapacity} from "../src/construction/urban-activity.ts";
import {FACTORY_KINDS,FACTORY_CHIMNEYS} from "../src/construction/factories.ts";
const road=(id,roadType,z)=>({id,kind:"road",roadType,from:{x:-100,z},to:{x:100,z}});
const dirt=road("d","dirt_path",0),paved=road("p","road",40);
const home=(i,kind="cottage")=>({id:"h"+i,kind,at:{x:i%10*12,z:20},level:1});
test("residential capacity scales local ambient activity and never mixes road types",()=>{
 const empty=planUrbanActivity([dirt,paved]);assert.equal(empty.pedestrians.length,0);assert.equal(empty.cars.length,0);
 const small=planUrbanActivity([dirt,paved,home(0)]),large=planUrbanActivity([dirt,paved,...Array.from({length:20},(_,i)=>home(i,"flats4"))]);
 assert.ok(large.population>small.population&&large.pedestrians.length>small.pedestrians.length&&large.cars.length>small.cars.length);
 assert.ok(large.pedestrians.every(a=>a.road.roadType==="dirt_path"));assert.ok(large.cars.every(a=>a.road.roadType!=="dirt_path"));
 assert.ok(large.pedestrians.length<=MAX_PEDESTRIANS&&large.cars.length<=MAX_CARS);
 assert.equal(planUrbanActivity([dirt,home(0)]).cars.length,0);
 assert.equal(housingCapacity("tower12"),96);assert.equal(housingCapacity("school"),0);
 const a=large.pedestrians[0],p=travellerPosition(a,0,false),q=travellerPosition(a,1,false);assert.notDeepEqual(p,q);assert.ok(Math.abs(q.z)<=2);
});
test("every new factory has an exhaust source which disappears when removed",()=>{
 const buildings=FACTORY_KINDS.map((kind,i)=>({kind,id:"f"+i,at:{x:i*100,z:0},level:1}));
 const plan=planUrbanActivity(buildings);
 assert.equal(plan.smoke.length,6);assert.ok(FACTORY_KINDS.every(k=>FACTORY_CHIMNEYS[k].length>0));
 assert.equal(planUrbanActivity([]).smoke.length,0);
});
