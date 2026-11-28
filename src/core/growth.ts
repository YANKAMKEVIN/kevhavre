import { ZONE_OF, type ZoneType } from '../data/buildings';
import { Zone } from './constants';
import { DIFF } from './economy';
import type { World } from './world';

/** Valeur foncière minimale par niveau. */
export const LAND_FOR_LEVEL = [0, 0, 0.36, 0.56];
/** L'industrie s'accommode de quartiers moins cotés. */
export const IND_LAND_FOR_LEVEL = [0, 0, 0.12, 0.22];

function landNeeded(z: ZoneType, level: number): number {
  return (z === 'ind' ? IND_LAND_FOR_LEVEL : LAND_FOR_LEVEL)[level]!;
}

export interface GrowthCheck {
  ok: boolean;
  reason: string;
}

/** Ce qui manque à une parcelle pour atteindre un niveau donné (affiché dans la fiche). */
export function levelRequirement(w: World, z: ZoneType, x: number, y: number, level: number): GrowthCheck {
  const i = w.idx(x, y);
  const b = w.buildingAt(x, y);
  if (!w.accessComp(x, y, 1)) return { ok: false, reason: 'pas de route à moins de 2 cases' };
  if (b && !b.powered) return { ok: false, reason: 'pas d’électricité' };
  if (level >= 2 && b && !b.watered) return { ok: false, reason: 'pas d’eau courante' };
  if (w.land[i]! < landNeeded(z, level)) return { ok: false, reason: `valeur du quartier trop basse (${Math.round(w.land[i]! * 100)} / ${Math.round(landNeeded(z, level) * 100)})` };
  if (level >= 2 && z === 'res' && w.cover.ecole[i]! <= 0) return { ok: false, reason: 'aucune école à proximité' };
  if (level >= 3) {
    if (z === 'res' && w.cover.sante[i]! <= 0) return { ok: false, reason: 'aucun hôpital à proximité' };
    if (z === 'com' && w.cover.police[i]! <= 0) return { ok: false, reason: 'aucun commissariat à proximité' };
    if (z === 'ind' && w.cover.feu[i]! <= 0) return { ok: false, reason: 'aucune caserne à proximité' };
    if (z === 'ind' && w.count('port') === 0) return { ok: false, reason: 'il faut un port de commerce' };
  }
  return { ok: true, reason: '' };
}

/** Croissance et déclin des parcelles : un échantillon aléatoire est examiné chaque jour. */
export function growZones(w: World): void {
  const s = w.s;
  const n = s.w * s.h;
  const samples = Math.max(8, Math.floor(n / 90));
  const g = DIFF[s.difficulty].growth;
  for (let k = 0; k < samples; k++) {
    const i = w.rng.int(0, n);
    const z = ZONE_OF[s.zone[i] as Zone];
    if (!z) continue;
    const x = i % s.w;
    const y = (i - x) / s.w;
    const d = w.demand[z];
    const b = w.buildingAt(x, y);
    if (!b) {
      if (s.road[i] || d <= 0.02) continue;
      if (!w.accessComp(x, y, 1)) continue;
      // Il faut que le réseau ait du courant disponible.
      if (w.stats.powerSupply <= 0) continue;
      if (w.rng.chance(Math.min(0.9, d * 0.7 * g))) {
        w.addBuilding(z, x, y, 1);
      }
      continue;
    }
    if (b.type !== z) continue;
    if (b.fire > 0) continue;
    if (b.abandoned) {
      if (b.powered && d > 0.1 && w.rng.chance(0.3)) {
        b.abandoned = false;
        b.dark = 0;
        w.rev++;
      }
      continue;
    }
    if (!b.powered) {
      b.dark += 3;
      if (b.dark > 90 && w.rng.chance(0.25)) {
        b.abandoned = true;
        w.rev++;
      }
      continue;
    }
    b.dark = 0;
    if (b.level < 3 && d > 0.15) {
      const req = levelRequirement(w, z, x, y, b.level + 1);
      if (req.ok && w.rng.chance(0.22 * g * Math.min(1, d + 0.2))) {
        b.level++;
        b.variant = w.rng.int(0, 4);
        w.netDirty = true;
        w.mapsDirty = true;
        w.rev++;
      }
    } else if (d < -0.55 && w.rng.chance(0.06)) {
      if (b.level > 1) b.level--;
      else b.abandoned = true;
      w.netDirty = true;
      w.rev++;
    }
    // Sans eau, les immeubles finissent par redescendre.
    if (b.level >= 2 && !b.watered && w.rng.chance(0.08)) {
      b.level--;
      w.netDirty = true;
      w.rev++;
    }
  }
}
