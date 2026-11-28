import { describe, expect, it } from 'vitest';
import { lPath } from '../src/core/commands';
import { DEFAULT_OPTIONS, loadOptions, SafeStore, saveOptions } from '../src/game/storage';
import { toolId } from '../src/game/tools';
import { Zone } from '../src/core/constants';
import { TUTORIAL } from '../src/ui/tutorial';
import { flatWorld, starterTown } from './helpers';
import { mix, shade } from '../src/render/palette';

describe('stockage et options', () => {
  it('bascule en mémoire si localStorage est bloqué', () => {
    const broken = { setItem: () => { throw new Error('bloqué'); }, getItem: () => null, removeItem: () => {} } as unknown as Storage;
    const s = new SafeStore(broken);
    expect(s.persistent).toBe(false);
    s.setItem('a', '1');
    expect(s.getItem('a')).toBe('1');
    s.removeItem('a');
    expect(s.getItem('a')).toBeNull();
  });
  it('options : valeurs par défaut, validation, aller-retour', () => {
    const s = new SafeStore(null);
    expect(loadOptions(s)).toEqual(DEFAULT_OPTIONS);
    s.setItem('kevhavre.options', JSON.stringify({ music: 7, sfx: 0.2, quality: 'ultra', autosave: 'oui' }));
    const o = loadOptions(s);
    expect(o.music).toBe(DEFAULT_OPTIONS.music);
    expect(o.sfx).toBe(0.2);
    expect(o.quality).toBe('auto');
    expect(o.autosave).toBe(true);
    saveOptions(s, { ...o, tutorial: false });
    expect(loadOptions(s).tutorial).toBe(false);
    s.setItem('kevhavre.options', '{cassé');
    expect(loadOptions(s)).toEqual(DEFAULT_OPTIONS);
  });
});

describe('outils et tutoriel', () => {
  it('identifiants d’outils stables', () => {
    expect(toolId({ kind: 'zone', zone: Zone.Com })).toBe('com');
    expect(toolId({ kind: 'build', type: 'parc' })).toBe('build-parc');
    expect(toolId({ kind: 'road' })).toBe('road');
  });
  it('un chemin en L est continu', () => {
    const p = lPath(2, 9, 7, 3);
    for (let i = 1; i < p.length; i++) expect(Math.abs(p[i]![0] - p[i - 1]![0]) + Math.abs(p[i]![1] - p[i - 1]![1])).toBe(1);
    expect(p.at(-1)).toEqual([7, 3]);
  });
  it('les étapes du tutoriel se valident en jouant', () => {
    const w = flatWorld(2);
    expect(TUTORIAL.filter((s) => s.done(w))).toHaveLength(0);
    starterTown(w);
    for (const id of ['road', 'res', 'power', 'water', 'jobs']) expect(TUTORIAL.find((s) => s.id === id)!.done(w)).toBe(true);
  });
});

describe('palette', () => {
  it('éclaircit, assombrit et mélange', () => {
    expect(shade('#000000', 1)).toBe('rgb(255,255,255)');
    expect(shade('#ffffff', -1)).toBe('rgb(0,0,0)');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('rgb(128,128,128)');
  });
});
