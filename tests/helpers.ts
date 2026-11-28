import { buildRoad, lPath, placeBuilding, zoneRect } from '../src/core/commands';
import { Terrain, Zone } from '../src/core/constants';
import { newGame, refresh } from '../src/core/sim';
import type { World } from '../src/core/world';

/** Monde de test entièrement constructible (prairie), avec une bande d'eau à l'ouest. */
export function flatWorld(seed = 1): World {
  const w = newGame({ seed, mapId: 'baie', difficulty: 'normal', cityName: 'Testville' });
  w.s.terrain.fill(Terrain.Grass);
  for (let y = 0; y < w.h; y++) for (let x = 0; x < 3; x++) w.s.terrain[w.idx(x, y)] = x === 0 ? Terrain.Deep : Terrain.Water;
  w.s.money = 1e6;
  w.reindex();
  refresh(w);
  return w;
}

/** Petit quartier : une rue, des maisons, une éolienne et une pompe. */
export function starterTown(w: World): void {
  buildRoad(w, lPath(3, 10, 20, 10));
  zoneRect(w, 5, 8, 18, 9, Zone.Res);
  zoneRect(w, 5, 11, 10, 12, Zone.Com);
  zoneRect(w, 14, 11, 18, 12, Zone.Ind);
  placeBuilding(w, 'eolienne', 19, 9);
  placeBuilding(w, 'pompe', 3, 11);
  refresh(w);
}
