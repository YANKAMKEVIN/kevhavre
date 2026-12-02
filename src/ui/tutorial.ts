import { Road, Zone } from '../core/constants';
import type { World } from '../core/world';

export interface TutoStep {
  id: string;
  text: string;
  tool?: string;
  done: (w: World) => boolean;
}

const count = (a: Uint8Array, pred: (v: number) => boolean): number => {
  let n = 0;
  for (const v of a) if (pred(v)) n++;
  return n;
};

export const TUTORIAL: readonly TutoStep[] = [
  { id: 'road', text: 'Touche « Route », puis glisse sur la carte pour tracer ta première rue.', tool: 'road', done: (w) => count(w.s.road, (v) => v !== Road.None) >= 6 },
  { id: 'res', text: 'Touche « Habitat » et glisse le long de la rue pour zoner des maisons.', tool: 'res', done: (w) => count(w.s.zone, (v) => v === Zone.Res) >= 6 },
  { id: 'power', text: 'Les maisons veulent de l’électricité : « Bâtir » › Énergie › Éolienne, près de la route.', tool: 'build', done: (w) => w.count('eolienne') > 0 },
  { id: 'water', text: 'Puis une pompe à eau, au bord de l’eau et reliée à la route (Bâtir › Eau).', tool: 'build', done: (w) => w.count('pompe') > 0 },
  { id: 'jobs', text: 'Les habitants cherchent du travail : zone des commerces (bleu) et un peu d’industrie (ocre), à l’écart.', tool: 'com', done: (w) => count(w.s.zone, (v) => v === Zone.Com) >= 3 && count(w.s.zone, (v) => v === Zone.Ind) >= 3 },
  { id: 'speed', text: 'Accélère le temps (en haut à droite) et regarde la ville pousser. Les objectifs sont à gauche.', done: (w) => w.stats.pop >= 40 },
];
