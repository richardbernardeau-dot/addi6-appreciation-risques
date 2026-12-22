import { useRef, useState } from 'react';
import { BoutonTheme } from './BoutonTheme';
import { nouvelId, nouvelleAffaire } from '../model/affaire';
import { enMethodeDte, NOMS_METHODES } from '../model/dte';
import type { Methode } from '../model/types';
import { useAffaire } from '../state';
import { enregistrerProfil, lireProfil } from '../model/profil';
import { CarteProfil } from './Profil';
import { DialogueRangement } from './Rangement';
import { creerDossierAffaire } from '../storage/rangement';
import type { Affaire } from '../model/types';
import { lireRecents, ouvrirFichier, ouvrirRecent, peutOuvrirRecents } from '../storage/fichier';


export function EcranMesAffaires() {
  const { ouvrir, afficherMessage } = useAffaire();
  const fichierImport = useRef<HTMLInputElement>(null);
  // Affaire en attente du choix Client / Fournisseur avant ouverture.
  const [rangement, setRangement] = useState<{ titre: string; affaire: Affaire; message?: string } | null>(null);
  const [importEnCours, setImportEnCours] = useState(false);

  const importer = async (f: File) => {
    setErreur(null);
    setImportEnCours(true);
    try {
      const { importerRev3 } = await import('../import/rev3Excel');
      const r = await importerRev3(await f.arrayBuffer(), f.name, redacteur);
      setRangement({
        titre: `Ranger « ${r.affaire.identification.machine || f.name} »`,
        affaire: r.affaire,
        message: `${r.nbBlocs} blocs repris de « ${f.name} ». ${r.remarques.join(' ')} Enregistre l'affaire pour créer son fichier .addi6ar.`,
      });
    } catch (e) {
      setErreur(`Import impossible : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setImportEnCours(false);
    }
  };
  const [erreur, setErreur] = useState<string | null>(null);
  const [redacteur, setRedacteur] = useState(() => lireProfil().redacteur);
  const [methode, setMethode] = useState<Methode>('iso12100');
  const [logo, setLogo] = useState(() => lireProfil().logo);
  const recents = lireRecents();
  const [premierLancement] = useState(() => {
    const p = lireProfil();
    return !p.societe.trim() && !p.redacteur.trim() && !p.logo;
  });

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
      {logo && <img src={logo} alt="Logo" className="logo-grand" />}
      <h1>Appréciation des risques EN ISO 12100</h1>
      <p className="aide version">Version {__VERSION__}</p>

      {premierLancement && (
        <div className="bienvenue">
          <strong>Bienvenue !</strong> Commence par régler <strong>ton profil</strong> ci-dessous : nom de ta société, ton nom (rédacteur), ton
          logo et, si tu veux, tes dossiers clients et fournisseurs. Ils sont repris sur toutes tes affaires et dans les exports PDF et Excel. Tout
          s'enregistre au fur et à mesure, et tu peux le modifier à tout moment depuis cette page.
        </div>
      )}
      <div className="cartes">
        <CarteProfil
          enAvant={premierLancement}
          onChange={(p) => {
            setRedacteur(p.redacteur);
            setLogo(p.logo);
          }}
        />
        <div className="carte">
          <h2>Nouvelle affaire</h2>
          <label className="champ">
            <span className="champ-label">Rédacteur</span>
            <input value={redacteur} onChange={(e) => setRedacteur(e.target.value)} />
          </label>
          <div className="champ">
            <span className="champ-label">Méthode de cotation</span>
            <div className="choix-methode">
              {(['iso12100', 'dte127'] as const).map((m) => (
                <label key={m}>
                  <input type="radio" name="methode" checked={methode === m} onChange={() => setMethode(m)} /> {NOMS_METHODES[m]}
                </label>
              ))}
            </div>
            <span className="aide">
              {methode === 'dte127'
                ? 'Score E × F × G, résiduel (E × F × G) ÷ Maîtrise, sans graphe PL. Choix définitif pour cette affaire.'
                : 'Gravité, fréquence, probabilité, HRN et PLr. Choix définitif pour cette affaire.'}
            </span>
          </div>
          <button
            className="principal"
            onClick={() => {
              enregistrerProfil({ ...lireProfil(), redacteur });
              const nouvelle = nouvelleAffaire(redacteur);
              if (methode === 'dte127') enMethodeDte(nouvelle, nouvelId);
              setRangement({ titre: 'Nouvelle affaire', affaire: nouvelle });
            }}
          >
            Créer
          </button>
        </div>

        <div className="carte">
          <h2>Ouvrir une affaire</h2>
          <p className="aide">Un fichier .addi6ar enregistré avec l'appli.</p>
          <button className="principal" onClick={() => tenter(async () => {
            const f = await ouvrirFichier();
            if (f) ouvrir(f);
          })}>
            Ouvrir…
          </button>
        </div>

        <div className="carte">
          <h2>Importer une analyse existante</h2>
          <p className="aide">
            Un classeur Excel (.xlsx) au format rev3 ou DTE-127 (la méthode est reconnue). L'appli crée une nouvelle affaire ; le classeur n'est pas modifié.
          </p>
          <input
            ref={fichierImport}
            type="file"
            accept=".xlsx,.xlsm"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importer(f);
            }}
          />
          <button className="principal" disabled={importEnCours} onClick={() => fichierImport.current?.click()}>
            {importEnCours ? 'Lecture du classeur…' : 'Importer un Excel…'}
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

      {rangement && (
        <DialogueRangement
          titre={rangement.titre}
          initial={{ type: rangement.affaire.identification.type, nom: rangement.affaire.identification.client, machine: rangement.affaire.identification.machine }}
          annuler={() => setRangement(null)}
          valider={(c) => {
            const a = rangement.affaire;
            if (c) {
              a.identification.type = c.type;
              a.identification.client = c.nom;
              a.identification.dossierMachine = c.machine;
              if (c.machine) a.identification.machine = c.machine;
            }
            const message = rangement.message;
            setRangement(null);
            ouvrir({ affaire: a, chemin: null });
            if (!c) {
              if (message) afficherMessage(message);
              return;
            }
            // Le dossier est créé tout de suite ; « Enregistrer » s'y ouvrira.
            void creerDossierAffaire(a).then((r) =>
              afficherMessage(
                `${'dossier' in r ? `Dossier prêt : ${r.dossier}. « Enregistrer » s'y ouvrira.` : r.erreur}${message ? ` — ${message}` : ''}`,
              ),
            );
          }}
        />
      )}
    </div>
  );
}
