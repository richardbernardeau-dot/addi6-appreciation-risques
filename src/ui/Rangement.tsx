import { useEffect, useState } from 'react';
import { dossierRacine, listerDossiers } from '../storage/rangement';

export interface ChoixRangement {
  type: 'client' | 'fournisseur';
  nom: string;
}

/**
 * Client ou fournisseur, et son nom (dossier existant ou nouveau).
 * Sert à remplir la page d'accueil et à ouvrir « Enregistrer sous » dans le bon dossier.
 */
export function DialogueRangement({
  titre,
  initial,
  valider,
  annuler,
}: {
  titre: string;
  initial?: Partial<ChoixRangement>;
  valider: (c: ChoixRangement | null) => void;
  annuler: () => void;
}) {
  const [type, setType] = useState<'client' | 'fournisseur'>(initial?.type ?? 'client');
  const [nom, setNom] = useState(initial?.nom ?? '');
  const [existants, setExistants] = useState<string[]>([]);
  const racine = dossierRacine(type);

  useEffect(() => {
    listerDossiers(racine).then(setExistants).catch(() => setExistants([]));
  }, [racine]);

  // Même nom qu'un dossier existant, à la casse près : on reprend l'orthographe du dossier.
  const nomFinal = existants.find((d) => d.toLowerCase() === nom.trim().toLowerCase()) ?? nom.trim();
  const nouveau = nomFinal && racine && !existants.includes(nomFinal);

  return (
    <div className="voile">
      <div className="dialogue">
        <h2>{titre}</h2>
        <div className="choix-type">
          {(['client', 'fournisseur'] as const).map((t) => (
            <label key={t}>
              <input type="radio" checked={type === t} onChange={() => setType(t)} /> {t === 'client' ? 'Client' : 'Fournisseur'}
            </label>
          ))}
        </div>
        <label className="champ">
          <span className="champ-label">{type === 'client' ? 'Nom du client' : 'Nom du fournisseur'}</span>
          <input list="dossiers-existants" value={nom} autoFocus onChange={(e) => setNom(e.target.value)} placeholder="Choisir dans la liste ou taper un nouveau nom" />
          <datalist id="dossiers-existants">
            {existants.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </label>
        <p className="aide">
          {racine
            ? nomFinal
              ? `L'affaire sera proposée dans ${racine}\\${nomFinal}${nouveau ? ' (nouveau dossier)' : ''}.`
              : `${existants.length} dossier(s) dans ${racine}.`
            : `Dossier des ${type === 'client' ? 'clients' : 'fournisseurs'} non réglé dans « Mon profil » : tu choisiras le dossier à l'enregistrement.`}
        </p>
        <div className="dialogue-actions">
          <button onClick={annuler}>Annuler</button>
          <button onClick={() => valider(null)}>Plus tard</button>
          <button className="principal" disabled={!nomFinal} onClick={() => valider({ type, nom: nomFinal })}>
            Valider
          </button>
        </div>
      </div>
    </div>
  );
}
