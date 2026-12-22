import { photosNumerotees } from '../export/donnees';
import { useAffaireOuverte } from '../state';
import { Aide, Section } from './champs';

/** Toutes les photos de l'affaire en grand, classées par sous-ensemble ; un clic ouvre le bloc. */
export function EcranAnnexePhotos({ allerA }: { allerA: (sousEnsembleId: string, tacheId: string) => void }) {
  const { affaire } = useAffaireOuverte();
  const photos = photosNumerotees(affaire);
  return (
    <Section titre={`Annexe photos (${photos.length})`}>
      {photos.length ? (
        <Aide>Telle qu'elle sort à la fin du PDF et dans l'onglet Photos de l'Excel. Clique sur une photo pour ouvrir son bloc d'analyse.</Aide>
      ) : (
        <Aide>Aucune photo pour l'instant : ajoute-les dans les blocs d'analyse (zone « Photos »).</Aide>
      )}
      <div className="annexe-photos">
        {photos.map((p) => (
          <figure key={p.photo.id} className="annexe-photo" onClick={() => allerA(p.bloc.se.id, p.bloc.tache.id)} title="Ouvrir le bloc">
            <img src={p.photo.image} alt={p.repere} />
            <figcaption>{p.repere}</figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}
