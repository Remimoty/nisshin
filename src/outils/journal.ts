import { produce } from "immer";
import { decaler } from "./dates";
import { creerMagasin } from "./magasin";
import { lireLAncienJournal, retenir, seRappeler } from "./memoire";

export type Reponse = string | number | boolean | string[];
export type Reponses = Record<string, Reponse>;
type ParJour<T> = Record<string, T>;

export interface Personne {
  name: string;
  rel?: string;
  role?: string;
  since?: string;
  ctx?: string;
  marks?: string;
}
export interface Rencontre {
  name: string;
  /** « En vrai », « Appel » ou « Message ». */
  how?: string;
  at?: string;
  /** La fiche est repliée. */
  ok?: boolean;
}
export interface Oeuvre {
  type: string;
  title: string;
  status: string;
  /** Ce qui a été coché, jour par jour. */
  log: ParJour<string>;
  img?: string;
}
export interface Ville {
  name: string;
  lat: number;
  lon: number;
}
export interface Extrait {
  /** Thème où l'extrait est rangé. */
  t: string;
  x: string;
}

/** Les réglages d'apparence, regroupés pour « Mon style ». */
export interface Style {
  mode?: string;
  skin?: string;
  pal?: string;
  font?: string;
  rad?: string;
  side?: string;
  anim?: string;
  mouv?: string;
  inv?: string;
  /** Épaisseur des bordures, opacité, taille et épaisseur du texte. */
  bw?: number;
  op?: number;
  fs?: number;
  fw?: number;
  /** Cadres peints de Nisshin : "" avec le style Givre seulement, "1" toujours, "0" jamais. */
  cad?: string;
  /** Quantité, taille et vitesse des particules, de l'encre ou des gouttes, en pour cent. */
  pn?: number;
  pe?: number;
  pv?: number;
  /** Teinte et vivacité de « Une seule couleur ». */
  hue?: number[];
}
export const CLES_DE_STYLE: (keyof Style)[] = [
  ...([
    "mode",
    "skin",
    "pal",
    "font",
    "rad",
    "bw",
    "op",
    "inv",
    "fs",
    "fw",
    "side",
    "anim",
    "mouv",
    "cad",
    "pn",
    "pe",
    "pv",
    "hue",
  ] as const),
];

/** Tout le journal. Les noms courts viennent de la version 1 : ils permettent d'en relire les sauvegardes. */
export interface Journal extends Style {
  /** Réponses par jour, puis par thème, puis par champ. */
  d: ParJour<Record<string, Reponses>>;
  /** Poids par mois. */
  w: Record<string, number>;
  /** Ordre dans lequel les champs principaux ont été remplis, « thème|champ ». */
  o?: ParJour<string[]>;
  told?: ParJour<Extrait[]>;
  meet?: ParJour<Rencontre[]>;
  /** Pourquoi cette émotion, par jour, thème et émotion. */
  why?: ParJour<Record<string, Record<string, string>>>;
  /** Tuiles marquées terminées. */
  end?: ParJour<Record<string, boolean>>;
  quiz?: ParJour<{ ok: boolean }>;
  like?: Record<string, number>;
  mem?: Record<string, string[]>;
  people?: Personne[];
  lib?: Oeuvre[];
  name: string;
  draft?: string;
  playlist?: string;
  mus?: string;
  /** Morceau de la musique Nisshin. */
  air?: string;
  /** Sons au toucher : « non » les coupe. */
  clic?: string;
  city?: Ville;
  lang?: string;
  preset?: Style;
}

/** Les journaux d'avant le choix du prénom sont ceux de Rémi. */
export const avecPrenom = (o: Omit<Journal, "name"> & { name?: string }): Journal => ({
  ...o,
  name: o.name ?? (Object.keys(o.d).length ? "Rémi" : ""),
});

function lire(texte: string | null): Journal | null {
  try {
    const lu = JSON.parse(texte ?? "null");
    return lu?.d ? avecPrenom(lu) : null;
  } catch {
    return null;
  }
}

function charger(): Journal {
  const texte = seRappeler("journal"),
    actuel = lire(texte);
  // Illisible : on met l'original de côté au lieu de l'écraser.
  if (texte && !actuel) retenir("journalAbime", texte);
  if (actuel && Object.keys(actuel.d).length) return actuel;
  // Rien d'écrit ici : sur iPhone, reprendre le journal de la version 1, qu'on laisse en place par prudence.
  return lire(lireLAncienJournal()) ?? actuel ?? { d: {}, w: {}, name: "" };
}

/** Vrai si ce téléphone n'a encore jamais eu de journal. À lire avant la première écriture. */
export const JAMAIS_OUVERT = !seRappeler("journal") && !lireLAncienJournal();

const magasin = creerMagasin<Journal>(charger());
export const journal = magasin.lire;
export const useJournal = magasin.utiliser;

/** Appelé après chaque enregistrement ; la copie de sauvegarde s'y branche. */
let apresEnregistrement = () => {};
export const quandEnregistre = (fn: () => void) => (apresEnregistrement = fn);

let memoirePleine = () => {};
export const quandMemoirePleine = (fn: () => void) => (memoirePleine = fn);

/** Remplace tout le journal, par exemple par une sauvegarde. */
export function remplacer(nouveau: Journal) {
  magasin.ecrire(nouveau);
  try {
    retenir("journal", JSON.stringify(nouveau));
  } catch {
    memoirePleine();
    return;
  }
  apresEnregistrement();
}

/** Change le journal et l'enregistre : modifier(j => { j.name = "Alix" }). */
export const modifier = (recette: (j: Journal) => void) =>
  remplacer(
    produce(journal(), brouillon => {
      recette(brouillon);
    }),
  );

export const reponses = (j: Journal, jour: string, theme: string): Reponses => j.d[jour]?.[theme] ?? {};

const estVide = (x: unknown) => x === "" || x == null || x === false || (Array.isArray(x) && !x.length);

/** Enregistre une réponse, ou l'efface si elle est vide. principal : champ compté dans « Revoir les remplis ». */
export function repondre(
  jour: string,
  theme: string,
  champ: string,
  valeur: Reponse | null | undefined,
  principal = false,
) {
  modifier(j => {
    const duTheme = ((j.d[jour] ??= {})[theme] ??= {});
    if (estVide(valeur)) delete duTheme[champ];
    else duTheme[champ] = valeur!;
    if (!principal) return;
    const cle = theme + "|" + champ,
      ordre = ((j.o ??= {})[jour] ?? []).filter(c => c != cle);
    if (!estVide(valeur)) ordre.push(cle);
    j.o[jour] = ordre;
  });
}

/** Champs principaux déjà remplis, sauf les deux derniers : ils se replient pour laisser voir la suite. */
export const champsReplies = (j: Journal, jour: string, theme: string) =>
  (j.o?.[jour] ?? []).slice(0, -2).filter(c => c.startsWith(theme + "|"));

/** Durée du sommeil en minutes, d'après l'heure du coucher et celle du réveil. */
export function sommeil(r: Reponses): number | null {
  const coucher = r["Heure du coucher"],
    reveil = r["Heure du réveil"];
  if (!coucher || !reveil) return null;
  const minutes = (heure: Reponse) => +String(heure).slice(0, 2) * 60 + +String(heure).slice(3);
  return (minutes(reveil) - minutes(coucher) + 1440) % 1440;
}

/** Nombre d'échanges avec chaque personne sur les n derniers jours, du plus au moins fréquent. */
export function echanges(j: Journal, jour: string, n: number): [string, number][] {
  const compte: Record<string, number> = {};
  for (let i = 0; i < n; i++)
    for (const { name } of j.meet?.[decaler(jour, -i)] ?? []) compte[name] = (compte[name] ?? 0) + 1;
  return Object.entries(compte).sort((a, b) => b[1] - a[1]);
}
