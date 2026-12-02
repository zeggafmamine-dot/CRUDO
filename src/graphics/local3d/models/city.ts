import type * as THREE from "three/webgpu";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
import {commercial} from "./city-commercial.ts";
import {residential} from "./city-residential.ts";
export function cityBuilding(root:THREE.Group,kind:CityKind){
 const category=CITY_BUILDINGS[kind].category;
 if(category==="Viviendas bajas"||category==="Bloques residenciales")residential(root,kind);else commercial(root,kind);
}
