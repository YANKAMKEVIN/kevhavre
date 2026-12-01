import { h } from './dom';

/** Main fantôme (index tendu), dessinée dans le style des pictogrammes du jeu. Le bout du doigt est en (22, 5). */
const HAND =
  '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M19 27V8.5a3 3 0 016 0V20l10 2.3a4 4 0 013 4.6L36.5 37a6 6 0 01-6 5H24a6 6 0 01-4.6-2.2L11.2 30.3a3 3 0 014.4-4z" fill="#fbf6ea" stroke="#26364d" stroke-width="2.4" stroke-linejoin="round"/><path d="M25 21v6M30 22.5v5" stroke="#26364d" stroke-width="1.8" stroke-linecap="round" opacity=".45"/></svg>';
/** Position du bout du doigt dans le dessin, en px affichés (56 px pour 48 unités). */
const TIP = { x: (22 * 56) / 48, y: (5 * 56) / 48 };

export interface Point {
  x: number;
  y: number;
}
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Premier geste guidé : un halo éclaire la cible, le reste s'assombrit, une main montre le geste.
 * Rien ici ne prend de toucher (`pointer-events: none`) : on touche « à travers » la main.
 * N'écrit dans le DOM que lorsque la cible change.
 */
export class GuideView {
  readonly root: HTMLElement;
  private spot: HTMLElement;
  private hand: HTMLElement;
  private sig = '';

  constructor() {
    this.spot = h('div', { class: 'guide-spot' });
    this.hand = h('div', { class: 'guide-hand', testid: 'main-guide', html: HAND });
    this.root = h('div', { class: 'guide', 'aria-hidden': 'true', hidden: true }, this.spot, this.hand);
  }

  get shown(): boolean {
    return !this.root.hidden;
  }

  hide(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.root.dataset.step = '';
    this.sig = '';
  }

  /** La main tapote une commande (le bouton « Route »). */
  showTap(target: Box): void {
    const pad = 5;
    this.place('outil', { left: target.left - pad, top: target.top - pad, width: target.width + pad * 2, height: target.height + pad * 2 }, { x: target.left + target.width / 2, y: target.top + target.height * 0.45 }, null);
  }

  /** La main glisse sur la carte, de `a` vers `b`. */
  showSwipe(a: Point, b: Point): void {
    const pad = 30;
    const left = Math.min(a.x, b.x) - pad;
    const top = Math.min(a.y, b.y) - pad;
    this.place('tracer', { left, top, width: Math.abs(a.x - b.x) + pad * 2, height: Math.abs(a.y - b.y) + pad * 2 }, a, b);
  }

  private place(step: 'outil' | 'tracer', box: Box, from: Point, to: Point | null): void {
    const r = Math.round;
    const sig = `${step}|${r(box.left)}|${r(box.top)}|${r(box.width)}|${r(box.height)}|${r(from.x)}|${r(from.y)}|${to ? `${r(to.x)}|${r(to.y)}` : ''}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.root.hidden = false;
    this.root.dataset.step = step;
    const s = this.spot.style;
    s.left = `${r(box.left)}px`;
    s.top = `${r(box.top)}px`;
    s.width = `${r(box.width)}px`;
    s.height = `${r(box.height)}px`;
    const hs = this.hand.style;
    hs.setProperty('--x0', `${r(from.x - TIP.x)}px`);
    hs.setProperty('--y0', `${r(from.y - TIP.y)}px`);
    hs.setProperty('--x1', `${r((to ?? from).x - TIP.x)}px`);
    hs.setProperty('--y1', `${r((to ?? from).y - TIP.y)}px`);
  }
}
