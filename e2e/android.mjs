/**
 * Parcours complet de l'appli Android de KEVHAVRE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, options et
 * fondation au doigt, vraie construction au doigt (route glissée, zone glissée, éolienne posée du
 * tiroir), bouton retour (fenêtres, tiroir, outil, menu de pause, titre), arrière-plan (ville en
 * pause, partie sauvegardée), paysage, cadence d'images, retour au titre puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const resume = (page) => page.evaluate(() => window.__kevhavre.summary());
const outil = (page) => page.evaluate(() => window.__kevhavre.app.tool.kind);
const menuOuvert = () => !!document.querySelector('[data-testid=modal-menu]');

/** Vrai glissement du doigt d'une case de la carte à une autre. */
async function glisser(page, [x0, y0, x1, y1]) {
  const [a, b] = await page.evaluate(([p, q, r, s]) => [window.__kevhavre.tileCenter(p, q), window.__kevhavre.tileCenter(r, s)], [x0, y0, x1, y1]);
  const pa = await screenPoint(page, a.x, a.y);
  const pb = await screenPoint(page, b.x, b.y);
  await sh(`input swipe ${pa.x} ${pa.y} ${pb.x} ${pb.y} 900`);
  await sleep(800);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevhavre?.app.screen === 'title' && !!document.querySelector('[data-testid=new-game]'), 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check(await page.evaluate(() => window.__kevhavre.world.s.buildings.length > 20), 'la ville de démonstration vit derrière le titre');
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['700 20px "Zilla Slab"', '600 20px "Zilla Slab"', '700 20px Manrope'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Zilla Slab', 'Manrope'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVHAVRE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Options au doigt depuis le titre ; le bouton retour les referme sans quitter l'appli.
  await tapOn(page, '[data-testid=title-options]');
  await until(page, 'options au toucher', () => !!document.querySelector('[data-testid=modal-options]'));
  await back();
  if (await until(page, 'retour dans les options : fenêtre fermée', () => !document.querySelector('[data-testid=modal-options]') && !!document.querySelector('[data-testid=title]'), 8000)) check(true, 'retour dans les options : fenêtre fermée, titre toujours là');
  else await diag('retour dans les options');

  // « Fonder une ville » au doigt ; le bouton retour ramène au titre.
  await tapOn(page, '[data-testid=new-game]');
  await until(page, 'fondation au toucher de « Nouvelle ville »', () => !!document.querySelector('[data-testid=newgame]'));
  await tapOn(page, '[data-testid=map-archipel]');
  check(await page.evaluate(() => document.querySelector('[data-testid=map-archipel]').classList.contains('on')), 'choix de la carte au doigt');
  await shot('2-fondation');
  await back();
  if (await until(page, 'retour sur la fondation : titre', () => !document.querySelector('[data-testid=newgame]') && !!document.querySelector('[data-testid=title]'), 8000)) check(true, 'retour sur « Fonder une ville » : écran titre');
  else await diag('retour sur la fondation');

  // Nouvelle ville au doigt, sur le delta.
  await tapOn(page, '[data-testid=new-game]');
  await until(page, 'fondation', () => !!document.querySelector('[data-testid=newgame]'));
  await tapOn(page, '[data-testid=start]');
  if (!(await until(page, 'la partie commence', () => window.__kevhavre.app.screen === 'game' && !!document.querySelector('[data-testid=dock]'), 30000))) throw new Error('la partie n’a pas commencé');
  await tapOn(page, '[data-testid=speed-0]');
  const plan = await page.evaluate(() => window.__kevhavre.starterPlan());
  if (!plan) throw new Error('aucun terrain libre pour bâtir');
  await sleep(800);

  // Route tracée au doigt (un vrai glissement sur la carte), rejouée si l'émulateur perd le geste.
  await tapOn(page, '[data-testid=tool-road]');
  for (let k = 0; k < 3 && (await resume(page)).roads < 9; k++) await glisser(page, plan.road);
  const routes = (await resume(page)).roads;
  check(routes === 9, `route tracée au doigt : ${routes} cases sur 9`);
  await shot('3-route');

  // Le bouton retour repose l'outil en main (et ne quitte pas la partie).
  await back();
  if (await until(page, "retour avec un outil en main : outil reposé", () => window.__kevhavre.app.tool.kind === 'inspect' && window.__kevhavre.app.screen === 'game', 8000)) check(true, "retour avec un outil en main : l'outil est reposé, la partie continue");
  else await diag('retour avec un outil');

  // Habitations zonées au doigt le long de la route.
  const zones = () => page.evaluate(() => window.__kevhavre.world.s.zone.filter((z) => z === 1).length);
  await tapOn(page, '[data-testid=tool-res]');
  for (let k = 0; k < 3 && (await zones()) < 16; k++) await glisser(page, plan.zone);
  const z = await zones();
  check(z === 16, `habitations zonées au doigt : ${z} parcelles sur 16`);

  // Tiroir des bâtiments : le bouton retour le referme ; puis une éolienne posée au doigt.
  await tapOn(page, '[data-testid=tool-build]');
  await until(page, 'tiroir des bâtiments au toucher', () => !!document.querySelector('[data-testid=drawer]'));
  await back();
  if (await until(page, 'retour dans le tiroir : tiroir fermé', () => !document.querySelector('[data-testid=drawer]') && window.__kevhavre.app.screen === 'game', 8000)) check(true, 'retour dans le tiroir des bâtiments : il se referme');
  else await diag('retour dans le tiroir');
  await tapOn(page, '[data-testid=tool-build]');
  await until(page, 'tiroir', () => !!document.querySelector('[data-testid=drawer]'));
  await tapOn(page, '[data-testid=tab-energie]');
  await tapOn(page, '[data-testid=bcard-eolienne]');
  await until(page, 'éolienne en main', () => window.__kevhavre.app.tool.kind === 'build', 5000);
  await sleep(500);
  const eoliennes = () => page.evaluate(() => window.__kevhavre.world.count('eolienne'));
  for (let k = 0; k < 3 && (await eoliennes()) < 1; k++) {
    const c = await page.evaluate(([x, y]) => window.__kevhavre.tileCenter(x, y), plan.wind);
    const p = await screenPoint(page, c.x, c.y);
    await sh(`input tap ${p.x} ${p.y}`);
    await sleep(800);
  }
  check((await eoliennes()) === 1, 'éolienne posée au doigt depuis le tiroir');
  await back();
  await until(page, 'outil reposé', () => window.__kevhavre.app.tool.kind === 'inspect', 8000);

  // Le temps passe : les premières maisons poussent.
  await tapOn(page, '[data-testid=speed-1]');
  await page.evaluate(() => window.__kevhavre.turbo(90));
  const s = await resume(page);
  check(s.pop > 0, `trois mois plus tard : ${s.pop} habitants`);
  await sleep(1000);
  await shot('4-ville');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en partie : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bouton retour du téléphone en partie : menu, ville en pause, puis reprise.
  check((await outil(page)) === 'inspect' && (await page.evaluate(() => window.__kevhavre.app.speed)) === 1, 'ville en marche, aucun outil en main');
  await back();
  if (await until(page, 'retour en partie : menu', menuOuvert, 8000)) check(true, "retour en partie : menu ouvert (l'appli ne se ferme pas)");
  else await diag('retour en partie');
  const jour = (await resume(page)).day;
  await sleep(1500);
  check((await page.evaluate(() => window.__kevhavre.app.speed)) === 0 && (await resume(page)).day === jour, 'la ville est en pause sous le menu');
  await shot('5-menu');
  await back();
  if (await until(page, 'retour dans le menu : reprise', () => !document.querySelector('[data-testid=modal-menu]') && window.__kevhavre.app.speed === 1, 8000)) check(true, 'retour dans le menu : la ville repart');

  // Arrière-plan (bouton accueil) : ville en pause sous le menu, partie sauvegardée.
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kevhavre.save')).forEach((k) => localStorage.removeItem(k)));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('kevhavre.save.auto')));
  const pause = (await page.evaluate(menuOuvert)) && (await page.evaluate(() => window.__kevhavre.app.speed)) === 0;
  if (!check(sauve && pause, `après un passage en arrière-plan : ville en pause sous le menu, partie sauvegardée (${sauve})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale), menu ouvert.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside('[data-testid=resume]'), titre: inside('[data-testid=to-title]') };
  });
  check(land.landscape && !land.overflow && land.canvas && land.reprendre && land.titre, `paysage : ville plein écran et menu entier (${JSON.stringify(land)})`);
  await shot('6-paysage');
  await rotate(page, 0);

  // Retour au titre depuis le menu, « Rouvrir le plan » proposé, puis sortie par le bouton retour.
  if (!(await page.evaluate(menuOuvert))) await tapOn(page, '[data-testid=menu]');
  await tapOn(page, '[data-testid=to-title]');
  await until(page, 'retour au titre depuis le menu', () => window.__kevhavre.app.screen === 'title' && !!document.querySelector('[data-testid=title]'), 30000);
  check(await page.evaluate(() => !!document.querySelector('[data-testid=continue]')), 'au titre : « Rouvrir le plan » reprend la ville sauvegardée');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
}
await finish(error);
