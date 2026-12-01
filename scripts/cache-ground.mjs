import {mkdir,readFile,writeFile} from "node:fs/promises";
const directory=new URL("../public/textures/3dtexel/",import.meta.url);
const valid=b=>b.length>=12&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
const assets=[
 ["grass-rocky-ground.webp","https://3dtexel.com/wp-content/uploads/2025/02/Grass-Rocky-Ground_Diffuse.webp"],
 ["desert-cracked-soil.webp","https://3dtexel.com/wp-content/uploads/2025/02/Desert_Cracked_Soil_1K_BaseColor.webp"],
 ["rock-lichen.webp","https://3dtexel.com/wp-content/uploads/2025/03/T_Rock_Lichen_10_Jpeg_BaseColor.webp"]
];
await Promise.all(assets.map(async ([name,url])=>{
 const file=new URL(name,directory);
 try{if(valid(await readFile(file)))return;}catch{}
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("HTTP "+response.status);
  const buffer=Buffer.from(await response.arrayBuffer());
  if(!valid(buffer))throw Error("Invalid WebP");
  await mkdir(directory,{recursive:true});await writeFile(file,buffer);console.log("Cached CC0 "+name);
 }catch(error){console.warn("CC0 preview unavailable: "+name+"; procedural fallback remains:",error.message);}
}));
