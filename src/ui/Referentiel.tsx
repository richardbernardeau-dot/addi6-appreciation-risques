import type { Draft } from 'immer';
import { useState } from 'react';
import {
  completerEvenements,
  enregistrerBibliotheque,
  lireBibliotheque,
  reinitialiserBibliotheque,
  trierEvenements,
  usagesEvenement,
  usagesOption,
} from '../model/bibliotheque';
import { nouvelId } from '../model/affaire';
import type { Affaire, OptionCotation, Referentiel } from '../model/types';
import { useAffaireOuverte } from '../state';
import { Aide, Section } from './champs';
import { demander } from './demander';

type Code = { cle: 's' | 'f' | 'score'; titre: string; valeurs: string[] };

/** Accès à une liste d'options du référentiel (gravités, fréquences, un facteur, expositions). */
type Liste = (r: Referentiel | Draft<Referentiel>) => OptionCotation[];

import { estDte, NIVEAUX_DTE, NOTES_EXPOSITION, NOTES_FREQUENCE, NOTES_GRAVITE, NOTES_MAITRISE } from '../model/dte';

export function EcranReferentiel() {
  const { affaire, modifier, afficherMessage } = useAffaireOuverte();
  const ref = affaire.referentiel;

  if (estDte(affaire))
    return (
      <>
        <Section titre="Méthode « Sans PL, guide DTE-127 »">
          <Aide>
            Notes et seuils de ton classeur DS6.1-03A (onglet Critères), communs à toutes les affaires de cette méthode. Score initial = E × F × G ;
            score résiduel = (E × F × G) ÷ M. La liste des dommages possibles ci-dessous est propre à cette affaire.
          </Aide>
          <table className="tableau">
            <thead>
              <tr>
                <th style={{ width: 60 }}>Score</th>
                <th>Niveau</th>
              </tr>
            </thead>
            <tbody>
              {NIVEAUX_DTE.map((n) => (
                <tr key={n.libelle}>
                  <td>{n.seuil}</td>
                  <td>
                    <span className="pastille" style={{ background: n.couleur, color: n.texte }}>
                      {n.libelle}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(
            [
              ['E – Exposition', NOTES_EXPOSITION],
              ['F – Fréquence', NOTES_FREQUENCE],
              ['G – Gravité', NOTES_GRAVITE],
              ['M – Maîtrise (risque résiduel)', NOTES_MAITRISE],
            ] as const
          ).map(([titre, notes]) => (
            <div key={titre}>
              <h3>{titre}</h3>
              <table className="tableau">
                <tbody>
                  {notes.map((n) => (
                    <tr key={n.valeur}>
                      <td style={{ width: 40 }}>{n.valeur}</td>
                      <td style={{ width: 260 }}>
                        <strong>{n.libelle}</strong>
                      </td>
                      <td>{n.explication}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </Section>
        <MatriceER />
      </>
    );

  return (
    <>
      <Section titre="Référentiel de l'affaire">
        <Aide>
          Ces grilles et la Matrice ER sont propres à cette affaire : les modifier ne change pas tes autres affaires. Une modification de valeur
          recalcule aussitôt les HRN de tous les blocs. Ta bibliothèque sert de point de départ aux nouvelles affaires.
        </Aide>
        <div className="boutons">
          <button
            onClick={async () => {
              if (await demander('Remplacer ta bibliothèque par le référentiel de cette affaire ? Les nouvelles affaires partiront de ces grilles et de cette Matrice ER.')) {
                enregistrerBibliotheque(ref);
                afficherMessage('Bibliothèque mise à jour.');
              }
            }}
          >
            Enregistrer comme ma bibliothèque
          </button>
          <button
            onClick={() => {
              let n = 0;
              modifier((a) => {
                n = completerEvenements(a.referentiel, lireBibliotheque());
              });
              afficherMessage(n ? `${n} événement(s) redouté(s) ajouté(s) depuis ta bibliothèque.` : 'Aucun événement à ajouter : la Matrice ER est déjà complète.');
            }}
          >
            Ajouter les événements de ma bibliothèque
          </button>
          <button
            className="discret"
            onClick={async () => {
              if (await demander('Remettre ta bibliothèque au référentiel d’origine de la rev3 ? Les affaires existantes ne changent pas.')) {
                reinitialiserBibliotheque();
                afficherMessage('Bibliothèque remise au référentiel de la rev3.');
              }
            }}
          >
            Réinitialiser ma bibliothèque
          </button>
        </div>
      </Section>

      <MatriceER />

      <GrilleOptions titre="S – Gravité (DPH)" liste={(r) => r.gravites} code={{ cle: 's', titre: 'S', valeurs: ['S0', 'S1', 'S2'] }} />
      <GrilleOptions titre="F – Fréquence d'accès" liste={(r) => r.frequences} code={{ cle: 'f', titre: 'F', valeurs: ['F1', 'F2'] }} />
      {ref.facteurs.map((f, i) => (
        <GrilleOptions
          key={f.id}
          titre={`P – ${f.nom}`}
          liste={(r) => r.facteurs[i].options}
          code={{ cle: 'score', titre: 'Score', valeurs: ['A', 'B', 'C'] }}
        />
      ))}
      <GrilleOptions titre="Exposition (calcul du HRN uniquement)" liste={(r) => r.expositions} />
      <Niveaux />
      <GraphePLTable />
    </>
  );
}

function MatriceER() {
  const { affaire, modifier } = useAffaireOuverte();
  const [nouveau, setNouveau] = useState('');
  const evts = affaire.referentiel.evenements;

  const ajouter = () => {
    const lib = nouveau.trim();
    if (!lib || evts.some((e) => e.libelle.toLowerCase() === lib.toLowerCase())) return;
    modifier((a) => {
      a.referentiel.evenements.push({ id: nouvelId(), libelle: lib });
      trierEvenements(a.referentiel);
    });
    setNouveau('');
  };

  return (
    <Section titre={`${estDte(affaire) ? 'Dommages possibles' : 'Matrice ER – événements redoutés'} (${evts.length})`} actions={<button onClick={() => modifier((a) => trierEvenements(a.referentiel))}>Trier A → Z</button>}>
      <Aide>Ces événements alimentent la liste de choix de chaque bloc. Un événement ajouté depuis un bloc apparaît aussi ici.</Aide>
      <div className="ajout">
        <input value={nouveau} placeholder="Nouvel événement redouté" onChange={(e) => setNouveau(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ajouter()} />
        <button className="principal" onClick={ajouter}>
          + Ajouter
        </button>
      </div>
      <table className="tableau">
        <thead>
          <tr>
            <th>Événement redouté</th>
            <th style={{ width: 130 }}>Utilisé dans</th>
            <th style={{ width: 50 }} />
          </tr>
        </thead>
        <tbody>
          {evts.map((e) => {
            const n = usagesEvenement(affaire, e.id);
            return (
              <tr key={e.id}>
                <td>
                  <input
                    value={e.libelle}
                    onChange={(ev) =>
                      modifier((a) => {
                        const x = a.referentiel.evenements.find((y) => y.id === e.id);
                        if (x) x.libelle = ev.target.value;
                      })
                    }
                  />
                </td>
                <td className="numero">{n ? `${n} bloc(s)` : '—'}</td>
                <td className="actions-ligne">
                  <button
                    className="discret"
                    title="Supprimer"
                    onClick={async () => {
                      if (n && !(await demander(`« ${e.libelle} » est cité dans ${n} bloc(s). Le supprimer aussi de ces blocs ?`))) return;
                      modifier((a) => {
                        a.referentiel.evenements = a.referentiel.evenements.filter((y) => y.id !== e.id);
                        for (const t of a.taches) t.analyse.evenements = t.analyse.evenements.filter((y) => y !== e.id);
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
    </Section>
  );
}

function GrilleOptions({ titre, liste, code }: { titre: string; liste: Liste; code?: Code }) {
  const { affaire, modifier } = useAffaireOuverte();
  const options = liste(affaire.referentiel);

  const majOption = (id: string, fn: (o: Draft<OptionCotation> & Record<string, unknown>) => void) =>
    modifier((a: Draft<Affaire>) => {
      const o = liste(a.referentiel).find((x) => x.id === id);
      if (o) fn(o as Draft<OptionCotation> & Record<string, unknown>);
    });

  return (
    <Section
      titre={titre}
      actions={
        <button
          onClick={() =>
            modifier((a) => {
              const nouvelle: Record<string, unknown> = { id: nouvelId(), valeur: 1, libelle: '', explication: '' };
              if (code) nouvelle[code.cle] = code.valeurs[code.valeurs.length - 1];
              liste(a.referentiel).push(nouvelle as unknown as OptionCotation);
            })
          }
        >
          + Ajouter une ligne
        </button>
      }
    >
      <table className="tableau">
        <thead>
          <tr>
            <th style={{ width: '26%' }}>Désignation (porte la cotation)</th>
            <th>Explication (propre à l'affaire)</th>
            <th style={{ width: 90 }}>Valeur</th>
            {code && <th style={{ width: 90 }}>{code.titre}</th>}
            <th style={{ width: 110 }}>Utilisée</th>
            <th style={{ width: 50 }} />
          </tr>
        </thead>
        <tbody>
          {options.map((o) => {
            const n = usagesOption(affaire, o.id);
            const valCode = code ? String((o as unknown as Record<string, unknown>)[code.cle] ?? '') : '';
            return (
              <tr key={o.id}>
                <td>
                  <textarea rows={1} className="libelle-grille" value={o.libelle} onChange={(e) => majOption(o.id, (x) => (x.libelle = e.target.value))} />
                </td>
                <td>
                  <textarea
                    rows={1}
                    className="libelle-grille"
                    value={o.explication ?? ''}
                    onChange={(e) => majOption(o.id, (x) => (x.explication = e.target.value))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={o.valeur}
                    onChange={(e) => majOption(o.id, (x) => (x.valeur = Number(e.target.value) || 0))}
                  />
                </td>
                {code && (
                  <td>
                    <select value={valCode} onChange={(e) => majOption(o.id, (x) => (x[code.cle] = e.target.value))}>
                      {code.valeurs.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </td>
                )}
                <td className="numero">{n ? `${n} cotation(s)` : '—'}</td>
                <td className="actions-ligne">
                  <button
                    className="discret"
                    disabled={n > 0 || options.length <= 1}
                    title={n > 0 ? 'Utilisée dans des cotations : modifie-la plutôt que de la supprimer' : 'Supprimer'}
                    onClick={() =>
                      modifier((a) => {
                        const l = liste(a.referentiel);
                        const i = l.findIndex((x) => x.id === o.id);
                        if (i >= 0) l.splice(i, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function Niveaux() {
  const { affaire, modifier } = useAffaireOuverte();
  const niveaux = affaire.referentiel.niveaux;
  return (
    <Section titre="Niveaux de risque (seuils de HRN)">
      <Aide>Un HRN est classé dans le premier niveau dont la borne haute est supérieure ou égale à sa valeur. Le dernier niveau n'a pas de borne.</Aide>
      <table className="tableau">
        <thead>
          <tr>
            <th style={{ width: 130 }}>HRN jusqu'à</th>
            <th>Niveau</th>
            <th style={{ width: 90 }}>Couleur</th>
            <th>Délai d'action</th>
          </tr>
        </thead>
        <tbody>
          {niveaux.map((n, i) => (
            <tr key={i}>
              <td>
                {i === niveaux.length - 1 ? (
                  <span className="numero">au-delà</span>
                ) : (
                  <input type="number" step="any" value={n.max} onChange={(e) => modifier((a) => void (a.referentiel.niveaux[i].max = Number(e.target.value) || 0))} />
                )}
              </td>
              <td>
                <input value={n.libelle} onChange={(e) => modifier((a) => void (a.referentiel.niveaux[i].libelle = e.target.value))} />
              </td>
              <td>
                <input type="color" value={n.couleur} onChange={(e) => modifier((a) => void (a.referentiel.niveaux[i].couleur = e.target.value))} />
              </td>
              <td>
                <input value={n.delai} onChange={(e) => modifier((a) => void (a.referentiel.niveaux[i].delai = e.target.value))} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

function GraphePLTable() {
  const { affaire } = useAffaireOuverte();
  return (
    <Section titre="Graphe du PLr (EN ISO 13849-1)">
      <Aide>Correspondance S, F, P → PLr et SIL reprise de la rev3, non modifiable. Une gravité S0 ne donne pas de PLr personnes.</Aide>
      <table className="tableau tableau-compact">
        <thead>
          <tr>
            <th>S · F · P</th>
            <th>PLr</th>
            <th>SIL</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(affaire.referentiel.graphePL).map(([k, v]) => (
            <tr key={k}>
              <td>{k.replace(/(S\d)(F\d)(P\d)/, '$1 · $2 · $3')}</td>
              <td>{v.pl}</td>
              <td>{v.sil}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
