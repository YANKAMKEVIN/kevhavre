import { TH, TW } from './iso';
import { PAL, shade } from './palette';

export type Pt = [number, number];

/**
 * Pinceau isométrique : dessine volumes, toits et fenêtres dans un repère
 * (u, v, h) où (0, 0) est le sommet haut de l'emprise et h la hauteur en pixels.
 * Les fenêtres éclairées sont aussi peintes sur un calque « lumières » pour la nuit.
 */
export class IsoPainter {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly ox: number,
    readonly oy: number,
    readonly lights: CanvasRenderingContext2D | null,
    private seed: number,
  ) {}

  rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  P(u: number, v: number, h = 0): Pt {
    return [this.ox + (u - v) * (TW / 2), this.oy + (u + v) * (TH / 2) - h];
  }

  poly(pts: Pt[], fill: string, stroke?: string, ctx = this.ctx): void {
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }

  /** Ombre portée douce au sol (vers la droite, lumière venant de gauche). */
  shadow(u0: number, v0: number, u1: number, v1: number, h: number): void {
    const len = Math.min(1.6, h / 40);
    const c = this.ctx;
    c.save();
    c.globalAlpha = 0.22;
    this.poly([this.P(u1, v0), this.P(u1 + len, v0 + len * 0.15), this.P(u1 + len, v1 + len * 0.15), this.P(u1, v1), this.P(u0, v1)], '#3a3020');
    c.restore();
  }

  /** Parallélépipède. Couleur de base = face gauche (éclairée). */
  box(u0: number, v0: number, u1: number, v1: number, h0: number, h1: number, color: string, top?: string): void {
    this.poly([this.P(u0, v1, h0), this.P(u1, v1, h0), this.P(u1, v1, h1), this.P(u0, v1, h1)], color);
    this.poly([this.P(u1, v1, h0), this.P(u1, v0, h0), this.P(u1, v0, h1), this.P(u1, v1, h1)], shade(color.startsWith('#') ? color : PAL.cream, -0.2));
    this.poly([this.P(u0, v0, h1), this.P(u1, v0, h1), this.P(u1, v1, h1), this.P(u0, v1, h1)], top ?? shade(color.startsWith('#') ? color : PAL.cream, 0.14));
    // Liseré d'arête lumineuse : donne le côté « gouache ».
    const c = this.ctx;
    c.strokeStyle = 'rgba(255,248,230,0.35)';
    c.lineWidth = 0.7;
    c.beginPath();
    const a = this.P(u1, v1, h0);
    const b = this.P(u1, v1, h1);
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  /** Fenêtres sur la face avant-gauche (v constant). */
  winL(u0: number, u1: number, v: number, h0: number, h1: number, cols: number, rows: number, color: string, litP = 0.4, tall = 0.62): void {
    const du = (u1 - u0) / cols;
    const dh = (h1 - h0) / rows;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const ua = u0 + du * (k + 0.24);
        const ub = u0 + du * (k + 0.76);
        const ha = h0 + dh * (r + 0.2);
        const hb = h0 + dh * (r + 0.2 + tall);
        const q: Pt[] = [this.P(ua, v, ha), this.P(ub, v, ha), this.P(ub, v, hb), this.P(ua, v, hb)];
        this.poly(q, color);
        if (this.lights && this.rand() < litP) this.poly(q, this.rand() < 0.8 ? '#ffd27a' : '#ffe9b0', undefined, this.lights);
      }
    }
  }

  /** Fenêtres sur la face avant-droite (u constant). */
  winR(v0: number, v1: number, u: number, h0: number, h1: number, cols: number, rows: number, color: string, litP = 0.4, tall = 0.62): void {
    const dv = (v1 - v0) / cols;
    const dh = (h1 - h0) / rows;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const va = v0 + dv * (k + 0.24);
        const vb = v0 + dv * (k + 0.76);
        const ha = h0 + dh * (r + 0.2);
        const hb = h0 + dh * (r + 0.2 + tall);
        const q: Pt[] = [this.P(u, va, ha), this.P(u, vb, ha), this.P(u, vb, hb), this.P(u, va, hb)];
        this.poly(q, shade(color.startsWith('#') ? color : '#888888', -0.15));
        if (this.lights && this.rand() < litP) this.poly(q, '#f6c768', undefined, this.lights);
      }
    }
  }

  /** Toit à deux pans, faîtage parallèle à l'axe u. */
  gableU(u0: number, v0: number, u1: number, v1: number, h: number, rise: number, color: string, over = 0.08): void {
    const vm = (v0 + v1) / 2;
    const a0 = u0 - over;
    const a1 = u1 + over;
    // Pan arrière (à peine visible), pignon, pan avant.
    this.poly([this.P(a0, v0 - over, h), this.P(a1, v0 - over, h), this.P(a1, vm, h + rise), this.P(a0, vm, h + rise)], shade(color, -0.25));
    this.poly([this.P(u1, v1, h), this.P(u1, v0, h), this.P(u1, vm, h + rise)], shade(PAL.cream, -0.12));
    this.poly([this.P(a0, vm, h + rise), this.P(a1, vm, h + rise), this.P(a1, v1 + over, h), this.P(a0, v1 + over, h)], color);
    this.ridgeTiles(this.P(a0, vm, h + rise), this.P(a1, vm, h + rise), this.P(a0, v1 + over, h), color);
  }

  /** Toit à deux pans, faîtage parallèle à l'axe v. */
  gableV(u0: number, v0: number, u1: number, v1: number, h: number, rise: number, color: string, over = 0.08): void {
    const um = (u0 + u1) / 2;
    this.poly([this.P(u0 - over, v0 - over, h), this.P(um, v0 - over, h + rise), this.P(um, v1 + over, h + rise), this.P(u0 - over, v1 + over, h)], shade(color, -0.1));
    this.poly([this.P(u0, v1, h), this.P(u1, v1, h), this.P(um, v1, h + rise)], shade(PAL.cream, 0.05));
    this.poly([this.P(um, v0 - over, h + rise), this.P(u1 + over, v0 - over, h), this.P(u1 + over, v1 + over, h), this.P(um, v1 + over, h + rise)], shade(color, -0.28));
  }

  private ridgeTiles(a: Pt, b: Pt, c: Pt, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = shade(color, -0.22);
    ctx.lineWidth = 0.5;
    for (let t = 0.2; t < 1; t += 0.2) {
      ctx.beginPath();
      ctx.moveTo(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t);
      ctx.lineTo(b[0] + (c[0] - a[0]) * t, b[1] + (c[1] - a[1]) * t);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Toit en pavillon (pyramide tronquée). */
  hip(u0: number, v0: number, u1: number, v1: number, h: number, rise: number, color: string): void {
    const um = (u0 + u1) / 2;
    const vm = (v0 + v1) / 2;
    const k = Math.min(u1 - u0, v1 - v0) * 0.18;
    const t: Pt[] = [this.P(um - k, vm - k, h + rise), this.P(um + k, vm - k, h + rise), this.P(um + k, vm + k, h + rise), this.P(um - k, vm + k, h + rise)];
    this.poly([this.P(u0, v1, h), this.P(u1, v1, h), t[2]!, t[3]!], color);
    this.poly([this.P(u1, v1, h), this.P(u1, v0, h), t[1]!, t[2]!], shade(color, -0.22));
    this.poly(t, shade(color, 0.1));
  }

  /** Coupole (demi-ellipse) centrée sur (u, v). */
  dome(u: number, v: number, h: number, r: number, color: string): void {
    const [x, y] = this.P(u, v, h);
    const c = this.ctx;
    const g = c.createLinearGradient(x - r, y - r, x + r, y);
    g.addColorStop(0, shade(color, 0.35));
    g.addColorStop(0.55, color);
    g.addColorStop(1, shade(color, -0.35));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI);
    c.ellipse(x, y, r, r * 0.95, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = shade(color, 0.4);
    c.fillRect(x - 0.8, y - r * 0.95 - 5, 1.6, 5);
  }

  /** Arbre feuillu (platane, pin parasol…). */
  tree(u: number, v: number, s = 1, color: string = PAL.forest): void {
    const [x, y] = this.P(u, v);
    const c = this.ctx;
    c.save();
    c.globalAlpha = 0.22;
    c.fillStyle = '#2d2a18';
    c.beginPath();
    c.ellipse(x + 3 * s, y + 1, 6 * s, 2.6 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = '#6b4f35';
    c.fillRect(x - 0.9 * s, y - 7 * s, 1.8 * s, 7 * s);
    const blob = (dx: number, dy: number, r: number, col: string): void => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      c.fill();
    };
    blob(0, -11, 6.2, shade(color, -0.18));
    blob(-2.2, -12.5, 4.6, color);
    blob(1.8, -13.5, 3.6, shade(color, 0.2));
  }

  /** Cyprès : la silhouette provençale. */
  cypress(u: number, v: number, s = 1): void {
    const [x, y] = this.P(u, v);
    const c = this.ctx;
    c.fillStyle = PAL.forestDark;
    c.beginPath();
    c.ellipse(x, y - 9 * s, 2.6 * s, 9 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PAL.forest;
    c.beginPath();
    c.ellipse(x - 0.8 * s, y - 10 * s, 1.4 * s, 7 * s, 0, 0, Math.PI * 2);
    c.fill();
  }

  /** Auvent rayé sur la face gauche. */
  awningL(u0: number, u1: number, v: number, h: number, color: string): void {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = u0 + ((u1 - u0) * i) / n;
      const b = u0 + ((u1 - u0) * (i + 1)) / n;
      this.poly([this.P(a, v, h), this.P(b, v, h), this.P(b, v + 0.18, h - 4), this.P(a, v + 0.18, h - 4)], i % 2 ? PAL.white : color);
    }
  }

  /** Dalle au sol (place, quai, parking). */
  ground(u0: number, v0: number, u1: number, v1: number, color: string, h = 0): void {
    this.poly([this.P(u0, v0, h), this.P(u1, v0, h), this.P(u1, v1, h), this.P(u0, v1, h)], color);
  }

  /** Halo lumineux nocturne (lampadaire, enseigne). */
  glow(u: number, v: number, h: number, r: number, color = 'rgba(255,210,120,0.9)'): void {
    if (!this.lights) return;
    const [x, y] = this.P(u, v, h);
    const c = this.lights;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,200,100,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}
