import { parseSnapshot, type GameSnapshot } from "../simulation/state.ts";
export interface SaveRepository { save(id: string, snapshot: GameSnapshot): Promise<void>; load(id: string): Promise<GameSnapshot | null>; }
export class LocalSaves implements SaveRepository {
  constructor(private readonly storage: Storage) {}
  async save(id: string, snapshot: GameSnapshot) { this.storage.setItem("crudo:v1:" + id, JSON.stringify(snapshot)); }
  async load(id: string) { const raw = this.storage.getItem("crudo:v1:" + id); return raw === null ? null : parseSnapshot(raw); }
}
