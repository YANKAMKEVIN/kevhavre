import { bulldozeRect } from '../core/commands';
import { MAP_SIZE, Terrain, Zone } from '../core/constants';
import { levelRequirement } from '../core/growth';
import type { Building } from '../core/state';
import { BUILDINGS, isZoneType, ZONE_NAMES, ZONE_OF, ZONE_STATS } from '../data/buildings';
import type { App } from '../game/app';
import { referenceParcelle } from './cadastre';
import { h, fmt } from './dom';
import { ICON } from './icons';

const TERRAIN_NAMES: Record<number, string> = {
  [Terrain.Deep]: 'Eau profonde',
  [Terrain.Water]: 'Hauts-fonds (pont possible)',
  [Terrain.Sand]: 'Plage',
  [Terrain.Grass]: 'Prairie',
  [Terrain.Forest]: 'Bois de pins',
  [Terrain.Hill]: 'Colline (éoliennes +50 %)',
};

const LEVEL_NAMES: Record<string, string[]> = {
  res: ['', 'Maisonnette', 'Immeuble', 'Tour art déco'],
  com: ['', 'Boutique', 'Galerie marchande', 'Tour de bureaux'],
  ind: ['', 'Atelier', 'Fabrique', 'Grande usine'],
};

const pct = (v: number): string => `${Math.round(v * 100)} %`;

/** Fiche d'un bâtiment ou d'une parcelle. */
export function inspectorPanel(app: App, b: Building | null, x: number, y: number, close: () => void): HTMLElement {
  const w = app.world;
  const i = w.idx(x, y);
  const rows: (HTMLElement | null)[] = [];
  const row = (k: string, v: string, cls = ''): HTMLElement => h('div', { class: `row ${cls}` }, h('span', {}, k), h('b', {}, v));
  let title = TERRAIN_NAMES[w.s.terrain[i]!] ?? 'Terrain';
  let sub = '';
  if (b) {
    const t = b.type;
    if (b.fire > 0) rows.push(row('État', 'En feu !', 'neg'));
    else if (b.abandoned) rows.push(row('État', 'Abandonné', 'neg'));
    if (isZoneType(t)) {
      title = LEVEL_NAMES[t]![b.level]!;
      sub = `${ZONE_NAMES[t]} · niveau ${b.level}`;
      rows.push(row(t === 'res' ? 'Habitants' : 'Emplois', `${fmt(w.capacity(b))} / ${fmt(ZONE_STATS[t][b.level]!.cap)}`));
    } else {
      const def = BUILDINGS[t];
      title = def.name;
      sub = def.desc;
      if (def.jobs) rows.push(row('Emplois', fmt(def.jobs)));
      if (def.power > 0) rows.push(row('Production électrique', `+${def.power}`));
      if (def.water > 0) rows.push(row('Production d’eau', `+${def.water}`));
      rows.push(row('Entretien', `${fmt(def.upkeep)} ƒ / mois`));
    }
    rows.push(row('Électricité', b.powered ? 'Oui' : 'Non', b.powered ? 'pos' : 'neg'));
    rows.push(row('Eau courante', b.watered ? 'Oui' : 'Non', b.watered ? 'pos' : 'neg'));
    if (isZoneType(t) && b.level < 3 && !b.abandoned) {
      const req = levelRequirement(w, t, b.x, b.y, b.level + 1);
      const d = w.demand[t];
      rows.push(h('p', { class: `next ${req.ok && d > 0.15 ? 'pos' : ''}` }, req.ok ? (d > 0.15 ? 'Prêt à s’agrandir : il suffit d’attendre.' : 'Prêt à s’agrandir dès que la demande remontera.') : `Pour grandir : ${req.reason}.`));
    }
  } else {
    const z = ZONE_OF[w.s.zone[i] as Zone];
    if (z) sub = `Parcelle ${ZONE_NAMES[z].toLowerCase()} libre`;
    if (w.s.road[i]) sub = w.isWater(x, y) ? 'Pont' : 'Route';
    if (z && !w.s.road[i]) {
      const req = levelRequirement(w, z, x, y, 1);
      rows.push(h('p', { class: 'next' }, !w.accessComp(x, y, 1) ? 'Aucune route à moins de 2 cases : rien ne poussera ici.' : w.demand[z] <= 0 ? 'La demande est nulle : rien ne pousse pour l’instant.' : req.ok ? 'Un bâtiment va bientôt pousser.' : `Bloqué : ${req.reason}.`));
    }
  }
  if (w.isLand(x, y)) {
    rows.push(row('Valeur foncière', pct(w.land[i]!), w.land[i]! >= 0.56 ? 'pos' : ''));
    rows.push(row('Pollution', pct(w.pollution[i]!), w.pollution[i]! > 0.3 ? 'neg' : ''));
    if (w.crime[i]! > 0.02) rows.push(row('Délinquance', pct(w.crime[i]!), w.crime[i]! > 0.2 ? 'neg' : ''));
    const cov = (['ecole', 'sante', 'police', 'feu', 'parc', 'culture'] as const).filter((k) => w.cover[k][i]! > 0);
    const names: Record<string, string> = { ecole: 'école', sante: 'santé', police: 'police', feu: 'pompiers', parc: 'loisirs', culture: 'culture' };
    rows.push(row('Services', cov.length ? cov.map((k) => names[k]).join(', ') : 'aucun'));
  }
  const demolish = b
    ? h('button', {
        class: 'btn danger',
        testid: 'demolish',
        onclick: () => {
          const r = bulldozeRect(w, b.x, b.y, b.x, b.y);
          app.sfx(r.ok ? 'bulldoze' : 'error');
          close();
        },
      }, 'Démolir')
    : null;
  return h(
    'aside',
    { class: 'inspector open', testid: 'panel' },
    h('header', {}, h('div', {}, h('p', { class: 'kicker' }, referenceParcelle(x, y, MAP_SIZE)), h('h3', {}, title), sub ? h('p', {}, sub) : null), h('button', { class: 'x', testid: 'panel-close', html: ICON.close, onclick: close })),
    h('div', { class: 'rows' }, ...rows),
    demolish,
  );
}
