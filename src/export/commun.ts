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

/** Logo ADDI6 en data URL (seule identité visuelle des documents). */
export async function logoDataUrl(): Promise<string> {
  const r = await fetch('/logo-addi6.png');
  const b = new Uint8Array(await r.arrayBuffer());
  return `data:image/png;base64,${versBase64(b)}`;
}
