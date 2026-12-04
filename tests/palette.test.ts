import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAL } from '../src/render/palette';
import { type Deficiency, type Rgb, contrast, deltaE, hex, simulate } from './support/vision';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../src/ui/style.css');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Une couleur d'opacité `a` posée sur un fond opaque. */
const over = (fg: Rgb, a: number, bg: Rgb): Rgb => fg.map((v, k) => Math.round(v * a + bg[k]! * (1 - a))) as Rgb;
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  const paper = token('paper-solid');
  // Les panneaux sont du papier à 96 % posé sur la carte : le pire cas est une carte noire (nuit).
  const paperOnNight = over(paper, 0.96, [0, 0, 0]);

  it('les encres tiennent 4,5:1 sur le papier, même translucide au-dessus d’une carte sombre', () => {
    expect(css).toMatch(/--paper: rgba\(245, 239, 224, 0\.96\)/);
    for (const fg of ['ink', 'ink-2', 'terracotta-ink', 'delft', 'delft-ink', 'pos', 'neg'] as const) {
      expect(contrast(token(fg), paper), `${fg} sur le papier`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(fg), paperOnNight), `${fg} sur le papier translucide`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('papier de plan et encre de Chine, jamais blanc pur ni noir pur', () => {
    expect(css).not.toMatch(/--paper-solid:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--ink:\s*#000(000)?\b/i);
  });
  it('le gros bouton d’action : texte crème à 4,5:1 sur tout son dégradé, gras, 20 px, contour sombre', () => {
    const rule = css.match(/\.btn\.big \{([^}]+)\}/)![1]!;
    const stops = rule.match(/#[0-9a-f]{6}/gi)!;
    expect(stops.length).toBe(2);
    for (const s of stops) expect(contrast(paper, hex(s)), `papier sur ${s}`).toBeGreaterThanOrEqual(4.5);
    expect(rule).toContain('font-size: 20px');
    expect(rule).toContain('text-shadow');
    expect(css).toMatch(/\.btn \{[^}]*font-weight: 700/);
  });
  it('la faïence reste lisible sur le bleu de Delft et sur la brique (carreau en main, vitesse active, cote, coche)', () => {
    const faience = token('faience');
    for (const fond of ['delft', 'delft-ink', 'terracotta-ink', 'neg'] as const) expect(contrast(faience, token(fond)), `faïence sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(paper, token('ink'))).toBeGreaterThanOrEqual(4.5);
  });
  it('les encres tiennent aussi sur la faïence et sur le calque bleu de la note du géomètre', () => {
    for (const fg of ['ink', 'ink-2', 'delft-ink', 'terracotta-ink'] as const) expect(contrast(token(fg), token('faience')), `${fg} sur la faïence`).toBeGreaterThanOrEqual(4.5);
    const note = css.match(/\.tuto-card \{[^}]*color: (#[0-9a-f]{6})/i)![1]!;
    for (const fg of [hex(note), token('delft-ink')]) expect(contrast(fg, token('delft-pale'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme', () => {
  const pairs = (list: [string, string][]): [string, Rgb, string, Rgb][] => {
    const out: [string, Rgb, string, Rgb][] = [];
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) out.push([list[a]![0], hex(list[a]![1]), list[b]![0], hex(list[b]![1])]);
    return out;
  };
  it('les trois zones de la carte restent distinctes dans chaque simulation (ΔE ≥ 10)', () => {
    for (const d of DEFICIENCIES) {
      for (const [na, a, nb, b] of pairs([['habitat', PAL.zoneRes], ['commerce', PAL.zoneCom], ['industrie', PAL.zoneInd]])) {
        expect(deltaE(simulate(a, d), simulate(b, d)), `${na} / ${nb} en ${d}`).toBeGreaterThanOrEqual(10);
      }
    }
  });
  it('les trois barres de demande aussi', () => {
    const bars = css.match(/\.bar\.r i \{ background: (#[0-9a-f]{6}); \} \.bar\.c i \{ background: (#[0-9a-f]{6}); \} \.bar\.i i \{ background: (#[0-9a-f]{6}); \}/i)!;
    for (const d of DEFICIENCIES) {
      for (const [na, a, nb, b] of pairs([['habitat', bars[1]!], ['commerce', bars[2]!], ['industrie', bars[3]!]])) {
        expect(deltaE(simulate(a, d), simulate(b, d)), `${na} / ${nb} en ${d}`).toBeGreaterThanOrEqual(10);
      }
    }
  });
  it('« bon » et « mauvais » restent distincts (ΔE ≥ 10)', () => {
    for (const d of DEFICIENCIES) expect(deltaE(simulate(token('pos'), d), simulate(token('neg'), d)), d).toBeGreaterThanOrEqual(10);
  });
});

describe('jamais d’information portée par la couleur seule', () => {
  it('chaque zone a son signe sur la carte, chaque barre de demande son initiale', () => {
    const terrain = read('../src/render/terrain.ts');
    expect(terrain).toContain('zoneMark(ctx, z,');
    expect(terrain).toMatch(/z === Zone\.Res[\s\S]+z === Zone\.Com[\s\S]+else \{/);
    const hud = read('../src/ui/hud.ts');
    expect(hud).toContain("col(rci.res, 'H'), col(rci.com, 'C'), col(rci.ind, 'I')");
  });
  it('une alerte porte un signe, un prix hors de portée le dit en toutes lettres, un solde porte son signe', () => {
    expect(css).toMatch(/\.toast\.alerte::before, \.journal li\.alerte span::before \{ content: '\\26A0/);
    const modals = read('../src/ui/modals.ts');
    expect(modals).toContain('· trop cher');
    expect(modals).toContain("net >= 0 ? '+' : '−'");
    expect(read('../src/ui/hud.ts')).toContain("net >= 0 ? '+' : ''");
  });
});
