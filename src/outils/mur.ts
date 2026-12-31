import albums from "../donnees/pochettes.txt?raw";
import films from "../donnees/plans.txt?raw";
import { decaler } from "./dates";
import { duJour, lignes, oeuvreDuJour, tableauDe, TABLEAUX, type OeuvreDuJour } from "./duJour";
import { journal, modifier } from "./journal";
import { frEn } from "./langue";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { imageDuFilm, imagesDeWikipedia } from "./sources";

/* Ce que l'accueil accroche au mur chaque jour. Les tableaux sont dans l'app ; les plans de films et les pochettes, protégés,
   se cherchent en ligne et se préparent une semaine à l'avance. Rien de personnel ne part : seulement le nom de l'œuvre. */

export const MURS = [
  ["t", "Tableaux"],
  ["f", "Films"],
  ["a", "Albums"],
] as const;
/** Les sortes d'œuvres choisies, dans l'ordre ; à défaut, les tableaux. */
export const mursChoisis = (mur = "") => MURS.map(([cle]) => cle).filter(cle => mur.includes(cle));

const FILMS = lignes(films),
  ALBUMS = lignes(albums);

/** Le nom d'origine d'un film de l'accueil. */
export const nomAnglaisDuPlan = (titre: string) => FILMS.find(f => f[0] == titre)?.[1];

function decrireLeFilm([titre, anglais, auteur, annee, anecdote, enAnglais, page]: string[]): OeuvreDuJour {
  return {
    ...{
      genre: "film",
      fichier: "film/" + anglais,
      titre: frEn(titre, anglais),
      peintre: frEn(auteur, auteur.replace(" et ", " and ")),
    },
    ...{ annee, anecdote: frEn(anecdote, enAnglais), page },
  };
}
function decrireLAlbum([titre, peintre, annee, anecdote, enAnglais, page]: string[]): OeuvreDuJour {
  return {
    ...{ genre: "album", fichier: `album/${peintre}/${titre}`, titre, peintre, annee },
    ...{ anecdote: frEn(anecdote, enAnglais), page },
  };
}

type Sorte = (typeof MURS)[number][0];
const TOUTES: Record<Sorte, () => OeuvreDuJour[]> = {
  t: () => TABLEAUX.map(fichier => tableauDe(fichier)!),
  f: () => FILMS.map(decrireLeFilm),
  a: () => ALBUMS.map(decrireLAlbum),
};

/** L'œuvre à montrer ce jour-là ; les sortes choisies alternent d'un jour à l'autre. */
export function auMur(jour: string): OeuvreDuJour {
  const { mur, autre } = journal(),
    tiree = autre?.[jour];
  if (tiree) {
    const sorte = tiree.startsWith("film/") ? "f" : tiree.startsWith("album/") ? "a" : "t",
      trouvee = TOUTES[sorte]().find(o => o.fichier == tiree);
    if (trouvee) return trouvee;
  }
  const murs = mursChoisis(mur),
    sorte = murs[Math.abs(Math.round(Date.parse(jour) / 86_400_000)) % (murs.length || 1)];
  return sorte == "f"
    ? decrireLeFilm(duJour(FILMS, jour))
    : sorte == "a"
      ? decrireLAlbum(duJour(ALBUMS, jour))
      : oeuvreDuJour(jour);
}

/** Tire une autre œuvre au sort, une seule fois par jour, parmi ce qu'on n'a pas vu ces dernières semaines. */
export function tirerUneAutre(jour: string) {
  if (journal().autre?.[jour]) return;
  const murs = mursChoisis(journal().mur),
    sorte = murs[Math.floor(Math.random() * murs.length)] ?? "t",
    recentes = new Set(
      Array.from({ length: 30 }, (_, n) => [
        auMur(decaler(jour, -n)).fichier,
        oeuvreDuJour(decaler(jour, -n)).fichier,
      ]).flat(),
    ),
    neuves = TOUTES[sorte]().filter(o => !recentes.has(o.fichier)),
    tiree = neuves[Math.floor(Math.random() * neuves.length)];
  modifier(j => {
    (j.autre ??= {})[jour] = tiree.fichier;
  });
}

/** L'adresse de chaque image trouvée ; "" quand il n'y en a pas. */
type Adresses = Record<string, string>;
function charger(): Adresses {
  try {
    return JSON.parse(seRappeler("mur") ?? "{}");
  } catch {
    return {};
  }
}
const images = creerMagasin({ adresses: charger(), echec: false });
export const useMur = images.utiliser;

const SEMAINE = 7;
let enCours = false;
/** Cherche les images des jours qui viennent et les charge d'avance, pour les avoir même sans réseau. */
export async function preparerLeMur(jour: string) {
  if (enCours) return;
  const aVenir = Array.from({ length: SEMAINE + 1 }, (_, n) => auMur(decaler(jour, n - 1))).filter(o => o.genre),
    manquantes = aVenir.filter(o => images.lire().adresses[o.fichier] == null);
  enCours = true;
  try {
    if (manquantes.length) {
      const deWikipedia = await imagesDeWikipedia(manquantes.map(o => o.page!)).catch(() => null),
        trouvees: Adresses = {};
      for (const o of manquantes) {
        const plan = o.genre == "film" ? await imageDuFilm(o.fichier.slice(5), o.annee).catch(() => "") : "",
          adresse = plan || deWikipedia?.[o.page!];
        // Rien trouvé faute de réseau : on réessaiera.
        if (adresse || deWikipedia) trouvees[o.fichier] = adresse ?? "";
      }
      const adresses = { ...images.lire().adresses, ...trouvees };
      retenir("mur", JSON.stringify(adresses));
      images.changer({ adresses, echec: !Object.keys(trouvees).length });
    }
  } finally {
    enCours = false;
  }
  for (const { fichier } of aVenir) {
    const adresse = images.lire().adresses[fichier];
    if (adresse) new Image().src = adresse;
  }
}
