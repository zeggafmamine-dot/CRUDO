(async function(){
"use strict";
const $=id=>document.getElementById(id);
const error=e=>{$("error").hidden=false;$("error").textContent="No se pudo cargar el mapa: "+e.message+". Recarga la página.";};
try{
 if(!window.d3||!window.topojson)throw Error("bibliotecas no disponibles");
 const W=1600,H=800,MAX=8;
 const svg=d3.select("#map"),world=d3.select("#world");
 const projection=d3.geoEquirectangular().scale(W/(2*Math.PI)).translate([W/2,H/2]).precision(.3);
 const path=d3.geoPath(projection).digits(1);
 const urls={
  world:"https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json",
  states:"https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json",
  regions:"https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_1_states_provinces_lines.geojson",
  physical:"https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_geography_regions_polys.geojson"
 };
 async function get(url){const res=await fetch(url);if(!res.ok)throw Error("HTTP "+res.status);return res.json();}
 function fix(f){
  const g=f.geometry;if(!g)return f;
  const orient=rings=>d3.geoArea({type:"Polygon",coordinates:rings})>2*Math.PI?rings.map(r=>r.slice().reverse()):rings;
  if(g.type==="Polygon")return {...f,geometry:{...g,coordinates:orient(g.coordinates)}};
  if(g.type==="MultiPolygon")return {...f,geometry:{...g,coordinates:g.coordinates.map(orient)}};
  return f;
 }
 const optional=Promise.allSettled([get(urls.states),get(urls.regions),get(urls.physical)]);
 const data=await get(urls.world);
 const countries=topojson.feature(data,data.objects.countries).features.map(fix);
 const land=topojson.feature(data,data.objects.land);
 const lang=new Intl.DisplayNames(["es"],{type:"region",fallback:"none"});
 // World Atlas supplies names rather than alpha-2 codes. Preserve names from source.
 const labelName=f=>f.properties?.name||"Territorio";
 const palette=["#d9d9b6","#d9cdb5","#d4d9bd","#c9d6c3","#ded7bd","#e0cebc","#cbd8cf","#d9d1c5"];
 function fill(f){if(f.id==="010"||labelName(f)==="Antarctica")return "#e5e9e9";let h=0;for(const c of labelName(f))h=(h*31+c.charCodeAt(0))>>>0;return palette[h%palette.length];}
 d3.select("#land").append("path").attr("d",path(land));
 const base=world.append("g");
 const physical=world.append("g").attr("clip-path","url(#land)").attr("pointer-events","none");
 const borders=world.append("g");
 const states=world.append("g");
 const countryLines=world.append("g");
 const selection=world.append("path").attr("class","selected");
 const labels=world.append("g");
 const countryLabels=labels.append("g"),regionLabels=labels.append("g");
 let current=d3.zoomIdentity,chosen=null,regionText=null;
 function choose(f,parent){chosen=f;selection.attr("d",path(f));$("selection").textContent=labelName(f)+(parent?" · "+parent:"");}
 base.selectAll("path").data(countries).join("path").attr("class","country").attr("fill",fill).attr("d",path).on("click",(e,f)=>{if(!e.defaultPrevented)choose(f);});
 countryLines.append("path").attr("class","national").attr("d",path(topojson.mesh(data,data.objects.countries,(a,b)=>a!==b)));
 function labelData(features,minArea){
  return features.filter(f=>labelName(f)!=="Antarctica").map(f=>({f,p:path.centroid(f),a:path.area(f)})).filter(d=>Number.isFinite(d.p[0])&&d.a>=minArea).sort((a,b)=>b.a-a.a);
 }
 function makeLabels(group,features,minArea,cls){
  return group.selectAll("text").data(labelData(features,minArea)).join("text").attr("class","label "+cls).attr("x",d=>d.p[0]).attr("y",d=>d.p[1]).text(d=>labelName(d.f));
 }
 const countryText=makeLabels(countryLabels,countries,8,"country-label");
 function updateLabels(){
  const k=current.k;
  countryText.attr("font-size",d=>(k<1.6?10:12)/k).attr("stroke-width",2/k).attr("display",d=>d.a*k*k>(k<1.6?620:400)?null:"none");
  if(regionText)regionText.attr("font-size",11/k).attr("stroke-width",1.5/k).attr("display",d=>k>=3&&d.a*k*k>480?null:"none");
  borders.attr("display",k>=1.6?null:"none");
  states.attr("display",k>=1.6?null:"none");
  $("zoom").textContent="Zoom "+k.toFixed(1)+"×";
  $("plus").disabled=k>=MAX-.001;$("minus").disabled=k<=1.001;
 }
 let frame=0;
 const zoom=d3.zoom().scaleExtent([1,MAX]).extent([[0,0],[W,H]]).translateExtent([[0,0],[W,H]])
  .filter(e=>!e.ctrlKey||e.type==="wheel")
  .on("zoom",e=>{current=e.transform;world.attr("transform",current);if(!frame)frame=requestAnimationFrame(()=>{frame=0;updateLabels();});});
 svg.call(zoom).on("dblclick.zoom",null);
 function animate(fn,...args){svg.interrupt().transition().duration(230).call(fn,...args);}
 $("plus").onclick=()=>animate(zoom.scaleBy,1.5);
 $("minus").onclick=()=>animate(zoom.scaleBy,1/1.5);
 $("reset").onclick=()=>animate(zoom.transform,d3.zoomIdentity);
 $("usa").onclick=()=>{const p=projection([-98,39]);animate(zoom.transform,d3.zoomIdentity.translate(W/2-5*p[0],H/2-5*p[1]).scale(5));};
 updateLabels();
 $("status").textContent="Países listos · cargando regiones y colores…";
 const [us,regional,geo]=await optional;
 let missing=[];
 if(geo.status==="fulfilled"){
  function tint(f){const c=String(f.properties?.featurecla||f.properties?.FEATURECLA||"").toLowerCase();
   if(/desert/.test(c))return "#dfc899";
   if(/mountain|range|plateau|highland|upland/.test(c))return "#b3a08d";
   if(/plain|lowland|basin|valley|depression|steppe/.test(c))return "#c2d1ae";
   if(/ice|glacier/.test(c))return "#e5e9e9";
   return null;
  }
  physical.selectAll("path").data(geo.value.features.map(fix).filter(f=>tint(f))).join("path").attr("fill",tint).attr("fill-opacity",.8).attr("d",path);
 }else missing.push("colores físicos");
 if(regional.status==="fulfilled"){
  borders.selectAll("path").data(regional.value.features.filter(f=>!["USA","United States of America","United States"].includes(f.properties?.adm0_a3)&&!["United States of America","United States"].includes(f.properties?.admin))).join("path").attr("class","boundary").attr("d",path);
 }else missing.push("fronteras regionales");
 if(us.status==="fulfilled"){
  const t=us.value,features=topojson.feature(t,t.objects.states).features.map(fix);
  states.selectAll("path").data(features).join("path").attr("d",path).attr("fill","transparent").attr("stroke","none").style("cursor","pointer").on("click",(e,f)=>{if(!e.defaultPrevented)choose(f,"EE. UU.");});
  states.append("path").attr("class","boundary").attr("d",path(topojson.mesh(t,t.objects.states,(a,b)=>a!==b)));
  regionText=makeLabels(regionLabels,features,2,"region-label");
 }else missing.push("estados de EE. UU.");
 updateLabels();
 $("status").textContent=missing.length?"Mapa listo · no disponible: "+missing.join(", "):"Mapa listo · sin relieve 3D ni tokens";
}catch(e){console.error(e);error(e);}
})();