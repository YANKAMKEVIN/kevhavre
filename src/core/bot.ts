import { BUILDINGS, isZoneType, type CoverKey, type PlaceableType } from '../data/buildings';
import { buildRoad, canPlace, isUnlocked, placeBuilding, roadCost, setTax, takeLoan, zoneRect } from './commands';
import { Road, Terrain, Zone } from './constants';
import { monthlyBudget } from './economy';
import { distributeUtilities } from './networks';
import type { World } from './world';

const S = 5; // Espacement de la grille de routes.

interface Block {
  bx: number;
  by: number;
  kind: Zone;
}

/**
 * Le maire automatique : il joue uniquement avec les commandes du joueur
 * (routes, zones, équipements, impôts), sans jamais tricher sur l'état.
 */
export class Bot {
  private ox = 0;
  private oy = 0;
  private cx = 0;
  private cy = 0;
  private blocks = new Map<string, Block>();
  private failed = new Set<string>();
  private ready = false;
  lastAction = '';

  constructor(private w: World) {}

  private key(bx: number, by: number): string {
    return `${bx},${by}`;
  }

  /** Choisit le centre-ville : le meilleur carré de terre proche de l'eau. */
  private init(): void {
    const w = this.w;
    let best = -1;
    for (let y = 8; y < w.h - 8; y += 2) {
      for (let x = 8; x < w.w - 8; x += 2) {
        let land = 0;
        let water = 0;
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
          if (w.isLand(x + dx, y + dy)) land++;
          else if (w.isWater(x + dx, y + dy)) water++;
        }
        const centre = -Math.hypot(x - w.w / 2, y - w.h / 2) * 0.6;
        const sc = land + Math.min(water, 20) * 0.8 + centre;
        if (sc > best) {
          best = sc;
          this.cx = x;
          this.cy = y;
        }
      }
    }
    this.ox = this.cx % S;
    this.oy = this.cy % S;
    // Reprise d'une partie existante : on reconstitue les îlots déjà zonés.
    for (let by = -1; by * S + this.oy < w.h; by++) {
      for (let bx = -1; bx * S + this.ox < w.w; bx++) {
        const counts = [0, 0, 0, 0];
        for (let dy = 1; dy < S; dy++) for (let dx = 1; dx < S; dx++) {
          const x = this.ox + bx * S + dx;
          const y = this.oy + by * S + dy;
          if (w.inBounds(x, y)) counts[w.s.zone[w.idx(x, y)]!]!++;
        }
        const kind = [Zone.Res, Zone.Com, Zone.Ind].sort((a, b) => counts[b]! - counts[a]!)[0]!;
        if (counts[kind]! > 0) this.blocks.set(this.key(bx, by), { bx, by, kind });
      }
    }
    this.ready = true;
  }

  private blockOf(x: number, y: number): [number, number] {
    return [Math.floor((x - this.ox) / S), Math.floor((y - this.oy) / S)];
  }

  private blockLand(bx: number, by: number): number {
    let land = 0;
    for (let dy = 1; dy < S; dy++) for (let dx = 1; dx < S; dx++) if (this.w.isLand(this.ox + bx * S + dx, this.oy + by * S + dy)) land++;
    return land;
  }

  private ringPaths(bx: number, by: number): [number, number][][] {
    const x0 = this.ox + bx * S;
    const y0 = this.oy + by * S;
    const x1 = x0 + S;
    const y1 = y0 + S;
    const seg = (ax: number, ay: number, bx2: number, by2: number): [number, number][] => {
      const out: [number, number][] = [];
      const n = Math.max(Math.abs(bx2 - ax), Math.abs(by2 - ay));
      for (let i = 0; i <= n; i++) out.push([ax + Math.sign(bx2 - ax) * i, ay + Math.sign(by2 - ay) * i]);
      return out.filter(([x, y]) => this.w.inBounds(x, y));
    };
    return [seg(x0, y0, x1, y0), seg(x1, y0, x1, y1), seg(x0, y1, x1, y1), seg(x0, y0, x0, y1)];
  }

  /** Ne garde les tuiles d'eau d'un tronçon que si elles forment une vraie traversée (terre des deux côtés). */
  private crossings(path: [number, number][]): [number, number][] {
    const w = this.w;
    const out: [number, number][] = [];
    let i = 0;
    while (i < path.length) {
      const [x, y] = path[i]!;
      if (!w.isWater(x, y)) {
        out.push(path[i]!);
        i++;
        continue;
      }
      let j = i;
      while (j < path.length && w.isWater(path[j]![0], path[j]![1])) j++;
      if (i > 0 && j < path.length && j - i <= 6) out.push(...path.slice(i, j));
      i = j;
    }
    return out;
  }

  /** Coût estimé d'un îlot (routes + zonage) ou null s'il est infaisable. */
  private blockCost(bx: number, by: number): number | null {
    let cost = 16 * 6;
    for (const p of this.ringPaths(bx, by)) {
      const todo = this.crossings(p).filter(([x, y]) => !this.w.hasRoad(x, y));
      if (!todo.length) continue;
      const r = roadCost(this.w, todo);
      if (!r.ok) {
        if (r.reason === 'Fonds insuffisants') return 1e9;
        // Un tronçon impossible (eau profonde, bâtiment) n'empêche pas forcément l'îlot.
        continue;
      }
      cost += r.cost;
    }
    return cost;
  }

  private buildBlock(bx: number, by: number, kind: Zone): boolean {
    const w = this.w;
    for (const p of this.ringPaths(bx, by)) {
      const todo = this.crossings(p).filter(([x, y]) => !w.hasRoad(x, y));
      if (todo.length) buildRoad(w, todo);
    }
    const x0 = this.ox + bx * S + 1;
    const y0 = this.oy + by * S + 1;
    const r = zoneRect(w, x0, y0, x0 + S - 2, y0 + S - 2, kind);
    this.blocks.set(this.key(bx, by), { bx, by, kind });
    return r.ok;
  }

  /** Îlots voisins des îlots existants, les plus proches du centre d'abord. */
  private frontier(): { bx: number; by: number; d: number }[] {
    const [cbx, cby] = this.blockOf(this.cx, this.cy);
    const out: { bx: number; by: number; d: number }[] = [];
    const seen = new Set<string>();
    const consider = (bx: number, by: number): void => {
      const k = this.key(bx, by);
      if (seen.has(k) || this.blocks.has(k) || this.failed.has(k)) return;
      seen.add(k);
      if (this.blockLand(bx, by) < 9) return;
      out.push({ bx, by, d: Math.hypot(bx - cbx, by - cby) });
    };
    if (!this.blocks.size) consider(cbx, cby);
    for (const b of this.blocks.values()) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) consider(b.bx + dx, b.by + dy);
    return out.sort((a, b) => a.d - b.d);
  }

  private reserve(): number {
    return 600 + this.w.s.chapter * 900;
  }

  private expand(kind: Zone): boolean {
    const front = this.frontier();
    if (!front.length) return false;
    // L'industrie part au plus loin du centre, l'habitat au plus près.
    const list = kind === Zone.Ind ? [...front].sort((a, b) => b.d - a.d).slice(0, Math.max(3, Math.ceil(front.length / 3))) : front;
    for (const f of kind === Zone.Ind ? list.reverse() : list.slice(0, 6)) {
      const cost = this.blockCost(f.bx, f.by);
      if (cost === null || cost > this.w.s.money - this.reserve()) continue;
      const before = this.w.s.money;
      this.buildBlock(f.bx, f.by, kind);
      if (before === this.w.s.money) this.failed.add(this.key(f.bx, f.by));
      this.lastAction = `îlot ${kind === Zone.Res ? 'résidentiel' : kind === Zone.Com ? 'commercial' : 'industriel'}`;
      return true;
    }
    return false;
  }

  /** Meilleur emplacement relié au réseau pour un équipement. */
  private findSpot(t: PlaceableType, score: (x: number, y: number) => number): [number, number] | null {
    const w = this.w;
    const sz = BUILDINGS[t].size;
    let best: [number, number] | null = null;
    let bestS = -Infinity;
    for (let y = 0; y <= w.h - sz; y++) {
      for (let x = 0; x <= w.w - sz; x++) {
        if (!w.accessComp(x, y, sz)) continue;
        if (!canPlace(w, t, x, y).ok) continue;
        // Préserver les immeubles : on évite de raser trop de maisons.
        let houses = 0;
        for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) if (w.buildingAt(x + dx, y + dy)) houses++;
        const sc = score(x, y) - houses * 2;
        if (sc > bestS) {
          bestS = sc;
          best = [x, y];
        }
      }
    }
    return best;
  }

  private place(t: PlaceableType, score: (x: number, y: number) => number): boolean {
    if (!isUnlocked(this.w, t)) return false;
    if (BUILDINGS[t].cost > this.w.s.money) return false;
    const spot = this.findSpot(t, score);
    if (!spot && BUILDINGS[t].shore) return this.connectShore(t);
    if (!spot) return false;
    const r = placeBuilding(this.w, t, spot[0], spot[1]);
    if (r.ok) {
      this.lastAction = BUILDINGS[t].name;
      distributeUtilities(this.w);
    }
    return r.ok;
  }

  /** Trace une route depuis le réseau jusqu'à une rive libre. */
  private connectShore(t: PlaceableType): boolean {
    const w = this.w;
    const W = w.w;
    const prev = new Int32Array(W * w.h).fill(-1);
    const q: number[] = [];
    for (let i = 0; i < w.s.road.length; i++) if (w.s.road[i] !== Road.None) {
      prev[i] = i;
      q.push(i);
    }
    const sz = BUILDINGS[t].size;
    for (let qi = 0; qi < q.length; qi++) {
      const i = q[qi]!;
      const x = i % W;
      const y = (i - x) / W;
      if (w.s.road[i] === Road.None && w.touchesWater(x, y, 1)) {
        // Peut-on poser l'équipement juste à côté ?
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [-sz, 0], [0, -sz]] as const) {
          const px = x + dx;
          const py = y + dy;
          if (!w.touchesWater(px, py, sz)) continue;
          const path: [number, number][] = [];
          for (let j = i; prev[j] !== j; j = prev[j]!) path.push([j % W, Math.floor(j / W)]);
          if (path.some(([ax, ay]) => ax >= px && ax < px + sz && ay >= py && ay < py + sz)) continue;
          const rc = roadCost(w, path);
          if (!rc.ok || rc.cost + BUILDINGS[t].cost > w.s.money) continue;
          buildRoad(w, path);
          distributeUtilities(w);
          if (canPlace(w, t, px, py).ok && placeBuilding(w, t, px, py).ok) {
            this.lastAction = `${BUILDINGS[t].name} (route vers la rive)`;
            distributeUtilities(w);
            return true;
          }
        }
      }
      if (q.length > 4000) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (!w.isLand(nx, ny)) continue;
        const j = ny * W + nx;
        if (prev[j] !== -1) continue;
        const b = w.buildingAt(nx, ny);
        if (b && !(isZoneType(b.type) && b.level === 1)) continue;
        prev[j] = i;
        q.push(j);
      }
    }
    return false;
  }

  private nearCentre(x: number, y: number): number {
    return -Math.hypot(x - this.cx, y - this.cy);
  }

  private farFromHomes(x: number, y: number): number {
    let s = 0;
    for (const b of this.w.s.buildings) if (b.type === 'res') s += Math.min(12, Math.hypot(b.x - x, b.y - y));
    return s / Math.max(1, this.w.zoneCount('res')) - Math.hypot(x - this.cx, y - this.cy) * 0.15;
  }

  /** Score : nombre d'habitations non couvertes par ce service dans le rayon. */
  private uncovered(key: CoverKey, radius: number): (x: number, y: number) => number {
    const homes = this.w.s.buildings.filter((b) => (b.type === 'res' || (key === 'police' && b.type === 'com') || (key === 'feu' && b.type === 'ind')) && this.w.cover[key][this.w.idx(b.x, b.y)]! <= 0);
    return (x, y) => {
      let n = 0;
      for (const b of homes) if (Math.hypot(b.x - x, b.y - y) <= radius - 1) n += b.level;
      return n;
    };
  }

  private coverageGap(key: CoverKey): number {
    let total = 0;
    let gap = 0;
    for (const b of this.w.s.buildings) {
      if (b.type !== 'res' && !(key === 'police' && b.type === 'com') && !(key === 'feu' && b.type === 'ind')) continue;
      total += b.level;
      if (this.w.cover[key][this.w.idx(b.x, b.y)]! <= 0) gap += b.level;
    }
    return total ? gap / total : 0;
  }

  private powerPlant(): PlaceableType {
    const w = this.w;
    if (isUnlocked(w, 'maremotrice') && w.s.money > BUILDINGS.maremotrice.cost + 2000) return 'maremotrice';
    if (isUnlocked(w, 'solaire') && w.s.money > BUILDINGS.solaire.cost + 1500) return 'solaire';
    if (isUnlocked(w, 'centrale') && w.stats.powerDemand > 120 && !isUnlocked(w, 'solaire')) return 'centrale';
    return 'eolienne';
  }

  /** Une décision du maire (appelée tous les quelques jours). */
  think(): void {
    const w = this.w;
    if (!this.ready) this.init();
    this.lastAction = '';
    const st = w.stats;
    const b = monthlyBudget(w);
    // 1. Finances.
    const balance = b.income - b.expenses;
    if (w.s.money < 1500 && balance < 0) {
      for (const k of ['res', 'com', 'ind'] as const) setTax(w, k, Math.min(13, w.s.taxes[k] + 1));
      if (!w.s.loan && w.s.money < 600 && w.s.chapter >= 1) takeLoan(w);
    } else if (w.s.money > 20000 && balance > 0) {
      for (const k of ['res', 'com', 'ind'] as const) if (w.s.taxes[k] > 9) setTax(w, k, w.s.taxes[k] - 1);
    }
    // 2. Électricité et eau, avec marge.
    if (st.powerSupply < st.powerDemand * 1.2 + 20) {
      const t = this.powerPlant();
      if (this.place(t, t === 'centrale' ? (x, y) => this.farFromHomes(x, y) : (x, y) => this.nearCentre(x, y) * 0.2 + (w.terrainAt(x, y) === Terrain.Hill ? 6 : 0))) return;
    }
    if (st.waterSupply < st.waterDemand * 1.2 + 10) {
      const t: PlaceableType = isUnlocked(w, 'chateau') && w.s.money > 4000 ? 'chateau' : 'pompe';
      if (this.place(t, (x, y) => this.nearCentre(x, y) * 0.3)) return;
    }
    // 3. Objectifs du chapitre : équipements demandés.
    const wanted: PlaceableType[] = ['ecole', 'pompiers', 'port', 'hopital', 'universite', 'musee', 'roue', 'opera', 'phare'];
    for (const t of wanted) {
      if (!isUnlocked(w, t) || w.count(t) > 0) continue;
      if (t === 'phare' && st.pop < 9500) continue;
      if ((t === 'opera' || t === 'roue') && st.pop < 5000) continue;
      if (w.s.money < BUILDINGS[t].cost + this.reserve()) continue;
      const score = BUILDINGS[t].shore ? (x: number, y: number) => this.nearCentre(x, y) * 0.3 : BUILDINGS[t].cover ? this.uncovered(BUILDINGS[t].cover!, BUILDINGS[t].radius ?? 8) : (x: number, y: number) => this.nearCentre(x, y);
      if (this.place(t, score)) return;
    }
    // 4. Couverture des services.
    const services: [PlaceableType, CoverKey, number][] = [
      ['pompiers', 'feu', 0.25],
      ['ecole', 'ecole', 0.2],
      ['police', 'police', 0.3],
      ['hopital', 'sante', 0.25],
      ['parc', 'parc', 0.12],
    ];
    if (w.s.chapter >= 2 && w.zoneCount('res') > 60) services.push(['place', 'parc', 0.08]);
    if (w.s.chapter >= 3) services.push(['musee', 'culture', 0.4]);
    for (const [t, key, thr] of services) {
      if (!isUnlocked(w, t) || w.s.money < BUILDINGS[t].cost + this.reserve()) continue;
      if (w.zoneCount('res') < 6 || this.coverageGap(key) <= thr) continue;
      const sc = this.uncovered(key, BUILDINGS[t].radius ?? 6);
      if (this.place(t, (x, y) => sc(x, y) - 0.01 * Math.hypot(x - this.cx, y - this.cy))) return;
    }
    // 5. Pollution : station d'épuration près des usines.
    if (isUnlocked(w, 'epuration') && st.avgPollution > 0.09 && w.count('epuration') < 4 && w.s.money > BUILDINGS.epuration.cost + this.reserve()) {
      if (this.place('epuration', (x, y) => this.pollutionAround(x, y))) return;
    }
    if (w.s.chapter >= 3 && w.count('stade') === 0 && w.s.money > 25000 && this.place('stade', this.uncovered('parc', 15))) return;
    // 6. Croissance : zoner selon la demande.
    const d = w.demand;
    const empty = this.emptyZoned();
    const order: [Zone, number][] = [
      [Zone.Res, d.res - empty.res * 0.03],
      [Zone.Com, d.com - empty.com * 0.04],
      [Zone.Ind, d.ind - empty.ind * 0.04],
    ];
    order.sort((a, b) => b[1] - a[1]);
    for (const [kind, v] of order) {
      if (v < 0.1) break;
      if (this.expand(kind)) return;
    }
  }

  private pollutionAround(x: number, y: number): number {
    let s = 0;
    for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (this.w.inBounds(x + dx, y + dy)) s += this.w.pollution[this.w.idx(x + dx, y + dy)]!;
    return s;
  }

  private emptyZoned(): { res: number; com: number; ind: number } {
    const w = this.w;
    const out = { res: 0, com: 0, ind: 0 };
    for (let i = 0; i < w.s.zone.length; i++) {
      const z = w.s.zone[i];
      if (!z || w.tileB[i]) continue;
      if (z === Zone.Res) out.res++;
      else if (z === Zone.Com) out.com++;
      else out.ind++;
    }
    return out;
  }
}
