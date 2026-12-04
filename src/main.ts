import './ui/habillage/polices.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/700.css';
import './ui/style.css';
import './ui/habillage/matiere.css';
import './ui/habillage/titre.css';
import './ui/habillage/carreaux.css';
import { App } from './game/app';
import { Bot } from './core/bot';
import { starterPlan, summary } from './game/debug';
import { initNatif } from './native/natif';

const canvas = document.getElementById('world') as HTMLCanvasElement;
const root = document.getElementById('ui') as HTMLElement;
const app = new App(canvas, root);

// Accès pour le parcours automatisé et le débogage.
(window as unknown as Record<string, unknown>).__kevhavre = {
  app,
  get world() {
    return app.world;
  },
  summary: () => summary(app),
  autoplay: (on: boolean) => {
    app.autoplay = on;
    if (on) app.bot = new Bot(app.world);
  },
  turbo: (days: number) => app.turbo(days),
  starterPlan: () => starterPlan(app),
  tileCenter: (x: number, y: number) => app.renderer.tileCenter(x, y),
};

// Appli Android : bouton retour et mise en arrière-plan (sans effet dans le navigateur).
initNatif(app);
