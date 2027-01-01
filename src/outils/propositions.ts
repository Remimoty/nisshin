import { GENRES } from "../donnees/genres";
import { anglais } from "./langue";
import { simplifier } from "./recit";
import { chercherDesAlbums, chercherDesJeux, CLE_TMDB, demander, Patience, TMDB, type Trouvaille } from "./sources";

/* Pendant qu'on tape : ce que les grandes bibliothèques en ligne connaissent, à ajouter d'un toucher. */

export interface Proposition extends Trouvaille {
  titre: string;
  /** Son titre d'origine, sous lequel l'œuvre est peut-être déjà là. */
  origine?: string;
  /** Son numéro chez TMDB : ensuite, plus aucun doute sur le film dont on parle. */
  ref?: string;
}

const COMBIEN = 8;

/** Un film ou une série, tel que TMDB les donne. */
export type DeTmdb = {
  id: number;
  poster_path?: string | null;
  genre_ids?: number[];
  origin_country?: string[];
  popularity?: number;
  vote_count?: number;
} & Partial<Record<"title" | "name" | "original_title" | "original_name" | "release_date" | "first_air_date", string>>;
export const estUnAnime = (r: DeTmdb) => !!r.genre_ids?.includes(16) && !!r.origin_country?.includes("JP");
export const depuisTmdb = (r: DeTmdb): Proposition => ({
  ...{ ref: String(r.id), titre: r.title ?? r.name ?? "", origine: r.original_title ?? r.original_name },
  img: r.poster_path ? "https://image.tmdb.org/t/p/w342" + r.poster_path : "",
  genres: GENRES.filter(([, numeros]) => numeros.some(n => r.genre_ids?.includes(n))).map(([nom]) => nom),
  par: [],
  an: (r.release_date ?? r.first_air_date ?? "").slice(0, 4),
});

async function filmsOuSeries(type: string, voulu: string): Promise<Proposition[]> {
  if (!CLE_TMDB) return type == "Film" ? [] : seriesDeTvmaze(voulu);
  const lu = await demander<{ results?: DeTmdb[] }>(TMDB + (type == "Film" ? "search/movie" : "search/tv"), {
    ...{ api_key: CLE_TMDB, language: anglais() ? "en-US" : "fr-FR", query: voulu, include_adult: "false" },
  });
  // Chacun dans son rayon : les animés japonais d'un côté, les autres séries de l'autre.
  const garder = (r: DeTmdb) => type == "Film" || estUnAnime(r) == (type == "Animé");
  return (lu?.results ?? []).filter(garder).map(depuisTmdb);
}

/** Sans clé TMDB, les séries ont encore TVmaze. */
async function seriesDeTvmaze(voulu: string): Promise<Proposition[]> {
  type Serie = { name: string; premiered?: string | null; image?: { medium?: string } | null };
  const lues = await demander<{ show: Serie }[]>("https://api.tvmaze.com/search/shows", { q: voulu });
  return (lues ?? []).map(({ show }) => ({
    ...{ titre: show.name, img: show.image?.medium?.replace(/^http:/, "https:") ?? "", genres: [], par: [] },
    an: show.premiered?.slice(0, 4) ?? "",
  }));
}

/** Open Library range un livre sous son titre d'origine ; on montre celui de l'édition dans la langue de l'app. */
async function livres(voulu: string): Promise<Proposition[]> {
  type Livre = {
    title: string;
    cover_i?: number;
    author_name?: string[];
    author_alternative_name?: string[];
    first_publish_year?: number;
    editions?: { docs?: { title: string; cover_i?: number }[] };
  };
  const lu = await demander<{ docs?: Livre[] }>("https://openlibrary.org/search.json", {
    ...{ q: voulu, limit: String(COMBIEN * 2), lang: anglais() ? "en" : "fr" },
    fields:
      "key,title,cover_i,author_name,author_alternative_name,first_publish_year,editions,editions.key,editions.title,editions.cover_i",
  });
  return (lu?.docs ?? []).map(l => {
    const edition = l.editions?.docs?.[0],
      couverture = edition?.cover_i ?? l.cover_i,
      auteur = l.author_name?.[0] ?? "";
    return {
      titre: edition?.title ?? l.title,
      origine: l.title,
      img: couverture ? `https://covers.openlibrary.org/b/id/${couverture}-M.jpg` : "",
      genres: [],
      par: [enLettresLatines(auteur, l.author_alternative_name)].filter(Boolean),
      an: String(l.first_publish_year ?? ""),
    };
  });
}
const LATIN = /^[\p{Script=Latin}\p{M}\s.,'’-]+$/u;
/** « 村上春樹 » se lit mieux « MURAKAMI Haruki ». */
export const enLettresLatines = (nom: string, autres: string[] = []) =>
  LATIN.test(nom) ? nom : (autres.find(a => LATIN.test(a)) ?? nom);

const albums = async (voulu: string): Promise<Proposition[]> =>
  (await chercherDesAlbums(voulu)).map(({ nom, ...reste }) => ({ titre: nom, ...reste }));

const jeux = async (voulu: string): Promise<Proposition[]> =>
  (await chercherDesJeux(voulu)).map(({ nom, ...reste }) => ({ titre: nom, ...reste }));

const interroger = (type: string, voulu: string) =>
  type == "Jeu"
    ? jeux(voulu)
    : type == "Livre"
      ? livres(voulu)
      : type == "Album"
        ? albums(voulu)
        : filmsOuSeries(type, voulu);

/** Les œuvres qui répondent à ce qu'on tape, sans doublon. */
export async function proposer(type: string, voulu: string): Promise<Proposition[]> {
  const toutes = await interroger(type, voulu).catch(erreur => {
      // Une coupure passe souvent au deuxième essai ; une bibliothèque qui demande d'attendre, non.
      if (erreur instanceof Patience) throw erreur;
      return new Promise(fin => setTimeout(fin, 900)).then(() => interroger(type, voulu));
    }),
    vues = new Set<string>();
  return toutes
    .filter(p => {
      // Un livre réédité reste le même livre ; deux films du même nom sont deux films.
      const cle = simplifier([p.titre, type == "Livre" ? "" : p.an, p.par[0]].join("|"));
      return p.titre && !vues.has(cle) && vues.add(cle);
    })
    .slice(0, COMBIEN);
}
