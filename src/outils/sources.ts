import { SERIES } from "../donnees/series";
import type { Oeuvre } from "./journal";
import { simplifier } from "./recit";

/* Où trouver une affiche : TMDB pour les films, TVmaze pour les séries, Open Library pour les livres, et Wikipédia en
   dernier recours. Toute nouvelle adresse doit aussi entrer dans la CSP d'index.html et dans MainActivity.java. */

/** Clé de lecture de TMDB, ajoutée à la fabrication. Sans elle, les films passent par Wikipédia. */
const CLE_TMDB: string | undefined = import.meta.env.VITE_TMDB_CLE;

/** La bibliothèque demande d'attendre. */
export class Patience extends Error {
  constructor(public secondes: number) {
    super("patience");
  }
}

/** Le contenu de la réponse, ou null si la bibliothèque ne connaît pas l'œuvre. */
async function demander<T>(adresse: string, options: Record<string, string>): Promise<T | null> {
  const reponse = await fetch(adresse + "?" + new URLSearchParams(options), { signal: AbortSignal.timeout(15_000) });
  if (reponse.status == 404) return null;
  if (reponse.status == 429) throw new Patience(+(reponse.headers.get("retry-after") ?? 30) || 30);
  if (!reponse.ok) throw Error(String(reponse.status));
  return reponse.json();
}

interface Source {
  chercher: (oeuvre: Oeuvre) => Promise<string>;
  /** Pause entre deux demandes, en millisecondes. */
  pas: number;
}

async function chezTmdb({ title, an }: Oeuvre) {
  type Reponse = { results?: { poster_path?: string }[] };
  const chercher = async (annee?: string) => {
    const lu = await demander<Reponse>("https://api.themoviedb.org/3/search/movie", {
      ...{ api_key: CLE_TMDB!, language: "fr-FR", query: title },
      ...(annee && { year: annee }),
    });
    return lu?.results?.find(film => film.poster_path)?.poster_path;
  };
  // L'année de Letterboxd et celle de TMDB diffèrent parfois d'une année.
  const chemin = (await chercher(an)) ?? (an && (await chercher()));
  return chemin ? "https://image.tmdb.org/t/p/w342" + chemin : "";
}

async function chezTvmaze({ title }: Oeuvre) {
  // Le nom de la page anglaise, sans sa précision : « Lost (TV series) » devient « Lost ».
  const nom = (SERIES.get(title) || title).replace(/ \(.*\)$/, "");
  const serie = await demander<{ image?: { medium?: string } | null }>("https://api.tvmaze.com/singlesearch/shows", {
    q: nom,
  });
  return serie?.image?.medium?.replace(/^http:/, "https:") ?? "";
}

async function chezOpenLibrary({ title }: Oeuvre) {
  type Reponse = { docs?: { title: string; cover_i?: number; edition_count?: number }[] };
  const lu = await demander<Reponse>("https://openlibrary.org/search.json", {
      ...{ title, limit: "20", fields: "title,cover_i,edition_count" },
    }),
    voulu = simplifier(title).trim(),
    // Le plus réédité d'abord : c'est l'œuvre elle-même, pas une étude ou une adaptation.
    avecImage = (lu?.docs ?? [])
      .filter(livre => livre.cover_i)
      .sort((a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0)),
    // Le titre exact d'abord ; sinon, un titre qui le prolonge : « Dune, tome 1 ».
    livre =
      avecImage.find(l => simplifier(l.title).trim() == voulu) ??
      avecImage.find(l => simplifier(l.title).trim().startsWith(voulu));
  return livre ? `https://covers.openlibrary.org/b/id/${livre.cover_i}-M.jpg` : "";
}

/** Les noms de page possibles sur Wikipédia, et ce que la bonne page doit dire d'elle-même. */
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

async function chezWikipedia(oeuvre: Oeuvre) {
  type Page = { title: string; description?: string; thumbnail?: { source: string } };
  type Renvoi = { from: string; to: string };
  type Reponse = { query?: { pages?: Page[]; redirects?: Renvoi[]; normalized?: Renvoi[] } };
  const possibles = pagesPossibles(oeuvre),
    lu = await demander<Reponse>("https://en.wikipedia.org/w/api.php", {
      ...{ action: "query", format: "json", formatversion: "2", origin: "*", redirects: "1" },
      ...{ prop: "pageimages|description", piprop: "thumbnail", pilicense: "any", pithumbsize: "250", pilimit: "50" },
      titles: possibles.join("|"),
    });
  // Trop de demandes, Wikipédia peut aussi répondre « 200 » avec une erreur dedans : ce n'est pas « aucune affiche ».
  if (!lu?.query?.pages) throw new Patience(45);
  const { query } = lu,
    pages = new Map(query.pages!.map(p => [p.title, p])),
    renvois = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map(r => [r.from, r.to]));
  const suivre = (nom: string) => {
    for (let n = 0; n < 4 && renvois.has(nom); n++) nom = renvois.get(nom)!;
    return pages.get(nom);
  };
  const image = possibles
    .map(suivre)
    .find(p => p?.thumbnail && BONNE_PAGE[oeuvre.type].test(p.title + " " + (p.description ?? "")))?.thumbnail?.source;
  return image?.startsWith("https://upload.wikimedia.org/") ? image : "";
}

const WIKIPEDIA: Source = { chercher: chezWikipedia, pas: 1500 };
export const SOURCES: Record<string, Source> = {
  Film: CLE_TMDB ? { chercher: chezTmdb, pas: 80 } : WIKIPEDIA,
  Série: { chercher: chezTvmaze, pas: 600 },
  Livre: { chercher: chezOpenLibrary, pas: 1100 },
};

/** Ce que la première bibliothèque n'a pas, Wikipédia l'a peut-être. Son refus n'arrête pas les autres recherches. */
export async function chercherChezLesAutres(oeuvre: Oeuvre) {
  if (SOURCES[oeuvre.type] == WIKIPEDIA) return "";
  try {
    return await chezWikipedia(oeuvre);
  } catch {
    return "";
  }
}
