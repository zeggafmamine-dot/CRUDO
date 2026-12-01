/* CShapes 2.0, Schvitz et al. (2022), CC BY-NC-SA 4.0.
   https://icr.ethz.ch/data/cshapes/ — noncommercial prototype only. */
(function(root){
"use strict";
const min=1900,max=2019,MIN="1900-01-01",MAX="2019-12-31";
const API="https://demo.ldproxy.net/cshapes/collections/boundary/items";
const DAY=86400000;
function iso(v){
 if(typeof v==="number"||/^\d{4}$/.test(String(v)))v=String(v)+"-01-01";
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error("Fecha no válida");
 const n=Date.parse(v+"T00:00:00Z");
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==v)throw Error("Fecha no válida");
 return v<MIN?MIN:v>MAX?MAX:v;
}
function shift(v,days){return iso(new Date(Date.parse(iso(v)+"T00:00:00Z")+days*DAY).toISOString().slice(0,10));}
function nextDay(v){return new Date(Date.parse(v+"T00:00:00Z")+DAY).toISOString().slice(0,10);}
function dateValue(v){
 const s=String(v||"").slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s)))throw Error("Fecha de fuente no válida");
 return s;
}
function build(features){
 const entries=[],changes=new Set([MIN]);
 for(const f of features){
  const p=f.properties||{};
  if(!["Polygon","MultiPolygon"].includes(f.geometry?.type))continue;
  const start=dateValue(p.gwsdate??p.GWSDATE??p.startdate??p.STARTDATE);
  const end=dateValue(p.gwedate??p.GWEDATE??p.enddate??p.ENDDATE);
  if(end<start)throw Error("Intervalo histórico invertido");
  if(end<MIN||start>MAX)continue;
  entries.push({start,end,f:{...f,properties:{...p,name:p.name??p.NAME??p.cntry_name??p.CNTRY_NAME??"Territorio"}}});
  if(start>=MIN&&start<=MAX)changes.add(start);
  const after=nextDay(end);if(after>=MIN&&after<=MAX)changes.add(after);
 }
 if(!entries.length)throw Error("No hay geometrías históricas válidas");
 const dates=[...changes].sort();
 function period(v){v=iso(v);let l=0,r=dates.length;while(l+1<r){const m=(l+r)>>1;if(dates[m]<=v)l=m;else r=m;}return dates[l];}
 return {dates,period,at(v){v=iso(v);return entries.filter(e=>e.start<=v&&v<=e.end).map(e=>e.f);},next(v){v=iso(v);return dates.find(d=>d>v)||null;}};
}
let pending=null;
async function request(url){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
 try{const r=await fetch(url,{headers:{Accept:"application/geo+json, application/json"},signal:controller.signal});if(!r.ok)throw Error("HTTP "+r.status);const data=await r.json();if(data.type!=="FeatureCollection"||!Array.isArray(data.features))throw Error("GeoJSON no válido");return data;}
 finally{clearTimeout(timeout);}
}
function init(onProgress=()=>{}){
 if(pending)return pending;
 pending=(async()=>{
  // Prefer locally prepared data if present, otherwise fetch the documented OGC API.
  let local=null;
  try{local=await request("./data/cshapes.geojson");}catch(e){}
  if(local){onProgress(local.features.length);return build(local.features);}
  const features=[],seen=new Set();
  let url=API+"?limit=200&f=json",matched=null;
  while(url){
   if(seen.has(url)||seen.size>=30)throw Error("Paginación incompleta");
   seen.add(url);
   const d=await request(url);
   features.push(...d.features);onProgress(features.length);
   if(Number.isFinite(d.numberMatched))matched=d.numberMatched;
   const next=d.links?.find(l=>l.rel==="next");
   url=next?new URL(next.href,url).href:null;
   if(url&&!url.startsWith("https://demo.ldproxy.net/"))throw Error("Paginación no válida");
  }
  if(matched!==null&&features.length<matched)throw Error("Faltan territorios históricos");
  if(features.length<500)throw Error("Catálogo histórico incompleto");
  return build(features);
 })();
 pending.catch(()=>{pending=null;});return pending;
}
root.CrudoHistory={min,max,MIN,MAX,iso,shift,build,init};
})(window);