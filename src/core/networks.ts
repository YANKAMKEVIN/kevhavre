import { BUILDINGS, isZoneType, sizeOf, ZONE_STATS } from '../data/buildings';
import { Road, Terrain } from './constants';
import type { Building } from './state';
import type { World } from './world';

/** Calcule les composantes connexes du réseau routier (4-voisinage). */
export function computeRoadComponents(w: World): number {
  const { road } = w.s;
  w.comp.fill(0);
  let next = 0;
  const stack: number[] = [];
  const W = w.w;
  for (let i = 0; i < road.length; i++) {
    if (road[i] === Road.None || w.comp[i]) continue;
    next++;
    w.comp[i] = next;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop()!;
      const x = j % W;
      const y = (j - x) / W;
      const nb = [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < w.h - 1 ? j + W : -1];
      for (const k of nb) {
        if (k >= 0 && road[k] !== Road.None && !w.comp[k]) {
          w.comp[k] = next;
          stack.push(k);
        }
      }
    }
  }
  return next;
}

export function powerOf(w: World, b: Building): number {
  if (isZoneType(b.type)) return b.abandoned ? 0 : -ZONE_STATS[b.type][b.level]!.power;
  const def = BUILDINGS[b.type];
  if (b.type === 'eolienne' && w.terrainAt(b.x, b.y) === Terrain.Hill) return Math.round(def.power * 1.5);
  return def.power;
}

export function waterOf(b: Building): number {
  if (isZoneType(b.type)) return b.abandoned ? 0 : -ZONE_STATS[b.type][b.level]!.water;
  return BUILDINGS[b.type].water;
}

/**
 * Distribue l'électricité et l'eau : elles circulent par les routes.
 * Chaque composante routière a son propre bilan ; les producteurs n'ont pas besoin
 * d'être alimentés eux-mêmes (sauf la pompe qui doit avoir du courant pour pomper… on reste indulgent).
 */
export function distributeUtilities(w: World): void {
  computeRoadComponents(w);
  const byComp = new Map<number, Building[]>();
  const compOf = new Map<number, number>();
  for (const b of w.s.buildings) {
    const c = b.fire > 0 ? 0 : w.accessComp(b.x, b.y, sizeOf(b.type));
    compOf.set(b.id, c);
    if (!c) {
      b.powered = false;
      b.watered = false;
      continue;
    }
    let list = byComp.get(c);
    if (!list) byComp.set(c, (list = []));
    list.push(b);
  }
  let pS = 0;
  let pD = 0;
  let wS = 0;
  let wD = 0;
  for (const list of byComp.values()) {
    let supply = 0;
    let water = 0;
    for (const b of list) {
      const p = powerOf(w, b);
      if (p > 0) supply += p;
      const q = waterOf(b);
      if (q > 0) water += q;
    }
    pS += supply;
    wS += water;
    // Les services passent avant les zones, puis par ordre d'ancienneté (déterministe).
    const sorted = [...list].sort((a, b) => Number(isZoneType(a.type)) - Number(isZoneType(b.type)) || a.id - b.id);
    for (const b of sorted) {
      const need = -Math.min(0, powerOf(w, b));
      pD += need;
      if (powerOf(w, b) > 0) b.powered = true;
      else if (need <= supply) {
        supply -= need;
        b.powered = true;
      } else b.powered = need === 0;
      const wneed = -Math.min(0, waterOf(b));
      wD += wneed;
      if (waterOf(b) > 0) b.watered = true;
      else if (wneed <= water) {
        water -= wneed;
        b.watered = true;
      } else b.watered = wneed === 0;
    }
  }
  w.stats.powerSupply = pS;
  w.stats.powerDemand = pD;
  w.stats.waterSupply = wS;
  w.stats.waterDemand = wD;
  w.netDirty = false;
  w.rev++;
}
