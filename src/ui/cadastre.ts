/**
 * Habillage « cadastre » : les dessins de géomètre de l'interface (extrait de plan parcellaire,
 * rose des vents, pastilles de légende). Tout est du SVG écrit à la main, sans hasard ni horloge :
 * deux appels donnent le même dessin. Aucun identifiant interne (`url(#…)`), aucun texte.
 */

type Pt = readonly [number, number];
type Quad = readonly [Pt, Pt, Pt, Pt];

export const ENCRE = '#2a2a2a';
export const DELFT = '#2d5f9a';
export const BRIQUE = '#b5523a';

/** Pente du grand canal sur la feuille : les îlots s'alignent sur ses quais. */
const PENTE = -0.094;
const quai = (x: number, ecart: number): Pt => [x, 83 + PENTE * x + ecart];
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const liste = (q: readonly Pt[]): string => q.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/** Un îlot entre deux rues : `x0`–`x1` le long du canal, de `pres` à `loin` du quai (en unités du plan). */
export interface Ilot {
  x0: number;
  x1: number;
  pres: number;
  loin: number;
  /** Nombre de parcelles découpées le long de la rue. */
  parcelles: number;
  /** Parcelles bâties (teinte brique des plans cadastraux). */
  bati: readonly number[];
}

/** Les îlots de l'extrait de plan : deux rangs par rive, écartés du canal secondaire. */
export const ILOTS: readonly Ilot[] = [
  { x0: -6, x1: 70, pres: -15, loin: -43, parcelles: 5, bati: [0, 1, 3] },
  { x0: 78, x1: 150, pres: -15, loin: -43, parcelles: 4, bati: [1, 2] },
  { x0: 158, x1: 236, pres: -15, loin: -43, parcelles: 5, bati: [0, 2, 3, 4] },
  { x0: 244, x1: 326, pres: -15, loin: -43, parcelles: 5, bati: [1, 4] },
  { x0: -6, x1: 104, pres: -49, loin: -84, parcelles: 6, bati: [1, 2, 4] },
  { x0: 112, x1: 196, pres: -49, loin: -84, parcelles: 5, bati: [0, 3] },
  { x0: 204, x1: 326, pres: -49, loin: -84, parcelles: 7, bati: [1, 2, 5] },
  { x0: -6, x1: 96, pres: 15, loin: 46, parcelles: 6, bati: [0, 2, 3, 5] },
  { x0: 166, x1: 240, pres: 15, loin: 46, parcelles: 4, bati: [0, 1, 3] },
  { x0: 248, x1: 326, pres: 15, loin: 46, parcelles: 5, bati: [2, 3] },
  { x0: -6, x1: 58, pres: 52, loin: 92, parcelles: 4, bati: [1, 3] },
  { x0: 66, x1: 118, pres: 52, loin: 92, parcelles: 3, bati: [0] },
  { x0: 182, x1: 250, pres: 52, loin: 92, parcelles: 4, bati: [1, 2] },
  { x0: 258, x1: 326, pres: 52, loin: 92, parcelles: 4, bati: [0, 3] },
];

function contour(i: Ilot): Quad {
  return [quai(i.x0, i.pres), quai(i.x1, i.pres), quai(i.x1, i.loin), quai(i.x0, i.loin)];
}

/** Les parcelles d'un îlot : des quadrilatères jointifs, de la rue du quai à la rue du fond. */
export function parcelles(i: Ilot): Quad[] {
  const [a, b, c, d] = contour(i);
  const out: Quad[] = [];
  for (let k = 0; k < i.parcelles; k++) {
    const t0 = k / i.parcelles;
    const t1 = (k + 1) / i.parcelles;
    out.push([lerp(a, b, t0), lerp(a, b, t1), lerp(d, c, t1), lerp(d, c, t0)]);
  }
  return out;
}

/** L'emprise d'un bâtiment : la parcelle resserrée, alignée sur la rue du quai. */
function emprise(q: Quad): Pt[] {
  const [a, b, c, d] = q;
  const g = lerp(a, b, 0.14);
  const h = lerp(a, b, 0.86);
  return [lerp(g, lerp(d, c, 0.14), 0.1), lerp(h, lerp(d, c, 0.86), 0.1), lerp(h, lerp(d, c, 0.86), 0.62), lerp(g, lerp(d, c, 0.14), 0.62)];
}

/** Extrait de plan parcellaire : îlots, parcelles bornées, bâti teinté brique, canaux au bleu de Delft. */
export function planSvg(): string {
  const traits: string[] = [];
  const bati: string[] = [];
  const bornes: string[] = [];
  for (const i of ILOTS) {
    const ps = parcelles(i);
    for (const [k, q] of ps.entries()) {
      traits.push(`<polygon points="${liste(q)}"/>`);
      if (i.bati.includes(k)) bati.push(`<polygon points="${liste(emprise(q))}"/>`);
    }
    for (const p of contour(i)) bornes.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.1"/>`);
  }
  const [g0, g1] = [quai(-12, 0), quai(332, 0)];
  const grand = `M${liste([g0])} L${liste([g1])}`;
  const petit = `M${liste([quai(124, 4)])} L${liste([quai(160, 112)])}`;
  // Le pont : la rue qui sépare deux îlots enjambe le grand canal.
  const pont = [quai(151, -11), quai(157, -11), quai(157, 11), quai(151, 11)];
  return (
    `<svg viewBox="0 0 320 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
    `<g fill="none" stroke-linecap="butt">` +
    `<path d="${grand}" stroke="${ENCRE}" stroke-width="19.4"/><path d="${petit}" stroke="${ENCRE}" stroke-width="12.4"/>` +
    `<path d="${grand}" stroke="${DELFT}" stroke-width="18"/><path d="${petit}" stroke="${DELFT}" stroke-width="11"/>` +
    `<path d="${grand}" stroke="#f5efe0" stroke-opacity=".55" stroke-width=".8" stroke-dasharray="7 6" transform="translate(0 -3)"/>` +
    `<path d="${grand}" stroke="#f5efe0" stroke-opacity=".4" stroke-width=".8" stroke-dasharray="5 9" transform="translate(4 3.5)"/>` +
    `</g>` +
    `<polygon points="${liste(pont)}" fill="#f5efe0" stroke="${ENCRE}" stroke-width=".8"/>` +
    `<g fill="${BRIQUE}" fill-opacity=".1" stroke="${ENCRE}" stroke-width=".7" stroke-linejoin="round">${traits.join('')}</g>` +
    `<g fill="${BRIQUE}" fill-opacity=".62" stroke="#983f28" stroke-width=".6">${bati.join('')}</g>` +
    `<g fill="${ENCRE}">${bornes.join('')}</g>` +
    `</svg>`
  );
}

/**
 * Rose des vents du plan. L'aiguille (`.rose-aiguille`) est le seul élément animé de l'habillage :
 * elle oscille doucement autour du nord (voir `titre.css`).
 */
export const ROSE =
  `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">` +
  `<circle cx="24" cy="24" r="21" fill="#f5efe0" stroke="${ENCRE}" stroke-width="1.2"/>` +
  `<circle cx="24" cy="24" r="17" fill="none" stroke="${ENCRE}" stroke-width=".7" stroke-dasharray="1 3.45"/>` +
  `<path d="M24 3v5M24 40v5M3 24h5M40 24h5" stroke="${ENCRE}" stroke-width="1.2"/>` +
  `<g class="rose-aiguille"><path d="M24 7.5l4.2 16.5h-8.4z" fill="${BRIQUE}" stroke="${ENCRE}" stroke-width=".8" stroke-linejoin="round"/>` +
  `<path d="M24 40.5l4.2-16.5h-8.4z" fill="#f5efe0" stroke="${ENCRE}" stroke-width=".8" stroke-linejoin="round"/>` +
  `<circle cx="24" cy="24" r="1.7" fill="${ENCRE}"/></g>` +
  `</svg>`;

/** Les trames d'une légende de carte : chaque commande secondaire a la sienne (jamais la couleur seule). */
export type Trame = 'bati' | 'eau' | 'borne' | 'feuille';

const TRAMES: Record<Trame, string> = {
  bati: `<rect x="1.5" y="1.5" width="15" height="15" fill="${BRIQUE}" fill-opacity=".3" stroke="${ENCRE}" stroke-width="1.2"/><path d="M2 12L12 2M6 16L16 6M2 6l4-4M11 16l5-5" stroke="#983f28" stroke-width="1.3"/>`,
  eau: `<rect x="1.5" y="1.5" width="15" height="15" fill="${DELFT}" stroke="${ENCRE}" stroke-width="1.2"/><path d="M4 7.2c1.7-1.6 3.3 1.6 5 0s3.3 1.6 5 0M4 11.6c1.7-1.6 3.3 1.6 5 0s3.3 1.6 5 0" fill="none" stroke="#f5efe0" stroke-width="1.2"/>`,
  borne: `<rect x="1.5" y="1.5" width="15" height="15" fill="#fbfaf4" stroke="${ENCRE}" stroke-width="1.2" stroke-dasharray="3 2"/><circle cx="9" cy="9" r="2.6" fill="${ENCRE}"/>`,
  feuille: `<rect x="1.5" y="1.5" width="15" height="15" fill="#fbfaf4" stroke="${ENCRE}" stroke-width="1.2"/><path d="M4.5 6h9M4.5 9h9M4.5 12h6" stroke="${DELFT}" stroke-width="1.3"/>`,
};

/** Pastille de légende (18 px), à poser devant un libellé. */
export function pastille(t: Trame): string {
  return `<svg class="pastille" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" focusable="false">${TRAMES[t]}</svg>`;
}

/** Référence cadastrale d'une case de la carte : section en lettre, numéro de parcelle. */
export function referenceParcelle(x: number, y: number, size: number): string {
  const section = String.fromCharCode(65 + Math.min(25, Math.max(0, Math.floor((y / Math.max(1, size)) * 8))));
  return `Section ${section} · parcelle n° ${y * size + x + 1}`;
}
