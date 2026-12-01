/* Cliopatria (Bennett et al., Scientific Data 2025, doi:10.1038/s41597-025-04516-9).
 Aligned Cliopatria v1.2, GIS Center, UC Merced Library, 2026. Data CC BY 4.0.
 Catalog from publisher data/manifest.json; annual snapshots, not exact event dates.
 https://github.com/ucmerced-giscenter/cliopatria */
(function(root){
"use strict";
const min=1859,max=2024,MIN="1859-01-01",MAX="2024-12-31",DAY=86400000;
const catalog=[[1859,713],[1860,709],[1861,710],[1862,714],[1863,718],[1864,719],[1865,718],[1866,700],[1868,684],[1870,677],[1871,637],[1873,632],[1877,620],[1880,614],[1885,644],[1890,655],[1895,656],[1898,657],[1900,656],[1905,657],[1908,659],[1911,668],[1912,673],[1913,678],[1914,679],[1915,678],[1916,675],[1917,684],[1918,701],[1919,711],[1920,703],[1922,707],[1924,697],[1926,712],[1927,708],[1928,702],[1929,699],[1930,701],[1932,724],[1936,699],[1938,699],[1939,697],[1940,678],[1941,684],[1942,675],[1943,669],[1944,664],[1945,675],[1946,691],[1947,697],[1948,695],[1949,685],[1950,684],[1953,679],[1956,675],[1958,673],[1960,678],[1961,686],[1963,690],[1967,695],[1969,693],[1973,694],[1976,692],[1979,692],[1983,698],[1987,698],[1990,694],[1991,691],[1992,718],[1996,717],[2000,715],[2006,717],[2014,721],[2024,715]];
const years=catalog.map(a=>a[0]),counts=new Map(catalog),cache=new Map();
const API="https://services2.arcgis.com/wx8u046p68e0iGuj/arcgis/rest/services/Aligned_Cliopatria_v1_2_WGS84/FeatureServer/0/query";
function iso(v){
 if(typeof v==="number"||/^\d{4}$/.test(String(v)))v=String(v)+"-01-01";
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error("Fecha no válida");
 const n=Date.parse(v+"T00:00:00Z");
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==v)throw Error("Fecha no válida");
 return v<MIN?MIN:v>MAX?MAX:v;
}
function shift(v,days){return iso(new Date(Date.parse(iso(v)+"T00:00:00Z")+days*DAY).toISOString().slice(0,10));}
function yearFor(v){const y=Number(iso(v).slice(0,4));return years.reduce((a,b)=>b<=y?b:a,min);}
function period(v){return yearFor(v)+"-01-01";}
function next(v){const y=Number(iso(v).slice(0,4)),n=years.find(a=>a>y);return n?n+"-01-01":null;}
async function request(url){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
 try{
  const r=await fetch(url,{signal:controller.signal,credentials:"omit"});
  if(!r.ok)throw Error("HTTP "+r.status);
  const d=await r.json();if(d.error)throw Error(d.error.message||"Error de servicio");
  return d;
 }finally{clearTimeout(timeout);}
}
function clean(features,year){
 const result=features.filter(f=>["Polygon","MultiPolygon"].includes(f.geometry?.type)&&Number(f.properties?.Year)===year&&String(f.properties?.Type).toUpperCase()==="POLITY");
 if(!result.length)throw Error("No hay territorios políticos para "+year);
 return result.map(f=>({...f,properties:{...f.properties,name:f.properties.Name||"Territorio sin nombre"}}));
}
async function load(year){
 // Optional local snapshot overrides have the same schema.
 try{
  const d=await request("./data/cliopatria/"+year+".geojson");
  if(d.type==="FeatureCollection"&&Array.isArray(d.features)&&d.features.length===counts.get(year))return clean(d.features,year);
 }catch(e){}
 const all=[],ids=new Set(),expected=counts.get(year),size=200;
 for(let offset=0;offset<expected;){
  const q=new URLSearchParams({f:"geojson",where:"Year = "+year,outFields:"OBJECTID,Year,Name,Type,AreaSqKM,Wikidata,SeshatID",outSR:"4326",returnGeometry:"true",geometryPrecision:"4",maxAllowableOffset:"0.015",orderByFields:"OBJECTID ASC",resultOffset:String(offset),resultRecordCount:String(size)});
  const d=await request(API+"?"+q);
  if(d.type!=="FeatureCollection"||!Array.isArray(d.features)||!d.features.length)throw Error("Página histórica incompleta");
  for(const f of d.features){const id=f.properties?.OBJECTID??f.id;if(id==null||ids.has(id)||Number(f.properties?.Year)!==year)throw Error("Respuesta histórica incoherente");ids.add(id);all.push(f);}
  offset+=d.features.length;
 }
 if(all.length!==expected)throw Error("Catálogo modificado: "+all.length+" / "+expected);
 return clean(all,year);
}
function at(v){
 const y=yearFor(v);
 if(cache.has(y)){const hit=cache.get(y);cache.delete(y);cache.set(y,hit);return hit;}
 const p=load(y);cache.set(y,p);
 p.catch(()=>{if(cache.get(y)===p)cache.delete(y);});
 while(cache.size>3)cache.delete(cache.keys().next().value);
 return p;
}
async function init(){return {period,next,at,approximate:true};}
root.CrudoHistory={min,max,MIN,MAX,iso,shift,period,next,at,init};
})(window);