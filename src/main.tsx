import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { FournisseurAffaire } from './state';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FournisseurAffaire>
      <App />
    </FournisseurAffaire>
  </StrictMode>,
);
