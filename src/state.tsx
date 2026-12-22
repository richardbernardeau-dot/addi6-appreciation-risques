import { produce, type Draft } from 'immer';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { aujourdhui, nomFichierDate, nouvelId } from './model/affaire';
import type { Affaire } from './model/types';
import {
  ajouterRecent,
  effacerSauvegardeAuto,
  enregistrerFichier,
  enregistrerNouvelleVersion,
  lireSauvegardeAuto,
  sauvegardeAuto,
  type FichierOuvert,
} from './storage/fichier';
import { estTauri } from './storage/fichier';

interface EtatAffaire {
  affaire: Affaire | null;
  chemin: string | null;
  /** Des modifications ne sont pas encore écrites dans le fichier. */
  modifie: boolean;
  message: string | null;
  modifier: (fn: (a: Draft<Affaire>) => void) => void;
  ouvrir: (f: FichierOuvert) => void;
  fermer: () => void;
  /** true si le fichier a bien été écrit. */
  enregistrer: (sous?: boolean) => Promise<boolean>;
  /** Enregistre la copie (« Enregistrer sous ») puis l'ouvre ; l'original reste ouvert si on annule. */
  dupliquer: (copie: Affaire) => Promise<boolean>;
  nouvelleVersion: (indice: string, motif: string) => Promise<void>;
  afficherMessage: (m: string) => void;
}

const Contexte = createContext<EtatAffaire | null>(null);

export function useAffaire(): EtatAffaire {
  const c = useContext(Contexte);
  if (!c) throw new Error('useAffaire hors du fournisseur');
  return c;
}

/** L'affaire ouverte, quand l'écran n'a de sens qu'avec une affaire. */
export function useAffaireOuverte(): EtatAffaire & { affaire: Affaire } {
  const c = useAffaire();
  if (!c.affaire) throw new Error('aucune affaire ouverte');
  return c as EtatAffaire & { affaire: Affaire };
}

export function FournisseurAffaire({ children }: { children: ReactNode }) {
  const reprise = useMemo(() => lireSauvegardeAuto(), []);
  const [affaire, setAffaire] = useState<Affaire | null>(reprise?.affaire ?? null);
  const [chemin, setChemin] = useState<string | null>(reprise?.chemin ?? null);
  const [modifie, setModifie] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const minuteur = useRef<number | undefined>(undefined);

  const afficherMessage = useCallback((m: string) => {
    setMessage(m);
    window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => setMessage(null), 4000);
  }, []);

  // Sauvegarde automatique interne à chaque modification.
  useEffect(() => {
    if (affaire) sauvegardeAuto(affaire, chemin);
  }, [affaire, chemin]);

  const modifier = useCallback((fn: (a: Draft<Affaire>) => void) => {
    setAffaire((a) =>
      a
        ? produce(a, (d) => {
            fn(d);
            d.modifieLe = new Date().toISOString();
          })
        : a,
    );
    setModifie(true);
  }, []);

  const ouvrir = useCallback((f: FichierOuvert) => {
    setAffaire(f.affaire);
    setChemin(f.chemin);
    setModifie(false);
  }, []);

  const fermer = useCallback(() => {
    effacerSauvegardeAuto();
    setAffaire(null);
    setChemin(null);
    setModifie(false);
  }, []);

  const enregistrer = useCallback(
    async (sous = false) => {
      if (!affaire) return false;
      try {
        const c = await enregistrerFichier(affaire, sous ? null : chemin, nomFichierDate(affaire));
        if (c) {
          setChemin(c);
          ajouterRecent({ chemin: c, titre: titreAffaire(affaire), date: aujourdhui() });
          setModifie(false);
          const { derniereErreurRangement } = await import('./storage/rangement');
          afficherMessage(`Enregistré : ${c}${sous || !chemin ? (derniereErreurRangement ? ` — ${derniereErreurRangement}` : '') : ''}`);
          return true;
        } else if (!estTauri()) {
          setModifie(false);
          afficherMessage('Fichier téléchargé');
          return true;
        } else afficherMessage('Enregistrement annulé : rien n’a été écrit.');
      } catch (e) {
        afficherMessage(`Erreur à l'enregistrement : ${String(e)}`);
      }
      return false;
    },
    [affaire, chemin, afficherMessage],
  );

  const dupliquer = useCallback(
    async (copie: Affaire) => {
      try {
        const c = await enregistrerFichier(copie, null, nomFichierDate(copie));
        if (!c && estTauri()) {
          afficherMessage('Duplication annulée : rien n’a été écrit, l’original reste ouvert.');
          return false;
        }
        setAffaire(copie);
        setChemin(c);
        setModifie(false);
        if (c) ajouterRecent({ chemin: c, titre: titreAffaire(copie), date: aujourdhui() });
        afficherMessage(`Copie créée et ouverte${c ? ` : ${c}` : ''}. L’original n’a pas été modifié.`);
        return true;
      } catch (e) {
        afficherMessage(`Erreur à la duplication : ${String(e)}`);
        return false;
      }
    },
    [afficherMessage],
  );

  const nouvelleVersion = useCallback(
    async (indice: string, motif: string) => {
      if (!affaire) return;
      const date = aujourdhui();
      const suivante = produce(affaire, (d) => {
        d.identification.indice = indice;
        d.identification.date = date;
        d.versions.push({ id: nouvelId(), indice, date, auteur: d.identification.redacteur, motif });
      });
      try {
        const c = await enregistrerNouvelleVersion(suivante, chemin, nomFichierDate(suivante));
        setAffaire(suivante);
        if (c) {
          setChemin(c);
          ajouterRecent({ chemin: c, titre: titreAffaire(suivante), date });
        }
        setModifie(false);
        afficherMessage(`Version ${indice} créée${chemin ? ', la précédente est archivée' : ''}.`);
      } catch (e) {
        afficherMessage(`Erreur : ${String(e)}`);
      }
    },
    [affaire, chemin, afficherMessage],
  );

  // Ctrl+S
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void enregistrer();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [enregistrer]);

  const valeur = { affaire, chemin, modifie, message, modifier, ouvrir, fermer, enregistrer, dupliquer, nouvelleVersion, afficherMessage };
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function titreAffaire(a: Affaire): string {
  const i = a.identification;
  return [i.client, i.machine].filter(Boolean).join(' – ') || 'Nouvelle affaire';
}
