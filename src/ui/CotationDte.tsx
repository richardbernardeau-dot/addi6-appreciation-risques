import { initialDte, NOTES_EXPOSITION, NOTES_FREQUENCE, NOTES_GRAVITE, NOTES_MAITRISE, residuelDte, scoreTexte, type NoteDte, type ResultatDte } from '../model/dte';
import type { Analyse, CotationDte } from '../model/types';
import { dteVide } from '../model/dte';
import { Zone } from './champs';

/** Pastille de score DTE-127, aux couleurs de l'onglet Critères. */
export function PastilleDte({ r, vide = 'À coter' }: { r: ResultatDte; vide?: string }) {
  if (r.score === null || !r.niveau) return <span className="pastille pastille-vide">{vide}</span>;
  return (
    <span className="pastille" style={{ background: r.niveau.couleur, color: r.niveau.texte }}>
      {scoreTexte(r.score)} · {r.niveau.libelle}
    </span>
  );
}

function Note({
  lettre,
  titre,
  notes,
  valeur,
  onChange,
}: {
  lettre: string;
  titre: string;
  notes: NoteDte[];
  valeur: number | null;
  onChange: (v: number | null) => void;
}) {
  const choisie = notes.find((n) => n.valeur === valeur);
  return (
    <fieldset className="critere critere-dte">
      <legend>
        <span className="critere-lettre">{lettre}</span> {titre}
        <span className={choisie ? 'critere-code' : 'critere-code critere-vide'}>{choisie ? choisie.valeur : '?'}</span>
      </legend>
      <span className="choix-cotation">
        <select value={valeur ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} title={choisie?.explication}>
          <option value="">— Sélectionner —</option>
          {notes.map((n) => (
            <option key={n.valeur} value={n.valeur}>
              {n.valeur} = {n.libelle}
            </option>
          ))}
        </select>
        {choisie?.explication ? <span className="explication">{choisie.explication}</span> : null}
      </span>
    </fieldset>
  );
}

/** Cotation « Sans PL, guide DTE-127 » : risque initial E × F × G, mesures, risque résiduel (E × F × G) ÷ M. */
export function CotationDteBloc({ an, maj }: { an: Analyse; maj: (fn: (an: Analyse) => void) => void }) {
  const c = an.dte ?? dteVide();
  const avec = (patch: Partial<CotationDte>) =>
    maj((x) => {
      x.dte = { ...(x.dte ?? dteVide()), ...patch };
    });
  const ini = initialDte(c);
  const res = residuelDte(c);
  return (
    <>
      <div className="cotations">
        <div className="carte-cotation">
          <div className="carte-tete">
            <h3>RISQUE INITIAL</h3>
          </div>
          <Note lettre="E" titre="EXPOSITION" notes={NOTES_EXPOSITION} valeur={c.e} onChange={(v) => avec({ e: v })} />
          <Note lettre="F" titre="FRÉQUENCE" notes={NOTES_FREQUENCE} valeur={c.f} onChange={(v) => avec({ f: v })} />
          <Note lettre="G" titre="GRAVITÉ" notes={NOTES_GRAVITE} valeur={c.g} onChange={(v) => avec({ g: v })} />
          <div className="resultat">
            <div className="resultat-valeurs">
              <div>
                <span className="resultat-label">SCORE = E × F × G</span>
                <PastilleDte r={ini} />
              </div>
            </div>
          </div>
        </div>
        <div className="carte-cotation">
          <div className="carte-tete">
            <h3>RISQUE RÉSIDUEL</h3>
            <button className="discret" title="Reprendre E, F et G du risque initial, puis ajuster" onClick={() => avec({ er: c.e, fr: c.f, gr: c.g })}>
              Copier E, F, G initiaux
            </button>
          </div>
          <Note lettre="M" titre="MAÎTRISE" notes={NOTES_MAITRISE} valeur={c.m} onChange={(v) => avec({ m: v })} />
          <Note lettre="E" titre="EXPOSITION" notes={NOTES_EXPOSITION} valeur={c.er} onChange={(v) => avec({ er: v })} />
          <Note lettre="F" titre="FRÉQUENCE" notes={NOTES_FREQUENCE} valeur={c.fr} onChange={(v) => avec({ fr: v })} />
          <Note lettre="G" titre="GRAVITÉ" notes={NOTES_GRAVITE} valeur={c.gr} onChange={(v) => avec({ gr: v })} />
          <div className="resultat">
            <div className="resultat-valeurs">
              <div>
                <span className="resultat-label">SCORE = (E × F × G) ÷ M</span>
                <PastilleDte r={res} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <label className="champ champ-large">
        <span className="champ-label">Mesures de prévention : sur quelle composante agir ?</span>
        <Zone lignes={4} valeur={an.mesures} onChange={(v) => maj((x) => (x.mesures = v))} />
      </label>
    </>
  );
}
