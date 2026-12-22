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
  /** Tâche d'origine : un nouveau versement de la même tâche de la même affaire remplace l'entrée. */
  origine?: string;
  /** Affaire d'origine (identifiant interne, jamais le nom du client) ; absent = versée avant la v1.2.1. */
  affaire?: string;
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
    affaire: a.id,
    ...(a.methode === 'dte127' ? { methode: 'dte127' as const, mode: t.mode ?? '' } : {}),
  };
}

const norm = (x: string | undefined) => (x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Contenu d'une ligne (sans type de machine, auteur ni date) : deux lignes de même contenu sont des doublons. */
export function contenuLigne(e: EntreeRetex): string {
  return [
    e.methode ?? 'iso12100',
    e.mode,
    e.sousEnsemble,
    e.operation,
    e.tache,
    e.situation,
    [...e.evenements].map(norm).sort().join('+'),
    e.dispositifs,
    e.solutionDispositifs,
    e.mesures,
    e.solutionMesures,
  ]
    .map(norm)
    .join('|');
}

/** Affaire créée par « Dupliquer… » (champ dupliqueeDe, ou historique des copies faites en v1.2.0). */
export const estCopie = (a: Pick<Affaire, 'dupliqueeDe' | 'versions'>) =>
  Boolean(a.dupliqueeDe) || a.versions.some((v) => v.motif.startsWith('Création par duplication'));

/**
 * Ligne de la base qui vient de cette tâche de cette affaire (celle qu'un nouveau versement met à jour).
 * Lignes versées avant la v1.2.1 (sans affaire) : rattachées à la tâche, sauf depuis une copie.
 */
export function ligneDeLaTache(base: BaseRetex, tacheId: string, affaireId: string, copie = false): EntreeRetex | undefined {
  return (
    base.entrees.find((x) => x.origine === tacheId && x.affaire === affaireId) ??
    (copie ? undefined : base.entrees.find((x) => x.origine === tacheId && !x.affaire))
  );
}

/**
 * Verse des lignes dans la base :
 * - même tâche de la même affaire (ou même id) : la ligne est mise à jour ;
 * - contenu identique à une ligne existante : rien n'est ajouté (pas de doublon) ;
 * - sinon (autre affaire, copie modifiée…) : nouvelle ligne, les variantes sont toutes gardées.
 * `copie` : les lignes viennent d'une affaire dupliquée (ne reprend jamais une ligne d'avant la v1.2.1).
 */
export function verser(base: BaseRetex, entrees: EntreeRetex[], copie = false): { ajoutees: number; remplacees: number; identiques: number } {
  let ajoutees = 0;
  let remplacees = 0;
  let identiques = 0;
  for (const e of entrees) {
    let i = base.entrees.findIndex((x) => x.id === e.id);
    if (i < 0 && e.origine && e.affaire) {
      const l = ligneDeLaTache(base, e.origine, e.affaire, copie);
      if (l) i = base.entrees.indexOf(l);
    }
    const contenu = contenuLigne(e);
    if (i >= 0) {
      if (contenuLigne(base.entrees[i]) === contenu) {
        // Ligne d'avant la v1.2.1 : on la rattache à l'affaire, pour que la prochaine correction la mette à jour.
        if (!base.entrees[i].affaire && e.affaire) base.entrees[i] = { ...base.entrees[i], affaire: e.affaire };
        identiques++;
      } else {
        base.entrees[i] = { ...e, id: base.entrees[i].id };
        remplacees++;
      }
      continue;
    }
    const j = base.entrees.findIndex((x) => contenuLigne(x) === contenu);
    if (j >= 0) {
      identiques++;
      continue;
    }
    base.entrees.push(e);
    ajoutees++;
  }
  return { ajoutees, remplacees, identiques };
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

// ---------- Recherche dans la base : début des mots, dès le premier caractère ----------
const plier = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Mots d'un texte : morceaux entre espaces (gardent « n°6 », « + ») et morceaux de lettres ou chiffres (« n », « 6 »). */
function motsRecherche(s: string): string[] {
  const t = plier(s);
  return [...new Set([...t.split(/\s+/), ...t.split(/[^a-z0-9]+/)].filter(Boolean))];
}

const commencePar = (ms: string[], q: string) => ms.some((m) => m.startsWith(q));

/**
 * Recherche au fil de la frappe : chaque morceau tapé (lettres, chiffres ou signes, sans longueur minimale)
 * doit commencer un mot de la ligne, dans n'importe quel ordre, sans tenir compte des accents ni des majuscules.
 * Les lignes dont la tâche, l'opération ou le sous-ensemble répondent à tout passent en premier.
 */
export function rechercherBase(entrees: EntreeRetex[], texte: string): EntreeRetex[] {
  const qs = plier(texte).split(/\s+/).filter(Boolean);
  if (!qs.length) return entrees;
  const res: { e: EntreeRetex; score: number; k: number }[] = [];
  entrees.forEach((e, k) => {
    const tout = motsRecherche([e.machine, e.sousEnsemble, e.operation, e.tache, e.mode ?? '', e.situation, e.evenements.join(' '), e.dispositifs, e.solutionDispositifs, e.mesures, e.solutionMesures].join(' '));
    if (!qs.every((q) => commencePar(tout, q))) return;
    const titre = motsRecherche([e.sousEnsemble, e.operation, e.tache].join(' '));
    res.push({ e, score: qs.filter((q) => commencePar(titre, q)).length, k });
  });
  return res.sort((a, b) => b.score - a.score || a.k - b.k).map((x) => x.e);
}
