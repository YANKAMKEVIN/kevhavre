import { isZoneType, sizeOf, type BuildingType } from '../data/buildings';
import { TH, TW } from './iso';
import { IsoPainter } from './paint';
import { CIVIC, SPRITE_HEADROOM } from './sprites-civic';
import { drawCom, drawInd, drawRes } from './sprites-zones';

export interface Sprite {
  img: HTMLCanvasElement | OffscreenCanvas;
  lights: HTMLCanvasElement | OffscreenCanvas;
  /** Position (px non mis à l'échelle) du sommet haut de l'emprise dans le sprite. */
  ax: number;
  ay: number;
  w: number;
  h: number;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Cache des sprites de bâtiments, peints une fois par (type, niveau, variante). */
export class SpriteCache {
  private cache = new Map<string, Sprite>();
  constructor(public scale: number) {}

  setScale(s: number): void {
    if (s !== this.scale) {
      this.scale = s;
      this.cache.clear();
    }
  }

  /** `still` : dessine aussi les parties animées (pales, roue) pour les vignettes et l'aperçu. */
  get(type: BuildingType, level: number, variant: number, still = false): Sprite {
    const k = `${type}:${level}:${variant}:${still}`;
    let s = this.cache.get(k);
    if (!s) {
      s = this.paint(type, level, variant, still);
      this.cache.set(k, s);
    }
    return s;
  }

  private paint(type: BuildingType, level: number, variant: number, still: boolean): Sprite {
    const n = sizeOf(type);
    const head = isZoneType(type) ? (level === 3 ? 125 : 60) : (SPRITE_HEADROOM[type] ?? 56);
    const w = n * TW + 16;
    const h = n * TH + head + 8;
    const ax = w / 2;
    const ay = head;
    const q = this.scale;
    const img = makeCanvas(Math.ceil(w * q), Math.ceil(h * q));
    const lights = makeCanvas(Math.ceil(w * q), Math.ceil(h * q));
    const ctx = img.getContext('2d') as CanvasRenderingContext2D;
    const lctx = lights.getContext('2d') as CanvasRenderingContext2D;
    ctx.scale(q, q);
    lctx.scale(q, q);
    const p = new IsoPainter(ctx, ax, ay, lctx, (variant + 1) * 7919 + level * 131 + type.length * 17);
    if (type === 'res') drawRes(p, level, variant);
    else if (type === 'com') drawCom(p, level, variant);
    else if (type === 'ind') drawInd(p, level, variant);
    else CIVIC[type](p, variant);
    if (still && type === 'eolienne') drawStillBlades(ctx, ax, ay);
    if (still && type === 'roue') drawStillWheel(ctx, ax + TW / 2 * 0, ay + TH, 34);
    return { img, lights, ax, ay, w, h };
  }
}

function drawStillBlades(ctx: CanvasRenderingContext2D, ax: number, ay: number): void {
  const hx = ax;
  const hy = ay + TH / 2 - 55;
  ctx.fillStyle = '#fbf6ea';
  for (let k = 0; k < 3; k++) {
    const a = 0.5 + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.sin(a) * 1.8, hy + Math.cos(a) * 1.8);
    ctx.lineTo(hx + Math.cos(a) * 15, hy + Math.sin(a) * 20);
    ctx.lineTo(hx + Math.sin(a) * 1.8, hy - Math.cos(a) * 1.8);
    ctx.fill();
  }
}

function drawStillWheel(ctx: CanvasRenderingContext2D, cx: number, by: number, r: number): void {
  const cy = by - 64;
  ctx.strokeStyle = '#fbf6ea';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.9, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  const cols = ['#c8613f', '#2e8e89', '#e7b54a', '#6fb2c8'];
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI * 2) / 12;
    const ex = cx + Math.cos(a) * r * 0.9;
    const ey = cy + Math.sin(a) * r;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = cols[k % 4]!;
    ctx.fillRect(ex - 2.6, ey, 5.2, 4.4);
  }
}
