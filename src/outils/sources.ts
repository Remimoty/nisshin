import { GENRES } from "../donnees/genres";
import { GENRES_MUSIQUE } from "../donnees/genres-musique";
import { ANIMES } from "../donnees/animes";
import { JEUX } from "../donnees/jeux";
import { SERIES } from "../donnees/series";
import type { Oeuvre } from "./journal";
import { creerMagasin } from "./magasin";
import { simplifier } from "./recit";
import { ressemblance } from "./titres";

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
  /**
   * Plusieurs œuvres dans une seule question. Une case vide : pas trouvée ainsi, à chercher seule. montrer : une image déjà sûre, avant
   * le reste.
   */
  lot?: (oeuvres: Oeuvre[], montrer: (oeuvre: Oeuvre, img: string) => void) => Promise<(Trouvaille | undefined)[]>;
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
  const nom = (SERIES.get(title) || ANIMES.get(title) || title).replace(/ \(.*\)$/, ""),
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
  if (type == "Animé") return [ANIMES.get(title), `${title} (TV series)`, title].filter(p => p) as string[];
  if (type == "Jeu")
    return [JEUX.find(j => j.titre == title)?.page, `${title} (video game)`, title].filter(p => p) as string[];
  return [`${title} (novel)`, title];
}
const BONNE_PAGE: Record<string, RegExp> = {
  Film: /film|movie/i,
  Série: /series|show|sitcom|anime|manga|television/i,
  Animé: /anime|manga|series|television/i,
  Jeu: /video game|computer game|arcade/i,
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
async function albumsDeWikipedia(voulu: string): Promise<AlbumTrouve[]> {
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
/** Des jeux par la recherche de Wikipédia, dont la description dit « 2017 video game ». */
export async function chercherDesJeux(voulu: string): Promise<(Trouvaille & { nom: string })[]> {
  type Page = { index: number; title: string; description?: string; thumbnail?: { source: string } };
  const lu = await demander<{ query?: { pages?: Page[] }; error?: unknown }>("https://en.wikipedia.org/w/api.php", {
    ...{ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrlimit: "20" },
    ...{ prop: "pageimages|description", piprop: "thumbnail", pilicense: "any", pithumbsize: "320", pilimit: "20" },
    gsrsearch: voulu.trim() + "* video game",
  });
  if (!lu || lu.error) throw new Patience(45);
  return (lu.query?.pages ?? [])
    .filter(p => /\b(video|arcade|computer) game\b/i.test(p.description ?? "") && !/^List of/.test(p.title))
    .sort((a, b) => a.index - b.index)
    .map(p => ({
      nom: p.title.replace(/ \(.*\)$/, ""),
      img: p.thumbnail?.source.startsWith("https://upload.wikimedia.org/") ? p.thumbnail.source : "",
      genres: [],
      par: [],
      an: /\b(19|20)\d\d\b/.exec(p.description!)?.[0] ?? "",
    }));
}
type AlbumTrouve = Trouvaille & { nom: string };
/** Sans accent, sans ponctuation : ce que MusicBrainz sait lire dans une question. */
export const enMots = (texte: string) =>
  texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** MusicBrainz n'accepte qu'une demande par seconde : chacune attend son tour. Ce qu'on attend devant l'écran passe avant les pochettes. */
const PAS_DE_MUSICBRAINZ = 1_100,
  attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms)),
  pressees: (() => Promise<void>)[] = [],
  tranquilles: (() => Promise<void>)[] = [];
let enService = false;
async function servirLaFile() {
  if (enService) return;
  enService = true;
  for (let d = pressees.shift() ?? tranquilles.shift(); d; d = pressees.shift() ?? tranquilles.shift()) {
    await d();
    await attendre(PAS_DE_MUSICBRAINZ);
  }
  enService = false;
}
const aSonTour = <T>(demande: () => Promise<T>, presse: boolean) =>
  new Promise<T>((bien, mal) => {
    (presse ? pressees : tranquilles).push(() => demande().then(bien, mal));
    void servirLaFile();
  });

const musique = creerMagasin({ occupee: false });
/** La base vient de répondre « trop de monde » ; on insiste. */
export const useBaseOccupee = () => musique.utiliser().occupee;
/** Ce qu'on attend devant l'écran ; une recherche pendant qu'on tape ; une pochette, qui reviendra plus tard. */
const INSISTER = 8,
  EN_TAPANT = 5,
  /** Et ce que personne n'attend. */
  SANS_PRESSER = 4;
export { SANS_PRESSER };
/** Une question à MusicBrainz. Elle est souvent débordée et répond « 503, reviens dans une seconde » : on revient. */
async function musicbrainz<T>(chemin: string, options: Record<string, string>, essais = INSISTER): Promise<T | null> {
  const presse = essais > SANS_PRESSER;
  for (let n = 1; ; n++) {
    try {
      const lu = await aSonTour(
        () => demander<T>("https://musicbrainz.org/ws/2/" + chemin, { fmt: "json", ...options }),
        presse,
      );
      if (presse) musique.changer({ occupee: false });
      return lu;
    } catch (erreur) {
      // Son refus arrive parfois sans les en-têtes qu'il faut : le navigateur n'y voit alors qu'une coupure.
      const debordee =
        erreur instanceof Patience ||
        /^5\d\d$/.test((erreur as Error).message) ||
        (erreur instanceof TypeError && navigator.onLine);
      if (n >= (debordee ? essais : 2)) {
        if (presse) musique.changer({ occupee: false });
        throw erreur;
      }
      if (presse && debordee) musique.changer({ occupee: true });
      await attendre(Math.min(3_000, n * 500));
    }
  }
}

async function albumsDeMusicBrainz(voulu: string, essais: number): Promise<AlbumTrouve[]> {
  type Groupe = {
    id: string;
    title: string;
    score: number;
    "first-release-date"?: string;
    "secondary-types"?: string[];
    "artist-credit"?: { name: string }[];
    tags?: { name: string; count: number }[];
  };
  const mots = enMots(voulu);
  if (!mots.length) return [];
  const question = mots
      // Le dernier mot n'est peut-être pas fini.
      .map((mot, i) => (i == mots.length - 1 && mot.length > 1 ? `(${mot} OR ${mot}*)` : mot))
      .map(mot => `(releasegroup:${mot} OR artist:${mot})`)
      .join(" AND "),
    lu = await musicbrainz<{ "release-groups"?: Groupe[] }>(
      "release-group",
      { limit: "40", query: question + " AND (primarytype:album OR primarytype:ep)" },
      essais,
    );
  const entier = mots.join(" "),
    artisteDe = (g: Groupe) => g["artist-credit"]?.[0]?.name ?? "",
    /** Le bon artiste ou le bon titre d'abord, puis les vrais albums avant les compilations et les concerts. */
    poids = (g: Groupe) => {
      const titre = enMots(g.title),
        artiste = enMots(artisteDe(g)),
        ensemble = [...titre, ...artiste];
      return (
        (artiste.join(" ") == entier ? 4 : 0) +
        (titre.join(" ") == entier ? 4 : 0) +
        (mots.every(m => ensemble.includes(m)) ? 3 : 0) +
        (g["secondary-types"]?.length ? 0 : 2) +
        (g.tags?.length ? 1 : 0)
      );
    };
  return (lu?.["release-groups"] ?? [])
    .sort((a, b) => poids(b) - poids(a) || b.score - a.score || (b.tags?.length ?? 0) - (a.tags?.length ?? 0))
    .map(g => ({
      nom: g.title.replaceAll("’", "'"),
      img: `https://coverartarchive.org/release-group/${g.id}/front-250`,
      genres: genresDe(g.tags ?? []),
      par: [artisteDe(g)].filter(Boolean),
      an: g["first-release-date"]?.slice(0, 4) ?? "",
    }));
}
/** Trois genres au plus, d'après les étiquettes les plus souvent posées. */
function genresDe(etiquettes: { name: string; count: number }[]) {
  const genres = etiquettes
    .toSorted((a, b) => b.count - a.count)
    .map(({ name }) => GENRES_MUSIQUE.find(([, motif]) => motif.test(name.toLowerCase()))?.[0]);
  return [...new Set(genres.filter(g => g != null))].slice(0, 3);
}

/**
 * Les deux bases à la fois. MusicBrainz connaît presque tout, et les genres ; Wikipédia prend le relais quand elle ne
 * répond pas, et donne une pochette dont on est sûr qu'elle existe.
 */
export async function chercherDesAlbums(voulu: string, essais = EN_TAPANT): Promise<AlbumTrouve[]> {
  const [grande, petite] = await Promise.allSettled([albumsDeMusicBrainz(voulu, essais), albumsDeWikipedia(voulu)]);
  if (grande.status == "rejected" && petite.status == "rejected") throw petite.reason;
  const premiers = grande.status == "fulfilled" ? grande.value : [],
    seconds = petite.status == "fulfilled" ? petite.value : [],
    pareil = (a: AlbumTrouve, b: AlbumTrouve) =>
      enMots(a.nom).join() == enMots(b.nom).join() &&
      (!a.par[0] || !b.par[0] || enMots(a.par[0]).join() == enMots(b.par[0]).join());
  return [
    ...premiers.map(a => ({ ...a, img: seconds.find(b => pareil(a, b))?.img || a.img })),
    ...seconds.filter(b => !premiers.some(a => pareil(a, b))),
  ];
}
/** « Bullet from My Valentine » : l'artiste le plus proche de ce qui a été entendu, s'il l'est assez. */
async function nomDeLArtiste(entendu: string) {
  const lu = await musicbrainz<{ artists?: { name: string }[] }>("artist", {
      ...{ limit: "10", dismax: "true", query: enMots(entendu).join(" ") },
    }),
    [meilleur] = (lu?.artists ?? [])
      .map(({ name }) => [ressemblance(entendu, name), name] as const)
      .sort((a, b) => b[0] - a[0]);
  return meilleur && meilleur[0] > 0.72 ? meilleur[1] : undefined;
}
interface TitreTrouve extends Trouvaille {
  nom: string;
  alb: string;
}
/** Des titres, avec leur artiste et l'album d'où ils viennent : le disque d'origine plutôt qu'une compilation. */
export async function chercherDesTitres(voulu: string, par = "", essais = EN_TAPANT): Promise<TitreTrouve[]> {
  type Disque = {
    title: string;
    "release-group"?: { id: string; "primary-type"?: string; "secondary-types"?: string[] };
  };
  type Titre = {
    title: string;
    score: number;
    "first-release-date"?: string;
    "artist-credit"?: { name: string }[];
    releases?: Disque[];
  };
  const mots = enMots(voulu);
  if (!mots.length) return [];
  const question = mots
      .map((mot, i) => (i == mots.length - 1 && mot.length > 1 ? `(${mot} OR ${mot}*)` : mot))
      .map(mot => (par ? `recording:${mot}` : `(recording:${mot} OR artist:${mot})`))
      .concat(enMots(par).map(mot => `artist:${mot}`))
      .join(" AND "),
    lu = await musicbrainz<{ recordings?: Titre[] }>(
      "recording",
      { limit: "40", query: question + " AND status:official" },
      essais,
    ),
    vus = new Set<string>();
  return (lu?.recordings ?? []).flatMap(r => {
    const qui = r["artist-credit"]?.[0]?.name ?? "",
      cle = enMots(r.title).join() + "|" + enMots(qui).join(),
      poids = ({ "release-group": g }: Disque) =>
        (g?.["secondary-types"]?.length ? 2 : 0) + (g?.["primary-type"] == "Album" ? 0 : 1),
      disque = (r.releases ?? []).toSorted((a, b) => poids(a) - poids(b))[0];
    if (!qui || vus.has(cle)) return [];
    vus.add(cle);
    return [
      {
        nom: r.title.replaceAll("’", "'"),
        alb: disque?.title.replaceAll("’", "'") ?? "",
        img: disque?.["release-group"]
          ? `https://coverartarchive.org/release-group/${disque["release-group"].id}/front-250`
          : "",
        genres: [],
        par: [qui],
        an: r["first-release-date"]?.slice(0, 4) ?? "",
      },
    ];
  });
}
/** Les pistes d'un album, dans l'ordre : sa première édition, sans les titres ajoutés aux rééditions. Vide si l'on ne le trouve pas. */
export async function chercherLesPistes(
  album: string,
  par: string,
  pochette = "",
  essais = INSISTER,
): Promise<string[]> {
  type Disque = {
    id: string;
    title: string;
    date?: string;
    score: number;
    "track-count"?: number;
    "artist-credit"?: { name: string }[];
  };
  type Contenu = { media?: { tracks?: { title: string }[] }[] };
  const lesTitres = (d?: Contenu) =>
    (d?.media ?? []).flatMap(m => (m.tracks ?? []).map(t => t.title.replaceAll("’", "'")));
  // L'adresse de la pochette porte le numéro de l'album : une seule question suffit alors.
  const numero = /release-group\/([\w-]{36})\//.exec(pochette)?.[1];
  if (numero) {
    const lu = await musicbrainz<{ releases?: (Disque & Contenu)[] }>(
        "release",
        {
          ...{ "release-group": numero, status: "official", inc: "recordings", limit: "25" },
        },
        essais,
      ),
      [premiere] = (lu?.releases ?? [])
        .filter(r => lesTitres(r).length)
        .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    if (premiere) return lesTitres(premiere);
  }
  const mots = enMots(album);
  if (!mots.length) return [];
  const question = mots
      .map(m => `release:${m}`)
      .concat(enMots(par).map(m => `artist:${m}`))
      .join(" AND "),
    lu = await musicbrainz<{ releases?: Disque[] }>(
      "release",
      {
        ...{ limit: "50", query: question + " AND status:official" },
      },
      essais,
    ),
    disque = (lu?.releases ?? [])
      .filter(r => enMots(r.title).join() == mots.join())
      // Un single porte parfois le nom de l'album ; une date absente passe après les autres.
      .sort(
        (a, b) =>
          +((a["track-count"] ?? 0) < 4) - +((b["track-count"] ?? 0) < 4) ||
          (a.date || "9999").localeCompare(b.date || "9999") ||
          (a["track-count"] ?? 99) - (b["track-count"] ?? 99),
      )[0];
  if (!disque) return [];
  const contenu = await musicbrainz<Contenu>("release/" + disque.id, { inc: "recordings" }, essais);
  return lesTitres(contenu ?? undefined);
}
/** La pochette de chaque titre, d'après son code : soixante codes dans une seule question. Absent : inconnu de la base. */
export async function pochettesParCodes(
  lot: (readonly [code: string, album: string])[],
): Promise<Record<string, string>> {
  type Disque = {
    title: string;
    "release-group"?: { id: string; "primary-type"?: string; "secondary-types"?: string[] };
  };
  type Titre = { isrcs?: (string | { id: string })[]; releases?: Disque[] };
  const lu = await musicbrainz<{ recordings?: Titre[] }>(
      "recording",
      { limit: "100", query: `isrc:(${lot.map(([code]) => code).join(" OR ")})` },
      EN_TAPANT,
    ),
    voulus = new Map(lot.map(([code, album]) => [code, enMots(album).join()])),
    mieux = new Map<string, [number, string]>();
  for (const { isrcs = [], releases = [] } of lu?.recordings ?? [])
    for (const x of isrcs) {
      const code = typeof x == "string" ? x : x.id,
        album = voulus.get(code);
      if (album == null) continue;
      for (const { title, "release-group": g } of releases) {
        if (!g) continue;
        // Le bon album d'abord, puis un vrai album plutôt qu'une compilation.
        const note =
          (enMots(title).join() == album ? 4 : 0) +
          (g["secondary-types"]?.length ? 0 : 2) +
          (g["primary-type"] == "Album" ? 1 : 0);
        if (note > (mieux.get(code)?.[0] ?? -1))
          mieux.set(code, [note, `https://coverartarchive.org/release-group/${g.id}/front-250`]);
      }
    }
  return Object.fromEntries([...mieux].map(([code, [, adresse]]) => [code, adresse]));
}
async function chercherLeMorceau({ title, par }: Oeuvre): Promise<Trouvaille> {
  const titres = await chercherDesTitres(title, par, SANS_PRESSER);
  return titres.find(t => enMots(t.nom).join() == enMots(title).join()) ?? RIEN;
}
/** Les albums d'un artiste, sans les concerts ni les compilations. MusicBrainz d'abord ; Wikipédia si elle ne répond pas. */
export async function chercherLaDiscographie(artiste: string): Promise<AlbumTrouve[]> {
  const exacts = await discographieExacte(artiste);
  if (exacts.length) return exacts;
  const nom = await nomDeLArtiste(artiste);
  return nom && enMots(nom).join() != enMots(artiste).join() ? discographieExacte(nom) : [];
}
async function discographieExacte(artiste: string): Promise<AlbumTrouve[]> {
  type Groupe = {
    id: string;
    title: string;
    "first-release-date"?: string;
    "secondary-types"?: string[];
    "artist-credit"?: { name: string }[];
    tags?: { name: string; count: number }[];
  };
  const mots = enMots(artiste),
    memeNom = (nom = "") =>
      enMots(nom)
        .filter(m => m != "the")
        .join() == mots.filter(m => m != "the").join(),
    lu = await musicbrainz<{ "release-groups"?: Groupe[] }>("release-group", {
      limit: "100",
      query: mots.map(m => `artist:${m}`).join(" AND ") + " AND primarytype:album",
    }).catch(() => undefined),
    siens = (lu?.["release-groups"] ?? []).filter(
      g => memeNom(g["artist-credit"]?.[0]?.name) && !g["secondary-types"]?.length && g["first-release-date"],
    ),
    // Un album que personne n'a jamais décrit est presque toujours un enregistrement pirate.
    decrits = siens.filter(g => g.tags?.length);
  if (siens.length)
    return (decrits.length > 2 ? decrits : siens).map(g => ({
      nom: g.title.replaceAll("’", "'"),
      img: `https://coverartarchive.org/release-group/${g.id}/front-250`,
      genres: genresDe(g.tags ?? []),
      par: [g["artist-credit"]![0].name],
      an: g["first-release-date"]!.slice(0, 4),
    }));
  const petite = (
    await albumsDeWikipedia(artiste + " studio").catch(erreur => {
      if (lu === undefined) throw erreur;
      return [];
    })
  ).filter(a => memeNom(a.par[0]));
  // MusicBrainz n'a pas répondu, et Wikipédia ne donne qu'un album : ce serait pris pour toute la discographie.
  if (lu === undefined && petite.length < 2) throw new Patience(12);
  return petite;
}
async function chercherLAlbum({ title, par }: Oeuvre): Promise<Trouvaille> {
  const albums = await chercherDesAlbums([title, par].filter(Boolean).join(" "), SANS_PRESSER),
    memeTitre = albums.filter(a => enMots(a.nom).join() == enMots(title).join());
  return memeTitre[0] ?? albums[0] ?? RIEN;
}

/** Seize œuvres par question : Wikipédia accepte cinquante noms de page, et chaque œuvre en a trois possibles. */
export const PAR_LOT = 16;
const deWikimedia = (image = "") => (image.startsWith("https://upload.wikimedia.org/") ? image : "");

const WIKIPEDIA: Source = {
  chercher: async oeuvre => ({ ...RIEN, img: await chezWikipedia(oeuvre) }),
  pas: 1500,
  async lot(oeuvres) {
    const noms = oeuvres.map(pagesPossibles),
      { trouver } = await pagesDeWikipedia(noms.flat(), "250");
    return oeuvres.map(({ type }, i) => {
      const img = deWikimedia(
        noms[i].map(trouver).find(p => p?.thumbnail && BONNE_PAGE[type].test(p.title + " " + (p.description ?? "")))
          ?.thumbnail?.source,
      );
      return img ? { ...RIEN, img } : undefined;
    });
  },
};

/** Les pochettes de Wikipédia : « 2007 studio album by Alter Bridge » dit de quel disque il s'agit. */
async function pochettesDeWikipedia(albums: Oeuvre[]) {
  const noms = albums.map(({ title, par }) => [`${title} (${par} album)`, `${title} (album)`, title]),
    { trouver } = await pagesDeWikipedia(noms.flat(), "320");
  return albums.map(({ par }, i) => {
    const lui = enMots(par!).join(" "),
      page = noms[i]
        .map(trouver)
        .find(p => /\b(album|EP)\b/i.test(p?.description ?? "") && enMots(p!.description!).join(" ").endsWith(lui));
    return deWikimedia(page?.thumbnail?.source);
  });
}
/** Seize albums d'un coup : l'image vient souvent de Wikipédia, plus rapide ; les genres, et le reste, de MusicBrainz. */
async function lotDAlbums(oeuvres: Oeuvre[], montrer: (oeuvre: Oeuvre, img: string) => void) {
  type Groupe = {
    id: string;
    title: string;
    "first-release-date"?: string;
    "secondary-types"?: string[];
    "artist-credit"?: { name: string }[];
    tags?: { name: string; count: number }[];
  };
  // Sans artiste, un titre seul désignerait n'importe quel disque.
  const surs = oeuvres.filter(o => o.par && enMots(o.title).length && enMots(o.par).length);
  if (!surs.length) return oeuvres.map(() => undefined);
  const phrase = (texte: string) => `"${enMots(texte).join(" ")}"`,
    images = pochettesDeWikipedia(surs)
      .then(l => {
        l.forEach((img, i) => img && montrer(surs[i], img));
        return l;
      })
      // Son refus ne change rien : MusicBrainz a aussi les pochettes.
      .catch(() => [] as string[]),
    lu = await musicbrainz<{ "release-groups"?: Groupe[] }>(
      "release-group",
      {
        limit: "100",
        query:
          "(" +
          surs.map(o => `(releasegroup:${phrase(o.title)} AND artist:${phrase(o.par!)})`).join(" OR ") +
          ") AND (primarytype:album OR primarytype:ep)",
      },
      SANS_PRESSER,
    ),
    deCote = await images;
  return oeuvres.map(o => {
    const g = (lu?.["release-groups"] ?? [])
      .filter(
        g =>
          enMots(g.title).join() == enMots(o.title).join() &&
          enMots(g["artist-credit"]?.[0]?.name ?? "").join() == enMots(o.par ?? "").join(),
      )
      // Le vrai disque avant un concert ou une compilation du même nom.
      .sort((a, b) => (a["secondary-types"]?.length ?? 0) - (b["secondary-types"]?.length ?? 0))[0];
    return (
      g && {
        img: deCote[surs.indexOf(o)] || `https://coverartarchive.org/release-group/${g.id}/front-250`,
        genres: genresDe(g.tags ?? []),
        par: [o.par!],
        an: g["first-release-date"]?.slice(0, 4) ?? "",
      }
    );
  });
}
/** Un groupe ou quelqu'un qui chante ou qui joue, et pas autre chose du même nom : « Tool », « Gojira ». */
const MUSICIEN =
  /\b(?:band|singer|musicians?|rapper|musical group|duo|trio|composer|songwriter|guitarist|pianist|DJ|orchestra|producer)\b/i;
async function chercherLArtiste({ title }: Oeuvre): Promise<Trouvaille> {
  type Page = { index: number; title: string; description?: string; thumbnail?: { source: string } };
  const lu = await demander<{ query?: { pages?: Page[] }; error?: unknown }>("https://en.wikipedia.org/w/api.php", {
    ...{ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrlimit: "12" },
    ...{ prop: "pageimages|description", piprop: "thumbnail", pilicense: "any", pithumbsize: "320", pilimit: "12" },
    gsrsearch: title + " band musician",
  });
  if (!lu || lu.error) throw new Patience(45);
  const nom = enMots(title).join(),
    page = (lu.query?.pages ?? [])
      .sort((a, b) => a.index - b.index)
      .find(p => enMots(p.title.replace(/ \(.*\)$/, "")).join() == nom && MUSICIEN.test(p.description ?? "")),
    image = page?.thumbnail?.source ?? "";
  return { ...RIEN, img: image.startsWith("https://upload.wikimedia.org/") ? image : "", par: [title] };
}
/** Seize artistes d'un coup, par le nom de leur page ; ceux qui n'en ont pas une évidente se cherchent ensuite seuls. */
async function lotDArtistes(oeuvres: Oeuvre[]) {
  const noms = oeuvres.map(({ title }) => [`${title} (band)`, `${title} (musician)`, title]),
    { trouver } = await pagesDeWikipedia(noms.flat(), "320");
  return oeuvres.map(({ title }, i) => {
    const img = deWikimedia(
      noms[i].map(trouver).find(p => p?.thumbnail && MUSICIEN.test(p.description ?? ""))?.thumbnail?.source,
    );
    return img ? { ...RIEN, img, par: [title] } : undefined;
  });
}
/** TMDB accepte une quarantaine de demandes par seconde ; il en faut deux par œuvre. */
const PAR_TMDB: Source = { chercher: chezTmdb, pas: 80, ensemble: 4 };
export const SOURCES: Record<string, Source> = {
  Film: CLE_TMDB ? PAR_TMDB : WIKIPEDIA,
  Série: CLE_TMDB ? PAR_TMDB : { chercher: ({ title }) => chezTvmaze(title), pas: 600 },
  Animé: CLE_TMDB ? PAR_TMDB : { chercher: ({ title }) => chezTvmaze(title), pas: 600 },
  Jeu: WIKIPEDIA,
  Livre: { chercher: chezOpenLibrary, pas: 1100 },
  Album: { chercher: chercherLAlbum, pas: 1500, lot: lotDAlbums },
  Artiste: { chercher: chercherLArtiste, pas: 1500, lot: lotDArtistes },
  Morceau: { chercher: chercherLeMorceau, pas: 1500 },
};

/** L'image que la première bibliothèque n'a pas, Wikipédia l'a peut-être. Son refus n'arrête pas les autres recherches. */
export async function imageChezLesAutres(oeuvre: Oeuvre) {
  if (SOURCES[oeuvre.type] == WIKIPEDIA || ["Album", "Artiste", "Morceau"].includes(oeuvre.type)) return "";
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
