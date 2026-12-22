// Rangement des affaires : <dossier clients ou fournisseurs du profil>\<nom du client ou fournisseur>.
import { lireProfil } from '../model/profil';
import type { Affaire } from '../model/types';
import { estTauri } from './fichier';

/** Nom de dossier Windows valide. */
export function nomDossier(nom: string): string {
  return nom.replace(/[\\/:*?"<>|]/g, '-').replace(/[. ]+$/, '').trim();
}

export function dossierRacine(type: 'client' | 'fournisseur'): string {
  const p = lireProfil();
  return (type === 'client' ? p.dossierClients : p.dossierFournisseurs).replace(/[\\/]+$/, '');
}

export async function listerDossiers(chemin: string): Promise<string[]> {
  if (!estTauri() || !chemin) return [];
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<string[]>('lister_dossiers', { chemin });
}

/** Dossier proposé pour enregistrer l'affaire (créé s'il manque), ou null si le profil n'est pas réglé. */
export async function dossierPropose(a: Affaire): Promise<string | null> {
  const racine = dossierRacine(a.identification.type);
  const nom = nomDossier(a.identification.client);
  if (!estTauri() || !racine || !nom) return null;
  const { invoke } = await import('@tauri-apps/api/core');
  const sep = racine.includes('\\') ? '\\' : '/';
  const machine = nomDossier(a.identification.dossierMachine ?? '');
  const dossier = machine ? `${racine}${sep}${nom}${sep}${machine}` : `${racine}${sep}${nom}`;
  try {
    await invoke('creer_dossier', { chemin: dossier });
    return dossier;
  } catch {
    return null;
  }
}

/** Choix d'un dossier dans l'explorateur Windows. */
export async function choisirDossier(depart?: string): Promise<string | null> {
  if (!estTauri()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const r = await open({ directory: true, multiple: false, defaultPath: depart || undefined });
  return typeof r === 'string' ? r : null;
}
