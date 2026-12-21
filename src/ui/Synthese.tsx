import { numerotation, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { calculer } from '../model/cotation';
import { useAffaireOuverte } from '../state';
import { Aide, Pastille, Section } from './champs';

export function EcranSynthese({ allerA }: { allerA: (sousEnsembleId: string) => void }) {
  const { affaire } = useAffaireOuverte();
  const ref = affaire.referentiel;
  const num = numerotation(affaire);
  const lignes = sousEnsemblesOrdonnes(affaire).flatMap((se) =>
    tachesDe(affaire, se.id).map((t) => ({
      se,
      t,
      n: num.get(t.id)!,
      ini: calculer(ref, t.analyse.initiale, t.analyse.forceP),
      res: calculer(ref, t.analyse.apres),
    })),
  );

  // Contrôles de cohérence
  const alertes: string[] = [];
  for (const l of lignes) {
    const nom = `${l.se.nom} – tâche ${l.n.tache} « ${l.t.libelle || 'sans nom'} »`;
    if (!l.t.libelle.trim()) alertes.push(`${nom} : libellé de tâche vide.`);
    if (!l.ini.complete) alertes.push(`${nom} : cotation du risque brut incomplète.`);
    if (l.ini.complete && !l.res.complete) alertes.push(`${nom} : cotation du risque résiduel non faite.`);
    if (l.ini.hrn !== null && l.res.hrn !== null && l.res.hrn > l.ini.hrn) alertes.push(`${nom} : HRN résiduel plus élevé que le HRN brut.`);
    if (l.t.analyse.evenements.length === 0) alertes.push(`${nom} : aucun événement redouté.`);
    if (l.t.analyse.forceP && !l.t.analyse.justificationForceP.trim()) alertes.push(`${nom} : P forcé sans justification.`);
  }
  for (const se of affaire.sousEnsembles) if (!se.autresRisques && tachesDe(affaire, se.id).length === 0) alertes.push(`${se.nom} : aucune tâche.`);
  const utilises = new Set(affaire.taches.flatMap((t) => t.analyse.evenements));
  const inutilises = ref.evenements.filter((e) => !utilises.has(e.id));

  return (
    <>
      <Section titre="Synthèse des HRN">
        <table className="tableau">
          <thead>
            <tr>
              <th>Sous-ensemble</th>
              <th>Opération</th>
              <th>Tâche</th>
              <th>HRN brut</th>
              <th>PLr</th>
              <th>HRN résiduel</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.t.id} className="cliquable" onClick={() => allerA(l.se.id)}>
                <td>{l.se.autresRisques ? 'TOUS' : l.se.nom}</td>
                <td>{l.t.operation}</td>
                <td>
                  {l.n.tache}. {l.t.libelle}
                </td>
                <td>
                  <Pastille niveau={l.ini.niveau} hrn={l.ini.hrn} />
                </td>
                <td>{l.ini.pl ?? '?'}</td>
                <td>
                  <Pastille niveau={l.res.niveau} hrn={l.res.hrn} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section titre={`Contrôles de cohérence (${alertes.length})`}>
        {alertes.length === 0 ? (
          <Aide>Aucune incohérence détectée.</Aide>
        ) : (
          <ul className="alertes">
            {alertes.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        )}
        {inutilises.length > 0 && (
          <Aide>
            Événements redoutés de la Matrice ER jamais utilisés (pour information) : {inutilises.map((e) => e.libelle).join(', ')}.
          </Aide>
        )}
      </Section>
    </>
  );
}
