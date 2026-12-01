export const realMap: {height: ((x:number,z:number)=>number)|null;photo:{data:Uint8ClampedArray;width:number;height:number}|null;attribution:string};
export function loadRealMap():Promise<typeof realMap>;
