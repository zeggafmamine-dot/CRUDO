import type {SandboxMapId} from "../../construction/real-map.js";
import {smooth} from "../../construction/terrain.ts";

export type TerrainLayer={asset:string;tileMetres:number;color:readonly [number,number,number];relief:number};
const grass:TerrainLayer={asset:"grass_ground",tileMetres:7,color:[91,112,59],relief:.65};
const dirt:TerrainLayer={asset:"dirt",tileMetres:9,color:[139,113,83],relief:.55};
const dry:TerrainLayer={asset:"dry_ground_rocks",tileMetres:11,color:[170,141,100],relief:.8};
const rock:TerrainLayer={asset:"rock_ground",tileMetres:13,color:[119,116,106],relief:1};
const withered:TerrainLayer={asset:"withered_grass",tileMetres:8,color:[151,137,93],relief:.6};

export const TERRAIN_LAYERS:Record<SandboxMapId,readonly [TerrainLayer,TerrainLayer,TerrainLayer]>={
 oilcreek:[grass,dirt,rock],
 permian:[dry,dirt,rock],
 santapaula:[withered,dry,rock],
 baku:[dry,dirt,rock],
 newyork:[grass,dirt,rock]
};
/** Three normalized splat weights: vegetation/arid ground, soil, exposed rock.
 * Height is relative to the map center; use slope as the dominant rock signal.
 */
export function terrainWeights(id:SandboxMapId,height:number,slope:number,moisture:number,detail:number):[number,number,number]{
 const high=id==="santapaula"?smooth(100,300,height):id==="oilcreek"?smooth(80,210,height):0;
 const rock=Math.max(smooth(.26,.80,slope),high*.50);
 const arid=id==="permian"||id==="baku";
 const exposed=arid?smooth(-.55,.48,moisture+detail*.32):smooth(-.18,.40,-moisture+detail*.28);
 const soil=Math.max(smooth(.10,.37,slope)*.75,exposed*(arid?.60:.88));
 return [(1-rock)*(1-soil),(1-rock)*soil,rock];
}
