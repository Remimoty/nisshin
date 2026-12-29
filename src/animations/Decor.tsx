import { useMemo } from "react";
import { useJournal } from "../outils/journal";
import { CERCLE, useNavigation } from "../outils/navigation";
import { point } from "./particules";
import { enso, hasard } from "./pinceau";
import { avecCadres, useFinesse, useMouvement } from "./reglage";

/** Des grains épars, plus nombreux sur les bords de l'écran que devant le texte. Dessin de 400 sur 800. */
const semer = (nombre: number) =>
  [0, 1].map(couche =>
    Array.from({ length: nombre }, (_, i) => {
      const alea = hasard(i + couche * 70),
        cote = i % 2 ? 1 : -1,
        x = 200 + cote * (200 - 90 * alea * alea);
      return point(x, hasard(i + 200 + couche * 70) * 800);
    }).join(""),
  );

/** Ce qui habille le fond de toutes les pages : un ensō très pâle, ou des grains qui dérivent puis se posent. */
export function Decor() {
  const j = useJournal(),
    mouvement = useMouvement(),
    { quantite, taille } = useFinesse(),
    grains = useMemo(() => semer(Math.round(26 * quantite)), [quantite]),
    { accueil, page } = useNavigation();
  if (!avecCadres(j)) return null;
  if (mouvement == "encre")
    return (
      <svg className="decor encre-pale" viewBox="-130 -130 260 260" aria-hidden="true">
        <path d={enso(taille).join("")} />
      </svg>
    );
  // La carte du Cercle a déjà ses propres grains.
  if (mouvement != "jarvis" || page == CERCLE) return null;
  // Une nouvelle clé à chaque page : les grains se remettent en mouvement, puis se posent. Un dessin par couche : le
  // téléphone les déplace alors sans les redessiner.
  return grains.map((d, i) => (
    <svg
      key={(accueil ? "accueil" : String(page)) + i}
      className="decor grains"
      viewBox="0 0 400 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path d={d} strokeWidth={(1.6 + i * 0.9) * taille} />
    </svg>
  ));
}
