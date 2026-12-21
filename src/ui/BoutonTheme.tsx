import { useState } from 'react';
import { appliquerTheme, themeEnregistre } from '../theme';

export function BoutonTheme() {
  const [theme, setTheme] = useState(themeEnregistre());
  const autre = theme === 'sombre' ? 'clair' : 'sombre';
  return (
    <button
      className="theme"
      title={`Passer en mode ${autre}`}
      onClick={() => {
        appliquerTheme(autre);
        setTheme(autre);
      }}
    >
      {theme === 'sombre' ? '☀ Clair' : '☾ Sombre'}
    </button>
  );
}
