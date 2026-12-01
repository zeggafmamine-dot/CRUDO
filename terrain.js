/* CRUDO: low-resolution, real-world height field.
   Source: Mapzen / AWS Terrain Tiles (Terrarium encoding).
   https://github.com/tilezen/joerd/blob/master/docs/attribution.md */
(function(root){
  "use strict";
  const SIZE=256, GRID=33, MAX_SOURCE_ZOOM=12, HEIGHT_SCALE=0.85;
  const BASE="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/";
  const ATTR="https://github.com/tilezen/joerd/blob/master/docs/attribution.md";
  const cache=new Map(), pending=new Set(), failures=new Map();
  const networkQueue=[];
  const stats={network:0,disk:0,memory:0,active:0,queued:0};
  let downloads=0, focus={lon:0,lat:0,z:0},moving=false;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mod=(v,n)=>((v%n)+n)%n;
  // Browser-managed persistent storage, best effort and bounded.
  const disk=Promise.resolve().then(()=>root.caches?root.caches.open("crudo-dem-v1"):null).catch(()=>null);
  let writes=0,pruning=false;
  async function trim(store){
    if(pruning)return;
    pruning=true;
    try{
      const keys=await store.keys();
      if(keys.length>768)await Promise.all(keys.slice(0,keys.length-640).map(k=>store.delete(k)));
    }catch(error){}finally{pruning=false;}
  }
  function priority(job){
    const n=2**job.z;
    const fx=(focus.lon+Math.PI)/(2*Math.PI);
    const fy=(1-Math.asinh(Math.tan(clamp(focus.lat,-1.4844,1.4844)))/Math.PI)/2;
    const dx=Math.abs((job.x+.5)/n-fx);
    const dy=(job.y+.5)/n-fy;
    const distance=Math.hypot(Math.min(dx,1-dx),dy)*n;
    // Prioritize coarse ancestors and nearby visible-scale requests.
    return distance+Math.max(0,job.z-focus.z)*3+job.z*.15;
  }
  function network(z,x,y,task){
    return new Promise((resolve,reject)=>{
      networkQueue.push({z,x,y,task,resolve,reject,at:performance.now()});
      stats.queued=networkQueue.length;pump();
    });
  }
  function pump(){
    const limit=moving?6:10;
    while(downloads<limit&&networkQueue.length){
      let best=0,bestScore=Infinity;
      const now=performance.now();
      for(let i=0;i<networkQueue.length;i++){
        const j=networkQueue[i],score=priority(j)-(now-j.at)/1500;
        if(score<bestScore){bestScore=score;best=i;}
      }
      const job=networkQueue.splice(best,1)[0];
      downloads++;stats.active=downloads;stats.queued=networkQueue.length;
      Promise.resolve().then(job.task).then(job.resolve,job.reject).finally(()=>{
        downloads--;stats.active=downloads;pump();
      });
    }
  }
  async function getBlob(key){
    const url=BASE+key+".png",store=await disk;
    if(store){
      try{const saved=await store.match(url);if(saved){stats.disk++;return await saved.blob();}}catch(error){}
    }
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),9000);
    try{
      stats.network++;
      const res=await fetch(url,{mode:"cors",signal:controller.signal});
      if(!res.ok)throw Error("DEM HTTP "+res.status);
      const blob=await res.blob();
      if(store){
        // Do not block rendering on storage writes.
        store.put(url,new Response(blob,{headers:{"Content-Type":"image/png"}}))
          .then(()=>{if(++writes%24===0)return trim(store);}).catch(()=>{});
      }
      return blob;
    }finally{clearTimeout(timer);}
  }
  async function decodeMain(blob){
    const bitmap=await createImageBitmap(blob,{colorSpaceConversion:"none"});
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
  }
  function loadTile(z,x,y){
    const key=z+"/"+x+"/"+y;
    if(cache.has(key)){
      stats.memory++;
      const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;
    }
    if(failures.has(key)){
      if(Date.now()-failures.get(key)<30000)return Promise.reject(Error("DEM retry cooldown"));
      failures.delete(key);
    }
    const promise=network(z,x,y,()=>getBlob(key)).then(blob=>decode(blob));
    cache.set(key,promise);pending.add(key);
    function done(){
      pending.delete(key);
      for(const k of cache.keys()){if(cache.size<=256)break;if(!pending.has(k))cache.delete(k);}
    }
    promise.then(done,()=>{
      if(cache.get(key)===promise)cache.delete(key);
      failures.set(key,Date.now());
      if(failures.size>256)failures.delete(failures.keys().next().value);
      done();
    });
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
    const n=SIZE*2**z,needed=new Map();
    const xs=[],ys=[];
    // Separate longitude and latitude sampling; only 66 projections instead of 1089.
    for(let i=0;i<GRID;i++){
      const lon=rect.west+(rect.east-rect.west)*i/(GRID-1);
      const lat=rect.north+(rect.south-rect.north)*i/(GRID-1);
      const px=pixel(lon,0,z)[0],py=pixel(0,lat,z)[1];
      const ix=Math.floor(px),iy=Math.floor(py);
      const x0=mod(ix,n),x1=mod(ix+1,n),y0=clamp(iy,0,n-1),y1=clamp(iy+1,0,n-1);
      xs.push([Math.floor(x0/SIZE),Math.floor(x1/SIZE),x0%SIZE,x1%SIZE,px-ix]);
      ys.push([Math.floor(y0/SIZE),Math.floor(y1/SIZE),(y0%SIZE)*SIZE,(y1%SIZE)*SIZE,py-iy]);
    }
    const txs=new Set(xs.flatMap(x=>[x[0],x[1]]));
    const tys=new Set(ys.flatMap(y=>[y[0],y[1]]));
    for(const ty of tys)for(const tx of txs)needed.set(ty*(2**z)+tx,loadTile(z,tx,ty));
    const decoded=new Map(await Promise.all([...needed].map(async([key,p])=>[key,await p])));
    const out=new Float32Array(GRID*GRID),tiles=2**z;
    for(let row=0;row<GRID;row++){
      const [ty0,ty1,iy0,iy1,v]=ys[row];
      for(let col=0;col<GRID;col++){
        const [tx0,tx1,ix0,ix1,u]=xs[col];
        const a=decoded.get(ty0*tiles+tx0)[iy0+ix0];
        const b=decoded.get(ty0*tiles+tx1)[iy0+ix1];
        const c=decoded.get(ty1*tiles+tx0)[iy1+ix0];
        const d=decoded.get(ty1*tiles+tx1)[iy1+ix1];
        out[row*GRID+col]=Math.max(0,(a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v)*HEIGHT_SCALE;
      }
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
  async function decodeWorker(blob){
    const bitmap=await createImageBitmap(blob,{colorSpaceConversion:"none"});
    try{
      if(bitmap.width!==256||bitmap.height!==256)throw Error("Unexpected DEM size");
      const ctx=new OffscreenCanvas(256,256).getContext("2d",{willReadFrequently:true});
      ctx.drawImage(bitmap,0,0);
      const p=ctx.getImageData(0,0,256,256).data;
      const out=new Float32Array(65536);
      for(let i=0;i<out.length;i++)out[i]=p[4*i]*256+p[4*i+1]+p[4*i+2]/256-32768;
      return out;
    }finally{bitmap.close();}
  }
  const workers=[];
  let sequence=0;
  try{
    const code=renderPixels.toString()+";"+decodeWorker.toString()+";self.onmessage=async e=>{const {id,kind,blob,dem,y,z}=e.data;try{const result=kind==='decode'?await decodeWorker(blob):renderPixels(dem,y,z);self.postMessage({id,result},[result.buffer]);}catch(error){self.postMessage({id,error:String(error)});}};";
    const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
    try{
      const count=Math.max(1,Math.min(2,(navigator.hardwareConcurrency||4)-2));
      for(let i=0;i<count;i++){
        const state={worker:new Worker(url),jobs:new Map(),dead:false};
        workers.push(state);
        state.worker.onmessage=e=>{
          const job=state.jobs.get(e.data.id);if(!job)return;
          state.jobs.delete(e.data.id);
          if(e.data.error)job.reject(Error(e.data.error));else job.resolve(e.data.result);
        };
        state.worker.onerror=()=>{
          state.dead=true;state.worker.terminate();
          for(const job of state.jobs.values())job.reject(Error("Worker unavailable"));
          state.jobs.clear();
        };
      }
    }finally{URL.revokeObjectURL(url);}
  }catch(error){}
  function runWorker(payload,fallback){
    const state=workers.filter(w=>!w.dead).sort((a,b)=>a.jobs.size-b.jobs.size)[0];
    if(!state)return Promise.resolve().then(fallback);
    return new Promise((resolve,reject)=>{
      const id=++sequence;state.jobs.set(id,{resolve,reject});
      try{state.worker.postMessage({id,...payload});}catch(error){state.jobs.delete(id);reject(error);}
    }).catch(fallback);
  }
  function decode(blob){return runWorker({kind:"decode",blob},()=>decodeMain(blob));}
  function shade(dem,y,z){return runWorker({kind:"shade",dem,y,z},()=>renderPixels(dem,y,z));}
  async function shadedTile(x,y,z){
    const dem=await loadTile(z,x,y);
    const pixels=await shade(dem,y,z);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=SIZE;
    canvas.getContext("2d").putImageData(new ImageData(pixels,SIZE,SIZE),0,0);
    return canvas;
  }

  root.CrudoTerrain={
    setView(lon,lat,z,isMoving){focus={lon,lat,z};moving=!!isMoving;pump();},
    stats(){return {...stats};},
    imagery(C,onDegraded){
      const provider=new C.UrlTemplateImageryProvider({
        url:BASE+"{z}/{x}/{y}.png",
        tilingScheme:new C.WebMercatorTilingScheme(),
        maximumLevel:13,
        credit:new C.Credit('<a href="'+ATTR+'" target="_blank" rel="noopener">Relieve: Mapzen / AWS Terrain Tiles</a>')
      });
      let warned=false,active=0;
      provider.requestImage=(x,y,z)=>{
        if(active>=(moving?3:6))return undefined;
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
          if(active>=(moving?4:8))return undefined;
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
