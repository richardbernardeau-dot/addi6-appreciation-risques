import { useState } from 'react';
import { nouvelId } from '../model/affaire';
import { memeMethode, propositions, type BaseRetex, type EntreeRetex } from '../model/retex';
import type { Analyse, Tache } from '../model/types';
import { useAffaireOuverte } from '../state';

/**
 * Blocs de la base retex proches de la tâche (machine, opération, tâche).
 * « Reprendre » remplit les champs encore vides et ajoute les événements ; la cotation n'est jamais reprise.
 */
export function SuggestionsRetex({ base, tache, maj }: { base: BaseRetex | null; tache: Tache; maj: (fn: (an: Analyse) => void) => void }) {
  const { affaire, modifier, afficherMessage } = useAffaireOuverte();
  const [ouvert, setOuvert] = useState(false);
  if (!base?.entrees.length) return null;
  // Lignes d'une autre méthode : seuls sous-ensemble, opération et tâche se partagent, rien à reprendre ici.
  const props = propositions(base, { machine: affaire.identification.machine, operation: tache.operation, tache: tache.libelle }, tache.id).filter(({ entree }) => memeMethode(entree, affaire));
  if (!props.length) return null;

  const reprendre = (e: EntreeRetex) => {
    // Événements : on retrouve ceux de la Matrice ER, on crée ceux qui manquent.
    const ids: string[] = [];
    modifier((a) => {
      for (const lib of e.evenements) {
        let ev = a.referentiel.evenements.find((x) => x.libelle.trim().toLowerCase() === lib.trim().toLowerCase());
        if (!ev) {
          ev = { id: nouvelId(), libelle: lib };
          a.referentiel.evenements.push(ev);
        }
        ids.push(ev.id);
      }
    });
    const gardes: string[] = [];
    maj((an) => {
      const champ = (cle: 'situation' | 'dispositifs' | 'solutionDispositifs' | 'mesures' | 'solutionMesures', nom: string) => {
        if (!e[cle].trim()) return;
        if (!an[cle].trim()) an[cle] = e[cle];
        else if (an[cle].trim() !== e[cle].trim()) gardes.push(nom);
      };
      champ('situation', 'situation');
      champ('dispositifs', 'dispositifs');
      champ('solutionDispositifs', 'solution des dispositifs');
      champ('mesures', 'mesures');
      champ('solutionMesures', 'solution des mesures');
      for (const id of ids) if (!an.evenements.includes(id)) an.evenements.push(id);
    });
    afficherMessage(
      `Retour d'expérience repris (cotation à faire).${gardes.length ? ` Déjà rempli, non remplacé : ${gardes.join(', ')}.` : ''}`,
    );
  };

  return (
    <div className="retex-propositions">
      <button className="retex-titre" onClick={() => setOuvert(!ouvert)}>
        {ouvert ? '▾' : '▸'} Suggestions de ma base : {props.length} ligne(s) proche(s) de cette tâche
      </button>
      {ouvert &&
        props.map(({ entree: e, score }) => (
          <div key={e.id} className="retex-carte">
            <div className="relecture-tete">
              <span>
                <strong>{e.tache}</strong> · {e.operation} · {e.machine} <span className="petit">({Math.round(score * 100)} % · {e.auteur})</span>
              </span>
              <button onClick={() => reprendre(e)} title="Remplit les champs vides et ajoute les événements ; la cotation reste à faire">
                Reprendre dans cette tâche
              </button>
            </div>
            <div className="retex-details">
              {e.situation && (
                <div>
                  <span className="champ-label">Situation</span> {e.situation}
                </div>
              )}
              {e.evenements.length > 0 && (
                <div>
                  <span className="champ-label">Événements</span> {e.evenements.join(', ')}
                </div>
              )}
              {e.dispositifs && (
                <div>
                  <span className="champ-label">Dispositifs</span> {e.dispositifs}
                </div>
              )}
              {e.mesures && (
                <div>
                  <span className="champ-label">Mesures</span> {e.mesures}
                </div>
              )}
            </div>
          </div>
        ))}
    </div>
  );
}
