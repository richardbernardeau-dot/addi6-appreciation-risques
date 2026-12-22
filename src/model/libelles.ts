import type { Affaire, OptionCotation, Referentiel } from './types';

// Une valeur de cotation = 2 blocs : la désignation (bloc 1, celle qui porte la cotation)
// et son explication (bloc 2, texte libre propre à chaque affaire, sans effet sur le calcul).
// Dans les documents, les deux sont réunies : « DÉSIGNATION : explication ».

/** Sépare un libellé de la rev3 au premier « : » : « LESION LEGERE : réversible… ». */
export function separer(libelleComplet: string): { designation: string; explication: string } {
  const i = libelleComplet.indexOf(' : ');
  if (i < 0) return { designation: libelleComplet.trim(), explication: '' };
  return { designation: libelleComplet.slice(0, i).trim(), explication: libelleComplet.slice(i + 3).trim() };
}

export function libelleComplet(o: Pick<OptionCotation, 'libelle' | 'explication'>): string {
  return o.explication?.trim() ? `${o.libelle} : ${o.explication.trim()}` : o.libelle;
}

export function toutesOptions(ref: Referentiel): OptionCotation[] {
  return [...ref.gravites, ...ref.frequences, ...ref.facteurs.flatMap((f) => f.options), ...ref.expositions];
}

/** Référentiel d'avant la v0.2.1 : le libellé contenait les deux blocs. On le sépare. */
export function migrerReferentiel(ref: Referentiel): Referentiel {
  for (const o of toutesOptions(ref)) {
    if (o.explication === undefined) {
      const { designation, explication } = separer(o.libelle);
      o.libelle = designation;
      o.explication = explication;
    }
  }
  return ref;
}

/** Met à niveau une affaire lue depuis un fichier : les ids d'options, donc les cotations, ne changent pas. */
export function migrerAffaire(a: Affaire): Affaire {
  migrerReferentiel(a.referentiel);
  for (const d of a.documentsManquants) d.dateDemande ??= '';
  a.formatVersion = 2;
  return a;
}
