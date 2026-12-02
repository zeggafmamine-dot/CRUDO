import test from "node:test";
import assert from "node:assert/strict";
import {planRoadNetwork,junctionBlocksBuilding} from "../src/construction/road-network.ts";
import {roadGeometry,junctionGeometry,roadMarkings} from "../src/graphics/local3d/models/roads.ts";
import {realMap} from "../src/construction/real-map.js";
const road=(id,roadType,x,z,xx,zz)=>({id,kind:"road",roadType,from:{x,z},to:{x:xx,z:zz}});
test("crossing and T-junction split existing ribbons and give priority to widest road",()=>{
 const a=road("a","road",-60,0,60,0),b=road("b","avenue",0,-60,0,60),c=road("c","dirt_path",30,0,30,40);
 const p=planRoadNetwork([a,b,c]);assert.equal(p.junctions.length,2);
 assert.equal(p.junctions.find(j=>j.at.x===0).kind,"avenue");
 assert.equal(p.layouts.get("a").intervals.length,3);assert.equal(p.layouts.get("b").intervals.length,2);
 assert.equal(p.layouts.get("c").intervals.length,1);assert.ok(p.layouts.get("c").intervals[0][0]>0);
 assert.equal(planRoadNetwork([a]).junctions.length,0);
 assert.deepEqual(planRoadNetwork([a]).layouts.get("a").intervals,[[0,120]]);
});
test("elbows and width transitions have a continuous terrain-conforming surface",()=>{
 const old=realMap.height;realMap.height=(x,z)=>.02*x+.01*z;
 try{const a=road("a","dirt_path",-40,0,0,0),b=road("b","avenue",0,0,50,0),c=road("c","road",50,0,50,40);
 const plan=planRoadNetwork([a,b,c]);assert.equal(plan.junctions.length,2);
 for(const j of plan.junctions){assert.ok(j.polygon.length>=4);const g=junctionGeometry(j),p=g.getAttribute("position"),n=g.getAttribute("normal");assert.ok(p.count>0);
 for(let i=0;i<p.count;i++){assert.ok(Math.abs(p.getY(i)-(.02*p.getX(i)+.01*p.getZ(i))-.24)<.001);assert.ok(n.getY(i)>.9);}
 g.dispose();}
 for(const r of [a,b,c]){const g=roadGeometry(r,plan.layouts.get(r.id));assert.ok(g.getAttribute("position").count>0);g.dispose();}
 assert.ok(junctionBlocksBuilding(plan.junctions[0],{id:"test",kind:"cottage",at:{x:0,z:0}}));
 assert.equal(junctionBlocksBuilding(plan.junctions[0],{id:"test",kind:"cottage",at:{x:0,z:100}}),false);
 }finally{realMap.height=old;}
});
test("nearby junction setbacks never invert the remaining road segment",()=>{
 const a=road("a","avenue",-40,0,40,0),b=road("b","road",0,-20,0,20),c=road("c","road",4,-20,4,20);
 const p=planRoadNetwork([a,b,c]);assert.equal(p.junctions.length,2);
 assert.ok(p.layouts.get("a").intervals.every(([a,b])=>b>a));
 assert.ok(p.layouts.get("a").intervals.some(([a,b])=>a>=40&&b<=44));
});

test("same-type collinear road segments do not create false intersections",()=>{
 const a=road("a","road",0,0,40,20),b=road("b","road",80,40,40,20),c=road("c","road",-40,-20,0,0);
 const p=planRoadNetwork([a,b,c]);assert.equal(p.junctions.length,0);
 for(const r of [a,b,c])assert.deepEqual(p.layouts.get(r.id).intervals,[[0,Math.hypot(r.to.x-r.from.x,r.to.z-r.from.z)]]);
 const taper=planRoadNetwork([a,road("wide","avenue",40,20,80,40)]);assert.equal(taper.junctions.length,1);assert.equal(taper.junctions[0].polygon.length,4);
});
test("world-anchored dash pattern is identical across segment splits and reversals",()=>{
 const a=road("a","road",0,0,40,0),b=road("b","road",40,0,80,0),reverse=road("r","road",80,0,40,0);
 const world=(r)=>roadMarkings(r,0,40).map(([a,b])=>[r.from.x+(r.to.x>r.from.x?a:-a),r.from.x+(r.to.x>r.from.x?b:-b)].sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0]);
 assert.deepEqual(world(b),world(reverse));
 assert.deepEqual(world(a).concat(world(b)),roadMarkings(road("whole","road",0,0,80,0),0,80).flatMap(([a,b])=>a<40&&b>40?[[a,40],[40,b]]:[[a,b]]));
});
