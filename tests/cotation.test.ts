import { describe, expect, it } from 'vitest';
import { calculer, pDepuisScores } from '../src/model/cotation';
import { referentielParDefaut } from '../src/model/referentiel';
import { cotationDepuisLibelles, affaireDepuisBlocsRev3, type BlocRev3 } from '../src/model/rev3';
import { numerotation } from '../src/model/affaire';
import blocs from './fixtures/rev3-kosme-blocs.json';

// Les 21 blocs de la rev3 KOSME (valeurs calculées par Excel) servent de référence :
// l'appli doit retrouver exactement le même HRN, niveau, P et PLr.

interface BlocAttendu extends BlocRev3 {
  row: number;
  hrn: string | null;
  niveau: string | null;
  pl: string | null;
  sil: string | null;
  P: string | null;
  hrnRes: string | null;
  niveauRes: string | null;
}

const ref = referentielParDefaut();
const tous = blocs as unknown as BlocAttendu[];

describe('cotation initiale identique à la rev3', () => {
  it.each(tous.map((b) => [`${b.sheet} ligne ${b.row} – ${b.tache}`, b] as const))('%s', (_nom, b) => {
    const c = cotationDepuisLibelles(ref, b);
    expect(c.gravite, 'gravité reconnue').not.toBeNull();
    expect(c.frequence, 'fréquence reconnue').not.toBeNull();
    expect(c.exposition, 'exposition reconnue').not.toBeNull();
    expect(c.evitement.every((e) => e !== null), 'facteurs reconnus').toBe(true);

    const r = calculer(ref, c);
    expect(r.hrn).toBeCloseTo(Number(b.hrn), 6);
    expect(r.niveau?.libelle).toBe(b.niveau?.trim());
    expect(r.p).toBe(b.P);
    expect(r.pl).toBe(b.pl);
    expect(r.sil).toBe(b.sil);
  });
});

describe('cotation après mesures identique à la rev3', () => {
  const avecResiduel = tous.filter((b) => b.hrnRes !== null);
  it('au moins un bloc coté après mesures', () => expect(avecResiduel.length).toBeGreaterThan(0));
  it.each(avecResiduel.map((b) => [`${b.sheet} ligne ${b.row}`, b] as const))('%s', (_nom, b) => {
    const c = cotationDepuisLibelles(ref, {
      gravite: b.res[0],
      frequence: b.res[1],
      evitement: b.res.slice(2, 7),
      exposition: b.res[7],
    });
    const r = calculer(ref, c);
    expect(r.hrn).toBeCloseTo(Number(b.hrnRes), 6);
    expect(r.niveau?.libelle).toBe(b.niveauRes?.trim());
  });
});

describe('règles de calcul', () => {
  it('P2 dès un score C ou trois scores B', () => {
    expect(pDepuisScores(['A', 'A', 'C', 'A', 'A'])).toBe('P2');
    expect(pDepuisScores(['B', 'B', 'B', 'A', 'A'])).toBe('P2');
    expect(pDepuisScores(['B', 'B', 'A', 'A', 'A'])).toBe('P1');
    expect(pDepuisScores(['A', 'A', 'A', 'A', 'A'])).toBe('P1');
  });

  it('le forçage de P change le PLr (case U28)', () => {
    const c = cotationDepuisLibelles(ref, tous[7]); // LASER, S2 F1, P calculé P1 → PL(c)
    expect(calculer(ref, c).pl).toBe('PL(c)');
    expect(calculer(ref, c, 'P2').pl).toBe('PL(d)');
  });

  it('FREQUENCE ELEVEE est bien prise en compte (erreur de la rev3 corrigée)', () => {
    const c = cotationDepuisLibelles(ref, { ...tous[7], frequence: 'FREQUENCE ELEVEE : > 25 accès par heure.' });
    const r = calculer(ref, c);
    expect(r.hrn).toBe(5 * 15 * 5 * 1.5);
    expect(r.f).toBe('F2');
  });

  it('gravité S0 : pas de PLr personnes', () => {
    const c = cotationDepuisLibelles(ref, { ...tous[7], gravite: ref.gravites[0].libelle });
    expect(calculer(ref, c).pl).toBe('-');
  });

  it('cotation incomplète : pas de HRN', () => {
    const c = cotationDepuisLibelles(ref, { ...tous[7], exposition: null });
    const r = calculer(ref, c);
    expect(r.complete).toBe(false);
    expect(r.hrn).toBeNull();
  });

  it('seuils de niveau aux bornes', () => {
    const lib = (h: number) => ref.niveaux.find((n) => h <= n.max)!.libelle;
    expect(lib(1)).toBe('Acceptable');
    expect(lib(50)).toBe('Significant');
    expect(lib(50.5)).toBe('High');
    expect(lib(1001)).toBe('Extreme');
  });
});

describe('reprise de la rev3 en affaire', () => {
  it('un sous-ensemble par onglet, AUTRES RISQUES en dernier, numérotation par sous-ensemble', () => {
    const a = affaireDepuisBlocsRev3(tous);
    expect(a.sousEnsembles.map((s) => s.nom)).toEqual(['ETIQUETEUSE', 'LASER', 'AUTRES RISQUES']);
    expect(a.taches).toHaveLength(21);
    const num = numerotation(a);
    const laser = a.taches.filter((t) => t.sousEnsembleId === a.sousEnsembles[1].id);
    expect(laser.map((t) => num.get(t.id)!.tache)).toEqual([1, 2, 3]);
    const autres = a.taches.filter((t) => t.sousEnsembleId === a.sousEnsembles[2].id);
    expect(autres.map((t) => num.get(t.id)!.operation)).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
  });
});
