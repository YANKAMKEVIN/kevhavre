import { describe, expect, it } from 'vitest';
import { Bot } from '../src/core/bot';
import { placeBuilding } from '../src/core/commands';
import { startFire, updateFires } from '../src/core/events';
import { levelRequirement } from '../src/core/growth';
import { computeMaps } from '../src/core/maps';
import { checkObjectives, objectiveStatus } from '../src/core/objectives';
import { newGame, refresh, step } from '../src/core/sim';
import type { MapId } from '../src/core/state';
import { CHAPTERS } from '../src/data/chapters';
import { BUILDINGS, PLACEABLE } from '../src/data/buildings';
import { Camera } from '../src/render/iso';
import { nightFactor } from '../src/game/tools';
import { flatWorld, starterTown } from './helpers';

describe('données', () => {
  it('chaque équipement est débloqué par un chapitre existant et coûte quelque chose', () => {
    for (const t of PLACEABLE) {
      const d = BUILDINGS[t];
      expect(d.tier).toBeLessThan(CHAPTERS.length);
      expect(d.cost).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(d.size);
    }
    expect(CHAPTERS.every((c) => c.objectives.length >= 2)).toBe(true);
  });
});

describe('services et incendies', () => {
  it('les pompiers éteignent les feux de leur quartier', () => {
    const w = flatWorld(4);
    starterTown(w);
    w.s.chapter = 1;
    placeBuilding(w, 'pompiers', 12, 11);
    refresh(w);
    const target = w.addBuilding('res', 12, 9, 1);
    refresh(w);
    startFire(w, target);
    for (let i = 0; i < 20 && target.fire > 0; i++) updateFires(w);
    expect(target.fire).toBe(0);
    expect(w.building(target.id)).toBeDefined();
    expect(w.s.stats.firesPut).toBe(1);
  });
  it('sans caserne, le bâtiment part en fumée', () => {
    const w = flatWorld(4);
    const b = w.addBuilding('com', 30, 30, 1);
    startFire(w, b);
    for (let i = 0; i < 30; i++) updateFires(w);
    expect(w.building(b.id)).toBeUndefined();
    expect(w.s.stats.firesLost).toBeGreaterThanOrEqual(1);
  });
  it('explique ce qui manque pour grandir', () => {
    const w = flatWorld(4);
    starterTown(w);
    for (let i = 0; i < 60; i++) step(w);
    const home = w.s.buildings.find((b) => b.type === 'res')!;
    const r = levelRequirement(w, 'res', home.x, home.y, 2);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/école|valeur|eau/);
  });
  it('la pollution industrielle fait baisser la valeur foncière', () => {
    const w = flatWorld(4);
    computeMaps(w);
    const before = w.land[w.idx(30, 30)]!;
    for (let x = 28; x < 33; x++) w.addBuilding('ind', x, 31, 3);
    refresh(w);
    expect(w.pollution[w.idx(30, 30)]!).toBeGreaterThan(0.2);
    expect(w.land[w.idx(30, 30)]!).toBeLessThan(before);
  });
});

describe('progression', () => {
  it('franchit un chapitre quand tous les objectifs sont remplis', () => {
    const w = flatWorld(5);
    expect(checkObjectives(w)).toBe(false);
    expect(objectiveStatus(w).every((o) => !o.done)).toBe(true);
    starterTown(w);
    for (let i = 0; i < 2000 && w.s.chapter === 0; i++) step(w);
    expect(w.s.chapter).toBe(1);
    expect(w.s.log.some((l) => l.kind === 'chapitre' && /village/.test(l.text))).toBe(true);
  });
});

function campaign(seed: number, map: MapId): { won: boolean; years: number; pop: number } {
  const w = newGame({ seed, mapId: map, difficulty: 'normal', cityName: 'Bot' });
  const bot = new Bot(w);
  for (let d = 0; d < 45 * 360 && !w.s.victory; d++) {
    if (d % 4 === 0) bot.think();
    step(w);
  }
  return { won: w.s.victory, years: w.s.day / 360, pop: w.stats.pop };
}

describe('campagne complète jouée par le bot (sans triche)', () => {
  for (const [seed, map] of [[42, 'delta'], [7, 'archipel'], [8, 'baie']] as const) {
    it(`${map} (graine ${seed}) : du hameau au Grand Phare`, () => {
      const r = campaign(seed, map);
      expect(r.won).toBe(true);
      expect(r.pop).toBeGreaterThanOrEqual(10000);
      // Ni trop court ni interminable pour un joueur parfait.
      expect(r.years).toBeGreaterThan(10);
      expect(r.years).toBeLessThan(40);
    });
  }
});

describe('rendu', () => {
  it('la caméra convertit écran ↔ tuile sans dérive', () => {
    const c = new Camera();
    c.vw = 800;
    c.vh = 600;
    c.zoom = 1.7;
    for (const [x, y] of [[0, 0], [12.5, 40.25], [63, 1]] as const) {
      const s = c.toScreen(x, y);
      const t = c.toTile(s.x, s.y);
      expect(t.x).toBeCloseTo(x, 6);
      expect(t.y).toBeCloseTo(y, 6);
    }
    c.zoomAt(100, 100, 100);
    expect(c.zoom).toBe(c.maxZoom);
  });
  it('le cycle jour/nuit reste entre 0 et 1', () => {
    for (let t = 0; t < 600; t += 7) {
      const n = nightFactor(t);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
    expect(nightFactor(0)).toBe(0);
    expect(nightFactor(150)).toBeGreaterThan(0.5);
  });
});
