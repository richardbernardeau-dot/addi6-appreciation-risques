import { useState } from 'react';
import { BoutonTheme } from './BoutonTheme';
import { nouvelleAffaire } from '../model/affaire';
import { useAffaire } from '../state';
import { lireRecents, ouvrirFichier, ouvrirRecent, peutOuvrirRecents } from '../storage/fichier';

const CLE_REDACTEUR = 'addi6ar.redacteur';

export function EcranMesAffaires() {
  const { ouvrir } = useAffaire();
  const [erreur, setErreur] = useState<string | null>(null);
  const [redacteur, setRedacteur] = useState(() => localStorage.getItem(CLE_REDACTEUR) ?? 'R. BERNARDEAU');
  const recents = lireRecents();

  const tenter = async (fn: () => Promise<void>) => {
    setErreur(null);
    try {
      await fn();
    } catch (e) {
      setErreur(String(e instanceof Error ? e.message : e));
    }
  };

  return (
    <div className="mes-affaires">
      <div className="theme-coin">
        <BoutonTheme />
      </div>
      <img src="/logo-addi6.png" alt="ADDI6" className="logo-grand" />
      <h1>Appréciation des risques EN ISO 12100</h1>

      <div className="cartes">
        <div className="carte">
          <h2>Nouvelle affaire</h2>
          <label className="champ">
            <span className="champ-label">Rédacteur</span>
            <input value={redacteur} onChange={(e) => setRedacteur(e.target.value)} />
          </label>
          <button
            className="principal"
            onClick={() => {
              localStorage.setItem(CLE_REDACTEUR, redacteur);
              ouvrir({ affaire: nouvelleAffaire(redacteur), chemin: null });
            }}
          >
            Créer
          </button>
        </div>

        <div className="carte">
          <h2>Ouvrir une affaire</h2>
          <p className="aide">Un fichier .addi6ar de ton dossier CONFORMITE.</p>
          <button className="principal" onClick={() => tenter(async () => {
            const f = await ouvrirFichier();
            if (f) ouvrir(f);
          })}>
            Ouvrir…
          </button>
        </div>
      </div>

      {peutOuvrirRecents() && recents.length > 0 && (
        <div className="recents">
          <h2>Affaires récentes</h2>
          <ul>
            {recents.map((r) => (
              <li key={r.chemin}>
                <button className="lien" onClick={() => tenter(async () => ouvrir(await ouvrirRecent(r.chemin)))}>
                  <strong>{r.titre}</strong>
                  <span>{r.chemin}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {erreur && <p className="erreur">{erreur}</p>}
    </div>
  );
}
