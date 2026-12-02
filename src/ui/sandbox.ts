import {el} from "./dom.ts";
import {BUILDINGS,buildingSpec,CITY_BUILDINGS,CITY_KINDS,isCityKind,type OilBuildingKind} from "../construction/buildings.ts";
import {PIPE_LEVELS,pipeSpec,wellRate,storageCapacity,type Reading} from "../construction/flow.ts";
import type {Crossing} from "../construction/pipes.ts";
import {counts,type Entity,type Tool} from "../construction/sandbox.ts";
import {ROAD_SPECS,roadLength} from "../construction/roads.ts";
import {SANDBOX_MAPS,type SandboxMapId} from "../construction/real-map.js";
import type {IndustrialSandbox} from "../graphics/local3d/scene.ts";
import {OilField,geologicalSeed,drillSpec} from "../construction/oil-geology.ts";
import {GeologyBoard} from "./geology-board.ts";
export function mountSandbox(onExit:()=>void){
 const screen=el("sandboxScreen"),canvasHost=el("sandboxCanvasHost"),status=el("sandboxStatus");
 let scene:IndustrialSandbox|null=null,generation=0,controller:AbortController|null=null,board:GeologyBoard|null=null;
 const fields=new Map<SandboxMapId,OilField>(),sessionSeed=crypto.getRandomValues(new Uint32Array(1))[0];
 const geology=el<HTMLButtonElement>("sandboxGeology");let geological=false;
 function showGeology(visible:boolean){geological=visible&&!!board;geology.setAttribute("aria-pressed",String(geological));geology.textContent=geological?"Volver a superficie":"Ver subsuelo";board?.show(geological);const canvas=canvasHost.querySelector<HTMLCanvasElement>("#sandboxCanvas");if(canvas)canvas.style.visibility=geological?"hidden":"";}
 geology.onclick=()=>showGeology(!geological);
 const entities:Record<SandboxMapId,Entity[]|undefined>={oilcreek:[],permian:[],santapaula:[],baku:[],newyork:undefined};
 const animation=el<HTMLButtonElement>("sandboxAnimation");let animationEnabled=true;
 animation.onclick=()=>{animationEnabled=!animationEnabled;animation.setAttribute("aria-pressed",String(animationEnabled));scene?.setUrbanAnimation(animationEnabled);};
 const grid=el<HTMLButtonElement>("sandboxGrid");let gridVisible=false;
 grid.onclick=()=>{gridVisible=!gridVisible;grid.setAttribute("aria-pressed",String(gridVisible));scene?.setGrid(gridVisible);};
 const buttons=Array.from(screen.querySelectorAll<HTMLButtonElement>("[data-build-tool]"));
 const levelSelect=el<HTMLSelectElement>("sandboxLevel"),levelPanel=el("sandboxLevelPanel"),levelInfo=el("sandboxLevelInfo");
 const pipePanel=el("sandboxPipePanel"),pipeSelect=el<HTMLSelectElement>("sandboxPipeLevel"),pipeInfo=el("sandboxPipeInfo");
 const inspector=el("sandboxInspector"),inspectTitle=el("sandboxInspectTitle"),inspectState=el("sandboxInspectState"),inspectStats=el("sandboxInspectStats"),toggle=el<HTMLButtonElement>("sandboxToggleRunning"),changePipe=el<HTMLSelectElement>("sandboxChangePipe");
 const upgrade=el<HTMLButtonElement>("sandboxUpgrade"),drain=el<HTMLButtonElement>("sandboxDrain"),speed=el<HTMLSelectElement>("sandboxSpeed"),crossDialog=el<HTMLDialogElement>("sandboxCrossing"),crossText=el("sandboxCrossText"),join=el<HTMLButtonElement>("sandboxCrossJoin"),bridge=el<HTMLButtonElement>("sandboxCrossBridge");
 const format=(n:number)=>Math.round(n).toLocaleString("es-ES");
 const options=()=>PIPE_LEVELS.map((p,i)=>new Option("N"+(i+1)+" · "+p.name,String(i+1)));
 pipeSelect.replaceChildren(...options());changePipe.replaceChildren(...options());
 const citySelect=el<HTMLSelectElement>("sandboxCityKind"),cityButton=el<HTMLButtonElement>("sandboxCityBuild"),cityInfo=el("sandboxCityInfo");
 for(const category of new Set(CITY_KINDS.map(k=>CITY_BUILDINGS[k].category))){const g=document.createElement("optgroup");g.label=category;for(const k of CITY_KINDS.filter(k=>CITY_BUILDINGS[k].category===category))g.append(new Option(CITY_BUILDINGS[k].name,k));citySelect.append(g);}
 let activeTool:Tool="well";const levels:Record<OilBuildingKind,number>={well:1,storage:1};
 function describe(kind:OilBuildingKind){const s=buildingSpec(kind,levels[kind]),drill=drillSpec(levels.well);levelInfo.textContent=s.width+" × "+s.depth+" m · "+s.description+" · "+format(kind==="well"?wellRate(levels[kind]):storageCapacity(levels[kind]))+(kind==="well"?" bbl/día · Prof. máx. "+format(drill.maxDepth)+" m · Radio "+drill.radius+" m":" bbl");}
 function select(tool:Tool){
  activeTool=tool;cityButton.setAttribute("aria-pressed",String(isCityKind(tool)));if(isCityKind(tool)){citySelect.value=tool;const s=buildingSpec(tool);cityInfo.textContent=s.width+" × "+s.depth+" m · "+s.description;}for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.buildTool===tool));scene?.setTool(tool);
  levelPanel.hidden=tool!=="well"&&tool!=="storage";pipePanel.hidden=tool!=="pipeline";
  if(tool==="pipeline"){pipeInfo.textContent=format(pipeSpec(Number(pipeSelect.value)).capacity)+" bbl/día";scene?.setPipeLevel(Number(pipeSelect.value));}
  if(tool==="well"||tool==="storage"){
   levelSelect.replaceChildren(...BUILDINGS[tool].map((s,i)=>new Option("N"+(i+1)+" · "+s.name,String(i+1))));
   levelSelect.value=String(levels[tool]);describe(tool);scene?.setLevel(levels[tool]);
  }
 }
 cityButton.onclick=()=>{if(isCityKind(citySelect.value))select(citySelect.value);};
 citySelect.onchange=()=>{if(isCityKind(citySelect.value))select(citySelect.value);};
 levelSelect.onchange=()=>{if(activeTool==="well"||activeTool==="storage"){levels[activeTool]=Number(levelSelect.value);describe(activeTool);scene?.setLevel(levels[activeTool]);}};
 pipeSelect.onchange=()=>{pipeInfo.textContent=format(pipeSpec(Number(pipeSelect.value)).capacity)+" bbl/día";scene?.setPipeLevel(Number(pipeSelect.value));};
 upgrade.onclick=()=>scene?.upgradeSelected();drain.onclick=()=>scene?.drainSelected();speed.onchange=()=>scene?.setSpeed(Number(speed.value));
 toggle.onclick=()=>scene?.toggleSelected();changePipe.onchange=()=>scene?.changeSelectedPipe(Number(changePipe.value));
 function inspect(entity:Entity|null,r:Reading|null,canUpgrade=false){
  inspector.hidden=!entity;if(!entity)return;
  if(activeTool!=="operate"&&activeTool!=="navigate"){activeTool="operate";for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.buildTool==="operate"));levelPanel.hidden=true;pipePanel.hidden=true;}
  cityButton.setAttribute("aria-pressed","false");
  if(entity.kind==="road"){const s=ROAD_SPECS[entity.roadType];inspectTitle.textContent=s.name;inspectState.removeAttribute("data-signal");inspectState.textContent="Vía terrestre · sin tráfico";inspectStats.textContent=s.width+" m de ancho · "+Math.round(roadLength(entity))+" m de longitud";upgrade.hidden=true;drain.hidden=true;toggle.hidden=true;changePipe.hidden=true;return;}
  if(isCityKind(entity.kind)){const s=buildingSpec(entity.kind);inspectTitle.textContent=s.name;inspectState.removeAttribute("data-signal");inspectState.textContent="Edificio · modelo inicial";inspectStats.textContent=s.width+" × "+s.depth+" m · "+s.description;upgrade.hidden=true;drain.hidden=true;toggle.hidden=true;changePipe.hidden=true;return;}
  if(!r){inspector.hidden=true;return;}
  upgrade.hidden=entity.kind==="pipeline";upgrade.disabled=!canUpgrade;upgrade.textContent=(entity.level??1)>=10?"Nivel máximo":canUpgrade?"Mejorar al nivel "+((entity.level??1)+1):"Sin espacio para mejorar";drain.hidden=entity.kind!=="storage";
  inspectTitle.textContent=entity.kind==="pipeline"?"Tubería N"+(entity.level??1):buildingSpec(entity.kind,entity.level).name+" · N"+(entity.level??1);
  inspectState.dataset.signal=r.signal;
  inspectState.textContent=entity.kind==="well"&&r.running&&r.geology?.status==="dry"?"Pozo seco":entity.kind==="well"&&r.running&&r.geology?.status==="deep"?"Profundidad insuficiente":entity.kind==="well"&&r.running&&r.geology?.status==="depleted"?"Reserva agotada":entity.kind==="pipeline"?(r.rate===0?"Sin flujo":r.signal==="yellow"?"Caudal máximo":"Transportando"):r.signal==="red"?"Parado":r.signal==="yellow"?(entity.kind==="well"?"Producción limitada":"Lleno · sigue llegando crudo"):"En marcha";
  inspectStats.textContent=entity.kind==="well"?"Salida: "+format(r.rate)+" / "+format(r.limit)+" bbl/día · bloqueado: "+format(r.blocked):entity.kind==="storage"?"Contenido: "+format(r.stock)+" / "+format(r.limit)+" bbl · entrada: "+format(r.rate)+" bbl/día · exceso: "+format(r.blocked)+" bbl/día":"Caudal: "+format(r.rate)+" / "+format(r.limit)+" bbl/día";
  if(entity.kind==="well"&&r.geology){const g=r.geology;inspectStats.textContent+=" · Techo: "+(g.depth===null?"sin bolsa":format(g.depth)+" m")+" · Máx. "+format(g.maxDepth)+" m · Radio "+g.radius+" m";}
  toggle.hidden=entity.kind==="pipeline";toggle.textContent=r.running?"Parar":"Poner en marcha";
  changePipe.hidden=entity.kind!=="pipeline";if(entity.kind==="pipeline")changePipe.value=String(entity.level??1);
 }
 for(const b of buttons)b.onclick=()=>select(b.dataset.buildTool as Tool);
 function askCrossing(c:Crossing,allowBridge:boolean):Promise<"join"|"bridge"|"cancel">{
  crossText.textContent="Cruce en "+Math.round(c.at.x)+", "+Math.round(c.at.z)+" m. "+(c.raised?"La tubería existente está elevada.":"Elige si ambas redes compartirán el petróleo.");join.disabled=c.raised;bridge.disabled=!allowBridge;
  return new Promise(resolve=>{crossDialog.returnValue="cancel";crossDialog.addEventListener("close",()=>{const v=crossDialog.returnValue;resolve(v==="join"||v==="bridge"?v:"cancel");},{once:true});crossDialog.showModal();});
 }
 function exit(){if(crossDialog.open)crossDialog.close("cancel");generation++;controller?.abort();controller=null;inspector.hidden=true;showGeology(false);board?.dispose();board=null;scene?.dispose();scene=null;canvasHost.replaceChildren();screen.hidden=true;onExit();}
 el("sandboxExit").onclick=exit;
 el("sandboxUndo").onclick=()=>scene?.undo();
 el("sandboxResetCamera").onclick=()=>scene?.resetCamera();
 el("sandboxOverview").onclick=()=>scene?.overview();
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!screen.hidden){if(crossDialog.open){e.preventDefault();e.stopImmediatePropagation();crossDialog.close("cancel");return;}e.preventDefault();e.stopImmediatePropagation();exit();}},true);
 return async function enter(mapId:SandboxMapId){
  controller?.abort();showGeology(false);board?.dispose();board=null;geology.disabled=true;const abort=new AbortController();controller=abort;
  const id=++generation;geology.hidden=mapId==="newyork";screen.hidden=false;status.textContent="Preparando relieve y motor gráfico…";el("sandboxBackend").textContent="";el("sandboxMapTitle").textContent=SANDBOX_MAPS[mapId].title+" · 3.072 × 3.072 m";
  const summary=(list:Entity[])=>{const n=counts(list),city=list.filter(e=>isCityKind(e.kind)).length,roads=list.filter(e=>e.kind==="road").length;return n.well+" pozos · "+n.storage+" depósitos · "+n.pipeline+" tuberías"+(city?" · "+city+" edificios":"")+(roads?" · "+roads+" vías":"");};
  el("sandboxActivity").textContent="";el("sandboxCounts").textContent=summary(entities[mapId]??[]);el("sandboxExit").focus();
  for(const b of buttons)b.disabled=true;levelSelect.disabled=true;citySelect.disabled=true;cityButton.disabled=true;
  const canvas=document.createElement("canvas");canvas.id="sandboxCanvas";canvas.dataset.map=mapId;canvas.setAttribute("aria-label","Terreno industrial 3D");canvasHost.replaceChildren(canvas);
  try{
   const {IndustrialSandbox}=await import("../graphics/local3d/scene.ts");
   let field=fields.get(mapId);if(!field&&mapId!=="newyork"){field=new OilField(geologicalSeed(mapId,sessionSeed));fields.set(mapId,field);}
   const instance=await IndustrialSandbox.create(canvas,entities[mapId],(next,message)=>{if(id!==generation)return;entities[mapId]=next;el("sandboxCounts").textContent=summary(next);status.textContent=message;},mapId,abort.signal,(entity,reading,canUpgrade)=>{if(id===generation)inspect(entity,reading,canUpgrade);},askCrossing,field);
   if(id!==generation){instance.dispose();return;}
   scene=instance;if(field){board=new GeologyBoard(field,()=>instance.geologicalEntities);canvasHost.append(board.root);canvas.addEventListener("geology-update",()=>board?.refresh());geology.disabled=false;}
   instance.setUrbanAnimation(animationEnabled);instance.setGrid(gridVisible);instance.setSpeed(Number(speed.value));el("sandboxBackend").textContent=instance.backend;
   for(const b of buttons)b.disabled=false;levelSelect.disabled=false;citySelect.disabled=false;cityButton.disabled=false;select("well");
  }catch(e){if(id===generation)status.textContent="No se pudo iniciar la escena 3D: "+String(e);}
 };
}
