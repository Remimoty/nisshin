import { CHAMPS_PRINCIPAUX, themeDe, type Champ, type Tuile } from "../donnees/themes";
import { reponses, type Journal } from "./journal";

/** Champs qui n'empêchent pas une tuile d'être complète. */
const facultatif = ({ type, nom }: Champ) => type == "case" || type == "texte" || nom == "Exercice pour le cerveau";

/** L'essentiel de la tuile est rempli. */
export const essentielRempli = (j: Journal, jour: string, tuile: Tuile) =>
  tuile.themes.every(id =>
    themeDe(id).champs.every(
      champ =>
        facultatif(champ) || !CHAMPS_PRINCIPAUX[id].includes(champ.nom) || reponses(j, jour, id)[champ.nom] != null,
    ),
  );

/** Tout est rempli, même les détails. */
export const toutRempli = (j: Journal, jour: string, tuile: Tuile) =>
  tuile.themes.every(id =>
    themeDe(id).champs.every(
      ({ type, nom }) => type == "case" || type == "poids" || reponses(j, jour, id)[nom] != null,
    ),
  );

/** Terminée : marquée à la main, ou remplie. */
export const terminee = (j: Journal, jour: string, tuile: Tuile) =>
  j.end?.[jour]?.[tuile.nom] ??
  (tuile.nom != "Plus" &&
    tuile.themes.some(id => Object.keys(reponses(j, jour, id)).length) &&
    essentielRempli(j, jour, tuile));
