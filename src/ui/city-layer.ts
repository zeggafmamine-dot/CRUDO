import type {IndustrialCity} from "../simulation/cities.ts";
export type CityMarker=Pick<IndustrialCity,"id"|"name"|"point"|"territoryKey">;
export type LabelBounds=[number,number,number,number];
export const overlaps=(a:LabelBounds,b:LabelBounds)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
export class CityLayer {
 private readonly markers=new Map<string,{root:HTMLDivElement;label:HTMLSpanElement}>();
 constructor(private readonly host:HTMLElement){}
 resize(canvas:HTMLCanvasElement,width:number,height:number){Object.assign(this.host.style,{left:canvas.offsetLeft+"px",top:canvas.offsetTop+"px",width:width+"px",height:height+"px"});}
 draw(cities:IndustrialCity[],s:number,xOffset:number,yOffset:number,width:number,height:number,headquarters:CityMarker|null=null):LabelBounds[]{
  const occupied:LabelBounds[]=[],visible=new Set<string>();
  const dots:LabelBounds[]=[];
  const markers:CityMarker[]=headquarters?[headquarters,...cities.filter(c=>c.id!==headquarters.id)]:cities;
  for(const city of markers){const isHeadquarters=city.id===headquarters?.id;const x=city.point[0]*s+xOffset,y=city.point[1]*s+yOffset;if(x<5||x>width-5||y<5||y>height-5)continue;
   const radius=isHeadquarters?9:6;const dot:LabelBounds=[x-radius,y-radius,x+radius,y+radius];if(dots.some(b=>overlaps(b,dot)))continue;dots.push(dot);visible.add(city.id);
   let node=this.markers.get(city.id);if(!node){const root=document.createElement("div"),label=document.createElement("span");root.className="industrial-city";root.dataset.cityId=city.id;root.append(label);this.host.append(root);node={root,label};this.markers.set(city.id,node);}
   node.root.hidden=false;node.root.style.left=x+"px";node.root.style.top=y+"px";node.root.dataset.territory=city.territoryKey;node.root.classList.toggle("is-headquarters",isHeadquarters);node.label.textContent=city.name+(isHeadquarters?" · Sede":"");
   const half=node.label.textContent.length*3.6+5,label:LabelBounds=[x-half,y-(isHeadquarters?26:22),x+half,y-radius];
   node.label.hidden=label[0]<0||label[1]<0||label[2]>width||occupied.some(b=>overlaps(b,label));if(!node.label.hidden)occupied.push(label);
  }
  for(const [id,node] of this.markers)if(!visible.has(id))node.root.hidden=true;
  return [...occupied,...dots];
 }
}
