import { describe, expect, it } from 'vitest';
import { bulldozeRect, buildRoad, canPlace, lPath, placeBuilding, roadCost, setTax, takeLoan, zoneRect } from '../src/core/commands';
import { Road, Terrain, Zone } from '../src/core/constants';
import { closeMonth, computeDemand, monthlyBudget } from '../src/core/economy';
import { generateTerrain } from '../src/core/mapgen';
import { distributeUtilities } from '../src/core/networks';
import { Rng } from '../src/core/rng';
import { newGame, refresh, runDays } from '../src/core/sim';
import { flatWorld, starterTown } from './helpers';

describe('génération', () => {
  it('est déterministe et laisse assez de terre sur chaque carte', () => {
    for (const m of ['delta', 'archipel', 'baie'] as const) {
      for (const seed of [1, 42, 777]) {
        const a = generateTerrain(seed, m);
        const b = generateTerrain(seed, m);
        expect(a).toEqual(b);
        const land = a.filter((t) => t >= Terrain.Sand).length / a.length;
        expect(land).toBeGreaterThanOrEqual(0.45);
        expect(a.some((t) => t <= Terrain.Water)).toBe(true);
      }
    }
  });
  it('le générateur aléatoire est reproductible', () => {
    const a = new Rng(5);
    const b = new Rng(5);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });
  it('une nouvelle partie part de zéro', () => {
    const w = newGame({ seed: 3, mapId: 'delta', difficulty: 'normal', cityName: '  Azurine  ' });
    expect(w.s.cityName).toBe('Azurine');
    expect(w.s.buildings).toHaveLength(0);
    expect(w.s.money).toBe(30000);
    expect(w.stats.pop).toBe(0);
  });
});

describe('commandes', () => {
  it('trace une route en L et la facture', () => {
    const w = flatWorld();
    const path = lPath(5, 5, 9, 8);
    expect(path).toHaveLength(8);
    const m = w.s.money;
    const r = buildRoad(w, path);
    expect(r.ok).toBe(true);
    expect(m - w.s.money).toBe(r.cost);
    expect(buildRoad(w, path).ok).toBe(false);
  });
  it('les ponts n’arrivent qu’au rang Village et jamais sur l’eau profonde', () => {
    const w = flatWorld();
    expect(roadCost(w, lPath(1, 5, 4, 5)).reason).toMatch(/Village/);
    w.s.chapter = 1;
    expect(roadCost(w, lPath(1, 5, 4, 5)).ok).toBe(true);
    expect(roadCost(w, lPath(0, 5, 4, 5)).ok).toBe(false);
    buildRoad(w, lPath(1, 5, 4, 5));
    expect(w.s.road[w.idx(1, 5)]).toBe(Road.Bridge);
    expect(w.s.road[w.idx(4, 5)]).toBe(Road.Street);
  });
  it('zone un rectangle sans toucher aux routes', () => {
    const w = flatWorld();
    buildRoad(w, lPath(5, 5, 10, 5));
    const r = zoneRect(w, 5, 4, 10, 6, Zone.Res);
    expect(r.ok).toBe(true);
    expect(w.s.zone[w.idx(5, 5)]).toBe(Zone.None);
    expect(w.s.zone[w.idx(5, 4)]).toBe(Zone.Res);
    expect(zoneRect(w, 5, 4, 10, 6, Zone.Res).ok).toBe(false);
  });
  it('vérifie rang, rive, unicité et fonds avant de bâtir', () => {
    const w = flatWorld();
    expect(canPlace(w, 'centrale', 10, 10).ok).toBe(false);
    expect(canPlace(w, 'pompe', 20, 20).reason).toMatch(/eau/);
    expect(canPlace(w, 'pompe', 3, 20).ok).toBe(true);
    w.s.chapter = 2;
    expect(placeBuilding(w, 'port', 3, 30).ok).toBe(true);
    expect(canPlace(w, 'port', 3, 40).reason).toMatch(/Déjà/);
    w.s.money = 10;
    expect(canPlace(w, 'ecole', 20, 20).reason).toMatch(/Fonds/);
    expect(canPlace(w, 'eolienne', -1, 3).ok).toBe(false);
  });
  it('démolit bâtiments, routes et zones', () => {
    const w = flatWorld();
    starterTown(w);
    expect(bulldozeRect(w, 18, 8, 20, 10).ok).toBe(true);
    expect(w.count('eolienne')).toBe(0);
    expect(w.s.road[w.idx(19, 10)]).toBe(Road.None);
    expect(bulldozeRect(w, 40, 40, 41, 41).ok).toBe(false);
  });
});

describe('réseaux', () => {
  it('l’électricité circule par la route, pas au-delà', () => {
    const w = flatWorld();
    starterTown(w);
    runDays(w, 60);
    const homes = w.s.buildings.filter((b) => b.type === 'res');
    expect(homes.length).toBeGreaterThan(0);
    expect(homes.every((b) => b.powered)).toBe(true);
    // Un quartier isolé, sans route reliée, reste dans le noir.
    buildRoad(w, lPath(30, 30, 36, 30));
    const far = w.addBuilding('res', 31, 31, 1);
    distributeUtilities(w);
    expect(far.powered).toBe(false);
    buildRoad(w, lPath(20, 10, 30, 30));
    distributeUtilities(w);
    expect(far.powered).toBe(true);
  });
  it('une production insuffisante laisse des bâtiments sans courant', () => {
    const w = flatWorld();
    buildRoad(w, lPath(5, 10, 40, 10));
    placeBuilding(w, 'eolienne', 4, 11);
    for (let x = 6; x < 40; x++) w.addBuilding('ind', x, 11, 3);
    distributeUtilities(w);
    expect(w.stats.powerDemand).toBeGreaterThan(w.stats.powerSupply);
    expect(w.s.buildings.some((b) => b.type === 'ind' && !b.powered)).toBe(true);
    expect(w.s.buildings.some((b) => b.type === 'ind' && b.powered)).toBe(true);
  });
});

describe('croissance et économie', () => {
  it('les maisons poussent avec route et courant, pas sans', () => {
    const w = flatWorld();
    zoneRect(w, 20, 20, 25, 25, Zone.Res);
    runDays(w, 90);
    expect(w.zoneCount('res')).toBe(0);
    starterTown(w);
    runDays(w, 120);
    expect(w.stats.pop).toBeGreaterThan(0);
    expect(w.s.history.length).toBeGreaterThan(0);
  });
  it('les impôts remplissent les caisses et freinent la demande', () => {
    const w = flatWorld();
    starterTown(w);
    runDays(w, 240);
    const lo = monthlyBudget(w).income;
    setTax(w, 'res', 18);
    setTax(w, 'com', 18);
    const dBefore = w.demand.res;
    computeDemand(w);
    expect(monthlyBudget(w).income).toBeGreaterThan(lo);
    expect(w.demand.res).toBeLessThan(dBefore);
    setTax(w, 'res', 99);
    expect(w.s.taxes.res).toBe(20);
  });
  it('l’emprunt se rembourse mois après mois', () => {
    const w = flatWorld();
    const m = w.s.money;
    expect(takeLoan(w).ok).toBe(true);
    expect(w.s.money).toBe(m + 15000);
    expect(takeLoan(w).ok).toBe(false);
    const before = w.s.loan!.remaining;
    closeMonth(w);
    expect(w.s.loan!.remaining).toBe(before - 330);
  });
  it('le recalcul complet est idempotent', () => {
    const w = flatWorld();
    starterTown(w);
    runDays(w, 100);
    const a = JSON.stringify(w.stats);
    refresh(w);
    refresh(w);
    expect(JSON.stringify(w.stats)).toBe(a);
  });
});
