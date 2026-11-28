import type { IsoPainter } from './paint';
import { FACADES, PAL, SHUTTERS, shade } from './palette';

/* Bâtiments de zone : chaque niveau a sa silhouette, chaque variante sa palette. */

export function drawRes(p: IsoPainter, level: number, variant: number): void {
  const fac = FACADES[variant % 4]!;
  const shut = SHUTTERS[(variant + 1) % 4]!;
  if (level === 1) {
    // Maisonnette à tuiles avec jardinet.
    p.ground(0.04, 0.04, 0.96, 0.96, shade(PAL.grass, 0.06));
    p.shadow(0.22, 0.25, 0.8, 0.78, 16);
    p.box(0.22, 0.25, 0.8, 0.78, 0, 13, fac);
    p.winL(0.22, 0.8, 0.78, 1, 12, 2, 1, shut, 0.5);
    p.winR(0.25, 0.78, 0.8, 1, 12, 2, 1, shut, 0.4);
    if (variant % 2) p.gableU(0.22, 0.25, 0.8, 0.78, 13, 9, PAL.terracotta);
    else p.gableV(0.22, 0.25, 0.8, 0.78, 13, 9, PAL.terracotta);
    p.box(0.62, 0.32, 0.7, 0.4, 16, 24, PAL.cream);
    p.tree(0.12, 0.86, 0.75, variant % 3 ? PAL.forest : '#7a9b4a');
    if (variant === 2) p.cypress(0.9, 0.18, 0.8);
    return;
  }
  if (level === 2) {
    // Immeuble de trois étages, toit en pavillon ou terrasse.
    p.ground(0.04, 0.04, 0.96, 0.96, shade(PAL.sand, 0.1));
    p.shadow(0.12, 0.14, 0.88, 0.86, 38);
    p.box(0.12, 0.14, 0.88, 0.86, 0, 6, shade(fac, -0.12));
    p.box(0.12, 0.14, 0.88, 0.86, 6, 34, fac);
    p.winL(0.12, 0.88, 0.86, 7, 33, 3, 3, shut, 0.45);
    p.winR(0.14, 0.86, 0.88, 7, 33, 3, 3, shut, 0.35);
    // Balcons.
    for (const h of [15, 24]) p.poly([p.P(0.2, 0.86, h), p.P(0.8, 0.86, h), p.P(0.8, 0.96, h), p.P(0.2, 0.96, h)], shade(PAL.white, -0.05));
    if (variant % 2) p.hip(0.1, 0.12, 0.9, 0.88, 34, 9, PAL.terracotta);
    else {
      p.box(0.1, 0.12, 0.9, 0.88, 34, 36, PAL.white);
      p.box(0.5, 0.2, 0.8, 0.5, 36, 42, PAL.cream);
      p.tree(0.3, 0.4, 0.45);
    }
    return;
  }
  // Tour art déco à redents.
  const top = 62 + variant * 6;
  p.ground(0.02, 0.02, 0.98, 0.98, shade(PAL.sand, 0.15));
  p.shadow(0.1, 0.1, 0.9, 0.9, top);
  p.box(0.1, 0.1, 0.9, 0.9, 0, 8, shade(fac, -0.2));
  p.box(0.12, 0.12, 0.88, 0.88, 8, top - 14, fac);
  p.winL(0.12, 0.88, 0.88, 9, top - 15, 4, Math.round((top - 24) / 9), PAL.navy, 0.5, 0.55);
  p.winR(0.12, 0.88, 0.88, 9, top - 15, 4, Math.round((top - 24) / 9), PAL.navy, 0.4, 0.55);
  p.box(0.22, 0.22, 0.78, 0.78, top - 14, top - 2, shade(fac, 0.08));
  p.winL(0.22, 0.78, 0.78, top - 13, top - 3, 3, 1, PAL.navy, 0.6);
  p.box(0.34, 0.34, 0.66, 0.66, top - 2, top + 6, PAL.white);
  // Liserés dorés horizontaux (signature art déco).
  for (const h of [8, top - 14, top - 2]) p.poly([p.P(0.1, 0.9, h), p.P(0.9, 0.9, h), p.P(0.9, 0.9, h + 1.2), p.P(0.1, 0.9, h + 1.2)], PAL.gold);
  if (variant % 2) p.box(0.46, 0.46, 0.54, 0.54, top + 6, top + 16, PAL.gold);
  p.glow(0.5, 0.5, top + 8, 6, 'rgba(255,90,80,0.8)');
}

export function drawCom(p: IsoPainter, level: number, variant: number): void {
  const awn = [PAL.terracotta, PAL.teal, PAL.sky, PAL.gold][variant % 4]!;
  if (level === 1) {
    p.ground(0.04, 0.04, 0.96, 0.96, shade(PAL.sand, 0.05));
    p.shadow(0.18, 0.2, 0.82, 0.8, 16);
    p.box(0.18, 0.2, 0.82, 0.8, 0, 15, FACADES[(variant + 2) % 4]!);
    p.winL(0.18, 0.82, 0.8, 1, 9, 2, 1, PAL.glass, 0.8, 0.9);
    p.winR(0.2, 0.8, 0.82, 1, 9, 2, 1, PAL.glass, 0.8, 0.9);
    p.awningL(0.2, 0.8, 0.8, 11, awn);
    p.box(0.18, 0.2, 0.82, 0.8, 15, 17, PAL.white);
    // Enseigne et terrasse.
    p.box(0.32, 0.7, 0.68, 0.74, 17, 22, awn);
    p.glow(0.5, 0.8, 9, 9);
    p.tree(0.9, 0.9, 0.55, PAL.grassDark);
    return;
  }
  if (level === 2) {
    p.ground(0.02, 0.02, 0.98, 0.98, shade(PAL.sand, 0.12));
    p.shadow(0.1, 0.12, 0.9, 0.88, 32);
    p.box(0.1, 0.12, 0.9, 0.88, 0, 10, PAL.white);
    p.winL(0.1, 0.9, 0.88, 1, 9, 3, 1, PAL.glass, 0.9, 0.85);
    p.winR(0.12, 0.88, 0.9, 1, 9, 3, 1, PAL.glass, 0.9, 0.85);
    p.awningL(0.12, 0.88, 0.88, 11, awn);
    p.box(0.1, 0.12, 0.9, 0.88, 10, 30, FACADES[variant % 4]!);
    p.winL(0.1, 0.9, 0.88, 11, 29, 4, 2, PAL.navy, 0.5);
    p.winR(0.12, 0.88, 0.9, 11, 29, 4, 2, PAL.navy, 0.4);
    p.box(0.08, 0.1, 0.92, 0.9, 30, 33, PAL.white);
    p.box(0.3, 0.3, 0.7, 0.4, 33, 40, awn);
    p.glow(0.5, 0.88, 8, 14);
    return;
  }
  // Tour de bureaux vitrée.
  const top = 78 + variant * 7;
  const glass = variant % 2 ? '#5f9fb0' : '#6aa8a0';
  p.ground(0.02, 0.02, 0.98, 0.98, shade(PAL.slate, 0.55));
  p.shadow(0.12, 0.12, 0.88, 0.88, top);
  p.box(0.1, 0.1, 0.9, 0.9, 0, 10, PAL.white);
  p.box(0.14, 0.14, 0.86, 0.86, 10, top, glass);
  // Meneaux verticaux.
  const c = p.ctx;
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 0.6;
  for (let k = 1; k < 6; k++) {
    const u = 0.14 + (0.72 * k) / 6;
    const a = p.P(u, 0.86, 10);
    const b = p.P(u, 0.86, top);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }
  p.winL(0.14, 0.86, 0.86, 11, top - 2, 5, Math.round(top / 8), '#bfe3ea', 0.55, 0.35);
  p.winR(0.14, 0.86, 0.86, 11, top - 2, 5, Math.round(top / 8), '#bfe3ea', 0.45, 0.35);
  p.box(0.3, 0.3, 0.7, 0.7, top, top + 6, PAL.white);
  if (variant >= 2) {
    p.box(0.47, 0.47, 0.53, 0.53, top + 6, top + 26, PAL.steel);
    p.glow(0.5, 0.5, top + 26, 5, 'rgba(255,80,80,0.9)');
  }
}

export function drawInd(p: IsoPainter, level: number, variant: number): void {
  const wall = variant % 2 ? PAL.brick : shade(PAL.steel, 0.1);
  p.ground(0.02, 0.02, 0.98, 0.98, shade(PAL.sandDark, -0.08));
  if (level === 1) {
    p.shadow(0.14, 0.2, 0.86, 0.8, 14);
    p.box(0.14, 0.2, 0.86, 0.8, 0, 12, wall);
    // Toit en sheds.
    for (let k = 0; k < 3; k++) {
      const u0 = 0.14 + k * 0.24;
      p.poly([p.P(u0, 0.2, 12), p.P(u0 + 0.24, 0.2, 12), p.P(u0 + 0.24, 0.8, 12), p.P(u0, 0.8, 18)], shade(PAL.slate, k % 2 ? 0.1 : 0));
      p.poly([p.P(u0, 0.8, 18), p.P(u0 + 0.24, 0.8, 12), p.P(u0, 0.8, 12)], PAL.glass);
    }
    p.box(0.68, 0.84, 0.8, 0.96, 0, 5, PAL.ochre);
    p.box(0.84, 0.82, 0.96, 0.94, 0, 4, PAL.teal);
    return;
  }
  if (level === 2) {
    p.shadow(0.1, 0.14, 0.9, 0.86, 24);
    p.box(0.1, 0.14, 0.72, 0.86, 0, 20, wall);
    p.winL(0.1, 0.72, 0.86, 8, 18, 4, 1, PAL.glass, 0.6);
    p.gableU(0.1, 0.14, 0.72, 0.86, 20, 6, PAL.slate, 0.02);
    // Cheminée de brique.
    p.box(0.78, 0.2, 0.9, 0.32, 0, 44, PAL.brick);
    p.box(0.77, 0.19, 0.91, 0.33, 44, 46, PAL.ink);
    p.box(0.78, 0.6, 0.94, 0.9, 0, 10, PAL.steel);
    return;
  }
  // Grande usine : silos, cheminées jumelles.
  p.shadow(0.06, 0.08, 0.94, 0.92, 30);
  p.box(0.06, 0.4, 0.7, 0.94, 0, 22, wall);
  p.winL(0.06, 0.7, 0.94, 10, 20, 5, 1, PAL.glass, 0.6);
  p.box(0.06, 0.4, 0.7, 0.94, 22, 24, PAL.steelDark);
  for (const [u, v] of [[0.2, 0.18], [0.42, 0.14]] as const) {
    p.box(u - 0.08, v - 0.08, u + 0.08, v + 0.08, 0, 34, PAL.white);
    p.dome(u, v, 34, 5, PAL.steel);
  }
  p.box(0.78, 0.1, 0.88, 0.2, 0, 56, PAL.white);
  for (const h of [44, 50]) p.box(0.78, 0.1, 0.88, 0.2, h, h + 2, PAL.terracotta);
  p.box(0.8, 0.5, 0.9, 0.6, 0, 50, PAL.white);
  p.box(0.8, 0.5, 0.9, 0.6, 42, 44, PAL.terracotta);
}
