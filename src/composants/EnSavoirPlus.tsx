import { anglais, tr } from "../outils/langue";
import { wikipedia } from "../outils/liens";
import { LienExterne } from "./Base";
import { Picto } from "./Picto";

/** Le petit dessin en haut à droite d'une carte : il ouvre la page de Wikipédia dans le navigateur. */
export const EnSavoirPlus = ({ fr, en }: { fr: string; en: string }) => (
  <LienExterne
    className="savoir-plus"
    vers={wikipedia(anglais() ? en : fr)}
    aria-label={tr("En savoir plus : ") + (anglais() ? en : fr)}
  >
    <Picto nom="ouvrir" />
  </LienExterne>
);
