import type { World } from '../core/world';
import type { Camera } from './iso';
import { TH, TW } from './iso';
import { PAL } from './palette';

interface Car {
  x: number;
  y: number;
  tx: number;
  ty: number;
  px: number;
  py: number;
  t: number;
  speed: number;
  color: string;
}

interface Puff {
  x: number;
  y: number;
  h: number;
  life: number;
  max: number;
  r: number;
  dark: boolean;
}

const CAR_COLORS = [PAL.terracotta, PAL.sky, PAL.white, PAL.gold, PAL.teal, '#d9d0bf', PAL.navy];

/** Animations légères : voitures, fumées, flammes. Purement visuelles (hors simulation). */
export class Effects {
  cars: Car[] = [];
  puffs: Puff[] = [];
  private roadTiles: number[] = [];
  private roadRev = -1;
  private seed = 12345;

  private rnd(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  update(w: World, dt: number, budget: number): void {
    if (this.roadRev !== w.rev) {
      this.roadRev = w.rev;
      this.roadTiles = [];
      for (let i = 0; i < w.s.road.length; i++) if (w.s.road[i]) this.roadTiles.push(i);
      this.cars = this.cars.filter((c) => w.hasRoad(c.tx, c.ty) && w.hasRoad(Math.round(c.x), Math.round(c.y)));
    }
    const target = Math.floor(Math.min(budget, w.stats.pop / 60 + Math.min(6, this.roadTiles.length / 8)));
    while (this.cars.length < target && this.roadTiles.length > 3) {
      const i = this.roadTiles[Math.floor(this.rnd() * this.roadTiles.length)]!;
      const x = i % w.w;
      const y = (i - x) / w.w;
      this.cars.push({ x, y, px: x, py: y, tx: x, ty: y, t: 1, speed: 1.2 + this.rnd() * 0.8, color: CAR_COLORS[Math.floor(this.rnd() * CAR_COLORS.length)]! });
    }
    if (this.cars.length > target) this.cars.length = target;
    for (const c of this.cars) {
      c.t += dt * c.speed;
      if (c.t >= 1) {
        c.px = c.tx;
        c.py = c.ty;
        const opts: [number, number][] = [];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = c.tx + dx;
          const ny = c.ty + dy;
          if (w.hasRoad(nx, ny) && !(nx === c.x && ny === c.y)) opts.push([nx, ny]);
        }
        c.x = c.tx;
        c.y = c.ty;
        const next = opts.length ? opts[Math.floor(this.rnd() * opts.length)]! : [c.x, c.y];
        c.tx = next[0];
        c.ty = next[1];
        c.t = 0;
      }
    }
    // Fumées et flammes.
    for (const b of w.s.buildings) {
      if (b.fire > 0 && this.rnd() < dt * 12) this.puffs.push({ x: b.x + 0.5 + (this.rnd() - 0.5) * 0.4, y: b.y + 0.5, h: 10, life: 0, max: 2.2, r: 4, dark: true });
      if (!b.powered || b.abandoned) continue;
      if (b.type === 'centrale' && this.rnd() < dt * 5) {
        const u = this.rnd() < 0.5 ? 0.55 : 1.45;
        this.puffs.push({ x: b.x + u - 0.17, y: b.y + 0.45 + 0.17, h: 72, life: 0, max: 4, r: 5, dark: false });
      } else if (b.type === 'ind' && b.level >= 2 && this.rnd() < dt * 2) {
        const [u, v, h] = b.level === 2 ? [0.84, 0.26, 46] : [0.83, 0.15, 56];
        this.puffs.push({ x: b.x + u - 0.05, y: b.y + v + 0.05, h, life: 0, max: 3, r: 3, dark: false });
      }
    }
    for (const p of this.puffs) {
      p.life += dt;
      p.h += dt * 14;
      p.x += dt * 0.25;
      p.y -= dt * 0.1;
      p.r += dt * 3;
    }
    this.puffs = this.puffs.filter((p) => p.life < p.max).slice(-400);
  }

  drawCars(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const z = cam.zoom;
    for (const c of this.cars) {
      const t = Math.min(1, c.t);
      const fx = c.x + (c.tx - c.x) * t;
      const fy = c.y + (c.ty - c.y) * t;
      // Conduite à droite : léger décalage perpendiculaire.
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const ox = -dy * 0.16;
      const oy = dx * 0.16;
      const s = cam.toScreen(fx + 0.5 + ox, fy + 0.5 + oy);
      if (s.x < -20 || s.y < -20 || s.x > cam.vw + 20 || s.y > cam.vh + 20) continue;
      const horiz = dx !== 0;
      const lw = (horiz ? 7 : 7) * z;
      ctx.fillStyle = 'rgba(30,30,30,0.3)';
      ctx.fillRect(s.x - lw / 2 + z, s.y - 1 * z, lw, 3 * z);
      ctx.fillStyle = c.color;
      ctx.fillRect(s.x - lw / 2, s.y - 4 * z, lw, 4 * z);
      ctx.fillStyle = 'rgba(190,225,235,0.9)';
      ctx.fillRect(s.x - lw / 4, s.y - 6 * z, lw / 2, 2.4 * z);
    }
  }

  drawPuffs(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const z = cam.zoom;
    for (const p of this.puffs) {
      const s = cam.toScreen(p.x, p.y);
      const a = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = p.dark ? `rgba(60,50,45,${0.55 * a})` : `rgba(245,240,232,${0.55 * a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y - p.h * z, p.r * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Flammes sur les bâtiments en feu. */
  drawFires(ctx: CanvasRenderingContext2D, w: World, cam: Camera, time: number): void {
    const z = cam.zoom;
    for (const b of w.s.buildings) {
      if (b.fire <= 0) continue;
      const s = cam.toScreen(b.x + 0.5, b.y + 0.5);
      for (let k = 0; k < 3; k++) {
        const fl = Math.sin(time * 12 + k * 2.1) * 3;
        const x = s.x + (k - 1) * 7 * z;
        const y = s.y - 6 * z;
        ctx.fillStyle = k === 1 ? '#ffd35a' : '#ff7a2f';
        ctx.beginPath();
        ctx.moveTo(x - 5 * z, y);
        ctx.quadraticCurveTo(x, y - (22 + fl) * z, x + 5 * z, y);
        ctx.fill();
      }
    }
    void TH;
    void TW;
  }
}
