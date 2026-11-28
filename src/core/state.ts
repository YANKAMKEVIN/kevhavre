import type { BuildingType } from '../data/buildings';

export type MapId = 'delta' | 'archipel' | 'baie';
export type Difficulty = 'facile' | 'normal' | 'exigeant';

export interface Building {
  id: number;
  type: BuildingType;
  x: number;
  y: number;
  /** Niveau 1..3 pour les zones, 1 pour les équipements. */
  level: number;
  variant: number;
  powered: boolean;
  watered: boolean;
  /** Jours d'incendie restants (0 = pas de feu). */
  fire: number;
  abandoned: boolean;
  /** Jours consécutifs sans électricité. */
  dark: number;
  built: number;
}

export interface LogEntry {
  day: number;
  text: string;
  kind: 'info' | 'bon' | 'alerte' | 'chapitre';
  x?: number;
  y?: number;
}

export interface MonthRecord {
  pop: number;
  money: number;
  income: number;
  expenses: number;
  happy: number;
}

export interface Loan {
  remaining: number;
  monthly: number;
}

export interface Stats {
  maxPop: number;
  firesPut: number;
  firesLost: number;
  roadsBuilt: number;
  spent: number;
  monthsPositive: number;
}

export interface Taxes {
  res: number;
  com: number;
  ind: number;
}

/** État sérialisable complet d'une partie. */
export interface GameState {
  version: number;
  seed: number;
  mapId: MapId;
  difficulty: Difficulty;
  cityName: string;
  day: number;
  w: number;
  h: number;
  terrain: Uint8Array;
  road: Uint8Array;
  zone: Uint8Array;
  buildings: Building[];
  nextId: number;
  money: number;
  taxes: Taxes;
  loan: Loan | null;
  chapter: number;
  victory: boolean;
  /** Bilan du dernier mois. */
  lastIncome: number;
  lastExpenses: number;
  history: MonthRecord[];
  log: LogEntry[];
  stats: Stats;
  rng: number;
}
