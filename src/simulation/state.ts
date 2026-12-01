export const SAVE_VERSION = 1;
export interface GameSnapshot {
  schemaVersion: 1;
  scenarioId: string;
  date: string;
  seed: number;
  camera: { x: number; y: number; zoom: number };
  selectedLocation: [number, number] | null;
  economy: { balanceMinor: number; transactions: Transaction[] };
  industry: { companies: Company[]; installations: Installation[] };
  transport: { links: TransportLink[] };
}
export interface Transaction { id: string; date: string; amountMinor: number; companyId: string; }
export interface Company { id: string; name: string; }
export interface Installation { id: string; companyId: string; fieldId?: string; modelId: string; lon: number; lat: number; }
export interface TransportLink { id: string; from: string; to: string; mode: "rail" | "road" | "sea" | "pipeline"; }
export function initialSnapshot(scenarioId: string, date: string): GameSnapshot {
  return { schemaVersion: SAVE_VERSION, scenarioId, date, seed: 1, camera: { x: 0, y: 0, zoom: 1 }, selectedLocation: null,
    economy: { balanceMinor: 0, transactions: [] }, industry: { companies: [], installations: [] }, transport: { links: [] } };
}
export function parseSnapshot(raw: string): GameSnapshot {
  const v: unknown = JSON.parse(raw);
  if (!v || typeof v !== "object") throw new Error("Partida inválida");
  const x = v as GameSnapshot;
  if (x.schemaVersion !== SAVE_VERSION || typeof x.scenarioId !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(x.date) || !Number.isFinite(Date.parse(x.date)) ||
      !Number.isInteger(x.seed) || !x.camera || ![x.camera.x, x.camera.y, x.camera.zoom].every(Number.isFinite) ||
      x.camera.zoom < 1 || x.camera.zoom > 8 ||
      !Number.isSafeInteger(x.economy?.balanceMinor) || !Array.isArray(x.economy?.transactions) ||
      !Array.isArray(x.industry?.companies) || !Array.isArray(x.industry?.installations) || !Array.isArray(x.transport?.links) ||
      !(x.selectedLocation === null || (Array.isArray(x.selectedLocation) && x.selectedLocation.length === 2 && x.selectedLocation.every(Number.isFinite)))) {
    throw new Error("Versión o estructura de partida no compatible");
  }
  return x;
}
