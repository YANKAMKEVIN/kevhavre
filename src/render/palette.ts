/**
 * Direction artistique « Riviera art déco » : gouache dorée, eaux turquoise,
 * toits de terre cuite, façades crème et ocre, volets bleu ciel.
 */
export const PAL = {
  deep: '#1f7f97',
  water: '#2fa3b3',
  waterLight: '#5cc3c6',
  foam: '#eaf7f1',
  sand: '#ecd7a2',
  sandDark: '#d9bf86',
  grass: '#a4c46c',
  grassDark: '#8fb45d',
  grassLight: '#b7d17e',
  forest: '#5d8d4b',
  forestDark: '#46733b',
  hill: '#b2a873',
  hillDark: '#978d5c',
  road: '#5d6068',
  roadEdge: '#7b7d82',
  roadLine: '#f2e6c4',
  bridge: '#c9b089',
  bridgeDark: '#9c835e',
  cream: '#f3e5c8',
  ochre: '#e6b46e',
  rose: '#eba792',
  peach: '#f2c49b',
  terracotta: '#c8613f',
  terracottaDark: '#a44b32',
  slate: '#6b7788',
  teal: '#2e8e89',
  sky: '#6fb2c8',
  navy: '#26364d',
  brick: '#ab5b3d',
  steel: '#8d949c',
  steelDark: '#6c737c',
  gold: '#e7b54a',
  white: '#fbf6ea',
  ink: '#2a2420',
  glass: '#9fd0dc',
  zoneRes: '#6fbf73',
  zoneCom: '#5aa9e6',
  zoneInd: '#e8a33d',
} as const;

/** Assombrit / éclaircit une couleur hexadécimale. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (f >= 0) {
    r += (255 - r) * f;
    g += (255 - g) * f;
    b += (255 - b) * f;
  } else {
    r *= 1 + f;
    g *= 1 + f;
    b *= 1 + f;
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

/** Mélange deux couleurs hexadécimales. */
export function mix(a: string, b: string, t: number): string {
  const na = parseInt(a.slice(1), 16);
  const nb = parseInt(b.slice(1), 16);
  const ch = (s: number): number => Math.round(((na >> s) & 255) * (1 - t) + ((nb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export const FACADES = [PAL.cream, PAL.ochre, PAL.rose, PAL.peach] as const;
export const SHUTTERS = [PAL.sky, PAL.teal, '#7fa65a', PAL.terracotta] as const;
