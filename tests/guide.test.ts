import { describe, expect, it } from 'vitest';
import { firstGestureDone, guideStep, suggestRoad, type GuideInput } from '../src/core/guide';
import { DEFAULT_OPTIONS, loadOptions, OPTIONS_VERSION, SafeStore, saveOptions } from '../src/game/storage';

const neuf: GuideInput = { guided: false, tutorial: true, chapter: 0, roads: 0, roadTool: false, panel: false, autoplay: false };

describe('premier geste guidé', () => {
  it('désigne d’abord l’outil « Route », puis la carte une fois l’outil en main', () => {
    expect(guideStep(neuf)).toBe('outil');
    expect(guideStep({ ...neuf, roadTool: true })).toBe('tracer');
  });
  it('s’efface dès la première case de route et ne revient pas', () => {
    expect(firstGestureDone(0)).toBe(false);
    expect(firstGestureDone(1)).toBe(true);
    expect(guideStep({ ...neuf, roads: 1 })).toBeNull();
    expect(guideStep({ ...neuf, guided: true })).toBeNull();
    expect(guideStep({ ...neuf, guided: true, roadTool: true })).toBeNull();
  });
  it('se tait si le tutoriel est coupé, sous une fenêtre, au-delà du hameau ou quand le bot joue', () => {
    expect(guideStep({ ...neuf, tutorial: false })).toBeNull();
    expect(guideStep({ ...neuf, panel: true })).toBeNull();
    expect(guideStep({ ...neuf, chapter: 1 })).toBeNull();
    expect(guideStep({ ...neuf, autoplay: true })).toBeNull();
  });
});

describe('rue proposée par la main', () => {
  it('sur un terrain libre : une bande droite centrée sur le regard', () => {
    expect(suggestRoad(() => true, 20, 12, 6)).toEqual({ x0: 17, y0: 12, x1: 22, y1: 12 });
    expect(suggestRoad(() => true, 20.4, 11.6, 5)).toEqual({ x0: 18, y0: 12, x1: 22, y1: 12 });
  });
  it('contourne l’eau et les obstacles : toutes les cases proposées sont libres, au plus près', () => {
    const free = (x: number, y: number): boolean => y >= 15 && x >= 0 && x < 40;
    const r = suggestRoad(free, 20, 12, 6)!;
    expect(r.y0).toBe(15);
    expect(r.y1).toBe(15);
    expect(r.x1 - r.x0).toBe(5);
    for (let x = r.x0; x <= r.x1; x++) expect(free(x, r.y0)).toBe(true);
  });
  it('rien à proposer si aucune bande n’est libre alentour', () => {
    expect(suggestRoad(() => false, 20, 12)).toBeNull();
    expect(suggestRoad((x) => x % 3 !== 0, 20, 12, 6)).toBeNull();
  });
});

describe('drapeau du premier geste dans les options versionnées', () => {
  it('nouvel appareil : à guider ; le drapeau survit à un aller-retour, avec la version du format', () => {
    const s = new SafeStore(null);
    expect(loadOptions(s).guided).toBe(false);
    saveOptions(s, { ...DEFAULT_OPTIONS, guided: true });
    expect(JSON.parse(s.getItem('kevhavre.options')!)).toMatchObject({ v: OPTIONS_VERSION, guided: true });
    expect(loadOptions(s).guided).toBe(true);
  });
  it('migration v1 → v2 : un joueur qui a déjà une ville sauvegardée n’est pas guidé', () => {
    const s = new SafeStore(null);
    expect(loadOptions(s, true).guided).toBe(true);
    s.setItem('kevhavre.options', JSON.stringify({ music: 0.3, sfx: 0.2, quality: 'basse', autosave: true, tutorial: true, dayCycle: false }));
    const veteran = loadOptions(s, true);
    expect(veteran).toMatchObject({ music: 0.3, quality: 'basse', dayCycle: false, guided: true });
    expect(loadOptions(s, false).guided).toBe(false);
  });
  it('un drapeau abîmé retombe sur une valeur sûre, et un drapeau écrit l’emporte sur la migration', () => {
    const s = new SafeStore(null);
    s.setItem('kevhavre.options', JSON.stringify({ v: 2, guided: 'oui' }));
    expect(loadOptions(s).guided).toBe(false);
    s.setItem('kevhavre.options', JSON.stringify({ v: 2, guided: false }));
    expect(loadOptions(s, true).guided).toBe(false);
    s.setItem('kevhavre.options', '{cassé');
    expect(loadOptions(s, true).guided).toBe(true);
  });
});
