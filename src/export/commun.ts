import { lireProfil } from '../model/profil';
import { estTauri } from '../storage/fichier';

/** Octets → base64, par morceaux (un PDF fait plusieurs Mo). */
export function versBase64(octets: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < octets.length; i += 0x8000) bin += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Propose d'enregistrer un export à côté du fichier d'affaire, sous le nom daté.
 * Retourne le chemin écrit, ou null si l'utilisateur annule.
 */
export async function enregistrerExport(
  base64: string,
  nom: string,
  ext: 'pdf' | 'xlsx',
  cheminAffaire: string | null,
): Promise<string | null> {
  const libelle = ext === 'pdf' ? 'PDF' : 'Classeur Excel';
  if (estTauri()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { invoke } = await import('@tauri-apps/api/core');
    const dossier = cheminAffaire ? cheminAffaire.replace(/[\\/][^\\/]*$/, '') : '';
    const sep = cheminAffaire?.includes('\\') ? '\\' : '/';
    const cible = await save({ defaultPath: dossier ? `${dossier}${sep}${nom}.${ext}` : `${nom}.${ext}`, filters: [{ name: libelle, extensions: [ext] }] });
    if (!cible) return null;
    await invoke('ecrire_binaire', { chemin: cible, base64 });
    return cible;
  }
  const type = ext === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const bin = atob(base64);
  const octets = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([octets], { type }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `${nom}.${ext}`;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return `${nom}.${ext}`;
}

/** Logo du profil de ce poste (data URL PNG), ou null : sans profil, aucun logo n'est imprimé. */
export function logoDuProfil(): string | null {
  return lireProfil().logo || null;
}

/** Largeur et hauteur d'un PNG en data URL (lues dans l'en-tête IHDR). */
export function tailleLogo(dataUrl: string): { l: number; h: number } {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1, dataUrl.indexOf(',') + 1 + 44));
  const u32 = (i: number) => ((bin.charCodeAt(i) << 24) | (bin.charCodeAt(i + 1) << 16) | (bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3)) >>> 0;
  return { l: u32(16) || 1, h: u32(20) || 1 };
}
