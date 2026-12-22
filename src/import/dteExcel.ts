// Import d'un classeur « Sans PL, guide DTE-127 » (modèle DS6.1-03A) : un onglet par sous-ensemble,
// en-têtes N°, MODE, OPERATION, TACHES, SITUATION DANGEREUSE, Evénement redouté, E, F, G, SCORE,
// « Sur quelle composante agir ? », MAÎTRISE, E, F, G, SCORE. Seules les valeurs saisies sont lues
// (les scores sont recalculés par l'appli) ; le classeur n'est pas modifié.
import type { Workbook, Worksheet } from 'exceljs';
import { aujourdhui, ID_AUTRES_RISQUES, nouvelId, nouvelleAffaire, analyseVide } from '../model/affaire';
import { dteVide, enMethodeDte } from '../model/dte';
import type { CotationDte } from '../model/types';
import { aDroiteDe, texte, type ResultatImport } from './rev3Excel';

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

interface Colonnes {
  ligne: number;
  mode: number;
  operation: number;
  tache: number;
  situation: number;
  dommage?: number;
  e: number;
  f: number;
  g: number;
  mesures?: number;
  m?: number;
  er?: number;
  fr?: number;
  gr?: number;
}

/** Repère la ligne d'en-têtes d'un onglet DTE-127 (dans les 20 premières lignes). */
function colonnes(ws: Worksheet): Colonnes | null {
  for (let r = 1; r <= Math.min(20, ws.rowCount); r++) {
    const row = ws.getRow(r);
    const cols: { col: number; t: string }[] = [];
    row.eachCell((c) => cols.push({ col: Number(c.col), t: norm(texte(c)) }));
    const trouve = (test: (t: string) => boolean, apres = 0) => cols.find((x) => x.col > apres && test(x.t))?.col;
    const mode = trouve((t) => t === 'mode');
    const situation = trouve((t) => t.startsWith('situation dangereuse'));
    const e = trouve((t) => t === 'exposition');
    if (!mode || !situation || !e) continue;
    const operation = trouve((t) => t === 'operation');
    const tache = trouve((t) => t === 'taches' || t === 'tache');
    const f = trouve((t) => t === 'frequence', e);
    const g = trouve((t) => t === 'gravite', e);
    if (!operation || !tache || !f || !g) continue;
    const m = trouve((t) => t === 'maitrise');
    // « Sur quelle composante agir ? » est fusionnée sur 2 lignes : on la cherche aussi au-dessus.
    let mesures = trouve((t) => t.startsWith('sur quelle composante'));
    if (!mesures) ws.getRow(r - 1).eachCell((c) => {
      if (!mesures && norm(texte(c)).startsWith('sur quelle composante')) mesures = Number(c.col);
    });
    return {
      ligne: r,
      mode,
      operation,
      tache,
      situation,
      dommage: trouve((t) => t.includes('redoute') || t.includes('dommage')),
      e,
      f,
      g,
      mesures,
      m,
      er: m ? trouve((t) => t === 'exposition', m) : undefined,
      fr: m ? trouve((t) => t === 'frequence', m) : undefined,
      gr: m ? trouve((t) => t === 'gravite', m) : undefined,
    };
  }
  return null;
}

/** Valeur d'un libellé situé sur la même ligne (cellules fusionnées sautées). */
function valeurDe(ws: Worksheet, etiquette: string): string {
  return aDroiteDe(ws, etiquette, (v) => norm(v) !== norm(etiquette) && !/:\s*$/.test(v));
}

export function lireClasseurDte(wb: Workbook, nomFichier: string, redacteur: string): ResultatImport | null {
  const onglets = wb.worksheets.map((ws) => ({ ws, c: colonnes(ws) })).filter((x): x is { ws: Worksheet; c: Colonnes } => x.c !== null);
  if (!onglets.length) return null;

  const a = enMethodeDte(nouvelleAffaire(redacteur), nouvelId);
  const ref = a.referentiel;
  const remarques: string[] = [];
  const horsListe = new Set<string>();
  let nb = 0;

  for (const { ws, c } of onglets) {
    const nomSE = valeurDe(ws, 'NOM du SOUS-ENSEMBLE') || ws.name;
    if (!a.identification.machine) a.identification.machine = valeurDe(ws, 'NOM EQUIPEMENT');
    let seId = ID_AUTRES_RISQUES;
    if (norm(nomSE) !== 'autres risques') {
      let se = a.sousEnsembles.find((s) => norm(s.nom) === norm(nomSE));
      if (!se) {
        se = { id: nouvelId(), nom: nomSE };
        a.sousEnsembles.splice(a.sousEnsembles.length - 1, 0, se);
      }
      seId = se.id;
    }
    for (let r = c.ligne + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const lire = (col?: number) => (col ? texte(row.getCell(col)) : '');
      const operation = lire(c.operation);
      const libelle = lire(c.tache);
      const situation = lire(c.situation);
      if (!operation && !libelle && !situation) continue;
      const noteLue = (col: number | undefined, max: number, nom: string): number | null => {
        const t = lire(col);
        if (!t) return null;
        const n = Number(t.replace(',', '.'));
        if (Number.isInteger(n) && n >= 1 && n <= max) return n;
        horsListe.add(`${ws.name} ligne ${r} : ${nom} « ${t} »`);
        return null;
      };
      const dte: CotationDte = {
        ...dteVide(),
        e: noteLue(c.e, 5, 'exposition'),
        f: noteLue(c.f, 4, 'fréquence'),
        g: noteLue(c.g, 4, 'gravité'),
        m: noteLue(c.m, 4, 'maîtrise'),
        er: noteLue(c.er, 5, 'exposition résiduelle'),
        fr: noteLue(c.fr, 4, 'fréquence résiduelle'),
        gr: noteLue(c.gr, 4, 'gravité résiduelle'),
      };
      const analyse = analyseVide(ref.facteurs.length);
      analyse.situation = situation;
      analyse.mesures = lire(c.mesures);
      analyse.dte = dte;
      const dommage = lire(c.dommage);
      if (dommage) {
        let ev = ref.evenements.find((e) => norm(e.libelle) === norm(dommage));
        if (!ev) {
          ev = { id: nouvelId(), libelle: dommage };
          ref.evenements.push(ev);
        }
        analyse.evenements = [ev.id];
      }
      a.taches.push({ id: nouvelId(), sousEnsembleId: seId, operation, libelle, commentaire: '', mode: lire(c.mode), analyse });
      nb++;
    }
  }
  if (!nb) throw new Error('Classeur DTE-127 reconnu, mais aucune ligne remplie (opération, tâche ou situation dangereuse).');

  a.versions = [{ id: nouvelId(), indice: a.identification.indice, date: aujourdhui(), auteur: redacteur, motif: `Reprise de l’Excel « ${nomFichier} »` }];
  remarques.push(`Classeur « Sans PL, guide DTE-127 » : ${onglets.length} onglet(s) d'analyse, ${nb} ligne(s) reprise(s). Les scores sont recalculés par l'appli.`);
  if (horsListe.size) remarques.push(`${horsListe.size} note(s) hors des listes, laissée(s) à coter : ${[...horsListe].slice(0, 8).join(' ; ')}${horsListe.size > 8 ? '…' : ''}.`);
  remarques.push('Les photos ne sont pas reprises depuis l’Excel. Vérifie la page d’accueil : seul le nom de l’équipement est repris.');
  return { affaire: a, remarques, nbBlocs: nb };
}
