# Nisshin 2

Le même journal que la version 1 (`../nisshin-maquette.html`), réécrit en petits fichiers avec React et Motion.
Les deux versions vivent côte à côte et ne partagent pas leurs données.

| Dossier | Contenu |
| --- | --- |
| `src/pages` | un fichier par page de l'app |
| `src/composants` | les morceaux communs : boutons, menus, champs |
| `src/animations` | l'ouverture, l'orbe et la carte du cercle, en plusieurs façons de bouger |
| `src/donnees` | les questions, œuvres, mots et règles de tri |
| `src/outils` | dates, journal, météo, copie, langue |
| `src/style` | les couleurs et les styles |
| `android` | la fabrication de l'app Android ; son code Java est celui de `../android` |
| `essais` | l'essai automatique |

- Voir l'app pendant qu'on la modifie : `npm install`, puis `npm run dev`.
- Fabriquer la version finale dans `dist` : `npm run build`. Quatre polices sont alors téléchargées, car leur licence
  interdit de les déposer dans ce dépôt public.
- Tout essayer : `npm run build && npm run essai` (demande Playwright).

À ne jamais changer, sous peine de perdre le journal des téléphones : la clé `nisshin2.journal`, l'identifiant Android
`fr.nisshin.app2`, l'adresse de la page dans `MainActivity.java`, et les intitulés français des questions, qui servent
de noms de rangement.
