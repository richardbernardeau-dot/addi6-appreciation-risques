import { describe, expect, it } from 'vitest';
import { libelleComplet, migrerAffaire, separer } from '../src/model/libelles';
import { nouvelleAffaire } from '../src/model/affaire';
import { referentielParDefaut } from '../src/model/referentiel';
import { calculer } from '../src/model/cotation';

describe('désignation et explication', () => {
  it('sépare au premier « : »', () => {
    expect(separer('LESION LEGERE : réversible sans séquelle ni arrêt prolongé : ecchymose')).toEqual({
      designation: 'LESION LEGERE',
      explication: 'réversible sans séquelle ni arrêt prolongé : ecchymose',
    });
    expect(separer('LESION MAJEURE MORTELLE')).toEqual({ designation: 'LESION MAJEURE MORTELLE', explication: '' });
  });

  it('le référentiel par défaut est séparé et se recompose à l’identique', () => {
    const g2 = referentielParDefaut().gravites.find((g) => g.id === 'g2')!;
    expect(g2.libelle).toBe('LESION LEGERE');
    expect(libelleComplet(g2)).toMatch(/^LESION LEGERE : réversible sans séquelle/);
  });

  it('une affaire v0.2.0 (libellés complets) garde ses cotations', () => {
    const a = nouvelleAffaire('test');
    // simule un fichier enregistré avant la séparation
    const ancien = JSON.parse(JSON.stringify(a));
    ancien.formatVersion = 1;
    for (const g of ancien.referentiel.gravites) {
      g.libelle = libelleComplet(g);
      delete g.explication;
    }
    const c = { gravite: 'g4', frequence: 'f7', evitement: ['u1', 'v2', 'e2', 'r2', 'c1'], exposition: 'x4' };
    const avant = calculer(ancien.referentiel, c, null);
    const migree = migrerAffaire(ancien);
    expect(migree.referentiel.gravites.find((g) => g.id === 'g4')!.libelle).toBe('LESION GRAVE');
    expect(calculer(migree.referentiel, c, null)).toEqual(avant);
  });
});
