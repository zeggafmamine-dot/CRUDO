import * as THREE from "three/webgpu";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {HALF,heightAt} from "../../construction/terrain.ts";
import {realMap} from "../../construction/real-map.js";
import {MIN_DISTANCE,MAX_DISTANCE,wheelGoal,zoomStep} from "./zoom.ts";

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
  this.controls.zoomSpeed=.45;this.controls.maxPolarAngle=Math.PI*.48;
  if(realMap.id==="santapaula")this.camera.position.set(350,Math.max(500,heightAt(350,420)+180),420);
  this.controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
  this.controls.addEventListener("change",this.changed);
 }
 get zooming(){return this.goal!==null;}
 get distance(){return this.camera.position.distanceTo(this.controls.target);}
 initialize(){this.controls.update();}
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
  return moved||clamped||zoomed;
 }
 overview(){this.cancelZoom();this.camera.position.set(2175,2850,2400);this.controls.target.set(0,0,0);this.controls.update();}
 reset(){this.cancelZoom();if(realMap.id==="santapaula")this.camera.position.set(350,Math.max(500,heightAt(350,420)+180),420);else this.camera.position.set(150,160,180);this.controls.target.set(0,0,0);this.controls.update();}
 dispose(){this.controls.removeEventListener("change",this.changed);this.controls.dispose();}
}
