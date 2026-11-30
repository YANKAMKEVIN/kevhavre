/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'fermer' | 'titre' | 'outil' | 'menu' | 'quitter';

/** Ce que voit le joueur au moment d'appuyer sur retour. */
export interface EtatRetour {
  ecran: 'title' | 'game';
  /** Une fenêtre (menu, budget, sauvegardes…), le tiroir des bâtiments ou une fiche est ouvert. */
  panneau: boolean;
  /** L'écran « Fonder une ville » est affiché par-dessus le titre. */
  fondation: boolean;
  /** Un outil de construction (route, zone, démolition, bâtiment) est en main. */
  outil: boolean;
}

/**
 * Bouton retour : il referme d'abord ce qui est ouvert par-dessus (fenêtre, tiroir, fiche), puis
 * repose l'outil en main ; en pleine partie il ouvre le menu (la ville se met en pause, jamais de
 * sortie au milieu d'un chantier) ; « Fonder une ville » ramène au titre, et au titre on quitte.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.panneau) return 'fermer';
  if (e.ecran === 'title') return e.fondation ? 'titre' : 'quitter';
  return e.outil ? 'outil' : 'menu';
}
