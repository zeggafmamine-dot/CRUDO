import * as THREE from "three/webgpu";
import type {Entity} from "../../construction/sandbox.ts";
import {buildingFootprint,isBuilding} from "../../construction/sandbox.ts";
import {planUrbanActivity,travellerPosition,MAX_PEDESTRIANS,MAX_CARS,MAX_SMOKE,type UrbanActivityPlan} from "../../construction/urban-activity.ts";
import {cameraGroundCeiling} from "./landscape.ts";
type Batch=THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
const CLOTH=["#304966","#a04e37","#e1cf9f","#3e6650","#51354d","#b18b40"],CAR=["#923e37","#667b8f","#d8cbb1","#4f6455","#555759","#aa8547"];
export class UrbanAnimation{
 readonly group=new THREE.Group();
 private readonly dummy=new THREE.Object3D();
 private readonly color=new THREE.Color();
 private plan:UrbanActivityPlan={population:0,pedestrians:[],cars:[],smoke:[]};
 private lastEntities:Entity[]=[];
 private time=0;private last=0;private next=0;
 private enabled=true;
 private readonly body=this.batch(new THREE.BoxGeometry(.48,.65,.31),MAX_PEDESTRIANS);
 private readonly head=this.batch(new THREE.SphereGeometry(.19,8,6),MAX_PEDESTRIANS,"#c4a185");
 private readonly limbs=this.batch(new THREE.BoxGeometry(.15,.55,.16),MAX_PEDESTRIANS*4,"#494a47");
 private readonly cars=this.batch(new THREE.BoxGeometry(1.75,.65,3.8),MAX_CARS);
 private readonly roofs=this.batch(new THREE.BoxGeometry(1.48,.65,1.95),MAX_CARS,"#70838a");
 private readonly wheels=this.batch(new THREE.BoxGeometry(.24,.52,.62),MAX_CARS*4,"#25292b");
 private readonly smoke=this.batch(new THREE.IcosahedronGeometry(1,1),MAX_SMOKE,"#a8aaa4",true);
 private sources:{x:number;y:number;z:number;radius:number}[]=[];
 private batch(g:THREE.BufferGeometry,count:number,color="#ffffff",smoke=false):Batch{
  const m=new THREE.MeshStandardMaterial({color,roughness:.95,metalness:0,transparent:smoke,opacity:smoke?.38:1,depthWrite:!smoke});
  const mesh=new THREE.InstancedMesh(g,m,count);mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;this.group.add(mesh);return mesh;
 }
 update(entities:Entity[]){
  if(entities.length===this.lastEntities.length&&entities.every((e,i)=>e===this.lastEntities[i]))return false;
  this.lastEntities=entities.slice();this.plan=planUrbanActivity(entities);
  const byId=new Map(entities.map(e=>[e.id,e]));
  this.sources=this.plan.smoke.flatMap(s=>{const b=byId.get(s.id);if(!b||!isBuilding(b))return [];
   return [{x:s.at.x+s.chimney.x,z:s.at.z+s.chimney.z,y:buildingFootprint(b.at,b.kind,b.level).max+.06+s.chimney.y,radius:s.chimney.radius}];});
  this.body.count=this.head.count=this.plan.pedestrians.length;this.limbs.count=this.body.count*4;
  this.cars.count=this.roofs.count=this.plan.cars.length;this.wheels.count=this.cars.count*4;
  this.smoke.count=Math.min(MAX_SMOKE,this.sources.length*10);
  this.draw();return true;
 }
 get counts(){return {population:this.plan.population,pedestrians:this.body.count,cars:this.cars.count,chimneys:this.sources.length};}
 setEnabled(enabled:boolean){this.enabled=enabled;this.group.visible=enabled;this.last=0;return enabled;}
 private part(mesh:Batch,i:number,x:number,y:number,z:number,yaw:number,sx=1,sy=1,sz=1,tilt=0){
  const o=this.dummy;o.position.set(x,y,z);o.rotation.set(tilt,yaw,0,"YXZ");o.scale.set(sx,sy,sz);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
 }
 private draw(){
  const time=this.time;
  for(let i=0;i<this.plan.pedestrians.length;i++){
   const a=this.plan.pedestrians[i],p=travellerPosition(a,time,false),y=cameraGroundCeiling(p.x,p.z)+.24;
   const gait=Math.sin(time*8+a.phase*6.28),rightX=Math.cos(p.yaw),rightZ=-Math.sin(p.yaw);
   this.part(this.body,i,p.x,y+1.25+Math.abs(gait)*.05,p.z,p.yaw,1.15,1.18,1.15);
   this.body.setColorAt(i,this.color.set(CLOTH[a.color]));
   this.part(this.head,i,p.x,y+1.84+Math.abs(gait)*.05,p.z,p.yaw,1.12,1.12,1.12);
   for(let j=0;j<4;j++){const side=j%2?1:-1,arm=j>=2,offset=side*(arm?.34:.15),swing=gait*side*(arm?-1:1);
    this.part(this.limbs,i*4+j,p.x+rightX*offset,y+(arm?1.18:.37),p.z+rightZ*offset,p.yaw,1.12,1.2,1.12,swing*.62);}
  }
  for(let i=0;i<this.plan.cars.length;i++){
   const a=this.plan.cars[i],p=travellerPosition(a,time,true),y=cameraGroundCeiling(p.x,p.z)+.24;
   this.part(this.cars,i,p.x,y+.67,p.z,p.yaw);this.cars.setColorAt(i,this.color.set(CAR[a.color]));
   this.part(this.roofs,i,p.x,y+1.23,p.z,p.yaw);
   for(let j=0;j<4;j++){const x=j%2?.87:-.87,z=j<2?1.25:-1.25;
    this.part(this.wheels,i*4+j,p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),y+.30,p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw),p.yaw);}
  }
  for(let i=0;i<this.smoke.count;i++){
   const source=this.sources[Math.floor(i/10)],age=(time*.16+(i%10)/10+Math.floor(i/10)*.137)%1;
   const size=source.radius*(.45+age*2.7)*Math.min(1,(1-age)*7);
   this.part(this.smoke,i,source.x+age*age*10+Math.sin(age*7+i)*age*2,source.y+age*23,source.z+age*4+Math.cos(age*7+i)*age,age*3,size,size*.8,size);
  }
  for(const mesh of [this.body,this.head,this.limbs,this.cars,this.roofs,this.wheels,this.smoke]){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
 }
 tick(now:number,speed:number,hidden:boolean){
  const dt=this.last?Math.min(.1,Math.max(0,(now-this.last)/1000)):0;this.last=now;
  if(hidden||!this.enabled||!speed||!(this.body.count||this.cars.count||this.smoke.count))return false;
  this.time+=dt*Math.min(2,speed);
  if(now<this.next)return false;this.next=now+1000/30;this.draw();return true;
 }
 dispose(){this.group.removeFromParent();for(const mesh of [this.body,this.head,this.limbs,this.cars,this.roofs,this.wheels,this.smoke]){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();}this.group.clear();}
}
