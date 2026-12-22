// Classeur Excel dans la forme de la rev3 : Page ACCUEIL, DESCRIPTIF, Synthèse RISQUES,
// un onglet par sous-ensemble (blocs de tâches + cotation après mesures), Reference Tables,
// Matrice ER, DATA, Documents manquants. Valeurs figées : l'appli reste la référence.
import { estDte } from '../model/dte';
import { ongletsDte } from './excelDte';
import type { Alignment, Borders, Cell, Fill, Font, PaperSize, Workbook, Worksheet } from 'exceljs';
import { nomDansData, sousEnsemblesOrdonnes } from '../model/affaire';
import type { ResultatCotation } from '../model/cotation';
import type { Affaire, NiveauRisque } from '../model/types';
import { COLONNES, LIMITES } from '../ui/Descriptif';
import { logoDuProfil, tailleLogo, versBase64 } from './commun';
import { lireProfil } from '../model/profil';
import { blocsDe, photosNumerotees, couleurCritere, dateFr, ETATS_DOC, ETATS_MACHINE, ou, texteSur, tousLesBlocs, type BlocExport } from './donnees';

export const ROUGE = 'FFC8102E';
export const GRIS_FONCE = 'FF595959';
export const GRIS_CLAIR = 'FFF2F2F2';
const BLEU = 'FF1F4E79';
const BORD = 'FFBFBFBF';

export const argb = (hex: string) => `FF${hex.replace('#', '').toUpperCase()}`;
const plein = (c: string): Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
const trait = { style: 'thin' as const, color: { argb: BORD } };
const cadre: Partial<Borders> = { top: trait, left: trait, bottom: trait, right: trait };
const HAUT: Partial<Alignment> = { vertical: 'top', horizontal: 'left', wrapText: true };
export const CENTRE: Partial<Alignment> = { vertical: 'middle', horizontal: 'center', wrapText: true };

export interface Style {
  fill?: string;
  font?: Partial<Font>;
  align?: Partial<Alignment>;
  bord?: boolean;
  format?: string;
}

function styler(c: Cell, s: Style) {
  if (s.fill) c.fill = plein(s.fill);
  c.font = { name: 'Calibri', size: 10, ...s.font };
  c.alignment = s.align ?? HAUT;
  if (s.bord !== false) c.border = cadre;
  if (s.format) c.numFmt = s.format;
}

/** Écrit une valeur dans une plage (fusionnée si plus d'une case) et la met en forme. */
export function ecrire(ws: Worksheet, plage: string, valeur: string | number | null, s: Style = {}) {
  const [a, b] = plage.split(':');
  if (b && a !== b) ws.mergeCells(plage);
  const c = ws.getCell(a);
  c.value = valeur === null || valeur === '' ? null : valeur;
  styler(c, s);
  if (b && a !== b) {
    // bordure sur toute la plage fusionnée
    const debut = ws.getCell(a);
    const fin = ws.getCell(b);
    for (let r = Number(debut.row); r <= Number(fin.row); r++)
      for (let k = Number(debut.col); k <= Number(fin.col); k++) if (s.bord !== false) ws.getCell(r, k).border = cadre;
  }
}

export const entete: Style = { fill: GRIS_FONCE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, align: CENTRE };
export const etiquette: Style = { fill: GRIS_CLAIR, font: { bold: true }, align: { vertical: 'middle', wrapText: true } };

function styleNiveau(n: NiveauRisque | null, taille = 10): Style {
  if (!n) return { font: { italic: true, color: { argb: 'FF9A3412' }, size: taille }, align: CENTRE };
  return { fill: argb(n.couleur), font: { bold: true, size: taille, color: { argb: argb(texteSur(n.couleur)) } }, align: CENTRE };
}

const hrn = (r: ResultatCotation): string | number => (r.hrn === null ? 'À coter' : Math.round(r.hrn * 100) / 100);

export function miseEnPage(ws: Worksheet, portrait = false) {
  ws.pageSetup = {
    paperSize: 8 as unknown as PaperSize, // A3 (absent de l'énumération d'ExcelJS)
    orientation: portrait ? 'portrait' : 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  };
  ws.headerFooter = { oddFooter: '&L&8&F&R&8Page &P / &N' };
  ws.views = [{ showGridLines: false }];
}

export function largeurs(ws: Worksheet, l: number[]) {
  l.forEach((w, i) => (ws.getColumn(i + 1).width = w));
}

// ---------- Page ACCUEIL ----------
function pageAccueil(wb: Workbook, a: Affaire, logo: { id: number; l: number; h: number } | null) {
  const ws = wb.addWorksheet('Page ACCUEIL');
  miseEnPage(ws);
  largeurs(ws, [2, 24, 28, 14, 14, 4, 12, 14, 40, 18, 2, 16, 34]);
  const i = a.identification;
  if (logo) {
    const k = Math.min(200 / logo.l, 118 / logo.h);
    ws.addImage(logo.id, { tl: { col: 1, row: 1 }, ext: { width: Math.round(logo.l * k), height: Math.round(logo.h * k) } });
  } else if (lireProfil().societe) ecrire(ws, 'B3:C3', lireProfil().societe, { font: { bold: true, size: 14, color: { argb: GRIS_FONCE } }, bord: false });
  ws.getRow(2).height = 30;
  ecrire(ws, 'D3:J3', 'APPRÉCIATION DU RISQUE', { font: { bold: true, size: 26, color: { argb: ROUGE } }, align: CENTRE, bord: false });
  ecrire(ws, 'D5:J5', estDte(a) ? 'Analyse de risque suivant le guide DTE-127, sans détermination du PLr' : 'Analyse de risque suivant la norme EN ISO 12100 et l’EN ISO 13849-1 (PLr)', { font: { color: { argb: GRIS_FONCE } }, align: CENTRE, bord: false });
  const cart: [string, string][] = [
    ['Affaire', ou(i.numeroAffaire)],
    ['Réf. document', ou(i.refDocument)],
    ['Date', ou(dateFr(i.date))],
    ['Indice', ou(i.indice)],
    ['Rédacteur', ou(i.redacteur)],
    ['Revu par', ou(i.revuPar, '—')],
  ];
  cart.forEach(([l, v], k) => {
    ecrire(ws, `L${2 + k}`, l, { fill: GRIS_FONCE, font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 }, align: { vertical: 'middle' } });
    ecrire(ws, `M${2 + k}`, v, { font: { bold: true, size: 9 }, align: { vertical: 'middle' } });
  });
  ws.getRow(10).height = 26;
  ecrire(ws, 'B10', 'ENSEMBLE', { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, align: CENTRE, bord: false });
  ecrire(ws, 'C10:M10', ou(i.machine), { fill: GRIS_CLAIR, font: { bold: true, size: 16, color: { argb: ROUGE } }, align: { vertical: 'middle' }, bord: false });
  const bandeau = (plage: string, t: string) => ecrire(ws, plage, t.toUpperCase(), { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, align: { vertical: 'middle' }, bord: false });
  bandeau('B12:M12', 'Objet de l’appréciation du risque');
  ecrire(ws, 'B13:M13', `L’objet de cette appréciation du risque est de définir des solutions à mettre en œuvre pour obtenir les objectifs de réduction du risque spécifiés par ${estDte(a) ? 'le guide DTE-127' : 'l’EN ISO 12100:2010'}.`, { bord: false });
  ecrire(ws, 'B14:M14', estDte(a) ? 'Cotation du risque suivant le guide DTE-127 (Exposition × Fréquence × Gravité), sans détermination du PLr.' : 'La détermination du PLr (niveau de performance requis) est donnée à titre indicatif.', { font: { italic: true, color: { argb: ROUGE } }, bord: false });

  bandeau('B16:E16', 'Identification');
  const ident: [string, string][] = [
    [i.type === 'fournisseur' ? 'Fournisseur' : 'Client', ou(i.client)],
    ['Fabricant', ou(i.fabricant)],
    ['Site', ou(i.site)],
    ['Machine / ligne', ou(i.machine)],
    ['N° de la machine', ou(i.numeroMachine)],
    ['État', ETATS_MACHINE[i.etat] ?? '?'],
    ['Date de fabrication', ou(dateFr(i.dateFabrication))],
    ['Date de modification / rénovation', i.etat === 'modifiee' || i.etat === 'renovee' ? ou(dateFr(i.dateModification)) : '—'],
    ['Norme de type C', ou(i.normeC, 'Aucune identifiée')],
  ];
  ident.forEach(([l, v], k) => {
    ecrire(ws, `B${17 + k}`, l, etiquette);
    ecrire(ws, `C${17 + k}:E${17 + k}`, v);
  });

  bandeau('G16:M16', 'Historique des indices');
  ecrire(ws, 'G17', 'Indice', entete);
  ecrire(ws, 'H17', 'Date', entete);
  ecrire(ws, 'I17:L17', 'Objet de la révision', entete);
  ecrire(ws, 'M17', 'Rédacteur', entete);
  const versions = a.versions.length ? a.versions : [{ indice: i.indice, date: i.date, motif: 'Création', auteur: i.redacteur }];
  versions.forEach((v, k) => {
    const r = 18 + k;
    ecrire(ws, `G${r}`, v.indice, { align: CENTRE, font: { bold: true } });
    ecrire(ws, `H${r}`, dateFr(v.date), { align: CENTRE });
    ecrire(ws, `I${r}:L${r}`, ou(v.motif));
    ecrire(ws, `M${r}`, ou(v.auteur));
  });
}

// ---------- DESCRIPTIF ----------
function descriptif(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('DESCRIPTIF');
  miseEnPage(ws);
  largeurs(ws, [2, 34, 30, 22, 22, 20, 20, 24]);
  ecrire(ws, 'B2:H2', 'DESCRIPTIF ET LIMITES DE LA MACHINE', { fill: ROUGE, font: { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }, align: { vertical: 'middle' }, bord: false });
  ws.getRow(2).height = 26;
  let r = 4;
  for (const l of LIMITES) {
    const v = ou(a.descriptif[l.cle], 'Non communiqué');
    ecrire(ws, `B${r}`, l.label, etiquette);
    ecrire(ws, `C${r}:H${r}`, v);
    ws.getRow(r).height = Math.max(20, Math.ceil(v.length / 150 + v.split('\n').length - 1) * 15);
    r++;
  }
  if (a.descriptif.equipements.length) {
    r += 1;
    ecrire(ws, `B${r}:H${r}`, 'MACHINE ET ÉQUIPEMENTS', { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, bord: false });
    r++;
    ecrire(ws, `B${r}:C${r}`, COLONNES[0].label, entete);
    COLONNES.slice(1).forEach((c, k) => ecrire(ws, `${String.fromCharCode(68 + k)}${r}`, c.label, entete));
    for (const e of a.descriptif.equipements) {
      r++;
      ecrire(ws, `B${r}:C${r}`, ou(e.nom));
      COLONNES.slice(1).forEach((c, k) => ecrire(ws, `${String.fromCharCode(68 + k)}${r}`, ou(e[c.cle])));
    }
  }
}

// ---------- Synthèse RISQUES ----------
function synthese(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('Synthèse RISQUES');
  miseEnPage(ws);
  largeurs(ws, [2, 20, 24, 42, 11, 18, 10, 9, 8, 13, 18, 11]);
  ecrire(ws, 'B2:L2', `SYNTHESE des HRN - ${ou(a.identification.machine, '').toUpperCase()}`, { fill: 'FF4472C4', font: { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }, align: CENTRE, bord: false });
  ws.getRow(2).height = 26;
  const titres = ['Nom SOUS-ENSEMBLE', 'OPERATION', 'TÂCHE', 'HRN', 'Risk Level', 'S F P', 'PL(r)', 'SIL', 'HRN résiduel', 'Niveau résiduel', 'Réduction'];
  titres.forEach((t, k) => ecrire(ws, `${String.fromCharCode(66 + k)}4`, t, entete));
  ws.views = [{ state: 'frozen', ySplit: 4, showGridLines: false }];
  tousLesBlocs(a).forEach((b, k) => {
    const r = 5 + k;
    const red = b.brut.hrn && b.residuel.hrn !== null ? 1 - b.residuel.hrn / b.brut.hrn : null;
    ecrire(ws, `B${r}`, b.se.nom);
    ecrire(ws, `C${r}`, `${b.numOperation}. ${b.tache.operation}`);
    ecrire(ws, `D${r}`, `${b.numTache}. ${b.tache.libelle}`);
    ecrire(ws, `E${r}`, hrn(b.brut), styleNiveau(b.brut.niveau));
    ecrire(ws, `F${r}`, b.brut.niveau?.libelle ?? 'À coter', styleNiveau(b.brut.niveau));
    ecrire(ws, `G${r}`, b.codeSFP, { align: CENTRE });
    ecrire(ws, `H${r}`, b.brut.pl ?? '', { align: CENTRE });
    ecrire(ws, `I${r}`, b.brut.sil ?? '', { align: CENTRE });
    ecrire(ws, `J${r}`, hrn(b.residuel), styleNiveau(b.residuel.niveau));
    ecrire(ws, `K${r}`, b.residuel.niveau?.libelle ?? 'À coter', styleNiveau(b.residuel.niveau));
    ecrire(ws, `L${r}`, red, { align: CENTRE, format: '0%' });
  });
  ws.autoFilter = { from: 'B4', to: 'L4' };
}

// ---------- Onglet d'un sous-ensemble ----------
// Colonnes : A n° op · B opération · C n° tâche · D tâche · E HRN · F Risk Level · G PL(r) · H SIL ·
// I critère · J code · K libellé · L valeur · M situation · N événements · O dispositifs · P mesures ·
// Q critère · R libellé (après mesures) · S valeur
const LARGEURS_SE = [5, 20, 5, 28, 11, 15, 9, 8, 13, 6, 62, 7, 30, 24, 50, 46, 14, 46, 8];
const NB_LIGNES_BLOC = 11; // 8 critères + somme P + HRN + niveau

/** Photos du bloc sur une ligne sous le bloc, à partir de la colonne D. Retourne le nombre de lignes utilisées. */
function photosExcel(wb: Workbook, ws: Worksheet, b: BlocExport, r: number, numeros: Map<string, string>): number {
  const photos = b.tache.analyse.photos ?? [];
  if (!photos.length) return 0;
  const HAUT = 90; // miniature (pixels à l'écran) ; la photo en grand est dans l'onglet Photos
  ws.getRow(r).height = HAUT * 0.75 + 18;
  ecrire(ws, `A${r}:C${r}`, `PHOTOS (${photos.length})\nen grand : onglet Photos`, { ...entete, align: CENTRE });
  // Position horizontale en pixels : largeur de colonne Excel × 7 environ.
  const largeursPx = LARGEURS_SE.map((l) => l * 7 + 5);
  let x = 6;
  let col = 3; // colonne D (index 3)
  for (const ph of photos) {
    const k = HAUT / ph.hauteur;
    const l = Math.round(ph.largeur * k);
    // Convertit la position x (pixels depuis le début de la colonne D) en colonne + fraction.
    let c = col;
    let reste = x;
    while (c < largeursPx.length - 1 && reste >= largeursPx[c]) {
      reste -= largeursPx[c];
      c++;
    }
    const id = wb.addImage({ base64: ph.image, extension: 'jpeg' });
    ws.addImage(id, { tl: { col: c + reste / largeursPx[c], row: r - 1 + 0.05 }, ext: { width: l, height: HAUT } });
    x += l + 10;
    col = 3;
  }
  const legendes = photos.map((p) => `${numeros.get(p.id) ?? '?'}${p.legende.trim() ? ` : ${p.legende.trim()}` : ''}`).join('   ·   ');
  ws.getCell(`A${r + 1}`).value = legendes;
  ws.getCell(`A${r + 1}`).font = { italic: true, size: 9 };
  return 2;
}

function blocExcel(ws: Worksheet, b: BlocExport, r0: number) {
  const an = b.tache.analyse;
  const r1 = r0 + 1;
  const rf = r0 + NB_LIGNES_BLOC;
  ws.getRow(r0).height = 32;
  // En-tête du bloc
  ecrire(ws, `A${r0}:B${r0}`, `OPERATION ${b.numOperation}`, entete);
  ecrire(ws, `C${r0}:D${r0}`, `TÂCHE ${b.numTache}`, entete);
  ecrire(ws, `E${r0}`, 'HRN', entete);
  ecrire(ws, `F${r0}`, 'Risk Level', entete);
  ecrire(ws, `G${r0}`, 'PL(r)', entete);
  ecrire(ws, `H${r0}`, 'SIL', entete);
  ecrire(ws, `I${r0}:K${r0}`, 'COTATION RISQUE BRUT  —  S : SÉVÉRITÉ · F : FRÉQUENCE · P : PROBABILITÉ / ÉVITEMENT', { ...entete, fill: ROUGE });
  ecrire(ws, `L${r0}`, b.codeSFP, { ...entete, fill: ROUGE });
  ecrire(ws, `M${r0}`, 'Situation Dangereuse', entete);
  ecrire(ws, `N${r0}`, 'Evènements Redoutés', entete);
  ecrire(ws, `O${r0}`, 'Dispositifs de protection préconisés et choisis', entete);
  ecrire(ws, `P${r0}`, 'Mesures complémentaires de traitement du risque résiduel', entete);
  ecrire(ws, `Q${r0}:S${r0}`, 'COTATION RISQUE RESIDUEL', { ...entete, fill: BLEU });

  // Opération et tâche
  ecrire(ws, `A${r1}:A${rf}`, b.numOperation, { align: CENTRE, font: { bold: true } });
  ecrire(ws, `B${r1}:B${rf}`, ou(b.tache.operation, ''), { align: CENTRE, font: { bold: true, color: { argb: ROUGE } } });
  ecrire(ws, `C${r1}:C${rf}`, b.numTache, { align: CENTRE, font: { bold: true } });
  const tache = b.tache.commentaire.trim() ? `${b.tache.libelle}\n\n${b.tache.commentaire}` : b.tache.libelle;
  ecrire(ws, `D${r1}:D${rf}`, ou(tache, ''), { align: CENTRE, font: { bold: true } });

  // Résultat brut
  ecrire(ws, `E${r1}:E${r0 + 3}`, hrn(b.brut), styleNiveau(b.brut.niveau, 14));
  ecrire(ws, `F${r1}:F${r0 + 3}`, b.brut.niveau?.libelle ?? 'À coter', styleNiveau(b.brut.niveau, 12));
  ecrire(ws, `G${r1}:G${r0 + 3}`, b.brut.pl ?? '', { align: CENTRE, font: { bold: true, size: 12 } });
  ecrire(ws, `H${r1}:H${r0 + 3}`, b.brut.sil ?? '', { align: CENTRE, font: { bold: true } });
  if (an.forceP) ecrire(ws, `E${r0 + 4}:H${rf}`, `P forcé à ${an.forceP} : ${ou(an.justificationForceP, 'justification à compléter')}`, { font: { italic: true, color: { argb: ROUGE }, size: 9 } });
  else ecrire(ws, `E${r0 + 4}:H${rf}`, null, { bord: false });

  // Critères bruts
  b.criteresBrut.forEach((l, k) => {
    const r = r1 + k;
    const lignesTexte = Math.max(Math.ceil(l.texte.length / 70), Math.ceil((b.criteresResiduel[k]?.texte.length ?? 0) / 50), 1);
    ws.getRow(r).height = Math.max(24, lignesTexte * 12.5 + 6);
    const coul = couleurCritere(l.code);
    ecrire(ws, `I${r}`, l.critere, { ...etiquette, fill: coul ? argb(coul) : GRIS_CLAIR, font: { bold: true, size: 9 } });
    ecrire(ws, `J${r}`, l.code, { align: CENTRE, font: { bold: true }, fill: coul ? argb(coul) : undefined });
    ecrire(ws, `K${r}`, l.texte || null, { align: { vertical: 'middle', wrapText: true }, font: { size: 9 } });
    ecrire(ws, `L${r}`, l.valeur, { align: CENTRE });
  });
  const rp = r1 + b.criteresBrut.length;
  const coulP = couleurCritere(b.brut.p ?? '');
  ecrire(ws, `I${rp}:K${rp}`, `Somme des facteurs P (P calculé : ${b.brut.pCalcule ?? '?'}${an.forceP ? `, P retenu : ${an.forceP}` : ''})`, { ...etiquette, fill: coulP ? argb(coulP) : GRIS_CLAIR, align: { horizontal: 'right', vertical: 'middle' } });
  ecrire(ws, `L${rp}`, b.sommeEvitement, { align: CENTRE, font: { bold: true } });
  ecrire(ws, `I${rp + 1}:K${rp + 1}`, 'HRN = Gravité × Fréquence × Somme P × Exposition', { ...etiquette, align: { horizontal: 'right', vertical: 'middle' } });
  ecrire(ws, `L${rp + 1}`, hrn(b.brut), styleNiveau(b.brut.niveau));
  ecrire(ws, `I${rf}:L${rf}`, null, { bord: false });

  // Textes
  ecrire(ws, `M${r1}:M${rf}`, ou(an.situation, ''));
  ecrire(ws, `N${r1}:N${rf}`, b.evenements.join('\n') || null);
  ecrire(ws, `O${r1}:O${r0 + 6}`, ou(an.dispositifs, ''));
  ecrire(ws, `O${r0 + 7}:O${rf}`, an.solutionDispositifs.trim() ? `Solution : ${an.solutionDispositifs}` : 'Solution :', { font: { size: 9 } });
  ecrire(ws, `P${r1}:P${r0 + 6}`, ou(an.mesures, ''));
  ecrire(ws, `P${r0 + 7}:P${rf}`, an.solutionMesures.trim() ? `Solution : ${an.solutionMesures}` : 'Solution :', { font: { size: 9 } });

  // Résiduel
  b.criteresResiduel.forEach((l, k) => {
    const r = r1 + k;
    const coulRes = couleurCritere(l.code);
    ecrire(ws, `Q${r}`, l.critere, { fill: coulRes ? argb(coulRes) : 'FFDDEBF7', font: { bold: true, size: 9 }, align: { vertical: 'middle' } });
    ecrire(ws, `R${r}`, l.texte || null, { align: { vertical: 'middle', wrapText: true }, font: { size: 9 } });
    ecrire(ws, `S${r}`, l.valeur, { align: CENTRE });
  });
  const rr = r1 + b.criteresResiduel.length;
  ecrire(ws, `Q${rr}:R${rr}`, `PL(r) du risque brut : ${b.brut.pl ?? '?'}`, { ...etiquette, align: { horizontal: 'right', vertical: 'middle' } });
  ecrire(ws, `S${rr}`, null);
  ecrire(ws, `Q${rr + 1}`, 'HRN résiduel', { ...etiquette, font: { bold: true } });
  ecrire(ws, `R${rr + 1}:S${rr + 1}`, hrn(b.residuel), styleNiveau(b.residuel.niveau, 12));
  ecrire(ws, `Q${rf}`, 'Niveau résiduel', { ...etiquette, font: { bold: true } });
  ecrire(ws, `R${rf}:S${rf}`, b.residuel.niveau?.libelle ?? 'À coter', styleNiveau(b.residuel.niveau, 12));
}

function ongletSousEnsemble(wb: Workbook, a: Affaire, seNom: string, nomOnglet: string, blocs: BlocExport[], numeros: Map<string, string>) {
  const ws = wb.addWorksheet(nomOnglet);
  miseEnPage(ws);
  largeurs(ws, LARGEURS_SE);
  ws.getRow(2).height = 40;
  ecrire(ws, 'B2:K2', `ANALYSE de RISQUES - ${seNom}`, { font: { bold: true, size: 28 }, align: CENTRE });
  ecrire(ws, 'B4', 'Nom SOUS-ENSEMBLE', { fill: 'FF52B2CF', font: { bold: true } });
  ecrire(ws, 'C4:D4', seNom, { font: { bold: true } });
  ecrire(ws, 'B5', 'DATE', { fill: 'FF52B2CF', font: { bold: true } });
  ecrire(ws, 'C5:D5', dateFr(a.identification.date));
  ecrire(ws, 'B6', 'Nom EQUIPEMENT', { fill: 'FF52B2CF', font: { bold: true } });
  ecrire(ws, 'C6:D6', ou(a.identification.machine));
  let r = 8;
  if (!blocs.length) ecrire(ws, `B${r}:K${r}`, 'Aucune tâche dans ce sous-ensemble.', { font: { italic: true }, bord: false });
  for (const b of blocs) {
    blocExcel(ws, b, r);
    r += NB_LIGNES_BLOC + 1;
    r += photosExcel(wb, ws, b, r, numeros) + 1;
  }
}

// ---------- Reference Tables, Matrice ER, DATA, Documents ----------
function referenceTables(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('Reference Tables');
  miseEnPage(ws, true);
  largeurs(ws, [2, 9, 8, 34, 80]);
  const ref = a.referentiel;
  let r = 2;
  const table = (titre: string, colCode: string, lignes: { code: string; valeur: number; designation: string; explication: string }[]) => {
    ecrire(ws, `B${r}:E${r}`, titre, { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, bord: false });
    r++;
    [colCode, 'Valeur', 'Désignation', 'Explication'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(66 + k)}${r}`, t, entete));
    r++;
    for (const l of lignes) {
      ecrire(ws, `B${r}`, l.code, { align: CENTRE });
      ecrire(ws, `C${r}`, l.valeur, { align: CENTRE });
      ecrire(ws, `D${r}`, l.designation, { font: { bold: true } });
      ecrire(ws, `E${r}`, l.explication || null);
      r++;
    }
    r++;
  };
  table('S : SÉVÉRITÉ (gravité)', 'S', ref.gravites.map((o) => ({ code: o.s, valeur: o.valeur, designation: o.libelle, explication: o.explication })));
  table('F : FRÉQUENCE', 'F', ref.frequences.map((o) => ({ code: o.f, valeur: o.valeur, designation: o.libelle, explication: o.explication })));
  for (const f of ref.facteurs) table(`P : ${f.nom.toUpperCase()}`, 'Score', f.options.map((o) => ({ code: o.score, valeur: o.valeur, designation: o.libelle, explication: o.explication })));
  table('EXPOSITION (calcul du HRN uniquement)', '', ref.expositions.map((o) => ({ code: '', valeur: o.valeur, designation: o.libelle, explication: o.explication })));

  ecrire(ws, `B${r}:E${r}`, 'NIVEAUX DE RISQUE (HRN = Gravité × Fréquence × Somme P × Exposition)', { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, bord: false });
  r++;
  ['HRN jusqu’à', '', 'Risk Level', 'Délai d’action'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(66 + k)}${r}`, t, entete));
  r++;
  ref.niveaux.forEach((n, k) => {
    ecrire(ws, `B${r}:C${r}`, k === ref.niveaux.length - 1 ? `> ${ref.niveaux[k - 1]?.max ?? ''}` : n.max, { align: CENTRE });
    ecrire(ws, `D${r}`, n.libelle, styleNiveau(n));
    ecrire(ws, `E${r}`, n.delai);
    r++;
  });
  r++;
  ecrire(ws, `B${r}:E${r}`, 'GRAPHE DU PLr : P2 si au moins un facteur C ou au moins trois facteurs B, sinon P1', { fill: ROUGE, font: { bold: true, color: { argb: 'FFFFFFFF' } }, bord: false });
  r++;
  ['S F P', '', 'PL(r)', 'SIL'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(66 + k)}${r}`, t, entete));
  r++;
  for (const [k, v] of Object.entries(ref.graphePL)) {
    ecrire(ws, `B${r}:C${r}`, k, { align: CENTRE });
    ecrire(ws, `D${r}`, v.pl, { align: CENTRE });
    ecrire(ws, `E${r}`, v.sil);
    r++;
  }
}

function matriceER(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('Matrice ER');
  largeurs(ws, [2, 50]);
  ecrire(ws, 'B1', 'EVENEMENTS_REDOUTES', entete);
  a.referentiel.evenements.forEach((e, k) => ecrire(ws, `B${k + 2}`, e.libelle));
}

function data(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('DATA');
  largeurs(ws, [2, 22, 26, 44, 50]);
  ['SOUS-ENSEMBLE', 'OPERATION', 'TACHES', 'Commentaires'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(66 + k)}4`, t, entete));
  let r = 5;
  for (const se of sousEnsemblesOrdonnes(a))
    for (const t of a.taches.filter((x) => x.sousEnsembleId === se.id)) {
      ecrire(ws, `B${r}`, nomDansData(se));
      ecrire(ws, `C${r}`, t.operation);
      ecrire(ws, `D${r}`, t.libelle);
      ecrire(ws, `E${r}`, t.commentaire || null);
      r++;
    }
  ws.views = [{ state: 'frozen', ySplit: 4 }];
}

function documents(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet('Documents manquants');
  miseEnPage(ws);
  largeurs(ws, [2, 7, 55, 16, 14, 60]);
  ecrire(ws, 'B2:F2', 'DOCUMENTS MANQUANTS à RÉCLAMER', { fill: ROUGE, font: { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }, bord: false });
  ['N°', 'Document', 'État', 'Demandé le', 'Commentaire'].forEach((t, k) => ecrire(ws, `${String.fromCharCode(66 + k)}4`, t, entete));
  a.documentsManquants.forEach((d, k) => {
    const r = 5 + k;
    const gris = d.etat === 'recu' || d.etat === 'non-necessaire';
    const f = { color: { argb: gris ? 'FF7F7F7F' : 'FF000000' } };
    ecrire(ws, `B${r}`, `D${k + 1}`, { font: { ...f, bold: true }, align: CENTRE });
    ecrire(ws, `C${r}`, d.intitule, { font: f });
    ecrire(ws, `D${r}`, ETATS_DOC[d.etat], { font: f });
    ecrire(ws, `E${r}`, dateFr(d.dateDemande ?? '') || null, { font: f, align: CENTRE });
    ecrire(ws, `F${r}`, d.commentaire || null, { font: f });
  });
}

/** Nom d'onglet Excel valide et unique (31 caractères, sans : \ / ? * [ ]). */
/** Onglet « Photos » : chaque photo en grand, avec numéro, sous-ensemble, tâche et légende. */
function annexePhotos(wb: Workbook, a: Affaire) {
  const photos = photosNumerotees(a);
  if (!photos.length) return;
  const ws = wb.addWorksheet('Photos');
  miseEnPage(ws);
  largeurs(ws, [150]);
  ecrire(ws, 'A1', 'ANNEXE – PHOTOS', { font: { bold: true, size: 20 }, bord: false });
  const HAUT = 520; // pixels
  let r = 3;
  for (const p of photos) {
    ws.getRow(r).height = 22;
    ws.getCell(`A${r}`).value = { richText: [{ text: p.repere, font: { bold: true, size: 14, color: { argb: ROUGE } } }] };
    ws.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS_CLAIR } };
    const k = Math.min(HAUT / p.photo.hauteur, 1040 / p.photo.largeur);
    ws.getRow(r + 1).height = Math.round(p.photo.hauteur * k * 0.75) + 8;
    const id = wb.addImage({ base64: p.photo.image, extension: 'jpeg' });
    ws.addImage(id, { tl: { col: 0.02, row: r + 0.03 }, ext: { width: Math.round(p.photo.largeur * k), height: Math.round(p.photo.hauteur * k) } });
    r += 3;
  }
}

/**
 * Onglet masqué : l'affaire complète (sans les photos) en JSON, pour que « Importer un Excel »
 * reprenne à l'identique un classeur exporté par l'appli.
 */
export const ONGLET_DONNEES = 'ADDI6AR';
export const ENTETE_DONNEES = 'addi6ar-json-v1';
function donneesAppli(wb: Workbook, a: Affaire) {
  const ws = wb.addWorksheet(ONGLET_DONNEES, { state: 'veryHidden' });
  const copie = { ...a, taches: a.taches.map((t) => ({ ...t, analyse: { ...t.analyse, photos: [] } })) };
  const json = JSON.stringify(copie);
  ws.getCell('A1').value = ENTETE_DONNEES;
  const T = 30000; // limite d'une cellule Excel : 32 767 caractères
  for (let i = 0, r = 2; i < json.length; i += T, r++) ws.getCell(`A${r}`).value = json.slice(i, i + T);
}

export function nomOnglet(nom: string, pris: Set<string>): string {
  const base = (nom.replace(/[:\\/?*[\]]/g, '-').trim() || 'Sous-ensemble').slice(0, 31);
  let n = base;
  let k = 2;
  while (pris.has(n.toLowerCase())) n = `${base.slice(0, 28)} ${k++}`;
  pris.add(n.toLowerCase());
  return n;
}

export async function genererExcel(a: Affaire): Promise<string> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = ou(a.identification.redacteur, lireProfil().societe || '');
  wb.created = new Date();
  const image = logoDuProfil();
  pageAccueil(wb, a, image ? { id: wb.addImage({ base64: image, extension: 'png' }), ...tailleLogo(image) } : null);
  descriptif(wb, a);
  const numeros = new Map(photosNumerotees(a).map((p) => [p.photo.id, p.repere]));
  if (estDte(a)) {
    ongletsDte(wb, a, numeros);
  } else {
    synthese(wb, a);
    const pris = new Set(['page accueil', 'descriptif', 'synthèse risques', 'reference tables', 'matrice er', 'data', 'documents manquants', 'photos']);
    for (const se of sousEnsemblesOrdonnes(a)) ongletSousEnsemble(wb, a, se.nom, nomOnglet(se.nom, pris), blocsDe(a, se), numeros);
    referenceTables(wb, a);
    matriceER(wb, a);
    data(wb, a);
  }
  documents(wb, a);
  annexePhotos(wb, a);
  donneesAppli(wb, a);
  const buf = await wb.xlsx.writeBuffer();
  return versBase64(new Uint8Array(buf as ArrayBuffer));
}
