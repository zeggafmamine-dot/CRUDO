import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const script=fileURLToPath(new URL("./cache-atlas.py",import.meta.url));
const command=process.platform==="win32"?["py","-3"]:["python3"];
const run=spawnSync(command[0],[...command.slice(1),script],{stdio:"inherit"});
if(run.status!==0){console.warn("Natural Earth raster unavailable; vector/gradient fallback enabled.");if(process.env.CRUDO_REQUIRE_ATLAS==="1")process.exit(1);}
