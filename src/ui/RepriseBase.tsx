import { useMemo, useState } from 'react';
import { arbre, cleLigne, principales, sansDoublons } from '../model/reprise';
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

  // Variantes d'une même tâche : un niveau supérieur coche la plus récente ; une seule variante par tâche.
  const princ = useMemo(() => principales(lignes), [lignes]);
  const variantes = useMemo(() => {
    const m = new Map<string, EntreeRetex[]>();
    for (const e of lignes) m.set(cleLigne(e), [...(m.get(cleLigne(e)) ?? []), e]);
    return m;
  }, [lignes]);

  const etat = (ls: EntreeRetex[]) => {
    const dispo = ls.filter((e) => !presentes.has(cleLigne(e)));
    const groupe = ls.length > 1;
    const taches = new Set(dispo.map(cleLigne));
    const couvertes = new Set(dispo.filter((e) => coches.has(e.id)).map(cleLigne));
    const tout = groupe ? taches.size > 0 && couvertes.size === taches.size : dispo.length > 0 && coches.has(dispo[0].id);
    return { dispo, groupe, tout, partiel: !tout && couvertes.size > 0 };
  };
  const basculer = (ls: EntreeRetex[]) => {
    const { dispo, groupe, tout } = etat(ls);
    const n = new Set(coches);
    if (tout) {
      for (const e of dispo) n.delete(e.id);
    } else
      for (const e of groupe ? dispo.filter((x) => princ.has(x) && !dispo.some((y) => cleLigne(y) === cleLigne(x) && n.has(y.id))) : dispo) {
        for (const v of variantes.get(cleLigne(e)) ?? []) n.delete(v.id);
        n.add(e.id);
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
          tâche déjà présente dans l'affaire n'est pas reprise une deuxième fois. Quand une tâche a plusieurs variantes (risques ou mesures
          différents), la plus récente est cochée : coche une autre variante pour la reprendre à sa place.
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
                    {g.operations.length} opération(s), {new Set(tousSe.map(cleLigne)).size} tâche(s)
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
                          <span className="petit">{new Set(o.lignes.map(cleLigne)).size} tâche(s)</span>
                        </div>
                        {ouverts.has(kop) &&
                          o.lignes.map((e) => {
                            const deja = presentes.has(cleLigne(e));
                            const vs = variantes.get(cleLigne(e)) ?? [e];
                            const details = [e.situation, e.evenements.join(', '), e.mesures || e.dispositifs].filter(Boolean).join(' · ');
                            return (
                              <div key={e.id} className="arbre-ligne arbre-niveau-3">
                                <label title={[e.situation, e.dispositifs, e.mesures].filter(Boolean).join('\n')}>
                                  {caseACocher([e])} {e.tache}
                                  {vs.length > 1 && (
                                    <span className="methode-badge">
                                      variante {vs.indexOf(e) + 1}/{vs.length}
                                    </span>
                                  )}
                                </label>
                                <span className="petit">{deja ? 'déjà dans l’affaire' : vs.length > 1 ? details : e.evenements.join(', ')}</span>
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
