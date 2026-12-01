(async function(){
"use strict";
const $=id=>document.getElementById(id);
const fail=e=>{$("error").hidden=false;$("error").textContent="No se pudo cargar el mapa: "+e.message+". Recarga la página.";};
try{
 if(!window.d3||!window.topojson)throw Error("bibliotecas no disponibles");
 const W=1600,H=800,MAX=8,SEA="#91b9cd";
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
 const palette=["#d9d9b6","#d9cdb5","#d4d9bd","#c9d6c3","#ded7bd","#e0cebc","#cbd8cf","#d9d1c5"];
 function fill(f){if(f.id==="010"||name(f)==="Antarctica")return "#e5e9e9";let h=0;for(const c of (f.properties?.SUBJECTO||name(f)))h=(h*31+c.charCodeAt(0))>>>0;return palette[h%palette.length];}
 function tint(f){const c=String(f.properties?.featurecla||f.properties?.FEATURECLA||"").toLowerCase();
  if(/desert/.test(c))return "#dfc899";if(/mountain|range|plateau|highland|upland/.test(c))return "#b3a08d";if(/plain|lowland|basin|valley|depression|steppe/.test(c))return "#c2d1ae";if(/ice|glacier/.test(c))return "#e5e9e9";return null;}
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
  if(historical&&land){c.fillStyle="#d9d9b6";c.fill(land.p);}
  for(const a of countries)if(intersects(a.b,view)){c.fillStyle=a.color;c.fill(a.p);}
  if(land&&physical.length){
   c.save();c.clip(land.p);c.globalAlpha=.8;
   for(const a of physical)if(intersects(a.b,view)){c.fillStyle=a.color;c.fill(a.p);}
   c.restore();
  }
  c.strokeStyle="#506264";c.lineWidth=.65/scale;
  if(detail&&!historical){
   for(const a of regions)if(intersects(a.b,view))c.stroke(a.p);
   if(stateLines&&intersects(stateLines.b,view))c.stroke(stateLines.p);
  }
  c.strokeStyle="#374a4b";c.lineWidth=.7/scale;
  for(const a of countries)if(intersects(a.b,view))c.stroke(a.p);
  if(national){c.strokeStyle="#344548";c.lineWidth=1.05/scale;c.stroke(national.p);}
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
 const OIL=window.CrudoOil;
 let oilRows=[],oilActive=[],oilYear=null,oilMode="",oilGroups=[],oilSelected=null,oilLoaded=false,oilLoading=false;
 function refreshOil(force=false){
  const y=Number(gameDate.slice(0,4)),mode=$("oilMode").value;
  if(!force&&oilYear===y&&oilMode===mode)return;
  oilYear=y;oilMode=mode;
  oilActive=mode==="off"?[]:oilRows.flatMap(a=>{const state=OIL.phase(a,y,mode==="all");return state?[{a,state}]:[];});
  $("oilCount").textContent=oilActive.length+" / "+oilRows.length+" zonas";
  if(oilSelected&&!oilActive.some(o=>o.a.id===oilSelected.id)){oilSelected=null;$("oilDetails").hidden=true;}
  schedule();
 }
 function setOilRows(rows){oilRows=rows.map(a=>({...a,xy:projection([a.lon,a.lat])}));refreshOil(true);}
 async function loadOil(){
  if(oilLoading)return;
  oilLoading=true;$("oilRetry").hidden=true;$("oilStatus").textContent="Descargando catálogo GEM…";
  try{
   await OIL.load((rows,ok,total)=>{
    setOilRows(rows);oilLoaded=ok===total;
    $("oilStatus").textContent=ok===total?"GEM · catálogo cargado":ok?"GEM parcial · "+ok+"/"+total+" fuentes":"Solo referencias históricas locales";
    $("oilRetry").hidden=oilLoaded;
   });
  }catch(err){$("oilStatus").textContent="Catálogo externo no disponible";$("oilRetry").hidden=false;}
  finally{oilLoading=false;}
 }
 function initOil(){
  setOilRows(OIL.local);$("oilMode").onchange=()=>refreshOil(true);
  $("oilRetry").onclick=loadOil;loadOil();
 }
 function drawOil(c,s){
  oilGroups=[];
  if(!oilActive.length)return;
  const cell=t.k<2?24:t.k<5?17:12,groups=new Map();
  for(const entry of oilActive){
   const a=entry.a,x=a.xy[0]*s+t.x,y=a.xy[1]*s+t.y;
   if(x< -8||y< -8||x>width+8||y>height+8)continue;
   const key=Math.floor(x/cell)+":"+Math.floor(y/cell);
   let g=groups.get(key);if(!g){g={x:0,y:0,items:[],rank:0};groups.set(key,g);}
   g.x+=x;g.y+=y;g.items.push(entry);
   g.rank=Math.max(g.rank,({exploited:4,historic:4,discovered:3,undated:2,future:1})[entry.state]||0);
  }
  c.save();c.textAlign="center";c.textBaseline="middle";c.font="600 10px system-ui";
  for(const g of groups.values()){
   const n=g.items.length;g.x/=n;g.y/=n;
   const r=n===1?4:Math.min(11,6+Math.log2(n)*1.3);g.r=r;
   c.beginPath();c.arc(g.x,g.y,r,0,Math.PI*2);
   c.fillStyle=g.rank===4?"#32271d":g.rank===3?"#d18b26":g.rank===2?"#88949c":"#a8b1b8";
   c.fill();c.strokeStyle="#fff1d2";c.lineWidth=1.1;c.stroke();
   if(n>1){c.fillStyle="#fff";c.fillText(String(n),g.x,g.y+.2);}
   oilGroups.push(g);
  }
  if(oilSelected){const p=oilSelected.xy;c.strokeStyle="#ffd36a";c.lineWidth=2;c.beginPath();c.arc(p[0]*s+t.x,p[1]*s+t.y,8,0,Math.PI*2);c.stroke();}
  c.restore();
 }
 function showOil(g){
  const details=$("oilDetails"),select=$("oilPick");
  select.replaceChildren();
  for(const e of g.items){const o=document.createElement("option");o.value=e.a.id;o.textContent=e.a.name;select.append(o);}
  function choose(){
   const e=g.items.find(x=>x.a.id===select.value)||g.items[0],a=e.a;oilSelected=a;
   $("oilName").textContent=a.name;
   $("oilMeta").textContent=(a.country||"País no indicado")+" · "+a.lat.toFixed(2)+"°, "+a.lon.toFixed(2)+"°";
   $("oilDates").textContent="Descubrimiento: "+(a.discovery??"sin fecha")+" · Inicio de producción: "+(a.start??"sin fecha");
   $("oilPhase").textContent=({exploited:"Producción iniciada históricamente (sin cierre histórico confirmado)",historic:"Explotación histórica documentada antes del inicio",discovered:"Descubierto · inicio de producción desconocido o posterior",future:"Aún no descubierto según la fecha registrada",undated:"Cronología desconocida"})[e.state];
   $("oilCurrent").textContent=a.status?"Estado según catálogo actual GEM: "+a.status:"Estado actual no confirmado";
   const link=$("oilSource");link.textContent=a.source;link.href=a.url;details.hidden=false;schedule();
  }
  select.onchange=choose;choose();
 }
 function clickOil(p){
  let best=null,dist=Infinity;
  for(const g of oilGroups){const d=Math.hypot(p[0]-g.x,p[1]-g.y);if(d<=Math.max(9,g.r+3)&&d<dist){best=g;dist=d;}}
  if(!best)return false;showOil(best);return true;
 }
 function drawLabels(c,detail,s){
  const occupied=[];let count=0;
  const sets=detail&&t.k>=3&&!historical?[stateLabels,countryLabels]:[countryLabels];
  for(const set of sets){
   const state=set===stateLabels;
   c.font=(state?"500 ":"650 ")+(state?11:12)+"px system-ui,sans-serif";
   c.textAlign="center";c.textBaseline="middle";
   c.fillStyle=state?"#4a4b43":"#25373b";c.strokeStyle="#f5f2e3";c.lineWidth=2;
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
  if(chosen){ctx.strokeStyle="#ffcf64";ctx.lineWidth=2.5/s;ctx.stroke(chosen.p);}
  ctx.restore();
  drawLabels(ctx,detail,s);drawOil(ctx,s);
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
  const p=d3.pointer(event,canvas);if(clickOil(p))return;oilSelected=null;$("oilDetails").hidden=true;
  const x=(p[0]-t.x)/(base*t.k),y=(p[1]-t.y)/(base*t.k);
  const st=t.k>=1.6&&!historical?at(states,x,y):null;chosen=st||at(countries,x,y);chosenState=!!st;
  $("selection").textContent=chosen?chosen.n+(chosenState?" · EE. UU.":""):"Selecciona un país o estado";
  schedule();
 });

 const HST=window.CrudoHistory;
 let gameDate=HST.MIN,period=null,timer=null,timeline=null,loadingHistory=false,renderRequest=0,pendingPeriod=null;
 let compiled=new WeakMap();
 function stop(){clearInterval(timer);timer=null;$("play").textContent="Avanzar";}
 function controls(){
  $("year").textContent=gameDate.split("-").reverse().join("/");
  $("yearSlider").value=gameDate.slice(0,4);$("dateInput").value=gameDate;
  $("prevYear").disabled=gameDate<=HST.MIN;
  $("nextYear").disabled=gameDate>=HST.MAX;
  $("play").disabled=!period||(gameDate>=HST.MAX&&timer===null);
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
   historical=true;national=null;chosen=null;chosenState=false;
   $("selection").textContent="Selecciona un territorio histórico";
   period=p;pendingPeriod=null;$("retryHistory").hidden=true;controls();
   if(cacheBase){cacheBase.width=0;cacheBase.height=0;cacheBase=null;}
   if(cacheDetail){cacheDetail.width=0;cacheDetail.height=0;cacheDetail=null;}
   queueCache();schedule();$("borderYear").textContent=describe();notify(true);
   const upcoming=timeline.next(p);if(upcoming)timeline.at(upcoming).catch(()=>{});
  }catch(err){
   if(id!==renderRequest)return;
   pendingPeriod=null;stop();controls();
   $("borderYear").textContent="Error de mapa "+p+" · "+(period?"se muestra "+period:"sin fronteras históricas");
   $("retryHistory").hidden=false;console.warn("CRUDO borders",err);
  }
 }
 function tick(){
  if(gameDate>=HST.MAX){stop();controls();return;}
  // Once a historical source is ready, do not skip a transition while its map loads.
  if(!timeline||pendingPeriod!==null||period===null)return;
  const proposed=HST.shift(gameDate,Number($("speed").value)),change=timeline?.next(gameDate);
  applyDate(change&&change<=proposed?change:proposed);
 }
 function play(){
  if(timer!==null){stop();controls();return;}
  if(!period||gameDate>=HST.MAX)return;
  $("play").textContent="Pausa";timer=setInterval(tick,250);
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
   $("retryHistory").hidden=false;console.warn("CRUDO history",err);
  }finally{loadingHistory=false;}
 }
 function initCalendar(){
  $("yearSlider").disabled=false;$("dateInput").disabled=false;
  $("play").onclick=play;
  $("prevYear").onclick=()=>{stop();applyDate(HST.shift(gameDate,-30));};
  $("nextYear").onclick=()=>{stop();applyDate(HST.shift(gameDate,30));};
  $("yearSlider").oninput=()=>{stop();applyDate($("yearSlider").value+"-01-01");};
  $("dateInput").onchange=()=>{stop();if($("dateInput").value)applyDate($("dateInput").value);};
  $("retryHistory").onclick=()=>{if(timeline){$("retryHistory").hidden=true;syncBorders();}else loadHistory();};
  window.CrudoCalendar={setYear:y=>applyDate(+y),setDate:applyDate,getYear:()=>+gameDate.slice(0,4),getDate:()=>gameDate,getBorderDate:()=>period,pause:stop};
  controls();loadHistory();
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