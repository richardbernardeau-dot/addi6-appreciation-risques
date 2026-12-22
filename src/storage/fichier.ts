import { migrerAffaire } from '../model/libelles';
import type { Affaire } from '../model/types';

// Lecture et écriture du fichier d'affaire (.addi6ar).
// Dans l'appli Windows (Tauri) : fenêtres Ouvrir / Enregistrer de Windows et écriture
// directe dans le dossier choisi (Drive CONFORMITE). Dans un navigateur (développement) :
// téléchargement et sélection de fichier.

export const EXTENSION = 'addi6ar';

export const estTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function versTexte(a: Affaire): string {
  return JSON.stringify(a, null, 1);
}

export function depuisTexte(texte: string): Affaire {
  const a = JSON.parse(texte) as Affaire;
  if (a?.format !== 'addi6-ar') throw new Error("Ce fichier n'est pas une affaire d'appréciation des risques.");
  if (a.formatVersion > 2) throw new Error('Ce fichier vient d’une version plus récente de l’appli : mets-la à jour.');
  return migrerAffaire(a);
}

export interface FichierOuvert {
  affaire: Affaire;
  chemin: string | null;
}

export async function ouvrirFichier(): Promise<FichierOuvert | null> {
  if (estTauri()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { invoke } = await import('@tauri-apps/api/core');
    const chemin = await open({ multiple: false, filters: [{ name: 'Affaire', extensions: [EXTENSION] }] });
    if (!chemin || Array.isArray(chemin)) return null;
    const texte = await invoke<string>('lire_fichier', { chemin });
    return { affaire: depuisTexte(texte), chemin };
  }
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `.${EXTENSION},application/json`;
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      try {
        resolve({ affaire: depuisTexte(await f.text()), chemin: null });
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
}

/** Enregistre ; demande l'emplacement si l'affaire n'a pas encore de chemin. Retourne le chemin utilisé. */
export async function enregistrerFichier(a: Affaire, chemin: string | null, nomPropose: string): Promise<string | null> {
  const texte = versTexte(a);
  if (estTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    let cible = chemin;
    if (!cible) {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { dossierPropose } = await import('./rangement');
      const dossier = await dossierPropose(a);
      const sep = dossier?.includes('\\') ? '\\' : '/';
      cible = await save({
        defaultPath: dossier ? `${dossier}${sep}${nomPropose}.${EXTENSION}` : `${nomPropose}.${EXTENSION}`,
        filters: [{ name: 'Affaire', extensions: [EXTENSION] }],
      });
      if (!cible) return null;
    }
    await invoke('ecrire_fichier', { chemin: cible, contenu: texte });
    return cible;
  }
  const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `${nomPropose}.${EXTENSION}`;
  lien.click();
  URL.revokeObjectURL(url);
  return null;
}

/**
 * Nouvelle version : copie le fichier actuel dans le sous-dossier « archives » à côté de lui,
 * puis enregistre l'affaire sous son nouveau nom daté dans le même dossier.
 */
export async function enregistrerNouvelleVersion(a: Affaire, cheminActuel: string | null, nomDate: string): Promise<string | null> {
  if (estTauri() && cheminActuel) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('archiver_fichier', { chemin: cheminActuel });
    const dossier = cheminActuel.replace(/[\\/][^\\/]*$/, '');
    const sep = cheminActuel.includes('\\') ? '\\' : '/';
    let cible = `${dossier}${sep}${nomDate}.${EXTENSION}`;
    if (cible === cheminActuel) cible = `${dossier}${sep}${nomDate}_${a.identification.indice}.${EXTENSION}`;
    await invoke('ecrire_fichier', { chemin: cible, contenu: versTexte(a) });
    return cible;
  }
  return enregistrerFichier(a, null, nomDate);
}

// Sauvegarde automatique dans l'appli (rien ne se perd si le PC s'éteint avant « Enregistrer »).
const CLE_AUTO = 'addi6ar.sauvegarde-auto';
const CLE_RECENTS = 'addi6ar.recents';

export function sauvegardeAuto(a: Affaire, chemin: string | null) {
  try {
    localStorage.setItem(CLE_AUTO, JSON.stringify({ chemin, affaire: a }));
  } catch {
    /* stockage plein : on ignore, le fichier reste la référence */
  }
}

export function lireSauvegardeAuto(): FichierOuvert | null {
  try {
    const brut = localStorage.getItem(CLE_AUTO);
    if (!brut) return null;
    const { chemin, affaire } = JSON.parse(brut);
    return { chemin, affaire: depuisTexte(JSON.stringify(affaire)) };
  } catch {
    return null;
  }
}

export function effacerSauvegardeAuto() {
  localStorage.removeItem(CLE_AUTO);
}

export interface Recent {
  chemin: string;
  titre: string;
  date: string;
}

export function lireRecents(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(CLE_RECENTS) ?? '[]');
  } catch {
    return [];
  }
}

export function ajouterRecent(r: Recent) {
  const liste = [r, ...lireRecents().filter((x) => x.chemin !== r.chemin)].slice(0, 10);
  localStorage.setItem(CLE_RECENTS, JSON.stringify(liste));
}

export async function ouvrirRecent(chemin: string): Promise<FichierOuvert> {
  const { invoke } = await import('@tauri-apps/api/core');
  const texte = await invoke<string>('lire_fichier', { chemin });
  return { affaire: depuisTexte(texte), chemin };
}

export const peutOuvrirRecents = estTauri;
