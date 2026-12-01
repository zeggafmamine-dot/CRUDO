import {WorldController} from "./game/controller.ts";
import {mountMenu} from "./ui/menu.ts";
import {el} from "./ui/dom.ts";
const ready=WorldController.create();
mountMenu(ready);
ready.then(app=>{
  // Compatibility/debug API for integration tests and future UI adapters.
  Object.assign(window,{CrudoCalendar:{
    newGame:(date="1866-01-01")=>app.start(date),setDate:(date:string)=>app.setDate(date),setYear:(year:number)=>app.setDate(year),
    getDate:()=>app.getDate(),getYear:()=>+app.getDate().slice(0,4),getBorderDate:()=>app.getBorderDate(),
    pause:()=>app.pause(),play:()=>app.play(30),fast:()=>app.play(90)
  }});
}).catch(error=>{el("error").hidden=false;el("error").textContent="No se pudo cargar el motor gráfico: "+String(error);});
