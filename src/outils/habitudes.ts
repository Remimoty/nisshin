import { traitsDuMois, traitsGagnes } from "../animations/tableau";
import decouvertes from "../donnees/decouvertes.txt?raw";
import { aujourdhui, decaler, moisDe } from "./dates";
import { modifier, type Habitude, type Journal } from "./journal";
import { anglais } from "./langue";

/* Les habitudes de la personne. Rien ne se casse et rien ne se perd : on compte ce qui est fait, jamais ce qui manque. */

export const habitudesDe = (j: Journal, jour: string) =>
  (j.hab ?? []).filter(h => (!h.fin || jour < h.fin) && (!h.pause || jour < h.pause));
/** Celles qui attendent qu'on les reprenne. */
export const habitudesEnPause = (j: Journal) => (j.hab ?? []).filter(h => h.pause && !h.fin);
export const reprendre = (id: string) =>
  modifier(j => {
    j.hab = j.hab?.map(({ pause, ...h }) => (h.id == id ? h : { ...h, ...(pause && { pause }) }));
  });

/** Ce qui a été fait ce jour-là : un nombre de fois, ou une quantité. */
export const quantite = (j: Journal, { id }: Habitude, jour: string) => j.hd?.[jour]?.[id] ?? 0;
export const faite = (j: Journal, h: Habitude, jour: string) => {
  const q = quantite(j, h, jour);
  return q > 0 && q >= (h.but ?? 1);
};

/** Du lundi au dimanche. */
export function semaineDe(jour: string) {
  const lundi = decaler(jour, -((new Date(jour + "T12:00").getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => decaler(lundi, i));
}
export const faitesCetteSemaine = (j: Journal, h: Habitude, jour: string) =>
  semaineDe(jour).filter(d => faite(j, h, d)).length;

/** La même semaine, comptée seulement jusqu'à ce jour. */
export const faitesJusquA = (j: Journal, h: Habitude, jour: string) =>
  semaineDe(jour).filter(d => d <= jour && faite(j, h, d)).length;

/** Tout ce qui se fait chaque jour est fait ; le reste attend son moment dans la semaine. */
export function routineFinie(j: Journal, jour: string) {
  const toutes = habitudesDe(j, jour);
  return toutes.some(h => faite(j, h, jour)) && toutes.every(h => h.fois < 7 || faite(j, h, jour));
}

/** La moitié des habitudes du jour, arrondie au-dessus : assez pour ouvrir une découverte. */
export function moitieFaite(j: Journal, jour: string) {
  const toutes = habitudesDe(j, jour);
  return toutes.length > 0 && toutes.filter(h => faite(j, h, jour)).length * 2 >= toutes.length;
}

/** Toutes les habitudes faites dans un mois, même arrêtées depuis : le tableau ne recule pas. */
const faitesDansLeMois = (j: Journal, mois: string) =>
  Object.entries(j.hd ?? {})
    .filter(([jour]) => moisDe(jour) == mois)
    .reduce((n, [jour]) => n + (j.hab ?? []).filter(h => faite(j, h, jour)).length, 0);

export function tableauDuMois(j: Journal, mois: string) {
  const traits = traitsDuMois(mois),
    faites = faitesDansLeMois(j, mois);
  return { traits, faites, poses: traitsGagnes(faites, traits.length) };
}
export const moisPeints = (j: Journal) =>
  [...new Set(Object.keys(j.hd ?? {}).map(moisDe))].filter(mois => faitesDansLeMois(j, mois)).sort();

/** Note ce qui est fait. À la moitié, une découverte s'ouvre ; elle reste, même si l'on décoche. */
export const noter = (h: Habitude, jour: string, nouvelle: number) =>
  modifier(j => {
    const duJour = ((j.hd ??= {})[jour] ??= {}),
      q = Math.max(0, Math.round(nouvelle * 100) / 100);
    if (q) duJour[h.id] = q;
    else delete duJour[h.id];
    if (jour == aujourdhui() && !j.dec?.[jour] && moitieFaite(j, jour)) (j.dec ??= {})[jour] = prochaine(j);
  });

/** Une découverte par ligne : numéro|thème|français|anglais. Le numéro est gardé dans le journal : ne pas le changer. */
const DECOUVERTES = new Map(
  decouvertes
    .trim()
    .split("\n")
    .map(ligne => ligne.split("|"))
    .map(([numero, ...reste]) => [numero, reste]),
);
export function decouverte(numero: string) {
  const [theme, fr, en] = DECOUVERTES.get(numero) ?? [];
  return theme ? { theme, texte: anglais() ? en : fr } : null;
}
/** Une découverte pas encore vue ; quand toutes le sont, la plus ancienne revient. */
function prochaine(j: Journal) {
  const vues = Object.entries(j.dec ?? {})
      .sort()
      .map(([, numero]) => numero),
    neuves = [...DECOUVERTES.keys()].filter(numero => !vues.includes(numero));
  return neuves.length ? neuves[(vues.length * 17) % neuves.length] : vues[vues.length - DECOUVERTES.size];
}

export interface Modele {
  ico: string;
  nom: string;
  fois: number;
  but?: number;
  unite?: string;
  pas?: number;
}
export const MODELES: Modele[] = [
  { ico: "lotus", nom: "Méditer", fois: 7 },
  { ico: "eau", nom: "Boire de l'eau", fois: 7, but: 2, unite: "L", pas: 0.25 },
  { ico: "guitare", nom: "Jouer de la guitare", fois: 3 },
  { ico: "lecture", nom: "Lire", fois: 5, but: 10, unite: "pages", pas: 5 },
  { ico: "film", nom: "Créer quelque chose", fois: 3 },
  { ico: "marche", nom: "Marcher", fois: 5, but: 30, unite: "min", pas: 10 },
  { ico: "etirement", nom: "M'étirer", fois: 3 },
  { ico: "lune", nom: "Pas d'écran au lit", fois: 5 },
];
