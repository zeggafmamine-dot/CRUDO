import * as THREE from "three/webgpu";
import type {BuildingSpec} from "../../../construction/buildings.ts";
import {steel,gold,dark,silver,red,concrete,blue,box,cylinder,beam,v,local} from "./primitives.ts";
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
export function well(root:THREE.Group,level:number,s:BuildingSpec){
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
