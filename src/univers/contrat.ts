import type { ComponentType, ReactNode } from "react";

/* Ce que chaque écran donne à un univers, et rien d'autre : un univers dessine, il ne va pas chercher dans le journal. */

export interface EntreeDeMenu {
  /** Le nom de la page, tel que l'app le connaît. */
  cle: string;
  actif: boolean;
  /** Quelque chose attend dans cette page. */
  pastille?: boolean;
  aller: () => void;
}
export interface Phrase {
  texte: string;
  haut?: string;
  bas?: string;
}
export interface PropsDuSeuil {
  prenom: string;
  salut: string;
  jour: string;
  /** « Mercredi » */
  nomDuJour: string;
  /** « Mercredi 30 décembre » */
  date: string;
  /** Combien de jours ont été écrits. */
  combien: number;
  /** « 4°, brouillard », si la météo est là. */
  temps: string;
  phrase: Phrase;
  /** L'œuvre du jour, prête à toucher ou à tenir ; null si la personne n'en veut pas. */
  cadre: ReactNode;
  /** Les tuiles remplies, et combien il y en a. */
  faites: number;
  total: number;
  sommeil: string;
  commencer: () => void;
}
export interface TuileVue {
  nom: string;
  titre: string;
  /** Un mot sur ce qui est noté ; "" si rien. */
  resume: string;
  /** Terminée ; ou seulement commencée. */
  faite: boolean;
  commencee: boolean;
  neuve: boolean;
  couleur: string;
  ouvrir: () => void;
}
export interface PropsDesTuiles {
  tuiles: TuileVue[];
  date: string;
  combien: number;
}
export interface PropsDesEmotions {
  options: string[];
  choisies: string[];
  basculer: (emotion: string) => void;
}
export interface PropsDeLOrbe {
  ecoute: boolean;
  toucher: () => void;
}
export interface Proche {
  nom: string;
  lien: string;
  couleur: string;
  /** La place qu'il a dans le cercle, de 1 à 3. */
  place: number;
  /** Jours depuis la dernière fois ; null : jamais noté. */
  depuis: number | null;
  ouvrir: () => void;
}
export interface PropsDuCercle {
  proches: Proche[];
  /** « 12 jours » avant le prochain anniversaire, dit en entier ; "" s'il est loin. */
  fete: string;
}
export interface OeuvreVue {
  place: number;
  titre: string;
  /** Qui l'a faite, ou l'année. */
  par: string;
  type: string;
  note?: number;
  enCours: boolean;
  quand: string;
  image?: string;
  ouvrir: () => void;
  tenir: () => void;
}
export interface CaseDuMois {
  jour: string;
  n: number;
  /** De 0 à 1 ; null : rien d'écrit. */
  part: number | null;
  image?: string;
  choisi: boolean;
  aujourdhui: boolean;
  fete: boolean;
  /** Un jour travaillé : un trait sous le chiffre. */
  travail: boolean;
  dit: string;
}
export interface PropsDuMois {
  mois: string;
  /** Les jours, précédés des cases vides avant le premier lundi. */
  cases: (CaseDuMois | null)[];
  lettres: string[];
  choisir: (jour: string) => void;
}
export interface ObjectifVu {
  id: string;
  nom: string;
  quand: string;
  faites: number;
  total: number;
  suite: string;
  ouvrir: () => void;
}
export interface PartDuBudget {
  cle: string;
  nom: string;
  couleur: string;
  pris: number;
  max: number;
}
export interface PropsDuBudget {
  parts: PartDuBudget[];
  choisie: string | null;
  choisir: (cle: string) => void;
  /** Ce qui est dépensé, sur ce qu'il y a pour vivre. */
  pris: number;
  vivre: number;
  reste: number;
}
export interface PropsDuCiel {
  /** De 0 à 360 : 0 nouvelle, 180 pleine. */
  age: number;
  phase: string;
  eclairee: number;
  signe: string;
  /** Jours avant la pleine lune. */
  jours: number;
}
export interface PropsDuBouton {
  min: number;
  max: number;
  pas: number;
  valeur: number | undefined;
  titre: string;
  changer: (n: number) => void;
}

/** Les écrans qu'un univers redessine. Ce qui manque reste celui de l'app. */
export interface Pieces {
  Menu: { entrees: EntreeDeMenu[] };
  Seuil: PropsDuSeuil;
  Tuiles: PropsDesTuiles;
  Emotions: PropsDesEmotions;
  Orbe: PropsDeLOrbe;
  Cercle: PropsDuCercle;
  Etagere: { oeuvres: OeuvreVue[] };
  Mois: PropsDuMois;
  Objectifs: { objectifs: ObjectifVu[] };
  Budget: PropsDuBudget;
  Ciel: PropsDuCiel;
  /** Un bouton à tourner, à côté des notes de 0 à 10. */
  Potard: PropsDuBouton;
}
export interface Univers {
  pieces: { [N in keyof Pieces]?: ComponentType<Pieces[N]> };
  /** Ses polices, attendues avant de le montrer : le texte n'apparaît pas en deux fois. */
  polices: string[];
  /** L'ouverture : son dessin, et sa durée en millisecondes. */
  Ouverture: ComponentType;
  duree: number;
}
