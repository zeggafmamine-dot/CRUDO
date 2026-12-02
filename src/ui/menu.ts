import {scenarios,type Scenario} from "../scenarios/catalog.ts";
import type {WorldController} from "../game/controller.ts";
import {LocalSaves} from "../saves/local.ts";
import {el} from "./dom.ts";
import {mountSandbox} from "./sandbox.ts";
import type {SandboxMapId} from "../construction/real-map.js";
export function mountMenu(gameReady:Promise<WorldController>){
  const menu=el("startMenu"),picker=el("scenarioMenu"),intro=el("scenarioIntro"),start=el("newGame"),resume=el("resumeGame"),open=el("openMenu"),begin=el("beginScenario");
  const saveButton=el<HTMLButtonElement>("saveGame"),loadButton=el<HTMLButtonElement>("loadGame");
  const mapPicker=el("sandboxMapMenu");
  const game=document.querySelectorAll<HTMLElement>("body > .oilbar, body > main, body > footer");
  let app:WorldController|null=null,started=false,chosen:Scenario|null=null,launch=0;
  let saves:LocalSaves|null=null;try{saves=new LocalSaves(window.localStorage);}catch{}
  const note=(text:string)=>{el("menuNotice").textContent=text;};
  const blockGame=(block:boolean)=>{for(const node of game)node.inert=block;};
  function show(screen:"home"|"picker"|"intro"|"game"|"maps"|"sandbox"){
    menu.hidden=screen!=="home";picker.hidden=screen!=="picker";intro.hidden=screen!=="intro";mapPicker.hidden=screen!=="maps";blockGame(screen!=="game");
  }
  async function checkSave(){
    try{loadButton.hidden=!(await saves?.load("manual"));}catch{loadButton.hidden=true;}
  }
  function home(){app?.pause();show("home");resume.hidden=!started;saveButton.hidden=!started||!saves;void checkSave();(started?resume:start).focus();}
  const enterSandbox=mountSandbox(home);
  el("dev3dMode").onclick=()=>{app?.pause();show("maps");mapPicker.querySelector<HTMLButtonElement>("button[data-sandbox-map]")?.focus();};
  el("sandboxMapBack").onclick=home;
  for(const button of mapPicker.querySelectorAll<HTMLButtonElement>("[data-sandbox-map]"))button.onclick=()=>{show("sandbox");void enterSandbox(button.dataset.sandboxMap as SandboxMapId);};
  function pick(){show("picker");el("scenarioGrid").querySelector("button")?.focus();}
  function gameView(){show("game");open.focus();}
  function status(){
    if(!chosen||intro.hidden)return;
    const ready=app&&app.getDate()===chosen.date&&app.getBorderDate()?.slice(0,4)===chosen.date.slice(0,4);
    el("introStatus").textContent=ready?"Mapa histórico preparado. El reloj comienza pausado.":"Preparando el mapa histórico; el reloj se habilitará al cargar las fronteras.";
  }
  async function choose(sc:Scenario){
    if(started&&!window.confirm("¿Iniciar un nuevo escenario? Se perderá el progreso no guardado de esta sesión."))return;
    const id=++launch;chosen=sc;started=true;
    el("introDate").textContent=sc.date.split("-").reverse().join("/")+" · CONTEXTO HISTÓRICO";
    el("introTitle").textContent=sc.title;el("introEra").textContent=sc.era;
    el("introStory").replaceChildren(...sc.story.map(t=>{const p=document.createElement("p");p.textContent=t;return p;}));
    el("introChallenge").textContent=sc.challenge;show("intro");status();begin.focus();
    try{
      const controller=await gameReady;if(id!==launch)return;app=controller;
      await app.start(sc.date);if(id!==launch)return;
      if(app.getBorderDate()?.slice(0,4)!==sc.date.slice(0,4))el("introStatus").textContent="No se pudo cargar el mapa histórico. Puedes reintentar desde el juego.";
      else status();
    }catch(e){if(id===launch)el("introStatus").textContent="Motor no disponible: "+String(e);}
  }
  for(const sc of scenarios){
    const button=document.createElement("button");button.className="scenario-card";
    for(const [cls,text] of [["scenario-year",sc.date.slice(0,4)],["scenario-title",sc.title],["scenario-summary",sc.summary],["scenario-tag",sc.tag]]){
      const span=document.createElement("span");span.className=cls;span.textContent=text;button.append(span);
    }
    button.addEventListener("click",()=>void choose(sc));el("scenarioGrid").append(button);
  }
  start.onclick=pick;el("backHome").onclick=home;resume.onclick=gameView;open.onclick=home;
  begin.onclick=()=>{app?.pause();gameView();};el("introBack").onclick=home;
  saveButton.onclick=async()=>{try{if(!saves||!app)throw Error("La partida aún no está disponible");app.pause();await saves.save("manual",app.getState());note("Partida guardada en este navegador.");await checkSave();}catch(e){note("No se pudo guardar: "+String(e));}};
  loadButton.onclick=async()=>{
    if(started&&!window.confirm("¿Cargar la partida guardada y sustituir la sesión actual?"))return;
    try{const state=await saves?.load("manual");if(!state)throw Error("No hay una partida guardada");launch++;app=await gameReady;await app.restore(state);started=true;chosen=null;gameView();}
    catch(e){note("No se pudo cargar: "+String(e));}
  };
  window.addEventListener("crudo:year",status);
  window.addEventListener("crudo:map-error",()=>{if(!intro.hidden)el("introStatus").textContent="No se pudo cargar el mapa histórico. Puedes reintentar desde el juego.";});
  document.addEventListener("keydown",event=>{if(event.key!=="Escape")return;if((el("devDateDialog") as HTMLDialogElement).open)return;event.preventDefault();if(!intro.hidden){app?.pause();gameView();}else if(!picker.hidden||!mapPicker.hidden)home();else if(!menu.hidden){if(started)gameView();}else home();});
  gameReady.then(controller=>{app=controller;}).catch(e=>note("No se pudo iniciar el motor: "+String(e)));
  home();
}
