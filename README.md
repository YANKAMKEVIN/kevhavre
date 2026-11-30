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

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevhavre/releases/latest/download/kevhavre.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (les tours du front de mer de la ville de démonstration).
- Bouton retour :
  - il referme d'abord ce qui est ouvert : fenêtre, tiroir des bâtiments, fiche ;
  - avec un outil en main (route, zone, démolition, bâtiment), il le repose ;
  - en pleine partie, il ouvre le menu et la ville se met en pause ;
  - sur « Fonder une ville », il ramène au titre ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, la ville se met en pause sous le menu, le son se coupe et la partie est sauvegardée.
- Tout est embarqué : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : route glissée, zone, éolienne, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevhavre` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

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
