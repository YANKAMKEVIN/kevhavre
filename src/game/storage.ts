import type { SlotStore } from '../core/save';
import type { Quality } from '../render/renderer';

export interface Options {
  music: number;
  sfx: number;
  quality: 'auto' | Quality;
  autosave: boolean;
  tutorial: boolean;
  dayCycle: boolean;
  /** Le premier geste (tracer une route) a été fait sur cet appareil : la main fantôme ne revient plus. */
  guided: boolean;
}

/** Version du format des options. 1 : avant le premier geste guidé (pas de champ `v`). */
export const OPTIONS_VERSION = 2;

export const DEFAULT_OPTIONS: Options = { music: 0.5, sfx: 0.7, quality: 'auto', autosave: true, tutorial: true, dayCycle: true, guided: false };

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

/**
 * Lit les options, champ par champ. `veteran` : une ville est déjà sauvegardée sur l'appareil.
 * Migration v1 → v2 : un joueur qui a déjà une ville sait tracer une route, on ne le guide pas.
 */
export function loadOptions(store: SlotStore, veteran = false): Options {
  try {
    const raw = store.getItem(OPT_KEY);
    if (!raw) return { ...DEFAULT_OPTIONS, guided: veteran };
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
      guided: bool(o.guided, veteran),
    };
  } catch {
    return { ...DEFAULT_OPTIONS, guided: veteran };
  }
}

export function saveOptions(store: SlotStore, o: Options): void {
  try {
    store.setItem(OPT_KEY, JSON.stringify({ v: OPTIONS_VERSION, ...o }));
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
