import {at} from "../src/history/source.ts";
import {compile,fill,TerritoryIndex,projection} from "../src/geography/world.ts";
import {load} from "../src/industry/catalog.ts";
import {merge} from "../src/industry/coverage.ts";
import {OilIndex} from "../src/industry/ownership.ts";
const jobs=await Promise.allSettled([
 (async()=>{const f=await at("1866-01-01");const rec=f.map((a,i)=>compile(a,fill(a),i)).filter(Boolean);if(!rec.length)throw Error("No historical polygons");const idx=new TerritoryIndex(rec);const us=idx.at(projection([-79.66,41.61]));if(!us)throw Error("Titusville no historical territory");console.log("LIVE_HISTORY_OK records="+rec.length+" Titusville="+us.name);return idx;})(),
 (async()=>{let success=0;const rows=await load((r,ok)=>{success=ok;console.log("LIVE_GEM sources="+ok+" merged="+r.length)});if(!success)throw Error("GEM external catalog unavailable");return merge(rows);})()
]);
for(const [i,r] of jobs.entries())if(r.status==="rejected"){console.error(i===0?"LIVE_HISTORY_FAIL":"LIVE_GEM_FAIL",String(r.reason));process.exitCode=1;}
