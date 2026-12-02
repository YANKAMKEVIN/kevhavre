// Mesures de la « grille » faites dans la page : taille des cibles tactiles et contraste des textes.
// Chaque fonction est sérialisée par Playwright (page.evaluate) : elle ne dépend de rien d'autre.

/**
 * Cibles tactiles visibles de moins de `min` px de côté.
 * Une case à cocher, un curseur ou une liste sont mesurés avec leur libellé (toute la ligne se touche).
 */
export function petitesCibles(min = 44) {
  const vues = [];
  for (const el of document.querySelectorAll('button, a[href], input, select, [role=button], .toast.link')) {
    const cible = el.matches('input, select') ? (el.closest('label') ?? el) : el;
    const r = cible.getBoundingClientRect();
    const st = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.pointerEvents === 'none' || el.disabled) continue;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) continue;
    if (r.width < min - 0.5 || r.height < min - 0.5) vues.push(`${el.dataset.testid ?? el.className ?? el.tagName} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return vues;
}

/**
 * Textes visibles sous le contraste `min` (WCAG), alpha et opacité composés jusqu'au premier fond
 * opaque. Derrière un panneau translucide il y a la carte : on retient le pire des deux extrêmes
 * (carte noire, carte blanche). Les dégradés comptent par leur arrêt le moins favorable.
 */
export function textesPeuLisibles(min = 4.5) {
  const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const lire = (css) => {
    const n = (css.match(/[\d.]+/g) ?? []).map(Number);
    return n.length >= 3 ? [n[0], n[1], n[2], n[3] ?? 1] : null;
  };
  const sur = (c, fond) => [0, 1, 2].map((k) => c[k] * c[3] + fond[k] * (1 - c[3]));
  /** Couleurs de fond d'un élément : sa couleur unie, ou chaque arrêt de son dégradé. */
  const fonds = (st) => {
    const arrets = st.backgroundImage.includes('gradient') ? (st.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []).map(lire).filter(Boolean) : [];
    const uni = lire(st.backgroundColor);
    return arrets.length ? arrets : uni && uni[3] > 0 ? [uni] : [];
  };
  const faibles = [];
  const marche = document.createTreeWalker(document.getElementById('ui'), NodeFilter.SHOW_TEXT);
  const vus = new Set();
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    const el = n.parentElement;
    if (!el || vus.has(el) || !n.textContent.trim()) continue;
    vus.add(el);
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
    if (r.bottom <= 0 || r.top >= innerHeight) continue;
    const texte = lire(st.color);
    if (!texte) continue;
    // Pile des fonds, du plus proche au plus lointain, jusqu'au premier fond opaque.
    let piles = [[]];
    let opacite = 1;
    let opaque = false;
    for (let p = el; p && !opaque; p = p.parentElement) {
      const sp = getComputedStyle(p);
      opacite *= Number(sp.opacity);
      const f = fonds(sp);
      if (!f.length) continue;
      piles = piles.flatMap((pile) => f.map((c) => [...pile, c]));
      opaque = f.every((c) => c[3] >= 1);
    }
    const bases = opaque ? [[0, 0, 0]] : [[0, 0, 0], [255, 255, 255]];
    let pire = Infinity;
    for (const base of bases) {
      for (const pile of piles) {
        let fond = base;
        for (let k = pile.length - 1; k >= 0; k--) fond = sur(pile[k], fond);
        pire = Math.min(pire, ratio(sur([texte[0], texte[1], texte[2], texte[3] * opacite], fond), fond));
      }
    }
    if (pire < min) faibles.push(`${el.dataset.testid ?? el.className ?? el.tagName} « ${n.textContent.trim().slice(0, 24)} » ${pire.toFixed(2)}:1`);
  }
  return faibles;
}

/**
 * Textes visibles qui se chevauchent (écart 3 du comparatif top 10 : aucun leader ne laisse un bouton
 * passer sur une carte). Un élément et son ancêtre ne comptent pas.
 */
export function textesSuperposes(tol = 4) {
  const vis = [];
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    let op = 1;
    for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    if (op < 0.05) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) continue;
    vis.push({ el, r, t: el.textContent.trim().slice(0, 30) });
  }
  const out = [];
  for (let i = 0; i < vis.length; i++)
    for (let j = i + 1; j < vis.length; j++) {
      const a = vis[i], b = vis[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > tol && h > tol) out.push(`« ${a.t} » sur « ${b.t} »`);
    }
  return out;
}
