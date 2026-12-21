import type { Cotation, NiveauRisque, OptionEvitement, Referentiel } from './types';

// Moteur de cotation : reprend les formules d'un bloc de la rev3.
//   HRN = Gravité × Fréquence × (somme des 5 facteurs d'évitement) × Exposition   (cellule K20)
//   Niveau = premier niveau dont la borne haute ≥ HRN                              (cellule L20)
//   P = P2 si au moins un score C ou au moins trois scores B, sinon P1             (cellule R28)
//   PLr = graphe S, F, P                                                           (cellule M20)

export interface ResultatCotation {
  /** Tous les choix sont faits : HRN et niveau sont définis. */
  complete: boolean;
  hrn: number | null;
  niveau: NiveauRisque | null;
  s: 'S0' | 'S1' | 'S2' | null;
  f: 'F1' | 'F2' | null;
  /** P déduit des scores A, B, C. */
  pCalcule: 'P1' | 'P2' | null;
  /** P retenu : forcé s'il y a un forçage, sinon calculé. */
  p: 'P1' | 'P2' | null;
  /** « PL(c) », « - » si gravité S0 (pas de PLr personnes), null si incomplet. */
  pl: string | null;
  sil: string | null;
}

export function cotationVide(nbFacteurs = 5): Cotation {
  return { gravite: null, frequence: null, evitement: Array(nbFacteurs).fill(null), exposition: null };
}

export function niveauPour(ref: Referentiel, hrn: number): NiveauRisque {
  return ref.niveaux.find((n) => hrn <= n.max) ?? ref.niveaux[ref.niveaux.length - 1];
}

export function pDepuisScores(scores: ('A' | 'B' | 'C')[]): 'P1' | 'P2' {
  const nbC = scores.filter((s) => s === 'C').length;
  const nbB = scores.filter((s) => s === 'B').length;
  return nbC >= 1 || nbB >= 3 ? 'P2' : 'P1';
}

export function calculer(ref: Referentiel, c: Cotation, forceP: 'P1' | 'P2' | null = null): ResultatCotation {
  const g = ref.gravites.find((o) => o.id === c.gravite) ?? null;
  const f = ref.frequences.find((o) => o.id === c.frequence) ?? null;
  const x = ref.expositions.find((o) => o.id === c.exposition) ?? null;
  const ev: (OptionEvitement | null)[] = ref.facteurs.map(
    (fac, i) => fac.options.find((o) => o.id === c.evitement[i]) ?? null,
  );
  const evComplet = ev.every((o) => o !== null);

  const pCalcule = evComplet ? pDepuisScores(ev.map((o) => o!.score)) : null;
  const p = forceP ?? pCalcule;

  const complete = g !== null && f !== null && x !== null && evComplet;
  const hrn = complete ? arrondi(g!.valeur * f!.valeur * ev.reduce((s, o) => s + o!.valeur, 0) * x!.valeur) : null;

  let pl: string | null = null;
  let sil: string | null = null;
  if (g && f && p) {
    if (g.s === 'S0') {
      pl = '-';
      sil = 'N/A';
    } else {
      const cas = ref.graphePL[`${g.s}${f.f}${p}`];
      pl = cas?.pl ?? null;
      sil = cas?.sil ?? null;
    }
  }

  return {
    complete,
    hrn,
    niveau: hrn === null ? null : niveauPour(ref, hrn),
    s: g?.s ?? null,
    f: f?.f ?? null,
    pCalcule,
    p,
    pl,
    sil,
  };
}

/** Évite les 42.750000000001 des multiplications de décimaux. */
function arrondi(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}
