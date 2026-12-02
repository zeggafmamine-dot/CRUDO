import {GEO_CELL,GEO_SIZE,GEO_COUNT,cellCentre,drillSpec,type OilField} from "../construction/oil-geology.ts";
import type {Building,Entity} from "../construction/sandbox.ts";
const isWell=(entity:Entity):entity is Building=>entity.kind==="well";
import {MAP_HALF} from "../construction/real-map.js";
const COLORS=["#be9858","#dba960","#b77f61","#9aab70","#7fabad","#a08ab3","#bfa56d","#879bc4","#c18082"];
/** Independent development-only overhead board; does not reveal geology on the normal terrain. */
export class GeologyBoard{
 readonly root=document.createElement("section");
 private readonly canvas=document.createElement("canvas");
 private readonly detail=document.createElement("div");
 private readonly ctx:CanvasRenderingContext2D;
 private readonly observer:ResizeObserver;
 private zoom=1;private cx=GEO_SIZE/2;private cz=GEO_SIZE/2;
 private drag:{x:number;y:number;cx:number;cz:number}|null=null;
 private selected=-1;private lastTotal=-1;private lastKey="";
 constructor(private readonly field:OilField,private readonly entities:()=>Entity[]){
  this.root.className="geology-board";this.root.hidden=true;
  const toolbar=document.createElement("div");toolbar.className="geology-toolbar";
  const title=document.createElement("strong");title.textContent="SUBSUELO · MAPA GEOLÓGICO DE DESARROLLO";
  toolbar.append(title);
  for(const [text,fn] of [["−",()=>this.scale(1/1.4)],["+",()=>this.scale(1.4)],["Ver todo",()=>{this.zoom=1;this.cx=this.cz=GEO_SIZE/2;this.draw();}]] as const){const b=document.createElement("button");b.textContent=text;b.onclick=fn;toolbar.append(b);}
  const legend=document.createElement("div");legend.className="geology-legend";legend.textContent="Número = profundidad del techo (m) · Color = bolsa · Gris oscuro = sin petróleo · Círculo = área del pozo · Arrastra / rueda para acercar";
  this.detail.className="geology-detail";this.canvas.setAttribute("aria-label","Mapa oculto de bolsas petroleras y profundidades");this.canvas.tabIndex=0;
  this.root.append(toolbar,legend,this.canvas,this.detail);
  const ctx=this.canvas.getContext("2d");if(!ctx)throw Error("Canvas geológico no disponible");this.ctx=ctx;
  this.observer=new ResizeObserver(()=>this.draw());this.observer.observe(this.canvas);
  this.canvas.addEventListener("wheel",e=>{e.preventDefault();const p=this.pixelToCell(e.offsetX,e.offsetY);const old=this.zoom;this.zoom=Math.min(8,Math.max(1,this.zoom*Math.exp(-e.deltaY*.0015)));this.cx=p.x+(this.cx-p.x)*old/this.zoom;this.cz=p.z+(this.cz-p.z)*old/this.zoom;this.draw();},{passive:false});
  this.canvas.onpointerdown=e=>{this.drag={x:e.clientX,y:e.clientY,cx:this.cx,cz:this.cz};this.canvas.setPointerCapture(e.pointerId);};
  this.canvas.onpointermove=e=>{if(!this.drag)return;const s=this.metrics().size;this.cx=this.drag.cx-(e.clientX-this.drag.x)/s;this.cz=this.drag.cz-(e.clientY-this.drag.y)/s;this.draw();};
  this.canvas.onpointerup=e=>{if(this.drag&&Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)<4){const p=this.pixelToCell(e.offsetX,e.offsetY),x=Math.floor(p.x),z=Math.floor(p.z);this.selected=x>=0&&x<GEO_SIZE&&z>=0&&z<GEO_SIZE?z*GEO_SIZE+x:-1;}this.drag=null;this.draw();};
  this.canvas.onpointercancel=()=>{this.drag=null;};
 }
 private metrics(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight,size=Math.min(w,h)/GEO_SIZE*this.zoom;return {w,h,size,ox:w/2-this.cx*size,oy:h/2-this.cz*size};}
 private pixelToCell(x:number,y:number){const m=this.metrics();return {x:(x-m.ox)/m.size,z:(y-m.oy)/m.size};}
 private scale(factor:number){this.zoom=Math.max(1,Math.min(8,this.zoom*factor));this.draw();}
 show(visible:boolean){this.root.hidden=!visible;if(visible){this.lastKey="";this.draw();}}
 refresh(){if(this.root.hidden)return;const total=this.field.totalRemaining,key=this.entities().filter(isWell).map(e=>e.id+":"+e.level+":"+e.at.x+":"+e.at.z).join("|");if(total!==this.lastTotal||key!==this.lastKey)this.draw();}
 draw(){
  if(this.root.hidden)return;
  this.cx=Math.max(0,Math.min(GEO_SIZE,this.cx));this.cz=Math.max(0,Math.min(GEO_SIZE,this.cz));
  const {w,h,size,ox,oy}=this.metrics();if(!w||!h||!size)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);this.canvas.width=Math.round(w*ratio);this.canvas.height=Math.round(h*ratio);
  const c=this.ctx;c.setTransform(ratio,0,0,ratio,0,0);c.fillStyle="#151c21";c.fillRect(0,0,w,h);
  c.textAlign="center";c.textBaseline="middle";c.font=Math.max(5,Math.min(15,size*.32))+"px ui-monospace, monospace";
  for(let i=0;i<GEO_COUNT;i++){
   const x=i%GEO_SIZE,z=Math.floor(i/GEO_SIZE),px=ox+x*size,py=oy+z*size;if(px+size<0||py+size<0||px>w||py>h)continue;
   const cell=this.field.cell(i);c.fillStyle=cell?COLORS[(cell.pocket-1)%COLORS.length]:"#253139";c.fillRect(px,py,size+.1,size+.1);
   if(cell){const depleted=1-cell.remaining/cell.initial;if(depleted>0){c.fillStyle="rgba(10,17,20,"+Math.min(.8,depleted*.8)+")";c.fillRect(px,py,size,size);}
    c.fillStyle=depleted>.65?"#fff0c8":"#151b1b";c.fillText(String(cell.depth),px+size/2,py+size/2,Math.max(1,size-1));}
   c.strokeStyle="#13191e44";c.lineWidth=.5;c.strokeRect(px,py,size,size);
   if(cell){c.strokeStyle="#f1ddab";c.lineWidth=1.5;c.beginPath();const id=cell.pocket;
    if(x===0||this.field.pocket[i-1]!==id){c.moveTo(px,py);c.lineTo(px,py+size);}
    if(x===GEO_SIZE-1||this.field.pocket[i+1]!==id){c.moveTo(px+size,py);c.lineTo(px+size,py+size);}
    if(z===0||this.field.pocket[i-GEO_SIZE]!==id){c.moveTo(px,py);c.lineTo(px+size,py);}
    if(z===GEO_SIZE-1||this.field.pocket[i+GEO_SIZE]!==id){c.moveTo(px,py+size);c.lineTo(px+size,py+size);}c.stroke();
   }
   if(i===this.selected){c.strokeStyle="#fff";c.lineWidth=2;c.strokeRect(px+1,py+1,size-2,size-2);}
  }
  const wells=this.entities().filter(isWell);
  for(const e of wells){const spec=drillSpec(e.level),x=ox+(e.at.x+MAP_HALF)/GEO_CELL*size,z=oy+(e.at.z+MAP_HALF)/GEO_CELL*size,r=spec.radius/GEO_CELL*size;
   const survey=this.field.offer(e,1).survey;c.strokeStyle=survey.status==="active"?"#7af5ab":"#ff7770";c.fillStyle=survey.status==="active"?"#65dd8f22":"#ff605022";c.lineWidth=1.8;c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fill();c.stroke();c.fillStyle="#fff";c.beginPath();c.arc(x,z,3,0,Math.PI*2);c.fill();c.font="bold 11px system-ui";c.fillText("N"+(e.level??1),x,z-10);
  }
  const cell=this.field.cell(this.selected),p=this.selected>=0?cellCentre(this.selected):null;
  this.lastTotal=this.field.totalRemaining;this.lastKey=wells.map(e=>e.id+":"+e.level+":"+e.at.x+":"+e.at.z).join("|");
  const sum=Math.round(this.lastTotal).toLocaleString("es-ES");
  this.detail.textContent="64 × 64 celdas · 48 × 48 m · Reserva restante: "+sum+" bbl"+(p?" · X "+p.x+" / Z "+p.z+" m"+(cell?" · Bolsa "+cell.pocket+" · Techo "+cell.depth+" m · Espesor "+cell.thickness+" m · "+Math.round(cell.remaining).toLocaleString("es-ES")+" bbl":" · Sin petróleo"):" · Selecciona una celda");
  this.root.dataset.wells=String(wells.length);this.root.dataset.cells=String(GEO_COUNT);this.root.dataset.reserve=String(Math.round(this.lastTotal));
 }
 dispose(){this.observer.disconnect();this.root.remove();}
}
