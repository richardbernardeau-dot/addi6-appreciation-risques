import { migrerReferentiel } from './libelles';
import { referentielParDefaut } from './referentiel';
import type { Affaire, Referentiel } from './types';

// Bibliothèque personnelle : le référentiel (grilles de cotation + Matrice ER) qui sert
// de point de départ à chaque nouvelle affaire. Chaque affaire en garde sa propre copie.

const CLE = 'addi6ar.bibliotheque';

export function lireBibliotheque(): Referentiel {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) return migrerReferentiel(JSON.parse(brut) as Referentiel);
  } catch {
    /* bibliothèque illisible : on repart du référentiel de la rev3 */
  }
  return referentielParDefaut();
}

export function enregistrerBibliotheque(ref: Referentiel) {
  localStorage.setItem(CLE, JSON.stringify(ref));
}

export function reinitialiserBibliotheque() {
  localStorage.removeItem(CLE);
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Ajoute à l'affaire les événements redoutés de la bibliothèque qu'elle n'a pas encore. Retourne le nombre ajouté. */
export function completerEvenements(ref: Referentiel, depuis: Referentiel): number {
  let n = 0;
  for (const e of depuis.evenements) {
    if (!ref.evenements.some((x) => norm(x.libelle) === norm(e.libelle))) {
      ref.evenements.push({ ...e, id: ref.evenements.some((x) => x.id === e.id) ? crypto.randomUUID() : e.id });
      n += 1;
    }
  }
  return n;
}

/** Nombre de blocs qui utilisent une option de cotation (pour interdire sa suppression). */
export function usagesOption(a: Affaire, optionId: string): number {
  let n = 0;
  for (const t of a.taches) {
    for (const c of [t.analyse.initiale, t.analyse.apres]) {
      if (c.gravite === optionId || c.frequence === optionId || c.exposition === optionId || c.evitement.includes(optionId)) n += 1;
    }
  }
  return n;
}

/** Nombre de blocs qui citent un événement redouté. */
export function usagesEvenement(a: Affaire, id: string): number {
  return a.taches.filter((t) => t.analyse.evenements.includes(id)).length;
}

export function trierEvenements(ref: Referentiel) {
  ref.evenements.sort((x, y) => x.libelle.localeCompare(y.libelle, 'fr', { sensitivity: 'base' }));
}
