/** Constantes globales de la simulation. Un « tick » de simulation = un jour. */
export const MAP_SIZE = 64;
export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const START_MONEY = 30000;
export const SAVE_VERSION = 2;

export const enum Terrain {
  Deep = 0,
  Water = 1,
  Sand = 2,
  Grass = 3,
  Forest = 4,
  Hill = 5,
}

export const enum Road {
  None = 0,
  Street = 1,
  Bridge = 2,
}

export const enum Zone {
  None = 0,
  Res = 1,
  Com = 2,
  Ind = 3,
}

export const ROAD_COST = 12;
export const BRIDGE_COST = 70;
export const ZONE_COST = 6;
export const CLEAR_FOREST_COST = 8;
export const BULLDOZE_COST = 6;
export const ROAD_UPKEEP = 0.4;
export const BRIDGE_UPKEEP = 2;

/** Distance (Tchebychev) maximale entre une parcelle et une route pour y avoir accès. */
export const ACCESS_RANGE = 2;

export const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'] as const;
