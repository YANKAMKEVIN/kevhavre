/**
 * Félicitations : ce que dit la carte postale à chaque rang et à la victoire.
 * Module pur : un titre qui varie, une phrase qui nomme la performance, puis ce qui attend le maire.
 */
import { BUILDINGS, PLACEABLE } from '../data/buildings';
import { CHAPTERS } from '../data/chapters';
import { DAYS_PER_MONTH, MONTHS_PER_YEAR } from './constants';

/** Titres d'un passage de rang : ils changent d'un rang à l'autre et d'une ville à l'autre. */
export const RANK_TITLES = [
  'Quelle ascension !',
  'Les cloches sonnent',
  'Jour de fête sur les quais',
  'La cité s’éveille',
  'Tes habitants applaudissent',
  'Un cap est franchi',
  'Le delta s’illumine',
  'Bravo, bâtisseur !',
] as const;

export const VICTORY_TITLE = 'Le Grand Phare est allumé';

/** Titre de la carte postale : jamais le même deux rangs de suite. */
export function rankTitle(seed: number, chapter: number): string {
  return RANK_TITLES[(Math.abs(Math.trunc(seed)) + chapter) % RANK_TITLES.length]!;
}

export interface Feat {
  /** Rang atteint (indice dans CHAPTERS). */
  chapter: number;
  day: number;
  pop: number;
  happy: number;
  victory?: boolean;
}

const nombre = (n: number): string => Math.round(n).toLocaleString('fr-FR');

/** Durée du mandat en clair : « 8 mois », « 1 an », « 2 ans et 3 mois ». */
export function mandate(day: number): string {
  const months = Math.max(1, Math.floor(day / DAYS_PER_MONTH));
  const y = Math.floor(months / MONTHS_PER_YEAR);
  const m = months % MONTHS_PER_YEAR;
  const ans = y > 0 ? `${y} an${y > 1 ? 's' : ''}` : '';
  const mois = m > 0 ? `${m} mois` : '';
  return ans && mois ? `${ans} et ${mois}` : ans || mois;
}

/** La phrase qui nomme la performance : rang, durée, habitants, bonheur. */
export function performanceLine(f: Feat): string {
  const bilan = `${nombre(f.pop)} habitant${f.pop > 1 ? 's' : ''}, ${f.happy} % de bonheur`;
  if (f.victory) return `Métropole bâtie en ${mandate(f.day)} : ${bilan}.`;
  const rank = CHAPTERS[f.chapter]?.rank ?? '';
  return `${rank} atteint en ${mandate(f.day)} : ${bilan}.`;
}

/** Équipements débloqués par un rang. */
export function unlockedAt(chapter: number): string[] {
  return PLACEABLE.filter((t) => BUILDINGS[t].tier === chapter).map((t) => BUILDINGS[t].name);
}

/** Ce qui attend le maire : le prochain rang et ce qu'il débloquera. Affiché en dernier. */
export function nextReward(f: Feat): string {
  if (f.victory) return 'Mode libre : la métropole continue de grandir, sans objectif ni limite.';
  const next = CHAPTERS[f.chapter + 1];
  if (!next) return 'Dernière ligne droite : 10 000 habitants, puis le Grand Phare sur la côte.';
  const gifts = unlockedAt(f.chapter + 1);
  const shown = gifts.slice(0, 3).join(', ');
  const end = gifts.length > 3 ? '…' : '.';
  return gifts.length ? `Prochain rang : ${next.rank}. Il débloquera ${shown}${end}` : `Prochain rang : ${next.rank}.`;
}

/** Délai d'arrivée du i-ième élément de la file (en secondes) : un toutes les 300 ms. */
export function queueDelay(i: number, reducedMotion = false): number {
  return reducedMotion ? 0 : Math.round(i * 300) / 1000;
}
