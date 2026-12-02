import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {createHash} from "node:crypto";
const directory=new URL("../public/textures/polyhaven/",import.meta.url);
const assets=["grass_ground","dirt","dry_ground_rocks","rock_ground","withered_grass"];
const maps=["diff","nor_gl"];
const headers={"User-Agent":"CRUDO-terrain-build/0.3 (github.com/zeggafmamine-dot/CRUDO)"};
const md5=b=>createHash("md5").update(b).digest("hex");
const jpeg=b=>b.length>4096&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
await mkdir(directory,{recursive:true});
await Promise.all(assets.map(async asset=>{
 const missing=[];
 for(const map of maps){
  const file=new URL(asset+"_"+map+".jpg",directory);
  try{const b=await readFile(file);if(jpeg(b))continue;}catch{}
  missing.push({map,file});
 }
 if(!missing.length)return;
 try{
  const response=await fetch("https://api.polyhaven.com/files/"+asset,{headers,signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("metadata HTTP "+response.status);
  const files=await response.json();
  await Promise.all(missing.map(async ({map,file})=>{
   try{
    const meta=files[map]?.["1k"]?.jpg;
    if(!meta?.url||!meta.md5)throw Error("1K JPEG missing");
    const result=await fetch(meta.url,{headers,signal:AbortSignal.timeout(20000)});
    if(!result.ok)throw Error("HTTP "+result.status);
    const bytes=Buffer.from(await result.arrayBuffer());
    if(!jpeg(bytes)||bytes.length!==meta.size||md5(bytes)!==meta.md5)throw Error("asset integrity check failed");
    const temp=new URL(file.href+".tmp");
    await writeFile(temp,bytes);await rename(temp,file);
    console.log("Cached Poly Haven CC0 "+asset+" "+map+" 1K ("+bytes.length+" bytes)");
   }catch(e){console.warn("Poly Haven "+asset+" "+map+" unavailable; procedural fallback:",e.message);}
  }));
 }catch(e){console.warn("Poly Haven "+asset+" unavailable; procedural fallback:",e.message);}
}));
