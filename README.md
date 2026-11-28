# Kevhavre — la Cité des Canaux

Jeu de gestion de ville pour navigateur, jouable sur téléphone comme sur ordinateur.
Fondez un hameau au bord de l'eau, tracez routes et ponts, zonez habitations, commerces
et ateliers, amenez l'électricité et l'eau, équilibrez le budget, et faites grandir votre
cité rang après rang jusqu'à la Métropole et l'allumage du Grand Phare.

Direction artistique « Riviera art déco » : papier crème, encre marine, terre cuite,
turquoise et or. Tous les bâtiments sont peints procéduralement (aucune image externe),
avec cycle jour/nuit, fumées, voitures, incendies et faisceau du phare.

## Jouer

- `npm install` puis `npm run dev` et ouvrez l'adresse affichée.
- Sur GitHub Pages, la CI publie automatiquement la branche `main`.

## Contenu

- 3 cartes (Delta, Archipel, Baie), 3 difficultés, nom de ville libre.
- Zones résidentielles / commerciales / industrielles sur 3 niveaux, demande RCI.
- Réseaux électriques et d'eau par quartier relié, couverture des services
  (parcs, écoles, santé, police, pompiers, culture), pollution, criminalité, valeur foncière.
- Budget mensuel avec trois taux d'impôt, emprunt, graphique de trésorerie.
- 6 rangs (Hameau → Village → Bourg → Ville → Cité → Métropole) avec objectifs,
  20 bâtiments déblocables, carte postale à chaque rang, victoire avec le Grand Phare.
- Gazette municipale, vues de données, tutoriel, 3 emplacements de sauvegarde + auto,
  musique et sons synthétisés, qualité graphique adaptative.

## Qualité

| Commande | Rôle |
| --- | --- |
| `npm run typecheck` | TypeScript strict |
| `npm run lint` | ESLint (fichiers ≤ 650 lignes, pas de fichier-dieu) |
| `npm test` | 36 tests Vitest, dont 3 campagnes complètes jouées par le bot jusqu'à la victoire |
| `npm run e2e` | Parcours Playwright complet : titre, construction à la souris, budget, vues, sauvegarde, victoire, nuit, rechargement, puis téléphone tactile. Captures dans `e2e/out/` |
| `npm run simulate` | Équilibrage : le bot joue toutes les cartes et affiche la courbe de progression |
| `npm run ci` | Tout enchaîner |

La CI GitHub (`.github/workflows/ci.yml`) bloque sur chacune de ces étapes avant de déployer.

Sauvegarde versionnée (enveloppe avec somme de contrôle, migration v1 → v2, nettoyage
des données, copie de secours `.bak`, repli en mémoire si le stockage est indisponible).

## Architecture

- `src/core` : simulation pure, sans DOM (monde, réseaux, économie, croissance,
  événements, objectifs, commandes, sauvegarde, bot joueur).
- `src/data` : bâtiments et chapitres.
- `src/render` : rendu isométrique Canvas 2D (caméra, terrain en tuiles mises en cache,
  sprites peints, effets, nuit).
- `src/ui` : interface DOM (HUD, tiroirs, fenêtres, fiche, titre, tutoriel).
- `src/game` : application, entrées tactiles et souris, outils, options.
- `src/audio` : sons et musique WebAudio.

Le champ `postcard` des chapitres est réservé à de futures illustrations peintes ;
en attendant, la carte postale montre une photo de votre propre ville.
