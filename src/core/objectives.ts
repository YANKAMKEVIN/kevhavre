import { CHAPTERS } from '../data/chapters';
import type { World } from './world';

/** Vérifie les objectifs du chapitre en cours ; renvoie true si un chapitre a été franchi. */
export function checkObjectives(w: World): boolean {
  if (w.s.victory) return false;
  const ch = CHAPTERS[w.s.chapter];
  if (!ch) return false;
  if (!ch.objectives.every((o) => o.check(w))) return false;
  if (w.s.chapter === CHAPTERS.length - 1) {
    w.s.victory = true;
    w.log('Le Grand Phare s’allume. Kevhavre est une métropole ! Son feu se voit depuis le large.', 'chapitre');
    w.events.push({ kind: 'victory' });
    return true;
  }
  w.s.chapter++;
  const next = CHAPTERS[w.s.chapter]!;
  w.log(`Kevhavre devient un ${next.rank.toLowerCase()} ! Nouveaux bâtiments débloqués.`, 'chapitre');
  w.events.push({ kind: 'chapter', text: next.rank });
  return true;
}

export function objectiveStatus(w: World): { text: string; done: boolean; progress: number }[] {
  const ch = CHAPTERS[w.s.chapter];
  if (!ch) return [];
  return ch.objectives.map((o) => {
    const done = o.check(w);
    return { text: o.text, done, progress: done ? 1 : (o.progress?.(w) ?? 0) };
  });
}
