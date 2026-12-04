import type { Building } from '../core/state';
import { BUILDINGS, type Category, type PlaceableType } from '../data/buildings';
import type { App } from '../game/app';
import type { Overlay } from '../render/renderer';
import { SpriteCache } from '../render/sprites';
import { firstGestureDone, guideStep, suggestRoad, type RoadHint } from '../core/guide';
import { clear, h, fmt } from './dom';
import { GuideView } from './guide';
import { buildHud, updateHud, type HudRefs } from './hud';
import { inspectorPanel } from './inspector';
import { budgetPanel, buildDrawer, helpPanel, journalPanel, menuPanel, modal, optionsPanel, postcardPanel, savesPanel, victoryPanel, viewsPanel } from './modals';
import { newGameScreen, titleScreen } from './title';
import { TUTORIAL } from './tutorial';

/** Toute l'interface HTML posée sur le canevas. */
export class Ui {
  overlay: Overlay = 'none';
  private hud: HudRefs | null = null;
  private layer: HTMLElement;
  private modalLayer: HTMLElement;
  private side: HTMLElement;
  private toasts: HTMLElement;
  private tuto: HTMLElement;
  private stack: { id: string; close: () => void }[] = [];
  private drawerCat: Category = 'energie';
  private thumbs = new SpriteCache(1.5);
  private inspected: { b: Building | null; x: number; y: number } | null = null;
  private tutoDone = new Set<string>();
  private goalsOpen = true;
  private guide = new GuideView();
  private roadHint: RoadHint | null = null;

  constructor(private app: App, private root: HTMLElement) {
    this.layer = h('div', { class: 'layer' });
    this.side = h('div', { class: 'side' });
    this.modalLayer = h('div', { class: 'modals' });
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    this.tuto = h('div', { class: 'tuto', testid: 'tuto' });
    root.append(this.layer, this.guide.root, this.side, this.tuto, this.toasts, this.modalLayer);
  }

  /* ----------------------------- Écrans ----------------------------- */

  showTitle(): void {
    this.closeAll();
    this.hud = null;
    this.guide.hide();
    this.tuto.replaceChildren();
    document.body.dataset.screen = 'title';
    this.layer.replaceChildren(titleScreen(this.app, { newGame: () => this.showNewGame(), load: () => this.openSaves('load'), options: () => this.openOptions() }));
  }

  private showNewGame(): void {
    this.app.sfx('click');
    this.layer.replaceChildren(newGameScreen(this.app, () => this.showTitle()));
  }

  showGame(): void {
    this.closeAll();
    document.body.dataset.screen = 'game';
    this.hud = buildHud(this.app, {
      openBuild: () => this.openDrawer(),
      openViews: () => this.openViews(),
      openBudget: () => this.openBudget(),
      openMenu: () => this.openMenu(),
      openJournal: () => this.open('journal', 'La Gazette', journalPanel(this.app)),
      toggleGoals: () => {
        this.goalsOpen = !this.goalsOpen;
        this.hud?.goals.classList.toggle('closed', !this.goalsOpen);
      },
    });
    if (window.innerWidth < 700) {
      this.goalsOpen = false;
      this.hud.goals.classList.add('closed');
    }
    this.layer.replaceChildren(this.hud.root);
    this.update();
  }

  onNewGame(): void {
    this.tutoDone.clear();
    this.roadHint = null;
    this.toast(`Bienvenue, Madame ou Monsieur le maire de ${this.app.world.s.cityName} !`, 'bon');
  }

  update(): void {
    if (!this.hud) return;
    updateHud(this.app, this.hud);
    this.updateTuto();
    this.updateGuide();
    if (this.inspected && this.side.firstChild) {
      const { b, x, y } = this.inspected;
      if (b && !this.app.world.building(b.id)) this.inspect(null);
      else if (Math.random() < 0.25) this.side.replaceChildren(inspectorPanel(this.app, b, x, y, () => this.inspect(null)));
    }
  }

  private updateTuto(): void {
    const w = this.app.world;
    if (!this.app.options.tutorial || w.s.chapter > 0 || this.app.autoplay) {
      if (this.tuto.firstChild) this.tuto.replaceChildren();
      return;
    }
    const step = TUTORIAL.find((s) => !this.tutoDone.has(s.id) && !s.done(w));
    for (const s of TUTORIAL) if (s.done(w)) this.tutoDone.add(s.id);
    if (!step) {
      this.tuto.replaceChildren();
      return;
    }
    if (this.tuto.dataset.step === step.id && this.tuto.firstChild) return;
    this.tuto.dataset.step = step.id;
    const idx = TUTORIAL.indexOf(step) + 1;
    this.tuto.replaceChildren(
      h('div', { class: 'tuto-card' }, h('span', { class: 'n' }, `${idx}/${TUTORIAL.length}`), h('p', {}, step.text), h('button', { class: 'skip', testid: 'tuto-skip', onclick: () => this.app.setOptions({ tutorial: false }) }, 'Passer')),
    );
    for (const [id, b] of this.hud?.tools ?? []) b.classList.toggle('pulse', id === step.tool);
  }

  /**
   * Premier geste guidé : la main désigne « Route », puis glisse sur la carte là où tracer la rue.
   * Dès la première case de route, le drapeau `guided` est écrit dans les options : plus de main.
   */
  private updateGuide(): void {
    const app = this.app;
    if (app.options.guided || !this.hud) return this.guide.hide();
    const w = app.world;
    let roads = 0;
    for (const v of w.s.road) if (v) roads++;
    if (!app.autoplay && firstGestureDone(roads)) {
      app.setOptions({ guided: true });
      return this.guide.hide();
    }
    const step = guideStep({ guided: false, tutorial: app.options.tutorial, chapter: w.s.chapter, roads, roadTool: app.tool.kind === 'road', panel: this.panneauOuvert(), autoplay: app.autoplay });
    const road = this.hud.tools.get('road');
    if (!step || !road) return this.guide.hide();
    if (step === 'outil') return this.guide.showTap(road.getBoundingClientRect());
    // Zone libre de la carte : sous la barre du haut, au-dessus du conseil et des outils.
    const cam = app.renderer.cam;
    const top = this.hud.top.getBoundingClientRect().bottom + 50;
    const card = this.tuto.firstElementChild?.getBoundingClientRect();
    const bottom = Math.min(road.getBoundingClientRect().top, card && card.top > cam.vh / 2 ? card.top : cam.vh) - 50;
    const inside = (p: { x: number; y: number }): boolean => p.x > 30 && p.x < cam.vw - 30 && p.y > top && p.y < bottom;
    const ends = (r: RoadHint): [{ x: number; y: number }, { x: number; y: number }] => [app.renderer.tileCenter(r.x0, r.y0), app.renderer.tileCenter(r.x1, r.y1)];
    const free = (x: number, y: number): boolean => w.isLand(x, y) && !w.hasRoad(x, y) && !w.buildingAt(x, y);
    if (!this.roadHint || !ends(this.roadHint).every(inside)) {
      const c = cam.toTile(cam.vw / 2, (top + bottom) / 2);
      this.roadHint = suggestRoad(free, c.x - 0.5, c.y - 0.5, cam.vw < 500 ? 5 : 7);
    }
    if (this.roadHint) {
      const [a, b] = ends(this.roadHint);
      return this.guide.showSwipe(a, b);
    }
    const y = (top + bottom) / 2;
    this.guide.showSwipe({ x: cam.vw / 2 - 80, y: y - 40 }, { x: cam.vw / 2 + 80, y: y + 40 });
  }

  /** Utilisé par les tests : la rue que la main propose de tracer (en cases). */
  guideHint(): RoadHint | null {
    return this.guide.shown ? this.roadHint : null;
  }

  /* ----------------------------- Retours ---------------------------- */

  toast(text: string, kind: 'info' | 'bon' | 'alerte' = 'info', x?: number, y?: number): void {
    for (const el of this.toasts.children) if (el.textContent === text) return;
    const t = h('div', { class: `toast ${kind}` }, text);
    if (x !== undefined && y !== undefined) {
      t.classList.add('link');
      t.addEventListener('click', () => this.app.renderer.centerOn(x, y));
    }
    this.toasts.prepend(t);
    while (this.toasts.children.length > (window.innerWidth < 700 ? 2 : 4)) this.toasts.lastElementChild?.remove();
    setTimeout(() => t.classList.add('out'), 4200);
    setTimeout(() => t.remove(), 4800);
  }

  hint(text: string, ok: boolean): void {
    if (!this.hud) return;
    this.hud.hint.textContent = text;
    this.hud.hint.classList.toggle('bad', !ok);
    this.hud.hint.classList.toggle('show', text !== '');
  }

  floatCost(cost: number): void {
    if (!cost || !this.hud) return;
    const f = h('div', { class: `float ${cost > 0 ? 'neg' : 'pos'}` }, `${cost > 0 ? '−' : '+'}${fmt(Math.abs(cost))} ƒ`);
    this.hud.money.parentElement?.append(f);
    setTimeout(() => f.remove(), 1200);
  }

  buildName(t: PlaceableType): string {
    return BUILDINGS[t].name;
  }

  toolChanged(): void {
    this.closeDrawer();
    this.inspect(null);
    const t = this.app.tool;
    const msg =
      t.kind === 'road' ? 'Glisse pour tracer une route (les ponts franchissent les hauts-fonds)' :
      t.kind === 'zone' ? 'Glisse pour zoner un rectangle le long d’une route' :
      t.kind === 'bulldoze' ? 'Glisse sur ce que tu veux démolir' :
      t.kind === 'build' ? `${BUILDINGS[t.type].name} : touche la carte pour le poser` : '';
    this.hint(msg, true);
    this.update();
  }

  /* ----------------------------- Fiches ----------------------------- */

  inspect(b: Building | null, x = 0, y = 0): void {
    if (!b && x === 0 && y === 0 && arguments.length <= 1) {
      this.inspected = null;
      this.side.replaceChildren();
      this.app.select(null);
      return;
    }
    this.inspected = { b, x: b ? b.x : x, y: b ? b.y : y };
    this.side.replaceChildren(inspectorPanel(this.app, b, this.inspected.x, this.inspected.y, () => this.inspect(null)));
  }

  /* ----------------------------- Modales ---------------------------- */

  private open(id: string, title: string, body: HTMLElement, cls = '', onClose?: () => void): void {
    this.closeModal(id);
    const close = (): void => {
      this.closeModal(id);
      onClose?.();
    };
    const m = modal(id, title, body, close, cls);
    m.dataset.id = id;
    this.modalLayer.append(m);
    this.stack.push({ id, close });
  }

  private closeModal(id: string): void {
    this.modalLayer.querySelector(`[data-id="${id}"]`)?.remove();
    this.stack = this.stack.filter((s) => s.id !== id);
  }

  closeTop(): boolean {
    const top = this.stack.pop();
    if (top) {
      top.close();
      return true;
    }
    if (this.root.querySelector('.drawer')) {
      this.closeDrawer();
      return true;
    }
    if (this.inspected) {
      this.inspect(null);
      return true;
    }
    return false;
  }

  /** Une fenêtre, le tiroir des bâtiments ou une fiche est ouvert (le bouton retour le referme). */
  panneauOuvert(): boolean {
    return this.stack.length > 0 || !!this.root.querySelector('.drawer') || !!this.inspected;
  }

  /** L'écran « Fonder une ville » est affiché. */
  fondationAffichee(): boolean {
    return !!this.layer.querySelector('[data-testid=newgame]');
  }

  /** Le menu (pause) est ouvert. */
  menuOuvert(): boolean {
    return this.stack.some((s) => s.id === 'menu');
  }

  private closeAll(): void {
    this.modalLayer.replaceChildren();
    this.stack = [];
    this.side.replaceChildren();
    this.inspected = null;
  }

  private openDrawer(): void {
    this.inspect(null);
    const render = (): void => {
      this.side.replaceChildren(
        buildDrawer(
          this.app,
          this.drawerCat,
          (t) => this.app.setTool({ kind: 'build', type: t }),
          (c) => {
            this.drawerCat = c;
            this.app.sfx('click');
            render();
          },
          () => this.closeDrawer(),
        ),
      );
      for (const c of this.side.querySelectorAll<HTMLCanvasElement>('canvas.thumb')) this.drawThumb(c, c.dataset.type as PlaceableType);
    };
    render();
  }

  private closeDrawer(): void {
    const d = this.side.querySelector('.drawer');
    if (d) this.side.replaceChildren();
  }

  private drawThumb(c: HTMLCanvasElement, t: PlaceableType): void {
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const sp = this.thumbs.get(t, 1, 0, true);
    const k = Math.min(c.width / sp.w, c.height / sp.h) * 0.98;
    ctx.drawImage(sp.img, (c.width - sp.w * k) / 2, c.height - sp.h * k, sp.w * k, sp.h * k);
  }

  private openViews(): void {
    const render = (): HTMLElement =>
      viewsPanel(this.overlay, (o) => {
        this.overlay = o;
        this.app.renderer.overlay = o;
        this.app.sfx('click');
        this.closeModal('views');
      });
    this.open('views', 'Vues de la ville', render(), 'compact');
  }

  private openBudget(): void {
    const render = (): void => {
      const m = this.modalLayer.querySelector('[data-id="budget"] .modal');
      const body = budgetPanel(this.app, render);
      if (m) m.lastElementChild?.replaceWith(body);
      else this.open('budget', 'Budget de la ville', body);
      this.update();
    };
    render();
  }

  openMenu(): void {
    const prev = this.app.speed;
    this.app.setSpeed(0);
    this.open(
      'menu',
      'Menu',
      menuPanel(this.app, {
        resume: () => this.closeTop(),
        saves: () => this.openSaves('save'),
        options: () => this.openOptions(),
        help: () => this.open('help', 'Comment jouer', helpPanel()),
        title: () => {
          this.closeAll();
          this.app.quitToTitle();
        },
      }),
      'compact',
      () => this.app.setSpeed(prev || 1),
    );
  }

  openSaves(mode: 'save' | 'load'): void {
    const render = (): void => {
      const body = savesPanel(this.app, mode, () => {
        if (this.app.screen === 'game' && mode === 'save') render();
        else this.closeModal('saves');
      });
      const m = this.modalLayer.querySelector('[data-id="saves"] .modal');
      if (m) m.lastElementChild?.replaceWith(body);
      else this.open('saves', mode === 'save' ? 'Sauvegardes' : 'Archives : charger une partie', body, 'compact');
    };
    render();
  }

  private openOptions(): void {
    this.open('options', 'Options', optionsPanel(this.app), 'compact');
  }

  /** Photo de la ville pour les cartes postales. */
  private photo(): string {
    try {
      return this.app.renderer.canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return '';
    }
  }

  showChapter(chapter: number): void {
    const prev = this.app.speed;
    this.app.setSpeed(0);
    const w = this.app.world;
    const feat = { chapter, day: w.s.day, pop: w.stats.pop, happy: w.stats.happy };
    this.open('chapter', 'Nouveau rang', postcardPanel(feat, w.s.seed, this.photo(), w.s.cityName, () => this.closeTop()), 'postcard-wrap', () => this.app.setSpeed(prev || 1));
  }

  showVictory(): void {
    this.app.setSpeed(0);
    this.open(
      'victory',
      'Victoire',
      victoryPanel(this.app, this.photo(), () => {
        this.closeModal('victory');
        this.app.setSpeed(1);
      }, () => {
        this.closeAll();
        this.app.quitToTitle();
      }),
      'postcard-wrap',
    );
  }

  /** Utilisé par les tests : ouvre une vue sans passer par la fenêtre. */
  setOverlay(o: Overlay): void {
    this.overlay = o;
    this.app.renderer.overlay = o;
  }

  refreshGoals(): void {
    if (this.hud) clear(this.hud.goalsList);
    this.update();
  }
}
