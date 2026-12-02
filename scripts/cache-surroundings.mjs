import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {SANDBOX_MAPS,LANDSCAPE_HALF,elevationExtent} from "../src/construction/real-map.js";
const tasks=[];
for(const id of Object.keys(SANDBOX_MAPS)){
 const {x0,x1,y0,y1,zoom}=elevationExtent(id,LANDSCAPE_HALF,12);
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)tasks.push({id,path:zoom+"/"+x+"/"+y+".png"});
}
const valid=b=>b.length>32&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString("ascii",12,16)==="IHDR"&&b.readUInt32BE(16)===256&&b.readUInt32BE(20)===256;
let next=0,ok=0;
async function worker(){
 for(;;){const task=tasks[next++];if(!task)return;const {id,path}=task,file=new URL("../public/maps/"+id+"/surroundings/"+path,import.meta.url);
  try{if(valid(await readFile(file))){ok++;continue;}}catch{}
  try{
   const r=await fetch("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+path,{signal:AbortSignal.timeout(8000)});
   if(!r.ok)throw Error("HTTP "+r.status);const bytes=Buffer.from(await r.arrayBuffer());if(!valid(bytes))throw Error("Invalid PNG");
   await mkdir(new URL("./",file),{recursive:true});const tmp=new URL(file.href+".tmp");await writeFile(tmp,bytes);await rename(tmp,file);ok++;
  }catch(e){console.warn("Surrounding DEM "+id+" "+path+" unavailable: "+e.message);}
 }
}
await Promise.all(Array.from({length:12},worker));
console.log("Exterior DEM cache: "+ok+"/"+tasks.length+" tiles; procedural fallback for incomplete maps.");
