import * as THREE from "three/webgpu";
import {color,mix,positionWorldDirection,smoothstep} from "three/tsl";

/** Clear daytime sky shared by every industrial map. No extra textures or shadow passes. */
export const DAYLIGHT={
 horizon:"#c9e6fa",sky:"#63b2f7",fogNear:5200,fogFar:8500,
 // Only a narrow strip at the true horizon may blend into the haze color.
 horizonStart:-.035,horizonEnd:.015,
 ambientSky:"#e2f2ff",ambientGround:"#a99a78",ambientIntensity:1.45,
 sunColor:"#fff4dc",sunIntensity:2.4
} as const;

export function createDaylight(scene:THREE.Scene){
 const {horizon,sky,fogNear,fogFar,horizonStart,horizonEnd}=DAYLIGHT;
 // Three r180's WebGPU renderer supports a background node on both backends.
 // The background material is un-fogged by the renderer. Keep its pale color
 // below the horizon to conceal the distant terrain cutoff, but reach clear blue
 // within one degree above the horizon even at the lowest allowed camera angle.
 const skyNode=mix(color(new THREE.Color(horizon)),color(new THREE.Color(sky)),smoothstep(horizonStart,horizonEnd,positionWorldDirection.y));
 scene.background=new THREE.Color(horizon);
 Object.assign(scene,{backgroundNode:skyNode});
 scene.fog=new THREE.Fog(horizon,fogNear,fogFar);
 const hemisphere=new THREE.HemisphereLight(DAYLIGHT.ambientSky,DAYLIGHT.ambientGround,DAYLIGHT.ambientIntensity);
 const sun=new THREE.DirectionalLight(DAYLIGHT.sunColor,DAYLIGHT.sunIntensity);
 sun.position.set(-180,210,100);
 scene.add(hemisphere,sun);
 return {dispose(){Object.assign(scene,{backgroundNode:null});skyNode.dispose();scene.remove(hemisphere,sun);sun.dispose();hemisphere.dispose();}};
}
