import { GRAND } from "../outils/ecran";
import "./ordinateur.css";
import { suivreLesColonnes } from "./colonnes";
import { retrouverLeFichier } from "./fichier";
import { suivreLeClavier } from "./clavier";

/* La version ordinateur : la même app, les mêmes pages, autrement posées. Rien d'ici ne se charge sur un téléphone. */
const large = matchMedia(GRAND),
  poser = () => document.body.toggleAttribute("data-large", large.matches);
poser();
large.addEventListener("change", poser);
suivreLesColonnes();
suivreLeClavier();
/** Le fichier de la copie, s'il a déjà été choisi. À appeler une fois les photos relues. */
export const relierLeTelephone = retrouverLeFichier;
