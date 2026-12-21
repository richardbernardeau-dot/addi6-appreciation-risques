import { useState } from 'react';
import { nouvelId, numerotation, tachesDe } from '../model/affaire';
import { calculer, type ResultatCotation } from '../model/cotation';
import type { Analyse, Cotation, Referentiel } from '../model/types';
import { useAffaireOuverte } from '../state';
import { Aide, Choix, Pastille, Section, Zone } from './champs';

export function EcranAnalyse({ sousEnsembleId }: { sousEnsembleId: string }) {
  const { affaire, modifier } = useAffaireOuverte();
  const se = affaire.sousEnsembles.find((s) => s.id === sousEnsembleId)!;
  const taches = tachesDe(affaire, sousEnsembleId);
  const num = numerotation(affaire);
  const [choisie, setChoisie] = useState<string | null>(taches[0]?.id ?? null);
  const tache = taches.find((t) => t.id === choisie) ?? taches[0];
  const ref = affaire.referentiel;

  if (!tache) {
    return (
      <Section titre={`Analyse – ${se.nom}`}>
        <Aide>Aucune tâche pour ce sous-ensemble. Ajoute-les dans « Opérations et tâches » : chaque tâche crée son bloc ici.</Aide>
      </Section>
    );
  }

  const maj = (fn: (an: Analyse) => void) =>
    modifier((a) => {
      const t = a.taches.find((x) => x.id === tache.id);
      if (t) fn(t.analyse);
    });

  const index = taches.indexOf(tache);
  const n = num.get(tache.id)!;
  const an = tache.analyse;
  const initiale = calculer(ref, an.initiale, an.forceP);
  const apres = calculer(ref, an.apres);

  // Liste des blocs groupée par opération, comme dans l'onglet du sous-ensemble.
  const groupes: { operation: string; numero: number; ids: string[] }[] = [];
  for (const t of taches) {
    const g = groupes.find((x) => x.numero === num.get(t.id)!.operation);
    if (g) g.ids.push(t.id);
    else groupes.push({ operation: t.operation, numero: num.get(t.id)!.operation, ids: [t.id] });
  }

  return (
    <div className="analyse">
      <aside className="blocs">
        <h2>{se.nom}</h2>
        {groupes.map((g) => (
          <div key={g.numero} className="blocs-groupe">
            <div className="blocs-operation">
              OPÉRATION {g.numero} · {g.operation || '?'}
            </div>
            {g.ids.map((id) => {
              const t = taches.find((x) => x.id === id)!;
              const ri = calculer(ref, t.analyse.initiale, t.analyse.forceP);
              const ra = calculer(ref, t.analyse.apres);
              return (
                <button key={id} className={id === tache.id ? 'bloc-lien actif' : 'bloc-lien'} onClick={() => setChoisie(id)}>
                  <span className="bloc-titre">
                    {num.get(id)!.tache}. {t.libelle || '(tâche sans nom)'}
                  </span>
                  <span className="bloc-pastilles">
                    <Pastille niveau={ri.niveau} hrn={ri.hrn} />
                    {ra.complete && <span className="fleche">→</span>}
                    {ra.complete && <Pastille niveau={ra.niveau} hrn={ra.hrn} />}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      <div className="bloc-detail">
        <header className="bloc-entete">
          <div>
            <div className="bloc-surtitre">
              OPÉRATION {n.operation} · {tache.operation || '?'} — TÂCHE {n.tache}
            </div>
            <h1>{tache.libelle || '(tâche sans nom)'}</h1>
            {tache.commentaire && <p className="aide">{tache.commentaire}</p>}
          </div>
          <div className="bloc-nav">
            <button disabled={index === 0} onClick={() => setChoisie(taches[index - 1].id)}>
              ◀ Précédente
            </button>
            <button disabled={index === taches.length - 1} onClick={() => setChoisie(taches[index + 1].id)}>
              Suivante ▶
            </button>
          </div>
        </header>

        <div className="grille grille-2">
          <label className="champ champ-large">
            <span className="champ-label">Situation dangereuse</span>
            <Zone valeur={an.situation} onChange={(v) => maj((x) => (x.situation = v))} />
          </label>
          <EvenementsRedoutes an={an} maj={maj} />
        </div>

        <div className="cotations">
          <CarteCotation
            titre="Cotation initiale"
            ref_={ref}
            cotation={an.initiale}
            resultat={initiale}
            onChange={(c) => maj((x) => (x.initiale = c))}
            forceP={an.forceP}
            justification={an.justificationForceP}
            onForceP={(p, j) =>
              maj((x) => {
                x.forceP = p;
                x.justificationForceP = j;
              })
            }
          />
          <CarteCotation
            titre="Cotation après mesures de protection"
            ref_={ref}
            cotation={an.apres}
            resultat={apres}
            onChange={(c) => maj((x) => (x.apres = c))}
            plInitial={initiale.pl}
            actions={
              <button className="discret" title="Partir de la cotation initiale" onClick={() => maj((x) => (x.apres = structuredClone(x.initiale)))}>
                Copier l'initiale
              </button>
            }
          />
        </div>
        <div className="mesures-grille">
          <label className="champ champ-large">
            <span className="champ-label">Dispositifs de protection préconisés et choisis</span>
            <Zone lignes={4} valeur={an.dispositifs} onChange={(v) => maj((x) => (x.dispositifs = v))} />
          </label>
          <label className="champ champ-large">
            <span className="champ-label">Solution retenue (dispositifs)</span>
            <Zone lignes={2} valeur={an.solutionDispositifs} onChange={(v) => maj((x) => (x.solutionDispositifs = v))} />
          </label>
          <label className="champ champ-large">
            <span className="champ-label">Mesures complémentaires de traitement du risque résiduel</span>
            <Zone lignes={4} valeur={an.mesures} onChange={(v) => maj((x) => (x.mesures = v))} />
          </label>
          <label className="champ champ-large">
            <span className="champ-label">Solution retenue (mesures)</span>
            <Zone lignes={2} valeur={an.solutionMesures} onChange={(v) => maj((x) => (x.solutionMesures = v))} />
          </label>
        </div>
      </div>
    </div>
  );
}

function EvenementsRedoutes({ an, maj }: { an: Analyse; maj: (fn: (an: Analyse) => void) => void }) {
  const { affaire, modifier } = useAffaireOuverte();
  const [saisie, setSaisie] = useState('');
  const evts = affaire.referentiel.evenements;
  const choisis = an.evenements.map((id) => evts.find((e) => e.id === id)).filter((e) => e !== undefined);
  const disponibles = evts.filter((e) => !an.evenements.includes(e.id));

  const ajouter = () => {
    const lib = saisie.trim();
    if (!lib) return;
    const existant = evts.find((e) => e.libelle.toLowerCase() === lib.toLowerCase());
    const id = existant?.id ?? nouvelId();
    modifier((a) => {
      // Un nouvel événement enrichit la Matrice ER de l'affaire : il apparaît aussitôt dans toutes les listes.
      if (!existant) a.referentiel.evenements.push({ id, libelle: lib });
    });
    maj((x) => {
      if (!x.evenements.includes(id)) x.evenements.push(id);
    });
    setSaisie('');
  };

  return (
    <div className="champ champ-large">
      <span className="champ-label">Événements redoutés (Matrice ER)</span>
      <div className="puces">
        {choisis.map((e) => (
          <span key={e.id} className="puce">
            {e.libelle}
            <button className="discret" title="Retirer" onClick={() => maj((x) => (x.evenements = x.evenements.filter((y) => y !== e.id)))}>
              ✕
            </button>
          </span>
        ))}
      </div>
      <div className="ajout">
        <input
          list="matrice-er"
          value={saisie}
          placeholder="Choisir ou taper un nouvel événement…"
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ajouter()}
        />
        <datalist id="matrice-er">
          {disponibles.map((e) => (
            <option key={e.id} value={e.libelle} />
          ))}
        </datalist>
        <button onClick={ajouter}>{evts.some((e) => e.libelle.toLowerCase() === saisie.trim().toLowerCase()) || !saisie.trim() ? 'Ajouter' : 'Créer et ajouter'}</button>
      </div>
    </div>
  );
}

function CarteCotation({
  titre,
  ref_: ref,
  cotation,
  resultat,
  onChange,
  forceP,
  justification,
  onForceP,
  plInitial,
  actions,
}: {
  titre: string;
  ref_: Referentiel;
  cotation: Cotation;
  resultat: ResultatCotation;
  onChange: (c: Cotation) => void;
  forceP?: 'P1' | 'P2' | null;
  justification?: string;
  onForceP?: (p: 'P1' | 'P2' | null, justification: string) => void;
  plInitial?: string | null;
  actions?: React.ReactNode;
}) {
  const ligne = (label: string, el: React.ReactNode) => (
    <label className="cot-ligne">
      <span>{label}</span>
      {el}
    </label>
  );
  const avec = (patch: Partial<Cotation>) => onChange({ ...cotation, ...patch });

  return (
    <div className="carte-cotation">
      <div className="carte-tete">
        <h3>{titre}</h3>
        {actions}
      </div>
      {ligne('Gravité', <Choix valeur={cotation.gravite} options={ref.gravites} onChange={(v) => avec({ gravite: v })} />)}
      {ligne('Fréquence', <Choix valeur={cotation.frequence} options={ref.frequences} onChange={(v) => avec({ frequence: v })} />)}
      {ref.facteurs.map((f, i) =>
        ligne(
          f.nom,
          <Choix
            key={f.id}
            valeur={cotation.evitement[i] ?? null}
            options={f.options}
            onChange={(v) => {
              const ev = [...cotation.evitement];
              ev[i] = v;
              avec({ evitement: ev });
            }}
          />,
        ),
      )}
      {ligne('Exposition', <Choix valeur={cotation.exposition} options={ref.expositions} onChange={(v) => avec({ exposition: v })} />)}

      <div className="resultat">
        <div>
          <span className="resultat-label">HRN</span>
          <Pastille niveau={resultat.niveau} hrn={resultat.hrn} />
        </div>
        {onForceP ? (
          <>
            <div>
              <span className="resultat-label">S · F · P</span>
              <strong>
                {resultat.s ?? '?'} · {resultat.f ?? '?'} · {resultat.p ?? '?'}
                {forceP && <em className="force"> (forcé)</em>}
              </strong>
            </div>
            <div>
              <span className="resultat-label">PLr · SIL</span>
              <strong>
                {resultat.pl ?? '?'} · {resultat.sil ?? '?'}
              </strong>
            </div>
          </>
        ) : (
          <div>
            <span className="resultat-label">PLr</span>
            <strong title="Le PLr reste celui de la cotation initiale">{plInitial ?? '?'} (initial)</strong>
          </div>
        )}
      </div>

      {onForceP && (
        <div className="force-p">
          <label className="cot-ligne">
            <span>P</span>
            <select value={forceP ?? ''} onChange={(e) => onForceP((e.target.value || null) as 'P1' | 'P2' | null, justification ?? '')}>
              <option value="">Calculé ({resultat.pCalcule ?? '?'})</option>
              <option value="P1">Forcer P1</option>
              <option value="P2">Forcer P2</option>
            </select>
          </label>
          {forceP && (
            <input
              className={justification?.trim() ? undefined : 'a-completer'}
              value={justification ?? ''}
              placeholder="Justification du forçage (obligatoire, reprise dans le rapport)"
              onChange={(e) => onForceP(forceP, e.target.value)}
            />
          )}
        </div>
      )}
    </div>
  );
}
