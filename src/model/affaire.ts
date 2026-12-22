import { cotationVide } from './cotation';
import { lireBibliotheque } from './bibliotheque';
import { lireProfil, REF_DOCUMENT_DEFAUT } from './profil';
import { referentielParDefaut } from './referentiel';
import type { Affaire, Analyse, SousEnsemble, Tache } from './types';

export function nouvelId(): string {
  return crypto.randomUUID();
}

export function aujourdhui(): string {
  return new Date().toISOString().slice(0, 10);
}

export const ID_AUTRES_RISQUES = 'autres-risques';

export function analyseVide(nbFacteurs = 5): Analyse {
  return {
    situation: '',
    evenements: [],
    initiale: cotationVide(nbFacteurs),
    forceP: null,
    justificationForceP: '',
    dispositifs: '',
    solutionDispositifs: '',
    mesures: '',
    solutionMesures: '',
    apres: cotationVide(nbFacteurs),
  };
}

export function nouvelleAffaire(redacteur = ''): Affaire {
  const date = aujourdhui();
  return {
    format: 'addi6-ar',
    formatVersion: 2,
    id: nouvelId(),
    identification: {
      type: 'client',
      client: '',
      fabricant: '',
      site: '',
      machine: '',
      numeroMachine: '',
      etat: '',
      dateFabrication: '',
      dateModification: '',
      normeC: '',
      numeroAffaire: '',
      refDocument: lireProfil().refDocument.trim() || REF_DOCUMENT_DEFAUT,
      indice: 'A',
      date,
      redacteur,
      revuPar: '',
    },
    versions: [{ id: nouvelId(), indice: 'A', date, auteur: redacteur, motif: 'Création' }],
    descriptif: {
      methode: '',
      usagePrevu: '',
      mauvaisUsage: '',
      limitesEspace: '',
      limitesTemps: '',
      phasesVie: 'Transport, installation, mise en service, production, réglage, nettoyage, maintenance, démantèlement',
      operateurs: '',
      equipements: [],
    },
    sousEnsembles: [{ id: ID_AUTRES_RISQUES, nom: 'AUTRES RISQUES', autresRisques: true }],
    taches: [],
    documentsManquants: [],
    referentiel: typeof localStorage === 'undefined' ? referentielParDefaut() : lireBibliotheque(),
    modifieLe: new Date().toISOString(),
    modifiePar: redacteur,
  };
}

export function nouvelleTache(affaire: Affaire, sousEnsembleId: string, operation = '', libelle = ''): Tache {
  return {
    id: nouvelId(),
    sousEnsembleId,
    operation,
    libelle,
    commentaire: '',
    analyse: analyseVide(affaire.referentiel.facteurs.length),
  };
}

/** Sous-ensembles dans l'ordre d'affichage : ceux de la machine, puis AUTRES RISQUES en dernier. */
export function sousEnsemblesOrdonnes(affaire: Affaire): SousEnsemble[] {
  return [...affaire.sousEnsembles.filter((s) => !s.autresRisques), ...affaire.sousEnsembles.filter((s) => s.autresRisques)];
}

/** Libellé du sous-ensemble tel qu'il apparaît dans DATA (« TOUS » pour AUTRES RISQUES). */
export function nomDansData(se: SousEnsemble): string {
  return se.autresRisques ? 'TOUS' : se.nom;
}

export interface Numerotation {
  /** Numéro d'opération dans le sous-ensemble (« OPERATION 1 »). */
  operation: number;
  /** Numéro de tâche dans le sous-ensemble (« TÂCHE 1 »). */
  tache: number;
}

/** Numérotation des blocs comme dans la rev3 : par sous-ensemble, dans l'ordre de DATA. */
export function numerotation(affaire: Affaire): Map<string, Numerotation> {
  const res = new Map<string, Numerotation>();
  for (const se of affaire.sousEnsembles) {
    const ops: string[] = [];
    let n = 0;
    for (const t of affaire.taches.filter((t) => t.sousEnsembleId === se.id)) {
      const cle = t.operation.trim().toUpperCase();
      if (!ops.includes(cle)) ops.push(cle);
      n += 1;
      res.set(t.id, { operation: ops.indexOf(cle) + 1, tache: n });
    }
  }
  return res;
}

/** Tâches d'un sous-ensemble, dans l'ordre de DATA. */
export function tachesDe(affaire: Affaire, sousEnsembleId: string): Tache[] {
  return affaire.taches.filter((t) => t.sousEnsembleId === sousEnsembleId);
}

/** Nom de fichier daté : « <réf>_v21_12_2026 ». */
export function nomFichierDate(affaire: Affaire, date = new Date()): string {
  const j = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const base = affaire.identification.refDocument.trim() || 'Affaire';
  return `${base.replace(/[\\/:*?"<>|]/g, '_')}_v${j}_${m}_${date.getFullYear()}`;
}

/** Un document reste « à obtenir » tant qu'il n'est ni reçu ni jugé pas nécessaire. */
export function aObtenir(d: { etat: string }): boolean {
  return d.etat !== 'recu' && d.etat !== 'non-necessaire';
}
