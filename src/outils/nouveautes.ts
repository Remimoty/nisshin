import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { montre } from "./panneaux";
import type { Journal } from "./journal";

/* Les petits dessins qu'on n'a jamais touchés font signe, une fois : quelqu'un qui découvre l'app voit où ils sont. Ouverts, ils se taisent. */

/** Où se trouve chacun : la tuile, ou la partie du Planner. */
const OU: Record<string, string> = {
  atlas: "Sommeil et rêves",
  budget: "Plus",
  voyages: "plMonde",
  releve: "plBudget",
};
const vus = creerMagasin({ liste: (seRappeler("pictosVus") ?? "").split(",").filter(Boolean) });
export function useNouveau(cle: string): [boolean, () => void] {
  const { liste } = vus.utiliser();
  return [
    !liste.includes(cle),
    () => {
      if (liste.includes(cle)) return;
      vus.ecrire({ liste: [...liste, cle] });
      retenir("pictosVus", vus.lire().liste.join());
    },
  ];
}
/** Vrai si cet endroit cache encore un dessin jamais touché. */
export function useADecouvrir(j: Journal) {
  const { liste } = vus.utiliser();
  return (endroit: string) =>
    Object.entries(OU).some(
      ([cle, ou]) =>
        ou == endroit && !liste.includes(cle) && (cle != "budget" || (montre(j, "planner") && montre(j, "plBudget"))),
    );
}
