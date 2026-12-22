import { useEffect, useState } from 'react';
import { dossierRacine, listerDossiers, nomDossier } from '../storage/rangement';

export interface ChoixRangement {
  type: 'client' | 'fournisseur';
  nom: string;
  /** Nom de la machine (désignation et sous-dossier), vide = dossier du client. */
  machine: string;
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
  aide,
  boutonValider = 'Valider',
  sansPlusTard = false,
}: {
  titre: string;
  /** Texte d'explication en tête du dialogue. */
  aide?: string;
  boutonValider?: string;
  /** Pas de bouton « Plus tard » et machine obligatoire (duplication). */
  sansPlusTard?: boolean;
  initial?: Partial<ChoixRangement>;
  valider: (c: ChoixRangement | null) => void;
  annuler: () => void;
}) {
  const [type, setType] = useState<'client' | 'fournisseur'>(initial?.type ?? 'client');
  const [nom, setNom] = useState(initial?.nom ?? '');
  const [machine, setMachine] = useState(initial?.machine ?? '');
  const [existants, setExistants] = useState<string[]>([]);
  const [machines, setMachines] = useState<string[]>([]);
  const racine = dossierRacine(type);
  const sep = racine.includes('\\') ? '\\' : '/';

  useEffect(() => {
    listerDossiers(racine).then(setExistants).catch(() => setExistants([]));
  }, [racine]);

  // Même nom qu'un dossier existant, à la casse près : on reprend l'orthographe du dossier.
  const nomFinal = existants.find((d) => d.toLowerCase() === nom.trim().toLowerCase()) ?? nom.trim();
  const nouveau = nomFinal && racine && !existants.includes(nomFinal);

  useEffect(() => {
    const n = nomDossier(nomFinal);
    if (!racine || !n) return setMachines([]);
    listerDossiers(`${racine}${sep}${n}`).then(setMachines).catch(() => setMachines([]));
  }, [racine, sep, nomFinal]);
  const machineFinale = machines.find((d) => d.toLowerCase() === machine.trim().toLowerCase()) ?? machine.trim();
  const dossierMachine = nomDossier(machineFinale);
  const machineNouvelle = dossierMachine && !machines.includes(dossierMachine);

  return (
    <div className="voile">
      <div className="dialogue">
        <h2>{titre}</h2>
        {aide && <p className="aide">{aide}</p>}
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
        <label className="champ">
          <span className="champ-label">{sansPlusTard ? 'Machine (nom de la nouvelle machine)' : 'Machine (facultatif)'}</span>
          <input list="machines-existantes" value={machine} onChange={(e) => setMachine(e.target.value)} placeholder="ex. BOBINEUSE N°6 ; vide = dossier du client" />
          <datalist id="machines-existantes">
            {machines.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </label>
        {machineFinale && dossierMachine !== machineFinale && <p className="aide">Caractères interdits par Windows remplacés : dossier « {dossierMachine} ».</p>}
        <p className="aide">
          {racine
            ? nomFinal
              ? `L'affaire sera proposée dans ${racine}${sep}${nomDossier(nomFinal)}${dossierMachine ? `${sep}${dossierMachine}` : ''}${nouveau || machineNouvelle ? ' (dossier créé à l’enregistrement)' : ''}.`
              : `${existants.length} dossier(s) dans ${racine}.`
            : `Dossier des ${type === 'client' ? 'clients' : 'fournisseurs'} non réglé dans « Mon profil » : tu choisiras le dossier à l'enregistrement.`}
        </p>
        <div className="dialogue-actions">
          <button onClick={annuler}>Annuler</button>
          {!sansPlusTard && <button onClick={() => valider(null)}>Plus tard</button>}
          <button className="principal" disabled={!nomFinal || (sansPlusTard && !machineFinale)} onClick={() => valider({ type, nom: nomFinal, machine: machineFinale })}>
            {boutonValider}
          </button>
        </div>
      </div>
    </div>
  );
}
