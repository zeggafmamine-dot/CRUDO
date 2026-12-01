import test from "node:test";
import assert from "node:assert/strict";
import {simulate,wellRate,storageCapacity,pipeSpec,PIPE_LEVELS} from "../src/construction/flow.ts";
const p=(x,z=0)=>({x,z});
const w=(id,level,x=0)=>({id,kind:"well",level,at:p(x),running:true});
const t=(id,level,x=40,stock=0)=>({id,kind:"storage",level,at:p(x),running:true,stock});
const pipe=(id,level,from,to)=>({id,kind:"pipeline",level,from,to});
test("five pipe tiers and ten increasing production/storage tiers",()=>{
 assert.equal(PIPE_LEVELS.length,5);for(let i=2;i<=5;i++){assert.ok(pipeSpec(i).capacity>pipeSpec(i-1).capacity);assert.ok(pipeSpec(i).radius>pipeSpec(i-1).radius);}for(let i=2;i<=10;i++){assert.ok(wellRate(i)>wellRate(i-1));assert.ok(storageCapacity(i)>storageCapacity(i-1));}
});
test("normal flow, bottleneck and stopped well",()=>{
 const a=w("w",3),b=t("t",10),c=pipe("p",1,a.at,b.at);
 let r=simulate([a,b,c],1);assert.equal(r.get("w").signal,"yellow");assert.equal(r.get("p").rate,300);assert.equal(b.stock,300);
 c.level=2;r=simulate([a,b,c],1);assert.equal(r.get("w").signal,"green");assert.equal(b.stock,780);
 a.running=false;r=simulate([a,b,c],1);assert.equal(r.get("w").signal,"red");assert.equal(r.get("p").rate,0);assert.equal(b.stock,780);
});
test("full tank receiving excess is yellow; stopped tank is red; no stock overflow",()=>{
 const a=w("w",1),b=t("t",1,40,230),c=pipe("p",1,a.at,b.at);
 let r=simulate([a,b,c],1);assert.equal(b.stock,240);assert.equal(r.get("t").signal,"yellow");assert.equal(r.get("t").blocked,110);assert.equal(r.get("p").rate,10);assert.equal(r.get("w").signal,"yellow");
 a.running=false;r=simulate([a,b,c],1);assert.equal(r.get("t").signal,"green");
 b.running=false;a.running=true;r=simulate([a,b,c],1);assert.equal(r.get("t").signal,"red");assert.equal(r.get("t").rate,0);assert.equal(b.stock,240);
});
test("shared trunk, reverse connections and junctions respect capacity",()=>{
 const a=w("a",3,0),b=w("b",3,8),tank=t("t",10,40);
 const pipes=[pipe("a1",2,p(0),p(20)),pipe("b1",2,p(20),p(8)),pipe("trunk",1,p(40),p(20))];
 const r=simulate([a,b,tank,...pipes],1);assert.equal(tank.stock,300);assert.equal(r.get("trunk").rate,300);assert.equal(r.get("a").rate+r.get("b").rate,300);
});
test("alternate tank prevents false overflow and zero-time refresh never stores oil",()=>{
 const a=w("w",1),full=t("full",1,40,240),empty=t("empty",2,80),pipes=[pipe("a",1,a.at,full.at),pipe("b",1,a.at,empty.at)];
 const r=simulate([a,full,empty,...pipes],0);assert.equal(empty.stock,0);assert.equal(r.get("full").signal,"green");assert.equal(r.get("w").signal,"green");
});
