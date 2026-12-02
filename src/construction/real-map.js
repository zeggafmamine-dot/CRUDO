// Fixed geographic extents. Only numerical elevations, never aerial imagery.
export const MAP_HALF=1536;
export const LANDSCAPE_HALF=12288;
const HALF=MAP_HALF,R=6378137,W=2*Math.PI*R,Z=14,N=256*2**Z;
export const SANDBOX_MAPS={
 oilcreek:{title:"Oil Creek · Pensilvania",lat:41.59,lon:-79.68,material:"Hierba / tierra / roca"},
 permian:{title:"McCamey · Texas",lat:31.10,lon:-102.21,material:"Suelo árido / tierra / roca"},
 santapaula:{title:"Santa Paula · California",lat:34.43,lon:-119.07,material:"Hierba seca / suelo árido / roca"},
 baku:{title:"Balakhani · Bakú, Azerbaiyán",lat:40.465833,lon:49.921111,material:"Suelo árido / tierra / roca"},
 newyork:{title:"Nueva York · Queens",lat:40.7333,lon:-73.8667,material:"Hierba / tierra / roca"}
};
const px=x=>(x/W+.5)*N,py=y=>(.5-y/W)*N;
const attribution=id=>SANDBOX_MAPS[id].title+" · Relieve: "+(id==="baku"?"Mapzen / AWS Terrain Tiles (fuentes globales; ver atribución)":"USGS 3DEP / Mapzen / AWS Terrain Tiles");
export const realMap={id:"oilcreek",height:null,surroundings:null,attribution:attribution("oilcreek")};
const loaded=new Map(),pending=new Map();
function image(url){
 return new Promise((resolve,reject)=>{
  const img=new Image();img.crossOrigin="anonymous";
  const timer=setTimeout(()=>{img.onload=img.onerror=null;reject(new Error("Tiempo de descarga agotado"));},15000);
  img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(new Error("Imagen no disponible: "+url));};img.src=url;
 });
}
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Canvas 2D no disponible");return ctx;}
// Shared by the build-time cache and browser to avoid tile-origin mismatches.
export function elevationExtent(id,half=HALF,zoom=Z){
 const size=256*2**zoom,px=x=>(x/W+.5)*size,py=y=>(.5-y/W)*size;
 const {lat,lon}=SANDBOX_MAPS[id],rad=lat*Math.PI/180,scale=1/Math.cos(rad),cx=R*lon*Math.PI/180,cy=R*Math.log(Math.tan(Math.PI/4+rad/2)),edge=half*scale;
 const left=cx-edge,right=cx+edge,top=cy+edge,bottom=cy-edge;
 const x0=Math.floor((px(left)-1)/256),x1=Math.floor((px(right)+1)/256),y0=Math.floor((py(top)-1)/256),y1=Math.floor((py(bottom)+1)/256);
 return {cx,cy,scale,x0,x1,y0,y1,zoom};
}
async function getElevation(id){
 const {cx,cy,scale,x0,x1,y0,y1}=elevationExtent(id);
 const width=(x1-x0+1)*256,height=(y1-y0+1)*256,ctx=canvas(width,height);
 // A smaller extent must not reinterpret a cached 6 km mosaic with the wrong tile origin.
 let local=null;try{local=await image(new URL("maps/"+id+"/elevation-3072.png",document.baseURI).href);}catch{}
 let ready=false;
 if(local&&local.width===width&&local.height===height){ctx.drawImage(local,0,0);ready=true;}
 if(!ready){
  const legacyEdge=3072*scale;
  const lx0=Math.floor((px(cx-legacyEdge)-1)/256),lx1=Math.floor((px(cx+legacyEdge)+1)/256);
  const ly0=Math.floor((py(cy+legacyEdge)-1)/256),ly1=Math.floor((py(cy-legacyEdge)+1)/256);
  try{
   const legacy=await image(new URL("maps/"+id+"/elevation.png",document.baseURI).href);
   if(legacy.width===(lx1-lx0+1)*256&&legacy.height===(ly1-ly0+1)*256&&x0>=lx0&&x1<=lx1&&y0>=ly0&&y1<=ly1){
    ctx.drawImage(legacy,(x0-lx0)*256,(y0-ly0)*256,width,height,0,0,width,height);ready=true;
   }
  }catch{}
 }
 if(!ready){
 const jobs=[];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const path=Z+"/"+x+"/"+y+".png";
  const remote=()=>image("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+path);
  const local=(id==="baku"||id==="newyork")?image(new URL("maps/"+id+"/tiles/"+path,document.baseURI).href).catch(remote):remote();
  jobs.push(local.then(img=>{if(img.width!==256||img.height!==256)throw Error("Tesela DEM inválida");ctx.drawImage(img,(x-x0)*256,(y-y0)*256);}));
 }
 await Promise.all(jobs);
 }
 const a=ctx.getImageData(0,0,width,height).data,h=new Float32Array(width*height);
 for(let i=0;i<h.length;i++){if(a[4*i+3]!==255)throw Error("DEM incompleto");h[i]=a[4*i]*256+a[4*i+1]+a[4*i+2]/256-32768;}
 function sample(x,z){
  const u=Math.max(0,Math.min(width-1.00001,px(cx+x*scale)-x0*256-.5)),v=Math.max(0,Math.min(height-1.00001,py(cy-z*scale)-y0*256-.5));
  const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*width+i;
  return (h[k]*(1-f)+h[k+1]*f)*(1-g)+(h[k+width]*(1-f)+h[k+width+1]*f)*g;
 }
 const origin=sample(0,0);
 return (x,z)=>sample(Math.max(-HALF,Math.min(HALF,x)),Math.max(-HALF,Math.min(HALF,z)))-origin;
}
// Exterior only: coarse DEM cached by the build. Missing tiles never block the game.
const exteriorCache=new Map();
async function getSurroundings(id){
 const {cx,cy,scale,x0,x1,y0,y1,zoom}=elevationExtent(id,LANDSCAPE_HALF,12);
 const width=(x1-x0+1)*256,height=(y1-y0+1)*256,ctx=canvas(width,height);
 const size=256*2**zoom;
 const jobs=[];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const path=zoom+"/"+x+"/"+y+".png";
  jobs.push(image(new URL("maps/"+id+"/surroundings/"+path,document.baseURI).href).then(img=>{
   if(img.width!==256||img.height!==256)throw Error("Tesela exterior inválida");
   ctx.drawImage(img,(x-x0)*256,(y-y0)*256);
  }));
 }
 await Promise.all(jobs);
 const a=ctx.getImageData(0,0,width,height).data,h=new Float32Array(width*height);
 for(let i=0;i<h.length;i++){if(a[4*i+3]!==255)throw Error("DEM exterior incompleto");h[i]=a[4*i]*256+a[4*i+1]+a[4*i+2]/256-32768;}
 function sample(x,z){
  const u=Math.max(0,Math.min(width-1.00001,((cx+x*scale)/W+.5)*size-x0*256-.5)),v=Math.max(0,Math.min(height-1.00001,(.5-(cy-z*scale)/W)*size-y0*256-.5));
  const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*width+i;
  return (h[k]*(1-f)+h[k+1]*f)*(1-g)+(h[k+width]*(1-f)+h[k+width+1]*f)*g;
 }
 const origin=sample(0,0);return (x,z)=>sample(x,z)-origin;
}
export async function loadRealMap(id="oilcreek",signal){
 if(!Object.hasOwn(SANDBOX_MAPS,id))throw Error("Mapa desconocido");
 if(!loaded.has(id)&&!pending.has(id)){
  const request=getElevation(id).then(height=>{loaded.set(id,height);return height;},()=>null).finally(()=>pending.delete(id));
  pending.set(id,request);
 }
 const height=loaded.get(id)??await pending.get(id);
 if(signal?.aborted)throw new DOMException("Carga cancelada","AbortError");
 let surroundings=null;
 if(height){
  if(!exteriorCache.has(id))exteriorCache.set(id,getSurroundings(id).catch(()=>null));
  surroundings=await exteriorCache.get(id);
 }
 if(signal?.aborted)throw new DOMException("Carga cancelada","AbortError");
 realMap.id=id;realMap.height=height??null;realMap.surroundings=surroundings;realMap.attribution=attribution(id);
 return realMap;
}
