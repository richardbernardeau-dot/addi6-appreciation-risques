import type { Affaire, Photo } from './types';

/** Côté le plus long d'une photo après réduction (pixels) et qualité JPEG. */
export const COTE_MAX = 1600;
export const QUALITE = 0.75;

/** Poids approximatif (octets) d'une image en data URL base64. */
export function poidsImage(dataUrl: string): number {
  return Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
}

export function poidsPhotos(a: Affaire): { nombre: number; octets: number } {
  let nombre = 0;
  let octets = 0;
  for (const t of a.taches)
    for (const p of t.analyse.photos ?? []) {
      nombre++;
      octets += poidsImage(p.image);
    }
  return { nombre, octets };
}

export function poidsLisible(octets: number): string {
  return octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
}

/** Réduit une image (fichier ou presse-papiers) : côté max 1600 px, JPEG 75 %, orientation de l'appareil respectée. */
export async function photoDepuisFichier(fichier: Blob, legende = ''): Promise<Photo> {
  const bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  const k = Math.min(1, COTE_MAX / Math.max(bitmap.width, bitmap.height));
  const l = Math.max(1, Math.round(bitmap.width * k));
  const h = Math.max(1, Math.round(bitmap.height * k));
  const canvas = document.createElement('canvas');
  canvas.width = l;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; // fond blanc pour les PNG transparents
  ctx.fillRect(0, 0, l, h);
  ctx.drawImage(bitmap, 0, 0, l, h);
  bitmap.close();
  return { id: crypto.randomUUID(), image: canvas.toDataURL('image/jpeg', QUALITE), largeur: l, hauteur: h, legende };
}
