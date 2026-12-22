import { estDte, tacheCotee } from './model/dte';
import { lireProfil } from './model/profil';
import { aObtenir } from './model/affaire';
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
import { EcranDocumentsManquants } from './ui/DocumentsManquants';
import { EcranReferentiel } from './ui/Referentiel';
import { EcranExports } from './ui/Exports';
import { EcranRetex } from './ui/Retex';
import { EcranAnnexePhotos } from './ui/AnnexePhotos';
import { DialogueNouvelleVersion } from './ui/NouvelleVersion';
import { DialogueDupliquer } from './ui/Dupliquer';
import { demander } from './ui/demander';
import { BoutonTheme } from './ui/BoutonTheme';

type Vue =
  | { ecran: 'accueil' | 'descriptif' | 'sous-ensembles' | 'taches' | 'synthese' | 'documents' | 'referentiel' | 'exports' | 'retex' | 'photos' }
  | { ecran: 'analyse'; sousEnsembleId: string; tacheId?: string };

export function App() {
  const { affaire, chemin, modifie, message, enregistrer, fermer } = useAffaire();
  const [vue, setVue] = useState<Vue>({ ecran: 'accueil' });
  const [versionOuverte, setVersionOuverte] = useState(false);
  const [duplicationOuverte, setDuplicationOuverte] = useState(false);

  if (!affaire) return <EcranMesAffaires />;

  const ses = sousEnsemblesOrdonnes(affaire);
  const nbPhotos = affaire.taches.reduce((n, t) => n + (t.analyse.photos?.length ?? 0), 0);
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
        {lireProfil().logo && <img src={lireProfil().logo} alt="Logo" className="logo" />}
        <div className="barre-titre">
          <strong>
            {titreAffaire(affaire)}
            {estDte(affaire) && <span className="methode-badge">Sans PL · DTE-127</span>}
          </strong>
          <span className="barre-sous">
            Indice {affaire.identification.indice} · {chemin ?? 'pas encore enregistrée'} · appli v{__VERSION__}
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
          <button onClick={() => setDuplicationOuverte(true)} title="Copie de cette analyse pour une machine identique, dans son propre dossier">
            Dupliquer…
          </button>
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
          const aCoter = taches.filter((t) => !tacheCotee(affaire, t, (x) => calculer(affaire.referentiel, x.analyse.initiale, x.analyse.forceP).complete)).length;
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
        {lien({ ecran: 'documents' }, `Documents manquants${affaire.documentsManquants.some(aObtenir) ? ` (${affaire.documentsManquants.filter(aObtenir).length})` : ''}`)}
        {lien({ ecran: 'photos' }, `Annexe photos${nbPhotos ? ` (${nbPhotos})` : ''}`)}
        {lien({ ecran: 'exports' }, 'Exports PDF et Excel')}
        {lien({ ecran: 'retex' }, "Retour d'expérience")}
        <div className="nav-groupe">Paramètres</div>
        {lien({ ecran: 'referentiel' }, estDte(affaire) ? 'Critères et dommages possibles' : 'Référentiel et Matrice ER')}
      </nav>

      <main className="contenu">
        {ecran === 'accueil' && <EcranPageAccueil />}
        {ecran === 'descriptif' && <EcranDescriptif />}
        {ecran === 'sous-ensembles' && <EcranSousEnsembles />}
        {ecran === 'taches' && <EcranTaches />}
        {ecran === 'synthese' && <EcranSynthese allerA={(id, tacheId) => setVue({ ecran: 'analyse', sousEnsembleId: id, tacheId })} />}
        {ecran === 'documents' && <EcranDocumentsManquants />}
        {ecran === 'referentiel' && <EcranReferentiel />}
        {ecran === 'exports' && <EcranExports />}
        {ecran === 'retex' && <EcranRetex />}
        {ecran === 'photos' && <EcranAnnexePhotos allerA={(id, tacheId) => setVue({ ecran: 'analyse', sousEnsembleId: id, tacheId })} />}
        {vueAnalyse && <EcranAnalyse key={`${vueAnalyse.sousEnsembleId}-${vueAnalyse.tacheId ?? ''}`} sousEnsembleId={vueAnalyse.sousEnsembleId} tacheInitiale={vueAnalyse.tacheId} />}
      </main>

      {message && <div className="message">{message}</div>}
      {versionOuverte && <DialogueNouvelleVersion fermer={() => setVersionOuverte(false)} />}
      {duplicationOuverte && <DialogueDupliquer fermer={() => setDuplicationOuverte(false)} />}
    </div>
  );
}
