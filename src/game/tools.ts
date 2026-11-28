import type { PlaceableType } from '../data/buildings';
import { Zone } from '../core/constants';

export type Tool =
  | { kind: 'inspect' }
  | { kind: 'road' }
  | { kind: 'zone'; zone: Zone }
  | { kind: 'bulldoze' }
  | { kind: 'build'; type: PlaceableType };

export const INSPECT: Tool = { kind: 'inspect' };

export function toolId(t: Tool): string {
  switch (t.kind) {
    case 'zone':
      return t.zone === Zone.Res ? 'res' : t.zone === Zone.Com ? 'com' : 'ind';
    case 'build':
      return `build-${t.type}`;
    default:
      return t.kind;
  }
}

export const SPEEDS = [0, 2, 5, 12] as const;

/** Facteur de nuit (0..1) selon une horloge réelle : un cycle complet toutes les 5 minutes. */
export function nightFactor(seconds: number, period = 300): number {
  const t = (seconds % period) / period; // 0 = midi
  const c = Math.cos(t * Math.PI * 2); // 1 à midi, -1 à minuit
  const n = Math.max(0, Math.min(1, (0.15 - c) / 0.75));
  return n * n * (3 - 2 * n) * 0.85;
}
