import { describe, expect, it } from 'vitest';
import { initialDte, niveauDte, residuelDte, dteVide } from '../src/model/dte';
import { importerRev3 } from '../src/import/rev3Excel';

describe('cotation DTE-127', () => {
  it('score initial E × F × G seulement si les 3 notes sont saisies', () => {
    expect(initialDte({ ...dteVide(), e: 2, f: 2 }).score).toBeNull();
    expect(initialDte({ ...dteVide(), e: 5, f: 4, g: 4 }).score).toBe(80);
  });
  it('score résiduel (E × F × G) ÷ M', () => {
    expect(residuelDte({ ...dteVide(), m: 3, er: 5, fr: 4, gr: 4 }).score).toBeCloseTo(26.67, 2);
    expect(residuelDte({ ...dteVide(), er: 5, fr: 4, gr: 4 }).score).toBeNull();
  });
  it('seuils sans trou : 8, 15, 45, 64', () => {
    const n = (s: number) => niveauDte(s)!.libelle;
    expect([n(1), n(8), n(8.5), n(15), n(16), n(45), n(48), n(64), n(80)]).toEqual([
      'ACCEPTABLE',
      'ACCEPTABLE',
      'TRES FAIBLE',
      'TRES FAIBLE',
      'IMPORTANT',
      'IMPORTANT',
      'SEVERE',
      'SEVERE',
      'INACCEPTABLE',
    ]);
  });
});

describe('import d’un classeur DTE-127 (données fictives)', () => {
  it('reprend sous-ensemble, lignes, notes et dommages', { timeout: 30000 }, async () => {
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('PRESSE');
    ws.mergeCells('B2:E2');
    ws.getCell('B2').value = 'NOM du SOUS-ENSEMBLE';
    ws.mergeCells('F2:K2');
    ws.getCell('F2').value = 'PRESSE A';
    ws.getCell('E3').value = 'NOM EQUIPEMENT';
    ws.getCell('F3').value = 'LIGNE TEST';
    ws.mergeCells('L5:L6');
    ws.getCell('L5').value = 'Sur quelle composante agir ?';
    const ent = ['N°', 'MODE', 'OPERATION', 'TACHES', 'SITUATION DANGEREUSE', 'Evénement  REDOUTE\ndommage possible', 'EXPOSITION', 'FREQUENCE', 'GRAVITE', 'SCORE'];
    ent.forEach((t, k) => (ws.getCell(6, 2 + k).value = t));
    ['MAÎTRISE', 'EXPOSITION', 'FREQUENCE', 'GRAVITE', 'SCORE'].forEach((t, k) => (ws.getCell(6, 13 + k).value = t));
    ws.getRow(7).values = [null, 1, 'NORMAL', 'PRODUCTION', 'Charger', 'Main dans l’outil', 'Pincement', 4, 4, 3, { formula: 'H7*I7*J7', result: 48 }, 'Protecteur', 3, 4, 4, 2, { formula: '(N7*O7*P7)/M7', result: 10.67 }];
    ws.getRow(8).values = [null, 2, 'MAINTENANCE', 'NETTOYAGE', 'Souffler', 'Projection', 'Bruit inconnu', 6, 2, 1];
    ws.getRow(9).values = [null, 3];
    const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    const r = await importerRev3(buf, 'essai.xlsx', 'Testeur');
    const a = r.affaire;
    expect(a.methode).toBe('dte127');
    expect(r.nbBlocs).toBe(2);
    expect(a.identification.machine).toBe('LIGNE TEST');
    expect(a.sousEnsembles.map((s) => s.nom)).toContain('PRESSE A');
    const [t1, t2] = a.taches;
    expect(t1.mode).toBe('NORMAL');
    expect(t1.analyse.mesures).toBe('Protecteur');
    expect(initialDte(t1.analyse.dte).score).toBe(48);
    expect(residuelDte(t1.analyse.dte).score).toBeCloseTo(10.67, 2);
    expect(a.referentiel.evenements.find((e) => e.id === t1.analyse.evenements[0])?.libelle).toBe('Pincement');
    expect(t2.analyse.dte?.e).toBeNull(); // 6 : hors liste
    expect(a.referentiel.evenements.some((e) => e.libelle === 'Bruit inconnu')).toBe(true);
    expect(r.remarques.join(' ')).toContain('hors des listes');
  });
});

describe('référence des documents sans PL', () => {
  const avec = async (profil: object | null) => {
    const stock: Record<string, string> = profil ? { 'addi6ar.profil': JSON.stringify(profil) } : {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => stock[k] ?? null, setItem: () => {} };
    const { nouvelleAffaire, nouvelId } = await import('../src/model/affaire');
    const { enMethodeDte } = await import('../src/model/dte');
    const ref = enMethodeDte(nouvelleAffaire(), nouvelId).identification.refDocument;
    delete (globalThis as { localStorage?: unknown }).localStorage;
    return ref;
  };
  it('poste neuf : référence neutre', async () => expect(await avec(null)).toBe('Analyse de risque guide DTE-127'));
  it('profil aux références DS6.1 : modèle DS6.1-03A', async () =>
    expect(await avec({ societe: 'X', refDocument: 'DS6.1-04C - Risk Assessment ISO 12100' })).toBe('DS6.1-03A - ANALYSE de RISQUE guide DTE-127'));
  it('profil avec une autre référence : neutre', async () => expect(await avec({ societe: 'Y', refDocument: 'Ma ref' })).toBe('Analyse de risque guide DTE-127'));
  it('profil réglé : sa valeur', async () => expect(await avec({ refDocument: 'A', refDocumentDte: 'Ma ref DTE' })).toBe('Ma ref DTE'));
});

describe('import : filtres non gérés par ExcelJS', () => {
  it('ignore un filtre par couleur (colorFilter) dans un tableau', { timeout: 30000 }, async () => {
    const { default: ExcelJS } = await import('exceljs');
    const { unzipSync, zipSync, strFromU8, strToU8 } = await import('fflate');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('PRESSE');
    ['N°', 'MODE', 'OPERATION', 'TACHES', 'SITUATION DANGEREUSE', 'Dommage', 'EXPOSITION', 'FREQUENCE', 'GRAVITE', 'SCORE'].forEach((t, k) => (ws.getCell(6, 2 + k).value = t));
    ws.getRow(7).values = [null, 1, 'NORMAL', 'PRODUCTION', 'Charger', 'Main', 'Pincement', 2, 2, 2];
    ws.addTable({ name: 'T_DATA', ref: 'B10', headerRow: true, columns: [{ name: 'SOUS-ENSEMBLE', filterButton: true }, { name: 'OPERATION' }], rows: [['PRESSE', 'PRODUCTION']] });
    const f = unzipSync(new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer));
    const nom = Object.keys(f).find((n) => /^xl\/tables\/.*\.xml$/.test(n))!;
    const xml = strFromU8(f[nom]).replace(/<autoFilter ref="([^"]+)"\s*(\/>|>[\s\S]*?<\/autoFilter>)/, '<autoFilter ref="$1"><filterColumn colId="0"><colorFilter dxfId="0" cellColor="0"/></filterColumn></autoFilter>');
    expect(xml).toContain('colorFilter');
    f[nom] = strToU8(xml);
    const z = zipSync(f);
    const r = await importerRev3(z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength) as ArrayBuffer, 'filtre.xlsx', 't');
    expect(r.nbBlocs).toBe(1);
  });
});
