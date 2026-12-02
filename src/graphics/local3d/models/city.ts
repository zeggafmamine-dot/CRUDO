import type * as THREE from "three/webgpu";
import {CITY_BUILDINGS,type CityKind} from "../../../construction/city-buildings.ts";
import {commercial} from "./city-commercial.ts";
import {residential} from "./city-residential.ts";
import {civic} from "./city-civic.ts";
import {commerce} from "./city-commerce.ts";
import {transport} from "./city-transport.ts";
import {utilities} from "./city-utilities.ts";
import {urbanPark} from "./city-park.ts";
import {factory} from "./city-factories.ts";
import {isFactory} from "../../../construction/factories.ts";
export function cityBuilding(root:THREE.Group,kind:CityKind){
 const category=CITY_BUILDINGS[kind].category;
 if(isFactory(kind))factory(root,kind);
 else if(kind==="urban_park")urbanPark(root);
 else if(category==="Viviendas bajas"||category==="Bloques residenciales")residential(root,kind);
 else if(category==="Salud y seguridad"||category==="Cultura y educación"||kind==="post_office")civic(root,kind);
 else if(category==="Comercio y oficinas")commerce(root,kind);
 else if(category==="Transporte urbano")transport(root,kind);
 else if(category==="Infraestructuras urbanas"||kind==="textile_mill")utilities(root,kind);
 else commercial(root,kind);
}
