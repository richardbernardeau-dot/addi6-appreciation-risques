import { nouvelId, nouvelleTache } from './affaire';
import { adapterEntree, contenuLigne, type EntreeRetex } from './retex';
import type { Affaire, Id } from './types';

const cle = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Clé d'une ligne de la base : sous-ensemble + opération + tâche. */
export const cleLigne = (e: Pick<EntreeRetex, 'sousEnsemble' | 'operation' | 'tache'>) => `${cle(e.sousEnsemble)}|${cle(e.operation)}|${cle(e.tache)}`;

/**
 * Lignes à proposer : les doublons exacts (même contenu) sont fusionnés, la plus récente gardée ;
 * les variantes d'une même tâche (risques ou mesures différents) sont toutes gardées, la plus récente en premier.
 */
export function sansDoublons(entrees: EntreeRetex[]): EntreeRetex[] {
  const m = new Map<string, EntreeRetex>();
  for (const e of entrees) {
    const k = contenuLigne(e);
    const x = m.get(k);
    if (!x || e.date > x.date) m.set(k, e);
  }
  const res = [...m.values()];
  const ordre = new Map(res.map((e, k) => [e, k]));
  // Les variantes d'une même tâche se suivent, la plus récente d'abord ; sinon l'ordre de la base est gardé.
  const premier = new Map<string, number>();
  res.forEach((e, k) => {
    if (!premier.has(cleLigne(e))) premier.set(cleLigne(e), k);
  });
  return res.sort((a, b) => premier.get(cleLigne(a))! - premier.get(cleLigne(b))! || b.date.localeCompare(a.date) || ordre.get(a)! - ordre.get(b)!);
}

/** Pour chaque tâche, la variante la plus récente : celle que coche un sous-ensemble ou une opération. */
export function principales(entrees: EntreeRetex[]): Set<EntreeRetex> {
  const vus = new Set<string>();
  const s = new Set<EntreeRetex>();
  for (const e of entrees) {
    if (vus.has(cleLigne(e))) continue;
    vus.add(cleLigne(e));
    s.add(e);
  }
  return s;
}

export interface Arbre {
  sousEnsemble: string;
  operations: { operation: string; lignes: EntreeRetex[] }[];
}

/** Regroupe des lignes en sous-ensemble › opération › tâche, dans l'ordre de la base. */
export function arbre(entrees: EntreeRetex[]): Arbre[] {
  const res: Arbre[] = [];
  for (const e of entrees) {
    let se = res.find((x) => cle(x.sousEnsemble) === cle(e.sousEnsemble));
    if (!se) res.push((se = { sousEnsemble: e.sousEnsemble || '?', operations: [] }));
    let op = se.operations.find((x) => cle(x.operation) === cle(e.operation));
    if (!op) se.operations.push((op = { operation: e.operation, lignes: [] }));
    op.lignes.push(e);
  }
  // AUTRES RISQUES toujours en dernier
  return [...res.filter((x) => cle(x.sousEnsemble) !== 'autres risques'), ...res.filter((x) => cle(x.sousEnsemble) === 'autres risques')];
}

/**
 * Insère des lignes de la base comme tâches. Sous-ensemble : celui de l'argument, sinon celui du même nom
 * (créé s'il manque, avant AUTRES RISQUES). Une tâche déjà présente (même opération et même libellé) est ignorée.
 * Situation, événements (créés dans la Matrice ER si besoin) et mesures repris ; cotation vide. Photos jamais.
 */
export function insererLignes(a: Affaire, entrees: EntreeRetex[], sousEnsembleId?: Id): { ajoutees: Id[]; ignorees: number; sousEnsemblesCrees: string[]; autreMethode: number } {
  const ajoutees: Id[] = [];
  const crees: string[] = [];
  let ignorees = 0;
  let autreMethode = 0;
  for (const brute of entrees) {
    const e = adapterEntree(brute, a);
    let seId = sousEnsembleId;
    if (!seId) {
      const autres = cle(e.sousEnsemble) === 'autres risques';
      let se = a.sousEnsembles.find((s) => (autres ? s.autresRisques : !s.autresRisques && cle(s.nom) === cle(e.sousEnsemble)));
      if (!se) {
        se = { id: nouvelId(), nom: autres ? 'AUTRES RISQUES' : (e.sousEnsemble || '?').toUpperCase(), ...(autres ? { autresRisques: true } : {}) };
        const i = a.sousEnsembles.findIndex((s) => s.autresRisques);
        if (autres || i < 0) a.sousEnsembles.push(se);
        else a.sousEnsembles.splice(i, 0, se);
        crees.push(se.nom);
      }
      seId = se.id;
    }
    if (a.taches.some((t) => t.sousEnsembleId === seId && cle(t.operation) === cle(e.operation) && cle(t.libelle) === cle(e.tache))) {
      ignorees++;
      continue;
    }
    if (e !== brute) autreMethode++;
    const t = nouvelleTache(a, seId, e.operation, e.tache);
    const an = t.analyse;
    if (e.mode) t.mode = e.mode;
    an.situation = e.situation;
    an.dispositifs = e.dispositifs;
    an.solutionDispositifs = e.solutionDispositifs;
    an.mesures = e.mesures;
    an.solutionMesures = e.solutionMesures;
    for (const lib of e.evenements) {
      let ev = a.referentiel.evenements.find((x) => cle(x.libelle) === cle(lib));
      if (!ev) {
        ev = { id: nouvelId(), libelle: lib };
        a.referentiel.evenements.push(ev);
      }
      if (!an.evenements.includes(ev.id)) an.evenements.push(ev.id);
    }
    // Les tâches d'une même opération restent groupées : on insère après la dernière tâche de cette opération.
    let pos = -1;
    a.taches.forEach((x, k) => {
      if (x.sousEnsembleId === seId && cle(x.operation) === cle(e.operation)) pos = k;
    });
    if (pos >= 0) a.taches.splice(pos + 1, 0, t);
    else a.taches.push(t);
    ajoutees.push(t.id);
  }
  return { ajoutees, ignorees, sousEnsemblesCrees: crees, autreMethode };
}

/**
 * Calcule l'insertion sur une copie, pour connaître le résultat tout de suite ;
 * `appliquer` recopie ensuite les listes modifiées dans l'affaire.
 */
export function preparerInsertion(a: Affaire, entrees: EntreeRetex[], sousEnsembleId?: Id) {
  const copie: Affaire = structuredClone(a);
  const resultat = insererLignes(copie, entrees, sousEnsembleId);
  const appliquer = (d: Affaire) => {
    d.sousEnsembles = copie.sousEnsembles;
    d.taches = copie.taches;
    d.referentiel.evenements = copie.referentiel.evenements;
  };
  return { resultat, appliquer };
}
