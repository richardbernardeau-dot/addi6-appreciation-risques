import { aObtenir } from '../model/affaire';
import { useState } from 'react';
import { numerotation, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { calculer } from '../model/cotation';
import { useAffaireOuverte } from '../state';
import { Aide, Pastille, Section, formatHRN } from './champs';

type Tri = 'data' | 'brut' | 'residuel';
type Etat = 'tous' | 'brut-a-coter' | 'residuel-a-coter' | 'complets';

export function EcranSynthese({ allerA }: { allerA: (sousEnsembleId: string, tacheId: string) => void }) {
  const { affaire } = useAffaireOuverte();
  const ref = affaire.referentiel;
  const num = numerotation(affaire);
  const [filtreSE, setFiltreSE] = useState('');
  const [filtreNiveau, setFiltreNiveau] = useState('');
  const [etat, setEtat] = useState<Etat>('tous');
  const [tri, setTri] = useState<Tri>('data');

  const toutes = sousEnsemblesOrdonnes(affaire).flatMap((se) =>
    tachesDe(affaire, se.id).map((t) => ({
      se,
      t,
      n: num.get(t.id)!,
      brut: calculer(ref, t.analyse.initiale, t.analyse.forceP),
      res: calculer(ref, t.analyse.apres),
    })),
  );

  let lignes = toutes.filter(
    (l) =>
      (!filtreSE || l.se.id === filtreSE) &&
      (!filtreNiveau || l.brut.niveau?.libelle === filtreNiveau) &&
      (etat === 'tous' ||
        (etat === 'brut-a-coter' && !l.brut.complete) ||
        (etat === 'residuel-a-coter' && l.brut.complete && !l.res.complete) ||
        (etat === 'complets' && l.brut.complete && l.res.complete)),
  );
  if (tri !== 'data') {
    const cle = (l: (typeof toutes)[number]) => (tri === 'brut' ? l.brut.hrn : l.res.hrn) ?? -1;
    lignes = [...lignes].sort((x, y) => cle(y) - cle(x));
  }

  // Répartition par niveau
  const repartition = ref.niveaux.map((niv) => ({
    niv,
    brut: toutes.filter((l) => l.brut.niveau?.libelle === niv.libelle).length,
    res: toutes.filter((l) => l.res.niveau?.libelle === niv.libelle).length,
  }));
  const max = Math.max(1, ...repartition.flatMap((r) => [r.brut, r.res]));
  const nbBrut = toutes.filter((l) => l.brut.complete).length;
  const nbRes = toutes.filter((l) => l.res.complete).length;
  const docsRestants = affaire.documentsManquants.filter(aObtenir).length;

  // Contrôles de cohérence
  const alertes: { texte: string; seId?: string; tacheId?: string }[] = [];
  for (const l of toutes) {
    const nom = `${l.se.nom} – tâche ${l.n.tache} « ${l.t.libelle || 'sans nom'} »`;
    const ici = { seId: l.se.id, tacheId: l.t.id };
    if (!l.t.libelle.trim()) alertes.push({ texte: `${nom} : libellé de tâche vide.`, ...ici });
    if (!l.t.operation.trim()) alertes.push({ texte: `${nom} : opération non renseignée.`, ...ici });
    if (!l.t.analyse.situation.trim()) alertes.push({ texte: `${nom} : situation dangereuse non décrite.`, ...ici });
    if (l.t.analyse.evenements.length === 0) alertes.push({ texte: `${nom} : aucun événement redouté.`, ...ici });
    if (!l.brut.complete) alertes.push({ texte: `${nom} : cotation du risque brut incomplète.`, ...ici });
    if (l.brut.complete && !l.res.complete) alertes.push({ texte: `${nom} : cotation du risque résiduel non faite.`, ...ici });
    if (l.res.complete && !l.t.analyse.dispositifs.trim() && !l.t.analyse.mesures.trim())
      alertes.push({ texte: `${nom} : risque résiduel coté sans mesure décrite.`, ...ici });
    if (l.brut.hrn !== null && l.res.hrn !== null && l.res.hrn > l.brut.hrn)
      alertes.push({ texte: `${nom} : HRN résiduel plus élevé que le HRN brut.`, ...ici });
    if (l.t.analyse.forceP && !l.t.analyse.justificationForceP.trim()) alertes.push({ texte: `${nom} : P forcé sans justification.`, ...ici });
  }
  for (const se of affaire.sousEnsembles)
    if (!se.autresRisques && tachesDe(affaire, se.id).length === 0) alertes.push({ texte: `${se.nom} : aucune tâche.` });
  const vues = new Map<string, { nom: string; libelle: string; n: number }>();
  for (const l of toutes) {
    const lib = l.t.libelle.trim();
    if (!lib) continue;
    const k = `${l.se.id}|${lib.toLowerCase()}`;
    const v = vues.get(k);
    if (v) v.n += 1;
    else vues.set(k, { nom: l.se.nom, libelle: lib, n: 1 });
  }
  for (const v of vues.values()) if (v.n > 1) alertes.push({ texte: `Tâche en double dans ${v.nom} : « ${v.libelle} » (${v.n} fois).` });

  return (
    <>
      <Section titre="Vue d'ensemble">
        <div className="chiffres">
          <Chiffre valeur={toutes.length} libelle="tâches analysées" />
          <Chiffre valeur={`${nbBrut} / ${toutes.length}`} libelle="risques bruts cotés" />
          <Chiffre valeur={`${nbRes} / ${toutes.length}`} libelle="risques résiduels cotés" />
          <Chiffre valeur={docsRestants} libelle="documents à obtenir" />
          <Chiffre valeur={alertes.length} libelle="points à vérifier" />
        </div>
        <table className="tableau tableau-repartition">
          <thead>
            <tr>
              <th style={{ width: 170 }}>Niveau</th>
              <th>Risque brut</th>
              <th>Risque résiduel</th>
            </tr>
          </thead>
          <tbody>
            {repartition.map(({ niv, brut, res }) => (
              <tr key={niv.libelle}>
                <td>
                  <span className="pastille" style={{ background: niv.couleur }}>
                    {niv.libelle}
                  </span>
                </td>
                <td>
                  <Barre n={brut} max={max} couleur={niv.couleur} />
                </td>
                <td>
                  <Barre n={res} max={max} couleur={niv.couleur} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section titre="Synthèse des HRN">
        <div className="filtres">
          <select value={filtreSE} onChange={(e) => setFiltreSE(e.target.value)}>
            <option value="">Tous les sous-ensembles</option>
            {sousEnsemblesOrdonnes(affaire).map((se) => (
              <option key={se.id} value={se.id}>
                {se.nom}
              </option>
            ))}
          </select>
          <select value={filtreNiveau} onChange={(e) => setFiltreNiveau(e.target.value)}>
            <option value="">Tous les niveaux bruts</option>
            {ref.niveaux.map((n) => (
              <option key={n.libelle} value={n.libelle}>
                {n.libelle}
              </option>
            ))}
          </select>
          <select value={etat} onChange={(e) => setEtat(e.target.value as Etat)}>
            <option value="tous">Toutes les tâches</option>
            <option value="brut-a-coter">Risque brut à coter</option>
            <option value="residuel-a-coter">Risque résiduel à coter</option>
            <option value="complets">Cotations complètes</option>
          </select>
          <select value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
            <option value="data">Ordre de DATA</option>
            <option value="brut">HRN brut décroissant</option>
            <option value="residuel">HRN résiduel décroissant</option>
          </select>
          <span className="numero">
            {lignes.length} tâche(s) sur {toutes.length}
          </span>
        </div>
        <table className="tableau">
          <thead>
            <tr>
              <th>Sous-ensemble</th>
              <th style={{ width: 50 }}>N°</th>
              <th>Opération</th>
              <th>Tâche</th>
              <th>Événements redoutés</th>
              <th>HRN brut</th>
              <th>PLr</th>
              <th>HRN résiduel</th>
              <th>Réduction</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.t.id} className="cliquable" title="Ouvrir le bloc" onClick={() => allerA(l.se.id, l.t.id)}>
                <td>{l.se.nom}</td>
                <td className="numero">
                  {l.n.operation}.{l.n.tache}
                </td>
                <td>{l.t.operation}</td>
                <td>{l.t.libelle}</td>
                <td className="petit">
                  {l.t.analyse.evenements
                    .map((id) => ref.evenements.find((e) => e.id === id)?.libelle)
                    .filter(Boolean)
                    .join(', ')}
                </td>
                <td>
                  <Pastille niveau={l.brut.niveau} hrn={l.brut.hrn} />
                </td>
                <td>{l.brut.pl ?? '?'}</td>
                <td>
                  <Pastille niveau={l.res.niveau} hrn={l.res.hrn} />
                </td>
                <td className="numero">{reduction(l.brut.hrn, l.res.hrn)}</td>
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
              <li key={i}>
                {a.seId && a.tacheId ? (
                  <button className="lien-alerte" onClick={() => allerA(a.seId!, a.tacheId!)}>
                    {a.texte}
                  </button>
                ) : (
                  a.texte
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

/** « −43 % » : baisse du HRN entre le risque brut et le risque résiduel. */
function reduction(brut: number | null, res: number | null): string {
  if (!brut || res === null) return '';
  const pct = 100 * (1 - res / brut);
  return `${pct >= 0 ? '−' : '+'}${formatHRN(Math.abs(pct))} %`;
}

function Chiffre({ valeur, libelle }: { valeur: number | string; libelle: string }) {
  return (
    <div className="chiffre">
      <strong>{valeur}</strong>
      <span>{libelle}</span>
    </div>
  );
}

function Barre({ n, max, couleur }: { n: number; max: number; couleur: string }) {
  return (
    <div className="barre-niveau">
      <div className="barre-niveau-remplie" style={{ width: `${(100 * n) / max}%`, background: couleur }} />
      <span>{n || ''}</span>
    </div>
  );
}
