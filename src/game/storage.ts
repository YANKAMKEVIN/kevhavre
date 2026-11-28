import type { SlotStore } from '../core/save';
import type { Quality } from '../render/renderer';

export interface Options {
  music: number;
  sfx: number;
  quality: 'auto' | Quality;
  autosave: boolean;
  tutorial: boolean;
  dayCycle: boolean;
}

export const DEFAULT_OPTIONS: Options = { music: 0.5, sfx: 0.7, quality: 'auto', autosave: true, tutorial: true, dayCycle: true };

/** localStorage protégé : bascule en mémoire si le stockage est bloqué (navigation privée, quota). */
export class SafeStore implements SlotStore {
  private mem = new Map<string, string>();
  private ok = false;

  constructor(private ls: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      if (this.ls) {
        this.ls.setItem('kevhavre.probe', '1');
        this.ls.removeItem('kevhavre.probe');
        this.ok = true;
      }
    } catch {
      this.ok = false;
    }
  }

  get persistent(): boolean {
    return this.ok;
  }

  getItem(k: string): string | null {
    if (this.ok) {
      try {
        return this.ls!.getItem(k);
      } catch {
        /* repli mémoire */
      }
    }
    return this.mem.get(k) ?? null;
  }

  setItem(k: string, v: string): void {
    if (this.ok) {
      this.ls!.setItem(k, v);
      return;
    }
    this.mem.set(k, v);
  }

  removeItem(k: string): void {
    try {
      if (this.ok) this.ls!.removeItem(k);
    } catch {
      /* rien */
    }
    this.mem.delete(k);
  }
}

const OPT_KEY = 'kevhavre.options';

export function loadOptions(store: SlotStore): Options {
  try {
    const raw = store.getItem(OPT_KEY);
    if (!raw) return { ...DEFAULT_OPTIONS };
    const o = JSON.parse(raw) as Partial<Options>;
    const vol = (v: unknown, d: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
    const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
    return {
      music: vol(o.music, DEFAULT_OPTIONS.music),
      sfx: vol(o.sfx, DEFAULT_OPTIONS.sfx),
      quality: o.quality && ['auto', 'basse', 'moyenne', 'haute'].includes(o.quality) ? o.quality : 'auto',
      autosave: bool(o.autosave, true),
      tutorial: bool(o.tutorial, true),
      dayCycle: bool(o.dayCycle, true),
    };
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

export function saveOptions(store: SlotStore, o: Options): void {
  try {
    store.setItem(OPT_KEY, JSON.stringify(o));
  } catch {
    /* sans gravité */
  }
}

/** Qualité graphique automatique selon l'appareil. */
export function autoQuality(): Quality {
  if (typeof window === 'undefined') return 'haute';
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (small && cores <= 4) return 'basse';
  if (small) return 'moyenne';
  return 'haute';
}
