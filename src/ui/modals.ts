import { isUnlocked } from '../core/commands';
import { nextReward, performanceLine, rankTitle, unlockedAt, VICTORY_TITLE, type Feat } from '../core/praise';
import { LOAN_AMOUNT, LOAN_MONTHLY, monthlyBudget } from '../core/economy';
import { repayLoan, setTax, takeLoan } from '../core/commands';
import { BUILDINGS, CATEGORIES, PLACEABLE, type Category, type PlaceableType } from '../data/buildings';
import { CHAPTERS } from '../data/chapters';
import type { App } from '../game/app';
import type { Overlay } from '../render/renderer';
import { pastille, type Trame } from './cadastre';
import { dateLabel } from './hud';
import { h, money, fmt } from './dom';
import { ICON } from './icons';

/** Fenêtre modale générique. */
export function modal(id: string, title: string, body: HTMLElement, onClose: () => void, cls = ''): HTMLElement {
  return h(
    'div',
    { class: `modal-wrap ${cls}`, testid: `modal-${id}`, onclick: (e: Event) => e.target === e.currentTarget && onClose() },
    h('section', { class: 'modal', role: 'dialog', 'aria-label': title }, h('header', {}, h('h2', {}, title), h('button', { class: 'x', testid: 'modal-close', title: 'Fermer', html: ICON.close, onclick: onClose })), body),
  );
}

export function buildDrawer(app: App, cat: Category, pick: (t: PlaceableType) => void, setCat: (c: Category) => void, close: () => void): HTMLElement {
  const w = app.world;
  const tabs = h(
    'div',
    { class: 'tabs' },
    ...CATEGORIES.map((c) => h('button', { class: c.id === cat ? 'on' : '', testid: `tab-${c.id}`, onclick: () => setCat(c.id) }, c.name)),
  );
  const cards = PLACEABLE.filter((t) => BUILDINGS[t].cat === cat).map((t) => {
    const d = BUILDINGS[t];
    const unlocked = isUnlocked(w, t);
    const built = d.unique && w.count(t) > 0;
    const afford = w.s.money >= d.cost;
    const meta: string[] = [];
    if (d.power > 0) meta.push(`⚡ +${d.power}`);
    if (d.water > 0) meta.push(`💧 +${d.water}`);
    if (d.radius && d.cover) meta.push(`rayon ${d.radius}`);
    meta.push(`${d.size}×${d.size}`);
    return h(
      'button',
      {
        class: `bcard${unlocked ? '' : ' locked'}${afford ? '' : ' poor'}${built ? ' built' : ''}`,
        testid: `bcard-${t}`,
        disabled: !unlocked || built,
        onclick: () => pick(t),
      },
      h('canvas', { class: 'thumb', 'data-type': t, width: 120, height: 96 }),
      h('strong', {}, d.name),
      // Jamais la couleur seule : un prix hors de portée le dit aussi en toutes lettres.
      h('span', { class: 'cost' }, unlocked ? (built ? 'Déjà bâti' : afford ? money(d.cost) : `${money(d.cost)} · trop cher`) : `Au rang ${CHAPTERS[d.tier]?.rank}`),
      h('span', { class: 'meta' }, meta.join(' · ')),
      h('span', { class: 'desc' }, d.desc),
    );
  });
  return h('div', { class: 'drawer', testid: 'drawer' }, h('div', { class: 'drawer-head' }, tabs, h('button', { class: 'x', testid: 'drawer-close', html: ICON.close, onclick: close })), h('div', { class: 'cards' }, ...cards));
}

const VIEWS: { id: Overlay; name: string; desc: string }[] = [
  { id: 'none', name: 'Ville', desc: 'Vue normale' },
  { id: 'land', name: 'Valeur foncière', desc: 'Les beaux quartiers deviennent des tours' },
  { id: 'power', name: 'Électricité', desc: 'Circule par les routes' },
  { id: 'water', name: 'Eau', desc: 'Circule par les routes' },
  { id: 'pollution', name: 'Pollution', desc: 'Usines, centrales, trafic' },
  { id: 'crime', name: 'Délinquance', desc: 'Les commissariats la réduisent' },
  { id: 'feu', name: 'Pompiers', desc: 'Zones protégées des incendies' },
  { id: 'ecole', name: 'Éducation', desc: 'Écoles et université' },
  { id: 'sante', name: 'Santé', desc: 'Hôpitaux' },
  { id: 'police', name: 'Police', desc: 'Commissariats' },
  { id: 'parc', name: 'Loisirs', desc: 'Jardins, places, stade' },
  { id: 'culture', name: 'Culture', desc: 'Musées, opéra, phare' },
];

export function viewsPanel(current: Overlay, pick: (o: Overlay) => void): HTMLElement {
  return h('div', { class: 'views' }, ...VIEWS.map((v) => h('button', { class: v.id === current ? 'on' : '', testid: `view-${v.id}`, onclick: () => pick(v.id) }, h('strong', {}, v.name), h('span', {}, v.desc))));
}

export function budgetPanel(app: App, refresh: () => void): HTMLElement {
  const w = app.world;
  const b = monthlyBudget(w);
  const line = (label: string, v: number, neg = false): HTMLElement => h('div', { class: 'line' }, h('span', {}, label), h('b', { class: neg ? 'neg' : 'pos' }, `${neg ? '−' : '+'}${fmt(v)} ƒ`));
  const slider = (k: 'res' | 'com' | 'ind', label: string): HTMLElement => {
    const out = h('b', {}, `${w.s.taxes[k]} %`);
    const input = h('input', { type: 'range', min: 0, max: 20, step: 1, value: w.s.taxes[k], testid: `tax-${k}` });
    input.addEventListener('input', () => {
      setTax(w, k, Number(input.value));
      refresh();
    });
    return h('label', { class: 'tax' }, h('span', {}, label), input, out);
  };
  const net = b.income - b.expenses;
  const chart = h('canvas', { class: 'chart', width: 560, height: 150 });
  drawChart(chart, app);
  const loan = w.s.loan
    ? h('div', { class: 'loan' }, h('span', {}, `Emprunt : reste ${fmt(w.s.loan.remaining)} ƒ (${fmt(w.s.loan.monthly)} ƒ/mois)`), h('button', { class: 'btn', testid: 'repay', onclick: () => (repayLoan(w).ok ? app.sfx('coin') : app.sfx('error'), refresh()) }, 'Rembourser'))
    : h('div', { class: 'loan' }, h('span', {}, `La banque du delta prête ${fmt(LOAN_AMOUNT)} ƒ, remboursés ${fmt(LOAN_MONTHLY)} ƒ par mois pendant 5 ans.`), h('button', { class: 'btn', testid: 'loan', onclick: () => (takeLoan(w), app.sfx('coin'), refresh()) }, 'Emprunter'));
  return h(
    'div',
    { class: 'budget' },
    h('div', { class: 'cols' }, h('div', {}, h('h3', {}, 'Recettes du mois'), line('Impôts des habitants', b.taxRes), line('Impôts des commerces', b.taxCom), line('Impôts de l’industrie', b.taxInd)), h('div', {}, h('h3', {}, 'Dépenses du mois'), line('Entretien des équipements', b.upkeepBuildings, true), line('Entretien des routes', b.upkeepRoads, true), line('Administration', b.admin, true), b.loan ? line('Remboursement', b.loan, true) : null)),
    h('div', { class: `net ${net >= 0 ? 'pos' : 'neg'}` }, h('span', {}, 'Solde prévu'), h('b', { testid: 'net' }, `${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))} ƒ / mois`)),
    h('h3', {}, 'Impôts'),
    h('p', { class: 'small' }, 'Au-delà de 9 %, la demande baisse et les habitants grognent. En dessous, la ville attire mais les caisses souffrent.'),
    slider('res', 'Habitants'),
    slider('com', 'Commerces'),
    slider('ind', 'Industrie'),
    loan,
    h('h3', {}, 'Historique'),
    chart,
  );
}

function drawChart(c: HTMLCanvasElement, app: App): void {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const hist = app.world.s.history.slice(-60);
  ctx.clearRect(0, 0, c.width, c.height);
  if (hist.length < 2) {
    ctx.fillStyle = '#5c554a';
    ctx.font = '14px Manrope, sans-serif';
    ctx.fillText('L’historique apparaîtra au fil des mois.', 16, 80);
    return;
  }
  const series: [string, (r: (typeof hist)[number]) => number][] = [
    ['#2d5f9a', (r) => r.pop],
    ['#b5523a', (r) => r.money],
  ];
  for (const [col, f] of series) {
    const vals = hist.map(f);
    const lo = Math.min(0, ...vals);
    const hi = Math.max(1, ...vals);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = 10 + (i / (vals.length - 1)) * (c.width - 20);
      const y = c.height - 14 - ((v - lo) / (hi - lo)) * (c.height - 30);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  ctx.font = '13px Manrope, sans-serif';
  ctx.fillStyle = '#24507f';
  ctx.fillText('Habitants', 14, 16);
  ctx.fillStyle = '#983f28';
  ctx.fillText('Trésorerie', 100, 16);
}

export function journalPanel(app: App): HTMLElement {
  const log = [...app.world.s.log].reverse().slice(0, 60);
  return h('div', { class: 'journal' }, h('p', { class: 'small' }, 'La Gazette du Delta, édition du ' + dateLabel(app.world.s.day)), h('ul', {}, ...log.map((e) => h('li', { class: e.kind }, h('time', {}, dateLabel(e.day)), h('span', {}, e.text)))));
}

/** Une entrée du menu : sa pastille de légende (SVG statique), puis son libellé. */
function entree(cls: string, trame: Trame, testid: string, label: string, onclick: () => void): HTMLElement {
  const b = h('button', { class: cls, testid, onclick }, h('span', {}, label));
  b.insertAdjacentHTML('afterbegin', pastille(trame));
  return b;
}

export function menuPanel(app: App, actions: { resume(): void; saves(): void; options(): void; help(): void; title(): void }): HTMLElement {
  return h(
    'div',
    { class: 'menu-list' },
    h('button', { class: 'btn big', testid: 'resume', onclick: actions.resume }, 'Reprendre'),
    entree('btn', 'feuille', 'open-save', 'Sauvegardes', actions.saves),
    entree('btn', 'eau', 'open-options', 'Options', actions.options),
    entree('btn', 'bati', 'open-help', 'Comment jouer', actions.help),
    entree('btn ghost', 'borne', 'to-title', 'Écran titre', actions.title),
    h('p', { class: 'small' }, app.store.persistent ? 'Sauvegarde automatique tous les trois mois.' : 'Stockage bloqué : la partie ne survivra pas à la fermeture de l’onglet.'),
  );
}

export function savesPanel(app: App, mode: 'save' | 'load', after: () => void): HTMLElement {
  const rows = app.slots().map(({ slot, info }) => {
    const label = slot === 'auto' ? 'Sauvegarde automatique' : `Emplacement ${slot}`;
    const desc = info ? `${info.city} · ${CHAPTERS[info.chapter]?.rank ?? ''} · ${fmt(info.pop)} hab. · ${dateLabel(info.day)}` : 'Vide';
    const canSave = mode === 'save' && slot !== 'auto';
    return h(
      'div',
      { class: 'slot' },
      h('div', {}, h('strong', {}, label), h('span', {}, desc)),
      canSave ? h('button', { class: 'btn', testid: `save-${slot}`, onclick: () => (app.saveTo(slot) && (app.sfx('coin'), app.ui.toast('Partie sauvegardée.', 'bon')), after()) }, 'Sauvegarder') : null,
      info ? h('button', { class: 'btn ghost', testid: `load-${slot}`, onclick: () => app.loadSlot(slot) && after() }, 'Charger') : null,
    );
  });
  return h('div', { class: 'saves' }, ...rows);
}

export function optionsPanel(app: App): HTMLElement {
  const o = app.options;
  const range = (label: string, key: 'music' | 'sfx'): HTMLElement => {
    const i = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: o[key], testid: `opt-${key}` });
    i.addEventListener('input', () => app.setOptions({ [key]: Number(i.value) }));
    return h('label', { class: 'opt' }, h('span', {}, label), i);
  };
  const check = (label: string, key: 'autosave' | 'tutorial' | 'dayCycle'): HTMLElement => {
    const i = h('input', { type: 'checkbox', testid: `opt-${key}` });
    i.checked = o[key];
    i.addEventListener('change', () => app.setOptions({ [key]: i.checked }));
    return h('label', { class: 'opt check' }, i, h('span', {}, label));
  };
  const q = h('select', { testid: 'opt-quality' }, ...['auto', 'basse', 'moyenne', 'haute'].map((v) => h('option', { value: v, selected: o.quality === v }, v[0]!.toUpperCase() + v.slice(1))));
  q.addEventListener('change', () => app.setOptions({ quality: q.value as typeof o.quality }));
  return h('div', { class: 'options' }, range('Musique', 'music'), range('Effets sonores', 'sfx'), h('label', { class: 'opt' }, h('span', {}, 'Qualité graphique'), q), check('Cycle jour et nuit', 'dayCycle'), check('Conseils du tutoriel', 'tutorial'), check('Sauvegarde automatique', 'autosave'));
}

export function helpPanel(): HTMLElement {
  const p = (t: string): HTMLElement => h('p', {}, t);
  return h(
    'div',
    { class: 'help' },
    h('h3', {}, 'Les bases'),
    p('Trace des routes, puis zone le long : vert pour l’habitat, bleu pour les commerces, ocre pour l’industrie. Les bâtiments poussent tout seuls si la demande est là (les trois barres en haut).'),
    p('L’électricité et l’eau circulent par les routes. Une éolienne et une pompe au bord de l’eau suffisent pour démarrer.'),
    h('h3', {}, 'Faire grandir la ville'),
    p('Les maisons deviennent des immeubles (école et eau courante), puis des tours (hôpital et beau quartier). Jardins, places et musées font monter la valeur foncière ; la pollution la fait chuter. Éloigne l’industrie des habitations.'),
    p('Chaque rang débloque de nouveaux équipements. Le but : une métropole de 10 000 habitants et le Grand Phare sur la côte.'),
    h('h3', {}, 'Commandes'),
    p('Glisser : déplacer la carte (ou tracer avec un outil). Deux doigts ou molette : zoomer. Clavier : R route, 1 2 3 zones, B démolir, Espace pause, Échap annuler.'),
  );
}

/** Range les éléments d'une célébration en file : le i-ième arrive après i × 300 ms (voir `.file` dans le style). */
function queue(...items: (HTMLElement | null)[]): HTMLElement[] {
  const shown = items.filter((el): el is HTMLElement => el !== null);
  shown.forEach((el, i) => el.style.setProperty('--i', String(i)));
  return shown;
}

/** Carte postale de chapitre : une photo de la ville prise au moment du passage de rang. */
export function postcardPanel(feat: Feat, seed: number, photo: string, city: string, onGo: () => void): HTMLElement {
  const ch = CHAPTERS[feat.chapter]!;
  const unlocked = unlockedAt(feat.chapter);
  const [figure, ...lines] = queue(
    h('figure', {}, h('img', { src: photo, alt: `Vue de ${city}` }), h('figcaption', {}, h('span', { class: 'stamp' }, ch.rank), `Souvenir de ${city}`)),
    h('p', { class: 'kicker', testid: 'surtitre' }, rankTitle(seed, feat.chapter)),
    h('h3', {}, ch.title),
    h('p', { class: 'feat', testid: 'exploit' }, performanceLine(feat)),
    h('p', {}, ch.intro),
    unlocked.length ? h('p', { class: 'unlocks' }, h('b', {}, 'Débloqué : '), unlocked.join(', ')) : null,
    h('p', { class: 'next-reward', testid: 'suite' }, nextReward(feat)),
  );
  // Le bouton est là tout de suite : la fête ne bloque jamais la main.
  return h('div', { class: 'postcard file', testid: 'postcard' }, figure, h('div', { class: 'pc-text' }, ...lines, h('button', { class: 'btn big', testid: 'chapter-go', onclick: onGo }, 'Au travail !')));
}

export function victoryPanel(app: App, photo: string, onFree: () => void, onTitle: () => void): HTMLElement {
  const w = app.world;
  const s = w.s.stats;
  const years = (w.s.day / 360).toFixed(1).replace('.', ',');
  const feat: Feat = { chapter: w.s.chapter, day: w.s.day, pop: w.stats.pop, happy: w.stats.happy, victory: true };
  return h(
    'div',
    { class: 'victory file', testid: 'victory' },
    ...queue(
      h('figure', {}, h('img', { src: photo, alt: 'La métropole' })),
      h('p', { class: 'kicker', testid: 'surtitre' }, VICTORY_TITLE),
      h('h3', {}, `${w.s.cityName}, métropole des canaux`),
      h('p', { class: 'feat', testid: 'exploit' }, performanceLine(feat)),
      h('div', { class: 'vstats' }, h('div', {}, h('b', {}, fmt(w.stats.pop)), h('span', {}, 'habitants')), h('div', {}, h('b', {}, years), h('span', {}, 'années de mandat')), h('div', {}, h('b', {}, `${w.stats.happy} %`), h('span', {}, 'de bonheur')), h('div', {}, h('b', {}, fmt(s.firesPut)), h('span', {}, 'incendies maîtrisés'))),
      h('p', { class: 'next-reward', testid: 'suite' }, nextReward(feat)),
    ),
    h('div', { class: 'row' }, h('button', { class: 'btn big', testid: 'free-play', onclick: onFree }, 'Continuer à bâtir'), h('button', { class: 'btn ghost', onclick: onTitle }, 'Écran titre')),
  );
}

export function isPlaceable(t: string): t is PlaceableType {
  return (PLACEABLE as readonly string[]).includes(t);
}
