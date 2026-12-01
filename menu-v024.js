(function(){
"use strict";
const $=id=>document.getElementById(id);
const menu=$("startMenu"),picker=$("scenarioMenu"),intro=$("scenarioIntro"),start=$("newGame"),resume=$("resumeGame"),open=$("openMenu"),begin=$("beginScenario");
const game=document.querySelectorAll("body > .oilbar, body > main, body > footer");
let started=false,chosen=null,pending=null;
function blockGame(block){for(const node of game)node.inert=block;}
function show(screen){menu.hidden=screen!=="home";picker.hidden=screen!=="picker";intro.hidden=screen!=="intro";blockGame(screen!=="game");}
function home(){window.CrudoCalendar?.pause();show("home");resume.hidden=!started;(started?resume:start).focus();}
function pick(){show("picker");$("scenarioGrid").querySelector("button")?.focus();}
function gameView(){show("game");open.focus();}
function status(){
 if(!chosen||intro.hidden)return;
 const api=window.CrudoCalendar,ready=api&&api.getDate()===chosen.date&&api.getBorderDate()?.slice(0,4)===chosen.date.slice(0,4);
 $("introStatus").textContent=ready?"Mapa histórico preparado. El reloj comienza pausado.":"Preparando el mapa histórico; el reloj se habilitará al cargar las fronteras.";
}
function launchPending(){if(pending&&window.CrudoCalendar){const sc=pending;pending=null;window.CrudoCalendar.newGame(sc.date);status();}}
function choose(sc){
 if(started&&!window.confirm("¿Iniciar un nuevo escenario? Se perderá el progreso de esta sesión."))return;
 chosen=sc;pending=sc;started=true;
 $("introDate").textContent=sc.date.split("-").reverse().join("/")+" · CONTEXTO HISTÓRICO";
 $("introTitle").textContent=sc.title;$("introEra").textContent=sc.era;
 $("introStory").replaceChildren(...sc.story.map(t=>{const p=document.createElement("p");p.textContent=t;return p;}));
 $("introChallenge").textContent=sc.challenge;show("intro");status();launchPending();begin.focus();
}
for(const sc of window.CrudoScenarios){
 const b=document.createElement("button");b.className="scenario-card";
 for(const [cls,text] of [["scenario-year",sc.date.slice(0,4)],["scenario-title",sc.title],["scenario-summary",sc.summary],["scenario-tag",sc.tag]]){
  const el=document.createElement("span");el.className=cls;el.textContent=text;b.append(el);
 }
 b.addEventListener("click",()=>choose(sc));$("scenarioGrid").append(b);
}
start.addEventListener("click",pick);$("backHome").addEventListener("click",home);
resume.addEventListener("click",gameView);open.addEventListener("click",home);
begin.addEventListener("click",()=>{window.CrudoCalendar?.pause();gameView();});
$("introBack").addEventListener("click",home);
window.addEventListener("crudo:calendar-ready",launchPending);
window.addEventListener("crudo:year",status);
window.addEventListener("crudo:map-error",()=>{if(!intro.hidden)$("introStatus").textContent="No se pudo cargar el mapa histórico. Puedes reintentar desde el juego.";});
document.addEventListener("keydown",event=>{
 if(event.key!=="Escape")return;
 event.preventDefault();
 if(!intro.hidden){window.CrudoCalendar?.pause();gameView();}
 else if(!picker.hidden)home();
 else if(!menu.hidden){if(started)gameView();}
 else home();
});
home();
})();