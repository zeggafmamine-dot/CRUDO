import * as THREE from "three/webgpu";
import {loadRealMap,realMap,SANDBOX_MAPS,type SandboxMapId} from "../../construction/real-map.js";
import {SandboxCamera} from "./camera.ts";
import {snap,inside,canPlace,canPipe,buildingFootprint,type Point,type Building,type Pipe,type Entity,type Tool} from "../../construction/sandbox.ts";
import {intersections,pipeBlocked,type Crossing} from "../../construction/pipes.ts";
import {buildingSpec,normalizeLevel} from "../../construction/buildings.ts";
import {DAYS_PER_SECOND,pipeSpec,simulate,type Reading} from "../../construction/flow.ts";
import {model,disposeObject,setSignal} from "./models.ts";
import {createTerrain} from "./terrain.ts";
import {heightAt,routePoints} from "../../construction/terrain.ts";
import {planPipeline} from "../../construction/pipeline-plan.ts";
import {hitBuilding,createBuilding,canUpgradeBuilding,upgradeBuilding,toggleBuilding,drainStorage,normalizePipeLevel} from "../../construction/operations.ts";
import {SandboxPicking} from "./picking.ts";
export class IndustrialSandbox {
 private renderer:THREE.WebGPURenderer;
 private scene=new THREE.Scene();
 private view:SandboxCamera;
 private get camera(){return this.view.camera;}
 private picker:SandboxPicking;
 private terrain=createTerrain(()=>{this.dirty=true;});
 private objects=new THREE.Group();
 private marker=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.5,0,-.5),new THREE.Vector3(.5,0,-.5),new THREE.Vector3(.5,0,.5),new THREE.Vector3(-.5,0,.5)]),new THREE.LineBasicMaterial({color:"#e4b75b",depthTest:false}));
 private level=1;private pipeLevel=1;private speed=1;private day=0;private pendingCrossing=false;
 private lastPipeUndo:{id:string;previous:Pipe[]} | null=null;
 private selectedId:string|null=null;private readings=new Map<string,Reading>();private lastFlow=0;
 private line:THREE.Line|null=null;
 private entities:Entity[];
 private meshes=new Map<string,THREE.Group>();
 private tool:Tool="well";
 private first:Point|null=null;
 private frame=0;private observer:ResizeObserver;private down:{x:number;y:number}|null=null;private disposed=false;
 private serial=0;private dirty=true;
 readonly backend:string;
 private constructor(private canvas:HTMLCanvasElement,renderer:THREE.WebGPURenderer,entities:Entity[],private changed:(entities:Entity[],message:string)=>void,private inspected:(entity:Entity|null,reading:Reading|null,canUpgrade?:boolean)=>void,private crossing:(c:Crossing,allowBridge:boolean)=>Promise<"join"|"bridge"|"cancel">){
  this.renderer=renderer;this.entities=entities.slice();this.serial=entities.length;
  this.backend=(renderer as unknown as {backend:{isWebGPUBackend?:boolean}}).backend.isWebGPUBackend?"WebGPU":"WebGL 2";
  this.scene.background=new THREE.Color("#93a9b5");this.scene.fog=new THREE.Fog("#93a9b5",3250,7500);
  this.view=new SandboxCamera(canvas,()=>{this.dirty=true;});
  this.picker=new SandboxPicking(canvas,this.camera,this.terrain,this.objects);
  canvas.addEventListener("wheel",this.onWheel,{capture:true,passive:false});
  this.scene.add(this.terrain.group,this.terrain.grid);
  this.scene.add(new THREE.HemisphereLight("#e3edff","#727056",1.3));
  const sun=new THREE.DirectionalLight("#fff1d2",2.3);sun.position.set(-180,130,100);this.scene.add(sun);
  this.marker.renderOrder=10;this.marker.position.y=.08;this.marker.visible=false;
  this.scene.add(this.objects,this.marker);for(const e of entities)this.addMesh(e);
  this.view.initialize();
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas.parentElement!);this.resize();
  canvas.addEventListener("pointerdown",this.onDown);canvas.addEventListener("pointerup",this.onUp);canvas.addEventListener("pointermove",this.onMove);canvas.addEventListener("pointerleave",this.onLeave);
  canvas.title=realMap.height?realMap.attribution:SANDBOX_MAPS[realMap.id].title+" · Terreno sintético de respaldo: datos reales no disponibles";
  const credit=document.createElement("div");credit.dataset.realMapCredit="";credit.textContent=(realMap.height?realMap.attribution:canvas.title)+" · Material: "+SANDBOX_MAPS[realMap.id].material+" (3DTexel CC0) / color procedural";
  credit.style.cssText="position:absolute;bottom:5px;left:8px;z-index:2;background:#111b;color:#fff;padding:3px 6px;font:10px system-ui;pointer-events:none;max-width:90%";canvas.parentElement!.append(credit);
  this.refreshFlow(0);this.frame=requestAnimationFrame(this.loop);this.report("Selecciona una herramienta y haz clic en el terreno.");
 }
 static async create(canvas:HTMLCanvasElement,entities:Entity[],changed:(entities:Entity[],message:string)=>void,mapId:SandboxMapId="oilcreek",signal?:AbortSignal,inspected:(entity:Entity|null,reading:Reading|null,canUpgrade?:boolean)=>void=()=>{},crossing:(c:Crossing,allowBridge:boolean)=>Promise<"join"|"bridge"|"cancel">=async()=>"cancel"){
  const renderer=new THREE.WebGPURenderer({canvas,antialias:true,alpha:false,forceWebGL:new URLSearchParams(location.search).get("gpu")==="webgl"});
  try{await Promise.all([renderer.init(),loadRealMap(mapId,signal)]);if(signal?.aborted)throw new DOMException("Carga cancelada","AbortError");return new IndustrialSandbox(canvas,renderer,entities,changed,inspected,crossing);}
  catch(e){renderer.dispose();throw e;}
 }
 private resize(){const b=this.canvas.parentElement!.getBoundingClientRect();const w=Math.max(1,b.width),h=Math.max(1,b.height);this.view.resize(w,h);this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));this.renderer.setSize(w,h,false);this.dirty=true;}
 private onWheel=(event:WheelEvent)=>{
  event.preventDefault();event.stopImmediatePropagation();
  this.view.wheel(event.deltaY,event.deltaMode,this.canvas.clientHeight||1);
  this.marker.visible=false;this.clearLine();this.dirty=true;
 };
 private loop=(now:number)=>{
  if(this.disposed)return;
  if(!this.lastFlow)this.lastFlow=now;
  if(now-this.lastFlow>=500){const seconds=Math.min(1,(now-this.lastFlow)/1000);this.lastFlow=now;if(!document.hidden&&!this.pendingCrossing){const days=seconds*DAYS_PER_SECOND*this.speed;this.day+=days;this.refreshFlow(days);this.canvas.dataset.simDay=this.day.toFixed(2);}}
  if(this.view.step(now)||this.dirty){
   this.camera.updateMatrixWorld(true);
   this.renderer.render(this.scene,this.camera);this.dirty=false;
   // Read-only diagnostic for browser regression tests and development.
   this.canvas.dataset.cameraDistance=this.view.distance.toFixed(3);
  }
  this.frame=requestAnimationFrame(this.loop);
 };
 private onDown=(e:PointerEvent)=>{this.view.cancelZoom();this.down=e.button===0?{x:e.clientX,y:e.clientY}:null;};
 private onUp=(e:PointerEvent)=>{const d=this.down;this.down=null;if(this.pendingCrossing||e.button!==0||!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;if(this.tool==="operate"||this.tool==="navigate"){this.inspectAt(e);return;}const p=this.picker.point(e,true);if(p){if(this.tool==="pipeline")void this.placePipe(this.picker.networkPoint(this.entities,p,true));else if((this.tool==="well"||this.tool==="storage")&&hitBuilding(this.entities,p)){this.setTool("operate");this.inspectAt(e);}else this.place(p);}this.dirty=true;};
 private onMove=(e:PointerEvent)=>{if(e.buttons||this.view.zooming){if(this.marker.visible||this.line){this.marker.visible=false;this.clearLine();this.dirty=true;}return;}if(this.tool==="navigate"||this.tool==="erase"||this.tool==="operate")return;this.dirty=true;const p=this.picker.point(e);if(!p||!inside(p)){this.marker.visible=false;this.clearLine();return;}const q=this.tool==="pipeline"?this.picker.networkPoint(this.entities,p):snap(p);if(this.tool==="pipeline"){this.marker.scale.set(4,1,4);this.marker.position.set(q.x,heightAt(q.x,q.z)+.24,q.z);}else{const s=buildingSpec(this.tool,this.level);this.marker.scale.set(s.width,1,s.depth);this.marker.position.set(q.x,buildingFootprint(q,this.tool,this.level).max+.24,q.z);}this.marker.visible=true;const good=this.tool==="pipeline"?(!this.first||(canPipe(this.entities,this.first,q)&&!pipeBlocked(this.entities,this.first,q)&&!intersections(this.first,q,this.pipes()).overlap)):canPlace(this.entities,this.tool,q,this.level);this.marker.material.color.set(good?"#e4b75b":"#d65b47");this.clearLine();if(this.tool==="pipeline"&&this.first){this.line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(routePoints(this.first,q).map(p=>new THREE.Vector3(p.x,p.y,p.z))),new THREE.LineBasicMaterial({color:good?"#f1cb75":"#d65b47"}));this.scene.add(this.line);}};
 private onLeave=()=>{this.dirty=true;this.marker.visible=false;this.clearLine();};
 private clearLine(){if(this.line){this.scene.remove(this.line);disposeObject(this.line);this.line=null;}}
 setTool(tool:Tool){this.dirty=true;this.tool=tool;if(tool!=="operate"){this.selectedId=null;this.inspected(null,null);}this.first=null;this.clearLine();this.marker.visible=false;this.report(tool==="pipeline"?"Tubería: selecciona el origen.":tool==="erase"?"Haz clic sobre una instalación para eliminarla.":tool==="navigate"?"Arrastra para desplazarte; botón derecho para girar.":tool==="operate"?"Selecciona un pozo, almacén o tubería para gestionarlo.":"Haz clic en el terreno para construir.");}
 setLevel(level:number){this.level=normalizeLevel(level);this.marker.visible=false;this.dirty=true;if(this.tool==="well"||this.tool==="storage"){const s=buildingSpec(this.tool,this.level);this.report("Nivel "+this.level+" · "+s.name+" · "+s.width+" × "+s.depth+" m");}}
 setPipeLevel(level:number){this.pipeLevel=normalizePipeLevel(level);this.first=null;this.clearLine();this.report("Tubería N"+this.pipeLevel+" · "+pipeSpec(this.pipeLevel).capacity+" barriles/día · selecciona el origen.");}
 private refreshFlow(days:number){
  this.readings=simulate(this.entities,days);
  for(const e of this.entities){const mesh=this.meshes.get(e.id),reading=this.readings.get(e.id);if(mesh&&reading&&e.kind!=="pipeline"&&setSignal(mesh,reading.signal))this.dirty=true;}
  const selected=this.entities.find(e=>e.id===this.selectedId);if(selected)this.showSelected(selected);
 }
 private buildings(){return this.entities.filter((e):e is Building=>e.kind!=="pipeline");}
 private pipes(){return this.entities.filter((e):e is Pipe=>e.kind==="pipeline");}
 private showSelected(e:Entity){this.inspected(e,this.readings.get(e.id)??null,e.kind!=="pipeline"&&canUpgradeBuilding(this.entities,e));}
 private inspectAt(event:PointerEvent){
  const picked=this.picker.inspect(event,this.entities);
  this.selectedId=picked?.id??null;if(picked)this.showSelected(picked);else this.inspected(null,null);
 }
 private rebuild(e:Entity){const old=this.meshes.get(e.id);if(old){this.objects.remove(old);disposeObject(old);}this.addMesh(e);this.dirty=true;}
 upgradeSelected(){
  const e=this.entities.find(e=>e.id===this.selectedId);if(!e||e.kind==="pipeline")return;
  const connected=upgradeBuilding(this.entities,e);
  if(!connected){this.report("Mejora bloqueada: falta espacio, terreno adecuado o nivel máximo.");return;}
  this.rebuild(e);for(const p of connected)this.rebuild(p);
  this.refreshFlow(0);this.report("Instalación mejorada al nivel "+e.level+". Conexiones conservadas.");
 }
 drainSelected(){const e=this.entities.find(e=>e.id===this.selectedId);if(e?.kind!=="storage")return;const volume=drainStorage(e)??0;this.refreshFlow(0);this.report(Math.round(volume)+" barriles retirados (prueba de desarrollo).");}
 setSpeed(speed:number){this.speed=[0,1,4].includes(speed)?speed:1;this.report(this.speed?"Simulación ×"+this.speed:"Simulación pausada.");}
 private async placePipe(q:Point){
  if(!inside(q)||this.pendingCrossing)return;
  if(!this.first){this.first=q;this.report("Selecciona el destino de la tubería.");return;}
  const from=this.first,level=this.pipeLevel;
  if(!canPipe(this.entities,from,q)||pipeBlocked(this.entities,from,q)){this.report("Tramo inválido: duplicado, edificio atravesado o fuera del mapa.");return;}
  const plan=intersections(from,q,this.pipes());if(plan.overlap){this.report("No se permite superponer tuberías en el mismo recorrido.");return;}
  this.pendingCrossing=true;
  const prior=this.pipes().map(p=>({...p,junctions:[...(p.junctions??[])],bridges:[...(p.bridges??[])]}));
  try{
   const result=await planPipeline(this.nextId(),from,q,level,prior,plan,()=>this.buildings(),this.crossing,()=>this.disposed);
   if(result.status==="invalid"){this.report(result.message);return;}
   if(result.status==="cancelled")return;
   const {pipe:next,updates}=result;
   if(this.disposed||this.tool!=="pipeline")return;
   this.entities=this.entities.map(e=>updates.get(e.id)??e);for(const p of updates.values())this.rebuild(p);
   this.entities.push(next);this.addMesh(next);this.lastPipeUndo={id:next.id,previous:prior};
   this.first=null;this.clearLine();this.refreshFlow(0);this.dirty=true;
   this.report("Tubería construida · "+(next.junctions?.length??0)+" uniones · "+(next.bridges?.length??0)+" puentes.");
  }finally{this.pendingCrossing=false;}
 }
 toggleSelected(){
  const e=this.entities.find(e=>e.id===this.selectedId);if(!e||e.kind==="pipeline")return;
  toggleBuilding(e);this.refreshFlow(0);this.report(e.running?"Instalación en marcha.":"Instalación parada.");
 }
 changeSelectedPipe(level:number){
  const e=this.entities.find(e=>e.id===this.selectedId);if(!e||e.kind!=="pipeline")return;
  e.level=normalizePipeLevel(level);this.rebuild(e);this.refreshFlow(0);this.dirty=true;this.report("Tubería modificada · N"+e.level+".");
 }
 setGrid(visible:boolean){this.dirty=true;this.terrain.grid.visible=visible;this.canvas.dataset.grid=String(visible);}
 private addMesh(e:Entity){const g=model(e,this.buildings());this.meshes.set(e.id,g);this.objects.add(g);}
 private remove(id:string){const mesh=this.meshes.get(id);if(mesh){this.objects.remove(mesh);disposeObject(mesh);this.meshes.delete(id);}this.entities=this.entities.filter(e=>e.id!==id);if(this.selectedId===id){this.selectedId=null;this.inspected(null,null);}this.refreshFlow(0);}
 private report(message:string){this.changed(this.entities.slice(),message);}
 private place(p:Point){
  if(this.tool==="navigate"||this.tool==="operate")return;
  if(this.tool==="erase"){
   const id=this.picker.firstId();
   if(id){this.remove(String(id));this.report("Instalación eliminada.");}return;
  }
  if(this.tool==="pipeline")return;
  const e=createBuilding(this.entities,this.tool,p,this.level,()=>this.nextId());if(!e){this.report("Terreno demasiado inclinado o espacio ocupado. Busca una zona más llana.");return;}
  this.entities.push(e);this.addMesh(e);this.refreshFlow(0);this.canvas.dataset.lastBuildingLevel=String(this.level);this.report(buildingSpec(this.tool,this.level).name+" construido · Nivel "+this.level+".");
 }
 private nextId(){let id:string;do{id="local-"+(++this.serial);}while(this.meshes.has(id));return id;}
 undo(){if(this.pendingCrossing)return;this.dirty=true;const last=this.entities.at(-1);if(last){const snapshot=this.lastPipeUndo?.id===last.id?this.lastPipeUndo.previous:null;this.remove(last.id);if(snapshot){for(const p of snapshot){const current=this.entities.find(e=>e.id===p.id);if(current?.kind==="pipeline"){current.junctions=p.junctions;current.bridges=p.bridges;this.rebuild(current);}}this.lastPipeUndo=null;this.refreshFlow(0);}this.first=null;this.clearLine();this.report("Última construcción retirada.");}}
 overview(){this.dirty=true;this.view.overview();}
 resetCamera(){this.dirty=true;this.view.reset();}
 dispose(){this.canvas.parentElement?.querySelector('[data-real-map-credit]')?.remove();this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();this.view.dispose();this.canvas.removeEventListener("wheel",this.onWheel,true);this.canvas.removeEventListener("pointerdown",this.onDown);this.canvas.removeEventListener("pointerup",this.onUp);this.canvas.removeEventListener("pointermove",this.onMove);this.canvas.removeEventListener("pointerleave",this.onLeave);this.scene.remove(this.terrain.group,this.terrain.grid);this.terrain.release();disposeObject(this.scene);this.renderer.dispose();}
}
