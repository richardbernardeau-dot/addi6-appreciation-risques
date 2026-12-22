import { describe, expect, it } from 'vitest';
import { dupliquerAffaire, nouvelleAffaire, nouvelleTache } from '../src/model/affaire';

describe('dupliquer pour une autre machine', () => {
  it('reprend tout, repart à l’indice A et ne touche pas l’original', () => {
    const a = nouvelleAffaire('Testeur');
    a.identification.client = 'CLIENT FICTIF';
    a.identification.machine = 'APPAREIL 5';
    a.identification.numeroMachine = '123';
    a.identification.indice = 'C';
    a.versions.push({ id: 'v2', indice: 'B', date: '2026-01-01', auteur: 'x', motif: 'm' });
    const t = nouvelleTache(a, 'autres-risques', 'Op', 'Tâche');
    t.analyse.mesures = 'Protecteur';
    a.taches.push(t);
    const avant = JSON.stringify(a);
    const c = dupliquerAffaire(a, { machine: 'APPAREIL 4' }, '');
    expect(JSON.stringify(a)).toBe(avant);
    expect(c.id).not.toBe(a.id);
    expect([c.identification.machine, c.identification.dossierMachine, c.identification.numeroMachine, c.identification.indice, c.identification.client]).toEqual([
      'APPAREIL 4', 'APPAREIL 4', '', 'A', 'CLIENT FICTIF',
    ]);
    expect(c.versions).toHaveLength(1);
    expect(c.versions[0].motif).toContain('APPAREIL 5 n° 123 (indice C)');
    expect(c.taches[0]).toEqual(a.taches[0]);
    c.taches[0].analyse.mesures = 'autre';
    expect(a.taches[0].analyse.mesures).toBe('Protecteur');
  });
});
