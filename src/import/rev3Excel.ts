// Import d'une appréciation des risques existante au format Excel rev3.
// On lit les valeurs affichées (résultats des formules), jamais les formules elles-mêmes,
// et on reconstruit une affaire neuve : le classeur d'origine n'est pas modifié.
import { depuisTexte } from '../storage/fichier';
import type { Cell, Workbook, Worksheet } from 'exceljs';
import { aujourdhui, ID_AUTRES_RISQUES, nouvelId, nouvelleAffaire } from '../model/affaire';
import { lireClasseurDte } from './dteExcel';
import { calculer } from '../model/cotation';
import { lireReferentielClasseur } from './referentielClasseur';
import { affaireDepuisBlocsRev3, type BlocRev3 } from '../model/rev3';
import type { Affaire, DocumentManquant } from '../model/types';

export interface ResultatImport {
  affaire: Affaire;
  /** Ce que l'utilisateur doit vérifier (libellés non reconnus…). */
  remarques: string[];
  nbBlocs: number;
}

/**
 * Retire du classeur les dessins, zones de texte et images (copie en mémoire) :
 * ExcelJS n'en a pas besoin pour lire les valeurs et échoue sur certaines formes.
 */
/**
 * Retire les filtres et tris enregistrés (filtre par couleur, par icône…) : ExcelJS ne les lit pas tous
 * et ils ne servent pas à l'import. Le classeur d'origine n'est pas touché (copie en mémoire).
 */
function sansFiltres(xml: string): string {
  return xml.replace(/<(autoFilter|sortState)\b[^>]*?(\/>|>[\s\S]*?<\/\1>)/g, '');
}

async function sansDessins(octets: ArrayBuffer): Promise<ArrayBuffer> {
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import('fflate');
  const fichiers = unzipSync(new Uint8Array(octets));
  for (const nom of Object.keys(fichiers)) {
    if (/^xl\/(drawings|media|ctrlProps|activeX|embeddings)\//.test(nom)) delete fichiers[nom];
    else if (/^xl\/worksheets\/sheet[^/]*\.xml$/.test(nom)) {
      fichiers[nom] = strToU8(sansFiltres(strFromU8(fichiers[nom]).replace(/<(drawing|legacyDrawing|legacyDrawingHF|picture|controls|oleObjects)\b[^>]*?(\/>|>[\s\S]*?<\/\1>)/g, '')));
    } else if (/^xl\/tables\/[^/]*\.xml$/.test(nom)) {
      fichiers[nom] = strToU8(sansFiltres(strFromU8(fichiers[nom])));
    } else if (/^xl\/worksheets\/_rels\/.*\.rels$/.test(nom)) {
      fichiers[nom] = strToU8(strFromU8(fichiers[nom]).replace(/<Relationship\b[^>]*Type="[^"]*\/(drawing|vmlDrawing|image|ctrlProp|control|oleObject)"[^>]*\/>/g, ''));
    } else if (nom === '[Content_Types].xml') {
      fichiers[nom] = strToU8(strFromU8(fichiers[nom]).replace(/<Override\b[^>]*PartName="\/xl\/(drawings|media|ctrlProps|activeX|embeddings)\/[^"]*"[^>]*\/>/g, ''));
    }
  }
  const z = zipSync(fichiers);
  return z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength) as ArrayBuffer;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

const isoDate = (d: Date) => (Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10));

export function texte(c: Cell | undefined): string {
  if (!c) return '';
  const v = c.value as unknown;
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return isoDate(v);
  if (typeof v === 'object') {
    const o = v as { result?: unknown; richText?: { text: string }[]; text?: string; error?: string };
    if (o.richText) return o.richText.map((t) => t.text).join('').trim();
    if ('result' in o) {
      const r = o.result;
      if (r instanceof Date) return isoDate(r);
      if (r === null || r === undefined || typeof r === 'object') return '';
      return String(r).trim();
    }
    if (o.text) return String(o.text).trim();
    return '';
  }
  return String(v).trim();
}

const val = (ws: Worksheet, ref: string) => texte(ws.getCell(ref));
const vide = (s: string) => (s ? s : null);

/** Lignes d'en-tête de bloc : « HRN » en K et « Situation Dangereuse » en V. */
function lignesDeBloc(ws: Worksheet): number[] {
  const res: number[] = [];
  for (let r = 1; r <= ws.rowCount; r++) {
    if (norm(val(ws, `K${r}`)) === 'hrn' && norm(val(ws, `V${r}`)).startsWith('situation')) res.push(r);
  }
  return res;
}

function lireBloc(ws: Worksheet, r: number): BlocRev3 & { forceP2: boolean; origine: string } {
  const d = r + 1;
  const er: string[] = [];
  for (let k = d; k <= r + 10; k++) {
    const t = val(ws, `AC${k}`);
    if (t && !er.includes(t)) er.push(t);
  }
  const solution = (col: string) => {
    for (let k = r + 6; k <= r + 10; k++) {
      const t = val(ws, `${col}${k}`);
      if (t && !/^solution\s*:?$/i.test(t)) return t.replace(/^solution\s*:\s*/i, '');
    }
    return null;
  };
  const scores = [3, 4, 5, 6, 7].map((k) => val(ws, `R${r + k}`).toUpperCase());
  const nbB = scores.filter((x) => x === 'B').length;
  const nbA = scores.filter((x) => x === 'A').length;
  // Case de forçage (U28 de la rev3) : 2 = P2, seulement quand 2 facteurs B et au moins un A.
  const forceP2 = val(ws, `U${r + 9}`) === '2' && nbB === 2 && nbA >= 1 && !scores.includes('C');
  return {
    sheet: ws.name,
    operation: vide(val(ws, `B${d}`)),
    tache: vide(val(ws, `G${d}`)),
    situation: vide(val(ws, `W${d}`)),
    er,
    dispositifs: vide(val(ws, `AI${d}`)),
    solutionDisp: solution('AI'),
    mesures: vide(val(ws, `AM${d}`)),
    solutionMes: solution('AM'),
    gravite: vide(val(ws, `P${d}`)),
    frequence: vide(val(ws, `P${r + 2}`)),
    evitement: [3, 4, 5, 6, 7].map((k) => vide(val(ws, `P${r + k}`))),
    exposition: vide(val(ws, `P${r + 10}`)),
    res: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => vide(val(ws, `AS${r + k}`))),
    forceP2,
    origine: cotationAffichee(ws, r),
  };
}

/**
 * Cotation telle qu'affichée dans le bloc (HRN, niveau, PLr, SIL, code S F P, critères choisis).
 * Sert aux classeurs d'une ancienne grille : elle est recopiée en commentaire, jamais convertie.
 */
function cotationAffichee(ws: Worksheet, r: number): string {
  const d = r + 1;
  const hrn = val(ws, `K${d}`);
  if (!hrn || Number.isNaN(Number(hrn.replace(',', '.')))) return '';
  const tete = [`HRN ${hrn.replace('.', ',')}`, val(ws, `L${d}`), val(ws, `M${d}`), val(ws, `N${d}`), val(ws, `S${d}`)].filter(Boolean).join(' · ');
  const criteres: string[] = [];
  let evitement = false;
  for (let k = d; k <= r + 10 && norm(val(ws, `K${k}`)) !== 'hrn'; k++) {
    const code = val(ws, `O${k}`);
    const lib = val(ws, `P${k}`);
    const v = val(ws, `T${k}`);
    if (/^possibilit/i.test(code) || /^possibilit/i.test(lib)) {
      evitement = true;
      continue;
    }
    if (!lib || /^p1,p2/i.test(code)) continue;
    if (evitement) {
      criteres.push(`Évitement ${lib}${code ? ` (${code.replace('.', ',')})` : ''}`);
      evitement = false;
    } else criteres.push(`${code && code.length <= 4 ? `${code} ` : ''}${lib}${v ? ` (${v.replace('.', ',')})` : ''}`);
  }
  return `${tete}${criteres.length ? ` ; ${criteres.join(' ; ')}` : ''}`;
}

/** Cherche une étiquette dans une feuille et renvoie la première valeur non vide à sa droite. */
export function aDroiteDe(ws: Worksheet | undefined, etiquette: string, valide: (v: string) => boolean = (v) => !/:\s*$/.test(v)): string {
  if (!ws) return '';
  const sansDeuxPoints = (t: string) => norm(t).replace(/\s*:\s*$/, '');
  const cible = sansDeuxPoints(etiquette);
  let res = '';
  ws.eachRow((row, r) => {
    if (res) return;
    row.eachCell((c) => {
      if (res || sansDeuxPoints(texte(c)) !== cible) return;
      // Valeur à droite (jusqu'à 25 colonnes : anciennes pages d'accueil), sinon juste en dessous.
      for (let k = Number(c.col) + 1; k <= Number(c.col) + 25; k++) {
        const t = texte(row.getCell(k));
        if (t && sansDeuxPoints(t) !== cible && valide(t)) {
          res = t;
          return;
        }
      }
      const dessous = texte(ws.getRow(r + 1).getCell(Number(c.col)));
      if (dessous && valide(dessous)) res = dessous;
    });
  });
  return res;
}

function feuille(wb: Workbook, nom: string): Worksheet | undefined {
  return wb.worksheets.find((w) => norm(w.name) === norm(nom));
}

function lireDocuments(ws: Worksheet | undefined): DocumentManquant[] {
  if (!ws) return [];
  // Colonnes repérées par leur titre (ligne qui contient « Document »).
  let entete = 0;
  const col: Record<string, number> = {};
  ws.eachRow((row, r) => {
    if (entete) return;
    row.eachCell((c) => {
      const t = norm(texte(c));
      if (t === 'document') entete = r;
    });
    if (entete)
      row.eachCell((c) => {
        const t = norm(texte(c));
        if (t === 'document') col.doc = Number(c.col);
        else if (t.startsWith('pourquoi') || t.startsWith('comment')) col.com = Number(c.col);
        else if (t.startsWith('date de demande') || t.startsWith('demandé le')) col.date = Number(c.col);
        else if (t.startsWith('reçu')) col.recu = Number(c.col);
        else if (t === 'état' || t === 'etat') col.etat = Number(c.col);
      });
  });
  if (!entete || !col.doc) return [];
  const docs: DocumentManquant[] = [];
  for (let r = entete + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const intitule = texte(row.getCell(col.doc));
    if (!intitule) continue;
    const date = col.date ? texte(row.getCell(col.date)) : '';
    const recu = col.recu ? texte(row.getCell(col.recu)) : '';
    const etatTexte = col.etat ? norm(texte(row.getCell(col.etat))) : '';
    const etat: DocumentManquant['etat'] =
      recu || etatTexte.startsWith('reçu') ? 'recu' : etatTexte.startsWith('pas') ? 'non-necessaire' : date || etatTexte.startsWith('demand') ? 'demande' : 'a-demander';
    docs.push({ id: nouvelId(), intitule, etat, dateDemande: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '', commentaire: col.com ? texte(row.getCell(col.com)) : '' });
  }
  return docs;
}

export async function importerRev3(octets: ArrayBuffer, nomFichier: string, redacteur: string): Promise<ResultatImport> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await sansDessins(octets));

  // Classeur exporté par l'appli : l'affaire y est complète (onglet masqué), on la reprend telle quelle.
  const donnees = wb.getWorksheet('ADDI6AR');
  if (donnees && String(donnees.getCell('A1').value ?? '') === 'addi6ar-json-v1') {
    let json = '';
    for (let r = 2; r <= donnees.rowCount; r++) json += String(donnees.getCell(`A${r}`).value ?? '');
    const a = depuisTexte(json);
    a.id = nouvelId();
    return {
      affaire: a,
      nbBlocs: a.taches.length,
      remarques: [
        "Classeur exporté par l'appli : affaire reprise à l'identique (cotations, référentiel, documents).",
        "Les photos ne sont pas reprises depuis l'Excel : pour les retrouver, ouvre le fichier .addi6ar.",
      ],
    };
  }

  // Classeur « Sans PL, guide DTE-127 » (en-têtes MODE, OPERATION, TACHES… SCORE).
  const dte = lireClasseurDte(wb, nomFichier, redacteur);
  if (dte) return dte;

  const blocs: (BlocRev3 & { forceP2: boolean; origine: string })[] = [];
  for (const ws of wb.worksheets) for (const r of lignesDeBloc(ws)) blocs.push(lireBloc(ws, r));
  if (!blocs.length) throw new Error('Aucun bloc d’analyse trouvé : ce classeur ne semble pas être au format rev3 (en-têtes « HRN » et « Situation Dangereuse » des blocs).');

  const remarques: string[] = [];
  // Grilles de cotation du classeur (chaque affaire garde ses définitions et ses valeurs).
  const lu = lireReferentielClasseur(feuille(wb, 'Reference Tables'), val, nouvelleAffaire().referentiel);
  if (lu) remarques.push(...lu.remarques);
  else remarques.push('Onglet « Reference Tables » introuvable ou incomplet : grilles de ta bibliothèque utilisées.');
  const a = affaireDepuisBlocsRev3(blocs, lu?.referentiel, lu?.resoudre);
  // Matrice ER du classeur : on ajoute ses événements absents.
  const matrice = feuille(wb, 'Matrice ER');
  if (matrice)
    for (let r = 2; r <= matrice.rowCount; r++) {
      const lib = val(matrice, `B${r}`);
      if (lib && !a.referentiel.evenements.some((e) => norm(e.libelle) === norm(lib))) a.referentiel.evenements.push({ id: nouvelId(), libelle: lib });
    }

  // Forçage P2 (case U28) : repris avec une justification à compléter.
  blocs.forEach((b, k) => {
    if (b.forceP2) {
      a.taches[k].analyse.forceP = 'P2';
      a.taches[k].analyse.justificationForceP = 'Forçage repris de l’Excel : justification à compléter.';
    }
  });

  // Ancienne grille : cotation du bloc non reconnue, on recopie celle de l'Excel en commentaire (à refaire).
  let anciennes = 0;
  blocs.forEach((b, k) => {
    const t = a.taches[k];
    if (!b.origine || calculer(a.referentiel, t.analyse.initiale, t.analyse.forceP).complete) return;
    t.commentaire = `Cotation d'origine (ancienne grille, à refaire) : ${b.origine}`;
    anciennes++;
  });
  if (anciennes)
    remarques.push(
      `${anciennes} tâche(s) cotée(s) avec une ancienne grille : la cotation est à refaire. Celle de l'Excel est recopiée en commentaire de chaque tâche (onglet « Opérations et tâches »).`,
    );

  // Libellés de cotation non reconnus dans le référentiel : à recoter à la main.
  const nonReconnus = new Set<string>();
  blocs.forEach((b, k) => {
    const an = a.taches[k].analyse;
    const verifier = (lib: string | null, id: string | null) => {
      if (lib && !id) nonReconnus.add(lib);
    };
    verifier(b.gravite, an.initiale.gravite);
    verifier(b.frequence, an.initiale.frequence);
    b.evitement.forEach((l, i) => verifier(l, an.initiale.evitement[i]));
    verifier(b.exposition, an.initiale.exposition);
    verifier(b.res[0], an.apres.gravite);
    verifier(b.res[1], an.apres.frequence);
    b.res.slice(2, 7).forEach((l, i) => verifier(l, an.apres.evitement[i]));
    verifier(b.res[7], an.apres.exposition);
  });
  if (nonReconnus.size && anciennes < blocs.length)
    remarques.push(
      `${nonReconnus.size} libellé(s) de cotation absents du référentiel, laissés « à coter » : ${[...nonReconnus].map((l) => `« ${l.slice(0, 60)}${l.length > 60 ? '…' : ''} »`).join(', ')}.`,
    );

  // Page ACCUEIL, DESCRIPTIF, DATA, Documents manquants.
  const desc = feuille(wb, 'DESCRIPTIF');
  // Anciens classeurs : pas de « Page ACCUEIL », le cartouche est en tête du DESCRIPTIF.
  const acc = feuille(wb, 'Page ACCUEIL') ?? desc;
  const id = a.identification;
  id.redacteur = aDroiteDe(acc, 'Rédacteur') || redacteur;
  id.numeroAffaire = aDroiteDe(acc, 'Affaire');
  id.refDocument = aDroiteDe(acc, 'Réf. document');
  id.indice = aDroiteDe(acc, 'Indice', (v) => /^[A-Z0-9]{1,3}$/i.test(v)) || id.indice;
  const date = aDroiteDe(acc, 'Date', (v) => /^\d{4}-\d{2}-\d{2}$/.test(v));
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) id.date = date;
  id.machine = aDroiteDe(acc, 'ENSEMBLE');
  id.revuPar = aDroiteDe(desc, 'Revu par');
  id.fabricant = aDroiteDe(desc, 'Manufacturer :');
  a.versions = [{ id: nouvelId(), indice: id.indice, date: id.date || aujourdhui(), auteur: id.redacteur, motif: `Reprise de l’Excel « ${nomFichier} »` }];

  a.documentsManquants = lireDocuments(feuille(wb, 'Documents manquants'));

  // Commentaires des tâches depuis DATA (sous-ensemble, opération, tâche).
  const data = feuille(wb, 'DATA');
  if (data) {
    let ent = 0;
    const col: Record<string, number> = {};
    data.eachRow((row, r) => {
      if (ent) return;
      row.eachCell((c) => {
        const t = norm(texte(c));
        if (t === 'sous-ensemble') {
          ent = r;
          col.se = Number(c.col);
        }
      });
      if (ent)
        row.eachCell((c) => {
          const t = norm(texte(c));
          if (t === 'operation' || t === 'opération') col.op = Number(c.col);
          else if (t.startsWith('tache') || t.startsWith('tâche')) col.t = Number(c.col);
          else if (t.startsWith('commentaire')) col.com = Number(c.col);
        });
    });
    if (ent && col.t && col.com)
      for (let r = ent + 1; r <= data.rowCount; r++) {
        const row = data.getRow(r);
        const com = texte(row.getCell(col.com));
        if (!com) continue;
        const se = norm(texte(row.getCell(col.se)));
        const t = a.taches.find((x) => {
          const nomSe = x.sousEnsembleId === ID_AUTRES_RISQUES ? 'tous' : norm(a.sousEnsembles.find((s) => s.id === x.sousEnsembleId)?.nom ?? '');
          return norm(x.libelle) === norm(texte(row.getCell(col.t))) && (nomSe === se || (se === 'autres risques' && nomSe === 'tous')) && (!col.op || norm(x.operation) === norm(texte(row.getCell(col.op))));
        });
        if (t) t.commentaire = t.commentaire ? `${com}\n${t.commentaire}` : com;
      }
  }

  remarques.push('Vérifie la page d’accueil et le descriptif : seules les cases repérées par leur étiquette ont été reprises.');
  return { affaire: a, remarques, nbBlocs: blocs.length };
}
