// Reprise des grilles de cotation (onglet « Reference Tables ») d'un ancien classeur :
// chaque affaire garde SES définitions et SES valeurs, pour retrouver exactement ses HRN.
// Les désignations connues de la bibliothèque gardent leur identifiant (utile au retour d'expérience).
import type { Worksheet } from 'exceljs';
import { nouvelId } from '../model/affaire';
import { cotationDepuisLibelles } from '../model/rev3';
import type { Cotation, OptionCotation, Referentiel } from '../model/types';

type Texte = (ws: Worksheet, ref: string) => string;

const sansAccent = (s: string) => [...s].map((c) => c.normalize('NFD')[0]).join('');
const norm = (s: string) => sansAccent(s).replace(/\s+/g, ' ').trim().toLowerCase();

/** Désignation connue au début du libellé, sinon « avant : », sinon les mots en majuscules du début. */
export function decouper(brut: string, connues: string[]): { designation: string; explication: string } {
  const plat = sansAccent(brut);
  const reste = (n: number) => brut.slice(n).replace(/^[\s:.-]*/, '').trim();
  for (const d of [...connues].sort((a, b) => b.length - a.length)) {
    const motif = sansAccent(d.trim())
      .split(/\s+/)
      .map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('\\s+');
    const m = new RegExp(`^\\s*${motif}(?=$|[\\s:.,(])`, 'i').exec(plat);
    if (m) return { designation: brut.slice(0, m[0].length).trim(), explication: reste(m[0].length) };
  }
  const i = brut.indexOf(' : ');
  if (i > 0 && !(brut.slice(0, i).includes('(') && !brut.slice(0, i).includes(')'))) return { designation: brut.slice(0, i).trim(), explication: reste(i + 2) };
  const maj = /^((?:[A-ZÀ-ÖØ-Þ0-9'’/-]+\s+)*[A-ZÀ-ÖØ-Þ0-9'’/-]{2,})\s+(?=[a-zà-öø-ÿ(])/.exec(brut);
  if (maj && /[A-Z]{3}/.test(maj[1])) return { designation: maj[1].trim(), explication: reste(maj[0].length) };
  return { designation: brut.trim(), explication: '' };
}

interface Ligne {
  brut: string;
  valeur: number;
  code: string;
  score: string;
}

function section(ws: Worksheet, val: Texte, entete: string): Ligne[] | null {
  let debut = 0;
  for (let r = 1; r <= Math.min(ws.rowCount, 200) && !debut; r++) if (norm(val(ws, `E${r}`)).startsWith(entete)) debut = r;
  if (!debut) return null;
  const res: Ligne[] = [];
  for (let r = debut + 1; r <= ws.rowCount; r++) {
    const brut = val(ws, `E${r}`);
    if (!brut) break;
    if (/^selectionner/.test(norm(brut))) continue;
    const valeur = Number(val(ws, `B${r}`).replace(',', '.'));
    res.push({ brut, valeur: Number.isFinite(valeur) ? valeur : 0, code: val(ws, `C${r}`).toUpperCase(), score: val(ws, `D${r}`).toUpperCase() });
  }
  return res;
}

export interface ReferentielLu {
  referentiel: Referentiel;
  resoudre: typeof cotationDepuisLibelles;
  remarques: string[];
}

/** Lit « Reference Tables » ; null si l'onglet ou ses sections sont introuvables (la bibliothèque sert alors). */
export function lireReferentielClasseur(ws: Worksheet | undefined, val: Texte, bibliotheque: Referentiel): ReferentielLu | null {
  if (!ws) return null;
  const freq = section(ws, val, 'definition probabilite');
  const grav = section(ws, val, 'definition gravite');
  const evit = section(ws, val, "possibilite d'evitement") ?? section(ws, val, 'possibilite d’evitement');
  const expo = section(ws, val, 'exposition au risque');
  if (!freq?.length || !grav?.length || !expo?.length || !evit?.length) return null;

  const ref: Referentiel = JSON.parse(JSON.stringify(bibliotheque));
  const remarques: string[] = [];
  const ecarts: string[] = [];
  const nouvelles: string[] = [];
  const index = new Map<string, Map<string, string>>(); // catégorie → libellé brut → id
  const pris = new Set<string>();

  function convertir<T extends OptionCotation>(cat: string, lignes: Ligne[], connues: T[], extra: (l: Ligne, o?: T) => Partial<T>): T[] {
    const carte = new Map<string, string>();
    index.set(cat, carte);
    return lignes.map((l) => {
      const { designation, explication } = decouper(l.brut, connues.map((o) => o.libelle));
      const o = connues.find((x) => norm(x.libelle) === norm(designation) && !pris.has(x.id));
      const id = o ? o.id : nouvelId();
      pris.add(id);
      carte.set(norm(l.brut), id);
      const res = { ...(o ?? {}), id, valeur: l.valeur, libelle: designation, explication, ...extra(l, o) } as T;
      if (!o) nouvelles.push(designation);
      else if (o.valeur !== l.valeur) ecarts.push(`« ${designation} » vaut ${String(l.valeur).replace('.', ',')} (bibliothèque : ${String(o.valeur).replace('.', ',')})`);
      return res;
    });
  }

  ref.gravites = convertir('g', grav, bibliotheque.gravites, (l, o) => {
    const s = (['S0', 'S1', 'S2'].includes(l.code) ? l.code : (o?.s ?? 'S1')) as 'S0' | 'S1' | 'S2';
    if (o && o.s !== s) ecarts.push(`« ${o.libelle} » est ${s} (bibliothèque : ${o.s})`);
    return { s };
  });
  ref.frequences = convertir('f', freq, bibliotheque.frequences, (l, o) => {
    const f = (['F1', 'F2'].includes(l.code) ? l.code : (o?.f ?? 'F1')) as 'F1' | 'F2';
    if (o && o.f !== f) ecarts.push(`« ${o.libelle} » est ${f} (bibliothèque : ${o.f})`);
    return { f };
  });
  ref.expositions = convertir('x', expo, bibliotheque.expositions, () => ({}));

  // Facteurs P : mêmes tailles de groupes que la bibliothèque (2, 3, 3, 3, 2 dans la rev3).
  const tailles = bibliotheque.facteurs.map((f) => f.options.length);
  if (tailles.reduce((a, b) => a + b, 0) === evit.length) {
    let k = 0;
    ref.facteurs = bibliotheque.facteurs.map((f, i) => {
      const lignes = evit.slice(k, k + tailles[i]);
      k += tailles[i];
      return {
        ...f,
        options: convertir(`p${i}`, lignes, f.options, (l, o) => ({ score: (['A', 'B', 'C'].includes(l.score) ? l.score : (o?.score ?? 'A')) as 'A' | 'B' | 'C' })),
      };
    });
  } else remarques.push(`Facteurs P : ${evit.length} lignes au lieu de ${tailles.reduce((a, b) => a + b, 0)}, grilles de ta bibliothèque gardées pour P.`);

  remarques.unshift(
    'Grilles S, F, P et Exposition reprises du classeur (définitions et valeurs propres à cette affaire, modifiables dans « Référentiel et Matrice ER »).',
  );
  if (ecarts.length) remarques.push(`Écarts avec ta bibliothèque : ${ecarts.join(' ; ')}.`);
  if (nouvelles.length) remarques.push(`Désignations absentes de ta bibliothèque : ${nouvelles.map((n) => `« ${n} »`).join(', ')}.`);

  const resoudre: typeof cotationDepuisLibelles = (r, l) => {
    const trouve = (cat: string, lib?: string | null) => (lib ? (index.get(cat)?.get(norm(lib)) ?? null) : null);
    const base = cotationDepuisLibelles(r, l);
    const c: Cotation = {
      gravite: trouve('g', l.gravite) ?? base.gravite,
      frequence: trouve('f', l.frequence) ?? base.frequence,
      evitement: r.facteurs.map((_, i) => trouve(`p${i}`, l.evitement?.[i]) ?? base.evitement[i]),
      exposition: trouve('x', l.exposition) ?? base.exposition,
    };
    return c;
  };
  return { referentiel: ref, resoudre, remarques };
}
