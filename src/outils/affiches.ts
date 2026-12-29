import { SERIES } from "../donnees/series";
import type { Oeuvre } from "./journal";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";

/* Les affiches viennent de Wikipédia, seulement si la personne l'a demandé : il faut lui envoyer les titres. On ne garde
   que l'adresse de chaque image, à part du journal. */

/** Adresse de l'affiche, ou "" quand Wikipédia n'en a pas. */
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

/** Les noms de page possibles, du plus précis au plus vague, et ce que la bonne page doit dire d'elle-même. */
function pagesPossibles({ type, title, an }: Oeuvre): string[] {
  if (type == "Film") return [an && `${title} (${an} film)`, `${title} (film)`, title].filter(p => p) as string[];
  if (type == "Série") return [SERIES.get(title) || `${title} (TV series)`, title];
  return [`${title} (novel)`, title];
}
const BONNE_PAGE: Record<string, RegExp> = {
  Film: /film|movie/i,
  Série: /series|show|sitcom|anime|manga|television/i,
  Livre: /novel|book|manga|essay|memoir|play|poem/i,
};

interface Page {
  title: string;
  description?: string;
  thumbnail?: { source: string };
}
interface Reponse {
  query?: { pages?: Page[]; redirects?: Renvoi[]; normalized?: Renvoi[] };
}
interface Renvoi {
  from: string;
  to: string;
}

/** Wikipédia accepte 50 titres par question ; trois par œuvre au plus. */
const PAR_LOT = 16;

async function chercherUnLot(oeuvres: Oeuvre[]): Promise<Affiches> {
  const adresse =
    "https://en.wikipedia.org/w/api.php?" +
    new URLSearchParams({
      ...{ action: "query", format: "json", formatversion: "2", origin: "*", redirects: "1" },
      ...{ prop: "pageimages|description", piprop: "thumbnail", pilicense: "any", pithumbsize: "250", pilimit: "50" },
      titles: [...new Set(oeuvres.flatMap(pagesPossibles))].join("|"),
    });
  const reponse = await fetch(adresse, { signal: AbortSignal.timeout(15_000) });
  if (!reponse.ok) throw Error(String(reponse.status));
  // Trop de demandes, Wikipédia peut aussi répondre « 200 » avec une erreur dedans : ce n'est pas « aucune affiche ».
  const { query } = (await reponse.json()) as Reponse;
  if (!query?.pages) throw Error("réponse sans page");
  const pages = new Map(query.pages?.map(p => [p.title, p])),
    renvois = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map(r => [r.from, r.to]));
  const suivre = (nom: string) => {
    for (let n = 0; n < 4 && renvois.has(nom); n++) nom = renvois.get(nom)!;
    return pages.get(nom);
  };
  return Object.fromEntries(
    oeuvres.map(oeuvre => {
      const page = pagesPossibles(oeuvre)
          .map(suivre)
          .find(p => p?.thumbnail && BONNE_PAGE[oeuvre.type].test(p.title + " " + (p.description ?? ""))),
        image = page?.thumbnail?.source ?? "";
      return [cleDe(oeuvre), image.startsWith("https://upload.wikimedia.org/") ? image : ""];
    }),
  );
}

let attente: Oeuvre[] = [],
  enCours = false,
  repriseA = 0;
/** Wikipédia demande une pause, ou il n'y a pas de réseau. */
const PAUSE = 45_000;

/** Cherche les affiches qui manquent parmi celles qu'on regarde. Un lot à la fois, et une pause si Wikipédia le demande. */
export async function chercherLesAffiches(regardees: Oeuvre[]) {
  if (!affiches.lire().actives) return;
  attente = regardees.filter(o => !o.img && affiches.lire().trouvees[cleDe(o)] == null);
  if (enCours || !attente.length || Date.now() < repriseA) return;
  enCours = true;
  affiches.changer({ etat: "cherche" });
  let etat: Etat = "";
  while (attente.length) {
    const lot = attente.splice(0, PAR_LOT);
    try {
      const trouvees = { ...affiches.lire().trouvees, ...(await chercherUnLot(lot)) };
      affiches.changer({ trouvees });
      retenir("affiches", JSON.stringify(trouvees));
    } catch {
      repriseA = Date.now() + PAUSE;
      etat = navigator.onLine ? "pause" : "horsLigne";
      setTimeout(() => void chercherLesAffiches(regardees), PAUSE + 500);
      break;
    }
  }
  enCours = false;
  affiches.changer({ etat });
}
