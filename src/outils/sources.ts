import { GENRES } from "../donnees/genres";
import { SERIES } from "../donnees/series";
import type { Oeuvre } from "./journal";
import { simplifier } from "./recit";

/* Où trouver une affiche, un genre et un nom : TMDB pour les films et les séries, TVmaze pour les séries que TMDB n'a pas,
   Open Library pour les livres, et Wikipédia en dernier recours pour l'image. Toute nouvelle adresse doit aussi entrer dans la CSP d'index.html et dans MainActivity.java. */

/** Clé de lecture de TMDB, ajoutée à la fabrication. Sans elle, les films passent par Wikipédia. */
export const CLE_TMDB: string | undefined = import.meta.env.VITE_TMDB_CLE;

export const TMDB = "https://api.themoviedb.org/3/";

/** La bibliothèque demande d'attendre. */
export class Patience extends Error {
  constructor(public secondes: number) {
    super("patience");
  }
}

/** Le contenu de la réponse, ou null si la bibliothèque ne connaît pas l'œuvre. */
export async function demander<T>(adresse: string, options: Record<string, string>): Promise<T | null> {
  const reponse = await fetch(adresse + "?" + new URLSearchParams(options), { signal: AbortSignal.timeout(15_000) });
  if (reponse.status == 404) return null;
  if (reponse.status == 429) throw new Patience(+(reponse.headers.get("retry-after") ?? 30) || 30);
  if (!reponse.ok) throw Error(String(reponse.status));
  return reponse.json();
}

/** Ce qu'une bibliothèque sait d'une œuvre. */
export interface Trouvaille {
  /** Adresse de l'affiche, ou "". */
  img: string;
  genres: string[];
  /** Qui a réalisé le film, créé la série ou écrit le livre. */
  par: string[];
  /** Année de sortie, ou "". */
  an: string;
}
const RIEN: Trouvaille = { img: "", genres: [], par: [], an: "" };

interface Source {
  chercher: (oeuvre: Oeuvre) => Promise<Trouvaille>;
  /** Pause entre deux demandes, en millisecondes. */
  pas: number;
  /** Combien de demandes en même temps : une seule, sauf si la bibliothèque en accepte plus. */
  ensemble?: number;
}

async function chezTmdb({ type, title, an, ref }: Oeuvre): Promise<Trouvaille> {
  type Trouve = { id: number; poster_path?: string | null; genre_ids?: number[] } & Dates;
  type Dates = { release_date?: string; first_air_date?: string };
  type Personne = { name: string; job?: string };
  const film = type == "Film",
    adresse = TMDB,
    commun = { api_key: CLE_TMDB!, language: "fr-FR" };
  const chercher = async (annee?: string) => {
    const lu = await demander<{ results?: Trouve[] }>(adresse + (film ? "search/movie" : "search/tv"), {
      ...{ ...commun, query: title },
      ...(annee && { [film ? "year" : "first_air_date_year"]: annee }),
    });
    return lu?.results?.find(r => r.poster_path);
  };
  /** Choisi dans la recherche en ligne : on sait exactement lequel c'est. */
  const parSonNumero = async (numero: string) => {
    const lu = await demander<Trouve & { genres?: { id: number }[] }>(
      adresse + (film ? "movie/" : "tv/") + encodeURIComponent(numero),
      commun,
    );
    return lu ? { ...lu, genre_ids: lu.genres?.map(g => g.id) } : undefined;
  };
  // L'année de Letterboxd et celle de TMDB diffèrent parfois d'une année.
  const trouve = ref ? await parSonNumero(ref) : ((await chercher(an)) ?? (an ? await chercher() : undefined));
  if (!trouve) return film ? RIEN : chezTvmaze(title);
  // Qui l'a fait : la réalisation d'un film, la création d'une série.
  const fiche = await demander<{ crew?: Personne[]; created_by?: Personne[] }>(
      adresse + (film ? `movie/${trouve.id}/credits` : `tv/${trouve.id}`),
      commun,
    ),
    auteurs = film ? fiche?.crew?.filter(p => p.job == "Director") : fiche?.created_by;
  return {
    img: trouve.poster_path ? "https://image.tmdb.org/t/p/w342" + trouve.poster_path : "",
    genres: GENRES.filter(([, numeros]) => numeros.some(n => trouve.genre_ids?.includes(n))).map(([nom]) => nom),
    par: auteurs?.map(p => p.name) ?? [],
    an: (trouve.release_date ?? trouve.first_air_date ?? "").slice(0, 4),
  };
}

async function chezTvmaze(title: string): Promise<Trouvaille> {
  // Le nom de la page anglaise, sans sa précision : « Lost (TV series) » devient « Lost ».
  const nom = (SERIES.get(title) || title).replace(/ \(.*\)$/, ""),
    serie = await demander<{ image?: { medium?: string } | null; genres?: string[]; premiered?: string | null }>(
      "https://api.tvmaze.com/singlesearch/shows",
      { q: nom },
    );
  return {
    img: serie?.image?.medium?.replace(/^http:/, "https:") ?? "",
    genres: GENRES.filter(([, , anglais]) => serie?.genres?.includes(anglais)).map(([nom]) => nom),
    par: [],
    an: serie?.premiered?.slice(0, 4) ?? "",
  };
}

async function chezOpenLibrary({ title }: Oeuvre): Promise<Trouvaille> {
  type Livre = {
    title: string;
    cover_i?: number;
    edition_count?: number;
    author_name?: string[];
    first_publish_year?: number;
  };
  const lu = await demander<{ docs?: Livre[] }>("https://openlibrary.org/search.json", {
      ...{ title, limit: "20", fields: "title,cover_i,edition_count,author_name,first_publish_year" },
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
  if (!livre) return RIEN;
  return {
    img: `https://covers.openlibrary.org/b/id/${livre.cover_i}-M.jpg`,
    genres: [],
    par: livre.author_name?.slice(0, 1) ?? [],
    an: String(livre.first_publish_year ?? ""),
  };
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

async function pagesDeWikipedia(titres: string[], largeur: string) {
  type Page = { title: string; description?: string; thumbnail?: { source: string } };
  type Renvoi = { from: string; to: string };
  type Reponse = { query?: { pages?: Page[]; redirects?: Renvoi[]; normalized?: Renvoi[] } };
  const lu = await demander<Reponse>("https://en.wikipedia.org/w/api.php", {
    ...{ action: "query", format: "json", formatversion: "2", origin: "*", redirects: "1" },
    ...{ prop: "pageimages|description", piprop: "thumbnail", pilicense: "any", pithumbsize: largeur, pilimit: "50" },
    titles: titres.join("|"),
  });
  // Trop de demandes, Wikipédia peut aussi répondre « 200 » avec une erreur dedans : ce n'est pas « aucune image ».
  if (!lu?.query?.pages) throw new Patience(45);
  const { query } = lu,
    pages = new Map(query.pages!.map(p => [p.title, p])),
    renvois = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map(r => [r.from, r.to]));
  /** La page de ce nom, en suivant les renvois. */
  const trouver = (nom: string) => {
    for (let n = 0; n < 4 && renvois.has(nom); n++) nom = renvois.get(nom)!;
    return pages.get(nom);
  };
  return { trouver };
}

async function chezWikipedia(oeuvre: Oeuvre) {
  const possibles = pagesPossibles(oeuvre),
    { trouver } = await pagesDeWikipedia(possibles, "250"),
    image = possibles
      .map(trouver)
      .find(p => p?.thumbnail && BONNE_PAGE[oeuvre.type].test(p.title + " " + (p.description ?? "")))
      ?.thumbnail?.source;
  return image?.startsWith("https://upload.wikimedia.org/") ? image : "";
}

/** Des albums par la recherche de Wikipédia, dont la description dit « 1971 studio album by Led Zeppelin ». */
export async function albumsDeWikipedia(voulu: string): Promise<(Trouvaille & { nom: string })[]> {
  type Page = { index: number; title: string; description?: string; thumbnail?: { source: string } };
  type Reponse = { query?: { pages?: Page[] }; error?: unknown };
  const lu = await demander<Reponse>("https://en.wikipedia.org/w/api.php", {
    ...{ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrlimit: "20" },
    ...{ prop: "pageimages|description", piprop: "thumbnail", pilicense: "any", pithumbsize: "320", pilimit: "20" },
    // L'étoile accepte un dernier mot pas encore fini.
    gsrsearch: voulu.trim() + "* album",
  });
  if (!lu || lu.error) throw new Patience(45);
  return (lu.query?.pages ?? [])
    .filter(p => /\b(album|EP|soundtrack|mixtape)\b/i.test(p.description ?? ""))
    .sort((a, b) => a.index - b.index)
    .map(p => ({
      nom: p.title.replace(/ \(.*\)$/, ""),
      img: p.thumbnail?.source.startsWith("https://upload.wikimedia.org/") ? p.thumbnail.source : "",
      genres: [],
      par: [/ by (.+)$/.exec(p.description!)?.[1] ?? ""].filter(Boolean),
      an: /\b(19|20)\d\d\b/.exec(p.description!)?.[0] ?? "",
    }));
}
async function chercherLAlbum({ title, par }: Oeuvre): Promise<Trouvaille> {
  const albums = await albumsDeWikipedia([title, par].filter(Boolean).join(" ")),
    trouve = albums.find(a => simplifier(a.nom).trim() == simplifier(title).trim()) ?? albums[0];
  return trouve ?? RIEN;
}

const WIKIPEDIA: Source = { chercher: async oeuvre => ({ ...RIEN, img: await chezWikipedia(oeuvre) }), pas: 1500 };
/** TMDB accepte une quarantaine de demandes par seconde ; il en faut deux par œuvre. */
const PAR_TMDB: Source = { chercher: chezTmdb, pas: 80, ensemble: 4 };
export const SOURCES: Record<string, Source> = {
  Film: CLE_TMDB ? PAR_TMDB : WIKIPEDIA,
  Série: CLE_TMDB ? PAR_TMDB : { chercher: ({ title }) => chezTvmaze(title), pas: 600 },
  Livre: { chercher: chezOpenLibrary, pas: 1100 },
  Album: { chercher: chercherLAlbum, pas: 1500 },
};

/** L'image que la première bibliothèque n'a pas, Wikipédia l'a peut-être. Son refus n'arrête pas les autres recherches. */
export async function imageChezLesAutres(oeuvre: Oeuvre) {
  if (SOURCES[oeuvre.type] == WIKIPEDIA || oeuvre.type == "Album") return "";
  try {
    return await chezWikipedia(oeuvre);
  } catch {
    return "";
  }
}

/** Un plan de film, en large. Vide si TMDB ne le connaît pas. */
export async function imageDuFilm(titre: string, an: string) {
  if (!CLE_TMDB) return "";
  const lu = await demander<{ results?: { backdrop_path?: string | null }[] }>(TMDB + "search/movie", {
      api_key: CLE_TMDB,
      query: titre,
      year: an,
    }),
    plan = lu?.results?.find(film => film.backdrop_path)?.backdrop_path;
  return plan ? "https://image.tmdb.org/t/p/w780" + plan : "";
}

/** L'image principale de plusieurs pages de Wikipédia, en une seule demande. */
export async function imagesDeWikipedia(pages: string[]): Promise<Record<string, string>> {
  const { trouver } = await pagesDeWikipedia(pages, "500");
  return Object.fromEntries(
    pages.map(page => {
      const image = trouver(page)?.thumbnail?.source;
      return [page, image?.startsWith("https://upload.wikimedia.org/") ? image : ""];
    }),
  );
}
