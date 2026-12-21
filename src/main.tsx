import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { FournisseurAffaire } from './state';
import './styles.css';
import { appliquerTheme, themeEnregistre } from './theme';

appliquerTheme(themeEnregistre());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FournisseurAffaire>
      <App />
    </FournisseurAffaire>
  </StrictMode>,
);
