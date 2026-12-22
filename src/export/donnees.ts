// Données communes aux exports PDF et Excel : mêmes numéros, mêmes calculs que les écrans.
import { aObtenir, nomDansData, numerotation, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { calculer, type ResultatCotation } from '../model/cotation';
import { libelleComplet } from '../model/libelles';
import type { Affaire, Cotation, DocumentManquant, OptionCotation, Photo, SousEnsemble, Tache } from '../model/types';

export interface LigneCritere {
  /** « Gravité », « Fréquence », nom du facteur, « Exposition ». */
  critere: string;
  /** S1, F2, A/B/C… */
  code: string;
  valeur: number | null;
  /** « DÉSIGNATION : explication » (les 2 blocs réunis, comme dans les documents). */
  texte: string;
  designation: string;
}

export interface BlocExport {
  tache: Tache;
  se: SousEnsemble;
  numOperation: number;
  numTache: number;
  brut: ResultatCotation;
  residuel: ResultatCotation;
  criteresBrut: LigneCritere[];
  criteresResiduel: LigneCritere[];
  evenements: string[];
  /** Somme des valeurs des 5 facteurs d'évitement (Σ du HRN). */
  sommeEvitement: number | null;
  codeSFP: string;
}

export function criteres(a: Affaire, c: Cotation): LigneCritere[] {
  const ref = a.referentiel;
  const l = (critere: string, o: OptionCotation | undefined, code: string): LigneCritere => ({
    critere,
    code: o ? code : '',
    valeur: o ? o.valeur : null,
    texte: o ? libelleComplet(o) : '',
    designation: o ? o.libelle : '',
  });
  const g = ref.gravites.find((o) => o.id === c.gravite);
  const f = ref.frequences.find((o) => o.id === c.frequence);
  const res: LigneCritere[] = [l('Gravité', g, g?.s ?? ''), l('Fréquence', f, f?.f ?? '')];
  ref.facteurs.forEach((fa, i) => {
    const o = fa.options.find((x) => x.id === c.evitement[i]);
    res.push(l(fa.nom, o, o?.score ?? ''));
  });
  res.push(l('Exposition', ref.expositions.find((o) => o.id === c.exposition), 'Ex'));
  return res;
}

export function blocsDe(a: Affaire, se: SousEnsemble): BlocExport[] {
  const num = numerotation(a);
  return tachesDe(a, se.id).map((t) => {
    const an = t.analyse;
    const brut = calculer(a.referentiel, an.initiale, an.forceP);
    const residuel = calculer(a.referentiel, an.apres, null);
    const cb = criteres(a, an.initiale);
    const ev = cb.slice(2, 2 + a.referentiel.facteurs.length);
    return {
      tache: t,
      se,
      numOperation: num.get(t.id)!.operation,
      numTache: num.get(t.id)!.tache,
      brut,
      residuel,
      criteresBrut: cb,
      criteresResiduel: criteres(a, an.apres),
      evenements: an.evenements.map((id) => a.referentiel.evenements.find((e) => e.id === id)?.libelle).filter((x): x is string => Boolean(x)),
      sommeEvitement: ev.every((x) => x.valeur !== null) ? ev.reduce((s, x) => s + (x.valeur ?? 0), 0) : null,
      codeSFP: brut.s && brut.f && brut.p ? `${brut.s}${brut.f}${brut.p}` : '',
    };
  });
}

export function tousLesBlocs(a: Affaire): BlocExport[] {
  return sousEnsemblesOrdonnes(a).flatMap((se) => blocsDe(a, se));
}

export function hrnTexte(r: ResultatCotation): string {
  if (r.hrn === null) return 'À coter';
  return String(Math.round(r.hrn * 100) / 100).replace('.', ',');
}

export function dateFr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
}

export const ETATS_DOC: Record<DocumentManquant['etat'], string> = {
  'a-demander': 'À demander',
  demande: 'Demandé',
  recu: 'Reçu',
  'non-necessaire': 'Pas nécessaire',
};

export const ETATS_MACHINE: Record<string, string> = { neuve: 'Neuve', modifiee: 'Modifiée', renovee: 'Rénovée', '': '?' };

/** Texte ou « ? » : on n'invente rien. */
export function ou(v: string | undefined | null, defaut = '?'): string {
  return v && v.trim() ? v.trim() : defaut;
}

export { aObtenir, nomDansData };

/** Couleur de texte lisible sur une couleur de niveau. */
export function texteSur(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return '#000000';
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#000000' : '#ffffff';
}

export const JAUNE_CRITERE = '#FFF2A8';
export const ROUGE_CRITERE = '#F8C4C4';

/** Couleur d'une ligne de critère : niveau 1 (S1, F1, P1, facteur B) jaune, niveau 2 (S2, F2, P2, facteur C) rouge. */
export function couleurCritere(code: string): string | null {
  if (/^[SFP]1$/.test(code) || code === 'B') return JAUNE_CRITERE;
  if (/^[SFP]2$/.test(code) || code === 'C') return ROUGE_CRITERE;
  return null;
}

export interface PhotoExport {
  /** Repère : nom du sous-ensemble, suivi d'un numéro s'il a plusieurs photos (« LASER 2 »). */
  repere: string;
  photo: Photo;
  bloc: BlocExport;
}

/** Toutes les photos de l'affaire, par sous-ensemble, dans l'ordre des blocs. */
export function photosNumerotees(a: Affaire): PhotoExport[] {
  const res: PhotoExport[] = [];
  for (const se of sousEnsemblesOrdonnes(a)) {
    const nom = se.autresRisques ? 'AUTRES RISQUES' : se.nom || '?';
    const liste = blocsDe(a, se).flatMap((bloc) => (bloc.tache.analyse.photos ?? []).map((photo) => ({ photo, bloc })));
    liste.forEach((x, k) => res.push({ ...x, repere: liste.length > 1 ? `${nom} ${k + 1}` : nom }));
  }
  return res;
}

/** Détail sous le repère : « Opération 1 · Tâche 2 : Régler la cellule – légende ». */
export function detailPhoto(p: PhotoExport): string {
  const b = p.bloc;
  return [`Opération ${b.numOperation} · Tâche ${b.numTache} : ${b.tache.libelle || '?'}`, p.photo.legende.trim()].filter(Boolean).join(' – ');
}
