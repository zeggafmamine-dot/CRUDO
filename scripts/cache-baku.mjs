import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {elevationExtent} from "../src/construction/real-map.js";
const valid=b=>b.length>32&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString("ascii",12,16)==="IHDR"&&b.readUInt32BE(16)===256&&b.readUInt32BE(20)===256;
for(const id of ["baku","newyork"]){
 const {x0,x1,y0,y1,zoom}=elevationExtent(id),tasks=[];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const path=zoom+"/"+x+"/"+y+".png",file=new URL("../public/maps/"+id+"/tiles/"+path,import.meta.url);
  tasks.push((async()=>{
   try{if(valid(await readFile(file)))return true;}catch{}
   try{
    const response=await fetch("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+path,{signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error("HTTP "+response.status);
    const bytes=Buffer.from(await response.arrayBuffer());if(!valid(bytes))throw Error("Invalid Terrarium PNG");
    await mkdir(new URL("./",file),{recursive:true});const tmp=new URL(file.href+".tmp");
    await writeFile(tmp,bytes);await rename(tmp,file);return true;
   }catch(error){console.warn(id+" DEM tile "+path+" unavailable: "+error.message);return false;}
  })());
 }
 const results=await Promise.all(tasks),count=results.filter(Boolean).length;
 console.log(id+" elevation cache: "+count+"/"+results.length+" tiles. Remote/synthetic fallback available.");
}
