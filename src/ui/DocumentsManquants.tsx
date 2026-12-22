import { aObtenir } from '../model/affaire';
import { aujourdhui, nouvelId } from '../model/affaire';
import type { DocumentManquant } from '../model/types';
import { useAffaireOuverte } from '../state';
import { Aide, Section } from './champs';

export const DOCUMENTS_TYPES = [
  "Notice d'instructions",
  'Plans d’ensemble et de détail',
  'Schémas électriques',
  'Schémas pneumatiques / hydrauliques',
  'Déclaration CE de conformité (ou d’incorporation)',
  'Appréciation des risques du fabricant',
  'Certificats des composants de sécurité',
];

const ETATS: { id: DocumentManquant['etat']; libelle: string }[] = [
  { id: 'a-demander', libelle: 'À demander' },
  { id: 'demande', libelle: 'Demandé' },
  { id: 'recu', libelle: 'Reçu' },
  { id: 'non-necessaire', libelle: 'Pas nécessaire' },
];

export function EcranDocumentsManquants() {
  const { affaire, modifier } = useAffaireOuverte();
  const docs = affaire.documentsManquants;

  const ajouter = (intitule = '') =>
    modifier((a) => {
      a.documentsManquants.push({ id: nouvelId(), intitule, etat: 'a-demander', dateDemande: '', commentaire: '' });
    });

  const maj = (id: string, fn: (d: DocumentManquant) => void) =>
    modifier((a) => {
      const d = a.documentsManquants.find((x) => x.id === id);
      if (d) fn(d);
    });

  const absents = DOCUMENTS_TYPES.filter((t) => !docs.some((d) => d.intitule === t));
  const restants = docs.filter((d) => aObtenir(d)).length;

  return (
    <Section
      titre={`Documents manquants (${restants} à obtenir)`}
      actions={
        <>
          {absents.length > 0 && (
            <button onClick={() => absents.forEach((t) => ajouter(t))} title={absents.join('\n')}>
              + Ajouter les documents types ({absents.length})
            </button>
          )}
          <button className="principal" onClick={() => ajouter()}>
            + Ajouter un document
          </button>
        </>
      }
    >
      <Aide>Liste des documents à réclamer au client ou au fabricant. La numérotation D1, D2… suit l'ordre du tableau et sera reprise dans le rapport.</Aide>
      <table className="tableau">
        <thead>
          <tr>
            <th style={{ width: 50 }}>N°</th>
            <th>Document</th>
            <th style={{ width: 140 }}>État</th>
            <th style={{ width: 150 }}>Demandé le</th>
            <th style={{ width: '30%' }}>Commentaire</th>
            <th style={{ width: 110 }} />
          </tr>
        </thead>
        <tbody>
          {docs.map((d, i) => (
            <tr key={d.id} className={aObtenir(d) ? undefined : 'ligne-terminee'}>
              <td className="numero">D{i + 1}</td>
              <td>
                <input value={d.intitule} onChange={(e) => maj(d.id, (x) => (x.intitule = e.target.value))} />
              </td>
              <td>
                <select
                  value={d.etat}
                  onChange={(e) =>
                    maj(d.id, (x) => {
                      x.etat = e.target.value as DocumentManquant['etat'];
                      if (x.etat === 'demande' && !x.dateDemande) x.dateDemande = aujourdhui();
                    })
                  }
                >
                  {ETATS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.libelle}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <input type="date" value={d.dateDemande ?? ''} onChange={(e) => maj(d.id, (x) => (x.dateDemande = e.target.value))} />
              </td>
              <td>
                <input value={d.commentaire} onChange={(e) => maj(d.id, (x) => (x.commentaire = e.target.value))} />
              </td>
              <td className="actions-ligne">
                <button
                  className="discret"
                  title="Monter"
                  onClick={() =>
                    modifier((a) => {
                      const l = a.documentsManquants;
                      if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
                    })
                  }
                >
                  ▲
                </button>
                <button
                  className="discret"
                  title="Descendre"
                  onClick={() =>
                    modifier((a) => {
                      const l = a.documentsManquants;
                      if (i < l.length - 1) [l[i + 1], l[i]] = [l[i], l[i + 1]];
                    })
                  }
                >
                  ▼
                </button>
                <button
                  className="discret"
                  title="Supprimer"
                  onClick={() =>
                    modifier((a) => {
                      a.documentsManquants = a.documentsManquants.filter((x) => x.id !== d.id);
                    })
                  }
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
