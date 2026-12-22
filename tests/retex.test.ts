import { describe, expect, it } from 'vitest';
import { baseVide, propositions, termesTrouves, verser, type EntreeRetex } from '../src/model/retex';

const e = (id: string, tache: string, operation = 'REGLAGE', machine = 'Étiqueteuse', origine?: string): EntreeRetex => ({
  id, machine, sousEnsemble: 'X', operation, tache, situation: '', evenements: [], dispositifs: '', solutionDispositifs: '',
  mesures: '', solutionMesures: '', auteur: 'a', date: '2026-12-22', origine,
});

describe('retour d’expérience', () => {
  it('propose les tâches proches, la plus proche en premier', () => {
    const b = baseVide();
    b.entrees.push(e('1', 'Changer les croix'), e('2', 'Nettoyer le convoyeur', 'NETTOYAGE'), e('3', 'Changer les tulipes'));
    const p = propositions(b, { machine: 'Étiqueteuse KOSME', operation: 'Réglage', tache: 'Changer les croix de format' });
    expect(p[0].entree.id).toBe('1');
    expect(p.map((x) => x.entree.id)).not.toContain('2');
  });

  it('un nouveau versement de la même tâche remplace l’entrée', () => {
    const b = baseVide();
    expect(verser(b, [e('1', 'A', 'R', 'M', 't1')])).toEqual({ ajoutees: 1, remplacees: 0 });
    expect(verser(b, [e('2', 'A modifiée', 'R', 'M', 't1')])).toEqual({ ajoutees: 0, remplacees: 1 });
    expect(b.entrees).toHaveLength(1);
    expect(b.entrees[0]).toMatchObject({ id: '1', tache: 'A modifiée' });
  });

  it('repère le nom du client ou du site dans les textes, sans accent ni casse', () => {
    const x = { ...e('1', 'Changer la bobine'), situation: 'Opérateur Société Exemplé près du dérouleur' };
    expect(termesTrouves(x, ['Société Exemple', 'Exemple', 'PJ1234'])).toEqual(['Société Exemple', 'Exemple']);
    expect(termesTrouves(e('2', 'Exemplaire unique'), ['Exemple'])).toEqual([]);
  });
});
