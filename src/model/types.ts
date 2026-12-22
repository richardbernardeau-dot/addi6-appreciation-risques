// Modèle de données d'une affaire d'appréciation des risques (EN ISO 12100).
// Une affaire = un fichier .addi6ar (JSON). Chaque élément porte un id stable,
// ce qui garantit la même numérotation partout (écrans, Excel, PDF).

export type Id = string;

/** Une valeur d'une liste de cotation (une ligne de Reference Tables). */
export interface OptionCotation {
  id: Id;
  valeur: number;
  /** Bloc 1 : la désignation, qui porte la cotation (ex. « LESION LEGERE »). */
  libelle: string;
  /** Bloc 2 : l'explication, texte libre propre à l'affaire (ex. « réversible sans séquelle… »). */
  explication: string;
}

export interface OptionGravite extends OptionCotation {
  /** S0, S1 ou S2 : sert au graphe du PLr. */
  s: 'S0' | 'S1' | 'S2';
}

export interface OptionFrequence extends OptionCotation {
  /** F1 ou F2 : sert au graphe du PLr. */
  f: 'F1' | 'F2';
}

export interface OptionEvitement extends OptionCotation {
  /** Score A, B ou C : sert à déduire P1 ou P2. */
  score: 'A' | 'B' | 'C';
}

/** Un des 5 facteurs d'évitement (Utilisateur, Vitesse, Écartement, Reconnaissance, Complexité). */
export interface FacteurEvitement {
  id: Id;
  nom: string;
  options: OptionEvitement[];
}

export interface NiveauRisque {
  /** Borne haute incluse du HRN pour ce niveau. */
  max: number;
  libelle: string;
  couleur: string;
  delai: string;
}

export interface CasePL {
  pl: string;
  sil: string;
}

export interface EvenementRedoute {
  id: Id;
  libelle: string;
}

/** Reference Tables + Matrice ER. Une copie par affaire, issue de la bibliothèque. */
export interface Referentiel {
  gravites: OptionGravite[];
  frequences: OptionFrequence[];
  facteurs: FacteurEvitement[];
  expositions: OptionCotation[];
  niveaux: NiveauRisque[];
  /** Clé "S2F1P1" → PLr et SIL. */
  graphePL: Record<string, CasePL>;
  evenements: EvenementRedoute[];
}

/** Choix faits dans les listes de cotation (ids d'options). */
export interface Cotation {
  gravite: Id | null;
  frequence: Id | null;
  /** Un choix par facteur d'évitement, dans l'ordre de referentiel.facteurs. */
  evitement: (Id | null)[];
  exposition: Id | null;
}

/** Le bloc d'analyse d'une tâche (un bloc de l'onglet du sous-ensemble). */
export interface Analyse {
  situation: string;
  /** Ids d'événements redoutés de la Matrice ER. */
  evenements: Id[];
  initiale: Cotation;
  /** Forçage de P (case U28 de la rev3) : null = P calculé. */
  forceP: 'P1' | 'P2' | null;
  justificationForceP: string;
  dispositifs: string;
  solutionDispositifs: string;
  mesures: string;
  solutionMesures: string;
  apres: Cotation;
  /** Photos du bloc, réduites à l'ajout (JPEG en data URL). Absent dans les fichiers anciens. */
  photos?: Photo[];
  /** Cotation « Sans PL, guide DTE-127 » (affaires de cette méthode seulement). */
  dte?: CotationDte;
}

/** Notes DTE-127 : E (1-5), F (1-4), G (1-4) ; résiduel avec la Maîtrise M (1-4). null = non noté. */
export interface CotationDte {
  e: number | null;
  f: number | null;
  g: number | null;
  m: number | null;
  er: number | null;
  fr: number | null;
  gr: number | null;
}

/** Photo d'un bloc d'analyse. Jamais versée dans la base de retour d'expérience. */
export interface Photo {
  id: Id;
  /** data:image/jpeg;base64,… */
  image: string;
  largeur: number;
  hauteur: number;
  legende: string;
}

/** Une ligne de DATA : sous-ensemble, opération, tâche, commentaire, et son bloc d'analyse. */
export interface Tache {
  id: Id;
  sousEnsembleId: Id;
  operation: string;
  libelle: string;
  commentaire: string;
  /** Mode de marche (méthode DTE-127) : NORMAL, REGLAGE, MAINTENANCE, NETTOYAGE… */
  mode?: string;
  analyse: Analyse;
}

export interface SousEnsemble {
  id: Id;
  nom: string;
  /** AUTRES RISQUES : tout ce qui ne relève pas de la production (« TOUS » dans DATA). */
  autresRisques?: boolean;
}

export interface Equipement {
  id: Id;
  nom: string;
  fabricant: string;
  type: string;
  numeroSerie: string;
  dateFabrication: string;
  certification: string;
}

export interface Version {
  id: Id;
  indice: string;
  date: string;
  auteur: string;
  motif: string;
}

export interface DocumentManquant {
  id: Id;
  intitule: string;
  etat: 'a-demander' | 'demande' | 'recu' | 'non-necessaire';
  /** Date de la demande (AAAA-MM-JJ), vide si pas encore demandé. */
  dateDemande?: string;
  commentaire: string;
}

export interface Identification {
  type: 'client' | 'fournisseur';
  client: string;
  fabricant: string;
  site: string;
  machine: string;
  numeroMachine: string;
  etat: '' | 'neuve' | 'modifiee' | 'renovee';
  dateFabrication: string;
  dateModification: string;
  normeC: string;
  numeroAffaire: string;
  refDocument: string;
  indice: string;
  date: string;
  redacteur: string;
  revuPar: string;
  /** Sous-dossier machine choisi au rangement (…\<client>\<machine>), vide ou absent = dossier du client. */
  dossierMachine?: string;
}

export interface Descriptif {
  methode: string;
  usagePrevu: string;
  mauvaisUsage: string;
  limitesEspace: string;
  limitesTemps: string;
  phasesVie: string;
  operateurs: string;
  equipements: Equipement[];
}

export type Methode = 'iso12100' | 'dte127';

export interface Affaire {
  format: 'addi6-ar';
  /** 1 : v0.1–v0.2.0 ; 2 : désignation et explication séparées. */
  formatVersion: 1 | 2;
  id: Id;
  identification: Identification;
  versions: Version[];
  descriptif: Descriptif;
  sousEnsembles: SousEnsemble[];
  taches: Tache[];
  documentsManquants: DocumentManquant[];
  referentiel: Referentiel;
  /** Méthode de cotation, choisie à la création : absent = EN ISO 12100 avec PLr. */
  methode?: Methode;
  /** Affaire d'origine quand celle-ci a été créée par « Dupliquer… ». */
  dupliqueeDe?: Id;
  modifieLe: string;
  modifiePar: string;
}
