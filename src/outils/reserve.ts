import { lireDeLaBase, mettreDansLaBase } from "./base";
import { FICTIF, signalerUnChangement, useJournal, type Journal } from "./journal";
import { tr } from "./langue";
import { creerMagasin } from "./magasin";

/* Ma réserve : ce qu'un service d'écoute sait de moi, lu dans un fichier. Ses titres et ses playlists vivent dans la base de ce téléphone,
   et partent avec la copie ; ce que j'en ai décidé est dans le journal (`reserve`). Rien ici ne va en ligne. */

/** Titre, artiste, album, et son code international (ISRC) quand il y en a un. */
export type TitreDeReserve = [t: string, par: string, alb: string, code?: string];
export interface ListeDeReserve {
  n: string;
  ids: string[];
}
export interface Reserve {
  /** Le jour où le fichier a été lu. */
  le: string;
  titres: Record<string, TitreDeReserve>;
  listes: ListeDeReserve[];
  albums: [id: string, titre: string, par: string][];
  artistes: string[];
}
/** Les titres favoris, qui ne sont pas une playlist. */
export const LIKES = "@likes";
/** pref : mes préférés d'un artiste. */
export type Destination = "pref" | "apprendre" | "joue" | "adore" | "ambiance" | "non";
export const DESTINATIONS: [Destination, string][] = [
  ["pref", "Mes préférés de l'artiste"],
  ["apprendre", "J'aimerais les apprendre"],
  ["joue", "Je les joue"],
  ["adore", "Je les adore"],
  ["ambiance", "Une ambiance"],
  ["non", "Ne pas ranger"],
];
export interface ChoixDeReserve {
  /** Où va chaque playlist, par son nom. */
  dest?: Record<string, Destination>;
  /** Ôté ici : « playlist|numéro » ou « artiste|nom ». Un nouvel import ne le ramène pas. */
  ote?: string[];
  /** Albums et artistes pour lesquels j'ai déjà répondu. */
  vus?: string[];
  /** Passés dans mes morceaux : « e|numéro » écouté, « j|numéro » joué. Supprimés depuis, ils n'y reviennent pas. */
  faits?: string[];
}

/** « AB III (Special Edition) » : le même album, sans ce que l'édition ajoute. */
export const sansEdition = (t: string) =>
  t
    .replace(
      /\s*[([-]\s*[^()[\]]*\b(?:edition|deluxe|remaster(?:ed)?|expanded|anniversary|bonus|reissue|explicit|version longue)\b[^()[\]]*[)\]]?\s*$/i,
      "",
    )
    .trim() || t;

const magasin = creerMagasin<{ reserve: Reserve | null; lue: boolean }>({ reserve: null, lue: false });
export const laReserve = () => magasin.lire().reserve;
export const useReserve = () => magasin.utiliser().reserve;

/** Ce qui vient d'un fichier, ou d'une copie qu'on restaure : on ne garde que ce qui en a la forme. */
export function verifierLaReserve(lue: unknown): Reserve | null {
  const r = lue as Reserve,
    textes = (x: unknown): x is string[] => Array.isArray(x) && x.every(y => typeof y == "string");
  if (!r || typeof r != "object" || !r.titres || typeof r.titres != "object" || !Array.isArray(r.listes)) return null;
  const titres = Object.fromEntries(
    Object.entries(r.titres).filter(([, t]) => textes(t) && (t.length == 3 || t.length == 4)),
  );
  return {
    le: typeof r.le == "string" ? r.le : "",
    titres,
    listes: r.listes
      .filter(l => l && typeof l.n == "string" && textes(l.ids))
      .map(({ n, ids }) => ({ n, ids: ids.filter(id => id in titres) })),
    albums: Array.isArray(r.albums) ? r.albums.filter(a => textes(a) && a.length == 3) : [],
    artistes: textes(r.artistes) ? r.artistes : [],
  };
}
export async function chargerLaReserve() {
  if (FICTIF || magasin.lire().lue) return;
  magasin.changer({ reserve: verifierLaReserve(await lireDeLaBase("reserve").catch(() => null)), lue: true });
}
export async function garderLaReserve(reserve: Reserve) {
  magasin.changer({ reserve, lue: true });
  if (FICTIF) return;
  await mettreDansLaBase("reserve", reserve);
  signalerUnChangement();
}
export const reserveAJoindre = () => {
  const reserve = laReserve();
  return reserve ? { maReserve: reserve } : {};
};
export async function reprendreLaReserve(lue: unknown) {
  const reserve = verifierLaReserve(lue);
  if (reserve) await garderLaReserve(reserve);
}

/** Le nom à montrer : « Likes » pour les favoris, même si une playlist s'appelle déjà ainsi. */
export const nomDeListe = (n: string, listes: ListeDeReserve[]) =>
  n == LIKES ? "Likes" : n == "Likes" && listes.some(l => l.n == LIKES) ? "Likes (playlist)" : n;
export const destinationDe = (j: Journal, n: string): Destination =>
  j.reserve?.dest?.[n] ?? (n == LIKES ? "ambiance" : "non");

export interface TitreRange {
  id: string;
  t: string;
  par: string;
  alb: string;
}
/** Les titres d'une playlist, sans ceux que j'en ai ôtés. */
export function titresDe(r: Reserve, j: Journal, liste: ListeDeReserve): TitreRange[] {
  const otes = new Set(j.reserve?.ote);
  return liste.ids.flatMap(id => {
    const x = r.titres[id];
    return x && !otes.has(liste.n + "|" + id) ? [{ id, t: x[0], par: x[1], alb: x[2] }] : [];
  });
}
/** Les ambiances à montrer, Likes d'abord. */
export const ambiancesDe = (r: Reserve, j: Journal) =>
  r.listes
    .filter(l => destinationDe(j, l.n) == "ambiance")
    .sort((a, b) => +(b.n == LIKES) - +(a.n == LIKES) || b.ids.length - a.ids.length);

/** La réserve, telle que je l'ai rangée. */
export function useMaReserve() {
  const j = useJournal(),
    r = useReserve();
  return { j, r, nom: (n: string) => (r ? nomDeListe(n, r.listes) : tr(n)) };
}
