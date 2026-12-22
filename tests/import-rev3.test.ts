import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importerRev3 } from '../src/import/rev3Excel';
import { calculer } from '../src/model/cotation';
import blocs from './fixtures/rev3-kosme-blocs.json';

// Le classeur rev3 d'un client n'est pas dans le dépôt : ce test tourne seulement si
// REV3_XLSX donne son chemin (ex. REV3_XLSX=/chemin/rev3.xlsx npx vitest run).
const chemin = process.env.REV3_XLSX ?? '';

describe.skipIf(!chemin || !existsSync(chemin))('import d’un Excel rev3', () => {
  it('retrouve les blocs avec les mêmes HRN qu’Excel', async () => {
    const octets = readFileSync(chemin);
    const r = await importerRev3(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength), 'rev3.xlsx', 'test');
    expect(r.nbBlocs).toBe(blocs.length);
    r.affaire.taches.forEach((t, k) => {
      const res = calculer(r.affaire.referentiel, t.analyse.initiale, t.analyse.forceP);
      expect(res.hrn, `${t.libelle}`).toBeCloseTo(blocs[k].hrn as number, 6);
      expect(t.libelle).toBe(blocs[k].tache);
      const resid = calculer(r.affaire.referentiel, t.analyse.apres, null);
      if (typeof blocs[k].hrnRes === 'number') expect(resid.hrn).toBeCloseTo(blocs[k].hrnRes as number, 6);
    });
    expect(r.affaire.documentsManquants.length).toBeGreaterThan(0);
  });
});
