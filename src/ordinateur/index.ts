import { changerDEcran, GRAND } from "../outils/ecran";
import "./ordinateur.css";
import { suivreLeClavier } from "./clavier";
import { suivreLesColonnes } from "./colonnes";
import { retrouverLeFichier } from "./fichier";
import { Lateral } from "./Lateral";
import { TableauDeBord } from "./TableauDeBord";

/* La version ordinateur : les mêmes pages et les mêmes données, dans une mise en page de bureau. Rien d'ici ne se charge sur un téléphone. */
const large = matchMedia(GRAND),
  // Un univers a son propre dessin, pensé pour une colonne : il la garde, au milieu de l'écran.
  poser = () => {
    const oui = large.matches && !document.body.dataset.u;
    if (oui == "large" in document.body.dataset) return;
    document.body.toggleAttribute("data-large", oui);
    changerDEcran(oui ? { Lateral, TableauDeBord } : null);
  };
poser();
new MutationObserver(poser).observe(document.body, { attributeFilter: ["data-u"] });
large.addEventListener("change", poser);
suivreLesColonnes();
suivreLeClavier();
/** Le fichier de la copie, s'il a déjà été choisi. À appeler une fois les photos relues. */
export const relierLeTelephone = retrouverLeFichier;
