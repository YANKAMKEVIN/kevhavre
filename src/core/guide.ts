/**
 * Premier geste guidé : que montrer au nouveau maire, selon l'état de la partie.
 * Module pur (ni DOM ni rendu) : l'interface s'en sert pour poser la main fantôme.
 */

/** `outil` : la main désigne le bouton « Route ». `tracer` : elle glisse sur la carte. */
export type GuideStep = 'outil' | 'tracer';

export interface GuideInput {
  /** Le premier geste a déjà été fait sur cet appareil (drapeau des options). */
  guided: boolean;
  /** Conseils du tutoriel activés dans les options. */
  tutorial: boolean;
  /** Rang en cours (0 = Hameau). */
  chapter: number;
  /** Cases de route déjà posées dans la ville. */
  roads: number;
  /** L'outil « Route » est en main. */
  roadTool: boolean;
  /** Une fenêtre, le tiroir ou une fiche couvre la carte. */
  panel: boolean;
  /** La partie est jouée par le bot (démonstration, parcours automatisé). */
  autoplay: boolean;
}

/** Ce que la main doit désigner, ou `null` s'il n'y a rien à montrer. */
export function guideStep(i: GuideInput): GuideStep | null {
  if (i.guided || !i.tutorial || i.autoplay || i.chapter > 0 || i.roads > 0 || i.panel) return null;
  return i.roadTool ? 'tracer' : 'outil';
}

/** Le premier geste est fait dès qu'une case de route existe : le guidage ne reviendra plus. */
export function firstGestureDone(roads: number): boolean {
  return roads > 0;
}

export interface RoadHint {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Cherche, au plus près de (cx, cy), une bande droite de `len` cases libres où tracer la première
 * rue. `free` dit si une case peut recevoir une route sans pont ni démolition.
 */
export function suggestRoad(free: (x: number, y: number) => boolean, cx: number, cy: number, len = 6, radius = 8): RoadHint | null {
  const mx = Math.round(cx);
  const my = Math.round(cy);
  const half = Math.floor(len / 2);
  let best: RoadHint | null = null;
  let bestD = Infinity;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const d = Math.hypot(dx, dy);
      if (d >= bestD) continue;
      const x0 = mx + dx - half;
      const y = my + dy;
      let ok = true;
      for (let k = 0; k < len && ok; k++) ok = free(x0 + k, y);
      if (!ok) continue;
      bestD = d;
      best = { x0, y0: y, x1: x0 + len - 1, y1: y };
    }
  }
  return best;
}
