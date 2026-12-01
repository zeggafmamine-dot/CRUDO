import {el} from "./dom.ts";
import {counts,type Entity,type Tool} from "../construction/sandbox.ts";
import type {IndustrialSandbox} from "../graphics/local3d/scene.ts";
export function mountSandbox(onExit:()=>void){
 const screen=el("sandboxScreen"),canvasHost=el("sandboxCanvasHost"),status=el("sandboxStatus");
 let scene:IndustrialSandbox|null=null,entities:Entity[]=[],generation=0;
 const grid=el<HTMLButtonElement>("sandboxGrid");let gridVisible=false;
 grid.onclick=()=>{gridVisible=!gridVisible;grid.setAttribute("aria-pressed",String(gridVisible));scene?.setGrid(gridVisible);};
 const buttons=Array.from(screen.querySelectorAll<HTMLButtonElement>("[data-build-tool]"));
 function select(tool:Tool){for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.buildTool===tool));scene?.setTool(tool);}
 for(const b of buttons)b.onclick=()=>select(b.dataset.buildTool as Tool);
 function exit(){generation++;scene?.dispose();scene=null;canvasHost.replaceChildren();screen.hidden=true;onExit();}
 el("sandboxExit").onclick=exit;
 el("sandboxUndo").onclick=()=>scene?.undo();
 el("sandboxResetCamera").onclick=()=>scene?.resetCamera();
 el("sandboxOverview").onclick=()=>scene?.overview();
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!screen.hidden){e.preventDefault();e.stopImmediatePropagation();exit();}},true);
 return async function enter(){
  const id=++generation;screen.hidden=false;status.textContent="Preparando motor gráfico…";el("sandboxExit").focus();
  for(const b of buttons)b.disabled=true;
  const canvas=document.createElement("canvas");canvas.id="sandboxCanvas";canvas.setAttribute("aria-label","Terreno industrial 3D");canvasHost.replaceChildren(canvas);
  try{
   const {IndustrialSandbox}=await import("../graphics/local3d/scene.ts");
   const instance=await IndustrialSandbox.create(canvas,entities,(next,message)=>{if(id!==generation)return;entities=next;const n=counts(next);el("sandboxCounts").textContent=n.well+" pozos · "+n.storage+" depósitos · "+n.pipeline+" tuberías";status.textContent=message;});
   if(id!==generation){instance.dispose();return;}
   scene=instance;instance.setGrid(gridVisible);el("sandboxBackend").textContent=instance.backend;
   for(const b of buttons)b.disabled=false;select("well");
  }catch(e){if(id===generation)status.textContent="No se pudo iniciar la escena 3D: "+String(e);}
 };
}
