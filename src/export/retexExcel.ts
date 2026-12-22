// Export Excel de la base de retour d'expérience : une ligne par tâche, filtres prêts.
import type { BaseRetex } from '../model/retex';
import { versBase64 } from './commun';
import { dateFr } from './donnees';

const COLONNES: { titre: string; largeur: number; valeur: (e: BaseRetex['entrees'][number]) => string }[] = [
  { titre: 'Type de machine', largeur: 24, valeur: (e) => e.machine },
  { titre: 'Sous-ensemble', largeur: 18, valeur: (e) => e.sousEnsemble },
  { titre: 'Opération', largeur: 22, valeur: (e) => e.operation },
  { titre: 'Tâche', largeur: 32, valeur: (e) => e.tache },
  { titre: 'Situation dangereuse', largeur: 34, valeur: (e) => e.situation },
  { titre: 'Événements redoutés', largeur: 28, valeur: (e) => e.evenements.join('\n') },
  { titre: 'Dispositifs de protection', largeur: 50, valeur: (e) => e.dispositifs },
  { titre: 'Solution (dispositifs)', largeur: 30, valeur: (e) => e.solutionDispositifs },
  { titre: 'Mesures complémentaires', largeur: 46, valeur: (e) => e.mesures },
  { titre: 'Solution (mesures)', largeur: 30, valeur: (e) => e.solutionMesures },
  { titre: 'Méthode', largeur: 14, valeur: (e) => (e.methode === 'dte127' ? `DTE-127${e.mode ? ` (${e.mode})` : ''}` : 'ISO 12100 + PLr') },
  { titre: 'Auteur', largeur: 16, valeur: (e) => e.auteur },
  { titre: 'Versé le', largeur: 11, valeur: (e) => dateFr(e.date) },
];

export async function genererExcelRetex(b: BaseRetex): Promise<string> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Retour d’expérience');
  COLONNES.forEach((c, i) => (ws.getColumn(i + 1).width = c.largeur));
  const entete = ws.addRow(COLONNES.map((c) => c.titre));
  entete.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF595959' } };
    c.alignment = { vertical: 'middle', wrapText: true };
  });
  for (const e of b.entrees) {
    const r = ws.addRow(COLONNES.map((c) => c.valeur(e) || null));
    r.eachCell((c) => (c.alignment = { vertical: 'top', wrapText: true }));
  }
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLONNES.length } };
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  ws.addRow([]);
  ws.addRow(['La cotation n’est pas reprise : elle est à refaire pour chaque machine.']).getCell(1).font = { italic: true };
  return versBase64(new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer));
}
