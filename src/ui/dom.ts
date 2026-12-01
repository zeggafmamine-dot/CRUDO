export function el<T extends HTMLElement=HTMLElement>(id:string):T{
  const node=document.getElementById(id);if(!node)throw new Error("Elemento de interfaz ausente: "+id);return node as T;
}
