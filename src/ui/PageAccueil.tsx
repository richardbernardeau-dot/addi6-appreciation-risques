import type { Identification } from '../model/types';
import { useAffaireOuverte } from '../state';
import { Aide, Champ, Choix, DateChamp, Section, Texte } from './champs';

export function EcranPageAccueil() {
  const { affaire, modifier, chemin, enregistrer } = useAffaireOuverte();
  const i = affaire.identification;
  const maj = <K extends keyof Identification>(k: K) => (v: Identification[K]) =>
    modifier((a) => {
      a.identification[k] = v;
    });

  return (
    <>
      <Section titre="Page d'accueil">
        <Aide>Seul le type (client ou fournisseur) est indispensable. Une donnée inconnue peut rester vide ou être notée « ? ».</Aide>
        <div className="grille">
          <Champ label="Type">
            <Choix
              valeur={i.type}
              vide="—"
              options={[
                { id: 'client', libelle: 'Client' },
                { id: 'fournisseur', libelle: 'Fournisseur' },
              ]}
              onChange={(v) => maj('type')(v ?? 'client')}
            />
          </Champ>
          <Champ label={i.type === 'client' ? 'Client' : 'Fournisseur'}>
            <Texte valeur={i.client} onChange={maj('client')} />
          </Champ>
          <Champ label="Sous-dossier machine (rangement)">
            <Texte valeur={i.dossierMachine ?? ''} onChange={maj('dossierMachine')} placeholder="vide = dossier du client" />
          </Champ>
          <Champ label="Rangement du fichier">
            <button
              title="Crée le dossier client / fournisseur (et machine) s'il manque, puis ouvre « Enregistrer sous » dedans"
              onClick={() => void enregistrer(true)}
            >
              {chemin ? 'Ranger dans le dossier client / fournisseur…' : 'Créer le dossier et enregistrer…'}
            </button>
          </Champ>
          <Champ label="Fabricant">
            <Texte valeur={i.fabricant} onChange={maj('fabricant')} />
          </Champ>
          <Champ label="Site">
            <Texte valeur={i.site} onChange={maj('site')} />
          </Champ>
          <Champ label="Désignation de la machine / ligne">
            <Texte valeur={i.machine} onChange={maj('machine')} />
          </Champ>
          <Champ label="Numéro de la machine">
            <Texte valeur={i.numeroMachine} onChange={maj('numeroMachine')} />
          </Champ>
          <Champ label="Machine">
            <Choix
              valeur={i.etat || null}
              options={[
                { id: 'neuve', libelle: 'Neuve' },
                { id: 'modifiee', libelle: 'Modifiée' },
                { id: 'renovee', libelle: 'Rénovée' },
              ]}
              onChange={(v) => maj('etat')(v ?? '')}
            />
          </Champ>
          <Champ label="Date de fabrication">
            <DateChamp valeur={i.dateFabrication} onChange={maj('dateFabrication')} />
          </Champ>
          {(i.etat === 'modifiee' || i.etat === 'renovee') && (
            <Champ label="Date de modification / rénovation">
              <DateChamp valeur={i.dateModification} onChange={maj('dateModification')} />
            </Champ>
          )}
          <Champ label="Norme de type C applicable">
            <Texte valeur={i.normeC} onChange={maj('normeC')} placeholder="Aucune / ?" />
          </Champ>
        </div>
      </Section>

      <Section titre="Cartouche">
        <div className="grille">
          <Champ label="Affaire">
            <Texte valeur={i.numeroAffaire} onChange={maj('numeroAffaire')} />
          </Champ>
          <Champ label="Réf. document">
            <Texte valeur={i.refDocument} onChange={maj('refDocument')} />
          </Champ>
          <Champ label="Date">
            <DateChamp valeur={i.date} onChange={maj('date')} />
          </Champ>
          <Champ label="Indice">
            <Texte valeur={i.indice} onChange={maj('indice')} />
          </Champ>
          <Champ label="Rédacteur">
            <Texte valeur={i.redacteur} onChange={maj('redacteur')} />
          </Champ>
          <Champ label="Revu par">
            <Texte valeur={i.revuPar} onChange={maj('revuPar')} />
          </Champ>
        </div>
      </Section>

      <Section titre="Historique des versions">
        <Aide>Le bouton « Nouvelle version » en haut ajoute une ligne, archive le fichier précédent et enregistre la nouvelle version sous un nom daté.</Aide>
        <table className="tableau">
          <thead>
            <tr>
              <th>Indice</th>
              <th>Date</th>
              <th>Auteur</th>
              <th>Motif</th>
            </tr>
          </thead>
          <tbody>
            {[...affaire.versions].reverse().map((v) => (
              <tr key={v.id}>
                <td>{v.indice}</td>
                <td>{new Date(v.date).toLocaleDateString('fr-FR')}</td>
                <td>{v.auteur}</td>
                <td>
                  <input
                    value={v.motif}
                    onChange={(e) =>
                      modifier((a) => {
                        const x = a.versions.find((y) => y.id === v.id);
                        if (x) x.motif = e.target.value;
                      })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}
