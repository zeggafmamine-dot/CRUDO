/* CRUDO: low-resolution, real-world height field.
   Source: Mapzen / AWS Terrain Tiles (Terrarium encoding).
   https://github.com/tilezen/joerd/blob/master/docs/attribution.md */
(function(root){
  "use strict";
  const SIZE=256, GRID=33, MAX_SOURCE_ZOOM=7, HEIGHT_SCALE=0.85;
  const BASE="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/";
  const ATTR="https://github.com/tilezen/joerd/blob/master/docs/attribution.md";
  const cache=new Map();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mod=(v,n)=>((v%n)+n)%n;

  function loadTile(z,x,y){
    const key=z+"/"+x+"/"+y;
    if(cache.has(key))return cache.get(key);
    const promise=(async()=>{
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
    })();
    cache.set(key,promise);
    promise.catch(()=>{if(cache.get(key)===promise)cache.delete(key);});
    if(cache.size>160)cache.delete(cache.keys().next().value);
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
  function landColor(h){
    for(let i=1;i<palette.length;i++){
      const a=palette[i-1],b=palette[i];
      if(h<=b[0]){
        const t=clamp((h-a[0])/(b[0]-a[0]),0,1);
        return [1,2,3].map(k=>a[k]+(b[k]-a[k])*t);
      }
    }
    return palette[palette.length-1].slice(1);
  }
  async function shadedTile(x,y,z){
    const n=2**z;
    const dem=await loadTile(z,x,y);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=SIZE;
    const ctx=canvas.getContext("2d");
    const img=ctx.createImageData(SIZE,SIZE);
    const d=img.data;
    const get=(i,j)=>dem[clamp(j,0,SIZE-1)*SIZE+clamp(i,0,SIZE-1)];
    for(let j=0;j<SIZE;j++){
      const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+(j+0.5)/SIZE)/n)));
      const meters=Math.max(1,40075016.686*Math.cos(lat)/(n*SIZE));
      for(let i=0;i<SIZE;i++){
        const h=get(i,j),idx=4*(j*SIZE+i);
        if(h<-8){
          // Flat water, with a restrained depth tint.
          const t=clamp(-h/2500,0,1);
          d[idx]=48-15*t;d[idx+1]=111-27*t;d[idx+2]=148-23*t;d[idx+3]=255;
          continue;
        }
        const dx=(Math.max(0,get(i+1,j))-Math.max(0,get(i-1,j)))/(2*meters);
        const dy=(Math.max(0,get(i,j+1))-Math.max(0,get(i,j-1)))/(2*meters);
        const exaggeration=3.0;
        const nx=-dx*exaggeration,ny=-dy*exaggeration;
        const norm=Math.hypot(nx,ny,1);
        // Light from the north-west; ambient term keeps shadows readable.
        const dot=(nx*(-0.55)+ny*(-0.55)+0.628)/norm;
        const light=clamp(0.52+0.76*dot,0.40,1.30);
        const rgb=landColor(Math.max(0,h));
        d[idx]=rgb[0]*light;d[idx+1]=rgb[1]*light;d[idx+2]=rgb[2]*light;d[idx+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    return canvas;
  }

  root.CrudoTerrain={
    imagery(C,onDegraded){
      const provider=new C.UrlTemplateImageryProvider({
        url:BASE+"{z}/{x}/{y}.png",
        tilingScheme:new C.WebMercatorTilingScheme(),
        maximumLevel:8,
        credit:new C.Credit('<a href="'+ATTR+'" target="_blank" rel="noopener">Relieve: Mapzen / AWS Terrain Tiles</a>')
      });
      let warned=false;
      provider.requestImage=(x,y,z)=>shadedTile(x,y,z).catch(error=>{
        if(!warned){warned=true;if(onDegraded)onDegraded(error);}
        // Transparent failure tile lets Natural Earth remain visible beneath.
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=SIZE;
        return canvas;
      });
      return provider;
    },
    async create(C,onDegraded){
      await loadTile(0,0,0);
      const scheme=new C.GeographicTilingScheme();
      let warned=false;
      return new C.CustomHeightmapTerrainProvider({
        width:GRID,height:GRID,tilingScheme:scheme,
        credit:new C.Credit('<a href="'+ATTR+'" target="_blank" rel="noopener">Relieve: Mapzen / AWS Terrain Tiles y fuentes de elevación</a>'),
        callback:async(x,y,level)=>{
          const rect=scheme.tileXYToRectangle(x,y,level);
          // Gradual refinement; source resolution is capped even at street-level zoom.
          const z=Math.min(MAX_SOURCE_ZOOM,Math.max(0,level-1));
          for(let attempt=z;attempt>=0;attempt--){
            try{return await heightGrid(rect,attempt);}
            catch(error){
              if(!warned){warned=true;if(onDegraded)onDegraded(error);}
            }
          }
          return new Float32Array(GRID*GRID);
        }
      });
    }
  };
})(window);
