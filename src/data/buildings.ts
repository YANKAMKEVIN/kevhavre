import { Zone } from '../core/constants';

export type CoverKey = 'parc' | 'ecole' | 'sante' | 'police' | 'feu' | 'culture';
export const COVER_KEYS: readonly CoverKey[] = ['parc', 'ecole', 'sante', 'police', 'feu', 'culture'];

export type Category = 'energie' | 'eau' | 'services' | 'loisirs' | 'economie' | 'monuments';

export type ZoneType = 'res' | 'com' | 'ind';
export type PlaceableType =
  | 'eolienne'
  | 'pompe'
  | 'parc'
  | 'centrale'
  | 'ecole'
  | 'police'
  | 'pompiers'
  | 'chateau'
  | 'hopital'
  | 'place'
  | 'port'
  | 'universite'
  | 'solaire'
  | 'epuration'
  | 'musee'
  | 'stade'
  | 'maremotrice'
  | 'opera'
  | 'roue'
  | 'phare';
export type BuildingType = ZoneType | PlaceableType;

export interface BuildingDef {
  id: PlaceableType;
  name: string;
  cat: Category;
  size: 1 | 2 | 3;
  cost: number;
  /** Entretien mensuel. */
  upkeep: number;
  /** Chapitre à partir duquel il est débloqué. */
  tier: number;
  /** >0 : production électrique ; <0 : consommation. */
  power: number;
  /** >0 : production d'eau ; <0 : consommation. */
  water: number;
  cover?: CoverKey;
  radius?: number;
  pollution?: number;
  pollRadius?: number;
  jobs: number;
  /** Doit toucher l'eau (pompe, port…). */
  shore?: boolean;
  /** Bonus de bonheur global une fois construit. */
  happy?: number;
  /** Une seule occurrence possible. */
  unique?: boolean;
  desc: string;
}

const D = (d: Omit<BuildingDef, 'jobs'> & { jobs?: number }): BuildingDef => ({ jobs: 0, ...d });

export const BUILDINGS: Record<PlaceableType, BuildingDef> = {
  eolienne: D({ id: 'eolienne', name: 'Éolienne', cat: 'energie', size: 1, cost: 650, upkeep: 18, tier: 0, power: 45, water: 0, desc: 'Électricité propre et modeste. Produit 50 % de plus sur une colline.' }),
  pompe: D({ id: 'pompe', name: 'Pompe à eau', cat: 'eau', size: 1, cost: 500, upkeep: 16, tier: 0, power: -2, water: 70, shore: true, desc: 'Puise l’eau du delta. Doit toucher l’eau.' }),
  parc: D({ id: 'parc', name: 'Jardin', cat: 'loisirs', size: 1, cost: 220, upkeep: 6, tier: 0, power: 0, water: -1, cover: 'parc', radius: 4, desc: 'Un carré de verdure qui fait monter la valeur du quartier.' }),
  centrale: D({ id: 'centrale', name: 'Centrale à charbon', cat: 'energie', size: 2, cost: 4200, upkeep: 110, tier: 1, power: 420, water: -10, pollution: 9, pollRadius: 7, jobs: 40, desc: 'Beaucoup d’électricité, beaucoup de fumée.' }),
  ecole: D({ id: 'ecole', name: 'École', cat: 'services', size: 2, cost: 1800, upkeep: 60, tier: 1, power: -6, water: -4, cover: 'ecole', radius: 9, jobs: 20, desc: 'Instruit les enfants du quartier. Nécessaire aux immeubles.' }),
  police: D({ id: 'police', name: 'Commissariat', cat: 'services', size: 1, cost: 1200, upkeep: 55, tier: 1, power: -4, water: -2, cover: 'police', radius: 8, jobs: 14, desc: 'Fait reculer la délinquance.' }),
  pompiers: D({ id: 'pompiers', name: 'Caserne de pompiers', cat: 'services', size: 1, cost: 1200, upkeep: 55, tier: 1, power: -4, water: -4, cover: 'feu', radius: 8, jobs: 14, desc: 'Éteint les incendies avant qu’ils ne se propagent.' }),
  chateau: D({ id: 'chateau', name: 'Château d’eau', cat: 'eau', size: 1, cost: 2600, upkeep: 60, tier: 2, power: -4, water: 260, desc: 'Grande réserve d’eau, peut se construire n’importe où.' }),
  hopital: D({ id: 'hopital', name: 'Hôpital', cat: 'services', size: 2, cost: 5200, upkeep: 150, tier: 2, power: -12, water: -10, cover: 'sante', radius: 12, jobs: 60, desc: 'Soigne les habitants. Nécessaire aux tours résidentielles.' }),
  place: D({ id: 'place', name: 'Place à platanes', cat: 'loisirs', size: 2, cost: 1600, upkeep: 22, tier: 2, power: -1, water: -2, cover: 'parc', radius: 7, happy: 1, desc: 'Une place ombragée, fontaine et terrasses.' }),
  port: D({ id: 'port', name: 'Port de commerce', cat: 'economie', size: 2, cost: 6500, upkeep: 110, tier: 2, power: -10, water: -4, pollution: 3, pollRadius: 4, jobs: 70, shore: true, unique: true, desc: 'Ouvre le commerce maritime : la demande industrielle et commerciale grimpe.' }),
  universite: D({ id: 'universite', name: 'Université', cat: 'services', size: 3, cost: 12000, upkeep: 260, tier: 3, power: -20, water: -12, cover: 'ecole', radius: 16, jobs: 90, happy: 3, desc: 'Le savoir attire les entreprises de pointe.' }),
  solaire: D({ id: 'solaire', name: 'Champ solaire', cat: 'energie', size: 2, cost: 7000, upkeep: 70, tier: 3, power: 300, water: 0, jobs: 6, desc: 'Électricité propre et abondante.' }),
  epuration: D({ id: 'epuration', name: 'Station d’épuration', cat: 'eau', size: 2, cost: 6000, upkeep: 130, tier: 3, power: -14, water: 120, jobs: 20, desc: 'Recycle l’eau et divise par deux la pollution alentour.', radius: 11 }),
  musee: D({ id: 'musee', name: 'Musée', cat: 'loisirs', size: 2, cost: 8000, upkeep: 130, tier: 3, power: -10, water: -4, cover: 'culture', radius: 13, jobs: 25, happy: 2, desc: 'Culture et prestige pour tout le quartier.' }),
  stade: D({ id: 'stade', name: 'Stade', cat: 'loisirs', size: 3, cost: 15000, upkeep: 220, tier: 3, power: -20, water: -10, cover: 'parc', radius: 15, jobs: 40, happy: 4, desc: 'Les soirs de match, toute la ville vibre.' }),
  maremotrice: D({ id: 'maremotrice', name: 'Usine marémotrice', cat: 'energie', size: 2, cost: 20000, upkeep: 160, tier: 4, power: 1000, water: 0, shore: true, jobs: 30, desc: 'La marée fait tourner les turbines. Doit toucher l’eau.' }),
  opera: D({ id: 'opera', name: 'Opéra', cat: 'monuments', size: 3, cost: 30000, upkeep: 300, tier: 4, power: -24, water: -10, cover: 'culture', radius: 20, jobs: 60, happy: 6, unique: true, desc: 'Le joyau art déco de la cité.' }),
  roue: D({ id: 'roue', name: 'Grande Roue', cat: 'monuments', size: 2, cost: 18000, upkeep: 160, tier: 4, power: -16, water: 0, cover: 'parc', radius: 16, jobs: 20, happy: 5, unique: true, desc: 'On voit tout le delta depuis la nacelle.' }),
  phare: D({ id: 'phare', name: 'Grand Phare', cat: 'monuments', size: 2, cost: 60000, upkeep: 200, tier: 5, power: -30, water: 0, cover: 'culture', radius: 24, jobs: 30, happy: 10, shore: true, unique: true, desc: 'Le phare de la métropole. Son feu marque l’accomplissement de Kevhavre.' }),
};

export const PLACEABLE: readonly PlaceableType[] = Object.keys(BUILDINGS) as PlaceableType[];

export const CATEGORIES: readonly { id: Category; name: string }[] = [
  { id: 'energie', name: 'Énergie' },
  { id: 'eau', name: 'Eau' },
  { id: 'services', name: 'Services' },
  { id: 'loisirs', name: 'Loisirs' },
  { id: 'economie', name: 'Économie' },
  { id: 'monuments', name: 'Monuments' },
];

/** Caractéristiques des bâtiments de zone par niveau (index 1..3). */
export interface ZoneLevel {
  cap: number;
  power: number;
  water: number;
  pollution: number;
}

export const ZONE_STATS: Record<ZoneType, readonly ZoneLevel[]> = {
  res: [
    { cap: 0, power: 0, water: 0, pollution: 0 },
    { cap: 10, power: 1, water: 1, pollution: 0 },
    { cap: 28, power: 2, water: 2, pollution: 0 },
    { cap: 64, power: 4, water: 4, pollution: 0 },
  ],
  com: [
    { cap: 0, power: 0, water: 0, pollution: 0 },
    { cap: 6, power: 1, water: 1, pollution: 0 },
    { cap: 16, power: 3, water: 2, pollution: 0 },
    { cap: 38, power: 5, water: 3, pollution: 0.5 },
  ],
  ind: [
    { cap: 0, power: 0, water: 0, pollution: 0 },
    { cap: 10, power: 2, water: 1, pollution: 2.5 },
    { cap: 24, power: 4, water: 3, pollution: 4 },
    { cap: 44, power: 7, water: 4, pollution: 5 },
  ],
};

export const ZONE_OF: Record<Zone, ZoneType | null> = { [Zone.None]: null, [Zone.Res]: 'res', [Zone.Com]: 'com', [Zone.Ind]: 'ind' };
export const ZONE_NAMES: Record<ZoneType, string> = { res: 'Résidentiel', com: 'Commerces', ind: 'Industrie' };

export function isZoneType(t: BuildingType): t is ZoneType {
  return t === 'res' || t === 'com' || t === 'ind';
}

export function sizeOf(t: BuildingType): number {
  return isZoneType(t) ? 1 : BUILDINGS[t].size;
}
