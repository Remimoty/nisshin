import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { BIBLIOTHEQUE, CERCLE, ouvrir, RACONTE, REGLAGES, useNavigation, type Page } from "../outils/navigation";
import { Bouton, Icone } from "./Base";

const ENTREES: [string, Page][] = [
  ["Accueil", null],
  ...[RACONTE, CERCLE, BIBLIOTHEQUE, REGLAGES].map(page => [page, page] as [string, Page]),
];

/** La barre du bas. */
export function Menu() {
  useJournal();
  const { page } = useNavigation();
  return (
    <nav>
      {ENTREES.map(([nom, destination]) => (
        <Bouton
          key={nom}
          classe=""
          actif={page == destination}
          aria-label={tr(nom)}
          onClick={() => ouvrir(destination)}
        >
          <Icone nom={nom} />
        </Bouton>
      ))}
    </nav>
  );
}
