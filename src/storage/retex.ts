// La base retex est un fichier retex.json dans le dossier de données de l'appli
// (%APPDATA%\fr.addi6.appreciation-risques) : une mise à jour de l'appli ne la touche pas.
import { baseVide, lireBaseTexte, type BaseRetex } from '../model/retex';
import { estTauri } from './fichier';

const CLE = 'addi6ar.retex';

export async function chargerBase(): Promise<BaseRetex> {
  if (estTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const texte = await invoke<string | null>('lire_base_retex');
    return texte ? lireBaseTexte(texte) : baseVide();
  }
  const t = localStorage.getItem(CLE);
  return t ? lireBaseTexte(t) : baseVide();
}

export async function enregistrerBase(b: BaseRetex): Promise<void> {
  const texte = JSON.stringify(b, null, 1);
  if (estTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('ecrire_base_retex', { contenu: texte });
    return;
  }
  localStorage.setItem(CLE, texte);
}

/** Chemin du fichier de la base (pour l'afficher), null hors appli Windows. */
export async function cheminBase(): Promise<string | null> {
  if (!estTauri()) return null;
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<string>('chemin_base_retex');
}

/** Choisit et lit un fichier .addi6retex (sauvegarde ou envoi d'un collègue). */
export async function choisirFichierRetex(): Promise<{ nom: string; base: BaseRetex } | null> {
  if (estTauri()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { invoke } = await import('@tauri-apps/api/core');
    const chemin = await open({ multiple: false, filters: [{ name: 'Retour d’expérience', extensions: ['addi6retex'] }] });
    if (!chemin || Array.isArray(chemin)) return null;
    return { nom: chemin, base: lireBaseTexte(await invoke<string>('lire_fichier', { chemin })) };
  }
  return new Promise((ok, ko) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.addi6retex';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return ok(null);
      try {
        ok({ nom: f.name, base: lireBaseTexte(await f.text()) });
      } catch (e) {
        ko(e);
      }
    };
    input.click();
  });
}

/** Enregistre une base (ou un extrait) dans un fichier .addi6retex choisi par l'utilisateur. */
export async function enregistrerFichierRetex(b: BaseRetex, nom: string): Promise<string | null> {
  const texte = JSON.stringify(b, null, 1);
  if (estTauri()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { invoke } = await import('@tauri-apps/api/core');
    const cible = await save({ defaultPath: `${nom}.addi6retex`, filters: [{ name: 'Retour d’expérience', extensions: ['addi6retex'] }] });
    if (!cible) return null;
    await invoke('ecrire_fichier', { chemin: cible, contenu: texte });
    return cible;
  }
  const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nom}.addi6retex`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return `${nom}.addi6retex`;
}
