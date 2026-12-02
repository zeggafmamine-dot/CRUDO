import * as THREE from "three/webgpu";
import {ROAD_SPECS,roadLength,type Road} from "../../../construction/roads.ts";
import {HALF,vertexHeight} from "../../../construction/terrain.ts";
import {PLAY_STEP} from "../landscape.ts";
type V={u:number;v:number;y:number};
function clip(poly:V[],axis:"u"|"v",value:number,sign:number):V[]{
 const out:V[]=[];if(!poly.length)return out;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[axis]-value)*sign,db=(b[axis]-value)*sign;
  if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t,y:a.y+(b.y-a.y)*t});}
 }return out;
}
/** Road ribbons clipped to exact rendered terrain triangles, rather than spanning hills. */
export function roadGeometry(road:Road){
 const spec=ROAD_SPECS[road.roadType],length=roadLength(road),half=spec.width/2,pos:number[]=[],colors:number[]=[];
 const geometry=new THREE.BufferGeometry();if(length<1e-8)return geometry;
 const dx=(road.to.x-road.from.x)/length,dz=(road.to.z-road.from.z)/length;
 const toLocal=(x:number,z:number,y:number):V=>({u:(x-road.from.x)*dx+(z-road.from.z)*dz,v:-(x-road.from.x)*dz+(z-road.from.z)*dx,y});
 const col=new THREE.Color(spec.color),edge=new THREE.Color(spec.edge),line=new THREE.Color("#e5d8aa");
 const base=.16+spec.rank*.045;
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
  for(const tri of [[a,c,b],[b,c,d]]){
   const poly=band(clip(clip(tri,"u",0,1),"u",length,-1),-half,half);if(poly.length<3)continue;
   emit(band(poly,-half,-half+shoulder),edge);emit(band(poly,-half+shoulder,half-shoulder),col);emit(band(poly,half-shoulder,half),edge);
   if(road.roadType!=="dirt_path"){
    const lo=Math.min(...poly.map(p=>p.u)),hi=Math.max(...poly.map(p=>p.u));
    for(const lane of road.roadType==="avenue"?[-3,0,3]:[0]){const stripe=band(poly,lane-.09,lane+.09);if(stripe.length<3)continue;
     for(let k=Math.floor(lo/9)*9;k<=hi;k+=9)emit(clip(clip(stripe,"u",k,1),"u",k+4,-1),line,.025);
    }
   }
  }
 }
 geometry.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}
export function roadModel(root:THREE.Group,road:Road){
 const mesh=new THREE.Mesh(roadGeometry(road),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,metalness:0}));root.add(mesh);
}
