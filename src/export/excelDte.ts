// Export Excel de la méthode « Sans PL, guide DTE-127 » : même présentation que le classeur
// DS6.1-03A (un onglet par sous-ensemble, colonnes B à Q, formules de score et couleurs
// conditionnelles vivantes), plus les onglets DATA et Critères.
import type { Workbook, Worksheet } from 'exceljs';
import { dateFr, ou } from './donnees';
import { numerotation, nomDansData, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { initialDte, MODES_DTE, NIVEAUX_DTE, NOTES_EXPOSITION, NOTES_FREQUENCE, NOTES_GRAVITE, NOTES_MAITRISE, residuelDte, type NoteDte } from '../model/dte';
import type { Affaire, Tache } from '../model/types';
import { argb, CENTRE, ecrire, entete, etiquette, GRIS_CLAIR, GRIS_FONCE, largeurs, miseEnPage, nomOnglet, ROUGE } from './excel';

const LARGEURS = [3.8, 4.8, 16.8, 26, 28.8, 33.4, 32.4, 14, 14, 13, 11, 47, 13, 14, 14, 12.3, 10.3, 3];
const VERT = 'FF4F7A28';
const PREMIERE = 7;

function regleNiveaux(ws: Worksheet, plage: string, cellule: string) {
  let min = 0;
  ws.addConditionalFormatting({
    ref: plage,
    rules: NIVEAUX_DTE.map((n, k) => {
      const cond = n.max === Number.MAX_VALUE ? `${cellule}>${min}` : `AND(${cellule}>${min},${cellule}<=${n.max})`;
      const r = {
        type: 'expression' as const,
        priority: k + 1,
        formulae: [`AND(ISNUMBER(${cellule}),${k === 0 ? `${cellule}<=${n.max}` : cond})`],
        style: { fill: { type: 'pattern' as const, pattern: 'solid' as const, bgColor: { argb: argb(n.couleur) } }, font: { bold: true, color: { argb: argb(n.texte) } } },
      };
      min = n.max;
      return r;
    }),
  });
}

function listeNotes(ws: Worksheet, cellule: string, notes: NoteDte[], nom: string) {
  ws.getCell(cellule).dataValidation = {
    type: 'list',
    allowBlank: true,
    formulae: [`"${notes.map((n) => n.valeur).join(',')}"`],
    showErrorMessage: true,
    errorTitle: nom,
    error: `${nom} : choisir une note de 1 à ${notes.length}.`,
    showInputMessage: true,
    promptTitle: nom,
    prompt: notes.map((n) => `${n.valeur} = ${n.libelle}`).join('\n').slice(0, 250),
  };
}

function ongletSousEnsemble(wb: Workbook, ws: Worksheet, a: Affaire, nomSE: string, taches: Tache[], numeros: Map<string, string>, nbEvenements: number) {
  const num = numerotation(a);
  miseEnPage(ws);
  largeurs(ws, LARGEURS);
  const titre = { fill: GRIS_CLAIR, font: { bold: true, size: 12 }, align: CENTRE };
  ws.getRow(2).height = 26;
  ecrire(ws, 'B2:E2', 'NOM du SOUS-ENSEMBLE', titre);
  ecrire(ws, 'F2:K2', nomSE, { font: { bold: true, size: 14, color: { argb: ROUGE } }, align: CENTRE });
  ecrire(ws, 'L2', 'Date :', { font: { bold: true }, align: CENTRE });
  ecrire(ws, 'M2:Q2', dateFr(a.identification.date), { align: CENTRE });
  ecrire(ws, 'B3:D3', ou(a.identification.client, ''), { font: { bold: true }, align: CENTRE });
  ecrire(ws, 'E3', 'NOM EQUIPEMENT', titre);
  ecrire(ws, 'F3:K3', ou(a.identification.machine), { font: { bold: true, size: 12 }, align: CENTRE });
  ecrire(ws, 'L3:Q3', `${ou(a.identification.refDocument, '')} · Indice ${ou(a.identification.indice)}`, { align: CENTRE });
  ecrire(ws, 'F4:K4', 'COMPOSANTES du RISQUE', { ...entete, font: { bold: true, size: 12, color: { argb: 'FFFFFFFF' } } });
  ecrire(ws, 'L4:Q4', 'MESURES DE PREVENTION', { ...entete, font: { bold: true, size: 12, color: { argb: 'FFFFFFFF' } } });
  ecrire(ws, 'B5:E5', a.identification.dateFabrication ? `Année FABRICATION : ${dateFr(a.identification.dateFabrication)}` : 'Année FABRICATION : ?', { align: { vertical: 'middle' } });
  ecrire(ws, 'F5:G5', 'Suivant guide DTE-127', { align: CENTRE, font: { italic: true } });
  ecrire(ws, 'H5:K5', 'RISQUE INITIAL', { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, align: CENTRE });
  ecrire(ws, 'L5:L6', 'Sur quelle composante agir ?', entete);
  ecrire(ws, 'M5:Q5', 'RISQUE RESIDUEL', { fill: VERT, font: { bold: true, color: { argb: 'FFFFFFFF' } }, align: CENTRE });
  ['N°', 'MODE', 'OPERATION', 'TACHES', 'SITUATION DANGEREUSE', 'Evénement REDOUTE\ndommage possible', 'EXPOSITION', 'FREQUENCE', 'GRAVITE', 'SCORE'].forEach((t, k) =>
    ecrire(ws, `${String.fromCharCode(66 + k)}6`, t, entete),
  );
  ['MAÎTRISE', 'EXPOSITION', 'FREQUENCE', 'GRAVITE', 'SCORE'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(77 + k)}6`, t, entete));
  ws.getRow(6).height = 30;
  ws.views = [{ state: 'frozen', ySplit: 6, showGridLines: false }];

  // Lignes des tâches, puis quelques lignes vides prêtes à remplir dans Excel.
  const derniere = PREMIERE + Math.max(taches.length + 4, 14) - 1;
  for (let r = PREMIERE; r <= derniere; r++) {
    const t = taches[r - PREMIERE];
    const c = t?.analyse.dte;
    const n = t ? num.get(t.id)! : null;
    const evts = t ? (t.analyse.evenements.map((id) => a.referentiel.evenements.find((e) => e.id === id)?.libelle).filter(Boolean) as string[]) : [];
    ecrire(ws, `B${r}`, n ? `${n.operation}.${n.tache}` : r - PREMIERE + 1, { align: CENTRE, font: { bold: true } });
    ecrire(ws, `C${r}`, t?.mode || null, { align: CENTRE });
    ecrire(ws, `D${r}`, t?.operation || null);
    ecrire(ws, `E${r}`, t?.libelle || null, { font: { bold: true } });
    ecrire(ws, `F${r}`, t?.analyse.situation || null);
    ecrire(ws, `G${r}`, evts.join(', ') || null);
    ecrire(ws, `H${r}`, c?.e ?? null, { align: CENTRE });
    ecrire(ws, `I${r}`, c?.f ?? null, { align: CENTRE });
    ecrire(ws, `J${r}`, c?.g ?? null, { align: CENTRE });
    ecrire(ws, `K${r}`, null, { align: CENTRE, format: '0' });
    ws.getCell(`K${r}`).value = { formula: `IF(COUNT(H${r}:J${r})<3,"",H${r}*I${r}*J${r})`, result: initialDte(c).score ?? '' };
    ecrire(ws, `L${r}`, t?.analyse.mesures || null);
    ecrire(ws, `M${r}`, c?.m ?? null, { align: CENTRE });
    ecrire(ws, `N${r}`, c?.er ?? null, { align: CENTRE });
    ecrire(ws, `O${r}`, c?.fr ?? null, { align: CENTRE });
    ecrire(ws, `P${r}`, c?.gr ?? null, { align: CENTRE });
    ecrire(ws, `Q${r}`, null, { align: CENTRE, format: '0.##' });
    ws.getCell(`Q${r}`).value = { formula: `IF(COUNT(M${r}:P${r})<4,"",(N${r}*O${r}*P${r})/M${r})`, result: residuelDte(c).score ?? '' };
    ws.getRow(r).height = 45;
    for (const col of ['H', 'N']) listeNotes(ws, `${col}${r}`, NOTES_EXPOSITION, 'Exposition');
    for (const col of ['I', 'O']) listeNotes(ws, `${col}${r}`, NOTES_FREQUENCE, 'Fréquence');
    for (const col of ['J', 'P']) listeNotes(ws, `${col}${r}`, NOTES_GRAVITE, 'Gravité');
    listeNotes(ws, `M${r}`, NOTES_MAITRISE, 'Maîtrise');
    ws.getCell(`C${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['DATA!$B$5:$B$12'], showErrorMessage: false };
    if (nbEvenements) ws.getCell(`G${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`'Critères'!$B$4:$B$${3 + nbEvenements}`], showErrorMessage: false };
  }
  regleNiveaux(ws, `K${PREMIERE}:K${derniere}`, `K${PREMIERE}`);
  regleNiveaux(ws, `Q${PREMIERE}:Q${derniere}`, `Q${PREMIERE}`);
  ws.autoFilter = { from: 'B6', to: 'Q6' };

  // Photos : une ligne par tâche qui en a, miniatures à partir de la colonne F.
  let r = derniere + 2;
  const largeursPx = LARGEURS.map((l) => l * 7 + 5);
  for (const t of taches) {
    const photos = t.analyse.photos ?? [];
    if (!photos.length) continue;
    const n = num.get(t.id)!;
    const HAUT = 90;
    ws.getRow(r).height = HAUT * 0.75 + 10;
    ecrire(ws, `B${r}:E${r}`, `N° ${n.operation}.${n.tache} – ${t.libelle || '?'}\nPHOTOS (${photos.length}), en grand : onglet Photos`, { ...entete, align: CENTRE });
    let x = 6;
    for (const ph of photos) {
      const l = Math.round((ph.largeur * HAUT) / ph.hauteur);
      let c = 5;
      let reste = x;
      while (c < largeursPx.length - 1 && reste >= largeursPx[c]) {
        reste -= largeursPx[c];
        c++;
      }
      const id = wb.addImage({ base64: ph.image, extension: 'jpeg' });
      ws.addImage(id, { tl: { col: c + reste / largeursPx[c], row: r - 1 + 0.05 }, ext: { width: l, height: HAUT } });
      x += l + 10;
    }
    ws.getCell(`F${r + 1}`).value = photos.map((p) => `${numeros.get(p.id) ?? '?'}${p.legende.trim() ? ` : ${p.legende.trim()}` : ''}`).join('   ·   ');
    ws.getCell(`F${r + 1}`).font = { italic: true, size: 9 };
    r += 3;
  }
}

function criteres(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('Critères');
  miseEnPage(ws, true);
  largeurs(ws, [2, 44, 3, 8, 30, 90]);
  ecrire(ws, 'B3', 'EVENEMENTS_REDOUTES', entete);
  a.referentiel.evenements.forEach((e, k) => ecrire(ws, `B${4 + k}`, e.libelle));

  let r = 3;
  ecrire(ws, `D${r}:F${r}`, 'NIVEAUX DE RISQUE (SCORE)', { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } } });
  r++;
  for (const n of NIVEAUX_DTE) {
    ecrire(ws, `D${r}:E${r}`, n.seuil, { align: CENTRE });
    ecrire(ws, `F${r}`, n.libelle, { fill: argb(n.couleur), font: { bold: true, color: { argb: argb(n.texte) } }, align: CENTRE });
    r++;
  }
  r++;
  ecrire(ws, `D${r}:F${r}`, 'Risque initial : SCORE = E × F × G   ·   Risque résiduel : SCORE = (E × F × G) ÷ M', { font: { bold: true }, bord: false });
  r += 2;
  const table = (titre: string, notes: NoteDte[]) => {
    ecrire(ws, `D${r}:F${r}`, titre, { fill: GRIS_FONCE, font: { bold: true, color: { argb: 'FFFFFFFF' } } });
    r++;
    for (const n of notes) {
      ecrire(ws, `D${r}`, n.valeur, { align: CENTRE, font: { bold: true } });
      ecrire(ws, `E${r}`, n.libelle, etiquette);
      ecrire(ws, `F${r}`, n.explication || null);
      r++;
    }
    r++;
  };
  table('EXPOSITION (E)', NOTES_EXPOSITION);
  table('FRÉQUENCE (F)', NOTES_FREQUENCE);
  table('GRAVITÉ (G)', NOTES_GRAVITE);
  table('MAÎTRISE (M), risque résiduel', NOTES_MAITRISE);
}

function data(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('DATA');
  largeurs(ws, [2, 16, 3, 26, 26, 44, 50]);
  ecrire(ws, 'D2', dateFr(a.identification.date) || null, { bord: false });
  ecrire(ws, 'B4', 'MODE', entete);
  const modes = [...MODES_DTE, ...a.taches.map((t) => t.mode?.trim() ?? '').filter((m) => m && !MODES_DTE.includes(m))];
  [...new Set(modes)].slice(0, 8).forEach((m, k) => ecrire(ws, `B${5 + k}`, m));
  ['SOUS-ENSEMBLE', 'OPERATION', 'TACHES', 'Commentaires'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(68 + k)}4`, t, entete));
  let r = 5;
  for (const se of sousEnsemblesOrdonnes(a))
    for (const t of tachesDe(a, se.id)) {
      ecrire(ws, `D${r}`, nomDansData(se));
      ecrire(ws, `E${r}`, t.operation);
      ecrire(ws, `F${r}`, t.libelle);
      ecrire(ws, `G${r}`, t.commentaire || null);
      r++;
    }
  ws.views = [{ state: 'frozen', ySplit: 4 }];
}

/** Onglets propres à la méthode DTE-127 : un par sous-ensemble, puis DATA et Critères. */
export function ongletsDte(wb: Workbook, a: Affaire, numeros: Map<string, string>) {
  const pris = new Set(['page accueil', 'descriptif', 'data', 'critères', 'documents manquants', 'photos']);
  for (const se of sousEnsemblesOrdonnes(a)) {
    const ws = wb.addWorksheet(nomOnglet(se.nom, pris));
    ongletSousEnsemble(wb, ws, a, se.nom, tachesDe(a, se.id), numeros, a.referentiel.evenements.length);
  }
  data(wb, a);
  criteres(wb, a);
}
