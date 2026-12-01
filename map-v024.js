(async function(){
"use strict";
const $=id=>document.getElementById(id);
const fail=e=>{$("error").hidden=false;$("error").textContent="No se pudo cargar el mapa: "+e.message+". Recarga la página.";};
try{
 if(!window.d3||!window.topojson)throw Error("bibliotecas no disponibles");
 const W=1600,H=800,MAX=8,SEA="#34454e";
 const canvas=$("map"),ctx=canvas.getContext("2d",{alpha:false});
 if(!ctx||!window.Path2D)throw Error("Canvas 2D no disponible");
 const target=d3.select(canvas),hit=document.createElement("canvas").getContext("2d");
 const projection=d3.geoEquirectangular().scale(W/(2*Math.PI)).translate([W/2,H/2]).precision(.3);
 const path=d3.geoPath(projection).digits(2);
 const urls={
  world:"https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json",
  states:"https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json",
  regions:"https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_1_states_provinces_lines.geojson",
  physical:"https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_geography_regions_polys.geojson"
 };
 async function get(url){const res=await fetch(url);if(!res.ok)throw Error("HTTP "+res.status);return res.json();}
 function fix(f){
  const g=f.geometry;if(!g)return f;
  const orient=r=>d3.geoArea({type:"Polygon",coordinates:r})>2*Math.PI?r.map(a=>a.slice().reverse()):r;
  if(g.type==="Polygon")return {...f,geometry:{...g,coordinates:orient(g.coordinates)}};
  if(g.type==="MultiPolygon")return {...f,geometry:{...g,coordinates:g.coordinates.map(orient)}};
  return f;
 }
 const name=f=>f.properties?.name||f.properties?.Name||f.properties?.NAME||"Territorio";
 const palette=["#cbb587","#c2af8a","#b9b9a2","#aaa990","#d4c09a","#c4a482","#b0b8b1","#c5b7a3"];
 function fill(f){if(f.id==="010"||name(f)==="Antarctica")return "#d7dcda";let h=0;for(const c of (f.properties?.SUBJECTO||name(f)))h=(h*31+c.charCodeAt(0))>>>0;return palette[h%palette.length];}
 function tint(f){const c=String(f.properties?.featurecla||f.properties?.FEATURECLA||"").toLowerCase();
  if(/desert/.test(c))return "#d9b36b";if(/mountain|range|plateau|highland|upland/.test(c))return "#978574";if(/plain|lowland|basin|valley|depression|steppe/.test(c))return "#b8b58c";if(/ice|glacier/.test(c))return "#d7dcda";return null;}
 function record(f,color,withLabel=false){
  const d=path(f);if(!d)return null;
  const b=path.bounds(f);
  return {f,p:new Path2D(d),b,color,n:name(f),center:withLabel?path.centroid(f):null,area:withLabel?path.area(f):0};
 }
 const records=(features,color,labels=false)=>features.map(f=>record(f,color(f),labels)).filter(Boolean);
 let countries=[],regions=[],physical=[],states=[],land=null,national=null,stateLines=null,chosen=null,chosenState=false;
 let countryLabels=[],stateLabels=[],historical=true;
 let width=1,height=1,dpr=1,base=1,t=d3.zoomIdentity,moving=false,ready=false,raf=0,dirty=true;
 let cacheBase=null,cacheDetail=null,cacheScale=1,cacheDirty=true,cacheTimer=0;
 let frames=0,lastFPS=0,lastHUD=0,lastPaint=0;
 const full=[[0,0],[W,H]];
 const intersects=(b,v)=>b[1][0]>=v[0][0]&&b[0][0]<=v[1][0]&&b[1][1]>=v[0][1]&&b[0][1]<=v[1][1];
 function drawVectors(c,detail,view,scale){
  c.lineJoin="round";c.lineCap="round";
  if(historical&&land){c.fillStyle="#cbb587";c.fill(land.p);}
  for(const a of countries)if(intersects(a.b,view)){c.fillStyle=a.color;c.fill(a.p);}
  if(land&&physical.length){
   c.save();c.clip(land.p);c.globalAlpha=.8;
   for(const a of physical)if(intersects(a.b,view)){c.fillStyle=a.color;c.fill(a.p);}
   c.restore();
  }
  c.strokeStyle="#6c6252";c.lineWidth=.65/scale;
  if(detail&&!historical){
   for(const a of regions)if(intersects(a.b,view))c.stroke(a.p);
   if(stateLines&&intersects(stateLines.b,view))c.stroke(stateLines.p);
  }
  c.strokeStyle="#51483c";c.lineWidth=.7/scale;
  for(const a of countries)if(intersects(a.b,view))c.stroke(a.p);
  if(national){c.strokeStyle="#55483b";c.lineWidth=1.05/scale;c.stroke(national.p);}
 }
 function bitmap(detail){
  const b=document.createElement("canvas");
  b.width=Math.round(W*cacheScale);b.height=Math.round(H*cacheScale);
  const c=b.getContext("2d",{alpha:false});
  c.fillStyle=SEA;c.fillRect(0,0,b.width,b.height);
  c.setTransform(cacheScale,0,0,cacheScale,0,0);
  drawVectors(c,detail,full,cacheScale);
  return b;
 }
 function rebuild(){
  if(!ready||moving||!cacheDirty)return;
  // Two bounded snapshots, reused during movement; vector detail returns at rest.
  cacheScale=Math.min(2,Math.max(1,width*dpr/W*1.5));
  if(cacheBase){cacheBase.width=0;cacheBase.height=0;}
  if(cacheDetail){cacheDetail.width=0;cacheDetail.height=0;}
  cacheBase=bitmap(false);cacheDetail=bitmap(true);cacheDirty=false;
 }
 function queueCache(){
  cacheDirty=true;clearTimeout(cacheTimer);
  cacheTimer=setTimeout(()=>{if(!moving){rebuild();schedule();}},100);
 }
 function visible(){
  const s=base*t.k;
  return [[Math.max(0,-t.x/s),Math.max(0,-t.y/s)],[Math.min(W,(width-t.x)/s),Math.min(H,(height-t.y)/s)]];
 }
 const OIL=window.CrudoOil,COVER=window.CrudoCoverage;
 let oilRows=[],oilYear=null,oilLoading=false,oilLoaded=false;
 let territoryGroups=new Map(),territoryGrid=new Map(),ownerCache=new Map(),recordKeys=new Map(),countryTerritories=new Map(),oilEvidence=new Map();
 let selectedKey=null,selectedPoint=null,oilPanelOpen=false,oilByTerritory=new Map();
 const CELL=40;
 function territoryKey(a,i){
  const n=String(a.f.properties?.Name??a.f.properties?.NAME??a.f.properties?.name??"").trim();
  return !n||n==="Territorio sin nombre"?"unnamed:"+i:"name:"+n;
 }
 function indexTerritories(){
  territoryGroups=new Map();territoryGrid=new Map();ownerCache=new Map();recordKeys=new Map();countryTerritories=new Map();
  countries.forEach((a,i)=>{
   const key=territoryKey(a,i);
   recordKeys.set(a,key);
   let group=territoryGroups.get(key);
   if(!group){group={key,name:a.n,parts:[]};territoryGroups.set(key,group);}
   group.parts.push(a);
   const [[x0,y0],[x1,y1]]=a.b;
   if(![x0,y0,x1,y1].every(Number.isFinite))return;
   for(let y=Math.max(0,Math.floor(y0/CELL));y<=Math.min(Math.floor(H/CELL),Math.floor(y1/CELL));y++){
    for(let x=Math.max(0,Math.floor(x0/CELL));x<=Math.min(Math.floor(W/CELL),Math.floor(x1/CELL));x++){
     const k=x+":"+y;let cell=territoryGrid.get(k);
     if(!cell){cell=[];territoryGrid.set(k,cell);}cell.push(a);
    }
   }
  });
  for(const g of territoryGroups.values()){const code=COVER.code(g.name);if(!code)continue;if(!countryTerritories.has(code))countryTerritories.set(code,[]);countryTerritories.get(code).push(g.key);}
  // Keep the selected geographic location, even when its political owner changes.
  if(selectedPoint){const rec=territoryAt(selectedPoint[0],selectedPoint[1]);chosen=rec;selectedKey=rec?recordKeys.get(rec):null;}
  else if(selectedKey&&territoryGroups.has(selectedKey))chosen=territoryGroups.get(selectedKey).parts[0];
  else {selectedKey=null;chosen=null;}
  $("selection").textContent=chosen?chosen.n:"Selecciona un territorio histórico";
  refreshOil(true);
 }
 function territoryAt(x,y){
  const cell=territoryGrid.get(Math.floor(x/CELL)+":"+Math.floor(y/CELL));
  return cell?at(cell,x,y):null;
 }
 function owner(a){
  if(ownerCache.has(a.id))return ownerCache.get(a.id);
  const rec=territoryAt(a.xy[0],a.xy[1]);
  let key=rec?recordKeys.get(rec):null;
  const code=COVER.code(a.country),matches=code?countryTerritories.get(code):null;
  // Offshore / out-of-polygon sites use the documented country only if a unique matching polity exists in this snapshot.
  if(!key&&matches?.length===1){key=matches[0];a.assignment="country";}else a.assignment="geometry";
  ownerCache.set(a.id,key);return key;
 }
 function refreshOil(force=false){
  if(!period||!timeline||timeline.period(gameDate)!==period){
   if(oilPanelOpen){$("oilSummary").textContent="Actualizando fronteras históricas…";$("oilList").replaceChildren();}
   return;
  }
  const y=Number(gameDate.slice(0,4));
  if(!force&&oilYear===y)return;
  oilYear=y;oilByTerritory=new Map();oilEvidence=new Map();let known=0,unassigned=0;
  for(const a of oilRows){
   const state=OIL.phase(a,y,false);if(!state)continue;
   known++;
   const key=owner(a);
   if(!key){unassigned++;continue;}
   let list=oilByTerritory.get(key);
   if(!list){list=[];oilByTerritory.set(key,list);}
   list.push({a,state});
  }
  for(const [code,country,first] of COVER.national){
   if(first>y)continue;
   const keys=countryTerritories.get(code);if(!keys||keys.length!==1)continue;
   const key=keys[0];
   oilEvidence.set(key,{country,first});
   if(!oilByTerritory.has(key))oilByTerritory.set(key,[]);
  }
  $("oilCount").textContent=oilByTerritory.size+" territorios · "+(known-unassigned)+" zonas asignadas";
  $("oilUnassigned").textContent=unassigned?unassigned+" sin frontera asignable":"";
  if(oilPanelOpen)showTerritoryOil();
  schedule();
 }
 function setOilRows(rows){oilRows=COVER.merge(rows).map(a=>({...a,xy:projection([a.lon,a.lat])}));ownerCache.clear();refreshOil(true);}
 async function loadOil(){
  if(oilLoading)return;
  oilLoading=true;$("oilRetry").hidden=true;$("oilStatus").textContent="Descargando catálogo GEM…";
  try{
   await OIL.load((rows,ok,total)=>{
    setOilRows(rows);oilLoaded=ok===total;
    $("oilStatus").textContent=ok===total?"GEM + catálogo histórico":ok?"GEM parcial + catálogo histórico":"Catálogo histórico local · 619 campos gigantes";
    $("oilRetry").hidden=oilLoaded;
   });
  }catch(err){$("oilStatus").textContent="Catálogo externo no disponible";$("oilRetry").hidden=false;}
  finally{oilLoading=false;}
 }
 function initOil(){
  setOilRows(OIL.local);$("oilRetry").onclick=loadOil;
  $("oilClose").onclick=()=>{oilPanelOpen=false;$("oilDetails").hidden=true;};
  loadOil();
 }
 function drawOilBorders(c,view,s){
  c.save();
  c.strokeStyle="#111213";c.lineWidth=3.0/s;c.lineJoin="round";c.lineCap="round";
  for(const key of oilByTerritory.keys()){
   const group=territoryGroups.get(key);if(!group)continue;
   for(const a of group.parts)if(intersects(a.b,view))c.stroke(a.p);
  }
  c.restore();
 }
 function drawSelection(c,view,s){
  const group=territoryGroups.get(selectedKey);
  if(!group)return;
  c.save();c.fillStyle="rgba(238,180,69,.20)";c.strokeStyle="#dba23d";c.lineWidth=1.5/s;
  for(const a of group.parts)if(intersects(a.b,view)){c.fill(a.p);c.stroke(a.p);}
  c.restore();
 }
 function showTerritoryOil(){
  const group=territoryGroups.get(selectedKey);
  if(!oilPanelOpen||!group){$("oilDetails").hidden=true;return;}
  const y=Number(gameDate.slice(0,4)),items=oilByTerritory.get(selectedKey)||[];
  $("oilName").textContent=group.name;
  $("oilSummary").textContent=items.length+" zonas conocidas hasta "+y;
  const ev=oilEvidence.get(selectedKey);$("oilEvidence").hidden=!ev;$("oilEvidence").textContent=ev?"Producción nacional documentada al menos desde "+ev.first+" (serie histórica; no equivale a la fecha del primer descubrimiento).":"";
  const list=$("oilList");list.replaceChildren();
  if(!items.length){
   const p=document.createElement("p");p.textContent=ev?"Hay producción documentada, pero el catálogo todavía no identifica la zona concreta.":"No hay descubrimientos documentados en el catálogo para este territorio y esta fecha.";list.append(p);
  }else{
   const ordered=items.slice().sort((x,z)=>(x.a.discovery??x.a.start??x.a.early??9999)-(z.a.discovery??z.a.start??z.a.early??9999)||x.a.name.localeCompare(z.a.name));
   const fragment=document.createDocumentFragment();
   for(const {a,state} of ordered){
    const row=document.createElement("article"),title=document.createElement("strong"),meta=document.createElement("small"),source=document.createElement("a");
    title.textContent=a.name;
    const discovered=a.discovery!=null&&a.discovery<=y?a.discovery:a.early!=null&&a.early<=y?"anterior a la partida":"sin fecha exacta";
    const production=a.start!=null&&a.start<=y?" · Producción desde "+a.start:"";
    meta.textContent="Descubrimiento: "+discovered+production+(a.assignment==="country"?" · asignado por país de la fuente":"");
    source.textContent=a.source;source.href=a.url;source.target="_blank";source.rel="noopener noreferrer";
    row.append(title,meta,source);fragment.append(row);
   }
   list.append(fragment);
  }
  $("oilDetails").hidden=false;
 }
 function drawLabels(c,detail,s){
  const occupied=[];let count=0;
  const sets=detail&&t.k>=3&&!historical?[stateLabels,countryLabels]:[countryLabels];
  for(const set of sets){
   const state=set===stateLabels;
   c.font=(state?"500 ":"650 ")+(state?11:12)+"px system-ui,sans-serif";
   c.textAlign="center";c.textBaseline="middle";
   c.fillStyle=state?"#453d31":"#302a22";c.strokeStyle="#e7d8b9";c.lineWidth=2;
   for(const a of set){
    if(count>=90)break;
    if(a.area*t.k*t.k<(state?480:t.k<1.6?620:400))continue;
    const x=a.center[0]*s+t.x,y=a.center[1]*s+t.y;
    if(x<12||x>width-12||y<8||y>height-8)continue;
    const half=c.measureText(a.n).width/2+4,b=[x-half,y-8,x+half,y+8];
    if(occupied.some(o=>o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]))continue;
    occupied.push(b);c.strokeText(a.n,x,y);c.fillText(a.n,x,y);count++;
   }
  }
 }
 function paint(now){
  raf=0;if(!ready)return;
  const s=base*t.k,detail=t.k>=1.6;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=SEA;ctx.fillRect(0,0,width,height);
  ctx.save();ctx.translate(t.x,t.y);ctx.scale(s,s);
  const cached=detail?cacheDetail:cacheBase;
  if(moving&&cached&&!cacheDirty){
   // Crop the snapshot to the visible area rather than rasterizing all polygons.
   const v=visible(),x=v[0][0],y=v[0][1],w=v[1][0]-x,h=v[1][1]-y;
   if(w>0&&h>0){const r=cached.width/W;ctx.drawImage(cached,x*r,y*r,w*r,h*r,x,y,w,h);}
  }else drawVectors(ctx,detail,visible(),s);
  const view=visible();drawSelection(ctx,view,s);drawOilBorders(ctx,view,s);
  ctx.restore();
  drawLabels(ctx,detail,s);
  if(moving){
   if(lastPaint&&now-lastPaint>250){frames=0;lastFPS=now;}
   frames++;if(!lastFPS)lastFPS=now;
   if(now-lastFPS>=600){$("fps").textContent="FPS: "+Math.round(frames*1000/(now-lastFPS));frames=0;lastFPS=now;}
  }
  lastPaint=now;
  if(!moving||now-lastHUD>=180){
   $("zoom").textContent="Zoom "+t.k.toFixed(1)+"×";
   $("plus").disabled=t.k>=MAX-.001;$("minus").disabled=t.k<=1.001;lastHUD=now;
  }
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(paint);}
 const zoom=d3.zoom().scaleExtent([1,MAX]).extent(()=>[[0,0],[width,height]]).translateExtent([[0,0],[width,height]])
  .filter(e=>!e.ctrlKey||e.type==="wheel")
  .on("start",()=>{moving=true;frames=0;lastFPS=0;lastPaint=0;})
  .on("zoom",e=>{t=e.transform;schedule();})
  .on("end",()=>{moving=false;schedule();if(cacheDirty)queueCache();});
 target.call(zoom).on("dblclick.zoom",null);
 function resize(){
  const box=canvas.parentElement.getBoundingClientRect();
  const oldWidth=width,oldHeight=height,oldBase=base;
  const center=[(oldWidth/2-t.x)/(oldBase*t.k),(oldHeight/2-t.y)/(oldBase*t.k)];
  width=Math.max(1,Math.floor(Math.min(box.width,box.height*2)));height=width/2;base=width/W;
  dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.style.width=width+"px";canvas.style.height=height+"px";
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  zoom.translateExtent([[0,0],[width,height]]);
  const k=t.k,x=Math.max(width*(1-k),Math.min(0,width/2-center[0]*base*k)),y=Math.max(height*(1-k),Math.min(0,height/2-center[1]*base*k));
  target.call(zoom.transform,d3.zoomIdentity.translate(x,y).scale(k));
  queueCache();schedule();
 }
 new ResizeObserver(resize).observe(canvas.parentElement);resize();
 function animate(fn,...args){if(ready)target.interrupt().transition().duration(180).call(fn,...args);}
 $("plus").onclick=()=>animate(zoom.scaleBy,1.5);
 $("minus").onclick=()=>animate(zoom.scaleBy,1/1.5);
 $("reset").onclick=()=>animate(zoom.transform,d3.zoomIdentity);
 $("usa").onclick=()=>{const p=projection([-98,39]),k=5;
  const x=Math.max(width*(1-k),Math.min(0,width/2-p[0]*base*k)),y=Math.max(height*(1-k),Math.min(0,height/2-p[1]*base*k));
  animate(zoom.transform,d3.zoomIdentity.translate(x,y).scale(k));
 };
 function at(list,x,y){for(let i=list.length-1;i>=0;i--){const a=list[i];if(x>=a.b[0][0]&&x<=a.b[1][0]&&y>=a.b[0][1]&&y<=a.b[1][1]&&hit.isPointInPath(a.p,x,y))return a;}return null;}
 target.on("click.select",event=>{
  if(!ready||event.defaultPrevented)return;
  const p=d3.pointer(event,canvas),x=(p[0]-t.x)/(base*t.k),y=(p[1]-t.y)/(base*t.k);
  chosen=territoryAt(x,y);selectedKey=chosen?recordKeys.get(chosen):null;
  selectedPoint=chosen?[x,y]:null;oilPanelOpen=!!chosen;
  $("selection").textContent=chosen?chosen.n:"Selecciona un territorio histórico";
  showTerritoryOil();schedule();
 });

 const HST=window.CrudoHistory;
 let gameDate=HST.MIN,period=null,timeline=null,loadingHistory=false,renderRequest=0,pendingPeriod=null;
 let rate=0,clockFrame=0,lastClock=null,dayCredit=0,historyError=false;
 let compiled=new WeakMap();
 function stop(){
  rate=0;dayCredit=0;lastClock=null;
  if(clockFrame)cancelAnimationFrame(clockFrame);clockFrame=0;controls();
 }
 function controls(){
  const date=$("year");date.textContent=gameDate.split("-").reverse().join("/");date.dateTime=gameDate;
  const disabled=!period||!timeline||timeline.period(gameDate)!==period||pendingPeriod!==null||historyError||gameDate>=HST.MAX;
  $("play").disabled=disabled;$("fast").disabled=disabled;
  for(const [id,value] of [["pause",0],["play",30],["fast",90]])$(id).setAttribute("aria-pressed",String(rate===value));
 }
 function notify(changed){window.dispatchEvent(new CustomEvent("crudo:year",{detail:{year:+gameDate.slice(0,4),date:gameDate,borderDate:period,bordersChanged:changed}}));}
 function applyDate(value){
  gameDate=HST.iso(value);controls();refreshOil();notify(false);syncBorders();return true;
 }
 function describe(){
  if(!period)return loadingHistory?"Descargando fronteras históricas":"Fronteras históricas aún no disponibles";
  return timeline?.approximate?"Mapa histórico de "+period.slice(0,4)+" (reconstrucción)":"Último cambio: "+period.split("-").reverse().join("/");
 }
 async function syncBorders(){
  if(!timeline)return;
  const p=timeline.period(gameDate);
  if(p===period){if(pendingPeriod!==null){renderRequest++;pendingPeriod=null;}$("borderYear").textContent=describe();return;}
  if(p===pendingPeriod)return;
  const id=++renderRequest;pendingPeriod=p;
  $("borderYear").textContent="Cargando fronteras de "+p+"…";
  try{
   const features=await timeline.at(gameDate);
   if(id!==renderRequest)return;
   const rec=[];
   for(const f of features){
    if(!["Polygon","MultiPolygon"].includes(f.geometry?.type))continue;
    let a=compiled.get(f);
    if(!a){const g=fix(f);a=record(g,fill(g),true);if(a)compiled.set(f,a);}
    if(a)rec.push(a);
   }
   if(!rec.length)throw Error("Mapa sin territorios");
   countries=rec;countryLabels=sortedLabels(countries,8);
   historical=true;national=null;chosenState=false;
   period=p;pendingPeriod=null;historyError=false;$("retryHistory").hidden=true;controls();indexTerritories();
   if(cacheBase){cacheBase.width=0;cacheBase.height=0;cacheBase=null;}
   if(cacheDetail){cacheDetail.width=0;cacheDetail.height=0;cacheDetail=null;}
   queueCache();schedule();$("borderYear").textContent=describe();notify(true);
   const upcoming=timeline.next(p);if(upcoming)timeline.at(upcoming).catch(()=>{});
  }catch(err){
   if(id!==renderRequest)return;
   pendingPeriod=null;historyError=true;stop();
   $("borderYear").textContent="Error de mapa "+p+" · "+(period?"se muestra "+period:"sin fronteras históricas");
   $("retryHistory").hidden=false;window.dispatchEvent(new Event("crudo:map-error"));console.warn("CRUDO borders",err);
  }
 }
 // Monotonic elapsed time, in thousandths of a simulated day.
 function tick(now){
  clockFrame=0;
  if(!rate)return;
  if(gameDate>=HST.MAX){stop();return;}
  if(lastClock===null)lastClock=now;
  const elapsed=Math.max(0,Math.min(250,now-lastClock));lastClock=now;
  if(!timeline||pendingPeriod!==null||!period||historyError||document.hidden){dayCredit=0;}
  else{
   dayCredit+=elapsed*rate;
   while(dayCredit+1e-7>=1000&&rate&&gameDate<HST.MAX){
    dayCredit=Math.max(0,dayCredit-1000);
    applyDate(HST.shift(gameDate,1));
    if(pendingPeriod!==null||historyError){dayCredit=0;break;}
   }
  }
  if(gameDate>=HST.MAX){stop();return;}
  if(rate)clockFrame=requestAnimationFrame(tick);
 }
 function play(value){
  if(!period||!timeline||timeline.period(gameDate)!==period||pendingPeriod!==null||historyError||gameDate>=HST.MAX||rate===value)return;
  rate=value;lastClock=performance.now();dayCredit=0;controls();
  if(!clockFrame)clockFrame=requestAnimationFrame(tick);
 }
 async function loadHistory(){
  if(loadingHistory)return;
  loadingHistory=true;$("retryHistory").hidden=true;
  $("borderYear").textContent="Cargando historia · calendario disponible";
  try{
   timeline=await HST.init();
   period=null;pendingPeriod=null;renderRequest++;compiled=new WeakMap();syncBorders();
  }catch(err){
   $("borderYear").textContent="Historia no disponible · reintentar";
   $("retryHistory").hidden=false;window.dispatchEvent(new Event("crudo:map-error"));console.warn("CRUDO history",err);
  }finally{loadingHistory=false;}
 }
 function initCalendar(){
  $("pause").onclick=stop;$("play").onclick=()=>play(30);$("fast").onclick=()=>play(90);
  document.addEventListener("visibilitychange",()=>{lastClock=performance.now();dayCredit=0;});
  $("retryHistory").onclick=()=>{if(timeline){$("retryHistory").hidden=true;syncBorders();}else loadHistory();};
  window.CrudoCalendar={newGame:(date=HST.MIN)=>{stop();const next=HST.iso(date);selectedKey=null;selectedPoint=null;chosen=null;oilPanelOpen=false;$("oilDetails").hidden=true;$("selection").textContent="Selecciona un territorio histórico";historyError=false;if(timeline&&timeline.period(next)!==period){renderRequest++;pendingPeriod=null;period=null;countries=[];countryLabels=[];indexTerritories();oilByTerritory=new Map();oilEvidence=new Map();$("oilCount").textContent="Cargando territorios…";$("oilUnassigned").textContent="";queueCache();}applyDate(next);if(!timeline&&!loadingHistory)loadHistory();target.interrupt();target.call(zoom.transform,d3.zoomIdentity);schedule();return true;},setYear:y=>{stop();return applyDate(+y);},setDate:d=>{stop();return applyDate(d);},getYear:()=>+gameDate.slice(0,4),getDate:()=>gameDate,getBorderDate:()=>period,pause:stop,play:()=>play(30),fast:()=>play(90)};
  controls();loadHistory();window.dispatchEvent(new Event("crudo:calendar-ready"));
 }
 function sortedLabels(list,min){return list.filter(a=>a.n!=="Antarctica"&&a.area>=min&&a.center&&Number.isFinite(a.center[0])).sort((a,b)=>b.area-a.area);}
 // Fetch optional layers concurrently; the national map is usable first.
 const optional=Promise.allSettled([Promise.resolve(null),Promise.resolve(null),get(urls.physical)]);
 const data=await get(urls.world);
 countries=[]; // Do not display modern political borders in the 1866 game.
 countryLabels=sortedLabels(countries,8);
 land=record(topojson.feature(data,data.objects.land),null);
 national=null;
 ready=true;rebuild();schedule();initOil();initCalendar();
 $("status").textContent="Base geográfica lista · cargando colores…";
 const [us,regional,geo]=await optional;
 let missing=[];
 if(geo.status==="fulfilled")physical=records(geo.value.features.map(fix).filter(f=>tint(f)),tint);else missing.push("colores físicos");
 if(regional.status==="fulfilled"&&regional.value)regions=records(regional.value.features.filter(f=>!["USA","United States of America","United States"].includes(f.properties?.adm0_a3)&&!["United States of America","United States"].includes(f.properties?.admin)),()=>null);else if(regional.status==="rejected")missing.push("fronteras regionales");
 if(us.status==="fulfilled"&&us.value){
  const u=us.value;
  states=records(topojson.feature(u,u.objects.states).features.map(fix),()=>null,true);stateLabels=sortedLabels(states,2);
  stateLines=record(topojson.mesh(u,u.objects.states,(a,b)=>a!==b),null);
 }else if(us.status==="rejected")missing.push("estados de EE. UU.");
 queueCache();schedule();
 $("status").textContent=missing.length?"Mapa listo · no disponible: "+missing.join(", "):"Mapa listo · Canvas 2D";
}catch(e){console.error(e);fail(e);}
})();