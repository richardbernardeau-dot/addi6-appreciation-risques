import { useMemo, useState } from 'react';
import { mots, type BaseRetex, type EntreeRetex } from '../model/retex';
import { dateFr } from '../export/donnees';

/**
 * Recherche dans la base de retour d'expérience (machine, opération, tâche, mot-clé)
 * et choix des lignes à insérer comme nouvelles tâches. La cotation n'est jamais reprise.
 */
export function DialogueRechercheBase({
  base,
  sousEnsemble,
  inserer,
  fermer,
}: {
  base: BaseRetex;
  sousEnsemble: string;
  inserer: (entrees: EntreeRetex[]) => void;
  fermer: () => void;
}) {
  const [recherche, setRecherche] = useState('');
  const [coches, setCoches] = useState<Set<string>>(new Set());

  const resultats = useMemo(() => {
    const m = mots(recherche);
    const liste = m.size
      ? base.entrees.filter((e) => {
          const me = mots([e.machine, e.sousEnsemble, e.operation, e.tache, e.situation, e.evenements.join(' '), e.dispositifs, e.mesures].join(' '));
          return [...m].every((x) => me.has(x) || [...me].some((y) => y.startsWith(x)));
        })
      : base.entrees;
    return [...liste].sort((a, b) => a.machine.localeCompare(b.machine) || a.operation.localeCompare(b.operation) || a.tache.localeCompare(b.tache));
  }, [base, recherche]);

  const basculer = (id: string) => {
    const n = new Set(coches);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setCoches(n);
  };

  return (
    <div className="voile">
      <div className="dialogue dialogue-large">
        <h2>Ajouter des lignes depuis ma base · {sousEnsemble}</h2>
        <p className="aide">
          Cherche par machine, opération, tâche ou mot-clé (ex. « bobine élingue »). Chaque ligne cochée devient une nouvelle tâche de ce
          sous-ensemble, avec sa situation, ses événements et ses mesures. La cotation reste à faire.
        </p>
        <input autoFocus className="recherche" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher…" />
        <div className="liste-recherche">
          {!base.entrees.length && <p className="aide">Ta base est vide : verse d'abord une affaire depuis « Retour d'expérience ».</p>}
          {base.entrees.length > 0 && !resultats.length && <p className="aide">Aucune ligne ne contient ces mots.</p>}
          <table className="tableau tableau-compact">
            <tbody>
              {resultats.map((e) => (
                <tr key={e.id} className={coches.has(e.id) ? 'ligne-choisie' : undefined} onClick={() => basculer(e.id)}>
                  <td style={{ width: 30 }}>
                    <input type="checkbox" checked={coches.has(e.id)} onChange={() => basculer(e.id)} onClick={(ev) => ev.stopPropagation()} />
                  </td>
                  <td>
                    <strong>{e.tache}</strong>
                    {e.methode === 'dte127' && <span className="methode-badge">DTE-127</span>}
                    <div className="petit">
                      {e.operation} · {e.machine} · {e.auteur}, {dateFr(e.date)}
                    </div>
                  </td>
                  <td className="petit">
                    {e.situation}
                    {e.evenements.length > 0 && <div>{e.evenements.join(', ')}</div>}
                  </td>
                  <td className="petit">{e.dispositifs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="dialogue-actions">
          <span className="petit">{resultats.length} ligne(s) trouvée(s)</span>
          <button onClick={fermer}>Fermer</button>
          <button className="principal" disabled={!coches.size} onClick={() => inserer(base.entrees.filter((e) => coches.has(e.id)))}>
            Insérer {coches.size} tâche(s)
          </button>
        </div>
      </div>
    </div>
  );
}
