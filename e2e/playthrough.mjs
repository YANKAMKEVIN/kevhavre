// Parcours complet automatisé dans un vrai navigateur :
// titre → fondation → construction à la main (route, zone, éolienne) → fenêtres (fiche, budget,
// vues, gazette) → sauvegarde → partie entière jouée par le bot jusqu'au Grand Phare →
// mode libre → rechargement de la sauvegarde auto → nuit → parcours tactile sur téléphone.
// Usage : npm run build && npm run e2e   (captures dans e2e/out/)
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ROOT as root, serveur } from './serveur.mjs';

const out = join(root, 'e2e', 'out');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const CITY = 'Port-Azur';
const MAX_YEARS = Number(process.env.E2E_MAX_YEARS ?? 45);

const step = (m) => console.log(`▸ ${m}`);
function assert(c, m) {
  if (!c) throw new Error(`Échec : ${m}`);
}

const server = await serveur(4322);
// Carte fixe : la campagne du bot dépend du terrain, une graine au hasard la faisait parfois échouer (E2E_SEED pour en essayer une autre).
const URL = `${server.url}?seed=${process.env.E2E_SEED ?? 20261127}`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
const t0 = Date.now();
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
};
const shot = async (page, name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${name}.png`) });
};
const summary = (page) => page.evaluate(() => window.__kevhavre.summary());
const closeModals = (page) => page.evaluate(() => document.querySelectorAll('[data-testid=modal-close]').forEach((b) => b.click()));
const center = (page, x, y) => page.evaluate(([a, b]) => window.__kevhavre.tileCenter(a, b), [x, y]);

async function drag(page, a, b) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}

/** Glissement dont le dernier mouvement s'arrête avant `b` et dont le doigt se lève sur `b`, comme sur un
 * téléphone lent (ou un geste vif) : le relâcher doit compter, pas seulement le dernier mouvement reçu. */
async function dragLeveTard(page, a, avant, b) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(avant.x, avant.y, { steps: 4 });
  await page.evaluate(([x, y]) => document.getElementById('world').dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, bubbles: true })), [b.x, b.y]);
  await page.mouse.up();
}

try {
  // ---------------- Ordinateur ----------------
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 } });
  const page = await ctx.newPage();
  watch(page);
  step('écran titre (ville de démonstration vivante)');
  await page.goto(URL);
  await page.waitForSelector('[data-testid=new-game]');
  await page.waitForTimeout(1500);
  await shot(page, '01_titre');

  step('fondation de la ville');
  await page.click('[data-testid=new-game]');
  await page.click('[data-testid=map-archipel]');
  await page.click('[data-testid=map-delta]');
  await page.click('[data-testid=diff-exigeant]');
  await page.click('[data-testid=diff-normal]');
  await page.fill('[data-testid=city-name]', CITY);
  await shot(page, '02_fondation');
  await page.click('[data-testid=start]');
  await page.waitForSelector('[data-testid=dock]');
  let s = await summary(page);
  assert(s.screen === 'game' && s.city === CITY && s.buildings === 0 && s.money === 30000, 'nouvelle partie incorrecte');
  assert(await page.isVisible('[data-testid=tuto]'), 'tutoriel absent');

  step('construction à la main : route, habitat, éolienne');
  await page.click('[data-testid=speed-0]');
  const plan = await page.evaluate(() => window.__kevhavre.starterPlan());
  assert(plan, 'aucun terrain pour démarrer');
  await page.waitForTimeout(100);
  await page.click('[data-testid=tool-road]');
  await drag(page, await center(page, plan.road[0], plan.road[1]), await center(page, plan.road[2], plan.road[3]));
  s = await summary(page);
  assert(s.roads === 9, `route : ${s.roads} cases au lieu de 9`);
  await page.click('[data-testid=tool-res]');
  await dragLeveTard(page, await center(page, plan.zone[0], plan.zone[1]), await center(page, plan.zone[2] - 1, plan.zone[3]), await center(page, plan.zone[2], plan.zone[3]));
  const zoned = await page.evaluate(() => window.__kevhavre.world.s.zone.filter((z) => z === 1).length);
  assert(zoned === 16, `zonage : ${zoned} parcelles au lieu de 16`);
  await page.click('[data-testid=tool-build]');
  await page.waitForSelector('[data-testid=drawer]');
  await page.click('[data-testid=tab-energie]');
  await shot(page, '03_tiroir_construction');
  await page.click('[data-testid=bcard-eolienne]');
  const wp = await center(page, plan.wind[0], plan.wind[1]);
  await page.mouse.move(wp.x, wp.y);
  await page.waitForTimeout(150);
  await shot(page, '04_apercu_placement');
  await page.mouse.click(wp.x, wp.y);
  assert(await page.evaluate(() => window.__kevhavre.world.count('eolienne')) === 1, 'éolienne non posée');
  await page.keyboard.press('Escape');

  step('le temps passe : les maisons poussent');
  await page.click('[data-testid=speed-3]');
  await page.evaluate(() => window.__kevhavre.turbo(90));
  s = await summary(page);
  assert(s.pop > 0, 'aucun habitant après trois mois');
  await page.click('[data-testid=speed-1]');
  await shot(page, '05_premieres_maisons');

  step('fiche d’un bâtiment, budget, vues, gazette');
  const home = await page.evaluate(() => {
    const b = window.__kevhavre.world.s.buildings.find((x) => x.type === 'res');
    return window.__kevhavre.tileCenter(b.x, b.y);
  });
  await page.click('[data-testid=tool-inspect]');
  await page.mouse.click(home.x, home.y);
  await page.waitForSelector('[data-testid=panel]');
  await shot(page, '06_fiche');
  await page.click('[data-testid=panel-close]');
  await page.click('[data-testid=tool-budget]');
  await page.waitForSelector('[data-testid=modal-budget]');
  await page.fill('[data-testid=tax-res]', '11');
  await page.dispatchEvent('[data-testid=tax-res]', 'input');
  assert(await page.evaluate(() => window.__kevhavre.world.s.taxes.res) === 11, 'impôt non appliqué');
  await shot(page, '07_budget');
  await page.click('[data-testid=modal-close]');
  await page.click('[data-testid=tool-views]');
  await page.click('[data-testid=view-land]');
  await shot(page, '08_vue_valeur_fonciere');
  await page.click('[data-testid=tool-views]');
  await page.click('[data-testid=view-none]');
  await page.click('[data-testid=tool-journal]');
  await page.waitForSelector('[data-testid=modal-journal]');
  await page.click('[data-testid=modal-close]');

  step('sauvegarde manuelle (emplacement 1)');
  await page.click('[data-testid=menu]');
  await page.click('[data-testid=open-save]');
  await page.click('[data-testid=save-1]');
  const meta = await page.evaluate(() => localStorage.getItem('kevhavre.save.1.meta'));
  assert(meta && JSON.parse(meta).city === CITY, 'sauvegarde absente');
  await closeModals(page);

  step(`partie complète jouée par le bot (au plus ${MAX_YEARS} ans)`);
  await page.evaluate(() => window.__kevhavre.autoplay(true));
  let postcard = false;
  let mid = false;
  for (let y = 0; y < MAX_YEARS * 4; y++) {
    await page.evaluate(() => window.__kevhavre.turbo(90));
    s = await summary(page);
    if (await page.$('[data-testid=victory]')) break;
    if (!postcard && (await page.$('[data-testid=modal-chapter]'))) {
      postcard = true;
      await shot(page, '09_carte_postale');
    }
    await closeModals(page);
    if (!mid && s.chapter >= 3) {
      mid = true;
      await shot(page, '10_ville');
    }
    if (y % 8 === 0) console.log(`   an ${(s.day / 360).toFixed(1)} · rang ${s.chapter + 1} · ${s.pop} habitants · ${s.money} ƒ`);
  }
  await page.waitForSelector('[data-testid=victory]', { timeout: 5000 });
  s = await summary(page);
  assert(s.victory, `pas de victoire (rang ${s.chapter + 1}, ${s.pop} habitants)`);
  console.log(`   victoire en ${(s.day / 360).toFixed(1)} ans avec ${s.pop} habitants`);
  await shot(page, '11_victoire');

  step('mode libre, nuit, puis rechargement de la page (sauvegarde auto)');
  await page.click('[data-testid=free-play]');
  await page.evaluate(() => window.__kevhavre.autoplay(false));
  await page.evaluate(() => {
    const a = window.__kevhavre.app;
    const b = a.world.s.buildings.find((x) => x.type === 'phare');
    a.renderer.centerOn(b.x + 1, b.y + 1);
    a.renderer.cam.zoom = 0.9;
    a.options.dayCycle = false;
    a.renderer.night = 0;
  });
  await shot(page, '12_grand_phare');
  await page.evaluate(() => {
    const a = window.__kevhavre.app;
    a.setOptions({ dayCycle: true });
    a.clock = 150 - 40;
  });
  await shot(page, '13_nuit');
  const dayBefore = (await summary(page)).day;
  await page.evaluate(() => window.__kevhavre.app.saveTo('auto'));
  await page.reload();
  await page.waitForSelector('[data-testid=continue]');
  await page.click('[data-testid=continue]');
  await page.waitForSelector('[data-testid=dock]');
  s = await summary(page);
  assert(s.city === CITY && s.victory && Math.abs(s.day - dayBefore) < 40, 'la sauvegarde auto n’a pas restauré la partie');
  await ctx.close();

  // ---------------- Téléphone ----------------
  step('téléphone : titre, fondation, gestes tactiles');
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const m = await mctx.newPage();
  watch(m);
  await m.goto(URL);
  await m.waitForSelector('[data-testid=new-game]');
  await m.waitForTimeout(1200);
  await shot(m, '20_mobile_titre');
  await m.tap('[data-testid=new-game]');
  await m.tap('[data-testid=map-baie]');
  await m.tap('[data-testid=start]');
  await m.waitForSelector('[data-testid=dock]');
  await m.evaluate(() => {
    const k = window.__kevhavre;
    k.autoplay(true);
    k.turbo(2400);
    k.autoplay(false);
  });
  await closeModals(m);
  const mid2 = await m.evaluate(() => {
    const b = window.__kevhavre.world.s.buildings.find((x) => x.type === 'res' && x.level >= 2) ?? window.__kevhavre.world.s.buildings[0];
    window.__kevhavre.app.renderer.centerOn(b.x, b.y);
    return window.__kevhavre.tileCenter(b.x, b.y);
  });
  await m.touchscreen.tap(mid2.x, mid2.y);
  await m.waitForSelector('[data-testid=panel]');
  await shot(m, '21_mobile_fiche');
  await m.tap('[data-testid=panel-close]');
  await m.tap('[data-testid=tool-build]');
  await m.waitForSelector('[data-testid=drawer]');
  await shot(m, '22_mobile_construction');
  await m.tap('[data-testid=drawer-close]');
  await shot(m, '23_mobile_ville');
  const ms = (await summary(m)).renderMs;
  console.log(`   rendu mobile : ${ms} ms par image (Chromium headless, sans GPU)`);
  assert(ms < 33, `rendu trop lent sur mobile : ${ms} ms`);
  await mctx.close();

  assert(errors.length === 0, `erreurs dans la page :\n${errors.join('\n')}`);
  console.log(`✔ parcours complet réussi en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) {
  console.error(e);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.stop();
}
