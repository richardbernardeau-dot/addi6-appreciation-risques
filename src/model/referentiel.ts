import { migrerReferentiel } from './libelles';
import type { Referentiel } from './types';

// Bibliothèque par défaut : reprise à l'identique de l'onglet « Reference Tables »
// et de l'onglet « Matrice ER » de la rev3 (DS6.1-04C - Risk Assessment ISO 12100_v21_12_2026_rev3).
// Chaque nouvelle affaire en reçoit une copie, modifiable sans toucher aux affaires passées.

export function referentielParDefaut(): Referentiel {
  return migrerReferentiel(structuredClone(BIBLIOTHEQUE));
}

// Libellés complets de la rev3, séparés en désignation + explication par migrerReferentiel().
const BIBLIOTHEQUE = {
  gravites: [
    { id: 'g1', valeur: 0.1, s: 'S0', libelle: 'Dommage matériel ou environnemental seul, sans atteinte aux personnes (ex. pollution). Pas de PLr personnes.' },
    { id: 'g2', valeur: 0.5, s: 'S1', libelle: 'LESION LEGERE : réversible sans séquelle ni arrêt prolongé : ecchymose, hématome, pincement léger, coupure superficielle sans complication.' },
    { id: 'g3', valeur: 1, s: 'S1', libelle: 'LESION MODEREE :  réversible, sans séquelle prévisible. Soins simples, arrêt de travail court. Fracture sans déplacement et sans séquelle' },
    { id: 'g4', valeur: 3, s: 'S2', libelle: "LESION GRAVE :  irréversible nécessitant un traitement lourd (chirurgie, immobilisation longue ou rééducation). Le risque de séquelle n'est pas exclu" },
    { id: 'g5', valeur: 5, s: 'S2', libelle: 'LESION TRES GRAVE LIMITEE : irréversible, avec séquelles (doigt coupé).' },
    { id: 'g6', valeur: 8, s: 'S2', libelle: 'LESION GRAVE IMPORTANTE : irréversible, avec séquelles (amputation).' },
    { id: 'g7', valeur: 15, s: 'S2', libelle: 'LESION MAJEURE MORTELLE' },
  ],
  frequences: [
    { id: 'f1', valeur: 1, f: 'F1', libelle: 'Accès délibéré : ≤ 1 accès par poste (8 h).' },
    { id: 'f2', valeur: 1, f: 'F1', libelle: 'Accès obligatoire : ≤ 1 accès par poste (8 h).' },
    { id: 'f3', valeur: 1.5, f: 'F1', libelle: 'Accès fortuit : ≤ 1 accès par poste (8 h).' },
    { id: 'f4', valeur: 2, f: 'F1', libelle: 'FREQUENCE TRES FAIBLE : > 1 accès par poste et ≤ 1 accès par heure.' },
    { id: 'f5', valeur: 3, f: 'F1', libelle: "FREQUENCE FAIBLE à MOYENNE : > 1 et ≤ 4 accès par heure (au plus un toutes les 15 min). Et si la durée cumulée d'exposition est ≤ 1/20 du temps de fonctionnement" },
    { id: 'f6', valeur: 8, f: 'F2', libelle: "FREQUENCE MOYENNE : si la durée cumulée d'exposition est > 1/20 du temps de fonctionnement" },
    { id: 'f7', valeur: 8, f: 'F2', libelle: 'FREQUENCE MOYENNE : > 4 et ≤ 15 accès par heure.' },
    { id: 'f8', valeur: 10, f: 'F2', libelle: 'FREQUENCE MOYENNE à ELEVEE : Accès > 15 et ≤ 25 accès par heure.' },
    { id: 'f9', valeur: 15, f: 'F2', libelle: 'FREQUENCE ELEVEE : > 25 accès par heure.' },
  ],
  facteurs: [
    {
      id: 'utilisateur',
      nom: 'Utilisateur',
      options: [
        { id: 'u1', valeur: 2, score: 'B', libelle: 'Utilisation de la machine par personne NON qualifiée' },
        { id: 'u2', valeur: 1, score: 'A', libelle: 'Utilisation de la machine par personne QUALIFIEE' },
      ],
    },
    {
      id: 'vitesse',
      nom: 'Vitesse',
      options: [
        { id: 'v1', valeur: 8, score: 'C', libelle: "Vitesse TRES RAPIDE de la machine qui peut occasionner un événement dangereux et temps possible pour s'écarter du danger - par exemple < 1 s" },
        { id: 'v2', valeur: 4, score: 'B', libelle: "Vitesse MOYENNE de la machine qui peut occasionner un événement dangereux et temps possible pour s'écarter du danger - par exemple entre 1 et 3 s" },
        { id: 'v3', valeur: 1, score: 'A', libelle: "Vitesse FAIBLE de la machine qui peut occasionner un événement dangereux et temps possible pour s'écarter du danger - > à 3 s" },
      ],
    },
    {
      id: 'ecartement',
      nom: 'Écartement',
      options: [
        { id: 'e1', valeur: 8, score: 'C', libelle: "IMPOSSIBILITE spatiale de s'écarter du phénomène dangereux" },
        { id: 'e2', valeur: 4, score: 'B', libelle: "POSSIBILITE spatiale de s'écarter du phénomène dangereux - OCCASIONNELLE ou RAREMENT POSSIBLE" },
        { id: 'e3', valeur: 1, score: 'A', libelle: "POSSIBILITE spatiale de s'écarter du phénomène dangereux - FACILEMENT POSSIBLE" },
      ],
    },
    {
      id: 'reconnaissance',
      nom: 'Reconnaissance',
      options: [
        { id: 'r1', valeur: 8, score: 'C', libelle: 'IMPOSSIBILITE de reconnaissance/conscience du phénomène dangereux' },
        { id: 'r2', valeur: 4, score: 'B', libelle: 'POSSIBILITE de reconnaissance/conscience du phénomène dangereux - OCCASIONNELLE ou RAREMENT POSSIBLE' },
        { id: 'r3', valeur: 1, score: 'A', libelle: 'POSSIBILITE de reconnaissance/conscience du phénomène dangereux - FACILEMENT POSSIBLE' },
      ],
    },
    {
      id: 'complexite',
      nom: 'Complexité',
      options: [
        { id: 'c1', valeur: 2, score: 'B', libelle: 'COMPLEXITE des opérations - MOYENNE à ELEVEE' },
        { id: 'c2', valeur: 1, score: 'A', libelle: 'COMPLEXITE des opérations - FAIBLE' },
      ],
    },
  ],
  expositions: [
    { id: 'x1', valeur: 0.5, libelle: 'EXPOSITION très FAIBLE : Annuelle' },
    { id: 'x2', valeur: 0.75, libelle: 'EXPOSITION FAIBLE à MOYENNE : Mensuelle' },
    { id: 'x3', valeur: 1, libelle: 'EXPOSITION MOYENNE : Semaine' },
    { id: 'x4', valeur: 1.5, libelle: 'EXPOSITION MOYENNE à ELEVEE : Journalière' },
    { id: 'x5', valeur: 2, libelle: 'EXPOSITION ELEVEE : Horaire' },
    { id: 'x6', valeur: 2.5, libelle: 'PERMANENTE' },
  ],
  // Bornes hautes incluses (colonne I de Reference Tables), libellés et couleurs de la rev3.
  niveaux: [
    { max: 1, libelle: 'Acceptable', couleur: '#53A4E1', delai: 'Accept Risk' },
    { max: 5, libelle: 'Very Low', couleur: '#32CD32', delai: '1 Year' },
    { max: 10, libelle: 'Low', couleur: '#32CD32', delai: '3 Months' },
    { max: 50, libelle: 'Significant', couleur: '#F6FB21', delai: '1 Month' },
    { max: 100, libelle: 'High', couleur: '#F6FB21', delai: '1 Week' },
    { max: 500, libelle: 'Very High Risk', couleur: '#FFA500', delai: '1 Day' },
    { max: 1000, libelle: 'Severe Risk', couleur: '#FFA500', delai: 'Immediately' },
    { max: Number.MAX_VALUE, libelle: 'Extreme', couleur: '#E14949', delai: 'Immediate Action' },
  ],
  graphePL: {
    S1F1P1: { pl: 'PL(a)', sil: 'N/A' },
    S1F1P2: { pl: 'PL(b)', sil: 'SIL 1' },
    S1F2P1: { pl: 'PL(b)', sil: 'SIL 1' },
    S1F2P2: { pl: 'PL(c)', sil: 'SIL 1' },
    S2F1P1: { pl: 'PL(c)', sil: 'SIL 1' },
    S2F1P2: { pl: 'PL(d)', sil: 'SIL 2' },
    S2F2P1: { pl: 'PL(d)', sil: 'SIL 2' },
    S2F2P2: { pl: 'PL(e)', sil: 'SIL 3' },
  },
  evenements: [
    'Bruit',
    'Brûlure Chimique',
    'Brûlures thermiques',
    'Chocs Bâti machine',
    'Chocs électriques',
    "Chutes d'objets",
    'Chutes de hauteur',
    'Chutes de plain pied',
    'Coupures, piqûres',
    'Douleur, TMS',
    'Ecrasement, pincement',
    'Entraînement, happement',
    'Incendie',
    'Inhalation de fumées, poussières',
    'Points rentrants',
    'Rayonnement laser réfléchi ou diffus',
    'Rayonnement optique',
  ].map((libelle, i) => ({ id: `er${i + 1}`, libelle })),
} as unknown as Referentiel;
