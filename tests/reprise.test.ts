import { describe, expect, it } from 'vitest';
import { nouvelleAffaire } from '../src/model/affaire';
import { arbre, insererLignes, sansDoublons } from '../src/model/reprise';
import type { EntreeRetex } from '../src/model/retex';

const e = (id: string, sousEnsemble: string, operation: string, tache: string, date = '2026-12-22'): EntreeRetex => ({
  id, machine: 'Bobineuse', sousEnsemble, operation, tache, situation: 'S ' + tache, evenements: ['Écrasement'], dispositifs: 'D',
  solutionDispositifs: '', mesures: 'M', solutionMesures: '', auteur: 'a', date,
});

describe('reprise depuis la base', () => {
  it('crée les sous-ensembles manquants, AUTRES RISQUES en dernier, sans doublon', () => {
    const a = nouvelleAffaire('x');
    const lignes = [e('1', 'Dérouleur', 'Production', 'Changer la bobine'), e('2', 'Dérouleur', 'Production', 'Couper la bande'), e('3', 'AUTRES RISQUES', 'Maintenance', 'Graisser')];
    const r = insererLignes(a, lignes);
    expect(r.ajoutees).toHaveLength(3);
    expect(a.sousEnsembles.map((s) => s.nom)).toEqual(['DÉROULEUR', 'AUTRES RISQUES']);
    expect(a.sousEnsembles.filter((s) => s.autresRisques)).toHaveLength(1);
    expect(a.taches[0].analyse.situation).toBe('S Changer la bobine');
    expect(a.referentiel.evenements.filter((x) => x.libelle === 'Écrasement')).toHaveLength(1);
    expect(insererLignes(a, lignes)).toMatchObject({ ajoutees: [], ignorees: 3 });
  });

  it('garde la ligne la plus récente et groupe par sous-ensemble et opération', () => {
    const l = sansDoublons([e('1', 'A', 'Op', 'T', '2026-01-01'), e('2', 'a', 'op', 't', '2026-06-01'), e('3', 'A', 'Op', 'U')]);
    expect(l.map((x) => x.id).sort()).toEqual(['2', '3']);
    expect(arbre(l)).toHaveLength(1);
  });
});
