import type { World } from '../core/world';

export interface Objective {
  id: string;
  text: string;
  check: (w: World) => boolean;
  /** Progression affichée (0..1). */
  progress?: (w: World) => number;
}

export interface Chapter {
  title: string;
  rank: string;
  intro: string;
  postcard: string;
  objectives: Objective[];
}

const pop = (n: number): Objective => ({
  id: `pop${n}`,
  text: `Atteindre ${n.toLocaleString('fr-FR')} habitants`,
  check: (w) => w.stats.pop >= n,
  progress: (w) => Math.min(1, w.stats.pop / n),
});
const has = (type: Parameters<World['count']>[0], text: string): Objective => ({ id: `has-${type}`, text, check: (w) => w.count(type) > 0 });

export const CHAPTERS: readonly Chapter[] = [
  {
    title: 'Les premières maisons',
    rank: 'Hameau',
    intro: 'Le delta est vierge. Tracez une route, zonez quelques maisons, et donnez-leur de l’électricité et de l’eau : elles circulent par les routes.',
    postcard: 'art/chapitre1.webp',
    objectives: [
      has('eolienne', 'Faire tourner une éolienne'),
      has('pompe', 'Pomper l’eau du delta'),
      { id: 'com3', text: 'Ouvrir 3 commerces', check: (w) => w.zoneCount('com') >= 3, progress: (w) => Math.min(1, w.zoneCount('com') / 3) },
      pop(120),
    ],
  },
  {
    title: 'Le village prend forme',
    rank: 'Village',
    intro: 'Les familles affluent. Il leur faut une école pour que les maisons deviennent des immeubles, et des pompiers avant le premier incendie.',
    postcard: 'art/chapitre2.webp',
    objectives: [
      has('ecole', 'Construire une école'),
      has('pompiers', 'Ouvrir une caserne de pompiers'),
      { id: 'lvl2', text: 'Voir s’élever 5 immeubles (niveau 2)', check: (w) => w.s.buildings.filter((b) => b.type === 'res' && b.level >= 2).length >= 5, progress: (w) => Math.min(1, w.s.buildings.filter((b) => b.type === 'res' && b.level >= 2).length / 5) },
      { id: 'budget', text: 'Finir un mois avec un budget positif', check: (w) => w.s.lastIncome > w.s.lastExpenses && w.s.day > 30 },
      pop(500),
    ],
  },
  {
    title: 'Le bourg et son port',
    rank: 'Bourg',
    intro: 'Kevhavre devient un bourg. Ouvrez-le sur la mer avec un port de commerce et soignez vos habitants.',
    postcard: 'art/chapitre3.webp',
    objectives: [
      has('port', 'Ouvrir le port de commerce'),
      has('hopital', 'Construire un hôpital'),
      { id: 'happy55', text: 'Bonheur d’au moins 55 %', check: (w) => w.stats.happy >= 55, progress: (w) => Math.min(1, w.stats.happy / 55) },
      pop(1600),
    ],
  },
  {
    title: 'La ville des savoirs',
    rank: 'Ville',
    intro: 'Une vraie ville, avec ses étudiants et ses musées. Gardez l’air respirable : la fumée fait fuir les familles.',
    postcard: 'art/chapitre4.webp',
    objectives: [
      has('universite', 'Fonder l’université'),
      has('musee', 'Inaugurer le musée'),
      { id: 'tower', text: 'Voir s’élever 10 tours (niveau 3)', check: (w) => w.s.buildings.filter((b) => b.level >= 3).length >= 10, progress: (w) => Math.min(1, w.s.buildings.filter((b) => b.level >= 3).length / 10) },
      { id: 'air', text: 'Air sain : pollution respirée sous 12 %', check: (w) => w.stats.homePollution < 0.12 && w.stats.pop > 0, progress: (w) => Math.min(1, 0.12 / Math.max(0.12, w.stats.homePollution)) },
      pop(4000),
    ],
  },
  {
    title: 'Les lumières de la cité',
    rank: 'Cité',
    intro: 'Kevhavre brille dans tout le pays. Offrez-lui ses monuments : l’Opéra et la Grande Roue.',
    postcard: 'art/chapitre5.webp',
    objectives: [
      has('opera', 'Inaugurer l’Opéra'),
      has('roue', 'Monter la Grande Roue'),
      { id: 'happy62', text: 'Bonheur d’au moins 62 %', check: (w) => w.stats.happy >= 62, progress: (w) => Math.min(1, w.stats.happy / 62) },
      pop(7000),
    ],
  },
  {
    title: 'Le Grand Phare',
    rank: 'Métropole',
    intro: 'Dernière étape : une métropole de 10 000 âmes, et sur la côte le Grand Phare dont le feu se verra depuis le large.',
    postcard: 'art/chapitre6.webp',
    objectives: [pop(10000), has('phare', 'Allumer le Grand Phare')],
  },
];

export const RANKS = CHAPTERS.map((c) => c.rank);
