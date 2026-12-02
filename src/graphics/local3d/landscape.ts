import {realMap,LANDSCAPE_HALF} from "../../construction/real-map.js";
import {HALF,vertexHeight,fbm,smooth} from "../../construction/terrain.ts";
export const NEAR_HALF=6144,NEAR_STEP=64,FAR_STEP=128,PLAY_STEP=8;
export const CAMERA_MAX_POLAR=70*Math.PI/180,CAMERA_CLEARANCE=8;
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
export type LandscapeBand={inner:number;outer:number;step:number;innerStep:number};
export const LANDSCAPE_BANDS:readonly LandscapeBand[]=[
 {inner:HALF,outer:NEAR_HALF,step:NEAR_STEP,innerStep:PLAY_STEP},
 {inner:NEAR_HALF,outer:LANDSCAPE_HALF,step:FAR_STEP,innerStep:NEAR_STEP}
];
export type LandscapePoint={x:number;z:number};
export type LandscapeCell={x:number;z:number;band:LandscapeBand};
export function exteriorHeight(x:number,z:number):number{
 const edge=Math.max(Math.abs(x),Math.abs(z));
 if(edge<=HALF||!realMap.height)return vertexHeight(x,z);
 const bx=clamp(x,-HALF,HALF),bz=clamp(z,-HALF,HALF);
 const boundary=vertexHeight(bx,bz),distance=edge-HALF;
 if(realMap.surroundings){
  const sample=realMap.surroundings;
  return sample(x,z)+(boundary-sample(bx,bz))*(1-smooth(0,768,distance));
 }
 // Match geographic edge exactly; extend with bounded low-frequency relief when offline.
 const amplitude=realMap.id==="santapaula"?155:realMap.id==="oilcreek"?80:32;
 return boundary*(1-smooth(0,3500,distance)*.65)+amplitude*fbm(x,z,850,3,91837)*smooth(0,600,distance);
}
export function bandAt(x:number,z:number){const edge=Math.max(Math.abs(x),Math.abs(z));return LANDSCAPE_BANDS.find(b=>edge>b.inner&&edge<=b.outer);}
/** Counter-clockwise in X/Z as seen from above in Three's Y-up convention.
 * Insert all fine edge vertices on the inner perimeter to prevent T-junction cracks.
 */
export function cellPerimeter(x:number,z:number,band:LandscapeBand):LandscapePoint[]{
 const s=band.step,h=band.inner,f=band.innerStep;
 const corners=[{x,z},{x,z:z+s},{x:x+s,z:z+s},{x:x+s,z}];
 const points:LandscapePoint[]=[];
 for(let i=0;i<4;i++){
  const a=corners[i],b=corners[(i+1)%4];points.push(a);
  const vertical=a.x===b.x&&Math.abs(a.x)===h&&Math.min(a.z,b.z)>=-h&&Math.max(a.z,b.z)<=h;
  const horizontal=a.z===b.z&&Math.abs(a.z)===h&&Math.min(a.x,b.x)>=-h&&Math.max(a.x,b.x)<=h;
  if(vertical||horizontal)for(let k=f;k<s;k+=f)points.push({x:a.x+(b.x-a.x)*k/s,z:a.z+(b.z-a.z)*k/s});
 }
 return points;
}
export function cameraGroundCeiling(x:number,z:number):number{
 const edge=Math.max(Math.abs(x),Math.abs(z));
 if(edge<=HALF){
  const i=Math.min(HALF-PLAY_STEP,Math.floor(x/PLAY_STEP)*PLAY_STEP),j=Math.min(HALF-PLAY_STEP,Math.floor(z/PLAY_STEP)*PLAY_STEP);
  // Same diagonal as the rendered terrain, not the finer construction surface.
  const u=(x-i)/PLAY_STEP,v=(z-j)/PLAY_STEP,a=vertexHeight(i,j),b=vertexHeight(i+PLAY_STEP,j),c=vertexHeight(i,j+PLAY_STEP),d=vertexHeight(i+PLAY_STEP,j+PLAY_STEP);
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
 }
 const band=bandAt(x,z);if(!band)return exteriorHeight(x,z);
 const s=band.step,i=Math.min(band.outer-s,Math.floor(x/s)*s),j=Math.min(band.outer-s,Math.floor(z/s)*s);
 const points=cellPerimeter(i,j,band);
 // Conservative bound for both ordinary triangles and stitched center fans.
 let max=exteriorHeight(i+s/2,j+s/2);for(const p of points)max=Math.max(max,exteriorHeight(p.x,p.z));
 return max;
}
export function requiredCameraLift(cameraY:number,groundY:number,targetY:number,targetGround:number){
 return Math.max(0,groundY+CAMERA_CLEARANCE-cameraY,targetGround-targetY);
}
