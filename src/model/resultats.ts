import { calculer } from './cotation';
import { estDte, initialDte, NIVEAUX_DTE, residuelDte } from './dte';
import type { Affaire, Tache } from './types';

/** Niveau de risque affichable, quelle que soit la méthode. */
export interface NiveauAffiche {
  libelle: string;
  couleur: string;
  /** Couleur du texte sur la pastille (noir par défaut). */
  texte?: string;
  delai?: string;
}

/** Résultat d'une cotation, quelle que soit la méthode : HRN (ISO 12100) ou score (DTE-127). */
export interface ResultatUnifie {
  complete: boolean;
  valeur: number | null;
  niveau: NiveauAffiche | null;
  /** PLr (méthode ISO 12100 seulement). */
  pl: string | null;
}

export function resultatsTache(a: Affaire, t: Tache): { brut: ResultatUnifie; res: ResultatUnifie } {
  if (estDte(a)) {
    const i = initialDte(t.analyse.dte);
    const r = residuelDte(t.analyse.dte);
    return {
      brut: { complete: i.score !== null, valeur: i.score, niveau: i.niveau, pl: null },
      res: { complete: r.score !== null, valeur: r.score, niveau: r.niveau, pl: null },
    };
  }
  const b = calculer(a.referentiel, t.analyse.initiale, t.analyse.forceP);
  const r = calculer(a.referentiel, t.analyse.apres);
  return {
    brut: { complete: b.complete, valeur: b.hrn, niveau: b.niveau, pl: b.pl },
    res: { complete: r.complete, valeur: r.hrn, niveau: r.niveau, pl: null },
  };
}

export function niveauxMethode(a: Affaire): NiveauAffiche[] {
  return estDte(a) ? NIVEAUX_DTE : a.referentiel.niveaux;
}
