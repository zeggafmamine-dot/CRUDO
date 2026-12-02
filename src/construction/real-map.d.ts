export const MAP_HALF:1536;
export type SandboxMapId="oilcreek"|"permian"|"santapaula"|"baku";
export const SANDBOX_MAPS:Record<SandboxMapId,{title:string;lat:number;lon:number;material:string}>;
export const realMap:{id:SandboxMapId;height:((x:number,z:number)=>number)|null;attribution:string};
export function loadRealMap(id?:SandboxMapId,signal?:AbortSignal):Promise<typeof realMap>;

export function elevationExtent(id:SandboxMapId):{cx:number;cy:number;scale:number;x0:number;x1:number;y0:number;y1:number;zoom:number};
