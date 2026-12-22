import { analyseVide, nouvelleAffaire, nouvelId, ID_AUTRES_RISQUES } from './affaire';
import { libelleComplet, separer } from './libelles';
import type { Affaire, Cotation, OptionCotation, Referentiel } from './types';

// Passerelle avec l'Excel au format rev3 : retrouver une option de cotation
// à partir du libellé choisi dans une liste déroulante de l'Excel.

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

export function cotationDepuisLibelles(
  ref: Referentiel,
  l: { gravite?: string | null; frequence?: string | null; evitement?: (string | null)[]; exposition?: string | null },
): Cotation {
  // D'abord le libellé complet (désignation : explication), sinon la seule désignation :
  // un ancien document dont l'explication diffère est quand même reconnu.
  const trouve = <T extends OptionCotation>(opts: T[], lib?: string | null) => {
    if (!lib) return null;
    return (
      opts.find((o) => norm(libelleComplet(o)) === norm(lib))?.id ??
      opts.find((o) => norm(o.libelle) === norm(separer(lib).designation))?.id ??
      null
    );
  };
  return {
    gravite: trouve(ref.gravites, l.gravite),
    frequence: trouve(ref.frequences, l.frequence),
    evitement: ref.facteurs.map((f, i) => trouve(f.options, l.evitement?.[i])),
    exposition: trouve(ref.expositions, l.exposition),
  };
}

/** Un bloc tel qu'extrait d'un onglet d'analyse de la rev3. */
export interface BlocRev3 {
  sheet: string;
  operation: string | null;
  tache: string | null;
  situation: string | null;
  er: string[];
  dispositifs: string | null;
  solutionDisp: string | null;
  mesures: string | null;
  solutionMes: string | null;
  gravite: string | null;
  frequence: string | null;
  evitement: (string | null)[];
  exposition: string | null;
  res: (string | null)[];
}

/** Construit une affaire à partir des blocs d'une rev3 (un onglet d'analyse = un sous-ensemble). */
export function affaireDepuisBlocsRev3(
  blocs: BlocRev3[],
  referentiel?: Referentiel,
  resoudre: typeof cotationDepuisLibelles = cotationDepuisLibelles,
): Affaire {
  const a = nouvelleAffaire();
  if (referentiel) a.referentiel = referentiel;
  const ref = a.referentiel;
  for (const b of blocs) {
    let seId = ID_AUTRES_RISQUES;
    if (b.sheet.toUpperCase() !== 'AUTRES RISQUES') {
      let se = a.sousEnsembles.find((s) => s.nom === b.sheet);
      if (!se) {
        se = { id: nouvelId(), nom: b.sheet };
        a.sousEnsembles.splice(a.sousEnsembles.length - 1, 0, se);
      }
      seId = se.id;
    }
    const analyse = analyseVide(ref.facteurs.length);
    analyse.situation = b.situation ?? '';
    analyse.dispositifs = b.dispositifs ?? '';
    analyse.solutionDispositifs = b.solutionDisp ?? '';
    analyse.mesures = b.mesures ?? '';
    analyse.solutionMesures = b.solutionMes ?? '';
    analyse.evenements = b.er.map((lib) => {
      let ev = ref.evenements.find((e) => norm(e.libelle) === norm(lib));
      if (!ev) {
        ev = { id: nouvelId(), libelle: lib };
        ref.evenements.push(ev);
      }
      return ev.id;
    });
    analyse.initiale = resoudre(ref, b);
    analyse.apres = resoudre(ref, {
      gravite: b.res[0],
      frequence: b.res[1],
      evitement: b.res.slice(2, 7),
      exposition: b.res[7],
    });
    a.taches.push({
      id: nouvelId(),
      sousEnsembleId: seId,
      operation: b.operation ?? '',
      libelle: b.tache ?? '',
      commentaire: '',
      analyse,
    });
  }
  return a;
}
