import { useState } from 'react';
import { sousEnsemblesOrdonnes, tachesDe } from './model/affaire';
import { calculer } from './model/cotation';
import { titreAffaire, useAffaire } from './state';
import { EcranAnalyse } from './ui/Analyse';
import { EcranDescriptif } from './ui/Descriptif';
import { EcranMesAffaires } from './ui/MesAffaires';
import { EcranPageAccueil } from './ui/PageAccueil';
import { EcranSousEnsembles } from './ui/SousEnsembles';
import { EcranSynthese } from './ui/Synthese';
import { EcranTaches } from './ui/Taches';
import { DialogueNouvelleVersion } from './ui/NouvelleVersion';
import { demander } from './ui/demander';
import { BoutonTheme } from './ui/BoutonTheme';

type Vue = { ecran: 'accueil' | 'descriptif' | 'sous-ensembles' | 'taches' | 'synthese' } | { ecran: 'analyse'; sousEnsembleId: string };

export function App() {
  const { affaire, chemin, modifie, message, enregistrer, fermer } = useAffaire();
  const [vue, setVue] = useState<Vue>({ ecran: 'accueil' });
  const [versionOuverte, setVersionOuverte] = useState(false);

  if (!affaire) return <EcranMesAffaires />;

  const ses = sousEnsemblesOrdonnes(affaire);
  const vueAnalyse = vue.ecran === 'analyse' && ses.some((s) => s.id === vue.sousEnsembleId) ? vue : null;
  const ecran = vue.ecran === 'analyse' && !vueAnalyse ? 'accueil' : vue.ecran;

  const lien = (v: Vue, libelle: string, etape?: string) => {
    const actif = v.ecran === ecran && (v.ecran !== 'analyse' || (vueAnalyse && v.sousEnsembleId === vueAnalyse.sousEnsembleId));
    return (
      <button className={actif ? 'nav-lien actif' : 'nav-lien'} onClick={() => setVue(v)}>
        {etape && <span className="nav-etape">{etape}</span>}
        {libelle}
      </button>
    );
  };

  return (
    <div className="appli">
      <header className="barre">
        <img src="/logo-addi6.png" alt="ADDI6" className="logo" />
        <div className="barre-titre">
          <strong>{titreAffaire(affaire)}</strong>
          <span className="barre-sous">
            Indice {affaire.identification.indice} · {chemin ?? 'pas encore enregistrée'}
          </span>
        </div>
        <div className="barre-actions">
          <BoutonTheme />
          <span className={modifie ? 'etat etat-modifie' : 'etat'}>{modifie ? 'Modifications non enregistrées' : 'Enregistré'}</span>
          <button className="principal" onClick={() => void enregistrer()} title="Ctrl+S">
            Enregistrer
          </button>
          <button onClick={() => void enregistrer(true)}>Enregistrer sous…</button>
          <button onClick={() => setVersionOuverte(true)}>Nouvelle version</button>
          <button
            onClick={async () => {
              if (!modifie || (await demander('Des modifications ne sont pas enregistrées dans le fichier. Fermer quand même ?'))) fermer();
            }}
          >
            Fermer
          </button>
        </div>
      </header>

      <nav className="nav">
        {lien({ ecran: 'accueil' }, "Page d'accueil")}
        {lien({ ecran: 'descriptif' }, 'Descriptif et limites')}
        {lien({ ecran: 'sous-ensembles' }, 'Sous-ensembles', '1')}
        {lien({ ecran: 'taches' }, 'Opérations et tâches', '2')}
        <div className="nav-groupe">Analyse</div>
        {ses.map((se) => {
          const taches = tachesDe(affaire, se.id);
          const aCoter = taches.filter((t) => !calculer(affaire.referentiel, t.analyse.initiale, t.analyse.forceP).complete).length;
          return (
            <div key={se.id}>
              {lien(
                { ecran: 'analyse', sousEnsembleId: se.id },
                `${se.nom} (${taches.length})${aCoter ? ` · ${aCoter} à coter` : ''}`,
                '3',
              )}
            </div>
          );
        })}
        <div className="nav-groupe">Résultats</div>
        {lien({ ecran: 'synthese' }, 'Synthèse des risques')}
      </nav>

      <main className="contenu">
        {ecran === 'accueil' && <EcranPageAccueil />}
        {ecran === 'descriptif' && <EcranDescriptif />}
        {ecran === 'sous-ensembles' && <EcranSousEnsembles />}
        {ecran === 'taches' && <EcranTaches />}
        {ecran === 'synthese' && <EcranSynthese allerA={(id) => setVue({ ecran: 'analyse', sousEnsembleId: id })} />}
        {vueAnalyse && <EcranAnalyse key={vueAnalyse.sousEnsembleId} sousEnsembleId={vueAnalyse.sousEnsembleId} />}
      </main>

      {message && <div className="message">{message}</div>}
      {versionOuverte && <DialogueNouvelleVersion fermer={() => setVersionOuverte(false)} />}
    </div>
  );
}
