import { useEffect } from "react";
import { useAffiches } from "../../outils/affiches";
import { creerMagasin } from "../../outils/magasin";
import { retenir, seRappeler } from "../../outils/memoire";
import { chercherLesPochettes } from "../../outils/pochettes";

/* En grille ou en liste : le même choix pour les artistes, les titres et les préférés de chacun. */
const magasin = creerMagasin({ grille: seRappeler("musiqueEnGrille") != "0" });
export function useGrille() {
  const { grille } = magasin.utiliser();
  return [
    grille,
    () => {
      magasin.changer({ grille: !grille });
      retenir("musiqueEnGrille", grille ? 0 : 1);
    },
  ] as const;
}

/** Cherche les pochettes de ces titres d'abord ; le reste de la réserve suit. */
export function useLeursPochettes(ids: string[]) {
  const { actives } = useAffiches(),
    cle = ids.join();
  useEffect(() => {
    if (cle) void chercherLesPochettes(cle.split(","), actives);
  }, [cle, actives]);
  return actives;
}
