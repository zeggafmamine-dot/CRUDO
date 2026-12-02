import * as THREE from "three/webgpu";
import {loadRealMap,realMap,SANDBOX_MAPS,type SandboxMapId} from "../../construction/real-map.js";
import {SandboxCamera} from "./camera.ts";
import {createDaylight} from "./daylight.ts";
import {snap,inside,canPlace,canPipe,buildingFootprint,type Point,type Entity,type Tool} from "../../construction/sandbox.ts";
import {intersections,pipeBlocked,type Crossing} from "../../construction/pipes.ts";
import {buildingSpec,normalizeLevel,isCityKind} from "../../construction/buildings.ts";
import {pipeSpec,type Reading} from "../../construction/flow.ts";
import {ModelLibrary,disposeObject,setSignal} from "./models.ts";
import {createTerrain} from "./terrain.ts";
import {heightAt,routePoints} from "../../construction/terrain.ts";
import {IndustrialSimulation} from "../../simulation/industrial.ts";
import {hitBuilding,normalizePipeLevel} from "../../construction/operations.ts";
import {SandboxPicking} from "./picking.ts";
import {ROAD_SPECS,isRoadTool,roadPoint,planRoadPlacement,roadLength,type RoadKind,type Road} from "../../construction/roads.ts";
import {roadNetwork} from "../../construction/road-network.ts";
import {roadModel} from "./models/roads.ts";
import {newYorkLayout} from "../../construction/newyork-layout.ts";
import {UrbanAnimation} from "./urban-animation.ts";
import type {OilField} from "../../construction/oil-geology.ts";
export class IndustrialSandbox {
 private renderer:THREE.WebGPURenderer;
 private scene=new THREE.Scene();
 private readonly daylight=createDaylight(this.scene);
 private view:SandboxCamera;
 private get camera(){return this.view.camera;}
 private picker:SandboxPicking;
 private terrain=createTerrain(()=>{this.dirty=true;this.canvas.dataset.terrainTextures=String(this.terrain.loadedTextures);});
 private objects=new THREE.Group();
 private readonly urban=new UrbanAnimation();
 private marker=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.5,0,-.5),new THREE.Vector3(.5,0,-.5),new THREE.Vector3(.5,0,.5),new THREE.Vector3(-.5,0,.5)]),new THREE.LineBasicMaterial({color:"#e4b75b",depthTest:false}));
 private level=1;private pipeLevel=1;
 private selectedId:string|null=null;
 private simulation:IndustrialSimulation;
 private get entities(){return this.simulation.entities;}
 private get pendingCrossing(){return this.simulation.pendingCrossing;}
 private line:THREE.Line|null=null;
 private meshes=new Map<string,THREE.Group>();
 private readonly modelLibrary=new ModelLibrary();
 private tool:Tool="well";
 private first:Point|null=null;
 private frame=0;private observer:ResizeObserver;private down:{x:number;y:number}|null=null;private disposed=false;
 private dirty=true;
 readonly backend:string;
 private constructor(private canvas:HTMLCanvasElement,renderer:THREE.WebGPURenderer,entities:Entity[],private changed:(entities:Entity[],message:string)=>void,private inspected:(entity:Entity|null,reading:Reading|null,canUpgrade?:boolean)=>void,private crossing:(c:Crossing,allowBridge:boolean)=>Promise<"join"|"bridge"|"cancel">,field?:OilField){
  this.renderer=renderer;this.simulation=new IndustrialSimulation(entities,0,1,field);
  this.backend=(renderer as unknown as {backend:{isWebGPUBackend?:boolean}}).backend.isWebGPUBackend?"WebGPU":"WebGL 2";
  this.view=new SandboxCamera(canvas,()=>{this.dirty=true;});
  this.picker=new SandboxPicking(canvas,this.camera,this.terrain,this.objects);
  canvas.addEventListener("wheel",this.onWheel,{capture:true,passive:false});
  canvas.dataset.atmosphere="clear-horizon";canvas.dataset.elevationSource=realMap.height?"geographic":"procedural";
  canvas.dataset.exteriorMeshes=String(this.terrain.exteriorMeshes);canvas.dataset.exteriorSource=realMap.height&&realMap.surroundings?"geographic":"procedural";canvas.dataset.terrainMaterial="splat-pbr-3";canvas.dataset.terrainTextures=String(this.terrain.loadedTextures);
  this.scene.add(this.terrain.group,this.terrain.grid);
  this.marker.renderOrder=10;this.marker.position.y=.08;this.marker.visible=false;
  this.scene.add(this.objects,this.marker,this.urban.group);for(const e of entities)if(e.kind!=="road")this.addMesh(e);this.rebuildRoadNetwork();
  this.view.initialize();if(realMap.id==="newyork")this.view.cityOverview();
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas.parentElement!);this.resize();
  canvas.addEventListener("pointerdown",this.onDown);canvas.addEventListener("pointerup",this.onUp);canvas.addEventListener("pointermove",this.onMove);canvas.addEventListener("pointerleave",this.onLeave);
  canvas.title=realMap.height?realMap.attribution:SANDBOX_MAPS[realMap.id].title+" · Terreno sintético de respaldo: datos reales no disponibles";
  const credit=document.createElement("div");credit.dataset.realMapCredit="";credit.textContent=(realMap.height?realMap.attribution:canvas.title)+" · Material: "+SANDBOX_MAPS[realMap.id].material+" (Poly Haven CC0) / respaldo procedural · Entorno: "+(realMap.height&&realMap.surroundings?"DEM geográfico":"procedural");
  credit.style.cssText="position:absolute;bottom:5px;left:8px;z-index:2;background:#111b;color:#fff;padding:3px 6px;font:10px system-ui;pointer-events:none;max-width:90%";canvas.parentElement!.append(credit);
  this.syncReadings();this.frame=requestAnimationFrame(this.loop);this.report("Selecciona una herramienta y haz clic en el terreno.");
 }
 static async create(canvas:HTMLCanvasElement,entities:Entity[]|undefined,changed:(entities:Entity[],message:string)=>void,mapId:SandboxMapId="oilcreek",signal?:AbortSignal,inspected:(entity:Entity|null,reading:Reading|null,canUpgrade?:boolean)=>void=()=>{},crossing:(c:Crossing,allowBridge:boolean)=>Promise<"join"|"bridge"|"cancel">=async()=>"cancel",field?:OilField){
  const renderer=new THREE.WebGPURenderer({canvas,antialias:true,alpha:false,forceWebGL:new URLSearchParams(location.search).get("gpu")==="webgl"});
  try{await Promise.all([renderer.init(),loadRealMap(mapId,signal)]);if(signal?.aborted)throw new DOMException("Carga cancelada","AbortError");return new IndustrialSandbox(canvas,renderer,entities??(mapId==="newyork"?newYorkLayout():[]),changed,inspected,crossing,field);}
  catch(e){renderer.dispose();throw e;}
 }
 private resize(){const b=this.canvas.parentElement!.getBoundingClientRect();const w=Math.max(1,b.width),h=Math.max(1,b.height);this.view.resize(w,h);this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));this.renderer.setSize(w,h,false);this.dirty=true;}
 private onWheel=(event:WheelEvent)=>{
  event.preventDefault();event.stopImmediatePropagation();
  this.view.wheel(event.deltaY,event.deltaMode,this.canvas.clientHeight||1);
  this.marker.visible=false;this.clearLine();this.dirty=true;
 };
 get geologicalEntities(){return this.entities;}
 private loop=(now:number)=>{
  if(this.disposed)return;
  if(this.simulation.tick(now,document.hidden)){this.syncReadings();this.canvas.dataset.simDay=this.simulation.day.toFixed(2);this.canvas.dispatchEvent(new Event("geology-update"));}
  const animated=this.urban.tick(now,this.simulation.speed,document.hidden);
  if(this.view.step(now)||this.dirty||animated){
   this.camera.updateMatrixWorld(true);
   this.renderer.render(this.scene,this.camera);this.dirty=false;
   // Read-only diagnostic for browser regression tests and development.
   this.canvas.dataset.cameraDistance=this.view.distance.toFixed(3);
   this.canvas.dataset.cameraPolar=this.view.polarDegrees.toFixed(3);this.canvas.dataset.cameraClearance=this.view.groundClearance.toFixed(3);
  }
  this.frame=requestAnimationFrame(this.loop);
 };
 private onDown=(e:PointerEvent)=>{this.view.cancelZoom();this.down=e.button===0?{x:e.clientX,y:e.clientY}:null;};
 private onUp=(e:PointerEvent)=>{const d=this.down;this.down=null;if(this.pendingCrossing||e.button!==0||!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;if(this.tool==="operate"||this.tool==="navigate"){this.inspectAt(e);return;}const p=this.picker.point(e,true);if(p){if(this.tool==="pipeline")void this.placePipe(this.picker.networkPoint(this.entities,p,true));else if(isRoadTool(this.tool))this.placeRoad(this.tool,roadPoint(this.entities,p,this.first));else if((this.tool==="well"||this.tool==="storage"||isCityKind(this.tool))&&hitBuilding(this.entities,p)){this.setTool("operate");this.inspectAt(e);}else this.place(p);}this.dirty=true;};
 private onMove=(e:PointerEvent)=>{if(e.buttons||this.view.zooming){if(this.marker.visible||this.line){this.marker.visible=false;this.clearLine();this.dirty=true;}return;}if(this.tool==="navigate"||this.tool==="erase"||this.tool==="operate")return;this.dirty=true;const p=this.picker.point(e);if(!p||!inside(p)){this.marker.visible=false;this.clearLine();return;}const q=this.tool==="pipeline"?this.picker.networkPoint(this.entities,p):isRoadTool(this.tool)?roadPoint(this.entities,p,this.first):snap(p);if(isRoadTool(this.tool)){const w=ROAD_SPECS[this.tool].width;this.marker.scale.set(w,1,w);this.marker.position.set(q.x,heightAt(q.x,q.z)+.4,q.z);}else if(this.tool==="pipeline"){this.marker.scale.set(4,1,4);this.marker.position.set(q.x,heightAt(q.x,q.z)+.24,q.z);}else{const s=buildingSpec(this.tool,this.level);this.marker.scale.set(s.width,1,s.depth);this.marker.position.set(q.x,buildingFootprint(q,this.tool,this.level).max+.24,q.z);}this.marker.visible=true;const roadPlan=isRoadTool(this.tool)&&this.first?planRoadPlacement(this.entities,this.tool,this.first,q):null;const good=isRoadTool(this.tool)?(!roadPlan||roadPlan.status==="ready"):this.tool==="pipeline"?(!this.first||(canPipe(this.entities,this.first,q)&&!pipeBlocked(this.entities,this.first,q)&&!intersections(this.first,q,this.pipes()).overlap)):canPlace(this.entities,this.tool,q,this.level);this.marker.material.color.set(good?"#e4b75b":"#d65b47");this.clearLine();if((this.tool==="pipeline"||isRoadTool(this.tool))&&this.first){this.line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(routePoints(roadPlan?.status==="ready"?roadPlan.from:this.first,roadPlan?.status==="ready"?roadPlan.to:q).map(p=>new THREE.Vector3(p.x,p.y,p.z))),new THREE.LineBasicMaterial({color:good?"#f1cb75":"#d65b47"}));this.scene.add(this.line);}};
 private onLeave=()=>{this.dirty=true;this.marker.visible=false;this.clearLine();};
 private clearLine(){if(this.line){this.scene.remove(this.line);disposeObject(this.line);this.line=null;}}
 setTool(tool:Tool){this.dirty=true;this.tool=tool;if(isCityKind(tool))this.level=1;if(tool!=="operate"){this.selectedId=null;this.inspected(null,null);}this.first=null;this.clearLine();this.marker.visible=false;this.report(isRoadTool(tool)?ROAD_SPECS[tool].name+" · "+ROAD_SPECS[tool].width+" m · selecciona el origen.":tool==="pipeline"?"Tubería: selecciona el origen.":tool==="erase"?"Haz clic sobre una instalación para eliminarla.":tool==="navigate"?"Arrastra para desplazarte; botón derecho para girar.":tool==="operate"?"Selecciona un edificio o tubería para gestionarlo.":"Haz clic en el terreno para construir.");}
 setLevel(level:number){this.level=normalizeLevel(level);this.marker.visible=false;this.dirty=true;if(this.tool==="well"||this.tool==="storage"){const s=buildingSpec(this.tool,this.level);this.report("Nivel "+this.level+" · "+s.name+" · "+s.width+" × "+s.depth+" m");}}
 setPipeLevel(level:number){this.pipeLevel=normalizePipeLevel(level);this.first=null;this.clearLine();this.report("Tubería N"+this.pipeLevel+" · "+pipeSpec(this.pipeLevel).capacity+" barriles/día · selecciona el origen.");}
 private syncReadings(){
  for(const e of this.entities){const mesh=this.meshes.get(e.id),reading=this.simulation.reading(e.id);if(mesh&&reading&&e.kind!=="pipeline"&&setSignal(mesh,reading.signal))this.dirty=true;}
  const selected=this.simulation.get(this.selectedId);if(selected)this.showSelected(selected);
 }
 private buildings(){return this.simulation.buildings();}
 private pipes(){return this.simulation.pipes();}
 private showSelected(e:Entity){this.inspected(e,this.simulation.reading(e.id),this.simulation.canUpgrade(e.id));}
 private inspectAt(event:PointerEvent){
  const picked=this.picker.inspect(event,this.entities);
  this.selectedId=picked?.id??null;if(picked)this.showSelected(picked);else this.inspected(null,null);
 }
 private rebuild(e:Entity){const old=this.meshes.get(e.id);if(old){this.objects.remove(old);disposeObject(old);}this.addMesh(e);this.dirty=true;}
 upgradeSelected(){
  const e=this.simulation.get(this.selectedId);if(!e||e.kind==="pipeline"||e.kind==="road")return;
  const result=this.simulation.upgrade(e.id);
  if(!result){this.report("Mejora bloqueada: falta espacio, terreno adecuado o nivel máximo.");return;}
  this.rebuild(result.entity);for(const p of result.connected)this.rebuild(p);
  this.syncReadings();this.report("Instalación mejorada al nivel "+e.level+". Conexiones conservadas.");
 }
 drainSelected(){const e=this.simulation.get(this.selectedId);if(e?.kind!=="storage")return;const volume=this.simulation.drain(e.id)??0;this.syncReadings();this.report(Math.round(volume)+" barriles retirados (prueba de desarrollo).");}
 setSpeed(speed:number){this.simulation.setSpeed(speed);this.report(this.simulation.speed?"Simulación ×"+this.simulation.speed:"Simulación pausada.");}
 private placeRoad(kind:RoadKind,q:Point){
  if(!this.first){if(!inside(q,ROAD_SPECS[kind].width/2))return;this.first=q;this.report("Selecciona el destino de "+ROAD_SPECS[kind].name.toLowerCase()+".");return;}
  const plan=planRoadPlacement(this.entities,kind,this.first,q);
  if(plan.status!=="ready"){this.report(plan.message);if(plan.status==="covered"){this.first=null;this.clearLine();this.marker.visible=false;}return;}
  const road=this.simulation.buildRoad(kind,this.first,q);
  if(!road){this.report("No se pudo construir la vía.");return;}
  this.rebuildRoadNetwork();this.first=null;this.clearLine();this.syncReadings();this.dirty=true;
  this.report(ROAD_SPECS[kind].name+" construida · "+Math.round(roadLength(road))+" m.");
 }
 private async placePipe(q:Point){
  if(!inside(q)||this.pendingCrossing)return;
  if(!this.first){this.first=q;this.report("Selecciona el destino de la tubería.");return;}
  const result=await this.simulation.connect(this.first,q,this.pipeLevel,this.crossing,()=>this.disposed||this.tool!=="pipeline");
  if(this.disposed)return;
  if(result.status==="invalid"){this.report(result.message);return;}
  if(result.status==="cancelled")return;
  const next=result.pipe;for(const p of result.updated)this.rebuild(p);
  this.addMesh(next);this.first=null;this.clearLine();this.syncReadings();this.dirty=true;
  this.report("Tubería construida · "+(next.junctions?.length??0)+" uniones · "+(next.bridges?.length??0)+" puentes.");
 }
 toggleSelected(){
  if(!this.selectedId)return;const running=this.simulation.toggle(this.selectedId);if(running===null)return;
  this.syncReadings();this.report(running?"Instalación en marcha.":"Instalación parada.");
 }
 changeSelectedPipe(level:number){
  if(!this.selectedId)return;const e=this.simulation.setPipeLevel(this.selectedId,level);if(!e)return;
  this.rebuild(e);this.syncReadings();this.dirty=true;this.report("Tubería modificada · N"+e.level+".");
 }
 setGrid(visible:boolean){this.dirty=true;this.terrain.grid.visible=visible;this.canvas.dataset.grid=String(visible);}
 private rebuildRoadNetwork(){
  const roads=this.entities.filter((e):e is Road=>e.kind==="road"),plan=roadNetwork(roads);
  for(const road of roads){const old=this.meshes.get(road.id);if(old){this.objects.remove(old);disposeObject(old);}
   const group=new THREE.Group();group.userData.id=road.id;roadModel(group,road,plan.layouts.get(road.id));this.meshes.set(road.id,group);this.objects.add(group);}
  this.canvas.dataset.roadJunctions=String(plan.junctions.length);this.dirty=true;
 }
 private addMesh(e:Entity){const g=this.modelLibrary.model(e,e.kind==="pipeline"?this.buildings():[]);this.meshes.set(e.id,g);this.objects.add(g);}
 private removeMesh(id:string){const mesh=this.meshes.get(id);if(mesh){this.objects.remove(mesh);disposeObject(mesh);this.meshes.delete(id);}if(this.selectedId===id){this.selectedId=null;this.inspected(null,null);}this.dirty=true;}
 private remove(id:string){const removed=this.simulation.remove(id);if(removed){this.removeMesh(id);if(removed.kind==="road")this.rebuildRoadNetwork();this.syncReadings();}}
 setUrbanAnimation(enabled:boolean){this.urban.setEnabled(enabled);this.dirty=true;this.canvas.dataset.urbanAnimation=String(enabled);}
 private report(message:string){this.canvas.dispatchEvent(new Event("geology-update"));const entities=this.entities;if(this.urban.update(entities)){const c=this.urban.counts;
  this.canvas.dataset.population=String(c.population);this.canvas.dataset.pedestrians=String(c.pedestrians);this.canvas.dataset.cars=String(c.cars);this.canvas.dataset.chimneys=String(c.chimneys);const label=this.canvas.parentElement?.querySelector<HTMLElement>("#sandboxActivity")??document.getElementById("sandboxActivity");if(label)label.textContent="Población estimada: "+c.population.toLocaleString("es-ES")+" · Peatones: "+c.pedestrians+" · Coches: "+c.cars;this.dirty=true;
 }this.changed(entities,message);}
 private place(p:Point){
  if(this.tool==="navigate"||this.tool==="operate")return;
  if(this.tool==="erase"){
   const id=this.picker.firstId();
   if(id){this.remove(String(id));this.report("Instalación eliminada.");}return;
  }
  if(this.tool==="pipeline"||isRoadTool(this.tool))return;
  const e=this.simulation.build(this.tool,p,this.level);if(!e){this.report("Terreno demasiado inclinado o espacio ocupado. Busca una zona más llana.");return;}
  this.addMesh(e);this.syncReadings();this.canvas.dataset.lastBuildingLevel=String(this.level);this.report(buildingSpec(this.tool,this.level).name+" construido"+(isCityKind(this.tool)?" · Modelo inicial":" · Nivel "+this.level)+".");
 }
 undo(){if(this.pendingCrossing)return;const result=this.simulation.undoLast();if(result){this.removeMesh(result.removed.id);if(result.removed.kind==="road")this.rebuildRoadNetwork();for(const p of result.updated)this.rebuild(p);this.syncReadings();this.first=null;this.clearLine();this.report("Última construcción retirada.");}}
 overview(){this.dirty=true;this.view.overview();}
 resetCamera(){this.dirty=true;this.view.reset();}
 dispose(){this.canvas.parentElement?.querySelector('[data-real-map-credit]')?.remove();this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();this.view.dispose();this.canvas.removeEventListener("wheel",this.onWheel,true);this.canvas.removeEventListener("pointerdown",this.onDown);this.canvas.removeEventListener("pointerup",this.onUp);this.canvas.removeEventListener("pointermove",this.onMove);this.canvas.removeEventListener("pointerleave",this.onLeave);this.scene.remove(this.terrain.group,this.terrain.grid);this.terrain.release();this.daylight.dispose();this.urban.dispose();disposeObject(this.scene);this.modelLibrary.dispose();this.meshes.clear();this.renderer.dispose();}
}
