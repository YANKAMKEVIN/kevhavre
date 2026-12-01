import { Zone } from '../core/constants';
import { monthlyBudget } from '../core/economy';
import { objectiveStatus } from '../core/objectives';
import { CHAPTERS } from '../data/chapters';
import type { App } from '../game/app';
import { toolId, type Tool } from '../game/tools';
import { MONTH_NAMES } from '../core/constants';
import { h, money, fmt } from './dom';
import { ICON } from './icons';

export interface HudRefs {
  root: HTMLElement;
  top: HTMLElement;
  rank: HTMLElement;
  city: HTMLElement;
  date: HTMLElement;
  money: HTMLElement;
  delta: HTMLElement;
  pop: HTMLElement;
  happy: HTMLElement;
  rci: { res: HTMLElement; com: HTMLElement; ind: HTMLElement };
  speeds: HTMLButtonElement[];
  tools: Map<string, HTMLButtonElement>;
  goals: HTMLElement;
  goalsList: HTMLElement;
  goalsTitle: HTMLElement;
  hint: HTMLElement;
  power: HTMLElement;
  water: HTMLElement;
}

export function dateLabel(day: number): string {
  const m = Math.floor(day / 30);
  return `${MONTH_NAMES[m % 12]} an ${Math.floor(m / 12) + 1}`;
}

/** Construit la barre du haut, le dock d'outils et la carte d'objectifs. */
export function buildHud(app: App, actions: { openBuild(): void; openViews(): void; openBudget(): void; openMenu(): void; openJournal(): void; toggleGoals(): void }): HudRefs {
  const bar = (cls: string): HTMLElement => h('span', { class: `bar ${cls}` }, h('i'));
  const rci = { res: bar('r'), com: bar('c'), ind: bar('i') };
  // La demande ne tient pas à la seule couleur : chaque barre porte son initiale.
  const col = (b: HTMLElement, letter: string): HTMLElement => h('span', { class: 'rci-col' }, b, h('small', {}, letter));
  const speeds = [ICON.pause, ICON.play, ICON.fast, ICON.faster].map((ic, i) =>
    h('button', { class: 'speed', testid: `speed-${i}`, title: ['Pause', 'Vitesse normale', 'Rapide', 'Très rapide'][i]!, html: ic, onclick: () => (app.sfx('click'), app.setSpeed(i)) }),
  );
  const refs = {
    rank: h('span', { class: 'rank' }),
    city: h('span', { class: 'city', testid: 'city' }),
    date: h('span', { class: 'date', testid: 'date' }),
    money: h('b', { testid: 'money' }),
    delta: h('small'),
    pop: h('b', { testid: 'pop' }),
    happy: h('b', { testid: 'happy' }),
    power: h('span', { class: 'util', title: 'Électricité produite / consommée' }),
    water: h('span', { class: 'util', title: 'Eau produite / consommée' }),
  };
  const top = h(
    'header',
    { class: 'top', testid: 'topbar' },
    h('div', { class: 'id' }, refs.rank, h('div', {}, refs.city, refs.date)),
    h(
      'div',
      { class: 'stats' },
      h('button', { class: 'stat money', title: 'Trésorerie (ouvrir le budget)', onclick: actions.openBudget, html: ICON.coin }, h('span', {}, refs.money, refs.delta)),
      h('div', { class: 'stat', title: 'Habitants', html: ICON.people }, refs.pop),
      h('div', { class: 'stat', title: 'Bonheur', html: ICON.smile }, refs.happy),
      h('div', { class: 'stat utils' }, refs.power, refs.water),
      h('div', { class: 'rci', title: 'Demande : habitat (H), commerces (C), industrie (I)', testid: 'rci' }, col(rci.res, 'H'), col(rci.com, 'C'), col(rci.ind, 'I')),
    ),
    h('div', { class: 'speeds' }, ...speeds, h('button', { class: 'menu-btn', testid: 'menu', title: 'Menu', html: ICON.menu, onclick: actions.openMenu })),
  );

  const tools = new Map<string, HTMLButtonElement>();
  const tb = (id: string, label: string, icon: string, tool: Tool | null, onClick?: () => void, cls = ''): HTMLButtonElement => {
    const b = h('button', {
      class: `tool ${cls}`,
      testid: `tool-${id}`,
      title: label,
      onclick: () => {
        app.sfx('click');
        if (onClick) onClick();
        else if (tool) app.setTool(app.tool.kind !== 'inspect' && toolId(app.tool) === toolId(tool) ? { kind: 'inspect' } : tool);
      },
    });
    b.innerHTML = `${icon}<span>${label}</span>`;
    tools.set(id, b);
    return b;
  };
  const dock = h(
    'nav',
    { class: 'dock', testid: 'dock' },
    tb('inspect', 'Explorer', ICON.inspect, { kind: 'inspect' }),
    tb('road', 'Route', ICON.road, { kind: 'road' }),
    tb('res', 'Habitat', ICON.res, { kind: 'zone', zone: Zone.Res }, undefined, 'z-res'),
    tb('com', 'Commerce', ICON.com, { kind: 'zone', zone: Zone.Com }, undefined, 'z-com'),
    tb('ind', 'Industrie', ICON.ind, { kind: 'zone', zone: Zone.Ind }, undefined, 'z-ind'),
    tb('build', 'Bâtir', ICON.build, null, actions.openBuild, 'accent'),
    tb('bulldoze', 'Démolir', ICON.bulldoze, { kind: 'bulldoze' }),
    h('span', { class: 'sep' }),
    tb('views', 'Vues', ICON.views, null, actions.openViews),
    tb('budget', 'Budget', ICON.budget, null, actions.openBudget),
    tb('journal', 'Gazette', ICON.journal, null, actions.openJournal),
  );
  const goalsTitle = h('div', { class: 'goals-title' });
  const goalsList = h('ul');
  const goals = h('aside', { class: 'goals', testid: 'goals' }, h('button', { class: 'goals-head', onclick: actions.toggleGoals }, h('span', { html: ICON.goals }), goalsTitle), goalsList);
  const hint = h('div', { class: 'hint', testid: 'hint' });
  const root = h('div', { class: 'hud' }, top, goals, hint, dock);
  return { root, top, ...refs, rci, speeds, tools, goals, goalsList, goalsTitle, hint };
}

export function updateHud(app: App, r: HudRefs): void {
  const w = app.world;
  const st = w.stats;
  const ch = CHAPTERS[w.s.chapter]!;
  r.rank.textContent = w.s.victory ? 'Métropole' : ch.rank;
  r.city.textContent = w.s.cityName;
  r.date.textContent = dateLabel(w.s.day);
  r.money.textContent = money(w.s.money);
  r.money.classList.toggle('neg', w.s.money < 0);
  const b = monthlyBudget(w);
  const net = b.income - b.expenses;
  r.delta.textContent = `${net >= 0 ? '+' : ''}${fmt(net)}/mois`;
  r.delta.className = net >= 0 ? 'pos' : 'neg';
  r.pop.textContent = fmt(st.pop);
  r.happy.textContent = `${st.happy} %`;
  r.happy.className = st.happy >= 60 ? 'pos' : st.happy < 40 ? 'neg' : '';
  r.power.innerHTML = `${ICON.bolt}<em class="${st.powerSupply < st.powerDemand ? 'neg' : ''}">${fmt(st.powerDemand)}/${fmt(st.powerSupply)}</em>`;
  r.water.innerHTML = `${ICON.drop}<em class="${st.waterSupply < st.waterDemand ? 'neg' : ''}">${fmt(st.waterDemand)}/${fmt(st.waterSupply)}</em>`;
  for (const k of ['res', 'com', 'ind'] as const) {
    const v = w.demand[k];
    const el = r.rci[k].firstElementChild as HTMLElement;
    el.style.height = `${Math.abs(v) * 50}%`;
    el.style.bottom = v >= 0 ? '50%' : `${50 - Math.abs(v) * 50}%`;
    el.classList.toggle('neg', v < 0);
  }
  r.speeds.forEach((s, i) => s.classList.toggle('on', i === app.speed));
  const id = toolId(app.tool);
  for (const [k, b2] of r.tools) b2.classList.toggle('on', k === id || (k === 'build' && id.startsWith('build-')));
  r.goalsTitle.innerHTML = w.s.victory ? '<b>Métropole</b> · mode libre' : `<b>${ch.rank}</b> · ${ch.title}`;
  const items = objectiveStatus(w);
  const sig = items.map((o) => `${o.done}${Math.round(o.progress * 20)}`).join('|') + w.s.chapter + String(w.s.victory);
  if (r.goalsList.dataset.sig !== sig) {
    r.goalsList.dataset.sig = sig;
    r.goalsList.replaceChildren(
      ...(w.s.victory
        ? [h('li', { class: 'done' }, h('span', { class: 'chk', html: ICON.check }), 'Le Grand Phare veille sur Kevhavre')]
        : items.map((o) =>
            h('li', { class: o.done ? 'done' : '' }, h('span', { class: 'chk', html: o.done ? ICON.check : '' }), h('span', { class: 'txt' }, o.text, o.done || o.progress <= 0 ? null : h('span', { class: 'prog' }, h('i', { style: `width:${Math.round(o.progress * 100)}%` })))),
          )),
    );
  }
}
