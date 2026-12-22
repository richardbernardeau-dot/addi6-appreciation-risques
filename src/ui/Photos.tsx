import { useRef, useState } from 'react';
import { photoDepuisFichier, poidsImage, poidsLisible } from '../model/photos';
import type { Analyse } from '../model/types';
import { useAffaireOuverte } from '../state';

/**
 * Photos d'un bloc : ajout par fichier, glisser-déposer ou Ctrl+V. Chaque photo est réduite
 * (1280 px, JPEG) pour garder un fichier d'affaire et des exports légers.
 */
export function PhotosBloc({ an, maj }: { an: Analyse; maj: (fn: (an: Analyse) => void) => void }) {
  const { afficherMessage } = useAffaireOuverte();
  const entree = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);
  const [agrandie, setAgrandie] = useState<string | null>(null);
  const photos = an.photos ?? [];

  const ajouter = async (fichiers: Blob[]) => {
    const images = fichiers.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    try {
      const nouvelles = await Promise.all(images.map((f) => photoDepuisFichier(f)));
      maj((x) => {
        x.photos = [...(x.photos ?? []), ...nouvelles];
      });
      const poids = nouvelles.reduce((s, p) => s + poidsImage(p.image), 0);
      afficherMessage(`${nouvelles.length} photo(s) ajoutée(s), réduites à ${poidsLisible(poids)} au total.`);
    } catch {
      afficherMessage("Image illisible : enregistre-la en JPEG ou PNG puis réessaie (les photos HEIC d'iPhone ne sont pas lues).");
    }
  };

  const deplacer = (i: number, sens: -1 | 1) =>
    maj((x) => {
      const p = x.photos!;
      const j = i + sens;
      if (j < 0 || j >= p.length) return;
      [p[i], p[j]] = [p[j], p[i]];
    });

  const vue = photos.find((p) => p.id === agrandie);

  return (
    <div
      className={survol ? 'photos survol' : 'photos'}
      tabIndex={0}
      onPaste={(e) => {
        const f = [...e.clipboardData.files];
        if (f.length) {
          e.preventDefault();
          void ajouter(f);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSurvol(false);
        void ajouter([...e.dataTransfer.files]);
      }}
    >
      <div className="photos-tete">
        <span className="champ-label">Photos ({photos.length})</span>
        <button onClick={() => entree.current?.click()}>+ Ajouter des photos…</button>
        <span className="petit">ou glisse-les ici, ou clique ici puis Ctrl+V. Elles sont réduites automatiquement et figurent dans le PDF et l'Excel.</span>
        <input
          ref={entree}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            void ajouter([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </div>
      {photos.length > 0 && (
        <div className="photos-liste">
          {photos.map((p, i) => (
            <figure key={p.id} className="photo">
              <img src={p.image} alt={p.legende || `Photo ${i + 1}`} onClick={() => setAgrandie(p.id)} title="Agrandir" />
              <input
                value={p.legende}
                placeholder="Légende (facultative)"
                onChange={(e) =>
                  maj((x) => {
                    const q = x.photos!.find((y) => y.id === p.id);
                    if (q) q.legende = e.target.value;
                  })
                }
              />
              <div className="photo-actions">
                <button className="discret" disabled={i === 0} onClick={() => deplacer(i, -1)} title="Avancer">
                  ◀
                </button>
                <span className="petit">{poidsLisible(poidsImage(p.image))}</span>
                <button className="discret" disabled={i === photos.length - 1} onClick={() => deplacer(i, 1)} title="Reculer">
                  ▶
                </button>
                <button
                  className="discret"
                  title="Retirer la photo"
                  onClick={() =>
                    maj((x) => {
                      x.photos = x.photos!.filter((y) => y.id !== p.id);
                    })
                  }
                >
                  ✕
                </button>
              </div>
            </figure>
          ))}
        </div>
      )}
      {vue && (
        <div className="voile" onClick={() => setAgrandie(null)}>
          <figure className="photo-grande">
            <img src={vue.image} alt={vue.legende} />
            {vue.legende && <figcaption>{vue.legende}</figcaption>}
          </figure>
        </div>
      )}
    </div>
  );
}
