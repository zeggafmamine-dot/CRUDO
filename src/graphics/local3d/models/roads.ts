import * as THREE from "three/webgpu";
import {ROAD_SPECS,roadLength,type Road} from "../../../construction/roads.ts";
import {HALF,vertexHeight} from "../../../construction/terrain.ts";
import {PLAY_STEP} from "../landscape.ts";
import type {RoadLayout,RoadJunction} from "../../../construction/road-network.ts";
type V={u:number;v:number;y:number};
function clip(poly:V[],axis:"u"|"v",value:number,sign:number):V[]{
 const out:V[]=[];if(!poly.length)return out;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[axis]-value)*sign,db=(b[axis]-value)*sign;
  if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t,y:a.y+(b.y-a.y)*t});}
 }return out;
}
/** A world-anchored dash phase keeps markings aligned even if a segment was
 * drawn in the reverse direction or added later. */
export function roadMarkings(road:Road,lo:number,hi:number):[number,number][]{
 const length=roadLength(road);if(length<1e-8||hi<=lo)return [];
 const dx=(road.to.x-road.from.x)/length,dz=(road.to.z-road.from.z)/length;
 const sign=Math.abs(dx)>1e-5?(dx>0?1:-1):(dz>0?1:-1);
 const origin=sign*(road.from.x*dx+road.from.z*dz),a=origin+sign*lo,b=origin+sign*hi,out:[number,number][]=[];
 for(let k=Math.floor(Math.min(a,b)/9)*9;k<=Math.max(a,b);k+=9){
  const p=(k-origin)/sign,q=(k+4-origin)/sign,start=Math.max(lo,Math.min(p,q)),end=Math.min(hi,Math.max(p,q));
  if(end>start+1e-8)out.push([start,end]);
 }
 return out;
}
/** Road ribbons clipped to exact rendered terrain triangles, rather than spanning hills. */
export function roadGeometry(road:Road,layout?:RoadLayout){
 const spec=ROAD_SPECS[road.roadType],length=roadLength(road),half=spec.width/2,pos:number[]=[],colors:number[]=[];
 const geometry=new THREE.BufferGeometry();if(length<1e-8)return geometry;
 const dx=(road.to.x-road.from.x)/length,dz=(road.to.z-road.from.z)/length;
 const toLocal=(x:number,z:number,y:number):V=>({u:(x-road.from.x)*dx+(z-road.from.z)*dz,v:-(x-road.from.x)*dz+(z-road.from.z)*dx,y});
 const col=new THREE.Color(spec.color),edge=new THREE.Color(spec.edge),line=new THREE.Color("#e5d8aa");
 const base=.24;
 const intervals=layout?.intervals??[[0,length]];
 function emit(poly:V[],color:THREE.Color,offset=0){
  for(let i=1;i<poly.length-1;i++){const a=poly[0],b=poly[i],c=poly[i+1];const area=(b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u);if(Math.abs(area)<1e-9)continue;
   for(const p of area<0?[a,b,c]:[a,c,b]){pos.push(road.from.x+p.u*dx-p.v*dz,p.y+base+offset,road.from.z+p.u*dz+p.v*dx);colors.push(color.r,color.g,color.b);}
  }
 }
 const s=PLAY_STEP,minX=Math.max(-HALF,Math.floor((Math.min(road.from.x,road.to.x)-half)/s)*s),maxX=Math.min(HALF,Math.ceil((Math.max(road.from.x,road.to.x)+half)/s)*s);
 const minZ=Math.max(-HALF,Math.floor((Math.min(road.from.z,road.to.z)-half)/s)*s),maxZ=Math.min(HALF,Math.ceil((Math.max(road.from.z,road.to.z)+half)/s)*s);
 const shoulder=road.roadType==="avenue"?2:road.roadType==="road"?.45:.38;
 function band(poly:V[],lo:number,hi:number){return clip(clip(poly,"v",lo,1),"v",hi,-1);}
 for(let z=minZ;z<maxZ;z+=s)for(let x=minX;x<maxX;x+=s){
  const center=toLocal(x+s/2,z+s/2,0),radius=s*Math.SQRT2/2;
  if(center.u< -radius||center.u>length+radius||Math.abs(center.v)>half+radius)continue;
  const a=toLocal(x,z,vertexHeight(x,z)),b=toLocal(x+s,z,vertexHeight(x+s,z)),c=toLocal(x,z+s,vertexHeight(x,z+s)),d=toLocal(x+s,z+s,vertexHeight(x+s,z+s));
  for(const tri of [[a,c,b],[b,c,d]])for(const [start,end] of intervals){
   const poly=band(clip(clip(tri,"u",start,1),"u",end,-1),-half,half);if(poly.length<3)continue;
   emit(band(poly,-half,-half+shoulder),edge);emit(band(poly,-half+shoulder,half-shoulder),col);emit(band(poly,half-shoulder,half),edge);
   if(road.roadType!=="dirt_path"){
    const lo=Math.min(...poly.map(p=>p.u)),hi=Math.max(...poly.map(p=>p.u));
    for(const lane of road.roadType==="avenue"?[-3,0,3]:[0]){const stripe=band(poly,lane-.09,lane+.09);if(stripe.length<3)continue;
     for(const [a,b] of roadMarkings(road,lo,hi))emit(clip(clip(stripe,"u",a,1),"u",b,-1),line,.025);
    }
   }
  }
 }
 geometry.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}
/** Convex junction polygon clipped against every rendered terrain triangle. */
export function junctionGeometry(j:RoadJunction){
 const pos:number[]=[],colors:number[]=[],p=j.polygon,s=PLAY_STEP;
 const color=new THREE.Color(ROAD_SPECS[j.kind].color);
 const minX=Math.max(-HALF,Math.floor(Math.min(...p.map(v=>v.x))/s)*s),maxX=Math.min(HALF,Math.ceil(Math.max(...p.map(v=>v.x))/s)*s);
 const minZ=Math.max(-HALF,Math.floor(Math.min(...p.map(v=>v.z))/s)*s),maxZ=Math.min(HALF,Math.ceil(Math.max(...p.map(v=>v.z))/s)*s);
 type Vertex={x:number;z:number;y:number};
 function edgeClip(poly:Vertex[],a:Vertex,b:Vertex){
  const out:Vertex[]=[];const dist=(v:Vertex)=>(b.x-a.x)*(v.z-a.z)-(b.z-a.z)*(v.x-a.x);
  for(let i=0;i<poly.length;i++){const v=poly[i],w=poly[(i+1)%poly.length],dv=dist(v),dw=dist(w);if(dv>=0)out.push(v);if((dv>=0)!==(dw>=0)){const t=dv/(dv-dw);out.push({x:v.x+(w.x-v.x)*t,z:v.z+(w.z-v.z)*t,y:v.y+(w.y-v.y)*t});}}return out;
 }
 const points=p.map(v=>({...v,y:0}));
 for(let z=minZ;z<maxZ;z+=s)for(let x=minX;x<maxX;x+=s){
  const a={x,z,y:vertexHeight(x,z)},b={x:x+s,z,y:vertexHeight(x+s,z)},c={x,z:z+s,y:vertexHeight(x,z+s)},d={x:x+s,z:z+s,y:vertexHeight(x+s,z+s)};
  for(const tri of [[a,c,b],[b,c,d]]){let poly=tri;for(let i=0;i<points.length&&poly.length;i++)poly=edgeClip(poly,points[i],points[(i+1)%points.length]);
   for(let i=1;i<poly.length-1;i++){const a=poly[0],b=poly[i],c=poly[i+1],area=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);if(Math.abs(area)<1e-9)continue;
    for(const v of area<0?[a,b,c]:[a,c,b]){pos.push(v.x,v.y+.24,v.z);colors.push(color.r,color.g,color.b);}
   }
  }
 }
 const g=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(pos,3)).setAttribute("color",new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function roadModel(root:THREE.Group,road:Road,layout?:RoadLayout){
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,metalness:0});
 root.add(new THREE.Mesh(roadGeometry(road,layout),material));
 for(const junction of layout?.junctions??[])root.add(new THREE.Mesh(junctionGeometry(junction),material));
}
