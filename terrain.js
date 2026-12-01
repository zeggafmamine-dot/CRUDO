/* CRUDO: low-resolution, real-world height field.
   Source: Mapzen / AWS Terrain Tiles (Terrarium encoding).
   https://github.com/tilezen/joerd/blob/master/docs/attribution.md */
(function(root){
  "use strict";
  const SIZE=256, GRID=33, MAX_SOURCE_ZOOM=12, HEIGHT_SCALE=0.85;
  const BASE="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/";
  const ATTR="https://github.com/tilezen/joerd/blob/master/docs/attribution.md";
  const cache=new Map(), pending=new Set();
  const networkQueue=[];
  let downloads=0;
  function network(task){return new Promise((resolve,reject)=>{networkQueue.push({task,resolve,reject});pump();});}
  function pump(){while(downloads<10&&networkQueue.length){const job=networkQueue.shift();downloads++;Promise.resolve().then(job.task).then(job.resolve,job.reject).finally(()=>{downloads--;pump();});}}
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mod=(v,n)=>((v%n)+n)%n;

  function loadTile(z,x,y){
    const key=z+"/"+x+"/"+y;
    if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;}
    const promise=network(async()=>{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),12000);
      try{
        const res=await fetch(BASE+key+".png",{mode:"cors",signal:controller.signal});
        if(!res.ok)throw Error("DEM HTTP "+res.status);
        const bitmap=await createImageBitmap(await res.blob(),{colorSpaceConversion:"none"});
        try{
          if(bitmap.width!==SIZE||bitmap.height!==SIZE)throw Error("Unexpected DEM size");
          const canvas=document.createElement("canvas");
          canvas.width=canvas.height=SIZE;
          const ctx=canvas.getContext("2d",{willReadFrequently:true});
          ctx.drawImage(bitmap,0,0);
          const pixels=ctx.getImageData(0,0,SIZE,SIZE).data;
          const values=new Float32Array(SIZE*SIZE);
          for(let i=0;i<values.length;i++)values[i]=pixels[4*i]*256+pixels[4*i+1]+pixels[4*i+2]/256-32768;
          return values;
        }finally{bitmap.close();}
      }finally{clearTimeout(timer);}
    });
    cache.set(key,promise);pending.add(key);
    function done(){pending.delete(key);for(const k of cache.keys()){if(cache.size<=256)break;if(!pending.has(k))cache.delete(k);}}
    promise.then(done,()=>{if(cache.get(key)===promise)cache.delete(key);done();});
    return promise;
  }

  // Convert geographic radians into continuous Mercator raster pixel coordinates.
  function pixel(lon,lat,z){
    const n=SIZE*2**z;
    const maxLat=Math.atan(Math.sinh(Math.PI));
    const phi=clamp(lat,-maxLat,maxLat);
    const x=(lon+Math.PI)/(2*Math.PI)*n-0.5;
    const y=clamp((1-Math.asinh(Math.tan(phi))/Math.PI)*n/2-0.5,0,n-1);
    return [x,y];
  }

  async function heightGrid(rect,z){
    const n=SIZE*2**z, samples=[], needed=new Map();
    function point(x,y){
      x=mod(x,n); y=clamp(y,0,n-1);
      const tx=Math.floor(x/SIZE),ty=Math.floor(y/SIZE),key=tx+"/"+ty;
      if(!needed.has(key))needed.set(key,loadTile(z,tx,ty));
      return [key,(y%SIZE)*SIZE+(x%SIZE)];
    }
    for(let row=0;row<GRID;row++){
      const lat=rect.north+(rect.south-rect.north)*row/(GRID-1);
      for(let col=0;col<GRID;col++){
        const lon=rect.west+(rect.east-rect.west)*col/(GRID-1);
        const [px,py]=pixel(lon,lat,z);
        const x=Math.floor(px),y=Math.floor(py);
        samples.push([px-x,py-y,point(x,y),point(x+1,y),point(x,y+1),point(x+1,y+1)]);
      }
    }
    const decoded=new Map(await Promise.all([...needed].map(async([key,p])=>[key,await p])));
    const out=new Float32Array(GRID*GRID);
    const get=p=>decoded.get(p[0])[p[1]];
    for(let i=0;i<samples.length;i++){
      const [u,v,a,b,c,d]=samples[i];
      const top=get(a)*(1-u)+get(b)*u, bottom=get(c)*(1-u)+get(d)*u;
      // Suppress bathymetry and soften mountains; horizontal Earth scale unchanged.
      out[i]=Math.max(0,top*(1-v)+bottom*v)*HEIGHT_SCALE;
    }
    return out;
  }

  // A deliberately stylized elevation palette with directional hillshading.
  // This is generated from DEM data, not a stretched satellite photograph.
  const palette=[
    [0,107,151,91],[250,132,161,101],[700,165,164,108],
    [1500,181,155,111],[2700,155,132,112],[4200,194,183,165],[6000,241,240,235]
  ];
  // Pixel work runs off the UI thread when Workers are supported.
  function renderPixels(dem,y,z){
    const SIZE=256,n=2**z;
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const palette=[[0,107,151,91],[250,132,161,101],[700,165,164,108],[1500,181,155,111],[2700,155,132,112],[4200,194,183,165],[6000,241,240,235]];
    const colors=new Uint8Array(6001*3);
    let p=1;
    for(let h=0;h<=6000;h++){
      while(p<palette.length-1&&h>palette[p][0])p++;
      const a=palette[p-1],b=palette[p],t=(h-a[0])/(b[0]-a[0]);
      for(let k=0;k<3;k++)colors[h*3+k]=a[k+1]+(b[k+1]-a[k+1])*t;
    }
    const d=new Uint8ClampedArray(SIZE*SIZE*4);
    for(let j=0;j<SIZE;j++){
      const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+(j+0.5)/SIZE)/n)));
      const meters=Math.max(1,40075016.686*Math.cos(lat)/(n*SIZE));
      const prev=Math.max(0,j-1)*SIZE,next=Math.min(SIZE-1,j+1)*SIZE,row=j*SIZE;
      for(let i=0;i<SIZE;i++){
        const h=dem[row+i],idx=4*(row+i);
        if(h<-8){
          const t=clamp(-h/2500,0,1);
          d[idx]=48-15*t;d[idx+1]=111-27*t;d[idx+2]=148-23*t;d[idx+3]=255;continue;
        }
        const nx=-(Math.max(0,dem[row+Math.min(SIZE-1,i+1)])-Math.max(0,dem[row+Math.max(0,i-1)]))*1.5/meters;
        const ny=-(Math.max(0,dem[next+i])-Math.max(0,dem[prev+i]))*1.5/meters;
        const dot=(nx*(-0.55)+ny*(-0.55)+0.628)/Math.sqrt(nx*nx+ny*ny+1);
        const light=clamp(0.52+0.76*dot,0.40,1.30);
        const k=3*clamp(Math.round(h),0,6000);
        d[idx]=colors[k]*light;d[idx+1]=colors[k+1]*light;d[idx+2]=colors[k+2]*light;d[idx+3]=255;
      }
    }
    return d;
  }
  let worker=null, sequence=0;
  const jobs=new Map();
  try{
    const code=renderPixels.toString()+";self.onmessage=e=>{const {id,dem,y,z}=e.data;try{const pixels=renderPixels(dem,y,z);self.postMessage({id,pixels},[pixels.buffer]);}catch(error){self.postMessage({id,error:String(error)});}};";
    const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
    try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
    worker.onmessage=e=>{
      const job=jobs.get(e.data.id);if(!job)return;
      jobs.delete(e.data.id);
      if(e.data.error)job.reject(Error(e.data.error));else job.resolve(e.data.pixels);
    };
    worker.onerror=()=>{
      worker.terminate();worker=null;
      for(const job of jobs.values())job.reject(Error("Worker unavailable"));
      jobs.clear();
    };
  }catch(error){worker=null;}
  function shade(dem,y,z){
    if(!worker)return Promise.resolve(renderPixels(dem,y,z));
    return new Promise((resolve,reject)=>{
      const id=++sequence;jobs.set(id,{resolve,reject});
      try{worker.postMessage({id,dem,y,z});}catch(error){jobs.delete(id);reject(error);}
    }).catch(()=>renderPixels(dem,y,z));
  }
  async function shadedTile(x,y,z){
    const dem=await loadTile(z,x,y);
    const pixels=await shade(dem,y,z);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=SIZE;
    canvas.getContext("2d").putImageData(new ImageData(pixels,SIZE,SIZE),0,0);
    return canvas;
  }

  root.CrudoTerrain={
    imagery(C,onDegraded){
      const provider=new C.UrlTemplateImageryProvider({
        url:BASE+"{z}/{x}/{y}.png",
        tilingScheme:new C.WebMercatorTilingScheme(),
        maximumLevel:13,
        credit:new C.Credit('<a href="'+ATTR+'" target="_blank" rel="noopener">Relieve: Mapzen / AWS Terrain Tiles</a>')
      });
      let warned=false,active=0;
      provider.requestImage=(x,y,z)=>{
        if(active>=6)return undefined;
        active++;
        return shadedTile(x,y,z).catch(error=>{
        if(!warned){warned=true;if(onDegraded)onDegraded(error);}
        // Transparent failure tile lets Natural Earth remain visible beneath.
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=SIZE;
        return canvas;
        }).finally(()=>active--);
      };
      return provider;
    },
    async create(C,onDegraded){
      await loadTile(0,0,0);
      const scheme=new C.GeographicTilingScheme();
      let warned=false,active=0;
      return new C.CustomHeightmapTerrainProvider({
        width:GRID,height:GRID,tilingScheme:scheme,
        credit:new C.Credit('<a href="'+ATTR+'" target="_blank" rel="noopener">Relieve: Mapzen / AWS Terrain Tiles y fuentes de elevación</a>'),
        callback:(x,y,level)=>{
          if(active>=8)return undefined;
          active++;
          return (async()=>{
          const rect=scheme.tileXYToRectangle(x,y,level);
          // Gradual refinement; source resolution is capped even at street-level zoom.
          const z=Math.min(MAX_SOURCE_ZOOM,Math.max(0,level-2));
          for(const attempt of [...new Set([z,Math.max(0,z-1),Math.max(0,z-3),0])]){
            try{return await heightGrid(rect,attempt);}
            catch(error){
              if(!warned){warned=true;if(onDegraded)onDegraded(error);}
            }
          }
          return new Float32Array(GRID*GRID);
          })().finally(()=>active--);
        }
      });
    }
  };
})(window);
