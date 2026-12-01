// Deterministic local terrain, metres. No external elevation data.
export const HALF=512, GRID=4, TILE=128;
function hill(x:number,z:number,cx:number,cz:number,r:number,h:number){return h*Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r));}
export function vertexHeight(x:number,z:number):number{
 const r=Math.hypot(x,z),blend=Math.min(1,Math.max(0,(r-75)/115));
 const smooth=blend*blend*(3-2*blend);
 return smooth*(hill(x,z,-285,-205,145,112)+hill(x,z,245,-285,140,84)+hill(x,z,320,245,150,76)+hill(x,z,-370,305,130,54)+hill(x,z,-90,350,105,38)+5*Math.sin(x/49)*Math.cos(z/65)+3*Math.sin((x+z)/24));
}
// Exactly matches the triangles in the render mesh, including the diagonal.
export function heightAt(x:number,z:number):number{
 const cx=Math.max(-HALF,Math.min(HALF,x)),cz=Math.max(-HALF,Math.min(HALF,z));
 const i=Math.min(HALF-GRID,Math.floor(cx/GRID)*GRID),j=Math.min(HALF-GRID,Math.floor(cz/GRID)*GRID);
 const u=(cx-i)/GRID,v=(cz-j)/GRID,a=vertexHeight(i,j),b=vertexHeight(i+GRID,j),c=vertexHeight(i,j+GRID),d=vertexHeight(i+GRID,j+GRID);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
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
