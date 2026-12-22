// Rapport PDF de la méthode « Sans PL, guide DTE-127 » : un tableau par sous-ensemble, une ligne par tâche,
// comme le classeur DS6.1-03A (risque initial, mesures de prévention, risque résiduel).
import type { Content, TableCell } from 'pdfmake/interfaces';
import { numerotation, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { initialDte, NIVEAUX_DTE, NOTES_EXPOSITION, NOTES_FREQUENCE, NOTES_GRAVITE, NOTES_MAITRISE, residuelDte, scoreTexte, type NoteDte, type ResultatDte } from '../model/dte';
import type { Affaire } from '../model/types';
import { ou, photosNumerotees } from './donnees';
import { entete, grille, GRIS_FONCE, paquets, ROUGE } from './pdf';

const note = (v: number | null | undefined): TableCell => ({ text: v ? String(v) : '', alignment: 'center', fontSize: 9 });

function cellScore(r: ResultatDte): TableCell {
  if (r.score === null || !r.niveau) return { text: '', alignment: 'center' };
  return { text: scoreTexte(r.score), bold: true, alignment: 'center', fontSize: 10, fillColor: r.niveau.couleur, color: r.niveau.texte };
}

export function methodeDte(): Content[] {
  const table = (titre: string, notes: NoteDte[]): Content => ({
    stack: [
      { text: titre, bold: true, color: ROUGE, margin: [0, 8, 0, 3] },
      {
        table: {
          headerRows: 1,
          widths: [38, 170, '*'],
          body: [
            [entete('Note'), entete('Désignation'), entete('Explication')],
            ...notes.map((n) => [{ text: String(n.valeur), alignment: 'center', bold: true }, { text: n.libelle, bold: true }, n.explication] as TableCell[]),
          ],
        },
        layout: grille,
        fontSize: 8.5,
      },
    ],
    unbreakable: true,
  });
  const niveaux: Content = {
    stack: [
      { text: 'NIVEAUX DE RISQUE (SCORE)', bold: true, color: ROUGE, margin: [0, 8, 0, 3] },
      {
        table: {
          headerRows: 1,
          widths: [120, 130],
          body: [
            [entete('Score'), entete('Niveau')],
            ...NIVEAUX_DTE.map((n) => [{ text: n.seuil, alignment: 'center' }, { text: n.libelle, bold: true, fillColor: n.couleur, color: n.texte }] as TableCell[]),
          ],
        },
        layout: grille,
        fontSize: 8.5,
      },
    ],
    unbreakable: true,
  };
  return [
    { text: 'MÉTHODE DE COTATION DU RISQUE (GUIDE DTE-127)', style: 'titre', pageBreak: 'before' },
    {
      ul: [
        'Risque initial : SCORE = Exposition (E) × Fréquence (F) × Gravité (G).',
        'Risque résiduel : après les mesures de prévention, E, F et G sont recotés et la Maîtrise (M) est évaluée. SCORE = (E × F × G) ÷ M.',
        'Le niveau de risque se lit dans le tableau des niveaux. Aucun PLr n’est déterminé avec cette méthode.',
      ],
      margin: [0, 0, 0, 4],
    },
    {
      columns: [
        { width: '*', stack: [table('E : EXPOSITION', NOTES_EXPOSITION), table('F : FRÉQUENCE', NOTES_FREQUENCE), niveaux] },
        { width: '*', stack: [table('G : GRAVITÉ', NOTES_GRAVITE), table('M : MAÎTRISE (risque résiduel)', NOTES_MAITRISE)] },
      ],
      columnGap: 24,
    },
  ];
}

const LARGEURS = [24, 58, 85, 110, '*', 95, 30, 34, 34, 36, 190, 34, 30, 34, 34, 36] as const;

export function chapitresDte(a: Affaire): Content[] {
  const num = numerotation(a);
  const numeros = new Map(photosNumerotees(a).map((p) => [p.photo.id, p.repere]));
  const res: Content[] = [];
  for (const se of sousEnsemblesOrdonnes(a)) {
    const taches = tachesDe(a, se.id);
    res.push({ text: `ANALYSE DE RISQUES – ${se.nom.toUpperCase()}`, style: 'titre', pageBreak: 'before' });
    if (se.autresRisques) res.push({ text: 'Tout ce qui ne relève pas de la production : réglages, maintenance, nettoyage, interventions…', italics: true, margin: [0, -6, 0, 8] });
    if (!taches.length) {
      res.push({ text: 'Aucune tâche dans ce sous-ensemble.', italics: true });
      continue;
    }
    const groupe = (t: string, n: number, fond: string): TableCell => ({ text: t, colSpan: n, bold: true, alignment: 'center', color: '#ffffff', fillColor: fond, fontSize: 8.5 });
    const vide = (n: number) => Array.from({ length: n }, () => ({}) as TableCell);
    const body: TableCell[][] = [
      [
        groupe('COMPOSANTES DU RISQUE', 6, GRIS_FONCE),
        ...vide(5),
        groupe('RISQUE INITIAL', 4, ROUGE),
        ...vide(3),
        groupe('MESURES DE PRÉVENTION', 1, GRIS_FONCE),
        groupe('RISQUE RÉSIDUEL', 5, '#4f7a28'),
        ...vide(4),
      ],
      ['N°', 'MODE', 'OPÉRATION', 'TÂCHE', 'SITUATION DANGEREUSE', 'DOMMAGE POSSIBLE', 'E', 'F', 'G', 'SCORE', 'Sur quelle composante agir ?', 'M', 'E', 'F', 'G', 'SCORE'].map((t, k) => ({ ...(entete(t) as object), alignment: k >= 6 && k !== 10 ? 'center' : undefined }) as TableCell),
    ];
    for (const t of taches) {
      const n = num.get(t.id)!;
      const c = t.analyse.dte;
      const evts = t.analyse.evenements.map((id) => a.referentiel.evenements.find((e) => e.id === id)?.libelle).filter(Boolean) as string[];
      body.push([
        { text: `${n.operation}.${n.tache}`, alignment: 'center', bold: true },
        { text: ou(t.mode, '?') },
        { text: ou(t.operation, '?') },
        { text: ou(t.libelle, '?'), bold: true },
        { text: ou(t.analyse.situation, '—') },
        evts.length ? { text: evts.join(', ') } : { text: '—' },
        note(c?.e),
        note(c?.f),
        note(c?.g),
        cellScore(initialDte(c)),
        { text: ou(t.analyse.mesures, '—') },
        note(c?.m),
        note(c?.er),
        note(c?.fr),
        note(c?.gr),
        cellScore(residuelDte(c)),
      ]);
      const photos = t.analyse.photos ?? [];
      if (photos.length)
        body.push([
          {
            colSpan: 16,
            stack: paquets(photos, 10).map((rang) => ({
              columns: rang.map((ph, k) => ({
                width: 'auto',
                stack: [
                  { image: ph.image, fit: [90, 68] },
                  { text: numeros.get(ph.id) ?? '?', fontSize: 7, bold: true, color: GRIS_FONCE, margin: [0, 2, 0, 0] },
                ],
                margin: [0, 0, k === rang.length - 1 ? 0 : 8, 2],
              })),
            })),
          } as TableCell,
          ...vide(15),
        ]);
    }
    res.push({ table: { headerRows: 2, dontBreakRows: true, widths: [...LARGEURS], body }, layout: grille, fontSize: 8 } as Content);
    if (taches.some((t) => t.analyse.photos?.length))
      res.push({ text: 'Photos en grand format dans l’annexe Photos.', italics: true, fontSize: 7.5, color: GRIS_FONCE, margin: [0, 4, 0, 0] });
  }
  return res;
}
