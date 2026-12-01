import test from "node:test";
import assert from "node:assert/strict";
import { DailyClock } from "../src/simulation/clock.ts";
import { initialSnapshot, parseSnapshot } from "../src/simulation/state.ts";
test("daily steps at normal and accelerated speed",()=>{const c=new DailyClock();let days=0;c.setSpeed(30,0);for(let t=10;t<=1000;t+=10)c.step(t,()=>true,()=>days++);assert.equal(days,30);c.setSpeed(90,1000);for(let t=1010;t<=2000;t+=10)c.step(t,()=>true,()=>days++);assert.equal(days,120);c.setSpeed(0,2000);c.step(2100,()=>true,()=>days++);assert.equal(days,120);});
test("blocked historical transition does not accumulate time",()=>{const c=new DailyClock();let days=0;c.setSpeed(90,0);c.step(100,()=>days<3,()=>days++);assert.equal(days,3);c.step(200,()=>false,()=>days++);c.step(210,()=>true,()=>days++);assert.equal(days,3);});
test("save schema round trip and incompatible version",()=>{const s=initialSnapshot("1866","1866-01-01");assert.deepEqual(parseSnapshot(JSON.stringify(s)),s);assert.throws(()=>parseSnapshot(JSON.stringify({...s,schemaVersion:9})));});
