import { GRAND } from "../outils/ecran";
import "./ordinateur.css";
import { suivreLesColonnes } from "./colonnes";
import { retrouverLeFichier } from "./fichier";
import { suivreLeClavier } from "./clavier";

/* La version ordinateur : la même app, les mêmes pages, autrement posées. Rien d'ici ne se charge sur un téléphone. */
const large = matchMedia(GRAND),
  // Un univers a son propre dessin, pensé pour une colonne : il la garde, au milieu de l'écran.
  poser = () => document.body.toggleAttribute("data-large", large.matches && !document.body.dataset.u);
poser();
new MutationObserver(poser).observe(document.body, { attributeFilter: ["data-u"] });
large.addEventListener("change", poser);
suivreLesColonnes();
suivreLeClavier();
/** Le fichier de la copie, s'il a déjà été choisi. À appeler une fois les photos relues. */
export const relierLeTelephone = retrouverLeFichier;
