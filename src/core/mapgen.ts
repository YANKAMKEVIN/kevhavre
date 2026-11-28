import { MAP_SIZE, Terrain } from './constants';
import { ValueNoise } from './noise';
import type { MapId } from './state';

export interface MapDef {
  id: MapId;
  name: string;
  desc: string;
}

export const MAPS: readonly MapDef[] = [
  { id: 'delta', name: 'Le Delta', desc: 'Un fleuve se divise en bras avant la mer. Terre généreuse, ponts nécessaires.' },
  { id: 'archipel', name: 'L’Archipel', desc: 'Des îles reliées par des hauts-fonds. Le défi des ponts.' },
  { id: 'baie', name: 'La Baie', desc: 'Une large baie abritée et des collines boisées. Idéal pour débuter.' },
];

/** Génère le terrain d'une carte. Déterministe pour une graine donnée. */
export function generateTerrain(seed: number, mapId: MapId, size = MAP_SIZE): Uint8Array {
  const n = new ValueNoise(seed * 31 + 7);
  const n2 = new ValueNoise(seed * 17 + 3);
  const t = new Uint8Array(size * size);
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      let h: number;
      const detail = n.fbm(nx * 4, ny * 4, 4) - 0.5;
      if (mapId === 'delta') {
        // Mer au sud-est (x+y grand), fleuve qui serpente depuis le nord-ouest.
        const coast = (nx + ny) * 0.5;
        h = 0.95 - coast * 0.9 + detail * 0.35;
        const riverA = Math.abs(ny - nx - 0.05 + Math.sin(nx * 7 + seed) * 0.06);
        const riverB = Math.abs(ny - nx * 0.45 - 0.42 + Math.sin(ny * 9 + seed * 2) * 0.05);
        const river = Math.min(riverA, nx > 0.35 ? riverB : 1);
        if (river < 0.028) h = Math.min(h, 0.3);
        else if (river < 0.045) h = Math.min(h, 0.42);
      } else if (mapId === 'archipel') {
        const isl = n2.fbm(nx * 3.2, ny * 3.2, 3);
        const edge = Math.max(Math.abs(nx - 0.5), Math.abs(ny - 0.5)) * 2;
        h = isl * 1.05 + detail * 0.3 - edge * 0.35 + 0.12;
      } else {
        // Baie : mer au sud, un golfe rond au centre-sud.
        const dx = (x - c) / size;
        const dy = (y - size * 0.95) / size;
        const bay = Math.sqrt(dx * dx * 1.6 + dy * dy);
        h = 0.27 + bay * 0.85 + detail * 0.35 - Math.max(0, ny - 0.85) * 1.2;
      }
      let ter: Terrain;
      if (h < 0.3) ter = Terrain.Deep;
      else if (h < 0.4) ter = Terrain.Water;
      else if (h < 0.44) ter = Terrain.Sand;
      else if (h > 0.86) ter = Terrain.Hill;
      else ter = Terrain.Grass;
      if (ter === Terrain.Grass && n2.fbm(nx * 6 + 9, ny * 6 - 4, 3) > 0.62) ter = Terrain.Forest;
      t[y * size + x] = ter;
    }
  }
  // Bordure : toujours de l'eau peu profonde ou de la terre, jamais d'îlot d'un pixel.
  smooth(t, size);
  ensureBuildable(t, size);
  return t;
}

function smooth(t: Uint8Array, size: number): void {
  const copy = t.slice();
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x;
      const isWater = (v: number): boolean => v <= Terrain.Water;
      let w = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isWater(copy[i + dy * size + dx]!)) w++;
      if (!isWater(copy[i]!) && w >= 7) t[i] = Terrain.Water;
      else if (isWater(copy[i]!) && w <= 2) t[i] = Terrain.Sand;
      // L'eau profonde ne touche jamais directement la terre.
      if (t[i] === Terrain.Deep) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!isWater(copy[i + dy * size + dx]!)) t[i] = Terrain.Water;
      }
    }
  }
}

/** Garantit une surface constructible minimale (au moins 45 % de terre) en élargissant une île centrale. */
function ensureBuildable(t: Uint8Array, size: number): void {
  const c = size / 2;
  const landShare = (): number => {
    let land = 0;
    for (const v of t) if (v >= Terrain.Sand) land++;
    return land / t.length;
  };
  for (let r = 0.2; landShare() < 0.45 && r < 0.6; r += 0.03) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - c, y - c) / size;
        const i = y * size + x;
        if (d < r && t[i]! <= Terrain.Water) t[i] = d < r - 0.02 ? Terrain.Grass : Terrain.Sand;
      }
    }
  }
}
