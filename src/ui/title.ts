import { Terrain } from '../core/constants';
import { generateTerrain, MAPS } from '../core/mapgen';
import type { Difficulty, MapId } from '../core/state';
import type { NewGameOptions } from '../core/sim';
import { CHAPTERS } from '../data/chapters';
import type { App } from '../game/app';
import { pastille, planSvg, ROSE } from './cadastre';
import { h, fmt } from './dom';
import { dateLabel } from './hud';

const CITY_NAMES = ['Kevhavre', 'Port-Lumière', 'Belcanal', 'Saint-Delta', 'Mirabelle-sur-Mer', 'Azurine', 'Clairport', 'Villeflot'];

/**
 * Ville fondée sans formulaire : le delta, la difficulté prévue (Équilibrée), un nom de ville tiré au sort.
 * C'est aussi ce que le formulaire propose d'emblée. `?seed=…` dans l'adresse fixe la carte (parcours reproductibles).
 */
export function defaultFoundation(random: () => number = Math.random, search: string = typeof location === 'undefined' ? '' : location.search): NewGameOptions {
  const forced = Number(new URLSearchParams(search).get('seed'));
  const seed = Number.isInteger(forced) && forced > 0 ? forced : Math.floor(random() * 1e6);
  return { seed, mapId: 'delta', difficulty: 'normal', cityName: CITY_NAMES[Math.floor(random() * CITY_NAMES.length)]! };
}

export function titleScreen(app: App, actions: { newGame(): void; load(): void; options(): void }): HTMLElement {
  const auto = app.slots().find((s) => s.slot === 'auto')?.info;
  const resume = auto ? `${auto.city} · ${CHAPTERS[auto.chapter]?.rank ?? ''} · ${fmt(auto.pop)} hab. · ${dateLabel(auto.day)}` : '';
  // Un seul gros bouton, sous le pouce : reprendre la ville en cours, sinon en fonder une en un toucher
  // (le delta, difficulté prévue). Le choix du site reste à côté, en bouton discret.
  const main = auto
    ? h('button', { class: 'btn big principal', testid: 'continue', onclick: () => app.loadSlot('auto') }, h('span', {}, 'Rouvrir le plan'), h('small', {}, resume))
    : h('button', { class: 'btn big principal', testid: 'found-now', onclick: () => app.startNew(defaultFoundation()) }, 'Fonder ma ville');
  // La feuille de plan : extrait parcellaire, rose des vents, et le titre dans son cartouche (en bas à gauche, comme sur un vrai plan).
  const cle = (trame: Parameters<typeof pastille>[0], testid: string, label: string, onclick: () => void): HTMLElement => {
    const b = h('button', { class: 'btn quiet cle', testid, onclick }, h('span', {}, label));
    b.insertAdjacentHTML('afterbegin', pastille(trame));
    return b;
  };
  return h(
    'div',
    { class: 'title-screen home', testid: 'title' },
    h(
      'div',
      { class: 'feuille' },
      h(
        'div',
        { class: 'feuille-cadre' },
        h('div', { class: 'feuille-plan', html: planSvg() }, h('span', { class: 'rose', html: ROSE })),
        h(
          'div',
          { class: 'cartouche' },
          h('p', { class: 'kicker' }, 'Plan cadastral · Feuille n° 1'),
          h('h1', {}, 'Kev', h('em', {}, 'havre')),
          h('p', { class: 'tagline' }, 'Du premier chemin de terre au Grand Phare\u00a0: bâtis une métropole sur le delta.'),
          h('p', { class: 'echelle' }, h('i', {}), h('span', {}, 'Échelle 1 : 2 500')),
        ),
      ),
    ),
    h('div', { class: 'title-main' }, main),
    h(
      'div',
      { class: 'title-more legende' },
      h('p', { class: 'legende-titre' }, 'Légende'),
      cle('borne', 'new-game', auto ? 'Nouvelle ville' : 'Choisir mon site', actions.newGame),
      cle('feuille', 'load-game', 'Archives', actions.load),
      cle('eau', 'title-options', 'Options', actions.options),
    ),
    h('p', { class: 'credits' }, 'Levé par Kevin Creations · 2026'),
  );
}

function drawMapPreview(c: HTMLCanvasElement, mapId: MapId, seed: number): void {
  const t = generateTerrain(seed, mapId, 64);
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const col: Record<number, string> = { [Terrain.Deep]: '#2d5f9a', [Terrain.Water]: '#6f96c4', [Terrain.Sand]: '#f1e6c8', [Terrain.Grass]: '#d3dba6', [Terrain.Forest]: '#9db67f', [Terrain.Hill]: '#cdb486' };
  ctx.fillStyle = '#2d5f9a';
  ctx.fillRect(0, 0, c.width, c.height);
  const s = c.width / 128;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      ctx.fillStyle = col[t[y * 64 + x]!]!;
      const sx = c.width / 2 + (x - y) * s;
      const sy = 4 + (x + y) * s * 0.5;
      ctx.fillRect(sx - s, sy, s * 2, s);
    }
  }
}

export function newGameScreen(app: App, onBack: () => void): HTMLElement {
  const base = defaultFoundation();
  let map: MapId = base.mapId;
  let diff: Difficulty = base.difficulty;
  const seed = base.seed;
  const name = h('input', { type: 'text', maxlength: 28, value: base.cityName, testid: 'city-name', 'aria-label': 'Nom de la ville' });
  const mapBtns = MAPS.map((m) => {
    const c = h('canvas', { width: 256, height: 136 });
    drawMapPreview(c, m.id, seed);
    const b = h('button', { class: `map-card ${m.id === map ? 'on' : ''}`, testid: `map-${m.id}`, onclick: () => ((map = m.id), sync()) }, c, h('strong', {}, m.name), h('span', {}, m.desc));
    b.dataset.id = m.id;
    return b;
  });
  const diffs: { id: Difficulty; name: string; desc: string }[] = [
    { id: 'facile', name: 'Douce', desc: 'Caisses pleines, peu d’incendies.' },
    { id: 'normal', name: 'Équilibrée', desc: 'L’expérience prévue.' },
    { id: 'exigeant', name: 'Exigeante', desc: 'Chaque florin compte.' },
  ];
  const diffBtns = diffs.map((d) => {
    const b = h('button', { class: `diff ${d.id === diff ? 'on' : ''}`, testid: `diff-${d.id}`, onclick: () => ((diff = d.id), sync()) }, h('strong', {}, d.name), h('span', {}, d.desc));
    b.dataset.id = d.id;
    return b;
  });
  const sync = (): void => {
    app.sfx('click');
    for (const b of mapBtns) b.classList.toggle('on', b.dataset.id === map);
    for (const b of diffBtns) b.classList.toggle('on', b.dataset.id === diff);
  };
  return h(
    'div',
    { class: 'title-screen' },
    h(
      'div',
      { class: 'title-card wide', testid: 'newgame' },
      h('header', { class: 'found-head' }, h('div', {}, h('p', { class: 'kicker' }, 'Acte de fondation'), h('h2', {}, 'Fonder une ville')), h('button', { class: 'btn ghost', testid: 'newgame-back', onclick: onBack }, 'Retour')),
      h('label', { class: 'field' }, h('span', {}, 'Nom de la ville'), name),
      h('h3', {}, 'Le site'),
      h('div', { class: 'maps' }, ...mapBtns),
      h('h3', {}, 'Difficulté'),
      h('div', { class: 'diffs' }, ...diffBtns),
      // Toujours à l'écran, même sur un petit téléphone : la ville se fonde en deux touchers.
      h('div', { class: 'row found-go' }, h('button', { class: 'btn big', testid: 'start', onclick: () => app.startNew({ seed, mapId: map, difficulty: diff, cityName: name.value }) }, 'Poser la première pierre')),
    ),
  );
}
