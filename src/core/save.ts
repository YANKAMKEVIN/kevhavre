import { PLACEABLE, type BuildingType } from '../data/buildings';
import { CHAPTERS } from '../data/chapters';
import { SAVE_VERSION } from './constants';
import { hashString } from './rng';
import { refresh } from './sim';
import type { Building, GameState } from './state';
import { World } from './world';

export class SaveError extends Error {}

const APP = 'kevhavre';
const ARRAYS = ['terrain', 'road', 'zone'] as const;
type ArrayKey = (typeof ARRAYS)[number];
const TYPES: readonly BuildingType[] = ['res', 'com', 'ind', ...PLACEABLE];

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

interface Envelope {
  app: string;
  v: number;
  sum: string;
  savedAt: number;
  data: Record<string, unknown>;
}

export function checksum(text: string): string {
  return hashString(text).toString(16).padStart(8, '0');
}

export function serialize(w: World, now = Date.now()): string {
  w.syncRng();
  const data: Record<string, unknown> = { ...w.s };
  for (const k of ARRAYS) data[k] = bytesToB64(w.s[k]);
  const json = JSON.stringify(data);
  const env: Envelope = { app: APP, v: SAVE_VERSION, sum: checksum(json), savedAt: now, data: JSON.parse(json) as Record<string, unknown> };
  return JSON.stringify(env);
}

export function deserialize(raw: string): World {
  let env: Envelope;
  try {
    env = JSON.parse(raw) as Envelope;
  } catch {
    throw new SaveError('Sauvegarde illisible');
  }
  if (!env || typeof env !== 'object' || env.app !== APP || typeof env.data !== 'object' || env.data === null) {
    throw new SaveError('Ce fichier n’est pas une sauvegarde de Kevhavre');
  }
  if (env.sum !== checksum(JSON.stringify(env.data))) throw new SaveError('Sauvegarde corrompue (somme de contrôle)');
  if (typeof env.v !== 'number' || env.v < 1) throw new SaveError('Version de sauvegarde inconnue');
  if (env.v > SAVE_VERSION) throw new SaveError('Sauvegarde d’une version plus récente du jeu');
  const w = new World(sanitize(migrate(env.data, env.v)));
  refresh(w);
  return w;
}

type Migration = (d: Record<string, unknown>) => void;

/** MIGRATIONS[n] fait passer une sauvegarde de la version n à n + 1. */
export const MIGRATIONS: Record<number, Migration> = {
  1: (d) => {
    // v1 → v2 : les emprunts et l'historique mensuel apparaissent, les impôts deviennent par zone.
    const tax = typeof d.tax === 'number' ? d.tax : 9;
    d.taxes ??= { res: tax, com: tax, ind: tax };
    delete d.tax;
    d.loan ??= null;
    d.history ??= [];
  },
};

export function migrate(d: Record<string, unknown>, from: number): Record<string, unknown> {
  let v = from;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new SaveError(`Aucune migration depuis la version ${v}`);
    m(d);
    v++;
  }
  d.version = SAVE_VERSION;
  return d;
}

const num = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const int = (v: unknown, def: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(num(v, def))));

function sanitize(d: Record<string, unknown>): GameState {
  const w = int(d.w, 64, 8, 256);
  const h = int(d.h, 64, 8, 256);
  const n = w * h;
  const arrays = {} as Record<ArrayKey, Uint8Array>;
  for (const k of ARRAYS) {
    if (typeof d[k] !== 'string') throw new SaveError(`Grille ${k} manquante`);
    const bytes = b64ToBytes(d[k] as string);
    if (bytes.length !== n) throw new SaveError(`Grille ${k} de taille inattendue`);
    arrays[k] = bytes;
  }
  const occupied = new Set<number>();
  const buildings: Building[] = [];
  for (const raw of Array.isArray(d.buildings) ? (d.buildings as Partial<Building>[]) : []) {
    if (!raw || !TYPES.includes(raw.type as BuildingType)) continue;
    const x = num(raw.x, -1);
    const y = num(raw.y, -1);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= w || y >= h) continue;
    if (occupied.has(y * w + x)) continue;
    occupied.add(y * w + x);
    buildings.push({
      id: int(raw.id, 0, 0, 1e9),
      type: raw.type as BuildingType,
      x,
      y,
      level: int(raw.level, 1, 1, 3),
      variant: int(raw.variant, 0, 0, 3),
      powered: raw.powered === true,
      watered: raw.watered === true,
      fire: int(raw.fire, 0, 0, 30),
      abandoned: raw.abandoned === true,
      dark: int(raw.dark, 0, 0, 1000),
      built: num(raw.built, 0),
    });
  }
  const t = (d.taxes ?? {}) as Record<string, unknown>;
  const loan = d.loan as { remaining?: unknown; monthly?: unknown } | null;
  const stats = { maxPop: 0, firesPut: 0, firesLost: 0, roadsBuilt: 0, spent: 0, monthsPositive: 0, ...((d.stats ?? {}) as object) };
  const maxId = buildings.reduce((m, b) => Math.max(m, b.id), 0);
  return {
    version: SAVE_VERSION,
    seed: num(d.seed, 1),
    mapId: d.mapId === 'archipel' || d.mapId === 'baie' ? d.mapId : 'delta',
    difficulty: d.difficulty === 'facile' || d.difficulty === 'exigeant' ? d.difficulty : 'normal',
    cityName: typeof d.cityName === 'string' ? d.cityName.slice(0, 28) : 'Kevhavre',
    day: int(d.day, 0, 0, 1e7),
    w,
    h,
    terrain: arrays.terrain,
    road: arrays.road,
    zone: arrays.zone,
    buildings,
    nextId: Math.max(int(d.nextId, 1, 1, 2e9), maxId + 1),
    money: num(d.money, 0),
    taxes: { res: int(t.res, 9, 0, 20), com: int(t.com, 9, 0, 20), ind: int(t.ind, 9, 0, 20) },
    loan: loan && typeof loan === 'object' ? { remaining: num(loan.remaining, 0), monthly: num(loan.monthly, 330) } : null,
    chapter: int(d.chapter, 0, 0, CHAPTERS.length - 1),
    victory: d.victory === true,
    lastIncome: num(d.lastIncome, 0),
    lastExpenses: num(d.lastExpenses, 0),
    history: Array.isArray(d.history) ? (d.history as GameState['history']).slice(-240) : [],
    log: Array.isArray(d.log) ? (d.log as GameState['log']).slice(-150) : [],
    stats,
    rng: num(d.rng, 1),
  };
}

/* ------------------------------------------------------------------ */
/* Emplacements (localStorage) avec copie de secours                    */
/* ------------------------------------------------------------------ */

export type Slot = 'auto' | '1' | '2' | '3';
export const SLOTS: readonly Slot[] = ['auto', '1', '2', '3'];

export interface SlotStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface SlotInfo {
  slot: Slot;
  city: string;
  day: number;
  pop: number;
  chapter: number;
  savedAt: number;
}

const key = (slot: Slot): string => `${APP}.save.${slot}`;

export function saveToSlot(store: SlotStore, slot: Slot, w: World): void {
  const raw = serialize(w);
  const prev = store.getItem(key(slot));
  if (prev) store.setItem(`${key(slot)}.bak`, prev);
  store.setItem(key(slot), raw);
  const meta: SlotInfo = { slot, city: w.s.cityName, day: w.s.day, pop: w.stats.pop, chapter: w.s.chapter, savedAt: Date.now() };
  store.setItem(`${key(slot)}.meta`, JSON.stringify(meta));
}

/** Charge un emplacement ; bascule sur la copie de secours si la principale est abîmée. */
export function loadFromSlot(store: SlotStore, slot: Slot): { world: World; fromBackup: boolean } | null {
  const raw = store.getItem(key(slot));
  if (raw) {
    try {
      return { world: deserialize(raw), fromBackup: false };
    } catch {
      /* on tente la copie de secours */
    }
  }
  const bak = store.getItem(`${key(slot)}.bak`);
  if (bak) {
    try {
      return { world: deserialize(bak), fromBackup: true };
    } catch {
      return null;
    }
  }
  return null;
}

export function slotInfo(store: SlotStore, slot: Slot): SlotInfo | null {
  try {
    const m = store.getItem(`${key(slot)}.meta`);
    return m ? (JSON.parse(m) as SlotInfo) : null;
  } catch {
    return null;
  }
}

export function deleteSlot(store: SlotStore, slot: Slot): void {
  store.removeItem(key(slot));
  store.removeItem(`${key(slot)}.bak`);
  store.removeItem(`${key(slot)}.meta`);
}
