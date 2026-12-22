import { useState } from "react";
import { nouvelId, numerotation, tachesDe } from "../model/affaire";
import { preparerInsertion } from "../model/reprise";
import type { EntreeRetex } from "../model/retex";
import { DialogueRechercheBase } from "./RechercheBase";
import { calculer, type ResultatCotation } from "../model/cotation";
import type { Analyse, Cotation, Referentiel } from "../model/types";
import { useAffaireOuverte } from "../state";
import { Aide, ChoixCotation, Pastille, Section, Zone } from "./champs";
import { useBaseRetex } from "./Retex";
import { PhotosBloc } from "./Photos";
import { SuggestionsRetex } from "./SuggestionsRetex";
import { CotationDteBloc, PastilleDte } from "./CotationDte";
import { estDte, initialDte, MODES_DTE, residuelDte } from "../model/dte";

export function EcranAnalyse({
  sousEnsembleId,
  tacheInitiale,
}: {
  sousEnsembleId: string;
  tacheInitiale?: string;
}) {
  const { affaire, modifier, afficherMessage } = useAffaireOuverte();
  const se = affaire.sousEnsembles.find((s) => s.id === sousEnsembleId)!;
  const taches = tachesDe(affaire, sousEnsembleId);
  const num = numerotation(affaire);
  const [choisie, setChoisie] = useState<string | null>(
    tacheInitiale ?? taches[0]?.id ?? null,
  );
  const tache = taches.find((t) => t.id === choisie) ?? taches[0];
  const ref = affaire.referentiel;
  const dte = estDte(affaire);
  const { base: baseRetex } = useBaseRetex();
  const [rechercheOuverte, setRechercheOuverte] = useState(false);

  // Lignes choisies dans la base : chacune devient une nouvelle tâche de ce sous-ensemble (cotation vide).
  const insererDepuisBase = (entrees: EntreeRetex[]) => {
    const { resultat: res, appliquer } = preparerInsertion(
      affaire,
      entrees,
      sousEnsembleId,
    );
    modifier(appliquer);
    setRechercheOuverte(false);
    if (res.ajoutees[0]) setChoisie(res.ajoutees[0]);
    afficherMessage(
      `${res.ajoutees.length} tâche(s) ajoutée(s) depuis ta base : la cotation reste à faire.${res.ignorees ? ` ${res.ignorees} déjà présente(s), ignorée(s).` : ""}${res.autreMethode ? ` ${res.autreMethode} venue(s) de l'autre méthode : seules l'opération et la tâche sont reprises.` : ""}`,
    );
  };
  const dialogueBase = rechercheOuverte && baseRetex && (
    <DialogueRechercheBase
      base={baseRetex}
      sousEnsemble={se.nom}
      inserer={insererDepuisBase}
      fermer={() => setRechercheOuverte(false)}
    />
  );
  const boutonBase = (
    <button
      className="bouton-base"
      onClick={() => setRechercheOuverte(true)}
      title="Chercher dans ta base de retour d'expérience et insérer des lignes comme nouvelles tâches"
    >
      + Ajouter depuis ma base
    </button>
  );

  if (!tache) {
    return (
      <Section titre={`Analyse – ${se.nom}`}>
        <Aide>
          Aucune tâche pour ce sous-ensemble. Ajoute-les dans « Opérations et
          tâches » (chaque tâche crée son bloc ici), ou reprends des lignes de
          ta base de retour d'expérience.
        </Aide>
        {boutonBase}
        {dialogueBase}
      </Section>
    );
  }

  const maj = (fn: (an: Analyse) => void) =>
    modifier((a) => {
      const t = a.taches.find((x) => x.id === tache.id);
      if (t) fn(t.analyse);
    });

  const index = taches.indexOf(tache);
  const n = num.get(tache.id)!;
  const an = tache.analyse;
  const initiale = calculer(ref, an.initiale, an.forceP);
  const apres = calculer(ref, an.apres);

  // Liste des blocs groupée par opération, comme dans l'onglet du sous-ensemble.
  const groupes: { operation: string; numero: number; ids: string[] }[] = [];
  for (const t of taches) {
    const g = groupes.find((x) => x.numero === num.get(t.id)!.operation);
    if (g) g.ids.push(t.id);
    else
      groupes.push({
        operation: t.operation,
        numero: num.get(t.id)!.operation,
        ids: [t.id],
      });
  }

  return (
    <div className="analyse">
      {dialogueBase}
      <aside className="blocs">
        <h2>{se.nom}</h2>
        {boutonBase}
        {groupes.map((g) => (
          <div key={g.numero} className="blocs-groupe">
            <div className="blocs-operation">
              OPÉRATION {g.numero} · {g.operation || "?"}
            </div>
            {g.ids.map((id) => {
              const t = taches.find((x) => x.id === id)!;
              const ri = calculer(ref, t.analyse.initiale, t.analyse.forceP);
              const ra = calculer(ref, t.analyse.apres);
              const di = initialDte(t.analyse.dte);
              const dr = residuelDte(t.analyse.dte);
              return (
                <button
                  key={id}
                  className={id === tache.id ? "bloc-lien actif" : "bloc-lien"}
                  onClick={() => setChoisie(id)}
                >
                  <span className="bloc-titre">
                    {num.get(id)!.tache}. {t.libelle || "(tâche sans nom)"}
                  </span>
                  {dte ? (
                    <span className="bloc-pastilles">
                      <PastilleDte r={di} />
                      {dr.score !== null && <span className="fleche">→</span>}
                      {dr.score !== null && <PastilleDte r={dr} />}
                    </span>
                  ) : (
                    <span className="bloc-pastilles">
                      <Pastille niveau={ri.niveau} hrn={ri.hrn} />
                      {ra.complete && <span className="fleche">→</span>}
                      {ra.complete && (
                        <Pastille niveau={ra.niveau} hrn={ra.hrn} />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      <div className="bloc-detail">
        <header className="bloc-entete">
          <div>
            <div className="bloc-surtitre">
              OPÉRATION {n.operation} · {tache.operation || "?"} — TÂCHE{" "}
              {n.tache}
            </div>
            <h1>{tache.libelle || "(tâche sans nom)"}</h1>
            {tache.commentaire && <p className="aide">{tache.commentaire}</p>}
          </div>
          <div className="bloc-nav">
            <button
              disabled={index === 0}
              onClick={() => setChoisie(taches[index - 1].id)}
            >
              ◀ Précédente
            </button>
            <button
              disabled={index === taches.length - 1}
              onClick={() => setChoisie(taches[index + 1].id)}
            >
              Suivante ▶
            </button>
          </div>
        </header>

        <SuggestionsRetex
          key={tache.id}
          base={baseRetex}
          tache={tache}
          maj={maj}
        />

        {dte && (
          <label className="champ champ-mode">
            <span className="champ-label">Mode de marche</span>
            <input
              list="modes-dte"
              value={tache.mode ?? ""}
              placeholder="NORMAL, REGLAGE…"
              onChange={(e) =>
                modifier((a) => {
                  const t = a.taches.find((x) => x.id === tache.id);
                  if (t) t.mode = e.target.value;
                })
              }
            />
            <datalist id="modes-dte">
              {MODES_DTE.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
        )}
        <div className="grille grille-2">
          <label className="champ champ-large">
            <span className="champ-label">Situation dangereuse</span>
            <Zone
              valeur={an.situation}
              onChange={(v) => maj((x) => (x.situation = v))}
            />
          </label>
          <EvenementsRedoutes an={an} maj={maj} />
        </div>
        <PhotosBloc key={`photos-${tache.id}`} an={an} maj={maj} />

        {dte ? (
          <CotationDteBloc an={an} maj={maj} />
        ) : (
          <>
            <div className="cotations">
              <CarteCotation
                titre="COTATION RISQUE BRUT"
                ref_={ref}
                cotation={an.initiale}
                resultat={initiale}
                onChange={(c) => maj((x) => (x.initiale = c))}
                forceP={an.forceP}
                justification={an.justificationForceP}
                onForceP={(p, j) =>
                  maj((x) => {
                    x.forceP = p;
                    x.justificationForceP = j;
                  })
                }
              />
              <CarteCotation
                titre="COTATION RISQUE RÉSIDUEL"
                ref_={ref}
                cotation={an.apres}
                resultat={apres}
                onChange={(c) => maj((x) => (x.apres = c))}
                plBrut={initiale.pl}
                actions={
                  <button
                    className="discret"
                    title="Reprendre les choix de la cotation du risque brut, puis ajuster"
                    onClick={() => {
                      const copie: Cotation = JSON.parse(
                        JSON.stringify(an.initiale),
                      );
                      maj((x) => (x.apres = copie));
                    }}
                  >
                    Copier le risque brut
                  </button>
                }
              />
            </div>
            <div className="mesures-grille">
              <label className="champ champ-large">
                <span className="champ-label">
                  Dispositifs de protection préconisés et choisis
                </span>
                <Zone
                  lignes={4}
                  valeur={an.dispositifs}
                  onChange={(v) => maj((x) => (x.dispositifs = v))}
                />
              </label>
              <label className="champ champ-large">
                <span className="champ-label">
                  Solution retenue (dispositifs)
                </span>
                <Zone
                  lignes={2}
                  valeur={an.solutionDispositifs}
                  onChange={(v) => maj((x) => (x.solutionDispositifs = v))}
                />
              </label>
              <label className="champ champ-large">
                <span className="champ-label">
                  Mesures complémentaires de traitement du risque résiduel
                </span>
                <Zone
                  lignes={4}
                  valeur={an.mesures}
                  onChange={(v) => maj((x) => (x.mesures = v))}
                />
              </label>
              <label className="champ champ-large">
                <span className="champ-label">Solution retenue (mesures)</span>
                <Zone
                  lignes={2}
                  valeur={an.solutionMesures}
                  onChange={(v) => maj((x) => (x.solutionMesures = v))}
                />
              </label>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function EvenementsRedoutes({
  an,
  maj,
}: {
  an: Analyse;
  maj: (fn: (an: Analyse) => void) => void;
}) {
  const { affaire, modifier } = useAffaireOuverte();
  const [saisie, setSaisie] = useState("");
  const evts = affaire.referentiel.evenements;
  const choisis = an.evenements
    .map((id) => evts.find((e) => e.id === id))
    .filter((e) => e !== undefined);
  const disponibles = evts.filter((e) => !an.evenements.includes(e.id));

  const ajouter = () => {
    const lib = saisie.trim();
    if (!lib) return;
    const existant = evts.find(
      (e) => e.libelle.toLowerCase() === lib.toLowerCase(),
    );
    const id = existant?.id ?? nouvelId();
    modifier((a) => {
      // Un nouvel événement enrichit la Matrice ER de l'affaire : il apparaît aussitôt dans toutes les listes.
      if (!existant) a.referentiel.evenements.push({ id, libelle: lib });
    });
    maj((x) => {
      if (!x.evenements.includes(id)) x.evenements.push(id);
    });
    setSaisie("");
  };

  return (
    <div className="champ champ-large">
      <span className="champ-label">
        {estDte(affaire)
          ? "Dommage / événement redouté possible"
          : "Événements redoutés (Matrice ER)"}
      </span>
      <div className="puces">
        {choisis.map((e) => (
          <span key={e.id} className="puce">
            {e.libelle}
            <button
              className="discret"
              title="Retirer"
              onClick={() =>
                maj(
                  (x) =>
                    (x.evenements = x.evenements.filter((y) => y !== e.id)),
                )
              }
            >
              ✕
            </button>
          </span>
        ))}
      </div>
      <div className="ajout">
        <input
          list="matrice-er"
          value={saisie}
          placeholder="Choisir ou taper un nouvel événement…"
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ajouter()}
        />
        <datalist id="matrice-er">
          {disponibles.map((e) => (
            <option key={e.id} value={e.libelle} />
          ))}
        </datalist>
        <button onClick={ajouter}>
          {evts.some(
            (e) => e.libelle.toLowerCase() === saisie.trim().toLowerCase(),
          ) || !saisie.trim()
            ? "Ajouter"
            : "Créer et ajouter"}
        </button>
      </div>
    </div>
  );
}

/** Niveau 1 (S1, F1, P1) en jaune, niveau 2 (S2, F2, P2) en rouge ; S0 ou non coté : neutre. */
function niveauCritere(code: string | null): string {
  const m = code?.match(/^[SFP]([12])/);
  return m ? ` critere-n${m[1]}` : "";
}

function Critere({
  lettre,
  titre,
  code,
  children,
}: {
  lettre: string;
  titre: string;
  code: string | null;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={`critere${niveauCritere(code)}`}>
      <legend>
        <span className="critere-lettre">{lettre}</span> {titre}
        <span className={code ? "critere-code" : "critere-code critere-vide"}>
          {code ?? "?"}
        </span>
      </legend>
      {children}
    </fieldset>
  );
}

function CarteCotation({
  titre,
  ref_: ref,
  cotation,
  resultat,
  onChange,
  forceP,
  justification,
  onForceP,
  plBrut,
  actions,
}: {
  titre: string;
  ref_: Referentiel;
  cotation: Cotation;
  resultat: ResultatCotation;
  onChange: (c: Cotation) => void;
  forceP?: "P1" | "P2" | null;
  justification?: string;
  onForceP?: (p: "P1" | "P2" | null, justification: string) => void;
  plBrut?: string | null;
  actions?: React.ReactNode;
}) {
  const ligne = (label: string, el: React.ReactNode) => (
    <label className="cot-ligne">
      <span>{label}</span>
      {el}
    </label>
  );
  const avec = (patch: Partial<Cotation>) =>
    onChange({ ...cotation, ...patch });
  const brut = Boolean(onForceP);
  const expo = ref.expositions.find((o) => o.id === cotation.exposition);

  return (
    <div className="carte-cotation">
      <div className="carte-tete">
        <h3>{titre}</h3>
        {actions}
      </div>

      <Critere lettre="S" titre="SÉVÉRITÉ" code={resultat.s}>
        {ligne(
          "Gravité",
          <ChoixCotation
            valeur={cotation.gravite}
            options={ref.gravites}
            onChange={(v) => avec({ gravite: v })}
          />,
        )}
      </Critere>

      <Critere lettre="F" titre="FRÉQUENCE" code={resultat.f}>
        {ligne(
          "Fréquence",
          <ChoixCotation
            valeur={cotation.frequence}
            options={ref.frequences}
            onChange={(v) => avec({ frequence: v })}
          />,
        )}
      </Critere>

      <Critere
        lettre="P"
        titre="PROBABILITÉ / ÉVITEMENT"
        code={resultat.p ? `${resultat.p}${forceP ? " (forcé)" : ""}` : null}
      >
        {ref.facteurs.map((f, i) =>
          ligne(
            f.nom,
            <ChoixCotation
              key={f.id}
              valeur={cotation.evitement[i] ?? null}
              options={f.options}
              onChange={(v) => {
                const ev = [...cotation.evitement];
                ev[i] = v;
                avec({ evitement: ev });
              }}
            />,
          ),
        )}
        {onForceP && (
          <>
            {ligne(
              "P retenu",
              <select
                value={forceP ?? ""}
                onChange={(e) =>
                  onForceP(
                    (e.target.value || null) as "P1" | "P2" | null,
                    justification ?? "",
                  )
                }
              >
                <option value="">Calculé ({resultat.pCalcule ?? "?"})</option>
                <option value="P1">Forcer P1</option>
                <option value="P2">Forcer P2</option>
              </select>,
            )}
            {forceP && (
              <input
                className={justification?.trim() ? undefined : "a-completer"}
                value={justification ?? ""}
                placeholder="Justification du forçage (obligatoire, reprise dans le rapport)"
                onChange={(e) => onForceP(forceP, e.target.value)}
              />
            )}
          </>
        )}
      </Critere>

      <fieldset className="critere critere-expo">
        <legend>
          <span className="critere-lettre">E</span> EXPOSITION
          <span className={expo ? "critere-code" : "critere-code critere-vide"}>
            {expo ? `× ${String(expo.valeur).replace(".", ",")}` : "?"}
          </span>
          <span className="critere-note">calcul du HRN uniquement</span>
        </legend>
        {ligne(
          "Exposition",
          <ChoixCotation
            valeur={cotation.exposition}
            options={ref.expositions}
            onChange={(v) => avec({ exposition: v })}
          />,
        )}
      </fieldset>

      <div className="resultat">
        <div className="resultat-valeurs">
          <div>
            <span className="resultat-label">HRN</span>
            <Pastille niveau={resultat.niveau} hrn={resultat.hrn} />
          </div>
          {brut ? (
            <div>
              <span className="resultat-label">PLr · SIL</span>
              <strong>
                {resultat.pl ?? "?"} · {resultat.sil ?? "?"}
              </strong>
            </div>
          ) : (
            <div>
              <span className="resultat-label">PLr</span>
              <strong title="Le PLr reste celui de la cotation du risque brut">
                {plBrut ?? "?"} (risque brut)
              </strong>
            </div>
          )}
        </div>
        {brut && <GraphePL s={resultat.s} f={resultat.f} p={resultat.p} />}
      </div>
    </div>
  );
}

/** Graphe de risque S, F, P → PLr (a à e), le chemin retenu en couleur. */
function GraphePL({
  s,
  f,
  p,
}: {
  s: string | null;
  f: string | null;
  p: string | null;
}) {
  const yS = { S1: 40, S2: 120 } as const;
  const yF = (sv: "S1" | "S2", fv: "F1" | "F2") =>
    yS[sv] + (fv === "F1" ? -20 : 20);
  const yP = (sv: "S1" | "S2", fv: "F1" | "F2", pv: "P1" | "P2") =>
    yF(sv, fv) + (pv === "P1" ? -8 : 8);
  const lettre: Record<string, string> = {
    S1F1P1: "a",
    S1F1P2: "b",
    S1F2P1: "b",
    S1F2P2: "c",
    S2F1P1: "c",
    S2F1P2: "d",
    S2F2P1: "d",
    S2F2P2: "e",
  };
  const yL: Record<string, number> = { a: 30, b: 58, c: 86, d: 114, e: 142 };
  const couleur: Record<string, string> = {
    a: "#9fdc7c",
    b: "#c3e07e",
    c: "#dcd98a",
    d: "#f2b97c",
    e: "#f0906a",
  };
  const actif = s && f && p ? `${s}${f}${p}` : null;
  const traits: { d: string; on: boolean; key: string }[] = [];
  const noeuds: {
    x: number;
    y: number;
    t: string;
    on: boolean;
    key: string;
  }[] = [];
  for (const sv of ["S1", "S2"] as const) {
    const onS = s === sv;
    traits.push({ key: sv, d: `M18 80 H30 V${yS[sv]} H44`, on: onS });
    noeuds.push({ key: sv, x: 56, y: yS[sv], t: sv, on: onS });
    for (const fv of ["F1", "F2"] as const) {
      const onF = onS && f === fv;
      traits.push({
        key: sv + fv,
        d: `M68 ${yS[sv]} H80 V${yF(sv, fv)} H94`,
        on: onF,
      });
      noeuds.push({ key: sv + fv, x: 106, y: yF(sv, fv), t: fv, on: onF });
      for (const pv of ["P1", "P2"] as const) {
        const onP = onF && p === pv;
        const l = lettre[sv + fv + pv];
        traits.push({
          key: sv + fv + pv,
          d: `M118 ${yF(sv, fv)} H128 V${yP(sv, fv, pv)} H142`,
          on: onP,
        });
        noeuds.push({
          key: sv + fv + pv,
          x: 154,
          y: yP(sv, fv, pv),
          t: pv,
          on: onP,
        });
        traits.push({
          key: sv + fv + pv + "l",
          d: `M166 ${yP(sv, fv, pv)} L230 ${yL[l]}`,
          on: onP,
        });
      }
    }
  }
  const lActive = actif ? lettre[actif] : null;
  return (
    <svg
      className="graphe-pl"
      viewBox="0 0 345 162"
      role="img"
      aria-label={`Graphe de risque : ${actif ?? "incomplet"}`}
    >
      <circle cx="12" cy="80" r="6" className="gp-depart" />
      {traits.map((t) => (
        <path
          key={t.key}
          d={t.d}
          className={t.on ? "gp-trait gp-on" : "gp-trait"}
        />
      ))}
      {noeuds.map((n) => (
        <g key={n.key}>
          <rect
            x={n.x - 12}
            y={n.y - 6}
            width="24"
            height="12"
            rx="2"
            className={n.on ? "gp-noeud gp-on" : "gp-noeud"}
          />
          <text x={n.x} y={n.y + 3.5} textAnchor="middle" className="gp-texte">
            {n.t}
          </text>
        </g>
      ))}
      <text x="252" y="11" textAnchor="middle" className="gp-titre">
        PLr
      </text>
      {Object.entries(yL).map(([l, y]) => (
        <g key={l}>
          <rect
            x="232"
            y={y - 14}
            width="40"
            height="28"
            fill={couleur[l]}
            className={l === lActive ? "gp-pl gp-pl-on" : "gp-pl"}
          />
          <text
            x="252"
            y={y + 5}
            textAnchor="middle"
            className={
              l === lActive ? "gp-pl-texte gp-pl-texte-on" : "gp-pl-texte"
            }
          >
            {l}
          </text>
        </g>
      ))}
      {lActive && (
        <rect
          x="232"
          y={yL[lActive] - 14}
          width="40"
          height="28"
          className="gp-pl-cadre"
        />
      )}
      <polygon points="282,18 296,18 289,154" className="gp-echelle" />
      <text x="300" y="26" className="gp-echelle-texte">
        Faible
      </text>
      <text x="300" y="152" className="gp-echelle-texte">
        Élevé
      </text>
    </svg>
  );
}
