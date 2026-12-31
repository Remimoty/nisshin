import dictionnaire from "../donnees/anglais.txt?raw";
import { journal } from "./journal";

const EN_ANGLAIS = new Map(
  dictionnaire
    .trim()
    .split("\n")
    .map(ligne => ligne.split("|") as [string, string]),
);

export const enAnglais = (texte: string) => EN_ANGLAIS.get(texte);
export const anglais = () => journal().lang == "en";
export const langue = () => journal().lang || "fr";

/** Des questions qui ont changé de nom à l'écran : dans le journal, elles gardent l'ancien. */
const RENOMMEES: Record<string, string> = {
  "Durée visionnage": "Temps passé",
  "Artiste, album, commentaire": "Commentaire",
};

/** Traduit un texte de l'app si l'anglais est choisi. Ne jamais l'appeler sur ce que la personne a écrit. */
export const tr = (texte: string) => (anglais() ? enAnglais(texte) : RENOMMEES[texte]) || texte;

/** Pour les phrases construites, qui ne peuvent pas être dans le dictionnaire. */
export const frEn = (francais: string, enAnglais: string) => (anglais() ? enAnglais : francais);

/** Un nom au milieu d'une phrase : l'anglais garde la majuscule des mois. */
export const enPhrase = (nom: string) => (anglais() ? nom : nom.toLowerCase());

export const saluer = (bonjour: string) => bonjour + (journal().name ? " " + journal().name : "");
