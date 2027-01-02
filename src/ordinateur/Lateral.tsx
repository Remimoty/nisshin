import { Bouton, Icone, teinte } from "../composants/Base";
import { Logo } from "../composants/Logo";
import { Picto } from "../composants/Picto";
import { terminee } from "../outils/avancement";
import { couleurDeTuile } from "../outils/couleurs";
import { aujourdhui, decaler, jourEcrit } from "../outils/dates";
import { useEtatDeLEchange } from "../outils/echange";
import { FICTIF, useJournal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import {
  BIBLIOTHEQUE,
  CALENDRIER,
  CERCLE,
  choisirJour,
  HABITUDES,
  ouvrir,
  ouvrirReglage,
  PLANNER,
  RACONTE,
  REGLAGES,
  useNavigation,
  type Page,
} from "../outils/navigation";
import { useADecouvrir } from "../outils/nouveautes";
import { montre, tuilesDe, type Morceau } from "../outils/panneaux";
import { fermerLaPartie } from "../outils/planner";
import { useEchange } from "../outils/synchro";
import { useLien } from "./fichier";

const PAGES: [nom: string, page: Page, morceau?: Morceau][] = [
  ["Tableau de bord", null],
  ["Raconte", RACONTE, "raconte"],
  ["Calendrier", CALENDRIER],
  ["Habitudes", HABITUDES, "habitudes"],
  ["Bibliothèque", BIBLIOTHEQUE, "biblio"],
  ["Cercle", CERCLE, "cercle"],
  ["Planner", PLANNER, "planner"],
  ["Réglages", REGLAGES],
];

/** La barre de gauche : le jour, les pages, et toutes les tuiles du jour sous la main. */
export function Lateral() {
  const j = useJournal(),
    { accueil, page, jour } = useNavigation(),
    ici = accueil ? null : page,
    aDecouvrir = useADecouvrir(j),
    changer = (n: number) => choisirJour(decaler(jour, n));
  return (
    <nav className="lateral">
      <Logo />
      <div className="quel-jour">
        <Bouton classe="dessin" aria-label={tr("La veille")} onClick={() => changer(-1)}>
          <Icone nom="Retour" />
        </Bouton>
        <Bouton classe="" disabled={jour == aujourdhui()} onClick={() => choisirJour(aujourdhui())}>
          {jourEcrit(jour)}
          {jour != aujourdhui() && <small>{tr("Revenir à aujourd'hui")}</small>}
        </Bouton>
        <Bouton
          classe="dessin"
          aria-label={tr("Le lendemain")}
          disabled={jour == aujourdhui()}
          onClick={() => changer(1)}
        >
          <Icone nom="Avancer" />
        </Bouton>
      </div>
      <div className="entrees">
        {PAGES.filter(([, , morceau]) => !morceau || montre(j, morceau)).map(([nom, destination]) => (
          <Bouton
            key={nom}
            classe="entree"
            actif={ici == destination}
            aria-pressed={undefined}
            aria-current={ici == destination ? "page" : undefined}
            aria-label={tr(nom)}
            onClick={() => {
              if (destination == PLANNER) fermerLaPartie();
              ouvrir(destination);
            }}
          >
            {nom == "Habitudes" ? <Picto nom="marche" /> : <Icone nom={destination ? nom : "Accueil"} />}
            {tr(nom)}
          </Bouton>
        ))}
      </div>
      <span className="lab">{tr("Ma journée")}</span>
      <div className="entrees">
        {tuilesDe(j).map(tuile => (
          <Bouton
            key={tuile.nom}
            classe={"entree tuile" + (terminee(j, jour, tuile) ? " faite" : "")}
            style={teinte(couleurDeTuile(j, tuile.nom))}
            actif={ici == tuile.nom}
            aria-pressed={undefined}
            aria-current={ici == tuile.nom ? "page" : undefined}
            onClick={() => ouvrir(tuile.nom)}
          >
            <Icone nom={tuile.nom} />
            {tr(tuile.titre)}
            {terminee(j, jour, tuile) ? (
              <Icone nom="Terminer" />
            ) : (
              aDecouvrir(tuile.nom) && <i className="a-decouvrir" />
            )}
          </Bouton>
        ))}
      </div>
      {!FICTIF && <Liaison />}
    </nav>
  );
}

/** Où en est l'échange avec le téléphone ; toucher y mène. */
function Liaison() {
  const nom = useLien(),
    { quoi, enCours } = useEtatDeLEchange(),
    { quand } = useEchange(),
    bloque = ["cle", "faux", "permission", "rate"].includes(quoi);
  return (
    <Bouton
      classe={"liaison" + (bloque ? " bloquee" : nom ? " reliee" : "")}
      onClick={() => ouvrirReglage("Mon ordinateur", "Données")}
    >
      <i />
      {!nom
        ? tr("Relier mon téléphone")
        : bloque
          ? tr("Échange en attente : toucher ici")
          : enCours
            ? tr("Échange en cours…")
            : quand
              ? frEn("Téléphone à jour, ", "Phone up to date, ") +
                new Date(quand).toLocaleTimeString(langue(), { hour: "2-digit", minute: "2-digit" })
              : tr("En attente de l'autre appareil.")}
    </Bouton>
  );
}
