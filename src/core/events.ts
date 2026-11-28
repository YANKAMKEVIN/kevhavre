import { BUILDINGS, isZoneType } from '../data/buildings';
import type { Building } from './state';
import type { World } from './world';

const FIRE_DAYS = 14;

/** Déclenche les incendies (une fois par mois) selon la couverture des pompiers. */
export function igniteFires(w: World): void {
  if (w.s.day < 120) return; // Pas d'incendie pendant les quatre premiers mois.
  const diffMul = w.s.difficulty === 'facile' ? 0.5 : w.s.difficulty === 'exigeant' ? 1.4 : 1;
  for (const b of w.s.buildings) {
    if (b.fire > 0 || b.abandoned) continue;
    if (!isZoneType(b.type) && BUILDINGS[b.type].cat === 'monuments') continue;
    const cov = w.cover.feu[w.idx(b.x, b.y)]!;
    const base = isZoneType(b.type) ? (b.type === 'ind' ? 0.006 : 0.0025) * b.level : 0.0015;
    if (w.rng.chance(base * diffMul * (1 - cov * 0.92))) startFire(w, b);
  }
}

export function startFire(w: World, b: Building): void {
  b.fire = FIRE_DAYS;
  w.netDirty = true;
  w.rev++;
  const name = isZoneType(b.type) ? 'un bâtiment' : BUILDINGS[b.type].name.toLowerCase();
  w.log(`Incendie : ${name} brûle !`, 'alerte', b.x, b.y);
  w.events.push({ kind: 'fire', x: b.x, y: b.y });
}

/** Progression quotidienne des feux : extinction si couvert, sinon propagation puis ruine. */
export function updateFires(w: World): void {
  const burning = w.s.buildings.filter((b) => b.fire > 0);
  for (const b of burning) {
    const cov = w.cover.feu[w.idx(b.x, b.y)]!;
    if (cov > 0 && w.rng.chance(0.25 + cov * 0.3)) {
      b.fire = 0;
      w.s.stats.firesPut++;
      w.netDirty = true;
      w.rev++;
      w.log('Les pompiers ont maîtrisé l’incendie.', 'bon', b.x, b.y);
      continue;
    }
    b.fire--;
    if (cov <= 0 && w.rng.chance(0.05)) {
      const nx = b.x + w.rng.int(-1, 2);
      const ny = b.y + w.rng.int(-1, 2);
      const nb = w.buildingAt(nx, ny);
      if (nb && nb.fire === 0 && nb !== b && (isZoneType(nb.type) || BUILDINGS[nb.type].cat !== 'monuments')) startFire(w, nb);
    }
    if (b.fire <= 0) {
      w.s.stats.firesLost++;
      w.removeBuilding(b);
      w.log('Un bâtiment est parti en fumée. Une caserne aurait pu le sauver.', 'alerte', b.x, b.y);
    }
  }
}
