// Profil du poste : société, logo et rédacteur, réglés une fois sur chaque PC.
// Les exports reprennent ce logo et ce nom ; sans profil, aucun logo n'est imprimé.

export interface Profil {
  societe: string;
  /** Logo en data URL PNG (réduit à l'import), vide si aucun. */
  logo: string;
  redacteur: string;
  /** Dossier où ranger les affaires clients (ex. …\CONFORMITE\1 - CLIENTS), vide si non réglé. */
  dossierClients: string;
  /** Dossier où ranger les affaires fournisseurs (ex. …\CONFORMITE\2 - FOURNISSEURS), vide si non réglé. */
  dossierFournisseurs: string;
  /** Référence de document reprise sur les nouvelles affaires (cartouche et nom des fichiers). */
  refDocument: string;
}

/** Référence par défaut d'un poste neuf. */
export const REF_DOCUMENT_DEFAUT = 'Appreciation des risques ISO 12100';
/** Référence utilisée jusqu'à la v0.9 : conservée pour les profils déjà réglés. */
const REF_DOCUMENT_ANCIENNE = 'DS6.1-04C - Risk Assessment ISO 12100';

const CLE = 'addi6ar.profil';
const ANCIENNE_CLE_REDACTEUR = 'addi6ar.redacteur';

export function lireProfil(): Profil {
  const vide: Profil = { societe: '', logo: '', redacteur: '', dossierClients: '', dossierFournisseurs: '', refDocument: REF_DOCUMENT_DEFAUT };
  if (typeof localStorage === 'undefined') return vide;
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) {
      const lu = JSON.parse(brut) as Partial<Profil>;
      // Profil réglé avant la v0.9.3 : il gardait la référence d'origine.
      return { ...vide, refDocument: REF_DOCUMENT_ANCIENNE, ...lu };
    }
  } catch {
    /* profil illisible : on repart d'un profil vide */
  }
  return { ...vide, redacteur: localStorage.getItem(ANCIENNE_CLE_REDACTEUR) ?? '' };
}

export function enregistrerProfil(p: Profil) {
  localStorage.setItem(CLE, JSON.stringify(p));
}

/** Réduit une image (PNG, JPG…) à 600 px de large au plus et la renvoie en PNG data URL. */
export async function logoDepuisFichier(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error('Image illisible'));
      i.src = url;
    });
    const k = Math.min(1, 600 / img.naturalWidth, 300 / img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
