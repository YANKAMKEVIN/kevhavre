import { Audio, type Sfx } from '../audio/audio';
import { Bot } from '../core/bot';
import { bulldozeRect, buildRoad, canPlace, lPath, placeBuilding, roadCost, zoneCost, zoneRect, type Result } from '../core/commands';
import { Zone } from '../core/constants';
import { deleteSlot, loadFromSlot, saveToSlot, slotInfo, SLOTS, type Slot, type SlotInfo } from '../core/save';
import { newGame, refresh, step, type NewGameOptions } from '../core/sim';
import type { Building } from '../core/state';
import type { World } from '../core/world';
import { PAL } from '../render/palette';
import { Renderer } from '../render/renderer';
import type { ActionRetour, EtatRetour } from '../native/retour';
import { Ui } from '../ui/ui';
import { Input } from './input';
import { autoQuality, loadOptions, SafeStore, saveOptions, type Options } from './storage';
import { INSPECT, nightFactor, SPEEDS, type Tool } from './tools';

export type Screen = 'title' | 'game';

/** Chef d'orchestre : monde, rendu, entrées, interface, sauvegardes. */
export class App {
  readonly store = new SafeStore();
  options: Options;
  readonly audio = new Audio();
  readonly renderer: Renderer;
  readonly ui: Ui;
  world: World;
  screen: Screen = 'title';
  speed = 1;
  tool: Tool = INSPECT;
  bot: Bot | null = null;
  autoplay = false;
  /** Partie de démonstration qui se construit derrière l'écran titre. */
  private demoBot: Bot | null = null;
  private drag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private acc = 0;
  private last = 0;
  private clock = 0;
  private uiTimer = 0;
  private lastMonthDay = 0;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.options = loadOptions(this.store, SLOTS.some((slot) => slotInfo(this.store, slot) !== null));
    this.audio.setVolumes(this.options.music, this.options.sfx);
    const q = this.options.quality === 'auto' ? autoQuality() : this.options.quality;
    this.renderer = new Renderer(canvas, q);
    this.world = this.makeDemo();
    this.ui = new Ui(this, root);
    new Input(canvas, this.renderer.cam, {
      toolActive: () => this.screen === 'game' && this.tool.kind !== 'inspect',
      toolDown: (x, y) => this.toolDown(x, y),
      toolMove: (x, y) => this.toolMove(x, y),
      toolUp: (x, y) => this.toolUp(x, y),
      toolCancel: () => this.cancelDrag(),
      tap: (x, y) => this.tap(x, y),
      hover: (x, y) => this.hoverAt(x, y),
      changed: () => this.renderer.cam.clamp(this.world.w),
    });
    window.addEventListener('resize', () => this.renderer.resize());
    const unlock = (): void => this.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', (e) => this.onKey(e));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.screen === 'game') this.autosave();
    });
    this.ui.showTitle();
    requestAnimationFrame((t) => this.loop(t));
  }

  /* ---------------------------- Parties ---------------------------- */

  private makeDemo(): World {
    const w = newGame({ seed: 20261127, mapId: 'delta', difficulty: 'facile', cityName: 'Kevhavre' });
    this.demoBot = new Bot(w);
    for (let d = 0; d < 1600; d++) {
      if (d % 4 === 0) this.demoBot.think();
      step(w);
    }
    const c = w.s.buildings.find((b) => b.type === 'ecole') ?? w.s.buildings[0];
    if (c) this.renderer?.centerOn(c.x, c.y);
    return w;
  }

  startNew(o: NewGameOptions): void {
    this.world = newGame(o);
    this.demoBot = null;
    this.bot = null;
    this.autoplay = false;
    this.enterGame();
    this.centerOnLand();
    this.world.events.length = 0;
    this.ui.onNewGame();
  }

  loadSlot(slot: Slot): boolean {
    const r = loadFromSlot(this.store, slot);
    if (!r) {
      this.ui.toast('Impossible de lire cette sauvegarde.', 'alerte');
      return false;
    }
    this.world = r.world;
    this.demoBot = null;
    this.bot = null;
    this.autoplay = false;
    this.enterGame();
    const hall = this.world.s.buildings.find((b) => b.type !== 'res' && b.type !== 'com' && b.type !== 'ind') ?? this.world.s.buildings[0];
    if (hall) this.renderer.centerOn(hall.x, hall.y);
    else this.centerOnLand();
    if (r.fromBackup) this.ui.toast('La sauvegarde principale était abîmée : la copie de secours a été chargée.', 'alerte');
    return true;
  }

  private enterGame(): void {
    this.screen = 'game';
    this.tool = INSPECT;
    this.speed = 1;
    this.lastMonthDay = this.world.s.day;
    this.renderer.selected = null;
    this.renderer.preview = null;
    this.renderer.cam.zoom = 1.1;
    this.ui.showGame();
  }

  private centerOnLand(): void {
    const w = this.world;
    let best = { x: w.w / 2, y: w.h / 2, s: -1 };
    for (let y = 10; y < w.h - 10; y += 3) {
      for (let x = 10; x < w.w - 10; x += 3) {
        let s = 0;
        for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (w.isLand(x + dx, y + dy)) s++;
        s -= Math.hypot(x - w.w / 2, y - w.h / 2) * 0.8;
        if (s > best.s) best = { x, y, s };
      }
    }
    this.renderer.centerOn(best.x, best.y);
  }

  quitToTitle(): void {
    this.autosave();
    this.screen = 'title';
    this.world = this.makeDemo();
    this.ui.showTitle();
  }

  slots(): { slot: Slot; info: SlotInfo | null }[] {
    return SLOTS.map((slot) => ({ slot, info: slotInfo(this.store, slot) }));
  }

  saveTo(slot: Slot): boolean {
    try {
      saveToSlot(this.store, slot, this.world);
      return true;
    } catch {
      this.ui.toast('Sauvegarde impossible : le stockage du navigateur est plein ou bloqué.', 'alerte');
      return false;
    }
  }

  deleteSave(slot: Slot): void {
    deleteSlot(this.store, slot);
  }

  autosave(): void {
    if (this.screen === 'game' && this.options.autosave) this.saveTo('auto');
  }

  /* ------------------------- Appli Android ------------------------ */

  /** Ce que voit le joueur, pour décider du bouton retour (voir native/retour.ts). */
  etatRetour(): EtatRetour {
    return { ecran: this.screen, panneau: this.ui.panneauOuvert(), fondation: this.ui.fondationAffichee(), outil: this.tool.kind !== 'inspect' };
  }

  /** Bouton retour du téléphone (sauf « quitter », géré par l'appli). */
  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'fermer') this.ui.closeTop();
    else if (a === 'titre') this.ui.showTitle();
    else if (a === 'outil') this.setTool(INSPECT);
    else this.ui.openMenu();
  }

  /**
   * Appli passée derrière (bouton accueil, appel…) : la ville se met en pause sous le menu, la
   * partie est sauvegardée et le son coupé ; au retour, le joueur reprend quand il veut.
   */
  veille(active: boolean): void {
    this.audio.veille(active);
    if (!active || this.screen !== 'game') return;
    this.cancelDrag();
    if (!this.ui.menuOuvert()) this.ui.openMenu();
    if (this.options.autosave) this.saveTo('auto');
  }

  setOptions(o: Partial<Options>): void {
    this.options = { ...this.options, ...o };
    saveOptions(this.store, this.options);
    this.audio.setVolumes(this.options.music, this.options.sfx);
    if (o.quality) this.renderer.setQuality(o.quality === 'auto' ? autoQuality() : o.quality);
  }

  sfx(s: Sfx): void {
    this.audio.play(s);
  }

  /* ----------------------------- Boucle ---------------------------- */

  private loop(t: number): void {
    // On reprogramme d'abord : une erreur ponctuelle ne doit jamais figer le jeu.
    requestAnimationFrame((tt) => this.loop(tt));
    const dt = Math.min(0.1, this.last ? (t - this.last) / 1000 : 0.016);
    this.last = t;
    this.clock += dt;
    if (this.screen === 'title') {
      // La ville de démonstration continue de grandir doucement.
      this.acc += dt * 3;
      while (this.acc >= 1) {
        this.acc -= 1;
        if (this.world.s.day % 4 === 0) this.demoBot?.think();
        step(this.world);
      }
      const cam = this.renderer.cam;
      cam.x += dt * 0.12;
      cam.y -= dt * 0.05;
      cam.clamp(this.world.w);
      cam.zoom = 0.9;
      this.world.events.length = 0;
    } else {
      this.acc += dt * SPEEDS[this.speed]!;
      let n = 0;
      while (this.acc >= 1 && n < 30) {
        this.acc -= 1;
        n++;
        if (this.autoplay && this.world.s.day % 4 === 0) this.botThink();
        step(this.world);
      }
      if (n >= 30) this.acc = 0;
      this.handleEvents();
    }
    this.renderer.night = this.options.dayCycle ? nightFactor(this.clock + 40) : 0;
    this.renderer.draw(this.world, dt, this.clock);
    this.uiTimer -= dt;
    if (this.uiTimer <= 0 && this.screen === 'game') {
      this.uiTimer = 0.25;
      this.ui.update();
    }
  }

  private botThink(): void {
    this.bot ??= new Bot(this.world);
    this.bot.think();
  }

  /** Avance la simulation sans rendu (tests, parcours automatisé). */
  turbo(days: number): void {
    for (let i = 0; i < days; i++) {
      if (this.autoplay && this.world.s.day % 4 === 0) this.botThink();
      step(this.world);
      if (i % 30 === 29) this.handleEvents();
    }
    this.handleEvents();
    this.ui.update();
  }

  private handleEvents(): void {
    const w = this.world;
    for (const e of w.events) {
      if (e.kind === 'chapter') {
        this.sfx('chapter');
        this.ui.showChapter(w.s.chapter);
        this.autosave();
      } else if (e.kind === 'victory') {
        this.sfx('victory');
        this.ui.showVictory();
        this.autosave();
      } else if (e.kind === 'fire') this.sfx('fire');
      else if (e.kind.startsWith('log-') && e.text && (e.kind === 'log-alerte' || e.kind === 'log-bon')) this.ui.toast(e.text, e.kind === 'log-alerte' ? 'alerte' : 'bon', e.x, e.y);
    }
    w.events.length = 0;
    if (w.s.day - this.lastMonthDay >= 30) {
      this.lastMonthDay = w.s.day;
      if (w.s.day % 360 === 0) this.autosave();
      else if (w.s.day % 90 === 0) this.autosave();
    }
  }

  /* ----------------------------- Outils ---------------------------- */

  setTool(t: Tool): void {
    this.tool = t;
    this.renderer.preview = null;
    this.renderer.selected = null;
    this.drag = null;
    if (t.kind === 'inspect') this.renderer.overlay = this.ui.overlay;
    else if (t.kind === 'build') this.renderer.overlay = 'none';
    this.ui.toolChanged();
  }

  setSpeed(s: number): void {
    this.speed = Math.max(0, Math.min(SPEEDS.length - 1, s));
    this.ui.update();
  }

  private tileAt(sx: number, sy: number): { x: number; y: number } {
    const t = this.renderer.cam.toTile(sx, sy);
    return { x: Math.floor(t.x), y: Math.floor(t.y) };
  }

  private hoverAt(sx: number, sy: number): void {
    if (this.screen !== 'game') return;
    const t = this.tileAt(sx, sy);
    this.renderer.hover = this.world.inBounds(t.x, t.y) ? t : null;
    if (this.tool.kind === 'build' && !this.drag) this.previewBuild(t.x, t.y);
  }

  private previewBuild(x: number, y: number): void {
    if (this.tool.kind !== 'build') return;
    const off = BUILD_OFFSET(this.tool.type);
    const r = canPlace(this.world, this.tool.type, x - off, y - off);
    this.renderer.preview = { kind: 'building', type: this.tool.type, x: x - off, y: y - off, ok: r.ok };
    this.ui.hint(r.ok ? `${this.ui.buildName(this.tool.type)} · ${r.cost} ƒ` : (r.reason ?? ''), r.ok);
  }

  private toolDown(sx: number, sy: number): void {
    const t = this.tileAt(sx, sy);
    this.drag = { x0: t.x, y0: t.y, x1: t.x, y1: t.y };
    this.updateDragPreview();
  }

  private toolMove(sx: number, sy: number): void {
    if (!this.drag) return;
    const t = this.tileAt(sx, sy);
    this.drag.x1 = t.x;
    this.drag.y1 = t.y;
    this.updateDragPreview();
  }

  private cancelDrag(): void {
    this.drag = null;
    this.renderer.preview = null;
    this.ui.hint('', true);
  }

  private updateDragPreview(): void {
    const d = this.drag;
    if (!d) return;
    const w = this.world;
    const tool = this.tool;
    if (tool.kind === 'road') {
      const tiles = lPath(d.x0, d.y0, d.x1, d.y1).filter(([x, y]) => w.inBounds(x, y));
      const r = roadCost(w, tiles);
      this.renderer.preview = { kind: 'path', tiles, ok: r.ok };
      this.ui.hint(r.ok ? `Route : ${tiles.length} cases · ${r.cost} ƒ` : (r.reason ?? ''), r.ok);
    } else if (tool.kind === 'zone') {
      const r = zoneCost(w, d.x0, d.y0, d.x1, d.y1, tool.zone);
      const color = tool.zone === Zone.Res ? PAL.zoneRes : tool.zone === Zone.Com ? PAL.zoneCom : PAL.zoneInd;
      this.renderer.preview = { kind: 'rect', ...clampRect(d, w.w, w.h), color, ok: r.ok };
      this.ui.hint(r.ok ? `${r.tiles} parcelles · ${r.cost} ƒ` : (r.reason ?? ''), r.ok);
    } else if (tool.kind === 'bulldoze') {
      this.renderer.preview = { kind: 'rect', ...clampRect(d, w.w, w.h), color: '#e05a4a', ok: true };
      this.ui.hint('Relâchez pour démolir', true);
    } else if (tool.kind === 'build') this.previewBuild(d.x1, d.y1);
  }

  /** Le doigt se lève : la case sous le doigt clôt le tracé, même si aucun mouvement ne l'a annoncée
   * (geste vif, ou téléphone lent qui regroupe les derniers mouvements). */
  private toolUp(sx: number, sy: number): void {
    this.toolMove(sx, sy);
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const w = this.world;
    const tool = this.tool;
    let r: Result | null = null;
    let s: Sfx = 'build';
    if (tool.kind === 'road') {
      r = buildRoad(w, lPath(d.x0, d.y0, d.x1, d.y1).filter(([x, y]) => w.inBounds(x, y)));
      s = 'road';
    } else if (tool.kind === 'zone') {
      const c = clampRect(d, w.w, w.h);
      r = zoneRect(w, c.x0, c.y0, c.x1, c.y1, tool.zone);
      s = 'zone';
    } else if (tool.kind === 'bulldoze') {
      const c = clampRect(d, w.w, w.h);
      r = bulldozeRect(w, c.x0, c.y0, c.x1, c.y1);
      s = 'bulldoze';
    } else if (tool.kind === 'build') {
      const off = BUILD_OFFSET(tool.type);
      r = placeBuilding(w, tool.type, d.x1 - off, d.y1 - off);
    }
    this.renderer.preview = null;
    if (r) {
      if (r.ok) {
        this.sfx(s);
        this.ui.floatCost(r.cost);
        refreshLight(w);
      } else {
        this.sfx('error');
        this.ui.toast(r.reason ?? 'Impossible ici', 'alerte');
      }
    }
    this.ui.hint('', true);
    this.ui.update();
  }

  private tap(sx: number, sy: number): void {
    if (this.screen !== 'game') return;
    const t = this.tileAt(sx, sy);
    if (!this.world.inBounds(t.x, t.y)) {
      this.renderer.selected = null;
      this.ui.inspect(null);
      return;
    }
    const b = this.world.buildingAt(t.x, t.y);
    this.renderer.selected = b ?? null;
    this.ui.inspect(b ?? null, t.x, t.y);
    this.sfx('click');
  }

  select(b: Building | null): void {
    this.renderer.selected = b;
  }

  private onKey(e: KeyboardEvent): void {
    if (this.screen !== 'game' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (!this.ui.closeTop()) this.setTool(INSPECT);
    } else if (k === ' ') {
      e.preventDefault();
      this.setSpeed(this.speed === 0 ? 1 : 0);
    } else if (k === 'r') this.setTool({ kind: 'road' });
    else if (k === '1') this.setTool({ kind: 'zone', zone: Zone.Res });
    else if (k === '2') this.setTool({ kind: 'zone', zone: Zone.Com });
    else if (k === '3') this.setTool({ kind: 'zone', zone: Zone.Ind });
    else if (k === 'b') this.setTool({ kind: 'bulldoze' });
    else if (k === '+' || k === '=') this.renderer.cam.zoomAt(this.renderer.cam.vw / 2, this.renderer.cam.vh / 2, 1.2);
    else if (k === '-') this.renderer.cam.zoomAt(this.renderer.cam.vw / 2, this.renderer.cam.vh / 2, 1 / 1.2);
  }
}

/** Le doigt vise le centre de l'emprise d'un équipement. */
function BUILD_OFFSET(t: Parameters<typeof canPlace>[1]): number {
  return t === 'universite' || t === 'stade' || t === 'opera' ? 1 : 0;
}

function clampRect(d: { x0: number; y0: number; x1: number; y1: number }, w: number, h: number): { x0: number; y0: number; x1: number; y1: number } {
  const c = (v: number, m: number): number => Math.max(0, Math.min(m - 1, v));
  // Limite la taille d'un rectangle pour éviter les erreurs coûteuses.
  const x1 = d.x0 + Math.max(-15, Math.min(15, d.x1 - d.x0));
  const y1 = d.y0 + Math.max(-15, Math.min(15, d.y1 - d.y0));
  return { x0: c(d.x0, w), y0: c(d.y0, h), x1: c(x1, w), y1: c(y1, h) };
}

/** Après une action du joueur : réseaux à jour tout de suite pour un retour immédiat. */
function refreshLight(w: World): void {
  refresh(w);
}
