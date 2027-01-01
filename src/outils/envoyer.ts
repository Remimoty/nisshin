import { FILMS } from "../donnees/films";
import { detailsDe, type Details } from "./affiches";
import { dateDe } from "./bibliotheque";
import { ecrireCsv } from "./csv";
import { aujourdhui } from "./dates";
import { A_VOIR, type Oeuvre } from "./journal";
import { tr } from "./langue";
import { retenir, seRappeler } from "./memoire";
import { nomAnglaisDuPlan } from "./mur";

/* Emporter sa bibliothèque ailleurs : un fichier par appli, avec ses colonnes à elle. Rien ne part tout seul : la personne donne le fichier à
   l'appli, sur sa page d'import. On retient ce qui a déjà été donné, pour ne proposer ensuite que ce qui a changé. */

type Infos = Record<string, Details>;
export interface Destination {
  cle: string;
  nom: string;
  /** Les rayons qu'elle accepte. */
  types: string[];
  /** Sa page d'import. */
  page?: string;
  /** Ce qu'il faut savoir avant. */
  aide: string;
  /** Elle montre les commentaires à tout le monde. */
  public?: boolean;
  /** Un fichier pour ce qui est fait, un autre pour ce qui attend. */
  separe?: boolean;
  entete?: string[];
  ligne: (o: Oeuvre, infos: Infos, avis: boolean) => string[] | null;
}

/** Letterboxd ne connaît que le nom d'origine ; nos listes, elles, sont en français. */
export const nomDOrigine = ({ type, title }: Oeuvre) =>
  (type == "Film" && (FILMS.find(f => f.titre == title)?.anglais ?? nomAnglaisDuPlan(title))) || title;

const an = (o: Oeuvre, infos: Infos) => String(o.an ?? detailsDe(infos, o)?.an ?? ""),
  auteur = (o: Oeuvre, infos: Infos) => o.par ?? detailsDe(infos, o)?.par[0] ?? "",
  /** Le jour précis, ou rien : « 2019 » ne fait pas une date. */
  jour = (o: Oeuvre) => {
    const date = dateDe(o) ?? "";
    return date.length == 10 && date <= aujourdhui() ? date : "";
  },
  /** TMDB : des chiffres, et rien d'autre. Un livre ou un album portent le numéro d'une autre bibliothèque. */
  numero = (o: Oeuvre) => (/^\d+$/.test(o.ref ?? "") ? o.ref! : "");

/** L'état d'un livre, dans les mots de Goodreads. */
const ETAGERES: Record<string, string> = {
  Terminé: "read",
  "En cours": "currently-reading",
  Arrêté: "did-not-finish",
  [A_VOIR]: "to-read",
};
const livre =
  (arrondir: boolean): Destination["ligne"] =>
  (o, infos, avis) => {
    const etagere = ETAGERES[o.status] ?? "read",
      lu = jour(o).replaceAll("-", "/"),
      note = o.note ? String(arrondir ? Math.round(o.note) : o.note) : "0";
    return [
      ...[o.title, auteur(o, infos), "", note, an(o, infos), lu, (o.le ?? "").replaceAll("-", "/")],
      ...[etagere, etagere, avis ? (o.avis ?? "") : "", etagere == "read" ? "1" : "0"],
    ];
  };
const LIVRES = [
  ...["Title", "Author", "ISBN", "My Rating", "Year Published", "Date Read", "Date Added"],
  ...["Bookshelves", "Exclusive Shelf", "My Review", "Read Count"],
];

export const DESTINATIONS: Destination[] = [
  {
    ...{
      cle: "letterboxd",
      nom: "Letterboxd",
      types: ["Film"],
      page: "https://letterboxd.com/import/",
      public: true,
      separe: true,
    },
    aide: "Ceux à voir s'importent à part, depuis ta watchlist. Vérifie la liste qu'il te montre avant de valider : c'est difficile à défaire.",
    entete: ["tmdbID", "Title", "Year", "Rating", "WatchedDate", "Review"],
    // Un film arrêté en route n'est pas un film vu.
    ligne: (o, infos, avis) =>
      o.status == "Arrêté"
        ? null
        : [
            ...[numero(o), nomDOrigine(o), an(o, infos), String(o.note ?? "")],
            ...[o.status == A_VOIR ? "" : jour(o), avis ? (o.avis ?? "") : ""],
          ],
  },
  {
    ...{ cle: "trakt", nom: "Trakt", types: ["Film", "Série", "Animé"], page: "https://app.trakt.tv/settings/data" },
    aide: "Choisis l'import « CSV ». Il reconnaît les titres à leur numéro : ceux que tu as écrits à la main, sans les choisir dans la recherche, n'en ont pas.",
    entete: ["tmdb_id", "type", "watched_at", "watchlisted_at", "rating", "rated_at"],
    ligne(o) {
      const vu = jour(o),
        quand = (d: string) => d && d + "T12:00:00Z",
        ajoute = quand(o.le ?? aujourdhui()),
        envie = o.status == A_VOIR;
      if (!numero(o) || (!envie && !vu && !o.note)) return null;
      return [
        ...[numero(o), o.type == "Film" ? "movie" : "show", envie ? "" : quand(vu), envie ? ajoute : ""],
        ...[o.note ? String(Math.round(o.note * 2)) : "", o.note ? quand(vu) || ajoute : ""],
      ];
    },
  },
  {
    ...{
      cle: "goodreads",
      nom: "Goodreads",
      types: ["Livre"],
      page: "https://www.goodreads.com/review/import",
      public: true,
    },
    ...{ aide: "Seulement des étoiles entières : 3,5 devient 4.", entete: LIVRES, ligne: livre(true) },
  },
  {
    ...{ cle: "lexu", nom: "Lexu", types: ["Livre"], page: "https://lexu.fr/app/" },
    ...{
      aide: "Choisis « Goodreads » dans son import : c'est le format du fichier. Seulement des étoiles entières : 3,5 devient 4.",
      entete: LIVRES,
      ligne: livre(true),
    },
  },
  {
    ...{
      cle: "babelio",
      nom: "Babelio",
      types: ["Livre"],
      page: "https://www.babelio.com/ajoutmasse.php",
      public: true,
    },
    ...{
      aide: "Il lit les fichiers de Goodreads, et celui-ci en a la forme. Seulement des étoiles entières : 3,5 devient 4.",
      entete: LIVRES,
      ligne: livre(true),
    },
  },
  {
    ...{
      cle: "storygraph",
      nom: "StoryGraph",
      types: ["Livre"],
      page: "https://app.thestorygraph.com/import-goodreads",
      public: true,
    },
    ...{ aide: "Il lit les fichiers de Goodreads, demi-étoiles comprises.", entete: LIVRES, ligne: livre(false) },
  },
  {
    ...{
      cle: "recordclub",
      nom: "Record Club",
      types: ["Album"],
      page: "https://record.club/help/import",
      separe: true,
    },
    aide: "Je n'ai pas trouvé d'import chez Rate Your Music ni Musicboard. Celle-ci prend les titres, pas encore les notes.",
    entete: ["Title", "Artist", "Year"],
    ligne: (o, infos) => [o.title, auteur(o, infos), an(o, infos)],
  },
  {
    ...{ cle: "tableur", nom: "Tableur", types: ["Film", "Série", "Animé", "Livre", "Jeu", "Album"] },
    aide: "Tout ce que l'app sait de tes titres, à ouvrir dans Excel ou Google Sheets.",
    ligne: (o, infos, avis) => [
      ...[tr(o.type), o.title, auteur(o, infos), an(o, infos), tr(o.status), String(o.note ?? "").replace(".", ",")],
      ...[dateDe(o) ?? "", ...(avis ? [o.avis ?? ""] : [])],
    ],
  },
];
export const destinationsDe = (type: string) => DESTINATIONS.filter(d => d.types.includes(type));

const TABLEUR = ["Rayon", "Titre", "Auteur", "Année", "État", "Note", "Date"];
const champ = (texte: string) => (/[",\n\r]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte);
function ecrire(d: Destination, lignes: string[][], avis: boolean) {
  if (!d.entete) return ecrireCsv([[...TABLEUR, ...(avis ? ["Commentaire"] : [])].map(tr), ...lignes]);
  return [d.entete, ...lignes].map(l => l.map(champ).join()).join("\n");
}

/** Ce qui a déjà été donné : l'œuvre, et l'empreinte de ce qu'on en a dit. Une note changée fait une autre empreinte. */
const MEMOIRE = "envois";
const cle = (o: Oeuvre) => `${o.type}|${o.title}|${o.an ?? ""}`;
function empreinte(ligne: string[]) {
  let n = 5381;
  for (const c of ligne.join("\u0001")) n = ((n * 33) ^ c.codePointAt(0)!) >>> 0;
  return n.toString(36);
}
function dejaDonnes(): Record<string, Record<string, string>> {
  try {
    const lu = JSON.parse(seRappeler(MEMOIRE) ?? "{}");
    return lu && typeof lu == "object" ? lu : {};
  } catch {
    return {};
  }
}

export interface Envoi {
  fichier: string;
  /** Combien de titres. */
  n: number;
  contenu: string;
  /** À appeler une fois le fichier donné. */
  retenu: () => void;
}
/** Ce qu'il y a à donner. neufs : seulement ce qui a changé depuis la dernière fois. */
export function preparer(
  d: Destination,
  lib: Oeuvre[],
  infos: Infos,
  { avis, neufs }: { avis: boolean; neufs: boolean },
): { faits: Envoi; envies?: Envoi; sansNumero: number } {
  const donnes = dejaDonnes()[d.cle] ?? {},
    duRayon = lib.filter(o => d.types.includes(o.type)),
    // Le tableur est une photo d'ensemble : il ne se donne pas par morceaux.
    filtrer = neufs && !!d.entete,
    lignes = duRayon.flatMap(o => {
      const ligne = d.ligne(o, infos, avis);
      return ligne && !(filtrer && donnes[cle(o)] == empreinte(ligne)) ? [{ o, ligne }] : [];
    });
  const faire = (suite: string, ceux: typeof lignes): Envoi => ({
    fichier: `${d.cle}${suite}.csv`,
    n: ceux.length,
    contenu: ecrire(
      d,
      ceux.map(c => c.ligne),
      avis,
    ),
    retenu() {
      const tous = dejaDonnes();
      for (const { o, ligne } of ceux) (tous[d.cle] ??= {})[cle(o)] = empreinte(ligne);
      retenir(MEMOIRE, JSON.stringify(tous));
    },
  });
  const sansNumero = d.cle == "trakt" ? duRayon.filter(o => !numero(o)).length : 0;
  if (!d.separe) return { faits: faire("", lignes), sansNumero };
  return {
    faits: faire(
      "",
      lignes.filter(l => l.o.status != A_VOIR),
    ),
    envies: faire(
      "-a-voir",
      lignes.filter(l => l.o.status == A_VOIR),
    ),
    sansNumero,
  };
}
export const dejaEnvoye = (d: Destination) => !!dejaDonnes()[d.cle];
