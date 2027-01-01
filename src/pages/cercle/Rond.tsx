import { teinte } from "../../composants/Base";
import { Picto } from "../../composants/Picto";
import type { Personne } from "../../outils/journal";
import { COULEURS_DES_LIENS, initiales, lienDe } from "../../outils/liens";

/** Le visage de quelqu'un : sa photo, son symbole ou ses initiales. */
export const Rond = ({ personne: p, grand }: { personne: Personne; grand?: boolean }) => (
  <span
    className={"rond-de-personne" + (grand ? " grand" : "") + (p.mort ? " parti" : "")}
    style={teinte(COULEURS_DES_LIENS[lienDe(p)])}
    aria-hidden="true"
  >
    {p.img ? <img src={p.img} alt="" /> : p.ico ? <Picto nom={p.ico} /> : initiales(p.name)}
  </span>
);
