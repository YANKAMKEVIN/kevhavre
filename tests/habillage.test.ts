// Habillage « Cadastre et carreaux de Delft » : le verbe du jeu, la police embarquée, la matière
// (sans dégradé sous un texte, sans filtre), les cibles tactiles, le mouvement, les dessins de géomètre.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ILOTS, parcelles, pastille, planSvg, referenceParcelle, ROSE } from '../src/ui/cadastre';
import { cssRefs } from '../mobile/www-check.mjs';

const ROOT = join(__dirname, '..');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const FEUILLES = ['src/ui/style.css', 'src/ui/habillage/polices.css', 'src/ui/habillage/matiere.css', 'src/ui/habillage/titre.css', 'src/ui/habillage/carreaux.css'];
const css = FEUILLES.map(read).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
/** Les règles d'une feuille (hors @keyframes et @font-face) : sélecteur → déclarations. */
const regles = [...css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), corps: m[2]! }));
const regle = (sel: string): string => {
  const r = regles.find((x) => x.sel === sel);
  if (!r) throw new Error(`règle introuvable : ${sel}`);
  return r.corps;
};
const px = (corps: string, prop: string): number => Number(new RegExp(`(?:^|[;\\s])${prop}: (\\d+(?:\\.\\d+)?)px`).exec(corps)?.[1] ?? NaN);

describe('vocabulaire : on fonde, on ne « joue » pas', () => {
  const titre = read('src/ui/title.ts');
  it('le gros bouton fonde la ville ou rouvre le plan, le reste se lit comme une légende', () => {
    expect(titre).toContain("'Fonder ma ville'");
    expect(titre).toContain("'Rouvrir le plan'");
    expect(titre).toContain("'Poser la première pierre'");
    for (const mot of ["'Légende'", "'Archives'", "'Plan cadastral · Feuille n° 1'", "'Échelle 1 : 2 500'"]) expect(titre).toContain(mot);
  });
  it('aucun bouton « Jouer » ni « Continuer » générique dans l’interface', () => {
    for (const f of ['src/ui/title.ts', 'src/ui/modals.ts', 'src/ui/hud.ts', 'src/ui/ui.ts']) expect(read(f)).not.toMatch(/'(Jouer|Continuer|Play)'/);
  });
  it('les identifiants de test du titre n’ont pas bougé (parcours navigateur, Android, iOS)', () => {
    for (const id of ['found-now', 'continue']) expect(titre).toContain(`testid: '${id}'`);
    for (const [trame, id] of [['borne', 'new-game'], ['feuille', 'load-game'], ['eau', 'title-options']]) expect(titre).toContain(`cle('${trame}', '${id}'`);
  });
});

describe('lettrage : Zilla Slab, embarquée', () => {
  const polices = read('src/ui/habillage/polices.css');
  it('les fichiers de police et leur licence OFL sont dans le dépôt', () => {
    const refs = cssRefs(polices);
    expect(refs).toHaveLength(2);
    for (const r of refs) {
      expect(r).toMatch(/^\.\/polices\/zilla-slab-latin-(600|700)-normal\.woff2$/);
      const f = join(ROOT, 'src/ui/habillage', r);
      expect(existsSync(f), r).toBe(true);
      expect(readFileSync(f).subarray(0, 4).toString('latin1')).toBe('wOF2');
      expect(statSync(f).size).toBeLessThan(40_000);
    }
    expect(read('src/ui/habillage/polices/OFL-ZillaSlab.txt')).toContain('SIL Open Font License, Version 1.1');
  });
  it('les titres sont en Zilla Slab, plus aucune trace de l’ancienne police', () => {
    expect(regle(':root')).toContain("--titre: 'Zilla Slab'");
    expect(regle('h1, h2, h3')).toContain('font-family: var(--titre)');
    expect(read('src/main.ts')).toContain("import './ui/habillage/polices.css';");
    const src = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? src(join(d, n)) : /\.(ts|css)$/.test(n) ? [join(d, n)] : []));
    for (const f of [...src(join(ROOT, 'src')), join(ROOT, 'package.json'), join(ROOT, 'e2e/android.mjs')]) expect(readFileSync(f, 'utf8'), f).not.toMatch(/fraunces/i);
  });
  it('le parcours Android attend bien les polices du jeu', () => {
    expect(read('e2e/android.mjs')).toContain("['Zilla Slab', 'Manrope']");
  });
  it('aucune feuille ne charge quoi que ce soit en ligne', () => {
    for (const f of FEUILLES) for (const r of cssRefs(read(f))) expect(r, f).not.toMatch(/^(https?:)?\/\//);
    for (const f of FEUILLES) for (const r of cssRefs(read(f)).filter((x) => !x.startsWith('data:'))) expect(existsSync(join(ROOT, dirname(f), r)), `${f} → ${r}`).toBe(true);
  });
});

describe('matière : papier de plan et faïence', () => {
  it('la palette de la planche est celle des jetons', () => {
    const jetons = regle(':root');
    for (const [nom, val] of [['terracotta', '#b5523a'], ['delft', '#2d5f9a'], ['paper-solid', '#f5efe0'], ['ink', '#2a2a2a']]) expect(jetons).toContain(`--${nom}: ${val}`);
    expect(css).not.toContain('--gold');
    expect(css).not.toContain('--teal');
  });
  it('les composants interdits ont disparu : ni pilule, ni bouton doré, ni bouton sombre à liseré', () => {
    for (const sel of ['.btn', '.btn.big', '.btn.quiet', '.btn.ghost', '.tuto-card', '.hint', '.top', '.dock']) {
      const r = regles.filter((x) => x.sel === sel).map((x) => x.corps).join(';');
      expect(r, sel).not.toMatch(/border-radius: (999|[1-9]\d)px/);
      expect(r, sel).not.toMatch(/e7b54a|231, ?181, ?74/i);
    }
    expect(regle('.btn')).toContain('background: var(--faience)');
    expect(regle('.btn.big::before')).toContain('dashed');
  });
  it('aucun dégradé sous un texte : les motifs sont des SVG en ligne ou vivent dans un pseudo-élément', () => {
    // La mesure de contraste du parcours lit les arrêts d'un dégradé comme des fonds : un motif en dégradé
    // sous un texte la fausserait. Seul le gros bouton (deux arrêts opaques, vérifiés ailleurs) en porte un.
    const permis = /::(before|after)$|^\.btn\.big(:hover)?$|^\.title-screen(\.home)?$|^\.(prog|echelle) i$/;
    for (const r of regles) if (/gradient\(/.test(r.corps)) expect(r.sel, r.sel).toMatch(permis);
  });
  it('les motifs en ligne n’ont ni référence interne `url(#…)`, ni ressource externe', () => {
    const motifs = [...css.matchAll(/url\("(data:image\/svg\+xml,[^"]+)"\)/g)].map((m) => m[1]!);
    expect(motifs.length).toBeGreaterThanOrEqual(13);
    for (const m of motifs) {
      expect(m).not.toMatch(/url\(|%23[a-z]+-|href|<|>|#/i);
      expect(decodeURIComponent(m)).toMatch(/^data:image\/svg\+xml,<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg'[^>]*>.*<\/svg>$/);
    }
  });
  it('ni filtre ni flou d’arrière-plan (coûteux sur un téléphone d’entrée de gamme)', () => {
    expect(css).not.toMatch(/backdrop-filter|[^-]filter:/);
  });
  it('aucun calque décoratif ne prend un toucher', () => {
    const decors = regles.filter((r) => /::(before|after)$/.test(r.sel) && /content: ''/.test(r.corps) && /position: absolute/.test(r.corps));
    expect(decors.length).toBeGreaterThanOrEqual(4);
    for (const r of decors) expect(r.corps, r.sel).toContain('pointer-events: none');
  });
});

describe('cibles tactiles et lisibilité', () => {
  it('boutons d’au moins 48 px, parcelle d’action d’au moins 56 px, carreaux d’outil de 48 px', () => {
    expect(px(regle('.btn'), 'min-height')).toBeGreaterThanOrEqual(48);
    expect(px(regle('.btn.big'), 'min-height')).toBeGreaterThanOrEqual(56);
    expect(px(regle('.btn.big'), 'min-width')).toBeGreaterThanOrEqual(240);
    expect(px(regle('.x'), 'width')).toBeGreaterThanOrEqual(48);
    expect(px(regle('.x'), 'height')).toBeGreaterThanOrEqual(48);
    expect(px(regle('.tool svg'), 'width')).toBeGreaterThanOrEqual(48);
    expect(px(regle('.tool svg'), 'height')).toBeGreaterThanOrEqual(48);
    expect(px(regle('.tabs button'), 'min-height')).toBeGreaterThanOrEqual(48);
    expect(px(regle('.speed, .menu-btn'), 'width')).toBeGreaterThanOrEqual(44);
  });
  it('aucun texte sous 12 px', () => {
    const tailles = [...css.matchAll(/font(?:-size)?: [^;{}]*?(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    expect(tailles.length).toBeGreaterThan(60);
    expect(Math.min(...tailles)).toBeGreaterThanOrEqual(12);
  });
  it('le focus clavier se voit', () => {
    expect(css).toMatch(/button:focus-visible[^{]*\{[^}]*outline: 2\.5px solid var\(--delft\)/);
  });
});

describe('mouvement : l’aiguille de la rose des vents', () => {
  it('les animations ne touchent que `transform` et `opacity`', () => {
    const images = [...css.matchAll(/@keyframes (\w+) \{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)];
    expect(images.map((m) => m[1])).toEqual(expect.arrayContaining(['boussole', 'fileIn']));
    for (const [, nom, corps] of images) for (const [, prop] of corps!.matchAll(/([a-z-]+):/g)) expect(['transform', 'opacity'], `${nom} anime ${prop}`).toContain(prop);
  });
  it('rien ne bouge dans le HUD en partie : l’outil désigné par le tutoriel a un liseré fixe', () => {
    expect(regle('.tool.pulse::after')).toMatch(/border: 3px solid var\(--terracotta\)/);
    expect(regle('.tool.pulse::after')).not.toMatch(/animation|opacity/);
    expect(css).not.toMatch(/@keyframes pulse\b/);
  });
  it('l’aiguille oscille autour du nord et s’arrête si le joueur réduit les animations', () => {
    expect(regle('.rose-aiguille')).toMatch(/transform-origin: 24px 24px; animation: boussole \d+s ease-in-out infinite alternate/);
    expect(ROSE).toContain('class="rose-aiguille"');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ animation: none !important; transition: none !important; \} \}/);
  });
});

describe('dessins de géomètre', () => {
  it('l’extrait de plan est le même à chaque appel : ni hasard, ni horloge', () => {
    expect(planSvg()).toBe(planSvg());
    expect(planSvg()).toMatch(/^<svg viewBox="0 0 320 130"[^>]*aria-hidden="true"/);
  });
  it('ni texte, ni identifiant interne dans les dessins', () => {
    for (const svg of [planSvg(), ROSE, pastille('bati'), pastille('eau'), pastille('borne'), pastille('feuille')]) {
      expect(svg).not.toMatch(/<text|url\(|\bid=|NaN|undefined/);
      expect(svg).toContain('aria-hidden="true"');
    }
  });
  it('chaque îlot est découpé en parcelles jointives, certaines bâties, et aucun ne se chevauche', () => {
    const svg = planSvg();
    const total = ILOTS.reduce((n, i) => n + i.parcelles, 0);
    const bati = ILOTS.reduce((n, i) => n + i.bati.length, 0);
    expect((svg.match(/<polygon/g) ?? []).length).toBe(total + bati + 1); // + le pont
    for (const i of ILOTS) {
      const ps = parcelles(i);
      expect(ps).toHaveLength(i.parcelles);
      for (let k = 1; k < ps.length; k++) expect(ps[k]![0]).toEqual(ps[k - 1]![1]);
      for (const b of i.bati) expect(b).toBeLessThan(i.parcelles);
    }
    for (const a of ILOTS) for (const b of ILOTS) if (a !== b && a.pres === b.pres) expect(a.x1 <= b.x0 || b.x1 <= a.x0, `${a.x0} / ${b.x0}`).toBe(true);
  });
  it('les canaux sont au bleu de Delft, le bâti en brique', () => {
    const svg = planSvg();
    expect(svg).toContain('stroke="#2d5f9a" stroke-width="18"');
    expect(svg).toContain('fill="#b5523a"');
  });
  it('une trame par entrée de légende (jamais la couleur seule)', () => {
    const vues = new Set(['bati', 'eau', 'borne', 'feuille'].map((t) => pastille(t as 'bati')));
    expect(vues.size).toBe(4);
  });
  it('référence cadastrale d’une case : section en lettre, numéro de parcelle', () => {
    expect(referenceParcelle(0, 0, 64)).toBe('Section A · parcelle n° 1');
    expect(referenceParcelle(63, 63, 64)).toBe('Section H · parcelle n° 4096');
    expect(referenceParcelle(5, 16, 64)).toBe('Section C · parcelle n° 1030');
    expect(read('src/ui/inspector.ts')).toContain('referenceParcelle(x, y, MAP_SIZE)');
  });
});
