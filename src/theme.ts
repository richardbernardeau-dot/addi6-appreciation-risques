// Thème d'affichage de l'appli (les exports PDF et Excel restent toujours en clair).
export type Theme = 'clair' | 'sombre';
const CLE = 'addi6ar.theme';

export function themeEnregistre(): Theme {
  return localStorage.getItem(CLE) === 'clair' ? 'clair' : 'sombre';
}

export function appliquerTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem(CLE, t);
}
