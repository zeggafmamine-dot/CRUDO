import * as THREE from "three/webgpu";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {GRID,HALF,snap,inside,canPlace,canPipe,endpoint,counts,type Point,type Entity,type Tool} from "../../construction/sandbox.ts";
import {model,disposeObject} from "./models.ts";
import {createTerrain} from "./terrain.ts";
import {heightAt,routePoints} from "../../construction/terrain.ts";
export class IndustrialSandbox {
 private renderer:THREE.WebGPURenderer;
 private scene=new THREE.Scene();
 private camera=new THREE.PerspectiveCamera(48,1,.3,6500);
 private controls:OrbitControls;
 private ray=new THREE.Raycaster();
 private terrain=createTerrain();
 private objects=new THREE.Group();
 private marker=new THREE.Mesh(new THREE.RingGeometry(1.7,2.1,32),new THREE.MeshBasicMaterial({color:"#e4b75b",side:THREE.DoubleSide}));
 private line:THREE.Line|null=null;
 private entities:Entity[];
 private meshes=new Map<string,THREE.Group>();
 private tool:Tool="well";
 private first:Point|null=null;
 private frame=0;private observer:ResizeObserver;private down:{x:number;y:number}|null=null;private disposed=false;
 private serial=0;
 readonly backend:string;
 private constructor(private canvas:HTMLCanvasElement,renderer:THREE.WebGPURenderer,entities:Entity[],private changed:(entities:Entity[],message:string)=>void){
  this.renderer=renderer;this.entities=entities.slice();this.serial=entities.length;
  this.backend=(renderer as unknown as {backend:{isWebGPUBackend?:boolean}}).backend.isWebGPUBackend?"WebGPU":"WebGL 2";
  this.scene.background=new THREE.Color("#93a9b5");this.scene.fog=new THREE.Fog("#93a9b5",2100,4800);
  this.camera.position.set(150,160,180);
  this.controls=new OrbitControls(this.camera,canvas);this.controls.target.set(0,0,0);this.controls.enableDamping=true;this.controls.dampingFactor=.15;
  this.controls.minDistance=18;this.controls.maxDistance=3600;this.controls.maxPolarAngle=Math.PI*.48;
  this.controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
  this.scene.add(this.terrain.group,this.terrain.grid);
  this.scene.add(new THREE.HemisphereLight("#e3edff","#727056",1.3));
  const sun=new THREE.DirectionalLight("#fff1d2",2.3);sun.position.set(-180,130,100);this.scene.add(sun);
  this.marker.rotation.x=-Math.PI/2;this.marker.position.y=.08;this.marker.visible=false;
  this.scene.add(this.objects,this.marker);for(const e of entities)this.addMesh(e);
  this.controls.update();
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas.parentElement!);this.resize();
  canvas.addEventListener("pointerdown",this.onDown);canvas.addEventListener("pointerup",this.onUp);canvas.addEventListener("pointermove",this.onMove);canvas.addEventListener("pointerleave",this.onLeave);
  this.loop();this.report("Selecciona una herramienta y haz clic en el terreno.");
 }
 static async create(canvas:HTMLCanvasElement,entities:Entity[],changed:(entities:Entity[],message:string)=>void){
  const renderer=new THREE.WebGPURenderer({canvas,antialias:true,alpha:false,forceWebGL:new URLSearchParams(location.search).get("gpu")==="webgl"});
  try{await renderer.init();return new IndustrialSandbox(canvas,renderer,entities,changed);}
  catch(e){renderer.dispose();throw e;}
 }
 private resize(){const b=this.canvas.parentElement!.getBoundingClientRect();const w=Math.max(1,b.width),h=Math.max(1,b.height);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));this.renderer.setSize(w,h,false);}
 private loop=()=>{if(this.disposed)return;this.controls.update();const target=this.controls.target,x=Math.max(-HALF,Math.min(HALF,target.x)),z=Math.max(-HALF,Math.min(HALF,target.z));this.camera.position.x+=x-target.x;this.camera.position.z+=z-target.z;target.x=x;target.z=z;this.renderer.render(this.scene,this.camera);this.frame=requestAnimationFrame(this.loop);};
 private point(event:PointerEvent):Point|null{
  const b=this.canvas.getBoundingClientRect();this.ray.setFromCamera(new THREE.Vector2((event.clientX-b.left)/b.width*2-1,-(event.clientY-b.top)/b.height*2+1),this.camera);
  const v=this.ray.intersectObjects(this.terrain.tiles,false)[0]?.point;return v?{x:v.x,z:v.z}:null;
 }
 private onDown=(e:PointerEvent)=>{this.down=e.button===0?{x:e.clientX,y:e.clientY}:null;};
 private onUp=(e:PointerEvent)=>{const d=this.down;this.down=null;if(e.button!==0||!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;const p=this.point(e);if(p)this.place(p);};
 private onMove=(e:PointerEvent)=>{const p=this.point(e);if(!p||!inside(p)||this.tool==="navigate"||this.tool==="erase"){this.marker.visible=false;this.clearLine();return;}const q=this.tool==="pipeline"?endpoint(this.entities,p):snap(p);this.marker.position.set(q.x,heightAt(q.x,q.z)+.24,q.z);this.marker.visible=true;const good=this.tool==="pipeline"?(!this.first||canPipe(this.entities,this.first,q)):canPlace(this.entities,this.tool,q);this.marker.material.color.set(good?"#e4b75b":"#d65b47");this.clearLine();if(this.tool==="pipeline"&&this.first){this.line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(routePoints(this.first,q).map(p=>new THREE.Vector3(p.x,p.y,p.z))),new THREE.LineBasicMaterial({color:good?"#f1cb75":"#d65b47"}));this.scene.add(this.line);}};
 private onLeave=()=>{this.marker.visible=false;this.clearLine();};
 private clearLine(){if(this.line){this.scene.remove(this.line);disposeObject(this.line);this.line=null;}}
 setTool(tool:Tool){this.tool=tool;this.first=null;this.clearLine();this.marker.visible=false;this.report(tool==="pipeline"?"Tubería: selecciona el origen.":tool==="erase"?"Haz clic sobre una instalación para eliminarla.":tool==="navigate"?"Arrastra para desplazarte; botón derecho para girar.":"Haz clic en el terreno para construir.");}
 setGrid(visible:boolean){this.terrain.grid.visible=visible;this.canvas.dataset.grid=String(visible);}
 private addMesh(e:Entity){const g=model(e);this.meshes.set(e.id,g);this.objects.add(g);}
 private remove(id:string){const mesh=this.meshes.get(id);if(mesh){this.objects.remove(mesh);disposeObject(mesh);this.meshes.delete(id);}this.entities=this.entities.filter(e=>e.id!==id);}
 private report(message:string){this.changed(this.entities.slice(),message);}
 private place(p:Point){
  if(this.tool==="navigate")return;
  if(this.tool==="erase"){
   const hit=this.ray.intersectObjects(this.objects.children,true)[0];let o:THREE.Object3D|undefined=hit?.object;
   while(o&&!o.userData.id)o=o.parent??undefined;
   if(o?.userData.id){this.remove(String(o.userData.id));this.report("Instalación eliminada.");}return;
  }
  if(this.tool==="pipeline"){
   const q=endpoint(this.entities,p);if(!inside(q))return;
   if(!this.first){this.first=q;this.report("Selecciona el destino de la tubería.");return;}
   if(!canPipe(this.entities,this.first,q)){this.report("Tramo inválido o duplicado. Selecciona otro destino.");return;}
   const e:Entity={id:this.nextId(),kind:"pipeline",from:this.first,to:q};this.entities.push(e);this.addMesh(e);this.first=null;this.clearLine();this.report("Tubería construida. Selecciona un nuevo origen.");return;
  }
  const q=snap(p);if(!canPlace(this.entities,this.tool,q)){this.report("Terreno demasiado inclinado o espacio ocupado. Busca una zona más llana.");return;}
  const e:Entity={id:this.nextId(),kind:this.tool,at:q};this.entities.push(e);this.addMesh(e);this.report(this.tool==="well"?"Pozo construido.":"Depósito construido.");
 }
 private nextId(){let id:string;do{id="local-"+(++this.serial);}while(this.meshes.has(id));return id;}
 undo(){const last=this.entities.at(-1);if(last){this.remove(last.id);this.first=null;this.clearLine();this.report("Última construcción retirada.");}}
 overview(){this.camera.position.set(1450,1900,1600);this.controls.target.set(0,0,0);this.controls.update();}
 resetCamera(){this.camera.position.set(150,160,180);this.controls.target.set(0,0,0);this.controls.update();}
 dispose(){this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();this.controls.dispose();this.canvas.removeEventListener("pointerdown",this.onDown);this.canvas.removeEventListener("pointerup",this.onUp);this.canvas.removeEventListener("pointermove",this.onMove);this.canvas.removeEventListener("pointerleave",this.onLeave);disposeObject(this.scene);this.terrain.texture.dispose();this.renderer.dispose();}
}
