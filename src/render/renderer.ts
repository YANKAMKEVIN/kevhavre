import { BUILDINGS, isZoneType, sizeOf, type CoverKey, type PlaceableType } from '../data/buildings';
import type { Building } from '../core/state';
import type { World } from '../core/world';
import { Effects } from './effects';
import { Camera, isoX, isoY, TH, TW } from './iso';
import { PAL } from './palette';
import { SpriteCache } from './sprites';
import { TerrainLayer } from './terrain';

export type Overlay = 'none' | 'land' | 'pollution' | 'crime' | 'power' | 'water' | CoverKey;

export type Preview =
  | { kind: 'building'; type: PlaceableType; x: number; y: number; ok: boolean }
  | { kind: 'path'; tiles: [number, number][]; ok: boolean }
  | { kind: 'rect'; x0: number; y0: number; x1: number; y1: number; color: string; ok: boolean };

export type Quality = 'basse' | 'moyenne' | 'haute';

/** Le moteur de rendu isométrique (Canvas 2D). */
export class Renderer {
  readonly cam = new Camera();
  readonly ctx: CanvasRenderingContext2D;
  private terrain: TerrainLayer;
  private sprites: SpriteCache;
  readonly fx = new Effects();
  private sorted: Building[] = [];
  private sortedRev = -1;
  overlay: Overlay = 'none';
  preview: Preview | null = null;
  hover: { x: number; y: number } | null = null;
  selected: Building | null = null;
  /** 0 = plein jour, 1 = nuit noire. */
  night = 0;
  dayCycle = true;
  private dpr = 1;
  quality: Quality = 'haute';
  private glints: number[] = [];
  private glintRev = -1;
  frameMs = 16;

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D indisponible');
    this.ctx = ctx;
    this.quality = quality;
    this.terrain = new TerrainLayer(this.chunkScale());
    this.sprites = new SpriteCache(this.spriteScale());
    this.resize();
  }

  private chunkScale(): number {
    return this.quality === 'haute' ? 1.5 : this.quality === 'moyenne' ? 1.15 : 0.85;
  }
  private spriteScale(): number {
    const d = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    return this.quality === 'haute' ? Math.min(2.2, Math.max(1.5, d)) : this.quality === 'moyenne' ? 1.3 : 1;
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.terrain.scale = this.chunkScale();
    this.sprites.setScale(this.spriteScale());
    this.resize();
  }

  resize(): void {
    const d = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    this.dpr = Math.min(d, this.quality === 'haute' ? 2 : this.quality === 'moyenne' ? 1.5 : 1);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.cam.vw = w;
    this.cam.vh = h;
  }

  centerOn(x: number, y: number): void {
    this.cam.x = x;
    this.cam.y = y;
  }

  private visible(tx: number, ty: number, margin: number): boolean {
    const s = this.cam.toScreen(tx, ty);
    return s.x > -margin && s.y > -margin * 1.8 && s.x < this.cam.vw + margin && s.y < this.cam.vh + margin;
  }

  draw(w: World, dt: number, time: number): void {
    const t0 = performance.now();
    const ctx = this.ctx;
    const cam = this.cam;
    const z = cam.zoom;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Fond : la mer.
    const g = ctx.createLinearGradient(0, 0, 0, cam.vh);
    g.addColorStop(0, '#2a8ea6');
    g.addColorStop(1, '#1b6f8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.vw, cam.vh);

    this.terrain.sync(w);
    ctx.imageSmoothingEnabled = true;
    const cw = TerrainLayer.W * z;
    const ch = TerrainLayer.H * z;
    for (const c of this.terrain.chunks) {
      const top = cam.toScreen(c.cx * 16, c.cy * 16);
      const x = top.x - TerrainLayer.AX * z;
      if (x > cam.vw || top.y > cam.vh || x + cw < 0 || top.y + ch < 0) continue;
      ctx.drawImage(c.canvas, x, top.y, cw, ch);
    }
    this.drawGlints(w, time);
    if (this.overlay !== 'none') this.drawOverlay(w);
    this.fx.update(w, Math.min(dt, 0.1), this.quality === 'basse' ? 25 : 70);
    this.fx.drawCars(ctx, cam);
    this.drawBuildings(w, time);
    this.fx.drawFires(ctx, w, cam, time);
    this.fx.drawPuffs(ctx, cam);
    this.drawClouds(time);
    if (this.night > 0.02) this.drawNight(w, time);
    this.drawPreview(w);
    this.frameMs = this.frameMs * 0.9 + (performance.now() - t0) * 0.1;
  }

  private drawGlints(w: World, time: number): void {
    if (this.quality === 'basse') return;
    if (this.glintRev !== w.rev) {
      this.glintRev = w.rev;
      this.glints = [];
      for (let i = 0; i < w.s.terrain.length; i++) if (w.s.terrain[i]! <= 1 && !w.s.road[i] && (i * 2654435761) % 5 < 2) this.glints.push(i);
    }
    const ctx = this.ctx;
    const z = this.cam.zoom;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const i of this.glints) {
      const x = i % w.w;
      const y = (i - x) / w.w;
      const ph = Math.sin(time * 1.6 + i * 1.7);
      if (ph < 0.55) continue;
      const s = this.cam.toScreen(x + 0.5 + Math.sin(i) * 0.25, y + 0.5);
      if (s.x < 0 || s.y < 0 || s.x > this.cam.vw || s.y > this.cam.vh) continue;
      ctx.globalAlpha = (ph - 0.55) * 2;
      ctx.fillRect(s.x - 4 * z, s.y, 8 * z, 1.2 * z);
    }
    ctx.globalAlpha = 1;
  }

  private sortBuildings(w: World): void {
    if (this.sortedRev === w.rev) return;
    this.sortedRev = w.rev;
    this.sorted = [...w.s.buildings].sort((a, b) => {
      const sa = sizeOf(a.type) - 1;
      const sb = sizeOf(b.type) - 1;
      return a.x + a.y + 2 * sa - (b.x + b.y + 2 * sb) || a.x - b.x;
    });
  }

  private drawBuildings(w: World, time: number): void {
    this.sortBuildings(w);
    const ctx = this.ctx;
    const z = this.cam.zoom;
    for (const b of this.sorted) {
      const n = sizeOf(b.type);
      if (!this.visible(b.x + n / 2, b.y + n / 2, 220 * z)) continue;
      const sp = this.sprites.get(b.type, b.level, isZoneType(b.type) ? b.variant : b.type === 'parc' ? b.variant % 2 : 0);
      const top = this.cam.toScreen(b.x, b.y);
      const x = top.x - sp.ax * z;
      const y = top.y - sp.ay * z;
      if (b.abandoned) ctx.filter = 'grayscale(0.85) brightness(0.8)';
      else if (!b.powered && !isZoneType(b.type) && BUILDINGS[b.type].power <= 0) ctx.globalAlpha = 0.85;
      ctx.drawImage(sp.img, x, y, sp.w * z, sp.h * z);
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
      if (b.type === 'eolienne') this.drawBlades(b, time, b.powered ? 1 : 0.2);
      else if (b.type === 'roue') this.drawWheel(b, time);
      if (b === this.selected) this.footprint(b.x, b.y, n, 'rgba(255,255,255,0.9)', false);
      if (!b.powered && !b.abandoned && b.fire === 0 && (isZoneType(b.type) || BUILDINGS[b.type].power <= 0)) this.badge(b, '⚡', '#e7b54a', time);
      else if (b.powered && !b.watered && isZoneType(b.type) && b.level >= 2) this.badge(b, '💧', '#5cc3c6', time);
    }
  }

  private badge(b: Building, icon: string, color: string, time: number): void {
    if (Math.sin(time * 3 + b.id) < -0.2) return;
    const ctx = this.ctx;
    const z = this.cam.zoom;
    const s = this.cam.toScreen(b.x + 0.5, b.y + 0.5);
    const y = s.y - (b.level === 3 ? 80 : b.level === 2 ? 46 : 26) * z;
    ctx.fillStyle = 'rgba(38,54,77,0.85)';
    ctx.beginPath();
    ctx.arc(s.x, y, 7 * Math.max(0.8, z), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `${Math.round(9 * Math.max(0.8, z))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(icon === '⚡' ? '⚡' : '●', s.x, y + 0.5);
  }

  private drawBlades(b: Building, time: number, speed: number): void {
    const ctx = this.ctx;
    const z = this.cam.zoom;
    const s = this.cam.toScreen(b.x + 0.5, b.y + 0.5);
    const hx = s.x;
    const hy = s.y - 55 * z;
    const a0 = time * 2.4 * speed + b.id;
    ctx.fillStyle = '#fbf6ea';
    for (let k = 0; k < 3; k++) {
      const a = a0 + (k * Math.PI * 2) / 3;
      const ex = hx + Math.cos(a) * 20 * z * 0.75;
      const ey = hy + Math.sin(a) * 20 * z;
      const px = -Math.sin(a) * 1.8 * z;
      const py = Math.cos(a) * 1.8 * z;
      ctx.beginPath();
      ctx.moveTo(hx + px, hy + py);
      ctx.lineTo(ex, ey);
      ctx.lineTo(hx - px, hy - py);
      ctx.fill();
    }
    ctx.fillStyle = PAL.steel;
    ctx.beginPath();
    ctx.arc(hx, hy, 2 * z, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawWheel(b: Building, time: number): void {
    const ctx = this.ctx;
    const z = this.cam.zoom;
    const s = this.cam.toScreen(b.x + 1, b.y + 1);
    const cx = s.x;
    const cy = s.y - 64 * z;
    const R = 34 * z;
    ctx.strokeStyle = PAL.white;
    ctx.lineWidth = 1.6 * z;
    ctx.beginPath();
    ctx.ellipse(cx, cy, R * 0.9, R, 0, 0, Math.PI * 2);
    ctx.stroke();
    const n = 12;
    const a0 = time * 0.25;
    ctx.lineWidth = 0.7 * z;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k * Math.PI * 2) / n;
      const ex = cx + Math.cos(a) * R * 0.9;
      const ey = cy + Math.sin(a) * R;
      ctx.strokeStyle = 'rgba(251,246,234,0.7)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = [PAL.terracotta, PAL.teal, PAL.gold, PAL.sky][k % 4]!;
      ctx.fillRect(ex - 2.6 * z, ey, 5.2 * z, 4.4 * z);
      if (this.night > 0.2) {
        ctx.fillStyle = `rgba(255,220,140,${this.night})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.4 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawClouds(time: number): void {
    if (this.quality === 'basse') return;
    const ctx = this.ctx;
    const z = this.cam.zoom;
    ctx.fillStyle = 'rgba(40,50,60,0.07)';
    for (let k = 0; k < 4; k++) {
      const tx = ((time * 0.35 + k * 23) % 90) - 13;
      const ty = (k * 17.3) % 64;
      const s = this.cam.toScreen(tx, ty);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 170 * z, 60 * z, 0, 0, Math.PI * 2);
      ctx.ellipse(s.x + 90 * z, s.y + 20 * z, 120 * z, 46 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawNight(w: World, time: number): void {
    const ctx = this.ctx;
    const cam = this.cam;
    const z = cam.zoom;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(${Math.round(255 - 170 * this.night)},${Math.round(255 - 150 * this.night)},${Math.round(255 - 80 * this.night)},1)`;
    ctx.fillRect(0, 0, cam.vw, cam.vh);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, this.night * 1.3);
    for (const b of this.sorted) {
      if (!b.powered || b.abandoned) continue;
      const n = sizeOf(b.type);
      if (!this.visible(b.x + n / 2, b.y + n / 2, 220 * z)) continue;
      const sp = this.sprites.get(b.type, b.level, isZoneType(b.type) ? b.variant : b.type === 'parc' ? b.variant % 2 : 0);
      const top = cam.toScreen(b.x, b.y);
      ctx.drawImage(sp.lights, top.x - sp.ax * z, top.y - sp.ay * z, sp.w * z, sp.h * z);
    }
    // Réverbères le long des routes.
    ctx.fillStyle = 'rgba(255,200,110,0.22)';
    for (let i = 0; i < w.s.road.length; i += 2) {
      if (!w.s.road[i]) continue;
      const x = i % w.w;
      const y = (i - x) / w.w;
      if ((x + y) % 2) continue;
      const s = cam.toScreen(x + 0.5, y + 0.5);
      if (s.x < -20 || s.y < -20 || s.x > cam.vw + 20 || s.y > cam.vh + 20) continue;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 14 * z, 7 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Faisceau du Grand Phare.
    for (const b of w.s.buildings) {
      if (b.type !== 'phare' || !b.powered) continue;
      const s = cam.toScreen(b.x + 1.15, b.y + 0.85);
      const y = s.y - 122 * z;
      const a = time * 0.8;
      const len = 900 * z;
      const gr = ctx.createRadialGradient(s.x, y, 0, s.x, y, len);
      gr.addColorStop(0, 'rgba(255,245,190,0.55)');
      gr.addColorStop(1, 'rgba(255,245,190,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(s.x, y);
      ctx.lineTo(s.x + Math.cos(a - 0.08) * len, y + Math.sin(a - 0.08) * len * 0.5);
      ctx.lineTo(s.x + Math.cos(a + 0.08) * len, y + Math.sin(a + 0.08) * len * 0.5);
      ctx.fill();
    }
    ctx.restore();
  }

  private footprint(x: number, y: number, n: number, color: string, fill: boolean): void {
    const ctx = this.ctx;
    const a = this.cam.toScreen(x, y);
    const b = this.cam.toScreen(x + n, y);
    const c = this.cam.toScreen(x + n, y + n);
    const d = this.cam.toScreen(x, y + n);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private radius(cx: number, cy: number, r: number, color: string): void {
    const ctx = this.ctx;
    const s = this.cam.toScreen(cx, cy);
    const z = this.cam.zoom;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    // Un cercle de rayon r en tuiles devient une ellipse en isométrique.
    ctx.ellipse(s.x, s.y, r * (TW / 2) * Math.SQRT2 * z, r * (TH / 2) * Math.SQRT2 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  private drawPreview(w: World): void {
    const ctx = this.ctx;
    if (this.hover && !this.preview) this.footprint(this.hover.x, this.hover.y, 1, 'rgba(255,255,255,0.7)', false);
    const p = this.preview;
    if (!p) {
      if (this.selected && !isZoneType(this.selected.type)) {
        const def = BUILDINGS[this.selected.type];
        if (def.radius) this.radius(this.selected.x + def.size / 2, this.selected.y + def.size / 2, def.radius, '#ffffff');
      }
      return;
    }
    const okCol = 'rgba(120,220,140,0.45)';
    const badCol = 'rgba(235,90,80,0.5)';
    if (p.kind === 'path') {
      for (const [x, y] of p.tiles) this.footprint(x, y, 1, p.ok ? (w.isWater(x, y) ? 'rgba(201,176,137,0.7)' : 'rgba(93,96,104,0.75)') : badCol, true);
    } else if (p.kind === 'rect') {
      const x0 = Math.min(p.x0, p.x1);
      const y0 = Math.min(p.y0, p.y1);
      const n = Math.abs(p.x1 - p.x0) + 1;
      const m = Math.abs(p.y1 - p.y0) + 1;
      ctx.save();
      ctx.globalAlpha = 0.45;
      for (let y = y0; y < y0 + m; y++) for (let x = x0; x < x0 + n; x++) this.footprint(x, y, 1, p.ok ? p.color : badCol, true);
      ctx.restore();
    } else {
      const def = BUILDINGS[p.type];
      if (def.radius) this.radius(p.x + def.size / 2, p.y + def.size / 2, def.radius, p.ok ? '#ffffff' : '#ff8070');
      this.footprint(p.x, p.y, def.size, p.ok ? okCol : badCol, true);
      const sp = this.sprites.get(p.type, 1, 0, true);
      const top = this.cam.toScreen(p.x, p.y);
      const z = this.cam.zoom;
      ctx.globalAlpha = 0.72;
      ctx.drawImage(sp.img, top.x - sp.ax * z, top.y - sp.ay * z, sp.w * z, sp.h * z);
      ctx.globalAlpha = 1;
    }
  }

  private drawOverlay(w: World): void {
    const ctx = this.ctx;
    const o = this.overlay;
    ctx.save();
    for (let y = 0; y < w.h; y++) {
      for (let x = 0; x < w.w; x++) {
        if (!w.isLand(x, y)) continue;
        if (!this.visible(x + 0.5, y + 0.5, 40)) continue;
        const i = w.idx(x, y);
        let v = 0;
        let col = '#ffffff';
        if (o === 'land') {
          v = w.land[i]!;
          col = v > 0.56 ? '#3fb37a' : v > 0.36 ? '#c9d65a' : '#e07a4f';
          v = 0.25 + v * 0.5;
        } else if (o === 'pollution') {
          v = w.pollution[i]! * 1.6;
          col = '#7a4a2a';
        } else if (o === 'crime') {
          v = w.crime[i]! * 2.5;
          col = '#7b2d6b';
        } else if (o === 'power' || o === 'water') {
          const b = w.buildingAt(x, y);
          if (!b) {
            if (!w.comp[i]) continue;
            v = 0.25;
            col = o === 'power' ? '#e7b54a' : '#5cc3c6';
          } else {
            const ok = o === 'power' ? b.powered : b.watered;
            v = 0.6;
            col = ok ? (o === 'power' ? '#f2c04a' : '#3fb0d0') : '#d9493b';
          }
        } else {
          v = o === 'none' ? 0 : w.cover[o][i]! * 0.6;
          col = '#3f8fd9';
        }
        if (v <= 0.01) continue;
        ctx.globalAlpha = Math.min(0.75, v);
        this.footprint(x, y, 1, col, true);
      }
    }
    ctx.restore();
  }

  /** Position écran du centre d'une tuile (utile aux tests et au tutoriel). */
  tileCenter(x: number, y: number): { x: number; y: number } {
    return this.cam.toScreen(x + 0.5, y + 0.5);
  }

  worldBounds(w: World): { x0: number; y0: number; x1: number; y1: number } {
    return { x0: isoX(0, w.h), y0: isoY(0, 0), x1: isoX(w.w, 0), y1: isoY(w.w, w.h) };
  }
}
