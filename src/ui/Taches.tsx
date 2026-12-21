import { useState } from 'react';
import { nomDansData, nouvelleTache, numerotation, sousEnsemblesOrdonnes } from '../model/affaire';
import type { Analyse } from '../model/types';
import { useAffaireOuverte } from '../state';
import { Aide, Section } from './champs';
import { demander } from './demander';

const OPERATIONS_TYPES = ['PRODUCTION', 'REGLAGE', 'NETTOYAGE', 'MAINTENANCE', 'TRANSPORT', 'INSTALLATION', 'DEMANTELEMENT'];

function analyseRemplie(an: Analyse): boolean {
  return Boolean(an.situation || an.evenements.length || an.dispositifs || an.mesures || an.initiale.gravite || an.apres.gravite);
}

export function EcranTaches() {
  const { affaire, modifier } = useAffaireOuverte();
  const [reunion, setReunion] = useState(false);
  const ses = sousEnsemblesOrdonnes(affaire);
  const num = numerotation(affaire);
  const operations = [...new Set([...affaire.taches.map((t) => t.operation.trim()).filter(Boolean), ...OPERATIONS_TYPES])];

  const ajouter = () =>
    modifier((a) => {
      const derniere = a.taches[a.taches.length - 1];
      const seId = derniere?.sousEnsembleId ?? ses[0].id;
      a.taches.push(nouvelleTache(affaire, seId, derniere?.operation ?? ''));
    });

  const majTache = (id: string, champ: 'sousEnsembleId' | 'operation' | 'libelle' | 'commentaire', v: string) =>
    modifier((a) => {
      const t = a.taches.find((x) => x.id === id);
      if (t) t[champ] = v;
    });

  const deplacer = (id: string, sens: -1 | 1) =>
    modifier((a) => {
      const i = a.taches.findIndex((t) => t.id === id);
      const j = i + sens;
      if (j < 0 || j >= a.taches.length) return;
      [a.taches[i], a.taches[j]] = [a.taches[j], a.taches[i]];
    });

  return (
    <div className={reunion ? 'mode-reunion' : undefined}>
      <Section
        titre="Étape 2 – Opérations et tâches (DATA)"
        actions={
          <button onClick={() => setReunion(!reunion)}>{reunion ? 'Quitter le mode réunion' : 'Mode réunion (gros caractères)'}</button>
        }
      >
        <Aide>
          À remplir avec le client : une ligne par tâche. Chaque tâche crée son bloc d'analyse dans l'écran de son sous-ensemble. « TOUS » = AUTRES
          RISQUES. Entrée dans la dernière case ajoute une ligne.
        </Aide>
        <datalist id="operations">
          {operations.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
        <table className="tableau tableau-data">
          <thead>
            <tr>
              <th style={{ width: 70 }}>N°</th>
              <th style={{ width: 200 }}>Sous-ensemble</th>
              <th style={{ width: 220 }}>Opération</th>
              <th>Tâche</th>
              <th style={{ width: '25%' }}>Commentaires</th>
              <th style={{ width: 110 }} />
            </tr>
          </thead>
          <tbody>
            {affaire.taches.map((t) => {
              const n = num.get(t.id);
              return (
                <tr key={t.id}>
                  <td className="numero">{n ? `${n.operation}.${n.tache}` : ''}</td>
                  <td>
                    <select value={t.sousEnsembleId} onChange={(e) => majTache(t.id, 'sousEnsembleId', e.target.value)}>
                      {ses.map((se) => (
                        <option key={se.id} value={se.id}>
                          {nomDansData(se)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input list="operations" value={t.operation} onChange={(e) => majTache(t.id, 'operation', e.target.value.toUpperCase())} />
                  </td>
                  <td>
                    <input value={t.libelle} placeholder="Ex. : Débourrer des étiquettes" onChange={(e) => majTache(t.id, 'libelle', e.target.value)} />
                  </td>
                  <td>
                    <input
                      value={t.commentaire}
                      onChange={(e) => majTache(t.id, 'commentaire', e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && t.id === affaire.taches[affaire.taches.length - 1].id && ajouter()}
                    />
                  </td>
                  <td className="actions-ligne">
                    <button className="discret" title="Monter" onClick={() => deplacer(t.id, -1)}>
                      ▲
                    </button>
                    <button className="discret" title="Descendre" onClick={() => deplacer(t.id, 1)}>
                      ▼
                    </button>
                    <button
                      className="discret"
                      title="Supprimer"
                      onClick={async () => {
                        if (analyseRemplie(t.analyse) && !(await demander(`La tâche « ${t.libelle} » a déjà une analyse. La supprimer ?`))) return;
                        modifier((a) => {
                          a.taches = a.taches.filter((x) => x.id !== t.id);
                        });
                      }}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <button className="principal ajout-ligne" onClick={ajouter}>
          + Ajouter une tâche
        </button>
      </Section>
    </div>
  );
}
