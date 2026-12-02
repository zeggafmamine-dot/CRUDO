import {realMap,MAP_HALF} from "./real-map.js";
// Synthetic fallback; geographic terrain when the real map is available.
export const HALF=MAP_HALF, GRID=4, TILE=512;
const SEED=0x43525544;
const N=HALF*2/GRID+1;
const cache=new Float32Array(N*N);cache.fill(NaN);
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function smooth(a:number,b:number,x:number){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
function hash(x:number,z:number,seed:number){
 let h=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^seed;
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967295;
}
export function noise(x:number,z:number,seed=SEED):number{
 const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
 const a=u*u*u*(u*(u*6-15)+10),b=v*v*v*(v*(v*6-15)+10);
 const p=hash(i,j,seed),q=hash(i+1,j,seed),r=hash(i,j+1,seed),s=hash(i+1,j+1,seed);
 return ((p+(q-p)*a)*(1-b)+(r+(s-r)*a)*b)*2-1;
}
export function fbm(x:number,z:number,scale:number,octaves=4,seed=SEED):number{
 let amplitude=1,sum=0,weight=0;
 for(let i=0;i<octaves;i++){sum+=amplitude*noise(x/scale,z/scale,seed+i*7919);weight+=amplitude;amplitude*=.48;scale*=.49;}
 return sum/weight;
}
// Meandering open valley cuts between asymmetric mountain ranges.
export function valleyAxis(z:number){return 105*Math.sin(z/370)+46*Math.sin(z/145);}
function rawHeight(x:number,z:number){
 const warpX=x+150*fbm(x,z,560,3,SEED+7),warpZ=z+120*fbm(x,z,470,3,SEED+19);
 const east=x-valleyAxis(z);
 const left=smooth(80,620,-east),right=smooth(110,720,east);
 const ridge=1-Math.abs(fbm(warpX,warpZ,240,4,SEED+31));
 const ridges=Math.pow(Math.max(0,ridge),2.1);
 const broad=fbm(warpX,warpZ,680,4,SEED+41);
 const region=.55+.45*smooth(-.65,.65,broad);
 const mountains=(left*(135+110*region)+right*(95+90*region))*(.32+.68*ridges);
 const foothills=(left+right)*(22*fbm(warpX,warpZ,145,4,SEED+67));
 const ravines=(left+right)*24*Math.pow(1-Math.abs(noise(warpX/95,warpZ/220,SEED+81)),5);
 const basin=3*fbm(x,z,280,3,SEED+101)+1.4*fbm(x,z,60,3,SEED+113);
 const valleyDetail=basin*(.5+.5*smooth(0,90,Math.abs(east)));
 return mountains+foothills-ravines+valleyDetail;
}
// Distinct steep synthetic relief used only if Santa Paula's geographic DEM is unavailable.
function mountainHeight(x:number,z:number){
 const axis=150*Math.sin(z/430)+65*Math.sin(z/150);
 const distance=Math.abs(x-axis);
 const wall=smooth(95,690,distance);
 const ridge=1-Math.abs(fbm(x+90*noise(x/300,z/300),z,270,4,SEED+421));
 const gullies=95*Math.pow(1-Math.abs(noise(x/145,z/240,SEED+433)),6);
 return wall*(160+420*Math.pow(ridge,2.1)-gullies+75*fbm(x,z,650,4,SEED+447))+8*fbm(x,z,180,3,SEED+459);
}
const mountainCache=new Float32Array(N*N);mountainCache.fill(NaN);
export function vertexHeight(x:number,z:number):number{
 if(realMap.height)return realMap.height(x,z);
 if(realMap.id==="santapaula"){
  if(x>=-HALF&&x<=HALF&&z>=-HALF&&z<=HALF&&x%GRID===0&&z%GRID===0){const i=(z+HALF)/GRID*N+(x+HALF)/GRID;if(Number.isNaN(mountainCache[i]))mountainCache[i]=mountainHeight(x,z);return mountainCache[i];}
  return mountainHeight(x,z);
 }
 if(realMap.id==="newyork")return 7*fbm(x,z,650,3,SEED+701)+2*fbm(x,z,260,3,SEED+709)+1.2*fbm(x,z,100,2,SEED+719);
 if(realMap.id==="baku"){
  const ridge=smooth(180,1050,Math.abs(x+120*Math.sin(z/450)));
  return 18*fbm(x,z,650,3,SEED+601)+ridge*(35+35*fbm(x,z,260,3,SEED+617))+4*fbm(x,z,95,3,SEED+631);
 }
 if(realMap.id==="permian")return 9*fbm(x,z,560,4,SEED+213)+55*smooth(.0,.6,fbm(x,z,850,4,SEED+271))*(.5+.5*fbm(x,z,210,3,SEED+313));
 if(x>=-HALF&&x<=HALF&&z>=-HALF&&z<=HALF&&x%GRID===0&&z%GRID===0){
  const i=(z+HALF)/GRID*N+(x+HALF)/GRID;
  if(Number.isNaN(cache[i]))cache[i]=rawHeight(x,z);
  return cache[i];
 }
 return rawHeight(x,z);
}
export function heightAt(x:number,z:number):number{
 const cx=Math.max(-HALF,Math.min(HALF,x)),cz=Math.max(-HALF,Math.min(HALF,z));
 const step=realMap.height?8:GRID;
 const i=Math.min(HALF-step,Math.floor(cx/step)*step),j=Math.min(HALF-step,Math.floor(cz/step)*step);
 const u=(cx-i)/step,v=(cz-j)/step,a=vertexHeight(i,j),b=vertexHeight(i+step,j),c=vertexHeight(i,j+step),d=vertexHeight(i+step,j+step);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function surface(x:number,z:number){
 const dx=(vertexHeight(x+GRID,z)-vertexHeight(x-GRID,z))/(2*GRID),dz=(vertexHeight(x,z+GRID)-vertexHeight(x,z-GRID))/(2*GRID);
 return {dx,dz,slope:Math.hypot(dx,dz),moisture:fbm(x,z,170,3,SEED+151),detail:fbm(x,z,34,3,SEED+181)};
}
export function footprint(x:number,z:number,r:number){
 const heights:number[]=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)heights.push(heightAt(x+i*r,z+j*r));
 return {min:Math.min(...heights),max:Math.max(...heights),range:Math.max(...heights)-Math.min(...heights)};
}
export function routePoints(from:{x:number;z:number},to:{x:number;z:number},spacing=2){
 const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/spacing));
 return Array.from({length:n+1},(_,i)=>{const t=i/n,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t;return {x,y:heightAt(x,z)+.95,z};});
}
