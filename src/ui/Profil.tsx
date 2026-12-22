import { useRef, useState } from 'react';
import { enregistrerProfil, logoDepuisFichier, lireProfil, type Profil } from '../model/profil';
import { choisirDossier } from '../storage/rangement';
import { peutOuvrirRecents } from '../storage/fichier';

/** Carte « Mon profil » de la page d'accueil : société, logo et rédacteur de ce poste. */
export function CarteProfil({ onChange, enAvant = false }: { onChange: (p: Profil) => void; enAvant?: boolean }) {
  const [profil, setProfil] = useState<Profil>(lireProfil);
  const [erreur, setErreur] = useState<string | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  const maj = (p: Profil) => {
    setProfil(p);
    enregistrerProfil(p);
    onChange(p);
  };

  return (
    <div className={enAvant ? 'carte carte-profil carte-en-avant' : 'carte carte-profil'}>
      <h2>Mon profil (ce poste)</h2>
      <p className="aide">Repris sur les nouvelles affaires et dans les exports PDF et Excel. Sans logo, les exports n'en impriment aucun.</p>
      <div className="profil-grille">
        <label className="champ">
          <span className="champ-label">Société</span>
          <input value={profil.societe} placeholder="Nom de ta société" onChange={(e) => maj({ ...profil, societe: e.target.value })} />
        </label>
        <label className="champ">
          <span className="champ-label">Rédacteur</span>
          <input value={profil.redacteur} placeholder="Ex. : J. Martin" onChange={(e) => maj({ ...profil, redacteur: e.target.value })} />
        </label>
        <div className="profil-refs">
        <label className="champ">
          <span className="champ-label">Référence des documents (avec PLr)</span>
          <input value={profil.refDocument} onChange={(e) => maj({ ...profil, refDocument: e.target.value })} title="Reprise dans le cartouche et le nom des fichiers des nouvelles affaires EN ISO 12100 avec PLr" />
        </label>
        <label className="champ">
          <span className="champ-label">Référence des documents (sans PL)</span>
          <input value={profil.refDocumentDte} onChange={(e) => maj({ ...profil, refDocumentDte: e.target.value })} title="Reprise dans le cartouche et le nom des fichiers des nouvelles affaires « Sans PL, guide DTE-127 »" />
        </label>
        </div>
        <div className="champ profil-champ-logo">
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
      {peutOuvrirRecents() && (
        <div className="profil-grille profil-dossiers">
          {(
            [
              ['dossierClients', 'Dossier des affaires clients', 'Non réglé : clique sur Choisir…'],
              ['dossierFournisseurs', 'Dossier des affaires fournisseurs', 'Non réglé : clique sur Choisir…'],
            ] as const
          ).map(([cle, label, exemple]) => (
            <div key={cle} className="champ">
              <span className="champ-label">{label}</span>
              <div className="profil-logo">
                <span className={profil[cle] ? 'chemin-dossier' : 'aide'}>{profil[cle] || exemple}</span>
                <button
                  onClick={async () => {
                    const d = await choisirDossier(profil[cle]);
                    if (d) maj({ ...profil, [cle]: d });
                  }}
                >
                  Choisir…
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {erreur && <p className="erreur">{erreur}</p>}
    </div>
  );
}
