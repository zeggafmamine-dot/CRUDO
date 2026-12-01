import {mkdir,readFile,writeFile} from "node:fs/promises";
const directory=new URL("../public/textures/3dtexel/",import.meta.url);
const file=new URL("grass-rocky-ground.webp",directory);
const valid=b=>b.length>=12&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
try{
 if(valid(await readFile(file)))process.exit(0);
}catch{}
try{
 const response=await fetch("https://3dtexel.com/wp-content/uploads/2025/02/Grass-Rocky-Ground_Diffuse.webp",{signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("HTTP "+response.status);
 const buffer=Buffer.from(await response.arrayBuffer());
 if(!valid(buffer))throw Error("Invalid WebP");
 await mkdir(directory,{recursive:true});
 await writeFile(file,buffer);
 console.log("Cached CC0 3DTexel Small Rock Grass albedo preview");
}catch(error){console.warn("CC0 preview unavailable; procedural fallback remains:",error.message);}
