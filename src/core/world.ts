import { BUILDINGS, COVER_KEYS, isZoneType, sizeOf, ZONE_STATS, type BuildingType, type CoverKey, type ZoneType } from '../data/buildings';
import { ACCESS_RANGE, Road, Terrain } from './constants';
import { Rng, rngFromState } from './rng';
import type { Building, GameState, LogEntry } from './state';

export interface Demand {
  res: number;
  com: number;
  ind: number;
}

export interface CityStats {
  pop: number;
  workers: number;
  comJobs: number;
  indJobs: number;
  serviceJobs: number;
  powerSupply: number;
  powerDemand: number;
  waterSupply: number;
  waterDemand: number;
  happy: number;
  unemployment: number;
  avgPollution: number;
  avgCrime: number;
  avgLand: number;
  /** Pollution moyenne respirée par les habitants. */
  homePollution: number;
}

/**
 * Le monde : l'état sérialisable plus toutes les données dérivées
 * (index des tuiles, réseaux, cartes d'influence) recalculées à la demande.
 */
export class World {
  readonly s: GameState;
  readonly rng: Rng;
  /** Identifiant du bâtiment sur chaque tuile, 0 si aucun. */
  tileB: Int32Array;
  /** Composante connexe du réseau routier (0 = pas de route). */
  comp: Int32Array;
  pollution: Float32Array;
  crime: Float32Array;
  land: Float32Array;
  cover: Record<CoverKey, Float32Array>;
  demand: Demand = { res: 0.6, com: 0.3, ind: 0.4 };
  stats: CityStats = {
    pop: 0, workers: 0, comJobs: 0, indJobs: 0, serviceJobs: 0, powerSupply: 0, powerDemand: 0,
    waterSupply: 0, waterDemand: 0, happy: 60, unemployment: 0, avgPollution: 0, avgCrime: 0, avgLand: 0, homePollution: 0,
  };
  /** Les réseaux doivent être recalculés. */
  netDirty = true;
  mapsDirty = true;
  /** Version incrémentée à chaque modification visible (pour le rendu). */
  rev = 1;
  private byId = new Map<number, Building>();
  /** Évènements à destination de l'interface (sons, toasts). */
  events: { kind: string; text?: string; x?: number; y?: number }[] = [];

  constructor(state: GameState) {
    this.s = state;
    this.rng = rngFromState(state.rng);
    const n = state.w * state.h;
    this.tileB = new Int32Array(n);
    this.comp = new Int32Array(n);
    this.pollution = new Float32Array(n);
    this.crime = new Float32Array(n);
    this.land = new Float32Array(n);
    this.cover = Object.fromEntries(COVER_KEYS.map((k) => [k, new Float32Array(n)])) as Record<CoverKey, Float32Array>;
    this.reindex();
  }

  get w(): number {
    return this.s.w;
  }
  get h(): number {
    return this.s.h;
  }

  idx(x: number, y: number): number {
    return y * this.s.w + x;
  }
  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.s.w && y < this.s.h;
  }
  terrainAt(x: number, y: number): Terrain {
    return this.s.terrain[this.idx(x, y)] as Terrain;
  }
  isWater(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.s.terrain[this.idx(x, y)]! <= Terrain.Water;
  }
  isLand(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.s.terrain[this.idx(x, y)]! >= Terrain.Sand;
  }

  syncRng(): void {
    this.s.rng = this.rng.getState();
  }

  /** Reconstruit l'index tuile → bâtiment. */
  reindex(): void {
    this.tileB.fill(0);
    this.byId.clear();
    for (const b of this.s.buildings) {
      this.byId.set(b.id, b);
      const sz = sizeOf(b.type);
      for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) this.tileB[this.idx(b.x + dx, b.y + dy)] = b.id;
    }
    this.netDirty = true;
    this.mapsDirty = true;
    this.rev++;
  }

  building(id: number): Building | undefined {
    return this.byId.get(id);
  }

  buildingAt(x: number, y: number): Building | undefined {
    if (!this.inBounds(x, y)) return undefined;
    const id = this.tileB[this.idx(x, y)]!;
    return id ? this.byId.get(id) : undefined;
  }

  addBuilding(type: BuildingType, x: number, y: number, level = 1): Building {
    const b: Building = {
      id: this.s.nextId++, type, x, y, level, variant: this.rng.int(0, 4),
      powered: false, watered: false, fire: 0, abandoned: false, dark: 0, built: this.s.day,
    };
    this.s.buildings.push(b);
    this.byId.set(b.id, b);
    const sz = sizeOf(type);
    for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) this.tileB[this.idx(x + dx, y + dy)] = b.id;
    this.netDirty = true;
    this.mapsDirty = true;
    this.rev++;
    return b;
  }

  removeBuilding(b: Building): void {
    const i = this.s.buildings.indexOf(b);
    if (i >= 0) this.s.buildings.splice(i, 1);
    this.byId.delete(b.id);
    const sz = sizeOf(b.type);
    for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) this.tileB[this.idx(b.x + dx, b.y + dy)] = 0;
    this.netDirty = true;
    this.mapsDirty = true;
    this.rev++;
  }

  count(type: BuildingType): number {
    let n = 0;
    for (const b of this.s.buildings) if (b.type === type) n++;
    return n;
  }

  /** Capacité effective (habitants ou emplois) d'un bâtiment de zone. */
  capacity(b: Building): number {
    if (!isZoneType(b.type)) return BUILDINGS[b.type].jobs;
    if (b.abandoned || b.fire > 0) return 0;
    const cap = ZONE_STATS[b.type][b.level]!.cap;
    return b.powered ? cap : Math.floor(cap * 0.4);
  }

  /** Une route est-elle à portée d'accès de l'emprise (x, y, taille) ? Renvoie sa composante. */
  accessComp(x: number, y: number, size: number, range = ACCESS_RANGE): number {
    let best = 0;
    let bestD = 99;
    for (let yy = y - range; yy < y + size + range; yy++) {
      for (let xx = x - range; xx < x + size + range; xx++) {
        if (!this.inBounds(xx, yy)) continue;
        const c = this.comp[this.idx(xx, yy)]!;
        if (!c) continue;
        const d = Math.max(Math.max(x - xx, xx - (x + size - 1), 0), Math.max(y - yy, yy - (y + size - 1), 0));
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    }
    return best;
  }

  touchesWater(x: number, y: number, size: number): boolean {
    for (let i = -1; i <= size; i++) {
      if (this.isWater(x + i, y - 1) || this.isWater(x + i, y + size) || this.isWater(x - 1, y + i) || this.isWater(x + size, y + i)) return true;
    }
    return false;
  }

  hasRoad(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.s.road[this.idx(x, y)] !== Road.None;
  }

  log(text: string, kind: LogEntry['kind'] = 'info', x?: number, y?: number): void {
    this.s.log.push({ day: this.s.day, text, kind, x, y });
    if (this.s.log.length > 150) this.s.log.splice(0, this.s.log.length - 150);
    this.events.push({ kind: `log-${kind}`, text, x, y });
  }

  zoneCount(z: ZoneType): number {
    let n = 0;
    for (const b of this.s.buildings) if (b.type === z && !b.abandoned) n++;
    return n;
  }
}
