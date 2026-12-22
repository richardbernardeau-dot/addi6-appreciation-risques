import type { ReactNode } from 'react';
import type { NiveauAffiche } from '../model/resultats';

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
export function Pastille({ niveau, hrn, vide = 'À coter' }: { niveau: NiveauAffiche | null; hrn: number | null; vide?: string }) {
  if (!niveau || hrn === null) return <span className="pastille pastille-vide">{vide}</span>;
  return (
    <span className="pastille" style={{ background: niveau.couleur, color: niveau.texte }} title={niveau.delai ? `Délai d'action : ${niveau.delai}` : undefined}>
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

/** Choix d'une valeur de cotation : la liste montre la désignation (bloc 1),
 *  l'explication propre à l'affaire (bloc 2) s'affiche dessous. */
export function ChoixCotation({
  valeur,
  options,
  onChange,
}: {
  valeur: string | null;
  options: { id: string; libelle: string; explication?: string }[];
  onChange: (v: string | null) => void;
}) {
  const choisie = options.find((o) => o.id === valeur);
  return (
    <span className="choix-cotation">
      <Choix valeur={valeur} options={options} onChange={onChange} titre={choisie?.explication || choisie?.libelle} />
      {choisie?.explication ? <span className="explication">{choisie.explication}</span> : null}
    </span>
  );
}
