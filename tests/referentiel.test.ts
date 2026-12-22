import { describe, expect, it } from 'vitest';
import { completerEvenements, trierEvenements, usagesEvenement, usagesOption } from '../src/model/bibliotheque';
import { calculer } from '../src/model/cotation';
import { referentielParDefaut } from '../src/model/referentiel';
import { affaireDepuisBlocsRev3, type BlocRev3 } from '../src/model/rev3';
import blocs from './fixtures/rev3-kosme-blocs.json';

const affaire = () => affaireDepuisBlocsRev3(blocs as unknown as BlocRev3[]);

describe('référentiel et bibliothèque', () => {
  it('compte les cotations qui utilisent une option (suppression interdite)', () => {
    const a = affaire();
    const g5 = a.referentiel.gravites.find((g) => g.libelle.startsWith('LESION TRES GRAVE LIMITEE'))!;
    expect(usagesOption(a, g5.id)).toBeGreaterThan(0);
    expect(usagesOption(a, 'inexistante')).toBe(0);
  });

  it('compte les blocs qui citent un événement redouté', () => {
    const a = affaire();
    const optique = a.referentiel.evenements.find((e) => e.libelle === 'Rayonnement optique')!;
    expect(usagesEvenement(a, optique.id)).toBe(10);
  });

  it("ajoute à l'affaire les événements de la bibliothèque qui lui manquent, sans doublon", () => {
    const ref = referentielParDefaut();
    ref.evenements = ref.evenements.slice(0, 3);
    const biblio = referentielParDefaut();
    biblio.evenements.push({ id: 'x', libelle: 'Projection de fluide' });
    expect(completerEvenements(ref, biblio)).toBe(15);
    expect(completerEvenements(ref, biblio)).toBe(0);
    trierEvenements(ref);
    expect(ref.evenements.map((e) => e.libelle)).toContain('Projection de fluide');
    expect(ref.evenements[0].libelle).toBe('Bruit');
  });

  it("une valeur modifiée dans le référentiel de l'affaire recalcule le HRN", () => {
    const a = affaire();
    const t = a.taches.find((x) => x.libelle === 'Piloter le laser depuis le pupitre')!;
    expect(calculer(a.referentiel, t.analyse.initiale).hrn).toBe(75);
    a.referentiel.gravites.find((g) => g.id === t.analyse.initiale.gravite)!.valeur = 8;
    expect(calculer(a.referentiel, t.analyse.initiale).hrn).toBe(120);
  });
});
