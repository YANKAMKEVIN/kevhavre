import { Road, Terrain, Zone } from '../core/constants';
import type { World } from '../core/world';
import { isoX, isoY, TH, TW } from './iso';
import { mix, PAL, shade } from './palette';

export const CHUNK = 16;

interface Chunk {
  cx: number;
  cy: number;
  canvas: HTMLCanvasElement | OffscreenCanvas;
  sig: number;
  scale: number;
}

const hash2 = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const BASE: Record<number, string> = {
  [Terrain.Deep]: PAL.deep,
  [Terrain.Water]: PAL.water,
  [Terrain.Sand]: PAL.sand,
  [Terrain.Grass]: PAL.grass,
  [Terrain.Forest]: PAL.grassDark,
  [Terrain.Hill]: PAL.hill,
};

const ZONE_COL: Record<number, string> = { [Zone.Res]: PAL.zoneRes, [Zone.Com]: PAL.zoneCom, [Zone.Ind]: PAL.zoneInd };

function makeCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Sol pré-rendu par blocs de 16×16 tuiles ; un bloc n'est repeint que s'il a changé. */
export class TerrainLayer {
  chunks: Chunk[] = [];
  private lastRev = -1;
  constructor(public scale: number) {}

  /** Largeur/hauteur d'un bloc en px non mis à l'échelle, et décalage du sommet haut. */
  static readonly W = CHUNK * TW;
  static readonly H = CHUNK * TH + 12;
  static readonly AX = (CHUNK * TW) / 2;

  sync(w: World, force = false): void {
    if (!force && w.rev === this.lastRev && this.chunks.length) return;
    this.lastRev = w.rev;
    const nx = Math.ceil(w.w / CHUNK);
    const ny = Math.ceil(w.h / CHUNK);
    if (this.chunks.length !== nx * ny) {
      this.chunks = [];
      for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) this.chunks.push({ cx, cy, canvas: makeCanvas(1, 1), sig: -1, scale: 0 });
    }
    for (const c of this.chunks) {
      const sig = this.signature(w, c.cx, c.cy);
      if (sig !== c.sig || c.scale !== this.scale || force) {
        this.paint(w, c);
        c.sig = sig;
        c.scale = this.scale;
      }
    }
  }

  private signature(w: World, cx: number, cy: number): number {
    let h = 2166136261;
    for (let y = cy * CHUNK - 1; y <= (cy + 1) * CHUNK; y++) {
      for (let x = cx * CHUNK - 1; x <= (cx + 1) * CHUNK; x++) {
        if (!w.inBounds(x, y)) continue;
        const i = w.idx(x, y);
        const v = w.s.terrain[i]! | (w.s.road[i]! << 3) | (w.s.zone[i]! << 5) | ((w.tileB[i] ? 1 : 0) << 7);
        h = Math.imul(h ^ v, 16777619);
      }
    }
    return h >>> 0;
  }

  private paint(w: World, c: Chunk): void {
    const q = this.scale;
    const W = Math.ceil(TerrainLayer.W * q);
    const H = Math.ceil(TerrainLayer.H * q);
    if (c.canvas.width !== W || c.canvas.height !== H) c.canvas = makeCanvas(W, H);
    const ctx = c.canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(q, 0, 0, q, 0, 0);
    const x0 = c.cx * CHUNK;
    const y0 = c.cy * CHUNK;
    const ox = TerrainLayer.AX - isoX(x0, y0);
    const oy = -isoY(x0, y0);
    // Ordre de peinture : de l'arrière vers l'avant.
    for (let s = 0; s < CHUNK * 2 - 1; s++) {
      for (let dx = 0; dx < CHUNK; dx++) {
        const dy = s - dx;
        if (dy < 0 || dy >= CHUNK) continue;
        const x = x0 + dx;
        const y = y0 + dy;
        if (!w.inBounds(x, y)) continue;
        paintTile(ctx, w, x, y, ox + isoX(x, y), oy + isoY(x, y));
      }
    }
  }
}

function diamond(ctx: CanvasRenderingContext2D, sx: number, sy: number, inset = 0): void {
  const hw = TW / 2 - inset * 2;
  const hh = TH / 2 - inset;
  ctx.beginPath();
  ctx.moveTo(sx, sy + inset);
  ctx.lineTo(sx + hw, sy + TH / 2);
  ctx.lineTo(sx, sy + TH - inset);
  ctx.lineTo(sx - hw, sy + TH / 2);
  ctx.closePath();
  void hh;
}

/** Peint une tuile : (sx, sy) est son sommet haut. */
function paintTile(ctx: CanvasRenderingContext2D, w: World, x: number, y: number, sx: number, sy: number): void {
  const i = w.idx(x, y);
  const ter = w.s.terrain[i]!;
  const r = hash2(x, y);
  const water = ter <= Terrain.Water;
  let col = BASE[ter]!;
  if (water) {
    // Dégradé de profondeur selon la distance au rivage.
    let near = false;
    for (let k = -1; k <= 1 && !near; k++) for (let l = -1; l <= 1; l++) if (w.isLand(x + k, y + l)) near = true;
    col = near ? mix(PAL.water, PAL.waterLight, 0.35) : ter === Terrain.Deep ? PAL.deep : PAL.water;
  }
  ctx.fillStyle = water ? col : shade(col, (r - 0.5) * 0.08);
  diamond(ctx, sx, sy);
  ctx.fill();
  // Joint léger pour éviter les fissures entre losanges.
  ctx.strokeStyle = water ? col : shade(col, (r - 0.5) * 0.08);
  ctx.lineWidth = 0.8;
  ctx.stroke();

  if (water) {
    paintShore(ctx, w, x, y, sx, sy);
    if (w.s.road[i] === Road.Bridge) paintBridge(ctx, w, x, y, sx, sy);
    return;
  }
  // Petite falaise de terre là où le terrain domine l'eau (côtés avant).
  if (w.isWater(x, y + 1)) side(ctx, sx - TW / 2, sy + TH / 2, sx, sy + TH, PAL.sandDark);
  if (w.isWater(x + 1, y)) side(ctx, sx, sy + TH, sx + TW / 2, sy + TH / 2, shade(PAL.sandDark, -0.15));

  const road = w.s.road[i];
  if (road === Road.Street) {
    paintRoad(ctx, w, x, y, sx, sy);
    return;
  }
  const z = w.s.zone[i]!;
  const hasB = w.tileB[i] !== 0;
  if (!hasB) paintDetail(ctx, ter, r, sx, sy, x, y);
  if (z && !hasB) {
    ctx.save();
    diamond(ctx, sx, sy, 3);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = ZONE_COL[z]!;
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.setLineDash([3, 2]);
    ctx.strokeStyle = shade(ZONE_COL[z]!, -0.2);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
    zoneMark(ctx, z, sx, sy + TH / 2, shade(ZONE_COL[z]!, -0.45));
    ctx.restore();
  }
}

/**
 * Signe d'une parcelle zonée, pour ne pas compter sur la seule couleur :
 * un toit pour l'habitat, une pastille pour le commerce, une croix pour l'industrie.
 */
function zoneMark(ctx: CanvasRenderingContext2D, z: number, cx: number, cy: number, col: string): void {
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (z === Zone.Res) {
    ctx.moveTo(cx - 5, cy + 1);
    ctx.lineTo(cx, cy - 4);
    ctx.lineTo(cx + 5, cy + 1);
    ctx.stroke();
  } else if (z === Zone.Com) {
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(cx - 4, cy - 3);
    ctx.lineTo(cx + 4, cy + 3);
    ctx.moveTo(cx + 4, cy - 3);
    ctx.lineTo(cx - 4, cy + 3);
    ctx.stroke();
  }
}

function side(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(bx, by + 5);
  ctx.lineTo(ax, ay + 5);
  ctx.closePath();
  ctx.fill();
}

function paintShore(ctx: CanvasRenderingContext2D, w: World, x: number, y: number, sx: number, sy: number): void {
  ctx.save();
  ctx.strokeStyle = PAL.foam;
  ctx.lineCap = 'round';
  const edges: [number, number, number, number, number, number][] = [
    [0, -1, sx, sy, sx + TW / 2, sy + TH / 2], // nord-est
    [1, 0, sx + TW / 2, sy + TH / 2, sx, sy + TH], // sud-est
    [0, 1, sx, sy + TH, sx - TW / 2, sy + TH / 2], // sud-ouest
    [-1, 0, sx - TW / 2, sy + TH / 2, sx, sy], // nord-ouest
  ];
  for (const [dx, dy, ax, ay, bx, by] of edges) {
    if (!w.isLand(x + dx, y + dy)) continue;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 2);
    ctx.lineTo(bx, by + 2);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const cx = sx;
    const cy = sy + TH / 2;
    ctx.beginPath();
    ctx.moveTo(ax + (cx - mx) * 0.3, ay + (cy - my) * 0.3 + 2);
    ctx.lineTo(bx + (cx - mx) * 0.3, by + (cy - my) * 0.3 + 2);
    ctx.stroke();
  }
  ctx.restore();
}

function paintDetail(ctx: CanvasRenderingContext2D, ter: number, r: number, sx: number, sy: number, x: number, y: number): void {
  const cx = sx;
  const cy = sy + TH / 2;
  if (ter === Terrain.Grass) {
    for (let k = 0; k < 5; k++) {
      const a = hash2(x * 7 + k, y * 13 - k);
      const b = hash2(x * 3 - k, y * 5 + k * 3);
      const px = cx + (a - 0.5) * TW * 0.6;
      const py = cy + (b - 0.5) * TH * 0.55;
      ctx.fillStyle = k === 0 && r > 0.8 ? (r > 0.9 ? '#f4e3a1' : '#e9a6a0') : shade(PAL.grass, a > 0.5 ? 0.12 : -0.12);
      ctx.fillRect(px, py, 1.6, 1.2);
    }
  } else if (ter === Terrain.Sand) {
    for (let k = 0; k < 4; k++) {
      const a = hash2(x * 11 + k, y * 7 - k);
      const b = hash2(x * 5 - k, y * 9 + k);
      ctx.fillStyle = shade(PAL.sand, -0.1);
      ctx.fillRect(cx + (a - 0.5) * TW * 0.55, cy + (b - 0.5) * TH * 0.5, 1.2, 1);
    }
  } else if (ter === Terrain.Hill) {
    ctx.fillStyle = PAL.hillDark;
    ctx.beginPath();
    ctx.ellipse(cx + (r - 0.5) * 14, cy + 2, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(PAL.hill, 0.18);
    ctx.beginPath();
    ctx.ellipse(cx + (r - 0.5) * 14 - 2, cy, 5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (ter === Terrain.Forest) {
    // Petits pins parasols et chênes verts.
    const n = 2 + Math.floor(r * 2);
    for (let k = 0; k < n; k++) {
      const a = hash2(x * 17 + k, y * 3 + k * 7);
      const b = hash2(x * 2 + k * 5, y * 19 - k);
      const px = cx + (a - 0.5) * TW * 0.5;
      const py = cy + (b - 0.5) * TH * 0.45;
      ctx.fillStyle = 'rgba(40,40,20,0.25)';
      ctx.beginPath();
      ctx.ellipse(px + 3, py + 1, 5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4f35';
      ctx.fillRect(px - 0.7, py - 5, 1.4, 5);
      ctx.fillStyle = PAL.forestDark;
      ctx.beginPath();
      ctx.ellipse(px, py - 7, 5.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PAL.forest;
      ctx.beginPath();
      ctx.ellipse(px - 1.2, py - 8.2, 3.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function roadDirs(w: World, x: number, y: number): [boolean, boolean, boolean, boolean] {
  return [w.hasRoad(x, y - 1), w.hasRoad(x + 1, y), w.hasRoad(x, y + 1), w.hasRoad(x - 1, y)];
}

function paintRoad(ctx: CanvasRenderingContext2D, w: World, x: number, y: number, sx: number, sy: number): void {
  ctx.fillStyle = PAL.roadEdge;
  diamond(ctx, sx, sy);
  ctx.fill();
  ctx.fillStyle = PAL.road;
  diamond(ctx, sx, sy, 2.5);
  ctx.fill();
  const cx = sx;
  const cy = sy + TH / 2;
  const [n, e, s, o] = roadDirs(w, x, y);
  const mids: [boolean, number, number][] = [
    [n, sx + TW / 4, sy + TH / 4],
    [e, sx + TW / 4, sy + (TH * 3) / 4],
    [s, sx - TW / 4, sy + (TH * 3) / 4],
    [o, sx - TW / 4, sy + TH / 4],
  ];
  const count = [n, e, s, o].filter(Boolean).length;
  ctx.save();
  ctx.strokeStyle = PAL.roadLine;
  ctx.lineWidth = 1;
  if (count <= 2) ctx.setLineDash([3, 3]);
  if (count <= 2) {
    for (const [on, mx, my] of mids) {
      if (!on) continue;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.stroke();
    }
  } else {
    // Carrefour : passages piétons.
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 0.9;
    for (const [on, mx, my] of mids) {
      if (!on) continue;
      const vx = (mx - cx) * 0.75;
      const vy = (my - cy) * 0.75;
      for (let k = -2; k <= 2; k++) {
        const px = cx + vx + -vy * 0.18 * k * 1.6;
        const py = cy + vy + vx * 0.18 * k * 0.4;
        ctx.beginPath();
        ctx.moveTo(px - vx * 0.18, py - vy * 0.18);
        ctx.lineTo(px + vx * 0.18, py + vy * 0.18);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function paintBridge(ctx: CanvasRenderingContext2D, w: World, x: number, y: number, sx: number, sy: number): void {
  const [n, e, s, o] = roadDirs(w, x, y);
  const alongX = e || o || !(n || s);
  // Piles, tablier et garde-corps.
  ctx.fillStyle = PAL.bridgeDark;
  ctx.fillRect(sx - 2, sy + TH / 2, 4, 8);
  ctx.fillStyle = PAL.bridge;
  diamond(ctx, sx, sy - 4, 4);
  ctx.fill();
  ctx.fillStyle = PAL.road;
  diamond(ctx, sx, sy - 4, 7);
  ctx.fill();
  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (alongX) {
    ctx.moveTo(sx - TW / 4 + 4, sy - 4 + TH / 4 - 3);
    ctx.lineTo(sx + TW / 4 + 4, sy - 4 + (TH * 3) / 4 - 3);
  } else {
    ctx.moveTo(sx + TW / 4 - 4, sy - 4 + TH / 4 - 3);
    ctx.lineTo(sx - TW / 4 - 4, sy - 4 + (TH * 3) / 4 - 3);
  }
  ctx.stroke();
}
