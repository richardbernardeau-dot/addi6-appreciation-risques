import type { Affaire, CotationDte, Tache } from './types';
import { lireProfil, REF_DOCUMENT_DTE_DEFAUT } from './profil';

// Méthode « Sans PL, guide DTE-127 », d'après le classeur
// (DS6.1-03A - ANALYSE de RISQUE guide DTE-127, version corrigée du 22/12/2026) :
// score initial = E × F × G ; score résiduel = (E × F × G) ÷ M. Définitions = commentaires des en-têtes.

export interface NoteDte {
  valeur: number;
  libelle: string;
  explication: string;
}

export const NOTES_EXPOSITION: NoteDte[] = [
  { valeur: 1, libelle: 'EXPOSITION très FAIBLE', explication: '1 h / An' },
  { valeur: 2, libelle: 'EXPOSITION FAIBLE à MOYENNE', explication: '1 h / Mois' },
  { valeur: 3, libelle: 'EXPOSITION MOYENNE à ELEVEE', explication: '1 h / Jour' },
  { valeur: 4, libelle: 'EXPOSITION ELEVEE', explication: '> 3 h / Jour' },
  { valeur: 5, libelle: 'PERMANENTE', explication: '' },
];
export const NOTES_FREQUENCE: NoteDte[] = [
  { valeur: 1, libelle: 'RARE', explication: 'Entre 1 et 2 fois par an' },
  { valeur: 2, libelle: 'OCCASIONNELLE', explication: '1 à 2 fois par mois' },
  { valeur: 3, libelle: 'FREQUENT', explication: '1 à 2 fois par semaine' },
  { valeur: 4, libelle: 'PERMANENT', explication: '1 à plusieurs fois par jour' },
];
export const NOTES_GRAVITE: NoteDte[] = [
  { valeur: 1, libelle: 'TRES FAIBLE', explication: 'aucune conséquence sur la Santé Humaine' },
  { valeur: 2, libelle: 'FAIBLE', explication: 'Blessures légères ou superficielles (soins ou accident sans arrêt) ou arrêt de moins de 30 jours' },
  {
    valeur: 3,
    libelle: 'IMPORTANTE',
    explication: 'Blessures grave pouvant entraîner une IPP (irréversible) ou un arrêt de travail supérieur à 30 jours, développement possible de maladies professionnelles',
  },
  { valeur: 4, libelle: 'MAJEURE', explication: 'Risque pouvant être mortel ou maladie professionnelle reconnue' },
];
export const NOTES_MAITRISE: NoteDte[] = [
  { valeur: 1, libelle: 'INEXISTANTE', explication: 'Personnel non formé et / ou expérience insuffisante our tenir le poste' },
  { valeur: 2, libelle: 'PAS ADAPTEE', explication: '1seul titulaire au poste, les sécurités sont inopérantes, sans mode opératoire écrit et partagé.' },
  {
    valeur: 3,
    libelle: 'INEFFICACE',
    explication: 'Plusieurs personnes travaillent au poste, les sécurités sont en place mais pas adaptées, le mode opératoire est écrit mais pas respecté.',
  },
  { valeur: 4, libelle: 'PERFORMANTE', explication: 'Le personnel est expérimenté, les sécurités sont adaptées, le mode opératoire est effectif et adapté.' },
];

export const MODES_DTE = ['NORMAL', 'REGLAGE', 'MAINTENANCE', 'NETTOYAGE'];

export interface NiveauDte {
  max: number;
  libelle: string;
  seuil: string;
  couleur: string;
  texte: string;
}
/** Seuils validés le 22/12/2026 ; couleurs de l'onglet Critères. */
export const NIVEAUX_DTE: NiveauDte[] = [
  { max: 8, libelle: 'ACCEPTABLE', seuil: '8 et moins', couleur: '#C3D69B', texte: '#000000' },
  { max: 15, libelle: 'TRES FAIBLE', seuil: 'Plus de 8 à 15', couleur: '#9BBB59', texte: '#000000' },
  { max: 45, libelle: 'IMPORTANT', seuil: 'Plus de 15 à 45', couleur: '#FFFF00', texte: '#000000' },
  { max: 64, libelle: 'SEVERE', seuil: 'Plus de 45 à 64', couleur: '#F79646', texte: '#000000' },
  { max: Number.MAX_VALUE, libelle: 'INACCEPTABLE', seuil: 'Plus de 64 (80)', couleur: '#FF0000', texte: '#FFFFFF' },
];

export const dteVide = (): CotationDte => ({ e: null, f: null, g: null, m: null, er: null, fr: null, gr: null });

export interface ResultatDte {
  score: number | null;
  niveau: NiveauDte | null;
}

export function niveauDte(score: number | null): NiveauDte | null {
  if (score === null) return null;
  return NIVEAUX_DTE.find((n) => score <= n.max) ?? null;
}

export function initialDte(c: CotationDte | undefined): ResultatDte {
  const score = c && c.e && c.f && c.g ? c.e * c.f * c.g : null;
  return { score, niveau: niveauDte(score) };
}

export function residuelDte(c: CotationDte | undefined): ResultatDte {
  const score = c && c.m && c.er && c.fr && c.gr ? (c.er * c.fr * c.gr) / c.m : null;
  return { score, niveau: niveauDte(score) };
}

export const scoreTexte = (s: number | null) => (s === null ? 'À coter' : String(Math.round(s * 10) / 10).replace('.', ','));

export const estDte = (a: Pick<Affaire, 'methode'>) => a.methode === 'dte127';

export const NOMS_METHODES = { iso12100: 'EN ISO 12100 avec PLr', dte127: 'Sans PL, guide DTE-127' } as const;

/** Une tâche est-elle cotée (risque initial), selon la méthode de l'affaire ? */
export function tacheCotee(a: Affaire, t: Tache, complete: (t: Tache) => boolean): boolean {
  return estDte(a) ? initialDte(t.analyse.dte).score !== null : complete(t);
}

/** Liste « Evénement redouté / dommage possible » de l'onglet Critères du classeur DTE-127. */
export const EVENEMENTS_DTE = [
  'Bruit',
  'Brûlure Chimique',
  'Brûlure Thermique',
  'Chocs Bâti machine',
  'Chutes de hauteur',
  'Chutes de plain pied',
  'Corps étranger dans les yeux',
  'Coupures, piqûres',
  'Douleur musculaire ou articulaire',
  'Ecrasement, cisaillement, entraînement, happement…',
  "Electrocution, d'électrisation",
  'Incendie',
  'Pincement',
  'Points rentrants',
  "Projections d'objets",
  'Zone ATEX',
];

/** Passe une affaire neuve en méthode DTE-127 : la liste des dommages possibles devient celle du classeur. */
export function enMethodeDte(a: Affaire, nouvelId: () => string): Affaire {
  a.methode = 'dte127';
  a.identification.refDocument = lireProfil().refDocumentDte.trim() || REF_DOCUMENT_DTE_DEFAUT;
  a.referentiel.evenements = EVENEMENTS_DTE.map((libelle) => ({ id: nouvelId(), libelle }));
  return a;
}
