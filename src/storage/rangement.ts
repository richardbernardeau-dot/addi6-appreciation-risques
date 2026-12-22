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

export type ResultatRangement = { dossier: string } | { erreur: string };

/**
 * Crée (s'il manque) le dossier de rangement de l'affaire : <dossier du profil>\<nom>[\<machine>].
 * Retourne le dossier, ou une explication claire de ce qui manque ou de ce qui a échoué.
 */
export async function creerDossierAffaire(a: Affaire): Promise<ResultatRangement> {
  const type = a.identification.type;
  const racine = dossierRacine(type);
  const nom = nomDossier(a.identification.client);
  if (!estTauri()) return { erreur: 'Rangement automatique disponible seulement dans l’appli Windows.' };
  if (!racine)
    return { erreur: `Dossier des ${type === 'client' ? 'clients' : 'fournisseurs'} non réglé dans « Mon profil » (page d’accueil) : aucun dossier créé.` };
  if (!nom) return { erreur: `Nom du ${type === 'client' ? 'client' : 'fournisseur'} vide : aucun dossier créé.` };
  const { invoke } = await import('@tauri-apps/api/core');
  const sep = racine.includes('\\') ? '\\' : '/';
  const machine = nomDossier(a.identification.dossierMachine ?? '');
  const dossier = machine ? `${racine}${sep}${nom}${sep}${machine}` : `${racine}${sep}${nom}`;
  try {
    await invoke('creer_dossier', { chemin: dossier });
    return { dossier };
  } catch (e) {
    return { erreur: `Création du dossier ${dossier} impossible : ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** Dossier proposé pour enregistrer l'affaire (créé s'il manque), ou null si le rangement n'est pas possible. */
export async function dossierPropose(a: Affaire): Promise<string | null> {
  const r = await creerDossierAffaire(a);
  derniereErreurRangement = 'erreur' in r ? r.erreur : null;
  return 'dossier' in r ? r.dossier : null;
}

/** Explication du dernier rangement impossible (affichée après « Enregistrer »), null si tout va bien. */
export let derniereErreurRangement: string | null = null;

/** Choix d'un dossier dans l'explorateur Windows. */
export async function choisirDossier(depart?: string): Promise<string | null> {
  if (!estTauri()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const r = await open({ directory: true, multiple: false, defaultPath: depart || undefined });
  return typeof r === 'string' ? r : null;
}
