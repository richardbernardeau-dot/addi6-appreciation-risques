# ADDI6 – Appréciation des risques EN ISO 12100

Appli Windows de saisie et de présentation des appréciations des risques machines (EN ISO 12100:2010),
sur le modèle de l'Excel `DS6.1-04C - Risk Assessment ISO 12100` (rev3 du 21/12/2026).

## Principe

- Une affaire = un fichier `.addi6ar`, rangé dans le dossier Drive `CONFORMITE\1 - CLIENTS\<CLIENT>\` ou `2 - FOURNISSEURS\<FOURNISSEUR>\`.
- Déroulé : 1) découpage en sous-ensembles, 2) opérations et tâches avec le client (DATA), 3) analyse bloc par bloc
  (situation dangereuse, événements redoutés, cotation initiale, mesures, cotation après mesures).
- AUTRES RISQUES regroupe ce qui ne relève pas de la production (« TOUS » dans DATA).
- Cotation reprise de la rev3 : HRN = Gravité × Fréquence × Σ facteurs d'évitement × Exposition ; niveau par seuils ;
  P2 si un score C ou trois scores B (forçage P1/P2 possible, avec justification) ; PLr par le graphe S, F, P.
- Rien n'est en ligne : le programme travaille sur le PC, le code reste dans ce dépôt privé.

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `src/model` | Modèle de données, référentiel (Reference Tables + Matrice ER), moteur de cotation, passerelle rev3 |
| `src/storage` | Ouverture / enregistrement du fichier d'affaire, archives, sauvegarde automatique |
| `src/ui` | Écrans |
| `src-tauri` | Emballage Windows (Tauri 2) et accès aux fichiers |
| `tests` | Tests : les 21 blocs de la rev3 KOSME doivent donner exactement les mêmes HRN, niveaux, P et PLr |

## Commandes

```
npm install
npm test          # tests du moteur de cotation
npm run dev       # interface dans un navigateur (développement)
npm run tauri dev # appli Windows en développement
npm run tauri build
```

L'installateur Windows est fabriqué par GitHub Actions (workflow « Installateur Windows ») :
version publiée dans l'onglet Releases à chaque envoi sur main (numéro de `src-tauri/tauri.conf.json`),
et artefact `installateur-windows` dans l'onglet Actions.

## Lots

1. Cœur : affaire, sous-ensembles, DATA, blocs, cotations, fichier d’affaire — fait (v0.1.x)
2. Synthèse complète, contrôles, documents manquants, référentiel modifiable — fait (v0.2.0)
3. Exports PDF A3 paysage et Excel au format rev3 — fait (v0.3.0)
4. Photos, import d'un Excel rev3, confort de saisie
5. Second utilisateur (verrou d'affaire)
