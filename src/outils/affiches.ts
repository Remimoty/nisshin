import type { Oeuvre } from "./journal";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { imageChezLesAutres, Patience, SOURCES, type Trouvaille } from "./sources";

/* Les affiches viennent de bibliothèques publiques (sources.ts), seulement si la personne l'a demandé : il faut leur envoyer
   les titres. On garde l'adresse de chaque image, le genre et qui l'a fait, à part du journal. */

/** Adresse de l'affiche, ou "" quand personne ne l'a. */
type Affiches = Record<string, string>;
export type Details = Omit<Trouvaille, "img">;

/** Ce qu'on n'avait pas trouvé a une nouvelle chance à chaque lancement. */
function charger<T>(cle: string, rempli: (valeur: T) => unknown): Record<string, T> {
  try {
    const lus: Record<string, T> = JSON.parse(seRappeler(cle) ?? "{}");
    return Object.fromEntries(Object.entries(lus).filter(([, valeur]) => rempli(valeur)));
  } catch {
    return {};
  }
}
type Etat = "" | "cherche" | "pause" | "horsLigne";
const affiches = creerMagasin({
  actives: seRappeler("avecAffiches") == "1",
  trouvees: charger<string>("affiches", adresse => adresse) as Affiches,
  details: charger<Details>("details", d => d.genres.length || d.par.length),
  etat: "" as Etat,
});
export const useAffiches = affiches.utiliser;
export function activerLesAffiches(oui: boolean) {
  retenir("avecAffiches", oui ? 1 : 0);
  affiches.changer({ actives: oui });
}

const cleDe = ({ type, title, an }: Oeuvre) => [type, title, an ?? ""].join("|");
export const afficheDe = (trouvees: Affiches, oeuvre: Oeuvre) => trouvees[cleDe(oeuvre)] || undefined;
export const detailsDe = (details: Record<string, Details>, oeuvre: Oeuvre): Details | undefined =>
  details[cleDe(oeuvre)];

let attente: Oeuvre[] = [],
  enCours = false,
  repriseA = 0;
/** Une bibliothèque demande une pause, ou il n'y a pas de réseau. */
const PAUSE = 45_000;

const attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms));

/** Cherche ce qui manque aux œuvres données, une à une et dans l'ordre, au rythme que chaque bibliothèque accepte. */
export async function chercherLesAffiches(oeuvres: Oeuvre[]) {
  if (!affiches.lire().actives) return;
  attente = oeuvres.filter(o => {
    const { trouvees, details } = affiches.lire();
    return details[cleDe(o)] == null || (!o.img && trouvees[cleDe(o)] == null);
  });
  if (enCours || !attente.length || Date.now() < repriseA) return;
  enCours = true;
  affiches.changer({ etat: "cherche" });
  let etat: Etat = "";
  const garder = (oeuvre: Oeuvre, { img, genres, par }: Trouvaille) => {
    const cle = cleDe(oeuvre),
      deja = affiches.lire(),
      trouvees = { ...deja.trouvees, [cle]: deja.trouvees[cle] || img },
      details = { ...deja.details, [cle]: { genres, par } };
    affiches.changer({ trouvees, details });
    retenir("affiches", JSON.stringify(trouvees));
    retenir("details", JSON.stringify(details));
  };
  while (attente.length && affiches.lire().actives) {
    const oeuvre = attente.shift()!,
      { chercher, pas } = SOURCES[oeuvre.type];
    try {
      const trouvaille = await chercher(oeuvre);
      garder(oeuvre, { ...trouvaille, img: trouvaille.img || (await imageChezLesAutres(oeuvre)) });
      await attendre(pas);
    } catch (erreur) {
      const pause = erreur instanceof Patience ? Math.max(erreur.secondes * 1000, 5_000) : PAUSE;
      repriseA = Date.now() + pause;
      etat = navigator.onLine ? "pause" : "horsLigne";
      setTimeout(() => void chercherLesAffiches(oeuvres), pause + 500);
      break;
    }
  }
  enCours = false;
  affiches.changer({ etat });
}
