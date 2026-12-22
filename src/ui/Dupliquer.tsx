import { useState } from 'react';
import { dupliquerAffaire } from '../model/affaire';
import { lireProfil } from '../model/profil';
import { useAffaireOuverte } from '../state';
import { DialogueRangement } from './Rangement';

/**
 * « Dupliquer pour une autre machine » : enregistre d'abord l'original s'il a des modifications,
 * puis demande client et machine, et enregistre la copie dans son propre dossier.
 */
export function DialogueDupliquer({ fermer }: { fermer: () => void }) {
  const { affaire, chemin, modifie, enregistrer, dupliquer } = useAffaireOuverte();
  const [etape, setEtape] = useState<'original' | 'cible'>(modifie || !chemin ? 'original' : 'cible');
  const [occupe, setOccupe] = useState(false);
  const i = affaire.identification;

  if (etape === 'original')
    return (
      <div className="voile">
        <div className="dialogue">
          <h2>Dupliquer pour une autre machine</h2>
          <p>
            {chemin
              ? 'Des modifications de cette analyse ne sont pas encore enregistrées dans son fichier.'
              : 'Cette analyse n’a pas encore de fichier.'}{' '}
            Elle est d’abord enregistrée, pour que rien ne soit perdu, puis la copie est créée à part.
          </p>
          <div className="dialogue-actions">
            <button onClick={fermer}>Annuler</button>
            <button
              className="principal"
              disabled={occupe}
              onClick={async () => {
                setOccupe(true);
                const ok = await enregistrer();
                setOccupe(false);
                if (ok) setEtape('cible');
              }}
            >
              Enregistrer l’original et continuer
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <DialogueRangement
      titre="Dupliquer pour une autre machine"
      aide={`Tout est repris (sous-ensembles, tâches, cotations, mesures, photos). La copie repart à l’indice A avec un historique neuf et un numéro de machine vide. L’original « ${i.machine || 'sans désignation'} » n’est pas modifié.`}
      boutonValider="Créer la copie…"
      sansPlusTard
      initial={{ type: i.type, nom: i.client, machine: '' }}
      annuler={fermer}
      valider={async (c) => {
        if (!c) return;
        const copie = dupliquerAffaire(affaire, { type: c.type, client: c.nom, machine: c.machine }, lireProfil().redacteur?.trim() ?? '');
        if (await dupliquer(copie)) fermer();
      }}
    />
  );
}
