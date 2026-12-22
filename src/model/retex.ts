// Base de retour d'expérience (retex) : une base par personne, sur son PC.
// On y verse des blocs relus, sans client, sans n° d'affaire, sans photo et SANS cotation :
// elle sert à proposer situations, événements et mesures déjà rencontrés ; la cotation est toujours refaite.
import type { Affaire, Methode, Tache } from './types';

export interface EntreeRetex {
  id: string;
  /** Type de machine, saisi au versement (ex. « Étiqueteuse »), jamais le client. */
  machine: string;
  sousEnsemble: string;
  operation: string;
  tache: string;
  situation: string;
  /** Libellés des événements redoutés. */
  evenements: string[];
  dispositifs: string;
  solutionDispositifs: string;
  mesures: string;
  solutionMesures: string;
  auteur: string;
  /** Date du versement (AAAA-MM-JJ). */
  date: string;
  /** Tâche d'origine : un nouveau versement de la même tâche remplace l'entrée. */
  origine?: string;
  /** Méthode de l'affaire d'origine ; absent = EN ISO 12100 avec PLr (bases d'avant la v1.1). */
  methode?: Methode;
  /** Mode de marche (méthode DTE-127). */
  mode?: string;
}

/** Même méthode que l'affaire : toute la ligne sert. Sinon, seuls sous-ensemble, opération et tâche (choix, 22/12/2026). */
export const memeMethode = (e: EntreeRetex, a: Pick<Affaire, 'methode'>) => (e.methode ?? 'iso12100') === (a.methode ?? 'iso12100');

export function adapterEntree(e: EntreeRetex, a: Pick<Affaire, 'methode'>): EntreeRetex {
  if (memeMethode(e, a)) return e;
  return { ...e, situation: '', evenements: [], dispositifs: '', solutionDispositifs: '', mesures: '', solutionMesures: '', mode: undefined };
}

export interface BaseRetex {
  format: 'addi6-retex';
  formatVersion: 1;
  entrees: EntreeRetex[];
}

export const baseVide = (): BaseRetex => ({ format: 'addi6-retex', formatVersion: 1, entrees: [] });

export function lireBaseTexte(texte: string): BaseRetex {
  const b = JSON.parse(texte) as BaseRetex;
  if (b?.format !== 'addi6-retex' || !Array.isArray(b.entrees)) throw new Error('Ce fichier n’est pas une base de retour d’expérience.');
  return b;
}

/** Brouillon d'entrée depuis une tâche d'affaire (à relire avant versement). */
export function entreeDepuisTache(a: Affaire, t: Tache, machine: string, auteur: string, date: string): EntreeRetex {
  const se = a.sousEnsembles.find((s) => s.id === t.sousEnsembleId);
  const an = t.analyse;
  return {
    id: crypto.randomUUID(),
    machine,
    sousEnsemble: se?.autresRisques ? 'AUTRES RISQUES' : (se?.nom ?? ''),
    operation: t.operation,
    tache: t.libelle,
    situation: an.situation,
    evenements: an.evenements.map((id) => a.referentiel.evenements.find((e) => e.id === id)?.libelle).filter((x): x is string => Boolean(x)),
    dispositifs: an.dispositifs,
    solutionDispositifs: an.solutionDispositifs,
    mesures: an.mesures,
    solutionMesures: an.solutionMesures,
    auteur,
    date,
    origine: t.id,
    ...(a.methode === 'dte127' ? { methode: 'dte127' as const, mode: t.mode ?? '' } : {}),
  };
}

/** Ajoute ou remplace (même tâche d'origine, ou même id). Retourne le nombre d'ajouts et de remplacements. */
export function verser(base: BaseRetex, entrees: EntreeRetex[]): { ajoutees: number; remplacees: number } {
  let ajoutees = 0;
  let remplacees = 0;
  for (const e of entrees) {
    const i = base.entrees.findIndex((x) => x.id === e.id || (e.origine && x.origine === e.origine));
    if (i >= 0) {
      base.entrees[i] = { ...e, id: base.entrees[i].id };
      remplacees++;
    } else {
      base.entrees.push(e);
      ajoutees++;
    }
  }
  return { ajoutees, remplacees };
}

// ---------- Rapprochement : machine, opération et tâche proches ----------
const MOTS_VIDES = new Set(['le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'et', 'ou', 'a', 'au', 'aux', 'en', 'sur', 'par', 'pour', 'dans', 'd', 'l']);

export function mots(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((m) => m.length > 1 && !MOTS_VIDES.has(m))
      .map((m) => (m.length > 4 ? m.replace(/(es|s|x)$/, '') : m)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const m of a) if (b.has(m)) n++;
  return n / (a.size + b.size - n);
}

export interface Proposition {
  entree: EntreeRetex;
  /** 0 à 1. */
  score: number;
}

/** Entrées proches d'une tâche : la tâche pèse le plus, puis l'opération, puis la machine. */
export function propositions(base: BaseRetex, cible: { machine: string; operation: string; tache: string }, exclureOrigine?: string, max = 5): Proposition[] {
  const mt = mots(cible.tache);
  const mo = mots(cible.operation);
  const mm = mots(cible.machine);
  return base.entrees
    .filter((e) => !exclureOrigine || e.origine !== exclureOrigine)
    .map((e) => {
      const st = jaccard(mt, mots(e.tache));
      const so = jaccard(mo, mots(e.operation));
      const sm = jaccard(mm, mots(e.machine));
      return { entree: e, score: st ? 0.6 * st + 0.25 * so + 0.15 * sm : 0 };
    })
    .filter((p) => p.score >= 0.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, max);
}

// ---------- Versement de toute l'affaire ----------
const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Noms à ne pas verser : client ou fournisseur, site, n° d'affaire (et leurs mots significatifs). */
export function termesSensibles(a: Affaire): string[] {
  const i = a.identification;
  const res = new Set<string>();
  for (const v of [i.client, i.site, i.numeroAffaire]) {
    const t = (v ?? '').trim();
    if (t.length < 3 || t === '?') continue;
    res.add(t);
    // « Cognac Larsen » : on cherche aussi « Larsen » seul (mots de 4 lettres et plus).
    for (const m of t.split(/[\s,;/()-]+/)) if (m.length >= 4 && !/^\d+$/.test(m)) res.add(m);
  }
  return [...res];
}

/** Termes sensibles trouvés dans les textes d'une entrée. */
export function termesTrouves(e: EntreeRetex, termes: string[]): string[] {
  const texte = sansAccents([e.machine, e.sousEnsemble, e.operation, e.tache, e.situation, e.evenements.join(' '), e.dispositifs, e.solutionDispositifs, e.mesures, e.solutionMesures].join(' \n '));
  return termes.filter((t) => new RegExp(`(^|[^a-z0-9])${sansAccents(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(texte));
}

/** Une tâche a-t-elle quelque chose à transmettre (au moins une situation, un événement ou une mesure) ? */
export function tacheUtile(t: Tache): boolean {
  const an = t.analyse;
  return Boolean(an.situation.trim() || an.evenements.length || an.dispositifs.trim() || an.mesures.trim());
}
