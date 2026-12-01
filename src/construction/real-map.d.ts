export const MAP_HALF:1536;
export type SandboxMapId="oilcreek"|"permian"|"santapaula";
export const SANDBOX_MAPS:Record<SandboxMapId,{title:string;lat:number;lon:number;material:string}>;
export const realMap:{id:SandboxMapId;height:((x:number,z:number)=>number)|null;attribution:string};
export function loadRealMap(id?:SandboxMapId,signal?:AbortSignal):Promise<typeof realMap>;
