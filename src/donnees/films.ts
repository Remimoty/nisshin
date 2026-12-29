import liste from "./films.txt?raw";

export interface FilmConnu {
  titre: string;
  /** Son nom dans Letterboxd, quand il diffère. */
  anglais: string;
  an: string;
}
/** Cent films parmi les plus connus. */
export const FILMS: FilmConnu[] = liste
  .trim()
  .split("\n")
  .map(ligne => ligne.split("|"))
  .map(([titre, anglais, an]) => ({ titre, anglais: anglais || titre, an }));
