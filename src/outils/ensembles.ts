import { aujourdhui } from "./dates";
import { anglais } from "./langue";
import { gardee } from "./listesGardees";
import { depuisTmdb, enLettresLatines, estUnAnime, proposer, type DeTmdb, type Proposition } from "./propositions";
import { chercherDesJeux, chercherLaDiscographie, CLE_TMDB, demander, enMots, TMDB } from "./sources";
import { ressemblance } from "./titres";

/* « Toutes les séries Marvel », « tous les Harry Potter », « tous les albums de Metallica » : ce que contient un ensemble, à cocher.
   Seul son nom part en ligne. Une liste trop longue ou incertaine vaut mieux courte : ce qui manque s'ajoute à la main. */

export interface Ensemble {
  nom: string;
  /** « de Nolan », « avec Tom Cruise » : quelqu'un, et pas une saga. */
  lien?: "de" | "avec";
  /** « sauf Echo » */
  sauf: string[];
}
export interface Membre extends Proposition {
  /** Un dessin animé au milieu de séries avec acteurs, un documentaire : montré, mais pas coché. */
  aPart?: boolean;
}

/** Des studios, plutôt que des mots d'un titre. À droite, ceux dont le nom ne commence pas pareil. */
const STUDIOS: Record<string, string> = {
    ...{ marvel: "", dc: "", "dc comics": "DC", pixar: "", disney: "Walt Disney", ghibli: "Studio Ghibli" },
    ...{ dreamworks: "", a24: "", illumination: "", lucasfilm: "", blumhouse: "", "star wars": "Lucasfilm" },
  },
  /** Au-delà, ce n'est plus une liste à cocher. */
  PLEIN = 80,
  /** En dessous, presque personne ne l'a vu : un court métrage, un bonus, un doublon. */
  VOTES = { Film: 60, Série: 25 },
  DESSIN_ANIME = 16,
  A_PART = [99, 10764, 10767, 10770];

const simple = (x: string) => enMots(x).join(" "),
  tmdb = <T>(chemin: string, options: Record<string, string> = {}) =>
    demander<T>(TMDB + chemin, { api_key: CLE_TMDB!, language: anglais() ? "en-US" : "fr-FR", ...options }),
  parDate = (a: Membre, b: Membre) => (a.an || "9999").localeCompare(b.an || "9999");

/** Sorti, connu, et du bon rayon. */
function trierDeTmdb(type: string, lus: DeTmdb[], connus = true): Membre[] {
  const film = type == "Film",
    sortis = lus.filter(r => {
      const le = film ? r.release_date : r.first_air_date;
      if (!le || le > aujourdhui()) return false;
      if (connus && (r.vote_count ?? 0) < (film ? VOTES.Film : VOTES.Série)) return false;
      return film || estUnAnime(r) == (type == "Animé");
    }),
    dessins = sortis.filter(r => r.genre_ids?.includes(DESSIN_ANIME)).length,
    // Pixar n'a que des dessins animés : là, ils ne sont pas l'exception.
    exception = type != "Animé" && dessins < sortis.length * 0.7;
  return sortis.map(r => ({
    ...depuisTmdb(r),
    ...((r.genre_ids?.some(g => A_PART.includes(g)) || (exception && r.genre_ids?.includes(DESSIN_ANIME))) && {
      aPart: true,
    }),
  }));
}

/** Tout ce qu'un studio a fait, du plus connu au moins connu. */
async function duStudio(type: string, nom: string): Promise<Membre[]> {
  type Studio = { id: number; name: string };
  const lu = await tmdb<{ results?: Studio[] }>("search/company", { query: nom }),
    siens = (lu?.results ?? []).filter(s => simple(s.name).startsWith(simple(nom))).slice(0, 12);
  if (!siens.length) return [];
  const pages = await Promise.all(
    [1, 2, 3, 4].map(page =>
      tmdb<{ results?: DeTmdb[] }>(type == "Film" ? "discover/movie" : "discover/tv", {
        ...{ with_companies: siens.map(s => s.id).join("|"), sort_by: "vote_count.desc", page: String(page) },
      }),
    ),
  );
  return trierDeTmdb(
    type,
    pages.flatMap(p => p?.results ?? []),
  );
}

/** La saga, au sens de TMDB : « Harry Potter - Saga ». */
async function deLaSaga(nom: string): Promise<Membre[]> {
  type Saga = { id: number; name: string; original_name?: string };
  const lu = await tmdb<{ results?: Saga[] }>("search/collection", { query: nom }),
    net = (x = "") => x.replace(/\s*[-–:([]*\s*(?:saga|collection|trilogie|trilogy|l'intégrale)[)\]]*\s*$/i, ""),
    [meilleure] = (lu?.results ?? [])
      .map(s => [Math.max(ressemblance(nom, net(s.name)), ressemblance(nom, net(s.original_name))), s] as const)
      .sort((a, b) => b[0] - a[0]);
  // « Nolan » n'est pas « Nola » : les mots y sont tous, ou presque à la lettre.
  const noms = meilleure ? enMots(meilleure[1].name + " " + (meilleure[1].original_name ?? "")) : [];
  if (!meilleure || (meilleure[0] < 0.9 && !enMots(nom).every(m => noms.includes(m)))) return [];
  const saga = await tmdb<{ parts?: DeTmdb[] }>("collection/" + meilleure[1].id);
  return trierDeTmdb("Film", saga?.parts ?? [], false);
}

/** Les films que quelqu'un a réalisés, ou dans lesquels il a joué. */
async function deQuelquun(nom: string, lien?: "de" | "avec"): Promise<Membre[]> {
  type Personne = { id: number; name: string; known_for_department?: string };
  type Credits = { cast?: (DeTmdb & { order?: number; character?: string })[]; crew?: (DeTmdb & { job?: string })[] };
  const lu = await tmdb<{ results?: Personne[] }>("search/person", { query: nom }),
    voulus = enMots(nom),
    // « Nolan » suffit pour Christopher Nolan ; le plus connu vient en premier.
    lui = lu?.results?.find(p => voulus.every(m => enMots(p.name).includes(m)));
  if (!lui) return [];
  const credits = await tmdb<Credits>(`person/${lui.id}/movie_credits`),
    joue = lien == "avec" || (!lien && lui.known_for_department == "Acting"),
    films = joue
      ? // Lui-même dans un documentaire, ou une silhouette au fond : ce n'est pas « un film avec lui ».
        (credits?.cast ?? []).filter(
          f => (f.order ?? 99) < 8 && !/^(?:self|lui-même|elle-même)/i.test(f.character ?? ""),
        )
      : (credits?.crew ?? []).filter(f => f.job == "Director"),
    vus = new Set<number>();
  return trierDeTmdb(
    "Film",
    films.filter(f => !vus.has(f.id) && vus.add(f.id)),
  ).map(m => (joue ? m : { ...m, par: [lui.name] }));
}

/** Tout ce dont le titre contient ce nom : « Star Trek », « NCIS », « Zelda ». */
function quiPortent(nom: string, lues: Membre[]) {
  const voulus = enMots(nom);
  return lues.filter(p =>
    [p.titre, p.origine ?? ""].some(t => {
      const mots = enMots(t);
      return voulus.every(m => mots.includes(m));
    }),
  );
}

async function desFilms({ nom, lien }: Ensemble): Promise<Membre[]> {
  if (!CLE_TMDB) return [];
  const studio = STUDIOS[simple(nom)];
  if (studio != null && simple(nom) != "star wars") return duStudio("Film", studio || nom);
  // « Tous les films de Harry Potter » : personne de ce nom n'en a fait, c'est la saga.
  const nommes = lien ? await deQuelquun(nom, lien) : [];
  if (nommes.length) return nommes;
  const saga = await deLaSaga(nom);
  if (saga.length > 1) return saga;
  const siens = lien ? [] : await deQuelquun(nom);
  return siens.length > 1 ? siens : duStudio("Film", nom);
}

async function desSeries(type: string, { nom }: Ensemble): Promise<Membre[]> {
  if (!CLE_TMDB) return quiPortent(nom, await proposer(type, nom));
  const studio = STUDIOS[simple(nom)],
    pages = await Promise.all(
      [1, 2].map(page => tmdb<{ results?: DeTmdb[] }>("search/tv", { query: nom, page: String(page) })),
    ),
    parTitre = quiPortent(
      nom,
      trierDeTmdb(
        type,
        pages.flatMap(p => p?.results ?? []),
      ),
    ),
    duNom = studio == null && parTitre.length > 1 ? [] : await duStudio(type, studio || nom);
  return [...duNom, ...parTitre];
}

/** Les langues des livres, comme Open Library les écrit. */
const LANGUE = () => (anglais() ? "eng" : "fre");
interface Livre {
  title: string;
  cover_i?: number;
  author_name?: string[];
  author_alternative_name?: string[];
  first_publish_year?: number;
  edition_count?: number;
  series_key?: string[];
  series_name?: string[];
  series_position?: string[];
  editions?: { docs?: { title: string; cover_i?: number }[] };
}
async function auxLivres(question: string, limit = 60) {
  const lu = await demander<{ docs?: Livre[] }>("https://openlibrary.org/search.json", {
    ...{ q: question, limit: String(limit), lang: anglais() ? "en" : "fr", sort: "editions" },
    fields:
      "key,title,cover_i,author_name,author_alternative_name,first_publish_year,edition_count,series_key,series_name,series_position,editions,editions.key,editions.title,editions.cover_i",
  });
  return lu?.docs ?? [];
}
/** Le titre de l'édition dans la langue de l'app, sans ce qu'un libraire y a ajouté. */
const titreDe = (l: Livre) =>
  (l.editions?.docs?.[0]?.title ?? l.title)
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s*(?:[=;:/.]+|- collector)\s*$/i, "")
    .trim();
const enProposition = (l: Livre, titre = titreDe(l)): Membre => {
  const couverture = l.editions?.docs?.[0]?.cover_i ?? l.cover_i;
  return {
    ...{ titre, origine: l.title },
    img: couverture ? `https://covers.openlibrary.org/b/id/${couverture}-M.jpg` : "",
    genres: [],
    par: [enLettresLatines(l.author_name?.[0] ?? "", l.author_alternative_name)].filter(Boolean),
    an: String(l.first_publish_year ?? ""),
  };
};
/** Un coffret, pas un livre : « tomes 1-4 », « Harry Potter (series) 1-7 ». */
const reunit = (l: Livre) =>
    !!l.series_position?.some(p => /\d\s*[-–,]\s*\d/.test(p)) ||
    [l.title, titreDe(l)].some(t =>
      /\(series\)|coffret|intégrale|box(?:ed)? set|\d\s*-\s*\d|\btrilogy\b|épisode|episode|\w \/ \w/i.test(t),
    ),
  poids = (liste: Livre[]) => liste.reduce((n, l) => n + (l.edition_count ?? 0), 0);

/** « Tome 2 », « T.10 », « volume 4 », « tome IV ». */
const TOME = /[\s,:.-]*\b(?:tome|t|vol|volume|livre|book)\b[\s.]*(\d+|[ivx]+)\b.*$/i,
  ROMAINS = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii"];
function numeroDuTome(titre: string) {
  const n = TOME.exec(titre)?.[1]?.toLowerCase();
  return n ? +n || ROMAINS.indexOf(n) : 0;
}
/** Trois tomes qui s'appellent tous « Le Seigneur des anneaux » : leur numéro les distingue. */
function nommerLesTomes(tomes: [Livre, number][], saga: string): Membre[] {
  const court = ([l]: [Livre, number]) => titreDe(l).replace(TOME, "").trim(),
    combien = (t: string) => tomes.filter(x => simple(court(x)) == simple(t)).length;
  return tomes.map(x => {
    const [l, place] = x,
      base = court(x) || saga;
    return enProposition(
      l,
      place && place < 99 && combien(base) > 1 ? base + (anglais() ? ", book " : ", tome ") + place : titreDe(l),
    );
  });
}

async function desLivres({ nom, lien }: Ensemble): Promise<Membre[]> {
  const entre = `"${nom.replaceAll('"', "")}"`,
    voulus = enMots(nom).filter(m => !["le", "la", "les", "l", "the"].includes(m)),
    dans = (t = "") => voulus.every(m => enMots(t).includes(m)),
    langue = " language:" + LANGUE(),
    // Le même nom peut être un auteur, un titre ou une saga : le plus lu des trois l'emporte.
    [deLui, titres, sagas] = await Promise.all([
      auxLivres(`author:${entre}${langue}`, PLEIN),
      auxLivres(`title:${entre}${langue}`),
      auxLivres(`series_name:${entre}`, 30),
    ]),
    auteur = deLui.filter(l => {
      const noms = enMots(l.author_name?.[0] ?? "");
      return dans(l.author_name?.[0]) && noms.length < voulus.length + 3 && !reunit(l);
    }),
    portent = [...titres, ...sagas].filter(
      l => dans(titreDe(l)) || dans(l.title) || l.series_name?.some(x => ressemblance(x, nom) > 0.7),
    );
  if (auteur.length && (lien || poids(auteur) > poids(portent))) {
    // Un cahier de coloriage ou une étude n'est presque jamais réédité ; le seuil suit la renommée de l'auteur.
    const seuil = Math.max(2, Math.min(8, Math.round((auteur[0].edition_count ?? 0) * 0.06)));
    return auteur
      .filter(l => (l.edition_count ?? 0) >= seuil)
      .map(l => enProposition(l))
      .sort(parDate);
  }
  const voix = new Map<string, number>();
  for (const l of portent)
    for (const cle of l.series_key ?? []) voix.set(cle, (voix.get(cle) ?? 0) + (l.edition_count ?? 1));
  const [saga] = [...voix].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (saga) {
    const [traduits, tous] = await Promise.all([
        auxLivres(`series_key:${saga}${langue}`),
        auxLivres(`series_key:${saga}`),
      ]),
      // Un tome jamais traduit garde son titre d'origine.
      restants = tous.filter(l => !traduits.some(t => t.title == l.title)).map(l => ({ ...l, editions: undefined })),
      place = (l: Livre) => parseFloat(l.series_position?.[l.series_key?.indexOf(saga) ?? 0] ?? "") || 99,
      tomes = [...traduits, ...restants]
        .filter(l => !reunit(l))
        .map((l): [Livre, number] => [l, place(l)])
        .sort((a, b) => a[1] - b[1]);
    if (tomes.length > 1) return nommerLesTomes(tomes, nom);
  }
  // Une saga que la base ne connaît pas comme telle : les livres de ce nom, chez l'auteur qui en a le plus.
  const parAuteur = new Map<string, Livre[]>();
  for (const l of portent)
    if (!reunit(l)) parAuteur.set(l.author_name?.[0] ?? "", [...(parAuteur.get(l.author_name?.[0] ?? "") ?? []), l]);
  const [lui] = [...parAuteur]
    .filter(([qui]) => qui)
    .sort((a, b) => b[1].length - a[1].length || poids(b[1]) - poids(a[1]));
  if (!lui || lui[1].length < 2) return [];
  return nommerLesTomes(
    lui[1].map((l): [Livre, number] => [l, numeroDuTome(titreDe(l)) || 99]).sort((a, b) => a[1] - b[1]),
    nom,
  );
}

/** Ce que contient un ensemble, dans l'ordre où c'est sorti, ou des tomes. Vide si l'on ne sait pas. */
export async function contenu(type: string, e: Ensemble): Promise<Membre[]> {
  const lus =
      type == "Livre"
        ? await desLivres(e)
        : type == "Album"
          ? (await chercherLaDiscographie(e.nom)).map(({ nom, ...a }): Membre => ({ titre: nom, ...a })).sort(parDate)
          : type == "Jeu"
            ? quiPortent(
                e.nom,
                (await chercherDesJeux(e.nom)).map(({ nom, ...a }) => ({ titre: nom, ...a })),
              ).sort(parDate)
            : type == "Film"
              ? (await desFilms(e)).slice(0, PLEIN).sort(parDate)
              : (await desSeries(type, e)).slice(0, PLEIN).sort(parDate),
    vus = new Set<string>();
  return lus.filter(m => {
    const cle =
      m.ref ?? simple(m.titre.replace(/\b(?:t|tome)[. ]*/gi, "")) + (type == "Livre" || type == "Album" ? "" : m.an);
    return m.titre && !vus.has(cle) && vus.add(cle);
  });
}
/** Ce que quelqu'un a fait, et personne d'autre : ses albums, ses films ou ses livres. Vide pour les autres rayons. */
export async function autresDe(type: string, nom: string): Promise<Membre[]> {
  if (!["Album", "Film", "Livre"].includes(type)) return [];
  const lus = await gardee(
    type + "|" + simple(nom),
    () => contenu(type, { nom, lien: "de", sauf: [] }),
    // Wikipédia dépanne quand MusicBrainz se tait, mais sa liste est incomplète : on ne la garde pas.
    l => l.length > 1 && (type != "Album" || l.some(m => m.img.includes("coverartarchive"))),
  );
  // Un nom mal entendu a été corrigé : il ne ressemble plus tout à fait à ce qui a été dit.
  if (type == "Album") return lus;
  const voulus = enMots(nom);
  return lus.filter(m => {
    const noms = enMots(m.par[0] ?? "");
    return voulus.every(mot => noms.includes(mot));
  });
}
/** « Sauf Echo » : ce titre-là, ou un titre qui commence ainsi. */
export const estExclu = (m: Membre, sauf: string[]) =>
  sauf.some(s =>
    [m.titre, m.origine ?? ""].some(
      t => ressemblance(s, t) > 0.75 || (simple(s).length > 3 && ` ${simple(t)} `.includes(` ${simple(s)} `)),
    ),
  );
