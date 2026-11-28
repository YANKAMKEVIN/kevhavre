import type { App } from './app';

export interface Summary {
  screen: string;
  city: string;
  day: number;
  pop: number;
  money: number;
  chapter: number;
  victory: boolean;
  buildings: number;
  roads: number;
  happy: number;
  renderMs: number;
}

export function summary(app: App): Summary {
  const w = app.world;
  return {
    screen: app.screen,
    city: w.s.cityName,
    day: w.s.day,
    pop: w.stats.pop,
    money: Math.round(w.s.money),
    chapter: w.s.chapter,
    victory: w.s.victory,
    buildings: w.s.buildings.length,
    roads: w.s.road.reduce((n, r) => n + (r ? 1 : 0), 0),
    happy: w.stats.happy,
    renderMs: Math.round(app.renderer.frameMs * 10) / 10,
  };
}

export interface StarterPlan {
  road: [number, number, number, number];
  zone: [number, number, number, number];
  wind: [number, number];
}

/**
 * Trouve près du centre une bande de terre libre pour le parcours automatisé :
 * une rue de 9 cases, des parcelles au nord et une éolienne au bout. Centre la caméra dessus.
 */
export function starterPlan(app: App): StarterPlan | null {
  const w = app.world;
  const cx = Math.round(app.renderer.cam.x);
  const cy = Math.round(app.renderer.cam.y);
  let best: StarterPlan | null = null;
  let bestD = Infinity;
  for (let y = 4; y < w.h - 4; y++) {
    for (let x = 2; x < w.w - 12; x++) {
      let ok = true;
      for (let dx = 0; dx < 10 && ok; dx++) for (let dy = -2; dy <= 1 && ok; dy++) ok = w.isLand(x + dx, y + dy) && !w.hasRoad(x + dx, y + dy) && !w.buildingAt(x + dx, y + dy);
      if (!ok) continue;
      const d = Math.hypot(x + 5 - cx, y - cy);
      if (d < bestD) {
        bestD = d;
        best = { road: [x, y, x + 8, y], zone: [x, y - 2, x + 7, y - 1], wind: [x + 9, y] };
      }
    }
  }
  if (best) app.renderer.centerOn(best.road[0] + 4, best.road[1]);
  return best;
}
