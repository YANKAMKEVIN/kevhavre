import type { PlaceableType } from '../data/buildings';
import type { IsoPainter } from './paint';
import { PAL, shade } from './palette';

type Draw = (p: IsoPainter, variant: number) => void;

const pave = (p: IsoPainter, n: number, c: string = shade(PAL.sand, 0.15)): void => p.ground(0.02, 0.02, n - 0.02, n - 0.02, c);

function fountain(p: IsoPainter, u: number, v: number, r: number): void {
  const [x, y] = p.P(u, v);
  const c = p.ctx;
  c.fillStyle = PAL.white;
  c.beginPath();
  c.ellipse(x, y, r * 16, r * 8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PAL.waterLight;
  c.beginPath();
  c.ellipse(x, y, r * 13, r * 6.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PAL.white;
  c.fillRect(x - 1.2, y - 9 * r, 2.4, 9 * r);
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath();
  c.arc(x, y - 9 * r, 2.6 * r, 0, Math.PI * 2);
  c.fill();
}

function columns(p: IsoPainter, u0: number, u1: number, v: number, h0: number, h1: number, n: number): void {
  for (let k = 0; k < n; k++) {
    const u = u0 + ((u1 - u0) * (k + 0.5)) / n;
    p.box(u - 0.035, v - 0.035, u + 0.035, v + 0.035, h0, h1, PAL.white);
  }
}

export const CIVIC: Record<PlaceableType, Draw> = {
  eolienne: (p) => {
    p.ground(0.1, 0.1, 0.9, 0.9, shade(PAL.grass, 0.05));
    p.shadow(0.44, 0.44, 0.56, 0.56, 50);
    p.box(0.44, 0.44, 0.56, 0.56, 0, 3, PAL.steel);
    // Mât effilé.
    p.poly([p.P(0.46, 0.54, 3), p.P(0.54, 0.54, 3), p.P(0.52, 0.52, 54), p.P(0.48, 0.52, 54)], PAL.white);
    p.poly([p.P(0.54, 0.54, 3), p.P(0.54, 0.46, 3), p.P(0.52, 0.48, 54), p.P(0.52, 0.52, 54)], shade(PAL.white, -0.18));
    p.box(0.44, 0.47, 0.56, 0.53, 52, 57, PAL.white);
  },
  pompe: (p) => {
    pave(p, 1, shade(PAL.grass, 0.05));
    p.shadow(0.22, 0.24, 0.74, 0.74, 16);
    p.box(0.22, 0.24, 0.74, 0.74, 0, 13, PAL.teal);
    p.winL(0.22, 0.74, 0.74, 3, 11, 2, 1, PAL.glass, 0.5);
    p.gableU(0.22, 0.24, 0.74, 0.74, 13, 6, PAL.slate);
    p.box(0.78, 0.4, 0.98, 0.52, 0, 4, PAL.steel);
    p.box(0.1, 0.8, 0.22, 0.92, 0, 7, PAL.steelDark);
  },
  parc: (p, v) => {
    p.ground(0.02, 0.02, 0.98, 0.98, PAL.grassLight);
    p.poly([p.P(0.45, 0.02), p.P(0.55, 0.02), p.P(0.55, 0.98), p.P(0.45, 0.98)], shade(PAL.sand, 0.1));
    p.tree(0.25, 0.25, 0.8);
    p.tree(0.75, 0.3, 0.7, '#6f9d4a');
    if (v % 2) fountain(p, 0.5, 0.62, 0.45);
    else p.cypress(0.3, 0.75, 0.9);
    p.tree(0.78, 0.8, 0.85, '#7aa552');
    p.glow(0.5, 0.5, 8, 10);
  },
  centrale: (p) => {
    pave(p, 2, shade(PAL.sandDark, -0.1));
    p.shadow(0.2, 0.9, 1.4, 1.9, 30);
    p.box(0.2, 0.9, 1.4, 1.9, 0, 26, PAL.brick);
    p.winL(0.2, 1.4, 1.9, 8, 24, 5, 1, PAL.glass, 0.7);
    p.gableU(0.2, 0.9, 1.4, 1.9, 26, 8, PAL.slate, 0.03);
    for (const [u, v] of [[0.55, 0.45], [1.45, 0.45]] as const) {
      p.box(u - 0.17, v - 0.17, u + 0.17, v + 0.17, 0, 70, PAL.brick);
      for (const h of [56, 63]) p.box(u - 0.18, v - 0.18, u + 0.18, v + 0.18, h, h + 2.5, PAL.white);
      p.box(u - 0.19, v - 0.19, u + 0.19, v + 0.19, 70, 72, PAL.ink);
    }
    p.box(1.55, 1.2, 1.9, 1.85, 0, 12, PAL.ink);
  },
  ecole: (p) => {
    pave(p, 2, shade(PAL.grass, 0.08));
    p.ground(1.1, 0.1, 1.9, 0.8, '#d98e5e');
    p.shadow(0.15, 0.85, 1.85, 1.75, 30);
    p.box(0.15, 0.85, 1.85, 1.75, 0, 24, PAL.ochre);
    p.winL(0.15, 1.85, 1.75, 2, 22, 7, 2, PAL.sky, 0.45);
    p.winR(0.85, 1.75, 1.85, 2, 22, 3, 2, PAL.sky, 0.3);
    p.gableU(0.15, 0.85, 1.85, 1.75, 24, 10, PAL.terracotta);
    p.box(0.85, 1.65, 1.15, 1.8, 0, 38, PAL.cream);
    const [x, y] = p.P(1.0, 1.8, 32);
    p.ctx.fillStyle = PAL.white;
    p.ctx.beginPath();
    p.ctx.arc(x - 1, y, 3.6, 0, Math.PI * 2);
    p.ctx.fill();
    p.ctx.strokeStyle = PAL.ink;
    p.ctx.lineWidth = 0.7;
    p.ctx.beginPath();
    p.ctx.moveTo(x - 1, y);
    p.ctx.lineTo(x - 1, y - 2.6);
    p.ctx.moveTo(x - 1, y);
    p.ctx.lineTo(x + 1, y);
    p.ctx.stroke();
    p.tree(0.3, 0.3, 0.9);
    p.tree(1.5, 0.45, 0.7);
  },
  police: (p) => {
    pave(p, 1);
    p.shadow(0.15, 0.2, 0.85, 0.85, 22);
    p.box(0.15, 0.2, 0.85, 0.85, 0, 20, '#3d5a80');
    p.winL(0.15, 0.85, 0.85, 3, 18, 3, 2, PAL.glass, 0.6);
    p.winR(0.2, 0.85, 0.85, 3, 18, 2, 2, PAL.glass, 0.5);
    p.box(0.12, 0.17, 0.88, 0.88, 20, 22, PAL.white);
    p.box(0.44, 0.48, 0.56, 0.6, 22, 27, PAL.sky);
    p.glow(0.5, 0.54, 27, 8, 'rgba(90,160,255,0.95)');
  },
  pompiers: (p) => {
    pave(p, 1);
    p.shadow(0.12, 0.18, 0.88, 0.85, 20);
    p.box(0.12, 0.18, 0.88, 0.85, 0, 18, PAL.cream);
    for (let k = 0; k < 2; k++) {
      const u0 = 0.18 + k * 0.34;
      p.poly([p.P(u0, 0.85, 1), p.P(u0 + 0.26, 0.85, 1), p.P(u0 + 0.26, 0.85, 11), p.P(u0, 0.85, 11)], '#c0392b');
    }
    p.gableU(0.12, 0.18, 0.88, 0.85, 18, 7, '#b03a2e');
    p.box(0.72, 0.2, 0.86, 0.34, 18, 32, PAL.cream);
    p.glow(0.5, 0.9, 6, 9, 'rgba(255,90,60,0.8)');
  },
  chateau: (p) => {
    pave(p, 1, shade(PAL.grass, 0.06));
    p.shadow(0.3, 0.3, 0.7, 0.7, 50);
    for (const [u, v] of [[0.32, 0.32], [0.68, 0.32], [0.32, 0.68], [0.68, 0.68]] as const) p.box(u - 0.03, v - 0.03, u + 0.03, v + 0.03, 0, 36, PAL.steelDark);
    p.box(0.2, 0.2, 0.8, 0.8, 36, 54, PAL.white);
    p.hip(0.18, 0.18, 0.82, 0.82, 54, 8, PAL.teal);
    p.poly([p.P(0.2, 0.8, 42), p.P(0.8, 0.8, 42), p.P(0.8, 0.8, 44), p.P(0.2, 0.8, 44)], PAL.sky);
  },
  hopital: (p) => {
    pave(p, 2, shade(PAL.slate, 0.6));
    p.shadow(0.15, 0.2, 1.85, 1.8, 46);
    p.box(0.15, 0.2, 1.85, 1.8, 0, 42, PAL.white);
    p.winL(0.15, 1.85, 1.8, 3, 40, 7, 4, PAL.glass, 0.55);
    p.winR(0.2, 1.8, 1.85, 3, 40, 6, 4, PAL.glass, 0.45);
    p.box(0.12, 0.17, 1.88, 1.83, 42, 45, PAL.sky);
    // Croix rouge sur le toit.
    p.ground(0.8, 0.6, 1.2, 1.4, '#d94a3a', 45.2);
    p.ground(0.6, 0.8, 1.4, 1.2, '#d94a3a', 45.2);
    p.glow(1, 1.8, 6, 12, 'rgba(255,255,255,0.8)');
  },
  place: (p) => {
    pave(p, 2, shade(PAL.sand, 0.2));
    const c = p.ctx;
    c.strokeStyle = shade(PAL.sand, -0.12);
    c.lineWidth = 0.5;
    for (let k = 1; k < 8; k++) {
      const a = p.P(k / 4, 0.05);
      const b = p.P(k / 4, 1.95);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
    fountain(p, 1, 1, 1);
    for (const [u, v] of [[0.3, 0.3], [1.7, 0.3], [0.3, 1.7], [1.7, 1.7], [1, 0.25], [0.25, 1]] as const) p.tree(u, v, 1, '#77a04f');
    p.glow(1, 1, 10, 20);
  },
  port: (p) => {
    pave(p, 2, shade(PAL.slate, 0.4));
    p.ground(0.05, 0.05, 1.95, 0.4, shade(PAL.slate, 0.2));
    const cols = [PAL.terracotta, PAL.teal, PAL.gold, PAL.sky, '#7fa65a'];
    let k = 0;
    for (let u = 0.3; u < 1.3; u += 0.35) for (let v = 1.0; v < 1.8; v += 0.4) p.box(u, v, u + 0.3, v + 0.17, 0, 8 + (k % 2) * 7, cols[k++ % cols.length]!);
    // Grue portuaire.
    p.box(1.45, 0.5, 1.52, 0.57, 0, 52, PAL.gold);
    p.box(1.65, 0.5, 1.72, 0.57, 0, 52, PAL.gold);
    p.poly([p.P(1.2, 0.5, 52), p.P(1.95, 0.5, 52), p.P(1.95, 0.5, 56), p.P(1.2, 0.5, 56)], PAL.terracotta);
    p.poly([p.P(1.58, 0.0, 54), p.P(1.62, 0.0, 54), p.P(1.62, 1.2, 54), p.P(1.58, 1.2, 54)], PAL.terracottaDark);
    p.box(1.4, 1.3, 1.9, 1.85, 0, 16, PAL.cream);
    p.gableV(1.4, 1.3, 1.9, 1.85, 16, 6, PAL.slate);
  },
  universite: (p) => {
    pave(p, 3, shade(PAL.grass, 0.1));
    p.ground(1.2, 0.1, 1.8, 2.9, shade(PAL.sand, 0.15));
    p.shadow(0.2, 1.4, 2.8, 2.6, 34);
    p.box(0.2, 1.4, 2.8, 2.6, 0, 30, PAL.cream);
    p.winL(0.2, 2.8, 2.6, 3, 28, 10, 2, PAL.sky, 0.5);
    p.box(0.15, 1.35, 2.85, 2.65, 30, 33, PAL.ochre);
    p.box(1.05, 1.5, 1.95, 2.4, 33, 46, PAL.cream);
    columns(p, 1.05, 1.95, 2.45, 33, 46, 5);
    p.dome(1.5, 1.95, 48, 18, '#7ea9b5');
    for (const [u, v] of [[0.4, 0.4], [2.6, 0.4], [0.4, 1.0], [2.6, 1.0]] as const) p.tree(u, v, 1.1);
  },
  solaire: (p) => {
    pave(p, 2, shade(PAL.grass, 0.05));
    for (let u = 0.12; u < 1.8; u += 0.6) {
      for (let v = 0.12; v < 1.8; v += 0.45) {
        p.poly([p.P(u, v, 3), p.P(u + 0.5, v, 3), p.P(u + 0.5, v + 0.35, 8), p.P(u, v + 0.35, 8)], '#2b4a6b');
        p.poly([p.P(u + 0.05, v + 0.03, 3.4), p.P(u + 0.45, v + 0.03, 3.4), p.P(u + 0.45, v + 0.15, 5.4), p.P(u + 0.05, v + 0.15, 5.4)], 'rgba(160,210,240,0.45)');
      }
    }
  },
  epuration: (p) => {
    pave(p, 2, shade(PAL.slate, 0.5));
    for (const [u, v] of [[0.55, 0.55], [1.45, 0.6], [0.6, 1.45]] as const) {
      const [x, y] = p.P(u, v, 4);
      p.box(u - 0.35, v - 0.35, u + 0.35, v + 0.35, 0, 4, PAL.white);
      p.ctx.fillStyle = '#4fae9f';
      p.ctx.beginPath();
      p.ctx.ellipse(x, y, 19, 9.5, 0, 0, Math.PI * 2);
      p.ctx.fill();
      p.ctx.strokeStyle = PAL.white;
      p.ctx.beginPath();
      p.ctx.moveTo(x - 17, y);
      p.ctx.lineTo(x + 17, y);
      p.ctx.stroke();
    }
    p.box(1.25, 1.25, 1.85, 1.85, 0, 16, PAL.cream);
    p.hip(1.25, 1.25, 1.85, 1.85, 16, 6, PAL.teal);
  },
  musee: (p) => {
    pave(p, 2, shade(PAL.sand, 0.18));
    p.shadow(0.2, 0.3, 1.8, 1.7, 34);
    p.box(0.15, 0.25, 1.85, 1.75, 0, 4, PAL.white);
    p.box(0.25, 0.35, 1.75, 1.6, 4, 26, PAL.cream);
    columns(p, 0.3, 1.7, 1.68, 4, 26, 7);
    p.box(0.2, 0.3, 1.8, 1.72, 26, 30, PAL.white);
    p.poly([p.P(0.2, 1.72, 30), p.P(1.8, 1.72, 30), p.P(1.0, 1.72, 38)], PAL.white);
    p.dome(1.0, 0.95, 32, 15, PAL.gold);
    p.glow(1, 1.75, 10, 18);
  },
  stade: (p) => {
    pave(p, 3, shade(PAL.slate, 0.55));
    const [x, y] = p.P(1.5, 1.5);
    const c = p.ctx;
    c.fillStyle = shade(PAL.white, -0.08);
    c.beginPath();
    c.ellipse(x, y - 10, 82, 40, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PAL.terracotta;
    c.beginPath();
    c.ellipse(x, y - 14, 76, 36, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5fa64a';
    c.beginPath();
    c.ellipse(x, y - 14, 58, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = PAL.white;
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(x, y - 14, 10, 5, 0, 0, Math.PI * 2);
    c.moveTo(x, y - 40);
    c.lineTo(x, y + 12);
    c.stroke();
    c.fillStyle = shade(PAL.white, -0.2);
    c.beginPath();
    c.ellipse(x, y - 4, 82, 40, 0, 0.15, Math.PI - 0.15);
    c.ellipse(x, y - 14, 76, 36, 0, Math.PI - 0.15, 0.15, true);
    c.fill();
    for (const a of [0.6, 2.5, 3.8, 5.6]) {
      const lx = x + Math.cos(a) * 80;
      const ly = y - 10 + Math.sin(a) * 39;
      c.fillStyle = PAL.steelDark;
      c.fillRect(lx - 1, ly - 30, 2, 30);
      if (p.lights) {
        const g = p.lights.createRadialGradient(lx, ly - 30, 0, lx, ly - 30, 14);
        g.addColorStop(0, 'rgba(255,255,230,1)');
        g.addColorStop(1, 'rgba(255,255,230,0)');
        p.lights.fillStyle = g;
        p.lights.fillRect(lx - 14, ly - 44, 28, 28);
      }
    }
  },
  maremotrice: (p) => {
    pave(p, 2, shade(PAL.slate, 0.35));
    p.shadow(0.2, 0.2, 1.8, 1.8, 26);
    p.box(0.2, 0.2, 1.8, 1.8, 0, 22, shade(PAL.white, -0.1));
    for (let k = 0; k < 4; k++) {
      const u0 = 0.3 + k * 0.38;
      p.poly([p.P(u0, 1.8, 2), p.P(u0 + 0.26, 1.8, 2), p.P(u0 + 0.26, 1.8, 12), p.P(u0, 1.8, 12)], PAL.deep);
    }
    p.box(0.6, 0.5, 1.4, 1.2, 22, 34, PAL.teal);
    p.winL(0.6, 1.4, 1.2, 24, 32, 4, 1, PAL.glass, 0.7);
  },
  opera: (p) => {
    pave(p, 3, shade(PAL.sand, 0.22));
    p.shadow(0.3, 0.4, 2.7, 2.6, 60);
    p.box(0.25, 0.35, 2.75, 2.65, 0, 6, PAL.white);
    p.box(0.35, 0.45, 2.65, 2.5, 6, 40, PAL.cream);
    columns(p, 0.5, 2.5, 2.56, 6, 32, 9);
    p.box(0.3, 0.4, 2.7, 2.6, 40, 44, PAL.gold);
    p.winR(0.5, 2.4, 2.65, 10, 36, 6, 2, PAL.navy, 0.8);
    p.box(0.8, 0.8, 2.2, 2.0, 44, 54, PAL.cream);
    p.dome(1.5, 1.4, 54, 30, PAL.gold);
    p.box(0.3, 2.3, 0.6, 2.6, 44, 56, PAL.cream);
    p.box(2.4, 2.3, 2.7, 2.6, 44, 56, PAL.cream);
    p.glow(1.5, 2.6, 14, 34);
  },
  roue: (p) => {
    pave(p, 2, shade(PAL.sand, 0.15));
    p.box(0.3, 1.5, 1.7, 1.85, 0, 8, PAL.terracotta);
    p.awningL(0.3, 1.7, 1.85, 9, PAL.gold);
    // Pieds en A (la roue elle-même est animée par le moteur de rendu).
    p.poly([p.P(0.7, 1.0, 0), p.P(0.76, 1.0, 0), p.P(1.02, 1.0, 64), p.P(0.98, 1.0, 64)], PAL.white);
    p.poly([p.P(1.3, 1.0, 0), p.P(1.24, 1.0, 0), p.P(1.02, 1.0, 64), p.P(0.98, 1.0, 64)], shade(PAL.white, -0.15));
  },
  phare: (p) => {
    pave(p, 2, shade(PAL.sand, 0.05));
    p.box(0.3, 0.3, 1.7, 1.7, 0, 10, shade(PAL.slate, 0.3));
    p.box(0.25, 1.1, 0.9, 1.65, 10, 24, PAL.cream);
    p.gableU(0.25, 1.1, 0.9, 1.65, 24, 7, PAL.terracotta);
    // Tour tronconique à bandes.
    const bands = 8;
    for (let k = 0; k < bands; k++) {
      const h0 = 10 + k * 13;
      const r0 = 0.32 - k * 0.022;
      const r1 = 0.32 - (k + 1) * 0.022;
      const col = k % 2 ? '#c94a3a' : PAL.white;
      p.poly([p.P(1.15 - r0, 0.85 + r0, h0), p.P(1.15 + r0, 0.85 + r0, h0), p.P(1.15 + r1, 0.85 + r1, h0 + 13), p.P(1.15 - r1, 0.85 + r1, h0 + 13)], col);
      p.poly([p.P(1.15 + r0, 0.85 + r0, h0), p.P(1.15 + r0, 0.85 - r0, h0), p.P(1.15 + r1, 0.85 - r1, h0 + 13), p.P(1.15 + r1, 0.85 + r1, h0 + 13)], shade(col, -0.2));
    }
    p.box(0.98, 0.68, 1.32, 1.02, 114, 117, PAL.ink);
    p.box(1.03, 0.73, 1.27, 0.97, 117, 128, PAL.glass);
    p.hip(1.0, 0.7, 1.3, 1.0, 128, 9, PAL.navy);
    p.glow(1.15, 0.85, 122, 22, 'rgba(255,240,170,1)');
  },
};

/** Hauteur maximale d'un sprite (pour dimensionner son canevas). */
export const SPRITE_HEADROOM: Partial<Record<PlaceableType, number>> = {
  phare: 150,
  centrale: 80,
  opera: 100,
  universite: 80,
  eolienne: 70,
  roue: 70,
  port: 64,
  hopital: 60,
};
