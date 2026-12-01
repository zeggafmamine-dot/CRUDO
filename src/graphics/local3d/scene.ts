import * as THREE from "three/webgpu";
import {loadRealMap,realMap,SANDBOX_MAPS,type SandboxMapId} from "../../construction/real-map.js";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {GRID,HALF,snap,inside,canPlace,canPipe,endpoint,counts,buildingFootprint,type Point,type Building,type Pipe,type Entity,type Tool} from "../../construction/sandbox.ts";
import {addJunction,bridgeFor,bridgeWidth,equalPoint,intersections,pipeBlocked,pipeBounds,snapToNetwork,upgradeAllowed,type Crossing} from "../../construction/pipes.ts";
import {buildingSpec,normalizeLevel} from "../../construction/buildings.ts";
import {DAYS_PER_SECOND,pipeSpec,simulate,type Reading} from "../../construction/flow.ts";
import {model,disposeObject,setSignal} from "./models.ts";
import {createTerrain} from "./terrain.ts";
import {heightAt,routePoints} from "../../construction/terrain.ts";
import {MIN_DISTANCE,MAX_DISTANCE,wheelGoal,zoomStep} from "./zoom.ts";
export class IndustrialSandbox {
 private renderer:THREE.WebGPURenderer;
 private scene=new THREE.Scene();
 private camera=new THREE.PerspectiveCamera(48,1,.3,9000);
 private controls:OrbitControls;
 private ray=new THREE.Raycaster();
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
 private zoomGoal:number|null=null;private lastFrame=0;
 private offset=new THREE.Vector3();
 readonly backend:string;
 private constructor(private canvas:HTMLCanvasElement,renderer:THREE.WebGPURenderer,entities:Entity[],private changed:(entities:Entity[],message:string)=>void,private inspected:(entity:Entity|null,reading:Reading|null,canUpgrade?:boolean)=>void,private crossing:(c:Crossing,allowBridge:boolean)=>Promise<"join"|"bridge"|"cancel">){
  this.renderer=renderer;this.entities=entities.slice();this.serial=entities.length;
  this.backend=(renderer as unknown as {backend:{isWebGPUBackend?:boolean}}).backend.isWebGPUBackend?"WebGPU":"WebGL 2";
  this.scene.background=new THREE.Color("#93a9b5");this.scene.fog=new THREE.Fog("#93a9b5",3250,7500);
  this.camera.position.set(150,160,180);
  this.controls=new OrbitControls(this.camera,canvas);this.controls.target.set(0,0,0);this.controls.enableDamping=true;this.controls.dampingFactor=.15;
  this.controls.minDistance=MIN_DISTANCE;this.controls.maxDistance=MAX_DISTANCE;this.controls.zoomSpeed=.45;this.controls.maxPolarAngle=Math.PI*.48;
  if(realMap.id==="santapaula")this.camera.position.set(350,Math.max(500,heightAt(350,420)+180),420);
  this.controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
  this.controls.addEventListener("change",this.onCameraChange);
  canvas.addEventListener("wheel",this.onWheel,{capture:true,passive:false});
  this.scene.add(this.terrain.group,this.terrain.grid);
  this.scene.add(new THREE.HemisphereLight("#e3edff","#727056",1.3));
  const sun=new THREE.DirectionalLight("#fff1d2",2.3);sun.position.set(-180,130,100);this.scene.add(sun);
  this.marker.renderOrder=10;this.marker.position.y=.08;this.marker.visible=false;
  this.scene.add(this.objects,this.marker);for(const e of entities)this.addMesh(e);
  this.controls.update();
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
 private resize(){const b=this.canvas.parentElement!.getBoundingClientRect();const w=Math.max(1,b.width),h=Math.max(1,b.height);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));this.renderer.setSize(w,h,false);this.dirty=true;}
 private onCameraChange=()=>{this.dirty=true;};
 private onWheel=(event:WheelEvent)=>{
  event.preventDefault();event.stopImmediatePropagation();
  this.zoomGoal=wheelGoal(this.zoomGoal??this.camera.position.distanceTo(this.controls.target),event.deltaY,event.deltaMode,this.canvas.clientHeight||1);
  this.marker.visible=false;this.clearLine();this.dirty=true;
 };
 private loop=(now:number)=>{
  if(this.disposed)return;
  const dt=this.lastFrame?now-this.lastFrame:16.67;this.lastFrame=now;
  if(!this.lastFlow)this.lastFlow=now;
  if(now-this.lastFlow>=500){const seconds=Math.min(1,(now-this.lastFlow)/1000);this.lastFlow=now;if(!document.hidden&&!this.pendingCrossing){const days=seconds*DAYS_PER_SECOND*this.speed;this.day+=days;this.refreshFlow(days);this.canvas.dataset.simDay=this.day.toFixed(2);}}
  const moved=this.controls.update();
  const target=this.controls.target,x=Math.max(-HALF,Math.min(HALF,target.x)),z=Math.max(-HALF,Math.min(HALF,target.z));
  const clamped=x!==target.x||z!==target.z;
  this.camera.position.x+=x-target.x;this.camera.position.z+=z-target.z;target.x=x;target.z=z;
  if(this.zoomGoal!==null){
   this.offset.copy(this.camera.position).sub(target);
   const distance=this.offset.length();
   if(distance>0){
    const next=zoomStep(distance,this.zoomGoal,dt);
    this.camera.position.copy(target).addScaledVector(this.offset,next/distance);
    this.dirty=true;
    if(next===this.zoomGoal)this.zoomGoal=null;
   }else this.zoomGoal=null;
  }
  if(moved||clamped||this.dirty){
   this.camera.updateMatrixWorld(true);
   this.renderer.render(this.scene,this.camera);this.dirty=false;
   // Read-only diagnostic for browser regression tests and development.
   this.canvas.dataset.cameraDistance=this.camera.position.distanceTo(target).toFixed(3);
  }
  this.frame=requestAnimationFrame(this.loop);
 };
 private point(event:PointerEvent,exact=false):Point|null{
  const b=this.canvas.getBoundingClientRect();this.ray.setFromCamera(new THREE.Vector2((event.clientX-b.left)/b.width*2-1,-(event.clientY-b.top)/b.height*2+1),this.camera);
  const hit=this.ray.intersectObjects(this.terrain.tiles,false)[0];if(!hit)return null;let v=hit.point;
  if(exact){const mesh=this.terrain.refine(v.x,v.z);if(mesh){mesh.updateMatrixWorld(true);const precise=this.ray.intersectObject(mesh,false)[0];if(precise)v=precise.point;if(!this.terrain.tiles.includes(mesh))mesh.geometry.dispose();}}
  return {x:v.x,z:v.z};
 }
 private onDown=(e:PointerEvent)=>{this.zoomGoal=null;this.down=e.button===0?{x:e.clientX,y:e.clientY}:null;};
 private onUp=(e:PointerEvent)=>{const d=this.down;this.down=null;if(this.pendingCrossing||e.button!==0||!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;if(this.tool==="operate"||this.tool==="navigate"){this.inspectAt(e);return;}const p=this.point(e,true);if(p){if(this.tool==="pipeline")void this.placePipe(this.networkPoint(p,true));else if((this.tool==="well"||this.tool==="storage")&&this.hitBuilding(p)){this.setTool("operate");this.inspectAt(e);}else this.place(p);}this.dirty=true;};
 private onMove=(e:PointerEvent)=>{if(e.buttons||this.zoomGoal!==null){if(this.marker.visible||this.line){this.marker.visible=false;this.clearLine();this.dirty=true;}return;}if(this.tool==="navigate"||this.tool==="erase"||this.tool==="operate")return;this.dirty=true;const p=this.point(e);if(!p||!inside(p)){this.marker.visible=false;this.clearLine();return;}const q=this.tool==="pipeline"?this.networkPoint(p):snap(p);if(this.tool==="pipeline"){this.marker.scale.set(4,1,4);this.marker.position.set(q.x,heightAt(q.x,q.z)+.24,q.z);}else{const s=buildingSpec(this.tool,this.level);this.marker.scale.set(s.width,1,s.depth);this.marker.position.set(q.x,buildingFootprint(q,this.tool,this.level).max+.24,q.z);}this.marker.visible=true;const good=this.tool==="pipeline"?(!this.first||(canPipe(this.entities,this.first,q)&&!pipeBlocked(this.entities,this.first,q)&&!intersections(this.first,q,this.pipes()).overlap)):canPlace(this.entities,this.tool,q,this.level);this.marker.material.color.set(good?"#e4b75b":"#d65b47");this.clearLine();if(this.tool==="pipeline"&&this.first){this.line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(routePoints(this.first,q).map(p=>new THREE.Vector3(p.x,p.y,p.z))),new THREE.LineBasicMaterial({color:good?"#f1cb75":"#d65b47"}));this.scene.add(this.line);}};
 private onLeave=()=>{this.dirty=true;this.marker.visible=false;this.clearLine();};
 private clearLine(){if(this.line){this.scene.remove(this.line);disposeObject(this.line);this.line=null;}}
 setTool(tool:Tool){this.dirty=true;this.tool=tool;if(tool!=="operate"){this.selectedId=null;this.inspected(null,null);}this.first=null;this.clearLine();this.marker.visible=false;this.report(tool==="pipeline"?"Tubería: selecciona el origen.":tool==="erase"?"Haz clic sobre una instalación para eliminarla.":tool==="navigate"?"Arrastra para desplazarte; botón derecho para girar.":tool==="operate"?"Selecciona un pozo, almacén o tubería para gestionarlo.":"Haz clic en el terreno para construir.");}
 setLevel(level:number){this.level=normalizeLevel(level);this.marker.visible=false;this.dirty=true;if(this.tool==="well"||this.tool==="storage"){const s=buildingSpec(this.tool,this.level);this.report("Nivel "+this.level+" · "+s.name+" · "+s.width+" × "+s.depth+" m");}}
 setPipeLevel(level:number){this.pipeLevel=Math.max(1,Math.min(5,Math.trunc(level)||1));this.first=null;this.clearLine();this.report("Tubería N"+this.pipeLevel+" · "+pipeSpec(this.pipeLevel).capacity+" barriles/día · selecciona el origen.");}
 private refreshFlow(days:number){
  this.readings=simulate(this.entities,days);
  for(const e of this.entities){const mesh=this.meshes.get(e.id),reading=this.readings.get(e.id);if(mesh&&reading&&e.kind!=="pipeline"&&setSignal(mesh,reading.signal))this.dirty=true;}
  const selected=this.entities.find(e=>e.id===this.selectedId);if(selected)this.showSelected(selected);
 }
 private buildings(){return this.entities.filter((e):e is Building=>e.kind!=="pipeline");}
 private pipes(){return this.entities.filter((e):e is Pipe=>e.kind==="pipeline");}
 private hitBuilding(p:Point){
  return this.buildings().find(e=>{const s=buildingSpec(e.kind,e.level);return Math.abs(p.x-e.at.x)<=s.width/2+.5&&Math.abs(p.z-e.at.z)<=s.depth/2+.5;});
 }
 private networkPoint(p:Point,precise=false){
  const b=this.hitBuilding(p);if(b)return {...b.at};
  const hits=precise?this.ray.intersectObjects(this.objects.children,true):[];
  for(const hit of hits){let o:THREE.Object3D|undefined=hit.object;while(o&&!o.userData.id)o=o.parent??undefined;
   const e=this.entities.find(e=>e.id===o?.userData.id);if(e&&e.kind!=="pipeline")return {...e.at};
   if(e?.kind==="pipeline"){const q=snapToNetwork([e],{x:hit.point.x,z:hit.point.z},3);if(q)return q;}
  }
  return snapToNetwork(this.entities,p)??snap(p);
 }
 private canUpgrade(e:Building){const next=normalizeLevel(e.level)+1;return next<=10&&canPlace(this.entities.filter(x=>x.id!==e.id),e.kind,e.at,next)&&upgradeAllowed(this.entities,e,next);}
 private showSelected(e:Entity){this.inspected(e,this.readings.get(e.id)??null,e.kind!=="pipeline"&&this.canUpgrade(e));}
 private inspectAt(event:PointerEvent){
  const p=this.point(event),ground=p?this.hitBuilding(p):undefined;
  const b=this.canvas.getBoundingClientRect();this.ray.setFromCamera(new THREE.Vector2((event.clientX-b.left)/b.width*2-1,-(event.clientY-b.top)/b.height*2+1),this.camera);
  const hits=this.ray.intersectObjects(this.objects.children,true);
  let picked:Entity|undefined=ground,pipe:Entity|undefined;
  if(!picked)for(const hit of hits){let o:THREE.Object3D|undefined=hit.object;while(o&&!o.userData.id)o=o.parent??undefined;const e=this.entities.find(e=>e.id===o?.userData.id);if(!e)continue;if(e.kind!=="pipeline"){picked=e;break;}pipe??=e;}
  picked??=pipe;this.selectedId=picked?.id??null;if(picked)this.showSelected(picked);else this.inspected(null,null);
 }
 private rebuild(e:Entity){const old=this.meshes.get(e.id);if(old){this.objects.remove(old);disposeObject(old);}this.addMesh(e);this.dirty=true;}
 upgradeSelected(){
  const e=this.entities.find(e=>e.id===this.selectedId);if(!e||e.kind==="pipeline")return;
  if(!this.canUpgrade(e)){this.report("Mejora bloqueada: falta espacio, terreno adecuado o nivel máximo.");return;}
  e.level=normalizeLevel(e.level)+1;this.rebuild(e);for(const p of this.pipes())if(equalPoint(p.from,e.at)||equalPoint(p.to,e.at))this.rebuild(p);
  this.refreshFlow(0);this.report("Instalación mejorada al nivel "+e.level+". Conexiones conservadas.");
 }
 drainSelected(){const e=this.entities.find(e=>e.id===this.selectedId);if(e?.kind!=="storage")return;const volume=e.stock??0;e.stock=0;this.refreshFlow(0);this.report(Math.round(volume)+" barriles retirados (prueba de desarrollo).");}
 setSpeed(speed:number){this.speed=[0,1,4].includes(speed)?speed:1;this.report(this.speed?"Simulación ×"+this.speed:"Simulación pausada.");}
 private async placePipe(q:Point){
  if(!inside(q)||this.pendingCrossing)return;
  if(!this.first){this.first=q;this.report("Selecciona el destino de la tubería.");return;}
  const from=this.first,level=this.pipeLevel;
  if(!canPipe(this.entities,from,q)||pipeBlocked(this.entities,from,q)){this.report("Tramo inválido: duplicado, edificio atravesado o fuera del mapa.");return;}
  const plan=intersections(from,q,this.pipes());if(plan.overlap){this.report("No se permite superponer tuberías en el mismo recorrido.");return;}
  this.pendingCrossing=true;
  const prior=this.pipes().map(p=>({...p,junctions:[...(p.junctions??[])],bridges:[...(p.bridges??[])]}));
  const updates=new Map<string,Pipe>();let next:Pipe={id:this.nextId(),kind:"pipeline",from,to:q,level,junctions:[],bridges:[]};
  const length=Math.hypot(q.x-from.x,q.z-from.z);
  try{
   for(const c of plan.hits){
    const old=updates.get(c.pipeId)??prior.find(p=>p.id===c.pipeId)!;
    const atEnd=c.t<1e-6||c.t>1-1e-6;
    if(atEnd&&c.raised){this.report("No puedes conectar en una sección elevada. Elige un tramo a ras de suelo.");return;}
    const width=bridgeWidth(from,q,old),bounds=pipeBounds(next,this.buildings());
    const allowBridge=!atEnd&&Math.min(c.t-bounds.start,bounds.end-c.t)*length>width+.1;
    const decision=atEnd?"join":await this.crossing(c,allowBridge);
    if(this.disposed||decision==="cancel")return;
    if(decision==="join"){
     if(c.raised){this.report("No se puede unir a un tramo elevado; elige un puente.");return;}
     if(next.bridges?.some(b=>Math.hypot(b.at.x-c.at.x,b.at.z-c.at.z)<=b.halfWidth)){this.report("Cruces demasiado próximos para combinar puente y unión.");return;}
     next=addJunction(next,c.at);updates.set(old.id,addJunction(old,c.at));
    }else{
     if(!allowBridge){this.report("No hay espacio para elevar la tubería. Alarga el tramo.");return;}
     const bridge=bridgeFor(old,c.at,width);
     if((next.junctions??[]).some(p=>Math.hypot(p.x-c.at.x,p.z-c.at.z)<=bridge.halfWidth)){this.report("Cruces demasiado próximos para combinar puente y unión.");return;}
     next.bridges!.push(bridge);
    }
   }
   if(this.disposed||this.tool!=="pipeline")return;
   this.entities=this.entities.map(e=>updates.get(e.id)??e);for(const p of updates.values())this.rebuild(p);
   this.entities.push(next);this.addMesh(next);this.lastPipeUndo={id:next.id,previous:prior};
   this.first=null;this.clearLine();this.refreshFlow(0);this.dirty=true;
   this.report("Tubería construida · "+(next.junctions?.length??0)+" uniones · "+(next.bridges?.length??0)+" puentes.");
  }finally{this.pendingCrossing=false;}
 }
 toggleSelected(){
  const e=this.entities.find(e=>e.id===this.selectedId);if(!e||e.kind==="pipeline")return;
  e.running=e.running===false;this.refreshFlow(0);this.report(e.running?"Instalación en marcha.":"Instalación parada.");
 }
 changeSelectedPipe(level:number){
  const e=this.entities.find(e=>e.id===this.selectedId);if(!e||e.kind!=="pipeline")return;
  e.level=Math.max(1,Math.min(5,Math.trunc(level)||1));const old=this.meshes.get(e.id);if(old){this.objects.remove(old);disposeObject(old);}this.addMesh(e);this.refreshFlow(0);this.dirty=true;this.report("Tubería modificada · N"+e.level+".");
 }
 setGrid(visible:boolean){this.dirty=true;this.terrain.grid.visible=visible;this.canvas.dataset.grid=String(visible);}
 private addMesh(e:Entity){const g=model(e,this.buildings());this.meshes.set(e.id,g);this.objects.add(g);}
 private remove(id:string){const mesh=this.meshes.get(id);if(mesh){this.objects.remove(mesh);disposeObject(mesh);this.meshes.delete(id);}this.entities=this.entities.filter(e=>e.id!==id);if(this.selectedId===id){this.selectedId=null;this.inspected(null,null);}this.refreshFlow(0);}
 private report(message:string){this.changed(this.entities.slice(),message);}
 private place(p:Point){
  if(this.tool==="navigate"||this.tool==="operate")return;
  if(this.tool==="erase"){
   const hit=this.ray.intersectObjects(this.objects.children,true)[0];let o:THREE.Object3D|undefined=hit?.object;
   while(o&&!o.userData.id)o=o.parent??undefined;
   if(o?.userData.id){this.remove(String(o.userData.id));this.report("Instalación eliminada.");}return;
  }
  if(this.tool==="pipeline")return;
  const q=snap(p);if(!canPlace(this.entities,this.tool,q,this.level)){this.report("Terreno demasiado inclinado o espacio ocupado. Busca una zona más llana.");return;}
  const e:Entity={id:this.nextId(),kind:this.tool,at:q,level:this.level,running:true,stock:0};this.entities.push(e);this.addMesh(e);this.refreshFlow(0);this.canvas.dataset.lastBuildingLevel=String(this.level);this.report(buildingSpec(this.tool,this.level).name+" construido · Nivel "+this.level+".");
 }
 private nextId(){let id:string;do{id="local-"+(++this.serial);}while(this.meshes.has(id));return id;}
 undo(){if(this.pendingCrossing)return;this.dirty=true;const last=this.entities.at(-1);if(last){const snapshot=this.lastPipeUndo?.id===last.id?this.lastPipeUndo.previous:null;this.remove(last.id);if(snapshot){for(const p of snapshot){const current=this.entities.find(e=>e.id===p.id);if(current?.kind==="pipeline"){current.junctions=p.junctions;current.bridges=p.bridges;this.rebuild(current);}}this.lastPipeUndo=null;this.refreshFlow(0);}this.first=null;this.clearLine();this.report("Última construcción retirada.");}}
 overview(){this.zoomGoal=null;this.dirty=true;this.camera.position.set(2175,2850,2400);this.controls.target.set(0,0,0);this.controls.update();}
 resetCamera(){this.zoomGoal=null;this.dirty=true;if(realMap.id==="santapaula")this.camera.position.set(350,Math.max(500,heightAt(350,420)+180),420);else this.camera.position.set(150,160,180);this.controls.target.set(0,0,0);this.controls.update();}
 dispose(){this.canvas.parentElement?.querySelector('[data-real-map-credit]')?.remove();this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();this.controls.removeEventListener("change",this.onCameraChange);this.controls.dispose();this.canvas.removeEventListener("wheel",this.onWheel,true);this.canvas.removeEventListener("pointerdown",this.onDown);this.canvas.removeEventListener("pointerup",this.onUp);this.canvas.removeEventListener("pointermove",this.onMove);this.canvas.removeEventListener("pointerleave",this.onLeave);this.scene.remove(this.terrain.group,this.terrain.grid);this.terrain.release();disposeObject(this.scene);this.renderer.dispose();}
}
