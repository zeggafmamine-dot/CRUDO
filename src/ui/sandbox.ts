import {el} from "./dom.ts";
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
 function select(tool:Tool){for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.buildTool===tool));scene?.setTool(tool);}
 for(const b of buttons)b.onclick=()=>select(b.dataset.buildTool as Tool);
 function exit(){generation++;controller?.abort();controller=null;scene?.dispose();scene=null;canvasHost.replaceChildren();screen.hidden=true;onExit();}
 el("sandboxExit").onclick=exit;
 el("sandboxUndo").onclick=()=>scene?.undo();
 el("sandboxResetCamera").onclick=()=>scene?.resetCamera();
 el("sandboxOverview").onclick=()=>scene?.overview();
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!screen.hidden){e.preventDefault();e.stopImmediatePropagation();exit();}},true);
 return async function enter(mapId:SandboxMapId){
  controller?.abort();const abort=new AbortController();controller=abort;
  const id=++generation;screen.hidden=false;status.textContent="Preparando relieve y motor gráfico…";el("sandboxBackend").textContent="";el("sandboxMapTitle").textContent=SANDBOX_MAPS[mapId].title+" · 3.072 × 3.072 m";
  const previous=counts(entities[mapId]);el("sandboxCounts").textContent=previous.well+" pozos · "+previous.storage+" depósitos · "+previous.pipeline+" tuberías";el("sandboxExit").focus();
  for(const b of buttons)b.disabled=true;
  const canvas=document.createElement("canvas");canvas.id="sandboxCanvas";canvas.dataset.map=mapId;canvas.setAttribute("aria-label","Terreno industrial 3D");canvasHost.replaceChildren(canvas);
  try{
   const {IndustrialSandbox}=await import("../graphics/local3d/scene.ts");
   const instance=await IndustrialSandbox.create(canvas,entities[mapId],(next,message)=>{if(id!==generation)return;entities[mapId]=next;const n=counts(next);el("sandboxCounts").textContent=n.well+" pozos · "+n.storage+" depósitos · "+n.pipeline+" tuberías";status.textContent=message;},mapId,abort.signal);
   if(id!==generation){instance.dispose();return;}
   scene=instance;instance.setGrid(gridVisible);el("sandboxBackend").textContent=instance.backend;
   for(const b of buttons)b.disabled=false;select("well");
  }catch(e){if(id===generation)status.textContent="No se pudo iniciar la escena 3D: "+String(e);}
 };
}
