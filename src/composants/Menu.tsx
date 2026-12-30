import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import {
  BIBLIOTHEQUE,
  CERCLE,
  ouvrir,
  PLANNER,
  RACONTE,
  REGLAGES,
  useNavigation,
  type Page,
} from "../outils/navigation";
import { etatDeLaCopie, useCopie } from "../outils/copie";
import { useTelephone } from "../outils/telephone";
import { montre, type Morceau } from "../outils/panneaux";
import { fermerLaPartie } from "../outils/planner";
import { Bouton, Icone } from "./Base";

const ENTREES: [string, Page][] = [
  ["Accueil", null],
  ...[RACONTE, CERCLE, BIBLIOTHEQUE, PLANNER, REGLAGES].map(page => [page, page] as [string, Page]),
];

/** Les pages que l'on peut cacher. */
const FACULTATIVES: Record<string, Morceau> = {
  [RACONTE]: "raconte",
  [CERCLE]: "cercle",
  [BIBLIOTHEQUE]: "biblio",
  [PLANNER]: "planner",
};

/** La barre du bas. */
export function Menu() {
  const j = useJournal();
  const { page } = useNavigation(),
    aCopier = etatDeLaCopie();
  useCopie();
  useTelephone();
  return (
    <nav>
      {ENTREES.filter(([nom]) => !FACULTATIVES[nom] || montre(j, FACULTATIVES[nom])).map(([nom, destination]) => (
        <Bouton
          key={nom}
          classe=""
          actif={page == destination}
          aria-label={tr(nom)}
          onClick={() => {
            if (destination == PLANNER) fermerLaPartie();
            ouvrir(destination);
          }}
        >
          <Icone nom={nom} />
          {nom == REGLAGES && aCopier && <i className="pastille" />}
        </Bouton>
      ))}
    </nav>
  );
}
