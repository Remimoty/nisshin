import { useRef } from "react";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import {
  BIBLIOTHEQUE,
  CALENDRIER,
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
import { fermerLaPartie, ouvrirLaPartie, usePartie } from "../outils/planner";
import { Bouton, Icone } from "./Base";
import { TraitDuMenu } from "./TraitDuMenu";
import { Piece, useUnivers } from "../univers";
import type { EntreeDeMenu } from "../univers/contrat";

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

/** Le menu : la barre du bas, ou celui de l'univers en cours. */
export function Menu() {
  return useUnivers() ? <MenuDUnivers /> : <Barre />;
}

/** Les univers ont la place d'un menu plus long : le calendrier, le budget et le ciel s'y ouvrent aussi. */
function MenuDUnivers() {
  const j = useJournal(),
    { page } = useNavigation(),
    partie = usePartie(),
    aCopier = etatDeLaCopie();
  useCopie();
  useTelephone();
  const vers = (cle: string, destination: Page): EntreeDeMenu => ({
      cle,
      actif: page == destination && (destination != PLANNER || !["plBudget", "plCiel"].includes(partie)),
      aller() {
        if (destination == PLANNER) fermerLaPartie();
        ouvrir(destination);
      },
    }),
    entrees = [
      ...ENTREES.filter(([nom]) => !FACULTATIVES[nom] || montre(j, FACULTATIVES[nom])).map(e => vers(...e)),
      vers(CALENDRIER, CALENDRIER),
      ...(montre(j, "planner")
        ? (
            [
              ["plBudget", "Budget"],
              ["plCiel", "Ciel"],
            ] as const
          )
            .filter(([p]) => montre(j, p))
            .map(([p, cle]): EntreeDeMenu => ({
              ...{ cle, actif: page == PLANNER && partie == p },
              aller: () => ouvrirLaPartie(p),
            }))
        : []),
    ],
    ordre = ["Accueil", RACONTE, CERCLE, CALENDRIER, BIBLIOTHEQUE, PLANNER, "Budget", "Ciel", REGLAGES];
  entrees.sort((a, b) => ordre.indexOf(a.cle) - ordre.indexOf(b.cle));
  const reglages = entrees.find(e => e.cle == REGLAGES)!;
  if (aCopier) reglages.pastille = true;
  return <Piece nom="Menu" entrees={entrees} sinon={<Barre />} />;
}

function Barre() {
  const j = useJournal();
  const { page } = useNavigation(),
    aCopier = etatDeLaCopie();
  useCopie();
  useTelephone();
  const barre = useRef<HTMLElement>(null),
    entrees = ENTREES.filter(([nom]) => !FACULTATIVES[nom] || montre(j, FACULTATIVES[nom]));
  return (
    <nav ref={barre}>
      {entrees.map(([nom, destination]) => (
        <Bouton
          key={nom}
          classe=""
          actif={page == destination}
          aria-label={tr(nom)}
          aria-pressed={undefined}
          aria-current={page == destination ? "page" : undefined}
          onClick={() => {
            if (destination == PLANNER) fermerLaPartie();
            ouvrir(destination);
          }}
        >
          <Icone nom={nom} />
          {nom == REGLAGES && aCopier && <i className="pastille" />}
        </Bouton>
      ))}
      <TraitDuMenu barre={barre} active={entrees.findIndex(([, destination]) => destination == page)} />
    </nav>
  );
}
