import { useEffect, useMemo, useState } from 'react';
import { aujourdhui, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { baseVide, entreeDepuisTache, estCopie, ligneDeLaTache, mots, tacheUtile, termesSensibles, termesTrouves, verser, type BaseRetex, type EntreeRetex } from '../model/retex';
import { lireProfil } from '../model/profil';
import { useAffaireOuverte } from '../state';
import { chargerBase, cheminBase, choisirFichierRetex, enregistrerBase, enregistrerFichierRetex } from '../storage/retex';
import { enregistrerExport } from '../export/commun';
import { dateFr } from '../export/donnees';
import { Aide, Section } from './champs';
import { demander } from './demander';

/** Base retex chargée depuis le PC, avec enregistrement. */
export function useBaseRetex() {
  const [base, setBase] = useState<BaseRetex | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    chargerBase()
      .then(setBase)
      .catch((e) => {
        setErreur(String(e instanceof Error ? e.message : e));
        setBase(baseVide());
      });
  }, []);
  const enregistrer = async (b: BaseRetex) => {
    await enregistrerBase(b);
    setBase({ ...b, entrees: [...b.entrees] });
  };
  return { base, erreur, enregistrer };
}

const entreeVide: EntreeRetex = {
  id: '', machine: '', sousEnsemble: '', operation: '', tache: '', situation: '', evenements: [],
  dispositifs: '', solutionDispositifs: '', mesures: '', solutionMesures: '', auteur: '', date: '',
};

const dateFichier = () => aujourdhui().split('-').reverse().join('_');

export function EcranRetex() {
  const { affaire, afficherMessage } = useAffaireOuverte();
  const { base, erreur, enregistrer } = useBaseRetex();
  const [chemin, setChemin] = useState<string | null>(null);
  const [machine, setMachine] = useState(affaire.identification.machine);
  const [coches, setCoches] = useState<Set<string> | null>(null);
  const [brouillons, setBrouillons] = useState<EntreeRetex[] | null>(null);
  const [tout, setTout] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [importees, setImportees] = useState<{ nom: string; entrees: EntreeRetex[]; coches: Set<string> } | null>(null);

  useEffect(() => {
    cheminBase().then(setChemin).catch(() => setChemin(null));
  }, []);

  const taches = sousEnsemblesOrdonnes(affaire).flatMap((se) => tachesDe(affaire, se.id).map((t) => ({ se, t })));
  const copie = estCopie(affaire);
  const versee = (id: string) => (base ? ligneDeLaTache(base, id, affaire.id, copie) : undefined);
  const cochesEffectives =
    coches ?? new Set(taches.filter(({ t }) => !versee(t.id) && (t.analyse.dispositifs.trim() || t.analyse.mesures.trim())).map(({ t }) => t.id));

  const filtrees = useMemo(() => {
    if (!base) return [];
    const m = mots(recherche);
    if (!m.size) return base.entrees;
    return base.entrees.filter((e) => {
      const me = mots([e.machine, e.sousEnsemble, e.operation, e.tache, e.situation, e.evenements.join(' '), e.dispositifs, e.mesures].join(' '));
      return [...m].every((x) => me.has(x));
    });
  }, [base, recherche]);

  if (!base) return <Section titre="Retour d'expérience">Chargement de la base…</Section>;

  const termes = termesSensibles(affaire);
  const utiles = taches.filter(({ t }) => tacheUtile(t));
  const machineSensible = termesTrouves({ ...entreeVide, machine }, termes);
  const dejaVersees = utiles.filter(({ t }) => versee(t.id)).length;
  const aRelire = (brouillons ?? []).filter((b) => termesTrouves(b, termes).length);

  const preparer = async (ids: Set<string>) => {
    const auteur = lireProfil().redacteur || affaire.identification.redacteur;
    const bs = taches.filter(({ t }) => ids.has(t.id)).map(({ t }) => entreeDepuisTache(affaire, t, machine.trim(), auteur, aujourdhui()));
    setTout(false);
    // Rien à relire : on verse tout de suite.
    if (!bs.some((b) => termesTrouves(b, termes).length)) await verserBrouillons(bs);
    else setBrouillons(bs);
  };
  const relire = () => void preparer(cochesEffectives);
  const verserTout = () => void preparer(new Set(utiles.map(({ t }) => t.id)));

  const verserBrouillons = async (bs: EntreeRetex[]) => {
    const b = { ...base, entrees: [...base.entrees] };
    const r = verser(b, bs, copie);
    await enregistrer(b);
    setBrouillons(null);
    setCoches(null);
    afficherMessage(
      `Base mise à jour : ${r.ajoutees} ligne(s) ajoutée(s), ${r.remplacees} mise(s) à jour${r.identiques ? `, ${r.identiques} déjà présente(s) à l’identique (pas de doublon)` : ''}. Elles te seront proposées dans tes prochaines analyses.`,
    );
  };

  const valider = async () => {
    if (brouillons) await verserBrouillons(brouillons);
  };

  const majBrouillon = (i: number, patch: Partial<EntreeRetex>) => setBrouillons((bs) => bs && bs.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const exporterExcel = async () => {
    const { genererExcelRetex } = await import('../export/retexExcel');
    const c = await enregistrerExport(await genererExcelRetex({ ...base, entrees: filtrees }), `Retour_experience_v${dateFichier()}`, 'xlsx', null);
    if (c) afficherMessage(`Export enregistré : ${c}`);
  };

  const envoyer = async () => {
    const choisies = selection.size ? base.entrees.filter((e) => selection.has(e.id)) : filtrees;
    const c = await enregistrerFichierRetex({ ...baseVide(), entrees: choisies }, `Retex_envoi_v${dateFichier()}`);
    if (c) afficherMessage(`${choisies.length} bloc(s) enregistré(s) dans ${c}`);
  };

  const sauvegarder = async () => {
    const c = await enregistrerFichierRetex(base, `Retex_sauvegarde_v${dateFichier()}`);
    if (c) afficherMessage(`Base sauvegardée : ${c}`);
  };

  const ouvrirFichier = async (mode: 'collegue' | 'restaurer') => {
    try {
      const f = await choisirFichierRetex();
      if (!f) return;
      if (mode === 'restaurer') {
        if (!(await demander(`Remplacer ta base (${base.entrees.length} blocs) par la sauvegarde (${f.base.entrees.length} blocs) ?`))) return;
        await enregistrer(f.base);
        afficherMessage(`Base restaurée : ${f.base.entrees.length} bloc(s).`);
      } else {
        const nouvelles = f.base.entrees.filter((e) => !base.entrees.some((x) => x.id === e.id));
        setImportees({ nom: f.nom, entrees: nouvelles, coches: new Set(nouvelles.map((e) => e.id)) });
      }
    } catch (e) {
      afficherMessage(`Fichier illisible : ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const importer = async () => {
    if (!importees) return;
    const b = { ...base, entrees: [...base.entrees] };
    // Les blocs d'un collègue ne remplacent jamais les tiens : on retire le lien avec sa tâche d'origine.
    const r = verser(b, importees.entrees.filter((e) => importees.coches.has(e.id)).map((e) => ({ ...e, origine: undefined, affaire: undefined })));
    await enregistrer(b);
    setImportees(null);
    afficherMessage(`${r.ajoutees} bloc(s) importé(s) dans ta base.`);
  };

  return (
    <>
      <Section titre="1. Verser cette affaire dans ma base">
        <Aide>
          Un clic verse toutes les lignes de l'affaire (opération, tâche, situation, événements, dispositifs, mesures). Ne sont jamais versés : le
          client, le site, le n° d'affaire, les photos et la cotation (toujours à refaire). Verser à nouveau la même affaire met ses lignes à jour,
          sans doublon.
        </Aide>
        <label className="champ" style={{ maxWidth: 420 }}>
          <span className="champ-label">Type de machine (sans nom de client)</span>
          <input value={machine} onChange={(e) => setMachine(e.target.value)} placeholder="ex. Bobineuse, étiqueteuse, marquage laser CO2" />
        </label>
        {!brouillons ? (
          <>
            <div className="boutons">
              <button className="principal" disabled={!utiles.length || !machine.trim() || machineSensible.length > 0} onClick={verserTout}>
                Verser toute l'affaire ({utiles.length} ligne{utiles.length > 1 ? 's' : ''})
              </button>
              {!machine.trim() && <span className="lien-alerte">Indique le type de machine.</span>}
              {machineSensible.length > 0 && <span className="lien-alerte">Le type de machine cite {machineSensible.join(', ')} : retire-le.</span>}
              <span className="petit">
                {dejaVersees ? `${dejaVersees} déjà dans la base (seront mises à jour). ` : ''}
                {taches.length - utiles.length ? `${taches.length - utiles.length} tâche(s) encore vide(s), ignorée(s).` : ''}
              </span>
            </div>
            <details className="details-avance">
              <summary>Choisir les lignes une à une</summary>
              <table className="tableau tableau-compact">
                <thead>
                  <tr>
                    <th style={{ width: 30 }} />
                    <th>Sous-ensemble</th>
                    <th>Opération</th>
                    <th>Tâche</th>
                    <th>Dans ma base</th>
                  </tr>
                </thead>
                <tbody>
                  {taches.map(({ se, t }) => {
                    const v = versee(t.id);
                    return (
                      <tr key={t.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={cochesEffectives.has(t.id)}
                            onChange={(e) => {
                              const n = new Set(cochesEffectives);
                              if (e.target.checked) n.add(t.id);
                              else n.delete(t.id);
                              setCoches(n);
                            }}
                          />
                        </td>
                        <td>{se.nom}</td>
                        <td>{t.operation}</td>
                        <td>{t.libelle}</td>
                        <td className="petit">{v ? `versée le ${dateFr(v.date)} (sera mise à jour)` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <button disabled={!cochesEffectives.size || !machine.trim() || machineSensible.length > 0} onClick={relire}>
                Relire et verser les {cochesEffectives.size} ligne(s) cochées
              </button>
            </details>
          </>
        ) : (
          <>
            <p className="lien-alerte">
              {aRelire.length
                ? `${aRelire.length} ligne(s) citent le client, le site ou le n° d'affaire (surligné en orange) : corrige-les ou choisis « Ne pas verser ». Les ${brouillons.length - aRelire.length} autres lignes sont prêtes.`
                : `${brouillons.length} ligne(s) prêtes.`}
            </p>
            {brouillons.map((b, i) => {
              const trouves = termesTrouves(b, termes);
              if (!tout && !trouves.length) return null;
              return (
                <div key={b.id} className="carte-relecture">
                  <div className="relecture-tete">
                    <strong>
                      {b.sousEnsemble} · {b.operation} · {b.tache}
                    </strong>
                    {trouves.length > 0 && <span className="lien-alerte">Cite : {trouves.join(', ')}</span>}
                    <button className="discret" onClick={() => setBrouillons(brouillons.filter((_, k) => k !== i))}>
                      Ne pas verser
                    </button>
                  </div>
                  <div className="grille grille-2">
                    {(
                      [
                        ['sousEnsemble', 'Sous-ensemble', 1],
                        ['operation', 'Opération', 1],
                        ['tache', 'Tâche', 1],
                        ['situation', 'Situation dangereuse', 2],
                        ['evenements', 'Événements redoutés (un par ligne)', 2],
                        ['dispositifs', 'Dispositifs de protection', 3],
                        ['solutionDispositifs', 'Solution (dispositifs)', 2],
                        ['mesures', 'Mesures complémentaires', 3],
                        ['solutionMesures', 'Solution (mesures)', 2],
                      ] as const
                    ).map(([cle, label, lignes]) => {
                      const valeur = cle === 'evenements' ? b.evenements.join('\n') : b[cle];
                      const sensible = termesTrouves({ ...entreeVide, [cle]: cle === 'evenements' ? b.evenements : valeur } as EntreeRetex, termes).length > 0;
                      return (
                        <label key={cle} className="champ">
                          <span className="champ-label">{label}</span>
                          <textarea
                            rows={lignes}
                            className={sensible ? 'a-completer' : undefined}
                            value={valeur}
                            onChange={(e) =>
                              majBrouillon(
                                i,
                                cle === 'evenements' ? { evenements: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) } : { [cle]: e.target.value },
                              )
                            }
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <div className="boutons">
              <button className="principal" disabled={!brouillons.length || aRelire.length > 0} onClick={() => void valider()}>
                Verser les {brouillons.length} ligne(s)
              </button>
              <button onClick={() => setBrouillons(null)}>Annuler</button>
              {!tout && brouillons.length > aRelire.length && (
                <button className="discret" onClick={() => setTout(true)}>
                  Voir aussi les lignes prêtes
                </button>
              )}
              {aRelire.length > 0 && <span className="petit">Le versement se débloque quand plus aucune ligne ne cite le client, le site ou le n° d'affaire.</span>}
            </div>
          </>
        )}
      </Section>
      <Section titre={`2. Ma base de retour d'expérience (${base.entrees.length} lignes)`}>
        <Aide>
          La base est sur ce PC{chemin ? ` (${chemin})` : ''} ; une mise à jour de l'appli ne l'efface pas. Pense à la sauvegarder de temps en temps, par
          exemple dans un dossier de ton Drive ou de ton serveur.
        </Aide>
        {erreur && <p className="lien-alerte">Base illisible : {erreur}. Restaure une sauvegarde.</p>}
        <div className="boutons">
          <input className="recherche" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher (machine, tâche, mesure…)" />
          <button onClick={() => void exporterExcel()} disabled={!filtrees.length}>
            Exporter en Excel
          </button>
          <button onClick={() => void envoyer()} disabled={!filtrees.length}>
            Envoyer à un collègue ({selection.size || filtrees.length})
          </button>
          <button onClick={() => void ouvrirFichier('collegue')}>Importer les blocs d'un collègue…</button>
          <button onClick={() => void sauvegarder()}>Sauvegarder la base…</button>
          <button onClick={() => void ouvrirFichier('restaurer')}>Restaurer une sauvegarde…</button>
        </div>

        {importees && (
          <div className="carte-relecture">
            <div className="relecture-tete">
              <strong>
                {importees.entrees.length} nouveau(x) bloc(s) dans {importees.nom}
              </strong>
              <button className="discret" onClick={() => setImportees(null)}>
                Annuler
              </button>
            </div>
            <ListeEntrees
              entrees={importees.entrees}
              selection={importees.coches}
              setSelection={(s) => setImportees({ ...importees, coches: s })}
            />
            <button className="principal" disabled={!importees.coches.size} onClick={() => void importer()}>
              Importer les {importees.coches.size} bloc(s) choisis
            </button>
          </div>
        )}

        <ListeEntrees
          entrees={filtrees}
          selection={selection}
          setSelection={setSelection}
          supprimer={async (id) => {
            if (!(await demander('Retirer ce bloc de ta base ?'))) return;
            await enregistrer({ ...base, entrees: base.entrees.filter((e) => e.id !== id) });
          }}
        />
      </Section>
    </>
  );
}

function ListeEntrees({
  entrees,
  selection,
  setSelection,
  supprimer,
}: {
  entrees: EntreeRetex[];
  selection: Set<string>;
  setSelection: (s: Set<string>) => void;
  supprimer?: (id: string) => void;
}) {
  if (!entrees.length) return <p className="aide">Aucun bloc.</p>;
  return (
    <table className="tableau tableau-compact">
      <thead>
        <tr>
          <th style={{ width: 30 }} />
          <th>Machine</th>
          <th>Opération</th>
          <th>Tâche</th>
          <th>Situation</th>
          <th>Événements</th>
          <th>Dispositifs / mesures</th>
          <th>Auteur</th>
          {supprimer && <th style={{ width: 40 }} />}
        </tr>
      </thead>
      <tbody>
        {entrees.map((e) => (
          <tr key={e.id}>
            <td>
              <input
                type="checkbox"
                checked={selection.has(e.id)}
                onChange={(ev) => {
                  const n = new Set(selection);
                  if (ev.target.checked) n.add(e.id);
                  else n.delete(e.id);
                  setSelection(n);
                }}
              />
            </td>
            <td>
              {e.machine}
              {e.methode === 'dte127' && <span className="methode-badge">DTE-127</span>}
            </td>
            <td>{e.operation}</td>
            <td>{e.tache}</td>
            <td className="petit">{e.situation}</td>
            <td className="petit">{e.evenements.join(', ')}</td>
            <td className="petit">
              {e.dispositifs}
              {e.mesures && (
                <>
                  <br />
                  <em>{e.mesures}</em>
                </>
              )}
            </td>
            <td className="petit">
              {e.auteur}
              <br />
              {dateFr(e.date)}
            </td>
            {supprimer && (
              <td>
                <button className="discret" title="Retirer de la base" onClick={() => supprimer(e.id)}>
                  ✕
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
