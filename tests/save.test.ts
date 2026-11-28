import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/core/constants';
import { checksum, deserialize, deleteSlot, loadFromSlot, migrate, SaveError, saveToSlot, serialize, slotInfo, type SlotStore } from '../src/core/save';
import { runDays } from '../src/core/sim';
import { flatWorld, starterTown } from './helpers';

class MemStore implements SlotStore {
  m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, v);
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
}

function town() {
  const w = flatWorld(9);
  starterTown(w);
  runDays(w, 200);
  return w;
}

describe('sauvegarde', () => {
  it('aller-retour fidèle, y compris l’aléatoire', () => {
    const w = town();
    const raw = serialize(w);
    const w2 = deserialize(raw);
    expect(w2.s.day).toBe(w.s.day);
    expect(w2.s.buildings).toEqual(w.s.buildings);
    expect(w2.s.road).toEqual(w.s.road);
    expect(w2.stats.pop).toBe(w.stats.pop);
    // Même futur après chargement : la simulation est déterministe.
    runDays(w, 120);
    runDays(w2, 120);
    expect(w2.stats.pop).toBe(w.stats.pop);
    expect(Math.round(w2.s.money)).toBe(Math.round(w.s.money));
  });
  it('refuse une sauvegarde corrompue, étrangère ou du futur', () => {
    const raw = serialize(town());
    const env = JSON.parse(raw);
    env.data.money = 99999999;
    expect(() => deserialize(JSON.stringify(env))).toThrow(/corrompue/);
    expect(() => deserialize('pas du json')).toThrow(SaveError);
    expect(() => deserialize(JSON.stringify({ app: 'autre', v: 1, data: {} }))).toThrow(/Kevhavre/);
    const fut = JSON.parse(raw);
    fut.v = SAVE_VERSION + 1;
    expect(() => deserialize(JSON.stringify(fut))).toThrow(/récente/);
  });
  it('migre une sauvegarde v1 (impôt unique, sans emprunt)', () => {
    const env = JSON.parse(serialize(town()));
    const d = env.data;
    delete d.taxes;
    delete d.loan;
    delete d.history;
    d.tax = 11;
    env.v = 1;
    env.sum = checksum(JSON.stringify(d));
    const w = deserialize(JSON.stringify(env));
    expect(w.s.taxes).toEqual({ res: 11, com: 11, ind: 11 });
    expect(w.s.loan).toBeNull();
    expect(w.s.version).toBe(SAVE_VERSION);
    expect(() => migrate({}, 0)).toThrow(/migration/);
  });
  it('nettoie les données absurdes', () => {
    const env = JSON.parse(serialize(town()));
    env.data.buildings.push({ type: 'licorne', x: 1, y: 1 }, { type: 'res', x: 9999, y: 2 }, { type: 'res', x: 'a', y: 2 });
    env.data.taxes = { res: 500, com: -3, ind: 'x' };
    env.data.chapter = 99;
    env.sum = checksum(JSON.stringify(env.data));
    const w = deserialize(JSON.stringify(env));
    expect(w.s.buildings.every((b) => b.type !== ('licorne' as never) && b.x < w.w)).toBe(true);
    expect(w.s.taxes).toEqual({ res: 20, com: 0, ind: 9 });
    expect(w.s.chapter).toBe(5);
  });
  it('emplacements : méta, copie de secours, suppression', () => {
    const st = new MemStore();
    const w = town();
    saveToSlot(st, '1', w);
    expect(slotInfo(st, '1')?.city).toBe('Testville');
    runDays(w, 30);
    saveToSlot(st, '1', w);
    expect(st.getItem('kevhavre.save.1.bak')).toBeTruthy();
    st.setItem('kevhavre.save.1', '{abîmé');
    const r = loadFromSlot(st, '1');
    expect(r?.fromBackup).toBe(true);
    expect(r?.world.s.day).toBe(200);
    deleteSlot(st, '1');
    expect(loadFromSlot(st, '1')).toBeNull();
    expect(slotInfo(st, '2')).toBeNull();
  });
});
