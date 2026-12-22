// Rapport PDF A3 paysage, fond clair, avec le seul logo du profil de ce poste (aucun s'il n'est pas réglé).
// Ordre : page de garde (avec l'historique des versions), descriptif et limites,
// méthode de cotation, synthèse, un chapitre par sous-ensemble, documents manquants.
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';

import { sousEnsemblesOrdonnes } from '../model/affaire';
import type { Affaire, NiveauRisque } from '../model/types';
import { COLONNES, LIMITES } from '../ui/Descriptif';
import type { ResultatCotation } from '../model/cotation';
import { blocsDe, couleurCritere, dateFr, ETATS_DOC, ETATS_MACHINE, hrnTexte, ou, photosNumerotees, texteSur, tousLesBlocs, type BlocExport, type LigneCritere } from './donnees';
import { logoDuProfil } from './commun';
import { lireProfil } from '../model/profil';
import { estDte } from '../model/dte';
import { chapitresDte, methodeDte } from './pdfDte';

export const ROUGE = '#c8102e';
export const GRIS_FONCE = '#595959';
const GRIS_CLAIR = '#f2f2f2';
const BORD = '#bfbfbf';


export const grille = {
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
  hLineColor: () => BORD,
  vLineColor: () => BORD,
  paddingLeft: () => 4,
  paddingRight: () => 4,
  paddingTop: () => 2.5,
  paddingBottom: () => 2.5,
};


export function bandeau(texte: string, marge = 14): Content {
  return {
    table: { widths: ['*'], body: [[{ text: texte.toUpperCase(), color: '#ffffff', bold: true, fontSize: 11, fillColor: ROUGE, margin: [4, 2, 0, 2] }]] },
    layout: 'noBorders',
    margin: [0, marge, 0, 6],
  };
}

export function entete(t: string): TableCell {
  return { text: t, bold: true, color: '#ffffff', fillColor: GRIS_FONCE, fontSize: 8.5 };
}

function cellNiveau(n: NiveauRisque | null, r: ResultatCotation, extra: Partial<TableCell> = {}): TableCell {
  if (!n || r.hrn === null) return { text: 'À coter', italics: true, color: '#9a3412', ...extra } as TableCell;
  return { text: n.libelle, bold: true, fillColor: n.couleur, color: texteSur(n.couleur), ...extra } as TableCell;
}

function cellHrn(r: ResultatCotation, extra: Partial<TableCell> = {}): TableCell {
  if (r.hrn === null || !r.niveau) return { text: 'À coter', italics: true, color: '#9a3412', ...extra } as TableCell;
  return { text: hrnTexte(r), bold: true, fillColor: r.niveau.couleur, color: texteSur(r.niveau.couleur), ...extra } as TableCell;
}

function champs(lignes: [string, string][], largeurLabel = 140): Content {
  return {
    table: {
      widths: [largeurLabel, '*'],
      body: lignes.map(([l, v]) => [{ text: l, bold: true, fillColor: GRIS_CLAIR }, { text: v }]),
    },
    layout: grille,
  };
}

// ---------- Page de garde ----------
function pageDeGarde(a: Affaire, logo: string | null): Content[] {
  const i = a.identification;
  const cartouche: [string, string][] = [
    ['Affaire', ou(i.numeroAffaire)],
    ['Réf. document', ou(i.refDocument)],
    ['Date', ou(dateFr(i.date))],
    ['Indice', ou(i.indice)],
    ['Rédacteur', ou(i.redacteur)],
    ['Revu par', ou(i.revuPar, '—')],
  ];
  const ident: [string, string][] = [
    [i.type === 'fournisseur' ? 'Fournisseur' : 'Client', ou(i.client)],
    ['Fabricant', ou(i.fabricant)],
    ['Site', ou(i.site)],
    ['Machine / ligne', ou(i.machine)],
    ['N° de la machine', ou(i.numeroMachine)],
    ['État', ETATS_MACHINE[i.etat] ?? '?'],
    ['Date de fabrication', ou(dateFr(i.dateFabrication))],
  ];
  if (i.etat === 'modifiee' || i.etat === 'renovee') ident.push(['Date de modification / rénovation', ou(dateFr(i.dateModification))]);
  ident.push(['Norme de type C', ou(i.normeC, 'Aucune identifiée')]);

  const versions = [...a.versions];
  return [
    {
      columns: [
        logo ? { image: logo, fit: [170, 110], width: 170 } : { text: lireProfil().societe, width: 170, bold: true, fontSize: 14, color: GRIS_FONCE, margin: [0, 24, 0, 0] },
        {
          width: '*',
          stack: [
            { text: 'APPRÉCIATION DU RISQUE', color: ROUGE, bold: true, fontSize: 30, alignment: 'center', margin: [0, 18, 0, 6] },
            {
              text: estDte(a) ? 'Analyse de risque suivant le guide DTE-127, sans détermination du PLr' : 'Analyse de risque suivant la norme EN ISO 12100 et l’EN ISO 13849-1 (PLr)',
              color: GRIS_FONCE,
              alignment: 'center',
              fontSize: 11,
            },
          ],
        },
        { width: 280, stack: [champs(cartouche, 90)] },
      ],
      columnGap: 20,
    },
    {
      table: {
        widths: [150, '*'],
        body: [
          [
            { text: 'ENSEMBLE', bold: true, color: '#ffffff', fillColor: ROUGE, alignment: 'center', fontSize: 12, margin: [0, 5, 0, 5] },
            { text: ou(i.machine), bold: true, color: ROUGE, fillColor: GRIS_CLAIR, fontSize: 16, margin: [6, 2, 0, 2] },
          ],
        ],
      },
      layout: 'noBorders',
      margin: [0, 22, 0, 0],
    },
    bandeau('Objet de l’appréciation du risque'),
    {
      text: `L’objet de cette appréciation du risque est de définir des solutions à mettre en œuvre pour obtenir les objectifs de réduction du risque spécifiés par ${estDte(a) ? 'le guide DTE-127' : 'l’EN ISO 12100:2010'}.`,
    },
    {
      text: estDte(a)
        ? 'Cotation du risque suivant le guide DTE-127 (Exposition × Fréquence × Gravité), sans détermination du PLr.'
        : 'La détermination du PLr (niveau de performance requis) est donnée à titre indicatif.',
      italics: true,
      color: ROUGE,
      margin: [0, 4, 0, 0],
    },
    {
      columns: [
        { width: '*', stack: [bandeau('Identification'), champs(ident, 170)] },
        {
          width: '*',
          stack: [
            bandeau('Historique des indices'),
            {
              table: {
                headerRows: 1,
                widths: [45, 70, '*', 110],
                body: [
                  [entete('Indice'), entete('Date'), entete('Objet de la révision'), entete('Rédacteur')],
                  ...(versions.length
                    ? versions.map((v) => [{ text: v.indice, bold: true, alignment: 'center' }, dateFr(v.date), ou(v.motif), ou(v.auteur)] as TableCell[])
                    : [[{ text: ou(i.indice), alignment: 'center' }, dateFr(i.date), 'Création', ou(i.redacteur)] as TableCell[]]),
                ],
              },
              layout: grille,
            },
          ],
        },
      ],
      columnGap: 40,
    },
  ];
}

// ---------- Descriptif ----------
function descriptif(a: Affaire): Content[] {
  const d = a.descriptif;
  const res: Content[] = [{ text: 'DESCRIPTIF ET LIMITES DE LA MACHINE', style: 'titre', pageBreak: 'before' }];
  const lignes = LIMITES.map((l) => [l.label, ou(d[l.cle], 'Non communiqué')] as [string, string]);
  res.push(champs(lignes, 230));
  if (d.equipements.length) {
    res.push(bandeau('Machine et équipements'));
    res.push({
      table: {
        headerRows: 1,
        widths: COLONNES.map((_, i) => (i === 0 ? '*' : 'auto')),
        body: [COLONNES.map((c) => entete(c.label)), ...d.equipements.map((e) => COLONNES.map((c) => ou(e[c.cle])))],
      },
      layout: grille,
    });
  }
  return res;
}

// ---------- Méthode de cotation ----------
function methode(a: Affaire): Content[] {
  const ref = a.referentiel;
  const table = (titre: string, colCode: string, lignes: { code: string; valeur: number; designation: string; explication: string }[]): Content => ({
    stack: [
      { text: titre, bold: true, color: ROUGE, margin: [0, 8, 0, 3] },
      {
        table: {
          headerRows: 1,
          widths: [34, 38, 190, '*'],
          body: [
            [entete(colCode), entete('Valeur'), entete('Désignation'), entete('Explication')],
            ...lignes.map((l) => [{ text: l.code, alignment: 'center' }, { text: String(l.valeur).replace('.', ','), alignment: 'center' }, { text: l.designation, bold: true }, l.explication] as TableCell[]),
          ],
        },
        layout: grille,
        fontSize: 8,
      },
    ],
    unbreakable: true,
  });
  const gauche: Content[] = [
    table('S : SÉVÉRITÉ (gravité)', 'S', ref.gravites.map((o) => ({ code: o.s, valeur: o.valeur, designation: o.libelle, explication: o.explication }))),
    table('F : FRÉQUENCE', 'F', ref.frequences.map((o) => ({ code: o.f, valeur: o.valeur, designation: o.libelle, explication: o.explication }))),
    table('EXPOSITION (calcul du HRN uniquement)', '', ref.expositions.map((o) => ({ code: '', valeur: o.valeur, designation: o.libelle, explication: o.explication }))),
  ];
  const droite: Content[] = ref.facteurs.map((f) =>
    table(`P : ${f.nom.toUpperCase()}`, 'Score', f.options.map((o) => ({ code: o.score, valeur: o.valeur, designation: o.libelle, explication: o.explication }))),
  );
  const niveaux: Content = {
    stack: [
      { text: 'NIVEAUX DE RISQUE', bold: true, color: ROUGE, margin: [0, 8, 0, 3] },
      {
        table: {
          headerRows: 1,
          widths: [70, 110, '*'],
          body: [
            [entete('HRN jusqu’à'), entete('Niveau'), entete('Délai d’action')],
            ...ref.niveaux.map((n, k) => [
              { text: k === ref.niveaux.length - 1 ? `> ${ref.niveaux[k - 1]?.max ?? ''}` : `≤ ${n.max}`, alignment: 'center' },
              { text: n.libelle, bold: true, fillColor: n.couleur, color: texteSur(n.couleur) },
              n.delai,
            ] as TableCell[]),
          ],
        },
        layout: grille,
        fontSize: 8,
      },
    ],
    unbreakable: true,
  };
  const pl = Object.entries(ref.graphePL);
  const graphe: Content = {
    stack: [
      { text: 'GRAPHE DU PLr (S, F, P)', bold: true, color: ROUGE, margin: [0, 8, 0, 3] },
      {
        table: {
          headerRows: 1,
          widths: ['*', '*', '*'],
          body: [[entete('S F P'), entete('PLr'), entete('SIL')], ...pl.map(([k, v]) => [k, v.pl, v.sil])],
        },
        layout: grille,
        fontSize: 8,
      },
    ],
    unbreakable: true,
  };
  return [
    { text: 'MÉTHODE DE COTATION DU RISQUE', style: 'titre', pageBreak: 'before' },
    {
      ul: [
        'HRN = Gravité × Fréquence × (somme des valeurs des 5 facteurs P) × Exposition. Le niveau de risque se lit dans le tableau des niveaux.',
        'P : P2 si au moins un facteur est coté C ou au moins trois facteurs sont cotés B, sinon P1. P peut être forcé (P1 ou P2) avec une justification, reprise dans le bloc.',
        'PLr : lu sur le graphe de risque à partir de S, F et P. Une gravité S0 (dommage matériel seul) ne donne pas de PLr personnes. Le PLr reste celui du risque brut.',
        'Le risque résiduel est recoté avec les mêmes grilles, après les dispositifs de protection et les mesures complémentaires.',
      ],
      margin: [0, 0, 0, 4],
    },
    { columns: [{ width: '*', stack: gauche }, { width: '*', stack: droite }], columnGap: 24 },
    { columns: [{ width: '*', stack: [niveaux] }, { width: 260, stack: [graphe] }, { width: '*', text: '' }], columnGap: 24 },
  ];
}

// ---------- Synthèse ----------
function synthese(a: Affaire): Content[] {
  const blocs = tousLesBlocs(a);
  const body: TableCell[][] = [
    ['Sous-ensemble', 'Opération', 'Tâche', 'HRN brut', 'Niveau brut', 'S F P', 'PLr', 'SIL', 'HRN résiduel', 'Niveau résiduel', 'Réduction'].map(entete),
  ];
  for (const b of blocs) {
    const red = b.brut.hrn && b.residuel.hrn !== null ? `${Math.round((1 - b.residuel.hrn / b.brut.hrn) * 100)} %` : '';
    body.push([
      b.se.nom,
      `${b.numOperation}. ${b.tache.operation}`,
      `${b.numTache}. ${b.tache.libelle}`,
      cellHrn(b.brut, { alignment: 'center' }),
      cellNiveau(b.brut.niveau, b.brut),
      { text: b.codeSFP, alignment: 'center' },
      { text: b.brut.pl ?? '', alignment: 'center' },
      { text: b.brut.sil ?? '', alignment: 'center' },
      cellHrn(b.residuel, { alignment: 'center' }),
      cellNiveau(b.residuel.niveau, b.residuel),
      { text: red, alignment: 'center' },
    ]);
  }
  return [
    { text: `SYNTHÈSE DES HRN – ${ou(a.identification.machine, '').toUpperCase()}`, style: 'titre', pageBreak: 'before' },
    blocs.length
      ? { table: { headerRows: 1, widths: [110, 140, '*', 55, 95, 55, 45, 40, 60, 95, 55], body }, layout: grille, fontSize: 8.5 }
      : { text: 'Aucune tâche analysée.', italics: true },
  ];
}

// ---------- Blocs d'analyse ----------
function tableCriteres(lignes: LigneCritere[], complet: boolean): Content {
  return {
    table: {
      widths: complet ? [56, 18, '*', 22] : [58, 14, '*', 18],
      body: lignes.map((l) => [
        { text: l.critere, bold: true, fontSize: 7, color: GRIS_FONCE, fillColor: couleurCritere(l.code) ?? undefined },
        { text: l.code, alignment: 'center', bold: true, fontSize: 7.5, fillColor: couleurCritere(l.code) ?? undefined },
        l.designation
          ? {
              text: complet && l.texte !== l.designation ? [{ text: l.designation, bold: true }, ` : ${l.texte.slice(l.designation.length + 3)}`] : [{ text: l.designation, bold: true }],
              fontSize: 6.8,
            }
          : { text: '—', fontSize: 7, color: '#9a3412' },
        { text: l.valeur === null ? '' : String(l.valeur).replace('.', ','), alignment: 'right', fontSize: 7.5 },
      ]),
    },
    layout: { ...grille, paddingTop: () => 1.5, paddingBottom: () => 1.5 },
  };
}

function resultat(r: ResultatCotation, plBrut: string | null, sil: string | null, code: string): Content {
  return {
    table: {
      widths: ['*', '*', '*'],
      body: [
        [entete('HRN'), entete('Risk Level'), entete(code ? `PLr · SIL (${code})` : 'PLr · SIL')],
        [cellHrn(r, { alignment: 'center', fontSize: 11 }), cellNiveau(r.niveau, r, { alignment: 'center', fontSize: 9 }), { text: `${plBrut ?? '?'} · ${sil ?? '?'}`, alignment: 'center', bold: true, fontSize: 10 }],
      ],
    },
    layout: grille,
    margin: [0, 3, 0, 0],
  };
}

export function paquets<T>(liste: T[], n: number): T[][] {
  const res: T[][] = [];
  for (let i = 0; i < liste.length; i += n) res.push(liste.slice(i, i + n));
  return res;
}

function bloc(b: BlocExport, numeros: Map<string, string>): Content {
  const an = b.tache.analyse;
  const texte = (t: string, sol: string): Content[] => {
    const res: Content[] = [{ text: ou(t, '—'), fontSize: 8 }];
    if (sol.trim()) res.push({ text: [{ text: 'Solution : ', bold: true }, sol], fontSize: 8, margin: [0, 6, 0, 0] });
    return res;
  };
  const colTache: Content[] = [
    { text: `OPÉRATION ${b.numOperation}`, bold: true, color: ROUGE, fontSize: 8 },
    { text: ou(b.tache.operation, '—'), bold: true, margin: [0, 0, 0, 8] },
    { text: `TÂCHE ${b.numTache}`, bold: true, color: ROUGE, fontSize: 8 },
    { text: ou(b.tache.libelle, '—'), bold: true },
  ];
  if (b.tache.commentaire.trim()) colTache.push({ text: b.tache.commentaire, italics: true, fontSize: 7.5, color: GRIS_FONCE, margin: [0, 8, 0, 0] });

  const colBrut: Content[] = [tableCriteres(b.criteresBrut, true), resultat(b.brut, b.brut.pl, b.brut.sil, b.codeSFP)];
  if (an.forceP) colBrut.push({ text: [{ text: `P forcé à ${an.forceP} : `, bold: true }, ou(an.justificationForceP, 'justification à compléter')], fontSize: 7.5, color: ROUGE, margin: [0, 3, 0, 0] });

  const residuelCote = b.criteresResiduel.some((l) => l.valeur !== null);
  const colRes: Content[] = residuelCote
    ? [tableCriteres(b.criteresResiduel, false), resultat(b.residuel, b.brut.pl, b.brut.sil, '')]
    : [{ text: 'Risque résiduel à coter', italics: true, color: '#9a3412', margin: [0, 4, 0, 0] }];

  const photos = an.photos ?? [];
  const lignePhotos: TableCell[][] = photos.length
    ? [
        [
          {
            colSpan: 7,
            stack: [
              { text: `PHOTOS (${photos.length}) – en grand format dans l'annexe Photos`, bold: true, color: ROUGE, fontSize: 7.5, margin: [0, 0, 0, 3] },
              ...paquets(photos, 10).map((rang) => ({
                columns: rang.map((ph, k) => ({
                  width: 'auto',
                  stack: [
                    { image: ph.image, fit: [100, 75] },
                    { text: numeros.get(ph.id) ?? '?', fontSize: 7, bold: true, color: GRIS_FONCE, margin: [0, 2, 0, 0] },
                  ],
                  margin: [0, 0, k === rang.length - 1 ? 0 : 8, 4],
                })),
              })),
            ],
          } as TableCell,
          ...Array.from({ length: 6 }, () => ({}) as TableCell),
        ],
      ]
    : [];

  return {
    table: {
      dontBreakRows: true,
      headerRows: 1,
      widths: [84, 340, 100, 84, 140, 130, '*'],
      body: [
        [
          entete('Opération / tâche'),
          entete('Cotation risque brut'),
          entete('Situation dangereuse'),
          entete('Événements redoutés'),
          entete('Dispositifs de protection préconisés et choisis'),
          entete('Mesures complémentaires de traitement du risque résiduel'),
          entete('Cotation risque résiduel'),
        ],
        [
          { stack: colTache },
          { stack: colBrut },
          { text: ou(an.situation, '—'), fontSize: 8 },
          b.evenements.length ? { ul: b.evenements, fontSize: 8 } : { text: '—' },
          { stack: texte(an.dispositifs, an.solutionDispositifs) },
          { stack: texte(an.mesures, an.solutionMesures) },
          { stack: colRes },
        ],
        ...lignePhotos,
      ],
    },
    layout: grille,
    margin: [0, 0, 0, 12],
    unbreakable: true,
  } as Content;
}

function chapitres(a: Affaire): Content[] {
  const res: Content[] = [];
  const numeros = new Map(photosNumerotees(a).map((p) => [p.photo.id, p.repere]));
  for (const se of sousEnsemblesOrdonnes(a)) {
    const blocs = blocsDe(a, se);
    res.push({ text: `ANALYSE DE RISQUES – ${se.nom.toUpperCase()}`, style: 'titre', pageBreak: 'before' });
    if (se.autresRisques) res.push({ text: 'Tout ce qui ne relève pas de la production : réglages, maintenance, nettoyage, interventions…', italics: true, margin: [0, -6, 0, 8] });
    if (!blocs.length) res.push({ text: 'Aucune tâche dans ce sous-ensemble.', italics: true });
    res.push(...blocs.map((b) => bloc(b, numeros)));
  }
  return res;
}

// ---------- Annexe photos ----------
// A3 paysage, marges 28 : zone utile ≈ 1135 × 766 pt. Deux photos côte à côte par page.
function annexePhotos(a: Affaire): Content[] {
  const photos = photosNumerotees(a);
  if (!photos.length) return [];
  const res: Content[] = [];
  paquets(photos, 2).forEach((paire, k) => {
    res.push({
      ...(k === 0 ? { text: 'ANNEXE – PHOTOS', style: 'titre' } : { text: '' }),
      pageBreak: 'before',
    } as Content);
    res.push({
      columns: paire.map((p) => ({
        width: '*',
        stack: [
          { image: p.photo.image, fit: [550, 640], alignment: 'center' },
          { text: p.repere, fontSize: 16, bold: true, color: ROUGE, alignment: 'center', margin: [0, 6, 0, 0] },
        ],
      })),
      columnGap: 24,
    } as Content);
  });
  return res;
}

// ---------- Documents manquants ----------
function documents(a: Affaire): Content[] {
  const docs = a.documentsManquants;
  return [
    { text: 'DOCUMENTS MANQUANTS À RÉCLAMER', style: 'titre', pageBreak: 'before' },
    docs.length
      ? {
          table: {
            headerRows: 1,
            widths: [40, '*', 90, 80, 330],
            body: [
              [entete('N°'), entete('Document'), entete('État'), entete('Demandé le'), entete('Commentaire')],
              ...docs.map((d, k) => {
                const fini = d.etat === 'recu' || d.etat === 'non-necessaire';
                const c = fini ? '#7f7f7f' : '#000000';
                return [
                  { text: `D${k + 1}`, bold: true, color: c },
                  { text: d.intitule, color: c },
                  { text: ETATS_DOC[d.etat], color: c },
                  { text: dateFr(d.dateDemande ?? ''), color: c },
                  { text: d.commentaire, color: c },
                ] as TableCell[];
              }),
            ],
          },
          layout: grille,
        }
      : { text: 'Aucun document manquant.', italics: true },
  ];
}

export function definitionPdf(a: Affaire, logo: string | null, nomFichier: string): TDocumentDefinitions {
  const i = a.identification;
  return {
    pageSize: 'A3',
    pageOrientation: 'landscape',
    pageMargins: [28, 46, 28, 30],
    info: { title: `Appréciation du risque – ${ou(i.machine, '')}`, author: ou(i.redacteur, ''), creator: lireProfil().societe || 'Appréciation des risques' },
    defaultStyle: { font: 'Roboto', fontSize: 9, lineHeight: 1.12 },
    styles: { titre: { fontSize: 16, bold: true, color: ROUGE, margin: [0, 0, 0, 10] } },
    header: (page) =>
      page === 1
        ? ''
        : {
            margin: [28, 12, 28, 0],
            columns: [
              logo ? { image: logo, fit: [70, 28], width: 70 } : { text: lireProfil().societe, width: 120, fontSize: 8, bold: true, color: GRIS_FONCE, margin: [0, 10, 0, 0] },
              { text: `APPRÉCIATION DU RISQUE – ${ou(i.machine, '').toUpperCase()}`, bold: true, color: ROUGE, fontSize: 11, alignment: 'center', margin: [0, 8, 0, 0] },
              { text: `${ou(i.refDocument, '')}  ·  Indice ${ou(i.indice)}  ·  ${dateFr(i.date)}`, alignment: 'right', fontSize: 8, color: GRIS_FONCE, margin: [0, 10, 0, 0], width: 260 },
            ],
          },
    footer: (page, total) => ({
      margin: [28, 8, 28, 0],
      columns: [
        { text: nomFichier, fontSize: 7, color: '#7f7f7f' },
        { text: `Page ${page} / ${total}`, alignment: 'right', fontSize: 7.5, color: GRIS_FONCE },
      ],
    }),
    content: estDte(a)
      ? [...pageDeGarde(a, logo), ...descriptif(a), ...methodeDte(), ...chapitresDte(a), ...documents(a), ...annexePhotos(a)]
      : [...pageDeGarde(a, logo), ...descriptif(a), ...methode(a), ...synthese(a), ...chapitres(a), ...documents(a), ...annexePhotos(a)],
  };
}

/** Construit le PDF et le renvoie en base64. */
export async function genererPdf(a: Affaire, nomFichier: string): Promise<string> {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  const logo = logoDuProfil();
  pdfMake.addVirtualFileSystem(vfs);
  return pdfMake.createPdf(definitionPdf(a, logo, nomFichier)).getBase64();
}

