import { useRef, useState } from 'react';
import { enregistrerProfil, logoDepuisFichier, lireProfil, type Profil } from '../model/profil';

/** Carte « Mon profil » de la page d'accueil : société, logo et rédacteur de ce poste. */
export function CarteProfil({ onChange }: { onChange: (p: Profil) => void }) {
  const [profil, setProfil] = useState<Profil>(lireProfil);
  const [erreur, setErreur] = useState<string | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  const maj = (p: Profil) => {
    setProfil(p);
    enregistrerProfil(p);
    onChange(p);
  };

  return (
    <div className="carte carte-profil">
      <h2>Mon profil (ce poste)</h2>
      <p className="aide">Repris sur les nouvelles affaires et dans les exports PDF et Excel. Sans logo, les exports n'en impriment aucun.</p>
      <div className="profil-grille">
        <label className="champ">
          <span className="champ-label">Société</span>
          <input value={profil.societe} onChange={(e) => maj({ ...profil, societe: e.target.value })} />
        </label>
        <label className="champ">
          <span className="champ-label">Rédacteur</span>
          <input value={profil.redacteur} onChange={(e) => maj({ ...profil, redacteur: e.target.value })} />
        </label>
        <div className="champ">
          <span className="champ-label">Logo des documents</span>
          <div className="profil-logo">
            {profil.logo ? <img src={profil.logo} alt="Logo" /> : <span className="aide">Aucun logo</span>}
            <input
              ref={fichier}
              type="file"
              accept="image/png,image/jpeg"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try {
                  setErreur(null);
                  maj({ ...profil, logo: await logoDepuisFichier(f) });
                } catch (err) {
                  setErreur(String(err instanceof Error ? err.message : err));
                }
              }}
            />
            <button onClick={() => fichier.current?.click()}>{profil.logo ? 'Changer…' : 'Choisir une image…'}</button>
            {profil.logo && (
              <button className="discret" onClick={() => maj({ ...profil, logo: '' })}>
                Retirer
              </button>
            )}
          </div>
        </div>
      </div>
      {erreur && <p className="erreur">{erreur}</p>}
    </div>
  );
}
