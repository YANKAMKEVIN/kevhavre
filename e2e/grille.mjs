// Grille tirée du top 10 mobile, mesurée sur deux téléphones debout (412 × 915 et 360 × 640) :
// un seul gros bouton sous le pouce à l'accueil, un seul toucher avant de jouer, premier geste guidé
// par une main fantôme (et fait en moins de 10 s), cibles d'au moins 44 px, textes à 4,5:1,
// carte postale qui arrive en file et finit sur la prochaine récompense.
// Usage : npm run build && npm run e2e:grille   (captures dans e2e/out/grille-*.png)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { petitesCibles, textesPeuLisibles, textesSuperposes } from './mesures.mjs';
import { ROOT, serveur } from './serveur.mjs';

const out = join(ROOT, 'e2e', 'out');
mkdirSync(out, { recursive: true });

let echecs = 0;
const step = (m) => console.log(`▸ ${m}`);
function check(ok, m) {
  console.log(`   ${ok ? '✔' : '✘'} ${m}`);
  if (!ok) echecs++;
  return ok;
}

const server = await serveur(4323);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];

/** Attend la fin des animations d'entrée (fenêtres, tiroir, file) : on ne mesure ni ne touche avant. */
const pose = (page) =>
  page.evaluate(async () => {
    const finies = () => document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity && a.playState !== 'finished');
    for (let k = 0; k < 40 && finies().length; k++) await Promise.allSettled(finies().map((a) => a.finished));
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  });
const rect = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, bas: r.bottom };
  }, sel);
/** Position d'un élément une fois immobile (deux mesures identiques à une image d'écart). */
async function stable(page, sel) {
  let avant = null;
  for (let k = 0; k < 100; k++) {
    const r = await rect(page, sel);
    if (r && avant && Math.abs(r.x - avant.x) < 0.5 && Math.abs(r.y - avant.y) < 0.5 && r.w === avant.w) return r;
    avant = r;
    await page.waitForTimeout(60);
  }
  throw new Error(`« ${sel} » ne se pose jamais`);
}
const kev = (page, f, arg) => page.evaluate(f, arg);
async function lisible(page, nom) {
  await pose(page);
  const cibles = await page.evaluate(petitesCibles);
  check(cibles.length === 0, `${nom} : toutes les cibles font au moins 44 px${cibles.length ? ` (${cibles.join(', ')})` : ''}`);
  const textes = await page.evaluate(textesPeuLisibles);
  check(textes.length === 0, `${nom} : tous les textes tiennent 4,5:1${textes.length ? ` (${textes.join(', ')})` : ''}`);
}
const fermer = async (page) => {
  await pose(page);
  await page.evaluate(() => [...document.querySelectorAll('[data-testid=modal-close]')].pop()?.click());
};

/** Un glisser au doigt, par de vrais événements tactiles. */
async function glisser(cdp, a, b) {
  const pt = (p) => [{ x: Math.round(p.x), y: Math.round(p.y), id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(a) });
  for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt({ x: a.x + ((b.x - a.x) * k) / 6, y: a.y + ((b.y - a.y) * k) / 6 }) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function telephone(w, h) {
  step(`téléphone ${w} × ${h}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  await page.goto(server.url);
  await page.waitForSelector('[data-testid=title] .principal');
  const lancement = Date.now() - t0;
  check(lancement < 4000, `premier écran en ${(lancement / 1000).toFixed(1)} s (moins de 4 s), sans logo de studio`);

  // Accueil : un seul gros bouton, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
  const gros = await stable(page, '[data-testid=title] .principal');
  const centre = ((gros.y + gros.h / 2) / h) * 100;
  check(gros.w >= 240 && gros.h >= 52, `bouton principal : ${Math.round(gros.w)} × ${Math.round(gros.h)} px (au moins 240 × 52)`);
  check(centre >= 72 && centre <= 79, `bouton principal centré à ${centre.toFixed(1)} % de la hauteur (entre 72 et 79 %)`);
  check((await page.locator('[data-testid=title] .btn.big').count()) === 1, 'un seul gros bouton à l’accueil, une seule couleur d’action');
  check((await page.locator('[data-testid=title] .principal').innerText()).startsWith('Fonder ma ville'), 'nouveau joueur : le bouton dit « Fonder ma ville »');
  // Habillage « cadastre » : la police du titre est bien celle embarquée, la légende se touche (48 px), le décor ne prend rien.
  await page.evaluate(() => document.fonts.ready);
  check(await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid=title] h1')).fontFamily.includes('Zilla Slab') && document.fonts.check('700 40px "Zilla Slab"') && [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Zilla Slab' && f.status === 'loaded')), 'titre en Zilla Slab, police embarquée chargée');
  const cles = await page.evaluate(() => [...document.querySelectorAll('[data-testid=title] .cle')].map((b) => { const r = b.getBoundingClientRect(); return { h: r.height, d: r.right, t: b.textContent }; }));
  check(cles.length === 3 && cles.every((c) => c.h >= 48 && c.d <= w), `légende : trois entrées d’au moins 48 px, toutes à l’écran (${cles.map((c) => `${c.t} ${Math.round(c.h)}`).join(', ')})`);
  check(await page.evaluate(() => [...document.querySelectorAll('[data-testid=title] .cle')].every((b) => { const r = b.querySelector('.pastille').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') === b; })), 'toucher la trame d’une entrée de légende, c’est toucher son bouton');
  check(await page.evaluate(() => getComputedStyle(document.querySelector('.rose-aiguille')).animationName === 'boussole'), 'l’aiguille de la rose des vents oscille');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  check(await page.evaluate(() => getComputedStyle(document.querySelector('.rose-aiguille')).animationName === 'none'), 'mouvement réduit : l’aiguille s’arrête');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'accueil sans débordement');
  await lisible(page, 'accueil');
  await page.screenshot({ path: join(out, `grille-${w}-1-accueil.png`) });

  // Le formulaire reste à portée (« Choisir mon site », discret) : son bouton est à l'écran sans défiler.
  await page.tap('[data-testid=new-game]');
  const depart = await stable(page, '[data-testid=start]');
  check(depart.bas <= h && depart.y >= 0, `« Poser la première pierre » visible sans défiler (bas à ${Math.round(depart.bas)} px sur ${h})`);
  check(depart.w >= 240 && depart.h >= 52, `bouton de fondation : ${Math.round(depart.w)} × ${Math.round(depart.h)} px (au moins 240 × 52)`);
  await lisible(page, 'fondation');
  await page.screenshot({ path: join(out, `grille-${w}-2-fondation.png`) });
  await page.tap('[data-testid=newgame-back]');
  await stable(page, '[data-testid=title] .principal');

  // Un seul toucher avant de jouer : « Fonder ma ville » pose la ville sur le delta, en difficulté prévue.
  let touchers = 0;
  await page.tap('[data-testid=title] .principal');
  touchers++;
  await page.waitForSelector('[data-testid=dock]');
  check(touchers === 1 && (await kev(page, () => window.__kevhavre.app.screen)) === 'game', `${touchers} toucher entre l’accueil et la carte (1 attendu)`);
  check((await kev(page, () => window.__kevhavre.world.s.difficulty)) === 'normal', 'ville fondée en difficulté prévue (Équilibrée)');

  // Premier geste guidé : la main désigne « Route », éclairé ; le reste est assombri.
  await page.waitForSelector('.guide[data-step=outil] [data-testid=main-guide]');
  const main1 = await stable(page, '.guide-spot');
  const route = await rect(page, '[data-testid=tool-road]');
  check(main1.x <= route.x && main1.y <= route.y && main1.x + main1.w >= route.x + route.w && main1.bas >= route.bas, 'la cible « Route » est éclairée, le reste assombri');
  check(await page.evaluate(() => [...document.querySelectorAll('.guide, .guide *')].every((e) => getComputedStyle(e).pointerEvents === 'none')), 'la main et le voile ne prennent aucun toucher');
  await page.screenshot({ path: join(out, `grille-${w}-3-main-route.png`) });
  // Toucher « à travers » la main : au bout de son doigt, c'est le bouton qui répond.
  const doigt = await page.evaluate(() => {
    const r = document.querySelector('[data-testid=main-guide]').getBoundingClientRect();
    return { x: r.left + r.width * (22 / 48), y: r.top + r.height * (5 / 48) + 4 };
  });
  check(await page.evaluate((p) => !!document.elementFromPoint(p.x, p.y)?.closest('[data-testid=tool-road]'), doigt), 'sous le doigt de la main : le bouton « Route »');
  await page.touchscreen.tap(doigt.x, doigt.y);
  check((await kev(page, () => window.__kevhavre.app.tool.kind)) === 'road', 'un toucher sur la main prend l’outil « Route »');

  // La main glisse sur la carte ; on trace la rue qu'elle montre.
  await page.waitForSelector('.guide[data-step=tracer]');
  const rue = await kev(page, () => {
    const k = window.__kevhavre;
    const r = k.app.ui.guideHint();
    return r && { a: k.tileCenter(r.x0, r.y0), b: k.tileCenter(r.x1, r.y1), cases: r.x1 - r.x0 + 1 };
  });
  check(!!rue, 'la main propose une rue sur un terrain libre');
  const halo = await stable(page, '.guide-spot');
  check(halo.x <= rue.a.x && halo.x + halo.w >= rue.b.x && halo.y >= 0 && halo.bas <= h, 'le tracé proposé est éclairé et tient à l’écran');
  await page.screenshot({ path: join(out, `grille-${w}-4-main-carte.png`) });
  await glisser(cdp, rue.a, rue.b);
  const routes = await kev(page, () => window.__kevhavre.summary().roads);
  const premier = Date.now() - t0;
  check(routes === rue.cases, `première rue tracée au doigt : ${routes} cases sur ${rue.cases}`);
  check(premier < 10000, `premier geste de jeu en ${(premier / 1000).toFixed(1)} s (moins de 10 s)`);
  await page.waitForSelector('.guide', { state: 'hidden' });
  check((await page.locator('[data-testid=main-guide]:visible').count()) === 0, 'la main disparaît dès la première rue');
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('kevhavre.options')).guided === true), 'premier geste retenu dans les options de l’appareil');

  // Carte, tiroir, budget, menu, options, sauvegardes : cibles et contrastes.
  await page.waitForSelector('.toast', { state: 'detached', timeout: 8000 });
  await lisible(page, 'carte');
  await page.tap('[data-testid=tool-build]');
  await page.waitForSelector('[data-testid=drawer]');
  await lisible(page, 'tiroir des bâtiments');
  await pose(page);
  await page.tap('[data-testid=drawer-close]');
  await page.tap('[data-testid=tool-budget]');
  await page.waitForSelector('[data-testid=modal-budget]');
  await lisible(page, 'budget');
  await fermer(page);
  await page.tap('[data-testid=menu]');
  await page.waitForSelector('[data-testid=modal-menu]');
  await lisible(page, 'menu');
  await page.tap('[data-testid=open-options]');
  await page.waitForSelector('[data-testid=modal-options]');
  await lisible(page, 'options');
  await fermer(page);
  await page.tap('[data-testid=open-save]');
  await page.waitForSelector('[data-testid=modal-saves]');
  await lisible(page, 'sauvegardes');
  await fermer(page);
  await fermer(page);

  // Rang suivant : la carte postale arrive en file, nomme l'exploit et finit sur la suite.
  await kev(page, () => {
    const k = window.__kevhavre;
    k.autoplay(true);
    for (let i = 0; i < 40 && !document.querySelector('[data-testid=modal-chapter]'); i++) k.turbo(30);
    k.autoplay(false);
  });
  await page.waitForSelector('[data-testid=postcard]');
  const file = await page.evaluate(() =>
    [...document.querySelectorAll('.file [style*="--i"]')].map((e) => ({ i: Number(e.style.getPropertyValue('--i')), delai: parseFloat(getComputedStyle(e).animationDelay), id: e.dataset.testid ?? '' })),
  );
  check(file.length >= 5 && file.every((e, k) => e.i === k && Math.abs(e.delai - k * 0.3) < 0.001), `la carte postale arrive en file : ${file.length} éléments, un toutes les 300 ms`);
  check(file.at(-1)?.id === 'suite', 'la prochaine récompense arrive en dernier');
  const go = await page.evaluate(() => {
    const b = document.querySelector('[data-testid=chapter-go]');
    return getComputedStyle(b).animationName === 'none' && Number(getComputedStyle(b).opacity) === 1;
  });
  check(go, '« Au travail ! » est disponible tout de suite : la fête ne bloque pas la main');
  const textes = await page.evaluate(() => Object.fromEntries(['surtitre', 'exploit', 'suite'].map((t) => [t, document.querySelector(`[data-testid=${t}]`).textContent])));
  check(textes.surtitre.length > 5, `titre de victoire : « ${textes.surtitre} »`);
  check(/^Village atteint en .+ : [\d\s]+ habitants?, \d+ % de bonheur\.$/.test(textes.exploit), `la phrase nomme la performance : « ${textes.exploit} »`);
  check(/^Prochain rang : Bourg\. Il débloquera /.test(textes.suite), `la suite annonce le prochain rang : « ${textes.suite} »`);
  await lisible(page, 'carte postale');
  await page.screenshot({ path: join(out, `grille-${w}-5-carte-postale.png`) });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  check(await page.evaluate(() => [...document.querySelectorAll('.file [style*="--i"]')].every((e) => getComputedStyle(e).animationName === 'none')), 'mouvement réduit : la file s’affiche d’un coup');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.tap('[data-testid=chapter-go]');
  await page.waitForSelector('[data-testid=modal-chapter]', { state: 'detached' });

  // Au retour : « Rouvrir le plan » devient le gros bouton, et la main ne revient plus.
  await kev(page, () => window.__kevhavre.app.saveTo('auto'));
  await page.reload();
  await page.waitForSelector('[data-testid=title] .principal');
  const retour = await stable(page, '[data-testid=title] .principal');
  const centre2 = ((retour.y + retour.h / 2) / h) * 100;
  check((await page.locator('[data-testid=title] .btn.big').count()) === 1 && (await page.getAttribute('[data-testid=title] .principal', 'data-testid')) === 'continue', 'avec une ville sauvegardée : « Rouvrir le plan » est le seul gros bouton');
  check((await page.locator('[data-testid=title] .principal').innerText()).startsWith('Rouvrir le plan'), 'ville sauvegardée : le bouton dit « Rouvrir le plan »');
  check(centre2 >= 72 && centre2 <= 79 && retour.w >= 240 && retour.h >= 52, `« Rouvrir le plan » : ${Math.round(retour.w)} × ${Math.round(retour.h)} px à ${centre2.toFixed(1)} %`);
  await lisible(page, 'accueil au retour');
  await page.screenshot({ path: join(out, `grille-${w}-6-retour.png`) });
  await page.tap('[data-testid=new-game]');
  await stable(page, '[data-testid=start]');
  await page.tap('[data-testid=start]');
  await page.waitForSelector('[data-testid=dock]');
  await page.waitForTimeout(700);
  check((await page.locator('[data-testid=main-guide]:visible').count()) === 0 && (await kev(page, () => window.__kevhavre.summary().roads)) === 0, 'nouvelle ville : la main ne revient pas');
  await ctx.close();
}

/** Téléphone couché (écart 3 du comparatif) : à la fondation, aucun texte n'en recouvre un autre. */
async function couche(w, h) {
  step(`téléphone couché ${w} × ${h}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(server.url);
  await stable(page, '[data-testid=title] .principal');
  await page.tap('[data-testid=new-game]');
  const depart = await stable(page, '[data-testid=start]');
  await pose(page);
  check(depart.bas <= h && depart.y >= 0, `couché : « Poser la première pierre » visible sans défiler`);
  const dessus = await page.evaluate(textesSuperposes);
  check(dessus.length === 0, `couché : aucun texte superposé à la fondation${dessus.length ? ` (${dessus.slice(0, 4).join(', ')})` : ''}`);
  await page.screenshot({ path: join(out, `grille-couche-${w}-fondation.png`) });
  await ctx.close();
}

try {
  const t0 = Date.now();
  await telephone(412, 915);
  await telephone(360, 640);
  await couche(844, 390);
  check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` :\n${errors.join('\n')}` : ''}`);
  console.log(echecs ? `✘ grille : ${echecs} point(s) sous la barre` : `✔ grille tenue sur les deux téléphones en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (echecs) process.exitCode = 1;
} catch (e) {
  console.error(e);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.stop();
}
