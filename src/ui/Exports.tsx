import { useState } from 'react';
import { nomFichierDate } from '../model/affaire';
import { enregistrerExport } from '../export/commun';
import { tousLesBlocs } from '../export/donnees';
import { useAffaireOuverte } from '../state';
import { Aide, Section } from './champs';

export function EcranExports() {
  const { affaire, chemin, afficherMessage } = useAffaireOuverte();
  const [enCours, setEnCours] = useState<'pdf' | 'xlsx' | null>(null);
  const blocs = tousLesBlocs(affaire);
  const brutsACoter = blocs.filter((b) => !b.brut.complete).length;
  const residuelsACoter = blocs.filter((b) => b.brut.complete && !b.residuel.complete).length;
  const nom = nomFichierDate(affaire);

  const exporter = async (ext: 'pdf' | 'xlsx') => {
    setEnCours(ext);
    try {
      const base64 =
        ext === 'pdf'
          ? await (await import('../export/pdf')).genererPdf(affaire, `${nom}.pdf`)
          : await (await import('../export/excel')).genererExcel(affaire);
      const c = await enregistrerExport(base64, nom, ext, chemin);
      if (c) afficherMessage(`Export enregistré : ${c}`);
    } catch (e) {
      afficherMessage(`Export impossible : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      <Section titre="Exports de l'appréciation des risques">
        <Aide>
          Les exports reprennent l'affaire telle qu'elle est à l'écran, avec les mêmes numéros et les mêmes cotations. Ils sont proposés à côté du
          fichier d'affaire, sous le nom daté <strong>{nom}</strong>. Le fichier d'affaire reste la référence : refais l'export après chaque modification.
        </Aide>
        {(brutsACoter > 0 || residuelsACoter > 0) && (
          <p className="lien-alerte">
            À noter avant d'exporter : {brutsACoter > 0 && `${brutsACoter} risque(s) brut(s) à coter`}
            {brutsACoter > 0 && residuelsACoter > 0 && ', '}
            {residuelsACoter > 0 && `${residuelsACoter} risque(s) résiduel(s) à coter`}. Ils apparaîtront « À coter ».
          </p>
        )}
        <div className="cartes-export">
          <div className="carte-export">
            <h3>Rapport PDF (A3 paysage)</h3>
            <p>
              Page de garde avec l'historique des indices, descriptif et limites, méthode de cotation, synthèse des HRN, un chapitre par sous-ensemble
              (un bloc par tâche : cotation du risque brut, situation, événements, mesures, cotation du risque résiduel), documents manquants D1, D2…
            </p>
            <button className="principal" disabled={enCours !== null} onClick={() => void exporter('pdf')}>
              {enCours === 'pdf' ? 'Création du PDF…' : 'Exporter en PDF'}
            </button>
          </div>
          <div className="carte-export">
            <h3>Classeur Excel (forme rev3)</h3>
            <p>
              Page ACCUEIL, DESCRIPTIF, Synthèse RISQUES, un onglet par sous-ensemble avec les blocs de tâches et la cotation après mesures, Reference
              Tables, Matrice ER, DATA et Documents manquants. Les valeurs sont figées : la saisie se fait dans l'appli.
            </p>
            <button className="principal" disabled={enCours !== null} onClick={() => void exporter('xlsx')}>
              {enCours === 'xlsx' ? 'Création du classeur…' : 'Exporter en Excel'}
            </button>
          </div>
        </div>
      </Section>
    </>
  );
}
