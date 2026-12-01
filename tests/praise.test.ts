import { describe, expect, it } from 'vitest';
import { mandate, nextReward, performanceLine, queueDelay, RANK_TITLES, rankTitle, unlockedAt, VICTORY_TITLE } from '../src/core/praise';
import { CHAPTERS } from '../src/data/chapters';

describe('félicitations : titres', () => {
  it('6 à 8 titres, tous différents, en français soigné', () => {
    expect(RANK_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(RANK_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(RANK_TITLES).size).toBe(RANK_TITLES.length);
    for (const t of [...RANK_TITLES, VICTORY_TITLE]) {
      expect(t).not.toMatch(/'/);
      expect(t.length).toBeLessThanOrEqual(32);
    }
  });
  it('le titre change à chaque rang d’une même ville, et d’une ville à l’autre', () => {
    for (const seed of [0, 42, 987654, -7]) {
      const titles = CHAPTERS.slice(1).map((_, k) => rankTitle(seed, k + 1));
      expect(new Set(titles).size).toBe(titles.length);
      for (const t of titles) expect(RANK_TITLES).toContain(t);
    }
    expect(rankTitle(1, 1)).not.toBe(rankTitle(2, 1));
    expect(rankTitle(3.7, 2)).toBe(rankTitle(3, 2));
  });
});

describe('félicitations : la phrase qui nomme la performance', () => {
  it('durée du mandat en clair', () => {
    expect(mandate(10)).toBe('1 mois');
    expect(mandate(240)).toBe('8 mois');
    expect(mandate(360)).toBe('1 an');
    expect(mandate(450)).toBe('1 an et 3 mois');
    expect(mandate(810)).toBe('2 ans et 3 mois');
  });
  it('nomme le rang, la durée, les habitants et le bonheur', () => {
    expect(performanceLine({ chapter: 1, day: 450, pop: 512, happy: 64 })).toBe('Village atteint en 1 an et 3 mois : 512 habitants, 64 % de bonheur.');
    expect(performanceLine({ chapter: 2, day: 90, pop: 1, happy: 50 })).toBe('Bourg atteint en 3 mois : 1 habitant, 50 % de bonheur.');
    const win = performanceLine({ chapter: 5, day: 4500, pop: 10240, happy: 71, victory: true });
    expect(win).toMatch(/^Métropole bâtie en 12 ans et 6 mois : 10.240 habitants, 71 % de bonheur\.$/);
  });
});

describe('félicitations : la prochaine récompense', () => {
  it('annonce le prochain rang et ce qu’il débloque', () => {
    expect(nextReward({ chapter: 1, day: 0, pop: 0, happy: 0 })).toBe('Prochain rang : Bourg. Il débloquera Château d’eau, Hôpital, Place à platanes…');
    for (let c = 0; c < CHAPTERS.length - 1; c++) {
      const text = nextReward({ chapter: c, day: 0, pop: 0, happy: 0 });
      expect(text).toContain(`Prochain rang : ${CHAPTERS[c + 1]!.rank}.`);
      expect(text).toContain(unlockedAt(c + 1)[0]!);
      expect(text).not.toMatch(/…\.|\.\.$/);
    }
  });
  it('au dernier rang puis à la victoire, dit ce qui reste à faire', () => {
    expect(nextReward({ chapter: CHAPTERS.length - 1, day: 0, pop: 0, happy: 0 })).toContain('Grand Phare');
    expect(nextReward({ chapter: CHAPTERS.length - 1, day: 0, pop: 0, happy: 0, victory: true })).toContain('Mode libre');
  });
  it('chaque rang débloque des équipements nommés', () => {
    expect(unlockedAt(1)).toEqual(['Centrale à charbon', 'École', 'Commissariat', 'Caserne de pompiers']);
    expect(unlockedAt(5)).toEqual(['Grand Phare']);
  });
});

describe('félicitations : arrivée en file', () => {
  it('un élément toutes les 300 ms, tout de suite en mouvement réduit', () => {
    expect([0, 1, 2, 6].map((i) => queueDelay(i))).toEqual([0, 0.3, 0.6, 1.8]);
    expect(queueDelay(5, true)).toBe(0);
  });
  it('le style applique ce rythme (--i × 0,3 s) et le coupe en mouvement réduit', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
    expect(css).toContain('animation-delay: calc(var(--i) * .3s)');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ animation: none !important/);
  });
});
