# Les photos de Véro

Site de photos par thème, sans outil à installer : HTML, CSS et JavaScript simples.

- `index.html`, `style.css`, `commun.js`, `site.js` : le site public.
- `atelier.js` : l'atelier (adresse du site suivie de `#atelier`), pour ajouter, classer, légender et publier.
- `doublons.js` : repère les photos en double ou presque pareilles, pour l'atelier.
- `data/site.json` : titres, thèmes, légendes. Écrit par l'atelier.
- `photos/` : chaque photo en deux tailles, `ID.jpg` et `ID-s.jpg`.
- `fonts/` : polices Newsreader (titres) et Familjen Grotesk (textes), licences dans `LICENSE-newsreader.txt` et `LICENSE.txt`.

## Mise en ligne (GitHub Pages)

1. Dépôt public, branche `main`, ces fichiers à la racine.
2. Settings > Pages > Deploy from a branch > `main` / root.
3. Ouvrir l'adresse en `.github.io`, puis « Atelier », et suivre les étapes pour la clé.

Hors de `.github.io`, l'atelier est en mode essai et ne publie rien.
