import type { ReactNode } from 'react';
import type { NiveauRisque } from '../model/types';

export function Champ({ label, children, large }: { label: string; children: ReactNode; large?: boolean }) {
  return (
    <label className={large ? 'champ champ-large' : 'champ'}>
      <span className="champ-label">{label}</span>
      {children}
    </label>
  );
}

export function Texte({ valeur, onChange, placeholder }: { valeur: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input type="text" value={valeur} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export function Zone({ valeur, onChange, lignes = 3, placeholder }: { valeur: string; onChange: (v: string) => void; lignes?: number; placeholder?: string }) {
  return <textarea rows={lignes} value={valeur} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export function DateChamp({ valeur, onChange }: { valeur: string; onChange: (v: string) => void }) {
  return <input type="date" value={valeur} onChange={(e) => onChange(e.target.value)} />;
}

export function Choix<T extends string>({
  valeur,
  options,
  onChange,
  vide = '— Sélectionner —',
  titre,
}: {
  valeur: T | null;
  options: { id: T; libelle: string }[];
  onChange: (v: T | null) => void;
  vide?: string;
  titre?: string;
}) {
  return (
    <select value={valeur ?? ''} title={titre ?? options.find((o) => o.id === valeur)?.libelle} onChange={(e) => onChange((e.target.value || null) as T | null)}>
      <option value="">{vide}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.libelle}
        </option>
      ))}
    </select>
  );
}

/** Pastille de niveau de risque aux couleurs de la rev3. */
export function Pastille({ niveau, hrn, vide = 'À coter' }: { niveau: NiveauRisque | null; hrn: number | null; vide?: string }) {
  if (!niveau || hrn === null) return <span className="pastille pastille-vide">{vide}</span>;
  return (
    <span className="pastille" style={{ background: niveau.couleur }} title={`Délai d'action : ${niveau.delai}`}>
      {formatHRN(hrn)} · {niveau.libelle}
    </span>
  );
}

export function formatHRN(h: number): string {
  return h.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

export function Section({ titre, children, actions }: { titre: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="section">
      <header className="section-tete">
        <h2>{titre}</h2>
        {actions && <div className="section-actions">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export function Aide({ children }: { children: ReactNode }) {
  return <p className="aide">{children}</p>;
}
