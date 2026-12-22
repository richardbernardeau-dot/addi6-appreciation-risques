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

  it('un nouveau versement de la même tâche de la même affaire remplace l’entrée', () => {
    const b = baseVide();
    const x = (id: string, tache: string, affaire = 'aff1') => ({ ...e(id, tache, 'REGLAGE', 'Étiqueteuse', 't1'), affaire });
    expect(verser(b, [x('1', 'A')])).toEqual({ ajoutees: 1, remplacees: 0, identiques: 0 });
    expect(verser(b, [x('2', 'A modifiée')])).toEqual({ ajoutees: 0, remplacees: 1, identiques: 0 });
    expect(verser(b, [x('3', 'A modifiée')])).toEqual({ ajoutees: 0, remplacees: 0, identiques: 1 });
    expect(b.entrees).toHaveLength(1);
    expect(b.entrees[0]).toMatchObject({ id: '1', tache: 'A modifiée' });
  });

  it('copie dupliquée : identique = pas de doublon, modifiée = variante, l’original n’est jamais remplacé', () => {
    const b = baseVide();
    const x = (id: string, mesures: string, affaire: string) => ({ ...e(id, 'Changer la bobine', 'REGLAGE', 'Étiqueteuse', 't1'), mesures, affaire });
    verser(b, [x('1', 'Protecteur fixe', 'appareil5')]);
    // La copie (appareil 4) garde l'identifiant de tâche de l'original.
    expect(verser(b, [x('2', 'Protecteur fixe', 'appareil4')], true)).toEqual({ ajoutees: 0, remplacees: 0, identiques: 1 });
    expect(verser(b, [x('3', 'Protecteur mobile verrouillé', 'appareil4')], true)).toEqual({ ajoutees: 1, remplacees: 0, identiques: 0 });
    expect(b.entrees.map((y) => y.mesures)).toEqual(['Protecteur fixe', 'Protecteur mobile verrouillé']);
    // Correction de la copie : sa propre ligne est mise à jour.
    expect(verser(b, [x('4', 'Protecteur mobile verrouillé + consignation', 'appareil4')], true)).toEqual({ ajoutees: 0, remplacees: 1, identiques: 0 });
    // Correction de l'original : sa ligne à lui.
    expect(verser(b, [x('5', 'Protecteur fixe soudé', 'appareil5')])).toEqual({ ajoutees: 0, remplacees: 1, identiques: 0 });
    expect(b.entrees.map((y) => y.mesures)).toEqual(['Protecteur fixe soudé', 'Protecteur mobile verrouillé + consignation']);
  });

  it('ligne versée avant la v1.2.1 (sans affaire) : mise à jour par son affaire, jamais par une copie', () => {
    const b = baseVide();
    b.entrees.push({ ...e('1', 'Changer la bobine', 'REGLAGE', 'Étiqueteuse', 't1'), mesures: 'Ancienne' });
    const x = (id: string, mesures: string, affaire: string) => ({ ...e(id, 'Changer la bobine', 'REGLAGE', 'Étiqueteuse', 't1'), mesures, affaire });
    expect(verser(b, [x('2', 'Copie modifiée', 'copie')], true)).toEqual({ ajoutees: 1, remplacees: 0, identiques: 0 });
    expect(verser(b, [x('3', 'Corrigée', 'original')])).toEqual({ ajoutees: 0, remplacees: 1, identiques: 0 });
    expect(b.entrees.map((y) => [y.mesures, y.affaire])).toEqual([['Corrigée', 'original'], ['Copie modifiée', 'copie']]);
  });

  it('repère le nom du client ou du site dans les textes, sans accent ni casse', () => {
    const x = { ...e('1', 'Changer la bobine'), situation: 'Opérateur Société Exemplé près du dérouleur' };
    expect(termesTrouves(x, ['Société Exemple', 'Exemple', 'PJ1234'])).toEqual(['Société Exemple', 'Exemple']);
    expect(termesTrouves(e('2', 'Exemplaire unique'), ['Exemple'])).toEqual([]);
  });
});

describe('recherche dans la base', () => {
  it('début des mots, n’importe quel ordre, accents, chiffres et signes, titre en premier', async () => {
    const { rechercherBase } = await import('../src/model/retex');
    const l = (id: string, sousEnsemble: string, tache: string, mesures = ''): EntreeRetex => ({
      id, machine: 'Ligne', sousEnsemble, operation: 'Production', tache, situation: '', evenements: [], dispositifs: '', solutionDispositifs: '', mesures, solutionMesures: '', auteur: 'a', date: '2026-12-22',
    });
    const b = [l('1', 'CONVOYEUR', 'Débourrage', 'Nettoyage sous le LASER'), l('2', 'LASER', 'Nettoyage de la lentille'), l('3', 'BOBINEUSE N°6', 'Changer la bobine', 'Capot + verrouillage')];
    expect(rechercherBase(b, 'net las').map((x) => x.id)).toEqual(['2', '1']);
    expect(rechercherBase(b, 'n').map((x) => x.id)).toEqual(['2', '3', '1']);
    expect(rechercherBase(b, 'DEBOU').map((x) => x.id)).toEqual(['1']);
    expect(rechercherBase(b, '6').map((x) => x.id)).toEqual(['3']);
    expect(rechercherBase(b, 'n°6').map((x) => x.id)).toEqual(['3']);
    expect(rechercherBase(b, '+').map((x) => x.id)).toEqual(['3']);
    expect(rechercherBase(b, 'ense')).toEqual([]);
    expect(rechercherBase(b, '  ')).toHaveLength(3);
  });
});
