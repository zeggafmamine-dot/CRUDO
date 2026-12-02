import * as d3 from "d3";
import {feature} from "topojson-client";
import {WorldRenderer} from "../graphics/world-renderer.ts";
import {CityIndex,type IndustrialCity} from "../simulation/cities.ts";
import {CityLayer,type LabelBounds,type CityMarker} from "../ui/city-layer.ts";
import {getHeadquarters,foundHeadquarters} from "../simulation/headquarters.ts";
import {compile,fill,tint,projection,TerritoryIndex,WORLD_WIDTH,WORLD_HEIGHT,type Territory,type MapFeature,type XY} from "../geography/world.ts";
import * as history from "../history/source.ts";
import * as oil from "../industry/catalog.ts";
import * as coverage from "../industry/coverage.ts";
import {OilIndex} from "../industry/ownership.ts";
import type {OilField} from "../industry/types.ts";
import {DailyClock,type Speed} from "../simulation/clock.ts";
import {initialSnapshot,parseSnapshot,type GameSnapshot} from "../simulation/state.ts";
import {el} from "../ui/dom.ts";
import type {Topology,GeometryObject} from "topojson-specification";

const MAX_ZOOM=8;
const WORLD_URL="https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json";
const PHYSICAL_URL="https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_geography_regions_polys.geojson";
async function getJson<T>(url:string):Promise<T>{
  const response=await fetch(url,{signal:AbortSignal.timeout(25000),credentials:"omit"});if(!response.ok)throw Error("HTTP "+response.status);return response.json() as Promise<T>;
}
export class WorldController {
  private snapshot=initialSnapshot("1866-01-01",history.MIN);
  private readonly clock=new DailyClock();
  private clockFrame=0;
  private readonly canvas=el<HTMLCanvasElement>("map");
  private readonly target=d3.select<HTMLCanvasElement,unknown>(this.canvas);
  private readonly labels=el("mapLabels");
  private readonly cityLayer=new CityLayer(el("mapCities"));
  private cityIndex=new CityIndex(new TerritoryIndex([]));
  private cities:IndustrialCity[]=[];
  private readonly fieldLayer=el("mapFields");
  private readonly fieldPool:HTMLSpanElement[]=[];
  private fieldPoints:XY[]=[];
  private readonly zoom=d3.zoom<HTMLCanvasElement,unknown>().scaleExtent([1,MAX_ZOOM]);
  private transform=d3.zoomIdentity;
  private width=1;private height=1;private base=1;private drawFrame=0;
  private period:string|null=null;private pending:string|null=null;private generation=0;private failed=false;
  private index=new TerritoryIndex([]);
  private labelRecords:Territory[]=[];
  private oilRows:OilField[]=coverage.merge(oil.local);
  private oilIndex=new OilIndex(this.index,this.oilRows);
  private petroleum=this.oilIndex.forYear(1866);
  private oilYear=-1;private oilLoading=false;
  private selectedKey:string|null=null;private panelOpen=false;
  private lastFrame=0;private moving=false;
  private readonly labelPool:HTMLSpanElement[]=[];
  private constructor(private readonly gpu:WorldRenderer){
    this.zoom.extent(()=>[[0,0],[this.width,this.height]]).translateExtent([[0,0],[this.width,this.height]])
      .filter(e=>!e.ctrlKey||e.type==="wheel")
      .on("start",()=>{this.moving=true;this.lastFrame=0;})
      .on("zoom",e=>{this.transform=e.transform;this.snapshot.camera={x:-e.transform.x/(this.base*e.transform.k),y:-e.transform.y/(this.base*e.transform.k),zoom:e.transform.k};this.schedule();})
      .on("end",()=>{this.moving=false;this.schedule();});
    this.target.call(this.zoom).on("dblclick.zoom",null).on("click.select",(event:MouseEvent)=>{
      if(event.defaultPrevented)return;
      const [x,y]=d3.pointer(event,this.canvas),s=this.base*this.transform.k;
      const point:XY=[(x-this.transform.x)/s,(y-this.transform.y)/s];
      const rec=this.index.at(point);
      this.selectedKey=rec?.key??null;this.snapshot.selectedLocation=rec?(projection.invert?.(point)??null):null;this.panelOpen=!!rec;
      this.updateSelection();
    });
    new ResizeObserver(()=>this.resize()).observe(this.canvas.parentElement!);
    this.resize();
    el<HTMLButtonElement>("atlasRelief").onclick=()=>{const button=el<HTMLButtonElement>("atlasRelief"),enabled=button.getAttribute("aria-pressed")!=="true";button.setAttribute("aria-pressed",String(enabled));this.gpu.setRelief(enabled);this.schedule();};
    el<HTMLButtonElement>("plus").onclick=()=>this.target.transition().duration(180).call(this.zoom.scaleBy,1.5);
    el<HTMLButtonElement>("minus").onclick=()=>this.target.transition().duration(180).call(this.zoom.scaleBy,1/1.5);
    el<HTMLButtonElement>("reset").onclick=()=>this.target.transition().duration(180).call(this.zoom.transform,d3.zoomIdentity);
    el<HTMLButtonElement>("usa").onclick=()=>{const p=projection([-98,39]);if(p)this.centerOn(p,5);};
    const dateDialog=el<HTMLDialogElement>("devDateDialog"),dateInput=el<HTMLInputElement>("devDateInput"),dateForm=el<HTMLFormElement>("devDateForm");
    dateInput.min=history.MIN;dateInput.max=history.MAX;
    el("devDateRange").textContent=history.MIN.split("-").reverse().join("/")+" – "+history.MAX.split("-").reverse().join("/");
    el<HTMLButtonElement>("devDateOpen").onclick=()=>{
      this.pause();dateInput.value=this.getDate();dateInput.setCustomValidity("");dateDialog.showModal();dateInput.focus();
    };
    el<HTMLButtonElement>("devDateCancel").onclick=()=>dateDialog.close();
    dateInput.oninput=()=>dateInput.setCustomValidity("");
    dateForm.onsubmit=event=>{
      event.preventDefault();
      const value=dateInput.value;
      if(!value||value<history.MIN||value>history.MAX){dateInput.setCustomValidity("Elige una fecha dentro del intervalo histórico.");dateInput.reportValidity();return;}
      try{if(history.iso(value)!==value)throw Error("Fecha fuera de rango");}
      catch{dateInput.setCustomValidity("Fecha no válida.");dateInput.reportValidity();return;}
      dateDialog.close();void this.setDate(value);
    };
    el<HTMLButtonElement>("pause").onclick=()=>this.pause();
    el<HTMLButtonElement>("play").onclick=()=>this.play(30);
    el<HTMLButtonElement>("fast").onclick=()=>this.play(90);
    el<HTMLButtonElement>("retryHistory").onclick=()=>void this.syncBorders();
    el<HTMLButtonElement>("oilRetry").onclick=()=>void this.loadOil();
    el<HTMLButtonElement>("oilClose").onclick=()=>{this.panelOpen=false;el("oilDetails").hidden=true;};
    document.addEventListener("visibilitychange",()=>this.clock.suspend(performance.now()));
    this.controls();this.refreshHeadquarters();
  }
  static async create():Promise<WorldController>{
    const gpu=await WorldRenderer.create(el<HTMLCanvasElement>("map"));
    const app=new WorldController(gpu);
    el("status").textContent="Motor "+gpu.backend+" · cargando geografía";
    try{
      const data=await getJson<Topology<{land:GeometryObject}>>(WORLD_URL);
      const land=feature(data,data.objects.land);
      const features=land.type==="FeatureCollection"?land.features:[land];
      gpu.setLand(features.map((f,i)=>compile(f as MapFeature,"#cbb587",i)).filter((v):v is Territory=>!!v));
      app.schedule();
    }catch(e){el("status").textContent="Base geográfica no disponible · "+gpu.backend;console.warn(e);}
    void getJson<{features:MapFeature[]}>(PHYSICAL_URL).then(data=>{
      const records=data.features.flatMap((f,i)=>{const c=tint(f);if(!c)return [];const rec=compile(f,c,i);return rec?[rec]:[];});
      gpu.setPhysical(records);app.schedule();
    }).catch(e=>console.warn("Colores físicos no disponibles",e));
    void app.loadOil();
    el("status").textContent="Motor "+gpu.backend+" · listo";
    return app;
  }
  private centerOn(point:XY,k:number){
    const x=Math.max(this.width*(1-k),Math.min(0,this.width/2-point[0]*this.base*k));
    const y=Math.max(this.height*(1-k),Math.min(0,this.height/2-point[1]*this.base*k));
    this.target.transition().duration(180).call(this.zoom.transform,d3.zoomIdentity.translate(x,y).scale(k));
  }
  private resize(){
    const rect=this.canvas.parentElement!.getBoundingClientRect(),oldBase=this.base,k=this.transform.k;
    const center:XY=[(this.width/2-this.transform.x)/(oldBase*k),(this.height/2-this.transform.y)/(oldBase*k)];
    this.width=Math.max(2,Math.floor(Math.min(rect.width,rect.height*2)));this.height=this.width/2;this.base=this.width/WORLD_WIDTH;
    this.gpu.resize(this.width,this.height,window.devicePixelRatio||1);
    this.canvas.style.width=this.width+"px";this.canvas.style.height=this.height+"px";
    this.labels.style.width=this.width+"px";this.labels.style.height=this.height+"px";
    this.labels.style.left=this.canvas.offsetLeft+"px";this.labels.style.top=this.canvas.offsetTop+"px";
    this.cityLayer.resize(this.canvas,this.width,this.height);
    this.fieldLayer.style.cssText=this.labels.style.cssText;
    this.zoom.translateExtent([[0,0],[this.width,this.height]]);
    const x=Math.max(this.width*(1-k),Math.min(0,this.width/2-center[0]*this.base*k)),y=Math.max(this.height*(1-k),Math.min(0,this.height/2-center[1]*this.base*k));
    this.target.call(this.zoom.transform,d3.zoomIdentity.translate(x,y).scale(k));this.schedule();
  }
  private schedule(){if(!this.drawFrame)this.drawFrame=requestAnimationFrame(now=>this.draw(now));}
  private draw(now:number){
    this.drawFrame=0;
    const {x,y,k}=this.transform,s=this.base*k;
    try{this.gpu.render({width:this.width,height:this.height,scale:s,x,y});}
    catch(e){this.pause();el("error").hidden=false;el("error").textContent="Error del motor gráfico: "+String(e);return;}
    const cityBounds=this.cityLayer.draw(this.cities,s,x,y,this.width,this.height,this.headquartersMarker());this.drawLabels(s,cityBounds);this.drawFields(s);
    el("zoom").textContent="Zoom "+k.toFixed(1)+"×";
    el<HTMLButtonElement>("plus").disabled=k>=MAX_ZOOM-.001;el<HTMLButtonElement>("minus").disabled=k<=1.001;
    if(this.moving&&this.lastFrame&&now>this.lastFrame)el("fps").textContent="FPS: "+Math.round(1000/(now-this.lastFrame));
    this.lastFrame=now;
  }
  private drawFields(s:number){
    const occupied=new Set<string>();let count=0;
    for(const p of this.fieldPoints){if(count>=250)break;const x=p[0]*s+this.transform.x,y=p[1]*s+this.transform.y;
      if(x<5||x>this.width-5||y<5||y>this.height-5)continue;
      const cell=Math.floor(x/12)+":"+Math.floor(y/12);if(occupied.has(cell))continue;occupied.add(cell);
      let dot=this.fieldPool[count];if(!dot){dot=document.createElement("span");this.fieldLayer.append(dot);this.fieldPool.push(dot);}
      dot.style.left=x+"px";dot.style.top=y+"px";dot.hidden=false;count++;
    }
    for(let i=count;i<this.fieldPool.length;i++)this.fieldPool[i].hidden=true;
  }
  private drawLabels(s:number,cityBounds:LabelBounds[]=[]){
    const occupied:number[][]=[...cityBounds];let count=0;
    const records=this.labelRecords;
    for(const a of records){
      const k=this.transform.k;if(count>=90)break;
      if(a.area*k*k<(k<1.6?620:400))continue;
      const x=a.center[0]*s+this.transform.x,y=a.center[1]*s+this.transform.y;
      if(x<12||x>this.width-12||y<8||y>this.height-8)continue;
      const half=a.name.length*4.3+5,b=[x-half,y-8,x+half,y+8];
      if(occupied.some(o=>o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]))continue;
      occupied.push(b);
      let label=this.labelPool[count];
      if(!label){label=document.createElement("span");this.labels.append(label);this.labelPool.push(label);}
      label.textContent=a.name;label.hidden=false;label.style.fontSize=(a.area>5000?13:a.area>1100?11:9)+"px";label.style.left=x+"px";label.style.top=y+"px";count++;
    }
    for(let i=count;i<this.labelPool.length;i++)this.labelPool[i].hidden=true;
  }
  hasHistoricalMap(){return !!this.period&&this.period===history.period(this.getDate())&&!this.pending&&!this.failed;}
  getActiveCities(){
    if(!this.hasHistoricalMap())return [];
    return this.cities.map(city=>({...city,territory:this.index.groups.get(city.territoryKey)?.[0]?.name??"Territorio histórico"})).sort((a,b)=>a.name.localeCompare(b.name,"es"));
  }
  getHeadquarters(){return getHeadquarters(this.snapshot);}
  establishHeadquarters(cityId:string){
    if(!this.hasHistoricalMap())return null;
    const hq=foundHeadquarters(this.snapshot,cityId,this.cities);if(hq){this.pause();this.refreshHeadquarters();}return hq;
  }
  private headquartersMarker():CityMarker|null{
    const hq=this.getHeadquarters();if(!hq)return null;const point=projection([hq.lon,hq.lat]);if(!point)return null;
    return {id:hq.cityId,name:hq.name,point,territoryKey:this.index.at(point)?.key??""};
  }
  private refreshHeadquarters(){
    const hq=this.getHeadquarters(),label=el("headquartersStatus");label.hidden=!hq;label.textContent=hq?"Tu sede: "+hq.name:"";this.schedule();
  }
  getDate(){return this.snapshot.date;}
  getBorderDate(){return this.period;}
  getState(){return parseSnapshot(JSON.stringify(this.snapshot));}
  private notify(changed:boolean){window.dispatchEvent(new CustomEvent("crudo:year",{detail:{year:+this.getDate().slice(0,4),date:this.getDate(),borderDate:this.period,bordersChanged:changed}}));}
  private controls(){
    const d=el<HTMLTimeElement>("year");d.dateTime=this.getDate();d.textContent=this.getDate().split("-").reverse().join("/");
    const disabled=this.period!==history.period(this.getDate())||!!this.pending||this.failed||this.getDate()>=history.MAX;
    el<HTMLButtonElement>("devDateOpen").disabled=!!this.pending;
    el<HTMLButtonElement>("play").disabled=disabled;el<HTMLButtonElement>("fast").disabled=disabled;
    for(const [id,speed] of [["pause",0],["play",30],["fast",90]] as const)el(id).setAttribute("aria-pressed",String(this.clock.speed===speed));
  }
  pause(){this.clock.setSpeed(0,performance.now());if(this.clockFrame)cancelAnimationFrame(this.clockFrame);this.clockFrame=0;this.controls();}
  play(speed:Speed){
    if(!speed){this.pause();return;}if(this.failed||this.pending||!this.period||this.getDate()>=history.MAX)return;
    this.clock.setSpeed(speed,performance.now());this.controls();if(!this.clockFrame)this.clockFrame=requestAnimationFrame(now=>this.tick(now));
  }
  private tick(now:number){
    this.clockFrame=0;
    this.clock.step(now,()=>!document.hidden&&!this.pending&&!this.failed&&!!this.period&&this.getDate()<history.MAX,()=>{
      this.snapshot.date=history.shift(this.getDate(),1);this.controls();this.refreshOil();this.notify(false);
      if(this.period!==history.period(this.getDate()))void this.syncBorders();
    });
    if(this.getDate()>=history.MAX){this.pause();return;}
    if(this.clock.speed)this.clockFrame=requestAnimationFrame(t=>this.tick(t));
  }
  async start(date:string){
    this.pause();this.snapshot=initialSnapshot(date,history.iso(date));this.refreshHeadquarters();this.panelOpen=false;this.selectedKey=null;this.updateSelection();
    this.target.interrupt().call(this.zoom.transform,d3.zoomIdentity);
    this.generation++;this.pending=null;this.failed=false;
    if(this.period!==history.period(this.getDate())){this.period=null;this.index=new TerritoryIndex([]);this.cityIndex=new CityIndex(this.index);this.cities=[];this.labelRecords=[];this.fieldPoints=[];this.oilIndex=new OilIndex(this.index,this.oilRows);this.petroleum=this.oilIndex.forYear(+this.getDate().slice(0,4));this.gpu.setCountries([]);this.gpu.setOil([]);this.oilYear=-1;this.schedule();}
    this.controls();this.notify(false);await this.syncBorders();this.refreshOil(true);
  }
  async restore(snapshot:GameSnapshot){
    this.pause();const state=parseSnapshot(JSON.stringify(snapshot));const date=history.iso(state.date);
    if(date!==state.date)throw Error("Fecha de guardado fuera del rango");
    await this.start(state.date);this.snapshot=state;this.refreshHeadquarters();
    this.snapshot.selectedLocation=state.selectedLocation;this.selectedKey=state.selectedLocation?this.index.at(projection(state.selectedLocation)!)?.key??null:null;
    this.panelOpen=!!this.selectedKey;this.updateSelection();
    const k=state.camera.zoom,x=Math.max(this.width*(1-k),Math.min(0,-state.camera.x*this.base*k)),y=Math.max(this.height*(1-k),Math.min(0,-state.camera.y*this.base*k));
    this.target.call(this.zoom.transform,d3.zoomIdentity.translate(x,y).scale(k));
    this.controls();
  }
  async setDate(date:string|number){this.pause();this.generation++;this.pending=null;this.failed=false;this.snapshot.date=history.iso(date);this.controls();await this.syncBorders();this.refreshOil(true);this.notify(false);}
  private async syncBorders(){
    const p=history.period(this.getDate());
    if(p===this.period&&!this.failed){this.pending=null;this.controls();this.refreshOil(true);return;}
    if(this.pending===p)return;
    const id=++this.generation;this.pending=p;this.failed=false;this.controls();
    el("borderYear").textContent="Cargando fronteras de "+p.slice(0,4)+"…";el("retryHistory").hidden=true;
    try{
      const data=await history.at(this.getDate());if(id!==this.generation)return;
      const records=data.flatMap((f,i)=>{const r=compile(f,fill(f),i);return r?[r]:[];});if(!records.length)throw Error("Mapa histórico vacío");
      this.gpu.setCountries(records);this.index=new TerritoryIndex(records);this.cityIndex=new CityIndex(this.index);this.labelRecords=records.filter(r=>r.name!=="Antarctica"&&r.area>=8&&r.center.every(Number.isFinite)).sort((a,b)=>b.area-a.area);this.oilIndex=new OilIndex(this.index,this.oilRows);
      this.period=p;this.pending=null;this.failed=false;this.oilYear=-1;
      this.selectedKey=this.snapshot.selectedLocation?this.index.at(projection(this.snapshot.selectedLocation)!)?.key??null:null;
      this.refreshOil(true);this.updateSelection();this.controls();this.schedule();
      el("borderYear").textContent="Mapa histórico de "+p.slice(0,4)+" (reconstrucción)";
      this.notify(true);const upcoming=history.next(p);if(upcoming)void history.at(upcoming).catch(()=>{});
    }catch(e){
      if(id!==this.generation)return;
      this.pending=null;this.failed=true;this.pause();el("borderYear").textContent="Error de mapa "+p.slice(0,4);el("retryHistory").hidden=false;
      window.dispatchEvent(new Event("crudo:map-error"));console.warn(e);
    }
  }
  private refreshOil(force=false){
    if(this.period!==history.period(this.getDate())){if(this.panelOpen){el("oilSummary").textContent="Actualizando fronteras históricas…";el("oilList").replaceChildren();el("oilEvidence").hidden=true;}return;}
    const year=+this.getDate().slice(0,4);if(!force&&year===this.oilYear)return;
    this.oilYear=year;this.cities=this.cityIndex.forYear(year);this.petroleum=this.oilIndex.forYear(year);
    const {byTerritory,assigned,unassigned}=this.petroleum;
    this.fieldPoints=[...byTerritory.values()].flatMap(items=>items.filter(item=>item.assignment==="geometry").map(item=>projection([item.field.lon,item.field.lat])).filter((p):p is XY=>!!p&&p.every(Number.isFinite)));
    this.gpu.setOil([...byTerritory.keys()].flatMap(k=>this.index.groups.get(k)??[]));
    el("oilCount").textContent=byTerritory.size+" territorios · "+assigned+" zonas asignadas";
    el("oilUnassigned").textContent=unassigned?unassigned+" sin frontera asignable":"";
    if(this.panelOpen)this.showOil();this.schedule();
  }
  private async loadOil(){
    if(this.oilLoading)return;this.oilLoading=true;el("oilRetry").hidden=true;el("oilStatus").textContent="Descargando catálogo GEM…";
    try{await oil.load((rows,ok,total)=>{
      this.oilRows=coverage.merge(rows);this.oilIndex=new OilIndex(this.index,this.oilRows);this.refreshOil(true);
      el("oilStatus").textContent=ok===total?"GEM + catálogo histórico":ok?"GEM parcial + catálogo histórico":"Catálogo histórico local · 619 campos gigantes";
      el("oilRetry").hidden=ok===total;
    });}catch(e){el("oilStatus").textContent="Catálogo externo no disponible";el("oilRetry").hidden=false;console.warn(e);}finally{this.oilLoading=false;}
  }
  private updateSelection(){
    const parts=this.selectedKey?this.index.groups.get(this.selectedKey)??[]:[];
    el("selection").textContent=parts[0]?.name??"Selecciona un territorio histórico";
    this.gpu.setSelected(parts);this.showOil();this.schedule();
  }
  private showOil(){
    const parts=this.selectedKey?this.index.groups.get(this.selectedKey):null;
    if(!this.panelOpen||!parts||!this.selectedKey){el("oilDetails").hidden=true;return;}
    const year=+this.getDate().slice(0,4),items=this.petroleum.byTerritory.get(this.selectedKey)??[],ev=this.petroleum.evidence.get(this.selectedKey);
    el("oilName").textContent=parts[0].name;el("oilSummary").textContent=items.length+" zonas conocidas hasta "+year;
    el("oilEvidence").hidden=!ev;el("oilEvidence").textContent=ev?"Producción nacional documentada al menos desde "+ev.first+" (no equivale a la fecha del primer descubrimiento).":"";
    const list=el("oilList");list.replaceChildren();
    if(!items.length){const p=document.createElement("p");p.textContent=ev?"Hay producción documentada, pero no se identifica la zona concreta.":"No hay descubrimientos documentados para esta fecha.";list.append(p);}
    else{
      const sorted=items.slice().sort((x,z)=>(x.field.discovery??x.field.start??x.field.early??9999)-(z.field.discovery??z.field.start??z.field.early??9999)||x.field.name.localeCompare(z.field.name));
      const fragment=document.createDocumentFragment();
      for(const {field:a,assignment} of sorted){
        const row=document.createElement("article"),title=document.createElement("strong"),meta=document.createElement("small"),source=document.createElement("a");
        title.textContent=a.name;
        const discovered=a.discovery!==null&&a.discovery<=year?a.discovery:a.early!=null&&a.early<=year?"anterior a la partida":"sin fecha exacta";
        meta.textContent="Descubrimiento: "+discovered+(a.start!==null&&a.start<=year?" · Producción desde "+a.start:"")+(assignment==="country"?" · asignado por país de la fuente":"");
        source.textContent=a.source;source.href=a.url;source.target="_blank";source.rel="noopener noreferrer";row.append(title,meta,source);fragment.append(row);
      }
      list.append(fragment);
    }
    el("oilDetails").hidden=false;
  }
}
