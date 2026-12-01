(function(){
"use strict";
const $=id=>document.getElementById(id);
const menu=$("startMenu"),start=$("newGame"),resume=$("resumeGame"),open=$("openMenu");
const game=document.querySelectorAll("body > .oilbar, body > main, body > footer");
let started=false;
function blockGame(block){for(const node of game)node.inert=block;}
function showMenu(){
 if(!menu.hidden)return;
 window.CrudoCalendar?.pause();
 menu.hidden=false;resume.hidden=!started;blockGame(true);
 (started?resume:start).focus();
}
function enterGame(newGame){
 if(newGame&&started){
  if(!window.confirm("¿Reiniciar la partida desde 1866? Se perderá el progreso de esta sesión."))return;
  window.CrudoCalendar?.newGame();
 }
 started=true;menu.hidden=true;blockGame(false);
 open.focus();
}
start.addEventListener("click",()=>enterGame(true));
resume.addEventListener("click",()=>enterGame(false));
open.addEventListener("click",showMenu);
document.addEventListener("keydown",event=>{
 if(event.key!=="Escape")return;
 event.preventDefault();
 if(menu.hidden)showMenu();else if(started)enterGame(false);
});
blockGame(true);start.focus();
})();