import { BUILDINGS, isZoneType, sizeOf, type PlaceableType } from '../data/buildings';
import { CHAPTERS } from '../data/chapters';
import { BRIDGE_COST, BULLDOZE_COST, CLEAR_FOREST_COST, Road, ROAD_COST, Terrain, Zone, ZONE_COST } from './constants';
import { LOAN_AMOUNT, LOAN_MONTHLY, LOAN_TOTAL } from './economy';
import type { World } from './world';

export interface Result {
  ok: boolean;
  cost: number;
  reason?: string;
}

const fail = (reason: string): Result => ({ ok: false, cost: 0, reason });

export function isUnlocked(w: World, t: PlaceableType): boolean {
  return BUILDINGS[t].tier <= w.s.chapter || w.s.victory;
}

/** Vérifie qu'un équipement peut être posé, sans rien modifier. */
export function canPlace(w: World, t: PlaceableType, x: number, y: number): Result {
  const def = BUILDINGS[t];
  if (!isUnlocked(w, t)) return fail(`Débloqué au rang ${CHAPTERS[def.tier]?.rank ?? '?'}`);
  if (def.unique && w.count(t) > 0) return fail('Déjà construit');
  let cost = def.cost;
  for (let dy = 0; dy < def.size; dy++) {
    for (let dx = 0; dx < def.size; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (!w.inBounds(xx, yy)) return fail('Hors de la carte');
      if (!w.isLand(xx, yy)) return fail('Il faut de la terre ferme');
      if (w.hasRoad(xx, yy)) return fail('Une route passe ici');
      const b = w.buildingAt(xx, yy);
      if (b && !(isZoneType(b.type) && b.level === 1)) return fail('Emplacement occupé');
      if (b) cost += BULLDOZE_COST;
      if (w.terrainAt(xx, yy) === Terrain.Forest) cost += CLEAR_FOREST_COST;
    }
  }
  if (def.shore && !w.touchesWater(x, y, def.size)) return fail('Doit toucher l’eau');
  if (w.s.money < cost) return fail('Fonds insuffisants');
  return { ok: true, cost };
}

export function placeBuilding(w: World, t: PlaceableType, x: number, y: number): Result {
  const r = canPlace(w, t, x, y);
  if (!r.ok) return r;
  const def = BUILDINGS[t];
  for (let dy = 0; dy < def.size; dy++) {
    for (let dx = 0; dx < def.size; dx++) {
      const b = w.buildingAt(x + dx, y + dy);
      if (b) w.removeBuilding(b);
      const i = w.idx(x + dx, y + dy);
      w.s.zone[i] = Zone.None;
      if (w.s.terrain[i] === Terrain.Forest) w.s.terrain[i] = Terrain.Grass;
    }
  }
  w.addBuilding(t, x, y, 1);
  pay(w, r.cost);
  w.events.push({ kind: 'build', x, y });
  return r;
}

/** Chemin en L entre deux tuiles (d'abord l'axe le plus long). */
export function lPath(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const out: [number, number][] = [];
  const horizFirst = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  let x = x0;
  let y = y0;
  out.push([x, y]);
  const stepX = (): void => {
    while (x !== x1) {
      x += Math.sign(x1 - x);
      out.push([x, y]);
    }
  };
  const stepY = (): void => {
    while (y !== y1) {
      y += Math.sign(y1 - y);
      out.push([x, y]);
    }
  };
  if (horizFirst) {
    stepX();
    stepY();
  } else {
    stepY();
    stepX();
  }
  return out;
}

export function roadCost(w: World, path: readonly [number, number][]): Result {
  let cost = 0;
  let any = false;
  for (const [x, y] of path) {
    if (!w.inBounds(x, y)) return fail('Hors de la carte');
    if (w.hasRoad(x, y)) continue;
    const ter = w.terrainAt(x, y);
    if (ter === Terrain.Deep) return fail('L’eau est trop profonde pour un pont');
    const b = w.buildingAt(x, y);
    if (b && !(isZoneType(b.type) && b.level === 1)) return fail('Un bâtiment bloque le passage');
    if (ter === Terrain.Water) {
      if (w.s.chapter < 1 && !w.s.victory) return fail('Les ponts arrivent au rang Village');
      cost += BRIDGE_COST;
    } else cost += ROAD_COST + (ter === Terrain.Forest ? CLEAR_FOREST_COST : 0) + (b ? BULLDOZE_COST : 0);
    any = true;
  }
  if (!any) return fail('Route déjà tracée');
  if (w.s.money < cost) return fail('Fonds insuffisants');
  return { ok: true, cost };
}

export function buildRoad(w: World, path: readonly [number, number][]): Result {
  const r = roadCost(w, path);
  if (!r.ok) return r;
  for (const [x, y] of path) {
    if (w.hasRoad(x, y)) continue;
    const i = w.idx(x, y);
    const b = w.buildingAt(x, y);
    if (b) w.removeBuilding(b);
    w.s.zone[i] = Zone.None;
    if (w.s.terrain[i] === Terrain.Forest) w.s.terrain[i] = Terrain.Grass;
    w.s.road[i] = w.s.terrain[i] === Terrain.Water ? Road.Bridge : Road.Street;
    w.s.stats.roadsBuilt++;
  }
  w.netDirty = true;
  w.mapsDirty = true;
  w.rev++;
  pay(w, r.cost);
  w.events.push({ kind: 'road' });
  return r;
}

function rectTiles(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const out: [number, number][] = [];
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) out.push([x, y]);
  return out;
}

export function zoneCost(w: World, x0: number, y0: number, x1: number, y1: number, z: Zone): Result & { tiles: number } {
  let cost = 0;
  let tiles = 0;
  for (const [x, y] of rectTiles(x0, y0, x1, y1)) {
    if (!w.isLand(x, y) || w.hasRoad(x, y)) continue;
    const i = w.idx(x, y);
    const b = w.buildingAt(x, y);
    if (b && !isZoneType(b.type)) continue;
    if (w.s.zone[i] === z) continue;
    cost += ZONE_COST + (w.s.terrain[i] === Terrain.Forest ? CLEAR_FOREST_COST : 0);
    tiles++;
  }
  if (!tiles) return { ok: false, cost: 0, tiles, reason: 'Rien à zoner ici' };
  if (w.s.money < cost) return { ok: false, cost, tiles, reason: 'Fonds insuffisants' };
  return { ok: true, cost, tiles };
}

export function zoneRect(w: World, x0: number, y0: number, x1: number, y1: number, z: Zone): Result {
  const r = zoneCost(w, x0, y0, x1, y1, z);
  if (!r.ok) return r;
  for (const [x, y] of rectTiles(x0, y0, x1, y1)) {
    if (!w.isLand(x, y) || w.hasRoad(x, y)) continue;
    const i = w.idx(x, y);
    const b = w.buildingAt(x, y);
    if (b && !isZoneType(b.type)) continue;
    if (w.s.zone[i] === z) continue;
    if (b) w.removeBuilding(b);
    w.s.zone[i] = z;
    if (w.s.terrain[i] === Terrain.Forest) w.s.terrain[i] = Terrain.Grass;
  }
  w.rev++;
  pay(w, r.cost);
  w.events.push({ kind: 'zone' });
  return { ok: true, cost: r.cost };
}

/** Démolit tout dans le rectangle (bâtiments, routes, zones). */
export function bulldozeRect(w: World, x0: number, y0: number, x1: number, y1: number): Result {
  const seen = new Set<number>();
  let cost = 0;
  const tiles = rectTiles(x0, y0, x1, y1);
  for (const [x, y] of tiles) {
    if (!w.inBounds(x, y)) continue;
    const b = w.buildingAt(x, y);
    if (b && !seen.has(b.id)) {
      seen.add(b.id);
      cost += BULLDOZE_COST * sizeOf(b.type) ** 2;
    }
    if (w.hasRoad(x, y)) cost += BULLDOZE_COST;
  }
  const zoned = tiles.some(([x, y]) => w.inBounds(x, y) && w.s.zone[w.idx(x, y)] !== Zone.None);
  if (!cost && !zoned) return fail('Rien à démolir');
  if (w.s.money < cost) return fail('Fonds insuffisants');
  for (const id of seen) {
    const b = w.building(id);
    if (b) w.removeBuilding(b);
  }
  for (const [x, y] of tiles) {
    if (!w.inBounds(x, y)) continue;
    const i = w.idx(x, y);
    w.s.road[i] = Road.None;
    w.s.zone[i] = Zone.None;
  }
  w.netDirty = true;
  w.mapsDirty = true;
  w.rev++;
  pay(w, cost);
  w.events.push({ kind: 'bulldoze' });
  return { ok: true, cost };
}

export function setTax(w: World, kind: 'res' | 'com' | 'ind', v: number): void {
  w.s.taxes[kind] = Math.max(0, Math.min(20, Math.round(v)));
}

export function takeLoan(w: World): Result {
  if (w.s.loan) return fail('Un emprunt est déjà en cours');
  w.s.money += LOAN_AMOUNT;
  w.s.loan = { remaining: LOAN_TOTAL, monthly: LOAN_MONTHLY };
  w.log(`La banque du delta prête ${LOAN_AMOUNT.toLocaleString('fr-FR')} ƒ (remboursement ${LOAN_MONTHLY} ƒ par mois).`, 'info');
  return { ok: true, cost: -LOAN_AMOUNT };
}

export function repayLoan(w: World): Result {
  if (!w.s.loan) return fail('Aucun emprunt');
  if (w.s.money < w.s.loan.remaining) return fail('Fonds insuffisants');
  const c = w.s.loan.remaining;
  w.s.money -= c;
  w.s.loan = null;
  w.log('Emprunt remboursé par anticipation.', 'bon');
  return { ok: true, cost: c };
}

function pay(w: World, cost: number): void {
  w.s.money -= cost;
  w.s.stats.spent += cost;
}
