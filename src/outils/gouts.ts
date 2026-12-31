import { detailsDe, type Details } from "./affiches";
import { aujourdhui, decaler, moisDe } from "./dates";
import { A_VOIR, FICTIF, type Journal, type Oeuvre } from "./journal";
import { retenir, seRappeler } from "./memoire";

/* Le portrait de goûts : ce que la bibliothèque dit de moi. Rien ne sort du téléphone, et rien n'est deviné : on compte. */

/** En dessous, ce ne serait pas un portrait ; et ce qu'il faut de neuf dans le mois pour le revoir. */
export const ASSEZ = 10,
  DU_NEUF = 3;

/** L'accueil s'en sert : une bibliothèque abîmée ne doit pas l'emporter avec elle. */
export const faites = ({ lib }: Journal) => (Array.isArray(lib) ? lib.filter(o => o.status != A_VOIR) : []);
/** Une œuvre bien notée compte plus qu'une œuvre oubliée. */
const poids = ({ note, top }: Oeuvre) => (note ?? 3) / 3 + (top ? 1 : 0);

function classer(paires: [string, number][]) {
  const total = new Map<string, number>();
  for (const [nom, n] of paires) total.set(nom, (total.get(nom) ?? 0) + n);
  return [...total].sort((a, b) => b[1] - a[1]);
}

/** Une phrase par genre qui domine : écrite d'avance, choisie par le compte. */
export const PHRASES: Record<string, string> = {
  ...{ Action: "L'élan avant tout", Animation: "Le trait, et ce qu'il permet", Aventure: "Partir, toujours" },
  ...{ Comédie: "Rire, c'est sérieux", Crime: "Du côté de l'ombre", Documentaire: "Le vrai, sans détour" },
  ...{ Drame: "Les gens, de tout près", Famille: "La douceur des liens", Fantastique: "Un pas hors du monde" },
  ...{ Guerre: "Ce que l'histoire a coûté", Histoire: "Le passé, bien vivant", Horreur: "Regarder la peur en face" },
  ...{ Mystère: "La question plutôt que la réponse", Romance: "Le cœur devant", Thriller: "Sur le fil" },
  ...{ "Science-fiction": "Demain, et les étoiles", Western: "Le silence et l'horizon", Musique: "Tout est rythme" },
};

export function portrait(j: Journal, details: Record<string, Details>) {
  const toutes = faites(j),
    avec = toutes.map(o => ({ o, d: detailsDe(details, o) })),
    genres = classer(avec.flatMap(({ o, d }) => (d?.genres ?? []).map((g): [string, number] => [g, poids(o)]))),
    decennies = classer(
      avec.flatMap(({ o, d }): [string, number][] => {
        const an = o.an || d?.an;
        return an && /^\d{4}$/.test(an) ? [[an.slice(0, 3) + "0", 1]] : [];
      }),
    ).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    revenants = classer(
      avec.flatMap(({ d }) =>
        (d?.par ?? [])
          .filter(Boolean)
          .slice(0, 1)
          .map((p): [string, number] => [p, 1]),
      ),
    ).filter(([, n]) => n > 1),
    marques = classer(
      toutes.flatMap(o =>
        (o.emo ?? "")
          .split(",")
          .filter(Boolean)
          .map((e): [string, number] => [e, 1]),
      ),
    ),
    mois = moisDe(aujourdhui()),
    neuves = toutes.filter(o => o.le && moisDe(o.le) == mois);
  return {
    combien: toutes.length,
    parRayon: classer(toutes.map((o): [string, number] => [o.type, 1])),
    genres: genres.slice(0, 6),
    decennies,
    revenants: revenants.slice(0, 5),
    marques: marques.slice(0, 3).map(([e]) => e),
    phrase: PHRASES[genres[0]?.[0]] ?? "",
    neuves,
    /** Mes préférées, pour l'affiche : le top 5 de chaque rayon, puis les mieux notées. */
    preferees: toutes.toSorted((a, b) => (a.top ?? 9) - (b.top ?? 9) || (b.note ?? 0) - (a.note ?? 0)).slice(0, 12),
  };
}

/** Les trois derniers jours du mois, s'il y a du neuf et que le portrait n'a pas été revu. */
export function goutsDuMois(j: Journal, jour = aujourdhui()) {
  const mois = moisDe(jour);
  return (
    !FICTIF &&
    moisDe(decaler(jour, 3)) != mois &&
    seRappeler("goutsVus") != mois &&
    faites(j).length >= ASSEZ &&
    faites(j).filter(o => o.le && moisDe(o.le) == mois).length >= DU_NEUF
  );
}
export const marquerLesGoutsVus = () => retenir("goutsVus", moisDe(aujourdhui()));
