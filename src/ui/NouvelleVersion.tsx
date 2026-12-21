import { useState } from 'react';
import { useAffaireOuverte } from '../state';

/** A → B, B → C… ; un indice numérique est incrémenté. */
export function indiceSuivant(indice: string): string {
  const t = indice.trim();
  if (/^\d+$/.test(t)) return String(Number(t) + 1);
  if (/^[A-Y]$/i.test(t)) return String.fromCharCode(t.toUpperCase().charCodeAt(0) + 1);
  return t ? `${t}+` : 'A';
}

export function DialogueNouvelleVersion({ fermer }: { fermer: () => void }) {
  const { affaire, chemin, nouvelleVersion } = useAffaireOuverte();
  const [indice, setIndice] = useState(indiceSuivant(affaire.identification.indice));
  const [motif, setMotif] = useState('');

  return (
    <div className="voile" onClick={fermer}>
      <div className="dialogue" onClick={(e) => e.stopPropagation()}>
        <h2>Nouvelle version</h2>
        <p className="aide">
          {chemin
            ? 'Le fichier actuel est copié dans le sous-dossier « archives », puis la nouvelle version est enregistrée sous un nom daté dans le même dossier.'
            : "L'affaire n'a pas encore de fichier : tu choisiras où l'enregistrer."}
        </p>
        <label className="champ">
          <span className="champ-label">Nouvel indice</span>
          <input value={indice} onChange={(e) => setIndice(e.target.value)} />
        </label>
        <label className="champ">
          <span className="champ-label">Motif</span>
          <input value={motif} autoFocus onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : retour client, cotation après mesures" />
        </label>
        <div className="dialogue-actions">
          <button onClick={fermer}>Annuler</button>
          <button
            className="principal"
            disabled={!indice.trim()}
            onClick={async () => {
              await nouvelleVersion(indice.trim(), motif.trim());
              fermer();
            }}
          >
            Créer la version {indice}
          </button>
        </div>
      </div>
    </div>
  );
}
