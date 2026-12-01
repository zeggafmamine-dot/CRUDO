// Oil Creek, Pennsylvania. Fixed geographic extent and source attribution.
const LAT=41.59,LON=-79.68,HALF=3072,R=6378137,W=2*Math.PI*R,Z=14,N=256*2**Z;
const rad=LAT*Math.PI/180,scale=1/Math.cos(rad),cx=R*LON*Math.PI/180,cy=R*Math.log(Math.tan(Math.PI/4+rad/2)),edge=HALF*scale;
const left=cx-edge,right=cx+edge,top=cy+edge,bottom=cy-edge;
const px=x=>(x/W+.5)*N,py=y=>(.5-y/W)*N;
const ATTR="Oil Creek, Pensilvania · Relieve: USGS 3DEP / Mapzen / AWS Terrain Tiles · Imagen: USDA NAIP / USGS The National Map";
export const realMap={height:null,photo:null,attribution:ATTR};
let pending=null;
function image(url){
 return new Promise((resolve,reject)=>{
  const img=new Image();img.crossOrigin="anonymous";
  const timer=setTimeout(()=>{img.onload=img.onerror=null;reject(new Error("Tiempo de descarga agotado"));},15000);
  img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(new Error("Imagen no disponible: "+url));};img.src=url;
 });
}
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Canvas 2D no disponible");return ctx;}
async function getElevation(){
 const x0=Math.floor((px(left)-1)/256),x1=Math.floor((px(right)+1)/256),y0=Math.floor((py(top)-1)/256),y1=Math.floor((py(bottom)+1)/256);
 const width=(x1-x0+1)*256,height=(y1-y0+1)*256,ctx=canvas(width,height);
 let local=null;try{local=await image(new URL("maps/oilcreek/elevation.png",document.baseURI).href);}catch{}
 if(local&&local.width===width&&local.height===height)ctx.drawImage(local,0,0);
 else{
 const jobs=[];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)jobs.push(image("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+Z+"/"+x+"/"+y+".png").then(img=>ctx.drawImage(img,(x-x0)*256,(y-y0)*256)));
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
async function getPhoto(){
 const size=2048,params=new URLSearchParams({bbox:[left,bottom,right,top].join(","),bboxSR:"3857",imageSR:"3857",size:size+","+size,format:"jpg",f:"image"});
 const ctx=canvas(size,size);
 let img=null;
 try{img=await image(new URL("maps/oilcreek/photo.jpg",document.baseURI).href);}catch{}
 if(!img)try{img=await image("https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?"+params);}catch{}
 if(img)ctx.drawImage(img,0,0,size,size);
 else{
  // Alternate public NAIP basemap: aligned Web Mercator imagery tiles.
  const x0=Math.floor(px(left)/256),x1=Math.floor(px(right)/256),y0=Math.floor(py(top)/256),y1=Math.floor(py(bottom)/256);
  const mosaic=canvas((x1-x0+1)*256,(y1-y0+1)*256),jobs=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)jobs.push(image("https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/"+Z+"/"+y+"/"+x).then(tile=>mosaic.drawImage(tile,(x-x0)*256,(y-y0)*256)));
  await Promise.all(jobs);
  ctx.drawImage(mosaic.canvas,px(left)-x0*256,py(top)-y0*256,px(right)-px(left),py(bottom)-py(top),0,0,size,size);
 }
 return {data:ctx.getImageData(0,0,size,size).data,width:size,height:size};
}
export function loadRealMap(){
 if(realMap.height)return Promise.resolve(realMap);
 if(pending)return pending;
 pending=Promise.allSettled([getElevation(),getPhoto()]).then(([dem,photo])=>{
  if(dem.status==="fulfilled"){realMap.height=dem.value;realMap.photo=photo.status==="fulfilled"?photo.value:null;}
  else{realMap.height=null;realMap.photo=null;}
  return realMap;
 }).finally(()=>{pending=null;});
 return pending;
}
