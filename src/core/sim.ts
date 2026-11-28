import { DAYS_PER_MONTH, MAP_SIZE, SAVE_VERSION } from './constants';
import { closeMonth, computeDemand, computeHappiness, countPopulation, DIFF } from './economy';
import { igniteFires, updateFires } from './events';
import { growZones } from './growth';
import { computeMaps } from './maps';
import { generateTerrain } from './mapgen';
import { distributeUtilities } from './networks';
import { checkObjectives } from './objectives';
import { Rng } from './rng';
import type { Difficulty, GameState, MapId } from './state';
import { World } from './world';

export interface NewGameOptions {
  seed: number;
  mapId: MapId;
  difficulty: Difficulty;
  cityName: string;
}

export function newGame(o: NewGameOptions): World {
  const size = MAP_SIZE;
  const terrain = generateTerrain(o.seed, o.mapId, size);
  const n = size * size;
  const state: GameState = {
    version: SAVE_VERSION,
    seed: o.seed,
    mapId: o.mapId,
    difficulty: o.difficulty,
    cityName: o.cityName.trim().slice(0, 28) || 'Kevhavre',
    day: 0,
    w: size,
    h: size,
    terrain,
    road: new Uint8Array(n),
    zone: new Uint8Array(n),
    buildings: [],
    nextId: 1,
    money: DIFF[o.difficulty].startMoney,
    taxes: { res: 9, com: 9, ind: 9 },
    loan: null,
    chapter: 0,
    victory: false,
    lastIncome: 0,
    lastExpenses: 0,
    history: [],
    log: [],
    stats: { maxPop: 0, firesPut: 0, firesLost: 0, roadsBuilt: 0, spent: 0, monthsPositive: 0 },
    rng: new Rng(o.seed ^ 0x5bd1e995).getState(),
  };
  const w = new World(state);
  w.log(`Fondation de ${state.cityName}. Le delta n’attend plus que vous.`, 'chapitre');
  refresh(w);
  return w;
}

/** Recalcule tout ce qui est dérivé (après chargement ou modification massive). */
export function refresh(w: World): void {
  distributeUtilities(w);
  computeMaps(w);
  countPopulation(w);
  computeHappiness(w);
  computeDemand(w);
}

/** Avance la simulation d'un jour. */
export function step(w: World): void {
  const s = w.s;
  s.day++;
  if (w.netDirty || s.day % 5 === 0) {
    distributeUtilities(w);
    countPopulation(w);
  }
  if (w.mapsDirty && s.day % 3 === 0) computeMaps(w);
  if (s.day % 5 === 0) {
    computeHappiness(w);
    computeDemand(w);
  }
  growZones(w);
  updateFires(w);
  if (s.day % DAYS_PER_MONTH === 0) {
    computeMaps(w);
    countPopulation(w);
    computeHappiness(w);
    computeDemand(w);
    igniteFires(w);
    closeMonth(w);
    w.events.push({ kind: 'month' });
  }
  if (s.day % 5 === 0) checkObjectives(w);
}

export function runDays(w: World, days: number): void {
  for (let i = 0; i < days; i++) step(w);
}
