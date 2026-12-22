import { nouvelId } from '../model/affaire';
import type { Descriptif, Equipement } from '../model/types';
import { useAffaireOuverte } from '../state';
import { Aide, Champ, Section, Zone } from './champs';

export const LIMITES: { cle: keyof Omit<Descriptif, 'equipements'>; label: string; aide: string }[] = [
  { cle: 'methode', label: 'Méthode', aide: 'Démarche suivie, grille de cotation, personnes rencontrées.' },
  { cle: 'usagePrevu', label: 'Utilisation prévue (§5.3)', aide: 'Fonction de la machine, produits, cadences, modes de marche.' },
  { cle: 'mauvaisUsage', label: 'Mauvais usage raisonnablement prévisible (§5.3)', aide: 'Comportements prévisibles hors usage prévu.' },
  { cle: 'limitesEspace', label: "Limites dans l'espace", aide: 'Encombrement, zones de travail, accès, interfaces avec les autres machines.' },
  { cle: 'limitesTemps', label: 'Limites dans le temps', aide: 'Durée de vie, périodicités de maintenance et de remplacement.' },
  { cle: 'phasesVie', label: 'Phases de vie', aide: 'Transport, installation, production, réglage, nettoyage, maintenance, démantèlement.' },
  { cle: 'operateurs', label: 'Opérateurs concernés', aide: 'Conducteurs, régleurs, maintenance, nettoyage, sous-traitants ; formation et qualification.' },
];

export const COLONNES: { cle: keyof Omit<Equipement, 'id'>; label: string }[] = [
  { cle: 'nom', label: 'Désignation' },
  { cle: 'fabricant', label: 'Fabricant' },
  { cle: 'type', label: 'Type' },
  { cle: 'numeroSerie', label: 'N° de série' },
  { cle: 'dateFabrication', label: 'Date de fabrication' },
  { cle: 'certification', label: 'Certification' },
];

export function EcranDescriptif() {
  const { affaire, modifier } = useAffaireOuverte();
  const d = affaire.descriptif;

  return (
    <>
      <Section titre="Descriptif et limites de la machine">
        <div className="grille grille-2">
          {LIMITES.map((l) => (
            <Champ key={l.cle} label={l.label} large>
              <Zone
                valeur={d[l.cle]}
                placeholder={l.aide}
                onChange={(v) =>
                  modifier((a) => {
                    a.descriptif[l.cle] = v;
                  })
                }
              />
            </Champ>
          ))}
        </div>
      </Section>

      <Section
        titre="Machine et équipements"
        actions={
          <button
            onClick={() =>
              modifier((a) => {
                a.descriptif.equipements.push({ id: nouvelId(), nom: '', fabricant: '', type: '', numeroSerie: '', dateFabrication: '', certification: '' });
              })
            }
          >
            + Ajouter un équipement
          </button>
        }
      >
        <Aide>Informations de la machine et de chaque sous-ensemble (onglet DESCRIPTIF de la rev3).</Aide>
        <table className="tableau">
          <thead>
            <tr>
              {COLONNES.map((c) => (
                <th key={c.cle}>{c.label}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {d.equipements.map((e) => (
              <tr key={e.id}>
                {COLONNES.map((c) => (
                  <td key={c.cle}>
                    <input
                      value={e[c.cle]}
                      onChange={(ev) =>
                        modifier((a) => {
                          const x = a.descriptif.equipements.find((y) => y.id === e.id);
                          if (x) x[c.cle] = ev.target.value;
                        })
                      }
                    />
                  </td>
                ))}
                <td>
                  <button
                    className="discret"
                    title="Supprimer"
                    onClick={() =>
                      modifier((a) => {
                        a.descriptif.equipements = a.descriptif.equipements.filter((y) => y.id !== e.id);
                      })
                    }
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}
