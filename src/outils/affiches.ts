import type { Oeuvre } from "./journal";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { chercherChezLesAutres, Patience, SOURCES } from "./sources";

/* Les affiches viennent de bibliothèques publiques (sources.ts), seulement si la personne l'a demandé : il faut leur envoyer
   les titres. On ne garde que l'adresse de chaque image, à part du journal. */

/** Adresse de l'affiche, ou "" quand personne ne l'a. */
type Affiches = Record<string, string>;

function charger(): Affiches {
  try {
    const lues: Affiches = JSON.parse(seRappeler("affiches") ?? "{}");
    // Celles qu'on n'avait pas trouvées ont une nouvelle chance à chaque lancement.
    return Object.fromEntries(Object.entries(lues).filter(([, adresse]) => adresse));
  } catch {
    return {};
  }
}
type Etat = "" | "cherche" | "pause" | "horsLigne";
const affiches = creerMagasin({ actives: seRappeler("avecAffiches") == "1", trouvees: charger(), etat: "" as Etat });
export const useAffiches = affiches.utiliser;
export function activerLesAffiches(oui: boolean) {
  retenir("avecAffiches", oui ? 1 : 0);
  affiches.changer({ actives: oui });
}

const cleDe = ({ type, title, an }: Oeuvre) => [type, title, an ?? ""].join("|");
export const afficheDe = (trouvees: Affiches, oeuvre: Oeuvre) => trouvees[cleDe(oeuvre)] || undefined;

let attente: Oeuvre[] = [],
  enCours = false,
  repriseA = 0;
/** Une bibliothèque demande une pause, ou il n'y a pas de réseau. */
const PAUSE = 45_000;

const attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms));

/** Cherche les affiches qui manquent parmi celles qu'on regarde, une à une, au rythme que chaque bibliothèque accepte. */
export async function chercherLesAffiches(regardees: Oeuvre[]) {
  if (!affiches.lire().actives) return;
  attente = regardees.filter(o => !o.img && affiches.lire().trouvees[cleDe(o)] == null);
  if (enCours || !attente.length || Date.now() < repriseA) return;
  enCours = true;
  affiches.changer({ etat: "cherche" });
  let etat: Etat = "";
  const garder = (oeuvre: Oeuvre, adresse: string) => {
    const trouvees = { ...affiches.lire().trouvees, [cleDe(oeuvre)]: adresse };
    affiches.changer({ trouvees });
    retenir("affiches", JSON.stringify(trouvees));
  };
  while (attente.length && affiches.lire().actives) {
    const oeuvre = attente.shift()!,
      { chercher, pas } = SOURCES[oeuvre.type];
    try {
      garder(oeuvre, (await chercher(oeuvre)) || (await chercherChezLesAutres(oeuvre)));
      await attendre(pas);
    } catch (erreur) {
      const pause = erreur instanceof Patience ? Math.max(erreur.secondes * 1000, 5_000) : PAUSE;
      repriseA = Date.now() + pause;
      etat = navigator.onLine ? "pause" : "horsLigne";
      setTimeout(() => void chercherLesAffiches(regardees), pause + 500);
      break;
    }
  }
  enCours = false;
  affiches.changer({ etat });
}
