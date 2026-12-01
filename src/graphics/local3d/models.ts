import * as THREE from "three/webgpu";
import {buildingFootprint,type Building,type Pipe,type Entity,type Point} from "../../construction/sandbox.ts";
import {pipePath,pipeNodes} from "../../construction/pipes.ts";
import {pipeSpec,type Signal} from "../../construction/flow.ts";
import {buildingSpec,normalizeLevel,type BuildingSpec} from "../../construction/buildings.ts";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {heightAt,routePoints} from "../../construction/terrain.ts";
const steel="#495155",gold="#c79b42",dark="#25292b",silver="#b7b9b3";
function mat(color:string,metalness=.35){return new THREE.MeshStandardMaterial({color,metalness,roughness:.72});}
function box(root:THREE.Group,w:number,h:number,d:number,x:number,y:number,z:number,color:string){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);root.add(m);return m;
}
function cylinder(root:THREE.Group,a:number,b:number,h:number,x:number,y:number,z:number,color:string,n=24){
 const m=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),mat(color));m.position.set(x,y,z);root.add(m);return m;
}
function beam(root:THREE.Group,a:THREE.Vector3,b:THREE.Vector3,r:number,color:string){
 const d=b.clone().sub(a);if(d.lengthSq()<1e-8)return;
 const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),mat(color));
 m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());root.add(m);
}
const red="#984f37",concrete="#77736a",blue="#617b85";
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
function local(root:THREE.Group,x:number,z:number){const g=new THREE.Group();g.position.set(x,.35,z);root.add(g);return g;}
function head(root:THREE.Group,s=1){
 cylinder(root,.7*s,.85*s,.35,0,.175,0,steel,12);
 cylinder(root,.35*s,.44*s,2.1*s,0,1.05*s,0,silver,12);
 cylinder(root,.62*s,.62*s,.24*s,0,1.8*s,0,red,12);
 beam(root,v(-1.3*s,1.8*s,0),v(1.3*s,1.8*s,0),.24*s,steel);
 for(const x of [-1.25,1.25]){cylinder(root,.35*s,.35*s,.24*s,x*s,2.05*s,0,gold,12);beam(root,v(x*s,1.8*s,0),v(x*s,2.15*s,0),.12*s,silver);}
 beam(root,v(0,.65*s,0),v(0,.65*s,2*s),.16*s,dark);
}
function pump(root:THREE.Group,s=1){
 box(root,6*s,.28,3.8*s,0,.14,0,steel);
 for(const z of [-1.25,1.25]){beam(root,v(-1.6*s,.3,z*s),v(0,4.4*s,0),.15*s,steel);beam(root,v(1.6*s,.3,z*s),v(0,4.4*s,0),.15*s,steel);}
 const arm=box(root,6*s,.47*s,.66*s,0,4.5*s,0,gold);arm.rotation.z=.12;
 const nose=box(root,1.1*s,1.65*s,.8*s,2.65*s,4.55*s,0,gold);nose.rotation.z=-.22;
 beam(root,v(2.85*s,.4,0),v(2.85*s,4.1*s,0),.075*s,silver);
 cylinder(root,.75*s,.75*s,.5*s,-2*s,1.3*s,0,red,16).rotation.x=Math.PI/2;
 beam(root,v(-2*s,1.3*s,0),v(-2.6*s,4.15*s,0),.13*s,steel);
 box(root,1.45*s,.9*s,1.2*s,-2.1*s,.65*s,1.1*s,blue);
}
function derrick(root:THREE.Group,h:number,w:number){
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
 const at=(i:number,t:number)=>v(corners[i][0]*w/2*(1-.78*t),.25+h*t,corners[i][1]*w/2*(1-.78*t));
 for(let i=0;i<4;i++){beam(root,at(i,0),at(i,1),.16,gold);
 for(let j=0;j<4;j++){const a=j/4,b=(j+1)/4,k=(i+1)%4;beam(root,at(i,a),at(k,a),.10,steel);beam(root,at(i,a),at(k,b),.085,gold);beam(root,at(k,a),at(i,b),.085,gold);}}
 box(root,w*.28,.35,w*.28,0,h+.25,0,gold);head(root,.8);
}
function manifold(root:THREE.Group,xs:number[],z:number){
 if(!xs.length)return;const lo=Math.min(...xs),hi=Math.max(...xs);
 beam(root,v(lo-1,.85,z),v(hi+1,.85,z),.24,dark);
 for(const x of xs){cylinder(root,.30,.30,.34,x,1.05,z,red,12);box(root,.8,.25,.8,x,.15,z,steel);}
}
function well(root:THREE.Group,level:number,s:BuildingSpec){
 box(root,s.width-.5,.35,s.depth-.5,0,.175,0,concrete);
 if(level===1){head(local(root,0,0));return;}
 if(level===2){head(local(root,-2,0),1.25);box(root,3,1.6,2.5,3,1.15,0,blue);beam(root,v(-2,.8,2),v(4,.8,2),.2,dark);return;}
 if(level===3||level===4){pump(local(root,level===3?0:-3,0),level===3?1:1.55);if(level===4){head(local(root,5,0));manifold(root,[-3,5],4);}return;}
 if(level===5){derrick(local(root,-5,0),13,7);pump(local(root,5,0),1.1);manifold(root,[-5,5],5);return;}
 const layouts:Record<number,number[][]>={
 6:[[-6,0,1],[6,0,1]],
 7:[[-10,0,1],[0,0,0],[10,0,1]],
 8:[[-13,-5,2],[0,-5,1],[13,-5,2],[-7,6,1],[7,6,1]],
 9:[[-15,-7,2],[0,-7,1],[15,-7,2],[-10,8,1],[10,8,1]],
 10:[[-21,-10,2],[-7,-10,1],[7,-10,2],[21,-10,1],[-21,9,1],[-7,9,2],[7,9,1],[21,9,2]]
 };
 const layout=layouts[level]!;
 for(const [x,z,k] of layout){const g=local(root,x,z);if(k===2)derrick(g,level===10?19:15,7);else if(k===1)pump(g,level>=9?1.4:1.15);else head(g,1.25);}
 const rows=[...new Set(layout.map(p=>p[1]))];for(const z of rows){const xs=layout.filter(p=>p[1]===z).map(p=>p[0]);const mz=z+4.5;manifold(root,xs,mz);for(const x of xs)beam(root,v(x,.85,z+1.5),v(x,.85,mz),.18,steel);}
 if(rows.length>1)beam(root,v(s.width/2-3,.85,rows[0]+4.5),v(s.width/2-3,.85,rows[1]+4.5),.23,dark);
 box(root,Math.min(6,s.width/4),2.1,3,s.width/2-4,1.4,-s.depth/2+3,blue);
}
function tank(root:THREE.Group,r:number,h:number,ladder=true){
 cylinder(root,r+.25,r+.25,.32,0,.16,0,steel,24);
 cylinder(root,r,r,h,0,.32+h/2,0,silver,24);
 cylinder(root,.32,r+.06,.65,0,.32+h+.325,0,steel,24);
 for(const y of [.5,h*.48,h-.05])cylinder(root,r+.07,r+.07,.11,0,.32+y,0,steel,24);
 if(ladder){for(const z of [-.42,.42])box(root,.12,h,.12,r+.12,.32+h/2,z,gold);
 for(let y=.5;y<h;y+=.65)box(root,.12,.09,.9,r+.12,.32+y,0,gold);}
 cylinder(root,.22,.22,.45,0,h+1.1,0,gold,12);
}
function storage(root:THREE.Group,level:number,s:BuildingSpec){
 box(root,s.width-.4,.35,s.depth-.4,0,.175,0,concrete);
 const layouts:Record<number,number[][]>={
 1:[[0,0,4.7,6]],2:[[0,0,6.1,9]],3:[[-5.7,0,4.5,6],[5.7,0,4.5,6]],
 4:[[-7,-3,4.3,6],[7,-3,4.3,6],[0,4.6,3.9,5.4]],
 5:[[-9,-4,5.4,8],[9,-4,5.4,8],[0,5.6,5.2,9]],
 6:[[-9,-7,6,10],[9,-7,6,10],[-9,7,5.2,8],[9,7,5.2,8]],
 7:[[-12,-7,6.5,11],[0,-7,4.8,8],[12,-7,6.5,11],[-8,8,6,10],[8,8,6,10]],
 8:[[-15,-9,6.7,12],[0,-9,6.7,12],[15,-9,6.7,12],[-15,9,5.6,9],[0,9,5.6,9],[15,9,5.6,9]],
 9:[[-21,-10,6.8,12],[-7,-10,6.3,11],[7,-10,6.3,11],[21,-10,6.8,12],[-21,10,6,10],[-7,10,5.8,10],[7,10,5.8,10],[21,10,6,10]],
 10:[[-27,-12,6.8,15],[-13.5,-12,6.2,13],[0,-12,6.2,13],[13.5,-12,6.2,13],[27,-12,6.8,15],[-27,12,6.5,12],[-13.5,12,6,11],[0,12,6,11],[13.5,12,6,11],[27,12,6.5,12]]
 };
 const layout=layouts[level]!;
 for(const [x,z,r,h] of layout){tank(local(root,x,z),r,h);if(level>1){const side=z<0?1:-1;beam(root,v(x,.95,z+side*r),v(x,.95,z+side*(r+1)),.18,red);}}
 if(level>1){
 const lo=-s.width/2+1.2,hi=s.width/2-1.2;
 if(level<=5){const z=s.depth/2-1.2;beam(root,v(lo,.8,z),v(hi,.8,z),.22,dark);
 for(const [x,tz,r] of layout)beam(root,v(x,.8,tz+r),v(x,.8,z),.18,steel);}
 else{beam(root,v(lo,.8,0),v(hi,.8,0),.25,dark);for(const [x,z,r] of layout){beam(root,v(x,.8,z-Math.sign(z)*r),v(x,.8,0),.18,steel);cylinder(root,.32,.32,.25,x,.99,0,red,12);}}
 }
}
// Merge static building parts by material to avoid hundreds of draw calls at high levels.
function batch(root:THREE.Group){
 root.updateMatrixWorld(true);
 const groups=new Map<string,THREE.Mesh[]>();
 root.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshStandardMaterial){const key=o.material.color.getHexString()+":"+o.material.metalness+":"+o.material.roughness;const a=groups.get(key)??[];a.push(o);groups.set(key,a);}});
 for(const meshes of groups.values()){
  if(meshes.length<2)continue;
  const copies=meshes.map(m=>{const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);return g;});
  const merged=mergeGeometries(copies);for(const g of copies)g.dispose();if(!merged)continue;
  const material=meshes[0].material as THREE.MeshStandardMaterial;
  for(const m of meshes){m.removeFromParent();m.geometry.dispose();if(m.material!==material)(m.material as THREE.Material).dispose();}
  merged.computeBoundingSphere();root.add(new THREE.Mesh(merged,material));
 }
}
function pipe(root:THREE.Group,p:Pipe,buildings:Building[]){
 const r=pipeSpec(p.level).radius,clearance=Math.max(.95,r+.45);
 const points=pipePath(p,clearance,buildings).map(p=>new THREE.Vector3(p.x,p.y,p.z));
 if(points.length<2)return;
 // Instanced cylinders and joints follow the exact path without costly CurvePath
 // sampling or a separate draw call for every support/riser on long pipelines.
 const segs=points.slice(1).map((b,i)=>({a:points[i],b})).filter(s=>s.a.distanceToSquared(s.b)>1e-9);
 const material=mat(dark),tubes=new THREE.InstancedMesh(new THREE.CylinderGeometry(r,r,1,10),material,segs.length);
 const joints=new THREE.InstancedMesh(new THREE.SphereGeometry(r,10,8),material,points.length);
 const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(),position=new THREE.Vector3(),direction=new THREE.Vector3();
 for(let i=0;i<segs.length;i++){const {a,b}=segs[i];direction.copy(b).sub(a);const length=direction.length();rotation.setFromUnitVectors(up,direction.normalize());position.copy(a).add(b).multiplyScalar(.5);scale.set(1,length,1);tubes.setMatrixAt(i,matrix.compose(position,rotation,scale));}
 for(let i=0;i<points.length;i++)joints.setMatrixAt(i,matrix.makeTranslation(points[i].x,points[i].y,points[i].z));
 tubes.instanceMatrix.needsUpdate=true;joints.instanceMatrix.needsUpdate=true;tubes.computeBoundingSphere();joints.computeBoundingSphere();root.add(tubes,joints);
 const supports=points.filter((q,i)=>i%6===0&&!(p.bridges??[]).some(b=>Math.hypot(q.x-b.at.x,q.z-b.at.z)<b.halfWidth-.5)).map(q=>({q,ground:heightAt(q.x,q.z)})).filter(({q,ground})=>q.y-r-ground>.05);
 if(supports.length){const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(Math.max(.7,r*2),1,Math.max(.7,r*2)),mat(steel),supports.length);
 for(let i=0;i<supports.length;i++){const {q,ground}=supports[i],h=q.y-r-ground;position.set(q.x,ground+h/2,q.z);scale.set(1,h,1);rotation.identity();posts.setMatrixAt(i,matrix.compose(position,rotation,scale));}posts.instanceMatrix.needsUpdate=true;posts.computeBoundingSphere();root.add(posts);}
 for(const q of [points[0],points[points.length-1]])cylinder(root,r+.2,r+.2,.24,q.x,q.y,q.z,gold,16);
 for(const q of pipeNodes(p).slice(1,-1))cylinder(root,r+.28,r+.28,.5,q.x,heightAt(q.x,q.z)+clearance,q.z,gold,12);
}
const lampColors:Record<Signal,number>={red:0xff3434,yellow:0xffd12c,green:0x35ef66};
function addSignal(root:THREE.Group,s:BuildingSpec){
 const height=new THREE.Box3().setFromObject(root).max.y,scale=Math.max(1,Math.min(2.2,s.width/24));
 const g=new THREE.Group();g.position.set(s.width/2-1.6*scale,height+.6*scale,s.depth/2-1.6*scale);g.scale.setScalar(scale);root.add(g);
 // A small vertical beacon above the installation; no dynamic lights/shadows.
 box(g,1.3,3.8,1.3,0,1.8,0,dark);
 for(const [i,state] of (["red","yellow","green"] as Signal[]).entries()){
  const material=new THREE.MeshBasicMaterial({color:0x252a28});
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.55,10,8),material);lamp.position.set(0,3.1-i*1.25,0);lamp.userData.signalLamp=state;g.add(lamp);
 }
 // Place lamps outside the mast housing on all viewing sides.
 g.children[0].scale.set(.53,1,.53);
}
export function setSignal(root:THREE.Group,state:Signal){
 if(root.userData.signal===state)return false;
 root.userData.signal=state;
 root.traverse(o=>{if(o.userData.signalLamp){const m=o as THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>;const signal=o.userData.signalLamp as Signal;m.material.color.setHex(signal===state?lampColors[signal]:0x242726);}});
 return true;
}
export function model(entity:Entity,buildings:Building[]=[]):THREE.Group{
 const root=new THREE.Group();
 if(entity.kind==="pipeline")pipe(root,entity,buildings);
 else{
  const {x,z}=entity.at,level=normalizeLevel(entity.level),s=buildingSpec(entity.kind,level),f=buildingFootprint(entity.at,entity.kind,level);
  if(entity.kind==="well")well(root,level,s);else storage(root,level,s);
  if(f.range>.10){const h=f.range+.25;box(root,s.width-.35,h,s.depth-.35,0,-h/2,0,"#706a5a");}
  batch(root);addSignal(root,s);root.position.set(x,f.max+.06,z);
  root.userData.level=level;
 }
 root.userData.id=entity.id;return root;
}
export function disposeObject(root:THREE.Object3D){root.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)m.geometry.dispose();if(m.material)for(const a of Array.isArray(m.material)?m.material:[m.material])a.dispose();});}
