import type { Camera } from '../render/iso';

export interface InputHandlers {
  /** Un outil est actif : le glisser à un doigt sert l'outil, sinon il déplace la carte. */
  toolActive(): boolean;
  toolDown(sx: number, sy: number): void;
  toolMove(sx: number, sy: number): void;
  toolUp(sx: number, sy: number): void;
  toolCancel(): void;
  tap(sx: number, sy: number): void;
  hover(sx: number, sy: number): void;
  changed(): void;
}

/** Gestes souris et tactiles : glisser, pincer, molette, clavier. */
export class Input {
  private pointers = new Map<number, { x: number; y: number }>();
  private mode: 'none' | 'pan' | 'tool' | 'pinch' = 'none';
  private downAt = { x: 0, y: 0, t: 0 };
  private moved = false;
  private pinchDist = 0;
  private keys = new Set<string>();

  constructor(private el: HTMLElement, private cam: Camera, private hd: InputHandlers) {
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onCancel);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Défilement au clavier (flèches / ZQSD). */
  update(dt: number): void {
    const sp = 600 * dt;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('arrowleft') || this.keys.has('q')) dx += sp;
    if (this.keys.has('arrowright') || this.keys.has('d')) dx -= sp;
    if (this.keys.has('arrowup') || this.keys.has('z')) dy += sp;
    if (this.keys.has('arrowdown') || this.keys.has('s')) dy -= sp;
    if (dx || dy) {
      this.cam.panBy(dx, dy);
      this.hd.changed();
    }
  }

  private pos(e: PointerEvent): { x: number; y: number } {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown = (e: PointerEvent): void => {
    this.el.setPointerCapture?.(e.pointerId);
    const p = this.pos(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 2) {
      if (this.mode === 'tool') this.hd.toolCancel();
      this.mode = 'pinch';
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      return;
    }
    if (this.pointers.size > 2) return;
    this.downAt = { x: p.x, y: p.y, t: performance.now() };
    this.moved = false;
    const panButton = e.button === 1 || e.button === 2;
    if (!panButton && this.hd.toolActive()) {
      this.mode = 'tool';
      this.hd.toolDown(p.x, p.y);
    } else this.mode = 'pan';
  };

  private onMove = (e: PointerEvent): void => {
    const p = this.pos(e);
    const prev = this.pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'mouse') this.hd.hover(p.x, p.y);
      return;
    }
    this.pointers.set(e.pointerId, p);
    if (Math.hypot(p.x - this.downAt.x, p.y - this.downAt.y) > 6) this.moved = true;
    if (this.mode === 'pinch' && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mx = (a!.x + b!.x) / 2;
      const my = (a!.y + b!.y) / 2;
      if (this.pinchDist > 0) this.cam.zoomAt(mx, my, d / this.pinchDist);
      this.pinchDist = d;
      if (e.pointerId === [...this.pointers.keys()][0]) this.cam.panBy(p.x - prev.x, p.y - prev.y);
      this.hd.changed();
    } else if (this.mode === 'pan') {
      this.cam.panBy(p.x - prev.x, p.y - prev.y);
      this.hd.changed();
    } else if (this.mode === 'tool') {
      this.hd.toolMove(p.x, p.y);
    }
    if (e.pointerType === 'mouse') this.hd.hover(p.x, p.y);
  };

  private onUp = (e: PointerEvent): void => {
    const p = this.pos(e);
    const had = this.pointers.delete(e.pointerId);
    if (!had) return;
    if (this.mode === 'tool') this.hd.toolUp(p.x, p.y);
    else if (this.mode === 'pan' && !this.moved && performance.now() - this.downAt.t < 600) this.hd.tap(p.x, p.y);
    if (this.pointers.size === 0) this.mode = 'none';
    else if (this.mode === 'pinch' && this.pointers.size === 1) this.mode = 'pan';
  };

  private onCancel = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.mode === 'tool') this.hd.toolCancel();
    if (this.pointers.size === 0) this.mode = 'none';
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const p = { x: e.offsetX, y: e.offsetY };
    if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) this.cam.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
    else this.cam.panBy(-e.deltaX, 0);
    this.hd.changed();
  };
}
