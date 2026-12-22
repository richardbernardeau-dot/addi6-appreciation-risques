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

describe('variantes d’une même tâche', () => {
  it('garde toutes les variantes, la plus récente d’abord ; principales() n’en garde qu’une par tâche', async () => {
    const { principales } = await import('../src/model/reprise');
    const v1 = { ...e('1', 'Presse', 'Production', 'Charger', '2026-01-01'), mesures: 'Protecteur fixe' };
    const v2 = { ...e('2', 'Presse', 'Production', 'Charger', '2026-06-01'), mesures: 'Barrage immatériel' };
    const autre = e('3', 'Presse', 'Production', 'Décharger');
    const l = sansDoublons([v1, autre, v2, { ...v1, id: '4' }]);
    expect(l.map((x) => x.id)).toEqual(['2', '1', '3']);
    expect([...principales(l)].map((x) => x.id)).toEqual(['2', '3']);
  });
});

describe('retex entre méthodes', () => {
  it('une ligne ISO insérée dans une affaire DTE-127 ne garde que sous-ensemble, opération et tâche', async () => {
    const { nouvelleAffaire, nouvelId } = await import('../src/model/affaire');
    const { enMethodeDte } = await import('../src/model/dte');
    const { insererLignes } = await import('../src/model/reprise');
    const a = enMethodeDte(nouvelleAffaire(), nouvelId);
    const e = {
      id: 'x', machine: 'Presse', sousEnsemble: 'OUTIL', operation: 'Réglage', tache: 'Changer l’outil', situation: 'Main dans l’outil',
      evenements: ['Écrasement'], dispositifs: 'Protecteur', solutionDispositifs: '', mesures: 'Consignation', solutionMesures: '', auteur: 'A', date: '2026-12-22',
    };
    const r = insererLignes(a, [e]);
    expect(r.autreMethode).toBe(1);
    const t = a.taches.find((x) => x.id === r.ajoutees[0])!;
    expect([t.operation, t.libelle, t.analyse.situation, t.analyse.mesures, t.analyse.evenements.length]).toEqual(['Réglage', 'Changer l’outil', '', '', 0]);
    expect(a.sousEnsembles.some((s) => s.nom === 'OUTIL')).toBe(true);
    const r2 = insererLignes(a, [{ ...e, id: 'y', tache: 'Autre', methode: 'dte127' as const, mode: 'REGLAGE' }]);
    const t2 = a.taches.find((x) => x.id === r2.ajoutees[0])!;
    expect([r2.autreMethode, t2.mode, t2.analyse.situation]).toEqual([0, 'REGLAGE', 'Main dans l’outil']);
  });
});
