import { describe, expect, it } from 'vitest';
import { importerRev3 } from '../src/import/rev3Excel';

describe('import d’un ancien classeur HRN (grille différente, données fictives)', () => {
  it('reprend tâches et textes, recopie la cotation d’origine en commentaire', { timeout: 30000 }, async () => {
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    const d = wb.addWorksheet('DESCRIPTIF');
    d.getCell('B2').value = 'Date :  ';
    d.getCell('C2').value = new Date(Date.UTC(2024, 3, 17));
    d.getCell('AC2').value = 'Affaire :  ';
    d.getCell('AD2').value = 'AFF-0001';
    d.getCell('D6').value = 'ENSEMBLE :  ';
    d.getCell('U6').value = 'LIGNE EXEMPLE';
    const ws = wb.addWorksheet('PRESSE');
    const v = (ref: string, x: string | number) => (ws.getCell(ref).value = x);
    v('K17', 'HRN'); v('L17', 'Risk Level'); v('M17', 'PL(r)'); v('N17', 'SIL'); v('O17', 'P1,P2 : PROBABILITE'); v('V17', 'Situation Dangereuse');
    v('B18', 'Charger'); v('G18', 'Poser la pièce'); v('W18', 'Main dans l’outil'); v('AC18', 'Écrasement'); v('AI18', 'Protecteur fixe');
    v('K18', 6); v('L18', 'Low '); v('M18', 'PL(c)'); v('N18', 'SIL 1'); v('O18', 'P1'); v('P18', 'Fréquence très faible'); v('S18', 'S2F1P1'); v('T18', 2);
    v('O19', 'F1'); v('P19', 'EXPOSITION FAIBLE'); v('T19', 1);
    v('O20', 'S2'); v('P20', 'Légère'); v('T20', 2);
    v('O22', 'Possibilité d’évitement'); v('O23', 1.5); v('P23', 'Oui dans certain cas');
    const r = await importerRev3((await wb.xlsx.writeBuffer()) as ArrayBuffer, 'ancien.xlsx', 'Testeur');
    const t = r.affaire.taches[0];
    expect([r.nbBlocs, t.operation, t.libelle, t.analyse.situation, t.analyse.dispositifs]).toEqual([1, 'Charger', 'Poser la pièce', 'Main dans l’outil', 'Protecteur fixe']);
    expect(t.commentaire).toBe(
      "Cotation d'origine (ancienne grille, à refaire) : HRN 6 · Low · PL(c) · SIL 1 · S2F1P1 ; P1 Fréquence très faible (2) ; F1 EXPOSITION FAIBLE (1) ; S2 Légère (2) ; Évitement Oui dans certain cas (1,5)",
    );
    expect([r.affaire.identification.machine, r.affaire.identification.numeroAffaire, r.affaire.identification.date]).toEqual(['LIGNE EXEMPLE', 'AFF-0001', '2024-04-17']);
    expect(r.remarques.join(' ')).toContain('ancienne grille');
  });
});
