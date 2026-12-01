(function(root){
"use strict";
const years=[1900,1914,1920,1930,1938,1945,1960,1994,2000,2010],min=1900,max=2010;
function normalize(v){v=Number(v);if(!Number.isFinite(v))throw Error("Año no válido");return Math.max(min,Math.min(max,Math.trunc(v)));}
function snapshot(v){v=normalize(v);return years.reduce((a,b)=>b<=v?b:a,min);}
const cache=new Map();
function load(v){
 const y=snapshot(v);
 if(cache.has(y)){const p=cache.get(y);cache.delete(y);cache.set(y,p);return p;}
 const url="https://cdn.jsdelivr.net/gh/aourednik/historical-basemaps@master/geojson/world_"+y+".geojson";
 const p=(async()=>{const r=await fetch(url);if(!r.ok)throw Error("HTTP "+r.status);const d=await r.json();if(d.type!=="FeatureCollection"||!d.features?.length)throw Error("Mapa no válido");return d;})();
 cache.set(y,p);p.catch(()=>{if(cache.get(y)===p)cache.delete(y);});
 while(cache.size>3)cache.delete(cache.keys().next().value);
 return p;
}
root.CrudoHistory={years,min,max,normalize,snapshot,load};
})(window);