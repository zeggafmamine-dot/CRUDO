import * as THREE from "three/webgpu";
import { LineSegments2 } from "three/addons/lines/webgpu/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import type {Polygon,Territory,XY} from "../geography/world.ts";
import {ATLAS_STYLE,loadAtlas,planarUV,oceanPlane,graticule} from "./world-atlas.ts";

export interface MapViewport {width:number;height:number;scale:number;x:number;y:number}
export type ViewLevel="world"|"regional"|"local";
export interface SceneLayer {level:ViewLevel;root:THREE.Object3D;dispose():void}
const REGION=160;
function bucket(p:Polygon):string {
  const x=p.outer.reduce((n,a)=>n+a[0],0)/p.outer.length;
  const y=p.outer.reduce((n,a)=>n+a[1],0)/p.outer.length;
  return Math.floor(x/REGION)+":"+Math.floor(y/REGION);
}
function appendTriangles(p:Polygon,out:number[],z:number){
  const outer=p.outer.map(v=>new THREE.Vector2(...v)),holes=p.holes.map(r=>r.map(v=>new THREE.Vector2(...v)));
  const triangles=THREE.ShapeUtils.triangulateShape(outer,holes),vertices=outer.concat(...holes);
  for(const [a,b,c] of triangles){
    const v=vertices[a],w=vertices[b],q=vertices[c];
    // Map y points down; enforce CCW world-space winding for stencil/front faces.
    const positive=(w.x-v.x)*(-q.y+v.y)-(-w.y+v.y)*(q.x-v.x)>0;
    for(const i of positive?[a,b,c]:[a,c,b]){const pt=vertices[i];out.push(pt.x,-pt.y,z);}
  }
}
function appendSegments(r:XY[],out:number[]){
  for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if(a[0]!==b[0]||a[1]!==b[1])out.push(a[0],-a[1],0,b[0],-b[1],0);}
}
function release(group:THREE.Group){
  for(const object of group.children.slice()){
    object.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(mesh.material){for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])m.dispose();}});
    group.remove(object);
  }
}
export class WorldRenderer {
  readonly scene=new THREE.Scene();
  readonly camera=new THREE.OrthographicCamera(0,1600,0,-800,.1,100);
  private readonly backdrop=new THREE.Group();
  private readonly base=new THREE.Group();
  private readonly coast=new THREE.Group();
  private reliefEnabled=true;
  private readonly countries=new THREE.Group();
  private readonly terrain=new THREE.Group();
  private readonly borders=new THREE.Group();
  private readonly selection=new THREE.Group();
  private readonly oil=new THREE.Group();
  private readonly layers=new THREE.Group();
  readonly backend:string;
  private constructor(private readonly renderer:THREE.WebGPURenderer,backend:string,private readonly atlas:Awaited<ReturnType<typeof loadAtlas>>){
    this.backend=backend;this.scene.background=new THREE.Color(ATLAS_STYLE.ocean);
    this.backdrop.add(oceanPlane(atlas.ocean),graticule());
    this.camera.position.z=10;
    this.scene.add(this.backdrop,this.base,this.countries,this.terrain,this.coast,this.borders,this.selection,this.oil,this.layers);
  }
  static async create(canvas:HTMLCanvasElement):Promise<WorldRenderer>{
    const forceWebGL=new URLSearchParams(location.search).get("gpu")==="webgl";
    const renderer=new THREE.WebGPURenderer({canvas,alpha:false,antialias:true,stencil:true,forceWebGL});
    try{
      await renderer.init();
      const backend=(renderer as unknown as {backend:{isWebGPUBackend?:boolean}}).backend;
      const atlas=await loadAtlas();canvas.dataset.atlasRelief=atlas.relief?"natural-earth":"vector-fallback";canvas.dataset.atlasOcean=atlas.geographicOcean?"bathymetry":"gradient";
      return new WorldRenderer(renderer,backend.isWebGPUBackend?"WebGPU":"WebGL 2",atlas);
    }catch(error){renderer.dispose();throw error;}
  }
  private fill(group:THREE.Group,records:Territory[],order:number,mode:"land"|"country"|"terrain"){
    release(group);
    const batches=new Map<string,{color:string;vertices:number[]}>();
    for(const [i,rec] of records.entries())for(const p of rec.polygons){
      const key=bucket(p)+":"+rec.color;let b=batches.get(key);
      if(!b){b={color:rec.color,vertices:[]};batches.set(key,b);}
      appendTriangles(p,b.vertices,mode==="country"?.1+.8*(i+1)/(records.length+1):0);
    }
    for(const b of batches.values()){
      if(!b.vertices.length)continue;
      const geometry=new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(b.vertices,3)).setAttribute("uv",new THREE.Float32BufferAttribute(planarUV(b.vertices),2));
      geometry.computeBoundingSphere();
      const material=new THREE.MeshBasicMaterial({color:b.color,map:mode!=="terrain"&&this.reliefEnabled?this.atlas.relief:null,depthTest:mode==="country",depthWrite:mode==="country",toneMapped:false});
      if(mode==="land"){material.stencilWrite=true;material.stencilRef=1;material.stencilFunc=THREE.AlwaysStencilFunc;material.stencilZPass=THREE.ReplaceStencilOp;}
      if(mode==="terrain"){material.stencilWrite=true;material.stencilRef=1;material.stencilFunc=THREE.EqualStencilFunc;material.stencilWriteMask=0;}
      const mesh=new THREE.Mesh(geometry,material);mesh.renderOrder=order;group.add(mesh);
    }
  }
  private lines(group:THREE.Group,records:Territory[],color:string,width:number,order:number){
    release(group);const batches=new Map<string,number[]>();
    for(const r of records)for(const p of r.polygons){const key=bucket(p),vertices=batches.get(key)??[];appendSegments(p.outer,vertices);for(const h of p.holes)appendSegments(h,vertices);batches.set(key,vertices);}
    for(const vertices of batches.values()){
      if(!vertices.length)continue;
      const geometry=new LineSegmentsGeometry().setPositions(vertices);
      const material=new THREE.Line2NodeMaterial({color,linewidth:width,depthTest:false,depthWrite:false,toneMapped:false});
      const line=new LineSegments2(geometry,material);line.renderOrder=order;group.add(line);
    }
  }
  setLand(land:Territory[]){this.fill(this.base,land,0,"land");this.lines(this.coast,land,ATLAS_STYLE.coast,1.3,2.5);}
  setPhysical(physical:Territory[]){if(!this.atlas.relief)this.fill(this.terrain,physical,2,"terrain");this.terrain.visible=this.reliefEnabled;}
  setRelief(enabled:boolean){this.reliefEnabled=enabled;for(const group of [this.base,this.countries])for(const mesh of group.children){const m=(mesh as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material;m.map=enabled?this.atlas.relief:null;m.needsUpdate=true;}this.terrain.visible=enabled;}
  setCountries(countries:Territory[]){this.fill(this.countries,countries,1,"country");this.lines(this.borders,countries,ATLAS_STYLE.border,.85,3);}
  setOil(records:Territory[]){this.lines(this.oil,records,ATLAS_STYLE.oil,2.3,4);}
  setSelected(records:Territory[]){this.lines(this.selection,records,ATLAS_STYLE.selection,3.8,5);}
  resize(width:number,height:number,dpr:number){this.renderer.setPixelRatio(Math.min(2,dpr));this.renderer.setSize(width,height,false);}
  render(v:MapViewport){
    this.camera.left=-v.x/v.scale;this.camera.right=(v.width-v.x)/v.scale;
    this.camera.top=v.y/v.scale;this.camera.bottom=(v.y-v.height)/v.scale;
    this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);
  }
  attachLayer(layer:SceneLayer){this.layers.add(layer.root);}
  detachLayer(layer:SceneLayer){this.layers.remove(layer.root);layer.dispose();}
  dispose(){for(const g of [this.backdrop,this.base,this.countries,this.terrain,this.coast,this.borders,this.selection,this.oil])release(g);this.atlas.dispose();this.renderer.dispose();}
}
