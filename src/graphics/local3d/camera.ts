import * as THREE from "three/webgpu";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {HALF,heightAt} from "../../construction/terrain.ts";
import {realMap} from "../../construction/real-map.js";
import {MIN_DISTANCE,MAX_DISTANCE,wheelGoal,zoomStep} from "./zoom.ts";
import {CAMERA_MAX_POLAR,cameraGroundCeiling,requiredCameraLift} from "./landscape.ts";

/** Owns camera movement and zoom. Never changes terrain resolution. */
export class SandboxCamera {
 readonly camera=new THREE.PerspectiveCamera(48,1,.3,9000);
 private readonly controls:OrbitControls;
 private goal:number|null=null;
 private lastFrame=0;
 private readonly offset=new THREE.Vector3();
 constructor(canvas:HTMLCanvasElement,private readonly changed:()=>void){
  this.camera.position.set(150,160,180);
  this.controls=new OrbitControls(this.camera,canvas);
  this.controls.target.set(0,0,0);
  this.controls.enableDamping=true;this.controls.dampingFactor=.15;
  this.controls.minDistance=MIN_DISTANCE;this.controls.maxDistance=MAX_DISTANCE;
  this.controls.zoomSpeed=.45;this.controls.maxPolarAngle=CAMERA_MAX_POLAR;
  if(realMap.id==="santapaula")this.camera.position.set(350,Math.max(500,heightAt(350,420)+180),420);
  this.controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
  this.controls.addEventListener("change",this.changed);
 }
 get zooming(){return this.goal!==null;}
 get distance(){return this.camera.position.distanceTo(this.controls.target);}
 get polarDegrees(){return this.controls.getPolarAngle()*180/Math.PI;}
 get groundClearance(){return this.camera.position.y-cameraGroundCeiling(this.camera.position.x,this.camera.position.z);}
 private protect(){
  const p=this.camera.position,t=this.controls.target;
  const lift=requiredCameraLift(p.y,cameraGroundCeiling(p.x,p.z),t.y,cameraGroundCeiling(t.x,t.z));
  if(lift>0){p.y+=lift;t.y+=lift;this.camera.lookAt(t);return true;}return false;
 }
 initialize(){this.controls.update();this.protect();}
 resize(w:number,h:number){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 wheel(delta:number,mode:number,height:number){this.goal=wheelGoal(this.goal??this.distance,delta,mode,height);}
 cancelZoom(){this.goal=null;}
 step(now:number){
  const dt=this.lastFrame?now-this.lastFrame:16.67;this.lastFrame=now;
  const moved=this.controls.update();
  const target=this.controls.target,x=Math.max(-HALF,Math.min(HALF,target.x)),z=Math.max(-HALF,Math.min(HALF,target.z));
  const clamped=x!==target.x||z!==target.z;
  this.camera.position.x+=x-target.x;this.camera.position.z+=z-target.z;target.x=x;target.z=z;
  let zoomed=false;
  if(this.goal!==null){
   this.offset.copy(this.camera.position).sub(target);
   const distance=this.offset.length();
   if(distance>0){
    const next=zoomStep(distance,this.goal,dt);
    this.camera.position.copy(target).addScaledVector(this.offset,next/distance);
    zoomed=true;
    if(next===this.goal)this.goal=null;
   }else this.goal=null;
  }
  const lifted=(moved||clamped||zoomed)?this.protect():false;
  return moved||clamped||zoomed||lifted;
 }
 cityOverview(){this.stopMotion();this.camera.position.set(840,1160,980);this.controls.target.set(0,heightAt(0,0),0);this.controls.update();this.protect();}
 private stopMotion(){this.cancelZoom();const damping=this.controls.enableDamping;this.controls.enableDamping=false;this.controls.update();this.controls.enableDamping=damping;}
 overview(){this.stopMotion();this.camera.position.set(2175,2850,2400);this.controls.target.set(0,0,0);this.controls.update();this.protect();}
 reset(){if(realMap.id==="newyork"){this.cityOverview();return;}this.stopMotion();if(realMap.id==="santapaula")this.camera.position.set(350,Math.max(500,heightAt(350,420)+180),420);else this.camera.position.set(150,160,180);this.controls.target.set(0,0,0);this.controls.update();this.protect();}
 dispose(){this.controls.removeEventListener("change",this.changed);this.controls.dispose();}
}
