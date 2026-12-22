import { aObtenir } from '../model/affaire';
import { useState } from 'react';
import { numerotation, sousEnsemblesOrdonnes, tachesDe } from '../model/affaire';
import { estDte } from '../model/dte';
import { niveauxMethode, resultatsTache } from '../model/resultats';
import { useAffaireOuverte } from '../state';
import { Aide, Pastille, Section, formatHRN } from './champs';

type Tri = 'data' | 'brut' | 'residuel';
type Etat = 'tous' | 'brut-a-coter' | 'residuel-a-coter' | 'complets';

export function EcranSynthese({ allerA }: { allerA: (sousEnsembleId: string, tacheId: string) => void }) {
  const { affaire } = useAffaireOuverte();
  const ref = affaire.referentiel;
  const dte = estDte(affaire);
  const mot = dte ? 'Score' : 'HRN';
  const niveaux = niveauxMethode(affaire);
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
      ...resultatsTache(affaire, t),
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
    const cle = (l: (typeof toutes)[number]) => (tri === 'brut' ? l.brut.valeur : l.res.valeur) ?? -1;
    lignes = [...lignes].sort((x, y) => cle(y) - cle(x));
  }

  // Répartition par niveau
  const repartition = niveaux.map((niv) => ({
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
    if (!l.brut.complete) alertes.push({ texte: `${nom} : cotation du risque ${dte ? 'initial' : 'brut'} incomplète.`, ...ici });
    if (l.brut.complete && !l.res.complete) alertes.push({ texte: `${nom} : cotation du risque résiduel non faite.`, ...ici });
    if (dte && !l.t.mode?.trim()) alertes.push({ texte: `${nom} : mode de marche non renseigné.`, ...ici });
    if (l.res.complete && !l.t.analyse.dispositifs.trim() && !l.t.analyse.mesures.trim())
      alertes.push({ texte: `${nom} : risque résiduel coté sans mesure décrite.`, ...ici });
    if (l.brut.valeur !== null && l.res.valeur !== null && l.res.valeur > l.brut.valeur)
      alertes.push({ texte: `${nom} : ${mot} résiduel plus élevé que le ${mot} ${dte ? 'initial' : 'brut'}.`, ...ici });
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
          <Chiffre valeur={`${nbBrut} / ${toutes.length}`} libelle={dte ? 'risques initiaux cotés' : 'risques bruts cotés'} />
          <Chiffre valeur={`${nbRes} / ${toutes.length}`} libelle="risques résiduels cotés" />
          <Chiffre valeur={docsRestants} libelle="documents à obtenir" />
          <Chiffre valeur={alertes.length} libelle="points à vérifier" />
        </div>
        <table className="tableau tableau-repartition">
          <thead>
            <tr>
              <th style={{ width: 170 }}>Niveau</th>
              <th>{dte ? 'Risque initial' : 'Risque brut'}</th>
              <th>Risque résiduel</th>
            </tr>
          </thead>
          <tbody>
            {repartition.map(({ niv, brut, res }) => (
              <tr key={niv.libelle}>
                <td>
                  <span className="pastille" style={{ background: niv.couleur, color: niv.texte }}>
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

      <Section titre={`Synthèse des ${dte ? 'scores' : 'HRN'}`}>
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
            <option value="">{dte ? 'Tous les niveaux initiaux' : 'Tous les niveaux bruts'}</option>
            {niveaux.map((n) => (
              <option key={n.libelle} value={n.libelle}>
                {n.libelle}
              </option>
            ))}
          </select>
          <select value={etat} onChange={(e) => setEtat(e.target.value as Etat)}>
            <option value="tous">Toutes les tâches</option>
            <option value="brut-a-coter">{dte ? 'Risque initial' : 'Risque brut'} à coter</option>
            <option value="residuel-a-coter">Risque résiduel à coter</option>
            <option value="complets">Cotations complètes</option>
          </select>
          <select value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
            <option value="data">Ordre de DATA</option>
            <option value="brut">{dte ? 'Score initial' : 'HRN brut'} décroissant</option>
            <option value="residuel">{mot} résiduel décroissant</option>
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
              {dte && <th>Mode</th>}
              <th>Tâche</th>
              <th>{dte ? 'Dommage possible' : 'Événements redoutés'}</th>
              <th>{dte ? 'Score initial' : 'HRN brut'}</th>
              {!dte && <th>PLr</th>}
              <th>{mot} résiduel</th>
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
                {dte && <td>{l.t.mode}</td>}
                <td>{l.t.libelle}</td>
                <td className="petit">
                  {l.t.analyse.evenements
                    .map((id) => ref.evenements.find((e) => e.id === id)?.libelle)
                    .filter(Boolean)
                    .join(', ')}
                </td>
                <td>
                  <Pastille niveau={l.brut.niveau} hrn={l.brut.valeur} />
                </td>
                {!dte && <td>{l.brut.pl ?? '?'}</td>}
                <td>
                  <Pastille niveau={l.res.niveau} hrn={l.res.valeur} />
                </td>
                <td className="numero">{reduction(l.brut.valeur, l.res.valeur)}</td>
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
