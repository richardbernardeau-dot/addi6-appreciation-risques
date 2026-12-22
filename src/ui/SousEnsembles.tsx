import { useState } from 'react';
import { nouvelId, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { useAffaireOuverte } from '../state';
import { Aide, Section } from './champs';
import { demander } from './demander';
import { preparerInsertion } from '../model/reprise';
import type { EntreeRetex } from '../model/retex';
import { DialogueRepriseBase } from './RepriseBase';
import { useBaseRetex } from './Retex';

export function EcranSousEnsembles() {
  const { affaire, modifier, afficherMessage } = useAffaireOuverte();
  const [nouveau, setNouveau] = useState('');
  const { base } = useBaseRetex();
  const [reprise, setReprise] = useState(false);

  const reprendre = (lignes: EntreeRetex[]) => {
    const { resultat: r, appliquer } = preparerInsertion(affaire, lignes);
    modifier(appliquer);
    setReprise(false);
    afficherMessage(
      `${r.ajoutees.length} tâche(s) reprise(s) de ta base${r.sousEnsemblesCrees.length ? `, sous-ensemble(s) créé(s) : ${r.sousEnsemblesCrees.join(', ')}` : ''}.` +
        `${r.ignorees ? ` ${r.ignorees} déjà présente(s), ignorée(s).` : ''}${r.autreMethode ? ` ${r.autreMethode} venue(s) de l'autre méthode : seules l'opération et la tâche sont reprises.` : ''} La cotation reste à faire dans chaque bloc.`,
    );
  };
  const ses = sousEnsemblesOrdonnes(affaire);

  const ajouter = () => {
    const nom = nouveau.trim().toUpperCase();
    if (!nom) return;
    modifier((a) => {
      const i = a.sousEnsembles.findIndex((s) => s.autresRisques);
      a.sousEnsembles.splice(i < 0 ? a.sousEnsembles.length : i, 0, { id: nouvelId(), nom });
    });
    setNouveau('');
  };

  const deplacer = (id: string, sens: -1 | 1) =>
    modifier((a) => {
      const i = a.sousEnsembles.findIndex((s) => s.id === id);
      const j = i + sens;
      if (j < 0 || j >= a.sousEnsembles.length || a.sousEnsembles[j].autresRisques) return;
      [a.sousEnsembles[i], a.sousEnsembles[j]] = [a.sousEnsembles[j], a.sousEnsembles[i]];
    });

  return (
    <Section titre="Étape 1 – Découpage de la machine en sous-ensembles">
      <Aide>
        Un sous-ensemble = un écran d'analyse, un onglet de l'Excel et un chapitre du PDF. AUTRES RISQUES regroupe tout ce qui ne relève pas de la
        production (tâches « TOUS » dans DATA) ; il reste toujours en dernier.
      </Aide>
      <div className="ajout">
        <input value={nouveau} placeholder="Nom du sous-ensemble (ex. : ETIQUETEUSE)" onChange={(e) => setNouveau(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ajouter()} />
        <button className="principal" onClick={ajouter}>
          + Ajouter
        </button>
        <button onClick={() => setReprise(true)} disabled={!base} title="Choisir sous-ensembles, opérations et tâches dans ta base de retour d'expérience">
          Reprendre depuis ma base…
        </button>
      </div>
      {reprise && base && <DialogueRepriseBase base={base} affaire={affaire} reprendre={reprendre} fermer={() => setReprise(false)} />}
      <table className="tableau">
        <thead>
          <tr>
            <th style={{ width: 40 }}>N°</th>
            <th>Sous-ensemble</th>
            <th style={{ width: 120 }}>Tâches</th>
            <th style={{ width: 150 }} />
          </tr>
        </thead>
        <tbody>
          {ses.map((se, i) => (
            <tr key={se.id}>
              <td>{i + 1}</td>
              <td>
                {se.autresRisques ? (
                  <strong>AUTRES RISQUES</strong>
                ) : (
                  <input
                    value={se.nom}
                    onChange={(e) =>
                      modifier((a) => {
                        const x = a.sousEnsembles.find((s) => s.id === se.id);
                        if (x) x.nom = e.target.value.toUpperCase();
                      })
                    }
                  />
                )}
              </td>
              <td>{tachesDe(affaire, se.id).length}</td>
              <td className="actions-ligne">
                {!se.autresRisques && (
                  <>
                    <button className="discret" title="Monter" onClick={() => deplacer(se.id, -1)}>
                      ▲
                    </button>
                    <button className="discret" title="Descendre" onClick={() => deplacer(se.id, 1)}>
                      ▼
                    </button>
                    <button
                      className="discret"
                      title="Supprimer"
                      onClick={async () => {
                        const n = tachesDe(affaire, se.id).length;
                        if (n && !(await demander(`${se.nom} contient ${n} tâche(s) et leurs analyses. Tout supprimer ?`))) return;
                        modifier((a) => {
                          a.sousEnsembles = a.sousEnsembles.filter((s) => s.id !== se.id);
                          a.taches = a.taches.filter((t) => t.sousEnsembleId !== se.id);
                        });
                      }}
                    >
                      ✕
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
