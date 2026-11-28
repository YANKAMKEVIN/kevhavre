import { BUILDINGS, COVER_KEYS, isZoneType, sizeOf, ZONE_STATS, type BuildingDef } from '../data/buildings';
import { Road, Terrain } from './constants';
import type { World } from './world';

function splat(w: World, arr: Float32Array, cx: number, cy: number, radius: number, strength: number, mode: 'add' | 'max'): void {
  const r = Math.ceil(radius);
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(w.h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > radius) continue;
      const v = strength * (1 - (d / radius) * 0.6);
      const i = y * w.w + x;
      if (mode === 'add') arr[i] = arr[i]! + v;
      else if (v > arr[i]!) arr[i] = v;
    }
  }
}

/** Distance à l'eau la plus proche (plafonnée), pour le bonus « vue sur l'eau ». */
function waterProximity(w: World): Float32Array {
  const out = new Float32Array(w.w * w.h);
  for (let y = 0; y < w.h; y++) {
    for (let x = 0; x < w.w; x++) {
      let best = 4;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (w.isWater(x + dx, y + dy)) best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
      out[y * w.w + x] = best >= 4 ? 0 : 1 - (best - 1) / 3;
    }
  }
  return out;
}

let waterCache: { rev: Uint8Array; data: Float32Array } | null = null;

/** Recalcule couverture des services, pollution, délinquance et valeur foncière. */
export function computeMaps(w: World): void {
  const n = w.w * w.h;
  for (const k of COVER_KEYS) w.cover[k].fill(0);
  w.pollution.fill(0);
  w.crime.fill(0);
  const cleaners: { x: number; y: number; r: number }[] = [];
  for (const b of w.s.buildings) {
    const sz = sizeOf(b.type);
    const cx = b.x + sz / 2;
    const cy = b.y + sz / 2;
    if (isZoneType(b.type)) {
      if (b.abandoned) {
        splat(w, w.crime, cx, cy, 3, 0.25, 'add');
        continue;
      }
      const st = ZONE_STATS[b.type][b.level]!;
      if (st.pollution > 0) splat(w, w.pollution, cx, cy, 2 + b.level, st.pollution, 'add');
      if (b.type !== 'ind') splat(w, w.crime, cx, cy, 2.5, 0.05 * b.level, 'add');
      continue;
    }
    const def: BuildingDef = BUILDINGS[b.type];
    const active = b.powered && b.fire === 0;
    if (def.cover && def.radius && active) splat(w, w.cover[def.cover], cx, cy, def.radius, 1, 'max');
    if (def.pollution && def.pollRadius) splat(w, w.pollution, cx, cy, def.pollRadius, def.pollution, 'add');
    if (b.type === 'epuration' && active) cleaners.push({ x: cx, y: cy, r: def.radius ?? 10 });
  }
  // Un peu de pollution routière.
  for (let i = 0; i < n; i++) if (w.s.road[i] === Road.Street) w.pollution[i] = w.pollution[i]! + 0.15;
  for (const c of cleaners) {
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= c.r) w.pollution[y * w.w + x]! *= 0.5;
  }
  if (!waterCache || waterCache.rev.length !== n || !waterCache.rev.every((v, i) => v === w.s.terrain[i])) {
    waterCache = { rev: w.s.terrain.slice(), data: waterProximity(w) };
  }
  const wp = waterCache.data;
  let sumP = 0;
  let sumC = 0;
  let sumL = 0;
  let landTiles = 0;
  const c = w.cover;
  for (let i = 0; i < n; i++) {
    const p = Math.min(1, w.pollution[i]! / 10);
    w.pollution[i] = p;
    const crime = Math.max(0, Math.min(1, w.crime[i]! * (1 - 0.85 * c.police[i]!)));
    w.crime[i] = crime;
    const ter = w.s.terrain[i]!;
    if (ter <= Terrain.Water) {
      w.land[i] = 0;
      continue;
    }
    let v = 0.25 + wp[i]! * 0.14 + (ter === Terrain.Hill ? 0.06 : 0) + (ter === Terrain.Forest ? 0.04 : 0);
    v += c.parc[i]! * 0.14 + c.ecole[i]! * 0.08 + c.sante[i]! * 0.08 + c.police[i]! * 0.05 + c.culture[i]! * 0.12 + c.feu[i]! * 0.03;
    v -= p * 0.55 + crime * 0.25;
    w.land[i] = Math.max(0, Math.min(1, v));
    sumP += p;
    sumC += crime;
    sumL += w.land[i]!;
    landTiles++;
  }
  w.stats.avgPollution = landTiles ? sumP / landTiles : 0;
  w.stats.avgCrime = landTiles ? sumC / landTiles : 0;
  w.stats.avgLand = landTiles ? sumL / landTiles : 0;
  w.mapsDirty = false;
}
