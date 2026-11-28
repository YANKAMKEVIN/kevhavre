import { BUILDINGS, isZoneType, sizeOf } from '../data/buildings';
import { BRIDGE_UPKEEP, Road, ROAD_UPKEEP } from './constants';
import type { Difficulty } from './state';
import type { World } from './world';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const DIFF: Record<Difficulty, { income: number; upkeep: number; growth: number; startMoney: number }> = {
  facile: { income: 1.25, upkeep: 0.85, growth: 1.25, startMoney: 45000 },
  normal: { income: 1, upkeep: 1, growth: 1, startMoney: 30000 },
  exigeant: { income: 0.85, upkeep: 1.15, growth: 0.85, startMoney: 22000 },
};

/** Recompte population et emplois. */
export function countPopulation(w: World): void {
  let pop = 0;
  let com = 0;
  let ind = 0;
  let svc = 0;
  for (const b of w.s.buildings) {
    const cap = w.capacity(b);
    if (b.type === 'res') pop += cap;
    else if (b.type === 'com') com += cap;
    else if (b.type === 'ind') ind += cap;
    else if (b.powered) svc += cap;
  }
  const st = w.stats;
  st.pop = pop;
  st.workers = Math.round(pop * 0.55);
  st.comJobs = com;
  st.indJobs = ind;
  st.serviceJobs = svc;
  const jobs = com + ind + svc;
  st.unemployment = st.workers > 0 ? clamp((st.workers - jobs) / st.workers, 0, 1) : 0;
  if (pop > w.s.stats.maxPop) w.s.stats.maxPop = pop;
}

/** Bonheur moyen des habitants (0..100). */
export function computeHappiness(w: World): number {
  let sum = 0;
  let weight = 0;
  let monuments = 0;
  for (const b of w.s.buildings) if (!isZoneType(b.type) && b.powered) monuments += BUILDINGS[b.type].happy ?? 0;
  const c = w.cover;
  for (const b of w.s.buildings) {
    if (b.type !== 'res' || b.abandoned) continue;
    const i = w.idx(b.x, b.y);
    const cap = w.capacity(b);
    let h = 42;
    h += c.ecole[i]! * 8 + c.sante[i]! * 9 + c.police[i]! * 5 + c.feu[i]! * 4 + c.parc[i]! * 9 + c.culture[i]! * 6;
    h -= w.pollution[i]! * 30 + w.crime[i]! * 18;
    h += b.powered ? 0 : -15;
    h += b.watered ? 0 : -8;
    sum += h * cap;
    weight += cap;
  }
  const base = weight ? sum / weight : 60;
  let hp = 0;
  for (const b of w.s.buildings) if (b.type === 'res' && !b.abandoned) hp += w.pollution[w.idx(b.x, b.y)]! * w.capacity(b);
  w.stats.homePollution = weight ? hp / weight : 0;
  const t = w.s.taxes;
  let h = base + Math.min(14, monuments) - w.stats.unemployment * 35 - (t.res - 9) * 2.4 - Math.max(0, t.com - 9) * 0.6 - Math.max(0, t.ind - 9) * 0.6;
  if (w.stats.powerDemand > w.stats.powerSupply) h -= 6;
  h = clamp(h, 0, 100);
  w.stats.happy = Math.round(h);
  return h;
}

/** Demande résidentielle, commerciale et industrielle dans [-1, 1]. */
export function computeDemand(w: World): void {
  const st = w.stats;
  const t = w.s.taxes;
  const port = w.count('port') > 0;
  const uni = w.count('universite') > 0;
  const jobs = st.comJobs + st.indJobs + st.serviceJobs;
  const r = (jobs + 60 - st.workers) / Math.max(60, st.workers * 0.6) + (st.happy - 55) / 60 - (t.res - 9) * 0.06;
  const cTarget = st.pop * 0.2 * (port ? 1.25 : 1) + 12;
  const c = (cTarget - st.comJobs) / Math.max(24, cTarget * 0.5) - (t.com - 9) * 0.06;
  const iTarget = st.pop * 0.24 * (port ? 1.35 : 1) * (uni ? 1.1 : 1) + 20;
  const ind = (iTarget - st.indJobs) / Math.max(30, iTarget * 0.5) - (t.ind - 9) * 0.06;
  w.demand = { res: clamp(r, -1, 1), com: clamp(c, -1, 1), ind: clamp(ind, -1, 1) };
}

export interface Budget {
  taxRes: number;
  taxCom: number;
  taxInd: number;
  upkeepBuildings: number;
  upkeepRoads: number;
  admin: number;
  loan: number;
  income: number;
  expenses: number;
}

/** Prévision (ou bilan) du budget mensuel. */
export function monthlyBudget(w: World): Budget {
  const d = DIFF[w.s.difficulty];
  const st = w.stats;
  const t = w.s.taxes;
  const happyMul = 0.8 + st.happy / 250;
  const taxRes = Math.round(st.pop * (t.res / 100) * 8.5 * d.income * happyMul);
  const taxCom = Math.round(st.comJobs * (t.com / 100) * 11 * d.income);
  const taxInd = Math.round(st.indJobs * (t.ind / 100) * 9.5 * d.income);
  let up = 0;
  for (const b of w.s.buildings) if (!isZoneType(b.type)) up += BUILDINGS[b.type].upkeep;
  let roads = 0;
  for (const r of w.s.road) roads += r === Road.Street ? ROAD_UPKEEP : r === Road.Bridge ? BRIDGE_UPKEEP : 0;
  const upkeepBuildings = Math.round(up * d.upkeep * 1.2);
  const upkeepRoads = Math.round(roads * d.upkeep);
  // Frais d'administration : la mairie grossit avec la ville.
  const admin = Math.round(st.pop * 0.3 * d.upkeep);
  const loan = w.s.loan ? Math.min(w.s.loan.monthly, w.s.loan.remaining) : 0;
  const income = taxRes + taxCom + taxInd;
  return { taxRes, taxCom, taxInd, upkeepBuildings, upkeepRoads, admin, loan, income, expenses: upkeepBuildings + upkeepRoads + admin + loan };
}

/** Applique le budget de fin de mois. */
export function closeMonth(w: World): void {
  const b = monthlyBudget(w);
  w.s.money += b.income - b.expenses;
  w.s.lastIncome = b.income;
  w.s.lastExpenses = b.expenses;
  if (w.s.loan) {
    w.s.loan.remaining -= b.loan;
    if (w.s.loan.remaining <= 0) {
      w.s.loan = null;
      w.log('Le dernier versement de l’emprunt est payé. La ville ne doit plus rien.', 'bon');
    }
  }
  if (b.income - b.expenses > 0) w.s.stats.monthsPositive++;
  w.s.history.push({ pop: w.stats.pop, money: Math.round(w.s.money), income: b.income, expenses: b.expenses, happy: w.stats.happy });
  if (w.s.history.length > 240) w.s.history.splice(0, w.s.history.length - 240);
  if (w.s.money < 0) w.log(`Les caisses sont vides (${Math.round(w.s.money)} ƒ). Montez les impôts, empruntez ou réduisez les dépenses.`, 'alerte');
}

export const LOAN_AMOUNT = 15000;
export const LOAN_MONTHLY = 330;
export const LOAN_TOTAL = 19800;

export function footprintCenter(x: number, y: number, t: Parameters<typeof sizeOf>[0]): [number, number] {
  const s = sizeOf(t);
  return [x + s / 2, y + s / 2];
}
