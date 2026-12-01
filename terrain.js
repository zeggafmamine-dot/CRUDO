/* CRUDO: low-resolution, real-world height field.
   Source: Mapzen / AWS Terrain Tiles (Terrarium encoding).
   https://github.com/tilezen/joerd/blob/master/docs/attribution.md */
(function(root){
  "use strict";
  const SIZE=256, GRID=33, MAX_SOURCE_ZOOM=4, HEIGHT_SCALE=0.65;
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

  root.CrudoTerrain={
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
