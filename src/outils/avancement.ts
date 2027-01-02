import { SEULEMENT_SI, type Champ, type Tuile } from "../donnees/themes";
import { reponses, type Journal } from "./journal";
import { champsDe } from "./panneaux";

/** Champs qui n'empêchent pas une tuile d'être complète. */
const A_LA_CARTE = [
    "Exercice pour le cerveau",
    "Mal de tête au réveil",
    ...Object.keys(SEULEMENT_SI).map(c => c.split("|")[1]),
  ],
  facultatif = ({ type, nom }: Champ) => type == "case" || type == "texte" || A_LA_CARTE.includes(nom);

/** L'essentiel de la tuile est rempli. */
export const essentielRempli = (j: Journal, jour: string, tuile: Tuile) =>
  tuile.themes.every(id =>
    champsDe(j, id).principaux.every(champ => facultatif(champ) || reponses(j, jour, id)[champ.nom] != null),
  );

/** Terminée : marquée à la main, ou remplie. */
export const terminee = (j: Journal, jour: string, tuile: Tuile) =>
  j.end?.[jour]?.[tuile.nom] ??
  (tuile.nom != "Plus" &&
    tuile.themes.some(id => Object.keys(reponses(j, jour, id)).length) &&
    essentielRempli(j, jour, tuile));
