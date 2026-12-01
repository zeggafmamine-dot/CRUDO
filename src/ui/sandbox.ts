import {el} from "./dom.ts";
import {BUILDINGS,buildingSpec,type BuildingKind} from "../construction/buildings.ts";
import {PIPE_LEVELS,pipeSpec,wellRate,storageCapacity,type Reading} from "../construction/flow.ts";
import {counts,type Entity,type Tool} from "../construction/sandbox.ts";
import {SANDBOX_MAPS,type SandboxMapId} from "../construction/real-map.js";
import type {IndustrialSandbox} from "../graphics/local3d/scene.ts";
export function mountSandbox(onExit:()=>void){
 const screen=el("sandboxScreen"),canvasHost=el("sandboxCanvasHost"),status=el("sandboxStatus");
 let scene:IndustrialSandbox|null=null,generation=0,controller:AbortController|null=null;
 const entities:Record<SandboxMapId,Entity[]>={oilcreek:[],permian:[],santapaula:[]};
 const grid=el<HTMLButtonElement>("sandboxGrid");let gridVisible=false;
 grid.onclick=()=>{gridVisible=!gridVisible;grid.setAttribute("aria-pressed",String(gridVisible));scene?.setGrid(gridVisible);};
 const buttons=Array.from(screen.querySelectorAll<HTMLButtonElement>("[data-build-tool]"));
 const levelSelect=el<HTMLSelectElement>("sandboxLevel"),levelPanel=el("sandboxLevelPanel"),levelInfo=el("sandboxLevelInfo");
 const pipePanel=el("sandboxPipePanel"),pipeSelect=el<HTMLSelectElement>("sandboxPipeLevel"),pipeInfo=el("sandboxPipeInfo");
 const inspector=el("sandboxInspector"),inspectTitle=el("sandboxInspectTitle"),inspectState=el("sandboxInspectState"),inspectStats=el("sandboxInspectStats"),toggle=el<HTMLButtonElement>("sandboxToggleRunning"),changePipe=el<HTMLSelectElement>("sandboxChangePipe");
 const format=(n:number)=>Math.round(n).toLocaleString("es-ES");
 const options=()=>PIPE_LEVELS.map((p,i)=>new Option("N"+(i+1)+" · "+p.name,String(i+1)));
 pipeSelect.replaceChildren(...options());changePipe.replaceChildren(...options());
 let activeTool:Tool="well";const levels:Record<BuildingKind,number>={well:1,storage:1};
 function describe(kind:BuildingKind){const s=buildingSpec(kind,levels[kind]);levelInfo.textContent=s.width+" × "+s.depth+" m · "+s.description+" · "+format(kind==="well"?wellRate(levels[kind]):storageCapacity(levels[kind]))+(kind==="well"?" bbl/día":" bbl");}
 function select(tool:Tool){
  activeTool=tool;for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.buildTool===tool));scene?.setTool(tool);
  levelPanel.hidden=tool!=="well"&&tool!=="storage";pipePanel.hidden=tool!=="pipeline";
  if(tool==="pipeline"){pipeInfo.textContent=format(pipeSpec(Number(pipeSelect.value)).capacity)+" bbl/día";scene?.setPipeLevel(Number(pipeSelect.value));}
  if(tool==="well"||tool==="storage"){
   levelSelect.replaceChildren(...BUILDINGS[tool].map((s,i)=>new Option("N"+(i+1)+" · "+s.name,String(i+1))));
   levelSelect.value=String(levels[tool]);describe(tool);scene?.setLevel(levels[tool]);
  }
 }
 levelSelect.onchange=()=>{if(activeTool==="well"||activeTool==="storage"){levels[activeTool]=Number(levelSelect.value);describe(activeTool);scene?.setLevel(levels[activeTool]);}};
 pipeSelect.onchange=()=>{pipeInfo.textContent=format(pipeSpec(Number(pipeSelect.value)).capacity)+" bbl/día";scene?.setPipeLevel(Number(pipeSelect.value));};
 toggle.onclick=()=>scene?.toggleSelected();changePipe.onchange=()=>scene?.changeSelectedPipe(Number(changePipe.value));
 function inspect(entity:Entity|null,r:Reading|null){
  inspector.hidden=!entity||!r;if(!entity||!r)return;
  inspectTitle.textContent=entity.kind==="pipeline"?"Tubería N"+(entity.level??1):buildingSpec(entity.kind,entity.level).name+" · N"+(entity.level??1);
  inspectState.dataset.signal=r.signal;
  inspectState.textContent=entity.kind==="pipeline"?(r.rate===0?"Sin flujo":r.signal==="yellow"?"Caudal máximo":"Transportando"):r.signal==="red"?"Parado":r.signal==="yellow"?(entity.kind==="well"?"Producción limitada":"Lleno · sigue llegando crudo"):"En marcha";
  inspectStats.textContent=entity.kind==="well"?"Salida: "+format(r.rate)+" / "+format(r.limit)+" bbl/día · bloqueado: "+format(r.blocked):entity.kind==="storage"?"Contenido: "+format(r.stock)+" / "+format(r.limit)+" bbl · entrada: "+format(r.rate)+" bbl/día · exceso: "+format(r.blocked)+" bbl/día":"Caudal: "+format(r.rate)+" / "+format(r.limit)+" bbl/día";
  toggle.hidden=entity.kind==="pipeline";toggle.textContent=r.running?"Parar":"Poner en marcha";
  changePipe.hidden=entity.kind!=="pipeline";if(entity.kind==="pipeline")changePipe.value=String(entity.level??1);
 }
 for(const b of buttons)b.onclick=()=>select(b.dataset.buildTool as Tool);
 function exit(){generation++;controller?.abort();controller=null;inspector.hidden=true;scene?.dispose();scene=null;canvasHost.replaceChildren();screen.hidden=true;onExit();}
 el("sandboxExit").onclick=exit;
 el("sandboxUndo").onclick=()=>scene?.undo();
 el("sandboxResetCamera").onclick=()=>scene?.resetCamera();
 el("sandboxOverview").onclick=()=>scene?.overview();
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!screen.hidden){e.preventDefault();e.stopImmediatePropagation();exit();}},true);
 return async function enter(mapId:SandboxMapId){
  controller?.abort();const abort=new AbortController();controller=abort;
  const id=++generation;screen.hidden=false;status.textContent="Preparando relieve y motor gráfico…";el("sandboxBackend").textContent="";el("sandboxMapTitle").textContent=SANDBOX_MAPS[mapId].title+" · 3.072 × 3.072 m";
  const previous=counts(entities[mapId]);el("sandboxCounts").textContent=previous.well+" pozos · "+previous.storage+" depósitos · "+previous.pipeline+" tuberías";el("sandboxExit").focus();
  for(const b of buttons)b.disabled=true;levelSelect.disabled=true;
  const canvas=document.createElement("canvas");canvas.id="sandboxCanvas";canvas.dataset.map=mapId;canvas.setAttribute("aria-label","Terreno industrial 3D");canvasHost.replaceChildren(canvas);
  try{
   const {IndustrialSandbox}=await import("../graphics/local3d/scene.ts");
   const instance=await IndustrialSandbox.create(canvas,entities[mapId],(next,message)=>{if(id!==generation)return;entities[mapId]=next;const n=counts(next);el("sandboxCounts").textContent=n.well+" pozos · "+n.storage+" depósitos · "+n.pipeline+" tuberías";status.textContent=message;},mapId,abort.signal,(entity,reading)=>{if(id===generation)inspect(entity,reading);});
   if(id!==generation){instance.dispose();return;}
   scene=instance;instance.setGrid(gridVisible);el("sandboxBackend").textContent=instance.backend;
   for(const b of buttons)b.disabled=false;levelSelect.disabled=false;select("well");
  }catch(e){if(id===generation)status.textContent="No se pudo iniciar la escena 3D: "+String(e);}
 };
}
