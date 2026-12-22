import { useMemo, useState } from 'react';
import { arbre, cleLigne, sansDoublons } from '../model/reprise';
import { mots, type BaseRetex, type EntreeRetex } from '../model/retex';
import type { Affaire } from '../model/types';

const TOUTES = '__toutes__';

/** Type de machine de la base le plus proche de la désignation de l'affaire. */
function machineProche(machines: string[], designation: string): string {
  const m = mots(designation);
  let meilleure = TOUTES;
  let score = 0;
  for (const x of machines) {
    const mx = mots(x);
    const s = [...mx].filter((w) => m.has(w)).length / Math.max(1, mx.size);
    if (s > score) {
      score = s;
      meilleure = x;
    }
  }
  return meilleure;
}

/**
 * Reprendre un découpage depuis la base : type de machine, puis arborescence
 * sous-ensemble › opération › tâche à cocher. Cocher un niveau coche tout ce qu'il contient.
 */
export function DialogueRepriseBase({
  base,
  affaire,
  reprendre,
  fermer,
}: {
  base: BaseRetex;
  affaire: Affaire;
  reprendre: (lignes: EntreeRetex[]) => void;
  fermer: () => void;
}) {
  const machines = useMemo(() => [...new Set(base.entrees.map((e) => e.machine.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [base]);
  const [machine, setMachine] = useState(() => machineProche(machines, affaire.identification.machine));
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());

  const lignes = useMemo(() => sansDoublons(base.entrees.filter((e) => machine === TOUTES || e.machine.trim() === machine)), [base, machine]);
  const groupes = useMemo(() => arbre(lignes), [lignes]);

  // Tâches déjà dans l'affaire (même sous-ensemble, opération, tâche) : non cochables.
  const presentes = useMemo(() => {
    const s = new Set<string>();
    for (const t of affaire.taches) {
      const se = affaire.sousEnsembles.find((x) => x.id === t.sousEnsembleId);
      if (se) s.add(cleLigne({ sousEnsemble: se.autresRisques ? 'AUTRES RISQUES' : se.nom, operation: t.operation, tache: t.libelle }));
    }
    return s;
  }, [affaire]);

  const etat = (ls: EntreeRetex[]) => {
    const dispo = ls.filter((e) => !presentes.has(cleLigne(e)));
    const n = dispo.filter((e) => coches.has(e.id)).length;
    return { dispo, tout: dispo.length > 0 && n === dispo.length, partiel: n > 0 && n < dispo.length };
  };
  const basculer = (ls: EntreeRetex[]) => {
    const { dispo, tout } = etat(ls);
    const n = new Set(coches);
    for (const e of dispo) {
      if (tout) n.delete(e.id);
      else n.add(e.id);
    }
    setCoches(n);
  };
  const ouvrir = (k: string) => {
    const n = new Set(ouverts);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    setOuverts(n);
  };

  const caseACocher = (ls: EntreeRetex[]) => {
    const { dispo, tout, partiel } = etat(ls);
    return (
      <input
        type="checkbox"
        disabled={!dispo.length}
        checked={tout}
        ref={(el) => {
          if (el) el.indeterminate = partiel;
        }}
        onChange={() => basculer(ls)}
      />
    );
  };

  const choisies = lignes.filter((e) => coches.has(e.id));

  return (
    <div className="voile">
      <div className="dialogue dialogue-large">
        <h2>Reprendre un découpage depuis ma base</h2>
        <p className="aide">
          Coche les sous-ensembles, opérations ou tâches à reprendre (cocher un niveau coche tout ce qu'il contient). L'appli crée les
          sous-ensembles qui manquent et ajoute les tâches avec leur situation, leurs événements et leurs mesures. La cotation reste à faire. Une
          tâche déjà présente dans l'affaire n'est pas reprise une deuxième fois.
        </p>
        <label className="champ" style={{ maxWidth: 480 }}>
          <span className="champ-label">Type de machine</span>
          <select
            value={machine}
            onChange={(e) => {
              setMachine(e.target.value);
              setCoches(new Set());
            }}
          >
            <option value={TOUTES}>Toutes les machines ({sansDoublons(base.entrees).length} lignes)</option>
            {machines.map((m) => (
              <option key={m} value={m}>
                {m} ({sansDoublons(base.entrees.filter((e) => e.machine.trim() === m)).length} lignes)
              </option>
            ))}
          </select>
        </label>
        <div className="liste-recherche arbre">
          {!base.entrees.length && <p className="aide">Ta base est vide : verse d'abord une affaire depuis « Retour d'expérience ».</p>}
          {groupes.map((g) => {
            const kse = `se|${g.sousEnsemble}`;
            const tousSe = g.operations.flatMap((o) => o.lignes);
            return (
              <div key={kse} className="arbre-se">
                <div className="arbre-ligne arbre-niveau-1">
                  <button className="discret" onClick={() => ouvrir(kse)}>
                    {ouverts.has(kse) ? '▾' : '▸'}
                  </button>
                  <label>
                    {caseACocher(tousSe)} <strong>{g.sousEnsemble}</strong>
                  </label>
                  <span className="petit">
                    {g.operations.length} opération(s), {tousSe.length} tâche(s)
                  </span>
                </div>
                {ouverts.has(kse) &&
                  g.operations.map((o) => {
                    const kop = `${kse}|${o.operation}`;
                    return (
                      <div key={kop}>
                        <div className="arbre-ligne arbre-niveau-2">
                          <button className="discret" onClick={() => ouvrir(kop)}>
                            {ouverts.has(kop) ? '▾' : '▸'}
                          </button>
                          <label>
                            {caseACocher(o.lignes)} {o.operation || '?'}
                          </label>
                          <span className="petit">{o.lignes.length} tâche(s)</span>
                        </div>
                        {ouverts.has(kop) &&
                          o.lignes.map((e) => {
                            const deja = presentes.has(cleLigne(e));
                            return (
                              <div key={e.id} className="arbre-ligne arbre-niveau-3">
                                <label title={e.situation}>
                                  {caseACocher([e])} {e.tache}
                                </label>
                                <span className="petit">{deja ? 'déjà dans l’affaire' : e.evenements.join(', ')}</span>
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
              </div>
            );
          })}
        </div>
        <div className="dialogue-actions">
          <span className="petit">{choisies.length} tâche(s) choisie(s)</span>
          <button onClick={fermer}>Fermer</button>
          <button className="principal" disabled={!choisies.length} onClick={() => reprendre(choisies)}>
            Reprendre {choisies.length} tâche(s)
          </button>
        </div>
      </div>
    </div>
  );
}
